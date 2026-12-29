# Contract: Rule kiểm ngoài DB (FR-018, FR-018a, FR-018b, D-250.5)

Áp dụng cho validation của field và của permission, condition của field, điều kiện dòng của quyền import, bước Condition
của flow và bộ lọc email khi đăng ký.

## 1. Bảng quyết định

`rule` là giá trị trong luật, `value` là giá trị của item. "Bằng" và "chứa" so sau khi đổi cả hai về chữ (`filterText`)
và về chữ thường.

| `value` | `_ieq` rule | `_nieq` rule | `_nicontains` rule |
|---------|-------------|--------------|--------------------|
| chữ, số, boolean, thời điểm | qua khi bằng | qua khi không bằng | qua khi không chứa |
| chuỗi rỗng | qua khi rule cũng rỗng | ngược lại | qua, trừ khi rule rỗng |
| null | không qua | qua | qua |
| danh sách, object | không qua | qua | danh sách: qua khi không phần tử nào chứa; object: qua |
| không có trong payload | không kiểm; `requireAll` thì lỗi `any.required` | như bên trái | như bên trái |

Rule null: `_ieq` null như `_eq` null (loại lỗi `null`), `_nieq` null như `_neq` null (loại lỗi `nnull`), `_nicontains`
null so với chữ `null`.

**Bảng ca dùng chung**: `tests/fixtures/insensitive-rules/cases.json`, mỗi ca có `operator`, `rule`, `value`, `passes`.
Test của `libs/utils` và của `apps/web` cùng đọc file này.

## 2. Lỗi

API: 400 `FAILED_VALIDATION`, mỗi luật một lỗi.

| Loại (`extensions.type`) | Dữ liệu kèm | Câu lỗi |
|--------------------------|-------------|---------|
| `ieq` | `valid` | `Validation failed for field "code". Value has to be "vn" (case-insensitive).` |
| `nieq` | `invalid` | `... Value can't be "vn" (case-insensitive).` |
| `nicontains` | `substring` | `... Value can't contain "test" (case-insensitive).` |

Loại lỗi và câu của các toán tử có sẵn không đổi, kể cả `_icontains` vẫn báo `contains`.

## 3. Hai app trên cùng DB

| Trường hợp | Backoffice | Directus 11.17.4 |
|------------|------------|------------------|
| `POST`, `PATCH /items` trái validation có ba toán tử | 400 `FAILED_VALIDATION` | 200, giá trị được ghi (đo) |
| Condition của field có ba toán tử, trên app | áp dụng khi khớp | [Inference] luôn áp dụng |
| Bước Condition của flow | đi đúng nhánh | [Inference] luôn đi nhánh đúng |
| `POST /users/register` với email trái bộ lọc | 403 `FORBIDDEN`, như với các toán tử khác | [Inference] nhận, tạo user |
| Import có rule của quyền import | dòng trái rule làm cả file bị từ chối 403, như `_eq` | không có quyền import riêng |

**So với bộ lọc trong DB**, cùng một điều kiện khác nhau ở bốn chỗ: item null qua `_nieq`, `_nicontains` ở đây nhưng
không khớp khi lọc; field `csv` là danh sách ở đây nhưng là một chuỗi khi lọc; chữ có dấu theo mọi ký tự ở đây, theo quy
tắc của DB khi lọc; `%`, `_` và `\` trong giá trị của `_nicontains` so nguyên văn ở đây, có nghĩa riêng khi lọc. Vì vậy
quyền import và quyền export có cùng rule có thể xử lý khác nhau ở các chỗ đó.

**Web và API**: lỗi hiện ở đúng chỗ như validation tùy chỉnh hiện nay. Trang item không kiểm trước khi gửi; API từ chối
thì thông báo đầu form nêu tên field và câu lỗi. Drawer item, layout Spreadsheet và interface bản dịch kiểm trước khi
gửi. Bộ kiểm ở web bỏ qua giá trị null, API vẫn kiểm. Bảng đầy đủ: research R8.

## 4. Code

| File | Thay đổi |
|------|----------|
| `libs/utils/src/shared/insensitive.ts` (mới) | `matchesInsensitive` |
| `libs/utils/src/shared/generate-joi.ts` | nhánh của ba toán tử; rule null vào nhánh `_eq`, `_neq` |
| `libs/validation/src/utils/joi-to-error-extensions.ts` | ba nhánh, sau nhánh `contains` |
| `libs/validation/src/errors/failed-validation.ts` | ba câu |
| `apps/web/src/utils/validate-payload.ts` (mới) | cùng chữ ký với `validatePayload` của gói npm; tự kiểm ba toán tử; `_ieq`, `_nieq` null đổi thành `_eq`, `_neq` null rồi giao cho gói npm; phần khác giao nguyên |
| `apps/web/src/components/form/utils/{validate-item,apply-conditions}.ts` | đổi import |
| `apps/web/src/components/form/utils/joi-to-error-extensions.ts` | ba nhánh như bản API |
| `apps/web/src/components/form/utils/format-validation-structure.ts` | ba toán tử vào ba nhánh tham số: câu mô tả của luật nằm trong nhóm "và", "hoặc" |
