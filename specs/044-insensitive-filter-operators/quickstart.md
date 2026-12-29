# Quickstart: Ba toán tử lọc không phân biệt hoa thường (044)

Không cấu hình, không migration. Cần API Backoffice; gọi domain Directus 11.17.4 với ba toán tử thì nhận 400 (D-250).

## 1. Thử nhanh qua API

```bash
export API=http://localhost:8055 TOKEN=<token của admin>
```

```bash
curl -g -H "Authorization: Bearer $TOKEN" "$API/items/customers?filter[email][_ieq]=AN.NGUYEN@example.com&fields=id,email"
```

Mong đợi: mọi item có email đó, không phân biệt hoa thường. Bảng đầy đủ: [contracts/api.md](./contracts/api.md) §1.

| Muốn | Filter |
|------|--------|
| bằng | `{ "email": { "_ieq": "an@example.com" } }` |
| khác | `{ "code": { "_nieq": "vn" } }` |
| không chứa | `{ "name": { "_nicontains": "test" } }` |
| qua quan hệ | `{ "customer": { "email": { "_ieq": "an@example.com" } } }` |
| đường dẫn json | `{ "json(meta, customer.name, text)": { "_ieq": "an" } }` (Postgres, SQLite) |
| GraphQL | `customers(filter: { email: { _ieq: "an@example.com" } }) { id }` |

## 2. Kiểm bằng tay trên app

1. Content → bộ lọc → field chuỗi → chọn mục mới, gõ giá trị sai hoa thường → danh sách đúng. Lưu bookmark, tải lại, mở
   lại.
2. Settings > Data Model → một field chuỗi → Validation: thêm rule bằng, không phân biệt hoa thường. Lưu item sai luật →
   thông báo đầu form nêu tên field và câu lỗi; mở item đó trong drawer của một field quan hệ thì lỗi hiện tại field.
   Lưu item đúng luật khác hoa thường → lưu được.
3. Settings > Access Policies → quyền đọc của một collection → Use custom → tab rule: không có ba mục. Quyền export: có.
4. Tạo permission bằng API với `_ieq` trong `permissions` → 400 `INVALID_PAYLOAD`.

## 3. Chạy test

```bash
pnpm nx run-many -t test -p @backoffice/utils,@backoffice/validation
```

```bash
pnpm nx run api:test -- operator validate-operator permissions.service import-access
```

```bash
pnpm nx run web:test -- system-filter validate-payload validate-item apply-conditions lang
```

```bash
pnpm nx run parity-tests:env-up --vendor=postgres
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- src/items/insensitive-operators.test.ts src/graphql/read.test.ts
```

Đổi `postgres` thành `mysql`, `sqlite3` để chạy vendor khác. Trên máy Apple Silicon chạy `unset DOCKER_DEFAULT_PLATFORM`
trước `env-up`. E2E: `content-filter-insensitive.spec.ts` ở ba cấu hình ([contracts/tests.md](./contracts/tests.md)).

## 4. Số đo

Đã đo đủ: Directus trên ba vendor (T002), 10 triệu dòng (T003), app Directus (T040). Kết quả ở
[research.md](./research.md) R1, R10, R11.
