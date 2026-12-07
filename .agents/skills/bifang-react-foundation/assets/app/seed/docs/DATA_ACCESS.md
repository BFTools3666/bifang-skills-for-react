# 前端数据与服务

## 列表查询协议强约定

远端列表查询及其他带业务查询条件的 GET 类读取走 GraphQL Query。按资源 ID 查询详情、其他无条件读取和写操作沿用 REST 语义。纯本地集合直接使用本地数据。已有服务的实际契约由项目确认，分页、排序、去重与错误结构从真实协议映射。

## 配置与接线

三套环境文件保存公开变量。纯本地模式的 API 地址留空。使用已有服务时，先核对明确的 API 或 SDL，再为功能接入类型化调用。同选自建 Go/Rust 服务时，`src/data/api/system.ts` 提供中性健康读取，基础 client 直接对接其标准 HTTP 合同（Bearer、BCP 47 `X-Lang`、逐请求 `X-Request-Id`、RFC 9457 错误）；领域 API 由真实需求接线。

HTTP 边界负责超时、取消、错误与凭据处理；服务与视图消费领域结果。日志使用稳定错误码与经过处理的路径。不要记录凭据、原始错误响应体或个人数据。扩展跨域访问按实际执行上下文核对浏览器权限与 API 合同。

完整规范见 [共用 React 数据访问规范](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-review-api-contract/references/data-access.md)。
