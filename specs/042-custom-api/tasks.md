---

description: "Danh sách task cho feature 042: Custom API, endpoint do admin định nghĩa bằng SQL có tham số"
---

# Tasks: Custom API (endpoint do admin định nghĩa bằng SQL có tham số)

**Input**: Tài liệu thiết kế trong `/specs/042-custom-api/`

**Prerequisites**: `plan.md`, `spec.md` (23 điểm của plan và sáu khác biệt D-237..D-237.5 duyệt 2026-12-19; recipe Q-60
duyệt 2026-12-19 sau lượt 2). Dùng thêm `research.md` (R1–R19, số đo M-1..M-17, mọi dòng "chưa đo"), `data-model.md`, `contracts/`
(`api.md`, `sync.md`, `web.md`, `tests.md`), `quickstart.md`, `checklists/` (`security.md`, `api-compat.md`,
`multi-instance.md`, `a11y.md`).

**Trạng thái**: soạn 2026-12-19 từ tài liệu thiết kế; chưa dòng code nào được viết, chưa test nào chạy, chưa số đo nào
có. Mọi hành vi trên Postgres và MySQL là [Unverified] tới khi Phase 2 đo.

**Điều kiện bắt đầu**: tài liệu của 042 đã commit lên `main` (T001). Làm trên `main`, không branch; script `.specify`
cần `SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api`. `git add` theo đường dẫn, không `git add -A`/`.`, không `stash`,
`reset`, `checkout --`; không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).
Chỉ push khi CI của commit trước trên `main` đã xanh và `main` không có run CI đang chạy. Không sửa file dưới
`directus/`. Máy local: `PARITY_NO_BUILD=1`, `unset DOCKER_DEFAULT_PLATFORM`; với `-- <file>` thì `parity-tests:parity`
cần `TEST_DB=<vendor>` (`postgres`, `sqlite3`, `mysql`); không dừng container của phiên khác.

**Checklist còn mở** (người duyệt giữ ô đánh dấu, task không tự đánh dấu): `security.md` CHK048 chờ số đo M-17 (T011);
`a11y.md` CHK006 và CHK010 chờ câu 15 và 14 của Q-60 (T074; hai câu đã được trả lời 2026-12-19, người duyệt checklist đánh dấu). `/speckit.implement` sẽ hỏi vì ba ô này còn trống.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: sáu route `/backoffice/custom-apis*` và `/api/*` (GET, POST, PATCH), chỉ Backoffice (D-237 `http`;
  Directus 404 là [Inference] tới khi T055 đo). Đối chiếu ở cả hai app: `parity/custom-api/routes.test.ts`; phần còn lại
  của suite đo Backoffice trên Postgres, SQLite, MySQL.
- Hành vi có sẵn bị chạm (code port): `PoliciesService.deleteMany` (R11), `sync/*` (R14), danh sách loại khỏi GraphQL,
  `app-pipeline.ts`. Các suite `permissions`, `sync`, `graphql`, `schema/overview`, `bootstrap` có sẵn phải xanh, không
  sửa kỳ vọng ngoài chỗ nêu ở task.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Earlier specs**: task rà các spec và tài liệu cũ là T105 (BẮT BUỘC, chủ dự án 2026-12-05).

**Organization**: Task nhóm theo user story, xếp theo ba lượt commit (plan "Ba lượt", research R19).
**Lượt 1 (đo và API đọc)** = Phase 1 (Setup), 2 (số đo và nền), 3 (US1), 4 (US2), 5 (US4), 6 (US5), 7 (US7, đóng
lượt). **Lượt 2 (API ghi và sync)** = Phase 8 (US3), 9 (US6, đóng lượt). **Lượt 3 (web và docs)** = Phase 10 (cổng
Q-60 và nền web), 11 (US1 web), 12 (US3 web), 13 (US4 web), 14 (US5 và US6 web), 15 (E2E), 16 (docs, Polish, đóng
lượt). Lượt 2 chỉ bắt đầu khi T011 và T033a không có điểm dừng và CI của lượt 1 xanh. Lượt 3 chỉ bắt đầu sau khi design
owner duyệt Q-60 (T073 hỏi, T074 ghi). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, unit, parity hoặc E2E liên quan,
commit, push, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `ca/` = `apps/api/src/custom-api/` (thư mục mới); `web/` =
  `apps/web/src/`; `cr/` = `apps/web/src/modules/settings/routes/custom-apis/` (thư mục mới); `e2e/` =
  `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` = `specs/042-custom-api/`.
- "data-model `X.y`" = định nghĩa của trường `y` ở mục `X` của `cl/data-model.md` (`backoffice_endpoints`, `Tham số`,
  `Bước`). Luật của trường nằm ở đó; task không chép lại. `X.y`, `.z` trong một câu là `X.y` và `X.z`. Task viết
  code trích trường nó thực thi; task test trích trường nó kiểm.
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 042, D-237): ...` và
  giữ dòng `Ported from`. Chuỗi giao diện và tài liệu trong app không có chữ Directus.
- "Bảng dừng" = cột "Mong đợi" của bảng số đo ở cuối `cl/research.md`. Kết quả khác cột đó: dừng ngay ở task đó, ghi kết
  quả, báo chủ dự án; không làm tiếp task phụ thuộc. Ba trường hợp chủ dự án nêu rõ: chế độ chỉ đọc không chặn được lệnh
  ghi trên một vendor (M-1, M-7, M-8); không đặt được timeout (M-3); extension tên `api` thắng route mới (M-13).
- Script đo của Phase 2 nằm ở thư mục scratchpad của phiên làm việc, không commit (như 041). Cái được giữ lại là kết quả
  ở `cl/research.md` (cột "Kết quả" của bảng số đo: vendor, câu lệnh, câu trả lời của driver) và các ca tương ứng trong
  unit test và parity.
- Số đo chạy trên database của môi trường parity (`pnpm nx run parity-tests:env-up --vendor=<vendor>`) và một tệp
  SQLite tạm; bảng tạo riêng cho phép đo và xóa sau đó.

---

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu của 042 ở `main` trước khi đo và viết code.

- [X] T001 Kiểm `git status --short`: `specs/042-custom-api/` chưa commit thì `git add specs/042-custom-api` (không hai
      file `project.json`), commit `docs(042): spec, plan, tasks and checklists for Custom API [skip ci]` với trailer
      Co-Authored-By, push khi `main` không có run CI đang chạy.
- [X] T002 Đọc trước khi viết code của lượt 1 và ghi vào `cl/research.md` mọi chỗ khác với điều R1–R13 đã nêu:
      `apps/api/src/database/backoffice-migrations/20261205B-create-backoffice-tokens.ts`,
      `apps/api/src/controllers/backoffice-password-policies.controller.ts`,
      `apps/api/src/services/backoffice-password-policies.service.ts`, `apps/api/src/utils/url-import.ts`,
      `apps/api/src/middleware/url-import-cache-guard.ts`, `apps/api/src/status/status.ts` (`errorCode`),
      `apps/api/src/flows.ts` (kênh bus `flows`).

---

## Phase 2: Số đo và nền (lượt 1, chặn mọi user story)

**Purpose**: số đo M-1..M-12 và M-17 có trước code phụ thuộc; bảng, cờ và system collection có trước mọi route.

**⚠️ CRITICAL**: T011 có điểm dừng thì không làm Phase 3 trở đi; báo chủ dự án.

### Số đo (script ở scratchpad, kết quả ở `cl/research.md`)

- [X] T003 Viết script đo (scratchpad, không commit) dùng `knex` của repo, nối tới Postgres và MySQL của môi trường
      parity và một tệp SQLite tạm; mỗi phép đo in vendor, câu lệnh, kết quả thô của driver. Đường nối và tài khoản lấy
      từ `tests/parity/env/<vendor>.env`.
- [X] T004 Đo M-1 và M-7 và ghi vào bảng số đo của `cl/research.md`: `insert`, `update`, CTE có `delete … returning`,
      `query_to_xml('delete …')` (Postgres), `select … into outfile` (MySQL) trong transaction `readOnly` của Knex; bảng
      nguyên sau mỗi ca. Áp bảng dừng.
- [X] T005 Đo M-8 và ghi vào `cl/research.md`: `PRAGMA query_only` trên SQLite với nhiều request đồng thời, pool mặc
      định và `DB_POOL__MAX=2`; `PRAGMA` tắt lại được sau câu lỗi. Áp bảng dừng.
- [X] T006 Đo M-2 và M-11 và ghi vào `cl/research.md`: hai câu lệnh trong một lần `knex.raw`, có và không có bind, trên
      Postgres có và không có `queryMode: 'extended'`; `\?` và `\:name` ra chữ trên ba vendor.
- [X] T007 Đo M-3 và M-12 và ghi vào `cl/research.md`: đặt và hết timeout cho `select` và lệnh ghi (Postgres
      `set_config('statement_timeout', …, true)`; MySQL hai ứng viên của R9, chọn một; SQLite `interrupt()`), connection
      dùng lại được; không đặt timeout nào khi giá trị là -1 (data-model `backoffice_endpoints.timeout`); hủy câu lệnh
      khi người gọi ngắt. Áp bảng dừng.
- [X] T008 Đo M-9 và M-10 và ghi vào `cl/research.md`: câu bọc `select * from (<sql>) as t limit :__limit` với `select`
      thường và CTE trên Postgres, MySQL; `in (:ids)` sau khi tách thành nhiều bind trên ba vendor.
- [X] T009 Đo M-4, M-5 và M-6 và ghi vào `cl/research.md` (dùng ở lượt 2): số dòng bị ảnh hưởng qua `knex.raw`;
      `RETURNING` và `last_insert_id()` giữa hai bước; rollback khi vượt khoảng; hai request khóa lẫn nhau.
- [X] T010 Đo M-17 trên Postgres và ghi vào `cl/research.md`: tạo, sửa, xóa một dòng `backoffice_password_policies` qua
      API có ghi `directus_activity`, `directus_revisions` không; ghi cả việc revision có chứa nội dung dòng không.
- [X] T011 Cổng số đo: so từng dòng M-1..M-12, M-17 với cột "Mong đợi"; có dòng khác thì dừng, báo chủ dự án, không làm
      tiếp. Không dòng nào khác: sửa trong `cl/spec.md` các nhãn [Unverified] đã có số đo (FR-022, FR-032, FR-034, G-6)
      và câu Assumptions về activity theo M-17; ghi kết quả M-17 cho người duyệt `security.md` CHK048.

### Tests (MANDATORY) ⚠️

- [X] T012 [P] Viết `apps/api/src/database/backoffice-migrations/20261219A-create-backoffice-endpoints.test.ts` (đổi
      tiền tố theo ngày viết): bảng có đúng các cột của data-model `backoffice_endpoints` (`id`, `name`, `method`,
      `path`, `path_shape`, `status`, `params`, `sql`, `steps`, `policies`, `row_limit`, `timeout`, `date_created`,
      `user_created`, `date_updated`, `user_updated`), hai unique `(method, path)` và `(method, path_shape)`, không
      khóa ngoại; chạy lại không lỗi.
- [X] T013 [P] Thêm ca vào `libs/env/src/lib/directus-compat.test.ts` (nơi có ca của D-236):
      `BACKOFFICE_CUSTOM_API_ENABLED` mặc định `false`, kiểu boolean; và vào
      `libs/system-data/src/collections/index.test.ts`: `backoffice_endpoints` là system collection ẩn.
- [X] T014 [P] Viết `ca/enabled.test.ts`: `isCustomApiEnabled()` chỉ đúng khi biến là `true`; `isSupportedVendor()` đúng
      với `postgres`, `mysql`, `sqlite` và sai với vendor khác.

### Implementation

- [X] T015 Viết migration `apps/api/src/database/backoffice-migrations/20261219A-create-backoffice-endpoints.ts` theo
      khuôn `20261205B-create-backoffice-tokens.ts` (`hasTable`, `up` only) với các cột của data-model
      `backoffice_endpoints.id`, `.name`, `.method`, `.path`, `.path_shape`, `.status`, `.params`, `.sql`, `.steps`,
      `.policies`, `.row_limit`, `.timeout`, `.date_created`, `.user_created`, `.date_updated`, `.user_updated` và hai
      unique `(method, path)`, `(method, path_shape)`; đăng ký
      trong `apps/api/src/database/backoffice-migrations/index.ts` và thêm version vào các test có danh sách version
      (`run.test.ts` và test cùng thư mục).
- [X] T016 [P] Thêm `BACKOFFICE_CUSTOM_API_ENABLED` vào `libs/env/src/constants/defaults.ts` (`false`) và
      `libs/env/src/constants/type-map.ts` (`'boolean'`), cạnh mục của D-236.
- [X] T017 [P] Thêm `backoffice_endpoints` (`hidden: true`) vào `libs/system-data/src/collections/collections.yaml`;
      thêm bảng vào danh sách loại khỏi GraphQL ở `apps/api/src/services/graphql/schema/index.ts`.
- [X] T018 Viết `ca/enabled.ts` (`isCustomApiEnabled`, `isSupportedVendor`) theo khuôn `api/utils/url-import.ts`.
- [X] T019 [P] Ẩn `backoffice_endpoints` ở web như các bảng `backoffice_*` khác: `web/stores/collections.ts` và
      `web/modules/settings/routes/data-model/CollectionsRoute.vue`, kèm ca trong test có sẵn của hai file. Làm ở lượt 1
      để danh sách Data Model không đổi khi bảng xuất hiện (SC-013). [Inference] hai chỗ này là đủ; R1 nêu số dòng.

**Checkpoint**: số đo có trong research, bảng tạo được, cờ đọc được; chưa route nào.

---

## Phase 3: User Story 1 - Admin tạo endpoint GET, chạy thử và cho user gọi, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: với cờ bật, admin tạo một endpoint GET có tham số qua API, chạy thử câu đang soạn, lưu; user có policy gọi
`/api/<path>` nhận `{ data: [...] }`.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/read` xanh, lặp lại với `sqlite3`
và `mysql`; tay: kịch bản 1 của `cl/quickstart.md` bằng `curl`.

### Tests for User Story 1 (MANDATORY) ⚠️

> Viết trước, chạy đỏ rồi mới viết code.

- [X] T020 [P] [US1] Viết `parity/custom-api/read.test.ts` theo dòng `read.test.ts` của `cl/contracts/tests.md`: GET đọc
      đúng dòng; tham số path, query, mảng, mặc định; 400 nêu tên tham số; giới hạn số dòng; timeout → 500 chỉ có mã;
      lệnh ghi trong GET bị database từ chối và bảng nguyên (SC-003); chạy thử: bảng, tối đa 20 dòng, lỗi của database
      là 400 `INVALID_QUERY` trong `errors` và chỉ ở route này.
- [X] T021 [P] [US1] Viết `parity/custom-api/definitions.test.ts`, phần CRUD: tạo, đọc, sửa, xóa chỉ admin; trùng
      `(method, path)` và trùng hình dạng path bị 400; `/items/backoffice_endpoints` 403.
- [X] T022 [P] [US1] Viết `ca/path.test.ts` theo mục `custom-api/path.ts` của `cl/contracts/tests.md` (dạng path, giá
      trị của data-model `backoffice_endpoints.path_shape`, so khớp, đoạn chữ thắng đoạn tham số, FR-011a; endpoint
      `inactive` không tham gia so khớp, FR-008).
- [X] T023 [P] [US1] Viết `ca/params.test.ts`, phần kiểu và giá trị: từng `type`, `array`, `max_items`, `required`,
      `default`, `min`, `max`, `max_length` của data-model `Tham số`; `date` là chuỗi ISO 8601 bind nguyên chuỗi; lỗi
      nêu tên tham số.
- [X] T024 [P] [US1] Viết `ca/runner.test.ts`, phần đọc (SQLite thật): câu bọc và giới hạn theo data-model
      `backoffice_endpoints.row_limit` (-1, `QUERY_LIMIT_MAX`); lệnh ghi trong GET bị từ chối và bảng nguyên; `PRAGMA`
      tắt lại cả khi câu lỗi; timeout và timeout -1; hủy câu lệnh khi người gọi ngắt kết nối (cách của M-12); bind mảng; `runTest` tối đa
      20 dòng và trả thông báo của database.
- [X] T025 [P] [US1] Viết `ca/definitions.test.ts`: nạp một lần; `reload` qua bus xóa cache; đối tượng đã lấy không đổi
      sau `reload`; nạp lại sau 60 giây với đồng hồ giả (FR-063); endpoint `inactive` không được so khớp: request
      rơi xuống endpoint đang bật khác khớp path, không có thì không khớp (FR-008).
- [X] T026 [P] [US1] Viết `api/services/backoffice-endpoints.service.test.ts`: `createOne`, `updateOne` chuẩn hóa ba cột
      JSON thành mảng, ghi `path_shape`, sinh `id` v4, từ chối `path_shape` gửi từ ngoài; mỗi lần ghi phát `reload`;
      giá trị sai của data-model `backoffice_endpoints.name`, `.method`, `.status`, `.row_limit`, `.timeout` bị từ chối
      với `type` tương ứng.
- [X] T027 [P] [US1] Viết `api/controllers/backoffice-custom-apis.controller.test.ts` (supertest) cho sáu route quản lý:
      dạng câu trả lời của `cl/contracts/api.md`, `res.locals.cache` là `false`, route `test` trả 200 với
      `rows`, `duration_ms` và 400 `INVALID_QUERY` kèm `database_code` khi database báo lỗi hoặc hết timeout.
- [X] T028 [P] [US1] Viết `api/controllers/custom-api.controller.test.ts`, phần GET: khớp path, kiểm tham số, trả
      `{ data }`, `res.locals.cache` là `false`, GET không ghi dòng log riêng.

### Implementation for User Story 1

- [X] T029 [P] [US1] Viết `ca/path.ts`: kiểm dạng của data-model `backoffice_endpoints.path`, tính
      `backoffice_endpoints.path_shape`, biên dịch và so khớp chỉ trong các endpoint có
      `backoffice_endpoints.status` là `active` (R6, FR-008).
- [X] T030 [P] [US1] Viết `ca/params.ts`: dựng schema Joi theo data-model `Tham số.name`, `.in`, `.type`, `.array`,
      `.max_items`, `.required`, `.default`, `.min`, `.max`, `.max_length` và tách mảng thành các bind
      `__<tham số>_<i>` (R7).
- [X] T031 [US1] Viết `ca/runner.ts`, phần đọc: `runRead` và `runTest` chạy câu của data-model
      `backoffice_endpoints.sql` trong transaction chỉ đọc theo vendor, câu bọc với giới hạn của
      `backoffice_endpoints.row_limit`, `queryMode: 'extended'` trên Postgres, timeout của
      `backoffice_endpoints.timeout` và hủy theo cách T007 chọn, `destroyOnDisconnect` (R9). Phụ thuộc T004–T008.
- [X] T032 [US1] Viết `ca/definitions.ts`: cache định nghĩa của tiến trình, kênh bus `backoffice-custom-api`, nạp lại
      sau 60 giây ở lần gọi đầu tiên (R5); `subscribe` kênh trong `apps/api/src/app.ts`.
- [X] T033 [US1] Viết `api/services/backoffice-endpoints.service.ts` (kế thừa `ItemsService`, `withCasts` cho ba cột
      JSON; `validate()` gom lỗi theo luật của data-model `backoffice_endpoints.name`, `.method`, `.path`, `.status`,
      `.params`, `.sql`, `.steps`, `.policies`, `.row_limit`, `.timeout`; sinh `.id`, ghi `.path_shape`; R3) và hai
      controller `api/controllers/backoffice-custom-apis.controller.ts`, `api/controllers/custom-api.controller.ts`
      (GET; endpoint POST, PATCH đã lưu trả 404 `ROUTE_NOT_FOUND` tới T065, ghi chú `shortcut:`); đăng ký trong
      `apps/api/src/app.module.ts` và `apps/api/src/providers.ts`.
- [X] T033a [US1] Cổng thứ tự route: đo M-13, M-14, M-15 với API local và một extension endpoint tạm tên `api` (không
      commit), ghi vào `cl/research.md` và mục `HEAD`, `OPTIONS` của `cl/contracts/api.md`; thêm vào
      `api/controllers/custom-api.controller.test.ts` ca `HEAD`, `OPTIONS` theo kết quả M-14. Áp bảng dừng cho M-13:
      extension thắng route mới thì dừng, báo chủ dự án.
- [X] T034 [US1] Thêm mục của sáu route quản lý và `GET /api/{path}` vào
      `apps/web/src/docs/api/supplement/backoffice.yaml` và bản dịch vào `apps/web/src/docs/api/supplement/en.json`, chạy
      `apps/web/scripts/sync-docs-api.mjs` (cùng commit với controller, bài học 036; R17).

**Checkpoint**: tạo, chạy thử và gọi được một endpoint GET qua `curl`; quyền gọi mới chỉ có nhánh admin.

---

## Phase 4: User Story 2 - Người gọi không vượt được quyền và không chèn được SQL (Priority: P1, lượt 1)

**Goal**: mọi cách gọi sai (không token, phiên share, không policy, endpoint tắt, tham số lạ, giá trị chèn SQL) bị từ
chối với đúng mã, và không câu trả lời nào lộ thông báo của database.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/access` xanh, lặp lại với
`sqlite3` và `mysql`.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T035 [P] [US2] Viết `parity/custom-api/access.test.ts` theo dòng `access.test.ts` của `cl/contracts/tests.md`: 401
      mọi path khi chưa đăng nhập và với phiên share; 404 path lạ và endpoint tắt (cả admin); endpoint có đoạn chữ đang
      tắt cạnh endpoint có đoạn tham số đang bật thì endpoint đang bật trả lời (FR-008); 403 không policy; policy
      có IP; static token và token có tên gọi được; `access_token` ở query dùng được (FR-014a).
- [X] T036 [P] [US2] Thêm vào `ca/definitions.test.ts` các ca `canCall`: admin; user có policy trong data-model
      `backoffice_endpoints.policies`; policy có `ip_access` không khớp; danh sách rỗng; phiên share.
- [X] T037 [P] [US2] Thêm vào `ca/params.test.ts` và `ca/runner.test.ts` các ca của SC-004 và FR-019: key không khai báo
      ở query và body; `access_token` ở query được bỏ qua, ở body bị từ chối; `current_user`, `current_role` không ghi
      đè được; giá trị `'; drop table t; --`, `1 or 1=1`; bảng nguyên sau mỗi ca.
- [X] T038 [P] [US2] Thêm vào `ca/runner.test.ts` và `api/controllers/custom-api.controller.test.ts`: lỗi ném ra không
      có thông báo của database, chỉ có mã đã lọc (SC-006); từng dòng của bảng "Thứ tự trả lời" ở `cl/contracts/api.md`.
- [X] T038a [P] [US2] Thêm vào khối `rate limiter (profile ratelimit, …)` của `parity/server/errors.test.ts` một ca:
      request tới `/api/x` tính vào cùng giới hạn theo IP và nhận 429 `REQUESTS_EXCEEDED` ở cả hai app (FR-056; rate
      limiter đứng trước mọi controller, R4, nên không có code mới). [Inference] chưa chạy; khối này chỉ chạy ở suite
      `full` có profile `ratelimit`.

### Implementation for User Story 2

- [X] T039 [US2] Thêm `canCall` vào `ca/definitions.ts`: giao của data-model `backoffice_endpoints.policies` với kết
      quả của `fetchPolicies` có sẵn (R10), và hai giá trị dành riêng
      `current_user`, `current_role` vào `ca/runner.ts` (FR-018).
- [X] T040 [US2] Hoàn thiện `api/controllers/custom-api.controller.ts` theo bảng "Thứ tự trả lời": phiên share và không
      user 401 trước khi tra path; vendor không hỗ trợ, method ngoài data-model `backoffice_endpoints.method`, không
      endpoint `active` nào khớp (`backoffice_endpoints.status`) 404; 403; 400.
- [X] T041 [US2] Lọc lỗi trong `ca/runner.ts` theo khuôn `errorCode` của `api/status/status.ts`: 500 chỉ kèm
      `database_code`, hết timeout là `TIMEOUT` (FR-051).
- [X] T042 [US2] Đọc cấu hình log request chung của API (logger pino trong `apps/api/src`) và ghi vào `cl/research.md`
      nó có ghi URL và query string không; sửa nhãn [Unverified] của G-9 trong `cl/spec.md` theo kết quả.

**Checkpoint**: US1 và US2 chạy độc lập; đây là phần đọc dùng được an toàn.

---

## Phase 5: User Story 4 - Định nghĩa sai hoặc nguy hiểm bị chặn khi lưu (Priority: P2, lượt 1)

**Goal**: mỗi luật của FR-041 tới FR-047 từ chối đúng định nghĩa sai, lỗi nêu đúng ô và lý do; chạy thử qua cùng các
kiểm đó.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/definitions` xanh với phần luật,
lặp lại với `sqlite3` và `mysql`.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T043 [P] [US4] Viết `ca/checks.test.ts`: một ca cho mỗi `type` của bảng "Lỗi khi lưu" ở `cl/data-model.md`, trừ
      hai `type` của danh sách chặn; luật của data-model `Tham số.name`, `Tham số.in`, `Tham số.type`, `Tham số.array`,
      `Tham số.max_items`, `Tham số.required`, `Tham số.default`, `Tham số.min`, `Tham số.max`, `Tham số.max_length`
      và `Bước.name`, `Bước.sql`, `Bước.min_rows`, `Bước.max_rows`, `Bước.outputs`; số bước theo data-model
      `backoffice_endpoints.steps` và câu GET theo `backoffice_endpoints.sql`; bộ quét chuỗi và chú thích; `;` cuối;
      `\:name`, `x::int`, `'10:30'`; bước bắt đầu bằng `with` tính là `select` (điểm 16); luật `?` theo vendor của
      FR-042 (Postgres, MySQL, SQLite; `\?` trên SQLite), duyệt sau M-11; `into outfile` bị từ chối (M-7).
- [X] T044 [P] [US4] Viết `ca/blocklist.test.ts` theo mục `custom-api/blocklist.ts` của `cl/contracts/tests.md`: bốn
      bảng bí mật; `directus_users`, `directus_shares` kèm `*` (kể cả `count(*)`) hoặc cột bí mật; danh sách cột lấy từ
      system data; tên trong chuỗi và chú thích vẫn bị chặn; câu join lấy `first_name`, `email` qua (FR-046).
- [X] T045 [P] [US4] Thêm vào `parity/custom-api/definitions.test.ts` phần luật: từng luật kiểm khi lưu bị 400 với đúng
      `field` và `type` (SC-009); thêm vào `parity/custom-api/read.test.ts`: câu bị chặn không chạy ở route chạy thử
      (FR-027).

### Implementation for User Story 4

- [X] T046 [P] [US4] Viết `ca/checks.ts`: bộ quét, một câu lệnh, từ khóa đầu câu theo chỗ dùng, danh sách từ bị cấm của
      FR-042, `?`, `::name`, tên `:name` hợp lệ theo bảng "Tên dùng được trong câu SQL" của `cl/data-model.md` (R8);
      luật khi lưu của data-model `Tham số.name`, `.in`, `.type`, `.array`, `.max_items`, `.required`, `.default`,
      `.min`, `.max`, `.max_length` và `Bước.name`, `.sql`, `.min_rows`, `.max_rows`, `.outputs`; số bước theo
      `backoffice_endpoints.steps`, câu GET theo `backoffice_endpoints.sql`.
- [X] T047 [P] [US4] Viết `ca/blocklist.ts`: bốn bảng là hằng số; cột bí mật đọc từ `@backoffice/system-data` (field có
      `special: conceal`) cộng `auth_data` (R9b).
- [X] T048 [US4] Gọi `ca/checks.ts` và `ca/blocklist.ts` từ `validate()` của
      `api/services/backoffice-endpoints.service.ts` và trước `runTest` ở
      `api/controllers/backoffice-custom-apis.controller.ts`; lỗi là mảng `FAILED_VALIDATION` với `field` là đường dẫn
      tới ô. `custom_api_name_reserved` không áp cho tên query chung của API (điểm 6: tên đó được phép).

**Checkpoint**: định nghĩa sai không lưu được qua API.

---

## Phase 6: User Story 5 - Tính năng tắt mặc định và chỉ chạy trên database được hỗ trợ, phần API (Priority: P2, lượt 1)

**Goal**: không có biến thì mọi thứ như trước 042; vendor ngoài ba loại nhận 503 ở route quản lý và 404 ở `/api/*`.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/routes` xanh ở phần cặp
`assets-limit` (cờ tắt).

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T049 [P] [US5] Viết `parity/custom-api/routes.test.ts`, phần Backoffice: cặp `assets-limit` (cờ tắt) trả 404
      `ROUTE_NOT_FOUND` cho admin ở sáu route quản lý và `/api/x`; cặp chính (cờ bật): 401 không user, 403 user thường ở
      route quản lý.
- [X] T049a [P] [US5] Thêm vào `parity/custom-api/routes.test.ts` nhánh cho vendor ngoài ba loại (chạy ở
      `nightly.yml`; cờ bật ở chín file env, T054): route quản lý trả 503 `SERVICE_UNAVAILABLE` cho admin và `/api/x`
      trả 404; các file khác của `parity/custom-api/` bỏ qua trên vendor đó (theo `TEST_DB`; đọc trước nhánh vendor
      của `parity/items/json-path.test.ts`). [Unverified] chỉ chạy được ở `nightly.yml`, không ở CI thường.
- [X] T050 [P] [US5] Viết `api/middleware/custom-api-cache-guard.test.ts`: cờ bật đặt `skipCacheRead`, `skipCacheWrite`
      cho hai tiền tố; cờ tắt và path khác không đặt gì.
- [X] T051 [P] [US5] Thêm vào hai test controller của T027, T028: cờ tắt gọi `next()` ở cả hai controller; vendor không
      hỗ trợ trả 503 `SERVICE_UNAVAILABLE` ở route quản lý (sau 401, 403) và 404 ở `/api/*` (FR-004); định nghĩa đã
      lưu còn nguyên khi cờ tắt và được phục vụ lại khi bật, trên cùng một database (FR-003).

### Implementation for User Story 5

- [X] T052 [US5] Viết `api/middleware/custom-api-cache-guard.ts` theo `url-import-cache-guard.ts` và gắn cạnh nó trong
      `apps/api/src/app-pipeline.ts` (R12).
- [X] T053 [US5] Thêm nhánh cờ tắt (`next()`) và nhánh vendor vào `api/controllers/backoffice-custom-apis.controller.ts`
      và `api/controllers/custom-api.controller.ts` theo thứ tự của R3 và R4.
- [X] T054 [US5] Bật cờ ở chín file `tests/parity/env/<vendor>.env`; không đặt ở
      `tests/parity/env/profile-assets-limit.env`.

**Checkpoint**: cờ tắt thì không route mới nào trả lời.

---

## Phase 7: User Story 7 - Chạy song song với Directus 11.17.4 (Priority: P2) + đóng lượt 1

**Goal**: Directus trên cùng database chạy bình thường; `/collections`, `/fields`, OAS, GraphQL của hai app không lệch
ngoài quy tắc `backoffice_*`; response cache dùng chung không có câu trả lời của route mới.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/routes custom-api/cache
schema/overview bootstrap` xanh.

### Tests for User Story 7 (MANDATORY) ⚠️

- [X] T055 [P] [US7] Thêm vào `parity/custom-api/routes.test.ts` phần hai app: Directus trả 404 cho sáu route quản lý và
      `/api/x` với từng method GET, POST, PATCH (D-237 `http`); ghi kết quả vào `cl/spec.md` thay nhãn [Inference] của D-237.
- [X] T056 [P] [US7] Viết `parity/custom-api/cache.test.ts`: gọi GET nhiều lần, không khóa nào của `/api/*` hay
      `/backoffice/custom-apis` trong cache dùng chung; dữ liệu đổi thì câu trả lời đổi (FR-054).
- [X] T057 [P] [US7] Thêm vào `parity/custom-api/definitions.test.ts`: `/collections`, `/fields`, OAS, introspection và
      SDL của GraphQL ở hai app không lệch ngoài quy tắc `backoffice_*`.

### Implementation for User Story 7

- [X] T058 [US7] Sửa `tests/parity/src/normalizers.ts` (thêm tên bảng vào `BACKOFFICE_TABLE`) kèm ca trong
      `tests/parity/src/normalizers.test.ts`; `tests/parity/accepted-differences.ts` (D-237 `http` cho các route mới,
      D-237.1..D-237.5 `doc`, một mục cho bảng `backoffice_endpoints`); `tests/parity/src/bootstrap/cross.test.ts`
      (version và bảng mới); `tests/parity/src/suite.ts`: thêm `src/custom-api/**/*.test.ts` vào `FULL_FILES` và năm
      file của lượt 1 (`routes`, `definitions`, `read`, `access`, `cache`) vào `REDUCED_FILES`, để MySQL và SQLite
      chạy chúng ở mọi push (FR-069).
- [X] T059 [US7] Thêm vào `deploy/README.md` mục migration của 042 kèm SQL gỡ tay (R1).

### Đóng lượt 1

- [X] T060 Đóng lượt 1: kiểm lại T011 và T033a không còn điểm dừng (có thì báo chủ dự án, không commit phần phụ thuộc).
      `pnpm nx run-many -t lint,typecheck -p api,@backoffice/env,@backoffice/system-data,parity-tests,web`
      (tên project của hai lib lấy từ `package.json`; [Unverified] chưa chạy lệnh này); `pnpm nx run api:test --
      custom-api create-backoffice-endpoints backoffice-endpoints`; unit của `@backoffice/env`, `@backoffice/system-data` và hai test web của
      T019; `web:test:unit -- sync-docs-api`; `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api
      schema/overview bootstrap`, lặp lại với `sqlite3` và `mysql`; `parity/accepted-differences.test.ts` xanh; coverage
      `apps/api` và libs BE ≥ 80 % (Nguyên tắc X). Cập nhật
      Status của `cl/spec.md` và đoạn trạng thái của `docs/speckit/042-custom-api.md`. `git add` theo đường dẫn (không
      hai file `project.json`); commit `feat(api): Custom API read endpoints defined by admin SQL (spec 042, lượt 1)`
      với trailer Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `parity` ba vendor,
      `e2e-web`) xanh, sửa đỏ. `graphify update .`. Sau khi CI xanh: `gh workflow run benchmark.yml -f
      job=benchmark-items`; kết quả tệ hơn Directus quá 10 % thì báo chủ dự án (plan "Performance Goals").

**Ghi chú lượt 1** (2026-12-19): T026, T027 không có file test riêng, các ca nằm trong
`api/controllers/custom-api.controller.test.ts` (supertest trên SQLite, cả hai controller); T031 là một hàm `runSelect` cho
`/api/*` và chạy thử (service đặt 20 dòng); T032 `subscribe` kênh bus ở lần đọc đầu trong `ca/definitions.ts`, không ở
`app.ts`; T036 các ca `canCall` nằm trong test controller và `parity/custom-api/access.test.ts`; T044 chưa có ca field
`conceal` giả; T038a, T049a đã viết, chưa chạy ở máy (profile `ratelimit` chỉ ở suite `full`, vendor ngoài ba loại chỉ ở
`nightly.yml`); T057 phần so `/collections`, `/fields`, OAS, GraphQL giữa hai app do `schema/overview`, `graphql/schema`
có sẵn làm qua normalizer (chạy xanh trên MySQL); T102 làm ở lượt 1. Parity `custom-api` chạy ở máy: Postgres 66, MySQL
74, SQLite 74 ca xanh; Directus 404 ở chín route (D-237).

**Checkpoint lượt 1**: số đo, bảng, cờ, route quản lý, GET và chạy thử ở `main`, CI xanh. Có điểm dừng thì lượt 2 chờ
chủ dự án.

---

## Phase 8: User Story 3 - Admin tạo endpoint ghi nhiều bước trong một transaction (Priority: P2, lượt 2)

**Goal**: endpoint POST, PATCH chạy 1 tới 10 bước trong một transaction; bước lỗi hoặc ngoài khoảng số dòng thì rollback
hết với mã riêng; mỗi lần gọi có một dòng log.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/write` xanh, lặp lại với
`sqlite3` và `mysql`; tay: kịch bản POST hai bước của `cl/quickstart.md`.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T061 [P] [US3] Viết `parity/custom-api/write.test.ts` theo dòng `write.test.ts` của `cl/contracts/tests.md`: nhiều
      bước commit; rollback khi một bước lỗi (SC-007); khoảng số dòng; giá trị giữa các bước (`RETURNING` trên Postgres,
      SQLite; `last_insert_id()` trên MySQL); dạng câu trả lời của bước cuối; unique, khóa ngoại 400 không kèm tên
      collection, field, giá trị; không activity, không revision; cache dùng chung chỉ bị xóa sau commit khi
      `CACHE_AUTO_PURGE` bật (đọc trước cặp parity nào bật biến đó, ghi vào `cl/research.md`). Trên Postgres và MySQL:
      hai lần gọi khóa lẫn nhau, bên bị database hủy rollback và nhận 500 chỉ có mã (theo M-6). Thêm file vào
      `REDUCED_FILES` của `tests/parity/src/suite.ts`.
- [X] T062 [P] [US3] Thêm vào `ca/runner.test.ts` phần ghi: commit nhiều bước; rollback; khoảng theo data-model
      `Bước.min_rows`, `Bước.max_rows` (dưới, trên, -1); cột của data-model `Bước.outputs` tới bước sau; ba mã
      `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW`, `CUSTOM_API_STEP_MISSING_COLUMN` kèm tên bước; dạng câu trả
      lời (dòng, `[]`, `affected`); cắt theo `row_limit`; bước `select` và bước `with` không có khoảng; timeout áp
      cho từng bước (FR-037).
- [X] T063 [P] [US3] Thêm vào `api/controllers/custom-api.controller.test.ts` phần POST, PATCH: tham số `body` và kiểu
      `json`; đúng một dòng log `info` cho mỗi lần gọi với endpoint, method, path của định nghĩa, user, IP, số dòng
      từng bước, thời gian, kết quả; không có body hay giá trị tham số trong dòng đó (SC-008); `shouldClearCache` chỉ
      được gọi sau commit.

### Implementation for User Story 3

- [X] T064 [US3] Thêm `runWrite` vào `ca/runner.ts`: vòng lặp các bước (data-model `Bước.name`, `.sql`) trong một
      `knex.transaction`, timeout cho từng bước (FR-037), số dòng bị ảnh hưởng theo vendor (kết quả T009) so với
      `Bước.min_rows`, `.max_rows`, cột của `Bước.outputs` thành bind cho bước sau, ba mã lỗi của D-237.5 định nghĩa trong
      `ca/runner.ts` (không thêm vào danh sách mã port), `translateDatabaseError` rồi bỏ collection, field, giá trị
      (R13).
- [X] T065 [US3] Thêm POST, PATCH vào `api/controllers/custom-api.controller.ts` (bỏ nhánh 404 tạm của T033): kiểm tham
      số `body`, gọi `runWrite`, ghi một dòng log sau commit hoặc rollback, rồi `shouldClearCache` và `cache.clear()`
      sau commit (R12; đọc `api/utils/should-clear-cache.ts` trước và ghi vào `cl/research.md` nó nhận collection rỗng
      thế nào).
- [X] T066 [US3] Thêm mục `POST /api/{path}` và `PATCH /api/{path}` vào `apps/web/src/docs/api/supplement/backoffice.yaml`
      và `apps/web/src/docs/api/supplement/en.json`, chạy `apps/web/scripts/sync-docs-api.mjs`.

**Checkpoint**: endpoint ghi chạy được qua `curl`, rollback đúng trên ba vendor.

---

## Phase 9: User Story 6 - Đồng bộ giữa môi trường, nhiều instance và xóa policy, phần API (Priority: P3) + đóng lượt 2

**Goal**: xóa policy gỡ id khỏi mọi endpoint; nhóm `endpoints` của Environment Sync so sánh và áp dụng được; thay đổi ở
một replica có hiệu lực ở replica khác.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api/policy-delete` xanh trên ba
vendor; `sync/endpoints` xanh ở profile `sync`; `deploy/custom-api` xanh trên 3 replica.

### Tests for User Story 6 (MANDATORY) ⚠️

- [X] T067 [P] [US6] Viết `parity/custom-api/policy-delete.test.ts`: xóa policy ở Backoffice gỡ id khỏi hai endpoint
      (SC-012); xóa ở Directus để lại id mồ côi, không lỗi; thêm file vào `REDUCED_FILES` của
      `tests/parity/src/suite.ts`. Thêm vào `api/services/policies.service.test.ts`: gỡ id
      trong cùng transaction; lỗi khi xóa thì cột `policies` nguyên.
- [X] T068 [P] [US6] Viết `parity/sync/endpoints.test.ts` (profile `sync`, Postgres) theo `cl/contracts/tests.md`: so
      sánh, phụ thuộc policy thiếu, áp dụng, gọi endpoint ở cả hai node đích, file export mang nhóm; đọc trước profile
      `sync` có node nào cờ tắt, không có thì ca "cờ tắt ở đích vẫn ghi được" (FR-061) làm bằng unit.
- [X] T069 [P] [US6] Thêm ca vào test có sẵn của `api/sync/` (`groups.test.ts`, test của `diff.ts`, `source.ts`,
      `apply.ts`, `state.ts`) và `api/services/backoffice-sync.service.test.ts`: danh sách nhóm và `WRITE_ORDER`; bốn
      trạng thái; phụ thuộc policy; khác vendor thì mọi dòng `endpoint` không chọn được kèm lý do và `apply` từ chối
      dòng được chọn, các nhóm khác chạy; MariaDB và MySQL cùng loại; trạng thái bỏ `path_shape` và id policy mồ côi
      (điểm 22); `apply` gọi service và phát `reload`; một định nghĩa không qua kiểm khi lưu (câu bị chặn, trùng hình
      dạng path) làm cả lần áp dụng rollback và lý do được báo (FR-048).
- [X] T070 [P] [US6] Viết `parity/deploy/custom-api.test.ts` (3 replica) theo `cl/contracts/tests.md`: tạo ở replica 1,
      gọi ở replica 2 và 3 trong dưới 1 giây (SC-010); sửa, tắt, xóa ở replica 2, kiểm ở replica 3. Đo thời gian thật
      vài lần trước và ghi vào `cl/research.md`, rồi mới đặt ngưỡng 1 giây vào test; số đo trên 1 giây thì dừng, báo
      chủ dự án. Đọc trước bộ deploy
      truyền biến môi trường cho replica thế nào và bật cờ ở đó; ghi vào `cl/research.md`.

### Implementation for User Story 6

- [X] T071 [US6] Sửa `PoliciesService.deleteMany` ở `api/services/policies.service.ts`: một transaction bao việc gỡ id
      khỏi cột `policies` của các endpoint và lệnh xóa policy, phát `reload` sau commit (R11); ghi
      `// Backoffice (spec 042, D-237)`.
- [X] T072 [US6] Thêm nhóm `endpoints` vào `api/sync/types.ts`, `groups.ts`, `state.ts`, `apply.ts`, `source.ts`,
      `diff.ts` và `api/services/backoffice-sync.service.ts` theo R14 và `cl/contracts/sync.md`; đo M-16 (cột JSON qua
      `readState()` trên MySQL, SQLite) và ghi vào `cl/research.md`, thêm cast nếu là chuỗi. `apply` ghi
      qua `BackofficeEndpointsService` nên mọi kiểm khi lưu chạy (FR-048). `parity/sync/endpoints.test.ts` đã thuộc
      `FULL_FILES` qua `src/sync/**`; hai file `write`, `policy-delete` vào `REDUCED_FILES` ở T061, T067.

**Ghi chú lượt 2 (2026-12-19)**: (1) lỗi unique và khóa ngoại được dịch ở controller qua `callerError` của
`ca/errors.ts` (gọi `translateDatabaseError`, bỏ collection, field, giá trị), không ở `ca/runner.ts` như T064 viết:
`translateDatabaseError` dùng database chung, bộ chạy giữ thuần. (2) Người gọi ngắt kết nối: mã lỗi đổi thành
`CLIENT_CLOSED` (cả GET), dòng log ghi `rollback (CLIENT_CLOSED)`. (3) M-16: SQLite chuỗi, MySQL mảng; `readEndpoints`
cast trên mọi vendor. (4) M-18: lan truyền 9–35 ms trên 3 replica, test giữ ngưỡng 1 giây, không dừng. (5) Hai node đích
của profile `sync` bật cờ, nên FR-061 là unit (`custom-api.controller.test.ts`). (6) Khác vendor: dòng `endpoint` có
`selectable: false`, lý do `sync_vendor_mismatch`; `apply` từ chối qua `validateSelection` vì đọc lại hai bên rồi so lại.

### Đóng lượt 2

- [X] T073 Đóng lượt 2: `pnpm nx run-many -t lint,typecheck -p api,parity-tests`; `pnpm nx run api:test -- custom-api
      backoffice-endpoints policies.service sync`; `TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api
      permissions sync`, lặp lại `custom-api` với `sqlite3` và `mysql`; profile `sync`; `parity-tests:deploy` với
      `custom-api`; `web:test:unit -- sync-docs-api`; coverage `apps/api` và libs BE ≥ 80 %. SC-010 đỏ vì mức 1 giây: dừng, báo chủ dự án kèm số đo (mức này
      chưa đo, `cl/spec.md` SC-010). Cập nhật Status của `cl/spec.md` và `docs/speckit/042-custom-api.md`. `git add`
      theo đường dẫn; commit `feat(api): Custom API write endpoints, policy cleanup and sync group (spec 042, lượt 2)`
      với trailer Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `parity`, `deploy`) xanh,
      sửa đỏ. `graphify update .`. Sau khi CI xanh chạy `benchmark-items` như T060. Rồi hỏi design owner 14 câu còn mở của Q-60 ở `cl/contracts/web.md` (câu 13 đã chốt);
      chưa duyệt thì không làm Phase 10.
      Kết quả 2026-12-19: commit 4ed1b4c6, CI 50487000722 xanh trừ `security` (GHSA-2mw9-3rwf-qwcg của tedious,
      hoãn từ 2026-12-15); SC-010 đo 9–35 ms nên không dừng; `benchmark-items` 50492791772: 14/14 dòng "ok"; design
      owner duyệt Q-60: cả 15 câu theo đề xuất.

**Checkpoint lượt 2**: toàn bộ API của 042 ở `main`, CI xanh; web chưa có gì ngoài việc ẩn bảng.

---

## Phase 10: Cổng Q-60 và nền web (lượt 3)

**Purpose**: recipe đã duyệt nằm trong design-system; probe, route, menu và chuỗi có trước mọi trang.

**⚠️ CRITICAL**: design owner chưa duyệt Q-60 thì không làm task nào của lượt 3. Đã duyệt 2026-12-19 (T073): cả 15 câu
theo cột "Đề xuất", bảng chuỗi như bảng.

- [X] T074 Ghi recipe Q-60 đã duyệt vào `design-system/docs/component-specs.md` (theo câu trả lời của design owner cho
      15 câu ở `cl/contracts/web.md`) và sửa `cl/contracts/web.md`, `cl/plan.md` (Constitution Check XII) cho khớp. Đọc
      trước `design-system/README.md`, `design-system/docs/layout-patterns.md`, `design-system/qa/handoff-checklist.md`.
      Ghi kết quả câu 14 và 15 cho người duyệt `a11y.md` CHK010, CHK006.
- [X] T075 [P] Viết `web/composables/use-custom-apis.test.ts`: 200 → có; 503 → có và `unsupported`; 404, 403 → ẩn; một
      lần cho mỗi API URL.
- [X] T076 Viết `web/composables/use-custom-apis.ts` theo `use-password-policies.ts` (R15); thêm request mới vào
      `web/test-utils/fetch.ts` (`KNOWN_REQUESTS`).
- [X] T077 [P] Thêm các chuỗi của bảng "Chuỗi" ở `cl/contracts/web.md` vào `web/lang/overlay/en-US.ts` và
      `web/lang/overlay/vi-VN.ts` (khóa phẳng; FR-066), kèm `sync_group_endpoints`, `sync_kind_endpoint` và câu lý do
      khác loại database.
- [X] T078 Thêm hai route `settings-custom-apis`, `settings-custom-apis-item` vào `web/modules/settings.ts` và dòng menu
      sau probe vào `web/modules/settings/components/SettingsNavigation.vue`, kèm ca trong test có sẵn của
      `SettingsNavigation`.

---

## Phase 11: User Story 1 - Trang danh sách, form GET và khung chạy thử, phần web (Priority: P1, lượt 3)

**Goal**: admin tạo endpoint GET, chạy thử thấy bảng kết quả và lưu, ngay trong Settings > Custom APIs.

**Independent Test**: `pnpm nx run web:test:unit -- use-custom-apis CustomApi` và test trình duyệt `CustomApi` xanh;
tay: kịch bản 1 của `cl/quickstart.md` trên giao diện.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T079 [P] [US1] Viết `cr/CustomApisRoute.test.ts` và `cr/CustomApisRoute.browser.test.ts`: danh sách (tên, method,
      path, trạng thái), danh sách rỗng, hộp thoại xóa có xác nhận (FR-007); axe sáng và tối.
- [X] T080 [P] [US1] Viết `cr/CustomApiItemRoute.test.ts`, phần GET: các ô của form theo `cl/contracts/web.md` "Form";
      timeout nhận -1; ô policy bỏ id không có trong `GET /policies` khi nạp (điểm 22); `useEditsGuard`; lưu hoặc chạy
      thử nhận 403 (admin bị giáng quyền khi form đang mở) thì hiện lỗi của máy chủ.
- [X] T081 [P] [US1] Viết `cr/components/ParamList.test.ts` và `cr/components/ParamList.browser.test.ts`: ô theo kiểu;
      thêm, xóa; tên nhóm "Tham số n: tên"; focus sau khi thêm, xóa; bàn phím.
- [X] T082 [P] [US1] Viết `cr/components/TestRunPanel.test.ts` và `cr/components/TestRunPanel.browser.test.ts`: ô giá
      trị cho từng tham số; bảng tối đa 20 dòng, JSON thô, thời gian; câu "không có dòng"; câu trả lời 400 hiện mã và
      thông báo của database trong vùng cuộn có nhãn; không có khung ở POST, PATCH (FR-028).
- [X] T083 [P] [US1] Viết `cr/CustomApiItemRoute.browser.test.ts`: axe sáng và tối cho form GET có kết quả chạy thử;
      tương phản của ô SQL có nội dung (màu token của mode `sql`); nhãn của từng ô SQL qua `FORM_FIELD_A11Y`.

### Implementation for User Story 1

- [X] T084 [US1] Viết `cr/CustomApisRoute.vue` theo recipe Q-60: `BoTable`, nút tạo, hộp thoại xóa `BoDialog`.
- [X] T085 [P] [US1] Viết `cr/components/ParamList.vue` theo recipe Q-60 và mục "A11y" của `cl/contracts/web.md`.
- [X] T086 [P] [US1] Viết `cr/components/TestRunPanel.vue`: gọi `POST /backoffice/custom-apis/test` với câu và tham số
      đang soạn và timeout của form.
- [X] T087 [US1] Viết `cr/CustomApiItemRoute.vue`, phần GET: `BoInput`, `BoSelect`, `BoSwitch`, `BoMultiSelect`,
      `InputCode` với `language="sql"`, `ParamList`, `TestRunPanel`, lưu và xóa.

**Checkpoint**: tạo, chạy thử và lưu endpoint GET trên giao diện.

---

## Phase 12: User Story 3 - Form của endpoint ghi nhiều bước, phần web (Priority: P2, lượt 3)

**Goal**: form của POST, PATCH có danh sách bước sắp xếp được; đổi method không làm mất dữ liệu đã nhập.

**Independent Test**: test trình duyệt `StepList` và `CustomApiItemRoute` (form POST hai bước) xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T088 [P] [US3] Viết `cr/components/StepList.test.ts` và `cr/components/StepList.browser.test.ts`: thêm, xóa, đổi
      thứ tự bằng menu "Move up"/"Move down" và bàn phím; tối đa 10 bước; ô khoảng số dòng ẩn với bước `select`; tên
      nhóm "Bước n: tên"; focus sau khi thêm, xóa, đổi thứ tự; axe sáng và tối cho form POST hai bước.
- [X] T089 [P] [US3] Thêm vào `cr/CustomApiItemRoute.test.ts`: đổi method đổi thân form; câu SQL và các bước được giữ
      trong phiên sửa và chỉ phần của method đang chọn được gửi; tham số `body` còn lại khi về GET báo lỗi ở ô; focus ở
      lại ô method (điểm 23).

### Implementation for User Story 3

- [X] T090 [US3] Viết `cr/components/StepList.vue` trên `BoSortableList` theo recipe Q-60.
- [X] T091 [US3] Thêm phần POST, PATCH và việc đổi method vào `cr/CustomApiItemRoute.vue`.

---

## Phase 13: User Story 4 - Lỗi khi lưu hiện ở đúng ô, phần web (Priority: P2, lượt 3)

**Goal**: mỗi lỗi kiểm khi lưu của máy chủ hiện ở đúng ô hoặc bước, bằng chuỗi của ngôn ngữ đang dùng.

**Independent Test**: test `CustomApiItemRoute` (form có lỗi) xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T092 [P] [US4] Thêm vào `cr/CustomApiItemRoute.test.ts` và `cr/CustomApiItemRoute.browser.test.ts`: lỗi
      `FAILED_VALIDATION` với `field` `path`, `sql`, `params.0.name`, `steps.1.sql` gắn đúng ô; mỗi `type` của bảng "Lỗi
      khi lưu" có chuỗi `custom_api_error_<type>`; `type` chưa biết hiện câu chung; focus tới notice tóm tắt sau khi lưu
      lỗi; `aria-describedby` nối ô với lỗi; axe sáng và tối cho form có lỗi.

### Implementation for User Story 4

- [X] T093 [US4] Thêm việc gắn lỗi của máy chủ vào ô và notice tóm tắt vào `cr/CustomApiItemRoute.vue`,
      `cr/components/ParamList.vue`, `cr/components/StepList.vue`; thêm câu "chốt chống sơ suất, không phải ranh giới
      cứng" của FR-049 vào trang theo recipe Q-60.

---

## Phase 14: User Story 5 và User Story 6 - Trang ẩn, database không hỗ trợ, nhóm mới ở trang sync, phần web (lượt 3)

**Goal**: cờ tắt hoặc API là Directus thì không có menu và trang; vendor không hỗ trợ thì trang nêu lý do; trang sync có
nhóm endpoints.

**Independent Test**: test `use-custom-apis`, `CustomApisRoute` (trang 503, not-found) và test của trang sync xanh.

### Tests (MANDATORY) ⚠️

- [X] T094 [P] [US5] Thêm vào `cr/CustomApisRoute.test.ts`, `cr/CustomApiItemRoute.test.ts` và
      `cr/CustomApisRoute.browser.test.ts`: probe "không" thì `ContentNotFound` và không có dòng menu (FR-067); probe
      503 thì trang nêu lý do database không được hỗ trợ; axe sáng và tối cho trang đó.
- [X] T095 [P] [US6] Thêm ca vào test có sẵn của trang sync (`web/modules/settings/routes/sync/`): `GROUP_KEYS` có
      `endpoints`; ô chọn nhóm với 11 nhóm (axe sáng và tối); dòng `endpoint` không chọn được kèm lý do khác loại
      database; policy thiếu hiện là phụ thuộc.

### Implementation

- [X] T096 [US5] Thêm trạng thái `unsupported` và not-found vào `cr/CustomApisRoute.vue` và `cr/CustomApiItemRoute.vue`.
- [X] T097 [US6] Thêm `endpoints` vào `web/modules/settings/routes/sync/types.ts` (`GROUP_KEYS`) và nhãn của nhóm, loại
      dòng và lý do vào trang sync.

---

## Phase 15: E2E (lượt 3)

- [X] T098 [P] [US1] Viết `e2e/settings-custom-api.spec.ts`, cấu hình `proxy-api`: tạo endpoint GET có một tham số,
      chạy thử thấy bảng kết quả, lưu, gọi `/api/...`; tạo endpoint POST hai bước, gọi, kiểm dữ liệu; lỗi khi lưu hiện
      ở đúng ô; xóa; axe. Endpoint và bảng thử tạo riêng mỗi lần chạy, dọn sau (FR-070).
- [X] T099 [US5] Thêm vào `e2e/settings-custom-api.spec.ts` cấu hình `proxy-directus` và `cors`: không dòng menu, mở
      thẳng URL không vào được trang. Đọc trước service compose đứng sau cổng 8163 của `cors` đọc file env nào; nó dùng
      chung container với `proxy-api` (cờ bật) thì dừng và báo chủ dự án (FR-070 ghi `cors` là trang ẩn). Sửa nhãn
      [Unverified] của FR-070 trong `cl/spec.md` theo kết quả.
- [X] T100 [P] Thêm "Custom APIs" vào danh sách dòng chỉ Backoffice có ở `e2e/settings-parity-ui.spec.ts` và các request
      mới vào `e2e/helpers/allowed-paths.ts`.

---

## Phase 16: Docs, Polish + đóng lượt 3

**Purpose**: tài liệu trong app, tài liệu deploy, rà spec cũ, kiểm cuối.

- [X] T101 [P] Viết trang hướng dẫn `apps/web/src/docs/content/guides/custom-apis.md` và
      `apps/web/src/docs/content/en/guides/custom-apis.md`: cách dùng, mục "Giới hạn" với G-1..G-9, tên tham số query
      nên tránh (M-15), endpoint tắt không tham gia so khớp (FR-008), luật `?` theo vendor và `\?` (M-11), đặt alias cho
      cột trùng tên (M-9), sync không kiểm bảng mà câu SQL dùng, `CACHE_AUTO_PURGE` tắt, cách rời ô SQL bằng bàn phím (Q-60
      câu 14); thêm mục vào `apps/web/src/docs/nav.ts` và sửa số guide trong `apps/web/src/docs/content.test.ts` (9 +
      10). Không có chữ Directus (`check-brand`).
- [X] T102 [P] Thêm `BACKOFFICE_CUSTOM_API_ENABLED` vào `apps/web/src/docs/configuration/variables.ts` và
      `variables.en.ts`, chạy `apps/web/scripts/sync-docs-config.mjs`; kiểm `sync-docs-config.test.ts`,
      `variables.test.ts`.
- [X] T103 Chụp ảnh của trang hướng dẫn bằng `pnpm --filter @backoffice/web-e2e docs:shots` (tiếng Việt, rồi
      `DOCS_LANG=en`), thêm dữ liệu mẫu vào `apps/web-e2e/src/docs-shots/seed.ts`; mỗi ảnh có mô tả. Sau khi chạy, kiểm ngôn
      ngữ của admin đã về `en-US` (bài học 033).
- [X] T104 [P] Thêm vào `deploy/README.md` (cạnh mục D-236) và `deploy/compose/.env.example` biến mới, câu "cờ phải
      giống nhau trên mọi replica" và ghi chú timeout 300 giây của load balancer (G-3).
- [X] T105 Rà các spec và tài liệu cũ (BẮT BUỘC): tìm trong `specs/`, `docs/speckit/`, `SPECKIT-GUIDE.md`,
      `deploy/README.md`, `tests/parity/README.md`, `design-system/docs/`, `apps/web/src/docs` các chỗ nói về tiền tố
      `/backoffice/` của route riêng (025, D-189.6), danh sách nhóm của Environment Sync (032), extension endpoint và
      tên `api` (020), danh sách bảng `backoffice_*`, danh sách biến `BACKOFFICE_*` (007, D-236), dòng menu Settings chỉ
      Backoffice có; chỗ nào không còn đúng thì thêm ghi chú `(042: ...)` cạnh đó, không viết lại. Không chỗ nào cần ghi
      chú thì ghi kết quả đó vào `cl/research.md`.
- [X] T106 [P] Thêm dòng 042 vào `CLAUDE.md` (Active Technologies và Recent Changes), hàng ở mục 5 và ghi chú ở mục 6
      của `SPECKIT-GUIDE.md`, và suite `custom-api` cùng D-237 vào `tests/parity/README.md`.
- [ ] T107 Chạy các kịch bản tay của `cl/quickstart.md` trên môi trường `proxy-api` và ghi kết quả vào
      `cl/quickstart.md`; đo SC-001 (dưới 3 phút) một lần.
      2026-12-20: 15 kịch bản đã chạy bằng trình duyệt trong app, curl, psql (bảng kết quả ở cuối `quickstart.md`), ba
      lỗi web đã sửa. Còn lại cho người: đo SC-001, tạo lại chỉ bằng bàn phím, trình đọc màn hình thật.
- [X] T108 Đóng lượt 3: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e` và `eslint apps/web-e2e`;
      `pnpm nx run web:test:unit -- use-custom-apis CustomApi ParamList StepList TestRunPanel SettingsNavigation sync
      lang content sync-docs`; `pnpm --dir apps/web exec vitest run --project browser --coverage.enabled=false CustomApi
      ParamList StepList TestRunPanel`; `pnpm nx run web:build` và `web:check-bundle`; E2E `settings-custom-api`,
      `settings-parity-ui`, `settings-sync` ở ba cấu hình; coverage BE ≥ 80 %, FE ≥ 60 %. Cập nhật Status của
      `cl/spec.md` và `docs/speckit/042-custom-api.md`. `git add` theo đường dẫn (không hai file `project.json`); commit
      `feat(web): Settings > Custom APIs with test run, sync group and docs (spec 042, lượt 3)` với trailer
      Co-Authored-By; push khi CI của commit trước xanh; theo dõi CI (`quality`, `e2e-web`, `parity`) xanh, sửa đỏ.
      `graphify update .`.

  Ghi chú lượt 3 (2026-12-19): các ca trình duyệt của T079, T081, T082, T088 (axe sáng và tối của danh sách, form GET có
  kết quả chạy thử, lỗi database, các bước có lỗi máy chủ; editor có nhãn, mô tả, Esc rồi Tab) nằm chung trong
  `cr/CustomApiItemRoute.browser.test.ts`; ca unit của khung chạy thử (T082) nằm trong `cr/CustomApiItemRoute.test.ts`.
  `ParamList.test.ts` và `StepList.test.ts` là file unit riêng. T107 (kịch bản tay) để chủ dự án chạy, như 041.
  T108 đóng 2026-12-20: CI 50506535450 của 595fe8bf đỏ ở `settings-sync.spec.ts` (test xuất file chưa bỏ chọn nhóm
  Custom APIs), sửa ở 9332a11c; CI 50513320791 xanh trừ `security` (tedious GHSA-2mw9-3rwf-qwcg, chủ dự án để sau).

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2. T011 có điểm dừng: không làm tiếp.
- Lượt 1: Phase 2 → Phase 3 (US1) → Phase 4 (US2) → Phase 5 (US4) → Phase 6 (US5) → Phase 7 (US7, T060).
- Lượt 2 chỉ bắt đầu khi T060 xong và CI xanh: Phase 8 (US3) → Phase 9 (US6, T073).
- Lượt 3 chỉ bắt đầu khi T073 xong, CI xanh và design owner đã duyệt Q-60: Phase 10 → 11 → 12 → 13 → 14 → 15 → 16.

### User story

- **US1 (P1)**: sau Phase 2. Phần API (Phase 3) không phụ thuộc story khác; phần web (Phase 11) cần Phase 10.
- **US2 (P1)**: cần controller `/api/*` của US1 (T033).
- **US4 (P2)**: cần service của US1 (T033); US1 chạy được mà không có US4, nhưng lượt 1 không commit khi thiếu US4
  (định nghĩa nguy hiểm sẽ lưu được).
- **US5 (P2)**: cần hai controller của US1.
- **US7 (P2)**: cần mọi route của lượt 1.
- **US3 (P2)**: cần US1, US2, US4 và số đo T009.
- **US6 (P3)**: cần US3 (dạng đầy đủ của định nghĩa) cho ca sync; phần xóa policy chỉ cần US1.

### Trong một story

- Test viết trước và chạy đỏ.
- Module thuần (`ca/*.ts`) trước service, service trước controller.
- `ca/runner.ts` được sửa ở T031, T039, T041, T064: làm tuần tự. `api/controllers/custom-api.controller.ts` được sửa ở
  T033, T040, T053, T065: làm tuần tự. `cr/CustomApiItemRoute.vue` được sửa ở T087, T091, T093, T096: làm tuần tự.

### Song song

- T004–T010 dùng chung script của T003 nhưng ghi các dòng khác nhau của bảng số đo; chạy tuần tự trên một máy để không
  tranh database.
- Trong mỗi phase, các task test có [P] viết cùng lúc được (khác file).
- T029, T030 song song; T046, T047 song song; T085, T086 song song; T101, T102, T104, T106 song song.

---

## Parallel Example: User Story 1 (phần API)

```bash
# Viết cùng lúc các test của US1 (khác file):
Task: "T020 parity/custom-api/read.test.ts"
Task: "T022 ca/path.test.ts"
Task: "T023 ca/params.test.ts"
Task: "T024 ca/runner.test.ts (phần đọc)"
Task: "T025 ca/definitions.test.ts"

# Rồi hai module thuần không phụ thuộc nhau:
Task: "T029 ca/path.ts"
Task: "T030 ca/params.ts"
```

---

## Implementation Strategy

### MVP (Phase 1–4)

Phase 1–3 cho admin tạo, chạy thử và gọi một endpoint GET qua `curl`; Phase 4 khóa quyền gọi và lỗi. MVP chưa commit
được: lượt 1 đủ (Phase 1–7) mới commit, vì thiếu Phase 5 thì định nghĩa nguy hiểm lưu được và thiếu Phase 7 thì parity
`bootstrap` đỏ vì bảng mới.

### Tăng dần

Lượt 1 (đo và API đọc, một commit, CI xanh) → lượt 2 (API ghi, xóa policy, sync, deploy, một commit, CI xanh) → cổng
Q-60 → lượt 3 (web, E2E, docs, một commit, CI xanh). Dừng và hỏi chủ dự án khi: số đo khác cột "Mong đợi" (T011, T033a);
SC-010 không đạt 1 giây (T073); `cors` dùng chung container với `proxy-api` (T099); xuất hiện khác biệt mới so với
Directus.

---

## Notes

- Tính năng tắt mặc định, nên giữa các lượt `main` có một phần của 042 mà người dùng không thấy; sau lượt 1 một endpoint
  POST, PATCH lưu được nhưng gọi thì 404 (T033), tới T065.
- Chốt sau `/speckit.analyze` (2026-12-19, `cl/spec.md` Clarifications): FR-048, sync qua cùng các kiểm khi lưu (T069,
  T072); mã `INVALID_QUERY` của chạy thử (T020, T027); endpoint tắt không tham gia so khớp (T022, T025, T029, T035);
  một ca parity cho FR-056 (T038a). Còn là đề xuất của plan, chủ dự án chưa nói gì: cách nạp lại 60 giây không dùng
  timer. Tên cột, khóa JSON và `type` của lỗi ở `cl/data-model.md`: chủ dự án duyệt như đề xuất 2026-12-19, trước lượt 1.
- Task thêm sau `/speckit.analyze` mang hậu tố chữ (T033a, T038a, T049a), như T028a của 031; làm theo thứ tự trong file.
- Tương ứng với Success Criteria: SC-001 (T107), SC-002 và SC-003 (T020), SC-004 (T037), SC-005 (T035, T049), SC-006
  (T038), SC-007 (T061), SC-008 (T063), SC-009 (T045), SC-010 (T070), SC-011 (T068), SC-012 (T067), SC-013 (T060, T073,
  T108 qua CI), SC-014 (T079, T083, T088, T092, T094, T098), SC-015 (T049, T050).
- Commit theo lượt, không theo task.

## Phase 17: Convergence

- [X] T109 Chạy `nightly.yml` (thủ công) cho `mssql`, `oracle`, `cockroachdb` và ghi kết quả của nhánh vendor ngoài ba
      loại trong `parity/custom-api/routes.test.ts` (T049a: route quản lý 503 `SERVICE_UNAVAILABLE` cho admin, `/api/x`
      404 khi đã đăng nhập, 401 khi chưa) vào `cl/research.md` R16; khác FR-004 thì dừng, báo chủ dự án per FR-004
      (partial)
- [X] T110 Chạy `nightly.yml` cho `maria` và `postgres10` (hai profile `getDatabaseClient` coi là `mysql`, `postgres`)
      với suite `parity/custom-api/`, rồi ghi kết quả vào `cl/research.md` R16 thay câu "Chưa đo"; khác Postgres 13 hay
      MySQL 8 thì dừng, báo chủ dự án per FR-004 và plan: điểm 12 (partial)
- [X] T111 Thêm vào `cr/CustomApiItemRoute.browser.test.ts` một lượt axe ở độ rộng 1024 px (sáng và tối, form GET có
      kết quả chạy thử và form POST có các bước): test hiện chạy ở 1440 px, E2E ở 768 và 1280 px per SC-014 và
      `contracts/web.md` "A11y" (partial)

  Nightly 50582943533 (2026-12-20): T110 xong (postgres10, maria xanh). T109: mssql, oracle khớp FR-004; cockroachdb
  chưa đo vì `env-up` hỏng ở migration 022 (có từ trước 042, xem `cl/research.md` R16); đo ở máy với cặp chính
  ngày 2026-12-20, khớp FR-004, T109 xong.

## Phase 18: Đổi của chủ dự án 2026-12-21 và audit

- [X] T112 POST, PATCH chạy một script 1-10 câu trong `sql` (`steps` luôn `null`), cột hay alias một câu trả về là giá
      trị cho câu sau, bỏ khoảng số dòng và hai mã `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW` per FR-029..FR-037,
      D-237.5 (`checks.ts`, `runner.ts`, controller, service, parity `write.test.ts`, `definitions.test.ts`; e689400a)
- [X] T113 Một `SqlEditor` cho mọi method, bỏ `StepList.vue`; dòng gợi ý của node-sql-parser 5.4.0: lỗi cú pháp, rồi bảng
      và cột không có trong schema, không chặn Lưu per FR-041a (`syntax.ts`, `syntax.test.ts`, route tests, E2E; e689400a)
- [X] T114 Mục "Mô tả cho công cụ AI" có nút Copy ở guide vi, en; dòng loại database điền theo probe 032 per FR-068a
      (`DocsRoute.vue`, `DocsRoute.test.ts`, `docs.css`; e689400a)
- [X] T115 Audit: câu `select` của GET trên client mysql chạy trong ngoặc (MariaDB giữ `order by`), câu `with` ghi vào
      Giới hạn G-11; giá trị JSON giữa các câu bind thành chuỗi; connection bị hủy bỏ khỏi pool; log `commit` và xóa cache
      ra ngoài `try`; định nghĩa qua lại luật khi nạp per FR-034, FR-052, FR-063, G-11 (unit, parity `read.test.ts`,
      `write.test.ts`; 8663c0e3)
- [X] T116 Chạy `nightly.yml` cho `maria` với suite `parity/custom-api/` để đo ca "the row limit cuts the answer" (giảm
      dần) và ca người gọi ngắt trên MariaDB per G-11

  Nightly 50671152547 (2026-12-21, 8663c0e3): `custom-api/` xanh trên maria (read 9, 1 bỏ qua chỉ Postgres; write 9),
  postgres10, mysql, sqlite3; các ca đỏ ở mọi vendor trùng danh sách của nightly 50582943533, không ca mới.
- [X] T117 Chạy lại tay mục 8 của quickstart với một script ghi nhiều câu trong form (bản bước đã chạy 2026-12-19) per
      FR-029..FR-037

  Chạy 2026-12-22 ở parity Postgres local (image từ 10f2ad81), kết quả ở dòng 8 của bảng trong `quickstart.md`.

## Phase 19: Sửa sau lượt thử OWASP Top 10 (2026-12-21)

Chủ dự án chọn "Sửa 3, 5, 6, 7", rồi "Thêm danh sách chặn" (điểm 1) và "C1" (điểm 2); xem Clarifications "Session
2026-12-21 (sau lượt thử OWASP Top 10)".

- [X] T118 Từ chối khi lưu cú pháp database đọc khác bộ quét, chú thích `--` kết thúc ở `\r` per FR-042a (`checks.ts`
      `unreadable()`, `checks.test.ts`)
- [X] T119 SQL tối đa 20.000 ký tự, mã `custom_api_sql_length`, chuỗi overlay en-US, vi-VN per FR-041b (`checks.ts`,
      `checks.test.ts`, overlay)
- [X] T120 Trên Postgres reset thiết lập phiên và đặt lại search path trước commit per FR-022b (`runner.ts`,
      `runner.test.ts`)
- [X] T121 POST, PATCH bằng cookie phiên cần `Content-Type: application/json`, không thì 415 per FR-050a
      (`custom-api.controller.ts`, `custom-api.controller.test.ts`, API supplement)
- [X] T122 Danh sách tên chỉ superuser của Postgres dùng được và cú pháp `U&` per FR-044a, FR-042a (`blocklist.ts`,
      `blocklist.test.ts`, `checks.ts`)
- [X] T123 Pool connection riêng cho câu SQL của Custom API trên Postgres, MySQL; biến
      `BACKOFFICE_CUSTOM_API_DB_POOL_MAX` per FR-022a (`database/index.ts`, `server.ts`, controller, service, `libs/env`,
      trang Configuration, `deploy/README.md`)
- [X] T124 Hướng dẫn vi, en (Giới hạn, khối cho công cụ AI), `data-model.md`, `contracts/api.md`, `contracts/tests.md`
- [X] T125 Ca parity mới trong `definitions.test.ts`, `write.test.ts`, `read.test.ts` chạy xanh trên Postgres, MySQL,
      SQLite per FR-022a, FR-041b, FR-042a, FR-044a, FR-050a

  Chạy local 2026-12-21 (working tree, `src/custom-api` + `src/server/info.test.ts`): postgres 94 qua, 18 bỏ qua; mysql 92
  qua, 19 bỏ qua; sqlite3 86 qua, 22 bỏ qua. CI 50751817706 (10f2ad81) xanh.
- [X] T126 Chủ dự án quyết: role database không phải superuser ở compose; `to_jsonb(u)`, `u::text` trên
      `directus_users` (G-6)

  Quyết 2026-12-29 "A2, B1": chỉ tài liệu, không đổi code và compose (`deploy/README.md` mục "Custom API", Giới hạn của
  `guides/custom-apis.md` vi, en, G-6 của spec).
