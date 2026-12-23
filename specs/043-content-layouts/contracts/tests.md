# Contract: test của 043

Không route mới nên không có test parity mới (FR-055). File này ghi test nào chứng minh yêu cầu nào. Ca có chữ
"sau M<n>" chỉ điền kỳ vọng sau khi phép đo đó của lượt 1 có kết quả (research R9).

## Phép đo lượt 1 (không phải test tự động, trừ M1 và M3)

M1..M4 ở research R9, kèm cột "Dừng và báo khi". Kết quả ghi vào `research.md`. M1 để lại ca E2E của FR-054; M3 để lại
`bo-timeline/perf.browser.test.ts`.

## Unit (Vitest, project `unit`)

| File | Ca | Yêu cầu |
|---|---|---|
| `layouts/index.test.ts` | `getLayouts()` trả đúng các layout như trước 043; `getLayouts('x')` thêm ba layout; `getLayouts('directus_users')` không thêm; `getLayout('bo-tree')` là `undefined`; extension cùng id thua layout nội bộ | FR-002, FR-008, FR-009, FR-011, R3 |
| `components/sidebar/LayoutSidebarDetail.test.ts` | có `collection` của người dùng thì có ba mục mới; không có prop thì danh sách như cũ | FR-002, D-239.2 |
| `components/drawers/DrawerCollection.test.ts` | preset `bo-tree` dựng Tree với `selectMode`; collection hệ thống rơi về bảng | FR-008a |
| `modules/settings/routes/presets/PresetItemRoute.test.ts` (file mới) | preset của collection người dùng có ba layout; preset của `directus_users` không có | FR-008 |
| `layouts/bo-tree/index.test.ts` | T1..T6 đúng `filter`, `fields`, `sort`, `limit`; field cha chọn sẵn khi có một; `layout_options` ghi ra; chuyển cha và đổi thứ tự gửi một `PATCH` mảng, chỉ có field cha và field sắp xếp (SC-014); cấp chưa nạp hết thì chỉ ghi field cha; khóa khi đang ghi; "Chuyển vào…" từ chối con cháu chưa nạp, vòng lặp, chuỗi không đọc được; lỗi thì hai cấp trở về; `isDescendant` chặn trước khi gửi; không quyền thì không có thao tác; chế độ phẳng khi có `search` hoặc `filterUser`; khóa lạ trong `layout_options` bị bỏ qua; hai field cha thì không chọn sẵn; field cha đã lưu không còn thì lời báo của FR-006; thả vào nút đang đóng; item có cha không đọc được (sau M2) | FR-012..FR-023, FR-053, SC-003 |
| `layouts/bo-timeline/index.test.ts` | L1..L3 đúng `filter` (chỉ start; có end), `sort`, `limit`; `layout_options` sau lùi, tới, hôm nay, đổi mức; item không end hoặc end trước start thành mốc; field màu không phải `select-color` bị bỏ qua; vượt giới hạn có lời báo; field bắt đầu `date` với field kết thúc `dateTime`; item dài hơn khoảng đang xem | FR-024..FR-033, FR-053, SC-004 |
| `layouts/bo-spreadsheet/index.test.ts` | request đọc bằng request của layout bảng; `layout_options`, `layout_query` ghi dưới `bo-spreadsheet`; Lưu gửi POST mảng rồi PATCH mảng, chỉ field đã đổi; POST lỗi thì không PATCH; POST xong mà PATCH bị từ chối: `created` rỗng, `edits` còn, lần Lưu sau không POST lại; đang lưu thì khóa; không có trả lời thì giữ thay đổi và phải nạp lại mới Lưu được; chuỗi rỗng khác null; dòng có thay đổi không còn trên trang vẫn hiện; đổi độ rộng cột không mất thay đổi; lỗi về ô theo R6.5; Hủy không gửi gì; `refresh()` giữ `edits`; giá trị trở về gốc thì hết thay đổi; dòng mới chỉ có ô trống không tính; có quyền tạo mà không có quyền sửa | FR-035, FR-038..FR-041, FR-044..FR-045, FR-053, SC-006 |
| `layouts/bo-spreadsheet/editable.test.ts` | từng dòng của bảng R6.3: interface có trong registry; từng loại field của FR-037 không sửa được | FR-036, FR-037 |
| `modules/content/routes/CollectionRoute.test.ts` | `hasEdits` tắt ba nút hàng loạt, import, chạy flow bằng tay kèm lời giải thích; `confirmDiscard` được gọi trước khi đổi tìm kiếm, bộ lọc, layout; layout không có hai khóa đó thì như cũ | FR-042, FR-042a |
| `modules/content/routes/CollectionRoute.test.ts` | trang truyền `collection` cho `getLayout` và `LayoutSidebarDetail`; một bộ ca tham số hóa theo id của layout mới: mở bookmark thì layout và tùy chọn hiện lại; chọn hai item thì ba nút hàng loạt hiện theo quyền; công tắc 022 và quyền 025 ẩn ô tìm kiếm và mục CSV | FR-002, FR-003, FR-005, US5 kịch bản 2, 4, 5 |
| `composables/use-edits-guard.test.ts` | tùy chọn mới chặn đường dẫn con; không có tùy chọn thì như cũ | FR-042 |
| `test-utils/fetch.test.ts` (nếu đã có file test của API giả) | `aggregate` + `groupBy` trả một dòng mỗi nhóm | R4.1 |

Test của năm layout có sẵn (`tabular`, `cards`, `calendar`, `kanban`, `map`) và của `BoTable`, `BoSortableList` phải
xanh mà không sửa kỳ vọng (SC-008), kiểm lại ở mỗi lần đóng lượt. Nếu một kỳ vọng phải sửa: dừng và báo.

## Trình duyệt (Vitest, project `browser`, chromium)

| File | Ca | Yêu cầu |
|---|---|---|
| `layouts/bo-tree/Tree.browser.test.ts` | kéo thật (mẫu `drag()` của `ListO2MTreeView.browser.test.ts:116-132`) sang cha khác và đổi thứ tự; thả vào con cháu không gửi request; menu: lên, xuống, vào nút đứng trước, "Chuyển vào…", ra ngoài một cấp, ra gốc, mỗi mục trả focus và có thông báo `aria-live`; nạp thêm (focus, vùng live, `aria-busy`); chế độ chọn không có tay kéo; axe sáng và tối; không cuộn ngang ở 768px | FR-017..FR-020, FR-049, FR-050, SC-003, SC-007 |
| `layouts/bo-timeline/Timeline.browser.test.ts` | biểu đồ dựng (`.apexcharts-canvas`), có `aria-hidden`; bấm thanh mở item (sau M3); chuyển sang Bảng bằng bàn phím, Enter trên dòng mở item; cột của field màu; vùng live khi đổi khoảng; gợi ý khi vượt 500; chế độ chọn; axe sáng và tối; 768px | FR-029, FR-030, FR-049, FR-050, SC-007 |
| `layouts/bo-timeline/perf.browser.test.ts` (`PERF=1`) | 500 thanh vẽ trong ngưỡng của M3 nhân `machineFactor()` | FR-028, FR-034 |
| `layouts/bo-spreadsheet/Spreadsheet.browser.test.ts` | mũi tên, Home, End chuyển ô; Enter và F2 vào sửa; Enter nhận; Esc bỏ; Tab ở chế độ sửa sang ô kế; lưới là một điểm dừng Tab; từng interface của R6.3 sửa được trong ô; ô đã đổi có dấu; dòng trống thêm dòng mới và bỏ được; khung chờ nhập ở từng cột đứng yên khi chuyển ô; bấm sang ô khác khi vừa gõ xong mở đúng ô đó; bấm ra khoảng trống, cuối dòng, hay khi danh sách hoặc bộ chọn ngày đang mở thì giữ giá trị và đóng ô; hộp hỏi khi đổi trang, sắp xếp, bỏ cột có thay đổi; ô không sửa được, ô boolean, Esc khi bộ chọn mở; focus sau Lưu, lỗi, hộp hỏi; nút tới ô lỗi đầu tiên; tên ô, `aria-readonly`; axe sáng và tối; 768px | FR-036, FR-038, FR-042..FR-044a, FR-049, FR-050, SC-007 |
| `layouts/bo-spreadsheet/perf.browser.test.ts` (`PERF=1`) | 1000 dòng × 10 cột: dựng trong ngưỡng của `tabular/perf.browser.test.ts` (2000 ms nhân `machineFactor()`); 10 lần cuộn không đổi DOM của `tbody` | FR-035 |
| `components/BoTable.browser.test.ts` | chế độ lưới: `role="grid"`, một ô `tabindex="0"`; tắt chế độ lưới: DOM như trước | R6.2, SC-008 |
| `components/form/ui-invariants.browser.test.ts` | thêm menu của nút Tree, ô sửa `select-dropdown` và `datetime` trong lưới, hộp hỏi của Spreadsheet vào bộ quét | handoff-checklist |

SC-010 (không tải component của ba layout khi dùng layout bảng): `check-bundle.mjs` với `LAZY_ONLY` và
`LAZY_BUDGETS_043` (research R1), chạy trong job `quality`.

## E2E (Playwright)

`apps/web-e2e/src/content-layouts-bo.spec.ts`, ba cấu hình (proxy-directus, proxy-api, cors), theo mẫu
`content-layouts.spec.ts`. Tên file khớp `content-*.spec.ts`: ngoài chromium chỉ ca có `@core` chạy.

Collection tạo riêng mỗi lần chạy qua `AdminApi` (tên có hậu tố ngẫu nhiên), xóa ở `afterAll`: khóa chính, `title`
(string, bắt buộc), `parent` (nhiều-một về chính nó), `sort` (integer, là `sort_field`), `start` và `end` (date),
`color` (`select-color`), `done` (boolean), `status` (`select-dropdown`); khoảng mười item ba cấp.

| Ca | Bước | Yêu cầu |
|---|---|---|
| Tree `@core` | chọn layout Cây; mở một nút; chuyển một nút sang cha khác bằng menu; đọc lại qua API thấy `parent` mới; nạp lại trang thấy preset còn `bo-tree` | FR-002, FR-003, FR-014, FR-020, SC-001 |
| Tree kéo thả | kéo một nút sang cha khác (chromium) | FR-017 |
| Tree lọc | nhập tìm kiếm: danh sách phẳng và lời báo; xóa tìm kiếm: cây trở lại | FR-022 |
| Timeline `@core` | chọn layout Dòng thời gian, chọn field bắt đầu và kết thúc; request L1 có lọc khoảng; tới, lùi đổi khoảng và preset; chuyển sang Bảng, mở một item | FR-024..FR-030 |
| Spreadsheet `@core` | sửa hai ô ở hai dòng, thêm một dòng mới, Lưu: một POST và một PATCH; đọc lại qua API; toast nêu số item đã tạo | FR-038..FR-040, FR-044, FR-044c, SC-005, SC-013 |
| Spreadsheet khung chờ nhập `@core` | bấm khung của dòng trống vào sửa ô đó; bấm cuối dòng và bấm khoảng trống dưới bảng đóng ô, giá trị còn (thêm 2026-12-24) | FR-044 |
| Spreadsheet lỗi | để trống ô bắt buộc: lỗi ở ô, không có request; giá trị trùng unique: lỗi sau request, không dòng nào được ghi (đọc lại qua API); một dòng mới hợp lệ cùng một ô sửa trùng unique: item mới có, phần sửa không ghi, Lưu lần nữa không tạo trùng | FR-039, FR-041, SC-006 |
| Spreadsheet hỏi lại | có thay đổi rồi bấm bookmark khác, đổi layout, mở item: hộp hỏi; ba nút hàng loạt bị tắt; đóng tab (sau khi kiểm `beforeunload`, R6.6) | FR-042, FR-042a |
| Drawer chọn item | field nhiều-một tới collection thử, preset `bo-tree`: drawer dựng cây ở chế độ chọn, chọn được một item | FR-008a |
| Nơi khác | trang Users, Files: ô Layout không có ba layout mới; Settings > Presets: preset của collection thử có | FR-008, D-239.2 |
| Directus app (chỉ proxy-directus, chromium-1280) | đặt preset của user, của role, global thành `bo-tree` qua API; mở collection ở Directus app bằng `helpers/directus-app.ts`; khẳng định đúng điều M1 đã đo; đổi về Table bằng `layoutOption`; preset đọc lại | FR-051, FR-054, SC-009, D-239.1 |

Ca Directus app thêm tên file vào `DIRECTUS_APP_SPECS` của `playwright.config.ts` nếu tách thành file riêng
(`content-layouts-bo-directus.spec.ts`); gộp chung file thì dùng `test.skip` theo cấu hình như các spec parity UI.

## Docs

| File | Ca | Yêu cầu |
|---|---|---|
| `apps/web/src/docs/content.test.ts` (đã có) | link, anchor, ảnh của ba mục mới ở hai ngôn ngữ | FR-047, SC-011 |
| `check-brand` (đã có) | không có chữ Directus trong guide và chuỗi | Nguyên tắc IX |
| `docs:shots` (chạy tay, không ở CI) | ba ảnh mỗi ngôn ngữ từ `docs-shots/content.shots.ts` | SC-011 |

## Danh sách khác biệt

`tests/parity/accepted-differences.ts`: ba mục `kind: 'doc'`, `feature: '043'` cho D-239, D-239.1, D-239.2 ở lượt 1;
`tests/parity/src/accepted-differences.test.ts` và `guard-differences` xanh.
