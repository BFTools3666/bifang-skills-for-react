---
name: bifang-react-list-page
description: 为 Tauri、React Web 等 React + Mantine 宿主提供共用列表页模板：ListPage、数据表格、列设置、长文本单元格、选择状态，以及 URL/会话恢复、分页排序、响应校验、列偏好迁移纯函数和契约测试；宿主路由、数据源、存储注入和设计约束由各端列表能力负责。
---

# 共用 React 列表页模板

本能力维护与宿主无关的 React + Mantine 列表页实现。`react-web.list-view`、`tauri.list-view` 等端侧能力加载本能力，再按各自的路由、数据访问、窗口与设计规范适配。

## 资产

- 页面与组件：[`ListPage.template.tsx`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListPage.template.tsx)、[`ListDataTable.tsx`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListDataTable.tsx)、[`ListColumnSettings.tsx`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListColumnSettings.tsx)、[`ListTextCell.tsx`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListTextCell.tsx)、[`listPageTypes.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listPageTypes.ts)、`ListPage.module.css` 及其声明。
- 状态纯函数：[`listPageState.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listPageState.ts)（页码与页大小、排序、业务 ID、URL/会话初始状态、响应校验、结果范围、选择裁剪与播报）、[`listColumnPreferences.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listColumnPreferences.ts)（列契约、默认偏好、加载迁移与写回）、[`listPageStorage.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listPageStorage.ts)（注入式 `ListStorage`）、[`listSelectionState.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listSelectionState.ts)（单选、多选与页头选择）。
- 展示扩展：[`listColumnLayout.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listColumnLayout.ts) 提供列宽权重 `widthWeight`、等宽数字 `numeric` 校验与可选的浏览器 Storage 获取；宿主已有存储模块时改为注入该模块。
- 测试：[`ListPage.contracts.test.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListPage.contracts.test.ts) 与 [`listColumnLayout.test.ts`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/listColumnLayout.test.ts) 用 Node 原生 assert 覆盖纯函数；[`ListGrid.test.tsx`](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/assets/ListGrid.test.tsx) 是 Vitest + Testing Library 的组件测试起点。

## 使用

1. 确认下游实际使用 React 19.2+、`@mantine/core >=9.8.2 <10`、`@tanstack/react-query >=5.108.4 <6`；低于下界时先升级或实现并测试等价 fallback。
2. 按项目模块边界把资产放入一个共享列表模块，不复制为每页私有实现。`ListDataTable.tsx` 的 `@/layout/constants` 吸顶偏移与 Provider 的表格语义 Token 由宿主提供。
3. 宿主只适配路由 adapter、数据源、Storage 注入、文案和设计约束，不改写解析、校验、迁移与选择语义。确需改变时先修改本能力并同步各端。
4. 运行 `node --experimental-strip-types ListPage.contracts.test.ts`、`node --experimental-strip-types listColumnLayout.test.ts`、项目 typecheck 与组件测试。纳入 `tsc` 时在测试 tsconfig 启用 `allowImportingTsExtensions`。
