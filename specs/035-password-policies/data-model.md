# Data Model: Password policy chi tiết (035)

Hai bảng `backoffice_*`, hai cột `bo_*` và hai dòng `directus_fields`, thêm bằng một migration riêng `20261202A`
(Nguyên tắc II; [research.md](./research.md) R1). Tên migration theo ngày làm lượt 1; đổi nếu làm ngày khác.

## Bảng `backoffice_password_policies`

Bộ luật có tên. Collection hệ thống ẩn của Backoffice (403 trên `/items`, không hiện ở Data Model), bảng chưa quản lý ở
Directus.

| Cột | Kiểu (Knex) | Null | Mặc định | Ý nghĩa |
|-----|-------------|------|----------|---------|
| `id` | `uuid`, khóa chính | không | do service sinh (UUID v4, Nguyên tắc II) | |
| `name` | `string(255)`, unique | không | | tên hiển thị; so trùng sau khi bỏ khoảng trắng đầu cuối |
| `min_length` | `integer` | có | null | 0 hoặc null = tắt; 1–128 |
| `require_uppercase` | `boolean` | có | `false` | cần ít nhất một chữ hoa (`\p{Lu}`) |
| `require_lowercase` | `boolean` | có | `false` | cần ít nhất một chữ thường (`\p{Ll}`) |
| `require_number` | `boolean` | có | `false` | cần ít nhất một chữ số (`\p{Nd}`) |
| `require_special` | `boolean` | có | `false` | cần ít nhất một ký tự không phải chữ, số, khoảng trắng |
| `expiry_days` | `integer` | có | null | 0 hoặc null = không hết hạn; 1–3650 |
| `min_age_days` | `integer` | có | null | 0 hoặc null = tắt; 1–365; nhỏ hơn `expiry_days` khi cả hai bật (thêm khi checklist 2026-12-02) |
| `history_count` | `integer` | có | null | 0 hoặc null = không kiểm lịch sử; 1–10 |
| `regex` | `text` | có | null | chuỗi regex, có hoặc không có `/` bao quanh như `auth_password_policy` |

Không FK, không cột ngày: không ai đọc ngày tạo, và cột ngày sẽ làm hai môi trường lệch nhau ở đồng bộ 032 (R1).

**Luật kiểm khi ghi** (service, R6): `name` bắt buộc, không rỗng sau khi trim, không trùng; số là số nguyên trong
khoảng; `regex` dựng được bằng `new RegExp` (cờ `u` không dùng, như regex của Settings). Boolean đọc ra `1`/`0` trên
MySQL, SQLite, MSSQL, Oracle: mọi chỗ đọc ép kiểu, null là `false` (bài học 034).

## Bảng `backoffice_password_history`

Mỗi dòng là một mật khẩu đã băm của một user. Collection hệ thống ẩn; không route nào trả nội dung bảng này.

| Cột | Kiểu (Knex) | Null | Ý nghĩa |
|-----|-------------|------|---------|
| `id` | `increments`, khóa chính | không | thứ tự ghi: `id` lớn nhất của một user là bản ghi mới nhất |
| `user` | `uuid`, index | không | `directus_users.id`; không FK (như `backoffice_passkeys`) |
| `password` | `string(255)` | không | đúng chuỗi hash argon2 đang ở `directus_users.password` lúc ghi (không băm lại); field hệ thống có `special: conceal` (xem dưới) |
| `date_created` | `timestamp`, mặc định `now` | không | lúc Backoffice ghi nhận (service luôn ghi giá trị); mốc tính hạn và tuổi tối thiểu. Có mặc định để MySQL 5.7 không tự gắn `ON UPDATE` (sửa khi checklist 2026-12-02) |

**Bất biến**:

- Mỗi user có không quá 10 dòng (FR-025); sau mỗi lần chèn, xóa các dòng có `id` nhỏ hơn dòng thứ 10 tính từ mới nhất.
- Dòng mới nhất của user bằng `directus_users.password` hiện tại ngay sau mỗi lần Backoffice đặt mật khẩu và sau mỗi
  lần "ghi nhận" (R4). Giữa hai lần đó có thể lệch (đổi ở Directus app, CLI): lần ghi nhận kế tiếp sửa lại.
- User không có mật khẩu (`password` null) và user có `provider` khác `default` không có dòng mới; dòng cũ giữ nguyên.
- Xóa user xóa mọi dòng của user đó (`UsersService.deleteMany`, như passkey).

**Ghi nhận** (`recordPasswords`, R4, R14): với user local có mật khẩu, nếu hash hiện tại khác `password` của dòng mới
nhất (hoặc chưa có dòng nào) thì chèn một dòng với `date_created` = bây giờ, rồi cắt còn 10. Khi được đưa hash trước
khi ghi (`previous`): chèn hash cũ trước nếu nó chưa là dòng mới nhất, rồi hash mới. Việc **kiểm** mật khẩu không ghi
gì: nó đọc hash hiện tại và các dòng lịch sử, và luôn tính mật khẩu hiện tại là mật khẩu gần nhất (FR-019, FR-028).

| Lúc gọi | Mục đích |
|---------|----------|
| Trước khi Backoffice ghi mật khẩu của user có sẵn | chỉ **đọc** hash hiện tại để dùng làm `previous` (không chèn gì) |
| Sau khi Backoffice ghi mật khẩu thành công (tạo, sửa, reset, invite, đổi của 034) | chèn mật khẩu vừa bỏ nếu chưa ghi nhận, rồi mật khẩu mới; hạn và tuổi tối thiểu tính lại |
| `GET /backoffice/users/me/password` (mỗi lần app tải) | phát hiện đổi bên ngoài (FR-037); mốc đầu tiên của user cũ |

**Ẩn cột hash** (FR-026, T002 cách A2, chủ dự án chốt 2026-12-02): `ItemsService` của `backoffice_password_history`
làm việc trên một bản sao schema đã bỏ cột `password` (`withoutHashColumn` trong `history.ts`), nên với mọi dịch vụ dữ
liệu của Backoffice cột này không tồn tại (đọc, filter, group, aggregate, export ra file, flow, extension dùng dịch vụ).
Bản sao không được lưu hay gửi đi: SchemaOverview dùng chung với Directus qua Redis không đổi. `history.ts` đọc và ghi
bằng Knex nên vẫn thấy hash. Không có field hệ thống cho bảng này (cách đó làm schema của hai app khác nhau).

**Tuổi tối thiểu** (FR-057, R14): `too_young` = luật hiệu lực có `min_age_days` **và** dòng mới nhất của user **khớp hash
hiện tại** **và** `date_created` của dòng đó + `min_age_days` ngày > bây giờ. Hash hiện tại chưa được ghi nhận (không
có dòng, hoặc dòng mới nhất là hash khác): tuổi không rõ, `too_young` là false. Chỉ dùng khi người gọi là chính user đó
và `change_required` là false (FR-058). **Hết hạn** dùng cùng mốc; route `GET` ghi nhận trước rồi mới tính nên luôn có
mốc.

## Cột `bo_password_policy`

| Bảng | Kiểu | Null | Ý nghĩa |
|------|------|------|---------|
| `directus_settings` | `uuid` | có | password policy mặc định của hệ thống |
| `directus_policies` | `uuid` | có | password policy của access policy đó |

Không FK. Giá trị null hoặc trỏ tới dòng không tồn tại = không chọn. Xóa một password policy đặt null ở cả hai bảng
trong cùng transaction (FR-010).

## Dòng `directus_fields`

| Cột | `directus_settings` | `directus_policies` |
|-----|---------------------|---------------------|
| `field` | `bo_password_policy` | `bo_password_policy` |
| `special` | để trống | để trống |
| `interface` | `input` | `input` |
| `width` | `half` | `half` |
| `hidden`, `readonly` | false | false |
| `note` | để trống (không dịch được theo ngôn ngữ, bài học 034) | để trống |
| `translations` | en-US "Default Password Policy", vi-VN "Password policy mặc định" | en-US "Password Policy", vi-VN "Password policy" |
| `sort` | để trống (vị trí ở Backoffice do web sắp, R7) | để trống |

Mỗi field một dòng; migration xóa dòng trùng như các migration trước. Ở Directus app hai field hiện là ô nhập uuid ở
cuối form (D-218.3); ở Backoffice web thay bằng ô chọn theo tên (R7). Nhãn duyệt 2026-12-02 cùng bảng chuỗi của contracts/web.md.

## Giá trị tính ra (không lưu)

**Luật hiệu lực của một user** (`EffectiveRules | null`, R2):

```text
access policies của user = directus_access.user = <user>  ∪  directus_access.role ∈ (role của user và các role cha)
P = các dòng backoffice_password_policies mà directus_policies.bo_password_policy của những access policy đó trỏ tới
nếu P rỗng: P = [dòng mà directus_settings.bo_password_policy trỏ tới]   (rỗng nếu không có)
nếu P rỗng: null

min_length     = max(min_length > 0)                 | null
require_*      = có dòng nào bật
expiry_days    = min(expiry_days > 0)                | null
min_age_days   = max(min_age_days > 0)               | null
history_count  = max(history_count > 0)              | null
patterns       = mọi regex khác rỗng của P
```

Không lọc theo IP (clarify câu 2), không tính policy công khai (dòng `directus_access` không user, không role), chỉ cho
user `provider = 'default'` (user khác: null).

**Trạng thái hết hạn**: `expired` = luật hiệu lực có `expiry_days` **và** user có mật khẩu **và** dòng lịch sử mới
nhất (sau bước ghi nhận) có `date_created` + `expiry_days` ngày < bây giờ (giờ máy chủ).

**`change_required`** của `GET /backoffice/users/me/password` = (cờ `bo_password_change_required` bật **hoặc**
`expired`) **và** `provider = 'default'`.

## Bảng có sẵn bị ảnh hưởng (không đổi cấu trúc)

- `directus_users`: không đổi; `password` vẫn do `UsersService` ghi như Directus.
- `directus_sessions`, `directus_activity`, `directus_revisions`: như 034 (đổi mật khẩu qua `UsersService`).
- `directus_activity`: tạo, sửa, xóa password policy ghi activity qua `ItemsService` (FR-006).
- `backoffice_migrations`: thêm dòng `20261202A`.

## Đồng bộ môi trường (032)

- `backoffice_password_policies`: một loại dòng mới của nhóm `access`, ghép theo `id` (R8).
- `bo_password_policy` của `directus_policies` và `directus_settings`: đi theo dòng của chúng (đã tự có); giá trị là
  tham chiếu tới dòng password policy, là phụ thuộc khi đích chưa có dòng đó.
- `backoffice_password_history`: không bao giờ vào state (FR-056).

## Gỡ tay (không có `down`)

Xóa hai bảng, hai cột `bo_password_policy`, hai dòng `directus_fields` và dòng `20261202A` trong
`backoffice_migrations`.
