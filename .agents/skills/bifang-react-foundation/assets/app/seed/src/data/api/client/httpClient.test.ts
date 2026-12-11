import { afterEach, describe, expect, test, vi } from "vitest"
import {
  ApiError,
  HTTP_HEADERS,
  createHttpClient,
  createLoginUnauthorizedHandler,
  type FetchLike
} from "./httpClient"
import { CONFIG, apiResponse, deferred, memoryLogger } from "./httpTestFixtures"

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("HTTP client", () => {
  /** 验证调用后立即取消时，尚未开始的异步 adapter 不会获得执行机会。 */
  test("does not dispatch work cancelled before the scheduled fetch", async () => {
    const caller = new AbortController()
    const fetchRequest = vi.fn<FetchLike>().mockResolvedValue(apiResponse(200))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      unauthorizedHandler: { handleUnauthorized: vi.fn() }
    })
    const pending = client.request("cancelled", { signal: caller.signal })
    caller.abort()
    await expect(pending).rejects.toMatchObject({ code: "request.aborted" })
    expect(fetchRequest).not.toHaveBeenCalled()
  })

  for (const phase of ["before-request", "language-adapter"] as const) {
    /** 验证自定义取消原因仍是不可重试取消，adapter 中取消也不会触发 Fetch。 */
    test("normalizes cancellation during " + phase + " without dispatching", async () => {
      const caller = new AbortController()
      const reason = new ApiError({
        kind: "network",
        code: "custom.network",
        message: "Custom reason",
        retryable: true
      })
      if (phase === "before-request") caller.abort(reason)
      const fetchRequest = vi.fn<FetchLike>()
      const client = createHttpClient({
        config: CONFIG,
        fetch: fetchRequest,
        getLanguage: () => {
          if (phase === "language-adapter") caller.abort(reason)
          return "en"
        },
        unauthorizedHandler: { handleUnauthorized: vi.fn() }
      })
      await expect(client.request("cancelled", { signal: caller.signal })).rejects.toMatchObject({
        code: "request.aborted",
        kind: "aborted",
        retryable: false
      })
      expect(fetchRequest).not.toHaveBeenCalled()
    })
  }

  for (const termination of ["aborted", "timeout"] as const) {
    /** 验证挂起的 Fetch 及时终止，迟到的成功响应不影响首个终止原因。 */
    test("stops a pending fetch on " + termination + " before a late response", async () => {
      vi.useFakeTimers()
      const late = deferred<Response>()
      const fetchRequest = vi
        .fn<FetchLike>()
        .mockImplementationOnce(() => late.promise)
        .mockResolvedValue(apiResponse(200))
      const onUnauthorized = vi.fn()
      const client = createHttpClient({
        config: CONFIG,
        fetch: fetchRequest,
        unauthorizedHandler: { handleUnauthorized: onUnauthorized }
      })
      const caller = new AbortController()
      const outcome = client.request("slow", { signal: caller.signal }).then(
        () => "resolved",
        (error: unknown) => (error instanceof ApiError ? error.code : "unknown")
      )
      await vi.advanceTimersByTimeAsync(0)
      if (termination === "aborted") caller.abort()
      await vi.advanceTimersByTimeAsync(CONFIG.requestTimeoutMs)
      if (termination === "timeout") caller.abort()
      await expect(outcome).resolves.toBe(
        termination === "aborted" ? "request.aborted" : "request.timeout"
      )
      expect(vi.getTimerCount()).toBe(0)
      late.resolve(apiResponse(401))
      await vi.advanceTimersByTimeAsync(0)
      await client.request("next")
      expect(onUnauthorized).not.toHaveBeenCalled()
    })
  }

  /** 验证受管 client 独占写入 Bearer、BCP 47 语言与逐请求追踪 ID，调用方无法伪造。 */
  test("sends standard headers and strips caller-forged ones", async () => {
    let language = "zh-CN"
    const ids = ["request-1", "request-2"]
    const fetchRequest = vi.fn<FetchLike>().mockResolvedValue(apiResponse(200))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      getLanguage: () => language,
      createRequestId: () => ids.shift() ?? "request-x",
      unauthorizedHandler: { handleUnauthorized: vi.fn() }
    })

    await client.request("bootstrap", {
      headers: {
        [HTTP_HEADERS.authorization]: "Bearer forged",
        [HTTP_HEADERS.requestId]: "forged-id",
        [HTTP_HEADERS.language]: "fr"
      }
    })
    client.setAuthToken("token-1")
    language = "en"
    await client.request("items?limit=10")

    const first = new Headers(fetchRequest.mock.calls[0]?.[1]?.headers)
    expect(first.get(HTTP_HEADERS.language)).toBe("zh-CN")
    expect(first.get(HTTP_HEADERS.requestId)).toBe("request-1")
    expect(first.has(HTTP_HEADERS.authorization)).toBe(false)

    const second = new Headers(fetchRequest.mock.calls[1]?.[1]?.headers)
    expect(second.get(HTTP_HEADERS.language)).toBe("en-US")
    expect(second.get(HTTP_HEADERS.requestId)).toBe("request-2")
    expect(second.get(HTTP_HEADERS.authorization)).toBe("Bearer token-1")
    expect(fetchRequest.mock.calls[1]?.[0].toString()).toBe(
      "https://api.example.com/v1/items?limit=10"
    )
  })

  /** 验证非法 Token 在写入前被拒绝，且不进入日志或请求头。 */
  test("rejects an invalid token before it becomes a credential", () => {
    const client = createHttpClient({
      config: CONFIG,
      fetch: vi.fn<FetchLike>(),
      unauthorizedHandler: { handleUnauthorized: vi.fn() }
    })
    for (const token of ["", "  ", "bad\u0000token", "x".repeat(8193)]) {
      expect(() => client.setAuthToken(token)).toThrow(ApiError)
    }
  })

  /** 验证 RFC 9457 Problem Details 的 code、detail 与 requestId 被受限读取。 */
  test("maps Problem Details into ApiError and ignores untrusted bodies", async () => {
    const problem = (body: unknown, contentType = "application/problem+json") =>
      apiResponse(422, { body: JSON.stringify(body), headers: { "Content-Type": contentType } })
    const fetchRequest = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        problem({ status: 422, code: "validation.failed", detail: "字段未通过校验", requestId: "r-1" })
      )
      .mockResolvedValueOnce(problem({ code: "Not A Code", detail: 7 }))
      .mockResolvedValueOnce(problem({ code: "validation.failed" }, "application/json"))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      unauthorizedHandler: { handleUnauthorized: vi.fn() }
    })
    await expect(client.request("one")).rejects.toMatchObject({
      code: "validation.failed",
      message: "字段未通过校验",
      requestId: "r-1",
      status: 422,
      retryable: false
    })
    await expect(client.request("two")).rejects.toMatchObject({ code: "http.422", requestId: undefined })
    await expect(client.request("three")).rejects.toMatchObject({ code: "http.422" })
  })

  /** 验证迟到的旧 401 不能清除或重定向一个已经更新的 Token。 */
  test("a late 401 cannot clear or redirect a newer token", async () => {
    const oldUnauthorized = deferred<Response>()
    const fetchRequest = vi
      .fn<FetchLike>()
      .mockImplementationOnce(() => oldUnauthorized.promise)
      .mockResolvedValue(apiResponse(200))
    const onUnauthorized = vi.fn()
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      unauthorizedHandler: { handleUnauthorized: onUnauthorized }
    })

    client.setAuthToken("token-a")
    const oldRequest = client.request("old-unauthorized")
    client.setAuthToken("token-b")
    oldUnauthorized.resolve(apiResponse(401))
    await expect(oldRequest).rejects.toMatchObject({ code: "auth.required", ignoreGlobalFeedback: true })
    expect(onUnauthorized).not.toHaveBeenCalled()

    await client.request("after-race")
    const headers = new Headers(fetchRequest.mock.calls[1]?.[1]?.headers)
    expect(headers.get(HTTP_HEADERS.authorization)).toBe("Bearer token-b")
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("coalesces current 401 handling and logs no credential or response data", async () => {
    const handlerFlight = deferred<void>()
    const onUnauthorized = vi.fn(() => handlerFlight.promise)
    const log = memoryLogger()
    const fetchRequest = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(apiResponse(401, { body: "secret response body" }))
      .mockResolvedValueOnce(apiResponse(401, { headers: { "WWW-Authenticate": "Bearer secret" } }))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      logger: log.logger,
      unauthorizedHandler: { handleUnauthorized: onUnauthorized }
    })

    const first = client.request("one")
    const second = client.request("two")
    const resultsPromise = Promise.allSettled([first, second])
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledOnce())
    handlerFlight.resolve()
    const results = await resultsPromise

    expect(results.every((result) => result.status === "rejected")).toBe(true)
    expect(log.entries.filter((entry) => entry.event === "http.unauthorized")).toHaveLength(1)
    expect(JSON.stringify(log.entries)).not.toContain("secret")
    expect(JSON.stringify(log.entries)).not.toContain("Bearer")
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("keeps the unauthorized latch after handler failure and resets it after a new token", async () => {
    const onUnauthorized = vi
      .fn()
      .mockRejectedValueOnce(new Error("secret handler detail"))
      .mockResolvedValueOnce(undefined)
    const log = memoryLogger()
    const fetchRequest = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(apiResponse(401))
      .mockResolvedValueOnce(apiResponse(401))
      .mockResolvedValueOnce(apiResponse(401))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      logger: log.logger,
      unauthorizedHandler: { handleUnauthorized: onUnauthorized }
    })

    await expect(client.request("first-unauthorized")).rejects.toMatchObject({
      code: "auth.required",
      status: 401
    })
    await expect(client.request("latched-unauthorized")).rejects.toMatchObject({
      code: "auth.required"
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)

    client.setAuthToken("new-token")
    await expect(client.request("new-session-unauthorized")).rejects.toMatchObject({
      code: "auth.required"
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(2)
    expect(
      log.entries.filter((entry) => entry.event === "http.unauthorized_handler_failed")
    ).toHaveLength(1)
    expect(JSON.stringify(log.entries)).not.toContain("secret handler detail")
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("a new token detaches an older unauthorized flight from the new session", async () => {
    const oldHandlerFlight = deferred<void>()
    const newHandlerFlight = deferred<void>()
    const onUnauthorized = vi
      .fn()
      .mockImplementationOnce(() => oldHandlerFlight.promise)
      .mockImplementationOnce(() => newHandlerFlight.promise)
    const fetchRequest = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(apiResponse(401))
      .mockResolvedValueOnce(apiResponse(401))
    const client = createHttpClient({
      config: CONFIG,
      fetch: fetchRequest,
      unauthorizedHandler: { handleUnauthorized: onUnauthorized }
    })

    const oldRequest = client.request("old-session")
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1))
    client.setAuthToken("new-session-token")

    const newRequest = client.request("new-session")
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(2))
    newHandlerFlight.resolve()
    await expect(newRequest).rejects.toMatchObject({ code: "auth.required" })

    oldHandlerFlight.resolve()
    await expect(oldRequest).rejects.toMatchObject({ code: "auth.required" })
    expect(onUnauthorized).toHaveBeenCalledTimes(2)
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("rejects arbitrary URLs, redirects, caller aborts, and timeouts as ApiError", async () => {
    const navigate = vi.fn()
    const loginHandler = createLoginUnauthorizedHandler({ loginUrl: "/login", navigate })
    await loginHandler.handleUnauthorized(
      new ApiError({
        kind: "http",
        code: "auth.required",
        message: "Authentication is required.",
        retryable: false,
        status: 401
      })
    )
    expect(navigate).toHaveBeenCalledWith("/login")
    expect(() =>
      createLoginUnauthorizedHandler({ loginUrl: "https://evil.example/login", navigate })
    ).toThrow(/internal relative URL/)
    const unconfiguredFetch = vi.fn<FetchLike>()
    expect(() =>
      createHttpClient({
        config: { ...CONFIG, apiBaseUrl: "" },
        fetch: unconfiguredFetch,
        unauthorizedHandler: loginHandler
      })
    ).toThrow(/API base URL is not configured/)
    expect(unconfiguredFetch).not.toHaveBeenCalled()
    for (const apiBaseUrl of [
      "ftp://api.example.com/v1",
      "https://user:password@api.example.com/v1",
      "https://api.example.com/v1?tenant=unsafe",
      "https://api.example.com/v1#unsafe"
    ]) {
      expect(() =>
        createHttpClient({
          config: { ...CONFIG, apiBaseUrl },
          fetch: vi.fn<FetchLike>(),
          unauthorizedHandler: loginHandler
        })
      ).toThrow(/configured API base URL is invalid/)
    }
    for (const requestTimeoutMs of [0, 999, 120001, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() =>
        createHttpClient({
          config: { ...CONFIG, requestTimeoutMs },
          fetch: vi.fn<FetchLike>(),
          unauthorizedHandler: loginHandler
        })
      ).toThrow(/configured request timeout is invalid/)
    }

    const redirectedClient = createHttpClient({
      config: CONFIG,
      fetch: vi.fn<FetchLike>().mockResolvedValue(apiResponse(200, { redirected: true })),
      unauthorizedHandler: loginHandler
    })
    await expect(redirectedClient.request("https://evil.example/items")).rejects.toMatchObject({
      code: "request.url.invalid"
    })
    await expect(redirectedClient.request("redirected")).rejects.toMatchObject({
      code: "response.url.untrusted"
    })
    const emptyResponseUrlClient = createHttpClient({
      config: CONFIG,
      fetch: vi.fn<FetchLike>().mockResolvedValue(apiResponse(200, { url: "" })),
      unauthorizedHandler: loginHandler
    })
    await expect(emptyResponseUrlClient.request("empty-response-url")).rejects.toMatchObject({
      code: "response.url.untrusted"
    })

    const aborted = new AbortController()
    aborted.abort()
    await expect(
      redirectedClient.request("cancelled", { signal: aborted.signal })
    ).rejects.toMatchObject({
      code: "request.aborted"
    })

    vi.useFakeTimers()
    const pendingFetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError"))
        )
      })
    const timeoutClient = createHttpClient({
      config: CONFIG,
      fetch: pendingFetch,
      unauthorizedHandler: loginHandler
    })
    const timeoutRequest = timeoutClient.request("slow")
    const timeoutExpectation = expect(timeoutRequest).rejects.toMatchObject({
      code: "request.timeout"
    })
    await vi.advanceTimersByTimeAsync(1000)
    await timeoutExpectation
  })
})
