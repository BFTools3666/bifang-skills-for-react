# React 插值、复数与语言回退

先用实际成员的 i18n 入口判断语言代码、默认 namespace 和回退语言。当前 React Web、Plasmo 与 Tauri React 种子均使用现有的 i18next 实例和英文回退。[React Web 入口](https://github.com/BFTools3666/bifang-skills-for-react-web/blob/main/.agents/skills/bifang-react-web-app/assets/seed/src/i18n/index.ts)与 [Plasmo React 入口](https://github.com/BFTools3666/bifang-skills-for-plasmo-extension/blob/main/.agents/skills/bifang-plasmo-extension-app/assets/seed/src/i18n.ts)使用共用 `initializeLanguage` 更新根文档语言和已确认的偏好。Tauri 的系统语言和原生菜单沿用 [宿主接线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md)。

## 在一个功能域内新增文案

下例示意把键合入成员的 `en.translation.notes` 和 `zh.translation.notes`。新建 namespace 只沿用成员已有的组织方式，并在组件显式选择相同 namespace。

```ts
export const enNotes = {
  greeting: "Notes for {{name}}",
  count_zero: "No notes",
  count_one: "{{count}} note",
  count_other: "{{count}} notes",
  emptyHint: "Create a note to get started."
}

export const zhNotes = {
  greeting: "{{name}}的笔记",
  count_zero: "暂无笔记",
  count_other: "{{count}} 条笔记"
}
```

组件使用已有的 `useTranslation("translation")`，把 `t("notes.greeting", { name })` 和 `t("notes.count", { count })` 作为普通 JSX 文本。保留完整句子，由翻译决定参数位置。用数字 `count` 让 i18next 选择复数形式。英文需要 `_one` 和 `_other`，中文用 `_other`，`_zero` 在本例提供专有空态文案。已有 React 插值可依赖 React 的文本转义，用户输入仍通过普通文本节点渲染。

## 沿用种子的测试方式

在成员中使用现有 Vitest 和 Testing Library。用被测组件及真实 i18n 入口测试初始语言、语言切换（已有时）、`document.documentElement.lang`、占位符、复数和可访问名称。测试不可用测试替身覆盖 i18next 复数机制。单测可用 `getFixedT` 检查同一资源在每种语言的实际结果，避免在并行测试修改共享语言状态。

下列断言假定测试导入成员 i18n 入口，并且上述资源装配完毕。示例未声明中文的 `emptyHint` 键，用来验证缺失键回退。产品缺译按成员规则记录。

```ts
const english = i18n.getFixedT("en", "translation")
const chinese = i18n.getFixedT("zh", "translation")

expect(english("notes.count", { count: 0 })).toBe("No notes")
expect(english("notes.count", { count: 1 })).toBe("1 note")
expect(english("notes.count", { count: 2 })).toBe("2 notes")
expect(chinese("notes.count", { count: 2 })).toBe("2 条笔记")
expect(chinese("notes.greeting", { name: "小方" })).toBe("小方的笔记")
expect(chinese("notes.emptyHint")).toBe("Create a note to get started.")
```

官方约定见 [i18next 回退](https://www.i18next.com/principles/fallback)、[插值](https://www.i18next.com/translation-function/interpolation)和 [复数](https://www.i18next.com/translation-function/plurals)。
