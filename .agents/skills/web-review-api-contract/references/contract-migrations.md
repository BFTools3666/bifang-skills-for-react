# 接口合同迁移记录

按时间记录跨端接口合同的不兼容变更。用旧合同生成的服务端和客户端，按对应条目迁移。新生成的项目已采用最新合同，不需要处理。

## 2026-12-11 键名改为 camelCase，错误码改为 `.` 分层

**适用范围**：在这一天之前用毕方模板生成的 Rust 服务、Go 服务、React 客户端和 MCP 成员，以及按旧合同手写的其他客户端。判断依据是接口响应里出现 `page_size`、`request_id` 等带下划线的键，或错误码形如 `auth_token_expired`。

**变化**：

- 请求体、响应体、查询参数、GraphQL `extensions` 和 MCP 工具输入输出里的键名统一用 camelCase。值保持原样，数据库列名、MongoDB 字段和日志字段不变，只在序列化层映射。
- 错误码用 `.` 分隔层级，域在前、原因在后，至少两段，段内多词用 camelCase，不含下划线。

**不处理的后果**：新服务端配旧客户端时，客户端读不到分页总数和 `requestId`；旧客户端校验错误码只接受 `[a-z0-9_]`，会丢弃新错误码，所有失败都退化成按状态码的通用提示。旧服务端配新客户端时情况相反。

### 键名

| 旧键名 | 新键名 |
| --- | --- |
| `page_size` | `pageSize` |
| `total_size` | `totalSize` |
| `total_pages` | `totalPages` |
| `page_token` | `pageToken` |
| `next_page_token` | `nextPageToken` |
| `order_by` | `orderBy` |
| `request_id` | `requestId` |
| `access_token` | `accessToken` |
| `refresh_token` | `refreshToken` |
| `token_type` | `tokenType` |
| `expires_in` | `expiresIn` |
| `resend_after` | `resendAfter` |
| `target_type` | `targetType` |
| `new_password` | `newPassword` |
| `old_password` | `oldPassword` |
| `code_type` | `codeType` |
| `owner_id` | `ownerId` |
| `is_default` | `isDefault` |
| `expires_at` | `expiresAt` |
| `code_length` | `codeLength` |
| `last_login_at` | `lastLoginAt` |
| `last_login_ip` | `lastLoginIp` |
| `created_time` | `createdTime` |
| `updated_time` | `updatedTime` |
| `product_definition_required` | `productDefinitionRequired` |

### 通用错误码

| 旧错误码 | 新错误码 |
| --- | --- |
| `bad_request` | `request.invalid` |
| `unauthorized` | `auth.required` |
| `forbidden` | `auth.forbidden` |
| `not_found` | `resource.notFound` |
| `route_not_found` | `route.notFound` |
| `method_not_allowed` | `route.methodNotAllowed` |
| `conflict` | `resource.conflict` |
| `payload_too_large` | `request.tooLarge` |
| `unsupported_media_type` | `request.unsupportedMediaType` |
| `unprocessable_content` | `request.unprocessable` |
| `validation_failed` | `validation.failed` |
| `too_many_requests` | `request.rateLimited` |
| `internal_error` | `server.internal` |
| `service_unavailable` | `server.unavailable` |

### 业务错误码

| 旧错误码 | 新错误码 |
| --- | --- |
| `auth_token_missing` | `auth.token.missing` |
| `auth_token_invalid` | `auth.token.invalid` |
| `auth_token_expired` | `auth.token.expired` |
| `auth_token_revoked` | `auth.token.revoked` |
| `auth_token_malformed` | `auth.token.malformed` |
| `auth_refresh_invalid` | `auth.refresh.invalid` |
| `auth_refresh_expired` | `auth.refresh.expired` |
| `auth_credentials_invalid` | `auth.credentials.invalid` |
| `auth_account_disabled` | `auth.account.disabled` |
| `auth_signing_key_missing` | `auth.signingKey.missing` |
| `auth_issuer_mismatch` | `auth.issuer.mismatch` |
| `auth_token_wrong_type` | `auth.token.wrongType` |
| `auth_token_sign_failed` | `auth.token.signFailed` |
| `account_not_found` | `account.notFound` |
| `account_exists` | `account.exists` |
| `account_password_weak` | `account.password.weak` |
| `account_password_mismatch` | `account.password.mismatch` |
| `account_username_taken` | `account.username.taken` |
| `account_profile_locked` | `account.profile.locked` |
| `account_phone_taken` | `account.phone.taken` |
| `verification_disabled` | `verification.disabled` |
| `verification_target_invalid` | `verification.target.invalid` |
| `verification_target_missing` | `verification.target.missing` |
| `verification_target_not_registered` | `verification.target.notRegistered` |
| `verification_scene_unsupported` | `verification.scene.unsupported` |
| `verification_code_required` | `verification.code.required` |
| `verification_code_invalid` | `verification.code.invalid` |
| `verification_code_expired` | `verification.code.expired` |
| `verification_code_consumed` | `verification.code.consumed` |
| `verification_code_attempts_exceeded` | `verification.code.attemptsExceeded` |
| `verification_code_too_frequent` | `verification.code.tooFrequent` |
| `verification_code_daily_limit` | `verification.code.dailyLimit` |
| `verification_channel_unavailable` | `verification.channel.unavailable` |
| `verification_send_failed` | `verification.send.failed` |
| `verification_code_generate_failed` | `verification.code.generateFailed` |
| `verification_code_save_failed` | `verification.code.saveFailed` |
| `org_not_found` | `org.notFound` |
| `org_member_exists` | `org.member.exists` |

### 字段校验码

`errors[]` 中每项的 `code`（如 `required`、`length`、`format`）不变。服务端翻译词条的键改为：

| 旧词条键 | 新词条键 |
| --- | --- |
| `validate_required` | `validation.required` |
| `validate_format` | `validation.format` |
| `validate_length` | `validation.length` |
| `validate_<字段码>` | `validation.<字段码>` |

### 客户端内部错误码

React 客户端自身产生的 `ApiError.code` 同步改为：

| 旧错误码 | 新错误码 |
| --- | --- |
| `invalid_auth_token` | `auth.token.invalid` |
| `error_interceptor_failed` | `client.interceptor.failed` |
| `unauthorized_handler_failed` | `client.unauthorizedHandler.failed` |
| `invalid_request_headers` | `request.headers.invalid` |
| `untrusted_response_url` | `response.url.untrusted` |
| `invalid_login_url` | `config.loginUrl.invalid` |
| `api_base_url_not_configured` | `config.apiBaseUrl.missing` |
| `invalid_api_base_url` | `config.apiBaseUrl.invalid` |
| `invalid_request_timeout` | `config.requestTimeout.invalid` |
| `invalid_relative_url` | `request.url.invalid` |
| `request_timeout` | `request.timeout` |
| `network_error` | `network.failed` |
| `request_aborted` | `request.aborted` |
| `http_<状态码>` | `http.<状态码>` |

MCP 示例工具的失败码改为 `note.forbidden`、`note.notFound`、`note.timedOut` 和 `note.cancelled`，参数 `note_id` 改为 `noteId`。

### 迁移步骤

服务端和客户端不能各自单独切换，按下列顺序发布可以避免中间状态失败：

1. **客户端先兼容两种写法**：
   - 读取响应时，对上面「键名」表中客户端实际读取的每个键同时接受新旧两种写法，例如 `requestId ?? request_id`、`totalSize ?? total_size`。
   - 错误码位于 `application/problem+json` 响应体顶层的 `code`，GraphQL 位于 `errors[].extensions.code`。校验同时接受旧的 `^[a-z][a-z0-9_]{0,63}$` 和新的分层格式。
   - 读取错误码后按上面的表把旧码换成新码，业务分支只判断新码。表里没有的旧码原样保留，交给按状态码的通用处理，不丢弃。
   - 发布并确认线上客户端已更新。
2. **服务端切换到新合同**：
   - 序列化标签或结构体改为 camelCase。
   - 错误码常量、翻译词条键和拼接词条键的代码按表替换。
   - 查询参数改读 `pageSize`、`pageToken`、`orderBy`，并改写 `Link` 头里的参数名，例如 `</api/v1/items?page=2&page_size=20>; rel="next"` 改为 `</api/v1/items?page=2&pageSize=20>; rel="next"`。
   - 翻译词条文件的键同步换成新码：Rust 服务为 `src/locales/zh-CN.json` 与 `en-US.json`，Go 服务为 `internal/pkg/i18n/locales/zh-CN.yaml` 与 `en-US.yaml`。
   - 发布前用接口测试核对分页、错误响应、登录和刷新令牌的实际 JSON。
3. **客户端移除兼容代码**：服务端全部切换后，删掉旧键读取和旧码映射。
4. **只有一端可控时**：对外开放的旧接口保留到所有调用方迁移完成，可以在服务端按 `Accept` 版本或路径版本同时提供两套序列化，迁移后再下线。

**核对**：
- 服务端响应中搜不到下划线键名。
- 错误响应的 `code` 能通过客户端校验 `^(?=.{1,64}$)[a-z][A-Za-z0-9]*(?:\.[a-z0-9][A-Za-z0-9]*)*$`。
- 新旧词条文件的键集合一致。

**回退**：先回退服务端，再回退客户端。客户端在第 1 步保留的兼容代码能同时读取两种写法，回退期间不会中断。
