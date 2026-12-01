# API 模块边界

不含业务接口的 `client/httpClient.ts` 负责受管 Ky 传输、请求/响应/错误拦截、安全凭据写入、401/403、超时与取消。功能模块共享惰性 `applicationHttp`；Query 读取使用 `requestHttpQuery`，避免中间重试留下错误提示。局部/路由恢复与全局反馈使用相同的固定 i18next 分类；不得用页面内直接请求或可变全局请求头绕过基础边界。

- `client/`：已批准基地址、动态认证、取消、超时与规范化 API 错误；不声明业务接口或登录地址。
- `<domain>/`：类型化远端接口函数、请求与响应合同、运行时边界校验，产品只消费真实服务。本地能力无需 BaseURL，直接真实实现；本地业务逻辑留在功能模块，真实持久化放在 `../storage/`。远端尚未实现时明确报告，不返回模拟成功。
- API 协议分工遵循 [列表查询协议强约定](../../../docs/DATA_ACCESS.md#列表查询协议强约定)；域模块按可信契约映射输入输出，不另建第二套写入 API。
- `graphql/` 只在有真实 Schema 与接口时加入。仅列表或其他带业务查询条件的 GET 类 Query 复用受管 Ky 传输，其余请求走 RESTful；持续推送使用可信 REST SSE 合同，不新增 Mutation/Subscription。
- 功能 hooks 在组件、路由加载器和命令式读取间共享 queryOptions 与当前上下文的 QueryClient。TanStack Query 负责 REST/GraphQL 缓存查询、在途读取去重、新鲜度、失效与事件投影；Ky 和协议适配只负责传输。缓存已解析校验的领域数据，不缓存会被消费的 Response 响应体。入口与 staleTime 语义见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md) §2.7。
- 写操作更新或失效精确查询键；订阅将已校验事件投影到同一 Query 缓存。不得把服务器状态镜像到 Jotai 或存储。Extension 各上下文具有独立 QueryClient 与生命周期，不因此获得跨上下文或持久缓存。
- React 组件与路由文件不拼接任意 URL，也不依赖传输库错误类。

真实服务接线、协议适配与存储边界遵循项目根 `docs/DATA_ACCESS.md` 与 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md)。不增加占位请求、第二套客户端或 `services/` 层。
