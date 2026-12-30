# Data Model: Hành động mặc định của nút Save (046)

Không bảng mới. Một cột `bo_*` trên `directus_settings` và một dòng `directus_fields`, thêm bằng migration riêng của Backoffice
(Nguyên tắc II; [research.md](./research.md) R1).

## Cột `directus_settings.bo_default_save_action`

| Thuộc tính | Giá trị |
|------------|---------|
| Kiểu | string (Knex `table.string`, 255), nullable |
| Mặc định | không có |
| Giá trị app ghi | `save-and-quit`, `save-and-stay`, `save-and-create-new`, hoặc null |
| null, chuỗi khác | app coi như chưa chọn: lưu rồi quay về danh sách |
| FK, index, CHECK | không |
| Ai đọc | admin; mọi người có app access (danh sách `settings-fields.yaml`) |
| Ai ghi | người có quyền sửa `directus_settings`, ở cả hai app |

## Dòng `directus_fields`

| Cột | Giá trị |
|-----|---------|
| `collection` | `directus_settings` |
| `field` | `bo_default_save_action` |
| `special` | để trống |
| `interface` | `select-dropdown` |
| `options` | `{ "placeholder": "$t:save_and_quit", "allowNone": true, "choices": [ { "text": "$t:save_and_quit", "value": "save-and-quit" }, { "text": "$t:save_and_stay", "value": "save-and-stay" }, { "text": "$t:save_and_create_new", "value": "save-and-create-new" } ] }` |
| `width` | `half` |
| `hidden`, `readonly` | false |
| `note` | để trống (không dịch được theo ngôn ngữ; app web đặt, R2) |
| `translations` | en-US "Default Save Action", vi-VN "Hành động mặc định khi lưu" |
| `sort` | để trống (vị trí ở Backoffice do trang Project đặt) |

`options` và `translations` ghi dạng chuỗi JSON, như các migration trước. Một dòng duy nhất; migration xóa dòng trùng.
`placeholder`, nhãn và ghi chú theo Q-67 câu 3, duyệt 2026-12-30.

## Hành động thật sự (không lưu)

| Cài đặt | Thường, tạo được | Thường, không tạo được | Singleton |
|---------|------------------|------------------------|-----------|
| null, lạ, thiếu khóa | `save-and-quit` | `save-and-quit` | `save-and-quit` (*) |
| `save-and-quit` | `save-and-quit` | `save-and-quit` | `save-and-quit` (*) |
| `save-and-stay` | `save-and-stay` | `save-and-stay` | `save-and-quit` (*) |
| `save-and-create-new` | `save-and-add-new` | `save-and-quit` | `save-and-quit` (*) |

(*) Hàm lưu này không chuyển trang khi là singleton, nên người dùng ở lại trang. Tên nút là "Save".

`save-and-add-new` là mã của mục "Save and Create New" trong menu, có từ Directus 11.

## Bảng có sẵn bị ảnh hưởng (không đổi cấu trúc)

- `backoffice_migrations`: thêm một dòng.
- `directus_activity`, `directus_revisions`: đổi cài đặt được ghi như mọi field của Settings.

## Gỡ tay (không có `down`)

Xóa cột `bo_default_save_action`, dòng `directus_fields` của nó và dòng migration trong `backoffice_migrations`, rồi
`node cli.js cache clear --system`. Ghi vào `deploy/README.md`, mục "Migration riêng của Backoffice".
