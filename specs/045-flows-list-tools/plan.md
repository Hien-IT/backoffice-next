# Implementation Plan: Danh sách Flows: nhân bản, tìm kiếm và bộ lọc, tên dịch được (`$t:`)

**Branch**: `045-flows-list-tools` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools`) | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/045-flows-list-tools/spec.md`

## Summary

Trang Settings > Flows có thêm mục nhân bản ở menu dòng, ô tìm kiếm và bộ lọc theo field. Tên flow dạng `$t:<khóa>` hiện bằng
bản dịch ở mọi nơi, và ô tên trong drawer cho chọn hoặc tạo khóa dịch. Chỉ sửa `apps/web`; API, DB, dependency và biến môi
trường không đổi.

Cách làm:

- **Nhân bản**: đọc lại flow gốc, rồi một `POST /flows` có cả thao tác. API chạy request đó trong một transaction, nên không
  có flow dở và không cần bước dọn. Đã đo ở cả hai API.
- **Bộ lọc**: dùng giao diện bộ lọc có sẵn, kiểm điều kiện bằng một hàm nhỏ viết riêng. Hàm kiểm có sẵn (cách của Directus 12)
  cho kết quả sai với giá trị trống: lọc "mô tả trống" trả 1 flow thay vì 4.
- **Dịch tên**: một hàm `flowName`, gọi ở bảy file.

### Các quyết định kỹ thuật

| # | Câu hỏi của khối lệnh | Quyết định | Chi tiết |
|---|------------------------|------------|----------|
| 1 | Cách nhân bản | Một request ghi, con trước cha sau, id thao tác do trang sinh | R1, [contracts/duplicate.md](./contracts/duplicate.md) |
| 2 | Trường được sao chép | Danh sách cố định: sáu trường của flow, sáu trường của thao tác, ba loại nối. Đọc lại với `_limit: -1` vì API cắt ở 100 thao tác | R2 |
| 3 | Quyền | `useCollectionPermissions` của hai bảng | R3 |
| 4 | Tìm kiếm | Hàm thuần dùng lại `fold` của trang tài liệu, chuyển sang `utils/fold.ts` | R4 |
| 5 | Bộ lọc | `utils/filter-items.ts` tự viết; hai prop tùy chọn `fieldFilter`, `fieldChoices` đi qua bốn component; bộ lọc ở nơi khác không đổi | R5, R6 |
| 6 | Dịch tên | `utils/flow-name.ts`; không dùng hàm `translate(chuỗi)` vì nó không nhận dấu gạch dưới | R7 |
| 7 | Ô tên trong drawer | Component nhỏ bọc `InputTranslatedString` để có nhãn; điều kiện khóa tab giữ nguyên | R8 |
| 8 | Tên điền sẵn | Tên hiển thị kèm " (copy)" | web.md §3 |
| 9 | Chuỗi | Bốn khóa overlay mới, một chuỗi vi-VN còn thiếu | web.md §6 |
| 10 | Chủ thiết kế | Bảy câu Q-66: duyệt theo đề xuất 2026-12-30 | web.md §7 |
| 11 | Số đo | Đã đo đủ (a) đến (e) của FR-047 ở bước plan | R1, R2, R5, R10 |
| 12 | Test | Unit, component, trình duyệt, E2E ba cấu hình; không có test đối chiếu API mới | [contracts/tests.md](./contracts/tests.md) |
| 13 | Tài liệu | Ba mục trong `guides/flows.md` vi và en, một ảnh mới `flows-2` | R13 |
| 14 | Số lượt | Hai (tài liệu 045 đề xuất một); duyệt 2026-12-30 | mục "Hai lượt" |

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict, Node.js 22 LTS, ESM, pnpm 10.27, Nx 23, Vite.

**Primary Dependencies**: có sẵn, không thêm: Vue 3.5, Pinia, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3, vue-i18n 11.4.19,
`@directus/sdk` 21.3.0, `@directus/utils` 13.4.1, lodash-es.

**Storage**: `directus_flows`, `directus_operations`, `directus_translations` qua route có sẵn. Không bảng, cột, migration.

**Testing**: Vitest 3.2.4 (unit, browser), Playwright 1.64.0 ở ba cấu hình.

**Target Platform**: Chrome, Edge, Firefox, Safari, từ 360 px, chuột và cảm ứng.

**Project Type**: FE (`apps/web`), test (`apps/web-e2e`), một file danh sách ở `tests/parity`.

**Performance Goals**: 200 flow, kết quả tìm và lọc trong 0,2 giây (SC-005; hàm lọc đo được 0,27 ms). Nhân bản flow 50 thao tác:
đo được dưới 0,3 giây ở phía API.

**Constraints**: không request nào khi mở trang, tìm hay lọc; body ghi của các việc có sẵn không đổi; bộ lọc ở nơi khác không
đổi; Directus app dùng được dữ liệu ghi ra.

**Scale/Scope**: khoảng 5 file mới và 15 file sửa ở `apps/web/src` (chưa kể test, chuỗi, tài liệu); 1 file test trình duyệt mới;
3 file E2E sửa.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitution v3.6.1.

- [x] I. PASS: không file nào trong `directus/` đổi. File port giữ dòng `Ported from DR:`; chỗ sửa ghi `Backoffice (spec 045,
  D-251)`, chỗ chép ghi thêm `from DR 12 PR <số>` (chủ dự án cho phép 2026-12-30).
- [x] II. PASS: không DDL, migration. Flow nhân bản là dòng thường tạo qua API; đã đo Directus app mở và chạy được. Id thao tác
  là UUID v4 như collection hệ thống. Tên `$t:<khóa>` là chuỗi mà `directus_flows.name` vốn nhận.
- [x] III. PASS: không endpoint nào đổi. Khác biệt chỉ ở giao diện: D-251, D-251.1, D-251.2, chủ dự án duyệt
  2026-12-30.
- [x] IV. PASS: bản sao luôn tắt nên không chạy hai lần; API tự nạp lại flow qua bus như mọi lần ghi.
- [x] V. PASS: không endpoint thêm hoặc sửa nên không có test đối chiếu API mới (lý do ghi ở contracts/tests.md). Kết quả của
  bộ lọc được so với API ở E2E.
- [x] VI. PASS: Vue 3 Composition API; route và luồng màn hình của trang Flows giữ nguyên; hai ngôn ngữ; từ 360 px.
- [x] VII. PASS: không ảnh hưởng triển khai.
- [x] VIII. PASS: không biến môi trường mới.
- [x] IX. PASS: chuỗi mới không có chữ "Directus"; comment dùng "DR"; tài liệu qua `check-brand`.
- [x] X. PASS: mỗi thay đổi có test; khác biệt ghi trong spec.
- [x] XI. PASS: không chạm mục ngoài phạm vi.
- [x] XII. PASS: đã đọc `design-system/README.md`, `docs/component-specs.md` (Q-2, Q-7, Q-27, Q-33),
  `docs/layout-patterns.md`, `qa/handoff-checklist.md`. Không màu, kích thước hay component nền mới. Bảy câu Q-66 được chủ
  thiết kế duyệt ngày 2026-12-30.

**Kiểm lại sau Phase 1**: không đổi. Sáu chỗ sửa spec theo số đo (cuối research.md) đã áp vào spec cùng ngày.

## Project Structure

### Documentation (this feature)

```text
specs/045-flows-list-tools/
├── spec.md
├── plan.md              # file này
├── research.md          # R1–R13, số đo ngày 2026-12-30
├── quickstart.md
├── contracts/
│   ├── duplicate.md     # request và body của nhân bản
│   ├── web.md           # trang, bộ lọc, tên flow, chuỗi, Q-66
│   └── tests.md
├── checklists/requirements.md
└── tasks.md             # /speckit.tasks tạo
```

Không có `data-model.md`: không entity, bảng hay cột mới.

### Source Code (repository root)

```text
apps/web/src/
├── utils/
│   ├── flow-name.ts (mới)                                   # R7
│   ├── fold.ts (mới, chuyển từ docs/search.ts)              # R4
│   └── filter-items.ts (mới)                                # R5
├── modules/settings/routes/flows/
│   ├── use-duplicate.ts (mới)                               # R1, R2
│   ├── search-flows.ts (mới)                                # R4
│   ├── FlowsOverviewRoute.vue                               # menu, hộp thoại, tìm, lọc, chọn dòng
│   ├── FlowDrawer.vue, components/FlowNameInput.vue (mới)   # R8
│   ├── FlowRoute.vue, OperationDetail.vue
│   └── components/CopyToDialog.vue
├── composables/use-run-manual-flow.ts
├── interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue
├── interfaces/_system/system-filter/{SystemFilter,Nodes,InputGroup}.vue     # hai prop tùy chọn (R6)
├── components/SearchInput.vue                                                # như trên
├── operations/trigger/index.ts
├── docs/search.ts, modules/docs/components/DocsNavigation.vue                # import fold
├── lang/overlay/{en-US,vi-VN}.ts, lang/supplement/vi-VN.ts
├── docs/content/guides/flows.md, docs/content/en/guides/flows.md, ảnh flows-2
└── test-utils/fetch.ts                                                       # GET /flows/<id> (#267)
apps/web-e2e/src/
├── settings-flows-overview.spec.ts, settings-flows-cross-use.spec.ts, responsive.spec.ts
├── helpers/allowed-paths.ts
└── docs-shots/flows.shots.ts, docs-shots/seed.ts
tests/parity/accepted-differences.ts                                          # D-251..D-251.2, loại doc
tests/fixtures/flow-filter/cases.json (mới)                                   # bảng ca lọc, unit và E2E dùng chung
design-system/docs/component-specs.md                                         # Q-66, theo hai lượt
CLAUDE.md, SPECKIT-GUIDE.md, ghi chú "(045: ...)" ở specs/017 và Q-33
```

Không chạm: `apps/api`, `libs`, canvas của flow, `use-flow-editor.ts`, `stores/flows.ts`, `InputTranslatedString.vue`.

**Structure Decision**: không project Nx mới. Hàm thuần nằm trong `utils/`; phần riêng của trang nằm cạnh trang, như
`routes/policies/use-duplicate.ts`.

## Hai lượt

| Lượt | Nội dung | Điều kiện bắt đầu | Kết thúc khi |
|------|----------|-------------------|--------------|
| 1. Tên và nhân bản (US1, US3, US4, US5) | `flowName` ở mọi nơi của FR-027; ô tên trong drawer; nhân bản; `accepted-differences.ts`; phần menu, hộp thoại, ô tên của Q-66 vào design-system; unit, trình duyệt, E2E 1, 4, 5, 6, 7 | D-251 đến D-251.2 và Q-66 được duyệt (xong 2026-12-30) | CI xanh ở ba cấu hình |
| 2. Tìm kiếm, bộ lọc và đóng feature (US2) | `fold`, `searchFlows`, `filterItems`, hai prop của bộ lọc; trạng thái rỗng, chọn dòng; E2E 2, 3; tài liệu và ảnh; phần còn lại của Q-66 vào design-system; rà spec cũ; CLAUDE.md, SPECKIT-GUIDE.md | Lượt 1 xanh | CI và test tài liệu xanh; spec đóng |

Tách hai lượt vì clarify thêm bộ lọc đầy đủ. Lượt 2 sửa bốn component bộ lọc dùng chung cả app; để riêng thì khi CI đỏ biết
ngay do phần nào. Tìm kiếm cần tên hiển thị của lượt 1.

## Rủi ro

| Rủi ro | Cách giữ |
|--------|----------|
| Flow lớn bị cắt khi đọc lại, bản sao thiếu thao tác mà không ai biết | `_limit: -1`, và báo lỗi khi một nối trỏ tới thao tác không có trong câu trả lời |
| Hàm lọc riêng lệch với API về sau, ví dụ thêm toán tử mới | Unit test so danh sách toán tử của giao diện với bảng của hàm; E2E so kết quả với API |
| Sửa component bộ lọc dùng chung làm hỏng Content, quyền, Insights | Chỉ thêm prop tùy chọn; test cũ không sửa; chạy lại `content-filter-*` |
| Còn sót nơi in tên flow chưa dịch | Bảng FR-027 dựng từ tìm kiếm trong code; T022 tìm lại trong code; E2E kiểm danh sách, trang flow, nút flow tay và lời báo; unit kiểm các nơi còn lại |
| Ô tên mới làm chunk của drawer flow lớn lên | `check-bundle.mjs`. [Inference] `DrawerItem` đã nằm trong chunk dùng chung của form |
| E2E đổi ngôn ngữ của admin dùng chung | Trả lại `en-US` trong `finally`, như E2E của D-242 |

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm. D-251 đến D-251.2 là khác biệt ghi trong spec theo Nguyên tắc X, chủ dự án duyệt
2026-12-30.
