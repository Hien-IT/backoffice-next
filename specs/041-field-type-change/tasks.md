---

description: "Danh sách task cho feature 041: đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model"
---

# Tasks: Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model

**Input**: Tài liệu thiết kế trong `/specs/041-field-type-change/`

**Prerequisites**: `plan.md`, `spec.md` (D-234, recipe Q-59, bảng chuỗi và mười hai điểm của plan duyệt 2026-12-15; bốn
câu của lần rà checklist cùng ngày). Dùng thêm `research.md` (R1–R15, phép đo M1–M13), `contracts/` (`web.md`,
`tests.md`), `quickstart.md`, `checklists/` (`data-safety.md`, `api-compat.md`, `a11y.md`). Không có `data-model.md`:
feature không thêm bảng hay cột.

**Điều kiện bắt đầu**: tài liệu của 041 đã commit lên `main` (T001). Làm trên `main`, không branch; script `.specify`
cần `SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change`. `git add` theo đường dẫn, không `git add -A`/`.`, không
`stash`, `reset`, `checkout --`; không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ
dự án). Chỉ push khi CI của commit trước trên `main` đã xanh và `main` không có run CI đang chạy. Không sửa file dưới
`directus/`. Không sửa code trong `apps/api` (plan, Input): số đo buộc phải sửa thì dừng và báo chủ dự án (D-234.1).
Máy local: `PARITY_NO_BUILD=1`, `unset DOCKER_DEFAULT_PLATFORM`; với `-- <file>` thì `parity-tests:parity` cần
`TEST_DB=<vendor>` (`postgres`, `sqlite3`, `mysql`).

**Checklist còn mở** (người duyệt giữ ô đánh dấu, task không tự đánh dấu): `data-safety.md` CHK018 chờ số đo M1 (T011);
`a11y.md` CHK005 và CHK022 chờ số đo tương phản của lượt 2 (T054). `/speckit.implement` sẽ hỏi vì ba ô này còn trống.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Không endpoint thêm hay đổi. Hành vi có sẵn mà feature dựa vào: `PATCH /fields/:collection/:field` đổi kiểu và độ dài.
  Đối chiếu Directus với Backoffice: `parity/schema/field-type-change.test.ts` trên Postgres, SQLite, MySQL cho mọi cặp
  của bảng (FR-038). D-234 là khác biệt giao diện, một mục `doc` trong `tests/parity/accepted-differences.ts`.
- Web: mỗi file mới có unit test; hộp xác nhận và ô khóa có test trình duyệt (axe, bàn phím, sáng và tối); E2E ba cấu
  hình. Test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Earlier specs**: task rà các spec và tài liệu cũ là T060 (BẮT BUỘC, chủ dự án 2026-12-05).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (plan điểm 12, research R15). **Lượt 1 (đo và
parity)** = Phase 1 (Setup), 2 (bảng cặp kiểu và số đo M1–M13), 3 (US5: parity, bảng D-234, đóng lượt). **Lượt 2
(web)** = Phase 4 (nền của web), 5 (US1), 6 (US2), 7 (US3), 8 (US4), 9 (E2E), 10 (Polish, đóng lượt). Lượt 2 chỉ bắt
đầu khi T011 không có điểm dừng và CI của lượt 1 xanh. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, unit,
parity hoặc E2E liên quan, commit, push, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `web/` = `apps/web/src/`; `fd/` =
  `apps/web/src/modules/settings/routes/data-model/field-detail/`; `tc/` = `fd/type-change/` (thư mục mới); `e2e/` =
  `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` = `specs/041-field-type-change/`.
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port (`AdvancedSchema.vue`, `FieldDetail.vue`,
  `store/index.ts`, `store/alterations/standard.ts`) ghi `// Backoffice (spec 041, D-234): ...` và giữ dòng
  `Ported from`. Chuỗi giao diện và tài liệu trong app không có chữ Directus.
- "Bảng dừng" = bảng "Kết quả nào là khác giả thuyết" ở `cl/research.md` R10. Cột "Dừng và hỏi chủ dự án khi" đúng thì
  dừng ngay ở task đó, ghi kết quả, báo chủ dự án; không làm tiếp task phụ thuộc.
- Script đo của Phase 2 nằm ở thư mục scratchpad của phiên làm việc, không commit (như lần đo 2026-12-15). Cái được giữ
  lại là kết quả ở `cl/research.md` (mục "Kết quả đo lượt 1": vendor, request, dữ liệu mẫu, câu trả lời, kiểu và dữ liệu
  đọc lại ở cả hai app) và các ca tương ứng trong test parity (T015).
- Mỗi phép đo chạy trên môi trường parity (`pnpm nx run parity-tests:env-up --vendor=<vendor>`, Directus ở cổng 8155,
  Backoffice ở 8156), collection tạo riêng cho phép đo và xóa sau đó; không dừng container của phiên khác.

---

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu của 041 ở `main` trước khi đo và viết test.

- [x] T001 Kiểm `git status --short`: `specs/041-field-type-change/` chưa commit thì `git add
      specs/041-field-type-change` (chỉ đường dẫn đó) và commit `docs(041): spec, plan and tasks for field type change
      [skip ci]` với trailer Co-Authored-By; push cùng commit `feae1506` khi CI của commit trước trên `main` xanh và
      không có run đang chạy.

---

## Phase 2: Foundational (lượt 1): bảng cặp kiểu và số đo M1–M13

**Purpose**: một nguồn cho bảng cặp kiểu, và số đo cho mọi giả thuyết mà spec còn ghi "chưa đo".

**⚠️ CRITICAL**: xong phase này (T011 không có điểm dừng) mới viết test parity phần "sau M" và mới làm lượt 2.

- [x] T002 Tạo `tests/fixtures/field-type-change/pairs.json` theo `cl/contracts/web.md` "Bảng cặp kiểu": ba vendor
      `postgres`, `mysql`, `sqlite`; mỗi cặp có nhóm và, với nhóm 3, một `loss`; nội dung đúng bảng FR-009 và danh sách
      FR-011 của `cl/spec.md` (15 cặp nhóm 3 trên Postgres và MySQL, SQLite không có nhóm 2 và 3; 29 cặp nhóm 3 sau
      T011).
- [x] T003 Viết script đo (scratchpad, không commit) gọi cùng một chuỗi request ở Directus và Backoffice: tạo collection
      và field, chèn dữ liệu mẫu của `cl/contracts/tests.md` "Parity" (null, 0, số âm, số ở biên, số thập phân, chuỗi
      rỗng, chuỗi 300 ký tự, chuỗi không phải số, ngày giờ có phần giờ, json dài hơn 255 ký tự), `PATCH
      /fields/:collection/:field`, rồi đọc `/fields`, `/items` và catalog của database; so cả lời báo lỗi của hai app
      (chạy lần lượt với cùng tên như `ddlScenario` của 006; lời báo khác ngoài tên bảng tạm thì áp bảng dừng). Chạy thử
      một cặp đã đo (`string` sang `integer`) trên Postgres và so với kết quả 2026-12-15 ở
      `docs/speckit/041-field-type-change.md`.
- [x] T004 Đo M1 và M2 trên Postgres, MySQL, SQLite và ghi vào `cl/research.md` "Kết quả đo lượt 1": field có unique,
      index thường, index ghép của 030, index trigram của 030 (chỉ Postgres); đổi kiểu một cặp của mỗi nhóm và một lần
      chỉ đổi độ dài; đọc `is_unique`, `is_indexed`, catalog, `GET /backoffice/collections/:collection/indexes`; unique
      bị trùng sau khi làm tròn (`decimal` 1.5 và 2 sang `integer`). Với mỗi loại index và vendor ghi nhánh 1, 2 hay 3
      của R6 và index nào database không tạo được trên kiểu đích (FR-026). Đối chiếu bảng dừng (M1, M2).
- [x] T005 Đo M3, M4, M13 và ghi vào `cl/research.md`: field có mặc định với ba dạng payload (không có
      `default_value`, `default_value: null`, mặc định mới hợp kiểu); field NOT NULL với một cặp của mỗi nhóm, đọc lại
      `is_nullable`; một PATCH có cả đổi kiểu bị từ chối và `meta.note`, `meta.interface` (Postgres, MySQL): phần nào
      được giữ. Đối chiếu bảng dừng (M3, M4, M13).
- [x] T006 Đo M5 và M11 trên ba vendor và ghi vào `cl/research.md`: tăng và giảm `max_length` của `string` với dữ liệu
      vừa và không vừa độ dài mới, đọc lại độ dài và dữ liệu; `json` dài hơn 255 ký tự sang `string`; `integer`, `uuid`
      sang `string` độ dài nhỏ. Đối chiếu bảng dừng (M5, M11).
- [x] T007 Đo M6, M7, M12 và ghi vào `cl/research.md`: `dateTime` và `timestamp` đổi cho nhau khi phiên database không
      ở UTC (Postgres, MySQL); SQLite với đích `timestamp` kèm `special: ['cast-timestamp']`; payload thiếu
      `numeric_precision` và `numeric_scale` cho `decimal`, `float` trên ba vendor; chuỗi số nhiều chữ số thập phân sang
      `decimal` (với scale tự chọn) và `float`, chuỗi ngày giờ sang `date`, `time` (Postgres, MySQL). Đối chiếu bảng
      dừng (M6, M7, M12).
- [x] T008 Đo M9 và ghi vào `cl/research.md`: chạy script của T003 trên cả 156 cặp kiểu (như lần đo 2026-12-15) trên
      vendor `maria` và `mysql5`, so từng cặp của `pairs.json` (khóa `mysql`) với kết quả MySQL 8. Đối chiếu bảng dừng
      (M9).
- [x] T009 Đo M8 và ghi vào `cl/research.md`: preset của collection có filter và có sort trên field vừa đổi kiểu, mở
      lại trang danh sách (D-227); Environment Sync của 032 trên profile `sync` (Postgres): `POST /backoffice/sync/diff`
      rồi `apply` mang thay đổi kiểu sang node đích. Kết quả khác mong đợi: ghi vào tài liệu của T058, báo lại (bảng
      dừng, cột "Tự xử lý").
- [x] T010 Đo M10 một lần và ghi con số vào `cl/research.md`: `pnpm nx run benchmark:env-up`, rồi `seed()` của
      `tests/benchmark/src/seed-items.ts` (bảng `bench_articles`, 10 triệu dòng, Postgres) gọi từ script đo; thời gian
      của `string` sang `text` (`title`) và `integer` sang `bigInteger` (một cột `integer` thêm vào bảng, thời gian
      thêm cột ghi riêng), và việc đọc, ghi bị chặn trong lúc đó (FR-041).
      Sau khi đo: `cleanup()` của seed và `pnpm nx run benchmark:env-down`. Không thêm case
      benchmark.
- [x] T011 Tổng kết số đo ở cuối `cl/research.md`: một bảng M1–M13 với cột kết quả, khớp giả thuyết hay không, việc phải
      làm. **Có dòng chạm cột "Dừng và hỏi chủ dự án khi", Directus và Backoffice trả lời khác nhau ở một phép đo, hoặc
      một cặp của bảng cho kết quả khác nhóm của nó mà không phải ca M11, M12 (cặp nhóm 2 không bị từ chối, cặp nhóm 1
      mất dữ liệu, cặp SQLite sai) thì dừng tại đây và báo chủ dự án; chưa làm Phase 3 phần "sau M" và chưa làm lượt
      2.** Không có điểm dừng thì áp phần "Tự xử lý": cặp M11, M12 mất dữ liệu không báo (chỉ hai ca này, FR-009, phương
      án A) chuyển sang nhóm 3 trong `pairs.json`, `cl/spec.md` FR-009 và bảng `loss` của `cl/contracts/web.md`; field
      NOT NULL hoặc ô Length của một vendor phải khóa (M4, M5) thì thêm lý do khóa vào `cl/contracts/web.md` và báo lại;
      `maria`, `mysql5` giống MySQL 8 thì sửa FR-004 theo plan điểm 2; ghi nhánh đã chọn của R6 cho từng loại index và
      vendor vào `cl/research.md` R6 và quy tắc đủ của FR-026 vào `cl/spec.md`; điền kết quả mong đợi của các dòng "sau
      M" ở `cl/contracts/tests.md`. Báo chủ dự án rằng `checklists/data-safety.md` CHK018 đã có số đo để duyệt.

**Checkpoint**: mười ba kết quả đã ghi; không điểm dừng nào; `pairs.json`, spec và contracts khớp số đo.

---

## Phase 3: User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2, lượt 1)

**Goal**: cùng một request đổi kiểu trả lời giống nhau ở hai app trên ba vendor; app này đổi thì app kia đọc và ghi
đúng kiểu mới; D-234 có trong bộ đối chiếu.

**Independent Test**: `TEST_DB=<vendor> pnpm nx run parity-tests:parity -- schema/field-type-change` xanh trên
`postgres`, `sqlite3`, `mysql`; `parity/accepted-differences.test.ts` xanh.

### Tests for User Story 5 (MANDATORY) ⚠️

- [x] T012 [P] [US5] Thêm mục D-234 (loại `doc`, `feature: '041'`, lời văn theo bảng "Khác biệt so với Directus" của
      `cl/spec.md`) vào `tests/parity/accepted-differences.ts`; `parity/accepted-differences.test.ts` xanh.
- [x] T013 [US5] Viết `parity/schema/field-type-change.test.ts`. Mỗi ca so hai app chạy bằng `ddlScenario` của
      `parity/schema-management/ddl-scenario.ts` (006): `setup` dựng collection, field và dữ liệu mẫu qua Directus, các
      bước chạy ở Directus rồi ở Backoffice với cùng tên, so toàn bộ câu trả lời kể cả lời báo lỗi và cấu trúc database
      (FR-038, Nguyên tắc V). Khuôn chung `parity/schema/indexes.test.ts` (`getDbsToTest`; collection tạo riêng mỗi lần
      chạy; danh sách cặp đọc từ `tests/fixtures/field-type-change/pairs.json` theo `TEST_DB` (`sqlite3` → `sqlite`); dữ
      liệu mẫu nằm trong file test, giá trị `uuid` đặt sẵn vì D-192) với các ca nền của `cl/contracts/tests.md`
      "Parity": mỗi cặp với dữ liệu ép được; cặp nhóm 2 có một dòng không ép được (Postgres, MySQL: không 2xx; kiểu và
      dữ liệu đọc lại bằng trước khi gọi); cặp nhóm 3 theo `loss` và ngoại lệ đã đo của MySQL; mỗi cặp của danh sách
      SQLite; request thiếu `schema`; alias. Test chỉ gọi route có sẵn; `/fields` không đổi (FR-032, FR-033). Ca đỏ vì
      kết quả khác bảng FR-009, FR-011 hoặc vì hai app trả lời khác: không sửa giá trị mong đợi cho khớp, áp luật dừng
      của T011 (chỉ ca M11, M12 tự xử lý); dừng thì chưa làm T016, T017 và lượt 2.
- [x] T014 [US5] Thêm vào `parity/schema/field-type-change.test.ts` các ca hai app (FR-034, SC-007; khuôn
      `parity/schema-management/cross-use.test.ts`): đổi ở Backoffice rồi `GET /fields`, `GET /items`, `POST /items` ở
      Directus; chiều ngược lại; request đúng như giao diện gửi (`type`, `schema` với `default_value: null`,
      `meta.interface: null`, `meta.display: null`, `meta.special` theo kiểu mới); một query GraphQL sau khi đổi
      `string` sang `integer`.
- [x] T015 [US5] Thêm vào `parity/schema/field-type-change.test.ts` các ca "sau M" với kết quả mong đợi đã điền ở T011:
      mặc định (M3), NOT NULL (M4), tăng và giảm độ dài (M5), đích `string` với giá trị dài hơn độ dài (M11), chuỗi giữ
      nhiều thông tin hơn kiểu đích (M12), unique và index thường (M1), index ghép và trigram của 030 theo nhánh đã chọn
      của R6 (chỉ Backoffice, mô phỏng chuỗi request của web). Ca đỏ: như T013, áp luật dừng, không sửa giá trị
      mong đợi cho khớp.

### Implementation for User Story 5

- [x] T016 [US5] Đăng ký `schema/field-type-change.test.ts` trong `parity/suite.ts` (cùng bộ với `schema/indexes`), để
      CI chạy trên Postgres, SQLite, MySQL.

### Đóng lượt 1

- [x] T017 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p parity-tests`; `TEST_DB=postgres pnpm nx run
      parity-tests:parity -- schema/field-type-change schema/indexes`, lặp lại với `sqlite3` và `mysql`;
      `parity/accepted-differences.test.ts` xanh; sau khi stage, `git diff --cached --name-only -- apps/api directus`
      rỗng (FR-032, FR-035; `apps/api/project.json` là thay đổi cục bộ, không stage). Cập nhật `cl/spec.md` Status
      ("lượt 1 ... commit ...") và đoạn trạng thái của `docs/speckit/041-field-type-change.md`. `git add` theo đường dẫn
      (`tests/fixtures/field-type-change`, `tests/parity`, `specs/041-field-type-change`,
      `docs/speckit/041-field-type-change.md`; không hai file `project.json`); commit `test(parity): field type change
      on /fields for the three vendors (spec 041, lượt 1)` với trailer Co-Authored-By; push khi CI của commit trước
      xanh; theo dõi CI (`quality`, `parity` Postgres, MySQL, SQLite) xanh, sửa đỏ. `graphify update .`.

**Checkpoint lượt 1**: số đo và parity ở `main`, CI xanh; không code web, không code API nào đổi. Có điểm dừng ở T011
thì lượt 2 chờ chủ dự án.

---

## Phase 4: Foundational (lượt 2): nền của web

**Purpose**: recipe, vendor, bảng cặp kiểu và chuỗi mà mọi story của web dùng.

**Điều kiện**: T011 không có điểm dừng; CI của lượt 1 xanh. Đọc trước `design-system/README.md`,
`design-system/docs/component-specs.md` (Select, Alert, Modal, Q-27, Q-48), `design-system/docs/layout-patterns.md`
(đọc cả file, không chỉ phần Drawer), `design-system/qa/handoff-checklist.md`, `cl/contracts/web.md`.

- [x] T018 Chép recipe Q-59 đã duyệt (bốn câu, `cl/contracts/web.md` "Recipe Q-59") vào
      `design-system/docs/component-specs.md`, sau recipe cuối cùng hiện có.
- [x] T019 [P] Thêm ca vào `web/composables/use-environment-sync.test.ts`: `vendor` lấy từ `data.vendor` khi câu trả
      lời `ok`; `null` khi 404 và khi lỗi mạng; `available` không đổi; vẫn một request cho mỗi API.
- [x] T020 Sửa `web/composables/use-environment-sync.ts`: giữ thêm `vendor: Ref<string | null>` từ câu trả lời của
      `GET /backoffice/sync` (chữ ký ở `cl/contracts/web.md` "Nhận biết API và vendor"); nơi đang dùng `available`
      (`SettingsNavigation.vue`, `StatusRoute.vue`, `SyncRoute.vue`, `SyncExportRoute.vue`) không đổi.
- [x] T021 [P] Viết `tc/pairs.test.ts`: bảng TS bằng `tests/fixtures/field-type-change/pairs.json` (FR-012); mỗi vendor
      không có cặp nào của FR-010; SQLite không có nhóm 2, 3; mọi cặp nhóm 3 có `loss`, nhóm 1 và 2 không có;
      `float` sang `decimal` có ở `postgres`, `mysql`, không có ở `sqlite`.
- [x] T022 Viết `tc/pairs.ts`: kiểu `TypeChangeVendor`, `TypeChangeLoss`, bảng cặp và `targetsFor(vendor, type)` theo
      `cl/contracts/web.md` "Bảng cặp kiểu".
- [x] T023 [P] Thêm 35 key `type_change_*` (FR-036), cộng key lý do khóa thêm ở T011 nếu có, của `cl/contracts/web.md`
      "Chuỗi mới" vào `web/lang/overlay/en-US.ts` và `web/lang/overlay/vi-VN.ts` (key phẳng);
      `web/lang/overlay.test.ts`, `web/lang/keys.test.ts` và `check-brand` xanh.
- [x] T024 [P] Thêm prop `describedBy` cho trigger của `web/components/BoSelect.vue` (như `BoCombobox.vue`; attribute lạ
      hiện rơi vào `div` bọc ngoài) kèm ca trong `web/components/BoSelect.test.ts`; `BoSelect.browser.test.ts` hiện có
      vẫn xanh (mọi nơi dùng BoSelect); cập nhật mục Select của `design-system/docs/component-specs.md`.

**Checkpoint**: web biết vendor và bảng cặp kiểu; chưa màn nào đổi.

---

## Phase 5: User Story 1 - Đổi kiểu một field thường ngay trên Data Model (Priority: P1, lượt 2) 🎯 MVP

**Goal**: admin mở field thường đã có, chọn kiểu đích ở ô Type, xác nhận, lưu; cột đổi kiểu; database từ chối thì
drawer vẫn mở, lỗi hiện trong drawer, field giữ kiểu cũ.

**Independent Test**: unit `tc/`, `fd/store`, `FieldDetail`, `AdvancedSchema` xanh; tay: `cl/quickstart.md` bước đổi
`string` chứa `"42"` sang `integer` rồi mở trang Content.

### Tests for User Story 1 (MANDATORY) ⚠️

> Viết trước, chạy đỏ, rồi mới viết code.

- [x] T025 [P] [US1] Viết `tc/use-type-change.test.ts`: `targets` theo vendor với kiểu gốc đứng đầu; từng giá trị của
      `lock` (FR-001..FR-005) theo đúng thứ tự của `cl/contracts/web.md` "Lý do khóa" (`api`, `vendor`, `system`,
      `alias`, `relation`, `primary_key`, `auto_increment`, `generated`, `no_target`, cộng lý do thêm ở T011 nếu có);
      vendor `null` là `api`; field người dùng thêm vào `directus_users` là `system`; `lengthEditable`; field mới không
      bị `lock` (FR-006).
- [x] T026 [P] [US1] Viết `tc/payload.test.ts`: payload đổi kiểu luôn có `type` và `schema` (R3); `max_length` cho
      `string`, precision và scale mặc định cho `decimal`, `float`; `default_value: null` khi kiểu đổi (R4); interface
      và display `null` khi không hợp (R5); `cast-timestamp` cho đích `timestamp` (M7); không key thừa.
- [x] T027 [P] [US1] Thêm ca vào `fd/store/alterations.test.ts`: field đã có đổi kiểu thì special theo kiểu mới,
      interface và display `null` khi không hợp, mặc định `null` (FR-016, FR-017); chọn lại kiểu gốc trả về giá trị gốc
      (FR-018); snapshot hiện có của field mới không đổi (FR-006).
- [x] T028 [US1] Thêm ca vào `fd/store/index.test.ts`: `pendingTypeChange` khi đổi kiểu và `null` khi không đổi, kèm
      `defaultDropped`, `metaDropped`; `save()` gửi payload của T026; PATCH lỗi thì `save()` ném ra khi đang đổi kiểu và
      giữ hành vi cũ khi lưu thường; kiểu đọc lại khác kiểu gửi thì báo `type_change_not_applied` (FR-028); không có câu
      trả lời thì báo `type_change_unknown`, không báo thành công, đọc lại field (FR-031).
- [x] T029 [US1] Thêm ca vào `fd/FieldDetail.test.ts`: bấm lưu khi có `pendingTypeChange` thì mở hộp, chưa request nào
      (FR-019); Hủy không gửi gì; xác nhận gửi `PATCH /fields`; lỗi 400 và 500 giữ drawer mở, hiện tiêu đề
      `type_change_refused` và thông báo của database nguyên văn, giữ lựa chọn (FR-029); lưu không đổi kiểu không có hộp
      (FR-023); đang lưu thì nút lưu và nút xác nhận `loading`, không gửi lần hai (FR-031).
- [x] T030 [P] [US1] Viết `fd/advanced/AdvancedSchema.test.ts` (file mới): field đã có không bị khóa thì ô Type mở và
      chỉ có kiểu gốc cùng các kiểu đích của vendor (FR-008); ô Key khóa (FR-007); ô precision và scale của field
      `decimal`, `float` đã có giữ hành vi hiện nay (FR-015); field mới giữ danh sách kiểu như hiện nay.
- [x] T031 [P] [US1] Viết `tc/TypeChangeDialog.browser.test.ts`: hộp của một cặp nhóm 1 và một cặp nhóm 2 có tiêu đề kèm
      tên field, dòng "cũ thành mới" (trình đọc màn hình đọc `type_change_to`), câu `type_change_structure`, khối mặc
      định bị bỏ, khối interface và display bị bỏ, không có khối cảnh báo mất dữ liệu; bàn phím (mở thì focus ở Hủy, Tab
      ở trong hộp, Esc chỉ đóng hộp và focus về nút lưu của drawer, Enter ở nút danger xác nhận; FR-021); hộp không đếm
      số dòng bị ảnh hưởng (FR-022); axe sáng và tối sau khi animation xong.
- [x] T032 [P] [US1] Viết `fd/FieldDetail.browser.test.ts` (file mới): lỗi database trong drawer (`role="alert"`,
      tiêu đề `type_change_refused`, khối lời báo `tabindex="0"` có nhãn `type_change_database_message` cuộn được bằng
      phím mũi tên, focus không chuyển, lời báo dài không tràn ở cửa sổ rộng 375 px) và lỗi "chưa rõ kết quả"
      (`type_change_unknown`); axe sáng và tối sau khi animation xong (FR-029, FR-031, SC-008).

### Implementation for User Story 1

- [x] T033 [US1] Viết `tc/use-type-change.ts`: `lock`, `targets`, `lengthEditable` từ `useEnvironmentSync().vendor`,
      `tc/pairs.ts`, field gốc trong `fieldsStore` và `localType` (`cl/contracts/web.md` "Lý do khóa").
- [x] T034 [P] [US1] Viết `tc/payload.ts`: `typeChangePayload` theo `cl/contracts/web.md` "Thay đổi đang chờ và
      payload".
- [x] T035 [US1] Sửa `fd/store/alterations/standard.ts`: với field đã có, khi kiểu đổi thì mặc định, interface và
      display không hợp thành `null`; chọn lại kiểu gốc thì khôi phục giá trị gốc; field mới không đổi hành vi.
      (Lượt 2: viết ở `tc/alteration.ts`, gọi từ `update()` của `fd/store/index.ts`; `fd/store/alterations.test.ts` so
      từng file trong `store/alterations/` với nguồn Directus nên `standard.ts` giữ nguyên.)
- [x] T036 [US1] Sửa `fd/store/index.ts`: getter `pendingTypeChange`; `save()` dùng `typeChangePayload`, ném lỗi ra khi
      đang đổi kiểu, kiểm kiểu đọc lại (FR-028), phân biệt lỗi của database với không có câu trả lời (FR-031); thêm kiểu
      vào `fd/store/types.ts` nếu cần.
- [x] T037 [US1] Viết `tc/TypeChangeDialog.vue` trên `BoDialog`, `BoNotice`, `BoButton` theo recipe Q-59: mục 1 đến 4,
      6, 7 và 9 của `cl/contracts/web.md` "Hộp xác nhận"; nút Hủy được focus khi mở; nút danger có `loading`.
- [x] T038 [US1] Sửa `fd/advanced/AdvancedSchema.vue`: ô Type của field đã có lấy danh sách từ `targets` và mở khi
      `lock` là `null`; field mới và ô Key như hiện nay.
- [x] T039 [US1] Sửa `fd/FieldDetail.vue`: bấm lưu khi có `pendingTypeChange` thì mở `TypeChangeDialog`; xác nhận mới
      gọi `save()`; lỗi của lần lưu đổi kiểu hiện trong drawer (`role="alert"`, khối thông báo của database cuộn được
      bằng bàn phím với nhãn `type_change_database_message`, focus không chuyển) và drawer không đóng; không có câu trả
      lời thì hiện `type_change_unknown`; lưu xong thì danh sách field và các trang đang mở đọc kiểu mới mà không tải
      lại trang (FR-030).

**Checkpoint**: đổi kiểu nhóm 1 và nhóm 2 chạy được trong app trên field không có index; ca database từ chối giữ drawer.

---

## Phase 6: User Story 2 - Biết trước khi nào dữ liệu sẽ mất (Priority: P1, lượt 2)

**Goal**: cặp nhóm 3 và việc giảm độ dài có đúng một câu cảnh báo của mình trong hộp xác nhận; ô Length của field
`string` đã có sửa được.

**Independent Test**: unit và test trình duyệt xanh; tay: `decimal` 1.5 sang `integer` thấy câu làm tròn, sau khi lưu
giá trị là 2; Length 255 thành 100 có cảnh báo cắt chuỗi, thành 1000 thì không.

### Tests for User Story 2 (MANDATORY) ⚠️

- [x] T040 [US2] Thêm ca vào `fd/store/index.test.ts` và `tc/payload.test.ts`: `loss` của từng cặp nhóm 3 lấy từ bảng;
      lần lưu chỉ đổi độ dài (giảm là `truncate`, tăng là `null`); đích `string` từ kiểu khác với độ dài dưới 255 là
      `truncate` (FR-014); payload chỉ đổi độ dài có `schema.max_length`; nhóm 1 và 2 có `loss` `null` (SC-005).
- [x] T041 [US2] Thêm ca vào `tc/TypeChangeDialog.browser.test.ts`: mỗi giá trị của `TypeChangeLoss` hiện đúng chuỗi
      `type_change_loss_<loss>` trong khối `warning` (FR-020); hộp đổi độ dài dùng `type_change_length_title` và nêu độ
      dài cũ, mới; tăng độ dài không có khối cảnh báo; axe sáng và tối.
- [x] T042 [P] [US2] Thêm ca vào `fd/advanced/AdvancedSchema.test.ts`: ô Length của field `string` đã có sửa được khi
      `lengthEditable`; kiểu khác thì khóa như hiện nay; giới hạn giá trị như form tạo field (FR-013).

### Implementation for User Story 2

- [x] T043 [US2] Sửa `fd/store/index.ts` và `tc/payload.ts`: `pendingTypeChange.loss` và nhánh chỉ đổi độ dài theo
      `cl/contracts/web.md` "Thay đổi đang chờ và payload".
- [x] T044 [US2] Sửa `tc/TypeChangeDialog.vue`: mục 5 (khối cảnh báo mất dữ liệu) và tiêu đề, nút của lần lưu chỉ đổi
      độ dài.
- [x] T045 [US2] Sửa `fd/advanced/AdvancedSchema.vue`: ô Length mở theo `lengthEditable` (thay điều kiện
      `isExisting || type !== 'string'`).

**Checkpoint**: mọi cặp nhóm 3 và việc giảm độ dài có cảnh báo riêng; US1 vẫn xanh.

---

## Phase 7: User Story 3 - Field có index vẫn đổi kiểu được và index còn sau khi đổi (Priority: P2, lượt 2)

**Goal**: unique, index thường, index ghép và trigram của 030 tồn tại trở lại sau khi đổi kiểu theo nhánh của R6 đã
chọn ở T011 (nhánh 1 trên ba vendor); index bị bỏ theo FR-026 (không tồn tại được trên kiểu mới, hoặc trigram trên kiểu
không phải chuỗi, D2) được nêu tên trong hộp và bị bỏ; index không tạo lại được thì báo
bằng thông báo ở lại.

**Independent Test**: unit `tc/index-plan`, `fd/store` xanh; tay: field `integer` có unique và một index ghép đổi sang
`bigInteger`, thẻ Indexes còn index ghép sẵn sàng, thêm dòng trùng bị từ chối.

### Tests for User Story 3 (MANDATORY) ⚠️

- [x] T046 [P] [US3] Viết `tc/index-plan.test.ts`: trigram bị bỏ hẳn khi đích không phải `string`, `text`, cùng các
      index mà T011 ghi là không tạo được trên kiểu đích (FR-026); index bỏ trước và tạo lại theo nhánh của từng loại
      index và vendor; thứ tự các bước của R6; lần lưu chỉ đổi độ dài cũng có kế hoạch (FR-024).
- [x] T047 [US3] Thêm ca vào `fd/store/index.test.ts` và `fd/FieldDetail.test.ts` (FR-025): thứ tự request (bỏ index,
      PATCH, tạo lại); PATCH bị từ chối thì các index đã bỏ được tạo lại; một index tạo lại lỗi thì kiểu mới giữ nguyên,
      các index khác vẫn tạo tiếp, thông báo `type_change_index_failed` có tên index, lý do và `persist: true` (FR-027);
      thẻ Indexes tải lại sau khi lưu.
- [x] T048 [US3] Thêm ca vào `tc/TypeChangeDialog.browser.test.ts`: khối `type_change_indexes_dropped` với tên từng
      index trong `code`; tên index dài và nhiều index không tràn hộp ở cửa sổ rộng 375 px; axe sáng và tối.
- [x] T049 [P] [US3] Thêm ca vào `fd/FieldDetail.browser.test.ts`: thông báo `type_change_index_failed` với
      `persist: true` còn sau thời gian tự ẩn của `NoticeStack`, nằm trong vùng `role="status"`, đóng được bằng bàn
      phím; axe sáng và tối (FR-027, SC-008).

### Implementation for User Story 3

- [x] T050 [US3] Viết `tc/index-plan.ts`: từ field gốc, kiểu đích, vendor và danh sách của `useCollectionIndexes` tính
      index bỏ trước, index tạo lại, index bỏ hẳn (R6; nhánh 1 thì chỉ còn phần bỏ hẳn).
- [x] T051 [US3] Sửa `fd/store/index.ts`: `pendingTypeChange` có danh sách index bị bỏ hẳn; `save()` chạy các bước của
      `cl/contracts/web.md` "Luồng lưu" bằng route có sẵn (`PATCH /fields` với `is_unique`, `is_indexed`; `DELETE` và
      `POST /backoffice/collections/:collection/indexes`).
- [x] T052 [US3] Sửa `tc/TypeChangeDialog.vue` (mục 8) và `fd/FieldDetail.vue` (thông báo `persist` qua `notify`, tải
      lại thẻ Indexes của trang collection).

**Checkpoint**: SC-006 đạt ở unit; field có index đổi kiểu được trong app.

---

## Phase 8: User Story 4 - Ô bị khóa nói rõ vì sao (Priority: P2, lượt 2)

**Goal**: mỗi ô Type, ô Alias và ô Length bị khóa có một dòng lý do luôn hiện, đọc được không cần focus vào ô, đạt AA ở
sáng và tối.

**Independent Test**: unit và test trình duyệt của `AdvancedSchema` xanh; tay: `cl/quickstart.md` bước 10.

### Tests for User Story 4 (MANDATORY) ⚠️

- [x] T053 [US4] Thêm ca vào `fd/advanced/AdvancedSchema.test.ts`: với từng giá trị của `lock`, ô Type khóa và dòng lý
      do (FR-002) có đúng chuỗi `type_change_locked_*`, `id` cố định, nối vào ô Type bằng `describedBy` và vào ô Length
      chỉ khi ô Length cũng khóa; field alias có dòng `type_change_locked_alias` dưới ô Alias; field mới không có dòng
      lý do.
- [x] T054 [P] [US4] Viết `fd/advanced/AdvancedSchema.browser.test.ts`: ô khóa kèm lý do và danh sách của ô Type đang
      mở, axe sáng và tối trên nền của tab field detail; dòng lý do là chữ trong thứ tự đọc, không phải tooltip. Cặp màu
      mà axe báo chưa có trong bảng tương phản thì thêm vào `design-system/docs/migration-guide.md` nếu đạt, không đạt
      thì dừng và hỏi design owner. Báo chủ dự án kết quả để duyệt `checklists/a11y.md` CHK005, CHK022.

### Implementation for User Story 4

- [x] T055 [US4] Sửa `fd/advanced/AdvancedSchema.vue`: dòng lý do theo recipe Q-59 câu 1 dưới ô Type (và dưới ô Alias),
      dùng chung cho ô Length khi ô đó khóa vì cùng lý do.

**Checkpoint**: bốn loại field của Independent Test đều có lý do; API Directus chỉ thêm dòng `type_change_locked_api`.

---

## Phase 9: E2E (lượt 2)

**Purpose**: FR-039, SC-009 ở ba cấu hình.

- [x] T056 [P] Kiểm `e2e/helpers/allowed-paths.ts` và `web/test-utils/fetch.ts`: mọi request của 041
      (`GET /backoffice/sync`, `PATCH /fields`, route của 030) đã có trong danh sách; thiếu thì thêm.
- [x] T057 Viết `e2e/settings-data-model-field-type.spec.ts` theo bảng "E2E" của `cl/contracts/tests.md` (khuôn
      `e2e/settings-data-model-indexes.spec.ts`; collection tạo riêng mỗi lần chạy qua API, xóa sau khi chạy):
      `proxy-api` và `cors`: `string` sang `integer` với dữ liệu ép được (trang Content hiện số, không tải lại trang);
      có dòng `"abc"` (lỗi trong drawer, danh sách field vẫn `string`); `decimal` sang `integer` (câu làm tròn, 1.5
      thành 2); field có unique và index ghép sang `bigInteger` (thẻ Indexes, dòng trùng bị từ chối); giảm rồi tăng độ
      dài; `proxy-api`: Hủy ở hộp không gửi `PATCH /fields`; khóa chính, field m2o, field alias, field `csv` có dòng lý
      do; `proxy-directus` (FR-003): ô Type và ô Length khóa, chỉ có dòng `type_change_locked_api`, không request nào
      mới so với trước 041.

---

## Phase 10: Polish + đóng lượt 2

- [x] T058 [P] Thêm mục đổi kiểu vào `web/docs/content/guides/data-model.md` và
      `web/docs/content/en/guides/data-model.md` (FR-037): bảng cặp kiểu theo vendor, rủi ro của nhóm 3, các field bị
      khóa, giới hạn (FR-040..FR-042, MySQL không ở chế độ kiểm dữ liệu chặt, lúc index bị bỏ tạm, con số M10), các nơi
      dùng field không tự đổi theo kiểu mới (preset, quyền, flow, display template, field sắp xếp, field archive, field
      tên collection của m2a; kết quả M8); không chữ Directus; `web/docs/content.test.ts` xanh.
- [x] T059 Thêm ảnh hộp xác nhận vào `e2e/docs-shots/data-model.shots.ts` và chạy
      `pnpm --filter @backoffice/web-e2e docs:shots` cho tiếng Việt, rồi với `DOCS_LANG=en`; ảnh mới ở
      `web/docs/content/images` và `web/docs/content/images/en`; đặt lại ngôn ngữ của admin về `en-US` sau khi chạy.
      (Xong 2026-12-15, chủ dự án cho tải Chromium của Playwright: ảnh `data-model-3.png` ở hai ngôn ngữ, hộp xác nhận của
      `price` Số nguyên sang Số thực trên Postgres; chỉ chạy ca mới, `data-model-1` và `-2` không chụp lại.)
- [x] T060 [P] Rà spec và tài liệu cũ (BẮT BUỘC): tìm trong `specs/`, `docs/speckit/`, `SPECKIT-GUIDE.md`,
      `deploy/README.md`, `tests/parity/README.md`, `design-system/docs/` và `apps/web/src/docs` các câu về ô Type và ô
      Length của field đã có, `useEnvironmentSync`, thẻ Indexes và D-234; chỗ không còn đúng thì thêm ghi chú `(041:
      ...)` cạnh câu đó (dự kiến `specs/016-settings-module/spec.md` về form field, `specs/030-collection-indexes` về
      index bị bỏ và tạo lại khi đổi kiểu, `specs/032-environment-sync` về probe giữ thêm vendor); không có gì cần ghi
      chú thì ghi kết quả đó vào `cl/research.md`.
- [x] T061 [P] Cập nhật trạng thái 041: `docs/speckit/041-field-type-change.md` (đoạn trạng thái, các quyết định sau
      clarify, plan và lần rà checklist), dòng 041 ở `SPECKIT-GUIDE.md` mục 5 và 6, mục 041 ở "Active Technologies" và
      "Recent Changes" của `CLAUDE.md`, `cl/spec.md` Status.
- [ ] T062 Chạy phần kiểm tay của `cl/quickstart.md` (mười một bước, kể cả bước 10 bằng VoiceOver, chế độ tối, tiếng
      Việt, và SC-001 dưới 1 phút), thêm một bước tay cho US5 kịch bản 3: mở Directus app trên cùng database, field vừa
      đổi hiện kiểu mới và ô Type của Directus app vẫn khóa; ghi kết quả vào `cl/research.md`.
      (Lượt 2 chạy không người: chưa làm, ghi ở `cl/research.md` "Kết quả lượt 2".)
- [x] T063 Đóng lượt 2: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e` và `eslint apps/web-e2e`;
      `pnpm nx run web:test:unit -- type-change field-detail use-environment-sync lang`; `pnpm nx run web:test --
      --project browser type-change AdvancedSchema FieldDetail BoSelect`; `pnpm nx run web:build` và `web:check-bundle`;
      E2E `settings-data-model-field-type` và `settings-data-model-indexes` ở ba cấu hình theo `cl/quickstart.md` mục 3;
      parity `schema/field-type-change` trên Postgres nếu `pairs.json` đổi trong lượt 2. `git add` theo đường dẫn (không
      hai file `project.json`); sau khi stage, `git diff --cached --name-only -- apps/api directus` rỗng; commit
      `feat(web): change the type and length of an existing field in Data Model (spec 041, lượt 2)` với trailer
      Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `e2e-web`, `parity`) xanh, sửa đỏ.
      `graphify update .`. (Lượt 2: E2E không chạy tại máy, không có trình duyệt của Playwright; dựa vào CI `e2e-web`.
      `pairs.json` không đổi nên không chạy lại parity tại máy; CI 49481380837 xanh trừ `security` đã đỏ từ run lượt 1.)

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 (lượt 1). T011 là cổng: có điểm dừng thì chờ chủ dự án.
- Phase 4 cần T011 không có điểm dừng và T017 (CI lượt 1 xanh). Phase 5 cần Phase 4.
- Phase 6, 7, 8 cần Phase 5 (cùng sửa `fd/store/index.ts`, `tc/TypeChangeDialog.vue`, `fd/advanced/AdvancedSchema.vue`,
  nên làm lần lượt 6 → 7 → 8). Phase 9 cần Phase 5–8. Phase 10 cần Phase 9.

### User story

- **US5 (P2)**: làm trước, ở lượt 1, vì là phần đo và parity mà các story khác dựa vào; không phụ thuộc story nào.
- **US1 (P1)**: cần Phase 4. Là MVP của phần web.
- **US2 (P1)**: cần US1 (hộp xác nhận, `pendingTypeChange`).
- **US3 (P2)**: cần US1 và nhánh của R6 chọn ở T011.
- **US4 (P2)**: cần `lock` của T033; phần hiển thị độc lập với US2, US3.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `tc/pairs.ts` → `tc/use-type-change.ts`, `tc/payload.ts` → alteration → store → hộp xác nhận → `AdvancedSchema.vue` →
  `FieldDetail.vue`.
- Các task cùng sửa một file (T013–T015; T028, T040, T047; T032, T049; T037, T044, T052; T038, T045, T055) làm lần lượt.

### Parallel Opportunities

- Phase 2: không song song trên một máy (mỗi lần một môi trường parity).
- Phase 3: T012 song song với T013.
- Phase 4: T019, T021, T023, T024 song song.
- Phase 5: T025, T026, T027, T030, T031, T032 song song; T034 song song với T033.
- Phase 6: T042 song song với T040, T041.
- Phase 7: T046, T049 song song với T047, T048.
- Phase 8: T054 song song với T053.
- Phase 9: T056 song song với T057.
- Phase 10: T058, T060, T061 song song.

---

## Parallel Example: User Story 1

```bash
# Viết cùng lúc các test khác file của US1:
Task: "Viết tc/use-type-change.test.ts"
Task: "Viết tc/payload.test.ts"
Task: "Thêm ca vào fd/store/alterations.test.ts"
Task: "Viết fd/advanced/AdvancedSchema.test.ts"
Task: "Viết tc/TypeChangeDialog.browser.test.ts"
Task: "Viết fd/FieldDetail.browser.test.ts"
```

---

## Implementation Strategy

### Lượt 1 trước (Phase 1–3)

1. T001: tài liệu ở `main`.
2. T002–T011: bảng cặp kiểu và mười ba phép đo; **dừng ở T011 nếu có kết quả khác spec**.
3. T012–T017: parity trên ba vendor, mục D-234, commit, CI xanh.

### MVP của web (Phase 4–5)

1. Phase 4: recipe, vendor, bảng TS, chuỗi.
2. Phase 5 (US1): đổi kiểu với hộp xác nhận và lỗi trong drawer.
3. **Dừng và kiểm**: quickstart bước đổi `string` sang `integer`.

### Tăng dần

1. US2: cảnh báo mất dữ liệu và ô Length.
2. US3: index.
3. US4: dòng lý do khóa.
4. E2E, tài liệu, đóng lượt 2.

---

## Notes

- Không task nào sửa `apps/api`. Số đo buộc phải sửa thì đó là D-234.1: dừng, hỏi chủ dự án.
- Ca "sau M" của parity (T015) và nhánh index của web (T050, T051) lấy kết quả từ T011, không từ giả thuyết của R6.
- Ô đánh dấu của `checklists/` do người duyệt giữ; task chỉ báo khi có số đo cho mục còn mở.
- [Inference] Tên job CI (`quality`, `parity`, `e2e-web`) lấy theo các feature trước; kiểm lại bằng `gh run view` khi
  theo dõi.
- [Unverified] Database của E2E là Postgres theo profile `web`; kiểm khi viết T057 (`cl/contracts/tests.md`).

---

## Phase 11: Convergence

Thêm bởi `/speckit.converge` lần 1 (2026-12-15), sau lượt 2. Không task nào sửa `apps/api`.

- [x] T064 Sửa `save()` trong `fd/store/index.ts`: chỉ `TypeChangeError` là lỗi đổi kiểu; lỗi xảy ra sau khi PATCH đổi
      kiểu đã thành công (ví dụ `fieldsStore.hydrate` mất kết nối) đi theo đường của lần lưu thường, không báo "database
      từ chối, field giữ kiểu cũ"; ca mới trong `fd/store/index.test.ts` per FR-028, FR-029, FR-031 (contradicts)
- [x] T065 Sửa ô Length của field `string` đã có (`tc/payload.ts`, `fd/store/index.ts`): số lẻ đọc như API đọc (phần
      nguyên) nên có hộp xác nhận; giá trị không dùng được (0, số âm, ô đã xóa trống) nghĩa là giữ độ dài hiện tại và
      không nằm trong request; độ dài hiện tại không giới hạn (`max_length` null) đổi sang một độ dài có cảnh báo cắt
      chuỗi; ca mới trong `tc/payload.test.ts`, `fd/store/index.test.ts` per FR-013, FR-014, FR-019, FR-023 (contradicts)
- [x] T066 Sửa `tc/index-plan.ts`: trên MySQL `is_indexed` chỉ do index không unique có field ở cột đầu, nên index
      thường của field được nêu tên và bỏ trước khi index ghép 030 có field ở cột sau hoặc là unique; ca mới trong
      `tc/index-plan.test.ts`; đo bằng một ca parity MySQL (chỉ Backoffice, chuỗi request của web) trong
      `tests/parity/src/schema/field-type-change.test.ts` per FR-024, FR-026 (partial)
- [x] T067 Thêm vào ca `string` → `integer` của `e2e/settings-data-model-field-type.spec.ts` bước mở trang Content của
      collection và form item từ menu, không tải lại trang: bảng hiện 12 và 34, ô của field trong form là ô số per
      FR-030, FR-039, contracts/tests.md "E2E" (partial)
- [x] T068 Coi chuỗi rỗng là trống trong `tc/payload.ts` khi đổi kiểu: mặc định gõ rồi xóa thì hộp nêu mặc định cũ bị bỏ
      và request gửi `null`; precision và scale đã xóa lấy mặc định; form tạo field không đổi; ca mới trong
      `tc/payload.test.ts` per FR-015, FR-017 (partial)
- [x] T069 [P] Thêm vào test trình duyệt các trạng thái còn thiếu: axe sáng và tối cho lỗi "chưa rõ kết quả" và cho toast
      index chưa tạo lại (`fd/FieldDetail.browser.test.ts`), tên index dài trong hộp ở cửa sổ rộng 375 px
      (`tc/TypeChangeDialog.browser.test.ts`) per SC-008, contracts/tests.md "Test trình duyệt" (partial)
- [x] T070 [P] Thêm vào `tests/parity/src/schema/field-type-change.test.ts` các ca MySQL từ chối còn thiếu của nhóm 3:
      `string`, `text` → `float` có số lớn hơn cột `float(10,5)`, `string` → `time` có múi giờ; Postgres 200 với dữ liệu
      của bảng M12 per FR-038, contracts/tests.md dòng "Cặp nhóm 3" (partial)
- [x] T071 [P] Kiểm request ở `proxy-directus` trong `e2e/settings-data-model-field-type.spec.ts`: mở drawer của field đã
      có chỉ gửi `GET /fields/:collection/:field` như trước 041, cộng tối đa một `GET /backoffice/sync` ở cửa sổ dưới
      1280 px per FR-003, SC-009, contracts/tests.md "E2E" (partial)
      (Chủ dự án chấp nhận 2026-12-15: dưới 1280 px menu Settings nằm trong drawer chưa mở, nên probe của 032 có thể chạy
      khi mở field; FR-003, SC-009, `contracts/web.md` và `contracts/tests.md` sửa lời, code không đổi. Chạy tại máy với
      Directus 11.17.4: 1280 px không có request thừa, 768 px có một, mở field thứ hai không hỏi lại.)
- [x] T072 Sửa `type-change/save.ts`: lệnh bỏ index ở bước 1 không nhận được câu trả lời thì index đó vẫn được tạo lại, hoặc
      được báo tên khi không tạo lại được, per FR-027 (partial; chủ dự án 2026-12-15 "sửa luôn"); ca đỏ rồi xanh trong
      `fd/store/index.test.ts` cho index của 030 và cho unique của field.
