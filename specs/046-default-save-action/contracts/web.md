# Contract: Web (D-252.2, D-252.4)

Không màn mới, route mới, request mới. Đường dẫn tính từ `apps/web/src/`. Số đo: [research.md](../research.md) R7 đến R11.

## 1. Chọn hành động

```ts
// modules/content/default-save-action.ts (mới)
export type DefaultSaveAction = 'save-and-quit' | 'save-and-stay' | 'save-and-add-new';

export function defaultSaveAction(
	setting: unknown,
	context: { singleton: boolean; createAllowed: boolean },
): DefaultSaveAction;
```

Trả lời theo bảng "Hành động thật sự" của [data-model.md](../data-model.md). Không đọc store, không ném lỗi với giá trị nào.

## 2. Trang item (`modules/content/routes/ItemRoute.vue`)

Một `computed` gọi hàm trên với `settingsStore.settings?.bo_default_save_action`, `isSingleton`, `createAllowed`. Kết quả dùng cho cả ba chỗ:

| Hành động thật sự | Bấm nút chạy | Tên (`aria-label`) | Mục bị ẩn trong menu |
|-------------------|--------------|--------------------|----------------------|
| `save-and-quit` | `saveAndQuit` | `save_and_quit`; singleton: `save` | Save and Quit |
| `save-and-stay` | `saveAndStay` | `save_and_stay` | Save and Stay |
| `save-and-add-new` | `saveAndAddNew` | `save_and_create_new` | Save and Create New |

- Tooltip (`title`) là tên đó, kèm phím trong ngoặc khi hành động có phím (Q-67 câu 4), viết bằng `translateShortcut` như menu của phiên
  bản. `save_and_quit` và `save` không có phím. Vì `title` khác `aria-label`, trình đọc màn hình đọc `title` như mô tả của nút; đây là chủ ý,
  mô tả cho biết phím tắt.
- Không có quyền lưu: tên và tooltip là `not_allowed` như trước.
- Nút tắt vì chưa có gì để lưu vẫn mang tên hành động. `createAllowed` chưa có giá trị thì tính như không tạo được.
- `disabledOptions` (quyền tạo, item mới) và điều kiện hiện menu giữ nguyên.
- Ba phím tắt, nút và menu của phiên bản: không chạm.
- `saveAndStay` khi đang tạo item mới mà câu trả lời không có khóa chính: đi tới `collectionRoute`, thay cho
  `/content/<collection>/undefined` (FR-007a). Các nhánh khác của hàm giữ nguyên.

**Lưu trùng** (FR-011): `ItemRoute` giữ một cờ riêng cho bốn hàm `saveAndQuit`, `saveAndStay`, `saveAndAddNew`, `saveAsCopyAndNavigate`. Cờ bật khi hàm bắt
đầu và tắt khi hàm xong, gồm cả lúc chờ `router.push`, `router.replace` (phải `await`), kể cả khi lưu lỗi. Cờ đang bật thì cả bốn hàm thoát ngay và nút
chính ở trạng thái đang chạy. Không dùng thẳng `saving` của `use-item`: nó tắt trước khi trang chuyển xong (research R15). Phím tắt gọi chính các hàm này
nên không cần sửa riêng. `saveVersionAction` không chạm.

**Form vừa mở lại** (FR-011a): `saveAndAddNew` thành công thì ghi một cờ của component, gắn với collection đang mở. Khi cờ có và đang tạo item mới,
`isSavable` chỉ xét `hasEdits`, bỏ nhánh "có giá trị mặc định thì lưu được". Nút, menu và phím tắt đều đã dựa vào `isSavable`. Rời trang thì cờ
mất theo component. Chỗ này áp dụng cho cả ba cách chạy hành động.

Mỗi chỗ sửa ghi `Backoffice (spec 046, D-252)`; hai chỗ trên ghi `D-252.4`; chỗ lấy từ PR ghi thêm `from DR 12 PR 27993`.

## 3. Menu (`components/SaveOptions.vue`)

| Thêm | Quy định |
|------|----------|
| mục `save-and-quit` | chữ `save_and_quit`; icon `arrow_back`, đứng đầu menu, trước "Save and Stay" (Q-67 câu 2); không có gợi ý phím |
| sự kiện `save-and-quit` | như bốn sự kiện có sẵn |
| prop `defaultAction` | kiểu là mã của một mục; mặc định `'save-and-quit'`; mục trùng với nó bị ẩn |

Sáu trang kia không truyền `defaultAction`, nên có đúng bốn mục cũ theo đúng thứ tự và không phải sửa.

## 4. Settings > Project (`modules/settings/routes/project/ProjectRoute.vue`)

Trong `fields`, field `bo_default_save_action` được thay bằng một bản sao có `system: true`, cùng `group` với field neo, `sort` của field
neo + 0,5 và `note` là `t('default_save_action_note')`. Field neo là `default_language` (Q-67 câu 3). DB chưa có cột thì
field không có trong danh sách, trang không có gì thêm. Không hỏi API là Backoffice hay Directus.

Lưu trang này đi qua `settingsStore.updateSettings` như trước: body chỉ có khóa vừa đổi, store có ngay giá trị mới.

## 5. Chuỗi

| Khóa | en-US | vi-VN | Nơi |
|------|-------|-------|-----|
| `default_save_action_note` | The action the Save button performs by default when editing an item. | Việc nút Lưu làm khi bấm ở trang item. | overlay, mới |
| `save_and_quit`, `save_and_stay`, `save_and_create_new` | có sẵn | có sẵn | không đổi |

Nhãn của field nằm ở dòng `directus_fields` ([data-model.md](../data-model.md)). Ba chuỗi tiếng Việt có sẵn viết hoa không giống nhau ("Lưu
và thoát", "Lưu và Tạo Mới"); feature này không đổi chúng.

## 6. Câu hỏi cho chủ thiết kế (Q-67): duyệt 2026-12-30

Chủ dự án kiêm chủ thiết kế duyệt cả năm câu theo cột đề xuất. Mọi đề xuất dùng recipe đã có (Q-8, ô chọn, D-243). Không màu, kích thước hay component mới.

| Câu | Đề xuất (đã duyệt) | Phương án khác |
|-----|---------|----------------|
| 1. Icon và chữ của nút Save | Giữ icon `check` cho cả ba hành động, không có chữ từ 640 px trở lên; tên hành động ở tooltip. Như Directus 12, và nút không đổi hình khi admin đổi cài đặt | Icon theo hành động (`check`, `add`...). `add` dễ nhầm với nút tạo item. Hoặc luôn có chữ cạnh icon: rõ hơn, chiếm chỗ của tiêu đề |
| 2. Mục "Save and Quit" | Đứng đầu menu, icon `arrow_back`, như Directus 12 | Icon `done_all` như menu của phiên bản; nhưng ở menu này `done_all` đang là "Save as Copy" |
| 3. Ô cài đặt | Ngay sau Default Language, nửa hàng (cạnh Project Owner). Nhãn "Default Save Action" / "Hành động mặc định khi lưu", ghi chú ở mục 5. Khi chưa chọn, ô hiện chữ mờ "Save and Quit"; mở ra có mục bỏ chọn | Để ở cuối trang trong thẻ riêng: không cần đặt chỗ, nhưng xa các cài đặt chung. Hoặc chữ mờ "Chọn một mục" |
| 4. Gợi ý phím tắt của hành động đang là mặc định | Đưa vào tooltip: "Save and Stay (Ctrl+S)"; tên trợ năng không kèm phím. Mục đó đã ẩn khỏi menu nên đây là chỗ duy nhất còn nhắc phím | Không nhắc |
| 5. 360 px và cảm ứng | Không thêm CSS. Dưới 640 px nút hiện tên hành động thành chữ như D-243; khi đầu trang có năm nút, tên dài xuống hai dòng, nút vẫn cao 40 px | Dùng chữ ngắn "Save" ở màn hình hẹp: gọn, nhưng chữ và hành động không khớp |

Hệ quả của câu 5: ở điện thoại, chữ trên nút đổi từ "Save" thành "Save and Quit" ngay cả khi admin chưa chọn gì (câu 9 của clarify).

**Recipe thêm vào `design-system/docs/component-specs.md`**, ngay sau Q-8, ở lượt 2:

> ### Default save action (Q-67; spec 046, D-252; Directus 12 PR 27993)
>
> - Item page save button: icon `check` for every action; `aria-label` is the action that runs (`save_and_quit`, `save_and_stay`,
>   `save_and_create_new`; `save` on a singleton), `title` the same with the shortcut in brackets when the action has one.
> - `SaveOptions`: `save_and_quit` (`arrow_back`) first; the action of the save button is left out (`defaultAction`).
> - Settings > Project: Select (half, clearable, placeholder `save_and_quit`) after Default Language with
>   `default_save_action_note`.
