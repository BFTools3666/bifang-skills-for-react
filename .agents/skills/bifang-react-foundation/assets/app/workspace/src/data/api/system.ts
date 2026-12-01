import { requestHttpQuery } from "./client/httpRuntime"

/** 实际请求自建 Go 服务，不保存结果缓存或生成假健康状态。 */
export async function readServiceHealth(signal?: AbortSignal): Promise<void> {
  const response = await requestHttpQuery("api/v1/system/health-check", { signal })
  const value: unknown = await response.json()
  if (!value || typeof value !== "object" || !("model" in value) || !("data" in value)) {
    throw new Error("invalid_service_health_response")
  }
}
