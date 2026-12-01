export const APPLICATION_ENVIRONMENTS = ["dev", "test", "beta", "release"] as const

export function isReleaseStage(stage: string | undefined): stage is "beta" | "release" {
  return stage === "beta" || stage === "release"
}
/** 创建时明确服务归属，只有纯本地项目不要求远端地址。 */
const REMOTE_API_REQUIRED = false
/** 说明 LOG_LEVELS 的稳定结构与职责边界。 */
export const LOG_LEVELS = ["debug", "info", "warn", "error"] as const

/** 说明 ApplicationEnvironment 的稳定结构与职责边界。 */
export type ApplicationEnvironment = (typeof APPLICATION_ENVIRONMENTS)[number]
/** 说明 LogLevel 的稳定结构与职责边界。 */
export type LogLevel = (typeof LOG_LEVELS)[number]

/** 说明 AppConfig 的稳定结构与职责边界。 */
export interface AppConfig {
  environment: ApplicationEnvironment
  apiBaseUrl: string
  logLevel: LogLevel
  requestTimeoutMs: number
}

/** 说明 AppConfigInput 的稳定结构与职责边界。 */
export interface AppConfigInput {
  appEnv?: string
  apiBaseUrl?: string
  logLevel?: string
  requestTimeoutMs?: string
}

/** 说明 normalizeBaseUrl 的稳定结构与职责边界。 */
function normalizeBaseUrl(value: string | undefined, environment: ApplicationEnvironment): string {
  if (value === undefined || value.trim() === "") {
    if (REMOTE_API_REQUIRED && isReleaseStage(environment))
      throw new Error("API_BASE_URL is required for " + environment)
    return ""
  }
  if (!REMOTE_API_REQUIRED) throw new Error("Local projects must not configure a remote API")
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error("API_BASE_URL must be an absolute http/https URL")
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("API_BASE_URL must use http or https")
  }
  // 仅允许浏览器与 Server 同机时使用 HTTP；远端仍要求 HTTPS。
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  if (isReleaseStage(environment) && url.protocol !== "https:" && !loopback) {
    throw new Error("API_BASE_URL must use https in " + environment + " (loopback HTTP is allowed)")
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("API_BASE_URL must not contain credentials")
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("API_BASE_URL must not contain query parameters or fragments")
  }
  return url.toString().replace(/\/$/, "")
}

/** 说明 createAppConfig 的稳定结构与职责边界。 */
export function createAppConfig(input: AppConfigInput): Readonly<AppConfig> {
  if (!APPLICATION_ENVIRONMENTS.includes(input.appEnv as ApplicationEnvironment)) {
    throw new Error("APP_ENV must be dev, test, beta, or release")
  }
  const environment = input.appEnv as ApplicationEnvironment
  if (!LOG_LEVELS.includes(input.logLevel as LogLevel)) {
    throw new Error("LOG_LEVEL must be debug, info, warn, or error")
  }
  if (isReleaseStage(environment) && input.logLevel !== "warn" && input.logLevel !== "error") {
    throw new Error("LOG_LEVEL must be warn or error for " + environment)
  }
  if (input.requestTimeoutMs === undefined || !/^[1-9]\d*$/.test(input.requestTimeoutMs)) {
    throw new Error("REQUEST_TIMEOUT_MS must be a positive integer")
  }
  const requestTimeoutMs = Number(input.requestTimeoutMs)
  if (requestTimeoutMs < 1000 || requestTimeoutMs > 120000) {
    throw new Error("REQUEST_TIMEOUT_MS must be between 1000 and 120000")
  }
  return Object.freeze({
    environment,
    apiBaseUrl: normalizeBaseUrl(input.apiBaseUrl, environment),
    logLevel: input.logLevel as LogLevel,
    requestTimeoutMs
  })
}
