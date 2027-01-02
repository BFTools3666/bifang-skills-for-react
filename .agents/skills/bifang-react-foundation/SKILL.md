---
name: bifang-react-foundation
description: 使用 React 的宿主共用的实现基线。用于实施和验证 JSX/TSX 组件、Provider、状态所有权、类型化数据、交互和翻译。
---

# React 工程基线

组件按已启用的 `ui.foundation` 建立语义变体。主题、悬停、选中和焦点共用状态映射，避免组件库默认样式覆盖。数值按角色设置 tabular-nums，图标保留固定槽和无障碍名称。按容器剩余空间回流，弹层关闭由组件恢复焦点，数据刷新保持稳定键。实际宿主另验渲染。

复用 npm 库时，按[React 组件、Hook 与派生计算](references/react-library-reuse.md)核对状态归属、清理时机与结果顺序。

长列表、内存上涨或频繁重绘时查[渲染与资源测量](references/render-efficiency.md)。

读取异步结果、切换范围或恢复前台时，先确认[查询归属与结果有效期](references/async-consistency.md)。定时器按绝对期限分段唤醒时，按该指南分别验证正常刷新与失败重试的时钟和预算。

外部组件的容器延迟挂载、替换或移除时，按[React DOM 节点与实例清理](references/dom-lifecycle.md)接入。

Harness 入口 `load --select react.foundation`。

从实际 React 成员的 `package.json`、锁文件和应用入口确认 Provider、路由、数据和验证工具。从宿主能力读取启动、持久化、原生桥接、浏览器权限及版本范围。

| 状态 | 归属 |
| --- | --- |
| 局部交互和临时输入 | React 组件或其 feature |
| 导航和已确认可分享参数 | 项目的类型化 Router |
| 异步数据、缓存、失效和请求生命周期 | 项目已有的 Query/数据层 |
| 跨组件纯客户端状态 | 已声明的状态容器，例如 Jotai，Provider/store 放在其所有者的生命周期内 |
| 主题和语言 | 各自的主题 Provider 与 i18n 实例，采用宿主已声明的偏好存储 |
| 权威业务数据、校验与迁移 | 领域 API、Core 或服务 |

- 从拥有者派生视图。Router、Query 和共享 store 各自保存自己的状态，避免在 effect 中双向同步或复制缓存。接入新的异步资源时消费取消信号，按 Query 键隔离资源与作用域。按真实需求覆盖加载、空态、出错和恢复。
- 通过受类型约束的领域 API 接入 HTTP 或原生桥。外部值先校验，再进入组件和缓存。事件、loader 与 mutation 负责界面交互及调用生命周期，业务校验与结果归属交给真实拥有者。
- 根 Provider、主题和语义令牌复用宿主入口。使用 Mantine 时由一个根 `MantineProvider` 提供主题。复用现有语义组件与布局原语。动作绑定到实际拥有动作的按钮、链接、开关或复选框。行、单元格或卡片内的控件独立接收用户操作，父级有独立动作时处理事件传播并核对键盘、焦点和可访问名称。
- 用功能域翻译 key 与已初始化的 i18n 实例呈现用户文案。提取或迁移 React 文案时加载 `react.i18n`。
- 在实际 React 成员用清单和锁文件指定的本地依赖、测试及类型检查脚本复核受影响行为，例如通过 Testing Library 验证用户可见结果。选择各端打包时按其入口检查实际构建。
- 升级时核对[依赖候选与兼容范围](references/registry-candidates.json)。React 与 React DOM、Mantine Core 与 Hooks、i18next 与 react-i18next 成对升级。使用文件路由时一起核对 TanStack Router、CLI 与 Vite 插件的版本约束。Node.js 类型与最低支持的运行时主版本保持一致。
- 使用 TypeScript 7 的模板按 `templateOverrides` 锁定编译器版本。启用 `typescript-eslint` 或调用 `createSourceFile` 等旧编译器 API 时，先检查兼容范围。当前 `typescript-eslint` 要求 TypeScript 低于 6.1，这类项目使用 `npm.typescript` 的 6.0 兼容线。用成员声明的 pnpm 更新锁文件，再以冻结锁文件方式安装并运行类型检查、测试与构建。

通用界面语义和数据网格见 `ui.foundation`。视觉方向和交互原型使用 Harness 设计师的 `ui.visual-design`。宿主专项列表和筛选状态恢复使用项目已选择的端能力。
