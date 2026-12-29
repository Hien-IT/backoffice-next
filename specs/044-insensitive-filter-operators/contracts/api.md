# Contract: API REST, GraphQL, permission (D-250, D-250.2, D-250.3)

Không path, header hay dạng response mới. Cột Directus là số đo ngày 2026-12-30 trên Postgres, MySQL và SQLite (research
R11).

## 1. Filter (`GET`, `SEARCH /items/:collection`, `?export=`, `POST /utils/export/:collection`, aggregate, `deep`)

Dữ liệu mẫu: `code` kiểu `string` có `ABC`, `abc`, `Abd`, null; `name` có `Đà Nẵng`; `total` kiểu `integer`.

| Filter | Backoffice | Directus 11.17.4 |
|--------|------------|------------------|
| `code` `_ieq` `aBc` | 200: `ABC`, `abc` | 400 `INVALID_QUERY` |
| `code` `_nieq` `aBc` | 200: `Abd` (không có item null) | 400 |
| `code` `_nicontains` `C` | 200: `Abd` (không có item null) | 400 |
| `name` `_ieq` `Đà Nẵng` | 200: có item đó ở mọi vendor (FR-003) | 400 |
| `code` `_ieq` null | 200: item null | 400 |
| `code` `_nieq` null | 200: item khác null | 400 |
| `code` `_nicontains` null | 200: item khác null không chứa chữ `null` | 400 |
| `code` `_ieq` `true` hoặc `5` | 200: so như chữ `true`, `5` (FR-006) | 400 |
| `code` `_ieq` chuỗi rỗng | 400 `You can't filter for an empty string in "_ieq". Use "_empty" or "_nempty" instead` | 400, cùng câu |
| `code` `_ieq` danh sách | 400 `The filter value for "_ieq" has to be a string, number, or boolean` | 400, cùng câu |
| `total` `_ieq` `5` | 400 `"integer" field type does not contain the "_ieq" filter operator` | 400, cùng câu |
| field `conceal` `_ieq` | 400 `Field with "conceal" special does not allow the "_ieq" filter operator` | 400, câu của kiểu `string` |
| `json(meta, a.b, text)` `_ieq` `x` | 200 ở Postgres, SQLite; 400 ở vendor khác (023) | 403 (D-184) |
| `json(meta, a.b, number)` `_ieq` `5` | 400, câu lỗi mang `"float"` | 403 (D-184) |
| `code` `_ieq` `$FIELD(name)` | 200: so với chuỗi nguyên văn `$FIELD(name)` | 400 |
| user không có quyền đọc `code` | 403 `FORBIDDEN` như `_eq` | 403, cùng câu |

Kiểu nhận ba toán tử: `string`, `text`, `csv`, `binary`. Kiểu khác không đổi. Field quan hệ theo kiểu của cột khóa; cột có
kiểu không nhận ra trả 400.

**Theo vendor** (đo, research R1, R3):

| | Postgres | MySQL (collation mặc định) | SQLite |
|---|---|---|---|
| `_ieq` `Đà Nẵng` | `Đà Nẵng`, `ĐÀ NẴNG`, `đà nẵng` | ba giá trị đó và `Da Nang` | chỉ `Đà Nẵng` |
| cột `binary` | 400: kiểu cột không có toán tử | phân biệt hoa thường; giá trị có chữ hoa không khớp chính nó | như cột chuỗi |

### Câu lệnh (`apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts`, `applyWhere`)

| Toán tử | null | Giá trị khác |
|---------|------|--------------|
| `_ieq` | `is null` | `LOWER(cột) = LOWER(?)` |
| `_nieq` | `is not null` | `LOWER(cột) <> LOWER(?)` |
| `_nicontains` | như chữ `null` | `LOWER(cột) NOT LIKE LOWER(?)`, binding `%giá trị%` |

`?` là `filterText(value)`; không giá trị nào ghép vào câu lệnh (FR-007).

## 2. Hàm dùng chung (`libs/utils/src/shared/insensitive.ts`, mới)

```ts
export const INSENSITIVE_OPERATORS = ['_ieq', '_nieq', '_nicontains'] as const;
export type InsensitiveOperator = (typeof INSENSITIVE_OPERATORS)[number];
export function isInsensitiveOperator(operator: string | undefined): operator is InsensitiveOperator;
export function filterText(value: unknown): string;                    // Date → ISO, còn lại String(value)
export function matchesInsensitive(operator: InsensitiveOperator, rule: unknown, value: unknown): boolean; // validation.md
```

`getFilterOperatorsForType('string')` có thêm `nicontains`, `ieq`, `nieq`, có hay không có `includeValidation`.

## 3. Permission (`POST`, `PATCH /permissions`, GraphQL `create`, `update_permissions_item(s)`, ghi lồng từ `/policies`)

| Body có | Backoffice | Directus 11.17.4 |
|---------|------------|------------------|
| `permissions` chứa một trong ba toán tử, ở mọi độ sâu, dạng object hoặc chuỗi JSON | 400 `INVALID_PAYLOAD` `Permission filters cannot use the "_ieq" operator`; permission không đổi | 200; request đọc của policy sau đó trả 400 |
| `PATCH` không gửi `permissions`, permission trong DB đã có ba toán tử | 200 | 200 |
| `validation` chứa một trong ba toán tử | 200 | 200, nhưng rule bị bỏ qua |
| `/backoffice/permissions` (`import`, `export`), `permissions` hoặc `validation` | 200 | 404 (D-189.6) |

Path json và `$FIELD` vẫn bị từ chối như cũ ở mọi chỗ trên (D-185, D-204).

## 4. GraphQL (`/graphql`, `/graphql/system`)

```graphql
input string_filter_operators { ... _ieq: String  _nieq: String  _nicontains: String }
input id_filter_operators     { ... _ieq: ID      _nieq: ID      _nicontains: ID }
```

- Kết quả bằng REST với cùng điều kiện. Khóa chính kiểu chuỗi lọc được (dùng `string_filter_operators`). Khóa uuid trả
  `INVALID_QUERY`. Khóa số dùng `number_filter_operators`, không có ba field, nên trả 400 `GRAPHQL_VALIDATION` như Directus.
- Biến không truyền: `INVALID_QUERY`, câu `The filter value for "_ieq" has to be a string, number, or boolean`, như `_eq`.
- Directus 11.17.4: 400 `GRAPHQL_VALIDATION`, `Field "_ieq" is not defined by type "string_filter_operators"`.
- Introspection và SDL: chỉ khác ba field đó trong hai kiểu input (D-250.3). Câu lỗi của một toán tử gõ sai chỉ có thể
  khác ở phần gợi ý "Did you mean"; mã lỗi và phần còn lại giữ nguyên.
