import type { ListStorage } from "./listPageStorage";

/** 列表表格在列契约之外的展示字段。 */
export interface ListColumnLayout {
  /** 相对列宽权重；不指定时均分可用宽度。 */
  widthWeight?: number;
  /** 使用等宽数字对齐。 */
  numeric?: boolean;
}

/** 校验桌面展示字段；列契约由 listColumnPreferences.ts 的 validateColumnContracts 校验。 */
export function validateListColumnLayout(
  columns: readonly ListColumnLayout[],
): void {
  if (
    columns.some(
      (column) =>
        column.widthWeight !== undefined &&
        (!Number.isSafeInteger(column.widthWeight) ||
          column.widthWeight < 1 ||
          column.widthWeight > 100),
    )
  ) {
    throw new Error("ListPage widthWeight must be an integer from 1 to 100");
  }
}

/** 返回宿主 WebView 或浏览器中可选的列表存储；不可用或受安全策略限制时返回 undefined。 */
export function getBrowserListStorage(
  kind: "session" | "local",
): ListStorage | undefined {
  try {
    if (typeof window === "undefined") return undefined;
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return undefined;
  }
}
