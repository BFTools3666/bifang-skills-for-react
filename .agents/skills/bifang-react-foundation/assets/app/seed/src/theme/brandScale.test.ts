import { expect, test } from "vitest"
import { BRAND_TEXT_LUMINANCE_THRESHOLD, createBrandScale } from "./brandScale"

/** 验证中间品牌色和极端输入都生成可区分的十阶色。 */
test("creates distinct light and dark brand shades", () => {
  for (const color of ["#5B5BD6", "#000000", "#FFFFFF"]) {
    const shades = createBrandScale(color)
    expect(shades).toHaveLength(10)
    expect(new Set(shades).size).toBe(10)
    expect(shades.every((shade) => /^#[0-9a-f]{6}$/u.test(shade))).toBe(true)
  }
  expect(createBrandScale("#5B5BD6")[6]).toBe("#5b5bd6")
})

/** 验证合法品牌色的所有填充色阶均可配出 AA 普通文字对比度。 */
test("keeps automatic brand text contrast above 4.5 to 1", () => {
  for (const color of [
    "#FF0000",
    "#808080",
    "#777777",
    "#000000",
    "#FFFFFF",
    "#00FF00",
    "#0000FF"
  ]) {
    for (const shade of createBrandScale(color)) {
      // 按 WCAG 相对亮度公式独立计算，避免测试复用主题选择实现。
      const linearChannel = (offset: number) => {
        const channel = Number.parseInt(shade.slice(offset, offset + 2), 16) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      }
      const background =
        linearChannel(1) * 0.2126 + linearChannel(3) * 0.7152 + linearChannel(5) * 0.0722
      const contrast =
        background > BRAND_TEXT_LUMINANCE_THRESHOLD
          ? (background + 0.05) / 0.05
          : 1.05 / (background + 0.05)
      expect(contrast, color + " " + shade).toBeGreaterThanOrEqual(4.5)
    }
  }
})
