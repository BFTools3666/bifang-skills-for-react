import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "vitest"

if (typeof window !== "undefined") {
  /** Vitest 无全局 hook 时仍逐测试清理 DOM，避免旧页面污染后续断言。 */
  afterEach(() => cleanup())
  // 为 Node 与 jsdom 的不同 localStorage 实现提供一致的偏好持久化测试边界。
  const storedValues = new Map<string, string>()
  const testStorage: Storage = {
    /** 返回测试用本地存储的条目数。 */
    get length() {
      return storedValues.size
    },
    clear: () => storedValues.clear(),
    getItem: (key) => storedValues.get(key) ?? null,
    key: (index) => [...storedValues.keys()][index] ?? null,
    removeItem: (key) => {
      storedValues.delete(key)
    },
    setItem: (key, value) => {
      storedValues.set(key, value)
    }
  }
  Object.defineProperty(window, "localStorage", { configurable: true, value: testStorage })
  vi.stubGlobal("localStorage", testStorage)
  Object.defineProperty(window, "scrollTo", { configurable: true, value: () => undefined })
}

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false
    })
  })
}

if (typeof window !== "undefined" && typeof globalThis.ResizeObserver !== "function") {
  class TestResizeObserver implements ResizeObserver {
    readonly #callback: ResizeObserverCallback

    constructor(callback: ResizeObserverCallback) {
      this.#callback = callback
    }

    disconnect(): void {}

    observe(target: Element): void {
      this.#callback(
        [
          {
            target,
            contentRect: target.getBoundingClientRect(),
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: []
          } as unknown as ResizeObserverEntry
        ],
        this
      )
    }

    unobserve(): void {}
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    writable: true,
    value: TestResizeObserver
  })
}

if (
  typeof window !== "undefined" &&
  typeof window.Element.prototype.scrollIntoView !== "function"
) {
  Object.defineProperty(window.Element.prototype, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: () => undefined
  })
}
