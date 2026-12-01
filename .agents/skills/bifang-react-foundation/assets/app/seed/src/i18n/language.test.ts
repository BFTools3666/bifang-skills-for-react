// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest"
import { BRAND } from "../brand"
import {
  LANGUAGE_STORAGE_KEY,
  createLanguageController,
  initialApplicationLanguage,
  normalizeLanguage,
  /** 说明 LanguageRuntime 的稳定结构与职责边界。 */
  type LanguageRuntime,
  /** 说明 LanguageStorage 的稳定结构与职责边界。 */
  type LanguageStorage
} from "./language"

/** 说明 controlledRuntime 的稳定结构与职责边界。 */
function controlledRuntime(initialLanguage: string) {
  let language = initialLanguage
  const listeners = new Set<(language: string) => void>()
  const runtime: LanguageRuntime = {
    /** 说明当前方法的稳定职责与行为边界。 */
    get language() {
      return language
    },
    /** 说明当前方法的稳定职责与行为边界。 */
    get resolvedLanguage() {
      return language
    },
    /** 说明当前方法的稳定职责与行为边界。 */
    async changeLanguage(nextLanguage) {
      language = nextLanguage
      for (const listener of listeners) listener(nextLanguage)
    },
    /** 说明当前方法的稳定职责与行为边界。 */
    on(_event, listener) {
      listeners.add(listener)
    },
    /** 说明当前方法的稳定职责与行为边界。 */
    off(_event, listener) {
      listeners.delete(listener)
    }
  }
  return {
    runtime,
    /** 说明当前方法的稳定职责与行为边界。 */
    emit(nextLanguage: string) {
      language = nextLanguage
      for (const listener of listeners) listener(nextLanguage)
    }
  }
}

describe("application language", () => {
  /** 验证当前场景的核心成功或风险边界。 */
  test("normalizes supported language variants and falls back to English", () => {
    expect(LANGUAGE_STORAGE_KEY).toBe(BRAND.id + ":language:v1")
    expect(normalizeLanguage("zh-CN")).toBe("zh")
    expect(normalizeLanguage("EN_us")).toBe("en")
    expect(normalizeLanguage("fr-FR")).toBe("en")
    expect(normalizeLanguage(undefined)).toBe("en")
    expect(
      initialApplicationLanguage({
        storage: { getItem: () => "fr-FR", setItem: vi.fn() },
        storageKey: "example:language",
        navigatorLanguage: "zh-CN"
      })
    ).toBe("zh")
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("persists a project-scoped preference and reads language dynamically", async () => {
    const values = new Map<string, string>([["example:language", "zh-CN"]])
    const storage: LanguageStorage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    }
    const controlled = controlledRuntime("en")
    const documentElement = { lang: "en" }
    const controller = createLanguageController({
      runtime: controlled.runtime,
      storage,
      storageKey: "example:language",
      navigatorLanguage: "en-US",
      documentElement
    })

    await controller.ready()
    expect(controller.getRequestLanguage()).toBe("zh")
    expect(values.get("example:language")).toBe("zh")
    expect(documentElement.lang).toBe("zh")

    controlled.emit("en-GB")
    expect(controller.getRequestLanguage()).toBe("en")
    expect(values.get("example:language")).toBe("en")
    expect(documentElement.lang).toBe("en")

    await controller.changeLanguage("zh-TW")
    expect(controller.getRequestLanguage()).toBe("zh")
    expect(documentElement.lang).toBe("zh")
    controller.dispose()
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("survives unavailable browser storage", async () => {
    const storage: LanguageStorage = {
      getItem: () => {
        throw new Error("storage denied")
      },
      setItem: vi.fn(() => {
        throw new Error("storage denied")
      })
    }
    const controlled = controlledRuntime("zh-CN")
    expect(
      initialApplicationLanguage({
        storage,
        storageKey: "denied:language",
        navigatorLanguage: "zh-CN"
      })
    ).toBe("zh")
    const controller = createLanguageController({
      runtime: controlled.runtime,
      storage,
      navigatorLanguage: "en-US"
    })

    await expect(controller.ready()).resolves.toBeUndefined()
    expect(controller.getRequestLanguage()).toBe("en")
    await expect(controller.changeLanguage("en-US")).resolves.toBeUndefined()
    expect(controller.getRequestLanguage()).toBe("en")
  })
})
