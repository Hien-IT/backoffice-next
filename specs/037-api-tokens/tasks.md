---

description: "Danh sách task cho feature 037: nhiều API token có tên và hạn dùng cho mỗi user"
---

# Tasks: Nhiều API token có tên và hạn dùng cho mỗi user

**Input**: Tài liệu thiết kế trong `/specs/037-api-tokens/`
**Prerequisites**: `plan.md`, `spec.md` (D-221..D-221.3, recipe Q-55, bảng chuỗi và mười bốn điểm của plan duyệt
2026-12-05). Dùng thêm `research.md` (R1–R13), `data-model.md`, `contracts/` (`api.md`, `web.md`, `tests.md`),
`quickstart.md`, `checklists/` (`security.md`, `api-compat.md`).

**Điều kiện bắt đầu**: spec, plan, tasks của 037 đã commit lên `main` (T001). Làm trên `main`, không branch; script
`.specify` cần `SPECIFY_FEATURE=037-api-tokens`. Checkout dùng chung với các phiên khác: `git add` theo đường dẫn,
không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json`; chỉ push khi `main` không có run CI đang chạy (push hủy run cũ). Không sửa file dưới
`directus/`. Máy local: chạy test từng file, `--maxWorkers=1`; không dừng container của phiên khác; với `-- <file>` thì
`parity-tests:parity` cần `TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: bảy route dưới `/backoffice/users/me/tokens` và `/backoffice/users/:pk/tokens` (D-221, `doc`, test từng
  app bằng `appRequest`). Hành vi có sẵn bị chạm: bước xác thực của mọi request (D-221.1); static token và JWT phải cho
  cùng kết quả ở hai app (`parity()`). Đối chiếu: `parity/auth/api-tokens.test.ts`; blackbox và parity hiện có không
  đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (research R13): **Lượt 1 (API)** = Phase 1, 2, 3
(US1 API), 4 (US2 API), 5 (US3 API), 6 (US4), 7 (US5 + đóng lượt); **Lượt 2 (Web)** = Phase 8 (US1 web), 9 (US2 web),
10 (US3 web), 11 (E2E), 12 (Polish + đóng lượt). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test,
build, parity/E2E liên quan xanh, commit, push khi `main` rảnh, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `mig/` = `apps/api/src/database/backoffice-migrations/`; `web/` =
  `apps/web/src/`; `e2e/` = `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` = `specs/037-api-tokens/`.
- `<V>` = version của migration theo ngày viết: `20261205B` nếu viết 2026-12-05 (`20261205A` đã dùng ở 036), ngày khác
  thì `<yyyymmdd>A` (research R1).
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 037, D-221): ...`.
- Số ca "#n" là số ca trong `cl/contracts/tests.md`, mục Parity.
- Giá trị token trong test dựng từ các phần ghép lại (gitleaks đọc chuỗi `token: '<literal>'` là khóa lộ; bài học 035).

---

## Phase 1: Setup (lượt 1)

**Purpose**: bảo đảm tài liệu của 037 đã ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short`: ngoài hai `project.json` của phiên khác không còn gì của `specs/037-api-tokens/`,
      `docs/speckit/037-api-tokens.md`, `SPECKIT-GUIDE.md` chưa commit; còn thì `git add` đúng các đường dẫn đó và
      commit `docs(037): spec, plan and tasks for named API tokens [skip ci]` với trailer Co-Authored-By; push khi
      `main` không có run CI đang chạy.

---

## Phase 2: Foundational (bảng `backoffice_tokens` và đăng ký system collection)

**Purpose**: bảng và việc ẩn nó ở cả API lẫn web; mọi user story dùng bảng này.

**⚠️ CRITICAL**: xong phase này mới làm các story.

### Tests (MANDATORY) ⚠️

- [X] T002 [P] Viết `mig/<V>-create-backoffice-tokens.test.ts` (mẫu `mig/20261101A-create-backoffice-passkeys.test.ts`),
      chạy đỏ: `up` tạo bảng với tám cột của `cl/data-model.md` (kiểu, cho phép rỗng), index `backoffice_tokens_user_index`,
      unique `backoffice_tokens_token_hash_unique`; chạy `up` lần hai không lỗi và không đổi bảng; bảng đã có dữ liệu
      thì giữ nguyên dòng.
- [X] T003 [P] Thêm `<V>` vào các test có danh sách version: mọi `mig/*.test.ts` liệt kê `20261205A`,
      `api/database/validate-migrations.test.ts`, `apps/api/test/directus-db.ts` (grep `20261205A` và
      `backoffice_passkeys` trong `apps/api` để không sót file); chạy đỏ.
- [X] T004 [P] `libs/system-data/src/collections/index.test.ts`: ca "backoffice_tokens is a hidden system collection
      (spec 037, D-221.3)" theo ca của `backoffice_passkeys` (`hidden: true`, `isSystemCollection` đúng); chạy đỏ.
- [X] T005 [P] `web/stores/collections.test.ts` và `web/modules/settings/routes/data-model/CollectionsRoute.test.ts`:
      thêm `backoffice_tokens` vào ca "không có trong danh sách Data Model" như `backoffice_passkeys`; chạy đỏ.

### Implementation

- [X] T006 Viết `mig/<V>-create-backoffice-tokens.ts` theo khuôn `20261101A` (`hasTable`, `try` rồi kiểm lại khi process
      khác tạo trước): `id` uuid khóa chính, `user` uuid not null có index, `name` string(255) not null, `token_hash`
      string(64) not null unique, `hint` string(8) not null, `date_created` timestamp not null mặc định `now`,
      `expires` timestamp `nullable()`, `last_used` timestamp `nullable()` (thứ tự này: MySQL 5.7, ghi chú ở
      `20261101A`); không khóa ngoại, không dòng `directus_fields`; comment đầu file `Backoffice (spec 037, D-221.3)`.
      Đăng ký trong `mig/index.ts` (`BACKOFFICE_MIGRATIONS`). T002, T003 xanh.
- [X] T007 `libs/system-data/src/collections/collections.yaml`: thêm `backoffice_tokens` (`hidden: true`) sau
      `backoffice_passkeys` với comment như các bảng `backoffice_*`; `api/services/graphql/schema/index.ts`: thêm
      `'backoffice_tokens'` vào danh sách loại khỏi GraphQL (cạnh `'backoffice_passkeys'`, `:54`); build
      `libs/system-data` nếu test đọc `dist`. T004 xanh.
- [X] T008 `web/stores/collections.ts`: thêm `'backoffice_tokens'` vào danh sách ẩn (cạnh `'backoffice_passkeys'`,
      `:36`) với comment `Backoffice (spec 037, D-221.3)`. T005 xanh.

**Checkpoint**: bảng tạo được và chạy lại được; không hiện ở `/items`, GraphQL, Data Model.

---

## Phase 3: User Story 1 - User tạo token có tên và dùng nó gọi API, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: `POST` và `GET /backoffice/users/me/tokens`; token có tên được nhận làm access token (research R2, R3, R5).

**Independent Test**: unit `tokens`, `get-accountability-for-token`, controller xanh; parity #2, #3, #4, #6 xanh trên
Postgres.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T009 [P] [US1] Viết `api/auth/tokens/tokens.test.ts` (knex-mock-client hoặc SQLite trong bộ nhớ như
      `api/auth/sessions/sessions.test.ts`), chạy đỏ. `create`: giá trị bắt đầu bằng `bo_`, dài 46, chỉ ký tự
      base64url; dòng lưu sha256 hex và 4 ký tự cuối, không cột nào chứa giá trị; trả đối tượng Token của
      `cl/data-model.md` kèm `token`. `list`: chỉ dòng của user, `date_created` giảm dần, thời điểm là chuỗi ISO,
      không có `token_hash`. `findTokenUser`: token không có tiền tố → `undefined` và 0 câu query; còn hạn + user
      `active` → `{ id, role }`, cũng vậy với user có `provider` khác `default` (ví dụ `ldap`; FR-007); `expires` đã
      qua, user `suspended`, không có user → `undefined`; `last_used` rỗng
      hoặc cũ hơn 60 giây → đúng một câu UPDATE; mới hơn 60 giây → 0 câu UPDATE; UPDATE lỗi → vẫn trả user và có một
      dòng log `warn` không chứa giá trị token.
- [X] T010 [P] [US1] `api/utils/get-accountability-for-token.test.ts` (file có sẵn, thêm ca), chạy đỏ: static token hợp lệ → số câu query như trước 037 và `findTokenUser` không được gọi; JWT hợp lệ →
      không gọi; token `bo_` hợp lệ → accountability có `user`, `role`, `roles`, `admin`, `app` giống nhánh static;
      token `bo_` không có trong bảng → `InvalidCredentialsError`; token lạ không tiền tố → `InvalidCredentialsError`
      và không câu query nào vào `backoffice_tokens`.
- [X] T011 [P] [US1] Viết `api/controllers/backoffice-tokens.controller.test.ts` (supertest, mẫu
      `api/controllers/backoffice-sessions.controller.test.ts`), chạy đỏ, phần `me`: `GET` 200 `{ data: [] }` rồi có
      dòng sau `POST`; `POST` 200 có `token`, header `Cache-Control: no-store`; `res.locals.cache` là `false` ở cả hai;
      không user → 401; body sai (thiếu `name`, `name` rỗng hoặc toàn khoảng trắng, `name` 256 ký tự, thiếu `expires`,
      `expires` quá khứ, `expires` không phải ngày) → 400 `INVALID_PAYLOAD`; `expires: null` → 200; câu trả lời `GET`
      không có `token`, `token_hash`; mỗi lần tạo có đúng một dòng log `info` (spy logger) có user gọi, user đích, id
      của token và không chứa giá trị token hay băm của nó (FR-029, US4 kịch bản 2).
- [X] T012 [US1] Viết `parity/auth/api-tokens.test.ts` (mẫu `parity/auth/sessions.test.ts`, kiểm từng app bằng
      `appRequest`), chạy đỏ, các ca #2 (tạo bằng static token của admin), #3 (`GET /users/me` bằng header và bằng
      query `access_token`: Backoffice 200 đúng user, Directus 401 `INVALID_CREDENTIALS`), #4 (GraphQL `users_me` ở
      `/graphql/system` và một query items ở `/graphql`), #6 (user thường có policy chỉ gồm quyền app và quyền đọc một collection, không có quyền sửa `directus_users`, tự
      tạo token bằng static token của mình (FR-008); token đó đọc `/items/<collection>` cho cùng kết quả với static
      token của user đó), #18 (user có `provider: 'ldap'` do admin tạo kèm static token: tự tạo token và gọi
      `/users/me` bằng token đó → 200; FR-007). Thêm file vào `parity/suite.ts` cạnh `src/auth/sessions.test.ts`.

### Implementation for User Story 1

- [X] T013 [US1] Viết `api/auth/tokens/tokens.ts` (module thuần nhận `knex`, comment đầu file `Backoffice (spec 037,
      D-221, research R2..R6)`): hằng `PREFIX = 'bo_'`, `MAX_TOKENS = 20`, `LAST_USED_INTERVAL_MS = 60_000`; `hash()`
      sha256 hex; `create(knex, user, { name, expires })` (`randomBytes(32).toString('base64url')`, `randomUUID()`,
      insert, trả Token + `token`; chưa có kiểm giới hạn, T029 thêm); `list(knex, user)`; `findTokenUser(knex, token)`
      theo research R3, R5 (một câu join `directus_users` lọc `status = 'active'`, so `expires` trong JS bằng `toDate`
      của `api/auth/password-policy/history.ts`, UPDATE `last_used` không chờ với `.catch` ghi `warn`). Thời điểm trả
      ra qua `toIso` của `api/auth/sessions/sessions.ts`. T009 xanh.
- [X] T014 [US1] `api/utils/get-accountability-for-token.ts`: trong nhánh không phải JWT, đổi `const user` thành `let`,
      và ngay trước `if (!user) throw` thêm `if (!user) user = await findTokenUser(database, token);` với comment
      `Backoffice (spec 037, D-221.1): a named token, looked up only after DR's static token missed`; giữ dòng `Ported
      from`. T010 xanh; các test auth có sẵn xanh nguyên.
- [X] T015 [US1] Viết `api/controllers/backoffice-tokens.controller.ts` (`@Controller('backoffice')`, comment đầu file
      như `backoffice-sessions.controller.ts`): hàm `me(req)` (không user → `InvalidCredentialsError`), Joi
      `createSchema` (`name` `trim().min(1).max(255).required()`, `expires` `date().iso().greater('now').allow(null)
      .required()`), `GET users/me/tokens`, `POST users/me/tokens` (`@HttpCode(200)`, `Cache-Control: no-store`, một
      dòng log `info` nêu user gọi, user đích, id của token); mọi route đặt `res.locals['cache'] = false`. Đăng ký
      trong `api/app.module.ts`. T011 xanh.
- [X] T016 [US1] Chạy `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/api-tokens`: #2, #3, #4, #6 xanh.
      (Kết quả: không chạy ở máy dev; ở CI 47503098397 và 47514462246, Postgres full, MySQL và SQLite reduced: xanh.)

**Checkpoint**: tạo token và gọi API bằng token chạy được qua `curl`.

---

## Phase 4: User Story 2 - User xem, đổi tên và xóa token của mình, phần API (Priority: P1, lượt 1)

**Goal**: `PATCH` và `DELETE /backoffice/users/me/tokens/:id`; danh sách có `last_used`, token hết hạn (research R6).

**Independent Test**: unit xanh; parity #8, #12, #17 xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T017 [US2] `api/auth/tokens/tokens.test.ts`, chạy đỏ: `rename` đổi `name` và chỉ `name`; `remove` xóa dòng; id
      của user khác, id không tồn tại, id sai dạng uuid → `ForbiddenError` và không dòng nào đổi; `list` trả cả token
      đã hết hạn.
- [X] T018 [US2] `api/controllers/backoffice-tokens.controller.test.ts`, chạy đỏ: `PATCH users/me/tokens/:id` 200 trả
      Token mới, body sai → 400, body có thêm `expires` hoặc `token` → 400 và dòng không đổi (FR-012), id lạ → 403; `DELETE users/me/tokens/:id` 204, id lạ → 403; cả hai đặt
      `res.locals.cache` là `false`; câu trả lời `PATCH` không có `token`, `token_hash`; mỗi lần đổi tên, xóa có đúng
      một dòng log `info` không chứa giá trị token.
- [X] T019 [US2] `parity/auth/api-tokens.test.ts`, chạy đỏ: #8 (danh sách sau lần tạo không có `token`, `token_hash`;
      đọc bảng bằng knex của suite: không cột nào chứa giá trị, `token_hash` bằng sha256 hex của giá trị), #12 (`:id`
      của user khác và `:id` không tồn tại cùng 403), #17 (`last_used` rỗng sau khi tạo, có giá trị sau một request,
      không đổi sau request thứ hai ngay sau đó), và ca xóa: user có hai token, xóa một: token đã xóa gọi `/users/me` nhận 401 cùng body với một token `bo_` không
      tồn tại; token còn lại và static token của user vẫn 200 (US1 kịch bản 10).

### Implementation for User Story 2

- [X] T020 [US2] `api/auth/tokens/tokens.ts`: `rename(knex, user, id, name)`, `remove(knex, user, id)` (kiểm
      `isValidUuid` của `api/utils/is-valid-uuid.ts` trước khi query; `where({ id, user })`; 0 dòng → `ForbiddenError`).
      T017 xanh.
- [X] T021 [US2] `api/controllers/backoffice-tokens.controller.ts`: Joi `renameSchema`, `PATCH users/me/tokens/:id`,
      `DELETE users/me/tokens/:id`, mỗi lần một dòng log `info`. T018, T019 xanh.

**Checkpoint**: vòng đời tạo, đổi tên, xóa của chính mình đủ ở API.

---

## Phase 5: User Story 3 - Admin quản lý token của user khác, phần API (Priority: P2, lượt 1)

**Goal**: `GET`, `POST`, `DELETE` dưới `/backoffice/users/:pk/tokens` chỉ cho `admin_access`.

**Independent Test**: unit controller xanh; parity #11 xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T022 [US3] `api/controllers/backoffice-tokens.controller.test.ts`, chạy đỏ: ba route `:pk`: không admin → 403;
      `:pk` sai dạng uuid hoặc không phải user có thật → 403; admin → `GET` 200, `POST` 200 (dòng có `user` = `:pk`),
      `DELETE` 204; `:id` thuộc user khác với `:pk` → 403; `:pk` là chính người gọi → chạy như route `me`; không có
      route `PATCH users/:pk/tokens/:id` (404).
- [X] T023 [US3] `parity/auth/api-tokens.test.ts`, chạy đỏ: #11 (user thường có policy đọc và sửa `directus_users`:
      ba route `:pk` của user khác 403; admin: `GET`, `POST`, `DELETE` chạy; token admin tạo cho user khác gọi
      `/users/me` trả user kia; chủ token đọc `GET users/me/tokens` ngay sau đó thấy token admin vừa tạo (US4 kịch
      bản 10); admin tạo token cho user `suspended` → 200, token đó 401 tới khi user `active`).

### Implementation for User Story 3

- [X] T024 [US3] `api/controllers/backoffice-tokens.controller.ts`: hàm `target(req)` như của
      `backoffice-sessions.controller.ts` (`:29`–`:42`: admin, `:pk` là người gọi, `isValidUuid`, user có thật), ba
      route `:pk` đặt sau các route `me`. T022, T023 xanh.

**Checkpoint**: admin quản lý được token của tài khoản dịch vụ.

---

## Phase 6: User Story 4 - Token không lộ và không vượt quyền (Priority: P2, lượt 1)

**Goal**: token có tên không quản lý token; giới hạn 20; xóa theo user; từ chối giống nhau (research R4, R6, R9).

**Independent Test**: unit xanh; parity #7, #9, #10, #13, #14, #15 xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T025 [US4] `api/auth/tokens/tokens.test.ts`, chạy đỏ: `isNamedToken`: tiền tố + có trong bảng → `true`; tiền tố
      nhưng không có trong bảng → `false`; không tiền tố hoặc `null` → `false` và 0 câu query; `create` khi user đã có
      20 dòng (tính cả dòng hết hạn) → `InvalidPayloadError` với `reason` `A user can have at most 20 API tokens`;
      `deleteTokensOfUsers(knex, keys)` xóa đúng dòng của các user đó và không lỗi khi bảng chưa có (`hasTable`).
- [X] T026 [US4] `api/controllers/backoffice-tokens.controller.test.ts`, chạy đỏ: với `req.token` là một token có tên,
      `POST`, `PATCH`, `DELETE` của `me` và `POST`, `DELETE` của `:pk` → 403, hai `GET` → 200; với `req.token` là
      static token trùng tiền tố (không có trong bảng) → các route ghi chạy; `POST` thứ 21 → 400.
- [X] T027 [P] [US4] `api/services/users.service.test.ts`, chạy đỏ: `deleteMany` gọi xóa dòng `backoffice_tokens` của
      các user bị xóa (theo ca của `backoffice_passkeys`).
- [X] T028 [US4] `parity/auth/api-tokens.test.ts`, chạy đỏ: #7 (hết hạn bằng cách sửa `expires` trong DB về quá khứ,
      đã xóa, user `suspended` → 401 cùng body với token không tồn tại; kích hoạt lại user → 200), #9 (số dòng
      `directus_activity` và `directus_revisions` không đổi sau tạo, đổi tên, xóa), #10 (token có tên: `GET` 200, ba
      route ghi 403; static token: cả bốn chạy), #13 (token thứ 21 → 400), #14 (xóa user ở Backoffice: bảng không còn
      dòng của user, token 401), #15 (`/items/backoffice_tokens` 403; introspection của `/graphql/system` không có
      kiểu `backoffice_tokens`), và ca phiên share, public gọi `GET users/me/tokens` → 401.

### Implementation for User Story 4

- [X] T029 [US4] `api/auth/tokens/tokens.ts`: `isNamedToken(knex, token)`, `deleteTokensOfUsers(knex, keys)`; kiểm
      giới hạn trong `create` (đếm rồi insert, comment `shortcut: two concurrent creates can exceed the limit by one,
      add a lock if the limit becomes a hard constraint`). T025 xanh.
- [X] T030 [US4] `api/controllers/backoffice-tokens.controller.ts`: hàm `noNamedToken(req)` gọi `isNamedToken` và ném
      `ForbiddenError`, gọi ở năm route ghi trước mọi việc khác (comment `clarify 2026-12-05, research R4`). T026 xanh.
- [X] T031 [US4] `api/services/users.service.ts`: sau lệnh xóa `backoffice_passkeys` (`:342`–`:345`) thêm
      `await deleteTokensOfUsers(this.knex, keys);` với comment `Backoffice (spec 037, FR-028)`. T027, T028 xanh.

**Checkpoint**: mọi đường từ chối trả đúng mã; không dấu vết giá trị token.

---

## Phase 7: User Story 5 - Chạy song song với Directus và Environment Sync (Priority: P2) + đóng lượt 1

**Goal**: D-221..D-221.3 có trong bộ đối chiếu; static token như cũ; sync nhận token có tên; docs API; benchmark.

**Independent Test**: bộ `reduced` trên Postgres, MySQL, SQLite xanh; `parity-tests:bootstrap` xanh.

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T032 [P] [US5] `tests/parity/accepted-differences.ts`: bốn entry `D-221`, `D-221.1`, `D-221.2`, `D-221.3`
      (`feature: '037'`, `kind: 'doc'`, `reason` nêu route, hành vi ở từng app và file test), sau entry `D-220.1`;
      `parity/accepted-differences.test.ts` xanh.
- [X] T033 [US5] `parity/auth/api-tokens.test.ts`, chạy đỏ rồi xanh: #1 (bảy route ở Directus 404), #5 (static token
      của một user: `GET /users/me` qua `parity()` giống nhau ở hai app, trước và sau khi user đó có token có tên),
      #16 (đọc `/items/<collection>` hai lần bằng token có tên cho cùng câu trả lời với static token của user đó; nếu
      cặp chính của profile parity không bật cache thì ghi điều đó vào `cl/research.md` R7 và giữ ca như một phép so
      sánh câu trả lời), #19 (token có tên gửi ở cả header lẫn query `access_token`: `parity()` cho cùng câu trả lời
      từ chối ở hai app, luật có sẵn; US4 kịch bản 11).
- [X] T034 [P] [US5] `parity/sync/diff.test.ts`: một ca tạo token có tên cho admin ở nguồn qua
      `POST /backoffice/users/me/tokens` rồi gọi `POST /backoffice/sync/diff` với token đó → 200 như với static token
      (FR-035); `api/sync/groups.test.ts` (hoặc file test có sẵn của `groups.ts`): không group nào có
      `table: 'backoffice_tokens'`.
- [X] T035 [P] [US5] `parity/bootstrap/cli.test.ts`, `parity/bootstrap/cross.test.ts`,
      `parity/deploy/backoffice-migrations.test.ts`: thêm `<V>` và bảng `backoffice_tokens` vào các danh sách version
      và bảng (theo chỗ của `20261205A` và `backoffice_passkeys`); `parity/normalizers.test.ts`: một ca
      `backoffice_tokens` bị bỏ khỏi `/collections`, introspection và SDL như ca của `backoffice_passkeys`.

### Implementation for User Story 5

- [X] T036 [P] [US5] `web/docs/api/supplement/backoffice.yaml`: bảy operation theo `cl/contracts/api.md` (schema
      `BackofficeApiToken`, `BackofficeApiTokenCreated`, `x-access` `authenticated` cho `me`, `admin` cho `:pk`), đặt
      sau các operation `/backoffice/users/.../sessions` (`:510`–`:581`); chuỗi tiếng Anh trong
      `web/docs/api/supplement/en.json`; chạy `node apps/web/scripts/sync-docs-api.mjs` và
      `node apps/web/scripts/sync-docs-api.mjs --missing`; commit cả file sinh ra; test `sync-docs-api.test.ts` xanh;
      không chữ "Directus" (`check-brand`).
- [X] T037 [P] [US5] `tests/benchmark/src/items.ts` (và `seed-items.ts` nếu cần): một dòng chỉ Backoffice
      "GET /items (named token)" theo cách dòng `?search=` chỉ Backoffice của 030: seed tạo token qua
      `POST /backoffice/users/me/tokens` bằng static token của user đọc; `tests/benchmark/src/compare.test.ts` xanh.

### Đóng lượt 1

- [X] T038 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test`;
      `pnpm nx run web:test:unit -- collections CollectionsRoute sync-docs-api`; `TEST_DB=postgres pnpm nx run
      parity-tests:parity -- auth/api-tokens auth/sessions auth/login auth/passkey schema/overview`; bộ `reduced` trên
      MySQL và SQLite (thời điểm đọc ra đúng chuỗi ISO; `expires` so đúng); MSSQL, Oracle, CockroachDB, MariaDB không
      đo ở 037 (`nightly.yml` chỉ chạy tay); `pnpm nx run parity-tests:bootstrap`; profile `sync` cho T034;
      `pnpm nx run api:build`. Ghi vào `cl/research.md` (mục "Kết quả đo ở lượt 1") kết quả của các điểm [Inference]
      và [Unverified]: Environment Sync với token có tên, snapshot schema không chứa bảng token, admin đọc
      `token_hash` qua flow/extension, cache #16, thời gian của lượt tra trượt. Cập nhật `cl/spec.md` Status ("lượt 1
      ... commit ...") và `docs/speckit/037-api-tokens.md` (đoạn "Trạng thái"). `git add` theo đường dẫn (không hai
      `project.json`); commit `feat(api): named API tokens with expiry (spec 037, lượt 1)` với trailer
      Co-Authored-By; push khi `main` rảnh và CI của commit trước xanh; theo dõi CI (`quality`, `parity`
      Postgres/MySQL/SQLite, `bootstrap`, `deploy`, `e2e-web`) xanh, sửa đỏ. Sau khi CI xanh:
      `gh workflow run benchmark.yml -f job=benchmark-items` một lần, so p95 và throughput với run `benchmark-items`
      trước (`gh run list --workflow benchmark.yml`); dòng nào tệ hơn Directus quá 10 % thì dừng và hỏi chủ dự án
      (FR-040, Nguyên tắc X). `graphify update .`.
      (Kết quả: commit 444630ce, sửa ở b1b65549, CI 47503098397 xanh. `benchmark-items` 47514545139 chạy trên 8c60c6ec
      sau lượt 2: hai dòng PATCH update cao hơn Directus quá 10 % về CPU (admin +15 %, user +11 %), các dòng khác ok;
      chủ dự án 2026-12-05: "Đóng 037, PATCH để riêng"; số đo ở `cl/research.md` mục "Benchmark".)

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh; app web chưa có card.

---

## Phase 8: User Story 1 - Card "API token": danh sách và tạo token, phần web (Priority: P1, lượt 2)

**Goal**: card sau card Sessions; tạo token và hiện giá trị một lần (contracts/web.md, recipe Q-54, Q-47, Q-55).

**Independent Test**: unit `use-tokens`, `UserItemRoute` và browser `UserTokens` xanh; tay: quickstart mục 1, 2.

**Điều kiện**: CI của lượt 1 xanh. Đọc trước `design-system/README.md`, `docs/component-specs.md` (Q-19, Q-47, Q-54),
`docs/layout-patterns.md` §8, `qa/handoff-checklist.md`.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T039 [P] [US1] `web/test-utils/fetch.ts`: thêm bảy request mới vào `KNOWN_REQUESTS` (id 252–258: `GET`, `POST`
      của `/backoffice/users/me/tokens`; `PATCH`, `DELETE` của `/backoffice/users/me/tokens/:id`; `GET`, `POST` của
      `/backoffice/users/:pk/tokens`; `DELETE` của `/backoffice/users/:pk/tokens/:id`), comment "Spec 037
      (contracts/web.md, D-221)".
- [X] T040 [P] [US1] Viết `web/composables/use-tokens.test.ts` (mẫu `web/composables/use-sessions.test.ts`), chạy đỏ:
      đường dẫn `me` khi `isCurrentUser`, `:pk` khi không; `load` 200 → `tokens`, `available` đúng; 404 → `available`
      sai, `error` rỗng; lỗi khác → `available` đúng, `error` có; `create(name, expires)` gửi đúng body, trả đối tượng
      có `token`, tải lại danh sách, và composable không giữ `token` trong state.
- [X] T041 [US1] Viết `web/modules/users/components/UserTokens.browser.test.ts` (mẫu `UserSessions.browser.test.ts`),
      chạy đỏ: danh sách (tên, "…<hint>", "Chưa dùng", "Không hết hạn", chip "Đã hết hạn" cho `expires` quá khứ);
      trạng thái đang tải, rỗng (icon, tiêu đề, gợi ý), lỗi (BoNotice + "Thử lại"); hộp thoại tạo: 90 ngày chọn sẵn,
      dòng "Hết hạn ngày ..." đổi theo lựa chọn, "Không hết hạn" hiện câu cảnh báo và gửi `expires: null`, "Ngày tự
      chọn" hiện `BoDatePicker`, ngày quá khứ hoặc trống → lỗi gắn với ô và không gửi, ngày hợp lệ → `expires` là
      23:59:59 của ngày đó theo giờ trình duyệt, N ngày → `expires` xấp xỉ bây giờ + N × 24 giờ; tên trống → lỗi; sau
      khi tạo: hộp thoại giá trị có BoNotice cảnh báo, ô chỉ đọc chứa giá trị, nút Chép gọi
      `navigator.clipboard.writeText` với giá trị, bấm ra ngoài không đóng, Esc và "Xong" đóng, đóng rồi giá trị không
      còn trong DOM và focus về nút "Tạo token"; nút tạo tắt ở 20 token với `aria-describedby`; axe sáng và tối.
- [X] T042 [P] [US1] `web/modules/users/routes/UserItemRoute.test.ts`: `UserTokens` đứng sau `UserSessions`, nhận
      `userId`, `isCurrentUser`; không hiện khi tạo user mới; chạy đỏ.

### Implementation for User Story 1

- [X] T043 [US1] Viết `web/composables/use-tokens.ts` theo `cl/contracts/web.md` (phần `load`, `create`; comment đầu
      file như `use-sessions.ts`). T040 xanh.
- [X] T044 [P] [US1] `web/lang/overlay/en-US.ts`, `vi-VN.ts`: 30 key `api_token*` của `cl/contracts/web.md`; trước khi
      thêm, grep file dịch gốc để dùng key có sẵn khi trùng nghĩa (ghi key đã thay vào `cl/contracts/web.md`).
- [X] T045 [US1] Viết `web/modules/users/components/UserTokens.vue` (`<script setup lang="ts">`, comment đầu file như
      `UserSessions.vue`): card của Q-54 (icon `key`, `h3` `tabindex="-1"`, mô tả, `data-testid="user-tokens"`), nút
      đầu card "Tạo token", BoTable với bốn cột (250, 130, 130, 140 px), ô Tên hai dòng, ngày tương đối với `title`;
      hộp thoại tạo và hộp thoại giá trị theo recipe Q-55 (BoSelect sáu lựa chọn, `BoDatePicker` `type="date"`, BoDialog
      `persistent`, BoInput `readonly`, `useClipboard`); giá trị token chỉ nằm trong một `ref` cục bộ, xóa khi đóng;
      `visible` = (chính user hoặc admin) và `available`. T041 xanh.
- [X] T046 [US1] `web/modules/users/routes/UserItemRoute.vue`: thêm `<UserTokens>` sau `<UserSessions>` (`:486`) với
      `v-if="isNew === false && item"` và comment `Backoffice (spec 037, D-221.2)`. T042 xanh.

**Checkpoint**: tạo token và chép giá trị được trong app.

---

## Phase 9: User Story 2 - Đổi tên và xóa token trong card, phần web (Priority: P1, lượt 2)

**Goal**: menu dòng Đổi tên, Xóa; hai hộp thoại (recipe Q-47, Q-19).

**Independent Test**: unit và browser xanh; tay: quickstart mục 3.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T047 [US2] `web/composables/use-tokens.test.ts`, chạy đỏ: `rename(id, name)` gửi `PATCH` rồi tải lại; `remove(id)`
      gửi `DELETE` rồi tải lại; 403 ở cả hai → tải lại danh sách và ném `TokenGoneError`; lỗi khác ném nguyên.
- [X] T048 [US2] `web/modules/users/components/UserTokens.browser.test.ts`, chạy đỏ: nút `more_vert` có tên "Thao tác
      với token: <tên>", menu có "Đổi tên" và "Xóa"; đổi tên: ô có sẵn tên cũ, lưu → dòng đổi tên; xóa: hộp thoại nêu
      tên token, Hủy không đổi gì, xác nhận → dòng mất; lỗi API hiện BoNotice trong hộp thoại; token không còn (403) →
      hộp thoại đóng, danh sách tải lại, toast `api_token_gone`; focus về nút đã mở, dòng đã mất thì về nút đầu card;
      chỉ bàn phím làm được cả hai thao tác; axe với hộp thoại mở.

### Implementation for User Story 2

- [X] T049 [US2] `web/composables/use-tokens.ts`: `rename`, `remove`, lớp `TokenGoneError`. T047 xanh.
- [X] T050 [US2] `web/modules/users/components/UserTokens.vue`: `item-append` với BoMenu, hộp thoại đổi tên và xóa
      (`fallbackFocus`), toast. T048 xanh.

**Checkpoint**: user tự quản lý được token của mình trong app.

---

## Phase 10: User Story 3 - Admin dùng card ở trang của user khác, phần web (Priority: P2, lượt 2)

**Goal**: admin thấy card ở trang user khác: tạo, xóa, không đổi tên.

**Independent Test**: browser test xanh; tay: quickstart mục 5, 6.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T051 [US3] `web/modules/users/components/UserTokens.browser.test.ts`, chạy đỏ: `isCurrentUser` sai + admin: gọi
      đường dẫn `:pk`, có nút "Tạo token", hộp thoại giá trị có dòng "Token này chạy với quyền của <tên>", mỗi dòng có
      nút `delete` tên "Xóa token: <tên>" và không có menu Đổi tên, hộp thoại xóa có thêm dòng nêu user; `isCurrentUser`
      sai + không admin: không gửi request nào, không render gì.

### Implementation for User Story 3

- [X] T052 [US3] `web/modules/users/components/UserTokens.vue`: nhánh trang user khác (nút xóa thay menu, dòng "chạy
      với quyền của" lấy tên từ prop mới `userName` hoặc từ item đang mở; `UserItemRoute.vue` truyền nó). T051 xanh;
      `UserItemRoute.test.ts` cập nhật nếu thêm prop.

**Checkpoint**: admin quản lý được token của tài khoản dịch vụ trong app.

---

## Phase 11: E2E ba cấu hình (US1, US2, US3, US5; lượt 2)

**Goal**: luồng thật qua trình duyệt ở `proxy-api`, `proxy-directus`, `cors` (research R12).

- [X] T053 [P] `e2e/helpers/allowed-paths.ts`: bảy request mới với id 252–258, cùng thứ tự với T039.
- [X] T054 Viết `e2e/users-tokens.spec.ts` (mẫu `e2e/users-sessions.spec.ts`; locator giới hạn trong
      `[data-testid="user-tokens"]`): `proxy-api`: mở trang của mình, tạo token (tên, 30 ngày), thấy giá trị, Chép,
      Xong, giá trị không còn trên trang, dòng mới có hint; `GET /users/me` bằng token qua `request` của Playwright →
      200; đổi tên; xóa; gọi lại → 401; admin ở trang user khác: thấy card, tạo token, token gọi `/users/me` trả user
      kia, xóa; user thường có policy đọc và sửa `directus_users` (tạo trong `beforeAll`, xóa trong `afterAll`) ở trang
      user khác: không có card; axe sáng và tối (tắt transition ngay sau khi toast hiện, bài học 034).
      `proxy-directus`: card không hiện, đúng một request nhận biết nhận 404. `cors`: tạo, thấy giá trị, xóa.
- [X] T055 Chạy `E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 users-tokens` và hai cấu hình
      còn lại ở local nếu môi trường có sẵn; nếu không chạy được local thì ghi rõ "chỉ chạy ở CI" vào `cl/spec.md`.
      Kiểm các spec E2E có sẵn dễ bị ảnh hưởng: `users-sessions`, `users-*` (locator theo tên nút chung như "Delete"),
      `settings-parity-ui` (Backoffice không thêm dòng Settings nào ở 037).
      (Kết quả 2026-12-05: không chạy được local, môi trường E2E dùng chung đang bận; chỉ chạy ở CI, ghi ở `cl/spec.md`.
      `e2e-web` proxy-api 4/4, proxy-directus 3/3, cors 1/1 xanh ở CI 47508811002 và 47514462246.)

---

## Phase 12: Polish & Cross-Cutting (lượt 2)

- [X] T056 [P] `web/docs/content/guides/users.md` và `web/docs/content/en/guides/users.md`: mục "API token" / "API
      tokens" sau mục "Phiên đăng nhập" / "Sessions" theo `cl/contracts/web.md` "Docs 033" (tạo, chép một lần, gửi bằng
      header `Authorization: Bearer`, một câu khuyên dùng header thay cho query, đổi tên, xóa, admin, giới hạn); không
      chữ "Directus"; `content.test.ts` (link, anchor, ảnh) xanh. Không thêm ảnh: mục "Phiên đăng nhập" không có ảnh (đọc `users.md` 2026-12-05).
- [X] T057 [P] `web/docs/content/guides/environment-sync.md` và bản `en`: một câu "token nguồn có thể là API token có
      tên của một admin, nên đặt hạn dùng" ở chỗ nói về token nguồn.
- [X] T058 [P] `design-system/docs/component-specs.md`: thêm "### API tokens card (Q-55; spec 037, D-221.2, no Directus
      counterpart)" sau Q-54, chép recipe đã duyệt từ `cl/contracts/web.md` kèm dòng "Built:" với các file thật.
- [X] T059 [P] Ghi chú "(037: ...)" ở `specs/003-auth-session/spec.md` (token có tên được nhận sau static token),
      `specs/015-files-users-modules/spec.md` (card API token trên trang user), `specs/032-environment-sync/spec.md`
      (token nguồn có thể là token có tên); `tests/parity/README.md`: suite `auth/api-tokens` và D-221.
      Thêm 2026-12-05 (chủ dự án duyệt sau khi rà spec cũ): ghi chú "(037: ...)" ở 015 (kịch bản card và kịch bản
      field `token`), 034, 035 (token có tên không bị thu hồi khi đặt mật khẩu tạm hay mật khẩu hết hạn), 036 FR-023,
      FR-025 (thu hồi phiên không xóa token có tên; người gọi bằng token có tên không gắn phiên); câu hỏi token trong
      lúc khóa ở bản nháp `docs/speckit/038-login-lockout.md`; `SPECKIT-GUIDE.md` (dòng 034, 035 xong; mã D kế tiếp
      D-222, recipe Q-56); `deploy/README.md` thêm mục migration `20261202A` của 035 còn thiếu.
- [X] T060 `CLAUDE.md`: dòng 037 ở "Active Technologies" và mục đầu "Recent Changes" (theo dạng dòng 036: route, bảng,
      migration, chỗ sửa code port, web, test, mã D); `docs/speckit/037-api-tokens.md`: đoạn "Trạng thái" và bảng cuối
      mục; `SPECKIT-GUIDE.md` mục 5: dòng 037 ghi "xong <ngày>, CI <id>".
- [X] T061 Đóng lượt 2: đi qua `design-system/qa/handoff-checklist.md` cho card và bốn hộp thoại (Theme, Layout,
      Components, Dark mode và accessibility) và ghi kết quả vào `cl/spec.md` (mục "Handoff checklist"); `pnpm nx
      run-many -t lint,typecheck -p web,web-e2e`; `pnpm nx run web:test:unit`; `pnpm --dir apps/web exec vitest run
      --project browser --coverage.enabled=false UserTokens UserSessions`; `pnpm nx run web:build`; cập nhật
      `cl/spec.md` Status (Implemented, commit, CI) và các chỗ "Chưa kiểm" (xem bằng mắt 768/1024/1280 px, SC-001 kiểm
      tay); `git add` theo đường dẫn (không hai `project.json`); commit `feat(web): API tokens card on the user page
      (spec 037, lượt 2)` với trailer Co-Authored-By; push khi `main` rảnh và CI của commit trước xanh; theo dõi CI
      (`quality`, `e2e-web` ba cấu hình, `parity`) xanh, sửa đỏ; `graphify update .`.
      (Kết quả: commit 60946985; CI 47508811002 đỏ ở `quality`: `users/perf.browser.test.ts` (SC-007 của 015) chưa liệt
      kê hai request mới, `GET /backoffice/users/me/tokens` của D-221.4 và `GET /backoffice/users/:pk/tokens` của card;
      sửa ở 8c60c6ec; CI 47514462246 xanh hết.)
- [X] T062 (D-221.4, chủ dự án 2026-12-05 khi xem giao diện: "ẩn ui phần static Token cũ ở backoffice luôn")
      `web/composables/use-tokens.ts`: `useTokensSupport()` (một lần đọc `GET /backoffice/users/me/tokens` cho mỗi URL
      API); `UserItemRoute.vue` bỏ field `token` khi có; `UserItemRoute.test.ts` (hiện khi 404, ẩn ở user có sẵn và user
      mới khi 200); `use-tokens.test.ts`; nhãn `sync_source_token` và câu `sync_copy` (en-US, vi-VN) không còn nói
      "static"; E2E: `users-tfa-token.spec.ts` ca token chỉ ở proxy-directus, `payload/users.spec.ts` bỏ ca token,
      `settings-sync.spec.ts` và `docs-shots` theo nhãn mới, `users-tokens.spec.ts` kiểm field ẩn hay hiện; spec FR-034,
      US5 kịch bản 3, bảng D-221.4; guide Users và Environment Sync (vi, en).

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 (lượt 1, một commit).
- Lượt 2 chỉ bắt đầu khi T038 xong và CI xanh: Phase 8 → Phase 9 → Phase 10 → Phase 11 → Phase 12.

### User story

- US1 (P1): cần Phase 2. API (Phase 3) trước web (Phase 8).
- US2 (P1): cần US1 cùng tầng (module `tokens`, controller, card).
- US3 (P2): cần US2 cùng tầng (các hàm và hộp thoại của `me`).
- US4 (P2): cần US1–US3 của API (chặn trên các route đã có).
- US5 (P2): T032, T035, T037 làm được ngay sau Phase 2; T033, T034, T036 sau Phase 6.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `parity/auth/api-tokens.test.ts` do T012, T019, T023, T028, T033 cùng sửa: làm tuần tự.
- `api/auth/tokens/tokens.test.ts` do T009, T017, T025 cùng sửa; `api/controllers/backoffice-tokens.controller.test.ts`
  do T011, T018, T022, T026 cùng sửa; `api/auth/tokens/tokens.ts` do T013, T020, T029 cùng sửa;
  `backoffice-tokens.controller.ts` do T015, T021, T024, T030 cùng sửa: làm tuần tự.
- `web/modules/users/components/UserTokens.browser.test.ts` do T041, T048, T051 cùng sửa; `UserTokens.vue` do T045,
  T050, T052 cùng sửa; `use-tokens.ts` do T043, T049 cùng sửa: làm tuần tự.

## Parallel Example

```text
# Phase 2, test viết song song (khác file):
T002 mig/<V>-create-backoffice-tokens.test.ts
T003 các test có danh sách version
T004 libs/system-data/src/collections/index.test.ts
T005 web/stores/collections.test.ts, CollectionsRoute.test.ts

# Phase 3, test viết song song:
T009 api/auth/tokens/tokens.test.ts
T010 api/utils/get-accountability-for-token.test.ts
T011 api/controllers/backoffice-tokens.controller.test.ts

# Phase 7, song song sau Phase 6:
T032 accepted-differences.ts | T034 sync | T035 bootstrap, deploy, normalizers | T036 docs supplement | T037 benchmark
```

## Implementation Strategy

### MVP (lượt 1 + Phase 8)

Phase 1–3 cho một API dùng được bằng `curl` (tạo token, gọi API bằng token). Lượt 1 đủ (Phase 1–7) mới commit: không
đưa route lên `main` khi thiếu chặn của US4, bảng D-221 và docs API. Phase 8 thêm card với danh sách và tạo token.

### Tăng dần

Lượt 1 (API, một commit, CI xanh, benchmark-items) → lượt 2 (web, E2E, docs, một commit, CI xanh). Dừng và hỏi chủ dự
án khi: xuất hiện khác biệt mới với Directus; benchmark tệ hơn Directus quá 10 %; recipe Q-55 không dựng được bằng
component có sẵn.

## Notes

- 61 task: Phase 1: 1; Phase 2: 7; US1: 16 (API 8, web 8); US2: 9 (API 5, web 4); US3: 5 (API 3, web 2); US4: 7; US5 +
  đóng lượt 1: 7; E2E: 3; Polish + đóng lượt 2: 6.
- Không task nào sửa `directus/`, `apps/api/project.json`, `apps/web/project.json`.
- Không dependency mới, không biến môi trường mới, không mã lỗi mới.
- Lệnh trong các task soạn theo tasks của 036 và `cl/quickstart.md`, chưa chạy với 037.
- Sửa khi `/speckit.analyze` 2026-12-05 (15 phát hiện, không CRITICAL, không HIGH; danh sách ở `cl/spec.md` mục "Sửa
  khi `/speckit.analyze`"): T003, T009, T010, T011, T012, T013, T018, T019, T023, T033, T056 và tiêu đề của Phase 7.
