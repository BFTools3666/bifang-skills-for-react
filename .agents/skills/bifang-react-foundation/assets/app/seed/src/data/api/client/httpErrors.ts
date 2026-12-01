import { ApiError } from "./httpClient"

/** 错误展示只保留可本地化的固定键与恢复能力，不持有 Token 或原始响应。 */
export interface HttpErrorPresentation {
  kind:
    | "authentication"
    | "forbidden"
    | "network"
    | "timeout"
    | "rate-limit"
    | "server"
    | "request"
    | "cancelled"
    | "superseded"
    | "unexpected"
  titleKey: string
  descriptionKey: string
  canRetry: boolean
}

/** 将所有失败映射为固定 UI 语义；认证与权限错误永不成为普通重试。 */
export function describeHttpError(error: unknown): HttpErrorPresentation {
  if (!(error instanceof ApiError)) {
    return {
      kind: "unexpected",
      titleKey: "routeErrorTitle",
      descriptionKey: "routeErrorDescription",
      canRetry: true
    }
  }
  if (error.ignoreGlobalFeedback) {
    return {
      kind: "superseded",
      titleKey: "httpSupersededTitle",
      descriptionKey: "httpSupersededDescription",
      canRetry: true
    }
  }
  if (error.kind === "aborted") {
    return {
      kind: "cancelled",
      titleKey: "httpCancelledTitle",
      descriptionKey: "httpCancelledDescription",
      canRetry: false
    }
  }
  if (error.status === 401) {
    return {
      kind: "authentication",
      titleKey: "httpAuthenticationTitle",
      descriptionKey: "httpAuthenticationDescription",
      canRetry: false
    }
  }
  if (error.status === 403) {
    return {
      kind: "forbidden",
      titleKey: "httpForbiddenTitle",
      descriptionKey: "httpForbiddenDescription",
      canRetry: false
    }
  }
  const kind =
    error.kind === "network" || error.kind === "timeout"
      ? error.kind
      : error.status === 429
        ? "rate-limit"
        : error.status !== undefined && error.status >= 500
          ? "server"
          : "request"
  const keys = {
    network: ["httpNetworkTitle", "httpNetworkDescription"],
    timeout: ["httpTimeoutTitle", "httpTimeoutDescription"],
    "rate-limit": ["httpRateLimitTitle", "httpRateLimitDescription"],
    server: ["httpServerTitle", "httpServerDescription"],
    request: ["httpRequestTitle", "httpRequestDescription"]
  } as const
  return { kind, titleKey: keys[kind][0], descriptionKey: keys[kind][1], canRetry: error.retryable }
}

/** 读取最多重试两次，未知错误与会话、权限、取消失败不自动重试；mutation 单独禁用。 */
export function retryHttpQuery(failureCount: number, error: unknown): boolean {
  return (
    failureCount < 2 &&
    error instanceof ApiError &&
    error.retryable &&
    !error.ignoreGlobalFeedback &&
    error.kind !== "aborted" &&
    error.status !== 401 &&
    error.status !== 403
  )
}
