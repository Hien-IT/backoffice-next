# Contract: API của 038

## `POST /backoffice/users/:pk/unlock` (mới, Directus 404, D-222.2)

- Không body. Ai gọi được: user có `admin_access`, bằng phiên, static token hoặc API token có tên.
- Việc làm: `bo_locked_until = null` cho user `:pk`, xóa bộ đếm lần sai của user đó. Không đổi `status`, phiên, token,
  bộ đếm `auth_login_attempts`. Không activity, không revision. Một dòng log `info`: id người gọi, id user.

| Trường hợp                                   | Trả lời                         |
|----------------------------------------------|---------------------------------|
| Thành công, kể cả khi user không bị khóa     | 204, không body                 |
| Không có user trong accountability, share    | 401 `INVALID_CREDENTIALS`       |
| Không `admin_access`                         | 403 `FORBIDDEN`                 |
| `:pk` sai dạng uuid hoặc không có user đó    | 403 `FORBIDDEN`                 |

- `res.locals.cache = false`. `:pk` là chính người gọi: chạy như user khác.
- Sau khi ghi: xóa cache dữ liệu như một lần sửa `directus_users` (theo `CACHE_AUTO_PURGE`), để `GET /users/:id` không
  trả trạng thái khóa cũ. Việc khóa lúc đăng nhập sai không xóa cache (như lúc DR ghi `suspended`).

## Đăng nhập (đường dẫn và dạng câu trả lời không đổi)

Áp dụng cho `POST /auth/login`, GraphQL `auth_login`, `POST /backoffice/auth/passkey/login`, với user `provider =
default`:

| Trường hợp                                              | Trả lời                                                      |
|---------------------------------------------------------|--------------------------------------------------------------|
| `bo_locked_until` > now                                 | 401 `INVALID_CREDENTIALS` sau `LOGIN_STALL_TIME`, như sai mật khẩu; action `auth.login` với `status: fail`; không tính vào bộ đếm nào (D-222) |
| Sai mật khẩu, OTP sai, passkey không xác minh được      | Như trước 038; thêm một lần vào bộ đếm khóa khi user có luật |
| Thiếu OTP                                               | Như trước 038; không đếm, không xóa bộ đếm                   |
| Thành công                                              | Như trước 038; bộ đếm khóa về 0                              |
| Không luật, không khóa                                  | Giống Directus từng byte (FR-029)                            |

`/auth/refresh`, `/auth/logout`, static token, API token có tên, nhập lại mật khẩu trong phiên: không đổi.

## `/backoffice/password-policies` (035)

- `GET`, `POST`, `PATCH` nhận và trả thêm `lockout_attempts`, `lockout_minutes` (số nguyên hoặc `null`).
- Lỗi mới, dạng `FAILED_VALIDATION` có sẵn của service: ngoài khoảng 0..100 / 0..1440 ở ô đó; chỉ một trong hai > 0 →
  `type: required` ở ô còn thiếu (tên `type` theo cái service đang dùng cho ô bắt buộc, xác nhận khi làm).
- `GET /backoffice/users/:pk/password-rules`: không đổi.

## `/users` (DR)

- `GET`: `bo_locked_until` là một field của `directus_users`, theo quyền đọc.
- `PATCH` có `bo_locked_until` trong payload → 400 `INVALID_PAYLOAD` (research R6, duyệt 2026-12-05; Directus 200,
  D-222.4). `POST /users` có field này: không chặn (người tạo user cũng đặt được `status`).
- `PATCH` có `password` (và `POST /auth/password/reset`, `POST /users/invite/accept`,
  `POST /backoffice/users/me/password`): xóa khóa và bộ đếm của các user đó (FR-022).

## Environment Sync (032)

- State, diff, apply của kind `password_policy` có hai cột mới. Không có gì của `directus_users`.

## Không có

- Route đọc trạng thái khóa, route liệt kê user đang khóa, lệnh CLI, biến môi trường mới, activity.
