# Contract: web của 043

Không route mới và không request dạng mới ở API, nên không có contract API. File này ghi: nơi layout được đăng ký và
lọc, request của từng layout, hành vi ở chế độ chọn, kênh giữa layout và trang, chuỗi mới, và các câu hỏi mở của
design-system. Lý do của từng lựa chọn ở [research.md](../research.md); dạng preset ở [data-model.md](../data-model.md).

## 1. Đăng ký và lọc (FR-001..FR-011, D-239.2)

```ts
// apps/web/src/layouts/index.ts
export const BO_LAYOUTS = ['bo-tree', 'bo-timeline', 'bo-spreadsheet'];
export function getLayouts(collection?: string | null): LayoutConfig[];
export function getLayout(id: string | null | undefined, collection?: string | null): LayoutConfig | undefined;
```

| Lời gọi | Kết quả |
|---|---|
| `getLayouts()` | năm layout có sẵn và layout của extension, như hiện nay |
| `getLayouts('articles')` | như trên cùng ba layout mới |
| `getLayouts('directus_users')` | như `getLayouts()` |
| `getLayout('bo-tree')`, `getLayout('bo-tree', 'directus_files')` | `undefined` (nơi gọi rơi về bảng, hoặc `cards` ở Files) |
| `getLayout('bo-tree', 'articles')` | layout nội bộ, kể cả khi một extension có cùng id |

`LayoutSidebarDetail.vue` nhận prop tùy chọn `collection` và liệt kê `getLayouts(collection)`. Nơi truyền collection:
`CollectionRoute.vue`, `DrawerCollection.vue`, `PresetItemRoute.vue`. Thứ tự trong ô chọn: theo `id` như hiện nay
(`sortBy(..., 'id')`), nên ba layout mới đứng trước `calendar`; thứ tự khác là một phần của Q-61.

| Layout | `id` | `name` | `icon` (Material Symbols, đề xuất) |
|---|---|---|---|
| Tree | `bo-tree` | `$t:layout-bo-tree` | `account_tree` |
| Timeline | `bo-timeline` | `$t:layout-bo-timeline` | `view_timeline` |
| Spreadsheet | `bo-spreadsheet` | `$t:layout-bo-spreadsheet` | `table_view` |

## 2. Tree

### 2.1 Request đọc

`F` = `props.filter`; `P` = `layout_options.parentField`; `S` = thứ tự theo FR-015.

| # | Khi nào | Request |
|---|---|---|
| T1 | mở layout, `refresh()`, nút "nạp thêm" ở gốc | `GET /items/:c?filter={"_and":[F,{"P":{"_null":true}}]}&fields=<pk>,<field của template>,P,<sort_field nếu có>&sort=S&limit=100&page=n` |
| T2 | mở một nút, "nạp thêm" trong nút | như T1 với `{"P":{"_eq":<id>}}` |
| T3 | sau mỗi T1, T2 có kết quả | `GET /items/:c?aggregate[count]=<pk>&groupBy[]=P&filter={"_and":[F,{"P":{"_in":[<id vừa nạp>]}}]}&limit=<số id>` |
| T4 | mở layout, `refresh()` | `GET /items/:c?aggregate[countDistinct]=<pk>&filter=F` |
| T5 | chế độ phẳng (có `search` hoặc `filterUser`) | request của `useItems`: `filter`, `search`, `sort=S`, `page`, `limit` |
| T6 | sau khi chọn đích ở "Chuyển vào…" | `GET /items/:c/:id?fields=<pk>,P`, lặp theo chuỗi cha (§2.2) |

Nút có số con lớn hơn 0 ở T3 thì có nút mở; số con lớn hơn số item đã nạp của cấp đó thì có "nạp thêm". Số item của cấp
gốc: khi trang nhận về đầy `limit` thì thêm một request dạng T4 với bộ lọc của cấp đó.

### 2.2 Request ghi

| Thao tác | Request | Sau đó |
|---|---|---|
| đổi thứ tự cùng cha (kéo, Move up, Move down) | `PATCH /items/:c` `[{ "<pk>": <id>, "<sort_field>": <vị trí từ 1> }, ...]`, chỉ các anh em có số thay đổi | không nạp lại |
| sang cha khác (kéo, Indent, Outdent, Chuyển ra gốc, Chuyển vào…) | một `PATCH /items/:c` thân mảng: dòng của nút có `"P": <id cha mới hoặc null>`; khi có `sort_field`, `sortAllowed` và cấp đích đã nạp hết: thêm `<sort_field>` của nút và của các anh em có số thay đổi | T3 cho cha cũ và cha mới |
| request lỗi | không có | hai cấp trở về trạng thái trước, `showUnexpectedError` |

Không gửi request khi đích là chính nút đó hoặc một con cháu đã nạp của nó (FR-019), và khi vị trí không đổi. Không gọi
`/utils/sort`: khi field sắp xếp có số trùng, API đánh số lại từng dòng của cả collection
(`apps/api/src/services/utils.service.ts:91-101`, Directus cũng vậy). Khi một request ghi chưa xong thì tay kéo và các
mục di chuyển bị khóa (FR-021a).

"Chuyển vào…" mở `DrawerCollection` (chọn một, không có prop mới). Chọn xong, app đọc chuỗi cha của đích, mỗi cấp một
`GET /items/:c/:id?fields=<pk>,P` (T6), tới gốc. Gặp nút đang chuyển, gặp lại một id đã đọc (vòng
lặp có sẵn), hoặc một request lỗi: không ghi, hiện `tree_move_into_refused`.

### 2.3 Khi nào kéo thả và menu di chuyển có

| Điều kiện | Chuyển cha | Đổi thứ tự |
|---|---|---|
| quyền sửa `P`, `P` không `readonly` | có | - |
| collection có `sort_field`, `sortAllowed`, cấp đã nạp hết | - | có |
| cấp chưa nạp hết | có (chỉ ghi `P`) | không |
| một request ghi chưa xong | không | không |
| chế độ phẳng, chế độ chọn, `readonly` của layout | không | không |

## 3. Timeline

| # | Khi nào | Request |
|---|---|---|
| L1 | mở layout, đổi khoảng, mức thời gian, bộ lọc, tìm kiếm, `refresh()` | `GET /items/:c?filter=<mergeFilters(F, lọc khoảng)>&search=&fields=<pk>,<field của template>,<start>,<end>,<màu>&sort=<start>,<pk>&limit=min(500, queryLimit.max)&page=1` |
| L2 | cùng lúc với L1 | request đếm của `useItems` (`aggregate[countDistinct]`, cùng `filter`, `search`) |
| L3 | cùng lúc với L1 | `GET /items/:c?aggregate[countDistinct]=<pk>&filter={"_and":[F,{"<start>":{"_null":true}}]}&search=` |

Lọc khoảng `[a, b]` (`a` theo `formatISO`; `b` là mili giây cuối của khoảng): chỉ có start →
`{"<start>":{"_between":[a,b]}}`; có end →
`{"_or":[{"<start>":{"_between":[a,b]}},{"_and":[{"<start>":{"_lt":a}},{"<end>":{"_gt":a}}]}]}` (`_gte` khi end là
`date`, vì ngày kết thúc tính cả ngày đó). Khi viết lượt 2, hai nhánh này thay ba nhánh của calendar: ba nhánh còn nạp item
không có ngày bắt đầu và item có end trước start nằm ngoài khoảng, là các item không vẽ được trong khoảng.

Không có request ghi. Lùi, tới, hôm nay, đổi mức thời gian và đổi Biểu đồ / Bảng ghi `layout_options`.

| Tình huống | Hiện |
|---|---|
| chưa có `startDateField`, collection có field ngày | `BoInfo` mời chọn field ở tùy chọn |
| collection không có field ngày | `BoInfo` nêu loại field cần có (FR-006) |
| L2 lớn hơn `limit` | `BoNotice` warning `dataset_too_large_currently_showing_n_items` cùng `timeline_narrow_hint` |
| L3 lớn hơn 0 | một dòng báo số item không có ngày bắt đầu (FR-026) |
| không item nào trong khoảng | collection rỗng: slot `no-items`; đang lọc hoặc tìm: slot `no-results`; còn lại: dòng `timeline_empty_period`; trục vẫn hiện |

## 4. Spreadsheet

Request đọc: đúng request của layout bảng (cùng `setup`), dưới `layout_query['bo-spreadsheet']`.

Lưu, theo thứ tự:

| Bước | Request | Lỗi thì |
|---|---|---|
| 1 | không có: `validateItem` cho từng dòng đã đổi và từng dòng mới | lỗi ở ô hoặc ở dòng (FR-044b), dừng |
| 2 | `POST /items/:c` thân `[{ ...giá trị của dòng mới }]`, chỉ khi có dòng mới | lời báo chung, lỗi ở ô nếu xác định được, không gửi bước 3 |
| 3 | `PATCH /items/:c` thân `[{ "<pk>": <id>, ...field đã đổi }]`, chỉ khi có ô đã đổi | lời báo chung nói rõ item mới (nếu có) đã được tạo; `edits` còn nguyên |
| 4 | `refresh()` và xóa bộ nhớ đếm | - |

Trong lúc lưu: Lưu, Hủy và ô sửa bị khóa (FR-039a). Request không có trả lời: `edits` và `created` còn nguyên, lời báo
`spreadsheet_save_unknown`, và Lưu chỉ mở lại sau khi `refresh()` thành công (FR-039b).

Sau bước 4: toast nêu số item đã tạo khi có (FR-044c). Hủy: xóa `edits`, `created`, `errors`, không request.

Ánh xạ lỗi của bước 2, 3 vào ô: research R6.5.

## 5. Chế độ chọn và kênh giữa layout và trang

### 5.1 Chế độ chọn (drawer chọn item, FR-008a)

| Layout | Có | Không có |
|---|---|---|
| Tree | mở, đóng, nạp thêm, ô chọn, bấm dòng để chọn | kéo thả, menu di chuyển |
| Timeline | bấm thanh để chọn (thanh được chọn có dấu ngoài màu), bảng thay thế có cột chọn | mở item |
| Spreadsheet | chọn dòng như layout bảng | ô sửa, dòng trống, Lưu, Hủy, hộp hỏi |

`showSelect = 'one'` thì chọn một item thay item đang chọn, như layout bảng.

### 5.2 State mà trang đọc qua `layoutRef.value?.state`

| Khóa | Layout | Trang dùng để |
|---|---|---|
| `refresh` | cả ba | tự làm mới, sau xóa, lưu trữ, sửa hàng loạt (đã có) |
| `download` | cả ba | "Download Page as CSV" (đã có); Tree tải các item đang hiện, Timeline tải item của khoảng |
| `hasEdits` | Spreadsheet | tắt nút xóa, lưu trữ, sửa hàng loạt, import, chạy flow bằng tay (FR-042a); `useEditsGuard` |
| `confirmDiscard` | Spreadsheet | hỏi trước khi đổi tìm kiếm, bộ lọc, layout, bookmark (FR-042) |

Layout không có `hasEdits`, `confirmDiscard` thì trang chạy như hiện nay.

## 6. Câu hỏi mở của design-system (FR-048)

Plan không chọn. Cột "Đề xuất" là điểm xuất phát cho chủ thiết kế. Mỗi recipe duyệt trước lượt của layout đó.

Sau khi đọc nốt design-system (research R14, 2026-12-23) đề xuất đã đổi ở: Q-61 câu 1 đến 5; Q-62 câu 1, 4, 5, 6, 9 và
câu 10 mới; Q-63 câu 1, 3 đến 7 và câu 9 mới. Các quy tắc đã có mà ba layout phải theo nằm ở bảng của R14, không phải
câu hỏi mở. Cặp màu mới của một recipe được duyệt thì thêm vào bảng Contrast của `design-system/docs/migration-guide.md`.

**Kết quả duyệt** (chủ dự án kiêm chủ thiết kế, 2026-12-23). Cột "Đề xuất" của các bảng dưới đây là câu trả lời, trừ
các chỗ ghi khác:

- Q-61: cả tám câu theo đề xuất. Khi viết, câu 3 làm khác một điểm, chủ thiết kế duyệt cùng ngày: khung viền đứt chỉ hiện trong
  lúc đang kéo một dòng và lúc thường không chiếm chiều cao, vì mỗi nút lá đều có một vùng thả như vậy.
- Q-62: câu 1 chọn thanh công cụ trong layout như calendar (đề xuất ban đầu là header trang; dòng của bảng đã sửa); câu
  5 chọn error-500; câu 10 chọn dòng bấm được; câu 2, 4, 6, 7, 8, 9 theo đề xuất; câu 3 (duyệt 2026-12-24,
  sau phép đo M3): hình thoi ở ngày bắt đầu.
- Sau khi đánh giá checklist (cùng ngày, "Sửa và đánh dấu"): menu của nút Tree có thêm mục "Chuyển vào…" mở drawer chọn
  item có sẵn; Q-62 câu 7 thêm cột của field màu khi đã chọn; Q-63 câu 6 thêm chữ giải thích nhìn thấy được trên thanh
  Lưu.
- Q-63: cả chín câu theo đề xuất; câu 3 chọn thanh dính phía trên lưới. Câu 2 được hỏi với chữ "không có mức dòng thấp
  nhất", nghĩa là Spreadsheet không có `spacing` `compact`.

### Q-61 Tree (trước lượt 1)

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Dòng của nút trông thế nào (chiều cao, thụt cấp, vị trí tay kéo, ô chọn, nút mở, tiêu đề, dòng phụ, menu)? | theo cây của trang Data Model (layout-patterns §12): dòng `min-h-11`, tay kéo ở đầu, con thụt `ps-6` có viền đầu dòng, nút mở đóng ở cuối dòng trước menu `more_vert`; tiêu đề là nút mở item (component-specs SortableList). Phần mới cần duyệt: ô chọn sau tay kéo, dòng phụ `text-theme-xs` gray-500 dưới tiêu đề |
| 2 | Cây là danh sách lồng nhau có nút mở, đóng (như trang Data Model) hay `role="tree"` với phím mũi tên? | danh sách lồng nhau như layout-patterns §12 (research R4.2); tiền lệ kia là `role="tree"` với roving tabindex của cây ở sidebar (layout-patterns §9, §11) |
| 3 | Nút chưa có con nhận thả thế nào? | vùng thả viền đứt của nhóm rỗng ở layout-patterns §12 (D-131) |
| 4 | Nút "nạp thêm" của một cấp trông thế nào, nằm ở đâu? | nút chữ brand như "Show more" đã có (component-specs L480-483), ở cuối cấp, thụt theo cấp, kèm số item còn lại; focus ở lại nút |
| 5 | Lời báo chế độ phẳng (FR-022) và trạng thái thiếu field cha (FR-006)? | `BoNotice` info phía trên danh sách, không có role vì là ghi chú tĩnh (component-specs Notice); `BoInfo` như map (`layouts.map.no_compatible_fields`) |
| 6 | Phần tùy chọn ở panel Layout có thứ tự nào? | field cha, template tiêu đề, template dòng phụ, sắp theo, chiều (theo Q-9) |
| 7 | Icon và thứ tự của ba layout trong ô chọn Layout? | icon ở §1; thứ tự theo id như hiện nay |
| 8 | Trạng thái đang nạp của một cấp? | skeleton ba dòng ở cấp đó |

### Q-62 Timeline (trước lượt 2)

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Thanh công cụ (lùi, tới, hôm nay, mức thời gian, Biểu đồ / Bảng) nằm ở đâu? | trong layout, một hàng ngay trên biểu đồ như calendar: nút outline `h-9`, không dính (component-specs L1235-1239); nút Biểu đồ / Bảng là nhóm segment (component-specs L800-802). Chạy được trong drawer chọn item, nơi layout không có header trang. Đề xuất ban đầu (không chọn): slot `actions` của header trang |
| 2 | Tiêu đề item nằm ở nhãn trục dọc hay trên thanh? | nhãn trục dọc (không có chữ trên nền màu của item) |
| 3 | Mốc trông thế nào? | hình thoi ở ngày bắt đầu (duyệt 2026-12-24). Không chọn: thanh có độ rộng tối thiểu |
| 4 | Chiều cao một dòng, và khi nhiều dòng thì vùng biểu đồ cuộn thế nào? | 32px mỗi dòng; vùng biểu đồ tự cuộn dọc bên trong layout, vì trang danh sách là `fill` và trang không cuộn (layout-patterns §7, D-99); trục thời gian dính ở trên nếu M3 cho phép; trong drawer chọn item vùng đó có chiều cao tối đa riêng (popup cao theo nội dung, D-226) |
| 5 | Vạch "hôm nay"? | một vạch dọc có nhãn, màu error-500 như vạch "bây giờ" của calendar (thanh mặc định đã là brand-500). Không chọn: brand-500 / dark brand-400 |
| 6 | Thanh được chọn (chế độ chọn) có dấu gì ngoài màu? | như calendar (component-specs L1241-1242): viền 2px brand-300 quanh thanh và ô kiểm (radio khi chọn một) trước tiêu đề ở nhãn dòng |
| 7 | Bảng thay thế: cột nào, có nhớ lựa chọn Biểu đồ / Bảng trong preset không? | tiêu đề, bắt đầu, kết thúc, và field màu khi đã chọn; có nhớ (`layout_options.view`) |
| 8 | Độ dài của khoảng theo mức thời gian? | ngày 14 ngày, tuần 12 tuần, tháng 12 tháng, quý 8 quý |
| 9 | Dòng báo số item không có ngày bắt đầu nằm ở đâu? | cạnh dòng đếm; dòng đếm là `role="status"` `aria-live="polite"` luôn có trong DOM (component-specs L1182-1184) |
| 10 | Ở chế độ Bảng, mở item bằng gì? | dòng bấm được của `BoTable` (`tr` nhận focus, Enter, Space; component-specs L927-929) như layout bảng; FR-030 và US3 kịch bản 7 đã sửa theo. Không chọn: tiêu đề là link |

### Q-63 Spreadsheet (trước lượt 3)

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Ô đang chọn, ô đang sửa, ô đã đổi, ô lỗi, ô không sửa được trông thế nào? | chọn: viền 2px brand-500 / dark brand-400 nằm trong ô; đang sửa: chỉ một đường viền (ô sửa không vẽ thêm viền thứ hai, component-specs L50-57); đã đổi: tam giác brand-500 / dark brand-400 ở góc trên, nền giữ nguyên (không dùng nền brand-50: chữ gray-500 của ô chỉ còn 4.46:1); lỗi: viền error-600 / dark error-400 (`FIELD_INVALID`) và chữ lỗi qua `aria-describedby`; không sửa được: như layout bảng |
| 2 | Ô sửa cao hơn dòng (`boolean` 44px, dòng 29/43/58px)? | ô sửa mở đè lên ô, không đổi chiều cao dòng; `spacing` nhỏ nhất của Spreadsheet là `cozy` |
| 3 | Thanh Lưu, Hủy và số thay đổi nằm ở đâu? | một thanh dính phía trên lưới (`top-(--bo-sticky-top,0px)`), chỉ hiện khi có thay đổi; số thay đổi nằm trong một vùng `role="status"` luôn có trong DOM. Tiền lệ khác: nút `check` ở header trang và `discard_all_changes` trong menu, như trang item (component-specs L1407-1410) |
| 4 | Dòng trống ở cuối lưới và dòng mới chưa lưu trông thế nào, bỏ một dòng mới bằng gì? | dòng trống có chữ gợi ý ở ô đầu (đổi 2026-12-24: mỗi ô nhập được có khung nét đứt ghi tên cột, mẫu B của chủ dự án); dòng mới có nhãn "Mới" ở cột chọn và nút `close` ở cột `item-append` (recipe Remove, component-specs L1060) |
| 5 | Mở item từ lưới bằng gì? | đã có recipe: link `ICON_BTN` `launch` (`navigate_to_item`) ở cột `item-append` (component-specs L931, L1046) |
| 6 | Nút xóa, lưu trữ, sửa hàng loạt khi bị tắt (FR-042a) giải thích bằng gì? | tên truy cập và `title` của nút, như `not_allowed` của các nút đó ở trang item (component-specs L1415); 043 dùng chuỗi riêng nói cần Lưu hoặc Hủy trước, và chuỗi đó cũng hiện thành chữ trên thanh Lưu (`BoButton` bị tắt là `disabled` thật, không nhận focus) |
| 7 | Lời báo lỗi chung khi Lưu? | `BoNotice` danger phía trên lưới, `role="alert"` (lỗi do thao tác, component-specs L233) |
| 8 | Phím: cách đọc FR-043 ở research R6.7 có đúng ý không? | đúng |
| 9 | Ctrl/Cmd + A (ở layout bảng là chọn tất cả dòng, component-specs L1186) làm gì khi đang sửa một ô? | trong ô đang sửa: chọn hết chữ của ô; ngoài chế độ sửa: như layout bảng |

## 7. Chuỗi mới (overlay, khóa phẳng)

| Khóa | en-US | vi-VN |
|---|---|---|
| `layout-bo-tree` | Tree | Cây |
| `layout-bo-timeline` | Timeline | Dòng thời gian |
| `layout-bo-spreadsheet` | Spreadsheet | Bảng tính |
| `tree_parent_field` | Parent Field | Field cha |
| `tree_subtitle` | Second Line | Dòng phụ |
| `tree_sort_by` | Sort By | Sắp theo |
| `tree_sort_direction` | Direction | Chiều |
| `tree_no_parent_field` | This layout needs a many-to-one field that points to this collection. | Layout này cần một field nhiều-một trỏ về chính collection này. |
| `tree_choose_parent_field` | Choose the parent field in the layout options. | Chọn field cha ở tùy chọn của layout. |
| `tree_no_root_items` | There are no items without a parent. Search or filter to see the items as a list. | Không có item nào ở gốc. Tìm kiếm hoặc lọc để xem các item dạng danh sách. |
| `tree_flat_notice` | The tree is off while a search or filter is active. | Cây tạm tắt khi đang tìm kiếm hoặc lọc. |
| `tree_load_more` | Load {count} more | Nạp thêm {count} |
| `tree_expand` | Expand {item} | Mở {item} |
| `tree_collapse` | Collapse {item} | Đóng {item} |
| `tree_move_to_root` | Move to Root | Chuyển ra gốc |
| `tree_moved_under` | Moved under {parent} | Đã chuyển vào {parent} |
| `tree_moved_to_root` | Moved to the root | Đã chuyển ra gốc |
| `tree_move_into` | Move into… | Chuyển vào… |
| `tree_move_into_refused` | This item cannot be moved there: the target is the item itself, one of its descendants, or its parents cannot be read. | Không chuyển vào đó được: đích là chính item này, là con cháu của nó, hoặc không đọc được các cấp cha của đích. |
| `tree_level_loaded` | Loaded 1 item \| Loaded {count} items | Đã nạp 1 item \| Đã nạp {count} item |
| `timeline_scale` | Time Scale | Mức thời gian |
| `timeline_scale_day` | Day | Ngày |
| `timeline_scale_week` | Week | Tuần |
| `timeline_scale_month` | Month | Tháng |
| `timeline_scale_quarter` | Quarter | Quý |
| `timeline_previous` | Previous | Lùi |
| `timeline_next` | Next | Tới |
| `timeline_view` | View | Kiểu xem |
| `timeline_view_chart` | Chart | Biểu đồ |
| `timeline_view_table` | Table | Bảng |
| `timeline_no_date_field` | This layout needs a date, datetime or timestamp field. | Layout này cần một field kiểu ngày, ngày giờ hoặc timestamp. |
| `timeline_choose_start_field` | Choose the start date field in the layout options. | Chọn field ngày bắt đầu ở tùy chọn của layout. |
| `timeline_without_start` | No items without a start date \| 1 item has no start date and is not shown \| {count} items have no start date and are not shown | Không có item nào thiếu ngày bắt đầu \| 1 item không có ngày bắt đầu nên không hiện \| {count} item không có ngày bắt đầu nên không hiện |
| `timeline_narrow_hint` | Choose a shorter time scale or add a filter to see the rest. | Chọn mức thời gian ngắn hơn hoặc thêm bộ lọc để thấy phần còn lại. |
| `timeline_empty_period` | No items in this period. | Không có item nào trong khoảng này. |
| `timeline_milestone` | Milestone | Mốc |
| `spreadsheet_unsaved_count` | No unsaved changes \| 1 unsaved change \| {count} unsaved changes | Không có thay đổi chưa lưu \| 1 thay đổi chưa lưu \| {count} thay đổi chưa lưu |
| `spreadsheet_save` | Save Changes | Lưu thay đổi |
| `spreadsheet_cancel` | Discard | Hủy thay đổi |
| `spreadsheet_new_row` | New item | Item mới |
| `spreadsheet_remove_new_row` | Remove new item | Bỏ item mới |
| `spreadsheet_add_item` | Add Item | Thêm item |
| `spreadsheet_required_missing` | {field} is required and cannot be entered in this grid. Add its column or use Create Item. | {field} là bắt buộc và không nhập được ở lưới này. Thêm cột đó hoặc dùng nút tạo item. |
| `spreadsheet_save_failed` | Nothing was saved. Fix the marked cells and save again. | Chưa có gì được lưu. Sửa các ô được đánh dấu rồi lưu lại. |
| `spreadsheet_save_failed_after_create` | 1 new item was created. The changes to existing items were not saved. \| {count} new items were created. The changes to existing items were not saved. | Đã tạo 1 item mới. Thay đổi của các item đã có chưa được lưu. \| Đã tạo {count} item mới. Thay đổi của các item đã có chưa được lưu. |
| `spreadsheet_error_row_unknown` | The server names the field but not the row. Check the marked cells. | Máy chủ nêu field nhưng không nêu dòng. Kiểm các ô được đánh dấu. |
| `spreadsheet_created` | Created 1 item \| Created {count} items | Đã tạo 1 item \| Đã tạo {count} item |
| `spreadsheet_batch_blocked` | Save or discard your changes first | Lưu hoặc hủy thay đổi trước |
| `spreadsheet_cell_changed` | Changed | Đã đổi |
| `spreadsheet_edit_hint` | Press Enter to edit | Nhấn Enter để sửa |
| `spreadsheet_go_to_error` | Go to the first error | Tới ô lỗi đầu tiên |
| `spreadsheet_save_unknown` | The server did not answer. Your changes may or may not have been saved. Reload the grid and check before saving again. | Máy chủ không trả lời. Thay đổi có thể đã được lưu hoặc chưa. Nạp lại lưới và kiểm tra trước khi lưu lần nữa. |
| `spreadsheet_reload` | Reload | Nạp lại |
| `spreadsheet_row_off_page` | No longer on this page | Không còn ở trang này |
| `spreadsheet_new` | New | Mới |
| `spreadsheet_nothing_saved` | Nothing was saved. | Chưa có gì được lưu. |

Chuỗi cuối cùng được chốt cùng recipe; khóa mới thêm sau đó cũng là khóa phẳng và có cả hai ngôn ngữ (FR-046).
