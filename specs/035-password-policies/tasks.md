---

description: "Danh sách task cho feature 035: password policy chi tiết theo hệ thống và theo access policy"
---

# Tasks: Password policy chi tiết theo hệ thống và theo access policy

**Input**: Tài liệu thiết kế trong `/specs/035-password-policies/`
**Prerequisites**: `plan.md`, `spec.md` (D-218..D-218.5 và 15 điểm của plan duyệt 2026-12-02; ba điểm đổi thiết kế và
giới hạn 4, 5, 9, 10 chốt khi checklist 2026-12-02; sửa sau analyze 2026-12-02). Dùng thêm `research.md` (R1–R14), `data-model.md`, `contracts/`
(`api.md`, `web.md`, `tests.md`), `quickstart.md`, `checklists/security.md`, `checklists/api-compat.md`.

**Điều kiện bắt đầu**: spec, plan, checklist, tasks của 035 đã commit lên `main` (T001). Làm trên `main`, không branch;
script `.specify` cần `SPECIFY_FEATURE=035-password-policies`. Checkout dùng chung với các phiên khác: `git add` theo
đường dẫn, không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json`; chỉ push khi `main` không có run CI đang chạy (push hủy run cũ). Không sửa file dưới `directus/`.
Máy local: chạy test từng file, `--maxWorkers=1`; không dừng container của phiên khác; với `-- <file>` thì
`parity-tests:parity` cần `TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: `/backoffice/password-policies` (5 route), `GET /backoffice/users/:pk/password-rules`; endpoint của 034
  mở rộng: `GET`/`POST /backoffice/users/me/password` (D-218, `doc`, test từng app bằng `appRequest`). Endpoint có sẵn
  đổi hành vi theo D-218.1: mọi đường đặt mật khẩu qua `UsersService`. Đối chiếu: `parity/auth/password-policies.test.ts`
  và profile `sync`; blackbox và parity hiện có không đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo ba lượt commit (research R12): **Lượt 1 (API lõi)** = Phase 1 đến
8; **Lượt 2 (đồng bộ 032 + docs API)** = Phase 9; **Lượt 3 (web)** = Phase 10 đến 15. Mỗi lượt kết thúc bằng task "đóng
lượt" (lint, typecheck, test, build, parity/E2E liên quan xanh, commit, push khi `main` rảnh, CI xanh,
`graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `mig/` = `apps/api/src/database/backoffice-migrations/`; `pp/` =
  `apps/api/src/auth/password-policy/`; `web/` = `apps/web/src/`; `e2e/` = `apps/web-e2e/src/`; `parity/` =
  `tests/parity/src/`; `cl/` = `specs/035-password-policies/`.
- Tên bảng: `backoffice_password_policies`, `backoffice_password_history`; cột gán: `bo_password_policy`. Boolean đọc
  bằng Knex là `1`/`0` trên MySQL, SQLite, MSSQL, Oracle: ép kiểu, null là tắt; không so `=== true`. Số 0 và null là
  luật tắt.
- "User được đặt mật khẩu" (target) = `{ password, user?, role?, policies?, provider? }`; "caller" = id user của
  `accountability`.
- Lỗi theo luật: `FailedValidationError` với `field: 'password'`, `path: []`, `type` trong `password_min_length`,
  `password_uppercase`, `password_lowercase`, `password_number`, `password_special`, `password_regex`,
  `password_history`, `password_min_age`; không có `invalid`. Không mã lỗi mới.
- Comment code ghi Directus là "DR" (constitution IX). File port sửa giữ header nguồn và ghi `// Backoffice (spec 035,
  D-218…)`. File mới ghi `// Backoffice (spec 035): ...` ở đầu.
- Log: không dòng nào chứa mật khẩu hay hash (FR-020, FR-026).
- Không sửa: hàm `checkPasswordPolicy` của `api/services/users.service.ts`, `api/cli/commands/users/passwd.ts`,
  `api/services/authentication.service.ts`, `api/permissions/lib/fetch-policies.ts`, `web/router/guard.ts`, token,
  middleware.

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu của 035 ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short`: ngoài hai `project.json` của phiên khác chỉ có `CLAUDE.md`, `SPECKIT-GUIDE.md`,
      `specs/035-password-policies/` chưa commit; `git add CLAUDE.md SPECKIT-GUIDE.md specs/035-password-policies`;
      commit `docs(035): spec, plan, checklists and tasks for password policies` với trailer Co-Authored-By; push khi
      `main` không có run CI đang chạy. Nếu đã commit thì bỏ qua.

---

## Phase 2: Foundational (dấu che, migration, module luật; lượt 1)

**Purpose**: bảng, cột, field hệ thống và các hàm thuần mà mọi story dùng.

**⚠️ CRITICAL**: xong phase này mới làm các story. T002 là điểm dừng: không gắn được dấu che thì dừng và báo chủ dự án.

### Kiểm cách gắn dấu che (research R13, điểm [Inference] #12)

- [X] T002 Đọc `apps/api/src/schema/get-database-schema.ts` (dòng 127, 197), `apps/api/src/schema/get-field-system-rows.ts`,
      `libs/system-data/src/fields/index.ts` và cách `api/services/payload.service.ts:123` che cột có `special: conceal`.
      Viết test nháp trong `api/auth/password-policy/conceal.test.ts`: DB SQLite có bảng `backoffice_password_history` với
      một dòng; schema dựng bằng `getSchema`; `new ItemsService('backoffice_password_history', { schema, accountability:
      admin }).readByQuery({ fields: ['*'] })` phải trả dấu che cho `password`. Chạy đỏ (chưa có field hệ thống). Ghi vào
      `cl/research.md` R13 cách ghép thực tế. **Nếu** field hệ thống của một bảng `backoffice_*` không vào được schema,
      hoặc làm `/fields` hay schema dùng chung với DR đổi theo cách không bỏ được bằng normalizer: **dừng, báo chủ dự
      án**, không tự chuyển sang cách khác.

### Tests (MANDATORY) ⚠️

- [X] T003 [P] Viết `mig/20261202A-create-password-policies.test.ts` theo mẫu
      `mig/20261101A-create-backoffice-passkeys.test.ts`, chạy đỏ: (1) sau `up` có `backoffice_password_policies` với
      các cột của `cl/data-model.md` (kể cả `min_age_days`, `name` unique, không cột ngày) và
      `backoffice_password_history` (`id` tự tăng, `user` có index, `password`, `date_created` not null có mặc định); (2)
      `directus_settings` và `directus_policies` có cột `bo_password_policy` nullable; (3) đúng hai dòng `directus_fields`
      (`interface: input`, `width: half`, `special`/`note` rỗng, không `hidden`/`readonly`, `translations` là chuỗi JSON
      với nhãn en-US/vi-VN của data-model); (4) chạy `up` lần hai không lỗi, không thêm dòng; (5) dừng giữa chừng (chỉ
      có bảng một) rồi chạy lại thì đủ; (6) hai dòng field trùng còn dòng id nhỏ nhất; (7) `version === '20261202A'`,
      `name` không rỗng.
- [X] T004 [P] Viết bảng ca dùng chung `tests/fixtures/password-rules/cases.json`: mỗi ca `{ name, rules, password,
      violations }` cho từng luật đạt/không đạt, chữ có dấu (`Ă`, `ờ`), emoji đếm một ký tự, ký tự đặc biệt, khoảng
      trắng không là ký tự đặc biệt, regex có và không có `/` bao quanh, regex không dựng được (không sinh vi phạm),
      hai regex cùng sai (một lỗi `password_regex`), nhiều vi phạm cùng lúc, mọi luật tắt. Viết `pp/check.test.ts` đọc
      file này và kiểm `violations(password, rules)`; thêm ca: regex hỏng gọi logger `warn` một lần với chuỗi regex và
      không có mật khẩu trong thông điệp. Chạy đỏ.
- [X] T005 [P] Viết `pp/rules.test.ts` (SQLite trong bộ nhớ, bảng tạo bằng migration của T008; viết test trước, chạy
      sau T008), chạy đỏ. `mergeRules`:
      một dòng; hai dòng khác nhau từng luật (min length lớn nhất, require OR, expiry nhỏ nhất trong các giá trị > 0,
      min age lớn nhất, history lớn nhất, mọi regex); 0 và null là tắt; boolean `1`/`0`. `fetchPasswordRules`: policy gán
      trực tiếp; qua role; qua role cha; chỉ mặc định của Settings; access policy thắng mặc định (không gộp mặc định);
      access policy có `ip_access` vẫn tính; policy công khai (`directus_access` không user, không role) không tính;
      `provider` khác `default` → null; `provider` trong target quyết định (R13); `status` không ảnh hưởng; id trỏ tới
      dòng không tồn tại → bỏ qua; schema không có bảng hoặc cột → null; target tạo mới với `role` và `policies`;
      `patterns` có regex `auth_password_policy` ở đầu chỉ khi kết quả khác null.
- [X] T006 [P] Viết `pp/history.test.ts` (SQLite; bảng của T008), chạy đỏ. `recordPasswords(users, { previous? })`:
      chèn khi chưa có dòng; chèn khi hash khác dòng mới nhất; không chèn khi bằng; không chèn khi hash null; không chèn
      cho user `provider` khác `default`; với `previous`: chèn hash cũ (nếu khác null và chưa là dòng mới nhất) rồi hash
      mới; nhiều user một lần; sau 15 lần còn đúng 10 dòng mới nhất của user đó và không đụng dòng của user khác; không
      ghi `directus_activity`, `directus_revisions`. `reusedPassword(user, password, count)`: hash hiện tại luôn là phần
      tử đầu dù chưa có dòng nào; trùng trong `count` phần tử; ngoài thì không; dừng ở lần khớp đầu (đếm số lần gọi
      `argon2.verify`); không ghi gì. `lastRecorded`. `deleteHistory(users)`.
- [X] T007 [P] Viết `pp/status.test.ts` (SQLite; bảng của T008), chạy đỏ: `passwordStatus(user)` trả `{ local, flag,
      expired, required, tooYoung }`; cờ `bo_password_change_required` đọc ra `true`/`1` là bật; `expired` false khi
      không luật, không mật khẩu, chưa có dòng lịch sử, còn hạn; true khi `date_created` + `expiry_days` < bây giờ;
      `tooYoung` chỉ khi dòng mới nhất khớp chuỗi hash hiện tại và chưa đủ `min_age_days`; dòng mới nhất là hash khác
      hoặc không có dòng → `tooYoung` false (R14); user LDAP: mọi giá trị false; `required` = (cờ hoặc `expired`) và
      local.

### Implementation

- [X] T008 Viết `mig/20261202A-create-password-policies.ts` (research R1, R13, data-model): `version = '20261202A'`,
      `name = 'Create Password Policies'`; từng bước `hasTable`/`hasColumn` riêng, `createTable`/`alterTable` trong
      try/catch chỉ nuốt lỗi khi đối tượng đã có (race không khóa); `date_created` là
      `table.timestamp('date_created').notNullable().defaultTo(knex.fn.now())`; hai dòng `directus_fields` chèn khi chưa
      có, xóa dòng trùng giữ id nhỏ nhất. T003 xanh.
- [X] T009 Đăng ký: `mig/index.ts` thêm migration vào cuối `BACKOFFICE_MIGRATIONS`; `grep -rn "20261201A" apps/api/src
      tests/parity` và thêm `20261202A` vào mọi danh sách version tìm được (đã biết: các `mig/*.test.ts` liệt kê
      version, `api/database/validate-migrations.test.ts`, `parity/bootstrap/cross.test.ts`,
      `parity/deploy/backoffice-migrations.test.ts`). `pnpm nx run api:test -- backoffice-migrations validate-migrations`
      xanh.
- [X] T010 `libs/system-data/src/collections/collections.yaml`: thêm `backoffice_password_policies` và
      `backoffice_password_history` (`hidden: true`) cạnh `backoffice_passkeys`. `libs/system-data/src/fields/`: file
      mới `backoffice-password-history.yaml` (field `password` với `special: [conceal]`, `hidden: true`, theo cách T002
      đã xác nhận) và đăng ký trong `fields/index.ts`; cập nhật `fields/index.test.ts` nếu test đếm. `api/services/graphql/schema/index.ts`:
      thêm hai bảng vào `SYSTEM_DENY_LIST`. T002 xanh; `pnpm nx run system-data:test` xanh.
- [X] T011 [P] `libs/types/src/items.ts`: `preMutationError` thành `BackofficeError<unknown> | BackofficeError<unknown>[]
      | undefined` và thêm field tùy chọn `bypassPasswordMinAge?: boolean` vào `MutationOptions` (comment 035, R3, R13).
      `libs/validation/src/errors/failed-validation.ts`: thêm tám giá trị `password_*` vào hợp của `type` (comment 035).
      `pnpm nx run-many -t typecheck -p api,types,validation` xanh; test có sẵn của `items.service` xanh nguyên (điểm
      [Inference] R13 về `preMutationError`).
- [X] T012 [P] Viết `pp/check.ts`: `violations(password, rules, log)` thuần (độ dài `[...password].length`; `\p{Lu}`,
      `\p{Ll}`, `\p{Nd}`, `[^\p{L}\p{N}\s]` với cờ `u`; regex bỏ `/` bao quanh rồi `new RegExp`, ném lỗi thì bỏ qua và
      `log.warn` kèm chuỗi regex, FR-060; nhiều regex sai gộp một lỗi) trả danh sách `{ type, valid? }`; `toErrors(violations)` dựng mảng
      `FailedValidationError`. T004 xanh.
- [X] T013 [P] Viết `pp/rules.ts`: `mergeRules(rows)` và `fetchPasswordRules(target, { knex, schema })` theo research R2
      (không gọi `fetchPolicies`; `fetchRolesTree` cho role và role cha; một câu Knex `directus_access` join
      `directus_policies`; rơi về `directus_settings.bo_password_policy`; kiểm bảng và cột bằng `schema.collections`).
      T005 xanh.
- [X] T014 [P] Viết `pp/history.ts` (research R4, R14): `recordPasswords` (chỉ user local, nhận `previous`),
      `reusedPassword` (chỉ đọc, hash hiện tại đầu, lần lượt, dừng sớm), `lastRecorded`, `deleteHistory`, tất cả bằng Knex nhận `{ knex, schema }`; không có bảng trong schema thì không làm gì. T006 xanh.
- [X] T015 Viết `pp/status.ts`: `passwordStatus(user, ctx)` dùng `rules.ts` và `history.ts` (data-model "Giá trị tính
      ra"). T007 xanh.
- [X] T016 Viết `assertPasswordRules(targets, { knex, schema, caller, bypassMinAge })` trong `pp/check.ts` (research R3,
      R13, R14), **chỉ đọc**: với mỗi target `fetchPasswordRules`; `violations`; target có `user` và `history_count > 0`
      thì `reusedPassword`; `user === caller`, không `bypassMinAge`, `passwordStatus.required` false và `tooYoung` thì
      thêm `password_min_age`. Gom lỗi của mọi target rồi ném mảng (không ném khi rỗng). Thêm ca vào `pp/check.test.ts`:
      nhiều target, một target vi phạm; target tạo mới (không `user`) không kiểm lịch sử và Min Age; sau một lần ném,
      số dòng `backoffice_password_history` không đổi; mật khẩu hiện tại chưa ghi nhận: dùng lại nó bị
      `password_history`, Min Age không chặn; dòng mới nhất khớp hash hiện tại và chưa đủ ngày: Min Age chặn.

**Checkpoint**: `node apps/api/cli.js bootstrap` trên DB local tạo hai bảng, hai cột, hai dòng field; chạy lại không đổi
gì; đọc bảng lịch sử qua `ItemsService` ra dấu che.

---

## Phase 3: User Story 1 - Admin tạo và gán password policy, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: admin CRUD password policy dưới `/backoffice/password-policies`; gán bằng `PATCH /settings` và `PATCH
/policies/:pk`; xóa thì gỡ gán (contracts/api.md).

**Independent Test**: `pnpm nx run api:test -- backoffice-password-policies` xanh; ca parity #1, #3, #9, #10 xanh.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T017 [P] [US1] Viết `api/services/backoffice-password-policies.service.test.ts` (SQLite), chạy đỏ: tạo, đọc, sửa;
      `id` là UUID v4; boolean ra `true`/`false`; `name` thiếu hoặc rỗng sau trim → `FAILED_VALIDATION` `type:
      required`; trùng tên (cả khi khác khoảng trắng đầu cuối) → `RECORD_NOT_UNIQUE`; `min_length` ngoài 0–128,
      `expiry_days` ngoài 0–3650, `min_age_days` ngoài 0–365, `history_count` ngoài 0–10, số không nguyên; `min_age_days`
      không nhỏ hơn `expiry_days` (kể cả khi chỉ sửa một trong hai, so trên giá trị sau khi sửa); `regex` không dựng
      được; field lạ → `INVALID_PAYLOAD`; xóa đặt null `directus_settings.bo_password_policy` và mọi
      `directus_policies.bo_password_policy` đang trỏ tới, trong cùng transaction (giả lập lỗi ở `super.deleteMany` thì
      hai cột giữ nguyên); activity `create`/`update`/`delete` được ghi (FR-006, điểm [Inference] #5).
- [X] T018 [P] [US1] Viết `api/controllers/backoffice-password-policies.controller.test.ts` (supertest), chạy đỏ: không
      đăng nhập và phiên share → 401/403 như `/backoffice/permissions`; user không admin → 403 ở cả năm route; admin:
      `GET` danh sách sắp theo `name`, nhận `fields`, `filter`, `limit`; `POST`, `GET :pk`, `PATCH :pk`, `DELETE :pk`
      (204); `res.locals.cache === false`.
- [X] T019 [US1] Tạo `parity/auth/password-policies.test.ts` với phần dựng chung (user, role, access policy test tạo
      qua API, dọn ở `afterAll`) và các ca US1 (contracts/tests.md), chạy đỏ: user không admin có quyền update
      `directus_policies` gán được `bo_password_policy` ở cả hai app (FR-009); #1 Directus trả 404 ở
      `/backoffice/password-policies` và `/backoffice/users/:pk/password-rules`; #3 `parity()` cho `GET
      /fields/directus_settings/bo_password_policy`, `GET /fields/directus_policies/bo_password_policy`, `PATCH
      /settings`, `PATCH /policies/:pk` với cột mới; #9 Backoffice trả 403 ở `/items/backoffice_password_policies` và
      `/items/backoffice_password_history`, GraphQL không có hai bảng; #10 xóa policy đang gán → hai cột về null. Thêm
      file vào `FULL_FILES` và `REDUCED_FILES` của `parity/suite.ts`.

### Implementation for User Story 1

- [X] T020 [US1] Viết `api/services/backoffice-password-policies.service.ts` (research R6): `extends ItemsService` trên
      `backoffice_password_policies`, accountability sao chép với `admin: true`, schema là bản sao có `special` (`id` →
      `uuid`, bốn boolean → `cast-boolean`) theo mẫu `withCasts` của `backoffice-permissions.service.ts:102`; kiểm Joi
      trong `createOne` và `updateMany`; `deleteMany` gỡ gán rồi `super.deleteMany` trong một transaction. T017 xanh.
- [X] T021 [US1] Viết `api/controllers/backoffice-password-policies.controller.ts` (`@Controller('backoffice/password-policies')`,
      guard admin như `backoffice-passkeys.controller.ts:58`); đăng ký ở `api/app.module.ts` và `api/providers.ts`.
      T018 và T019 xanh trên Postgres.

**Checkpoint**: admin tạo và gán được policy qua API; Directus 404.

---

## Phase 4: User Story 2 - Mật khẩu mới phải đạt luật hiệu lực, phần API (Priority: P1, lượt 1)

**Goal**: mọi đường đặt mật khẩu qua `UsersService` kiểm luật của user được đặt (D-218.1); `GET
/backoffice/users/:pk/password-rules` trả luật cho checklist.

**Independent Test**: `pnpm nx run api:test -- users.service backoffice-password-rules` xanh; ca parity #2, #4, #5, #11
xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T022 [US2] Thêm vào `api/services/users.service.test.ts`, chạy đỏ: `createOne`, `createMany`, `updateMany` với
      policy: mật khẩu vi phạm → `preMutationError` là mảng đủ phần tử, không ghi gì; regex Settings sai → đúng lỗi cũ
      (một lỗi, `type: regex`), không kiểm tiếp; đạt → ghi; một mật khẩu cho nhiều key, một key không đạt → từ chối cả;
      `role` trong payload sửa được dùng thay role đang lưu; access policy lồng trong payload không tính; user LDAP
      không kiểm; `provider` đổi sang `default` trong cùng payload thì kiểm; `password: null` không kiểm;
      `resetPassword`, `acceptInvite`, `registerUser` (role `public_registration_role`) đều bị kiểm (điểm [Inference]
      #1); import file vào `directus_users` qua `ImportService` với mật khẩu yếu bị từ chối (điểm [Inference] #14); lỗi,
      activity và revision không chứa mật khẩu (FR-020); lần lưu bị từ chối không ghi gì, kể cả bảng lịch sử (FR-019);
      gán password policy cho access policy của user không bật cờ của 034 và không làm mật khẩu đang có bị từ chối khi
      đăng nhập (FR-036); test có sẵn của file xanh nguyên khi không có policy.
- [X] T023 [P] [US2] Viết `api/controllers/backoffice-password-rules.controller.test.ts`, chạy đỏ: chính mình 200; admin
      200; người có quyền `update` trên dòng user đó 200; người khác 403; user không tồn tại 403; không đăng nhập 401;
      `rules` null khi không luật hoặc user LDAP; `patterns` có regex Settings ở đầu; có `min_age_days`; không có tên
      hay id policy; `cache === false`.
- [X] T024 [US2] Thêm vào `parity/auth/password-policies.test.ts`, chạy đỏ: #2 `parity()` khi chưa có password policy:
      `POST /users`, `PATCH /users/:pk` với `password` đạt và không đạt regex Settings giống nhau; #4 có policy: cùng
      mật khẩu yếu → Backoffice 400 với đúng danh sách `type`, Directus 2xx; mật khẩu đạt → cả hai 2xx; mật khẩu sai
      regex Settings → `parity()` giống nhau; #5 gộp: hai access policy, qua role cha, chỉ mặc định, access policy thắng
      mặc định, access policy có `ip_access`; #11 reset qua token, nhận lời mời, đăng ký với mật khẩu yếu → 400 theo
      luật; GraphQL: mutation hệ thống tương ứng (tên lấy từ introspection) trả lỗi đầu tiên (điểm [Inference] #2); ba
      đường còn lại của D-218.1 (SC-002): `PATCH /users` với `keys`, `POST /utils/import/directus_users` (CSV một dòng),
      flow thủ công có thao tác cập nhật `directus_users` (mẫu `parity/flows/`): Backoffice từ chối mật khẩu yếu, Directus
      nhận.

### Implementation for User Story 2

- [X] T025 [US2] `api/services/users.service.ts`: ngay sau lời gọi `checkPasswordPolicy` ở `createOne`, `createMany`,
      `updateMany` (cùng khối `try`) thêm `await assertPasswordRules(targets, { knex: this.knex, schema: this.schema,
      caller: this.accountability?.user ?? null, bypassMinAge: opts.bypassPasswordMinAge })`, mỗi chỗ có comment
      `Backoffice (spec 035, D-218.1)`; `createMany` duyệt `data` để giữ `role`/`policies`/`provider` của từng payload;
      `updateMany` một target cho mỗi key với `role`/`provider` của payload nếu có. Không sửa `checkPasswordPolicy`.
      T022 xanh.
- [X] T026 [US2] Viết `api/controllers/backoffice-password-rules.controller.ts` (`GET
      backoffice/users/:pk/password-rules`): kiểm quyền bằng module `permissions/modules/validate-access` (action
      `update`, collection `directus_users`, khóa `:pk`) trừ khi là chính mình hoặc admin; lỗi quyền và user không tồn
      tại đều 403; `res.locals.cache = false`; đăng ký ở `api/app.module.ts`. T023 và T024 xanh trên Postgres.

**Checkpoint**: mật khẩu yếu bị từ chối ở mọi đường của Backoffice với một lỗi cho mỗi luật.

---

## Phase 5: User Story 3 - Lịch sử và tuổi tối thiểu, phần API (Priority: P2, lượt 1)

**Goal**: ghi lịch sử cho mọi user local, không dùng lại N mật khẩu gần nhất, Min Age Days, hash được che.

**Independent Test**: `pnpm nx run api:test -- users.service password-policy` xanh; ca parity #6 và Min Age xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T027 [US3] Thêm vào `api/services/users.service.test.ts`, chạy đỏ: sau `createOne`/`createMany`/`updateMany` có
      `password`, dòng lịch sử mới nhất bằng hash đang lưu, kể cả user không có policy; user không local không có dòng;
      `updateMany` lần đầu sau khi cài 035 chèn cả hash cũ rồi hash mới (R14); chạy trong transaction của người gọi thì
      dòng lịch sử thấy hash mới (điểm [Inference] #3); `password_history` khi trùng trong N (kể cả mật khẩu hiện tại
      chưa từng được ghi nhận, FR-028) và cả khi admin đặt hộ (FR-029); lỗi lịch sử đi cùng lỗi luật khác trong một phản
      hồi; `deleteMany` xóa lịch sử của user bị xóa; `password_min_age`: user vừa được admin đặt mật khẩu tự đổi → bị
      chặn; lùi `date_created` của dòng mới nhất → tự đổi được; tự đổi lần nữa ngay → bị chặn; người khác đặt hộ không bị
      chặn; `acceptInvite` không; `resetPassword` không, kể cả khi `this.accountability.user` là chính user đó (điểm
      [Inference] #13); đang bị bắt đổi (cờ, hết hạn) không.
- [X] T028 [P] [US3] Mở rộng `pp/conceal.test.ts` của T002 thành test thật: `ItemsService` với admin trả dấu che;
      `ExportService.exportToFile('backoffice_password_history', …)` của admin không chứa hash; thao tác `item-read`
      của flow trên bảng này không chứa hash (FR-026, research R13).
- [X] T029 [US3] Thêm vào `parity/auth/password-policies.test.ts`, chạy đỏ: #6 lịch sử: dùng lại trong N →
      `password_history`; ngoài N → được; 15 lần đổi → 10 dòng (đếm bằng Knex của harness); admin đặt cho user khác cũng
      bị kiểm; Min Age (user có quyền sửa `password` của chính mình): ngay sau khi admin đặt → 400 `password_min_age`; lùi
      mốc bằng Knex → 2xx; tự đổi lần nữa → 400; admin đặt hộ → 2xx; `POST /utils/export/backoffice_password_history` của
      admin không chứa hash; một lần đổi mật khẩu khi lịch sử đủ 10 dưới 5 giây (assert, #13, SC-010, điểm [Inference]
      #11).

### Implementation for User Story 3

- [X] T030 [US3] `api/services/users.service.ts` (research R14): trong `updateMany`, khi payload có `password`, đọc
      hash hiện tại của các key trước `super.updateMany` rồi sau khi ghi thành công gọi `await recordPasswords(keys, {
      knex: this.knex, schema: this.schema, previous })`; sau `super.createOne`, `itemsService.createMany` gọi
      `recordPasswords` với key mới; trong `deleteMany`, cạnh đoạn xóa passkey, `await deleteHistory(keys, …)`;
      `resetPassword` truyền `opts.bypassPasswordMinAge = true` cho `service.updateOne` (comment `Backoffice (spec 035,
      FR-058)`). T027, T028, T029 xanh.

**Checkpoint**: 10 dòng lịch sử mỗi user; hash không đọc được qua dịch vụ dữ liệu.

---

## Phase 6: User Story 4 - Hết hạn, phần API (Priority: P2, lượt 1)

**Goal**: `GET /backoffice/users/me/password` trả `expired` và ghi nhận mật khẩu; `POST` dùng được khi hết hạn (research
R5).

**Independent Test**: `pnpm nx run api:test -- backoffice-users-password` xanh; ca parity #7 xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T031 [US4] Thêm vào `api/controllers/backoffice-users-password.controller.test.ts`, chạy đỏ: GET trả
      `{ change_required, expired }`; `expired` false khi không luật, không mật khẩu, chưa có dòng (và chèn dòng đầu),
      còn hạn; true khi quá hạn; cờ tắt + hết hạn → `change_required` true; lỗi ghi nhận (giả lập Knex ném) không làm
      hỏng câu trả lời và log `warn` không chứa hash; LDAP luôn false; gọi lặp không thêm dòng; phiên passkey
      (`directus_sessions.bo_passkey` bật) của user hết hạn vẫn nhận `change_required: true` (FR-031, US4 kịch bản 9);
      hash bị sửa thẳng bằng Knex như lệnh `users passwd` làm → `GET` ghi nhận đúng một dòng, `expired` false (FR-022). POST: 204 khi hết hạn và
      cờ tắt; 403 khi cả hai tắt; vi phạm luật → mảng lỗi; Min Age không chặn; sau 204 `expired` false và cờ tắt; ca có
      sẵn của 034 xanh nguyên.
- [X] T032 [US4] Thêm vào `parity/auth/password-policies.test.ts`, chạy đỏ: #7 lùi `date_created` của dòng mới nhất
      bằng Knex của harness → `GET` trả `expired: true`, `change_required: true`; request khác của user đó (`GET
      /users/me`, `GET /items/…`) vẫn 200 ở cả hai app (FR-033); `POST` đổi → `expired: false`; mốc khứ hồi đúng trên
      vendor đang chạy (điểm [Inference] #4).

### Implementation for User Story 4

- [X] T033 [US4] Sửa `api/controllers/backoffice-users-password.controller.ts`: `caller()` dùng `passwordStatus` của
      `pp/status.ts` sau bước `recordPasswords([user])` trong try/catch (log `warn`, đi tiếp); `GET` trả thêm `expired`;
      `POST` giữ nguyên ngoài nghĩa mới của `required`; sửa comment đầu file (`spec 034, D-217; spec 035, D-218`).
      T031, T032 xanh.

**Checkpoint**: user quá hạn được báo `change_required`; API không chặn request khác.

---

## Phase 7: User Story 5 - Đổi ngoài Backoffice và trường hợp không áp dụng, phần API (Priority: P2, lượt 1)

**Goal**: mật khẩu đổi ở Directus được ghi nhận; user LDAP/SSO, phiên share, user không mật khẩu không bị ảnh hưởng.
Không code mới ngoài các phase trước.

**Independent Test**: các ca của phase này trong parity xanh.

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T034 [US5] Thêm vào `parity/auth/password-policies.test.ts`: #8 lùi mốc cho quá hạn, đổi mật khẩu của user ở
      **Directus** (`PATCH /users/:pk` của Directus, mật khẩu yếu được nhận: D-218.2) → `GET` ở Backoffice: thêm đúng
      một dòng lịch sử, `expired: false`; user giả LDAP (provider khác `default`) thuộc access policy có Expiry Days:
      `GET` `expired: false`, `POST` 403, `password-rules` trả `rules: null`; phiên share và không đăng nhập bị từ chối
      ở ba route; user có trước policy (không dòng lịch sử) không hết hạn ở lần `GET` đầu (US5 kịch bản 7). Xanh.

**Checkpoint**: không loại user nào bị báo hết hạn sai.

---

## Phase 8: User Story 6 - Chạy song song với Directus (Priority: P2) + đóng lượt 1

**Goal**: khác biệt ghi đủ, bộ đối chiếu và các danh sách cứng khớp.

**Independent Test**: `accepted-differences.test.ts` xanh; profile `bootstrap` xanh; suite GraphQL/OAS/schema có sẵn xanh.

- [X] T035 [P] [US6] `tests/parity/accepted-differences.ts`: sáu entry `kind: 'doc'`, `feature: '035'`: `D-218`,
      `D-218.1`, `D-218.2`, `D-218.3`, `D-218.4`, `D-218.5` với `reason` theo bảng của `cl/spec.md` (mẫu `D-217`).
      Test unit của parity-tests đọc bảng "Khác biệt so với Directus" xanh.
- [X] T036 [P] [US6] `parity/normalizers.ts`: thêm `password_policies` và `password_history` vào regex `BACKOFFICE_TABLE`
      (dòng 117) và hai regex SDL (dòng 284, 287); test của normalizer xanh.
- [X] T037 [US6] Profile `bootstrap`: `parity/bootstrap/cli.test.ts` thêm `bo_password_policy` vào danh sách field `bo_*`
      (dòng 204; kiểm danh sách là theo tên field hay theo cặp collection và field); `parity/bootstrap/cross.test.ts`
      thêm kiểm `hasTable` cho hai bảng (dòng 273–278; version đã thêm ở T009); xem `parity/bootstrap/dump.ts` có phải bỏ dòng field hệ thống mới của
      T010 không. `pnpm nx run parity-tests:bootstrap` xanh.
- [X] T038 [P] [US6] Web, để không lệch giữa các lượt: `web/stores/collections.ts` (`COLLECTIONS_DENY_LIST`) và
      `web/modules/settings/routes/data-model/CollectionsRoute.vue` (dòng 90, 98) thêm hai bảng; test có sẵn của hai
      file thêm ca. `pnpm nx run web:test:unit -- collections CollectionsRoute` xanh.
- [X] T039 [P] [US6] `tests/parity/README.md`: thêm `auth/password-policies` và D-218..D-218.5.
- [ ] T040 [US6] Chạy bộ `full` trên Postgres (hoặc ít nhất các file GraphQL, `/collections`, `/fields`, schema
      snapshot, OAS, `/users`, `/settings`, `/policies` của `parity/suite.ts`) và profile `sync` của 032 (chưa có loại
      dòng mới: hai cột `bo_*` đi theo dòng, không được báo lỗi). Tất cả xanh nguyên. Nếu có suite đỏ vì bảng, cột hay
      field hệ thống mới mà normalizer hiện có không bỏ được: **dừng**, ghi vào `cl/research.md` và hỏi chủ dự án trước
      khi thêm normalizer hay mã D.
- [ ] T041 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web,system-data,types,validation`;
      `pnpm nx run api:test`; `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/password-policies
      auth/temporary-password auth/login auth/passkey`; bộ `reduced` trên MySQL và SQLite; MSSQL, Oracle, CockroachDB,
      MariaDB không đo (SC-012, plan II); `pnpm nx run parity-tests:bootstrap`; `pnpm nx run api:build`; ghi kết quả các
      điểm [Inference] #1, #2, #3, #4, #5, #11, #12, #13, #14 vào `cl/research.md` (mục "Kết quả lượt 1"); cập nhật
      `cl/spec.md` Status; `git add` theo đường dẫn (không hai `project.json`); commit `feat(api): password policies,
      history and expiry (spec 035, wave 1)` với trailer Co-Authored-By; push khi `main` rảnh; theo dõi CI (`quality`,
      `parity` Postgres/MySQL/SQLite, `bootstrap`, `deploy`) xanh, sửa đỏ; chạy scenario `auth` của `benchmark.yml` như
      029 và so với lần chạy gần nhất trên `main` (p95 hay throughput tệ hơn 10 % thì dừng và báo chủ dự án, research
      R14); `graphify update .`.

**Kết quả lượt 1 (2026-12-02)**: T002 dừng và hỏi (cách field hệ thống làm schema hai app khác nhau), chủ dự án chốt A2
(ẩn cột hash ở `ItemsService`); T010 không có file field hệ thống; T024 bỏ ca flow (thao tác flow không qua `UsersService`,
như Directus); T022, T023, T027 viết thành test đầu-cuối `controllers/backoffice-password-policies.controller.test.ts`
(qua route `/users`), không thêm vào `users.service.test.ts`; T028 nằm trong `services/backoffice-password-policies.service.test.ts`.
T040 (bộ `full` và profile `sync`) chạy ở CI, không chạy local.

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh. Form Settings và form access policy của cả hai app hiện ô uuid
`bo_password_policy` ở cuối form (chưa có ô chọn); gán bằng API có hiệu lực.

---

## Phase 9: Đồng bộ môi trường 032 (US1, US6; FR-055, FR-056) + docs API (lượt 2)

**Goal**: password policy là loại dòng `password_policy` của nhóm `access`; access policy và Settings phụ thuộc nó; lịch
sử không bao giờ vào state (research R8).

**Independent Test**: `pnpm nx run api:test -- sync` xanh; profile `sync` của parity xanh.

### Tests (MANDATORY) ⚠️

- [X] T042 [P] [US1] Thêm vào `api/sync/groups.test.ts`, `api/sync/state.test.ts`, chạy đỏ: `password_policy` có trong
      danh sách loại dòng (nhóm `access`, bảng `backoffice_password_policies`, `key: ['id']`), đứng trước `policy` trong
      `WRITE_ORDER`; state có `access.password_policies`; bốn boolean ra `true`/`false` dù DB trả `1`/`0` (điểm
      [Inference] #8); state không có bất kỳ khóa hay dòng nào của `backoffice_password_history` (FR-056).
- [X] T043 [P] [US1] Thêm vào `api/sync/diff.test.ts`, chạy đỏ: dòng tạo/sửa/xóa của `password_policy`, nhãn là `name`;
      access policy có `bo_password_policy` phụ thuộc `access/password_policy:<id>` và bị chặn `sync_needs_row` khi đích
      chưa có mà không tick; key `bo_password_policy` của Settings cũng vậy (cần `targetRefs.passwordPolicies`); hai
      phía trùng `name` khác `id` → dòng không tick được, lý do `sync_duplicate_name`; hash của state đổi khi policy đổi.
- [X] T044 [P] [US1] Thêm vào `api/sync/apply.test.ts`, chạy đỏ: tạo password policy trước access policy trỏ tới nó;
      xóa password policy ở đích gỡ gán (service của T020); `min_age_days` đi theo dòng; ghi qua
      `BackofficePasswordPoliciesService` nên kiểm hợp lệ vẫn chạy.
- [X] T045 [US6] Thêm vào `parity/sync/diff.test.ts` và `parity/sync/apply.test.ts` (profile `sync`), chạy đỏ: tạo
      password policy ở nguồn và gán cho một access policy và Settings; diff có ba dòng với phụ thuộc đúng; apply với
      chỉ access policy được tick kéo theo password policy; apply xóa; phản hồi `state`, `diff`, `apply` không chứa hash
      hay tên bảng lịch sử.

### Implementation

- [X] T046 [US1] `api/sync/groups.ts`: loại dòng mới trong `TABLE_KINDS` và `WRITE_ORDER`, thêm trường tùy chọn
      `booleans` vào `TableKind`; `api/sync/state.ts`: ép kiểu `booleans` trong `readKind`, thêm
      `password_policies: await byKind('password_policy')`; `api/sync/types.ts`: `SyncState.access.password_policies`;
      `api/sync/source.ts`: Joi `stateSchema` và `filterState`. T042 xanh.
- [X] T047 [US1] `api/sync/diff.ts`: `tableState`, `labels`, `case 'policy'` trong `link()`, nhánh `bo_password_policy`
      trong `diffSettings`, kiểm trùng tên; `api/services/backoffice-sync.service.ts`: `targetRefs.passwordPolicies`
      (dòng 298–327). T043 xanh.
- [X] T048 [US1] `api/sync/apply.ts`: `services()` thêm `password_policy: new BackofficePasswordPoliciesService(...)`.
      T044 và T045 xanh.
- [X] T049 [P] [US1] `web/lang/overlay/en-US.ts`, `vi-VN.ts`: `sync_kind_password_policy` và `sync_duplicate_name` (bảng
      chuỗi của `cl/contracts/web.md`; lý do duyệt 2026-12-02); `web/lang/overlay.test.ts` xanh; test của trang đồng bộ thêm ca hiện nhãn loại
      dòng mới.
- [X] T050 [P] [US6] Tài liệu API trong app (033): `web/docs/api/supplement/backoffice.yaml` thêm
      `/backoffice/password-policies` (5 operation, chỉ admin) và `/backoffice/users/{id}/password-rules`; sửa mô tả hai
      operation của `/backoffice/users/me/password` (thêm `expired`, dùng được khi hết hạn);
      `web/docs/api/supplement/en.json` bản tiếng Anh; chạy `node apps/web/scripts/sync-docs-api.mjs` và `--missing`
      (không thiếu); commit file sinh ra; sửa số operation nếu test đếm (212 → 218). Không dùng chữ "Directus".
- [X] T051 Đóng lượt 2: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test -- sync`;
      `pnpm nx run web:test:unit -- docs sync overlay`; profile `sync` của parity (lệnh theo `tests/parity/README.md`);
      `pnpm nx run api:build`; ghi kết quả điểm [Inference] #8 vào `cl/research.md`; ghi chú "(035: ...)" ở
      `specs/032-environment-sync/spec.md` (nhóm Access có thêm password policy); commit `feat(api): password policies
      in environment sync (spec 035, wave 2)`; push khi `main` rảnh; CI xanh; `graphify update .`.

**Checkpoint lượt 2**: đồng bộ môi trường mang password policy; lịch sử không đi theo.

---

## Phase 10: Foundational web (lượt 3)

**Purpose**: đọc design-system còn thiếu, recipe, chuỗi, hàm kiểm và hai composable mà mọi phần web dùng.

**⚠️ CRITICAL**: T052 trước mọi component (Constitution Check XII của plan đang "có điều kiện").

- [X] T052 Ngay trước khi viết component: đọc bảng contrast của `design-system/docs/migration-guide.md`; đọc lại nguyên
      văn các recipe ở mục "Theo recipe có sẵn" và "Theo design-system" của `cl/contracts/web.md` (Shared form classes,
      Input "State icon", Table simple, Field label row, ValidationErrors notice, Modal, Card, Q-8, Q-26, Q-47, Q-51;
      `layout-patterns.md` §5, §8, §12); ghi vào `cl/plan.md` (Constitution Check XII) nếu đọc thêm phần nào. Nếu một
      recipe mâu thuẫn với `cl/contracts/web.md`, hoặc việc đọc làm đổi đề xuất Q-52 đã duyệt (lớp, icon, màu): dừng, hỏi
      chủ dự án kiêm design owner.
- [X] T053 `design-system/docs/component-specs.md`: thêm recipe Q-52 "Password rules checklist" (theo đề xuất đã duyệt
      2026-12-02: lớp "Hint" cho dòng chưa đạt và dòng "kiểm khi lưu", lớp "Success message" cho dòng đạt, icon
      `radio_button_unchecked` / `check_circle` / `schedule`, chữ `sr-only` cho trạng thái, `aria-describedby` từ ô mật
      khẩu, không live region, không cặp màu mới) và Q-53 "Password policies pages" (danh sách BoTable + trang item
      BoForm card, mục menu icon `password`, ô chọn trên Project và form access policy); sửa Q-51 (mô tả khi hết hạn,
      vị trí checklist). Kiểm từng cặp màu dùng có trong bảng contrast của `design-system/docs/migration-guide.md`.
- [X] T054 [P] `web/lang/overlay/en-US.ts`, `vi-VN.ts`: mọi chuỗi của bảng "Chuỗi" trong `cl/contracts/web.md` (trừ
      `sync_kind_password_policy`, `sync_duplicate_name` đã có ở T049); `web/lang/overlay.test.ts` xanh (hai bên đủ key, không trùng key gốc).
- [X] T055 [P] `web/test-utils/fetch.ts` (`KNOWN_REQUESTS`) và `e2e/helpers/allowed-paths.ts`: thêm `GET/POST
      /backoffice/password-policies`, `GET/PATCH/DELETE /backoffice/password-policies/:pk`, `GET
      /backoffice/users/:pk/password-rules`.
- [X] T056 [P] Viết `web/utils/password-rules.test.ts` đọc `tests/fixtures/password-rules/cases.json` của T004 (đường
      dẫn tương đối; nếu Vitest của web không cho đọc ngoài `apps/web` thì chép file vào `web/utils/__fixtures__/` kèm
      một test so nội dung với bản gốc) rồi viết `web/utils/password-rules.ts` (`checkPassword(password, rules)` cùng
      luật với `pp/check.ts`; regex không dựng được → trạng thái "kiểm khi lưu"). Xanh.
- [X] T057 [P] Viết `web/composables/use-password-policies.test.ts` rồi `use-password-policies.ts` theo mẫu
      `use-environment-sync.ts`: một lần mỗi API URL; 200 → `available` true và `items`; 403, 404, lỗi mạng → false;
      `refresh()`; `_reset` cho test. Xanh.
- [X] T058 [P] Viết `web/composables/use-password-rules.test.ts` rồi `use-password-rules.ts`: `apiFetch` thô tới
      `/backoffice/users/:pk/password-rules`; khác 200 → null; không gọi khi id rỗng hoặc `+`. Xanh.

---

## Phase 11: User Story 1 - Trang quản lý và hai ô chọn, phần web (Priority: P1, lượt 3)

**Goal**: Settings > Password Policies (danh sách, tạo, sửa, xóa); ô chọn mặc định ở Project; ô chọn sau Enforce TFA ở
form access policy (contracts/web.md).

**Independent Test**: unit và browser test của phase xanh; tay: quickstart mục 2 và 6.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T059 [P] [US1] Viết `web/modules/settings/routes/password-policies/PasswordPoliciesRoute.test.ts` và
      `PasswordPolicyItemRoute.test.ts`, chạy đỏ: danh sách (cột, sắp theo Name, `ValueNull` cho luật tắt), rỗng, lỗi
      tải; not-found khi `available` false; form có mười field theo thứ tự mockup (Min Age Days sau Expiry Days); `POST`
      khi tạo, `PATCH` khi sửa; lỗi `FAILED_VALIDATION` và `RECORD_NOT_UNIQUE` vào đúng ô; hộp thoại xóa liệt kê "Mặc
      định của hệ thống" và tên access policy đang gán, hoặc câu "chưa được gán"; sau xóa gọi `refresh()` và nạp lại
      settings store.
- [X] T060 [P] [US1] Viết `PasswordPoliciesRoute.browser.test.ts`, `PasswordPolicyItemRoute.browser.test.ts`, chạy đỏ:
      axe không vi phạm serious ở chế độ sáng và tối; thứ tự Tab theo thứ tự nhìn thấy; nhãn và lỗi nối với ô
      (`aria-describedby`, `aria-invalid`); hộp thoại giữ focus, Esc đóng, focus về nút mở.
- [X] T061 [P] [US1] Thêm vào `web/modules/settings/routes/project/ProjectRoute.test.ts` và
      `web/modules/settings/routes/policies/policies.test.ts`, chạy đỏ: field `bo_password_policy` đứng ngay sau
      `auth_password_policy` / `enforce_tfa`; interface `select-dropdown` với `choices` từ `items` và `allowNone`; giá
      trị trỏ tới policy không còn hiện trống; field bị bỏ khi `available` false (điểm [Inference] #6).

### Implementation for User Story 1

- [X] T062 [US1] Viết `web/modules/settings/routes/password-policies/PasswordPoliciesRoute.vue` và
      `PasswordPolicyItemRoute.vue` (recipe Q-53; field tự khai như `PresetItemRoute.vue:332`); route
      `settings-password-policies` và `…-item` trong `web/modules/settings.ts`; mục menu trong
      `web/modules/settings/components/SettingsNavigation.vue` sau Access Policies, chỉ khi `available`. T059, T060 xanh.
- [X] T063 [US1] Viết helper `withPasswordPolicyField(fields, after, choices, available)` trong
      `web/modules/settings/routes/password-policies/field.ts` (bản sao field với `system: true`, `group` và `sort` + 0.5
      của field mốc, như `UserItemRoute.vue:169`); dùng trong computed `fields` của `ProjectRoute.vue` và truyền prop
      `fields` cho `BoForm` của `PolicyItemRoute.vue` (comment `Backoffice (spec 035, D-218.3)`). T061 xanh. **Nếu**
      `select-dropdown` không nhận `choices` ghi đè trên field có sẵn: dừng, hỏi chủ dự án trước khi đổi cách.

**Checkpoint**: admin tạo policy theo mockup và gán ở hai chỗ trong app.

---

## Phase 12: User Story 2 - Checklist và lỗi theo luật, phần web (Priority: P1, lượt 3)

**Goal**: checklist tick khi gõ ở trang user và `/change-password`; lỗi theo luật hiện ở mọi trang đặt mật khẩu.

**Independent Test**: unit và browser test của phase xanh; tay: quickstart mục 3.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T064 [P] [US2] Viết `web/components/PasswordRules.test.ts` và `.browser.test.ts`, chạy đỏ: `rules` null không vẽ
      gì; từng dòng hiện theo luật; tick khi gõ; ô rỗng thì mọi dòng "chưa đạt" không màu lỗi; lịch sử "kiểm khi lưu";
      hết hạn và Min Age là dòng thông tin; chữ `sr-only` cho trạng thái; `id` để `aria-describedby` trỏ tới; axe sáng và
      tối.
- [X] T065 [P] [US2] Thêm vào `web/interfaces/input-hash/input-hash.test.ts`, chạy đỏ: checklist chỉ vẽ khi
      `collection === 'directus_users'`, `field === 'password'` và `primaryKey` là user có sẵn; luật được đọc ở lần focus
      đầu (không request lúc mount); ô có `aria-describedby` tới checklist; field hash khác và trang tạo user không đổi
      (điểm [Inference] #7).
- [X] T066 [P] [US2] Thêm vào test của `web/components/form/FormField.vue` và `web/components/form/composables/use-validation-error-details.ts`, chạy
      đỏ: lỗi `type` bắt đầu bằng `password_` dịch bằng chuỗi `password_rule_*` với `{valid}`; `type: regex` như cũ.
- [X] T067 [P] [US2] Thêm vào `web/routes/ChangePasswordRoute.test.ts` và test của `reset-password/ResetForm.vue`,
      `AcceptInviteRoute.vue`, chạy đỏ: `passwordRuleErrors(error)` trả một chuỗi cho mỗi lỗi theo luật; notice hiện
      danh sách; không có lỗi theo luật thì như cũ; trang đổi mật khẩu có checklist giữa hai ô, luật đọc lúc mount.

### Implementation for User Story 2

- [X] T068 [US2] Viết `web/components/PasswordRules.vue` (recipe Q-52). T064 xanh.
- [X] T069 [US2] `web/interfaces/input-hash/InputHash.vue`: vẽ `PasswordRules` dưới `InputField` theo điều kiện của
      T065, dùng `usePasswordRules` (comment `Backoffice (spec 035, FR-040)`). T065 xanh.
- [X] T070 [US2] Viết `web/utils/password-rule-errors.ts` (`passwordRuleText(extensions)`, `passwordRuleErrors(error)`);
      dùng trong `web/components/form/FormField.vue`, `web/components/form/composables/use-validation-error-details.ts`, `web/routes/ChangePasswordRoute.vue`,
      `web/routes/reset-password/ResetForm.vue`, `web/routes/AcceptInviteRoute.vue`; `ChangePasswordRoute.vue` thêm
      `PasswordRules` giữa hai `BoInput`. T066, T067 xanh.

**Checkpoint**: người dùng thấy luật trước khi gửi và thấy đúng luật vi phạm sau khi gửi.

---

## Phase 13: User Story 4 - Hết hạn, phần web (Priority: P2, lượt 3)

**Goal**: user quá hạn thấy trang đổi mật khẩu với lời giải thích hết hạn.

**Independent Test**: unit `stores/user`, `ChangePasswordRoute` xanh; tay: quickstart mục 4.

- [X] T071 [P] [US4] Thêm vào `web/stores/user.test.ts` và `web/routes/ChangePasswordRoute.test.ts`, chạy đỏ:
      `passwordExpired` đọc từ `expired` của GET, mọi câu trả lời khác 200 → false, `dehydrate` về false; mô tả là
      `change_password_expired_description` khi `passwordExpired`, ngược lại chuỗi của 034; sau 204 cả hai ref về false;
      `web/router/guard.test.ts` xanh nguyên (guard không đổi).
- [X] T072 [US4] `web/stores/user.ts` (ref `passwordExpired`, đọc trong `readPasswordChangeRequired`) và
      `web/routes/ChangePasswordRoute.vue` (mô tả theo `passwordExpired`). T071 xanh.

---

## Phase 14: E2E ba cấu hình (US1 đến US5; lượt 3)

**Goal**: luồng thật trong trình duyệt ở `proxy-api`, `proxy-directus`, `cors` (contracts/tests.md, research R10).

- [X] T073 Đọc `e2e/helpers/` (`api.ts`, `fixtures.ts`, `config.ts`): xác nhận harness E2E có hay không có đường sửa DB
      (điểm [Inference] #10); thêm vào `e2e/helpers/api.ts` các hàm `createPasswordPolicy`, `deletePasswordPolicy`,
      `assignPasswordPolicy(policyId, passwordPolicyId)`; ghi kết quả vào `cl/research.md`.
- [X] T074 [US1] Viết `e2e/settings-password-policies.spec.ts`: `proxy-api`: tạo policy theo mockup; tên trùng, History
      11, Min Age không nhỏ hơn Expiry báo lỗi dưới đúng ô; sửa; chọn làm mặc định ở Project; gán ở form access policy
      (ô đứng sau Enforce TFA); xóa policy đang dùng (hộp thoại nêu nơi dùng, hai ô về trống); axe; `proxy-directus`:
      không mục menu, trang not-found, không ô chọn; `cors`: luồng chính. Dọn dữ liệu ở `afterAll`.
- [X] T075 [US2] Viết `e2e/users-password-policy.spec.ts`: `proxy-api`: user test thuộc role có password policy; trang
      user: focus ô Password thì checklist hiện, tick dần khi gõ; Save mật khẩu yếu → lỗi dưới ô; đạt → lưu; dùng lại →
      lỗi lịch sử; user có cờ của 034 thấy checklist ở `/change-password`; hết hạn bằng `page.route` trả
      `{ change_required: true, expired: true }` → trang đổi với lời giải thích hết hạn (hết hạn thật đo ở parity #7);
      axe (tắt transition trước khi quét); `proxy-directus`: không checklist, không chuyển trang; `cors`: luồng chính.
      Locator boolean "Enabled" giới hạn trong `[data-field]` (bài học 034).
- [ ] T076 Chạy các spec có sẵn chạm cùng màn hình ở ba cấu hình: `settings-project`, `settings-roles-policies`,
      `settings-permissions-bo`, `users-temporary-password`, `users-*`, `password-invite`, `settings-sync`, spec perf
      của Settings (thêm request của `usePasswordPolicies` vào danh sách) và spec Data Model; xanh nguyên. Kiểm Directus
      app (bắt buộc; dùng suite cross-use ở `proxy-api` nếu có, không thì kiểm tay theo quickstart mục 7): hai field uuid
      ở cuối form Settings và form access policy, nhãn theo en-US/vi-VN, Data Model không ghi "Database Only", không lỗi
      (FR-049, điểm [Inference] #9); ghi kết quả vào `cl/research.md`.

---

## Phase 15: Polish & Cross-Cutting (lượt 3)

- [X] T077 [P] Hướng dẫn trong app (033): mục "Password policy" trong `web/docs/content/guides/users.md` và
      `web/docs/content/en/guides/users.md` (tạo policy, gán, checklist, lịch sử và tuổi tối thiểu, hết hạn, giới hạn:
      gọi thẳng API không bị chặn khi hết hạn); `web/docs/content.test.ts` và `check-brand` xanh; không ảnh mới.
- [X] T078 [P] Ghi chú "(035: ...)" ở `specs/015-files-users-modules/spec.md` (ô Password có checklist),
      `specs/016-settings-module/spec.md` (trang Password Policies, ô chọn ở Project và access policy),
      `specs/034-temporary-password/spec.md` (route của 034 tính thêm hết hạn; trang đổi có checklist);
      `CLAUDE.md`: sửa dòng 035 của Active Technologies thành "implemented" và thêm mục Recent Changes với bài học.
- [ ] T079 Chạy handoff checklist `design-system/qa/handoff-checklist.md` cho các màn hình mới và ghi kết quả vào
      `cl/spec.md` (mục "Handoff checklist"); kiểm tay `cl/quickstart.md` mục 1 đến 7 (SC-001: tạo và gán dưới 2 phút).
- [ ] T080 Đóng spec: `cl/spec.md` Status thành `Implemented …` kèm commit và kết quả; `cl/research.md` ghi kết quả
      mọi điểm [Inference] còn lại (#6, #7, #9, #10); `SPECKIT-GUIDE.md` cập nhật trạng thái mục 035;
      `tests/parity/README.md` nếu còn thiếu.
- [ ] T081 Đóng lượt 3: `pnpm nx run-many -t lint,typecheck -p web,web-e2e`; `pnpm nx run web:test:unit`; `pnpm nx run
      web:test:browser` cho các file mới; E2E ba cấu hình cho hai spec mới và các spec của T076; `pnpm nx run
      web:build`; commit `feat(web): password policies pages, rule checklist and expiry (spec 035, wave 3)`; push khi
      `main` rảnh; CI (`quality`, `e2e-web` ba cấu hình) xanh, sửa đỏ; `graphify update .`.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 (T002 trước T010; T003 → T008 → T009; T008 trước khi chạy T005, T006, T007; T011 → T012; T004 →
  T012 → T016; T005 → T013; T006 → T014; T007 → T015) →
  Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8 (đóng lượt 1).
- Lượt 2 (Phase 9) bắt đầu sau khi CI của lượt 1 xanh; cần service của T020.
- Lượt 3 bắt đầu sau khi CI của lượt 2 xanh: Phase 10 → Phase 11, 12, 13 (độc lập với nhau sau Phase 10) → Phase 14 →
  Phase 15.

### User story

- US1 (quản lý, gán): API cần Phase 2; web (Phase 11) cần API của Phase 3 trên `main`.
- US2 (kiểm khi đặt): cần Phase 2 và một policy tạo được (Phase 3) để test parity; web (Phase 12) cần route của T026.
- US3 (lịch sử, tuổi tối thiểu): cần Phase 4 (cùng ba chỗ gọi trong `UsersService`).
- US4 (hết hạn): cần `history.ts` và `status.ts`; web (Phase 13) không cần Phase 11, 12.
- US5 (đổi bên ngoài, không áp dụng): test trên code của US3, US4.
- US6 (song song với Directus): cần mọi phase API của lượt 1.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `parity/auth/password-policies.test.ts` do T019, T024, T029, T032, T034 cùng sửa: làm tuần tự.
- `api/services/users.service.ts` và test của nó do T022, T025, T027, T030 cùng sửa: làm tuần tự.
- `pp/check.ts` do T012, T016 cùng sửa; `web/routes/ChangePasswordRoute.vue` do T070, T072 cùng sửa: làm tuần tự.

## Parallel Example

```text
# Lượt 1, Phase 2, sau T002:
T003 (test migration)  ||  T004 (bảng ca + test check)  ||  T005 (test rules)  ||  T006 (test history)  ||  T007 (test status)
T011 (kiểu ở libs)     ||  T012 (check.ts)              ||  T013 (rules.ts)    ||  T014 (history.ts)

# Lượt 1, Phase 8:
T035 (accepted-differences)  ||  T036 (normalizer)  ||  T038 (deny list web)  ||  T039 (README)

# Lượt 2, test của sync:
T042 (groups, state)  ||  T043 (diff)  ||  T044 (apply)

# Lượt 3, Phase 10 sau T052, T053:
T054 (chuỗi)  ||  T055 (danh sách request)  ||  T056 (hàm kiểm)  ||  T057, T058 (composable)
```

## Implementation Strategy

### MVP (lượt 1, Phase 1 đến 4)

Sau Phase 4, admin tạo và gán password policy bằng API và mọi mật khẩu đặt qua Backoffice đã bị kiểm theo luật của user
được đặt. Đây là phần có giá trị bảo mật ngay cả khi chưa có giao diện: ô uuid ở cuối form Settings và form access
policy đã gán được.

### Tăng dần

Phase 5 thêm lịch sử, tuổi tối thiểu và dấu che; Phase 6, 7 thêm hết hạn và ghi nhận đổi bên ngoài; lượt 2 đưa password
policy vào đồng bộ môi trường; lượt 3 là giao diện: trang quản lý, ô chọn, checklist, lời giải thích hết hạn.

## Notes

- 81 task: Setup 1 (T001), Foundational API 15 (T002–T016), US1 18 (API 5, sync 7 gồm T042–T044 và T046–T049, web 5,
  E2E 1), US2 13 (API 5, web 7, E2E 1), US3 4, US4 5 (API 3, web 2), US5 1, US6 8 (T035–T040, T045, T050), Foundational
  web 7 (T052–T058), E2E chung 2 (T073, T076), Polish 4 (T077–T080), đóng lượt 3 (T041, T051, T081). 37 task đánh dấu
  [P].
- 14 điểm [Inference] của research và task kiểm: #1 T022; #2 T024; #3 T027; #4 T032; #5 T017; #6 T061; #7 T065; #8
  T042; #9 T076; #10 T073; #11 T029; #12 T002, T028; #13 T027; #14 T022. Kết quả ghi vào `cl/research.md` ở T041,
  T051, T080.
- Bốn điểm dừng để hỏi chủ dự án đã ghi trong task: T002 (không gắn được dấu che), T040 (suite có sẵn đỏ vì bảng, cột
  hay field hệ thống mới), T052 (recipe có sẵn mâu thuẫn với contracts/web.md), T063 (`select-dropdown` không nhận
  `choices` ghi đè).
- FR-022 có ca ở T031 (hash sửa thẳng được ghi nhận), FR-036 có ca ở T022. Không task riêng cho: SC-001 (kiểm tay ở
  T079), bốn vendor không đo ở SC-012.
- Mốc của Min Age Days theo research R14 (sửa khi analyze): ca kiểm ở T007, T016, T027, T029. Giới hạn 11 chưa được
  chủ dự án hỏi riêng.
- Hết hạn thật (lùi mốc trong DB) đo ở parity (T032, T034); E2E chỉ đo phần app bằng câu trả lời giả (T075).
- Sửa khi `/speckit.analyze` 2026-12-02 (39 phát hiện, chủ dự án: sửa tất cả): T004–T007, T012, T014, T016 (kiểm chỉ đọc,
  mốc Min Age, user local, regex gộp, log), T019 (FR-009), T022 (FR-019, FR-020, FR-036), T024 (ba đường của D-218.1),
  T027, T029 (Min Age theo R14, ngưỡng SC-010), T030 (ghi sau khi lưu), T031 (passkey, FR-022), T037 (bỏ sửa trùng với
  T009), T041 (benchmark, "wave"), T049, T051, T081 ("wave"), T052 (đọc lại trước khi viết), T066, T070 (đường dẫn),
  T076 (FR-049 bắt buộc), thứ tự phụ thuộc. Số task không đổi.
