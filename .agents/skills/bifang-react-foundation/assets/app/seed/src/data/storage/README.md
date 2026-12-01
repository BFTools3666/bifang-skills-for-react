# 存储边界

- LocalStorage / SessionStorage：复用 `webStorage.ts` 的原生入口；消费方校验内容、处理操作异常，保留已有键与数据格式。`colorScheme.ts` 复用 Mantine 管理外观偏好。
- Cookie：真实需要时在 `cookie/` 按域增加实现，复杂非敏感 Cookie 操作可用 js-cookie；HttpOnly 认证 Cookie 由服务端设置与浏览器传输，前端不可读取。
- Memory：仅当前执行上下文，真实内存仓库放 `memory/`；HTTP Token/continuation 保留在 `../api/client/` 的会话闭包，不新建第二份会话。仅 Web 身份认证凭据的 LocalStorage 例外由认证 feature 按根规范协调，continuation 与 Extension 不适用。
- IndexedDB：真实本地结构化数据使用 Dexie，在 `indexeddb/` 定义领域表、版本与迁移；Dexie 不封装 LocalStorage、SessionStorage 或 Cookie。数据库不可用时应明确失败，不能假装持久化成功。

Cookie、Memory 和 IndexedDB 没有消费者时不生成空实现或安装可选依赖。Extension 的跨上下文存储按真实消息与权限合同另行设计；普通 Web Storage 和 Memory 不跨上下文共享。完整合同见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md) §1.3。
