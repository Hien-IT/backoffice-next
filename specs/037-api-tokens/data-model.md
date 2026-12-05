# Data model: 037 API token có tên

Nguồn: [research.md](./research.md) R1, R2, R5, R9.

## `backoffice_tokens` (mới, chỉ Backoffice; Directus không quản lý)

Tạo bằng migration riêng (R1). Không khóa ngoại. Không dòng `directus_fields`. System collection ẩn ở Backoffice.

| Cột | Kiểu | Rỗng | Ghi chú |
|-----|------|------|---------|
| `id` | uuid, khóa chính | không | v4 (`randomUUID`), sinh ở API; là mã không bí mật để đổi tên và xóa |
| `user` | uuid | không | index `backoffice_tokens_user_index`; `directus_users.id`, không khóa ngoại |
| `name` | string(255) | không | đã `trim`, 1–255 ký tự; không cần duy nhất |
| `token_hash` | string(64) | không | sha256 hex của giá trị token; unique `backoffice_tokens_token_hash_unique` |
| `hint` | string(8) | không | 4 ký tự cuối của giá trị |
| `date_created` | timestamp | không | mặc định `now` |
| `expires` | timestamp | có | rỗng = không hết hạn |
| `last_used` | timestamp | có | rỗng = chưa dùng; ghi nhiều nhất một lần mỗi 60 giây (R5) |

Giá trị token không có cột nào.

## Token (đối tượng trả ra)

```json
{
  "id": "0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21",
  "name": "Sao lưu hằng đêm",
  "hint": "x9Qa",
  "expires": "2027-03-05T16:59:59.000Z",
  "date_created": "2026-12-05T08:00:00.000Z",
  "last_used": null
}
```

Câu trả lời của lần tạo có thêm `"token": "bo_…"` (46 ký tự), đúng một lần. Không câu trả lời nào có `token_hash`.

## Luật

- Tối đa 20 dòng mỗi user, tính cả dòng đã hết hạn (đếm rồi insert, không khóa; R6).
- `expires` khi tạo: rỗng hoặc ở tương lai; không sửa được sau đó. `name` sửa được bởi chủ token.
- Token hợp lệ khi: có dòng với `token_hash` đó, `expires` rỗng hoặc sau giờ hiện tại, và user của dòng có
  `status = 'active'`.

## Vòng đời

```text
tạo (POST) ──► còn hạn ──► hết hạn (expires qua) ──► xóa (DELETE)
                  │                                      ▲
                  └──────────────── xóa (DELETE) ────────┤
xóa user ở Backoffice (UsersService.deleteMany) ─────────┘
```

Hết hạn không xóa dòng: dòng còn trong danh sách với nhãn "Đã hết hạn" tới khi xóa.

## Không đổi

- `directus_users` (cột `token` của static token giữ nguyên), `directus_sessions`, `directus_activity`,
  `directus_revisions`: 037 không ghi gì.
- Redis: không key mới. Response cache dùng chung: không ghi câu trả lời nào của 037.
- State của Environment Sync: không chứa bảng này.
