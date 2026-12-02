# Contract: API (034)

Hai route mới dưới `/backoffice/` (D-189.6), chỉ ở Backoffice (D-217); Directus trả 404 `ROUTE_NOT_FOUND`. Mọi endpoint
có sẵn không đổi. API không chặn request của user có cờ bật (FR-028).

## `GET /backoffice/users/me/password`

Trạng thái "phải đổi mật khẩu" của người gọi; cũng là probe của app web.

| | |
|---|---|
| Ai gọi được | mọi token của một user (session, JSON, static), như `/users/me/tfa/*` |
| Cache | không vào response cache dùng chung (`res.locals.cache = false`) |

**200**

```json
{ "data": { "change_required": true } }
```

`change_required` là `true` khi `bo_password_change_required` bật (`true`, hoặc `1` trên vendor lưu boolean dạng số)
**và** `provider` là `default`; mọi trường hợp
khác (false, null, user LDAP/SSO) là `false`. (035: câu trả lời có thêm `expired`, và `change_required` cũng `true` khi
mật khẩu hết hạn theo password policy; specs/035-password-policies/contracts/api.md, D-218.)

**Lỗi**

| Trường hợp | Mã HTTP | `code` |
|------------|---------|--------|
| Không đăng nhập, phiên share | 401 | `INVALID_CREDENTIALS` |

## `POST /backoffice/users/me/password`

Người gọi đổi mật khẩu của chính mình khi đang bị bắt đổi. Không cần quyền sửa `directus_users` (FR-017), không hỏi mật
khẩu hiện tại (FR-018).

**Body**

```json
{ "password": "mật khẩu mới" }
```

**204** không body. Sau đó:

- `password` là hash của mật khẩu mới, `bo_password_change_required` là `false`, trong cùng một lần update (FR-019).
- Phiên của token đang gọi còn hiệu lực; mọi phiên khác của user bị xóa (FR-020). Token không gắn phiên (JSON, static):
  mọi phiên của user bị xóa, như `PATCH /users/me` hiện nay.
- Một activity `update` trên `directus_users` do chính user (ip, user agent của request); sự kiện `users.update` chạy
  như một lần cập nhật user thường.

**Lỗi** (theo thứ tự kiểm)

| Trường hợp | Mã HTTP | `code` |
|------------|---------|--------|
| Không đăng nhập, phiên share | 401 | `INVALID_CREDENTIALS` |
| Thiếu `password`, chuỗi rỗng hoặc không phải chuỗi | 400 | `INVALID_PAYLOAD` |
| Cờ không bật, hoặc user không phải `provider = default` (035: cờ không bật và mật khẩu không hết hạn, D-218) | 403 | `FORBIDDEN` |
| Mật khẩu mới trùng mật khẩu hiện tại (bỏ qua khi user chưa có mật khẩu) | 400 | `INVALID_PAYLOAD` |
| Không đạt `auth_password_policy` (035 D-219.1: không còn kiểm; thay bằng password policy và lịch sử của 035, một lỗi `password_*` cho mỗi luật) | 400 | `FAILED_VALIDATION` (field `password`, như `PATCH /users`) |

Activity và revision che mật khẩu như field Password hiện nay; route này không thêm dòng log hay phản hồi nào chứa mật
khẩu; phản hồi lỗi và log của đường cập nhật user như `PATCH /users` (FR-022).

## Endpoint có sẵn dùng cho tính năng (không đổi)

| Endpoint | Dùng để |
|----------|---------|
| `PATCH /users/:pk`, `POST /users` (và GraphQL tương ứng) với `password`, `bo_password_change_required` | người sửa được user đặt mật khẩu tạm; đổi `password` của user khác xóa mọi phiên của user đó |
| `GET /users/:pk?fields=bo_password_change_required` | đọc cờ theo quyền read `directus_users` |
| `GET /fields/directus_users` | có dòng field mới ở cả hai app (cùng DB) |

## Không có

- Không endpoint admin riêng, không sinh mật khẩu, không email.
- Không claim mới trong token, không thay đổi ở `/auth/*`, `/policies/me/globals`, `/permissions/me`.
- Không field mới trong quyền tối thiểu của app (D-217.1 bỏ).
