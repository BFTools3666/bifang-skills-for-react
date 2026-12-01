import type { MantineColorsTuple } from "@mantine/core"

/** 让自动黑白前景色在不透明品牌底色上满足普通文字 4.5:1 对比度。 */
export const BRAND_TEXT_LUMINANCE_THRESHOLD = 0.179

/** 以已校验的品牌色生成不同亮度的十阶主题色。 */
export function createBrandScale(primaryColor: string): MantineColorsTuple {
  const channels = [1, 3, 5].map((offset) =>
    Number.parseInt(primaryColor.slice(offset, offset + 2), 16)
  )
  const average = channels.reduce((sum, channel) => sum + channel, 0) / 3
  const balanced = channels.map((channel) =>
    average < 38
      ? Math.round(channel * 0.7 + 255 * 0.3)
      : average > 217
        ? Math.round(channel * 0.7)
        : channel
  )
  const shade = (target: number, weight: number) =>
    "#" +
    balanced
      .map((channel) =>
        Math.round(channel * (1 - weight) + target * weight)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  return [
    shade(255, 0.94),
    shade(255, 0.84),
    shade(255, 0.7),
    shade(255, 0.54),
    shade(255, 0.36),
    shade(255, 0.18),
    shade(0, 0),
    shade(0, 0.18),
    shade(0, 0.36),
    shade(0, 0.54)
  ]
}
