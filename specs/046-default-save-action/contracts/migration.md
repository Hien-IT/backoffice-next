# Contract: Migration, quyền đọc, snapshot (D-252, D-252.1)

Không route mới, không service hay controller nào đổi. Số đo: [research.md](../research.md) R1, R3 đến R6.

## 1. Migration

| Điểm | Quy định |
|------|----------|
| File | `apps/api/src/database/backoffice-migrations/<yyyymmdd>A-add-default-save-action.ts`, ngày viết, sau `20261219A`; thêm vào cuối `BACKOFFICE_MIGRATIONS` ở `index.ts` |
| `name` | `Add Default Save Action` |
| Việc làm | thêm cột và dòng `directus_fields` theo [data-model.md](../data-model.md) |
| Chạy lại | không đổi gì; cột có sẵn được giữ, giá trị trong cột được giữ |
| Hai tiến trình không chung khóa | không lỗi, còn đúng một dòng field (giữ id nhỏ nhất) |
| `down` | không có |
| Ai chạy | `bootstrap`, `init`, trên mọi vendor, dưới khóa `backoffice-migrations` như các migration trước |

## 2. Trả lời của API

`GET /settings` và `PATCH /settings` có khóa `bo_default_save_action` khi DB đã chạy migration.

| Người gọi | Directus | Backoffice |
|-----------|----------|------------|
| Admin | có | có, giống Directus |
| Chỉ có app access: đọc | có | có, sau khi thêm vào `settings-fields.yaml`; các field ngoài danh sách vẫn theo D-262 |
| Chỉ có app access: ghi | 403 | 403 |
| Chưa đăng nhập, `GET /server/info` | không có | không có |

API nhận mọi chuỗi tới 255 ký tự; dài hơn: 400 `VALUE_TOO_LONG`, giống Directus.

## 3. Các danh sách phải thêm

| File | Thêm | Thiếu thì sao |
|------|------|---------------|
| `libs/system-data/src/app-access-permissions/settings-fields.yaml` | field, trong nhóm "What the app reads" | cài đặt chỉ chạy với admin, không có lỗi báo |
| `apps/web/src/permissions/app-permissions-data.json` | sinh lại bằng `nx run web:sync-permissions-data`, cùng commit với file YAML trên | `apps/web/scripts/sync-permissions-data.test.ts` đỏ: script của web đọc cùng file YAML |
| `apps/api/src/utils/diff-kind.ts` `BACKOFFICE_COLUMNS.directus_settings` | cột | áp dụng snapshot cũ sẽ xóa cột |
| `apps/api/src/database/backoffice-migrations/index.ts` | migration | `bootstrap` không chạy nó |
| `tests/parity/accepted-differences.ts` | năm mã D-252 đến D-252.4, loại `doc`, cùng commit | mã trong spec không có mục đối ứng |

## 4. Environment Sync

Không sửa. Field tự có trong nhóm Settings; test giữ điều đó ([tests.md](./tests.md)).
