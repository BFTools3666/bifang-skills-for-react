// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest"
import { getWebStorage } from "./webStorage"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.localStorage.clear()
  window.sessionStorage.clear()
})

/** 同名键在 local 与 session 中仍拥有独立生命周期与内容。 */
test("keeps local and session storage separate", () => {
  getWebStorage("local")?.setItem("preference", "persistent")
  getWebStorage("session")?.setItem("preference", "session")
  expect(window.localStorage.getItem("preference")).toBe("persistent")
  expect(window.sessionStorage.getItem("preference")).toBe("session")
})

/** 浏览器策略拒绝任一种 Storage 时安全返回缺席。 */
test("survives denied storage access", () => {
  vi.stubGlobal("window", {
    /** 模拟浏览器策略拒绝持久存储访问，不依赖测试环境属性描述符。 */
    get localStorage() {
      throw new Error("denied")
    },
    /** 模拟浏览器策略拒绝会话存储访问。 */
    get sessionStorage() {
      throw new Error("denied")
    }
  })
  expect(getWebStorage("local")).toBeUndefined()
  expect(getWebStorage("session")).toBeUndefined()
})

/** service worker 与 SSR 没有 Window，不能承诺 Web Storage 可用。 */
test("does not require a Window", () => {
  vi.stubGlobal("window", undefined)
  expect(getWebStorage("local")).toBeUndefined()
  expect(getWebStorage("session")).toBeUndefined()
})
