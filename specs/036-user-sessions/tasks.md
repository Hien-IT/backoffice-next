---

description: "Danh sách task cho feature 036: quản lý phiên đăng nhập (xem và thu hồi phiên)"
---

# Tasks: Quản lý phiên đăng nhập (xem và thu hồi phiên)

**Input**: Tài liệu thiết kế trong `/specs/036-user-sessions/`
**Prerequisites**: `plan.md`, `spec.md` (D-220, D-220.1, recipe Q-54 và bảy điểm của plan duyệt 2026-12-05). Dùng thêm
`research.md` (R1–R11), `data-model.md`, `contracts/` (`api.md`, `web.md`, `tests.md`), `quickstart.md`.

**Điều kiện bắt đầu**: spec, plan, tasks của 036 đã commit lên `main` (T001). Làm trên `main`, không branch; script
`.specify` cần `SPECIFY_FEATURE=036-user-sessions`. Checkout dùng chung với các phiên khác: `git add` theo đường dẫn,
không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json`; chỉ push khi `main` không có run CI đang chạy (push hủy run cũ). Không sửa file dưới
`directus/`. Máy local: chạy test từng file, `--maxWorkers=1`; không dừng container của phiên khác; với `-- <file>` thì
`parity-tests:parity` cần `TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: sáu route dưới `/backoffice/users/me/sessions` và `/backoffice/users/:pk/sessions` (D-220, `doc`, test
  từng app bằng `appRequest`). Endpoint có sẵn bị chạm ở phần ghi DB, không đổi câu trả lời: `POST /auth/login`,
  `POST /auth/refresh`, passkey login (`parity()` phải giống nhau). Đối chiếu: `parity/auth/sessions.test.ts`; blackbox
  và parity hiện có không đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (research R11): **Lượt 1 (API)** = Phase 1, 2, 3
(US1 API), 4 (US2 API), 5 (US3 API), 6 (US4), 7 (US5 + đóng lượt); **Lượt 2 (Web)** = Phase 8 (US1 web), 9 (US2 web),
10 (US3 web), 11 (E2E), 12 (Polish + đóng lượt). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test,
build, parity/E2E liên quan xanh, commit, push khi `main` rảnh, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `mig/` = `apps/api/src/database/backoffice-migrations/`; `web/` =
  `apps/web/src/`; `e2e/` = `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` = `specs/036-user-sessions/`.
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 036, D-220): ...`.
- Số ca "#n" là số ca trong `cl/contracts/tests.md`, mục Parity.

---

## Phase 1: Setup (lượt 1)

**Purpose**: bảo đảm tài liệu của 036 đã ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short`: ngoài hai `project.json` của phiên khác chỉ có `CLAUDE.md`, `SPECKIT-GUIDE.md`,
      `specs/036-user-sessions/` chưa commit; `git add CLAUDE.md SPECKIT-GUIDE.md specs/036-user-sessions`; commit
      `docs(036): spec, plan and tasks for user sessions` với trailer Co-Authored-By; push khi `main` không có run CI
      đang chạy. Nếu đã commit thì bỏ qua.

---

## Phase 2: Foundational (migration `20261205A` và ba chỗ ghi dòng phiên)

**Purpose**: hai cột `bo_date_created`, `bo_last_used` và giá trị của chúng; mọi user story đọc chúng.

**⚠️ CRITICAL**: xong phase này mới làm các story.

### Tests (MANDATORY) ⚠️

- [X] T002 [P] Viết `mig/20261205A-add-session-dates.test.ts` theo mẫu
      `mig/20261101A-create-backoffice-passkeys.test.ts` (phần cột `bo_passkey`), chạy đỏ: (1) DB có `directus_sessions`
      và `directus_fields` chưa có cột → sau `up` có hai cột `bo_date_created`, `bo_last_used` cho phép rỗng và đúng hai
      dòng `directus_fields` với `collection: directus_sessions`, `interface: datetime`, `readonly` bật, `hidden` bật,
      `width: half`, `special` rỗng, `translations` là chuỗi JSON có en-US "Signed In" / vi-VN "Đăng nhập lúc" và en-US
      "Last Used" / vi-VN "Dùng lần cuối" (data-model.md); (2) chạy `up` lần hai không lỗi, vẫn hai dòng; (3) một cột đã
      có sẵn (tiến trình khác vừa thêm) được giữ, cột còn lại và hai dòng field vẫn được thêm; (4) có sẵn dòng field
      trùng → còn dòng id nhỏ nhất của mỗi field; (5) dòng phiên có sẵn đọc ra hai giá trị `null`; (6) `version ===
      '20261205A'`, `name` là chuỗi không rỗng.
- [X] T003 [P] Thêm ca vào `api/services/authentication.service.test.ts` (không sửa ca cũ), chạy đỏ: (1) đăng nhập:
      insert vào `directus_sessions` có `bo_date_created` và `bo_last_used` là cùng một `Date`; (2) gia hạn kiểu refresh
      token (update tại chỗ): update có `bo_last_used`, không có `bo_date_created`; (3) gia hạn kiểu cookie
      (`updateStatefulSession`): dòng mới có `bo_date_created` của dòng cũ và `bo_last_used` mới; (4) dòng cũ có
      `bo_date_created` rỗng → dòng mới cũng `null`; (5) nhánh "đã gia hạn rồi" không ghi hai cột; (6) ca passkey của
      029 (dòng mới giữ `bo_passkey`) xanh nguyên.

### Implementation

- [X] T004 Viết `mig/20261205A-add-session-dates.ts` (research R1, data-model.md): header `// Backoffice (spec 036,
      D-220): ...`; `export const version = '20261205A'`, `name = 'Add Session Dates'`; `up(knex)`: với từng cột,
      `hasColumn('directus_sessions', <cột>)` → nếu chưa có thì `alterTable` thêm `table.timestamp(<cột>).nullable()`
      trong try/catch, catch chỉ nuốt lỗi khi `hasColumn` đã thành true (race không khóa, như `20261101A`); chèn dòng
      `directus_fields` của từng cột khi chưa có (giá trị ở T002, `translations` là `JSON.stringify([...])`); xóa dòng
      trùng giữ id nhỏ nhất. Không `down`. T002 xanh.
- [X] T005 Đăng ký migration: `mig/index.ts` thêm `import * as addSessionDates from './20261205A-add-session-dates.js'`
      và phần tử cuối của `BACKOFFICE_MIGRATIONS`. Chạy `grep -rln "20261202A" apps/api/src tests/parity deploy` và
      thêm `20261205A` vào mọi danh sách version tìm được (đã biết 2026-12-05: `api/database/validate-migrations.test.ts`,
      `mig/20261101A-create-backoffice-passkeys.test.ts`, `mig/20261103A-create-backoffice-indexes.test.ts`,
      `mig/20261202A-create-password-policies.test.ts`, `api/test-utils/password-policy-db.ts`,
      `api/controllers/backoffice-password-policies.controller.test.ts`,
      `api/controllers/backoffice-users-password.controller.test.ts`, `parity/bootstrap/cross.test.ts`,
      `parity/bootstrap/cli.test.ts`, `parity/deploy/backoffice-migrations.test.ts`; file nào chỉ nhắc version trong
      import hay tên thì không sửa). `pnpm nx run api:test -- backoffice-migrations validate-migrations` xanh.
- [X] T006 Sửa `api/services/authentication.service.ts` (research R2), mỗi chỗ một comment `// Backoffice (spec 036,
      D-220): ...`: (1) insert của `finishLogin` (quanh `:339`): thêm `bo_date_created: now`, `bo_last_used: now` với
      một `Date` dùng chung; (2) câu select của `refresh` (quanh `:393`): thêm `session_bo_date_created:
      's.bo_date_created'` cạnh `session_bo_passkey`; (3) update của gia hạn kiểu refresh token (quanh `:483`): thêm
      `bo_last_used: new Date()`; (4) insert của `updateStatefulSession` (quanh `:590`): thêm `bo_date_created:
      sessionRecord['session_bo_date_created'] ?? null`, `bo_last_used: new Date()`. Không sửa nhánh "đã gia hạn rồi"
      (`:551`), `logout`, `shares.service.ts`, `verify-session-jwt.ts`. T003 xanh; `pnpm nx run api:test --
      authentication.service passkey.service` xanh nguyên.

**Checkpoint**: `node apps/api/cli.js bootstrap` trên DB local thêm hai cột và hai dòng field, chạy lại không đổi gì;
đăng nhập ở Backoffice ghi hai thời điểm.

---

## Phase 3: User Story 1 - User xem các phiên đăng nhập của mình, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: `GET /backoffice/users/me/sessions` trả các phiên còn hạn của người gọi, không kèm token, đúng một dòng
`current` (contracts/api.md, research R3, R4, R6).

**Independent Test**: `pnpm nx run api:test -- auth/sessions backoffice-sessions` xanh; ca parity #1 (phần `GET`), #2,
#3, #6 xanh.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T007 [P] [US1] Viết `api/auth/sessions/sessions.test.ts` (cách dựng DB theo `api/auth/password-policy/history.test.ts`),
      chạy đỏ, phần đọc: (1) `sessionId(token)` là sha256 hex 64 ký tự của token, hai token cho hai mã; (2)
      `listSessions` chỉ trả dòng của user đó, bỏ dòng hết hạn, dòng có `share`, dòng có `next_token`; (3) `current`:
      dòng cuối (không còn `next_token`) của chuỗi bắt đầu từ `session`: `session` là dòng cuối → chính nó; `session`
      là dòng cũ của một hay hai lần gia hạn liền nhau (chuỗi A → B và A → B → C) → B hoặc C; không `session` → mọi dòng `current: false`; (4) thứ tự: `current` đầu, rồi
      `expires` giảm dần; (5) mỗi phần tử chỉ có `id`, `ip`, `user_agent`, `origin`, `expires`, `date_created`,
      `last_used`, `passkey`, `current`; không `token`, `next_token`, `user`; (6) chuẩn hóa thời điểm ra chuỗi ISO từ
      `Date`, số mili giây, chuỗi số, chuỗi ngày, và `null` giữ `null` (SQLite trả số, xem
      `api/auth/password-policy/history.ts:43`); (7) `passkey` là boolean với `true`, `1`, `0`, `null`.
- [X] T008 [P] [US1] Viết `api/controllers/backoffice-sessions.controller.test.ts` (supertest, theo mẫu
      `api/controllers/backoffice-passkeys.controller.test.ts`), chạy đỏ, phần `GET /backoffice/users/me/sessions`:
      không user → 401 `INVALID_CREDENTIALS`; người gọi là phiên share (có `share`, không `user`) → 401; user → 200 `{
      data: [...] }`; `res.locals.cache === false`; chuỗi JSON của body không chứa token của dòng nào.
- [X] T009 [US1] Viết `parity/auth/sessions.test.ts` (cấu trúc và helper theo `parity/auth/passkey.test.ts` và
      `parity/auth/temporary-password.test.ts`; đọc và chờ thay đổi của `directus_sessions` bằng DB của host, không qua
      API có cache) với các ca: #1 Directus trả 404 cho cả sáu route; #2 user đăng nhập hai lần ở Backoffice (chế độ
      `session` và `json`) → hai dòng, đúng một `current`, body không chứa token nào; đọc danh sách bằng phiên này
      rồi ngay sau đó bằng phiên kia (môi trường parity bật `CACHE_ENABLED`): mỗi bên thấy `current` ở đúng dòng của
      mình (FR-022, US4 kịch bản 8); #3 `date_created` có giá trị sau
      đăng nhập, sau `POST /auth/refresh` ở cả hai chế độ `date_created` không đổi, `last_used` không sớm hơn lần gia
      hạn, mã của phiên đổi; #6 phiên share không có trong danh sách của ai. Thêm `auth/sessions.test.ts` vào bộ rút
      gọn của `parity/suite.ts`. Chạy đỏ (Backoffice 404).

### Implementation for User Story 1

- [X] T010 [US1] Viết `api/auth/sessions/sessions.ts` (module thuần nhận `knex`, không provider; research R3, R4, R6):
      `sessionId(token)` bằng `createHash('sha256')` của `node:crypto`; `listSessions(knex, user, currentSession)` với
      điều kiện `user = ?`, `share IS NULL`, `expires >= now`, `next_token IS NULL`; token của phiên đang dùng =
      dòng cuối của chuỗi `next_token` bắt đầu từ `currentSession` (hàm nội bộ dùng chung với T015); hàm chuẩn hóa thời điểm. T007 xanh.
- [X] T011 [US1] Viết `api/controllers/backoffice-sessions.controller.ts` (khuôn
      `api/controllers/backoffice-passkeys.controller.ts`: `me()` ném `InvalidCredentialsError` khi không có user,
      `noCache` đặt `res.locals['cache'] = false`, `respond`) với `GET /backoffice/users/me/sessions`; đăng ký
      controller trong `api/app.module.ts`. T008 xanh; `TEST_DB=postgres pnpm nx run parity-tests:parity --
      auth/sessions` xanh cho #1 (phần `GET`), #2, #3, #6.

**Checkpoint**: user đọc được danh sách phiên của mình qua API; Directus 404.

---

## Phase 4: User Story 2 - User thu hồi phiên của mình, phần API (Priority: P1, lượt 1)

**Goal**: `DELETE /backoffice/users/me/sessions/:id` và `DELETE /backoffice/users/me/sessions` (contracts/api.md,
research R4, R5); không activity, không sự kiện.

**Independent Test**: unit `auth/sessions`, `backoffice-sessions` xanh; ca parity #4, #7 (mã ngẫu nhiên), #8, #9, #11,
#12, #13 xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T012 [US2] Thêm vào `api/auth/sessions/sessions.test.ts`, chạy đỏ: (1) `revokeSession` chỉ khớp mã của dòng
      không có `next_token`; xóa dòng đó và mọi dòng tới được nó qua `next_token` (chuỗi A → B và A → B → C: thu hồi
      mã của dòng cuối xóa cả chuỗi); không đụng dòng của user khác, dòng share; (2) mã lạ, mã của phiên thuộc user
      khác, mã của dòng đã hết hạn và mã của một dòng cũ còn trong grace period (danh sách đã cũ sau khi thiết bị kia
      gia hạn) → `ForbiddenError` (403), cùng một lỗi, không xóa gì; (3) mã của phiên đang dùng (cả khi `session` là
      một dòng cũ của chuỗi) → `InvalidPayloadError` (400), không xóa gì; (4) `revokeOtherSessions` giữ cả chuỗi của
      phiên đang dùng (dòng cuối và mọi dòng tới được nó) khi `session` là dòng cuối và khi `session` là dòng cũ, xóa
      mọi dòng khác của user có `share` rỗng; (5) không `session` → xóa mọi dòng của user (clarify câu 4); dòng share
      còn.
- [X] T013 [US2] Thêm vào `api/controllers/backoffice-sessions.controller.test.ts`, chạy đỏ: `DELETE
      /backoffice/users/me/sessions/:id` → 204, 400, 403 theo T012; `DELETE /backoffice/users/me/sessions` → 204; không
      user hoặc phiên share → 401; không lời gọi nào tới `ActivityService`, `emitter` hay `provider.logout` (spy); dòng
      log info của thu hồi không chứa token hay `next_token`.
- [X] T014 [US2] Thêm vào `parity/auth/sessions.test.ts`, chạy đỏ: #4 gia hạn liền nhau ở chế độ `session` trong
      `SESSION_REFRESH_GRACE_PERIOD`: (a) hai lần cùng cookie cũ (hai dòng), (b) gia hạn rồi gia hạn tiếp bằng cookie
      mới (ba dòng A → B → C) → danh sách vẫn một dòng cho phiên đó; thu hồi nó xóa mọi dòng của chuỗi (đếm trong DB
      của host) và cookie A, B, C đều nhận 401; thu hồi bằng mã đọc trước lần gia hạn → 403, phiên còn nguyên; gọi
      "mọi phiên khác" bằng cookie mới ngay sau một lần gia hạn → cookie cũ của chính phiên đó vẫn dùng được tới hết
      grace period; #7 phần mã ngẫu nhiên → 403; #8 thu hồi phiên đang dùng → 400; #9 người gọi bằng static
      token: không `current`, "mọi phiên khác" xóa hết phiên của user, static token còn dùng được; #11 số dòng
      `directus_activity` của user không tăng sau mỗi lần thu hồi; `parity()` #12 cookie của phiên chế độ `session` đã
      thu hồi nhận 401 ở cả hai app; `parity()` #13 refresh token của phiên chế độ `json` đã thu hồi nhận 401 ở cả hai
      app, access token đã phát còn dùng được ở cả hai app.

### Implementation for User Story 2

- [X] T015 [US2] `api/auth/sessions/sessions.ts`: thêm `revokeSession(knex, user, id, currentSession)` (đọc các dòng
      còn hạn của user có `share` rỗng; khớp `sessionId(token)` chỉ với dòng không có `next_token`; tập xóa = token T
      của dòng khớp cộng mọi dòng tới được T qua `next_token`, tìm lặp `next_token IN (tập)` tới khi không thêm;
      `whereIn('token', tập)`) và `revokeOtherSessions(knex, user, currentSession)` (giữ chuỗi của phiên đang dùng:
      dòng cuối của chuỗi từ `session` và mọi dòng tới được nó; xóa các dòng còn lại của user có `share` rỗng; không
      `session` → xóa mọi dòng của user có `share` rỗng). Một hàm nội bộ dùng chung cho `current`, thu hồi và "mọi
      phiên khác". Comment `shortcut:` cho race đã chấp nhận (một lần gia hạn chạy đúng lúc thu hồi có thể thêm dòng
      mới sau câu `DELETE`; research R4). T012 xanh.
- [X] T016 [US2] `api/controllers/backoffice-sessions.controller.ts`: hai route `DELETE` của `me` (204), một dòng log
      info cho mỗi lần thu hồi (id user, số dòng xóa; không token). T013 xanh; các ca parity của T014 xanh.

**Checkpoint**: user thu hồi được phiên khác của mình qua API; thiết bị kia nhận 401 ở request kế tiếp ở cả hai app.

---

## Phase 5: User Story 3 - Admin xem và thu hồi phiên của user khác, phần API (Priority: P2, lượt 1)

**Goal**: ba route `/backoffice/users/:pk/sessions` chỉ cho `admin_access` (contracts/api.md, research R5).

**Independent Test**: unit `backoffice-sessions` xanh; ca parity #7 (mã của user khác), #10 xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T017 [US3] Thêm vào `api/controllers/backoffice-sessions.controller.test.ts`, chạy đỏ: người gọi không có
      `admin_access` (kể cả khi có quyền đọc và sửa `directus_users`) → 403 ở cả ba route `:pk`; admin `GET` → 200, mọi
      phần tử `current: false`; user `:pk` không tồn tại → 403; `DELETE /:pk/sessions/:id` → 204, mã không thuộc user
      `:pk` → 403; `DELETE /:pk/sessions` → 204, phiên của admin còn, phiên share còn; `:pk` là chính người gọi → chạy
      luật `me` (có `current`, phiên đang dùng → 400, "mọi phiên" giữ phiên đang dùng; FR-020); route `me` không bị
      route `:pk` bắt (`me` không được coi là một `pk`).
- [X] T018 [US3] Thêm vào `parity/auth/sessions.test.ts`, chạy đỏ: #7 user A thu hồi bằng mã của phiên thuộc user B →
      403 giống mã ngẫu nhiên, phiên của B còn; #10 không admin gọi route `:pk` → 403, admin đọc, thu hồi một, thu hồi
      mọi phiên của user khác, phiên của admin còn; #11 cho lần thu hồi của admin (không dòng activity mới).

### Implementation for User Story 3

- [X] T019 [US3] `api/controllers/backoffice-sessions.controller.ts`: ba route `:pk` khai báo sau các route `me`;
      `admin()` ném `ForbiddenError` khi không có `admin_access`; kiểm user `:pk` có trong `directus_users`, không có
      → 403; `:pk === accountability.user` → gọi cùng hàm với route `me` tương ứng; ngược lại gọi `listSessions`,
      `revokeSession`, `revokeOtherSessions` với `currentSession` rỗng. T017, T018 xanh.

**Checkpoint**: admin cắt được phiên của user khác qua API; người khác nhận 403.

---

## Phase 6: User Story 4 - Trường hợp không áp dụng và an toàn (Priority: P2, lượt 1)

**Goal**: các giới hạn và điều cấm của spec có test; không code mới ngoài T010–T019.

**Independent Test**: các ca của phase này trong test controller và parity xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T020 [US4] Rà `cl/spec.md` US4 (mọi kịch bản) và FR nhóm "An toàn và phạm vi" đối chiếu với T007, T008, T012,
      T013, T017: kịch bản nào chưa có ca thì thêm vào `api/controllers/backoffice-sessions.controller.test.ts` hoặc
      `api/auth/sessions/sessions.test.ts` (đã biết cần có: public và phiên share bị từ chối ở cả sáu route; user LDAP
      và SSO có danh sách và thu hồi được như user local, không gọi nhà cung cấp; user `suspended` vẫn hiện phiên với
      admin; token không xuất hiện ở body, log, lỗi). Ghi trong `cl/contracts/tests.md` ca nào phủ kịch bản nào nếu
      thêm ca mới.
- [X] T021 [US4] Thêm vào `parity/auth/sessions.test.ts`: #6 phần "mọi phiên" không xóa phiên share (đăng nhập share
      theo `parity/auth/shares.test.ts`); đổi mật khẩu của user (luật có sẵn xóa phiên khác) rồi đọc danh sách: chỉ còn
      phiên đang dùng; `parity()` `GET /items/directus_sessions` cho cùng câu trả lời ở hai app khi hai cột có mặt
      (bảng phiên vẫn không đọc được qua `/items`).

**Checkpoint**: không đường nào làm lộ token hay cho người không có quyền đọc, xóa phiên của người khác.

---

## Phase 7: User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2) + đóng lượt 1

**Goal**: khác biệt ghi đủ; Directus chạy đúng trên DB có hai cột mới; bộ đối chiếu khớp.

**Independent Test**: `accepted-differences.test.ts` xanh; profile `bootstrap` xanh; suite auth/GraphQL/OAS/schema có
sẵn xanh nguyên.

- [X] T022 [P] [US5] `tests/parity/accepted-differences.ts`: thêm hai entry `kind: 'doc'`, `feature: '036'`: `D-220`
      (sáu route dưới `/backoffice/users/me/sessions` và `/backoffice/users/:pk/sessions` chỉ ở Backoffice, Directus
      404, kiểm từng app trong `src/auth/sessions.test.ts`), `D-220.1` (card Sessions chỉ ở app Backoffice; app gửi một
      `GET` khi mở trang user, Directus 404). Test đọc bảng "Khác biệt so với Directus" của `cl/spec.md` xanh (lệnh như
      T013 của 034: `pnpm nx run parity-tests:test -- accepted-differences` hoặc target unit của parity-tests).
- [X] T023 [US5] Thêm vào `parity/auth/sessions.test.ts`: #5 phiên đăng nhập ở Directus hiện trong danh sách của
      Backoffice với `date_created` và `last_used` là `null` và thu hồi được (cookie đó nhận 401 ở Directus); phiên
      chế độ `json` của Backoffice được Directus gia hạn (`POST /auth/refresh` ở Directus) → `date_created` còn,
      `last_used` không đổi; phiên chế độ `session` của Backoffice được Directus gia hạn → dòng mới có hai giá trị
      `null`; #14 chạy `parity/auth/login.test.ts`, `refresh.test.ts`, `logout.test.ts`, `login-db.test.ts`,
      `passkey.test.ts`, `shares.test.ts` xanh nguyên với hai cột có mặt. Kết quả khác dự đoán ([Inference] ở R2): dừng,
      ghi vào `cl/research.md`, sửa spec Edge Cases, hỏi chủ dự án nếu là khác biệt mới.
- [X] T024 [US5] Profile `bootstrap` (US5 kịch bản 6, 7): `parity/bootstrap/cli.test.ts` thêm `bo_date_created`,
      `bo_last_used` vào danh sách field `bo_*` (quanh `:206`, bài học 034); xem `parity/bootstrap/cross.test.ts` và
      `parity/bootstrap/dump.ts` xử lý dòng `directus_fields` của `bo_passkey` (029) thế nào và làm đúng như vậy cho
      hai dòng mới; `pnpm nx run parity-tests:bootstrap` xanh (migration chạy, chạy lại, dump hai DB khớp, Directus
      chạy trên DB của Backoffice).
- [X] T025 [P] [US5] `tests/parity/README.md`: thêm `auth/sessions` và D-220, D-220.1 vào danh sách suite và khác biệt;
      `deploy/README.md` mục "Migration riêng của Backoffice": thêm `20261205A` và cách gỡ tay (`cl/quickstart.md`).
- [X] T026 [US5] Chạy các suite đối chiếu có sẵn mà cột và dòng field mới lộ ra: `schema/overview`, `/fields`,
      `/collections`, GraphQL (`graphql/schema.test.ts`, `system.test.ts`), OAS, và profile `sync` của 032 (lệnh theo
      `tests/parity/README.md`); tất cả xanh nguyên, không thêm normalizer. Suite nào đỏ vì cột mới: dừng, ghi phát
      hiện vào `cl/research.md` và hỏi chủ dự án trước khi thêm normalizer hay mã D.
- [X] T027 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p api,parity-tests`; `pnpm nx run api:test`;
      `TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/sessions auth/login auth/refresh auth/logout
      auth/passkey auth/shares`; bộ `reduced` trên MySQL và SQLite (thời điểm đọc ra đúng chuỗi ISO, `passkey` đọc ra
      boolean); MSSQL, Oracle, CockroachDB, MariaDB không đo ở 036 (`nightly.yml` chỉ chạy tay khi chủ dự án yêu cầu);
      `pnpm nx run parity-tests:bootstrap`; `pnpm nx run api:build`; sau khi CI của commit lượt 1 xanh, chạy
      `gh workflow run benchmark.yml -f job=benchmark-auth` một lần và so p95, throughput của login và refresh với
      run `benchmark-auth` trước (`gh run list --workflow benchmark.yml`), tệ hơn Directus quá 10% thì dừng và hỏi chủ
      dự án (Nguyên tắc X, hiệu năng; analyze M4); ghi vào `cl/research.md` kết quả các điểm
      [Inference] và [Unverified] của lượt 1 (kiểu SQLite trả cho cột timestamp, Directus gia hạn phiên của Backoffice,
      access token JSON sau thu hồi); cập nhật `cl/spec.md` Status ("lượt 1 ... commit ..."); `git add` theo đường dẫn
      (không hai `project.json`); commit `feat(api): list and revoke user sessions (spec 036, lượt 1)` với trailer
      Co-Authored-By; push khi `main` rảnh và CI của commit trước xanh; theo dõi CI (`quality`, `parity`
      Postgres/MySQL/SQLite, `bootstrap`, `deploy`) xanh, sửa đỏ; `graphify update .`.

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh; app web chưa có card.

---

## Phase 8: User Story 1 - Card "Phiên đăng nhập" trên trang user, phần web (Priority: P1, lượt 2)

**Goal**: card hiện danh sách phiên của chính mình sau card Passkeys (contracts/web.md, recipe Q-54, research R7).

**Independent Test**: unit `user-agent`, `use-sessions`, `UserItemRoute` và browser `UserSessions` xanh; tay:
quickstart mục 1, 4.

**Điều kiện**: CI của lượt 1 xanh. Đọc trước `design-system/README.md`, `docs/component-specs.md` (Q-47, Chip, hộp
thoại), `docs/layout-patterns.md` §8, `qa/handoff-checklist.md`.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T028 [P] [US1] `web/test-utils/fetch.ts`: thêm sáu request mới vào `KNOWN_REQUESTS` (`GET`, `DELETE` của
      `/backoffice/users/me/sessions`, `DELETE` của `/backoffice/users/me/sessions/:id`, và ba request tương ứng dưới
      `/backoffice/users/:pk/sessions`), comment "Spec 036 (contracts/web.md, D-220)".
- [X] T029 [P] [US1] Viết `web/utils/user-agent.test.ts`, chạy đỏ: bảng ca chuỗi user agent thật của Chrome, Edge,
      Opera, Firefox, Safari trên Windows, macOS, Linux, Android, iOS; Edge và Opera không bị nhận là Chrome, Chrome
      không bị nhận là Safari, iOS không bị nhận là macOS, Android không bị nhận là Linux; chuỗi rỗng, `null`, `curl/8`
      và chuỗi lạ → `{ browser: null, os: null }`.
- [X] T030 [P] [US1] Viết `web/composables/use-sessions.test.ts` (mẫu `web/composables/use-passkeys.test.ts`), chạy đỏ,
      phần đọc: đường dẫn `/backoffice/users/me/sessions` khi `isCurrentUser`, `/backoffice/users/<id>/sessions` khi
      không; `available` là false trước lượt `GET` đầu, true sau 200, false sau 404 và không đặt `error`; lỗi khác đặt
      `error` và `available` true; `loading` bật trong lúc gọi.
- [X] T031 [US1] Viết `web/modules/users/components/UserSessions.browser.test.ts` (mẫu `UserPasskeys.browser.test.ts`),
      chạy đỏ, phần danh sách: card có `data-testid="user-sessions"`, tiêu đề và mô tả; bảng có `caption` sr-only và các
      cột Thiết bị, Đăng nhập lúc, Dùng lần cuối, Hết hạn; ô Thiết bị hai dòng ("<trình duyệt> · <hệ điều hành>" với
      `title` là chuỗi user agent, dòng dưới IP · origin); chip "Thiết bị này" và "Passkey"; giá trị rỗng ghi "Không
      rõ"; thời điểm tương đối với ngày đầy đủ ở `title`; dòng "Thiết bị này" không có nút; trạng thái đang tải; lỗi
      (BoNotice danger với nút thử lại gọi `load`); `GET` 404 → không render gì; nhiều phiên (20 dòng) hiện hết, không
      phân trang, bảng cuộn ngang trong khung của nó còn trang không cuộn ngang ở 768 px (Q-54); axe không vi phạm serious ở chế độ sáng và tối.
- [X] T032 [P] [US1] `web/modules/users/routes/UserItemRoute.test.ts`: thêm ca, chạy đỏ: `UserSessions` đứng ngay sau
      `UserPasskeys`, ngoài card form; không có ở trang tạo user (`isNew`).

### Implementation for User Story 1

- [X] T033 [P] [US1] Chuỗi mới: 18 key của bảng trong `cl/contracts/web.md` vào `web/lang/overlay/en-US.ts` và
      `vi-VN.ts`; trước khi thêm, tìm từng key trong file dịch gốc của app, key đã có cùng nghĩa thì dùng key có sẵn và
      ghi lại trong `cl/contracts/web.md`.
- [X] T034 [P] [US1] Viết `web/utils/user-agent.ts`: `describeUserAgent(ua)` theo thứ tự kiểm của `cl/contracts/web.md`,
      không dependency. T029 xanh.
- [X] T035 [US1] Viết `web/composables/use-sessions.ts` phần đọc (`sessions`, `loading`, `error`, `available`, `load`)
      theo interface của `cl/contracts/web.md`, gọi API qua client mà `web/composables/use-passkeys.ts` dùng. T030
      xanh.
- [X] T036 [US1] Viết `web/modules/users/components/UserSessions.vue` phần danh sách theo recipe Q-54 của
      `cl/contracts/web.md` (Card và BoTable của Q-47, `BoChip` cỡ `sm`, `formatDate(value, { type: 'timestamp',
      relative: true, suffix: true })`, BoIcon `devices`); props `userId`, `isCurrentUser`; chỉ gọi `load` khi
      `isCurrentUser` (nhánh admin ở T043); chỉ dùng token và class có trong `design-system/tokens/theme.css`. T031
      xanh.
- [X] T037 [US1] `web/modules/users/routes/UserItemRoute.vue`: đặt `<UserSessions>` ngay sau `<UserPasskeys>` (quanh
      `:476`–`:482`) với cùng điều kiện "user có sẵn". T032 xanh.

**Checkpoint**: user mở trang của mình thấy các phiên, dòng đang dùng có nhãn "Thiết bị này".

---

## Phase 9: User Story 2 - Thu hồi phiên trong card, phần web (Priority: P1, lượt 2)

**Goal**: nút đăng xuất từng phiên và "Đăng xuất mọi phiên khác" với hộp thoại xác nhận (contracts/web.md).

**Independent Test**: unit `use-sessions` và browser `UserSessions` xanh; tay: quickstart mục 2, 3, 7.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T038 [US2] Thêm vào `web/composables/use-sessions.test.ts`, chạy đỏ: `revoke(id)` gửi `DELETE .../sessions/<id>`
      rồi `load()`; nhận 403 → `load()` lại rồi ném lỗi "phiên không còn"; `revokeOthers()` gửi `DELETE .../sessions`
      rồi `load()`; lỗi khác được ném ra cho hộp thoại.
- [X] T039 [US2] Thêm vào `web/modules/users/components/UserSessions.browser.test.ts`, chạy đỏ: nút ghost icon `logout`
      ở mỗi dòng khác có tên truy cập "Đăng xuất phiên: <thiết bị>"; bấm mở hộp thoại nêu thiết bị và IP; Hủy không
      gửi request; xác nhận gửi `DELETE` và dòng biến mất; lỗi hiện trong hộp thoại (BoNotice danger); "phiên không
      còn" đóng hộp thoại, tải lại và hiện notice thông tin `session_gone`; nút đầu card "Đăng xuất mọi phiên khác" tắt
      khi không có phiên khác, hộp thoại nêu số phiên; chỉ bàn phím: Tab tới nút, Enter mở, Esc đóng, focus trở về nút
      đã mở, và về nút đầu card khi dòng đã biến mất; axe trên hộp thoại ở sáng và tối.

### Implementation for User Story 2

- [X] T040 [US2] `web/composables/use-sessions.ts`: thêm `revoke`, `revokeOthers`. T038 xanh.
- [X] T041 [US2] `web/modules/users/components/UserSessions.vue`: nút `item-append`, nút đầu card (BoButton `sm`
      `secondary` icon `logout`), hai `BoDialog` xác nhận (Hủy rồi nút danger, như Q-47), xử lý lỗi và focus theo
      `cl/contracts/web.md`. T039 xanh.

**Checkpoint**: user đăng xuất được thiết bị khác ngay trong card.

---

## Phase 10: User Story 3 - Admin dùng card ở trang của user khác, phần web (Priority: P2, lượt 2)

**Goal**: admin thấy và thu hồi phiên của user khác; người không phải admin không thấy card.

**Independent Test**: browser `UserSessions` xanh; tay: quickstart mục 5, 6.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T042 [US3] Thêm vào `web/modules/users/components/UserSessions.browser.test.ts`, chạy đỏ: admin ở trang user
      khác: gọi `/backoffice/users/<id>/sessions`, không chip "Thiết bị này", mọi dòng có nút, nút đầu card là "Đăng
      xuất mọi phiên" (tắt khi danh sách rỗng), hộp thoại một phiên có thêm dòng `session_revoke_admin_text`, hộp
      thoại mọi phiên dùng `sessions_revoke_all_text`; trạng thái rỗng (`sessions_none`) với icon; người không phải
      admin ở trang user khác: không request nào, không render gì; admin ở trang của chính mình: hành vi của US1, US2.

### Implementation for User Story 3

- [X] T043 [US3] `web/modules/users/components/UserSessions.vue`: nhánh trang user khác (nhãn nút, chuỗi hộp thoại,
      trạng thái rỗng); gọi `load` cả khi người xem là admin (đọc từ store user như `UserPasskeys.vue` đọc), không
      gọi gì khi không phải admin. T042 xanh.

**Checkpoint**: admin cắt được phiên của user khác từ trang user.

---

## Phase 11: E2E ba cấu hình (US1, US2, US3, US5; lượt 2)

**Goal**: luồng thật trong trình duyệt ở `proxy-api`, `proxy-directus`, `cors` (contracts/tests.md, research R9).

- [X] T044 [P] `e2e/helpers/allowed-paths.ts`: thêm sáu dòng (id kế tiếp sau id lớn nhất hiện có, 245 khi viết plan)
      cho sáu request mới với comment "Spec 036 (contracts/web.md, D-220)". Chạy `grep -rn "backoffice/users/me/password\|passkeys"
      apps/web-e2e/src` để tìm mọi spec liệt kê request của trang user (bài học 029, 034: spec perf của users) và thêm
      `GET /backoffice/users/me/sessions` vào đúng các danh sách đó.
- [X] T045 [US1] Viết `e2e/users-sessions.spec.ts` (mẫu `e2e/users-passkey.spec.ts` cho cấu trúc theo `E2E_CONFIG`,
      `e2e/users-temporary-password.spec.ts` cho user test và context riêng). `beforeAll` qua API admin tạo user test
      local có app access và một policy cho đọc và sửa `directus_users` gán cho nó (US3 kịch bản 4), `afterAll` xóa
      user và policy; không thu hồi phiên của admin dùng chung của bộ E2E. `proxy-api`: (1) user
      test đăng nhập ở hai browser context; context một mở trang của mình: hai dòng, một chip "Thiết bị này", dòng đó
      không có nút; (2) thu hồi dòng kia, xác nhận: còn một dòng; context hai điều hướng thì về trang đăng nhập; (3)
      đăng nhập lại ở context hai, context một bấm "Đăng xuất mọi phiên khác": context hai lại về trang đăng nhập,
      context một vẫn dùng được; (4) admin mở trang user test: thấy phiên, bấm "Đăng xuất mọi phiên", user test bị đưa
      về đăng nhập, admin vẫn dùng được; (5) user test mở trang của user khác: trang mở được, không có card, không
      request tới route `:pk`; (6) chỉ bàn phím mở và xác nhận hộp thoại; axe ở card và hộp thoại, sáng và tối. `proxy-directus`: card
      không hiện, lượt `GET` nhận 404, không lỗi trên trang (404 của probe xử lý như probe của 034 quanh
      `e2e/helpers/api.ts:82`, không tắt kiểm console chung). `cors`: đọc `e2e/helpers/config.ts` và
      `apps/web-e2e/playwright.config.ts` để biết API của cấu hình này; là Backoffice thì chạy ca (1) và (2), là
      Directus thì ca "card không hiện"; ghi kết quả vào `cl/research.md` R9 (điểm [Unverified]).
- [X] T046 [US5] Chạy `E2E_CONFIG=proxy-api`, `proxy-directus`, `cors` `pnpm nx run web-e2e:e2e -- --project
      chromium-1280 users-sessions` xanh; chạy thêm các spec dễ bị ảnh hưởng bởi request mới trên trang user:
      `users-passkey`, `users-temporary-password`, `users-password-policy`, `users-tfa-token`, `perf`, `a11y` ở
      `proxy-api` xanh nguyên.

**Checkpoint**: ba cấu hình xanh; không spec có sẵn nào đổi kết quả.

---

## Phase 12: Polish & Cross-Cutting (lượt 2)

- [X] T047 [P] Hướng dẫn trong app (033): `web/docs/content/guides/users.md` thêm mục "Phiên đăng nhập" (xem ở đâu;
      đăng xuất một phiên, mọi phiên khác; quản trị viên với user khác; giới hạn: "dùng lần cuối" theo lần đăng nhập và
      gia hạn gần nhất, phiên của ứng dụng khác hiện "Không rõ", token API không bị ảnh hưởng, access token đã phát còn
      dùng tới hết hạn) và `web/docs/content/en/guides/users.md` mục "Sessions" cùng nội dung; anchor theo tiêu đề từng
      ngôn ngữ; cập nhật `web/docs/nav.ts` nếu nav liệt kê anchor; không ảnh mới; không chữ "Directus". `pnpm nx run
      web:test:unit -- content check-brand` xanh.
- [X] T048 [P] Tài liệu API trong app (033): `web/docs/api/supplement/backoffice.yaml` thêm sáu operation và schema
      `BackofficeSessions` cạnh các path `/backoffice/users/me/passkeys`, `x-access` `authenticated` cho `me`, `admin`
      cho `:pk`, các mã 204/400/401/403 của `cl/contracts/api.md`; `web/docs/api/supplement/en.json` thêm bản tiếng Anh
      của các chuỗi mới; chạy `node apps/web/scripts/sync-docs-api.mjs` và `--missing` (không thiếu); commit file sinh
      ra; sửa số operation trong test của `web/docs/api/` nếu test đếm (+6). Không chữ "Directus".
- [X] T049 [P] `design-system/docs/component-specs.md`: thêm recipe "Sessions card (Q-54; spec 036, D-220.1, no Directus
      counterpart)" sau recipe Q-53, chép từ `cl/contracts/web.md` theo code đã viết (ô Thiết bị hai dòng, chip, nút
      đầu card, hộp thoại, trạng thái); trỏ về Q-47. Không token mới, không cặp màu mới.
- [X] T050 [P] Ghi chú "(036: ...)" ở `specs/003-auth-session/spec.md` (dòng phiên có thêm hai cột `bo_*`; phiên có
      thể bị thu hồi từ Backoffice) và `specs/015-files-users-modules/spec.md` (trang user: card Sessions sau Passkeys);
      `CLAUDE.md` dòng 036 ở "Active Technologies" cập nhật (implemented, ngày, CI) và thêm mục 036 ở đầu "Recent
      Changes"; `SPECKIT-GUIDE.md` mục 036 và dòng 036 của bảng feature: trạng thái và lệnh implement đã chạy.
- [X] T051 Đóng spec: `cl/spec.md` Status "Implemented 2026-xx-xx, hai lượt trên main (commit ...), CI ..."; bảng D giữ
      "duyệt 2026-12-05"; `cl/research.md` ghi kết quả mọi điểm [Inference] và [Unverified]; `cl/quickstart.md` lệnh
      test đúng tên target đã chạy; kiểm tay SC-001 và SC-009 theo `cl/quickstart.md` và ghi kết quả.
- [X] T052 Đóng lượt 2: đi qua `design-system/qa/handoff-checklist.md` cho card Sessions và hai hộp thoại (Components,
      Dark mode, Accessibility; không cặp màu mới ngoài bảng contrast) và ghi kết quả vào `cl/spec.md`; `pnpm nx
      run-many -t lint,typecheck -p web,web-e2e`; `pnpm nx run web:test:unit`; test project `browser` của web cho
      `UserSessions` (lệnh theo `apps/web/package.json`); E2E ba cấu hình (T046); `pnpm nx run web:build`; `git add`
      theo đường dẫn (không hai `project.json`); commit `feat(web): sessions card on the user page (spec 036, lượt 2)`
      với trailer Co-Authored-By (+ commit docs nếu tách); push khi `main` rảnh và CI của commit trước xanh; CI
      (`quality`, `e2e-web` ba cấu hình × trình duyệt, `parity`) xanh, sửa đỏ; `graphify update .`.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 (lượt 1, tuần tự: cùng sửa ba file
  `sessions.ts`, controller, parity).
- Lượt 2 chỉ bắt đầu khi T027 xong và CI xanh: Phase 8 → Phase 9 → Phase 10 → Phase 11 → Phase 12.

### User story

- US1 (P1): cần Phase 2. API (Phase 3) trước web (Phase 8).
- US2 (P1): cần US1 cùng tầng (dùng `sessionId`, `listSessions`, card).
- US3 (P2): cần US2 cùng tầng (dùng các hàm thu hồi, hộp thoại).
- US4 (P2): chỉ test, sau US1–US3 của API.
- US5 (P2): T022, T025 làm được ngay sau Phase 2; T023, T024, T026 sau Phase 5.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `parity/auth/sessions.test.ts` do T009, T014, T018, T021, T023 cùng sửa: làm tuần tự.
- `api/auth/sessions/sessions.test.ts` do T007, T012, T020 cùng sửa; `api/controllers/backoffice-sessions.controller.test.ts`
  do T008, T013, T017, T020 cùng sửa: làm tuần tự.
- `web/modules/users/components/UserSessions.browser.test.ts` do T031, T039, T042 cùng sửa; `UserSessions.vue` do T036,
  T041, T043 cùng sửa: làm tuần tự.

## Parallel Example

```text
# Lượt 1, Phase 2:
T002 (test migration)  ||  T003 (test ba chỗ ghi)

# Lượt 1, sau Phase 2:
T007 (test module)  ||  T008 (test controller)  ||  T022 (accepted-differences)  ||  T025 (README)

# Lượt 2, test và phần rời của US1 web:
T028 (KNOWN_REQUESTS)  ||  T029 (user-agent)  ||  T030 (use-sessions)  ||  T032 (UserItemRoute)  ||  T033 (chuỗi)  ||  T034 (user-agent.ts)

# Lượt 2, polish:
T047 (hướng dẫn)  ||  T048 (docs API)  ||  T049 (recipe)  ||  T050 (ghi chú spec, CLAUDE.md)
```

## Implementation Strategy

### MVP (lượt 1 + Phase 8)

Sau lượt 1 phiên đã đọc và thu hồi được qua API nhưng app chưa có card. Giá trị cho người dùng có từ khi Phase 8 xong:
user thấy các phiên của mình. Phase 9 (thu hồi) cũng là P1 và nên đi cùng commit lượt 2.

### Tăng dần

Phase 10 mở card cho admin ở trang user khác; Phase 11 khóa hành vi bằng E2E; Phase 12 là tài liệu.

## Notes

- 52 task: Setup 1 (T001), Foundational 5 (T002–T006), US1 16 (API 5, web 10, E2E 1), US2 9 (API 5, web 4), US3 5 (API
  3, web 2), US4 2, US5 6 (T022–T026, E2E T046), helper E2E 1 (T044), Polish 4 (T047–T050), đóng spec 1 (T051), đóng
  lượt 2 (T027, T052). 17 task đánh dấu [P].
- Các điểm [Inference] và [Unverified] phải có kết quả ghi lại trước T051: kiểu SQLite trả cho cột timestamp (T007,
  T027), Directus gia hạn phiên của Backoffice (T023), access token JSON sau thu hồi (T014 #13), suite có sẵn với cột
  mới (T026), API của cấu hình `cors` và 404 của probe ở `proxy-directus` (T045), độ trễ của "dùng lần cuối" trong app
  (T051, kiểm tay quickstart mục 4).
- Điểm dừng để hỏi chủ dự án đã ghi trong task: T023 (Directus xử lý hai cột khác dự đoán), T026 (suite có sẵn đỏ vì
  cột mới), T027 (`benchmark-auth` tệ hơn Directus quá 10%).
- Không task cho các mục ngoài phạm vi của spec (vị trí theo IP, thông báo đăng nhập mới, giới hạn số phiên, thu hồi
  access token JSON và static token, màn trên Directus app); SC-001 và SC-009 kiểm tay theo `cl/quickstart.md` (T051),
  không test tự động.
- Benchmark: không scenario mới; `benchmark-auth` chạy một lần ở T027 vì đăng nhập và gia hạn ghi thêm hai cột
  (analyze M4).
- Sửa khi `/speckit.analyze` 2026-12-05 (11 phát hiện): T007, T010, T012, T014, T015 theo chuỗi `next_token` của một
  phiên (I1: thu hồi xóa cả chuỗi, mã của dòng cũ trả 403; I2: "mọi phiên khác" giữ dòng cũ của phiên đang dùng); T009
  ca cache dùng chung (M1); T045 policy cho user test (M2); T031 danh sách dài (M3); T027 `benchmark-auth` (M4);
  T036 và T043 chia điều kiện admin (L2); T031 nhãn cột "Đăng nhập lúc" (L3).
