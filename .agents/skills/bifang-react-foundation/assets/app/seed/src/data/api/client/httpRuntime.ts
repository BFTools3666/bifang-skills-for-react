import {
  createHttpClient,
  type HttpClient,
  type HttpRequestOptions,
  type UnauthorizedHandler
} from "./httpClient"
import { clearHttpFeedback, reportHttpError } from "./httpFeedback"

let client: HttpClient | undefined
let authenticationHandler: UnauthorizedHandler | undefined

/** 在真实登录入口存在后由组合层注入；不存在时只呈现可见的重新认证状态。 */
export function configureUnauthorizedHandler(handler: UnauthorizedHandler): void {
  authenticationHandler = handler
}

/** 首次真实操作才校验配置；认证失效与其他错误共用安全反馈入口。 */
function currentClient(): HttpClient {
  client ??= createHttpClient({
    unauthorizedHandler: {
      handleUnauthorized: (error, context) => {
        if (context?.signal.aborted || context?.isCurrentSession() === false) return
        reportHttpError(error)
        return authenticationHandler?.handleUnauthorized(error, context)
      }
    },
    interceptors: { onError: reportHttpError }
  })
  return client
}

/** feature 和路由 loader 使用相同会话 owner，显式登录后自动向后续请求写入 Token。 */
export const applicationHttp: HttpClient = {
  /** 当前操作按反馈所有者处理失败并保留原始公开错误。 */
  async request(relativeUrl, init) {
    try {
      return await currentClient().request(relativeUrl, init)
    } catch (error) {
      if (init?.feedback !== "owner") reportHttpError(error)
      throw error
    }
  },
  /** 真实认证成功后建立新会话并清理失效提示。 */
  setAuthToken(token) {
    currentClient().setAuthToken(token)
    clearHttpFeedback()
  },
  /** 登出只清当前内存会话与提示，私有 Query cache 由认证 feature 清理。 */
  clearSession() {
    client?.clearSession()
    clearHttpFeedback()
  }
}

/** Query 拥有重试与最终反馈，自动重试的中间错误不污染全局 UI；会话仍由同一 client 拥有。 */
export function requestHttpQuery(
  relativeUrl: string,
  init: HttpRequestOptions = {}
): Promise<Response> {
  return applicationHttp.request(relativeUrl, { ...init, feedback: "owner" })
}
