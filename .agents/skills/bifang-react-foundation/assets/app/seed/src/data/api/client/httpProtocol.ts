import ky from "ky"
import {
  ApiError,
  HTTP_HEADERS,
  type ApiErrorOptions,
  type LoginRedirectOptions,
  type UnauthorizedHandler
} from "./httpContracts"

export const URL_SCHEME = /^[a-z][a-z\d+.-]*:/i

export const MAX_AUTH_TOKEN_LENGTH = 8192

/** 说明 apiError 的稳定结构与职责边界。 */
export function apiError(options: ApiErrorOptions): ApiError {
  return new ApiError(options)
}

/** 说明 hasControlCharacter 的稳定结构与职责边界。 */
export function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0)
    if (codePoint !== undefined && (codePoint <= 31 || codePoint === 127)) return true
  }
  return false
}

/** 说明 safeRelativeLoginUrl 的稳定结构与职责边界。 */
export function safeRelativeLoginUrl(value: string): string {
  const loginUrl = value.trim()
  if (
    loginUrl === "" ||
    !loginUrl.startsWith("/") ||
    loginUrl.startsWith("//") ||
    loginUrl.includes("\\") ||
    URL_SCHEME.test(loginUrl)
  ) {
    throw apiError({
      kind: "http",
      code: "config.loginUrl.invalid",
      message: "The login URL must be an internal relative URL.",
      retryable: false
    })
  }
  const parsed = new URL(loginUrl, "https://application.invalid")
  if (parsed.origin !== "https://application.invalid") {
    throw apiError({
      kind: "http",
      code: "config.loginUrl.invalid",
      message: "The login URL must be an internal relative URL.",
      retryable: false
    })
  }
  return parsed.pathname + parsed.search + parsed.hash
}

/** 说明 createLoginUnauthorizedHandler 的稳定结构与职责边界。 */
export function createLoginUnauthorizedHandler(options: LoginRedirectOptions): UnauthorizedHandler {
  const loginUrl = safeRelativeLoginUrl(options.loginUrl)
  return {
    handleUnauthorized: (_error, context) => {
      if (context?.signal.aborted || context?.isCurrentSession() === false) return
      return options.navigate(loginUrl)
    }
  }
}

/** 说明 controlledApiBaseUrl 的稳定结构与职责边界。 */
export function controlledApiBaseUrl(value: string): URL {
  if (value.trim() === "") {
    throw apiError({
      kind: "http",
      code: "config.apiBaseUrl.missing",
      message: "The API base URL is not configured. Set API_BASE_URL before making requests.",
      retryable: false
    })
  }
  try {
    const baseUrl = new URL(value.endsWith("/") ? value : value + "/")
    if (
      (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") ||
      baseUrl.username !== "" ||
      baseUrl.password !== "" ||
      baseUrl.search !== "" ||
      baseUrl.hash !== ""
    ) {
      throw new TypeError("Invalid API base URL boundary")
    }
    return baseUrl
  } catch (cause) {
    throw apiError({
      kind: "http",
      code: "config.apiBaseUrl.invalid",
      message: "The configured API base URL is invalid.",
      retryable: false,
      cause
    })
  }
}

/** 说明 controlledRequestTimeout 的稳定结构与职责边界。 */
export function controlledRequestTimeout(value: number): number {
  if (!Number.isSafeInteger(value) || value < 1000 || value > 120000) {
    throw apiError({
      kind: "http",
      code: "config.requestTimeout.invalid",
      message: "The configured request timeout is invalid.",
      retryable: false
    })
  }
  return value
}

/** 说明 resolveApiUrl 的稳定结构与职责边界。 */
export function resolveApiUrl(relativeUrl: string, baseUrl: URL): URL {
  const value = relativeUrl.trim()
  if (
    value === "" ||
    value.startsWith("/") ||
    value.startsWith("\\") ||
    value.includes("\\") ||
    URL_SCHEME.test(value)
  ) {
    throw apiError({
      kind: "http",
      code: "request.url.invalid",
      message: "API requests require a non-empty relative URL.",
      retryable: false
    })
  }
  const resolved = new URL(value, baseUrl)
  if (
    resolved.origin !== baseUrl.origin ||
    !resolved.pathname.startsWith(baseUrl.pathname) ||
    resolved.hash !== ""
  ) {
    throw apiError({
      kind: "http",
      code: "request.url.invalid",
      message: "The API URL escapes the configured service boundary.",
      retryable: false
    })
  }
  return resolved
}

/** 说明 trustedResponse 的稳定结构与职责边界。 */
export function trustedResponse(response: Response, requestUrl: URL, baseUrl: URL): boolean {
  if (response.redirected || response.type === "opaque" || response.type === "opaqueredirect") {
    return false
  }
  if (response.url === "") return false
  try {
    const responseUrl = new URL(response.url)
    return (
      responseUrl.origin === requestUrl.origin &&
      responseUrl.origin === baseUrl.origin &&
      responseUrl.pathname.startsWith(baseUrl.pathname)
    )
  } catch {
    return false
  }
}

/** 使用浏览器实际 Header 编码规则预先验证，失败不携带敏感输入或原始异常。 */
export function encodableHeader(value: string): boolean {
  try {
    new Headers().set(HTTP_HEADERS.authorization, "Bearer " + value)
    return true
  } catch {
    return false
  }
}

/** 应用语言映射为服务端协商使用的 BCP 47 标签。 */
export function requestLanguageTag(language: string): "zh-CN" | "en-US" {
  return language === "zh" ? "zh-CN" : "en-US"
}

// 错误码用 `.` 分隔层级，段内多词用 camelCase，例如 auth.token.expired。
const PROBLEM_CODE = /^(?=.{1,64}$)[a-z][A-Za-z0-9]*(?:\.[a-z0-9][A-Za-z0-9]*)*$/
const MAX_PROBLEM_TEXT = 512

/** 只从 RFC 9457 application/problem+json 读取受限的 code、detail 与 requestId。 */
async function readProblem(
  response: Response
): Promise<{ code?: string; detail?: string; requestId?: string }> {
  const contentType = response.headers.get("Content-Type")?.toLowerCase() ?? ""
  if (!contentType.startsWith("application/problem+json")) return {}
  try {
    const body: unknown = await response.clone().json()
    if (body === null || typeof body !== "object") return {}
    const record = body as Record<string, unknown>
    const text = (value: unknown) =>
      typeof value === "string" && value.length <= MAX_PROBLEM_TEXT && !hasControlCharacter(value)
        ? value
        : undefined
    const code = typeof record.code === "string" && PROBLEM_CODE.test(record.code) ? record.code : undefined
    return { code, detail: text(record.detail), requestId: text(record.requestId) }
  } catch {
    return {}
  }
}

/** 把非 2xx 响应转成 ApiError：优先采用服务端 Problem Details 的稳定 code，缺省时按状态码归类。 */
export async function responseError(
  response: Response,
  ignoreGlobalFeedback = false
): Promise<ApiError> {
  const problem = await readProblem(response)
  const status = response.status
  const fallback =
    status === 401
      ? { code: "auth.required", message: "Authentication is required." }
      : status === 403
        ? { code: "auth.forbidden", message: "Access to this resource is forbidden." }
        : { code: "http." + status, message: "The API request failed." }
  return apiError({
    kind: "http",
    code: problem.code ?? fallback.code,
    message: problem.detail ?? fallback.message,
    retryable: status === 429 || status >= 500,
    status,
    requestId: problem.requestId,
    ignoreGlobalFeedback
  })
}

/** 已被新会话取代的失败只交给调用方，不再触发全局反馈。 */
export function supersededError(error: ApiError): ApiError {
  return apiError({
    kind: error.kind,
    code: error.code,
    message: error.message,
    retryable: error.retryable,
    status: error.status,
    requestId: error.requestId,
    cause: error.cause,
    ignoreGlobalFeedback: true
  })
}

/** 说明 normalizeFailure 的稳定结构与职责边界。 */
export function normalizeFailure(
  cause: unknown,
  timedOut: boolean,
  callerAborted: boolean
): ApiError {
  if (cause instanceof ApiError) return cause
  if (timedOut) {
    return apiError({
      kind: "timeout",
      code: "request.timeout",
      message: "The API request timed out.",
      retryable: true,
      cause
    })
  }
  if (callerAborted) {
    return cancelledError(cause)
  }
  return apiError({
    kind: "network",
    code: "network.failed",
    message: "The API request could not be completed.",
    retryable: true,
    cause
  })
}

/** 调用方取消始终归一为不可重试错误，不让自定义 reason 冒充网络失败。 */
export function cancelledError(cause: unknown): ApiError {
  return apiError({
    kind: "aborted",
    code: "request.aborted",
    message: "The API request was cancelled.",
    retryable: false,
    cause
  })
}

/** Ky 只负责 Fetch 传输；重试、截止时间和 HTTP 错误由现有请求上下文统一处理。 */
export function requestWithKy(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return ky(new Request(input, init), {
    retry: 0,
    timeout: false,
    totalTimeout: false,
    throwHttpErrors: false
  })
}
