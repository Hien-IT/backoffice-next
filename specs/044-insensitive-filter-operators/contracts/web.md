# Contract: Web (D-250.4, FR-019 đến FR-023)

Không màn mới, route mới hay component mới. Danh sách toán tử không phụ thuộc API là Backoffice hay Directus.

## 1. Danh sách toán tử

`interfaces/_system/system-filter/utils.ts` (hàm mới):

```ts
export function filterOperatorsForType(
	type: Type,
	options?: { includeValidation?: boolean; excludeInsensitive?: boolean },
): string[];
```

Trả danh sách của `@directus/utils`; khi danh sách có `icontains` và không bật `excludeInsensitive` thì chèn ba toán tử.
`Nodes.vue` (`getCompareOptions`) gọi hàm này. `SystemFilter.vue` giữ cách chọn toán tử mặc định.

| Chỗ | Ba mục |
|-----|--------|
| Trang Content, drawer chọn item, Export, form preset, Files, Users, Activity | có |
| Panel Insights, tùy chọn của interface quan hệ, bộ lọc email khi đăng ký | có |
| Validation, condition của field; tab validation của permission; tab rule của quyền import, export | có |
| Dòng lọc theo đường dẫn json kiểu chữ | có |
| Tab rule lọc item của quyền đọc, tạo, sửa, xóa | không |
| Field số, ngày, boolean, uuid, json, hash, geometry | không |

Danh sách dài thì cuộn trong menu như hiện nay, kể cả ở 360px, bằng cảm ứng, và ở dòng
nằm trong nhóm lồng nhau. Menu không đổi nên không thêm ca E2E ở 360px.

Khi API từ chối bộ lọc (API là Directus), mỗi chỗ hiện lỗi như hiện nay: trang danh sách, drawer và ô panel đều đã có phần
báo lỗi của mình.

## 2. Prop `excludeInsensitive` (mặc định `false`)

| File | Thay đổi |
|------|----------|
| `system-permissions/detail/PermissionsTab.vue` | option `excludeInsensitive: true` khi `permission.action` không phải `import`, `export` |
| `system-filter/SystemFilter.vue` | prop, truyền xuống `Nodes` |
| `system-filter/Nodes.vue` | prop, dùng trong `getCompareOptions`, truyền xuống `Nodes` lồng nhau |

Dòng có sẵn ba toán tử ở tab này vẫn hiện nhãn và không tự đổi (FR-021). Danh sách của dòng đó không có mục nào được đánh
dấu đang chọn, vì toán tử đang dùng không nằm trong danh sách. Lưu lại rule đó thì hiện lỗi `INVALID_PAYLOAD` như lỗi lưu
permission hiện nay, và thay đổi trên form còn nguyên.

Tab này không có chữ giải thích vì sao thiếu ba mục (chủ dự án, 2026-12-30, theo đề xuất của checklist ux).

## 3. Ô giá trị

`InputGroup.vue`: ba toán tử vào danh sách dùng `interface-input` (ô chữ của `_icontains`). Nút so với field khác (028)
không hiện ở ba toán tử. Khi đổi toán tử của một dòng, giá trị theo
hành vi sẵn có của `Nodes.vue`:

| Đổi từ | Giá trị sau khi đổi sang ba toán tử |
|--------|-------------------------------------|
| toán tử một giá trị (`_eq`, `_icontains`...) | giữ nguyên |
| toán tử nhiều giá trị (`_in`, `_nin`, `_between`, `_nbetween`) | giữ giá trị đầu tiên |
| `_null`, `_nnull`, `_empty`, `_nempty` | để trống |

Chữ `null` gõ vào ô được API hiểu là không có giá trị, và `true`, `false` được so như chữ (FR-005, FR-006). Ô giá trị không
báo gì thêm, như với các toán tử khác; trang hướng dẫn nêu trường hợp `null`.

## 4. Chuỗi

Khóa phẳng trong `lang/overlay/{en-US,vi-VN}.ts`; `withInsensitiveLabels` nối vào `operators.<tên>` và
`validationError.<tên>` khi nạp ngôn ngữ (research R9).

## 5. Câu hỏi cho chủ thiết kế: đã trả lời 2026-12-30

Chủ dự án kiêm chủ thiết kế trả lời cả bốn câu ngày 2026-12-30, đều theo đề xuất:

| Câu | Trả lời |
|-----|---------|
| 5.1 Nhãn | Theo mẫu đang có (bảng dưới) |
| 5.2 Câu lỗi | Ghi "(case-insensitive)" ở en-US, "(không phân biệt hoa thường)" ở vi-VN (bảng dưới) |
| 5.3 Vị trí | Phương án A: cạnh mục cùng nghĩa |
| 5.4 Recipe Q-7 | Duyệt gạch đầu dòng dưới đây |

**5.1. Nhãn trong danh sách toán tử.** Theo mẫu nhãn đang có của các toán tử không phân biệt hoa thường:

| Khóa | en-US | vi-VN |
|------|-------|-------|
| `operator_ieq` | Equals (insensitive) | Bằng (không phân biệt hoa thường) |
| `operator_nieq` | Doesn't equal (insensitive) | Không bằng (không phân biệt hoa thường) |
| `operator_nicontains` | Doesn't contain (insensitive) | Không chứa (không phân biệt hoa thường) |

**5.2. Câu lỗi của form.** Bản en-US dùng "(insensitive)" ở nhãn, theo các nhãn đang có, và
"(case-insensitive)" ở câu lỗi, vì câu lỗi đứng một mình nên cần đủ nghĩa. Chủ thiết kế chọn giữ hai cách gọi.

| Khóa | en-US | vi-VN |
|------|-------|-------|
| `validation_error_ieq` | Value has to be {valid} (case-insensitive) | Dữ liệu phải là {valid} (không phân biệt hoa thường) |
| `validation_error_nieq` | Value can't be {invalid} (case-insensitive) | Dữ liệu không thể là {invalid} (không phân biệt hoa thường) |
| `validation_error_nicontains` | Value can't contain {substring} (case-insensitive) | Dữ liệu không thể chứa {substring} (không phân biệt hoa thường) |

**5.3. Vị trí trong danh sách.** Danh sách của field chuỗi hiện có 19 mục, sẽ là 22.

| Phương án | Vị trí | Nhận xét |
|-----------|--------|----------|
| A (đã chọn) | "Doesn't contain (insensitive)" ngay sau "Contains (insensitive)"; hai mục bằng, khác ngay sau "Doesn't equal" | Mỗi mục cạnh mục cùng nghĩa; như Directus 12 |
| B | cả ba ngay sau "Contains (insensitive)" | Ba mục mới ở một chỗ, nhưng tách khỏi "Equals" |
| C | cả ba ở cuối danh sách | Dễ thấy là mới, khó tìm về sau |

**5.4. Gạch đầu dòng thêm vào recipe Q-7** (`design-system/docs/component-specs.md`), thêm ở lượt 2:

> - Case-insensitive operators (spec 044, D-250.4): string fields also list `ieq`, `nieq` and `nicontains`, each next to its
>   case-sensitive or insensitive relative, with the text input of `icontains` as the value control. Every filter has them but the
>   item rule tab of the read, create, update and delete permissions (`excludeInsensitive`), whose rules the API refuses.

Không màu, biểu tượng hay kích thước mới.
