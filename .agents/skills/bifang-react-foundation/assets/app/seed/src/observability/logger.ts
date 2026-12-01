import { APP_CONFIG } from "../config/environment"
import { isReleaseStage, type AppConfig, type LogLevel } from "../config/environment.schema"

/** 说明 LogContext 的稳定结构与职责边界。 */
export type LogContext = Record<string, unknown>

/** 说明 LogEntry 的稳定结构与职责边界。 */
export interface LogEntry {
  timestamp: string
  level: LogLevel
  scope: string
  event: string
  environment: AppConfig["environment"]
  context?: LogContext
}

/** 说明 LogSink 的稳定结构与职责边界。 */
export interface LogSink {
  /** 说明当前方法的稳定职责与行为边界。 */
  write(entry: LogEntry): void
}

/** 说明 LoggerOptions 的稳定结构与职责边界。 */
interface LoggerOptions {
  config?: Readonly<AppConfig>
  sink?: LogSink
  now?: () => Date
}

const LEVEL_WEIGHT: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const SENSITIVE_KEY = /authorization|token|cookie|password|secret|api[-_]?key/i
const RELEASE_ALLOWED_KEYS = new Set([
  "correlationId",
  "requestId",
  "status",
  "code",
  "durationMs",
  "reason",
  "retryable",
  "surface",
  "component",
  "url",
  "error"
])
const RELEASE_NESTED_KEYS = new Set(["name", "message", "status", "code", "reason", "retryable"])
const RELEASE_BUILD = isReleaseStage(APP_CONFIG.environment)
const MAX_DEPTH = 5
const MAX_ARRAY_ITEMS = 50
const MAX_STRING_LENGTH = 1000

const DEFAULT_SINK: LogSink = {
  /** 说明当前方法的稳定职责与行为边界。 */
  write(entry) {
    if (entry.level === "error") console.error(entry)
    else if (entry.level === "warn") console.warn(entry)
    else if (!RELEASE_BUILD && entry.level === "info") console.info(entry)
    else if (!RELEASE_BUILD) console.debug(entry)
  }
}

/** 说明 sanitizeString 的稳定结构与职责边界。 */
function sanitizeString(value: string, release: boolean): string {
  let sanitized = value.length > MAX_STRING_LENGTH ? value.slice(0, MAX_STRING_LENGTH) + "…" : value
  if (!release) return sanitized
  sanitized = sanitized
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b((?:token|secret|password|api[-_]?key)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\/(?:Users|home)\/[^/\s]+/g, "[LOCAL_PATH]")
    .replace(/[A-Za-z]:\\Users\\[^\\\s]+/g, "[LOCAL_PATH]")
  return sanitized.replace(/https?:\/\/[^\s]+/g, (candidate) => {
    try {
      const url = new URL(candidate)
      return url.origin + url.pathname
    } catch {
      return "[URL]"
    }
  })
}

/** 说明 sanitizeValue 的稳定结构与职责边界。 */
function sanitizeValue(
  value: unknown,
  release: boolean,
  seen: WeakSet<object>,
  depth: number
): unknown {
  if (value === null || typeof value === "number" || typeof value === "boolean") return value
  if (typeof value === "string") return sanitizeString(value, release)
  if (typeof value === "bigint") return value.toString()
  if (value === undefined || typeof value === "function" || typeof value === "symbol") {
    return undefined
  }
  if (depth >= MAX_DEPTH) return "[MaxDepth]"
  if (value instanceof Date) return value.toISOString()
  if (value instanceof Error) {
    const error: LogContext = {
      name: value.name,
      message: sanitizeString(value.message, release)
    }
    if (!release) {
      if (value.stack !== undefined) error.stack = sanitizeString(value.stack, false)
      if (value.cause !== undefined)
        error.cause = sanitizeValue(value.cause, false, seen, depth + 1)
    }
    return error
  }
  if (typeof value !== "object") return String(value)
  if (seen.has(value)) return "[Circular]"
  seen.add(value)
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, release, seen, depth + 1))
  }
  const result: LogContext = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY.test(key)) result[key] = "[REDACTED]"
    else if (release && !RELEASE_NESTED_KEYS.has(key)) continue
    else {
      const sanitized = sanitizeValue(child, release, seen, depth + 1)
      if (sanitized !== undefined) result[key] = sanitized
    }
  }
  return result
}

/** 说明 sanitizeContext 的稳定结构与职责边界。 */
function sanitizeContext(
  context: LogContext | undefined,
  release: boolean
): LogContext | undefined {
  if (context === undefined) return undefined
  const result: LogContext = {}
  const seen = new WeakSet<object>()
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEY.test(key)) {
      result[key] = "[REDACTED]"
      continue
    }
    if (release && !RELEASE_ALLOWED_KEYS.has(key)) continue
    const sanitized = sanitizeValue(value, release, seen, 0)
    if (sanitized !== undefined) result[key] = sanitized
  }
  return Object.keys(result).length === 0 ? undefined : result
}

/** 说明 stableName 的稳定结构与职责边界。 */
function stableName(value: string, fallback: string): string {
  return /^[a-z][a-z0-9_.-]*$/.test(value) ? value : fallback
}

/** 说明 createLogger 的稳定结构与职责边界。 */
export function createLogger(scope: string, options: LoggerOptions = {}) {
  const config = options.config ?? APP_CONFIG
  const sink = options.sink ?? DEFAULT_SINK
  const now = options.now ?? (() => new Date())
  const safeScope = stableName(scope, "invalid_scope")

  /** 说明 emit 的稳定结构与职责边界。 */
  function emit(level: LogLevel, event: string, context?: LogContext): void {
    try {
      const configuredWeight = LEVEL_WEIGHT[config.logLevel] ?? LEVEL_WEIGHT.warn
      const minimumWeight =
        isReleaseStage(config.environment)
          ? Math.max(configuredWeight, LEVEL_WEIGHT.warn)
          : configuredWeight
      if (LEVEL_WEIGHT[level] < minimumWeight) return
      const entry: LogEntry = {
        timestamp: now().toISOString(),
        level,
        scope: safeScope,
        event: stableName(event, "invalid_event"),
        environment: config.environment
      }
      const safeContext = sanitizeContext(context, isReleaseStage(config.environment))
      if (safeContext !== undefined) entry.context = safeContext
      sink.write(entry)
    } catch {
      // Logging must not break the application path it observes.
    }
  }

  return {
    debug: (event: string, context?: LogContext) => emit("debug", event, context),
    info: (event: string, context?: LogContext) => emit("info", event, context),
    warn: (event: string, context?: LogContext) => emit("warn", event, context),
    error: (event: string, context?: LogContext) => emit("error", event, context)
  }
}
