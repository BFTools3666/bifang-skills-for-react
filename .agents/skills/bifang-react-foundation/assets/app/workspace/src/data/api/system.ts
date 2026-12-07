import { requestHttpQuery } from "./client/httpRuntime"

/** 实际请求自建服务的健康接口；服务直接返回资源本身，不保存结果缓存或生成假健康状态。 */
export async function readServiceHealth(signal?: AbortSignal): Promise<void> {
  const response = await requestHttpQuery("api/v1/system/health-check", { signal })
  const value: unknown = await response.json()
  if (
    value === null ||
    typeof value !== "object" ||
    typeof (value as { version?: unknown }).version !== "string"
  ) {
    throw new Error("invalid_service_health_response")
  }
}
