---

description: "Danh sách task cho feature 038: khóa tài khoản tạm thời sau nhiều lần đăng nhập sai"
---

# Tasks: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

**Input**: Tài liệu thiết kế trong `/specs/038-login-lockout/`
**Prerequisites**: `plan.md`, `spec.md` (D-222..D-222.4, recipe Q-56, bảng chuỗi và mười bốn điểm của plan duyệt
2026-12-05). Dùng thêm `research.md` (R1–R11), `data-model.md`, `contracts/` (`api.md`, `web.md`, `tests.md`),
`quickstart.md`, `checklists/` (`security.md`, `api-compat.md`).

**Điều kiện bắt đầu**: spec, plan, tasks của 038 đã commit lên `main` (T001). Làm trên `main`, không branch; script
`.specify` cần `SPECIFY_FEATURE=038-login-lockout`. Checkout dùng chung với các phiên khác: `git add` theo đường dẫn,
không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json`, `.github/workflows/benchmark.yml`, `tests/benchmark/src/items.ts` (thay đổi của phiên khác);
chỉ push khi `main` không có run CI đang chạy (push hủy run cũ). Không sửa file dưới `directus/`. Máy local: chạy test
từng file, `--maxWorkers=1`; không dừng container của phiên khác; với `-- <file>` thì `parity-tests:parity` cần
`TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: `POST /backoffice/users/:pk/unlock` (D-222.2, `doc`, test từng app bằng `appRequest`). Hành vi có sẵn
  bị chạm: `POST /auth/login`, GraphQL `auth_login`, `POST /backoffice/auth/passkey/login` (D-222, D-222.1),
  `PATCH /users/:id` (D-222.4), `/backoffice/password-policies` (hai cột mới: `parity/auth/password-policies.test.ts`,
  ca #17). Đối chiếu: `parity/auth/lockout.test.ts`;
  `parity/auth/login-attempts.test.ts` xanh nguyên văn, không sửa; blackbox và parity khác không đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (plan, bảng duyệt điểm 14): **Lượt 1 (API)** =
Phase 1, 2, 3 (US1), 4 (US2 API), 5 (US3), 6 (US4), 7 (US5 + đóng lượt); **Lượt 2 (Web)** = Phase 8 (US1 web), 9 (US2
web), 10 (E2E), 11 (Polish + đóng lượt). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build,
parity/E2E liên quan xanh, commit, push khi `main` rảnh, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `mig/` = `apps/api/src/database/backoffice-migrations/`; `pp/` =
  `apps/api/src/auth/password-policy/`; `web/` = `apps/web/src/`; `e2e/` = `apps/web-e2e/src/`; `parity/` =
  `tests/parity/src/`; `cl/` = `specs/038-login-lockout/`.
- `<V>` = version của migration theo ngày viết: `20261205C` nếu viết 2026-12-05 (`A`, `B` đã dùng ở 036, 037), ngày
  khác thì `<yyyymmdd>A` (research R1).
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 038, D-222): ...`.
- Số ca "#n" là số ca trong `cl/contracts/tests.md`, mục Parity.
- Mật khẩu trong test dựng từ các phần ghép lại (gitleaks đọc chuỗi `password: '<literal>'` là khóa lộ; bài học 035).
- Bảng ca của luật gộp (SC-009) nằm trong `pp/rules.test.ts` (`it.each`). `tests/fixtures/password-rules/cases.json`
  không sửa: file đó là các ca "mật khẩu so với luật" dùng chung với checklist của web, luật khóa không thuộc danh
  sách đó (FR-007, research R3). Điểm này khác câu "ca mới trong cases.json" của lệnh `/speckit.tasks`.

---

## Phase 1: Setup (lượt 1)

**Purpose**: bảo đảm tài liệu của 038 đã ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short`: còn `specs/038-login-lockout/` hoặc `docs/speckit/038-login-lockout.md` chưa commit
      thì `git add` đúng hai đường dẫn đó và commit `docs(038): spec, plan and tasks for login lockout [skip ci]` với
      trailer Co-Authored-By; push khi `main` không có run CI đang chạy.

---

## Phase 2: Foundational (ba cột, luật trong API password policies, luật khóa hiệu lực)

**Purpose**: dữ liệu và cách tính luật; mọi user story dùng chúng.

**⚠️ CRITICAL**: xong phase này mới làm các story.

### Tests (MANDATORY) ⚠️

- [X] T002 [P] Viết `mig/<V>-add-login-lockout.test.ts` (SQLite trong bộ nhớ, khuôn `mig/20261205A-add-session-dates.test.ts`):
      `backoffice_password_policies` có `lockout_attempts`, `lockout_minutes` (integer, cho phép rỗng);
      `directus_users.bo_locked_until` (cho phép rỗng); dòng `directus_fields` của `bo_locked_until` có `interface:
      datetime`, `readonly`, `hidden`, `width: half`, hai nhãn "Locked Until" / "Khóa tới"; chạy lại không lỗi và không
      dòng trùng. Chạy đỏ.
- [X] T003 [P] Thêm `<V>` vào các test có danh sách version: `api/database/validate-migrations.test.ts`, các
      `mig/*.test.ts` có danh sách (grep `20261205B`), `parity/bootstrap/cross.test.ts`,
      `parity/deploy/backoffice-migrations.test.ts`.
- [X] T004 [P] Thêm ca vào `api/services/backoffice-password-policies.service.test.ts`: hai cột trong khoảng → lưu; 101,
      1441, số âm, số lẻ → `FAILED_VALIDATION` ở ô đó; chỉ một cột > 0 lúc tạo, và lúc sửa một cột khi dòng đang lưu
      thiếu cột kia → lỗi ở ô còn thiếu; cả hai rỗng hoặc 0 → lưu (research R7). Chạy đỏ.
- [X] T005 [P] Thêm vào `pp/rules.test.ts`: (a) `fetchPasswordRules` cho cùng kết quả và cùng số câu query như trước (ca
      có sẵn không sửa); (b) bảng `it.each` cho `fetchLockoutRule` (SC-009): không policy nào có luật → `null`; chỉ mặc
      định có → luật của mặc định; access policy 2/10 + mặc định 3/60 → `{ attempts: 2, minutes: 60 }`; access policy
      gán policy không có luật + mặc định có → luật của mặc định; hai access policy 5/30 và 3/10 → 3/30; dòng chỉ có
      một cột → không tham gia; 0 như rỗng; user `provider` khác `default` → `null`; schema không có cột → `null`.
      Chạy đỏ.
- [X] T006 [P] Thêm vào `parity/auth/password-policies.test.ts`, khối `describe('routes (D-218)')`, ca #17 (Nguyên tắc
      V, hai cột mới của `/backoffice/password-policies`): Backoffice `POST` với `lockout_attempts: 3`,
      `lockout_minutes: 60` → `GET` đọc lại đúng hai giá trị; `PATCH` đổi cả hai → đọc lại đúng; `POST` chỉ có một cột
      > 0 → 400 `FAILED_VALIDATION` ở ô còn thiếu, không dòng nào được tạo; Directus 404 `ROUTE_NOT_FOUND` cho cùng
      body (helper `call`, `appRequest`, `adminToken` của file; policy tạo ra đưa vào mảng `policies` để `afterAll`
      dọn). Chạy đỏ; xanh ở lệnh của T017.

### Implementation

- [X] T007 Viết `mig/<V>-add-login-lockout.ts` theo khuôn `mig/20261205A-add-session-dates.ts` (research R1,
      `cl/data-model.md`): `hasColumn` trước, `try` rồi kiểm lại `hasColumn`, `timestamp(...).nullable()` cho
      `bo_locked_until`, dòng `directus_fields` và dọn dòng trùng; đăng ký trong `mig/index.ts`. T002, T003 xanh.
- [X] T008 Sửa `api/services/backoffice-password-policies.service.ts`: thêm `lockout_attempts: 100`, `lockout_minutes:
      1440` vào `RANGES`; thêm luật chéo cạnh luật `min_age_days` (sau khi gộp với dòng đang lưu, đúng một trong hai
      > 0 → `fail({ field: <ô còn thiếu>, type: 'required' })`, cùng dạng với ô `name`). T004 xanh.
- [X] T009 Sửa `pp/rules.ts` (research R3): tách phần đọc dòng policy của `fetchPasswordRules` thành một hàm trong file
      trả `{ assigned, fallback }` (đọc mặc định khi được yêu cầu hoặc khi `assigned` rỗng); `fetchPasswordRules` giữ
      nguyên kết quả và số câu query; thêm kiểu `LockoutRule` và `fetchLockoutRule(target, ctx)` gộp trên
      `[...assigned, ...fallback]` (chỉ dòng có cả hai cột > 0; `attempts` nhỏ nhất, `minutes` lớn nhất). T005 xanh.

**Checkpoint**: migration chạy lại được; API password policies nhận hai cột; luật khóa hiệu lực tính đúng bảng ca.

---

## Phase 3: User Story 1 - Sai mật khẩu nhiều lần thì bị khóa một lúc, hết giờ tự vào lại (Priority: P1, lượt 1) 🎯 MVP

**Goal**: user local có luật N lần / M phút bị khóa ở lần sai thứ N; trong lúc khóa mọi lần đăng nhập bị từ chối như sai
mật khẩu; hết giờ thì vào lại được (research R2, R4).

**Independent Test**: unit `lockout`, `authentication.service`, `passkey.service` xanh; parity #2, #3, #5, #10 xanh trên
Postgres.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T010 [P] [US1] Viết `pp/lockout.test.ts` (`RATE_LIMITER_STORE=memory`): `isLocked` (rỗng, quá khứ → `false`; tương
      lai → `true`; giá trị dạng chuỗi và dạng số của SQLite); `registerFailedLogin`: không luật → không gọi limiter,
      không UPDATE; lần 1..N-1 → không UPDATE; lần N → một UPDATE `bo_locked_until` ≈ now + phút, key bị xóa, một dòng
      `warn` có id user và không có email; luật giảm xuống dưới số đã sai → khóa ở lần kế; `customDuration` đúng số
      giây, lần sai sau không dời thời hạn, hết hạn thì đếm lại từ 1 (xác nhận [Unverified] của research R2);
      `clearLockout`: một UPDATE cho các id, xóa key từng id. Chạy đỏ.
- [X] T011 [P] [US1] Thêm ca vào `api/services/authentication.service.test.ts`: user `default` có `bo_locked_until` tương
      lai → `InvalidCredentialsError`, không gọi `provider.login`; sai mật khẩu → `registerFailedLogin` một lần; OTP
      sai → một lần; thiếu OTP → không lần nào và không xóa bộ đếm; thành công → key bị xóa, `bo_locked_until` cũ có
      trong câu UPDATE `last_access`, rỗng thì câu UPDATE như trước 038; schema không có cột → câu select như trước.
      Chạy đỏ.
- [X] T012 [P] [US1] Thêm ca vào `api/services/passkey.service.test.ts`: user đang khóa → từ chối qua `refuse`; xác minh
      thất bại → `registerFailedLogin`; thành công → bộ đếm xóa (qua `finishLogin`). Chạy đỏ.
- [X] T013 [US1] Viết `parity/auth/lockout.test.ts` với helper của `parity/auth/login-attempts.test.ts` (`attempt`,
      `hostDb`, `redis`), mỗi ca tạo user và password policy riêng rồi dọn; ca #2 (3 lần sai rồi đúng mật khẩu:
      Backoffice 401 giống câu trả lời sai mật khẩu ở body từng byte và ở header trừ header ngày giờ (FR-012),
      Directus 200; GraphQL `auth_login` qua `POST /graphql/system` trong lúc khóa: Backoffice trả cùng `errors` như
      khi sai mật khẩu, Directus trả token), #3 (sửa `bo_locked_until` về quá khứ → 200), #5
      (passkey bị chặn, dùng fake authenticator của `parity/auth/passkey.test.ts`), #10 (OTP sai N lần → khóa; thiếu
      OTP → không đếm; OTP bằng `totp()` có tính thời gian còn lại của bước). Thêm file vào `parity/suite.ts`. Chạy đỏ.

### Implementation for User Story 1

- [X] T014 [US1] Viết `pp/lockout.ts` (research R2, R4): limiter tạo lần đầu dùng tới bằng `createRateLimiter('RATE_LIMITER',
      { duration: 0, keyPrefix: 'bo-lockout', points: Number.MAX_SAFE_INTEGER })`; `isLocked(value)` qua `toDate` của
      `pp/history.ts`; `registerFailedLogin(user, ctx)`: `fetchLockoutRule`, không luật thì thôi, `consume(user.id, 1,
      { customDuration: minutes * 60 })`, `consumedPoints >= attempts` → UPDATE `bo_locked_until`, `delete(user.id)`,
      log `warn`; mọi lỗi của limiter hoặc DB trong hàm này: log `error`, không ném; `clearLockout(ids, knex)`. T010
      xanh.
- [X] T015 [US1] Sửa `api/services/authentication.service.ts` (research R4, các số dòng ở đó): thêm `bo_locked_until` vào
      câu select user khi schema có cột; sau kiểm status và provider, trước `consumeLoginAttempt`: user `default` đang
      khóa → `emitStatus('fail')`, `stall(STALL_TIME, timeStart)`, `InvalidCredentialsError`; trong `catch` của
      `provider.login` khi lỗi là `InvalidCredentialsError` → `registerFailedLogin` trước `stall`; `finishLogin`:
      `otpValid === false` → `registerFailedLogin`; thành công → `delete` key cạnh lệnh đặt bộ đếm DR về 0 và thêm
      `bo_locked_until: null` vào câu UPDATE `last_access` khi giá trị đã đọc khác rỗng. T011 xanh.
- [X] T016 [US1] Sửa `api/services/passkey.service.ts`: đọc `bo_locked_until` cùng user; sau kiểm status/provider, user
      đang khóa → `refuse()` trước `consumeLoginAttempt`; mỗi nhánh xác minh thất bại sau `consumeLoginAttempt` gọi
      `registerFailedLogin`. T012 xanh.
- [X] T017 [US1] Chạy `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/lockout auth/login-attempts auth/passkey
      auth/password-policies`: #2, #3, #5, #10, #17 xanh; `login-attempts` và `passkey` xanh nguyên văn.

**Checkpoint**: khóa và tự hết khóa chạy được qua `curl` (quickstart mục 3, 6).

---

## Phase 4: User Story 2 - Admin thấy tài khoản đang bị khóa và mở khóa ngay, phần API (Priority: P1, lượt 1)

**Goal**: `POST /backoffice/users/:pk/unlock` chỉ cho `admin_access`; đặt mật khẩu mới xóa khóa; payload của `/users`
không đổi được trạng thái khóa (research R6, D-222.2, D-222.4).

**Independent Test**: unit controller và `users.service` xanh; parity #4, #11, #16 xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T018 [P] [US2] Viết `api/controllers/backoffice-password-rules.controller.test.ts` cho route unlock (supertest, khuôn
      `api/controllers/backoffice-users-password.controller.test.ts`): 204 không body, kể cả user không bị khóa; 401
      không user; 403 không admin; 403 `:pk` lạ và sai dạng uuid; `clearLockout` được gọi với `:pk`; `res.locals.cache`
      là `false`; cache dữ liệu được xóa khi `CACHE_AUTO_PURGE` bật; một dòng `info` có id người gọi và id user. Chạy
      đỏ.
- [X] T019 [P] [US2] Thêm ca vào `api/services/users.service.test.ts`: `updateMany` có `password` → `clearLockout(keys)`
      sau khi lưu, kể cả người gọi không phải admin; không có `password` → không gọi; payload có `bo_locked_until` →
      `InvalidPayloadError`; `createOne` có `bo_locked_until` → không lỗi (contracts/api.md). Chạy đỏ.
- [X] T020 [US2] Thêm vào `parity/auth/lockout.test.ts` ca #4 (unlock bằng admin 204 rồi đăng nhập 200; Directus 404;
      non-admin 403; không token 401; `status` của user và giá trị key `rlflx:<id>` đọc trước và sau unlock bằng nhau,
      FR-021), #11 (`PATCH /users/:id` với mật khẩu mới cho user đang khóa → đăng nhập bằng mật
      khẩu mới 200), #16 (`PATCH /users/:id` với `bo_locked_until`: Backoffice 400 `INVALID_PAYLOAD`, Directus 200).
      Chạy đỏ.

### Implementation for User Story 2

- [X] T021 [US2] Thêm `@Post('users/:pk/unlock')` vào `api/controllers/backoffice-password-rules.controller.ts` (khuôn
      `target()` của `api/controllers/backoffice-sessions.controller.ts`): kiểm user, admin, `:pk`; `clearLockout([pk])`;
      xóa cache dữ liệu như `ItemsService` làm sau một lần ghi: `const { cache } = getCache(); if (shouldClearCache(cache,
      undefined, 'directus_users')) await cache.clear();` (`api/utils/should-clear-cache.ts`); log `info`;
      `res.locals.cache = false`; 204. T018 xanh.
- [X] T022 [US2] Sửa `api/services/users.service.ts` `updateMany`: `bo_locked_until` trong payload → `InvalidPayloadError`
      cạnh chặn `tfa_secret`; sau `super.updateMany`, khi `data.password` có giá trị và schema có cột → `clearLockout(keys,
      this.knex)`. T019 xanh.
- [X] T023 [P] [US2] Thêm `/backoffice/users/{user}/unlock` (ai được gọi, 204/401/403) và hai field `lockout_attempts`,
      `lockout_minutes` của schema password policy vào `web/docs/api/supplement/backoffice.yaml` và
      `web/docs/api/supplement/en.json`; chạy `node apps/web/scripts/sync-docs-api.mjs` (và `--missing`); sửa số
      operation trong `apps/web/scripts/sync-docs-api.test.ts` (210 → 211). Cùng commit với route (bài học 036).
- [X] T024 [US2] Chạy `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/lockout`: #4, #11, #16 xanh.

**Checkpoint**: admin mở khóa được bằng `curl` (quickstart "Bằng curl").

---

## Phase 5: User Story 3 - Luật hiệu lực theo "nghiêm nhất", mặc định hệ thống luôn tham gia (Priority: P2, lượt 1)

**Goal**: luật gộp đúng ở đường đăng nhập thật (unit đã có ở T005, T009).

**Independent Test**: parity #12 xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T025 [US3] Thêm vào `parity/auth/lockout.test.ts` ca #12: mặc định 3/60 + access policy gán policy không có luật →
      khóa ở lần 3; access policy 2/10 + mặc định 3/60 → khóa ở lần 2 và `bo_locked_until` ≈ now + 60 phút (±1 phút);
      user `provider` khác `default` không bị khóa (đọc DB); gỡ luật (hai cột của policy về rỗng) khi user đang khóa →
      đúng mật khẩu vẫn 401 ở Backoffice, `bo_locked_until` không đổi (FR-006). Chạy; đỏ thì sửa `pp/rules.ts`.

**Checkpoint**: SC-009 đạt ở unit và ở parity.

---

## Phase 6: User Story 4 - Khóa không làm lộ thông tin và không bị lợi dụng thêm (Priority: P2, lượt 1)

**Goal**: câu trả lời và thời gian giống sai mật khẩu; lần thử trong lúc khóa không kéo dài khóa, không tính vào
`auth_login_attempts`; không đếm cho tài khoản không tồn tại; log và activity đúng yêu cầu (FR-011..FR-017).

**Independent Test**: unit xanh; parity #6, #9, #13, #14 xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T026 [P] [US4] Thêm ca vào `api/services/authentication.service.test.ts`: nhánh đang khóa gọi `stall` với cùng tham
      số như nhánh sai mật khẩu, `emitStatus('fail')` chạy, `consumeLoginAttempt` không được gọi, luật không được đọc;
      user có TFA đang khóa + đúng mật khẩu không OTP → `InvalidCredentialsError` (không phải lỗi thiếu OTP); email
      không tồn tại, user không `active`, user provider khác → `registerFailedLogin` không được gọi; không luật và
      không khóa → số câu query của một lần đăng nhập thành công bằng trước 038.
- [X] T027 [P] [US4] Thêm ca vào `pp/lockout.test.ts`: limiter ném lỗi → `registerFailedLogin` không ném, có dòng `error`,
      không UPDATE; dòng `warn` khi khóa và dòng `info` khi mở khóa không chứa email, mật khẩu.
- [X] T028 [US4] Thêm vào `parity/auth/lockout.test.ts` ca #6 (5 lần thử trong lúc khóa: `bo_locked_until` không đổi, key
      `rlflx:<id>` không tăng), #9 (phiên có trước lúc khóa: `/auth/refresh` và `GET /users/me` 200 ở cả hai app; static
      token 200 ở cả hai app; API token có tên 200 ở Backoffice), #13 (theo `parity/auth/stall.test.ts`: `describe.runIf` bộ `full` trên Postgres,
      `auth_login_attempts: null`, không luật khóa nào có hiệu lực, helper `timed`/`median`, 50 lần mỗi nhánh ở
      Backoffice; nhánh đang khóa = user có `bo_locked_until` tương lai đặt qua `hostDb` + đúng mật khẩu, nhánh sai mật
      khẩu = user khác + sai mật khẩu; hai trung vị lệch không quá 50 ms, SC-003), #14 (số dòng `directus_activity`, `directus_revisions` không đổi sau khi khóa và mở
      khóa).

### Implementation for User Story 4

- [X] T029 [US4] Sửa những chỗ T026–T028 chỉ ra trong `api/services/authentication.service.ts`, `api/services/passkey.service.ts`,
      `pp/lockout.ts`; ngưỡng 50 ms của #13 không giữ được trên CI thì ghi số đo vào `cl/research.md` R5 và hỏi chủ dự án
      trước khi nới (bảng duyệt điểm 13).

**Checkpoint**: ba câu trả lời (email không tồn tại, sai mật khẩu, đúng mật khẩu khi bị khóa) không phân biệt được.

---

## Phase 7: User Story 5 - Chạy song song với Directus và Environment Sync (Priority: P2) + đóng lượt 1

**Goal**: D-222..D-222.4 có trong bộ đối chiếu; `auth_login_attempts` như cũ; hai luật đi theo Environment Sync; dump
`bootstrap` có ba cột.

**Independent Test**: bộ `reduced` trên Postgres, MySQL, SQLite xanh; `parity-tests:bootstrap` xanh.

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T030 [P] [US5] Thêm D-222, D-222.1, D-222.2, D-222.3, D-222.4 (loại `doc`, `feature: '038'`, lời văn theo bảng của
      `cl/spec.md`, nêu file test) vào `tests/parity/accepted-differences.ts`; `parity/accepted-differences.test.ts` xanh.
- [X] T031 [US5] Thêm vào `parity/auth/lockout.test.ts` ca #7 (`auth_login_attempts = 5`, luật 3/60: 3 lần sai → khóa,
      `status` vẫn `active`; không luật, cùng setting: lần thử thứ 6 → `suspended` ở cả hai app), #8 (3 và 3: lần sai
      thứ 3 → khóa, `active`; hết khóa bằng sửa DB rồi sai một lần → `suspended`; 5 và 3: `suspended` ở lần thử thứ 4,
      `bo_locked_until` rỗng), #15 (`GET /fields/directus_users/bo_locked_until` cùng `meta` ở hai app); xác nhận #1:
      `parity/auth/login-attempts.test.ts` không có diff trong `git diff`.
- [X] T032 [P] [US5] Thêm vào `api/sync/state.test.ts` ca: state của kind `password_policy` có `lockout_attempts`,
      `lockout_minutes`; không kind nào đọc `directus_users`. Thêm vào `parity/sync/diff.test.ts` ca: đổi luật khóa ở
      nguồn → một dòng `password_policy` "changed"; apply → đích có hai cột (profile `sync`).
- [X] T033 [P] [US5] Cập nhật `parity/bootstrap/cli.test.ts` (chú thích và danh sách `bo_*`: thêm
      `directus_users.bo_locked_until` của migration `<V>`), `parity/bootstrap/cross.test.ts` (cột và dòng field),
      `tests/parity/README.md` (dòng 038, D-222..D-222.4); `pnpm nx run parity-tests:bootstrap` xanh.
- [X] T034 [P] [US5] Viết file mới `parity/deploy/lockout.test.ts` (khuôn `parity/deploy/sessions.test.ts`; 3
      replica dùng chung Redis): N lần sai rải qua lb → khóa đúng ở lần N; đăng nhập đúng qua replica khác bị từ chối
      (FR-018).

### Implementation for User Story 5

- [X] T035 [US5] Sửa những chỗ T031–T034 chỉ ra (nếu có) trong `pp/lockout.ts`, `api/services/authentication.service.ts`;
      Environment Sync không có code mới (research R8): nếu ca của T032 đỏ thì dừng và ghi nguyên nhân vào
      `cl/research.md` R8 trước khi sửa `api/sync/`.

### Đóng lượt 1

- [X] T036 Đóng lượt 1: trước khi chạy, `grep -rn "bo_password_change_required\|history_count" tests apps/web-e2e/src
      apps/web/src apps/api/src --include=*.ts` để tìm test so danh sách key chính xác của `directus_users` hoặc của
      password policy (`toEqual`, snapshot, fixture) và thêm cột mới vào đó (bài học 034, 035);
      `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test`;
      `pnpm nx run web:test:unit -- sync-docs-api`; `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/lockout
      auth/login-attempts auth/login auth/passkey auth/password-policies auth/temporary-password schema/overview`; bộ `reduced` trên MySQL và
      SQLite (thời điểm `bo_locked_until` đọc và so đúng); MariaDB, MSSQL, Oracle, CockroachDB không đo ở 038
      (`nightly.yml` chỉ chạy tay); `pnpm nx run parity-tests:bootstrap`; profile `sync` cho T032;
      `pnpm nx run api:build`. Ghi vào `cl/research.md` (mục "Kết quả đo ở lượt 1") kết quả của các điểm [Inference] và
      [Unverified]: `customDuration` ở store bộ nhớ, số câu query của ba nhánh đăng nhập (R5), ca "bằng" và "lớn hơn"
      `auth_login_attempts` (R11), Environment Sync (R8), OAS và introspection với cột mới (#15). Cập nhật `cl/spec.md`
      Status ("lượt 1 ... commit ...") và `docs/speckit/038-login-lockout.md` (đoạn "Trạng thái"). `git add` theo đường
      dẫn (không bốn file của phiên khác); commit `feat(api): temporary account lockout after failed logins (spec 038,
      lượt 1)` với trailer Co-Authored-By; push khi `main` rảnh và CI của commit trước xanh; theo dõi CI (`quality`,
      `parity` Postgres/MySQL/SQLite, `bootstrap`, `deploy`, `e2e-web`) xanh, sửa đỏ. Sau khi CI xanh:
      `gh workflow run benchmark.yml -f job=benchmark-auth` một lần, so với run `benchmark-auth` trước
      (`gh run list --workflow benchmark.yml`); chỉ số nào tệ hơn Directus quá 10 % thì dừng và hỏi chủ dự án (FR-029,
      Nguyên tắc X). `graphify update .`.

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh; app web chưa có ô luật và thông báo khóa.

---

## Phase 8: User Story 1 - Hai ô luật khóa ở form password policy, phần web (Priority: P1, lượt 2)

**Goal**: admin đặt số lần và số phút khóa ở Settings > Password Policies (contracts/web.md, recipe Q-53 sửa).

**Independent Test**: unit và browser `PasswordPolicyItemRoute` xanh; tay: quickstart mục 1.

**Điều kiện**: CI của lượt 1 xanh. Đọc trước `design-system/README.md`, `design-system/docs/component-specs.md` (Alert,
Q-53, Q-54), `design-system/docs/layout-patterns.md` §8, `design-system/qa/handoff-checklist.md`.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T037 [P] [US1] Thêm ca vào `web/modules/settings/routes/password-policies/PasswordPolicyItemRoute.test.ts` và
      `PasswordPolicyItemRoute.browser.test.ts`: hai ô có nhãn `password_lockout_attempts`, `password_lockout_minutes`,
      min/max (100, 1440), đứng ở hàng cuối sau Regex (chủ dự án đổi 2026-12-05), nửa chiều rộng; note `password_lockout_note`
      ở ô thứ hai; lỗi `FAILED_VALIDATION` của API hiện dưới đúng ô; payload lưu có hai giá trị; axe sạch ở sáng và
      tối. Chạy đỏ.

### Implementation for User Story 1

- [X] T038 [P] [US1] Thêm sáu chuỗi của bảng ở `cl/contracts/web.md` vào `web/lang/overlay/en-US.ts` và
      `web/lang/overlay/vi-VN.ts` (`password_lockout_attempts`, `password_lockout_minutes`, `password_lockout_note`,
      `user_locked_until`, `unlock`, `user_unlocked`); kiểm key không trùng chuỗi sinh từ Directus (`web/lang/keys.test.ts`,
      `overlay.test.ts` xanh).
- [X] T039 [US1] Sửa `web/modules/settings/routes/password-policies/PasswordPolicyItemRoute.vue`: thêm hai `number(...)`
      vào danh sách field ở vị trí đã duyệt, note ở ô thứ hai. T037 xanh.

**Checkpoint**: lưu và đọc lại được hai luật trong app.

---

## Phase 9: User Story 2 - Thông báo khóa và nút Unlock ở trang user, phần web (Priority: P1, lượt 2)

**Goal**: admin thấy "bị khóa tới ..." và mở khóa không cần tải lại trang (recipe Q-56, duyệt 2026-12-05).

**Independent Test**: unit `UserItemRoute` xanh; tay: quickstart mục 4.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T040 [P] [US2] Thêm ca vào `web/modules/users/routes/UserItemRoute.test.ts`: `usePasswordPolicies().available` đúng +
      `bo_locked_until` tương lai → `BoNotice` `warning` trên card form có ngày định dạng theo ngôn ngữ và nút
      `unlock`; quá khứ, rỗng, `available` sai (API Directus, không admin), bản ghi mới → không có; bấm nút → một
      `POST /backoffice/users/:pk/unlock`, nút `loading`; 204 → notice mất, toast `user_unlocked`, focus về tiêu đề
      trang; lỗi → notice còn, toast lỗi; nút tới được bằng bàn phím (axe của notice đo ở trình duyệt thật: T044).
      Thêm request #259 vào
      `web/test-utils/fetch.ts`. Chạy đỏ.

### Implementation for User Story 2

- [X] T041 [US2] Sửa `web/modules/users/routes/UserItemRoute.vue` theo `cl/contracts/web.md` "Trang user": notice và nút
      (`BoButton variant="secondary" size="sm" class="ms-3"` trong `BoNotice type="warning"`), gọi unlock bằng
      `apiFetch`, bỏ `bo_locked_until` ở bản ghi đang giữ sau 204. Comment `// Backoffice (spec 038, D-222.3): ...`.
      T040 xanh.
- [X] T042 [P] [US2] Cập nhật `design-system/docs/component-specs.md`: Q-53 thêm hai ô (vị trí, note, không thêm cột ở
      danh sách); recipe mới "Lockout notice (Q-56; spec 038, D-222.3, no Directus counterpart)" theo
      `cl/contracts/web.md` và bốn câu trả lời đã duyệt.

**Checkpoint**: vòng khóa → admin mở khóa → user đăng nhập chạy được trong app.

---

## Phase 10: E2E (lượt 2)

**Purpose**: FR-035, SC-011, SC-012 ở ba cấu hình.

- [X] T043 [P] Thêm request #259 (`POST /backoffice/users/<id>/unlock`) vào `e2e/helpers/allowed-paths.ts`.
- [X] T044 Viết `e2e/users-lockout.spec.ts` (`cl/contracts/tests.md` "E2E"): `proxy-api`: admin đặt luật ở form password
      policy và gán làm mặc định; user sai N lần; đúng mật khẩu → form báo sai thông tin đăng nhập; admin mở trang user
      → notice có ngày; axe sạch ở sáng và ở tối khi notice đang hiện (cách gọi axe của `e2e/users-sessions.spec.ts`);
      Unlock → notice mất; user đăng nhập được; dọn policy và setting sau test.
      `proxy-directus`: đặt `bo_locked_until` tương lai qua DB → không ô luật, không notice. `cors`: tới bước notice và
      Unlock. Locator của nút và ô scope theo `[data-field]` hoặc role + tên (bài học 034).
- [X] T045 [P] Thêm vào `e2e/settings-password-policies.spec.ts`: hai ô lưu và đọc lại; chỉ điền một ô → lỗi ở ô còn
      thiếu. Chạy `E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 users-lockout
      settings-password-policies` và hai cấu hình còn lại cho `users-lockout`.

---

## Phase 11: Polish + đóng lượt 2

- [X] T046 [P] Thêm đoạn khóa tạm vào mục password policy của `web/docs/content/guides/users.md` và
      `web/docs/content/en/guides/users.md` (FR-036: user bị khóa thấy thông báo sai mật khẩu; admin mở khóa ở trang
      user; khác gì với Auth Login Attempts; nên đặt số lần khóa nhỏ hơn Auth Login Attempts; luật khóa của policy mặc
      định áp dụng cho mọi user local); không có chữ Directus (`check-brand`); `web/docs/content.test.ts` xanh. Không
      thêm ảnh (trang password policy không có ảnh trong docs).
- [X] T047 [P] Thêm ghi chú "(038: ...)" vào `specs/003-auth-session/spec.md` (đăng nhập bị từ chối khi khóa tạm),
      `specs/029-passkey-login/spec.md` (passkey theo cùng khóa), `specs/035-password-policies/spec.md` (hai luật mới;
      mặc định luôn tham gia với luật khóa).
- [ ] T048 Đóng lượt 2: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e` và `eslint apps/web-e2e`
      (`web-e2e` không có target lint/typecheck); `pnpm nx run web:test:unit`; `pnpm --dir apps/web exec vitest run
      --project browser --coverage.enabled=false PasswordPolicyItemRoute`; `pnpm nx run web:build`; E2E của T044, T045
      xanh ở ba cấu hình. Làm tay `cl/quickstart.md` mục 4 bằng chuột và bằng bàn phím, ghi thời gian vào `cl/spec.md`
      (SC-004: dưới 30 giây; không có test tự động cho mốc này). Thêm dòng 038 vào `CLAUDE.md` (Active Technologies, Recent Changes); cập nhật `cl/spec.md`
      Status, `docs/speckit/038-login-lockout.md`, đánh dấu task trong `cl/tasks.md`. `git add` theo đường dẫn; commit
      `feat(web): lockout rules and unlock on the user page (spec 038, lượt 2)` với trailer Co-Authored-By; push khi
      `main` rảnh và CI của commit trước xanh; theo dõi CI xanh, sửa đỏ. `graphify update .`.

**Checkpoint lượt 2**: feature đủ trên `main`, CI xanh.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 (lượt 1, một commit).
- Lượt 2 chỉ bắt đầu khi T036 xong và CI xanh: Phase 8 → Phase 9 → Phase 10 → Phase 11.

### User story

- US1 (P1): cần Phase 2. API (Phase 3) trước web (Phase 8).
- US2 (P1): cần US1 của API (`clearLockout`, cột đã đọc). Web (Phase 9) cần chuỗi của T038.
- US3 (P2): unit ở Phase 2; ca parity cần US1 của API.
- US4 (P2): cần US1 và US2 của API.
- US5 (P2): T030, T033 làm được ngay sau Phase 2; T031, T032, T034 sau Phase 6.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `parity/auth/lockout.test.ts` do T013, T020, T025, T028, T031 cùng sửa: làm tuần tự.
- `pp/lockout.test.ts` do T010, T027 cùng sửa; `api/services/authentication.service.test.ts` do T011, T026 cùng sửa;
  `pp/lockout.ts` do T014, T029, T035 cùng sửa; `api/services/authentication.service.ts` do T015, T029, T035 cùng sửa:
  làm tuần tự.

## Parallel Example

```text
# Phase 2, test viết song song (khác file):
T002 mig/<V>-add-login-lockout.test.ts
T003 các test có danh sách version
T004 api/services/backoffice-password-policies.service.test.ts
T005 pp/rules.test.ts
T006 parity/auth/password-policies.test.ts

# Phase 3, test viết song song:
T010 pp/lockout.test.ts
T011 api/services/authentication.service.test.ts
T012 api/services/passkey.service.test.ts

# Phase 7, song song sau Phase 6:
T030 accepted-differences.ts | T032 sync | T033 bootstrap, README | T034 deploy
```

## Implementation Strategy

### MVP (Phase 1–4)

Phase 1–3 cho khóa và tự hết khóa chạy được qua `curl`; Phase 4 thêm mở khóa. Lượt 1 đủ (Phase 1–7) mới commit: không
đưa khóa lên `main` khi thiếu các ca của US4, bảng D-222 và docs API.

### Tăng dần

Lượt 1 (API, một commit, CI xanh, benchmark-auth) → lượt 2 (web, E2E, docs, một commit, CI xanh). Dừng và hỏi chủ dự án
khi: xuất hiện khác biệt mới với Directus; benchmark tệ hơn Directus quá 10 %; ngưỡng thời gian của #13 không giữ được;
recipe Q-56 không dựng được bằng component có sẵn.

## Notes

- 48 task: Phase 1: 1; Phase 2: 8; US1: 11 (API 8, web 3); US2: 10 (API 7, web 3); US3: 1; US4: 4; US5 + đóng lượt 1:
  7; E2E: 3; Polish + đóng lượt 2: 3.
- Chưa task nào chạy; mọi số dòng và tên hàm lấy từ lần đọc code 2026-12-05 (`cl/research.md`).
- `/speckit.analyze` 2026-12-05, chủ dự án "Sửa hết": thêm task parity của hai cột password policy (ca #17), GraphQL
  và header ở #2, FR-021 ở #4, FR-006 ở #12, #13 theo `stall.test.ts` (50 lần, 50 ms, bộ `full` Postgres), axe của
  notice chuyển sang E2E sáng và tối, tên hàm ở hai task API, lệnh grep danh sách key, file deploy riêng, SC-004 làm tay.
