---

description: "Danh sách task cho feature 046: hành động mặc định của nút Save ở trang item"
---

# Tasks: Hành động mặc định của nút Save ở trang item

**Input**: Tài liệu thiết kế trong `/specs/046-default-save-action/`

**Prerequisites**: `plan.md`, `spec.md` (D-252 đến D-252.4 duyệt 2026-12-30), `research.md` (R1–R15), `data-model.md`, `contracts/`
(`migration.md`, `web.md`, `tests.md`; Q-67 duyệt 2026-12-30), `quickstart.md`, `checklists/` (73/73)

**Tests**: BẮT BUỘC (Nguyên tắc V, VI). Test viết trước, chạy đỏ, rồi mới viết code. `GET` và `PATCH /settings` có thêm một khóa nên có
test đối chiếu Directus và Backoffice (T011).

**Organization**: Task nhóm theo user story, xếp theo hai lượt của `plan.md`.

- **Lượt 1 (API)**: Phase 1 đến Phase 4: nền tảng và phần API của US4.
- **Lượt 2 (web và đóng feature)**: Phase 5 đến Phase 10: US1, US2, US3, phần web của US4.

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`. **[P]**: làm song song được. **[US#]**: user story.
- Viết tắt: `S/` = `specs/046-default-save-action/`; `api/` = `apps/api/src/`; `web/` = `apps/web/src/`; `par/` =
  `tests/parity/src/`; `e2e/` = `apps/web-e2e/src/`; `<V>` = version của migration mới, `<yyyymmdd>A` theo ngày viết, lớn hơn
  `20261219A`.
- **Số đo đã có** ở `S/research.md` (đo bằng bản nháp của migration): không có task đo lại, test giữ các số đó. Kết quả của test khác
  `S/research.md` hoặc spec, hoặc phát sinh khác biệt mới với Directus, thì **dừng và báo chủ dự án**. Không tự nới test, không tự
  thêm mã D.
- **Code của Directus 12**: theo bảng ở `S/research.md` R13 (chép, sửa hay không dùng). Diff tải về thư mục tạm ngoài repo:
  `gh pr diff 27993 --repo directus/directus`. Chỗ lấy từ PR ghi `Backoffice (spec 046, D-252): from DR 12 PR 27993`; chỗ sửa khác
  ghi `Backoffice (spec 046, D-252)`, riêng hai chỗ của FR-011, FR-011a ghi `D-252.4`. Giữ dòng `Ported from DR:`. Không sửa file dưới
  `directus/`.
- **Không chạm**: service và controller của `api/`, `api/sync/`, `web/composables/use-item/`, `web/stores/settings.ts`, nút lưu và menu
  của phiên bản, sáu trang khác dùng `SaveOptions` (file, user, role, role Public, policy, translation).
- Checkout dùng chung với phiên khác: `git add` theo đường dẫn, không `git add -A`, không `stash`, `reset`, `checkout --`. Không stage
  `apps/api/project.json`, `apps/web/project.json`. Xem `git diff` của `CLAUDE.md`, `SPECKIT-GUIDE.md`, `docs/speckit/046-*.md` trước
  khi stage. Không chạy `prettier --write` trên file Markdown.
- Lệnh: `pnpm --filter @backoffice/api exec vitest run <file>`; `pnpm --filter @backoffice/web exec vitest run --project unit <file>`
  (hoặc `--project browser`); `libs/system-data` phải `build` lại trước khi API thấy file YAML mới. Parity: `TEST_DB=<vendor>` khi có
  bộ lọc file; E2E: `unset DOCKER_DEFAULT_PLATFORM`, `pnpm nx run parity-tests:env-up --vendor=postgres --profiles=app,web`, rồi
  `E2E_CONFIG=<proxy-api | proxy-directus | cors> pnpm nx run web-e2e:e2e -- <file>`. Phiên khác đang dùng môi trường parity thì chờ.

---

# LƯỢT 1: API

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu ở `main`, và mốc để so sau khi sửa.

- [X] T001 `git add specs/046-default-save-action docs/speckit/046-default-save-action.md` (chỉ hai đường dẫn này; xem `git diff` của file
      thứ hai trước), commit `docs(046): spec, plan and tasks for the default save action`, push khi `main` không có run đang chạy.
- [X] T002 Ghi mốc trước khi sửa vào mục "Mốc" mới ở cuối `S/research.md`: kết quả unit của `web/modules/content/`,
      `web/components/SaveOptions.test.ts`, `web/modules/settings/routes/project/`; kích thước chunk mà
      `apps/web/scripts/check-bundle.mjs` in ra sau `pnpm nx run web:build`. Test đỏ sẵn thì ghi tên và lý do, không sửa ở đây.

## Phase 2: Foundational (lượt 1)

**Purpose**: cột, dòng field và hai danh sách phải khai thêm field. Mọi user story đều cần.

**⚠️ CRITICAL**: chưa xong Phase 2 thì không bắt đầu user story nào.

### Tests (MANDATORY) ⚠️

- [X] T003 [P] Tạo `api/database/backoffice-migrations/<V>-add-default-save-action.test.ts` theo dòng đầu của bảng "Unit API" ở
      `S/contracts/tests.md`, trên SQLite trong bộ nhớ như `20261202A-create-password-policies.test.ts`. Gồm: giá trị đang có trong
      cột được giữ khi chạy lại; hai dòng `directus_fields` trùng thì còn dòng đầu.
- [X] T004 [P] Thêm `<V>` vào các danh sách version của `api/database/validate-migrations.test.ts` (tìm `20261219A`).
- [X] T005 [P] Thêm ca cột mới vào `api/utils/diff-kind.test.ts`: snapshot thiếu `bo_default_save_action` không xóa cột (FR-020).
- [X] T006 [P] Sửa test D-262 ở `libs/system-data/src/index.test.ts` (FR-005, research R3): danh sách field đọc được phải là field hệ
      thống, trừ một danh sách ngoại lệ tường minh chỉ có `bo_default_save_action`; và field này phải có trong danh sách.

### Implementation

- [X] T007 Tạo `api/database/backoffice-migrations/<V>-add-default-save-action.ts` theo `S/contracts/migration.md` §1 và mẫu
      `20261201A`: cột theo `S/data-model.md` `directus_settings.bo_default_save_action`; dòng field theo `S/data-model.md`
      `directus_fields.interface`, `directus_fields.options`, `directus_fields.width`, `directus_fields.note`,
      `directus_fields.translations`, `directus_fields.sort`, `directus_fields.special`, `directus_fields.hidden`,
      `directus_fields.readonly`. Thêm import và phần tử cuối của `BACKOFFICE_MIGRATIONS` ở
      `api/database/backoffice-migrations/index.ts`. T003, T004 xanh.
- [X] T008 [P] Thêm `bo_default_save_action` vào nhóm "What the app reads" của
      `libs/system-data/src/app-access-permissions/settings-fields.yaml`, kèm comment là cột của Backoffice (spec 046). Build lại
      `libs/system-data`. Script của web đọc cùng file này: chạy `pnpm nx run web:sync-permissions-data` để sinh lại
      `web/permissions/app-permissions-data.json` (chỉ thêm field mới và đổi ngày; khác hơn thì dừng), cùng commit. T006,
      `apps/web/scripts/sync-permissions-data.test.ts` và `api/permissions/lib/fetch-permissions.test.ts` xanh mà không sửa.
- [X] T009 [P] Thêm `bo_default_save_action` vào `BACKOFFICE_COLUMNS.directus_settings` của `api/utils/diff-kind.ts`. T005 xanh.

**Checkpoint**: unit của `apps/api`, `libs/system-data` và `apps/web/scripts/sync-permissions-data.test.ts` xanh.

## Phase 3: User Story 4 - Dùng chung DB với Directus và chuyển cấu hình (Priority: P3, phần API, lượt 1)

**Goal**: hai app đọc và ghi field giống nhau, người chỉ có app access đọc được, snapshot cũ không xóa cột, Environment Sync mang cài
đặt đi.

**Independent Test**: `par/system/settings.test.ts` xanh trên Postgres, MySQL, SQLite; `par/sync/{diff,apply}.test.ts` xanh ở profile
`sync`.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T010 [P] [US4] Thêm vào `par/bootstrap/cross.test.ts` (`BO_VERSIONS`; cột và dòng field có ở DB của Backoffice, không có ở DB của
      Directus), `par/bootstrap/cli.test.ts` (danh sách field `bo_*` của snapshot và comment của nó),
      `par/deploy/backoffice-migrations.test.ts` (version).
- [X] T011 [P] [US4] Test đối chiếu ở `par/system/settings.test.ts` theo `S/contracts/tests.md`: admin `PATCH` rồi `GET` ba giá trị,
      null, chuỗi lạ, chuỗi 300 ký tự (400 `VALUE_TOO_LONG`); `GET /fields/directus_settings/bo_default_save_action`; người chỉ có app
      access đọc được ở cả hai app với cùng giá trị, `?fields=` riêng field này 200, `PATCH` 403; `GET /server/info` không có khóa. Trả
      lại giá trị cũ bằng `restore` có sẵn.
- [X] T012 [P] [US4] Thêm field vào `par/sync/diff.test.ts` (một dòng `settings/field:bo_default_save_action`, trạng thái `changed`,
      chọn được) và `par/sync/apply.test.ts` (áp dụng dòng đó, đọc lại ở cả hai node của đích). Không sửa `api/sync/` (FR-021).

### Implementation for User Story 4 (phần API)

- [X] T013 [P] [US4] Thêm D-252, D-252.1, D-252.2, D-252.3, D-252.4 (`feature: '046'`, `kind: 'doc'`) vào
      `tests/parity/accepted-differences.ts`, cùng commit với code. `par/accepted-differences.test.ts` xanh.
- [X] T014 [P] [US4] Thêm mục "Hành động mặc định của nút Save (spec 046)" vào `deploy/README.md`, sau mục Custom API: migration `<V>`,
      việc Directus thấy field mới, nâng cấp cuốn chiếu, SQL gỡ tay theo `S/data-model.md` "Gỡ tay".
- [X] T015 [P] [US4] Thêm vào `tests/parity/README.md`: `src/system/settings.test.ts` kiểm field này (D-252), profile `sync` và
      `bootstrap` có field mới.
- [X] T016 [US4] Chạy trên máy: `par/system/settings.test.ts`, `par/schema-management/schema.test.ts` (ca D-267 có sẵn tự kiểm cột mới)
      với `TEST_DB=postgres`; `par/bootstrap` ở profile `bootstrap`; `par/sync/{diff,apply,route}.test.ts` ở profile `sync`. MySQL và SQLite để CI
      chạy.

**Checkpoint**: phần API của US4 xanh; Directus 11.17.4 chạy trên DB đã có cột.

## Phase 4: Đóng lượt 1

- [X] T017 Đóng lượt 1:
      1. `lint`, `typecheck`, unit, `build` của `apps/api` và `libs/system-data`; unit của `apps/web` (có file sinh lại ở T008);
         `pnpm check-port-headers`, `check-dr-comments`, `guard-directus`.
      2. Commit `feat(api): the default save action setting (spec 046, D-252)` thẳng `main` khi CI của commit trước xanh; theo dõi CI tới
         khi xanh, gồm parity ba vendor, `deploy`, `deploy-k8s`. Kết quả: `d73980d5`, CI 52824369423 xanh.
      3. `graphify update .`.

---

# LƯỢT 2: WEB VÀ ĐÓNG FEATURE

## Phase 5: Cổng lượt 2 và phần chung của web

**Purpose**: bắt đầu ngay khi lượt 1 xanh, vì ô cài đặt đã hiện mà nút Save chưa theo (chủ dự án chấp nhận khoảng này).

- [X] T018 CI của lượt 1 xanh. Đọc lại `S/contracts/web.md` §6: câu trả lời nào của Q-67 đổi sau 2026-12-30 thì sửa T026, T027, T033 trước
      khi làm.
- [X] T019 [P] Thêm `default_save_action_note` vào `web/lang/overlay/en-US.ts` và `web/lang/overlay/vi-VN.ts` đúng chữ ở
      `S/contracts/web.md` §5. `web/lang/overlay.test.ts` xanh.
- [X] T020 [P] Tạo `web/modules/content/default-save-action.test.ts` theo `S/contracts/tests.md`: 12 ô của bảng "Hành động thật sự" ở
      `S/data-model.md` và các giá trị lạ (chuỗi khác, chuỗi rỗng, số, null, `undefined`, `save-and-add-new`).
- [X] T021 Tạo `web/modules/content/default-save-action.ts` (`defaultSaveAction`, `S/contracts/web.md` §1, research R8). Đây là chỗ duy
      nhất đổi `save-and-create-new` sang `save-and-add-new`. T020 xanh.

**Checkpoint**: hàm chọn hành động xanh; US1, US2, US3 dùng chung hàm này.

## Phase 6: User Story 1 - Nút Save chạy hành động mà dự án đã chọn (Priority: P1, lượt 2) 🎯 MVP

**Goal**: admin chọn hành động ở Settings > Project; nút Save chính chạy hành động đó, mang tên của nó, không lưu trùng và không tạo item
trống.

**Independent Test**: E2E ca 1, 2, 8 của `S/contracts/tests.md` xanh ở `proxy-api`.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T022 [US1] Thêm khối "spec 046 US1" vào `web/modules/content/routes/ItemRoute.test.ts` (đặt giá trị bằng `answers` của
      `mockFixtureApi`):
      1. Mỗi giá trị, với item mới và item đã có: request, trang mở ra, `aria-label`, `title` (kèm phím khi có), focus sau khi tạo mới
         (FR-006, FR-007, FR-009).
      2. Lưu lỗi với cả ba giá trị (thiếu trường bắt buộc, API từ chối, mất kết nối): ở lại trang, thay đổi còn nguyên (FR-011).
      3. `POST` bị giữ lại, rồi trang đích bị giữ lại sau khi API trả lời: trong cả hai khoảng, bấm nút, chọn mục menu, nhấn Ctrl+S và
         Ctrl+Shift+S không gửi thêm request; lưu lỗi thì lưu lại được (FR-011).
      4. Lưu rồi tạo mới bằng nút, menu, phím tắt: nút tắt, phím tắt không gửi gì, sửa một trường thì bật; mở `/+` theo cách thường thì
         nút bật như cũ (FR-011a).
      5. Nút tắt vì chưa có thay đổi vẫn mang tên hành động; đổi giá trị trong store thì tên đổi mà nút vẫn là phần tử đó.
      6. Mở trang item không gửi `GET /settings` (FR-014).
      7. Edge Cases: mở từ bookmark thì về danh sách trở lại bookmark đó; khóa chính nhập tay; live preview đang mở thì nạp lại sau khi
         lưu rồi ở lại bằng nút chính.
- [X] T023 [P] [US1] Thêm vào `web/modules/settings/routes/project/ProjectRoute.test.ts`: ô đứng ngay sau `default_language`, đúng một
      lần, có ghi chú ở hai ngôn ngữ nối với ô qua `aria-describedby`; chọn rồi lưu gửi body chỉ có khóa này; bỏ chọn gửi `null`; không có field thì danh sách field như cũ
      (FR-003, FR-004).
- [X] T024 [P] [US1] Tạo `web/modules/content/default-save-action.browser.test.ts` theo `S/contracts/tests.md`, phần nút và ô cài đặt: lưu
      rồi ở lại bằng Enter thì Tab kế tiếp không về đầu trang; lời báo trong `role="status"`; focus giữ khi tên đổi; chọn rồi bỏ chọn ở ô cài đặt chỉ bằng bàn phím; axe ở sáng và tối cho
      trang item với từng giá trị và trang Project với ô đang mở; 360 px với ba nút và năm nút, tên dài nhất ở hai ngôn ngữ, nút cao ít
      nhất 40 px (FR-029, FR-030).
- [X] T025 [US1] Thêm E2E ca 1, 2, 8 của `S/contracts/tests.md` vào `e2e/content-item.spec.ts`, kèm hàm đặt giá trị (qua API, rồi
      `POST /utils/cache/clear`, research R7) và `afterAll` trả lại giá trị ban đầu. Ca 1 lưu bằng Enter rồi kiểm phím Tab ở cả ba trình duyệt (FR-029). Ca 2 và 8
      đếm số item qua API (SC-011). Thêm vào
      `e2e/settings-project.spec.ts`: vị trí của ô, bỏ chọn.

### Implementation for User Story 1

- [X] T026 [US1] Sửa `web/modules/content/routes/ItemRoute.vue` theo `S/contracts/web.md` §2: computed gọi `defaultSaveAction` với
      `settingsStore.settings?.bo_default_save_action`, `isSingleton`, `createAllowed`; nút chính chạy hành động đó; tên và tooltip kèm
      phím qua `translateShortcut` (Q-67 câu 1, 4). Một cờ riêng bật từ lúc bắt đầu lưu tới khi
      `router.push`, `router.replace` xong; bốn hàm lưu thoát khi cờ bật, nút chính ở trạng thái đang chạy (D-252.4). Cờ sau `saveAndAddNew` làm
      `isSavable` chỉ xét `hasEdits` khi đang tạo item mới (D-252.4). T022 xanh, trừ phần menu của T030.
- [X] T027 [P] [US1] Sửa `web/modules/settings/routes/project/ProjectRoute.vue` theo `S/contracts/web.md` §4 (Q-67 câu 3): bản sao của
      field đặt sau `default_language`, kèm ghi chú T019. T023 xanh.
- [X] T028 [US1] Sửa tên nút theo FR-009 ở các test nêu tại `S/research.md` R12: `web/modules/content/routes/ItemRoute.test.ts` (dòng 66,
      71, 73; dòng 132 là singleton, giữ "Save"), `e2e/content-item.spec.ts` (hàm `save`; ca singleton giữ "Save"),
      `e2e/content-filter-insensitive.spec.ts` (324, 336), `e2e/extensions-app.spec.ts` (100), `e2e/payload/items.spec.ts` (74, chỉ phần
      Backoffice). Không đổi gì khác trong các test đó. T024, T025 xanh.

**Checkpoint**: US1 chạy được ở `proxy-api`. Chưa phát hành riêng: thiếu US2 thì không còn cách "lưu rồi về danh sách" khi mặc định là
hành động khác.

## Phase 7: User Story 2 - Menu cạnh nút Save có đủ các cách lưu còn lại (Priority: P1, lượt 2)

**Goal**: menu bỏ mục đang là mặc định, có "Save and Quit" khi cần; sáu trang khác giữ đúng bốn mục cũ.

**Independent Test**: E2E ca 3 xanh; `web/components/SaveOptions.test.ts` cũ xanh mà không sửa.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T029 [P] [US2] Thêm vào `web/components/SaveOptions.test.ts`: với từng `defaultAction`, đúng mục và đúng thứ tự của bảng FR-012; "Save
      and Quit" phát `save-and-quit` một lần; kết hợp với `disabledOptions`. Ca cũ "the four options in Directus order" không sửa: không
      truyền prop thì vẫn bốn mục (FR-024).
- [X] T030 [US2] Thêm khối "spec 046 US2" vào `web/modules/content/routes/ItemRoute.test.ts`: các mục của menu theo từng giá trị, với item mới
      và item đã có; chọn "Save and Quit" thì `PATCH` rồi về danh sách; hai phím tắt như cũ với cả ba giá trị (FR-013); nút và menu của
      phiên bản không đổi với cả ba giá trị (FR-024).
- [X] T031 [P] [US2] Thêm vào `web/modules/content/default-save-action.browser.test.ts`: mở menu bằng bàn phím, chọn "Save and Quit", Esc trả
      focus về nút menu; axe ở sáng và tối khi menu mở.
- [X] T032 [US2] Thêm E2E ca 3 vào `e2e/content-item.spec.ts`.

### Implementation for User Story 2

- [X] T033 [US2] Sửa `web/components/SaveOptions.vue` theo `S/contracts/web.md` §3 (Q-67 câu 2, research R9): mục và sự kiện
      `save-and-quit` với icon `arrow_back` ở đầu, prop `defaultAction` mặc định `'save-and-quit'`. T029 xanh.
- [X] T034 [US2] Truyền `:default-action` và nghe `@save-and-quit` ở `web/modules/content/routes/ItemRoute.vue`. T030, T031, T032 xanh.

**Checkpoint**: US1 và US2 cùng xanh; đây là phần tối thiểu phát hành được.

## Phase 8: User Story 3 - Nút Save vẫn chạy đúng khi không làm được hành động mặc định (Priority: P2, lượt 2)

**Goal**: singleton, người không có quyền tạo, giá trị lạ, thiếu khóa và item không đọc lại được đều có kết quả đúng.

**Independent Test**: E2E ca 4, 5, 6, 7 xanh ở `proxy-api`.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T035 [US3] Thêm khối "spec 046 US3" vào `web/modules/content/routes/ItemRoute.test.ts`: không có quyền tạo (hành động, tên, menu);
      singleton với cả ba giá trị (ở lại trang, tên "Save", không có menu); chuỗi lạ, thiếu khóa, `settings` là `null` như phiên chia
      sẻ (không lỗi ở console); item mới mà `POST` trả 204: về danh sách, có lời báo, bằng nút, menu và phím tắt; item đã có mà `PATCH` trả 204: giữ như
      trước (FR-007a, FR-008, FR-010).
- [X] T036 [US3] Thêm E2E ca 4, 5, 6, 7 vào `e2e/content-item.spec.ts`. Ca 4 dùng một người chỉ có app access cộng quyền trên một collection
      của test (chứng minh FR-005) và một người không có quyền tạo; ca 6 bỏ khóa khỏi `GET /settings` bằng `page.route`; ca 7 dùng quyền
      đọc có điều kiện. Dọn user, role, policy trong `afterAll`.

### Implementation for User Story 3

- [X] T037 [US3] Sửa `saveAndStay` ở `web/modules/content/routes/ItemRoute.vue` (research R10): đang tạo item mới mà câu trả lời không có khóa
      chính thì tới `collectionRoute`. Các ca lùi về khác đã do T021 trả lời; chỗ nào còn đỏ thì sửa ở hàm đó. T035, T036 xanh.

**Checkpoint**: US1, US2, US3 xanh ở `proxy-api`.

## Phase 9: User Story 4 - Dùng chung DB với Directus (Priority: P3, phần web, lượt 2)

**Goal**: Directus app dùng được field mới; app Backoffice chạy đúng ở cả ba cấu hình.

**Independent Test**: `e2e/settings-cross-use.spec.ts` xanh ở `proxy-api`; `e2e/content-item.spec.ts` xanh ở `proxy-directus` và `cors`.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T038 [US4] Thêm vào `e2e/settings-cross-use.spec.ts` (`proxy-api`) ca D-252.1: Project Settings của Directus app hiện ô chọn ở cuối
      form với ba lựa chọn đã dịch, không có `$t:`; chọn "Save and Stay" và lưu được; nút Save ở trang item của Directus app vẫn về danh
      sách. Khác `S/research.md` R4 thì dừng.
- [X] T039 [US4] Chạy `e2e/content-item.spec.ts`, `e2e/settings-project.spec.ts` ở `proxy-directus` và `cors` (FR-022). Chỗ nào chỉ đỏ ở một
      cấu hình thì tìm nguyên nhân trong code, không bỏ qua ca đó.

**Checkpoint**: mọi user story xanh ở ba cấu hình.

## Phase 10: Polish và đóng lượt 2

- [X] T040 [P] Sửa mục "Tạo, sửa, xóa bản ghi" ở `web/docs/content/guides/content.md` và `web/docs/content/en/guides/content.md` (FR-027): ba
      giá trị và chỗ đổi, khi nào có hiệu lực (gồm trường hợp chờ cache tới 5 phút), hai trường hợp lùi về, nút Save tắt trên form vừa mở
      lại, bảng phím tắt lưu của trang item; sửa bước 3 về mũi tên cạnh nút lưu. Tên nút khớp chuỗi thật ở từng ngôn ngữ, không có chữ
      "Directus". `web/docs/content.test.ts` và `check-brand` xanh.
- [X] T041 Chạy `docs:shots` cho `e2e/docs-shots/content.shots.ts` ở hai ngôn ngữ. `content-2` không đổi vì icon giữ nguyên; ảnh nào đổi thì
      mở xem lại rồi thay. Không thêm ảnh mới.
      Kết quả (2026-12-31): 10 ảnh của trang Content (năm ảnh, hai ngôn ngữ), chỉ `content-2` bị ghi lại, khác vài pixel ở tay kéo của ô JSON do bản trình
      duyệt; giữ ảnh cũ.
- [X] T042 [P] Thêm recipe Q-67 vào `design-system/docs/component-specs.md` ngay sau Q-8, đúng khối ở `S/contracts/web.md` §6; sửa câu của
      Q-8 về nút Save và `SaveOptions` bằng ghi chú "(046: ...)".
- [X] T043 Rà spec và tài liệu cũ (BẮT BUỘC, FR-032): tìm chỗ nói về nút Save của trang item, menu lưu, `directus_settings`, Settings >
      Project và danh sách field của D-262 trong `specs/`, `docs/speckit/`, `SPECKIT-GUIDE.md`, `deploy/README.md`,
      `tests/parity/README.md`, `design-system/docs/`, `apps/web/src/docs`. Thêm ghi chú "(046: ...)" ít nhất ở
      `specs/014-content-module/spec.md` (FR-053), `specs/016-settings-module/spec.md` (FR-070), `specs/004-permissions/spec.md` (D-262),
      recipe Q-8. Chỗ nào không cần thì ghi kết quả rà ở đây.
      Kết quả (2026-12-31): ghi chú ở spec 014 (FR-053, Edge Cases "Item mới của collection chỉ có giá trị mặc định"), 016 (FR-070), 004 (D-262),
      recipe Q-8. `deploy/README.md` và `tests/parity/README.md` đã sửa ở lượt 1. Không cần sửa: spec 015, 016 phần user, file, role, policy,
      translation (các trang đó giữ nguyên nút và menu), 017, 018, 034, 035, 041, 042 (nút lưu của drawer và trang khác), 043 (thanh Save của
      Spreadsheet).
- [X] T044 Cập nhật `CLAUDE.md` (Active Technologies, Recent Changes) và `SPECKIT-GUIDE.md` (dòng 046 ở mục 5, ghi chú ở mục 6, mã D và
      recipe kế tiếp); chỉ stage phần của 046.
- [X] T045 Chạy `S/quickstart.md` §2 trên app thật, ở 1280 px và 360 px. Đo SC-001 (10 item liên tiếp, không mở menu, không phím tắt) và
      SC-005 (dưới 1 phút). Ghi cách đo và kết quả vào mục "Mốc" của `S/research.md`.
- [X] T046 Đóng lượt 2 và feature:
      1. Unit và browser test của `web`; `lint`, `typecheck`, `build`, `check-bundle` (so với mốc T002); ba lệnh kiểm của T017.
      2. E2E ở `proxy-api`, không sửa ngoài T028: `payload/items`, `content-versions`, `content-batch`, `content-layouts-bo`,
         `content-filter-insensitive`, `extensions-app`, `files-item`, `users-*`, `settings-roles-policies`,
         `settings-presets-translations`, `responsive`, `a11y`, `docs` (SC-003, SC-008).
      3. `S/spec.md`: Status; `S/checklists/requirements.md` không mục nào lùi.
      4. Commit `feat(web): the Save button runs the default save action (spec 046, D-252)` thẳng `main` khi CI của commit trước xanh; theo
         dõi CI tới khi xanh ở ba cấu hình.
      5. `graphify update .`.
      Kết quả: `f63b5e2d`, CI 52834750611 xanh ở ba cấu hình và ba trình duyệt. Job parity Postgres (phần 2) đỏ ở lần đầu vì MinIO chọn trúng cổng
      đang bận khi dựng môi trường, chưa test nào chạy; chạy lại thì xanh, và cổng console cố định từ `695ea985`.

---

## Dependencies & Execution Order

### Phase

```text
Phase 1 ─► Phase 2 ─► Phase 3 (US4, API) ─► Phase 4 (đóng lượt 1)
Phase 4 ─► Phase 5 (cổng, hàm chung) ─► Phase 6 (US1) ─► Phase 7 (US2) ─► Phase 8 (US3) ─► Phase 9 (US4, web) ─► Phase 10 (đóng)
```

US1, US2, US3 độc lập về chức năng sau Phase 5, nhưng cùng sửa `ItemRoute.vue`, `ItemRoute.test.ts` và `content-item.spec.ts`, nên làm lần
lượt.

### User story

| Story | Cần | Xong ở |
|-------|-----|--------|
| US4 (P3), phần API | T007, T008, T009 | lượt 1 |
| US1 (P1) | T007 (cột), T019, T021 | lượt 2 |
| US2 (P1) | T026 (hành động thật sự) | lượt 2 |
| US3 (P2) | T021, T026, T034 | lượt 2 |
| US4 (P3), phần web | US1, US2, US3 | lượt 2 |

US4 là P3 nhưng phần API làm trước: ba story kia cần cột và quyền đọc.

### Parallel Opportunities

- Phase 2: T003, T004, T005, T006; rồi T008, T009.
- Phase 3: T010, T011, T012, T013, T014, T015.
- Phase 5: T019, T020. Phase 6: T023, T024; T027 cùng lúc với T026.
- Phase 7: T029, T031. Phase 10: T040, T042.

## Parallel Example: Phase 2

```text
Task T003: test của migration trên SQLite trong bộ nhớ
Task T005: ca snapshot thiếu cột ở diff-kind.test.ts
Task T006: danh sách field đọc được ở libs/system-data/src/index.test.ts
```

## Implementation Strategy

### MVP

US1 cộng US2 (Phase 1 đến Phase 7). US1 là phần cốt lõi, nhưng không phát hành riêng: khi mặc định không phải quay về danh sách, menu phải
có "Save and Quit".

### Tăng dần

1. Lượt 1: cột, quyền đọc, đối chiếu. Admin thấy ô cài đặt ở cuối trang Project, nút Save chưa theo.
2. Lượt 2, làm ngay sau đó: nút, menu, các ca lùi về, ba cấu hình, tài liệu, đóng feature.

## Độ phủ yêu cầu

| Yêu cầu | Task |
|---------|------|
| FR-001, FR-002, FR-016 | T003, T007, T011 |
| FR-003, FR-004 | T023, T025, T027 |
| FR-005 | T006, T008, T011, T017, T036 |
| FR-006, FR-007 | T022, T026 |
| FR-007a | T035, T036, T037 |
| FR-008 | T020, T021, T035 |
| FR-009 | T022, T026, T028 |
| FR-010 | T020, T035, T036 |
| FR-011, FR-011a | T022, T025, T026 |
| FR-012 | T029, T030, T033, T034 |
| FR-013 | T030 |
| FR-014, FR-015 | T022, T025, T040 |
| FR-017 | T003, T004, T007, T010 |
| FR-018 | T003, T007, T019, T027, T038 |
| FR-019 | T011 (API nhận chuỗi lạ); T017, T046 (không file route, env hay `package.json` nào đổi) |
| FR-020 | T005, T009, T016 |
| FR-021 | T012 |
| FR-022 | T039 |
| FR-023 | đã đo (`S/research.md`); giữ bằng T003, T011, T012, T038 |
| FR-024 | T029, T030, T046 |
| FR-025 | T022, T046 |
| FR-026 | T019 |
| FR-027 | T040, T041 |
| FR-028 | T026, T027, T033, T042 |
| FR-029, FR-030 | T023, T024, T025, T031, T045, T046 (`responsive` có sẵn `/settings/project` và trang item) |
| FR-031 | các task Tests của mọi phase |
| FR-032 | T043 |
| D-252 đến D-252.4 | T013; D-252: T011, T016; D-252.1: T038; D-252.2: T022, T030; D-252.4: T022, T025 |
| SC-001, SC-005 | T045 |
| SC-002 | T020, T022, T030, T035 |
| SC-003, SC-008 | T046 |
| SC-004 | T022 |
| SC-006 | T011, T036 |
| SC-007 | T022 |
| SC-009 | T023, T024, T025, T031, T032, T036, T046 |
| SC-010 | T016, T017, T038 |
| SC-011 | T022, T025 |

## Notes

- `[P]` là khác file và không phụ thuộc task chưa xong.
- Kiểm test chạy đỏ trước khi viết code.
- Không sửa test hiện có để cho qua, trừ các danh sách version, danh sách field và tên nút nêu ở T004, T006, T010, T028.
