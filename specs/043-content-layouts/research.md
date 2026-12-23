# Research: Ba layout nội bộ của Content (Tree, Timeline, Spreadsheet)

**Feature**: 043-content-layouts | **Ngày**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

Cách đọc file này: mỗi mục R là một quyết định của plan (Decision, Rationale, Alternatives). Mỗi mục M là một phép đo
của lượt 1 (chạy 2026-12-23, kết quả ở "Kết quả đo lượt 1" sau R9). Câu có nhãn `[Inference]` là suy ra từ code đã đọc, chưa chạy thử. Câu có nhãn `[Unverified]` là
chưa có nguồn. Mọi số dòng là của code ở commit 77258c9b.

Plan viết trước khi đo. Mọi quyết định dựa trên phép đo đều ghi kèm "kết quả nào thì dừng".

## Nguồn đã đọc

- `apps/web/src/layouts/index.ts`, `types.ts`, `use-layout.ts`; `apps/web/src/extensions.ts:84-125`.
- `apps/web/src/components/sidebar/LayoutSidebarDetail.vue`, `components/drawers/DrawerCollection.vue`.
- `apps/web/src/layouts/calendar/`, `kanban/`, `map/`, `tabular/` (index.ts, component, test).
- `apps/web/src/components/BoTable.vue`, `BoSortableList.vue`, `BoCheckboxTree.vue`.
- `apps/web/src/interfaces/list-o2m-tree-view/`, `modules/settings/routes/data-model/CollectionsRoute.vue`.
- `apps/web/src/panels/shared/apex-charts.ts`, `ChartTable.vue`, `panels/time-series/`.
- `apps/web/src/composables/use-items.ts`, `use-collection.ts`, `use-edits-guard.ts`, `use-layout-click-handler.ts`,
  `use-preset.ts`, `use-permissions/`.
- `apps/web/src/components/form/` (FormField, FormFieldInterface, `utils/validate-item.ts`, `apply-conditions.ts`).
- `apps/api/src/controllers/items.controller.ts`, `services/items.service.ts`, `utils/transaction.ts` (chỉ đọc).
- `directus/app/src/modules/content/routes/collection.vue`, `views/private/components/layout-sidebar-detail.vue`,
  `directus/packages/composables/src/use-layout.ts`, `directus/api/src/services/items.ts` (chỉ đọc).
- `design-system/README.md`, `docs/component-specs.md` (Conventions, Table, CheckboxTree, SortableList, Q-2, Q-4, Q-5,
  Q-6, Q-9), `docs/layout-patterns.md` §14, `qa/handoff-checklist.md`.
- `apps/web/scripts/check-bundle.mjs`, `apps/web-e2e/src/content-layouts.spec.ts`, `helpers/directus-app.ts`,
  `playwright.config.ts`.

Lúc viết plan chưa đọc phần còn lại của `layout-patterns.md` (ngoài §14), bảng tương phản của `docs/migration-guide.md`
và phần lớn `component-specs.md`. Đã đọc nốt sau `/speckit.analyze` (2026-12-23), kết quả ở R14.

## R1. Thư mục, id, tên, nạp chậm, bundle

**Decision**: ba thư mục `apps/web/src/layouts/bo-tree/`, `bo-timeline/`, `bo-spreadsheet/`. Tên thư mục bằng id (như
năm layout có sẵn). `index.ts` của mỗi layout chỉ có `defineLayout({ id, name, icon, component, slots, setup })`;
`component` và `slots.options`, `slots.actions` là `defineAsyncComponent(() => import(...))` như
`layouts/calendar/index.ts:66-75`. Tên layout là khóa phẳng ở overlay: `name: '$t:layout_bo_tree'`,
`'$t:layout_bo_timeline'`, `'$t:layout_bo_spreadsheet'`.

**Rationale**: `layouts/index.ts:10` nạp mọi `./*/index.ts` bằng `import.meta.glob(..., { eager: true })`, nên thêm
thư mục là đủ để đăng ký. Overlay chỉ nhận khóa phẳng (bài học D-233). `index.ts` nằm trong bundle chính, component
nằm ở chunk riêng (FR-010, SC-010).

**Bundle**: `check-bundle.mjs` thêm `BUDGET_043 = BUDGET_033 + 6 * 1024` (đề xuất 2 KB gzip cho mỗi `index.ts`; lượt 1
đo, số khác thì sửa con số và ghi lý do) và `LAZY_BUDGETS_043` với ba marker `data-layout="bo-tree"`,
`data-layout="bo-timeline"`, `data-layout="bo-spreadsheet"`; ba marker đó cũng vào `LAZY_ONLY`. Timeline nạp
apexcharts qua `loadApexCharts()` của `panels/shared/apex-charts.ts`, nên dùng chung chunk có marker
`apexcharts-canvas` (giới hạn 170 KB gzip của 018; file ESM của bản 4.7.0 đo được 153 417 byte gzip).

**Alternatives**: đặt logic nặng của `setup` vào composable nạp chậm. Không làm trước; chỉ làm nếu `BUDGET_043` vượt.

## R2. Nơi ba layout xuất hiện (D-239.2)

**Decision**: một danh sách hằng `BO_LAYOUTS = ['bo-tree', 'bo-timeline', 'bo-spreadsheet']` trong `layouts/index.ts`.
`getLayouts(collection?)` và `getLayout(id, collection?)` chỉ trả ba layout này khi có `collection` và
`!isSystemCollection(collection)` (`utils/get-item-route.ts:6`). Ba nơi truyền collection:

| Nơi | Sửa |
|---|---|
| `modules/content/routes/CollectionRoute.vue` | `getLayout(layout, collection)` (:94), `useLayout(layout, () => getLayouts(collection))` (:91), `LayoutSidebarDetail` nhận prop mới `collection` |
| `components/drawers/DrawerCollection.vue` | `getLayout(layout, collection)` (:90), `useLayout` như trên |
| `modules/settings/routes/presets/PresetItemRoute.vue` | danh sách layout (:59) và `getLayout` (:83) theo collection của preset |

Năm trang còn lại (Files, Users, Activity, Presets, Translations) không đổi một dòng: chúng gọi `getLayout(id)` không
có collection, nên preset có id `bo-*` ở đó rơi về bảng (hoặc `cards` ở Files) như một id lạ (FR-011).

**Rationale**: một điểm lọc, năm trang hệ thống không sửa. `useLayout` đã nhận tham số `layouts` (`use-layout.ts:119`).
`DrawerCollection` dựng layout qua wrapper với `select-mode` và `show-select`, nên ba layout chỉ cần tôn trọng
`selectMode` (FR-008a); drawer của một collection hệ thống (ví dụ chọn user) không có ba layout.

**Alternatives**: chỉ lọc ô chọn Layout (một prop ở `LayoutSidebarDetail`). Bỏ: preset viết tay có `bo-tree` trên
`directus_files` vẫn dựng Tree ở trang Files.

**Điểm chưa chốt**: `extensions.ts:119` đăng ký component toàn cục `layout-bo-*` cho mọi layout nội bộ. Plan giữ
nguyên (không trang nào của app dựng layout qua tên toàn cục; extension dùng `<layout-bo-tree>` sẽ dựng được). Bỏ đăng
ký cần thêm một điều kiện ở `extensions.ts`.

## R3. Extension layout trùng id

**Decision**: layout nội bộ thắng, không cần code mới. `extensions.ts:84` đặt layout nội bộ trước layout của
extension; `getLayout` dùng `find` (phần tử đầu); `extensions.ts:119` không đăng ký đè component đã có.

[Inference] Kết luận trên suy từ ba dòng code đó; lượt 1 thêm một ca vào `layouts/index.test.ts` (extension có id
`bo-tree` → `getLayout('bo-tree', 'x')` là layout nội bộ). Ca đó đỏ thì dừng và báo.

## R4. Tree

### R4.1 Request

Mọi request dùng client và `getEndpoint(collection)` như `use-items.ts`. `F` là `props.filter` (bộ lọc hệ thống, ví dụ
archive); ở chế độ cây không có bộ lọc người dùng (R4.5).

| Việc | Request |
|---|---|
| Cấp gốc | `GET /items/:c` `filter = { _and: [F, { <parent>: { _null: true } }] }`, `fields` = khóa chính + field của hai template + field cha, `sort`, `limit=100`, `page=n` |
| Con của nút X | như trên với `{ <parent>: { _eq: X } }` |
| Nút nào có con | `GET /items/:c` `aggregate[count]=<pk>`, `groupBy[]=<parent>`, `filter = { _and: [F, { <parent>: { _in: [id đang hiện của cấp vừa nạp] } }] }`, `limit` = số id gửi đi |
| Dòng đếm (FR-023) | `GET /items/:c` `aggregate[countDistinct]=<pk>` với `F` (dạng của `use-items.ts:89-97`) |

Request "nút nào có con" chạy một lần cho mỗi lần nạp một trang của một cấp (tối đa 100 id). Kết quả là số con của
từng nút, nên cũng cho biết cấp con còn trang nữa hay không; không cần request đếm riêng cho mỗi cấp.

`aggregate` cùng `groupBy` ở cấp trên cùng của một request `/items` chưa được dùng ở đâu trong `apps/web`
(chỗ gần nhất: `_aggregate` + `_groupBy` trong `deep`, `RolesCollectionRoute.vue:80-94`). Dạng trả về
(`[{ <parent>: id, count: { <pk>: "3" } }]`, số đếm là chuỗi) và thời gian đã đo ở M2 trên cả hai API: đúng dạng đó.

API giả của test (`test-utils/fetch.ts:697`) trả một dòng cho mọi `aggregate` và không biết `groupBy`: lượt 1 thêm
`groupBy` vào API giả đó.

### R4.2 Component

**Decision**: cây dựng bằng `BoSortableList` lồng nhau (`group`, `tree`, `nested`), theo
`interfaces/list-o2m-tree-view/NestedDraggable.vue` và `data-model/components/CollectionItem.vue`. Mỗi nút có nút mở,
đóng (`aria-expanded`), ô chọn, tiêu đề (`RenderTemplate`), dòng phụ, menu của dòng.

**Rationale**: hai màn hình đã dùng cách này và đã có recipe (SortableList row menu, tree view; D-131). Có sẵn: kéo thả
giữa các cấp (`NESTED_DRAG`), menu Move up, Move down, Indent, Outdent với vùng `aria-live` và trả focus, vùng thả cho
nút chưa có con (danh sách con rỗng vẫn được dựng, `CollectionItem.vue:111-120`).

**Phải thêm**: nạp theo cấp và nút "nạp thêm"; mục menu "Chuyển ra gốc" (FR-020; `BoSortableList` cần một slot hoặc
prop cho mục menu thêm, dạng nhỏ nhất chọn ở lượt 1); thông báo và trả focus cho Indent, Outdent (hiện
`BoSortableList` chỉ làm cho Move up, Move down).

**Alternatives**: `TreeRoot`, `TreeItem` của Reka (như `BoCheckboxTree`): có `role="tree"` và phím mũi tên, nhưng là
một danh sách phẳng, kéo thả giữa các cấp phải tự viết vùng thả. Bỏ vì nhiều code mới hơn. Hệ quả của lựa chọn: cây là
danh sách lồng nhau với nút mở, đóng, không phải `role="tree"`; phím mũi tên không chuyển nút. Đây là một phần của câu
hỏi Q-61.

### R4.3 Kéo thả, menu và request ghi

| Thao tác | Request | Điều kiện |
|---|---|---|
| Đổi thứ tự trong cùng cha | `PATCH /items/:c` thân mảng `{ <pk>, <sort_field> }` cho các anh em có số thay đổi | collection có `sort_field`, `sortAllowed` (`useCollectionPermissions`), cấp đã nạp hết |
| Chuyển sang cha khác hoặc ra gốc | cùng `PATCH` mảng đó, dòng của nút có thêm `<parent>`; cấp đích chưa nạp hết hoặc không có quyền sắp xếp thì chỉ có `<parent>` | quyền sửa field cha |

- Một request cho một thao tác (đổi 2026-12-23, sau khi đánh giá checklist data-safety; bản trước: `PATCH` rồi
  `POST /utils/sort`). Lý do: `/utils/sort` đánh số lại từng dòng của cả collection khi field sắp xếp có số trùng
  (`utils.service.ts:91-101`; Directus có cùng đoạn), và số trùng là bình thường vì interface cây của 013 đánh số từ 0
  trong từng cha (`NestedDraggable.vue:188-193`). Với một request, cha và thứ tự được ghi hoặc bị từ chối cùng nhau
  (một transaction, đo ở M4). Đánh đổi: mỗi anh em đổi số là một dòng activity và revision, và luật theo item
  của một anh em có thể làm cả thao tác bị từ chối.
- Quyền sửa một field: chưa có hàm `(collection, field, 'update')`. Dùng mẫu của
  `use-permissions/collection/lib/is-sort-allowed.ts` (admin, hoặc `getPermission(collection, 'update')` cùng
  `isFieldAllowed`). Field cha có `meta.readonly` cũng tắt kéo thả.
- Hoàn lại (FR-021): chụp lại hai cấp bị ảnh hưởng trước khi áp thay đổi; request lỗi thì đặt lại hai cấp đó và gọi
  `showUnexpectedError` (như kanban). 403 theo luật từng item cũng đi đường này.
- Chặn thả vào con cháu (FR-019): một hàm `isDescendant(target, node)` trên các nút đã nạp, kiểm trước khi gửi (có test
  unit). [Inference] SortableJS 1.14.0 cũng chặn ở DOM (`Sortable.js:1983`, `dragEl.contains(evt.target)`) vì danh sách
  con nằm trong `<li>` đang kéo; chưa có test nào khẳng định, lượt 1 thêm một ca test trình duyệt.
- Thả vào một nút đang đóng mà chưa nạp con: item vào cuối cấp đó (chỉ ghi field cha), rồi nút mở ra.
- Chế độ chọn (drawer) và chế độ phẳng: `disabled` trên `BoSortableList`, không có menu di chuyển.
- "Chuyển vào…": `DrawerCollection` chọn một item; kiểm chuỗi cha của đích trước khi ghi (contracts/web.md §2.2). Cần vì
  Indent chỉ vào nút đứng ngay trước: collection không có `sort_field` thì không có Move up, Move down, nên nút đầu của
  một cấp không vào được nút đứng sau nó bằng bàn phím.

### R4.4 Field cha, sắp xếp, trạng thái mở

- Field cha (FR-012): `relationsStore.relations` lọc `collection === c && related_collection === c`, lấy `field`. Chưa
  có helper cho việc này. Một field thì chọn sẵn; không có field nào thì hiện `BoInfo` (FR-006).
- Sắp xếp (FR-015): `useCollection().sortField` (`collection.meta.sort_field`); không có thì `sortField` và
  `sortDirection` ở `layout_options`, mặc định khóa chính tăng dần. `relation.meta.sort_field` (dùng ở interface cây)
  không dùng ở đây.
- Trạng thái mở (FR-016): một `ref` cục bộ, không vào preset.

### R4.5 Chế độ phẳng (FR-022)

Khi `search` hoặc `filterUser` có giá trị: `useItems` với `filter`, `search`, `sort`, `page`, `limit` như layout bảng
(`BoPagination`, ô số dòng mỗi trang qua `use-page-size.ts`), một `BoNotice` nói cây đang tắt, không kéo thả.

## R5. Timeline

**Decision**: apexcharts 4.7.0 kiểu `rangeBar`, nạp bằng `loadApexCharts()`; dựng lại biểu đồ khi dữ liệu hoặc tùy chọn
đổi (`destroy` rồi `new`, như mọi panel của 018; không dùng `updateSeries`).

| Phần | Cách làm |
|---|---|
| Dữ liệu | `useItems` với `filter = mergeFilters(props.filter, <lọc khoảng>)`, `sort = [start, pk]`, `limit = min(500, queryLimit.max)`, `page = 1`, `fields` = khóa chính + field của template + start + end + field màu |
| Lọc khoảng | chép từ `calendar/index.ts:101-122`: chỉ start → `_between`; có end → `_or` của ba nhánh (start trong khoảng, end trong khoảng, start `_lte` và end `_gte`); biên bằng `formatISO` (FR-033) |
| Thanh | một series; mỗi item một điểm `{ x: <khóa chính>, y: [startMs, endMs], fillColor }`; `plotOptions.bar.horizontal`; `xaxis.type = 'datetime'`, `labels.datetimeUTC = false`, `xaxis.min/max` = khoảng đang xem |
| Tên dòng | nhãn trục dọc đổi khóa chính thành tiêu đề (template) bằng formatter |
| Mốc (FR-025) | item không có end, hoặc end trước start: một điểm ở start. Cách vẽ thử ở M3 |
| Bấm (FR-029) | `chart.events.dataPointSelection` → `useLayoutClickHandler().onClick({ item, event })` (chế độ chọn: chọn; còn lại: mở item) |
| Màu (FR-031) | mặc định `THEME.primary` (`var(--chart-primary)`, D-108); field màu chỉ nhận field có interface `select-color` (như D-233) |
| Chữ | tiêu đề nằm ở nhãn trục, không nằm trên thanh, nên không có chữ trên nền màu của item |
| Giao diện biểu đồ | theo layout-patterns §14: `THEME.fontFamily`, `foreColor`, không toolbar, không zoom, `animations.enabled = false` |
| Vượt giới hạn (FR-028) | `itemCount > limit` → `BoNotice` warning với `dataset_too_large_currently_showing_n_items` (như Q-4) |
| Không có ngày bắt đầu (FR-026) | một request `aggregate[countDistinct]=<pk>` với `{ _and: [props.filter, { <start>: { _null: true } }] }` và `search` |
| Khoảng đang xem (FR-027) | `layout_options.scale` và `layout_options.viewStart` (chuỗi `formatISO`); lùi, tới dịch đúng một khoảng |
| Thiếu field ngày (FR-006) | `BoInfo`; field ngày nhận `date`, `dateTime`, `timestamp` (như `calendar/index.ts:95-99`) |

**Bảng thay thế (FR-030)**: `ChartTable.vue` của 018 là bảng `sr-only` chỉ có chữ, không có link, nên không dùng lại
được: link trong vùng `sr-only` nhận focus mà không thấy được. Plan dùng một nút chuyển "Biểu đồ / Bảng" nhìn thấy
được (cùng cách với danh sách item của map, D-69): chế độ Bảng là một `BoTable` có cột tiêu đề, ngày bắt đầu, ngày kết
thúc, dòng bấm được (Enter, Space) để mở item, và cột chọn khi ở chế độ chọn. Biểu đồ có `aria-hidden="true"`.
Hình dạng của nút chuyển là một phần của Q-62.

**Rationale**: FR-034 đã chốt thư viện. Lọc khoảng, kiểu ngày, field màu, giới hạn và lời báo đã có ở calendar.

**Chưa có nguồn**:

- (M3 đã xác nhận) `rangeBar` nhận formatter cho nhãn trục dọc, vẽ được 500 dòng, và `dataPointSelection` đưa đủ
  `MouseEvent` (ctrl, meta). Chỉ mới đọc `types/apexcharts.d.ts` (dòng 117, 137, 142). M3 đo.
- (M3 đã thử; chủ thiết kế chọn hình thoi 2026-12-24, vẽ bằng `annotations.points`) Cách vẽ một mốc bằng `rangeBar` (thanh có độ rộng tối thiểu, hoặc `annotations.points`). M3 thử.
- Độ dài của khoảng theo mức thời gian chưa có trong spec. Đề xuất: ngày = 14 ngày, tuần = 12 tuần, tháng = 12 tháng,
  quý = 8 quý. Chủ dự án duyệt (bảng ở plan).

**Khi viết lượt 2 (2026-12-24)**, khác bảng trên ở bốn chỗ:

- ApexCharts chỉ vẽ thanh và mốc. Tên dòng, trục thời gian dính ở trên, vạch chia, vạch "hôm nay" và dấu còn tiếp là
  HTML quanh nó: trục của thư viện nằm trong cùng SVG với các thanh nên không dính được khi vùng biểu đồ cuộn. Thư viện
  chỉ nhận số thứ tự dòng, không nhận khóa hay tiêu đề của item.
- `rangeBar` có cỡ marker mặc định lớn hơn 0, tạo lề 8,7px làm thanh lệch khỏi trục: đặt `markers: { size: 0 }`.
- Lọc khoảng có hai nhánh, không phải ba nhánh của calendar (lý do ở [contracts/web.md](./contracts/web.md) §3).
- Item có end bằng start (ngày giờ) cũng là một mốc; end kiểu `date` tính cả ngày đó.

Số đo của layout đã viết: 500 dòng (400 thanh, 100 mốc) vẽ xong trong 0,58 giây trên máy phát triển.

**Alternatives**: tự vẽ bằng lưới CSS; `@fullcalendar/timeline` (chưa kiểm giấy phép). Cả hai đã bị loại ở clarify.

## R6. Spreadsheet

### R6.1 State: dùng lại `setup` của layout bảng

**Decision**: `bo-spreadsheet/index.ts` gọi `tabular.setup(props, ctx)` rồi thêm state của mình
(`edits`, `created`, `errors`, `hasEdits`, `save`, `discardEdits`, `confirmDiscard`).

**Rationale**: `layoutOptions` và `layoutQuery` là prop theo id layout (`use-preset.ts:123-141`), nên cùng một `setup`
đọc và ghi dưới khóa `bo-spreadsheet`, tách khỏi layout bảng (FR-035) mà không chép code. Cột, độ rộng, sắp xếp, phân
trang, `refresh`, `download`, `selectAll` có sẵn; file của layout bảng không sửa.

[Inference] `tabular.setup` không có chỗ nào gắn cứng id `tabular`; lượt 3 khẳng định bằng test của `index.ts`
(request và `layout_options` ghi ra). Test đó đỏ thì chép phần cần dùng và báo.

### R6.2 Component: `BoTable` có chế độ lưới

**Decision**: `Spreadsheet.vue` dùng `BoTable` với các prop như `Tabular.vue:245-375`. `BoTable` thêm một chế độ lưới,
mặc định tắt: `role="grid"` trên `<table>`, ô dữ liệu là điểm focus (một ô có `tabindex="0"`, các ô khác `-1`), ô
không cắt viền focus (`truncate`). Phím và việc vào, ra chế độ sửa nằm ở `bo-spreadsheet/use-grid-keys.ts`.

Trước khi viết `Spreadsheet.vue`, lượt 3 thử cách nhỏ hơn: `Tabular.vue` thêm một slot ô (nội dung mặc định là
`RenderDisplay` như hiện nay) và chuyển tiếp chế độ lưới, để `Spreadsheet.vue` bọc `Tabular.vue`. Cách đó chỉ được
dùng khi mọi test hiện có của layout bảng xanh mà không sửa kỳ vọng (SC-008); không thì `Spreadsheet.vue` dùng
`BoTable` trực tiếp và chép phần menu header.

**Kết quả T065 (2026-12-24)**: giữ cách bọc `Tabular.vue`. `Tabular.vue` thêm prop `grid` và các slot `cell`,
`item-select`, `append`; 20 test unit và 15 test trình duyệt có sẵn của `tabular/` và `BoTable` xanh, không sửa kỳ vọng.

**Rationale**: `BoTable` đã có header (sắp xếp, menu, đổi độ rộng, đổi chỗ cột), cột chọn, header dính, trạng thái
nạp. Hiện `BoTable` là `<table>` thường, không có `role="grid"` và không có phím chuyển ô; trong `apps/web` chưa có
lưới nào (`role="grid"` chỉ có ở lịch của Reka).

**Alternatives**: component lưới riêng không dùng `BoTable`. Bỏ: viết lại khoảng 560 dòng của `BoTable`.

### R6.3 Ô sửa được: bảng cố định (FR-036, FR-037)

File `bo-spreadsheet/editable.ts`, có test duyệt từng dòng của bảng (interface có trong registry, dựng được trong ô):

| Interface (`meta.interface`, hoặc mặc định theo kiểu khi rỗng) | Kiểu field |
|---|---|
| `input` | `string`, `integer`, `bigInteger`, `float`, `decimal` |
| `input-multiline` | `text` |
| `boolean` | `boolean` |
| `datetime` | `date`, `dateTime`, `time`, `timestamp` |
| `select-dropdown` | `string`, `integer`, `bigInteger`, `float`, `decimal` |

Một ô sửa được khi field khớp bảng trên và không rơi vào dòng nào dưới đây:

- khóa chính; `schema.is_generated`; `meta.readonly`; `meta.hidden`; field nhóm; kiểu `alias`;
- `meta.conditions` không rỗng (FR-037: field có điều kiện);
- `meta.special` có `date-created`, `date-updated`, `user-created`, `user-updated`;
- người dùng không có quyền sửa field (mẫu `is-sort-allowed.ts`), hoặc `readonly` của layout, hoặc chế độ chọn.

`input-multiline` trong một ô: đề xuất của plan (kiểu `text` là chuỗi theo FR-036); chủ dự án duyệt (bảng ở plan).

Ô sửa dựng bằng `FormFieldInterface` (`field`, `modelValue`, `primaryKey`, `autofocus`; nhận `update:modelValue`).
`FormFieldInterface` không tự cấp `FORM_FIELD_A11Y`, nên ô cấp nó: nhãn là header của cột, `invalid` và `describedBy`
trỏ tới lỗi của ô. Chiều cao: `boolean` cao `h-11` (44px), dòng của bảng cao 29, 43 hoặc 58px: là một phần của Q-63.

### R6.4 Giữ tạm và Lưu (FR-038..FR-040, FR-044)

- `edits: Record<khóa chính, Record<field, giá trị>>`; giá trị bằng giá trị gốc (sau khi đưa
  về kiểu của field, FR-040) thì bỏ khỏi `edits`.
  `created: Item[]` với khóa tạm. Cả hai chỉ ở state của layout, không vào preset.
- Lưu: (1) kiểm ở client, (2) `POST /items/:c` thân là mảng các dòng mới, (3) `PATCH /items/:c` thân là mảng
  `{ <pk>: id, ...field đã đổi }`. Bước 2 lỗi thì không gửi bước 3. Sau cùng `refresh()`.
- Một transaction cho mỗi request: `updateBatch` và `createMany` chạy trong `transaction(this.knex, ...)`
  (`items.service.ts:674`, `:440`; Directus `items.ts:669`, `:436`), lời gọi lồng dùng lại transaction ngoài
  (`utils/transaction.ts:19-20`). Một dòng lỗi thì cả request bị hoàn lại ở cả hai API (đo ở M4).
- Hai request là hai transaction. Bước 2 thành công mà bước 3 lỗi thì item mới đã có (FR-039 đã ghi; chủ dự án duyệt
  2026-12-23).
- Giới hạn: `MAX_BATCH_MUTATION` mặc định vô hạn, `MAX_PAYLOAD_SIZE` mặc định `1mb`; một trang có tối đa 1000 dòng.
- Thân mảng của PATCH đã được app dùng (`DrawerBatch.vue:214-262`).
- Sau khi tạo item, số đếm của `use-items.ts` có thể cũ (bộ nhớ đếm theo truy vấn; layout bảng không gọi
  `clearCountCache`). [Inference] Dòng đếm cần xóa bộ nhớ đếm sau Lưu; lượt 3 kiểm bằng test.

### R6.5 Lỗi về đúng ô (FR-041)

Đã đọc trong code và đo ở M4: lỗi của một lô không nêu item nào hỏng (không có chỉ số, không có khóa chính), vòng lặp
dừng ở dòng lỗi đầu tiên, `FAILED_VALIDATION` không có `collection`, `FORBIDDEN` chỉ có một câu `reason`. Vì vậy:

| Nguồn lỗi | Hiện ở đâu |
|---|---|
| Kiểm ở client trước khi gửi: `validateItem(item đã gộp, fields, isNew, true)` cho từng dòng đã đổi và từng dòng mới (bắt buộc, luật kiểm của field) | đúng ô; request không được gửi |
| `RECORD_NOT_UNIQUE` (`field`, `value`) | các ô đã đổi của field đó có giá trị bằng `value` |
| `FAILED_VALIDATION` (`field`) | ô đã đổi của field đó; khi nhiều dòng cùng đổi field đó thì đánh dấu mọi ô ứng viên và lời báo chung nói API không cho biết dòng |
| `FORBIDDEN` và lỗi khác | chỉ lời báo chung |

Đây là giới hạn so với "đúng ô": FR-041 đã cho phép "khi API không cho biết ô thì chỉ có lời báo chung"; cách đánh dấu
ô ứng viên là đề xuất của plan, chủ dự án duyệt.

### R6.6 Hỏi lại và chặn (FR-042, FR-042a, FR-045)

Đã đọc: `useEditsGuard` không chặn đường dẫn con (`/content/x` → `/content/x/1`, `/+`) và không chặn đổi query trừ khi
khóa nằm trong `compareQuery`; đổi layout, bộ lọc, tìm kiếm là setter, không phải điều hướng; layout chỉ có ba emit về
route, nhưng route đọc được state của layout qua `layoutRef.value?.state` (đang dùng cho `refresh`, `download`).

| Việc | Cách làm |
|---|---|
| Rời trang, mở item, mở bookmark khác | `useEditsGuard(hasEdits, ...)` ở `CollectionRoute.vue`, thêm một tùy chọn cho `use-edits-guard.ts` để chặn cả đường dẫn con, và `compareQuery` có khóa của bookmark và archive |
| Đổi trang, sắp xếp, số dòng mỗi trang | layout tự hỏi trước khi đổi `layoutQuery` |
| Đổi tìm kiếm, bộ lọc, layout, xóa bộ lọc, đặt lại preset | route gọi `await layoutRef.state.confirmDiscard?.()` trước khi áp; layout khác không có hàm này nên không đổi gì |
| Hộp hỏi | một `BoDialog` trong `Spreadsheet.vue`, chuỗi có sẵn `unsaved_changes`, `keep_editing`, `discard_changes` |
| Nút xóa, lưu trữ, sửa hàng loạt, import, chạy flow bằng tay (FR-042a) | route tắt khi `layoutRef.state.hasEdits`; chữ giải thích trên thanh Lưu. Sắp xếp tay bằng kéo dòng: layout tự tắt |
| Tự làm mới (FR-045) | `refresh()` thay `items`; `edits` theo khóa chính và `created` không bị đụng tới; dòng có thay đổi mà không còn trong kết quả mới thì giữ bản đang có và hiện kèm dấu |
| Drawer chọn item | không có ô sửa, không có dòng trống, không có hộp hỏi (FR-008a) |

[Inference] `use-navigation-guard.ts` gắn `beforeunload` vào `document`, trong khi trình duyệt phát sự kiện đó ở
`window`; chưa thử. Lượt 3 kiểm việc đóng tab ở E2E; hỏng thì dừng và báo chủ dự án: sửa composable chung làm đổi cả
trang item và nằm ngoài các file của plan (điểm 23 ở plan). (Đã sửa 2026-12-24, xem R15.)

### R6.7 Bàn phím (FR-043)

Cách đọc FR-043 của plan: ở chế độ chuyển ô, lưới là một điểm dừng Tab (Tab rời lưới); mũi tên, Home, End chuyển ô;
Enter hoặc F2 vào sửa. Ở chế độ sửa: Enter nhận, Esc bỏ, Tab nhận rồi sang ô sửa được kế tiếp. Chủ dự án xác nhận cách
đọc này (bảng ở plan). Mở item: một nút ở cột cuối của dòng (`item-append`), vì bấm vào ô là chọn ô; là một phần của
Q-63.

## R7. Chuỗi

Chuỗi mới là khóa phẳng ở `apps/web/src/lang/overlay/en-US.ts` và `vi-VN.ts`; danh sách ở
[contracts/web.md](./contracts/web.md). Chuỗi có sẵn được dùng lại: `layouts.calendar.start_date_field`,
`end_date_field`, `display_template`, `today`, `unsaved_changes`, `keep_editing`, `discard_changes`,
`navigate_to_item`, `dataset_too_large_currently_showing_n_items`, `moved_to_position`. Không chuỗi nào có chữ Directus.

## R8. Câu hỏi mở của design-system

Q-61 (Tree), Q-62 (Timeline), Q-63 (Spreadsheet): câu hỏi và đề xuất ở [contracts/web.md](./contracts/web.md) §6.
Plan không chọn thay chủ thiết kế. Mỗi recipe được duyệt trước lượt của layout đó; recipe mới nằm sau Q-60 trong
`design-system/docs/component-specs.md`.

## R9. Phép đo của lượt 1

Chạy trước khi viết layout đầu tiên. Kết quả ở mục "Kết quả đo lượt 1" ngay sau.

| Mã | Đo gì | Cách đo | Dừng và báo khi |
|---|---|---|---|
| M1 | Directus app mở preset có `layout = bo-tree` (preset của user, của role, global): trang hiện gì, ô Layout hiện gì, đổi về layout khác được không, lỗi console, app có ghi gì vào preset không | ca E2E ở proxy-directus bằng `helpers/directus-app.ts` (FR-054); kết quả ghi vào D-239.1 | trang collection của Directus app không dùng được và không đổi layout lại được |
| M2 | Ba request của Tree (cấp gốc, con của một nút, nút nào có con) trên Postgres, bảng tự tham chiếu 10 triệu dòng (Nguyên tắc X; chủ dự án 2026-12-23, bản đầu ghi 1 triệu), có và không có index trên field cha; dạng trả về của `aggregate` + `groupBy` ở Backoffice và Directus; với một role chỉ đọc được một phần item: item có cha không đọc được hiện ở đâu | seed bằng SQL `generate_series` trên Postgres của môi trường parity; thời gian qua API và `EXPLAIN ANALYZE` | có index mà một request trên 2 giây (SC-002), hoặc hai API trả dạng khác nhau |
| M3 | apexcharts `rangeBar` với 100, 500, 2000 thanh: thời gian vẽ, sự kiện bấm (có `MouseEvent`), formatter nhãn trục dọc, cách vẽ mốc, chiều cao biểu đồ | test trình duyệt (chromium) dựng biểu đồ trực tiếp | 500 thanh vẽ trên 2 giây, hoặc không có sự kiện bấm theo thanh |
| M4 | `PATCH /items/:c` và `POST /items/:c` thân mảng có một dòng sai (bắt buộc, unique, không có quyền) ở Backoffice và Directus: cả lô có bị hoàn lại không, lỗi có nêu dòng không; flow kiểu action của các dòng đứng trước dòng lỗi có chạy không (chỉ ghi lại, không phải điều kiện dừng) | request trực tiếp vào hai app của môi trường parity | một dòng của lô được ghi khi lô lỗi, hoặc hai API khác nhau |

Ngưỡng 2 giây của M3 là đề xuất của plan (spec chỉ nói "không đạt thì dừng"); chủ dự án duyệt.

Dự đoán cho M1 trước khi đo (M1 cho kết quả đúng như vậy) từ `directus/app/src/modules/content/routes/collection.vue:507`
(`<component :is="\`layout-${layout || 'tabular'}\`">`) và `packages/composables/src/use-layout.ts:205`: Directus app
lấy state của layout bảng nhưng dựng component `layout-bo-tree` không tồn tại, nên vùng nội dung trống; ô Layout vẫn
đổi được.

Hệ quả cho thiết kế, không chờ M1: ba layout chỉ đọc các khóa của mình trong `layout_options` và `layout_query`, kiểm
kiểu, bỏ qua khóa lạ; Tree và Timeline không dùng `fields`, `sort`, `page`, `limit` của `layout_query` với nghĩa khác
layout bảng.

## Kết quả đo lượt 1 (2026-12-23)

Môi trường: parity Postgres 16 trên máy phát triển (Apple M-series; hai API chạy amd64 giả lập trong Docker), Directus
11.17.4 ở 8155, Backoffice ở 8156; request có `Cache-Control: no-store`. Không phép đo nào chạm cột "Dừng và báo khi".

**M1, Directus app với preset `bo-tree`** (chromium, 1280×800):

| Phạm vi preset | Khi mở collection | Chọn Table ở ô Layout | Preset sau đó |
|---|---|---|---|
| user | vùng nội dung trống, có một phần tử `<layout-bo-tree>` rỗng; ô Layout hiện chữ `bo-tree`; không request ghi preset; không lỗi, không cảnh báo ở console | bảng hiện, còn sau khi nạp lại trang | `PATCH`: preset đó thành `tabular`, `layout_options["bo-tree"]` còn nguyên |
| role | như trên | như trên | `POST`: preset mới của user với `tabular`; preset của role giữ `bo-tree` |
| global | như trên | như trên | `POST`: preset mới của user với `tabular`; preset global giữ `bo-tree` |

**M2, 10 triệu dòng tự tham chiếu** (781 MB, 1000 gốc, mỗi nút 100 con; ms qua API, ba lần liên tiếp):

| Request | Không index: Directus / Backoffice | Có index trên field cha: Directus / Backoffice |
|---|---|---|
| T1 cấp gốc | 546, 292, 294 / 535, 302, 299 | 24, 7, 6 / 17, 17, 11 |
| T2 con của một nút | 304, 318, 304 / 321, 304, 307 | 9, 11, 15 / 36, 28, 16 |
| T3 số con của 100 nút | 1982, 1571, 1585 / 1996, 1620, 1572 | 9, 10, 7 / 15, 14, 13 |
| T4 dòng đếm | 309, 314, 310 / 309, 302, 303 | 374, 431, 332 / 457, 381, 365 |

- Hai API trả thân giống hệt nhau ở cả bốn request. T3: `[{ "parent": 10, "count": { "id": "100" } }, ...]`; nút không có
  con thì không có dòng.
- `EXPLAIN ANALYZE` có index: T1 `Index Scan` trên field cha rồi sort, 2,7 ms; T3 `Index Scan`, 5,0 ms.
- Role không đọc được item 50: item 50 không có ở T1. T2 với `parent = 50` vẫn trả các con và con vẫn có `parent: 50`;
  `GET /items/m2/50` trả 403. Trong cây, các con đó không tới được vì nút 50 không hiện; ở "Chuyển vào…" chuỗi cha qua
  item 50 bị từ chối (FR-019).

**M3, apexcharts `rangeBar`** (chromium headless, máy có `machineFactor()` 1,7):

| Số thanh | Thời gian vẽ (ms, ba lần) |
|---|---|
| 100 | 18, 16, 16 |
| 500 | 92, 93, 93 |
| 2000 | 870, 908, 886 |

- `dataPointSelection` chạy cho từng thanh, tham số đầu là `MouseEvent` kiểu `mousedown` có `ctrlKey`, `metaKey`.
- Formatter của `yaxis.labels` nhận giá trị `x` của từng dòng. Chiều cao đặt được theo số dòng: 500 dòng × 32px ra SVG cao
  16040px, thanh cao 19px. Biểu đồ không có phần tử nào nhận focus.
- Mốc: thanh có hai đầu bằng nhau thì rộng 0 (không thấy). Hai cách thử đều vẽ được và bấm được: thanh có độ rộng tối
  thiểu (sự kiện như mọi thanh) và `annotations.points` hình thoi (sự kiện `click` riêng của điểm; 100 điểm ở 500 dòng không làm
  chậm hơn). Q-62 câu 3: chủ thiết kế chọn hình thoi (2026-12-24).

**M4, thân mảng có một dòng sai** (bảng ba dòng, đọc lại database sau mỗi request; hai API giống nhau ở mọi ca):

| Request | Mã | Lỗi | Database |
|---|---|---|---|
| PATCH, dòng 2 null ở field bắt buộc | 400 | `FAILED_VALIDATION`, `field: title`, `type: nnull`, `path: []` | hoàn lại cả lô |
| PATCH, dòng 2 trùng unique | 400 | `RECORD_NOT_UNIQUE`, `field: code`, `value: c3` | hoàn lại cả lô |
| PATCH, dòng 2 ngoài luật theo item | 403 | `FORBIDDEN`, `reason` nêu field và collection | hoàn lại cả lô |
| PATCH, dòng 2 không tồn tại | 403 | như trên | hoàn lại cả lô |
| POST, dòng 2 thiếu field bắt buộc | 400 | `FAILED_VALIDATION`, `field: title`, `type: required` | hoàn lại cả lô |
| POST, dòng 2 trùng unique | 400 | `RECORD_NOT_UNIQUE`, `field: code`, `value: c1` | hoàn lại cả lô |
| POST, dòng 2 trái luật tạo | 400 | `FAILED_VALIDATION`, `field: owner`, `type: eq` | hoàn lại cả lô |

- Không lỗi nào nêu dòng (không chỉ số, không khóa chính); `RECORD_NOT_UNIQUE` nêu giá trị trùng.
- Lô lỗi không để lại dòng activity nào. Flow action trên `items.update` chạy cho dòng đứng trước dòng lỗi (một lần ở mỗi ca
  PATCH) dù dữ liệu được hoàn lại; ở các ca POST thì không chạy.

**Hai điều tìm thấy khi chạy E2E** (cùng ngày):

- `DELETE /collections/:c` của collection có quan hệ trỏ về chính nó trả 500 (`alter table ... drop column "parent" - relation
  ... does not exist`) ở Directus 11.17.4; ở Backoffice collection thử cũng không bị xóa. Có trước 043, không sửa ở đây;
  E2E xóa field cha trước.
- Kéo thả: với `empty-insert-threshold` 20px của cây Data Model, vùng thả của nút kề bên phủ mép dòng, nên không thả
  được vào giữa hai dòng. Danh sách có slot `children` dùng 4px và `inverted-swap-threshold` 0.6; Data Model giữ nguyên.

## R10. Test

Chi tiết ở [contracts/tests.md](./contracts/tests.md). Tóm tắt: test unit cho mỗi `index.ts` (request, `layout_options`
ghi ra), test trình duyệt (kéo thả, bàn phím, axe sáng và tối, bộ quét `ui-invariants` cho menu và popover mới),
`perf.browser.test.ts` cho Spreadsheet và Timeline, E2E `content-layouts-bo.spec.ts` ở ba cấu hình trên một collection
tạo riêng mỗi lần chạy, một ca Directus app ở proxy-directus.

## R11. Docs (033)

`apps/web/src/docs/content/guides/content.md` và bản `en/`: ba mục mới (Tree, Timeline, Spreadsheet) sau "Xem, tìm và
lọc", mỗi mục nêu điều kiện dữ liệu, cách dùng, giới hạn G-1..G-7. Ảnh bằng `docs:shots`
(`apps/web-e2e/src/docs-shots/content.shots.ts`), hai ngôn ngữ. Mỗi layout một ảnh (SC-011). Không có chữ Directus.

## R12. Không có parity, deploy, benchmark

API không đổi: không route, không DDL, không biến môi trường, không migration. Ba mã D-239, D-239.1, D-239.2 có mục
`kind: 'doc'` trong `tests/parity/accepted-differences.ts` ở lượt 1 (thiếu thì `guard-differences` và `quality` đỏ).

## R13. Không thêm dependency

apexcharts 4.7.0 (MIT), vuedraggable 4.1.0, reka-ui 2.8.2 đã có trong catalog. Không gói mới.

## R14. Đọc nốt design-system (sau `/speckit.analyze`, 2026-12-23)

Nguyên tắc XII yêu cầu đọc `component-specs.md`, `layout-patterns.md` trước khi viết plan; plan mới đọc một phần. Đã đọc
nốt: `layout-patterns.md` cả file và mục Contrast, Decisions của `migration-guide.md` (đọc trực tiếp); `component-specs.md`
cả file, dòng 1 đến 2604 (một subagent đọc; các dòng ghi số dưới đây đã được kiểm lại bằng cách đọc đúng dòng đó). Chưa
kiểm code hiện tại có khớp các recipe này không.

**Quy tắc đã có mà ba layout phải theo** (không phải câu hỏi mở). CS = `component-specs.md`, LP = `layout-patterns.md`,
MG = `migration-guide.md`.

| Quy tắc | Nguồn | Áp cho |
|---|---|---|
| Trang danh sách là `PrivateView fill`: chỉ vùng của layout cuộn, header trang và phân trang đứng yên (D-99) | LP §7 | cả ba; Q-62 câu 4 |
| Trong drawer chọn item: hộp dính đặt `top-(--bo-sticky-top,0px)`; popup cao theo nội dung, tối đa `calc(100dvh - 2rem)` (D-226), nên layout không dựa vào chiều cao của khung cha | LP §8 | cả ba ở chế độ chọn |
| DrawerCollection: dòng đếm và `SearchInput` ở header của drawer, tùy chọn layout ở sidebar của drawer, preset tạm không được ghi | LP §8 | cả ba ở chế độ chọn |
| Cây trong thân trang (Data Model): dòng `min-h-11`, tay kéo ở đầu, nút mở đóng ở cuối dòng có `aria-expanded`, con thụt `ps-6` có viền đầu dòng, nhóm rỗng có vùng thả viền đứt, menu Move up, Move down, Into, Out có vùng live | LP §12; CS L1035-1046 | Tree; Q-61 câu 1, 3 |
| Cây ở sidebar là `role="tree"` với roving tabindex | LP §9, §11 | Q-61 câu 2 (tiền lệ thứ hai) |
| Dòng không di chuyển được thì không có tay kéo và không có mục di chuyển | CS L1039 | Tree khi không có quyền, khi lọc |
| Nút "xem thêm": nút chữ brand, có số còn ẩn, focus ở lại nút | CS L480-483 | Q-61 câu 4 |
| Notice: `role="alert"` cho lỗi do thao tác, `role="status"` cho xác nhận, không role cho ghi chú tĩnh | CS L233 | Q-61 câu 5, Q-63 câu 7 |
| Dòng được chọn của bảng là `bg-gray-50`; không dùng nền brand-50 vì chữ gray-500 của ô chỉ còn 4.46:1 | CS L903-904; MG L239 | Q-63 câu 1 |
| Viền lỗi là error-600 / dark error-400 (`FIELD_INVALID`) | CS L67-68; MG L117, L175 | Q-63 câu 1 |
| Focus của `FIELD` là viền brand và ring, không có outline; khung có outline thì đặt `-outline-offset-1` để chỉ có một đường | CS L50-57 | ô đang sửa của Spreadsheet |
| Dòng bấm được của `BoTable`: `tr` nhận focus, Enter và Space kích hoạt | CS L927-929 | chế độ Bảng của Timeline; Q-62 câu 10 |
| Cột `item-append`: link `launch` (`navigate_to_item`), nút bỏ `close` | CS L931, L1046, L1060 | Q-63 câu 4, 5 |
| Nút bị tắt ở trang: tên và `title` nói lý do (`not_allowed`) | CS L1415 | Q-63 câu 6 |
| Dòng đếm: `role="status"` `aria-live="polite"`, luôn có trong DOM | CS L1182-1184 | Q-62 câu 9, Q-63 câu 3 |
| Ctrl/Cmd + A trên bảng chọn tất cả dòng | CS L1186 | Spreadsheet; Q-63 câu 9 |
| Lưu ở trang item là nút `check` ở header trang, `discard_all_changes` nằm trong menu của nó | CS L1407-1410 | Q-63 câu 3 (tiền lệ khác đề xuất) |
| Calendar: thanh công cụ nằm trong layout, nút outline `h-9`, không dính; vạch "bây giờ" là error-500; sự kiện được chọn có viền 2px brand-300; chế độ chọn có ô kiểm (radio khi chọn một) trước tiêu đề | CS L1232-1242 | Q-62 câu 1, 5, 6 |
| Nút chuyển hai chế độ xem là nhóm segment (`ToolbarToggleGroup`) | CS L800-802 | nút Biểu đồ / Bảng |
| Hộp "Discard all changes?": Discard (secondary), Keep editing (primary) | LP §8 | hộp hỏi của Spreadsheet |
| Bảng đang nạp: `aria-busy`, dòng `PROGRESS`; bảng rỗng: dòng `no_items` | CS L932-934 | Spreadsheet, chế độ Bảng |
| Tay đổi độ rộng cột chỉ dùng chuột, `aria-hidden`; đổi bằng bàn phím chưa có | CS L918-926 | Spreadsheet (như layout bảng) |
| Dấu bắt buộc là `*` kèm chữ sr-only | CS L79-81 | nếu lưới đánh dấu cột bắt buộc |
| Chuyển động tắt khi `prefers-reduced-motion` | LP §7 | mở, đóng nút của cây |
| Cặp màu mới thêm vào bảng Contrast và phải đạt | CS L2603; MG L84 | ba recipe |

Subagent còn trích các dòng sau, chưa được kiểm lại; đọc khi viết recipe: bề mặt nổi ở chế độ tối (khoảng L245), màu từ
dữ liệu áp bằng `style` (L355-356), tooltip không là nơi duy nhất mang thông tin (L343), Esc trong ô giờ của bộ chọn ngày
(L557-559), skeleton dòng (L1945, L2461), nút đang lưu (L116), notice nhận focus sau khi lưu lỗi (L2585-2586).

**Đề xuất đổi theo kết quả đọc** (đã sửa ở [contracts/web.md](./contracts/web.md) §6):

- Q-62 câu 4: đề xuất cũ "trang cuộn dọc" trái với khung `fill`; nay là vùng biểu đồ tự cuộn.
- Q-63 câu 1: bỏ nền brand-50 của ô đã đổi (4.46:1 với chữ gray-500), viền lỗi error-500 thành error-600 / dark error-400.
- Q-61 câu 1, 3: dẫn sai recipe (SortableList không có thụt cấp; D-131 không nằm trong `component-specs.md`); nay dẫn cây
  của trang Data Model ở LP §12.
- Q-63 câu 5, 6 và Q-62 câu 6, 9, Q-61 câu 4, 5 đã có recipe hoặc tiền lệ; đề xuất nay dẫn recipe đó.
- Câu mới: Q-62 câu 10 (FR-030 nói "link", recipe có sẵn là dòng bấm được), Q-63 câu 9 (Ctrl/Cmd + A khi đang sửa ô).

Kết quả duyệt Q-61..Q-63 (2026-12-23) ở [contracts/web.md](./contracts/web.md) §6. Một câu khác đề xuất ban đầu: thanh
công cụ của Timeline nằm trong layout như calendar (Q-62 câu 1).

## R15. Kết quả khi đóng lượt 3 (2026-12-24)

**Rà tài liệu cũ (T077)**: thêm ghi chú `(043: ...)` ở `specs/014-content-module/spec.md` (FR-020, FR-021, FR-029),
`specs/014-content-module/contracts/layouts.md` (`getLayouts`), `design-system/docs/component-specs.md` (Data table: prop
`grid`), `design-system/docs/layout-patterns.md` (DrawerCollection). `deploy/README.md`, `tests/parity/README.md` và các
hướng dẫn khác không có câu nào về danh sách layout.

**Kiểm theo `quickstart.md` mục 6, 7**:

| Bước | Kết quả |
|---|---|
| 1 đến 8, 13, mục 7 | bằng E2E `content-layouts-bo` (Directus app: ca D-239.1 ở `proxy-directus`) và test trình duyệt |
| 9 đến 12 | bằng E2E và một lần chạy tay có script: sửa 20 ô ở 10 item, thanh hiện "20 unsaved changes", Lưu gửi một `PATCH` 10 phần tử; ô bắt buộc để trống thì không có request, lỗi ở ô |
| 14 | xem ảnh chụp giao diện tối ở 768px và 1280px: đọc được, trang không cuộn ngang (`scrollWidth` 768) |
| 15 | ảnh và mục mới ở hai ngôn ngữ, `content.test.ts` xanh |
| 16 | số lần bấm và số request đúng (một `PATCH`, một `POST` 5 phần tử, không mở trang item). **Chưa có người bấm giờ** cho SC-001, SC-005, SC-013 |

**Tiêu chí thành công**:

| SC | Bằng chứng |
|---|---|
| SC-001 | E2E Tree (menu, "Chuyển vào…", kéo thả), không mở trang item; thời gian của người dùng chưa đo |
| SC-002 | M2 (mục số đo của lượt 1 ở file này): dưới 0,05 giây mỗi request, 10 triệu item có index |
| SC-003 | test trình duyệt của `bo-tree`: sáu mục menu; thả vào con cháu không gửi request |
| SC-004 | test unit và trình duyệt của `bo-timeline`: lời báo khi quá 500, số item thiếu ngày bắt đầu |
| SC-005 | 20 ô, 10 item, một lần bấm Lưu, một `PATCH`; thời gian của người dùng chưa đo |
| SC-006 | `bo-spreadsheet/index.test.ts`, E2E ở hai API; mỗi phần tất cả hoặc không gì cả đo ở M4 |
| SC-007 | axe sáng và tối ở test trình duyệt của ba layout; 768px ở test và ảnh chụp |
| SC-008 | test có sẵn của năm layout xanh, không sửa kỳ vọng |
| SC-009 | M1 và ca E2E D-239.1 |
| SC-010 | `web:check-bundle` xanh: ba marker chỉ ở chunk nạp chậm |
| SC-011 | `guides/content.md` vi và en, mỗi layout một ảnh |
| SC-012 | E2E chromium ở ba cấu hình xanh trên máy; firefox và webkit chạy ở CI |
| SC-013 | 5 dòng mới, một lần bấm Lưu, một `POST` |
| SC-014 | test của ba layout khẳng định từng request ghi |

**Lần chạy đóng lượt 3 trên máy**: unit của `apps/web` 539 file, 5328 test đạt, 1 todo; độ phủ câu lệnh 91,38% (ngưỡng 60%);
test trình duyệt 93 file, 542 test đạt; `vue-tsc`, `tsc` của `apps/web-e2e`, ESLint 0 lỗi; `web:build` và `web:check-bundle`
xanh; E2E `content-layouts-bo` và `content-layouts` xanh ở ba cấu hình (chromium).

**Đã sửa sau khi viết xong (chủ dự án 2026-12-24)**: `apps/web/src/composables/use-navigation-guard.ts` nghe `beforeunload` ở
`document`; sự kiện đó chỉ tới `window`, nên các trang dùng nó không hỏi khi đóng tab (đo bằng E2E đóng tab thật trên
chromium). Composable chung giờ nghe ở `window` (D-240 của spec 014) và listener riêng của Spreadsheet được bỏ.

Dòng trống của Spreadsheet ghi "Type here to add an item" nhưng chỉ vào sửa bằng Enter, F2 hoặc bấm đúp, và chữ gợi ý nằm ở cột
ngày khi cột đó đứng đầu. Chủ dự án báo lỗi, chọn mẫu A (cả dòng là một nút "Thêm item"), rồi đổi sang mẫu B (khung chờ nhập ở
từng cột; FR-044, recipe Q-63). Đo từng khung hình với cú bấm 90 ms, trước khi sửa: chữ "Thêm item" nháy lại khoảng 100 ms mỗi lần
chuyển ô, và cú bấm bị mất khi ô đang sửa có giá trị (thanh Lưu hiện ở `mousedown` đẩy lưới xuống 74 px, `click` rơi vào `tbody`).
Vì vậy lưới nghe `mousedown` ở pha capture (`BoTable` chặn click ở cột chọn); `click` chỉ dùng khi không có chuột (`detail` 0). Sau
khi sửa, ô mới mở trong một khung hình (6 đến 10 ms). Bấm vào chỗ không nhận focus thì `focusout` không có `relatedTarget`, giống
lúc chuyển cửa sổ, nên ô nhập nhớ phần tử vừa bấm (`mousedown` ở `document`) để phân biệt hai trường hợp. Ô sửa của dòng mới rộng bằng cột (ít nhất 144 px) để không che giá trị của ô
bên cạnh; ô sửa của item vẫn rộng ít nhất 224 px. Ô sửa của dòng cuối không còn dài hơn dòng nửa pixel (trước đó bảng hiện thanh
cuộn dọc khi mở ô).
