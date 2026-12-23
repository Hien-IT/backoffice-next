# Implementation Plan: Ba layout nội bộ của Content (Tree, Timeline, Spreadsheet)

**Branch**: `043-content-layouts` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts`) | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/043-content-layouts/spec.md`

**Trạng thái**: plan viết xong, chưa có phép đo nào được chạy. Câu có nhãn `[Inference]` là suy ra từ code đã đọc; câu
có nhãn `[Unverified]` là chưa có nguồn. Chủ dự án kiêm chủ thiết kế duyệt ngày 2026-12-23: D-239, D-239.2, các điểm 1
và 3 đến 23 của bảng "Điểm chủ dự án duyệt", recipe Q-61, Q-63 và Q-62 trừ câu 3. D-239.1 (điểm 2) duyệt sau M1, cùng ngày. Còn chờ:
không còn: Q-62 câu 3 (hình thoi) duyệt 2026-12-24.

## Summary

Trang collection của Content có thêm ba layout chỉ có ở app Backoffice: Tree (`bo-tree`) cho dữ liệu cha con,
Timeline (`bo-timeline`) cho dữ liệu có ngày bắt đầu và kết thúc, Spreadsheet (`bo-spreadsheet`) để sửa nhiều ô rồi
lưu một lần. Chúng lưu id thật và tùy chọn vào preset sẵn có trong `directus_presets`. Chúng xuất hiện ở trang
collection của Content, ở form preset của một collection người dùng và trong drawer chọn item; năm trang danh sách hệ
thống không có. API, database và Directus app không đổi.

Cách làm (chi tiết ở [research.md](./research.md)):

- Ba thư mục dưới `apps/web/src/layouts/`; `index.ts` nhẹ, component nạp chậm; ngân sách bundle mới (R1).
- Một điểm lọc ở `layouts/index.ts`: `getLayouts(collection?)` và `getLayout(id, collection?)` chỉ trả ba layout mới
  cho collection người dùng; ba nơi truyền collection, năm trang hệ thống không sửa (R2). Layout nội bộ thắng extension
  trùng id (R3).
- Tree: nạp theo cấp bằng ba request đọc (cấp gốc, con của một nút, một request `aggregate` + `groupBy` cho biết nút
  nào có con); cây dựng bằng `BoSortableList` lồng nhau như trang Data Model; chuyển cha và đổi thứ tự là một
  `PATCH` mảng; lỗi thì trả hai cấp về trạng thái trước; khi lọc thì danh sách phẳng (R4).
- Timeline: apexcharts `rangeBar` qua `loadApexCharts()` của 018; lọc khoảng, kiểu ngày, field màu và lời báo vượt
  giới hạn theo calendar; bảng thay thế là một chế độ Bảng nhìn thấy được, dùng `BoTable` (R5).
- Spreadsheet: dùng lại `setup` của layout bảng dưới khóa preset `bo-spreadsheet`; `BoTable` thêm chế độ lưới mặc định
  tắt; ô sửa bằng `FormFieldInterface` theo một bảng cố định; Lưu là kiểm ở client, `POST` mảng, `PATCH` mảng; lỗi
  của API về ô theo field vì API không nêu dòng; hỏi lại và chặn qua state của layout mà trang đọc (R6).
- Chuỗi mới là khóa phẳng ở overlay (R7). Giao diện là ba câu hỏi mở Q-61, Q-62, Q-63 (R8).
- Lượt 1 chạy bốn phép đo M1..M4 trước khi viết layout đầu tiên; có điều kiện dừng cho từng phép đo (R9).
- Quy tắc đã có của design-system mà ba layout phải theo: bảng ở R14 (đọc nốt sau analyze).
- Test unit, trình duyệt, E2E ở ba cấu hình, một ca Directus app (R10); docs 033 (R11); không parity, deploy,
  benchmark (R12); không dependency mới (R13).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Web: Vue 3.5 (Composition API, `<script setup lang="ts">`), Vite, Pinia,
Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3 với theme TailAdmin (`design-system/tokens/theme.css` qua `@theme`),
vue-i18n, `@directus/sdk` 21.3.0. Dùng lại: apexcharts 4.7.0 (MIT, đã có từ 018), vuedraggable 4.1.0 (đã có từ 013),
`BoTable`, `BoSortableList`, `BoPagination`, `BoInfo`, `BoNotice`, `BoDialog`, `RenderTemplate`, `RenderDisplay`,
`FormFieldInterface`, `useItems`, `useCollection`, `usePreset`, `useLayoutClickHandler`, `useEditsGuard`.

**Storage**: không bảng, không cột, không migration, không key cache mới. Chỉ ghi preset sẵn có (`layout`,
`layout_options[<id>]`, `layout_query[<id>]`), dạng ở [data-model.md](./data-model.md). Trạng thái mở của cây và thay
đổi chưa lưu của Spreadsheet chỉ ở trên trang.

**Testing**: Vitest project `unit` (happy-dom) và `browser` (chromium, axe-core); Playwright `content-layouts-bo.spec.ts`
ở ba cấu hình trên một collection tạo riêng mỗi lần chạy; một ca điều khiển Directus app ở proxy-directus;
`check-bundle.mjs` cho SC-010; hai test hiệu năng chạy với `PERF=1`. Không test parity mới (FR-055). Danh sách ở
[contracts/tests.md](./contracts/tests.md).

**Target Platform**: trình duyệt desktop và tablet từ 768px (Nguyên tắc VI); cả ba cấu hình (API Backoffice, API
Directus qua proxy, cross-site).

**Project Type**: FE (`apps/web`, `apps/web-e2e`) + tài liệu (`design-system/`, docs 033) + ba mục `doc` ở
`tests/parity/accepted-differences.ts`. Không có phần BE.

**Performance Goals**: SC-002: cấp gốc và con của một nút hiện trong dưới 2 giây ở collection 10 triệu item có index
trên field cha (đo ở M2). Timeline: 500 thanh vẽ trong ngưỡng đo ở M3 (đề xuất 2 giây). Spreadsheet: 1000 dòng × 10 cột
dựng trong ngưỡng của `tabular/perf.browser.test.ts` (2000 ms nhân `machineFactor()`). Bundle chính tăng không quá
`BUDGET_043` (đề xuất +6 KB gzip); component của ba layout chỉ ở chunk nạp chậm.

**Constraints**: không sửa `directus/` (I); không DDL (II); API không đổi (III, V); năm layout có sẵn, preset và
request của chúng không đổi (FR-009, SC-008); không chữ Directus trong chuỗi và docs, comment viết "DR" (IX); tên màu,
chữ, bóng của theme, không hex thô (XII); phần giao diện chưa có recipe là câu hỏi mở, không tự chọn (XII, FR-048);
mọi thao tác kéo thả có đường bàn phím (FR-020); AA ở sáng và tối (FR-049); không cuộn ngang ở 768px (FR-050).

**Scale/Scope**: 3 thư mục layout mới (mỗi thư mục: `index.ts`, `types.ts`, component, options, actions khi cần, test
unit, test trình duyệt); khoảng 12 file sửa (`layouts/index.ts`, `LayoutSidebarDetail.vue`, `CollectionRoute.vue`,
`DrawerCollection.vue`, `PresetItemRoute.vue`, `BoTable.vue`, `BoSortableList.vue`, `use-edits-guard.ts`, hai file
overlay, `test-utils/fetch.ts`, `check-bundle.mjs`); khoảng 45 chuỗi mới ở mỗi ngôn ngữ; 3 recipe mới; 1 spec E2E;
2 trang guide và 6 ảnh; 3 mục khác biệt. Ba lượt implement.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Kiểm theo `.specify/memory/constitution.md` bản **3.5.0** (template của plan lúc viết còn ghi 3.4.0, đã sửa thành 3.5.0
ngày 2026-12-23; bản 3.5.0 chỉ đổi Nguyên tắc IX về tiền tố metric, không liên quan feature này).

- [x] I. PASS: không file nào dưới `directus/` bị sửa (chỉ đọc `directus/app`, `directus/api`, `directus/packages`).
  Phần chép ý từ `calendar/index.ts` (lọc khoảng) ghi nguồn ở đầu file.
- [x] II. PASS: không DDL, không migration. Dữ liệu ghi là preset đúng dạng sẵn có; giá trị `layout` mới (`bo-*`) là
  khác biệt D-239.1. [Inference] Directus app vẫn dùng được database (dự đoán ở research R9); M1 đo, kết quả xấu thì
  dừng trước khi viết layout.
- [x] III. PASS: không route, query, response, lỗi, header hay cookie nào đổi. Ba layout chỉ gọi `/items`, `/utils/sort`
  có sẵn.
- [x] IV. PASS: không state trong tiến trình ở API; không đụng SECRET, JWT, Redis.
- [x] V. PASS: không endpoint thêm hay đổi, nên không có test parity mới (FR-055). M2 và M4 đo hai API cho các request
  có sẵn mà app chưa từng gửi ở dạng này (`aggregate` + `groupBy` cấp trên cùng, `POST` mảng từ lưới); hai API khác
  nhau thì dừng và báo.
- [x] VI. PASS với D-239: Vue 3 Composition API, route của Directus app giữ nguyên, không route mới. Ba layout là phần
  thêm so với Directus app, ghi ở D-239 và chờ tech lead duyệt (Nguyên tắc X).
- [x] VII. PASS: không cấu hình FE lúc build, không storage, không việc lúc khởi động.
- [x] VIII. PASS: không biến môi trường mới.
- [x] IX. PASS: chuỗi và docs không có chữ Directus; id `bo-*` là id mới của Backoffice; comment viết "DR".
- [x] X. PASS: coverage web từ 60% (test ở contracts/tests.md); không gửi email; khác biệt D-239..D-239.2 ghi ở spec
  (D-239, D-239.1, D-239.2 duyệt 2026-12-23); không đo so hiệu năng với Directus vì API không đổi.
- [x] XI. PASS: không mục nào thuộc danh sách ngoài phạm vi; không cài extension layout của Directus.
- [x] XII. PASS với ba câu hỏi mở. Lúc viết plan mới đọc `design-system/README.md`, một phần `component-specs.md`,
  `layout-patterns.md` §14 và `qa/handoff-checklist.md`; `/speckit.analyze` ghi đó là thiếu so với Nguyên tắc XII. Đã
  đọc nốt ngày 2026-12-23: `layout-patterns.md` cả file, mục Contrast và Decisions của `migration-guide.md`,
  `component-specs.md` cả file (một subagent đọc, các dòng được trích đã kiểm lại). Kết quả ở research R14; đề xuất của
  Q-61..Q-63 ở [contracts/web.md](./contracts/web.md) §6 đã sửa theo (ba đề xuất trái recipe có sẵn). Phần chưa có mẫu
  vẫn là câu hỏi mở; plan chỉ đề xuất, không chọn.

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. Ba nhóm điểm cần người duyệt để X và XII đứng vững:
D-239..D-239.2 (tech lead), Q-61..Q-63 (chủ thiết kế), và các thay đổi ở component dùng chung (`BoTable` chế độ lưới,
`BoSortableList` mục menu thêm, `useEditsGuard` tùy chọn mới), đều mặc định tắt. Plan không xin ngoại lệ a11y: kéo thả
của Tree có menu bàn phím, biểu đồ của Timeline có chế độ Bảng. Hai nhóm sau và D-239, D-239.2 đã được duyệt ngày
2026-12-23; D-239.1 duyệt sau M1, Q-62 câu 3 (hình thoi) duyệt 2026-12-24.

## Project Structure

### Documentation (this feature)

```text
specs/043-content-layouts/
├── plan.md              # File này
├── research.md          # R1..R13 và bốn phép đo M1..M4 (chưa chạy)
├── data-model.md        # layout_options, layout_query của ba layout; state chỉ có trên trang
├── quickstart.md        # Lệnh kiểm theo lượt, kiểm tay
├── contracts/
│   ├── web.md           # Đăng ký và lọc, request của từng layout, chế độ chọn, chuỗi, Q-61..Q-63
│   └── tests.md         # Test nào chứng minh yêu cầu nào
├── checklists/
│   └── requirements.md  # Đã có (16/16)
└── tasks.md             # /speckit.tasks tạo, không phải lệnh này
```

### Source Code (repository root)

```text
apps/web/src/
├── layouts/
│   ├── index.ts                      # SỬA: BO_LAYOUTS, getLayouts(collection?), getLayout(id, collection?)
│   ├── index.test.ts                 # SỬA: ca lọc theo collection, extension trùng id
│   ├── bo-tree/                      # MỚI (lượt 1)
│   │   ├── index.ts                  #   defineLayout, setup: field cha, nạp theo cấp, ghi, hoàn lại
│   │   ├── types.ts
│   │   ├── Tree.vue, TreeNode.vue    #   BoSortableList lồng nhau
│   │   ├── TreeOptions.vue
│   │   ├── index.test.ts
│   │   └── Tree.browser.test.ts
│   ├── bo-timeline/                  # MỚI (lượt 2)
│   │   ├── index.ts                  #   setup: lọc khoảng, useItems, đếm item không có ngày bắt đầu
│   │   ├── types.ts
│   │   ├── Timeline.vue              #   apexcharts rangeBar + chế độ Bảng (BoTable)
│   │   ├── TimelineOptions.vue, TimelineActions.vue
│   │   ├── index.test.ts
│   │   ├── Timeline.browser.test.ts
│   │   └── perf.browser.test.ts
│   └── bo-spreadsheet/               # MỚI (lượt 3)
│       ├── index.ts                  #   tabular.setup + edits, created, errors, save, confirmDiscard
│       ├── editable.ts               #   bảng interface và kiểu sửa được, luật loại trừ
│       ├── use-grid-keys.ts          #   phím của lưới
│       ├── Spreadsheet.vue
│       ├── index.test.ts, editable.test.ts
│       ├── Spreadsheet.browser.test.ts
│       └── perf.browser.test.ts
├── components/
│   ├── sidebar/LayoutSidebarDetail.vue        # SỬA: prop tùy chọn `collection`
│   ├── drawers/DrawerCollection.vue           # SỬA: truyền collection cho getLayout, useLayout
│   ├── BoSortableList.vue                     # SỬA: mục menu thêm; thông báo và focus cho Indent, Outdent
│   └── BoTable.vue                            # SỬA (lượt 3): chế độ lưới, mặc định tắt
├── composables/use-edits-guard.ts             # SỬA (lượt 3): tùy chọn chặn đường dẫn con
├── modules/content/routes/CollectionRoute.vue # SỬA: truyền collection; lượt 3: hasEdits, confirmDiscard
├── modules/settings/routes/presets/PresetItemRoute.vue  # SỬA: danh sách layout theo collection của preset
├── lang/overlay/en-US.ts, vi-VN.ts            # SỬA: chuỗi mới (khóa phẳng)
├── test-utils/fetch.ts                        # SỬA: API giả biết `groupBy`
└── docs/content/guides/content.md, en/guides/content.md, images/  # SỬA: ba mục mới và ảnh

apps/web/scripts/check-bundle.mjs              # SỬA: BUDGET_043, LAZY_BUDGETS_043, LAZY_ONLY
apps/web-e2e/src/content-layouts-bo.spec.ts    # MỚI
apps/web-e2e/src/docs-shots/content.shots.ts   # SỬA: ba ảnh mỗi ngôn ngữ
design-system/docs/component-specs.md          # SỬA: recipe Q-61, Q-62, Q-63 sau khi được duyệt
tests/parity/accepted-differences.ts           # SỬA: ba mục `doc` D-239, D-239.1, D-239.2
```

**Structure Decision**: không project Nx, lib, provider, controller hay route mới. Mỗi layout là một thư mục dưới
`apps/web/src/layouts/` như năm layout có sẵn và được đăng ký bởi glob sẵn có. Code dùng chung chỉ đổi ở chỗ mặc định
tắt. Không sửa `apps/web/src/layouts/tabular/`, `calendar/`, `kanban/`, `map/`, `cards/`, trừ khả năng một slot ô ở
`Tabular.vue` (research R6.2), chỉ dùng khi test hiện có của layout bảng xanh mà không sửa kỳ vọng.

**Agent context**: plan không thêm công nghệ; Spec Kit 1.5.0 không tự cập nhật `CLAUDE.md`. Dòng 043 của `CLAUDE.md`
(Active Technologies, Recent Changes) viết ở lượt đóng feature.

## Ba lượt implement

| Lượt | Trước khi bắt đầu | Nội dung | Xong khi |
|---|---|---|---|
| 1 | D-239..D-239.2 và Q-61 được duyệt | M1..M4; ghi D-239.1 theo M1; ba mục khác biệt; phần chung (lọc theo collection, ba nơi truyền collection, ngân sách bundle, API giả có `groupBy`); layout Tree; ca E2E của Tree, của nơi xuất hiện, của Directus app | test lượt 1 xanh; không phép đo nào chạm điều kiện dừng |
| 2 | Q-62 được duyệt; M3 đạt | layout Timeline; test hiệu năng; ca E2E của Timeline | test lượt 2 xanh |
| 3 | Q-63 được duyệt; M4 đạt; bốn điểm của dòng mới được duyệt | `BoTable` chế độ lưới; layout Spreadsheet; `hasEdits`, `confirmDiscard` ở trang; ca E2E của Spreadsheet và drawer; docs 033 và ảnh; dòng 043 của `CLAUDE.md`; CI xanh | mọi test xanh ở ba cấu hình; SC-001..SC-013 có bằng chứng |

## Complexity Tracking

Không có vi phạm.

## Điểm chủ dự án duyệt

Cột "Đề xuất của plan" là điều plan sẽ làm nếu được duyệt. Chưa điểm nào được duyệt.

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|---|---|---|
| 1 | D-239: ba layout chỉ có ở app Backoffice | duyệt, loại `doc` | - |
| 2 | D-239.1: Directus app với preset có layout mới | ghi đúng điều M1 đo. [Inference] Dự đoán: vùng nội dung trống, ô Layout vẫn đổi được. Nếu M1 đúng như dự đoán thì vẫn lưu id thật (đã chốt ở clarify) | giữ `tabular` trong preset và lưu layout của Backoffice ở khóa riêng (đã bị loại ở clarify; chỉ xét lại nếu M1 chạm điều kiện dừng) |
| 3 | D-239.2: nơi ba layout xuất hiện | lọc ở `layouts/index.ts` theo collection (R2): có ở trang Content, form preset của collection người dùng, drawer chọn item của collection người dùng; không có ở Files, Users, Activity, Presets, Translations | chỉ lọc ô chọn Layout |
| 4 | Component toàn cục `layout-bo-*` | vẫn đăng ký (không sửa `extensions.ts`) | bỏ đăng ký |
| 5 | Tree: ghi cha và thứ tự (đổi 2026-12-23, sau khi đánh giá checklist) | một `PATCH` mảng cho cả hai, không gọi `/utils/sort`; bị từ chối thì cây trở về trạng thái trước (FR-021, research R4.3) | bản trước: `PATCH` rồi `/utils/sort`, sort lỗi thì item ở cha mới, vị trí theo server |
| 6 | Tree: cây là danh sách lồng nhau, không phải `role="tree"` | như trang Data Model (Q-61 câu 2) | `TreeRoot` của Reka, tự viết kéo thả |
| 7 | Timeline: bảng thay thế (FR-030) | một chế độ Bảng nhìn thấy được, chuyển bằng nút | bảng `sr-only` (link không thấy focus) |
| 8 | Timeline: độ dài khoảng theo mức và mức mặc định | ngày 14 ngày, tuần 12 tuần, tháng 12 tháng, quý 8 quý; mặc định tháng | số khác |
| 9 | Timeline: ngưỡng của M3 | 500 thanh vẽ trong 2 giây; không đạt thì dừng và báo | ngưỡng khác |
| 10 | Timeline: tiêu đề ở nhãn trục dọc, không ở trên thanh | như đề xuất (không có chữ trên nền màu của item) | chữ trên thanh, màu chữ theo D-163 |
| 11 | Spreadsheet: field `text` với `input-multiline` sửa được trong ô | có | chỉ `input` |
| 12 | Spreadsheet: lỗi của API về ô (FR-041) | theo field; unique thì theo field và giá trị; nhiều dòng ứng viên thì đánh dấu cả và nói API không nêu dòng (R6.5) | chỉ lời báo chung cho mọi lỗi của API |
| 13 | Spreadsheet: cách đọc FR-043 | Tab rời lưới khi đang chuyển ô; khi đang sửa, Tab nhận rồi sang ô sửa được kế tiếp | Tab luôn sang ô kế |
| 14 | Spreadsheet: mở item từ lưới | nút ở cột cuối của dòng (Q-63 câu 5) | bấm đúp vào dòng |
| 15 | Dòng mới: thứ tự Lưu (FR-039) | phần tạo trước, phần sửa sau; phần tạo lỗi thì không gửi phần sửa | phần sửa trước |
| 16 | Dòng mới: nhiều dòng mỗi lần lưu, bỏ được từng dòng (FR-044a) | như spec | một dòng mỗi lần |
| 17 | Dòng mới: field bắt buộc không nhập được ở lưới (FR-044b) | báo ở dòng trước khi gửi | để API từ chối |
| 18 | Dòng mới: lời báo số item đã tạo (FR-044c) | toast sau khi lưu | không báo |
| 19 | Sửa component dùng chung | `BoTable` chế độ lưới, `BoSortableList` mục menu thêm, `useEditsGuard` tùy chọn chặn đường dẫn con; cả ba mặc định tắt | component riêng cho 043 |
| 20 | Ngân sách bundle | `BUDGET_043 = BUDGET_033 + 6 KB` gzip; lượt 1 đo, số khác thì báo | con số khác |
| 21 | Chia lượt | ba lượt như bảng trên | - |
| 22 | Icon và tên layout | `account_tree`, `view_timeline`, `table_view`; "Cây", "Dòng thời gian", "Bảng tính" | tên, icon khác (Q-61 câu 7) |
| 23 | `use-navigation-guard.ts` (thêm sau analyze) | không sửa trong 043; `beforeunload` hỏng thì dừng và báo (research R6.6) | sửa composable chung, trang item cũng đổi. **Chủ dự án chọn phương án này 2026-12-24** (D-240, spec 014) |

**Đã chốt sau `/speckit.analyze` 2026-12-23** (chủ dự án: "Sửa tất cả"): M2 và SC-002 đo trên 10 triệu dòng, theo
Nguyên tắc X.

**Đã duyệt ngày 2026-12-23** (chủ dự án kiêm chủ thiết kế: "Duyệt các điểm chờ"): điểm 1 và 3 đến 23 theo cột "Đề xuất
của plan". Điểm 6, 10, 13, 14, 22 trùng với câu của Q-61..Q-63 và được duyệt cùng các recipe đó; điểm 21 đã có từ đầu
vào của `/speckit.tasks`. Điểm 2 (D-239.1) chờ phép đo M1. Câu trả lời của ba recipe ở
[contracts/web.md](./contracts/web.md) §6; một câu khác đề xuất ban đầu của plan: thanh công cụ của Timeline nằm trong
layout như calendar, không ở header trang (Q-62 câu 1).

**Đổi sau khi đánh giá checklist a11y và data-safety** (chủ dự án: "Sửa và đánh dấu", 2026-12-23): điểm 5 như bảng trên;
menu của Tree có thêm "Chuyển vào…"; chế độ Bảng của Timeline có cột của field màu; ngoại lệ a11y của tay đổi độ rộng cột
được duyệt (FR-049c).

## Câu chữ của spec cần sửa

Năm mục đầu đã sửa trong spec ngày 2026-12-23, sau khi các điểm 5, 10, 13, 15 và Q-62 câu 10 được duyệt. Mục cuối chờ
số đo của lượt 1 (T007).

- US4, kịch bản 5 và 6 còn viết "trong một lần"; FR-039 đã tách thành phần tạo và phần sửa. Sửa cùng lúc duyệt điểm 15.
- FR-031 và US3 kịch bản 8 nói "chữ trên thanh PHẢI đạt tương phản AA"; nếu điểm 10 được duyệt thì không có chữ trên
  thanh, hai câu này chỉ còn áp cho phương án khác.
- FR-021 nói cây "trở về trạng thái trước"; nếu điểm 5 được duyệt thì thêm ca: ghi field cha xong mà sắp xếp lỗi thì
  item ở cha mới, vị trí theo server, và có lời báo.
  Câu này đã bị thay ngày 2026-12-23: một request cho cả hai nên ca đó không còn (điểm 5).
- FR-030 và US3 kịch bản 7 nói "link mở item"; research R5 làm dòng bấm được như layout bảng. Q-62 câu 10 chốt, rồi
  sửa bên còn lại.
- FR-043 và US4 kịch bản 9 vừa nói "Tab sang ô kế" vừa nói lưới là một điểm dừng Tab; viết lại theo cách đọc của điểm
  13 khi được duyệt.
- SC-002, SC-009, FR-034, FR-039 và mục Assumptions còn chữ "(đề xuất)" hoặc nhãn chưa đo; viết lại theo số đo của
  lượt 1.
