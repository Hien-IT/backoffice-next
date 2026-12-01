---

description: "Danh sách task cho feature 034: mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập"
---

# Tasks: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

**Input**: Tài liệu thiết kế trong `/specs/034-temporary-password/`
**Prerequisites**: `plan.md`, `spec.md` (D-217, D-217.2, D-217.3 và ba điểm của plan duyệt 2026-12-01; bốn điểm sau
checklist xác nhận 2026-12-01). Dùng thêm `research.md` (R1–R10), `data-model.md`, `contracts/` (`api.md`, `web.md`,
`tests.md`), `quickstart.md`, `checklists/security.md`, `checklists/api-compat.md`.

**Điều kiện bắt đầu**: spec, plan, checklist, tasks của 034 đã commit lên `main` (T001). Làm trên `main`, không branch;
script `.specify` cần `SPECIFY_FEATURE=034-temporary-password`. Checkout dùng chung với các phiên khác: `git add` theo
đường dẫn, không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json`; chỉ push khi `main` không có run CI đang chạy (push hủy run cũ). Không sửa file dưới `directus/`.
Máy local: chạy test từng file, `--maxWorkers=1`; không dừng container của phiên khác; với `-- <file>` thì
`parity-tests:parity` cần `TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: `GET` và `POST /backoffice/users/me/password` (D-217, `doc`, test từng app bằng `appRequest`). Endpoint
  có sẵn dùng cho tính năng, không đổi hành vi: `PATCH /users/:pk`, `GET /users/:pk`, `GET /fields/directus_users/...`
  (`parity()` phải giống nhau). Đối chiếu: `parity/auth/temporary-password.test.ts`; blackbox và parity hiện có không
  đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (research R10): **Lượt 1 (API)** = Phase 1, 2,
3 (US1 API), 4 (US2 API), 5 (US3 API), 6 (US4 + đóng lượt); **Lượt 2 (Web)** = Phase 7 (US2 web), 8 (US1 web), 9 (E2E
US1/US2/US3), 10 (Polish + đóng lượt). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build,
parity/E2E liên quan xanh, commit, push khi `main` rảnh, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `mig/` = `apps/api/src/database/backoffice-migrations/`; `web/` =
  `apps/web/src/`; `e2e/` = `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` =
  `specs/034-temporary-password/`.
- Tên cột: `bo_password_change_required`. "Cờ bật" = giá trị thật sau khi ép kiểu (`true` hoặc `1`); `false`, `0`,
  null là tắt (data-model). Không so `=== true` với giá trị đọc bằng Knex.
- Comment code ghi Directus là "DR" (constitution IX). File port sửa giữ header nguồn và ghi `// Backoffice (spec 034,
  D-217)` (hoặc `D-217.3` ở `UserItemRoute.vue`). File mới ghi `// Backoffice (spec 034): ...` ở đầu.
- Mã lỗi: chỉ `INVALID_CREDENTIALS`, `INVALID_PAYLOAD`, `FORBIDDEN`, `FAILED_VALIDATION`, `ROUTE_NOT_FOUND` có sẵn.
- Log: không thêm dòng log nào chứa mật khẩu (FR-022).
- Không sửa: `api/services/users.service.ts`, `api/services/authentication.service.ts`, `api/middleware/*`, token,
  GraphQL, `libs/system-data/src/app-access-permissions/*` (FR-028, D-217.1 bỏ).

## Phase 1: Setup (lượt 1)

**Purpose**: bảo đảm tài liệu của 034 đã ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short`: ngoài hai `project.json` của phiên khác chỉ có `CLAUDE.md`, `SPECKIT-GUIDE.md`,
      `specs/034-temporary-password/` chưa commit; `git add CLAUDE.md SPECKIT-GUIDE.md specs/034-temporary-password`;
      commit `docs(034): spec, plan, checklists and tasks for temporary passwords` với trailer Co-Authored-By; push khi
      `main` không có run CI đang chạy. Nếu đã commit thì bỏ qua.

---

## Phase 2: Foundational (migration `20261201A`)

**Purpose**: cột và dòng field; mọi user story cần nó.

**⚠️ CRITICAL**: xong phase này mới làm các story.

### Tests (MANDATORY) ⚠️

- [X] T002 [P] Viết `mig/20261201A-add-password-change-required.test.ts` theo mẫu
      `mig/20261026A-add-collection-ui-toggles.test.ts` (SQLite trong bộ nhớ hoặc cách test đó dùng), chạy đỏ: (1) DB có
      `directus_users` và `directus_fields` chưa có cột → sau `up` cột `bo_password_change_required` có, mặc định false,
      và đúng một dòng `directus_fields` với `collection: directus_users`, `special: cast-boolean`, `interface: boolean`,
      `width: half`, `note` rỗng, `hidden`/`readonly` không bật, `translations` là chuỗi JSON có en-US "Require Password
      Change at Login" và vi-VN "Bắt đổi mật khẩu khi đăng nhập"; (2) chạy `up` lần hai không lỗi, vẫn một dòng; (3) cột
      đã có sẵn (giả lập schema apply tạo trước) được giữ, dòng field vẫn được thêm; (4) có sẵn hai dòng field trùng →
      còn dòng id nhỏ nhất; (5) dòng user có sẵn đọc ra giá trị tắt (false, 0 hoặc null); (6) `version === '20261201A'`,
      `name` là chuỗi không rỗng.

### Implementation

- [X] T003 Viết `mig/20261201A-add-password-change-required.ts` (research R1, data-model): header `// Backoffice (spec
      034, D-217): ...`; `export const version = '20261201A'`, `name = 'Add Password Change Required'`; `up(knex)`:
      `hasColumn('directus_users', 'bo_password_change_required')` → nếu chưa có thì `alterTable` thêm
      `table.boolean('bo_password_change_required').defaultTo(false)` trong try/catch, catch chỉ nuốt lỗi khi `hasColumn`
      đã thành true (race không khóa, như `20261026A`); chèn dòng `directus_fields` khi chưa có (giá trị ở T002,
      `translations` là `JSON.stringify([...])`); xóa dòng trùng giữ id nhỏ nhất. T002 xanh.
- [X] T004 Đăng ký migration: `mig/index.ts` thêm `import * as addPasswordChangeRequired from
      './20261201A-add-password-change-required.js'` và phần tử cuối của `BACKOFFICE_MIGRATIONS`. Chạy `grep -rn
      "20261103A" apps/api/src tests/parity` và thêm `20261201A` vào mọi danh sách version tìm được (đã biết:
      `api/database/validate-migrations.test.ts`, `mig/20261101A-create-backoffice-passkeys.test.ts`,
      `mig/20261103A-create-backoffice-indexes.test.ts`, `parity/bootstrap/cross.test.ts`,
      `parity/deploy/backoffice-migrations.test.ts`; hai file `backoffice-indexes.*.test.ts` chỉ sửa nếu chúng liệt kê
      version). `pnpm nx run api:test -- backoffice-migrations validate-migrations` xanh.

**Checkpoint**: `node apps/api/cli.js bootstrap` trên DB local thêm cột và dòng field; chạy lại không đổi gì.

---

## Phase 3: User Story 1 - Admin đặt mật khẩu tạm cho user, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: người sửa được user ghi `password` và cờ trong một lần `PATCH /users/:pk`; không code API mới (đường có sẵn),
chỉ chứng minh bằng đối chiếu rằng hai app trả như nhau.

**Independent Test**: `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/temporary-password` với các ca của
phase này xanh.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T005 [US1] Tạo `parity/auth/temporary-password.test.ts` (mẫu: `parity/auth/passkey.test.ts` cho `appRequest`,
      một suite `parity()` có sẵn cho so sánh hai app; header comment nêu spec 034, D-217). `beforeAll` tạo một user test
      local có mật khẩu qua admin, `afterAll` xóa. Ca của US1 (contracts/tests.md #2, #3, #8): (a) `parity()` admin
      `PATCH /users/:pk` `{ password, bo_password_change_required: true }` giống nhau ở hai app; (b) `parity()`
      `GET /users/:pk?fields=bo_password_change_required` và `GET /fields/directus_users/bo_password_change_required`
      giống nhau; (c) trước bước (a) đăng nhập user lấy cookie phiên và tạo static token cho user: sau (a) cookie phiên
      cũ bị từ chối, static token còn gọi được `GET /users/me`, ở cả hai app (giới hạn 5 của spec, [Inference] cần đo:
      nếu kết quả khác, dừng và sửa spec); (d) `PATCH` với mật khẩu không đạt `auth_password_policy` (đặt policy trong
      test rồi trả lại) bị từ chối giống nhau và cờ không đổi; (e) `POST /users` tạo user mới kèm cờ `true` giống nhau;
      (f) **quyền (FR-005, US1 kịch bản 6)**: user chỉ có quyền tối thiểu của app gửi `PATCH /users/me`
      `{ bo_password_change_required: false }` và `PATCH /users/<user khác>` `{ bo_password_change_required: true }` →
      bị từ chối giống nhau ở hai app (403) và cờ trong DB không đổi; (g) chỉ bật cờ, không gửi `password` → cookie phiên
      của user còn dùng được ở hai app (US1 kịch bản 3); admin gửi cờ `false` → đọc lại là tắt (kịch bản 4); (h) sau (a)
      `GET /activity` lọc theo user test và `action = update` có thêm một dòng ở cả hai app (FR-002); (i) cấp cho policy
      của user test quyền update `directus_users` trên chính mình với field `password`, user gửi `PATCH /users/me`
      `{ password }` → cờ vẫn bật ở hai app (FR-026), rồi thu quyền; (j) dòng trả về của
      `GET /fields/directus_users/bo_password_change_required` có `meta` khác null với `interface: 'boolean'` ở cả hai
      app (FR-030: Data Model không coi là "Database Only"). GraphQL đi cùng engine với REST: không ca riêng.

### Implementation for User Story 1

- [X] T006 [US1] Thêm `'src/auth/temporary-password.test.ts'` vào `FULL_FILES` của `tests/parity/src/suite.ts` (cạnh
      `src/auth/passkey.test.ts`, comment "Spec 034: ...") **và** vào `REDUCED_FILES` (không điều kiện: MySQL và SQLite
      trả cờ dạng `1`/`0`, Nguyên tắc V yêu cầu bộ rút gọn ở mọi PR; sửa khi analyze 2026-12-01). Chạy T005 xanh trên
      Postgres.

**Checkpoint**: đặt mật khẩu tạm qua API cho kết quả giống Directus.

---

## Phase 4: User Story 2 - User đổi mật khẩu khi bị bắt đổi, phần API (Priority: P1, lượt 1)

**Goal**: `GET /backoffice/users/me/password` trả trạng thái; `POST` đổi mật khẩu, tắt cờ, giữ phiên đang dùng
(contracts/api.md, research R3, R4).

**Independent Test**: `pnpm nx run api:test -- backoffice-users-password` xanh; ca parity #1, #5, #6 xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T007 [P] [US2] Viết `api/controllers/backoffice-users-password.controller.test.ts` theo mẫu
      `api/controllers/backoffice-passkeys.controller.test.ts` (supertest + DB SQLite của `createAuthDb`; trong phần dựng
      DB chạy `up` của `20261201A` như test đó chạy migration của nó), chạy đỏ. GET: 401 khi không có user;
      `{ data: { change_required: false } }` mặc định; `false` khi cột null; `true` khi cờ bật và `provider = default`;
      SQLite trả cờ dạng `1`/`0` nên ca này cũng là ca "giá trị số"; response không vào cache dùng chung: kiểm bằng cách
      bật cache trong test (như test có sẵn nào của controller đang làm) và gọi GET trước và sau khi đổi cờ thấy giá trị
      mới, không kiểm `res.locals` qua HTTP. POST: 401 không user;
      400 `INVALID_PAYLOAD` khi thiếu `password`, chuỗi rỗng, không phải chuỗi; 403 `FORBIDDEN` khi cờ tắt; 400
      `INVALID_PAYLOAD` khi mật khẩu mới trùng mật khẩu hiện tại; 400 `FAILED_VALIDATION` (field `password`) khi không đạt
      `auth_password_policy`; 204 → hash trong DB đổi và khớp mật khẩu mới (`argon2.verify`), cờ tắt, dòng
      `directus_sessions` của phiên đang gọi còn, dòng phiên khác của user mất, có một activity `update` trên
      `directus_users` với `user` là người gọi, revision của lần đó không chứa mật khẩu dạng rõ; user chỉ có quyền tối
      thiểu của app (không update `directus_users`) vẫn 204; user chưa có mật khẩu (hash null) có cờ bật → 204; token
      không gắn phiên (JSON) → 204 và mọi phiên của user bị xóa.
- [X] T008 [US2] Thêm vào `parity/auth/temporary-password.test.ts` (contracts/tests.md #1, #5, #6): `appRequest`
      Directus `GET` và `POST /backoffice/users/me/password` → 404 `ROUTE_NOT_FOUND`; `appRequest` Backoffice với cookie
      của user có cờ bật: GET `true` → POST mật khẩu trùng 400 → POST mật khẩu hợp lệ 204 → GET `false`, cookie đang dùng
      còn gọi được `GET /users/me`; đăng nhập bằng mật khẩu cũ 401 ở cả hai app; `appRequest` Directus đọc
      `bo_password_change_required` của user là tắt (cùng DB).

### Implementation for User Story 2

- [X] T009 [US2] Viết `api/controllers/backoffice-users-password.controller.ts` (`@Controller('backoffice')`, inject
      `UsersService` như `users.controller.ts:53`): hàm riêng đọc `provider`, `password`, `bo_password_change_required`
      của `req.accountability.user` bằng Knex (`getDatabase()`); `const on = flag === true || Number(flag) === 1;`
      `const required = on && provider === 'default';` (null, `false`, `0` là tắt). `@Get('users/me/password')`: không user → `InvalidCredentialsError`;
      `res.locals['cache'] = false`; payload `{ data: { change_required } }`; `respond`. `@Post('users/me/password')`
      `@HttpCode(204)`: không user → `InvalidCredentialsError`; Joi `{ password: string().required() }` →
      `InvalidPayloadError`; không `required` → `ForbiddenError`; có hash và `argon2.verify(hash, password)` →
      `InvalidPayloadError({ reason: 'New password must be different from the current password' })`;
      `this.usersService({ accountability: { ...req.accountability, admin: true }, schema: req.schema })
      .updateOne(user, { password, bo_password_change_required: false })`; `respond`. Không log mật khẩu. T007 xanh.
- [X] T010 [US2] Đăng ký controller trong `api/app.module.ts` (import và mảng `controllers`, cạnh
      `BackofficePasskeysController`). Kiểm route `users/me/password` không bị route `users/:pk/...` nào của controller
      khác bắt trước. T008 xanh trên Postgres.

**Checkpoint**: user có cờ bật đổi được mật khẩu qua API; Directus 404.

---

## Phase 5: User Story 3 - Các trường hợp không áp dụng, phần API (Priority: P2, lượt 1)

**Goal**: user không local, phiên share và "API không chặn" có test; không code mới ngoài T009.

**Independent Test**: các ca của phase này trong test controller và parity xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T011 [US3] Thêm vào `api/controllers/backoffice-users-password.controller.test.ts`: user có `provider` khác
      `default` và cờ bật → GET `false`, POST 403; phiên share (accountability có `share`, không `user`) → GET 401, POST
      401. Xanh với T009 (sửa T009 nếu đỏ).
- [X] T012 [US3] Thêm vào `parity/auth/temporary-password.test.ts` (contracts/tests.md #4, #7): `parity()` user có cờ bật
      gọi `GET /users/me` và `GET /items/<collection test có sẵn của suite>` → giống nhau và 200 ở hai app (FR-028: API
      không chặn; làm bằng `GET /users/me`, `/roles/me`, `/policies/me/globals` vì user chỉ có quyền tối thiểu, không có
      collection nào đọc được); `appRequest` Backoffice: user có `provider` giả khác `default` (admin `PATCH` provider) và cờ bật →
      GET `false`, POST 403.

**Checkpoint**: không loại user nào bị API từ chối vì cờ; không ai ngoài user local có cờ bật dùng được POST.

---

## Phase 6: User Story 4 - Chạy song song với Directus (Priority: P2) + đóng lượt 1

**Goal**: khác biệt ghi đủ, bộ đối chiếu và tài liệu API khớp.

**Independent Test**: `accepted-differences.test.ts` xanh; profile `bootstrap` xanh; suite GraphQL/OAS/schema có sẵn
xanh nguyên.

- [X] T013 [P] [US4] `tests/parity/accepted-differences.ts`: thêm ba entry `kind: 'doc'`, `feature: '034'`: `D-217`
      (hai route dưới `/backoffice/users/me/password` chỉ ở Backoffice, Directus 404, kiểm từng app trong
      `src/auth/temporary-password.test.ts`), `D-217.2` (Directus app không đọc cờ; API của cả hai app không chặn),
      `D-217.3` (trang đổi mật khẩu, nhánh chuyển trang và vị trí toggle chỉ ở app Backoffice; app gửi một GET trạng thái
      mỗi lần tải, Directus 404). `pnpm nx run parity-tests:test -- accepted-differences` (hoặc target unit của
      parity-tests) xanh: test đọc bảng "Khác biệt so với Directus" của `cl/spec.md`.
- [X] T014 [US4] Profile `bootstrap`: xem `parity/bootstrap/cross.test.ts` và `parity/bootstrap/dump.ts` xử lý dòng
      `directus_fields` của `bo_show_*` (022) và `bo_passkey` (029) thế nào và làm đúng như vậy cho dòng mới (research
      R7, điểm [Inference] #5); `pnpm nx run parity-tests:bootstrap` xanh (migration chạy, chạy lại, dump hai DB khớp).
- [X] T015 [P] [US4] Tài liệu API trong app (033): `web/docs/api/supplement/backoffice.yaml` thêm path
      `/backoffice/users/me/password` với `get` (trả `change_required`, ai gọi được: mọi user đã đăng nhập) và `post`
      (body `password`, 204, các lỗi 400/401/403 của contracts/api.md), cạnh các path `/backoffice/users/me/passkeys`;
      `web/docs/api/supplement/en.json` thêm bản tiếng Anh của các chuỗi mới; chạy `node apps/web/scripts/sync-docs-api.mjs`
      và `--missing` (không thiếu); commit file sinh ra dưới `web/docs/api/generated/`; sửa số operation trong
      `web/docs/api/generated.test.ts` nếu test đếm (210 → 212). Không dùng chữ "Directus" (`check-brand`).
- [X] T016 [P] [US4] `tests/parity/README.md`: thêm `auth/temporary-password` và D-217, D-217.2, D-217.3 vào danh sách
      suite và khác biệt.
- [ ] T017 [US4] Chạy các suite đối chiếu có sẵn mà cột/dòng field mới lộ ra (contracts/tests.md #9, FR-032):
      chạy bộ `full` trên Postgres, hoặc ít nhất các file của `parity/suite.ts` cho GraphQL (`src/graphql/schema.test.ts`,
      `system.test.ts`), data model (`/fields`, schema snapshot), OAS và `/users`; tất cả xanh nguyên, không thêm
      normalizer. Chạy thêm profile `sync` của 032 (lệnh theo `tests/parity/README.md`): đồng bộ môi trường không báo
      khác biệt nào vì cột và dòng field mới (spec Edge Cases). Nếu có suite đỏ vì cột mới: dừng, ghi
      phát hiện vào `cl/research.md` "Điểm [Inference]" #4 và hỏi chủ dự án trước khi thêm normalizer hay mã D.
- [ ] T018 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test`;
      `pnpm nx run web:test:unit -- docs` (T015); `TEST_DB=postgres pnpm nx run parity-tests:parity --
      auth/temporary-password auth/login auth/refresh auth/logout auth/passkey`; bộ `reduced` trên MySQL và SQLite (cờ
      đọc ra `1`/`0`); MSSQL, Oracle, CockroachDB, MariaDB không đo ở 034 (`nightly.yml` đang tắt lịch, chỉ chạy tay;
      SC-007 sửa khi analyze): chỉ chạy `gh workflow run nightly.yml` khi chủ dự án yêu cầu; `pnpm nx run
      parity-tests:bootstrap`; `pnpm nx run api:build`; ghi kết quả các điểm [Inference]
      #2, #3, #4, #5 vào `cl/research.md`; cập nhật `cl/spec.md` Status ("lượt 1 ... commit ..."); `git add` theo đường
      dẫn (không hai `project.json`); commit `feat(api): temporary password flag and change-password endpoint (spec 034,
      lượt 1)` với trailer Co-Authored-By; push khi `main` rảnh; theo dõi CI (`quality`, `parity` Postgres/MySQL/SQLite,
      `bootstrap`, `deploy`) xanh, sửa đỏ; `graphify update .`.

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh; form user của cả hai app đã hiện toggle (ở cuối form); app web
chưa chuyển trang.

---

## Phase 7: User Story 2 - User bị đưa sang trang đổi mật khẩu, phần web (Priority: P1, lượt 2)

**Goal**: store đọc trạng thái, guard chuyển trang, trang `/change-password` đổi mật khẩu (contracts/web.md, research
R6).

**Independent Test**: unit `stores/user`, `router/guard`, `ChangePasswordRoute` xanh; tay: quickstart mục 3.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T019 [P] [US2] `web/test-utils/fetch.ts`: thêm vào `KNOWN_REQUESTS` hai dòng (id kế tiếp) `GET` và `POST`
      `/^\/backoffice\/users\/me\/password$/`; mock API của test-utils trả `{ data: { change_required: false } }` cho GET
      theo mặc định. Thêm request mới vào danh sách mong đợi của mọi test web so đúng danh sách request lúc hydrate
      (`grep -rn "GET /policies/me/globals" apps/web/src --include="*.test.ts"`; đã biết `web/stores/user.test.ts:31`).
- [X] T020 [P] [US2] `web/stores/user.test.ts`: thêm ca (chạy đỏ): hydrate đặt `passwordChangeRequired` thành `true`
      khi GET trả 200 `true`; `false` khi 200 `false`, 404, 401, 500, lỗi mạng; không báo lỗi (`error` của store vẫn
      null) khi GET lỗi; `dehydrate()` đặt lại `false`; user store của phiên share không vỡ khi GET 401.
- [X] T021 [P] [US2] `web/router/guard.test.ts`: thêm ca (chạy đỏ) theo bảng guard của contracts/web.md: cờ bật + đích
      `/content` → `/change-password?redirect=%2Fcontent`; cờ bật + đích bằng `last_page` → `/change-password` không
      query; cờ bật + đích `/change-password` → cho qua; cờ tắt + đích `/change-password` → `last_page` (hoặc `/login`
      khi không có); cờ bật + `enforce_tfa` và `tfa_secret === null` → `/change-password`, không `/tfa-setup` (FR-010);
      cờ bật + đang ở `/change-password` với `enforce_tfa` → vẫn cho qua; phiên share không chuyển; route public
      (`/login`, `/logout`) không bị chặn.
- [X] T022 [P] [US2] Viết `web/routes/ChangePasswordRoute.test.ts` (mẫu `web/routes/TfaSetupRoute.test.ts`), chạy đỏ:
      hai ô không khớp → lỗi ở ô nhập lại, không có request POST; nút lưu vô hiệu khi ô trống; 204 → store
      `passwordChangeRequired` về `false`, điều hướng tới `redirect` hợp lệ, không thì `last_page`, không thì trang mặc
      định như `TfaSetupRoute`; `redirect` ra ngoài app bị bỏ qua; 400 `FAILED_VALIDATION` và 400 `INVALID_PAYLOAD` →
      `BoNotice` hiện, hai ô giữ nguyên; 403 → gọi lại `userStore.hydrate()` rồi rời trang; liên kết đăng xuất trỏ
      `/logout`; `useHead` đặt title.
- [X] T023 [P] [US2] Viết `web/routes/ChangePasswordRoute.browser.test.ts` (project `browser`, mẫu một
      `*.browser.test.ts` có sẵn có axe): không vi phạm axe mức serious trở lên ở trạng thái đầu và trạng thái lỗi, ở chế
      độ sáng và chế độ tối (`dark` trên `html`, handoff-checklist); ô lỗi có `aria-invalid="true"`; hai ô có `required`
      và dấu `*` `aria-hidden`; thông báo lỗi API có `role="alert"`; nút đang gửi có `aria-busy="true"`; Tab đi
      qua ô mới → ô nhập lại → nút lưu → liên kết đăng xuất; mỗi ô có nhãn; lỗi không khớp gắn với ô bằng
      `aria-describedby` (FR-024).
- [X] T024 [P] [US2] Chuỗi: `web/lang/overlay/en-US.ts` và `vi-VN.ts` thêm `change_password`,
      `change_password_description`, `new_password`, `confirm_new_password`, `password_same_as_current` (giá trị ở
      contracts/web.md). Trước khi thêm, dò `web/lang/translations/en-US.json`: key nào đã có cùng nghĩa thì dùng lại và
      không thêm trùng; cập nhật bảng ở `cl/contracts/web.md` theo tên key thật. Test overlay có sẵn xanh (key có ở cả
      hai ngôn ngữ).

### Implementation for User Story 2

- [X] T025 [US2] `web/stores/user.ts`: thêm `const passwordChangeRequired = ref(false)`; trong `hydrate()` thêm vào
      `Promise.all` một lời gọi `apiFetch('/backoffice/users/me/password', { method: 'GET' })` (import từ `../api/sdk.ts`
      như `use-passkey-support.ts`) bọc để mọi lỗi và mọi mã khác 200 cho `false`; gán sau khi `Promise.all` xong;
      `dehydrate()` gán `false`; export trong object trả về. Comment `// Backoffice (spec 034, D-217, FR-012): ...`. T020
      xanh; test hiện có của store xanh sau khi danh sách request mong đợi được cập nhật ở T019 (sửa khi analyze
      2026-12-01).
- [X] T026 [US2] `web/router/guard.ts`: trong khối `if (userStore.currentUser && !('share' in userStore.currentUser))`,
      trước `if (to.path !== '/tfa-setup')`, thêm nhánh theo bảng của contracts/web.md (dùng `userStore
      .passwordChangeRequired`; cờ bật và đang ở `/change-password` thì `return` ngay để không rơi xuống nhánh TFA).
      Comment `// Backoffice (spec 034, D-217.3, FR-007..FR-010): ...`. T021 xanh; test guard hiện có xanh nguyên.
- [X] T027 [US2] `web/router/index.ts`: thêm route `{ name: 'change-password', path: '/change-password', component: ()
      => import('../routes/ChangePasswordRoute.vue'), meta: { track: false } }` ngay sau route `tfa-setup`.
- [X] T028 [US2] Viết `web/routes/ChangePasswordRoute.vue` (`<script setup lang="ts">`, header `<!-- Backoffice (spec
      034): ... -->`) theo contracts/web.md và cấu trúc của `web/routes/TfaSetupRoute.vue`: `PublicView`, tiêu đề, mô tả,
      form với hai `BoInput type="password"` (`autocomplete="new-password"`, ô đầu focus khi mở), `BoNotice type="danger"`
      + `translateAPIError` cho lỗi API, `BoButton type="submit"` (`loading`), liên kết `/logout` (`sign_out`);
      `useSafeRedirect` cho `redirect`; POST bằng `apiFetch` hoặc `sdk.request` (chọn cái `ResetForm.vue` dùng để lỗi
      có dạng `translateAPIError` nhận); xử lý 204/400/403 như contracts. Theo mục "Theo design-system" của
      `cl/contracts/web.md`: dùng state có sẵn của `BoInput`/`BoButton`/`BoNotice` (invalid, required, loading), không
      tự viết class recipe; chỉ token theme, không hex; có `dark:`. T022, T023 xanh.

**Checkpoint**: user có cờ bật bị đưa sang trang đổi và đổi được trong app (API là Backoffice).

---

## Phase 8: User Story 1 - Admin đặt mật khẩu tạm, phần web (Priority: P1, lượt 2)

**Goal**: toggle đứng ngay sau ô Password trên trang user của Backoffice (research R2, D-217.3).

**Independent Test**: unit `UserItemRoute` xanh; tay: quickstart mục 2.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T029 [US1] `web/modules/users/routes/UserItemRoute.test.ts`: thêm ca (chạy đỏ): với store fields có field
      `bo_password_change_required` (không `meta.system`, đứng cuối) thì danh sách field hiển thị của form có nó ngay sau
      `password`, ở trang sửa và trang tạo mới (`/users/+`); field vắng mặt (API là Directus chưa có cột) thì thứ tự
      không đổi và không lỗi.

### Implementation for User Story 1

- [X] T030 [US1] `web/modules/users/routes/UserItemRoute.vue`: trong `fieldsFiltered`, sau bước `filter`/`map` hiện có,
      chuyển phần tử có `field === 'bo_password_change_required'` tới ngay sau phần tử `password` (không sửa object của
      store). Comment `// Backoffice (spec 034, D-217.3): ...`. T029 xanh. **Nếu `BoForm` xếp lại prop `fields` nên thứ
      tự trên màn hình không đổi (research R2, điểm [Inference] #1): dừng, không sửa `BoForm`, hỏi chủ dự án (spec, mục
      "Duyệt 2026-12-01").** Kết quả: `BoForm` có sắp lại; giải bằng bản sao field `system: true` với `sort` sau
      Password (không sửa `BoForm`, toggle vẫn ngay sau Password như đã duyệt; research, kết quả lượt 2).

**Checkpoint**: admin gõ mật khẩu, bật toggle ngay bên dưới, Save một lần.

---

## Phase 9: E2E ba cấu hình (US1, US2, US3; lượt 2)

**Goal**: luồng thật trong trình duyệt ở `proxy-api`, `proxy-directus`, `cors` (contracts/tests.md, research R8).

- [X] T031 [P] `e2e/helpers/allowed-paths.ts`: thêm hai dòng (id 237, 238 hoặc id kế tiếp) `GET` và `POST`
      `/^\/backoffice\/users\/me\/password$/` với comment "Spec 034 (contracts/web.md, D-217)". Chạy `grep -rn
      "backoffice/auth/passkey" apps/web-e2e/src` để tìm mọi spec liệt kê request lúc tải app (bài học 029: spec perf của
      users liệt kê probe passkey) và thêm request GET mới vào đúng các danh sách đó.
- [X] T032 [US2] Viết `e2e/users-temporary-password.spec.ts` (mẫu `e2e/users-passkey.spec.ts` cho cấu trúc theo
      `E2E_CONFIG`, `e2e/login.spec.ts` cho đăng nhập). `beforeAll` tạo user test local (app access) qua API admin,
      `afterAll` xóa; không đổi mật khẩu admin dùng chung; đăng nhập user test bằng context trình duyệt riêng.
      `proxy-api`: admin mở trang user test → toggle đứng ngay sau ô Password → gõ mật khẩu, bật toggle, Save; user đăng
      nhập → URL `/admin/change-password`; mở `/admin/content` → về lại `/admin/change-password`; hai ô khác nhau → lỗi
      ở ô nhập lại; gõ đúng mật khẩu tạm → thông báo phải khác mật khẩu hiện tại; mật khẩu mới hợp lệ → vào app; đăng
      xuất; mật khẩu tạm → lỗi đăng nhập; mật khẩu mới → vào thẳng app, không qua `/change-password`; một ca đăng xuất
      từ trang đổi; tải lại trang khi đang ở `/admin/change-password` vẫn ở đó (US2 kịch bản 11); axe trên trang đổi
      không vi phạm serious ở chế độ sáng và tối. Đăng nhập bằng passkey khi cờ bật (US2 kịch bản 13) không có ca E2E
      riêng: guard không phân biệt cách đăng nhập, ca unit T021 phủ. `cors`: luồng chính (bật cờ qua API, đăng nhập, đổi, vào
      app). `proxy-directus`: bật cờ qua API; user đăng nhập → vào app, không tới `/change-password`; yêu cầu GET trạng
      thái nhận 404 không làm test đỏ (điểm [Inference] #6: nếu một spec bắt console error vì 404 này, xử lý như probe
      passkey đang được xử lý, không tắt kiểm console chung).
- [X] T033 [US3] Chạy `E2E_CONFIG=proxy-api`, `proxy-directus`, `cors` `pnpm nx run web-e2e:e2e -- --project
      chromium-1280 temporary-password` xanh; chạy thêm các spec dễ bị ảnh hưởng bởi request mới và nhánh guard:
      `login`, `users-tfa-token`, `users-passkey`, `login-passkey`, `perf` ở `proxy-api` xanh nguyên.

**Checkpoint**: ba cấu hình xanh; không spec có sẵn nào đổi kết quả.

---

## Phase 10: Polish & Cross-Cutting (lượt 2)

- [X] T034 [P] Hướng dẫn trong app (033): `web/docs/content/guides/users.md` thêm mục "Mật khẩu tạm" (người quản trị
      đặt thế nào; user thấy gì khi đăng nhập; đổi xong thì sao; giới hạn: gọi thẳng API không bị chặn, tài khoản
      LDAP/SSO không áp dụng) và `web/docs/content/en/guides/users.md` mục "Temporary password" cùng nội dung; anchor
      theo tiêu đề từng ngôn ngữ; cập nhật `web/docs/nav.ts` nếu nav liệt kê anchor; không ảnh mới; không chữ
      "Directus". `pnpm nx run web:test:unit -- content check-brand` xanh.
- [X] T035 [P] `design-system/docs/component-specs.md`: thêm recipe ngắn "Change password page (Q-51; spec 034, D-217.3,
      no Directus counterpart)" sau recipe Q-50: `PublicView`, hai Input password, Notice danger, Button submit, liên
      kết đăng xuất; trỏ về recipe trang cài TFA; ghi vị trí toggle trên form user. Không token mới.
- [X] T036 [P] Ghi chú "(034: ...)" ở `specs/012-backoffice-web-shell/spec.md` (luồng sau đăng nhập, guard) và
      `specs/015-files-users-modules/spec.md` (trang user: toggle sau Password); `CLAUDE.md` dòng 034 ở "Active
      Technologies" cập nhật (implemented, ngày, CI) và thêm mục 034 ở đầu "Recent Changes"; `SPECKIT-GUIDE.md` mục 034
      trạng thái và lệnh implement đã chạy; `deploy/README.md` mục "Migration riêng của Backoffice" thêm `20261201A` và
      cách gỡ tay (data-model).
- [X] T037 Đóng spec: `cl/spec.md` Status "Implemented 2026-xx-xx, hai lượt trên main (commit ...), CI ..."; bảng D giữ
      "duyệt 2026-12-01"; `cl/research.md` ghi kết quả sáu điểm [Inference]; `cl/quickstart.md` lệnh test đúng tên
      target đã chạy; `cl/checklists/requirements.md` không đổi.
- [ ] T038 Đóng lượt 2: đi qua `design-system/qa/handoff-checklist.md` cho trang `/change-password` và toggle trên form
      user (Components, Dark mode, Accessibility; không cặp màu mới ngoài bảng contrast) và ghi kết quả vào `cl/spec.md`;
      `pnpm nx run-many -t lint,typecheck -p web,web-e2e`; `pnpm nx run web:test:unit`; test project `browser` của
      web cho `ChangePasswordRoute` (lệnh theo `apps/web/package.json`); E2E ba cấu hình (T033); `pnpm nx run web:build`; `git add` theo đường
      dẫn (không hai `project.json`); commit `feat(web): change-password page for temporary passwords (spec 034, lượt
      2)` với trailer Co-Authored-By (+ commit docs nếu tách); push khi `main` rảnh; CI (`quality`, `e2e-web` ba cấu
      hình × trình duyệt, `parity`) xanh, sửa đỏ; `graphify update .`.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3, 4, 5 (theo thứ tự vì cùng file parity) → Phase 6 (đóng lượt 1).
- Lượt 2 bắt đầu sau khi CI của lượt 1 xanh: Phase 7 → Phase 8 → Phase 9 → Phase 10.

### User story

- US1 (admin đặt): API không code mới, chỉ cần Phase 2; web (Phase 8) độc lập với Phase 7.
- US2 (user đổi): cần Phase 2; web (Phase 7) cần API của Phase 4 trên `main`.
- US3 (không áp dụng): test trên code của US2.
- US4 (song song với Directus): cần mọi phase API.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `parity/auth/temporary-password.test.ts` do T005, T008, T012 cùng sửa: làm tuần tự.
- `api/controllers/backoffice-users-password.controller.test.ts` do T007, T011 cùng sửa: làm tuần tự.

## Parallel Example

```text
# Lượt 1, sau Phase 2:
T007 (test controller)  ||  T005 (parity US1)  ||  T013 (accepted-differences)  ||  T015 (docs API)  ||  T016 (README)

# Lượt 2, test của US2 web:
T019 (KNOWN_REQUESTS)  ||  T020 (store)  ||  T021 (guard)  ||  T022, T023 (trang)  ||  T024 (chuỗi)

# Lượt 2, polish:
T034 (hướng dẫn)  ||  T035 (recipe)  ||  T036 (ghi chú spec, CLAUDE.md)
```

## Implementation Strategy

### MVP (lượt 1 + Phase 7)

Sau lượt 1, người quản trị đã đặt được mật khẩu và bật toggle trên form user (toggle ở cuối form) nhưng app chưa bắt
đổi. Giá trị cho người dùng có từ khi Phase 7 xong: user có cờ bật bị đưa sang trang đổi.

### Tăng dần

Phase 8 đưa toggle lên cạnh ô Password; Phase 9 khóa hành vi bằng E2E; Phase 10 là tài liệu.

## Notes

- 38 task: Setup 1 (T001), Foundational 3 (T002–T004), US1 4 (API 2, web 2), US2 15 (API 4, web 10, E2E 1), US3 3 (API
  2, E2E 1), US4 5, helper E2E 1 (T031), Polish 3 (T034–T036), đóng spec 1 (T037), đóng lượt 2 (T018, T038). 15 task
  đánh dấu [P].
- Sáu điểm [Inference] của research phải có kết quả ghi lại trước T037: #1 ở T030, #2 và #3 ở T007/T018, #4 ở T017, #5
  ở T014, #6 ở T032.
- Giới hạn 5 của spec (static token không bị thu hồi) được đo ở T005; kết quả khác thì dừng và sửa spec.
- Hai điểm dừng để hỏi chủ dự án đã ghi trong task: T017 (suite có sẵn đỏ vì cột mới), T030 (`BoForm` xếp lại field).
- Không task cho FR-006 (không gửi email: 034 không có code gửi), FR-027 (ngoài phạm vi), SC-001 và SC-002 (kiểm tay
  theo `cl/quickstart.md`, không test tự động).
- Sửa khi `/speckit.analyze` 2026-12-01 (19 phát hiện): T005 thêm ca (f)–(j); T006 luôn vào `REDUCED_FILES`; T007 dựng
  DB và cách kiểm cache; T009 biểu thức "cờ bật"; T017 thêm profile `sync`; T018 ghi vendor không đo; T019/T025 cập
  nhật danh sách request; T023, T028, T032, T038 theo design-system (chế độ tối, aria, handoff-checklist).
