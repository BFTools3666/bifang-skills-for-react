import { describe, expect, test } from "vitest"
import type { AppConfig } from "../config/environment.schema"
import { createLogger, type LogEntry } from "./logger"

/** 说明 config 的稳定结构与职责边界。 */
function config(environment: AppConfig["environment"], logLevel: AppConfig["logLevel"]): AppConfig {
  return {
    environment,
    apiBaseUrl: "https://api.example.com",
    logLevel,
    requestTimeoutMs: 10000
  }
}

describe("structured logger", () => {
  /** 验证当前场景的核心成功或风险边界。 */
  test("emits development detail safely and survives circular data", () => {
    const entries: LogEntry[] = []
    const circular: Record<string, unknown> = { value: "safe", token: "private" }
    circular.self = circular
    const logger = createLogger("bootstrap", {
      config: config("dev", "debug"),
      sink: { write: (entry) => entries.push(entry) },
      now: () => new Date("2026-08-10T00:00:00.000Z")
    })

    logger.debug("application_started", { details: circular })

    expect(entries).toHaveLength(1)
    expect(entries[0]?.context).toEqual({
      details: { value: "safe", token: "[REDACTED]", self: "[Circular]" }
    })
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("suppresses low-level release logs and strips unnecessary or sensitive context", () => {
    const entries: LogEntry[] = []
    const error = new Error("failed under /Users/example/private")
    const logger = createLogger("query", {
      config: config("release", "warn"),
      sink: { write: (entry) => entries.push(entry) },
      now: () => new Date("2026-08-10T00:00:00.000Z")
    })

    logger.debug("debug_sentinel", { token: "do-not-ship" })
    logger.info("info_sentinel", { details: "do-not-ship" })
    logger.warn("request_failed", {
      requestId: "request-1",
      token: "secret",
      url: "https://api.example.com/items?token=secret#private",
      details: "release noise",
      body: { password: "secret" },
      reason: { code: "timeout", responseBody: { email: "private@example.com" } },
      error
    })

    expect(entries).toHaveLength(1)
    expect(entries[0]?.context).toEqual({
      requestId: "request-1",
      token: "[REDACTED]",
      url: "https://api.example.com/items",
      reason: { code: "timeout" },
      error: { name: "Error", message: "failed under [LOCAL_PATH]/private" }
    })
  })

  /** 验证当前场景的核心成功或风险边界。 */
  test("never lets hostile context, clocks, or sinks break the observed path", () => {
    const revoked = Proxy.revocable({}, {})
    revoked.revoke()
    const logger = createLogger("Invalid Scope", {
      config: config("dev", "debug"),
      sink: {
        write: () => {
          throw new Error("sink failed")
        }
      },
      now: () => new Date(Number.NaN)
    })

    expect(() => logger.error("Invalid Event", { error: revoked.proxy })).not.toThrow()
  })
})
