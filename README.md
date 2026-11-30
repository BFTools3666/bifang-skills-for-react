# bifang-skills-for-react

毕方 Harness 的共用 React 标准，适用于 Tauri 的 React 界面、React Web 与 Plasmo Extension 的 React UI。各端选择自己的运行入口、构建工具、依赖版本及宿主能力。

视觉方向、跨平台交互原型和设计复核沿用 Harness 的设计师能力。[跨平台视觉与交互设计](https://github.com/BFTools3666/bifang-harness/blob/main/.agents/skills/bifang-ui-visual-design/SKILL.md)

- [React 工程基线](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-foundation/SKILL.md) 统一组件、状态、交互与验证。
- [依赖与能力登记](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/pack.json) 提供 i18n、HTTP、API 契约与文档、身份会话、访问控制、存储、写入恢复与事件流入口。随实际需求选择这些能力。

共享前端能力的源码来自 React Web 与 Plasmo Extension 能力包。

## 在 Harness 中使用

在 [bifang-harness](https://github.com/BFTools3666/bifang-harness) 检出目录执行。

```sh
node scripts/harness.mjs packs sync --pack react
# 使用返回的 cache 路径作为 --cache-dir（查看全量地图时运行 packs sync）
node scripts/harness.mjs discover --pack react --cache-dir "$pack_cache"
node scripts/harness.mjs load --select react.foundation --cache-dir "$pack_cache"
```

现有 `react-web` 工程的共享能力旧 ID 仍可用于 Harness 计划及搜索。
