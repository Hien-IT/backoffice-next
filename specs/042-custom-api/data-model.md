# Data model: 042 Custom API

Nguồn: [research.md](./research.md) R1, R6, R7, R8, R13. Tên cột, tên khóa JSON và giá trị `type` của lỗi là đề xuất
của plan; chủ dự án duyệt như đề xuất ngày 2026-12-19, trước lượt 1.

## `backoffice_endpoints` (mới, chỉ Backoffice; Directus không quản lý)

Tạo bằng một Backoffice migration (R1). Không khóa ngoại. Không dòng `directus_fields`. System collection ẩn ở
Backoffice (D-237.2).

| Cột | Kiểu | Rỗng | Ghi chú |
|-----|------|------|---------|
| `id` | uuid, khóa chính | không | v4, sinh ở service |
| `name` | string(255) | không | tên hiển thị, đã `trim`; không cần duy nhất |
| `method` | string(8) | không | `GET`, `POST`, `PATCH` |
| `path` | string(255) | không | dạng `/orders/:id`; unique `(method, path)` |
| `path_shape` | string(255) | không | `path` với mọi `:name` thay bằng `:`; service ghi lại mỗi lần lưu; unique `(method, path_shape)` (chốt 2026-12-19, điểm 21 của plan); không nhận từ API, không có trong sync |
| `status` | string(16) | không | `active` (mặc định) hoặc `inactive` |
| `params` | json | có ở DDL | mảng Tham số; service luôn ghi mảng |
| `sql` | text | có | câu `select` của endpoint GET; script 1–10 câu cách nhau bằng `;` của POST, PATCH (đổi 2026-12-21) |
| `steps` | json | có | luôn rỗng từ 2026-12-21 (cột giữ lại, không migration; API chỉ nhận `null`) |
| `policies` | json | có ở DDL | mảng id của `directus_policies`; service luôn ghi mảng |
| `row_limit` | integer | không | mặc định 100; số nguyên dương hoặc -1 |
| `timeout` | integer | không | giây, mặc định 5; số nguyên dương không trần, hoặc -1 là không có timeout (chốt 2026-12-19, điểm 1 của plan); 0 bị từ chối |
| `date_created` | timestamp | không | mặc định `now` |
| `user_created` | uuid | có | `directus_users.id`, không khóa ngoại |
| `date_updated` | timestamp | có | |
| `user_updated` | uuid | có | |

[Unverified] Cột `json` không nhận mặc định trên MySQL; vì vậy ba cột JSON cho phép rỗng ở DDL và service chuẩn hóa.
Hai cột timestamp cho phép rỗng khai `nullable()` rõ ràng (ghi chú MySQL 5.7 ở `20261101A`).

## Tham số (phần tử của `params`)

```json
{
  "name": "status",
  "in": "query",
  "type": "string",
  "array": false,
  "max_items": null,
  "required": true,
  "default": null,
  "min": null,
  "max": null,
  "max_length": 50
}
```

| Khóa | Giá trị | Luật |
|------|---------|------|
| `name` | chuỗi | `^[a-z][a-z0-9_]*$`, tối đa 64 ký tự; không là `current_user`, `current_role`, `access_token`; duy nhất trong endpoint |
| `in` | `path`, `query`, `body` | `body` chỉ với POST, PATCH; `path` phải khớp đúng một đoạn `:name` của path và ngược lại (FR-012) |
| `type` | `string`, `integer`, `number`, `boolean`, `uuid`, `date`, `json` | `json` chỉ ở `body` (FR-013b) |
| `array` | boolean | không ở `path`; không với `json` (FR-013a) |
| `max_items` | số nguyên dương hoặc rỗng | chỉ khi `array`; rỗng = 100 |
| `required` | boolean | tham số `path` luôn bắt buộc |
| `default` | giá trị đúng kiểu hoặc rỗng | không có với `path`, `json` |
| `min`, `max` | số hoặc rỗng | chỉ `integer`, `number` |
| `max_length` | số nguyên dương hoặc rỗng | chỉ `string` |

Chốt 2026-12-19 (điểm 6 của plan): tham số `query` được trùng tên một key query chung của API (`fields`, `filter`,
`limit`, `sort`, `search`, `export`, …); không có luật khi lưu. Trang hướng dẫn nêu các tên nên tránh (M-15).

## Câu của script (POST, PATCH; đổi 2026-12-21, thay cho Bước)

```sql
insert into orders (customer, total) values (:current_user, :total) returning id as order_id;
update stock set qty = qty - 1 where product = :product and qty > 0;
select id, total from orders where id = :order_id
```

Script tách ở `;` ngoài chuỗi, tên trong ngoặc kép và chú thích (`splitStatements` trong `checks.ts`); mỗi câu là một
câu `insert`, `update` hoặc `select` (R8). Cột của dòng đầu tiên một câu trả về thành giá trị cho các câu sau theo tên
hoặc alias, không ghi đè tham số hay giá trị dành riêng (FR-034). Không có khoảng số dòng (FR-032).

## Tên dùng được trong câu SQL

| Chỗ dùng | `:name` hợp lệ |
|----------|----------------|
| Câu của GET | tham số đã khai báo, `current_user`, `current_role` |
| Câu thứ n của script | như trên, cộng một từ có trong các câu 1 tới n-1 (kiểm theo chữ khi lưu; lúc chạy thiếu giá trị thì `CUSTOM_API_STEP_MISSING_COLUMN`) |

Tên do máy chủ sinh (`__limit`, `__<tham số>_<i>` cho mảng) bắt đầu bằng `__`, không khai báo và không viết được trong
câu SQL của admin (bộ kiểm coi là tên chưa khai báo).

## Lỗi khi lưu (`FAILED_VALIDATION`, `extensions.field` là đường dẫn tới ô)

| `type` | Khi nào |
|--------|---------|
| `custom_api_path_format` | path có ký tự ngoài chữ thường, số, `-`, `/`, đoạn `:name`; đoạn rỗng |
| `custom_api_path_params` | đoạn `:name` và tham số `path` không khớp một một |
| `custom_api_path_shape` | cùng method có path cùng hình dạng (`/a/:x` và `/a/:y`) |
| `custom_api_name_format` | tên tham số sai dạng |
| `custom_api_name_reserved` | `current_user`, `current_role`, `access_token` (tên query chung của API được phép: điểm 6 của plan) |
| `custom_api_name_duplicate` | tên trùng (FR-017) |
| `custom_api_param_rule` | tổ hợp `in`, `type`, `array`, `default`, khoảng không hợp lệ |
| `custom_api_statements_count` | script của POST, PATCH quá 10 câu (đổi 2026-12-21; `custom_api_steps_count` bỏ) |
| `custom_api_sql_required` | ô SQL rỗng |
| `custom_api_sql_multiple` | câu của GET có hơn một câu lệnh |
| `custom_api_sql_length` | SQL dài hơn 20.000 ký tự (2026-12-21, sau lượt thử OWASP); không luật SQL nào khác chạy |
| `custom_api_sql_kind` | từ khóa đầu câu không đúng chỗ dùng |
| `custom_api_sql_forbidden` | từ bị cấm, hoặc cú pháp database đọc khác bộ quét (2026-12-21: Postgres `$$`, `/* /*`, backtick, `\'`; MySQL `/*!`, `/*M!`, `#`, `--x`, `\'`; SQLite `[`), hoặc tên chỉ superuser của Postgres dùng được (`SUPERUSER_ONLY` của `blocklist.ts`, đọc trên câu như đã viết; Postgres thêm `U&`); `extensions.invalid` nêu từ, cú pháp hay tên đó |
| `custom_api_sql_placeholder` | `?` không hợp lệ theo vendor (FR-042: Postgres mọi `?` không có `\`; MySQL, SQLite `?` ngoài chuỗi), `\?` trên SQLite, hoặc `:name:` |
| `custom_api_sql_unknown_name` | `:name` không trỏ tới tên hợp lệ; `extensions.invalid` nêu tên |
| `custom_api_sql_cast_name` | tên tham số xuất hiện ngay sau `::` |
| `custom_api_sql_secret_table` | nêu tên bảng chỉ chứa bí mật |
| `custom_api_sql_secret_column` | bảng có cột bí mật kèm `*` hoặc tên cột bí mật |
| `custom_api_row_limit`, `custom_api_timeout` | số không hợp lệ |

Cặp `(method, path)` đã có: `RECORD_NOT_UNIQUE`, `field: path`. Body sai dạng (thiếu `name`, `method` lạ): 400
`INVALID_PAYLOAD` từ Joi của controller.

## Vòng đời

```text
tạo (active) ──► phục vụ ◄──► tắt (inactive, không so khớp) ──► xóa
     │                │
     └── sửa ─────────┘   mỗi lần ghi: xóa cache định nghĩa ở mọi replica (R5)
xóa access policy ──► id bị gỡ khỏi `policies` của mọi endpoint (R11)
```

Kết quả chạy thử không lưu ở đâu.

## Không đổi

- Mọi bảng `directus_*`: không cột mới, không dòng `directus_fields` mới.
- Redis: không key mới; một kênh bus mới `backoffice-custom-api` (thông điệp `{ type: 'reload' }`).
- Response cache dùng chung: không ghi câu trả lời nào của 042.
- `directus_activity`, `directus_revisions`: lần gọi endpoint không ghi. Tạo, sửa, xóa định nghĩa ghi như các service
  `backoffice_*` có sẵn: activity cho cả ba, revision cho tạo và sửa với cả dòng (đo M-17).
