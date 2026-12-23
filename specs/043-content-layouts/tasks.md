---

description: "Danh sách task cho feature 043: ba layout nội bộ của Content (Tree, Timeline, Spreadsheet)"
---

# Tasks: Ba layout nội bộ của Content (Tree, Timeline, Spreadsheet)

**Input**: Tài liệu thiết kế trong `/specs/043-content-layouts/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md` (R1..R13, phép đo M1..M4), `data-model.md`, `contracts/`
(`web.md`, `tests.md`), `quickstart.md`, `checklists/requirements.md`.

**Trạng thái duyệt (2026-12-23)**: lúc viết file này chưa điểm nào được duyệt. Cùng ngày, chủ dự án kiêm chủ thiết kế
duyệt: D-239, D-239.2; điểm 1 và 3 đến 23 của bảng "Điểm chủ dự án duyệt" ở `plan.md` (theo đề xuất); recipe Q-61, Q-63
và Q-62 trừ câu 3 (câu trả lời ở `contracts/web.md` §6). D-239.1 duyệt sau M1, cùng ngày. Q-62 câu 3 (hình thoi) duyệt 2026-12-24. M2 và SC-002
đo trên 10 triệu dòng (Nguyên tắc X). Các câu của spec phụ thuộc vào việc duyệt đã được sửa. Ba task cổng (T002, T044,
T056) nay chỉ kiểm phần còn chờ và phép đo.

**Điều kiện bắt đầu**: làm trên `main`, không branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts`. `git add` theo đường dẫn, không `git add -A`/`.`, không `stash`,
`reset`, `checkout --`; không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).
Chỉ push khi CI của commit trước trên `main` đã xanh và `main` không có run CI đang chạy. Không sửa file dưới
`directus/`. Không sửa code trong `apps/api`: phép đo buộc phải sửa API thì dừng và báo chủ dự án.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Không endpoint thêm hay đổi, nên không có test parity mới (FR-055). M2 và M4 đo hai API cho các request có sẵn mà app
  chưa từng gửi ở dạng này; hai API khác nhau thì dừng và báo. D-239..D-239.2 là ba mục `doc` trong
  `tests/parity/accepted-differences.ts`.
- Web: mỗi file mới có unit test; mỗi layout có test trình duyệt (bàn phím, axe sáng và tối, 768px); E2E ba cấu hình.
  Test viết trước và chạy đỏ rồi mới viết code.
- Test của năm layout có sẵn, của `BoTable` và `BoSortableList` phải xanh mà không sửa kỳ vọng (SC-008). Phải sửa một
  kỳ vọng thì dừng và báo.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Earlier specs**: task rà các spec và tài liệu cũ là T077 (BẮT BUỘC, chủ dự án 2026-12-05).

**Organization**: task nhóm theo user story, xếp theo ba lượt commit (`plan.md` "Ba lượt implement"). **Lượt 1** =
Phase 1 (Setup), 2 (đo và phần chung), 3 (US1), 4 (US2), 5 (US5 phần Tree), 6 (US6, đóng lượt). **Lượt 2** = Phase 7
(US3 Timeline, đóng lượt). **Lượt 3** = Phase 8 (US4 Spreadsheet), 9 (Polish, đóng lượt). Mỗi lượt chỉ bắt đầu khi
recipe của layout đó được duyệt và CI của lượt trước xanh.

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `web/` = `apps/web/src/`; `lay/` = `apps/web/src/layouts/`; `e2e/` = `apps/web-e2e/src/`;
  `cl/` = `specs/043-content-layouts/`.
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 043, D-239): ...` và
  giữ dòng `Ported from`. Chuỗi giao diện và tài liệu trong app không có chữ Directus.
- Màu, chữ, bóng lấy tên của theme (`brand-*`, `gray-*`, ...); không hex thô (`check-raw-colors`).
- "Bảng dừng" = cột "Dừng và báo khi" của bảng ở `cl/research.md` R9. Điều kiện đúng thì dừng ngay ở task đó, ghi kết
  quả, báo chủ dự án; không làm tiếp task phụ thuộc.
- Script đo của Phase 2 nằm ở thư mục scratchpad của phiên làm việc, không commit. Cái được giữ lại là kết quả ở
  `cl/research.md` (mục mới "Kết quả đo lượt 1": request, dữ liệu mẫu, câu trả lời, thời gian) và các ca test tương ứng.
- "Bảng thay thế" (FR-030) và "chế độ Bảng" của Timeline là một thứ: bảng nhìn thấy được, chuyển bằng nút (research R5).
- Ba layout theo các quy tắc đã có của design-system ở bảng của `cl/research.md` R14 (khung `fill`, `--bo-sticky-top`
  trong drawer, viền lỗi error-600, không nền brand-50 dưới chữ gray-500, ...). Cặp màu mới của một recipe thì thêm dòng
  vào bảng Contrast của `design-system/docs/migration-guide.md`.
- Thứ tự layout trong `BO_LAYOUTS` cố định ba id; layout chưa có thư mục thì chưa tồn tại. Sau lượt 1 app chỉ có Tree,
  sau lượt 2 có thêm Timeline. Test về danh sách layout được nới ở T053 và T073.

---

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu của 043 ở `main` và điều kiện duyệt của lượt 1.

- [x] T001 Kiểm `git status --short`; `git add specs/043-content-layouts docs/speckit/043-content-layouts.md` (chỉ hai
      đường dẫn đó) và commit `docs(043): spec, plan and tasks for three Backoffice content layouts [skip ci]` với
      trailer Co-Authored-By; push khi CI của commit trước trên `main` xanh và không có run đang chạy.
- [x] T002 Cổng lượt 1: các điểm 1, 3–6 và 19–23 của `cl/plan.md` và recipe Q-61 (`cl/contracts/web.md` §6) đã được
      duyệt ngày 2026-12-23 theo đề xuất; điểm 5 đã đổi cùng ngày sau khi đánh giá checklist (một request cho cha và thứ tự, FR-021). Việc còn
      lại của cổng: đọc lại mục "Kết quả duyệt" ở `cl/contracts/web.md` §6 và bảng của `cl/plan.md`, xác nhận không có
      câu trả lời nào đổi sau ngày đó; có thì sửa `cl/research.md`, `cl/contracts/web.md` và các task của Phase 2–6
      trước khi làm tiếp. D-239.1 (điểm 2) duyệt ở T007 sau M1.

---

## Phase 2: Foundational (lượt 1): phép đo M1..M4 và phần chung

**Purpose**: biết kết quả đo trước khi viết layout (FR-051, SC-009); điểm lọc layout theo collection (D-239.2).

**⚠️ CRITICAL**: không story nào bắt đầu trước khi T007 không có điểm dừng.

### Phép đo

- [x] T003 M1 (`cl/research.md` R9): ở cấu hình proxy-directus, đặt preset của user, rồi của role, rồi global của một
      collection thử thành `layout: "bo-tree"` qua API; mở collection ở Directus app bằng `e2e/helpers/directus-app.ts`;
      ghi: vùng nội dung hiện gì, ô Layout hiện gì, đổi về Table được không, lỗi console, preset đọc lại sau khi đổi.
- [x] T004 [P] M2: seed bảng tự tham chiếu 10 triệu dòng (Nguyên tắc X) trên Postgres của môi trường parity
      (`generate_series`), đăng ký thành collection; gửi ba request T1, T2, T3 của `cl/contracts/web.md` §2.1 tới
      Backoffice và Directus, có và không có index trên field cha (030); ghi thời gian, `EXPLAIN ANALYZE`, dạng trả về
      của `aggregate` + `groupBy`. Thêm một role chỉ đọc được một phần item (luật theo item) và ghi: item có cha không
      đọc được hiện ở đâu trong T1, T2 (edge case của `cl/spec.md`).
- [x] T005 [P] M3: test trình duyệt tạm (chromium) dựng apexcharts `rangeBar` qua `web/panels/shared/apex-charts.ts` với
      100, 500, 2000 thanh; ghi thời gian vẽ, `dataPointSelection` có `MouseEvent` (ctrl, meta) không, formatter nhãn
      trục dọc, hai cách vẽ mốc (thanh rộng tối thiểu, `annotations.points`), chiều cao biểu đồ.
- [x] T006 [P] M4: gửi `PATCH /items/:c` và `POST /items/:c` thân mảng có một dòng sai (thiếu field bắt buộc, trùng
      unique, không có quyền) tới Backoffice và Directus của môi trường parity; ghi mã, thân lỗi, và đọc lại database để
      biết cả lô có bị hoàn lại không. Thêm: một flow kiểu action trên `items.update` có chạy cho dòng đứng trước dòng lỗi
      không (chỉ ghi lại). Tree dùng cùng dạng `PATCH` mảng ở lượt 1, nên kết quả này chặn cả Tree.
- [x] T007 Ghi kết quả T003–T006 vào `cl/research.md` (mục "Kết quả đo lượt 1") và so với Bảng dừng. Chạm điều kiện
      dừng: dừng, báo chủ dự án, không làm Phase 3 trở đi. Không chạm: ghi D-239.1 theo M1 vào bảng "Khác biệt so với
      Directus" của `cl/spec.md`; sửa `[Inference]`, `[Unverified]` ở `cl/research.md` R4.1, R5, R6.4, R9 thành kết quả
      đo; điều chỉnh `cl/contracts/web.md` §2.1, §3 nếu dạng trả về khác dự kiến. Viết lại theo số đo các câu của
      `cl/spec.md` còn chữ "(đề xuất)" hoặc nhãn chưa đo: SC-002, SC-009, FR-034, FR-039, mục Assumptions, hai edge case
      của Spreadsheet về lỗi theo dòng (M4) và edge case "item có cha không đọc được" (M2).
- [x] T008 Thêm ba mục `{ id: 'D-239' | 'D-239.1' | 'D-239.2', feature: '043', kind: 'doc', reason }` vào
      `tests/parity/accepted-differences.ts` (FR-055); `pnpm --filter @backoffice/parity-tests exec vitest run
      src/accepted-differences.test.ts` xanh.
- [x] T009 Ghi recipe Q-61 (theo câu trả lời đã duyệt ngày 2026-12-23 ở `cl/contracts/web.md` §6 và các quy tắc ở
      `cl/research.md` R14; tài liệu design-system đã đọc nốt ngày 2026-12-23) vào
      `design-system/docs/component-specs.md` sau Q-60; đọc các dòng R14 ghi "chưa được kiểm lại" trước khi viết; cặp
      màu mới thì thêm dòng vào bảng Contrast của `design-system/docs/migration-guide.md`.

### Tests của phần chung (viết trước, chạy đỏ)

- [x] T010 [P] `lay/index.test.ts`: ca của `cl/contracts/web.md` §1 cho `bo-tree` (`getLayouts()` như trước 043;
      `getLayouts('x')` có thêm; `getLayouts('directus_users')` không; `getLayout('bo-tree')` và
      `getLayout('bo-tree', 'directus_files')` là `undefined`; extension cùng id thua layout nội bộ, research R3).
- [x] T011 [P] `web/components/sidebar/LayoutSidebarDetail.test.ts`: có prop `collection` của người dùng thì có mục mới;
      không có prop thì danh sách như cũ (FR-002, D-239.2). Thêm vào
      `web/modules/content/routes/CollectionRoute.test.ts` ca: trang truyền `collection` cho `getLayout` và cho
      `LayoutSidebarDetail` (test của T017).
- [x] T012 [P] `web/components/drawers/DrawerCollection.test.ts`: collection hệ thống có preset `bo-tree` rơi về bảng;
      collection người dùng nhận layout theo collection (FR-008).
- [x] T013 [P] `web/modules/settings/routes/presets/PresetItemRoute.test.ts` (file mới): preset của collection người
      dùng liệt kê layout mới; preset của `directus_users` không (FR-008). (Làm: ca nằm trong `presets.test.ts` có sẵn,
      không tạo file mới.)
- [x] T014 [P] `web/test-utils/fetch.ts`: API giả trả một dòng mỗi nhóm cho `aggregate` + `groupBy` (dạng đo ở M2),
      kèm ca test trong file test của API giả (research R4.1).

### Implementation của phần chung

- [x] T015 `lay/index.ts`: `BO_LAYOUTS`, `getLayouts(collection?)`, `getLayout(id, collection?)` dùng
      `isSystemCollection` của `web/utils/get-item-route.ts` (research R2); `getInternalLayouts()` không đổi.
- [x] T016 [P] `web/components/sidebar/LayoutSidebarDetail.vue`: prop tùy chọn `collection`, danh sách từ
      `getLayouts(collection)`.
- [x] T017 [P] `web/modules/content/routes/CollectionRoute.vue`: `getLayout(layout, collection)`,
      `useLayout(layout, () => getLayouts(collection))`, truyền `collection` cho `LayoutSidebarDetail`.
- [x] T018 [P] `web/components/drawers/DrawerCollection.vue`: truyền collection cho `getLayout` và `useLayout`.
- [x] T019 [P] `web/modules/settings/routes/presets/PresetItemRoute.vue`: danh sách layout và `getLayout` theo
      collection của preset.
- [x] T020 [P] `apps/web/scripts/check-bundle.mjs`: `BUDGET_043`, `LAZY_BUDGETS_043` và ba marker
      `data-layout="bo-*"` trong `LAZY_ONLY` (research R1, SC-010).
- [x] T021 [P] `e2e/content-layouts-bo.spec.ts`: khung file, `beforeAll` tạo collection thử qua `AdminApi` (các field
      và item của `cl/contracts/tests.md` mục E2E), `afterAll` xóa; khôi phục preset ở `afterEach` như
      `e2e/content-layouts.spec.ts`.

**Checkpoint**: T010–T014 xanh trừ các ca cần layout `bo-tree` (xanh sau T024); năm trang hệ thống không đổi.

---

## Phase 3: User Story 1 - Xem dữ liệu cha con thành cây (Priority: P1, lượt 1) 🎯 MVP

**Goal**: layout Tree hiện item theo cấp, nạp theo cấp, có tùy chọn và trạng thái thiếu field.

**Independent Test**: collection có field cha, sáu item ba cấp: test component khẳng định request cấp gốc, request con
khi mở nút, nút biết có con trước khi mở; không có field cha thì hiện lời báo.

### Tests for User Story 1 (MANDATORY) ⚠️

- [x] T022 [P] [US1] `lay/bo-tree/index.test.ts` (phần đọc): request T1..T5 của `cl/contracts/web.md` §2.1 đúng
      `filter`, `fields` (có `sort_field`), `sort`, `limit`; field cha chọn sẵn khi có một; thứ tự theo FR-015; chế độ phẳng khi có
      `search` hoặc `filterUser` (FR-022); dòng đếm (FR-023); `layout_options` ghi ra; khóa lạ bị bỏ qua; collection có
      hai field cha thì không chọn sẵn và hiện lời báo; field cha đã lưu không còn trong collection thì lời báo của
      FR-006; item có cha không đọc được theo kết quả M2 (FR-012..FR-016, FR-022, FR-023, FR-053).
- [x] T023 [P] [US1] `lay/bo-tree/Tree.browser.test.ts` (phần xem): dựng cây, mở và đóng nút, nút "nạp thêm"
      (focus ở lại nút; lần cuối thì sang item đầu tiên vừa nạp), vùng live và `aria-busy` khi một cấp nạp, lời báo khi
      rỗng, thứ tự focus trong dòng (FR-049a, FR-049b), `BoInfo`
      khi không có field cha (FR-006), lời báo chế độ phẳng, axe sáng và tối, không cuộn ngang ở 768px (FR-049, FR-050,
      SC-007).

### Implementation for User Story 1

- [x] T024 [US1] `lay/bo-tree/types.ts` và `lay/bo-tree/index.ts`: `defineLayout` (`id`, `name`, `icon` theo
      `cl/contracts/web.md` §1), component nạp chậm; tùy chọn theo `data-model.md` §1.1 (`bo-tree.parentField`,
      `bo-tree.template`, `bo-tree.subtitle`, `bo-tree.sortField`, `bo-tree.sortDirection`, `bo-tree.page`,
      `bo-tree.limit`), kiểm kiểu và bỏ khóa lạ; nạp theo cấp 100 item (FR-014); `refresh`; state trang theo
      `data-model.md` §2.
- [x] T025 [US1] `lay/bo-tree/Tree.vue` và `lay/bo-tree/TreeNode.vue`: `BoSortableList` lồng nhau ở chế độ chỉ xem
      (`disabled`), nút mở và đóng có `aria-expanded`, tiêu đề và dòng phụ bằng `RenderTemplate`, bấm dòng qua
      `useLayoutClickHandler`, chế độ phẳng với `BoPagination`, `data-layout="bo-tree"`; theo recipe Q-61. (Làm: ba file
      `Tree.vue`, `TreeLevel.vue`, `TreeRow.vue` thay `TreeNode.vue`; danh sách phẳng dùng chung `TreeRow`.)
- [x] T026 [P] [US1] `lay/bo-tree/TreeOptions.vue`: field cha, hai template, sắp theo, chiều (thứ tự theo Q-61, Q-9).
- [x] T027 [P] [US1] Chuỗi của Tree (phần xem) ở `web/lang/overlay/en-US.ts` và `vi-VN.ts` theo `cl/contracts/web.md`
      §7 (`tree_level_loaded`, `layout-bo-tree`, `tree_parent_field` ... `tree_collapse`).
- [x] T028 [US1] Chạy `pnpm nx run web:test:unit -- layouts/index bo-tree` và `pnpm nx run web:test -- --project
      browser bo-tree`; T010, T022, T023 xanh.

**Checkpoint**: Tree chọn được ở trang Content và hiện đúng cây; chưa kéo thả.

---

## Phase 4: User Story 2 - Sắp xếp lại cây bằng kéo thả hoặc bàn phím (Priority: P1, lượt 1)

**Goal**: chuyển nút sang cha khác, ra gốc, đổi thứ tự anh em, bằng chuột và bằng menu bàn phím; lỗi thì hoàn lại.

**Independent Test**: test trình duyệt kéo một nút sang cha khác và khẳng định request ghi field cha; cùng việc bằng
menu; thả vào con cháu không gửi request.

### Tests for User Story 2 (MANDATORY) ⚠️

- [x] T029 [P] [US2] `lay/bo-tree/index.test.ts` (phần ghi): bảng của `cl/contracts/web.md` §2.2 và §2.3: chuyển cha và
      đổi thứ tự gửi đúng một `PATCH` mảng, chỉ có `P` và `sort_field` (SC-014), không gọi `/utils/sort`; cấp đích chưa
      nạp hết thì chỉ có `P`; lỗi thì cha, vị trí, số con, trạng thái mở của hai cấp trở về và có lời báo (FR-021); thao
      tác thứ hai bị khóa khi request trước chưa xong (FR-021a); "Chuyển vào…" đọc chuỗi cha (T6), từ chối con cháu chưa
      nạp, chuỗi có vòng lặp và chuỗi không đọc được (FR-019); thả vào nút đang đóng thì
      nút đích hiện là có con; xóa một nút có con rồi `refresh` thì cây nạp lại; `isDescendant` chặn trước khi gửi
      (FR-019); không quyền, `readonly`, chế độ phẳng thì không có thao tác (FR-017, FR-018, SC-003).
- [x] T030 [P] [US2] `lay/bo-tree/Tree.browser.test.ts` (phần ghi): kéo thật theo mẫu `drag()` của
      `web/interfaces/list-o2m-tree-view/ListO2MTreeView.browser.test.ts`; thả vào con cháu không gửi request; menu:
      lên, xuống, vào nút đứng trước, "Chuyển vào…" (mở drawer, chọn đích), ra ngoài một cấp, ra gốc, mỗi mục trả focus và có thông báo `aria-live` (FR-020).
- [x] T031 [P] [US2] `web/components/BoSortableList.test.ts`: mục menu thêm; Indent, Outdent có thông báo và trả focus
      khi bật; các ca hiện có không sửa kỳ vọng.

### Implementation for User Story 2

- [x] T032 [US2] `web/components/BoSortableList.vue`: chỗ cho mục menu thêm và thông báo, trả focus cho Indent,
      Outdent, mặc định tắt (research R4.2).
- [x] T033 [US2] `lay/bo-tree/index.ts`: chuyển cha và đổi thứ tự bằng một `PATCH` mảng, chụp và hoàn lại hai cấp, khóa khi
      đang ghi, `isDescendant`, kiểm chuỗi cha của đích, quyền sửa
      field cha theo mẫu `web/composables/use-permissions/collection/lib/is-sort-allowed.ts`, `sortAllowed`
      (research R4.3).
- [x] T034 [US2] `lay/bo-tree/Tree.vue` và `lay/bo-tree/TreeNode.vue`: bật kéo thả (`group`, `tree`, `nested`), vùng
      thả của nút chưa có con, menu của nút có "Chuyển vào…" (`DrawerCollection`, chọn một) và "Chuyển ra gốc".
- [x] T035 [P] [US2] Chuỗi `tree_move_to_root`, `tree_moved_under`, `tree_moved_to_root`, `tree_move_into`,
      `tree_move_into_refused` ở hai file overlay; thêm menu
      của nút Tree vào `web/components/form/ui-invariants.browser.test.ts`. (Làm: bộ quét đó chỉ duyệt field của form,
      nên các phép kiểm của `test-utils/ui-invariants.ts` chạy trên menu ở `Tree.browser.test.ts`.)
- [x] T036 [US2] Chạy lại unit và test trình duyệt của `bo-tree`, `BoSortableList`, `list-o2m-tree-view`,
      `data-model`; T029–T031 xanh, test cũ không sửa kỳ vọng.

**Checkpoint**: US1 và US2 chạy độc lập với hai layout còn lại.

---

## Phase 5: User Story 5 - Preset, bookmark, tìm kiếm, bộ lọc, chọn nhiều (Priority: P2, lượt 1: phần Tree)

**Goal**: Tree dùng preset, bookmark, tìm kiếm, bộ lọc, chọn nhiều, CSV và drawer chọn item như layout bảng.

**Independent Test**: chọn Tree, đổi một tùy chọn, tải lại: preset và layout hiện lại đúng; chọn hai item: thanh thao
tác hàng loạt hiện; drawer chọn item dựng cây ở chế độ chọn.

### Tests for User Story 5 (MANDATORY) ⚠️

- [x] T037 [P] [US5] `lay/bo-tree/index.test.ts` (phần chung): `selection` đổi khi chọn; `selectMode` và `showSelect =
      'one'` theo `cl/contracts/web.md` §5.1; `download` tải các item đang hiện; `refresh` nạp lại các cấp đang mở
      (FR-003, FR-005, FR-008a).
- [x] T038 [P] [US5] `web/components/drawers/DrawerCollection.test.ts`: preset `bo-tree` dựng Tree với `selectMode`,
      không tay kéo, không menu di chuyển; `web/modules/content/routes/CollectionRoute.test.ts`, một bộ ca tham số hóa
      theo id layout (lượt 1 chỉ có `bo-tree`; T053 và T073 thêm id): mở bookmark có layout đó thì layout và tùy chọn
      hiện lại; chọn hai item thì nút xóa, lưu trữ, sửa hàng loạt hiện theo quyền; ô tìm kiếm và mục CSV ẩn theo công
      tắc 022 và quyền 025 như layout bảng (US5 kịch bản 2, 4, 5).

### Implementation for User Story 5

- [x] T039 [US5] `lay/bo-tree/index.ts`, `lay/bo-tree/Tree.vue`: ô chọn của nút, chế độ chọn, `download`; bỏ sót nào
      T037, T038 chỉ ra thì sửa ở đây.
- [x] T040 [US5] `e2e/content-layouts-bo.spec.ts`: ca "Tree `@core`", "Tree kéo thả", "Tree lọc", "Drawer chọn item",
      "Nơi khác" của `cl/contracts/tests.md` (FR-002, FR-003, FR-008, FR-008a, FR-014, FR-017, FR-020, FR-022, SC-001).

---

## Phase 6: User Story 6 - Chạy song song với Directus 11.17.4 (Priority: P2, lượt 1) và đóng lượt 1

**Goal**: hành vi của Directus app với preset có layout mới được khẳng định bằng test; năm layout có sẵn không đổi.

**Independent Test**: ở proxy-directus, preset `bo-tree` mở ở Directus app cho đúng điều M1 đã đo; đổi về Table được.

### Tests for User Story 6 (MANDATORY) ⚠️

- [x] T041 [US6] Ca "Directus app" của `cl/contracts/tests.md` trong `e2e/content-layouts-bo.spec.ts` (chỉ
      proxy-directus, chromium-1280): preset của user, của role, global thành `bo-tree`; khẳng định đúng kết quả T003;
      đổi về Table bằng `layoutOption`; preset đọc lại. Tách file riêng thì thêm tên vào `DIRECTUS_APP_SPECS` của
      `apps/web-e2e/playwright.config.ts` (FR-051, FR-054, SC-009).
- [x] T042 [US6] SC-008: chạy unit và test trình duyệt của `tabular`, `cards`, `calendar`, `kanban`, `map`, `BoTable`,
      `BoSortableList`; `git diff --stat` của các file test đó không có dòng kỳ vọng nào bị sửa; chạy
      `e2e/content-layouts.spec.ts` ở proxy-api (FR-009).

### Đóng lượt 1

- [X] T043 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e` và `eslint apps/web-e2e`;
      unit và test trình duyệt liên quan; `pnpm nx run web:build` và `pnpm nx run web:check-bundle` (`BUDGET_043`,
      marker `bo-tree` chỉ ở chunk nạp chậm; số đo khác 6 KB thì ghi vào `cl/research.md` R1 và báo); E2E
      `content-layouts-bo` ở ba cấu hình theo `cl/quickstart.md` mục 5; rà `design-system/qa/handoff-checklist.md` cho
      Tree. Cập nhật `cl/spec.md` Status và đoạn trạng thái của `docs/speckit/043-content-layouts.md`. `git add` theo
      đường dẫn (không hai file `project.json`); `git diff --cached --name-only -- apps/api directus` rỗng; commit
      `feat(web): Tree layout for Content and the layout list per collection (spec 043, lượt 1)` với trailer
      Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `e2e-web`) xanh, sửa đỏ. `graphify
      update .`.

**Checkpoint lượt 1**: Tree ở `main`, CI xanh; D-239.1 ghi theo số đo.

---

## Phase 7: User Story 3 - Xem item trên trục thời gian (Priority: P2, lượt 2)

**Goal**: layout Timeline vẽ mỗi item một thanh trong khoảng đang xem, có chế độ Bảng cho bàn phím.

**Independent Test**: collection có hai field ngày và item đủ ngày, thiếu ngày kết thúc, thiếu ngày bắt đầu: test
component khẳng định request có lọc khoảng, mốc cho item thiếu ngày kết thúc, dòng báo số item thiếu ngày bắt đầu.

### Cổng lượt 2

- [X] T044 Cổng lượt 2: CI của lượt 1 xanh; M3 không chạm điều kiện dừng. Điểm 7–10 của `cl/plan.md` và Q-62 đã được
      duyệt ngày 2026-12-23 (thanh công cụ trong layout như calendar, vạch "hôm nay" error-500, chế độ Bảng mở item bằng
      dòng bấm được, `bo-timeline.view` có lưu), trừ câu 3 (hình của mốc): hỏi chủ thiết kế câu 3 với kết quả M3, thiếu
      câu trả lời thì dừng. FR-030, FR-031 và US3 kịch bản 7, 8 của `cl/spec.md` đã sửa. Ghi recipe Q-62 vào
      `design-system/docs/component-specs.md`; cặp màu mới thì thêm dòng vào bảng Contrast của
      `design-system/docs/migration-guide.md`.

### Tests for User Story 3 (MANDATORY) ⚠️

- [x] T045 [P] [US3] `lay/bo-timeline/index.test.ts`: request L1..L3 của `cl/contracts/web.md` §3 (`filter` khi chỉ có
      start và khi có end, `sort`, `limit`); `layout_options` sau lùi, tới, hôm nay, đổi mức; mốc cho item không end
      hoặc end trước start (FR-025); field màu không phải `select-color` bị bỏ qua; lời báo vượt giới hạn (FR-028); bảng
      tình huống của §3; field bắt đầu `date` với field kết thúc `dateTime` (FR-033); item dài hơn khoảng đang xem có
      dấu còn tiếp ở hai đầu; không request ghi nào (SC-014) (FR-006, FR-024..FR-033, FR-053, SC-004).
- [x] T046 [P] [US3] `lay/bo-timeline/Timeline.browser.test.ts`: biểu đồ dựng và có `aria-hidden`; bấm thanh mở item
      (theo kết quả M3); chuyển sang Bảng bằng bàn phím, Enter trên dòng mở item (FR-030); cột của field màu khi đã chọn; vùng
      live khi đổi khoảng, `aria-busy`, lời báo khi rỗng (FR-049b); `timeline_narrow_hint` khi vượt 500 (FR-028); thứ tự
      focus (FR-049a); chế độ chọn; axe sáng và
      tối; 768px (FR-029, FR-049, FR-050, SC-007).
- [x] T047 [P] [US3] `lay/bo-timeline/perf.browser.test.ts` (`PERF=1`): 500 thanh vẽ trong ngưỡng của M3 nhân
      `machineFactor()` của `web/test-utils/perf.ts` (FR-028, FR-034).

### Implementation for User Story 3

- [x] T048 [US3] `lay/bo-timeline/types.ts` và `lay/bo-timeline/index.ts`: `defineLayout`; tùy chọn theo `data-model.md`
      §1.2 (`bo-timeline.startDateField`, `bo-timeline.endDateField`, `bo-timeline.template`, `bo-timeline.colorField`,
      `bo-timeline.scale`, `bo-timeline.viewStart`, `bo-timeline.view`; `view` có lưu, Q-62 câu 7 đã duyệt); lọc khoảng
      chép ý từ `lay/calendar/index.ts:101-122` (ghi nguồn); `useItems`; request L3; `refresh`, `download` (research
      R5).
- [x] T049 [US3] `lay/bo-timeline/Timeline.vue` (phần biểu đồ): `loadApexCharts()`, `rangeBar`, `THEME`, màu qua
      `getEventStyling` của `lay/calendar/index.ts`, mốc theo M3, bấm qua `useLayoutClickHandler`, `BoInfo` và
      `BoNotice` của §3, `data-layout="bo-timeline"`; thanh công cụ (lùi, tới, hôm nay, mức thời gian, nhóm segment Biểu
      đồ / Bảng) là một hàng trong layout ngay trên biểu đồ, như calendar (Q-62 câu 1), không ở header trang; vạch "hôm
      nay" error-500 (câu 5); theo recipe Q-62 và layout-patterns §14.
- [x] T050 [US3] `lay/bo-timeline/Timeline.vue` (chế độ Bảng): `BoTable` có cột tiêu đề, bắt đầu, kết thúc, field màu khi đã chọn, mở item bằng
      dòng bấm được của `BoTable` (Q-62 câu 10, đã duyệt), cột chọn ở chế độ chọn (FR-030, `cl/contracts/web.md` §5.1).
- [x] T051 [P] [US3] `lay/bo-timeline/TimelineOptions.vue` và `lay/bo-timeline/TimelineActions.vue`: field bắt đầu,
      kết thúc, template, màu, mức thời gian; lùi, tới, hôm nay, Biểu đồ / Bảng (FR-027).
- [x] T052 [P] [US3] Chuỗi `layout-bo-timeline`, `timeline_*` ở hai file overlay theo `cl/contracts/web.md` §7.
- [x] T053 [US5] Nới test về danh sách layout cho `bo-timeline` (`lay/index.test.ts`,
      `web/components/sidebar/LayoutSidebarDetail.test.ts`); thêm vào `lay/bo-timeline/index.test.ts` các ca chung
      (`selection`, `selectMode`, `showSelect = 'one'`, `download`) và vào
      `web/components/drawers/DrawerCollection.test.ts` ca preset `bo-timeline`; thêm `bo-timeline` vào bộ ca tham số
      hóa của T038 ở `web/modules/content/routes/CollectionRoute.test.ts`; sửa `lay/bo-timeline/` cho xanh.
- [x] T054 [US3] Ca "Timeline `@core`" trong `e2e/content-layouts-bo.spec.ts` (FR-024..FR-030).

### Đóng lượt 2

- [X] T055 (CI 51418568949 xanh) Đóng lượt 2: lint, typecheck, unit, test trình duyệt (kể cả `PERF=1` của `bo-timeline/perf`), build và kiểm
      bundle (marker `bo-timeline` và `apexcharts-canvas` chỉ ở chunk nạp chậm), E2E `content-layouts-bo` ở ba cấu hình;
      chạy lại phần kiểm SC-008 của T042; rà `design-system/qa/handoff-checklist.md` cho Timeline; cập nhật Status và
      đoạn trạng thái như T043; commit `feat(web): Timeline layout for Content (spec 043, lượt 2)` với trailer
      Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI xanh, sửa đỏ. `graphify update .`.

**Checkpoint lượt 2**: Tree và Timeline ở `main`, CI xanh.

---

## Phase 8: User Story 4 - Sửa nhanh nhiều ô ngay trên lưới (Priority: P2, lượt 3)

**Goal**: layout Spreadsheet: sửa ô tại chỗ, thêm dòng ở cuối lưới, một nút Lưu, lỗi về ô, hỏi lại khi còn thay đổi.

**Independent Test**: collection có field chuỗi, số, boolean, ngày giờ, field có lựa chọn và một field quan hệ: sửa
hai ô ở hai dòng rồi Lưu gửi một `PATCH` mảng chỉ có field đã đổi; ô quan hệ không sửa được.

### Cổng lượt 3

- [X] T056 Cổng lượt 3: CI của lượt 2 xanh; M4 không chạm điều kiện dừng. Điểm 11–18 của `cl/plan.md` và Q-63 đã được
      duyệt ngày 2026-12-23 theo đề xuất (thanh Lưu, Hủy dính phía trên lưới); US4 kịch bản 5, 6, 9, FR-039, FR-041,
      FR-043 và FR-044a..FR-044c của `cl/spec.md` đã sửa. Việc còn lại của cổng: xác nhận không có câu trả lời nào đổi
      sau ngày đó. Ghi recipe Q-63 vào `design-system/docs/component-specs.md`; cặp màu mới thì thêm dòng vào bảng
      Contrast của `design-system/docs/migration-guide.md`.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T057 [P] [US4] `web/components/BoTable.browser.test.ts` và `web/components/BoTable.test.ts`: chế độ lưới có
      `role="grid"`, một ô `tabindex="0"`; tắt chế độ lưới thì DOM như trước; ca hiện có không sửa kỳ vọng
      (research R6.2, SC-008).
- [X] T058 [P] [US4] `lay/bo-spreadsheet/editable.test.ts`: từng dòng của bảng ở `cl/research.md` R6.3 (interface có
      trong registry); từng loại field của FR-037 không sửa được (FR-036, FR-037).
- [X] T059 [P] [US4] `lay/bo-spreadsheet/index.test.ts`: request đọc bằng request của layout bảng; `layout_options`,
      `layout_query` ghi dưới `bo-spreadsheet` (`data-model.md` §1.3); bốn bước Lưu của `cl/contracts/web.md` §4 (`POST`
      mảng rồi `PATCH` mảng, chỉ field đã đổi; `POST` lỗi thì không `PATCH`); lỗi về ô theo `cl/research.md` R6.5;
      chuyển trạng thái của `data-model.md` §2; Hủy không gửi gì; `refresh()` giữ `edits`; giá trị về gốc thì hết thay
      đổi; dòng mới chỉ có ô trống không tính là thay đổi; người có quyền tạo mà không có quyền sửa: có dòng trống, ô
      của item đã có không sửa được; đang lưu thì khóa (FR-039a); không có trả lời thì giữ thay đổi và chỉ Lưu lại được sau
      khi nạp lại (FR-039b); so sánh theo kiểu của field, chuỗi rỗng khác null (FR-040); tạo xong mà sửa bị từ chối:
      `created` rỗng, `edits` còn, lần Lưu sau không tạo lại; dòng có thay đổi không còn trên trang vẫn hiện (FR-045);
      đổi độ rộng cột ghi preset mà không mất thay đổi; bỏ cột đang có thay đổi thì hỏi (FR-042) (FR-035, FR-038..FR-041, FR-044..FR-045, FR-053, SC-006).
- [X] T060 [P] [US4] `lay/bo-spreadsheet/Spreadsheet.browser.test.ts`: phím theo `cl/research.md` R6.7 (mũi tên, Home,
      End, Enter, F2, Esc, Tab; lưới là một điểm dừng Tab; Ctrl/Cmd + A theo Q-63 câu 9; ô không sửa được, ô boolean, Esc khi bộ chọn đang mở, FR-043);
      focus sau Lưu, sau lỗi, sau hộp hỏi (FR-049a); nút tới ô lỗi đầu tiên (FR-041); tên ô, tên dòng mới,
      `aria-readonly` (FR-049b); chữ giải thích trên thanh Lưu (FR-042a); từng interface của R6.3 sửa
      được trong ô; dấu ô đã đổi; dòng trống thêm dòng mới, bỏ được từng dòng (FR-044a); lỗi field bắt buộc ở dòng
      (FR-044b); hộp hỏi khi đổi trang, sắp xếp; axe sáng và tối; 768px (FR-036, FR-038, FR-042..FR-044b, FR-049,
      FR-050, SC-007).
- [X] T061 [P] [US4] `lay/bo-spreadsheet/perf.browser.test.ts` (`PERF=1`): 1000 dòng × 10 cột trong ngưỡng của
      `lay/tabular/perf.browser.test.ts`; 10 lần cuộn không đổi DOM của `tbody` (FR-035).
- [X] T062 [P] [US4] `web/modules/content/routes/CollectionRoute.test.ts`: `hasEdits` tắt ba nút hàng loạt, import và
      chạy flow bằng tay kèm lời giải thích (FR-042a); `confirmDiscard` được gọi trước khi đổi tìm kiếm, bộ lọc, layout, xóa bộ lọc, đặt lại
      preset (FR-042); layout không có hai khóa đó thì như cũ.
- [X] T063 [P] [US4] `web/composables/use-edits-guard.test.ts`: tùy chọn mới chặn đường dẫn con; không có tùy chọn thì
      như cũ (FR-042).

### Implementation for User Story 4

- [X] T064 [US4] `web/components/BoTable.vue`: chế độ lưới, mặc định tắt (research R6.2).
- [X] T065 [US4] Thử cách bọc `lay/tabular/Tabular.vue` bằng một slot ô (research R6.2): chỉ giữ khi mọi test hiện có
      của `lay/tabular/` xanh mà không sửa kỳ vọng; không thì hoàn lại `Tabular.vue` và dùng `BoTable` trực tiếp. Ghi
      cách đã chọn vào `cl/research.md` R6.2.
- [X] T066 [P] [US4] `lay/bo-spreadsheet/editable.ts`: bảng interface và kiểu, luật loại trừ (research R6.3).
- [X] T067 [US4] `lay/bo-spreadsheet/index.ts`: `defineLayout`; gọi `setup` của `lay/tabular/index.ts` dưới khóa preset
      của mình (`bo-spreadsheet.widths`, `bo-spreadsheet.align`, `bo-spreadsheet.spacing`, `bo-spreadsheet.fields`,
      `bo-spreadsheet.sort`, `bo-spreadsheet.page`, `bo-spreadsheet.limit` theo `data-model.md` §1.3); `edits`,
      `created`, `errors`, `saving`, `hasEdits`, `save`, `discardEdits`, `confirmDiscard` theo `data-model.md` §2 và
      `cl/contracts/web.md` §4, §5.2; kiểm ở client bằng `validateItem`; ánh xạ lỗi R6.5; xóa bộ nhớ đếm sau Lưu.
- [X] T068 [P] [US4] `lay/bo-spreadsheet/use-grid-keys.ts`: phím của lưới (research R6.7).
- [X] T069 [US4] `lay/bo-spreadsheet/Spreadsheet.vue`: lưới, ô sửa bằng `FormFieldInterface` có `FORM_FIELD_A11Y`,
      dấu ô đã đổi và ô lỗi, thanh Lưu và Hủy với số thay đổi và chữ giải thích (FR-042a), nút tới ô lỗi đầu tiên, tắt
      sắp xếp tay bằng kéo dòng khi còn thay đổi, dòng trống và dòng mới, nút mở item ở cột cuối, hộp hỏi
      (`BoDialog`), toast số item đã tạo (FR-044c), chế độ chọn không có ô sửa (FR-008a),
      `data-layout="bo-spreadsheet"`; theo recipe Q-63.
- [X] T070 [P] [US4] `web/composables/use-edits-guard.ts`: tùy chọn chặn đường dẫn con, mặc định tắt; kiểm
      `beforeunload` của `web/composables/use-navigation-guard.ts` (research R6.6); hỏng thì dừng và báo chủ dự án,
      không sửa file đó trong 043 (điểm 23 của `cl/plan.md`).
- [X] T071 [US4] `web/modules/content/routes/CollectionRoute.vue`: `useEditsGuard` với `hasEdits` của layout và
      `compareQuery` của bookmark, archive; gọi `confirmDiscard` trước khi áp tìm kiếm, bộ lọc, layout, xóa bộ lọc, đặt
      lại preset; tắt ba nút hàng loạt, import và chạy flow bằng tay khi `hasEdits` (FR-042, FR-042a).
- [X] T072 [P] [US4] Chuỗi `layout-bo-spreadsheet`, `spreadsheet_*` ở hai file overlay theo `cl/contracts/web.md` §7;
      thêm ô sửa `select-dropdown`, `datetime` trong lưới và hộp hỏi vào
      `web/components/form/ui-invariants.browser.test.ts`.
- [X] T073 [US5] Nới test về danh sách layout cho `bo-spreadsheet` (`lay/index.test.ts`,
      `web/components/sidebar/LayoutSidebarDetail.test.ts`, `PresetItemRoute.test.ts`: đủ tám layout, US5 kịch bản 1);
      thêm vào `web/components/drawers/DrawerCollection.test.ts` ca preset `bo-spreadsheet` (không ô sửa, không dòng
      trống, không hộp hỏi); thêm `bo-spreadsheet` vào bộ ca tham số hóa của T038; sửa `lay/bo-spreadsheet/` cho xanh.
- [X] T074 [US4] Ca "Spreadsheet `@core`", "Spreadsheet lỗi", "Spreadsheet hỏi lại" trong
      `e2e/content-layouts-bo.spec.ts` (FR-038..FR-044c, SC-005, SC-006, SC-013).

**Checkpoint**: ba layout chạy; mọi story kiểm được độc lập.

---

## Phase 9: Polish + đóng lượt 3

- [X] T075 [P] Thêm ba mục Tree, Timeline, Spreadsheet vào `web/docs/content/guides/content.md` và
      `web/docs/content/en/guides/content.md` (FR-047): điều kiện dữ liệu, cách dùng, giới hạn G-1..G-7,
      Tree lưu ngay còn Spreadsheet chờ nút Lưu; không chữ
      Directus; `web/docs/content.test.ts` xanh.
- [X] T076 Thêm ba ảnh vào `e2e/docs-shots/content.shots.ts` và chạy `pnpm --filter @backoffice/web-e2e docs:shots`
      cho tiếng Việt, rồi với `DOCS_LANG=en`; ảnh ở `web/docs/content/images` và `web/docs/content/images/en`; đặt lại
      ngôn ngữ của admin về `en-US` sau khi chạy (SC-011).
- [X] T077 [P] Rà spec và tài liệu cũ (BẮT BUỘC): tìm trong `specs/`, `docs/speckit/`, `SPECKIT-GUIDE.md`,
      `deploy/README.md`, `tests/parity/README.md`, `design-system/docs/` và `apps/web/src/docs` các câu về danh sách
      layout của Content ("năm layout"), `getLayouts`, `LayoutSidebarDetail`, `DrawerCollection` theo layout của preset
      (D-58), `BoTable`, `BoSortableList`, `useEditsGuard`, ngân sách bundle; chỗ không còn đúng thì thêm ghi chú
      `(043: ...)` cạnh câu đó (dự kiến `specs/014-content-module/spec.md`, component-specs Table và SortableList);
      không có gì cần ghi chú thì ghi kết quả đó vào `cl/research.md`.
- [X] T078 [P] Cập nhật trạng thái 043: `docs/speckit/043-content-layouts.md`, dòng 043 ở `SPECKIT-GUIDE.md` mục 5 và
      6, mục 043 ở "Active Technologies" và "Recent Changes" của `CLAUDE.md`, `cl/spec.md` Status.
- [X] T079 Chạy phần kiểm tay của `cl/quickstart.md` mục 6 và 7 (mười sáu bước, kể cả bước bấm giờ của SC-001, SC-005,
      SC-013, và bước Directus app; chế độ tối, 768px, tiếng Việt); ghi kết quả vào `cl/research.md`. Bước nào không
      chạy được thì ghi rõ là chưa chạy.
- [X] T080 (CI 51418568949 xanh) Đóng lượt 3: lint, typecheck (`web`, `apps/web-e2e`); toàn bộ unit và test trình duyệt của web, kể cả
      `PERF=1` của `bo-spreadsheet/perf`; coverage web từ 60%; build và kiểm bundle (ba marker chỉ ở chunk nạp chậm,
      SC-010); E2E `content-layouts-bo` và `content-layouts` ở ba cấu hình (SC-012); rà
      `design-system/qa/handoff-checklist.md` cho Spreadsheet; bảng SC-001..SC-014 với bằng chứng ở `cl/research.md`.
      `git add` theo đường dẫn (không hai file `project.json`); `git diff --cached --name-only -- apps/api directus`
      rỗng; commit `feat(web): Spreadsheet layout for Content and the 043 docs (spec 043, lượt 3)` với trailer
      Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `e2e-web`) xanh, sửa đỏ.
      `graphify update .`.
- [X] T081 Đổi của chủ dự án sau khi viết xong (2026-12-24, FR-044, recipe Q-63 câu 4): dòng trống của Spreadsheet có khung
      chờ nhập ở từng cột (mẫu B); lưới nhận cú bấm ở `mousedown`; bấm ra ngoài ô đóng ô nhập. Test ở
      `web/layouts/bo-spreadsheet/Spreadsheet.browser.test.ts` và `e2e/content-layouts-bo.spec.ts`; `cl/research.md`,
      `contracts/tests.md`, hướng dẫn hai ngôn ngữ, ảnh `content-5.png`.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 (lượt 1) → Phase 7 (lượt 2) → Phase 8 → Phase 9 (lượt 3).
- T007 chặn mọi phase sau nó. T002, T044, T056 là cổng duyệt của từng lượt.
- Phase 7 không phụ thuộc code của Phase 3–5 ngoài phần chung của Phase 2; Phase 8 cũng vậy. Thứ tự lượt là thứ tự
  commit do chủ dự án chốt, không phải phụ thuộc kỹ thuật.

### User story

- US1 (P1): sau Phase 2. US2 (P1): sau US1 (cùng `lay/bo-tree/`).
- US5 (P2): phần của mỗi layout đi sau layout đó (T037–T040 sau US2; T053 sau US3; T073 sau US4).
- US6 (P2): T041 sau T003 (kết quả M1) và T024; T042 chạy lại ở mỗi lần đóng lượt.
- US3 (P2), US4 (P2): độc lập với nhau và với US1, US2.

### Trong một story

- Test viết trước và chạy đỏ; `types.ts` và `index.ts` trước component; component trước E2E.
- `index.test.ts` của một layout được ba nhóm task cùng sửa (đọc, ghi, chung): làm lần lượt, không song song.

### Parallel Opportunities

- Phase 2: T004, T005, T006 song song (T003 cần môi trường proxy-directus); T010–T014 song song; T016–T021 song song
  sau T015.
- Mỗi story: các task test có [P] song song; options, chuỗi song song với component.
- Lượt 3: T057–T063 song song; T066, T068, T070, T072 song song.

---

## Parallel Example: User Story 1

```bash
# Hai test của US1 cùng lúc:
Task: "lay/bo-tree/index.test.ts (phần đọc): request T1..T5, field cha chọn sẵn, chế độ phẳng, layout_options"
Task: "lay/bo-tree/Tree.browser.test.ts (phần xem): dựng cây, mở nút, nạp thêm, BoInfo, axe, 768px"

# Sau T024, cùng lúc với T025:
Task: "lay/bo-tree/TreeOptions.vue"
Task: "Chuỗi của Tree ở web/lang/overlay/en-US.ts và vi-VN.ts"
```

---

## Implementation Strategy

### MVP (lượt 1, tới Phase 3)

1. Phase 1 và 2: duyệt, đo, phần chung. Dừng ở T007 nếu có điểm dừng.
2. Phase 3 (US1): Tree chỉ xem. Kiểm độc lập ở checkpoint của Phase 3.

### Tăng dần

1. Phase 4 (US2): kéo thả và menu. Phase 5, 6: phần chung của Tree, Directus app, đóng lượt 1.
2. Lượt 2: Timeline. Lượt 3: Spreadsheet, docs, đóng feature.
3. Mỗi lượt là một commit lên `main` sau khi CI của commit trước xanh; layout chưa làm thì chưa có trong app.

---

## Độ phủ yêu cầu

| Yêu cầu | Task |
|---|---|
| FR-001..FR-004, FR-010, FR-011 | T010, T015, T020, T024, T048, T067 |
| FR-005, FR-008, FR-008a | T011–T013, T016–T019, T037–T040, T053, T073 |
| FR-006, FR-007 | T023, T045, T040, T054, T074 |
| FR-009 | T042 |
| FR-012..FR-016, FR-022, FR-023 | T022–T026 |
| FR-017..FR-021a | T029–T034 |
| FR-024..FR-034 | T005, T045–T051 |
| FR-035..FR-041 (kể cả FR-039a, FR-039b) | T057–T060, T064–T067, T069 |
| FR-042, FR-042a | T060, T062, T063, T070, T071 |
| FR-043..FR-045 | T059, T060, T067–T069 |
| FR-046 | T027, T035, T052, T072 |
| FR-047 | T075, T076 |
| FR-048 | T002, T009, T044, T056 |
| FR-049, FR-049a, FR-049b, FR-050 | T023, T030, T046, T060, T035, T072 |
| FR-049c | ngoại lệ đã duyệt, không có task |
| SC-014 | T029, T045, T059 |
| FR-051, FR-052, FR-054 | T003, T007, T041 |
| FR-053 | T022, T029, T045, T059 |
| FR-055 | T008 |
| SC-002 | T004 |
| SC-008, SC-010, SC-012 | T042, T020, T043, T055, T080 |
| SC-001, SC-005, SC-013 (bấm giờ) | T079 |
| Edge Cases của spec | T004, T007, T022, T029, T045, T059 |
| US5 kịch bản 2, 4, 5 cho từng layout | T038, T053, T073 |

---

## Notes

- Task có nhãn [P]: khác file, không phụ thuộc task chưa xong.
- Chạy test đỏ trước khi viết code.
- Dừng ở mọi checkpoint để kiểm story độc lập.
- Kết quả đo khác dự kiến, hoặc một kỳ vọng của test cũ phải sửa: dừng và báo, không tự chọn.
