import { localStorageColorSchemeManager } from "@mantine/core"
import { BRAND } from "../../brand"

/** 复用 Mantine 的异常处理与跨页面订阅，保留既有外观偏好键。 */
export const colorSchemeManager = localStorageColorSchemeManager({
  key: BRAND.id + ":color-scheme:v1"
})
