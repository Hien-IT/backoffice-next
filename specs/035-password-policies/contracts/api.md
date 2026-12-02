# Contract: API (035)

Route mới và route của 034 được mở rộng đều nằm dưới `/backoffice/` (D-189.6), chỉ ở Backoffice (D-218); Directus trả
404 `ROUTE_NOT_FOUND`. Endpoint có sẵn giữ nguyên dạng; khác biệt duy nhất là D-218.1 (đặt mật khẩu vi phạm password
policy bị từ chối). API không chặn request của user hết hạn (FR-033).

## Quản lý password policy (admin)

| Route | Việc |
|-------|------|
| `GET /backoffice/password-policies` | danh sách, sắp theo `name`; nhận `fields`, `filter`, `sort`, `limit`, `search` như một collection |
| `POST /backoffice/password-policies` | tạo một policy |
| `GET /backoffice/password-policies/:pk` | đọc một policy |
| `PATCH /backoffice/password-policies/:pk` | sửa |
| `DELETE /backoffice/password-policies/:pk` | xóa và gỡ gán (FR-010) |

| | |
|---|---|
| Ai gọi được | chỉ `admin_access`; user khác 403 `FORBIDDEN`; không đăng nhập, phiên share 401/403 như `/backoffice/permissions` |
| Cache | không vào response cache dùng chung |
| Activity | `create`, `update`, `delete` trên `backoffice_password_policies` (FR-006) |

**Dòng** (đọc và ghi)

```json
{
  "id": "0d4f7e0a-6c1b-4c57-9b0e-1f2a3b4c5d6e",
  "name": "PCI-DSS",
  "min_length": 12,
  "require_uppercase": true,
  "require_lowercase": true,
  "require_number": true,
  "require_special": true,
  "expiry_days": 90,
  "min_age_days": 1,
  "history_count": 4,
  "regex": null
}
```

Boolean trả về là `true`/`false` trên mọi vendor (ép kiểu ở service).

**Lỗi khi ghi** (400, một lỗi cho mỗi field sai)

| Trường hợp | `code` | `extensions` |
|------------|--------|--------------|
| `name` thiếu hoặc rỗng sau khi trim | `FAILED_VALIDATION` | `field: name`, `type: required` |
| `name` trùng (so sau khi trim) | `RECORD_NOT_UNIQUE` | `collection`, `field: name` |
| `min_length` ngoài 0–128, `expiry_days` ngoài 0–3650, `min_age_days` ngoài 0–365, `history_count` ngoài 0–10, hoặc không nguyên | `FAILED_VALIDATION` | `field`, `type: gte`/`lte`, `valid` |
| `min_age_days` không nhỏ hơn `expiry_days` khi cả hai lớn hơn 0 (so với giá trị sau khi sửa) | `FAILED_VALIDATION` | `field: min_age_days`, `type: lt`, `valid: <expiry_days>` |
| `regex` không dựng được | `FAILED_VALIDATION` | `field: regex`, `type: regex` |
| Field lạ, `id` do client gửi khi sửa | `INVALID_PAYLOAD` | |

**`DELETE`**: 204. Trong cùng transaction: `directus_settings.bo_password_policy` và mọi
`directus_policies.bo_password_policy` đang trỏ tới dòng bị xóa thành null. Không có "đang dùng nên không xóa được".
Nơi đang dùng (để hộp thoại xóa hiển thị) web tự đọc bằng endpoint có sẵn:
`GET /policies?filter[bo_password_policy][_eq]=<id>&fields=id,name` và `GET /settings?fields=bo_password_policy`.

## `GET /backoffice/users/:pk/password-rules`

Luật hiệu lực của một user, cho checklist của app.

| | |
|---|---|
| Ai gọi được | chính user đó; admin; người có quyền `update` trên dòng `directus_users` đó (FR-016). Người khác 403 |
| Cache | không vào response cache dùng chung |

**200**

```json
{
  "data": {
    "rules": {
      "min_length": 12,
      "require_uppercase": true,
      "require_lowercase": true,
      "require_number": true,
      "require_special": false,
      "expiry_days": 90,
      "min_age_days": 1,
      "history_count": 4,
      "patterns": ["^(?!.*password).*$"]
    }
  }
}
```

- `rules` là `null` khi không password policy nào áp cho user, hoặc user không phải `provider = default` (FR-011,
  FR-014). Khi đó app không hiện checklist (FR-041).
- Số là null khi luật tắt. `patterns` gồm các regex của các password policy được gộp, như đang lưu; chỉ có khi `rules`
  khác null. Từ D-219.1 (2026-12-02) không còn regex `auth_password_policy` của Settings ở đầu danh sách.
- User không tồn tại: 403 (không lộ sự tồn tại), như đọc một dòng không có quyền.

## `GET /backoffice/users/me/password` (034, mở rộng)

```json
{ "data": { "change_required": true, "expired": true } }
```

- `expired`: mật khẩu quá hạn theo luật hiệu lực ([data-model.md](../data-model.md)).
- `change_required` = (cờ của 034 bật **hoặc** `expired`) **và** user local. Web của 034 chỉ đọc `change_required` nên
  nhánh chuyển trang không đổi.
- Trước khi tính, route chạy bước "ghi nhận" cho người gọi (phát hiện đổi bên ngoài, FR-037). Đây là `GET` có ghi một
  dòng vào bảng riêng của Backoffice khi hash đổi; ghi lỗi thì bỏ qua và vẫn trả lời (không khóa người dùng).
- Vẫn là probe của app, vẫn không vào cache dùng chung, lỗi như 034.

## `POST /backoffice/users/me/password` (034, mở rộng)

Như 034, với hai thay đổi:

- Dùng được khi `change_required` là `true` theo định nghĩa mới (cờ bật hoặc hết hạn); ngoài ra vẫn 403.
- Mật khẩu mới qua thêm bước kiểm password policy của D-218.1 (cùng đường `UsersService.updateOne`).

Sau 204: cờ của 034 tắt, lịch sử có dòng mới nên `expired` thành `false`.

## D-218.1: đặt mật khẩu cho user local qua endpoint có sẵn

Áp cho: `POST /users`, `PATCH /users/:pk`, `PATCH /users` (keys hoặc query), `PATCH /users/me`, `POST /users/register`,
`POST /users/invite/accept`, `POST /auth/password/reset`, các mutation GraphQL hệ thống tương ứng của những endpoint REST này (tên lấy từ introspection khi viết test), và `POST
/backoffice/users/me/password`. Mọi đường này đi qua `UsersService`.

Thứ tự kiểm cho mỗi mật khẩu:

1. (Bỏ theo D-219.1, chủ dự án 2026-12-02 sau khi xong: Backoffice không kiểm regex `auth_password_policy` của Settings;
   trước đó bước này kiểm regex đó như Directus và dừng ở lỗi của Directus.)
2. Luật hiệu lực của user được đặt mật khẩu. Vi phạm → 400 với **một lỗi cho mỗi luật**:

```json
{
  "errors": [
    { "message": "Validation failed for field \"password\".",
      "extensions": { "code": "FAILED_VALIDATION", "field": "password", "path": [], "type": "password_min_length", "valid": 12 } },
    { "message": "Validation failed for field \"password\".",
      "extensions": { "code": "FAILED_VALIDATION", "field": "password", "path": [], "type": "password_uppercase" } }
  ]
}
```

| `type` | Luật | `valid` |
|--------|------|---------|
| `password_min_length` | Min Length | số ký tự tối thiểu |
| `password_uppercase` | Require Uppercase | |
| `password_lowercase` | Require Lowercase | |
| `password_number` | Require Number | |
| `password_special` | Require Special | |
| `password_regex` | Regex của một password policy | |
| `password_history` | Password History Count | N |
| `password_min_age` | Min Age Days, chỉ khi user tự đổi và không đang bị bắt đổi (FR-058) | số ngày |

- Độ dài đếm theo ký tự Unicode (code point), không theo đơn vị UTF-16.
- Phản hồi không chứa mật khẩu gửi lên (`invalid` không có) (FR-020).
- GraphQL trả lỗi đầu tiên của danh sách, như mọi lỗi nhiều phần tử hiện nay (bài học 030).
- Không ghi gì khi có lỗi: lỗi đi qua `preMutationError` như lỗi regex hiện nay (FR-019).

**User được đặt mật khẩu là ai**

| Đường | User |
|-------|------|
| Sửa (`keys`) | từng key; một mật khẩu cho nhiều user phải đạt luật của từng user |
| Tạo | chưa có user: luật tính từ `role` (id) và `policies[].policy` (id) trong payload; không có thì policy mặc định |
| Reset, invite | user của token |
| Đăng ký | role `public_registration_role` của Settings |

Role đổi trong cùng lần sửa: luật tính theo role mới. Access policy gán trực tiếp đổi trong cùng lần sửa, hoặc role và
policy tạo lồng trong payload: chưa tính ở lần này (plan, mục "Sửa câu chữ spec").

Luật tính theo `provider` **sau** lần lưu (giá trị trong payload nếu có, không thì giá trị đang lưu; tạo mới không nêu
`provider` là `default`); khác `default` thì không kiểm password policy. Không phụ thuộc `status` (sửa khi checklist
2026-12-02).

## Đồng bộ môi trường (D-214, mở rộng)

`GET /backoffice/sync/state`, `POST /backoffice/sync/diff`, `POST /backoffice/sync/apply`: nhóm `access` có thêm danh
sách `password_policies` (dòng của `backoffice_password_policies`). Lịch sử mật khẩu không có ở bất kỳ phản hồi nào.
Chi tiết ở [research.md](../research.md) R8.

## Endpoint có sẵn dùng cho tính năng (không đổi dạng)

| Endpoint | Dùng để |
|----------|---------|
| `PATCH /settings` `{ bo_password_policy }` | chọn policy mặc định, theo quyền `directus_settings` |
| `PATCH /policies/:pk` `{ bo_password_policy }` | gán cho access policy, theo quyền `directus_policies` |
| `GET /fields/directus_settings`, `GET /fields/directus_policies` | có dòng field mới ở cả hai app (cùng DB) |

Giá trị gán không được kiểm là id có thật (như Directus app ghi vào ô uuid): id không tồn tại coi như không chọn.

## Không có

- Không claim mới trong token, không middleware chặn, không thay đổi ở `/auth/login`, `/policies/me/globals`,
  `/permissions/me`.
- Không route đọc lịch sử mật khẩu; `/items/backoffice_password_history` và `/items/backoffice_password_policies` 403.
- Không biến môi trường mới. Lệnh `users passwd` không đổi (FR-022).

## Bổ sung khi checklist 2026-12-02

- **Đường gián tiếp**: import file vào `directus_users`, flow và extension dùng dịch vụ user cũng chịu D-218.1.
- **Khi nào kiểm**: đúng lúc regex của Settings được kiểm hiện nay (tạo: payload có key `password`; sửa và tạo nhiều:
  giá trị khác rỗng). `password: null` không bị kiểm và không ghi lịch sử.
- **Regex của password policy không dựng được**: bỏ qua riêng luật đó, ghi một dòng log `warn` (chuỗi regex, không có
  mật khẩu); không có lỗi `password_regex` cho regex hỏng (FR-060). `GET …/password-rules` trả chuỗi regex như đang lưu.
- **`password_min_age`**: "tự đổi" là khi người gọi của request (`accountability.user`) chính là user được đặt mật khẩu.
  Không áp khi người gọi là người khác, khi `GET /backoffice/users/me/password` của user đó đang trả `change_required:
  true`, ở `POST /auth/password/reset`, `POST /users/invite/accept`, và khi tạo user. `GET …/password-rules` trả thêm
  `min_age_days`.
- **Dấu che**: mọi dịch vụ dữ liệu trả `**********` cho cột `password` của `backoffice_password_history` (FR-026).
- **D-218.5**: hai bảng mới là collection hệ thống ẩn ở Backoffice; ở Directus là bảng chưa quản lý.

## Bổ sung khi analyze 2026-12-02

- **Kiểm không ghi gì**: một lần đặt mật khẩu bị từ chối không chèn dòng nào, kể cả vào `backoffice_password_history`.
  Lịch sử chỉ được ghi sau khi mật khẩu được lưu: mật khẩu vừa bỏ (nếu chưa ghi nhận) rồi mật khẩu mới. Chỉ ghi cho user
  `provider = default`.
- **Mỗi `type` tối đa một lỗi cho một mật khẩu**: nhiều regex của các password policy cùng không khớp cho một lỗi
  `password_regex`.
- **`password_min_age`**: mốc là dòng lịch sử khớp hash hiện tại, bất kể ai đã đặt mật khẩu đó; hash hiện tại chưa được
  ghi nhận thì không chặn. Admin đặt hộ mà không bật `bo_password_change_required` → user chờ đủ số ngày mới tự đổi được.
- **Đồng bộ môi trường**: dòng `password_policy` ở nguồn trùng `name` với một dòng khác `id` ở đích không tick được, lý
  do `sync_duplicate_name` (chủ dự án duyệt 2026-12-02).
- **`GET /backoffice/users/me/password`** không trả luật; luật chỉ có ở `GET /backoffice/users/:pk/password-rules`.
- **Khi API là Directus** (D-218.3): `GET /backoffice/password-policies` và `GET /backoffice/users/:pk/password-rules`
  của app nhận 404.
- **Phiên passkey**: `change_required` và `expired` tính như mọi phiên khác (khác `enforce_tfa`, vốn miễn cho phiên
  passkey).
