# 数据层

API 与 Cookie、LocalStorage、SessionStorage、Memory、IndexedDB 的访问统一归入本目录，详细规则见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md) §1.1–1.3。

- `api/client/`：Ky HTTP、`Authorization: Bearer`、`X-Lang`、逐请求 `X-Request-Id` 与 RFC 9457 错误边界；Token 默认留在当前 client 的上下文内存；仅明确选择 Web 身份认证持久化方案时由 feature 按根规范的范围例外持久化会话凭据。
- `api/<domain>/`：按真实业务域组织类型、REST 主交互与真实响应校验。
- `api/graphql/`：真实 Schema 出现后仅放列表、其他带业务查询条件的 GET 类读取及生成文档；初始化不生成该目录或假端点。
- `storage/`：浏览器存储访问与领域持久化；各机制保持独立生命周期。

UI、分页和 i18n 保留呈现与状态职责，存储访问经本层完成。TanStack Query 统一管理 REST/GraphQL 有限读取的请求前缓存与服务器状态，Jotai 只管理客户端交互状态。feature Query options、QueryClient 复用与新鲜度见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md) §2.7；持久存储不自动保存 Query 结果副本。

本地能力直接真实实现，不要求 BaseURL；纯业务逻辑留在 feature，真实存储访问经 `storage/`。未配置或不可达的服务明确失败，产品运行不生成业务 Mock，详细分工见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md) §3.1。
