# Data Model: Ba layout nội bộ của Content

**Feature**: 043-content-layouts | **Ngày**: 2026-12-23

Feature không có bảng, cột hay migration mới. Dữ liệu duy nhất được lưu là preset sẵn có trong `directus_presets`
(dùng chung với Directus), đúng dạng hiện nay (FR-052): `layout` là id của layout, `layout_options` và `layout_query`
là object có khóa là id của layout.

## 1. Preset

```json
{
  "layout": "bo-tree",
  "layout_options": { "bo-tree": { "parentField": "parent" }, "tabular": { "spacing": "cozy" } },
  "layout_query": { "bo-tree": { "page": 1, "limit": 25 } }
}
```

Luật chung cho ba layout:

- Chỉ đọc các khóa của mình (bảng dưới), kiểm kiểu của từng giá trị, bỏ qua khóa lạ. Giá trị sai kiểu coi như không có.
- Field được lưu mà không còn trong collection, hoặc không còn đúng loại, coi như không có (như `colorField` của
  calendar, D-233).
- Không ghi khóa nào ngoài `layout_options[<id>]` và `layout_query[<id>]`.
- Ở drawer chọn item, thay đổi tùy chọn không được ghi vào preset (FR-008a; `DrawerCollection` giữ bản sao cục bộ).

### 1.1 `bo-tree`

| Nơi | Khóa | Kiểu | Mặc định | Ghi chú |
|---|---|---|---|---|
| `layout_options` | `parentField` | string | field tự tham chiếu duy nhất, nếu chỉ có một | FR-012 |
| `layout_options` | `template` | string | template hiển thị của collection, không có thì `{{ <pk> }}` | FR-013 |
| `layout_options` | `subtitle` | string | không có | dòng phụ, FR-013 |
| `layout_options` | `sortField` | string | khóa chính | chỉ dùng khi collection không có `sort_field`, FR-015 |
| `layout_options` | `sortDirection` | `'asc'` hoặc `'desc'` | `'asc'` | như trên |
| `layout_query` | `page` | number | 1 | chỉ cho chế độ phẳng, FR-022 |
| `layout_query` | `limit` | number | 25 | chỉ cho chế độ phẳng; nghĩa như layout bảng |

Không lưu: trạng thái mở, đóng (FR-016); số trang đã nạp của từng cấp. Mỗi cấp nạp 100 item mỗi lần (FR-014), con số
này không phải tùy chọn.

### 1.2 `bo-timeline`

| Nơi | Khóa | Kiểu | Mặc định | Ghi chú |
|---|---|---|---|---|
| `layout_options` | `startDateField` | string | không có (layout hiện lời báo chọn field) | bắt buộc, FR-024 |
| `layout_options` | `endDateField` | string | không có | |
| `layout_options` | `template` | string | `{{ <pk> }}` | tiêu đề |
| `layout_options` | `colorField` | string | không có | chỉ field có interface `select-color` |
| `layout_options` | `scale` | `'day'`, `'week'`, `'month'`, `'quarter'` | `'month'` | FR-027 |
| `layout_options` | `viewStart` | string (ISO, `formatISO`) | đầu khoảng chứa hôm nay | FR-027 |
| `layout_options` | `view` | `'chart'` hoặc `'table'` | `'chart'` | bảng thay thế, FR-030; có lưu (Q-62 câu 7, duyệt 2026-12-23) |

`layout_query` không dùng. Bốn tên đầu trùng tên khóa của calendar (`calendar/types.ts`) để dễ đọc; hai layout không
dùng chung giá trị vì khóa ngoài cùng là id của layout.

### 1.3 `bo-spreadsheet`

Cùng khóa và cùng nghĩa với layout bảng (`tabular/types.ts`), dưới khóa `bo-spreadsheet` (FR-035):

| Nơi | Khóa |
|---|---|
| `layout_options` | `widths`, `align`, `spacing`, `pinned` (D-241) |
| `layout_query` | `fields`, `sort`, `page`, `limit` |

## 2. State chỉ có trên trang (không lưu)

| Layout | State | Dạng | Vòng đời |
|---|---|---|---|
| Tree | nút đang mở | `Record<khóa chính, boolean>` | mất khi rời trang |
| Tree | các cấp đã nạp | theo id cha: danh sách item, số con, trang đã nạp | nạp lại khi `refresh()` |
| Tree | `saving` | boolean | khóa di chuyển tới khi request ghi xong (FR-021a) |
| Timeline | item của khoảng đang xem | danh sách của `useItems` | nạp lại khi đổi khoảng, bộ lọc |
| Spreadsheet | `edits` | `Record<khóa chính, Record<field, giá trị>>` | tới khi Lưu thành công hoặc Hủy |
| Spreadsheet | `created` | danh sách dòng mới, mỗi dòng có khóa tạm | tới khi Lưu thành công hoặc Hủy; bỏ được từng dòng |
| Spreadsheet | `saving` | boolean | khóa Lưu, Hủy, sửa ô (FR-039a) |
| Spreadsheet | `errors` | theo khóa (thật hoặc tạm) và field: loại lỗi | xóa khi ô đó được sửa lại, khi Lưu lại, khi Hủy |

Chuyển trạng thái của Spreadsheet:

```text
sạch --sửa một ô hoặc nhập vào dòng trống--> có thay đổi
có thay đổi --Hủy--> sạch
có thay đổi --Lưu, kiểm ở client lỗi--> có thay đổi (lỗi ở ô, không gửi request)
có thay đổi --Lưu, phần tạo lỗi--> có thay đổi (không gửi phần sửa)
có thay đổi --Lưu, phần tạo xong, phần sửa lỗi--> có thay đổi (created rỗng, edits còn)
có thay đổi --Lưu, không có trả lời--> có thay đổi (chưa biết đã ghi hay chưa; phải nạp lại lưới rồi mới Lưu được)
có thay đổi --Lưu xong--> sạch (nạp lại, báo số item đã tạo)
```

## 3. Dữ liệu đọc từ API (không đổi)

| Nguồn | Dùng cho |
|---|---|
| store relations: `collection === related_collection` | field cha của Tree |
| `collection.meta.sort_field` | thứ tự anh em và đổi thứ tự của Tree |
| `collection.meta.display_template` | template mặc định của Tree |
| store fields: `type`, `meta.interface`, `meta.readonly`, `meta.hidden`, `meta.conditions`, `meta.special`, `schema.is_generated` | field ngày của Timeline, ô sửa được của Spreadsheet |
| store permissions: `getPermission(collection, 'update' / 'create')` | kéo thả của Tree, ô sửa được và dòng trống của Spreadsheet |
| `server.info.queryLimit.max` | giới hạn nạp của Timeline, số dòng mỗi trang |
