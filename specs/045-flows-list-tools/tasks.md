---

description: "Danh sách task cho feature 045: danh sách Flows (nhân bản, tìm kiếm và bộ lọc, tên dịch được)"
---

# Tasks: Danh sách Flows: nhân bản, tìm kiếm và bộ lọc, tên dịch được (`$t:`)

**Input**: Tài liệu thiết kế trong `/specs/045-flows-list-tools/`

**Prerequisites**: `plan.md`, `spec.md` (D-251, D-251.1, D-251.2 duyệt 2026-12-30), `research.md` (R1–R13),
`contracts/` (`duplicate.md`, `web.md`, `tests.md`; Q-66 duyệt 2026-12-30), `quickstart.md`. Không có `data-model.md`:
không entity mới.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI). Test viết trước, chạy đỏ, rồi mới viết code. Không endpoint nào thêm hoặc đổi
nên không có test đối chiếu API mới (`contracts/tests.md`, mục "Không có"); kết quả bộ lọc được so với API ở E2E.

**Organization**: Task nhóm theo user story, xếp theo hai lượt của `plan.md`.

- **Lượt 1 (tên và nhân bản)**: Phase 1 đến Phase 7: US1, US3, US4, US5.
- **Lượt 2 (tìm kiếm, bộ lọc, đóng feature)**: Phase 8 đến Phase 10: US2.

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`. **[P]**: làm song song được. **[US#]**: user story.
- Viết tắt: `S/` = `specs/045-flows-list-tools/`; `web/` = `apps/web/src/`; `flows/` =
  `apps/web/src/modules/settings/routes/flows/`; `sf/` = `apps/web/src/interfaces/_system/system-filter/`; `e2e/` =
  `apps/web-e2e/src/`.
- **Code của Directus 12**: theo bảng ở `S/research.md` R12 (chép, sửa hay tự viết). Diff tải về thư mục tạm ngoài repo:
  `gh pr diff 28206 --repo directus/directus`, `gh pr diff 27472 --repo directus/directus`. Chỗ chép ghi
  `Backoffice (spec 045, D-251): from DR 12 PR <số>`; chỗ sửa khác ghi `Backoffice (spec 045, D-251)`. Giữ dòng
  `Ported from DR:`. Không sửa file dưới `directus/`.
- **Dừng và báo chủ dự án** khi một kết quả khác `S/research.md` hoặc spec, hoặc phát sinh khác biệt mới với Directus.
  Không tự nới test, không tự thêm mã D.
- **Không chạm**: `apps/api`, `libs`, `web/stores/flows.ts`, `flows/use-flow-editor.ts`, `InputTranslatedString.vue`.
- Checkout dùng chung với phiên khác: `git add` theo đường dẫn, không `git add -A`, không `stash`, `reset`, `checkout
  --`. Không stage `apps/api/project.json`, `apps/web/project.json`. Xem `git diff` của `CLAUDE.md`,
  `SPECKIT-GUIDE.md`, `docs/speckit/045-*.md` trước khi stage; không stage `docs/speckit/046-*.md`, `specs/044-*`: thay
  đổi của phiên khác.
- Lệnh: `pnpm --filter @backoffice/web exec vitest run --project unit <file>` (hoặc `--project browser`); E2E: `unset
  DOCKER_DEFAULT_PLATFORM`, `pnpm nx run parity-tests:env-up --vendor=postgres --profiles=app,web`, rồi
  `E2E_CONFIG=<proxy-api | proxy-directus | cors> pnpm nx run web-e2e:e2e -- <file>`. Máy local chạy từng file.

---

# LƯỢT 1: TÊN VÀ NHÂN BẢN

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu ở `main`, và mốc để so sau khi sửa.

- [X] T001 `git add specs/045-flows-list-tools docs/speckit/045-flows-list-tools.md` (chỉ hai đường dẫn này; xem `git
      diff` của file thứ hai trước), commit `docs(045): spec, plan and tasks for the Flows list tools`, push khi `main`
      không có run đang chạy.
- [X] T002 Ghi mốc trước khi sửa vào mục "Mốc" mới ở cuối `S/research.md`: kết quả unit của `flows/`, `sf/`,
      `web/docs/`; kích thước chunk của trang flows mà `apps/web/scripts/check-bundle.mjs` in ra sau `pnpm nx run
      web:build`; phần tử nhận focus khi mở drawer tạo và sửa flow (FR-033). Có test đỏ sẵn thì ghi tên và lý do, không
      sửa ở đây.

## Phase 2: Foundational (lượt 1)

**Purpose**: hàm tên flow, chuỗi và danh sách request cho phép mà US1, US3, US4 dùng.

**⚠️ CRITICAL**: chưa xong Phase 2 thì không bắt đầu user story nào.

### Tests (MANDATORY) ⚠️

- [X] T003 [P] Tạo `web/utils/flow-name.test.ts` theo `S/contracts/tests.md`: năm dòng của bảng `S/contracts/web.md`
      §3, khóa có `_` và `.`, bản dịch có `{`, `@`, `|`, null và undefined, computed đổi theo khi đổi
      `i18n.global.locale` và khi nạp thêm chuỗi dịch.

### Implementation

- [X] T004 Tạo `web/utils/flow-name.ts` (`flowName`, research R7) bằng `translateString` có sẵn. T003 xanh.
- [X] T005 [P] Thêm `GET /flows/<id>` (#267, "spec 045") vào danh sách cho phép của `web/test-utils/fetch.ts` và
      `e2e/helpers/allowed-paths.ts`. `mockFixtureApi` phải trả một flow kèm `operations.*` cho đường này; chưa có thì
      thêm nhánh.
- [X] T006 [P] Thêm `duplicate_flow`, `duplicate_flow_note`, `duplicate_flow_success` vào `web/lang/overlay/en-US.ts` và
      `web/lang/overlay/vi-VN.ts` đúng chữ ở `S/contracts/web.md` §6. `web/lang/overlay.test.ts` xanh.

**Checkpoint**: unit của `web/utils`, `web/lang` xanh.

## Phase 3: User Story 1 - Nhân bản một flow từ danh sách (Priority: P1, lượt 1) 🎯 MVP

**Goal**: menu dòng có "Duplicate Flow"; bản sao đủ thao tác và nối, đang tắt, tất cả hoặc không gì cả.

**Independent Test**: E2E bước 1 của `S/contracts/tests.md` xanh ở `proxy-api`: nhân bản `bo_all_ops` rồi so từng
trường qua API.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T007 [P] [US1] Tạo `flows/use-duplicate.test.ts` theo hai dòng `use-duplicate.test.ts` của
      `S/contracts/tests.md`. Body so với `S/contracts/duplicate.md` §2, lỗi theo §3. Có ca flow 150 thao tác: request
      đọc mang `deep` `_limit: -1`.
- [X] T008 [P] [US1] Thêm vào `flows/flows.test.ts` khối "spec 045 US1": menu bốn mục đúng thứ tự (bật hoặc tắt, sửa,
      nhân bản, xóa); mục nhân bản bị tắt khi thiếu quyền tạo ở `directus_flows`, và khi thiếu ở `directus_operations`
      (quyền giả lập); tên điền sẵn với tên thường và với tên `$t:`; nút tắt khi tên rỗng hoặc chỉ có khoảng trắng;
      xong thì đóng hộp thoại, có dòng mới, có lời báo nêu tên (gõ `$t:<khóa>` thì lời báo hiện bản dịch), vẫn ở
      `/settings/flows`; lỗi thì hộp thoại mở và giữ tên; Hủy không gửi request.
- [X] T009 [P] [US1] Tạo `flows/flows-tools.browser.test.ts`, phần nhân bản: chỉ dùng bàn phím mở menu, chọn "Duplicate
      Flow", sửa tên, Enter; ô tên nhận focus khi mở; Esc và Hủy trả focus về nút menu của dòng, kể cả sau khi danh
      sách nạp lại; axe ở sáng và tối khi hộp thoại mở.
- [X] T010 [US1] Thêm E2E bước 1 vào `e2e/settings-flows-overview.spec.ts`: so mọi trường và nối của FR-004 giữa
      `bo_all_ops` và bản sao, flow gốc không đổi, bản sao `inactive`, bản sao không có log cũ. Thêm ca bị từ chối: tên
      260 ký tự, API trả `VALUE_TOO_LONG`, hộp thoại vẫn mở, số flow và số thao tác trong hệ thống không đổi (SC-003).
      Tên theo `tempFlowName('overview', ...)` để file tự dọn.

### Implementation for User Story 1

- [X] T011 [US1] Tạo `flows/use-duplicate.ts` (`duplicateBody`, `useDuplicate`) theo `S/contracts/duplicate.md` và
      research R1, R2: đọc lại bằng `GET /flows/<id>`, thao tác con đứng trước cha, UUID v4 qua
      `crypto.getRandomValues`, báo lỗi khi nối trỏ tới thao tác không có trong câu trả lời, một `POST /flows`. T007
      xanh.
- [X] T012 [US1] Sửa `flows/FlowsOverviewRoute.vue`: quyền tạo của hai bảng, mục menu (icon `content_copy`, Q-66 câu
      3), `BoDialog` nhân bản (Q-66 câu 4, `S/contracts/web.md` §4), `onSuccess` đóng hộp thoại,
      `flowsStore.hydrate()`, `notify` với `flowName(name)`. T008, T009, T010 xanh.

**Checkpoint**: nhân bản dùng được độc lập.

## Phase 4: User Story 3 - Tên flow hiện theo ngôn ngữ của người dùng (Priority: P2, lượt 1)

**Goal**: tám hàng của bảng FR-027 hiện bản dịch của tên `$t:<khóa>`; dữ liệu ghi không đổi.

**Independent Test**: E2E bước 4 của `S/contracts/tests.md` xanh ở `proxy-api`, ở cả hai ngôn ngữ.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T013 [US3] Thêm vào `flows/flows.test.ts` khối "spec 045 US3": ô tên, tooltip, tên nút menu và hộp thoại xóa của
      flow `$t:`; sắp xếp theo tên hiển thị, xuôi và ngược; đổi ngôn ngữ thì bảng đổi; bật, tắt gửi đúng `{ status }`,
      không gửi tên đã dịch (FR-030).
- [X] T014 [P] [US3] Thêm vào `flows/flow.test.ts` (và test của drawer thao tác nếu nằm riêng): tiêu đề trang,
      `aria-label` của canvas, hộp thoại xóa, danh sách của hộp "Copy To", dòng phụ của drawer thao tác với flow `$t:`.
- [X] T015 [P] [US3] Thêm vào `web/components/sidebar/FlowSidebarDetail.test.ts` và
      `web/composables/use-run-manual-flow.test.ts`: chữ của nút flow tay và lời báo sau khi chạy với flow `$t:`.
- [X] T016 [P] [US3] Thêm vào `web/interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.test.ts` và
      `web/operations/registry.test.ts`: chữ của từng mục với flow `$t:`, giá trị vẫn là id; mô tả của flow không bị
      dịch (FR-031).
- [X] T017 [US3] Thêm E2E bước 4 vào `e2e/settings-flows-overview.spec.ts`: chuỗi dịch hai ngôn ngữ tạo qua API; danh
      sách, trang flow, nút flow tay ở trang item và lời báo; đổi ngôn ngữ bằng nút D-242 không tải lại trang; không
      chỗ nào có `$t:`. Trả ngôn ngữ của admin về `en-US` và xóa chuỗi dịch trong `finally`.
      Làm bằng một admin riêng của test, nên ngôn ngữ của admin dùng chung không đổi.

### Implementation for User Story 3

- [X] T018 [US3] Sửa `flows/FlowsOverviewRoute.vue`: một computed đổi `name` của từng dòng bằng `flowName`, sắp xếp
      trên dòng đã đổi (research R7, R9). T013 xanh.
- [X] T019 [P] [US3] Gọi `flowName` ở `flows/FlowRoute.vue` (ba chỗ), `flows/OperationDetail.vue`,
      `flows/components/CopyToDialog.vue`. T014 xanh.
- [X] T020 [P] [US3] Đổi `name` trong `manualFlows` của `web/composables/use-run-manual-flow.ts` (từ PR 27472). T015
      xanh.
- [X] T021 [P] [US3] Gọi `flowName` ở `web/interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue` và
      `web/operations/trigger/index.ts` (từ PR 27472). T016 xanh.
- [X] T022 [US3] Tìm lại trong `apps/web/src` mọi chỗ in tên flow (`flow.name`, `useFlowsStore`, `manualFlows`) và so
      với bảng FR-027. Còn chỗ thiếu thì thêm vào bảng ở `S/spec.md`, sửa và thêm ca test. Ghi kết quả rà vào
      `S/research.md` R7. T017 xanh.

**Checkpoint**: tên `$t:` hiện đúng ở mọi nơi; trang Environment Sync và Activity vẫn hiện chuỗi gốc.

## Phase 5: User Story 4 - Chọn hoặc tạo khóa dịch ngay ở ô tên của flow (Priority: P3, lượt 1)

**Goal**: ô tên trong drawer nhận tên thường, khóa có sẵn, khóa mới; quy tắc của drawer giữ nguyên.

**Independent Test**: E2E bước 5 của `S/contracts/tests.md` xanh ở `proxy-api`.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T023 [US4] Thêm vào `flows/flows.test.ts` khối "spec 045 US4": gõ tên thường thì body của `POST` và `PATCH` có
      cùng trường và thứ tự như trước (FR-033); chọn khóa gửi `$t:<khóa>`; tạo khóa mới giữ các giá trị khác của
      drawer; xóa hết chữ thì nút Next và tab trigger bị khóa; mở sửa flow `$t:` thấy khóa, không thấy tên đã dịch,
      focus không nằm ở nút khóa; ô tìm được bằng tên "Name". Mở trang không gửi request.
- [X] T024 [P] [US4] Thêm vào `flows/flows-tools.browser.test.ts`: mở danh sách khóa và chọn bằng bàn phím; axe ở sáng
      và tối với ô tên ở dạng chữ và dạng khóa.
- [X] T025 [US4] Thêm E2E bước 5 vào `e2e/settings-flows-overview.spec.ts`: chọn khóa, lưu, đọc `name` qua API.

### Implementation for User Story 4

- [X] T026 [US4] Tạo `flows/components/FlowNameInput.vue` (research R8, `S/contracts/web.md` §5): nhãn có dấu bắt buộc,
      nối qua `FORM_FIELD_A11Y`, bên trong là `InputTranslatedString`.
- [X] T027 [US4] Thay `BoInput` của tên trong `flows/FlowDrawer.vue` bằng `FlowNameInput`, giữ nửa hàng cạnh Status
      (Q-66 câu 5) và chỗ nhận focus ghi ở T002. T023, T024, T025 xanh.

**Checkpoint**: US1, US3, US4 xanh cùng nhau.

## Phase 6: User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2, lượt 1)

**Goal**: Directus app dùng được bản sao và không hỏng vì tên `$t:`; mọi thứ chạy khi API là Directus.

**Independent Test**: bước 6, 7 của `S/contracts/tests.md` xanh; bước 1, 4, 5 xanh ở `proxy-directus`.

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T028 [US5] Thêm E2E bước 6, 7 vào `e2e/settings-flows-cross-use.spec.ts` (`proxy-api`): bản sao mở ở Directus app
      đủ thao tác, vị trí, bật rồi chạy bằng trigger tay; bản sao của một flow webhook trả 403 khi còn tắt, chạy được ở
      cả hai API sau khi bật; tên `$t:` hiện nguyên chuỗi ở danh sách, tiêu đề, nút flow tay. Khác `S/research.md` R10
      thì dừng.

### Implementation for User Story 5

- [X] T029 [P] [US5] Thêm D-251, D-251.1, D-251.2 (`feature: '045'`, `kind: 'doc'`) vào
      `tests/parity/accepted-differences.ts`, cùng commit với code. `tests/parity/src/accepted-differences.test.ts`
      xanh.
- [X] T030 [US5] Chạy `e2e/settings-flows-overview.spec.ts` ở `proxy-directus` và `cors`. Chỗ nào chỉ đỏ ở một cấu hình
      thì tìm nguyên nhân trong code, không bỏ qua ca đó.

**Checkpoint**: ba cấu hình xanh.

## Phase 7: Đóng lượt 1

- [X] T031 Đóng lượt 1:
      1. Unit và browser test của `web`; `lint`, `typecheck`, `build`, `check-bundle` (so với mốc T002); `pnpm
         check-port-headers`, `check-dr-comments`, `guard-directus`.
      2. Chạy lại, không sửa: `e2e/payload/flows.spec.ts`, `e2e/payload/flows-baselines.spec.ts`,
         `e2e/settings-parity-ui.spec.ts`, `e2e/settings-flows-{editor,operations,logs,manual}.spec.ts` (SC-010);
         `e2e/a11y.spec.ts` ở `proxy-api`.
      3. `S/spec.md` (Status) và phần đã làm của recipe Q-66 (menu dòng, hộp thoại nhân bản, ô tên trong drawer) ở
         `design-system/docs/component-specs.md`, ngay sau Q-33, nằm trong cùng commit; sửa Q-33 cho khớp. Không chạy
         `prettier --write` trên file Markdown.
      4. Commit `feat(web): duplicate a flow and translated flow names (spec 045, D-251)` thẳng `main` khi CI của
         commit trước xanh; theo dõi CI tới khi xanh.
      5. `graphify update .`.

---

# LƯỢT 2: TÌM KIẾM, BỘ LỌC VÀ ĐÓNG FEATURE

## Phase 8: Cổng lượt 2

- [X] T032 CI của lượt 1 xanh. Đọc lại `S/contracts/web.md` §7: câu trả lời nào của Q-66 đổi sau 2026-12-30 thì sửa
      T045, T047 trước khi làm.

## Phase 9: User Story 2 - Tìm và lọc flow trong danh sách dài (Priority: P1, lượt 2)

**Goal**: ô tìm kiếm không dấu và bộ lọc đầy đủ, chạy trên trang, cho cùng kết quả với API; không đổi bộ lọc ở nơi khác.

**Independent Test**: E2E bước 2, 3 của `S/contracts/tests.md` xanh ở ba cấu hình.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T033 [P] [US2] Tạo `tests/fixtures/flow-filter/cases.json`: danh sách flow mẫu (null, rỗng, chữ có dấu, hoa
      thường, `%`, `_`, `\`, xuống dòng) và bảng ca `{ filter, expected }`, ít nhất một ca cho mỗi toán tử của mỗi kiểu
      chuẩn (`string`, `text`, `timestamp`, `uuid`), có và không có null, tám hàm ngày giờ, nhóm lồng nhau. `expected`
      lấy từ API Backoffice trên Postgres, không gõ tay. Không đưa vào ca mà API trả lỗi. Unit (T036) và E2E (T040)
      cùng đọc file này.
- [X] T034 [P] [US2] Chuyển ca `fold` từ `web/docs/search.test.ts` sang `web/utils/fold.test.ts`; sửa import ở
      `web/docs/search.test.ts`, `web/modules/docs/components/DocsNavigation.test.ts`.
- [X] T035 [P] [US2] Tạo `flows/search-flows.test.ts` theo `S/contracts/tests.md`.
- [X] T036 [US2] Tạo `web/utils/filter-items.test.ts`: chạy hết `cases.json` ở múi giờ khác UTC; các quy tắc và ba
      chỗ cố ý khác API ở research R5; kiểu số, boolean, `date`, `dateTime`, `time` của cột admin thêm; mọi toán tử
      `filterOperatorsForType` trả cho các kiểu của R6 đều có trong bảng; toán tử lạ ném lỗi; 200 flow với bốn điều
      kiện dưới 200 ms (SC-005).
- [X] T037 [P] [US2] Thêm vào `sf/SystemFilter.test.ts`, `sf/InputGroup.test.ts` và test của
      `web/components/SearchInput.vue`: `fieldFilter` áp dụng ở cấp ngoài và trong nhóm; `fieldChoices` cho ô chọn và
      toán tử mặc định `eq`; không truyền hai prop thì danh sách field, toán tử và ô giá trị như trước (FR-023).
- [X] T038 [US2] Thêm vào `flows/flows.test.ts` khối "spec 045 US2" theo dòng "tìm kiếm và bộ lọc" của
      `S/contracts/tests.md`, gồm: không request nào khi mở trang, tìm, lọc; field quan hệ và `options` không có trong
      danh sách; ô giá trị của Status, Trigger, accountability; nhân bản một flow trong lúc lọc "đang bật" thì từ khóa
      và bộ lọc giữ nguyên, lời báo vẫn nêu tên; `role="status"`.
- [X] T039 [P] [US2] Thêm vào `flows/flows-tools.browser.test.ts`: chọn Trigger và một giá trị bằng bàn phím; axe ở
      sáng và tối cho bảng có từ khóa, "No Results", bộ lọc đang mở; ghi lại thời gian từ lúc gõ tới lúc bảng đổi với
      200 flow.
- [X] T040 [US2] Thêm E2E bước 2, 3 vào `e2e/settings-flows-overview.spec.ts`: tạo flow mẫu của `cases.json` qua API,
      rồi đặt `date_created` bằng `PATCH` (API ghi đè giá trị này lúc tạo); chỉ xét các flow đó. Ba ca, trong đó một ca
      `_ieq`, đặt bằng giao diện và so các dòng trên bảng với `expected`. Mọi ca còn lại so `GET /flows?filter=` của
      API đang chạy với `expected`, để giữ file ca đúng. Ở `proxy-directus` bỏ phần gọi API của `_ieq`, `_nieq`,
      `_nicontains`: Directus 11.17.4 trả 400 (D-250).
- [X] T041 [P] [US2] Thêm trạng thái có từ khóa và bộ lọc đang mở của `/settings/flows` vào `e2e/responsive.spec.ts`
      (360 px).

### Implementation for User Story 2

- [X] T042 [US2] Tạo `web/utils/fold.ts`; `web/docs/search.ts` và `web/modules/docs/components/DocsNavigation.vue` lấy
      `fold` từ đó. T034 xanh.
- [X] T043 [P] [US2] Tạo `flows/search-flows.ts` (research R4). T035 xanh.
- [X] T044 [P] [US2] Tạo `web/utils/filter-items.ts` theo bảng quy tắc ở research R5. T036 xanh.
- [X] T045 [US2] Thêm hai prop tùy chọn `fieldFilter`, `fieldChoices` vào `web/components/SearchInput.vue`,
      `sf/SystemFilter.vue`, `sf/Nodes.vue` (cả `Nodes` trong nhóm), `sf/InputGroup.vue` (research R6,
      `S/contracts/web.md` §2). Không sửa cách truyền `includeRelations`, `relationalFieldSelectable`. T037 xanh, test
      cũ của `sf/` không sửa.
- [X] T046 [P] [US2] Thêm `flows_shown` vào `web/lang/overlay/{en-US,vi-VN}.ts` và `search_flow` vào
      `web/lang/supplement/vi-VN.ts` đúng chữ ở `S/contracts/web.md` §6. `web/lang/overlay.test.ts` xanh.
- [X] T047 [US2] Sửa `flows/FlowsOverviewRoute.vue` theo `S/contracts/web.md` §1, §2: `SearchInput` ở hàng nút (Q-66
      câu 1), dòng = tên hiển thị → bộ lọc → từ khóa → sắp xếp, hai trạng thái rỗng (Q-66 câu 2), bỏ chọn, nút hàng
      loạt chỉ tính dòng đang hiện, `role="status"`, state không lưu. T038 đến T041 xanh.

**Checkpoint**: E2E `settings-flows-overview` xanh ở ba cấu hình; `e2e/content-filter-*.spec.ts` xanh ở `proxy-api` mà
không sửa.

## Phase 10: Polish và đóng lượt 2

- [X] T048 [P] Thêm ba mục (nhân bản, tìm kiếm và bộ lọc, tên theo ngôn ngữ) vào `web/docs/content/guides/flows.md` và
      `web/docs/content/en/guides/flows.md`. Tên nút khớp chuỗi thật ở từng ngôn ngữ; nêu bản sao đang tắt, webhook có
      URL mới, log không được chép, từ khóa và bộ lọc không được nhớ. Không có chữ "Directus". `content.test.ts` và
      `check-brand` xanh.
- [X] T049 Thêm ảnh `flows-2` (danh sách với từ khóa và bộ lọc) vào `e2e/docs-shots/flows.shots.ts`; sửa
      `e2e/docs-shots/seed.ts` nếu cần thêm flow mẫu; chụp hai ngôn ngữ bằng `docs:shots`, dùng ở hai trang của T048
      kèm chữ thay thế. Mở ảnh xem lại; `flows-1` không đổi.
- [X] T050 [P] Thêm phần còn lại của recipe Q-66 (ô tìm kiếm và bộ lọc, "No Results") vào
      `design-system/docs/component-specs.md`. Không chạy `prettier --write` trên file Markdown.
- [X] T051 Rà spec và tài liệu cũ (BẮT BUỘC): tìm chỗ nói về trang Flows, menu dòng, ô tên flow, bộ lọc có sẵn và ô tìm
      trang tài liệu trong `specs/`, `docs/speckit/`, `SPECKIT-GUIDE.md`, `deploy/README.md`, `tests/parity/README.md`,
      `design-system/docs/`, `apps/web/src/docs`. Thêm ghi chú "(045: ...)" ít nhất ở `specs/017-flows-editor/spec.md`
      (US1 kịch bản 6, FR-010, FR-012, FR-013, dòng D-231) và `specs/033-docs-page` (nơi đặt hàm bỏ dấu, nếu có nêu).
      Chỗ nào không cần thì ghi kết quả rà ở đây.
      Kết quả rà 2026-12-30: sửa `specs/017-flows-editor/spec.md` (US1 kịch bản 6, FR-010, FR-012, FR-013, D-231) và recipe Q-33.
      `specs/033-docs-page` không nêu nơi đặt hàm bỏ dấu. Câu về bộ lọc ở `specs/014-content-module` (FR-041), 023, 028, 044
      vẫn đúng: hai prop mới chỉ trang Flows truyền. `specs/012`, `016` chỉ nêu đường dẫn `/settings/flows`.
      `deploy/README.md`, `tests/parity/README.md`, `docs/speckit/` không có gì phải sửa.
- [X] T052 Cập nhật `CLAUDE.md` (Active Technologies, Recent Changes) và `SPECKIT-GUIDE.md` (dòng 045 ở mục 5, ghi chú
      ở mục 6); chỉ stage phần của 045.
- [X] T053 Chạy `S/quickstart.md` §2 trên app thật, ở 1280 px và 360 px; bấm giờ SC-001 (dưới 30 giây). Ghi cách đo và
      kết quả vào `S/research.md`.
- [X] T054 Đóng lượt 2 và feature (lượt 1 `4b1a4a6d`, CI 52733262526; lượt 2 `ec6682e5`, CI 52784138904; cả hai xanh):
      1. Unit và browser test của `web`; `lint`, `typecheck`, `build`, `check-bundle`; ba lệnh kiểm của T031.
      2. `e2e/settings-flows-overview.spec.ts` ở ba cấu hình; `e2e/settings-flows-cross-use.spec.ts`,
         `e2e/responsive.spec.ts`, `e2e/a11y.spec.ts`, `e2e/content-filter-*.spec.ts`, `e2e/docs.spec.ts` ở
         `proxy-api`.
      3. `S/spec.md`: Status, D-251.x; `S/checklists/requirements.md` không mục nào lùi.
      4. Commit `feat(web): search and filter on the Flows page (spec 045, D-251)` thẳng `main` khi CI của commit trước
         xanh; theo dõi CI tới khi xanh.
      5. `graphify update .`.

---

## Dependencies & Execution Order

### Phase

```text
Phase 1 ─► Phase 2 ─► Phase 3 (US1) ─► Phase 4 (US3) ─► Phase 5 (US4) ─► Phase 6 (US5) ─► Phase 7 (đóng lượt 1)
Phase 7 ─► Phase 8 (cổng) ─► Phase 9 (US2) ─► Phase 10 (đóng lượt 2)
```

Phase 3, 4, 5 độc lập về chức năng sau Phase 2, nhưng cùng sửa `flows/flows.test.ts`; Phase 3 và 4 cùng sửa
`flows/FlowsOverviewRoute.vue`. Một người thì làm lần lượt.

### User story

| Story | Cần | Xong ở |
|-------|-----|--------|
| US1 (P1) | T004 (tên điền sẵn), T005, T006 | lượt 1 |
| US3 (P2) | T004 | lượt 1 |
| US4 (P3) | US3 (xem được tên đã chọn) | lượt 1 |
| US5 (P2) | US1, US3 | lượt 1 |
| US2 (P1) | T018 (tìm và lọc trên tên hiển thị) | lượt 2 |

US2 là P1 nhưng nằm ở lượt 2: nó sửa bốn component bộ lọc dùng chung cả app, tách ra thì CI đỏ biết ngay do phần nào.

### Parallel Opportunities

- Phase 2: T003, T005, T006.
- Phase 3: T007, T008, T009. Phase 4: T014, T015, T016; rồi T019, T020, T021.
- Phase 9: T033, T034, T035, T037, T039, T041; T036 sau T033; rồi T043, T044, T046.
- Phase 10: T048, T050.

## Parallel Example: User Story 3

```text
Task T019: flowName ở FlowRoute.vue, OperationDetail.vue, CopyToDialog.vue
Task T020: name trong manualFlows của use-run-manual-flow.ts
Task T021: SystemManualFlowSelect.vue và operations/trigger/index.ts
```

## Implementation Strategy

### MVP

Phase 1, 2, 3: nhân bản flow dùng được trọn vẹn. Đây là điểm dừng để kiểm; commit ở cuối lượt 1.

### Tăng dần

1. Lượt 1: nhân bản, tên theo ngôn ngữ, ô khóa dịch, chạy với Directus. Trang danh sách chưa có ô tìm.
2. Lượt 2: tìm kiếm, bộ lọc, tài liệu, đóng feature.

## Độ phủ yêu cầu

| Yêu cầu | Task |
|---------|------|
| FR-001, FR-002, FR-003 | T006, T008, T012 |
| FR-004, FR-005, FR-006 | T007, T010, T011 |
| FR-007 | T010 |
| FR-008 | T008, T012 |
| FR-009, FR-010, FR-012 | T005, T007, T011 |
| FR-011 | T008, T012 |
| FR-013, FR-015, FR-016, FR-017, FR-018, FR-019 | T038, T040, T047 |
| FR-014 | T034, T035, T042, T043 |
| FR-020, FR-021, FR-023 | T037, T038, T045, T047 |
| FR-022 | T033, T036, T040, T044 |
| FR-024 | T037, T038, T039, T045, T047 |
| FR-025, FR-026 | T003, T004 |
| FR-027 | T013 đến T022 |
| FR-028 | T003, T013, T017 |
| FR-029 | T013, T018, T038, T047 |
| FR-030 | T013, T023 |
| FR-031 | T016, T022 |
| FR-032, FR-033 | T002, T023 đến T027 |
| FR-040 | T023, T031 (body cũ không đổi; không file API, migration, env hay `package.json` nào đổi) |
| FR-041 | T030, T031, T054 |
| FR-042 | T006, T046 |
| FR-043 | T048, T049 |
| FR-044 | T012, T027, T031, T032, T047, T050 |
| FR-045 | T009, T024, T038, T039 |
| FR-046 | T041, T053 |
| FR-047 | đã đo (`S/research.md`); giữ bằng T007, T010, T028, T033, T036, T040 |
| FR-048 | các task Tests của mọi phase |
| FR-049 | T051 |
| D-251, D-251.1, D-251.2 | T028, T029 |
| SC-001 | T053 |
| SC-002 | T010 |
| SC-003 | T007, T010 (tên quá dài); hai ca từ chối khác đã đo ở research R1 |
| SC-004 | T007, T010 (tắt ngay từ lần ghi đầu); đã đo ở research R10 |
| SC-005 | T036, T039 |
| SC-006 | T038 |
| SC-007 | T017, T022 |
| SC-008 | T009, T024, T030, T039, T054; ba kịch bản chỉ có unit: T008, T038, T003 |
| SC-009 | T028 |
| SC-010 | T031, T045, T054 |
| SC-011 | T033, T036, T040 |

## Notes

- `[P]` là khác file và không phụ thuộc task chưa xong.
- Kiểm test chạy đỏ trước khi viết code.
- Không sửa test hiện có để cho qua, trừ: danh sách mục menu ở `flows/flows.test.ts`, và import `fold` ở T034.

## Phase 11: Convergence

- [X] T055 Báo lỗi và không gửi `POST /flows` khi câu trả lời của `GET /flows/<id>` thiếu thao tác của flow gốc ở
      `apps/web/src/modules/settings/routes/flows/use-duplicate.ts` per FR-012 (partial). Hiện chỉ bắt được khi một nối trỏ tới
      thao tác bị thiếu; thiếu thao tác đầu, thao tác cha hoặc thao tác rời thì vẫn ghi một bản sao thiếu mà không báo. API cắt
      như vậy khi `QUERY_LIMIT_MAX` nhỏ hơn số thao tác của flow (`_limit: -1` thành `QUERY_LIMIT_MAX`). Đo cách biết đủ số thao
      tác ở cả hai API trước khi chọn, ghi vào `research.md`. Flow gốc có `operation` trỏ tới thao tác đã mất mà câu trả lời vẫn
      đủ thì giữ như contracts/duplicate.md §2 (null). Unit ở `use-duplicate.test.ts`: thiếu thao tác đầu, thao tác cha, thao
      tác rời.
- [X] T056 Không ghi gì khi người dùng bấm Hủy hoặc nhấn Esc trong lúc nhân bản chưa gửi `POST /flows`, ở
      `apps/web/src/modules/settings/routes/flows/use-duplicate.ts` và `FlowsOverviewRoute.vue` per US1/AC8 (partial). Hiện bấm Hủy
      khi đang đọc flow gốc thì hộp thoại đóng mà bản sao vẫn được tạo. Unit ở `use-duplicate.test.ts` và `flows.test.ts`.
- [ ] T057 [P] Thêm vào `apps/web-e2e/src/settings-flows-overview.spec.ts` các kịch bản chưa có E2E, chạy ở ba cấu hình per SC-008
      (partial): US1/AC6 (tên rỗng, chỉ có khoảng trắng), US1/AC8 (Hủy và Esc: không ghi, focus về nút menu); US2/AC2 (từ khóa
      chỉ khớp mô tả), US2/AC5 (từ khóa, bộ lọc đổi thì bỏ chọn, hai nút hàng loạt biến mất), US2/AC6 (sắp xếp giữ từ khóa),
      US2/AC7 (chọn tất cả khi đang lọc rồi tắt: chỉ các flow đang hiện đổi), US2/AC8 (rời trang rồi quay lại), US2/AC10 (nút bộ
      lọc hiện số 2), US2/AC12 (từ khóa và bộ lọc cùng lúc).
- [ ] T058 Thêm vào `apps/web-e2e/src/settings-flows-overview.spec.ts` các kịch bản chưa có E2E, chạy ở ba cấu hình per SC-008
      (partial): US3/AC3 (sắp xếp và tìm theo tên đã dịch), US3/AC5 (nhân bản bằng tiếng Việt: tên điền sẵn là bản dịch kèm
      " (copy)"), US4/AC3 (tạo khóa mới từ ô tên: khóa được chọn, giá trị khác của drawer không mất). Dùng admin riêng của test
      khi đổi ngôn ngữ.
