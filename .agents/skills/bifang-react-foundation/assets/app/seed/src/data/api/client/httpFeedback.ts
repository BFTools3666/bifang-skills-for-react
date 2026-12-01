import { atom, getDefaultStore } from "jotai"
import { ApiError } from "./httpClient"
import { describeHttpError, type HttpErrorPresentation } from "./httpErrors"

/** 当前入口唯一的安全反馈投影，执行上下文之间不共享该 atom。 */
export const httpFeedbackAtom = atom<HttpErrorPresentation | null>(null)
let currentReference: WeakRef<object> | undefined
let currentPrimitive: unknown

/** 相同错误或相同展示语义只播报一次，取消和旧会话失败保持安静。 */
export function reportHttpError(error: unknown): void {
  if (error instanceof ApiError && (error.kind === "aborted" || error.ignoreGlobalFeedback)) return
  const reference =
    (typeof error === "object" && error !== null) || typeof error === "function" ? error : undefined
  const presentation = describeHttpError(error)
  const store = getDefaultStore()
  const current = store.get(httpFeedbackAtom)
  // 同语义不重复播报，但最新失败仍独立拥有清理权，旧局部状态不能清掉新错误。
  currentReference = reference === undefined ? undefined : new WeakRef(reference)
  currentPrimitive = reference === undefined ? error : undefined
  if (current?.kind === presentation.kind && current.canRetry === presentation.canRetry) return
  store.set(httpFeedbackAtom, presentation)
}

/** 局部或路由状态已接管同一错误时清理全局反馈，其他并发错误不受影响。 */
export function clearHttpFeedback(...errors: [] | [unknown]): void {
  const store = getDefaultStore()
  if (
    errors.length === 0 ||
    (currentReference === undefined
      ? Object.is(currentPrimitive, errors[0])
      : currentReference.deref() === errors[0])
  ) {
    currentReference = undefined
    currentPrimitive = undefined
    store.set(httpFeedbackAtom, null)
  }
}
