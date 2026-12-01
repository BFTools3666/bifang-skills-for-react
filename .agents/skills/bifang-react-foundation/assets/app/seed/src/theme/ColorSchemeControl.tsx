import { NativeSelect, SegmentedControl, useMantineColorScheme } from "@mantine/core"
import { useTranslation } from "react-i18next"

/** 限制紧凑外观选择只在 Popup 使用。 */
interface ColorSchemeControlProps {
  compact?: boolean
}

/** 为当前页面提供跟随系统、亮色与暗色的可访问外观选择。 */
export function ColorSchemeControl({ compact = false }: ColorSchemeControlProps) {
  const { t } = useTranslation()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const data = [
    { value: "auto", label: t("colorSchemeAuto") },
    { value: "light", label: t("colorSchemeLight") },
    { value: "dark", label: t("colorSchemeDark") }
  ]
  const selectColorScheme = (value: string) => {
    if (value === "auto" || value === "light" || value === "dark") {
      setColorScheme(value)
    }
  }

  if (compact) {
    return (
      <NativeSelect
        label={t("colorSchemeLabel")}
        size="sm"
        data={data}
        value={colorScheme}
        onChange={(event) => selectColorScheme(event.currentTarget.value)}
      />
    )
  }

  return (
    <SegmentedControl
      aria-label={t("colorSchemeLabel")}
      value={colorScheme}
      onChange={selectColorScheme}
      data={data}
    />
  )
}
