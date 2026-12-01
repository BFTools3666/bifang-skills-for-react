import { getWebStorage } from "./webStorage"

/** 列身份与默认宽度由真实表格定义。 */
export interface ColumnDefinition {
  id: string
  label: string
  required?: boolean
  width: number
}
/** 第一版偏好只保存显示列和已明确启用的列宽。 */
export interface ColumnPreferences {
  version: 1
  hidden: string[]
  widths: Record<string, number>
}
/** 列宽限制保证内容可读且不会被损坏偏好无限撑开。 */
export function columnWidth(value: number): number {
  return Math.min(640, Math.max(96, Math.round(value)))
}
/** 从未知值恢复有效列，始终显示主业务列和操作列。 */
export function normalizeColumns(
  value: unknown,
  columns: readonly ColumnDefinition[]
): ColumnPreferences {
  const defaults: ColumnPreferences = { version: 1, hidden: [], widths: {} }
  for (const column of columns) defaults.widths[column.id] = columnWidth(column.width)
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1)
    return defaults
  if ("hidden" in value && Array.isArray(value.hidden)) {
    const hidden: unknown[] = value.hidden
    defaults.hidden = columns
      .filter((column) => !column.required && hidden.includes(column.id))
      .map((column) => column.id)
  }
  if ("widths" in value && value.widths && typeof value.widths === "object") {
    const widths = value.widths
    for (const column of columns) {
      const width: unknown = Object.getOwnPropertyDescriptor(widths, column.id)?.value
      if (typeof width === "number" && Number.isFinite(width))
        defaults.widths[column.id] = columnWidth(width)
    }
  }
  return defaults
}
/** 拒绝存储、损坏 JSON 或未知版本时回退当前定义；不伪造持久化成功。 */
export function readColumns(key: string, columns: readonly ColumnDefinition[]): ColumnPreferences {
  try {
    const raw = getWebStorage("local")?.getItem(key)
    return normalizeColumns(raw && raw.length < 8192 ? JSON.parse(raw) : null, columns)
  } catch {
    return normalizeColumns(null, columns)
  }
}
/** 保存失败时保持本次界面的内存偏好，不影响业务操作。 */
export function writeColumns(key: string, value: ColumnPreferences): void {
  try {
    getWebStorage("local")?.setItem(key, JSON.stringify(value))
  } catch {
    /* 存储拒绝不撤销内存操作。 */
  }
}
