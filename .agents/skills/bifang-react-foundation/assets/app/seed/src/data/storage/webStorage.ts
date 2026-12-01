/** 区分持久偏好与当前标签页会话，不混淆两者生命周期。 */
export type WebStorageKind = "local" | "session"

/** 在无 Window 的执行上下文或浏览器拒绝访问时返回缺席，不伪造持久化成功。 */
export function getWebStorage(kind: WebStorageKind): Storage | undefined {
  try {
    if (typeof window === "undefined") return undefined
    return kind === "local" ? window.localStorage : window.sessionStorage
  } catch {
    return undefined
  }
}
