import { describe, expect, test } from "vitest"
import { createAppConfig } from "./environment.schema"

describe("application environment", () => {
  test("keeps beta explicit and applies publishing constraints", () => {
    const input = { appEnv: "beta", logLevel: "warn", requestTimeoutMs: "10000" }
    const apiBaseUrl = "https://beta-api.example.com"
    expect(createAppConfig({ ...input, apiBaseUrl }).environment).toBe("beta")
    expect(() => createAppConfig(input)).toThrow()
    expect(() => createAppConfig({ ...input, apiBaseUrl, logLevel: "debug" })).toThrow()
  })

  /** 正式运行拒绝空地址及远端 HTTP，允许明确配置的本机回环 HTTP。 */
  test("allows deferred APIs only outside release runtime", () => {
    for (const appEnv of ["dev", "test"]) {
      expect(
        createAppConfig({ appEnv, apiBaseUrl: "", logLevel: "info", requestTimeoutMs: "10000" })
          .apiBaseUrl
      ).toBe("")
    }
    for (const apiBaseUrl of [undefined, "", "http://api.example.com"]) {
      expect(() =>
        createAppConfig({
          appEnv: "release",
          apiBaseUrl,
          logLevel: "warn",
          requestTimeoutMs: "10000"
        })
      ).toThrow()
    }
    for (const apiBaseUrl of [
      "http://127.0.0.1:8123",
      "http://localhost:8123",
      "http://[::1]:8123"
    ]) {
      expect(
        createAppConfig({
          appEnv: "release",
          apiBaseUrl,
          logLevel: "warn",
          requestTimeoutMs: "10000"
        }).apiBaseUrl
      ).toBe(apiBaseUrl)
    }
    for (const apiBaseUrl of [
      "http://localhost.example.com",
      "http://192.168.1.2:8123",
      "http://127.0.0.1:8123?token=x",
      "http://user@localhost:8123"
    ]) {
      expect(() =>
        createAppConfig({
          appEnv: "release",
          apiBaseUrl,
          logLevel: "warn",
          requestTimeoutMs: "10000"
        })
      ).toThrow()
    }
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("parses a complete typed configuration", () => {
    expect(
      createAppConfig({
        appEnv: "test",
        apiBaseUrl: "https://test-api.example.com/v1/",
        logLevel: "info",
        requestTimeoutMs: "10000"
      })
    ).toEqual({
      environment: "test",
      apiBaseUrl: "https://test-api.example.com/v1",
      logLevel: "info",
      requestTimeoutMs: 10000
    })
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("rejects an unsafe or incomplete release configuration", () => {
    expect(() =>
      createAppConfig({
        appEnv: "release",
        apiBaseUrl: "http://api.example.com?token=unsafe",
        logLevel: "debug",
        requestTimeoutMs: "0"
      })
    ).toThrow()
  })
})
