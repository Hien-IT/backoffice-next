# Data Model: Mật khẩu tạm do admin đặt (034)

Không bảng mới. Một cột `bo_*` trên `directus_users` và một dòng `directus_fields`, thêm bằng migration riêng
`20261201A` (Nguyên tắc II; [research.md](./research.md) R1).

## Cột `directus_users.bo_password_change_required`

| Thuộc tính | Giá trị |
|------------|---------|
| Kiểu | boolean (Knex `table.boolean`), nullable |
| Mặc định | `false` |
| Ý nghĩa | `true`: user local phải đổi mật khẩu ở lần vào app Backoffice kế tiếp |
| null | coi như `false` (dòng có sẵn trên vendor không điền mặc định khi thêm cột; dòng Directus ghi) |
| Chỉ có nghĩa khi | `provider = 'default'` |
| FK, index | không |

**Ai ghi**:

| Nguồn | Giá trị | Ghi chú |
|-------|---------|---------|
| Người sửa được user (`PATCH /users/:pk`, `POST /users`, GraphQL, form user của cả hai app) | giá trị toggle lúc Save | theo quyền `directus_users`, không luật riêng (FR-005) |
| `POST /backoffice/users/me/password` | `false`, cùng lần update với `password` | chỉ khi cờ đang bật và user local (FR-019) |
| Đường khác đổi mật khẩu (`PATCH /users/me`, reset qua liên kết, Directus, CLI) | không đổi | FR-026 |

**Chuyển trạng thái**:

```text
false ──(người sửa được user bật toggle)──▶ true
true  ──(user đổi ở trang đổi mật khẩu của 034)──▶ false
true  ──(người sửa được user tắt toggle)──▶ false
```

## Dòng `directus_fields`

| Cột | Giá trị |
|-----|---------|
| `collection` | `directus_users` |
| `field` | `bo_password_change_required` |
| `special` | `cast-boolean` |
| `interface` | `boolean` |
| `width` | `half` |
| `hidden`, `readonly` | false |
| `note` | để trống (không dịch được theo ngôn ngữ; sửa khi checklist 2026-12-01) |
| `translations` | chuỗi JSON: en-US "Require Password Change at Login", vi-VN "Bắt đổi mật khẩu khi đăng nhập" |
| `sort` | để trống (form xếp field không hệ thống sau field hệ thống; vị trí ở Backoffice do web sắp, R2) |

Một dòng duy nhất: migration xóa dòng trùng do hai tiến trình không chung khóa cùng chèn (giữ id nhỏ nhất).

## Giá trị tính ra (không lưu)

`change_required` của `GET /backoffice/users/me/password` =
cờ bật **và** `provider === 'default'`. "Cờ bật" là giá trị thật sau khi ép kiểu: `true` hoặc `1` (đọc bằng Knex trên
MySQL, SQLite, MSSQL, Oracle trả `1`/`0`); `false`, `0`, null là tắt. Không so `=== true` (sửa khi checklist
2026-12-01).

## Bảng có sẵn bị ảnh hưởng (không đổi cấu trúc)

- `directus_sessions`: đổi mật khẩu ở trang 034 xóa mọi phiên của user trừ phiên đang dùng; admin đặt mật khẩu xóa mọi
  phiên của user (luật có sẵn của `UsersService`).
- `directus_activity`, `directus_revisions`: một lần `update` trên `directus_users` do chính user làm.
- `backoffice_migrations`: thêm dòng `20261201A`.

## Gỡ tay (không có `down`)

Xóa cột `bo_password_change_required`, dòng `directus_fields` của nó và dòng `20261201A` trong `backoffice_migrations`.
