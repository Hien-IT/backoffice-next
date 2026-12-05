# Research: 038 Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

Đọc code ngày 2026-12-05, chưa chạy thử gì. [Inference] = suy ra từ code, có test xác nhận ở `contracts/tests.md`.
[Unverified] = chưa đọc hoặc chưa đo. Số dòng là của ngày đọc.

## R1. Migration riêng: hai cột luật và cột `bo_locked_until`

- **Decision**: một migration riêng, version theo ngày viết (`20261205C` nếu viết trong ngày 2026-12-05 vì `A`, `B` đã
  dùng ở 036, 037; ngày khác thì `<ngày>A`), tên `Add Login Lockout`:
  - `backoffice_password_policies`: `lockout_attempts`, `lockout_minutes`, `integer` cho phép rỗng. Không dòng
    `directus_fields` (bảng `backoffice_*` không có dòng nào, bài học 035 về SchemaOverview).
  - `directus_users.bo_locked_until`: `timestamp` khai `nullable()` rõ ràng, kèm dòng `directus_fields` (interface
    `datetime`, `readonly`, `hidden`, `width: half`, nhãn "Locked Until" / "Khóa tới") trong cùng migration.
  - Khuôn của `20261205A-add-session-dates.ts`: `hasColumn` trước, `try` rồi kiểm lại `hasColumn` khi hai process cùng
    chạy, dọn dòng `directus_fields` trùng. Bảng `backoffice_password_policies` chưa có (DB chưa chạy 20261202A) thì
    migration dừng với lỗi của runner như mọi migration sai thứ tự; runner chạy theo version nên không xảy ra.
- **Rationale**: Nguyên tắc II (3.2.0); khuôn đã chạy trên 7 vendor. `timestamp` như `bo_date_created` của 036 nên so
  sánh thời điểm giống nhau trên mọi vendor qua `toDate` (`auth/password-policy/history.ts:41`).
- **Alternatives considered**: bảng riêng `backoffice_lockouts` (thêm một câu query vào mọi lần đăng nhập, R4); cột đếm
  trên `directus_users` (R2).
- **Việc kéo theo** (bài học 034): `tests/parity/src/bootstrap/cli.test.ts` (chú thích danh sách `bo_*` ở `:196`),
  `bootstrap/cross.test.ts`, `tests/parity/README.md`, các test có danh sách version migration.

## R2. Bộ đếm lần sai: rate limiter riêng, không ghi DB

- **Decision**: một limiter riêng của Backoffice, tạo lần đầu dùng tới như `useLoginAttemptsLimiter`
  (`authentication.service.ts:38`): `createRateLimiter('RATE_LIMITER', { duration: 0, keyPrefix: 'bo-lockout', points:
  Number.MAX_SAFE_INTEGER })`. Cùng store với bộ đếm của DR (`RATE_LIMITER_STORE`: Redis khi có, bộ nhớ khi không; ở bộ
  nhớ mỗi replica đếm riêng, như DR). Mỗi lần sai: `consume(user.id, 1, { customDuration: lockout_minutes * 60 })` rồi
  so `consumedPoints >= lockout_attempts`. Đủ thì ghi `bo_locked_until = now + lockout_minutes` (một câu UPDATE, chỉ ở
  lần khóa) và `delete(user.id)`.
- **Rationale**: ít code hơn cột đếm (không migration thêm, không câu UPDATE ở mỗi lần sai, tự hết hạn, tăng nguyên tử
  trên Redis); không ghi `directus_users` ở mỗi lần sai nên không sinh dòng chờ khóa trên bảng user khi bị dò mật khẩu.
  `points` rất lớn để `consume` không bao giờ từ chối: so sánh nằm ở code, nhờ đó luật giảm số lần xuống dưới số đã sai
  thì lần sai kế tiếp khóa luôn (Edge Case của spec).
- **Alternatives considered**:
  - Cột `bo_failed_logins` + `bo_last_failed_login` trên `directus_users`: hai cột, hai dòng `directus_fields`, một câu
    UPDATE mỗi lần sai, tự viết phần hết hạn. Nhiều code hơn. Điểm được: đếm đúng trên nhiều replica khi không có Redis.
  - Dùng chung instance limiter của DR với key `lockout:<id>`: bớt một kết nối Redis, nhưng DR ghi đè `points` của
    instance đó ở mỗi lần đăng nhập (`:182`) nên `consume` của bộ đếm khóa sẽ bị từ chối theo `auth_login_attempts`.
- **Chi phí biết trước**: thêm một kết nối Redis cho mỗi process API (`createRateLimiter` tạo client riêng cho mỗi
  limiter, `rate-limiter.ts:53`).
- **Cửa sổ đếm (chủ dự án chốt 2026-12-05: "Từ lần sai đầu")**: script Lua của `rate-limiter-flexible` 7.2.0 đặt thời hạn ở lần tăng đầu
  (`SET key 0 EX <giây> NX` rồi `INCRBY`), các lần sau không đổi thời hạn. Nên bộ đếm về 0 sau `lockout_minutes` **tính
  từ lần sai đầu của chuỗi**; FR-010 đã sửa theo.
  - Đã chọn: cửa sổ cố định (một lệnh nguyên tử, không thêm code).
  - Đã bỏ: sau `consume` gọi `set(key, consumedPoints, giây)` để dời thời hạn theo lần sai cuối. Hai lệnh không
    nguyên tử: hai lần sai cùng lúc có thể làm mất một lần đếm [Inference].
  - Với người dò mật khẩu hai cách cho cùng tốc độ dài hạn: N - 1 lần rồi chờ hết khoảng [Inference].
- **`customDuration` ở store bộ nhớ**: [Unverified], chỉ đọc `RateLimiterAbstract.js:85` và script Redis. Unit test với
  `RATE_LIMITER_STORE=memory` xác nhận.

## R3. Luật khóa hiệu lực

- **Decision**: trong `auth/password-policy/rules.ts` tách phần đọc dòng policy của `fetchPasswordRules` (`:103–161`)
  thành một hàm trong file trả `{ assigned, fallback }` (dòng policy của các access policy; dòng mặc định hệ thống).
  `fetchPasswordRules` giữ nguyên kết quả và số câu query (`assigned` có thì không đọc mặc định). Hàm mới
  `fetchLockoutRule(target, ctx)` luôn đọc mặc định và gộp trên `[...assigned, ...fallback]`: chỉ dòng có cả hai cột
  > 0 tham gia; `attempts` = nhỏ nhất, `minutes` = lớn nhất (FR-004, clarify lần 2 câu 1). Trả `{ attempts, minutes }`
  hoặc `null`. User không phải `provider = default` → `null` (như 035).
- **Rationale**: dùng lại cây role, `directus_access` và kiểm cột của 035; kiểu `PasswordRules` và route
  `password-rules` không đổi (luật khóa không phải luật của mật khẩu, quyết định 7 của Input).
- **Alternatives considered**: thêm hai khóa vào `PasswordRules` (đổi câu trả lời của `GET .../password-rules` và bảng
  ca dùng chung `tests/fixtures/password-rules/cases.json`); cache luật theo user (chưa cần: chỉ đọc ở lần sai, R5).

## R4. Thứ tự trong `login`, `finishLogin` và passkey

- **Decision** (module mới `auth/password-policy/lockout.ts`: `isLocked`, `registerFailedLogin`, `clearLockout`):
  1. Câu select user ở `login` thêm cột `bo_locked_until` khi schema có cột đó (DB chưa migrate, test: bỏ qua).
  2. Sau kiểm status và provider (`:137`), trước `consumeLoginAttempt` (`:144`): user `provider = default` có
     `bo_locked_until` > now → `emitStatus('fail')`, `stall(STALL_TIME, timeStart)`, `InvalidCredentialsError`. Không
     gọi `consumeLoginAttempt`, không gọi `provider.login`, không đọc luật.
  3. `provider.login` ném `InvalidCredentialsError` (`:147`): `registerFailedLogin(user)` trước `stall`. Hàm này đọc
     luật (R3); không luật thì thôi; có luật thì đếm (R2) và khóa khi đủ, ghi một dòng `warn` có id user, thời điểm hết
     khóa, không email.
  4. `finishLogin`: `otpValid === false` (`:268`) → `registerFailedLogin`. Thiếu OTP (`:257`) không gọi gì.
  5. `finishLogin` thành công: `delete(user.id)` trên limiter của R2 cạnh lệnh đặt bộ đếm DR về 0 (`:374`); nếu
     `bo_locked_until` đã đọc khác rỗng thì thêm `bo_locked_until: null` vào câu UPDATE `last_access` đã có.
  6. `passkey.service.ts`: bước 2 sau kiểm status/provider (`:367`) qua `refuse()`; mỗi lần xác minh thất bại sau
     `consumeLoginAttempt` (`:372–395`) gọi `registerFailedLogin`. Thành công đi qua `finishLogin`.
- **Rationale**: khóa kiểm trước bộ đếm DR nên lần thử trong lúc khóa không tính vào `auth_login_attempts` và không
  kéo dài khóa (FR-011). Việc đọc luật chỉ ở nhánh sai. `emitStatus('fail')` giữ để flow `auth.login` vẫn chạy.
- **Không đụng**: `refresh`, `verifyPassword` (`:649`, bật TFA, thêm passkey), static token, API token có tên (FR-015).
- **Alternatives considered**: đọc luật trước khi kiểm khóa như quyết định 3 của Input ghi: thêm 3–5 câu query vào mọi
  lần đăng nhập mà kết quả không dùng ở nhánh khóa và nhánh thành công; trái quyết định 5.
- **Đồng hồ**: `bo_locked_until` ghi và so bằng `Date.now()` của process API (như hạn của phiên), không dùng giờ của DB.
- **Lỗi của limiter ở nhánh sai**: ghi log `error`, câu trả lời vẫn là sai mật khẩu, lần sai đó không được đếm.
  Phương án khác: 503 như `consumeLoginAttempt` của DR (`:223`); khi đó câu trả lời khác nhau giữa user có luật và
  không có luật lúc Redis hỏng. Duyệt 2026-12-05: log và vẫn trả sai mật khẩu.

## R5. Thời gian trả lời và chi phí khi không có luật

- **Decision**: nhánh bị khóa dùng cùng `stall(STALL_TIME, timeStart)` như nhánh sai mật khẩu; `registerFailedLogin`
  chạy trước `stall` nên thời gian của nó nằm trong khoảng đệm.
- **Chi phí** [Inference, đo bằng `benchmark-auth` sau khi làm]:
  - Đăng nhập thành công: 0 câu query DB thêm (một cột trong câu select có sẵn), 1 lệnh xóa key trên store đếm.
  - Đăng nhập sai, không có luật: 3–5 câu select của R3, 0 lượt ghi.
  - Đăng nhập sai, có luật: thêm 1 lệnh tăng; lần khóa thêm 1 UPDATE và 1 lệnh xóa key.
- **Ngưỡng**: `POST /auth/login` của `benchmark-auth` không tệ hơn Directus quá 10% (FR-029). Nếu lệnh xóa key vượt
  ngưỡng: bỏ lệnh xóa khi câu select user cho thấy không policy nào có luật (cần một cờ cache theo `schemaChanged`); chỉ
  làm khi số đo yêu cầu.
- **Test thời gian**: unit test kiểm hai nhánh gọi `stall` với cùng tham số; parity đo theo
  `tests/parity/src/auth/stall.test.ts` (đọc 2026-12-05: `RUNS = 50`, hai trung vị lệch không quá 50 ms, chỉ ở bộ
  `full` trên Postgres vì Directus chạy giả lập trên máy arm64): 50 lần mỗi nhánh, không quá 50 ms (chủ dự án
  2026-12-05 sau analyze, thay 5 lần / 100 ms). Nhánh sai mật khẩu đo trên user không có luật khóa và
  `auth_login_attempts: null`, nếu không user bị khóa hoặc suspended giữa lúc đo.

## R6. Mở khóa và đặt mật khẩu mới

- **Decision**:
  - `POST /backoffice/users/:pk/unlock` trong `backoffice-password-rules.controller.ts` (đã giữ route `users/:pk` của
    password policy), khuôn `target()` của `backoffice-sessions.controller.ts`: không user → 401; không `admin_access`
    → 403; `:pk` sai dạng hoặc không có → 403. Gọi `clearLockout([pk])` (UPDATE `bo_locked_until = null`, xóa key đếm),
    `res.locals.cache = false`, trả 204, một dòng log `info`. User không bị khóa → vẫn 204.
  - `UsersService.updateMany` (`users.service.ts:227`): sau `super.updateMany`, khi `data.password` có giá trị → gọi
    `clearLockout(keys)`. Ghi bằng knex, không qua payload, vì người sửa có thể không có quyền field `bo_locked_until`.
    Đường này phủ admin sửa user, user tự đổi, đặt lại mật khẩu, nhận lời mời và `POST /backoffice/users/me/password`.
  - `UsersService.updateMany`: payload có `bo_locked_until` → `InvalidPayloadError` như `tfa_secret` (`:259`). Duyệt 2026-12-05. Không chặn thì ai có quyền sửa field đó của `directus_users` mở khóa được qua `PATCH /users/:id`, trái FR-020.
  - Route unlock xóa cache dữ liệu theo `CACHE_AUTO_PURGE` bằng hàm xóa cache mà các service đang dùng sau một lần
    ghi (tên hàm xác nhận khi làm); lần khóa lúc đăng nhập sai không xóa cache, như DR khi ghi `suspended`.
- **Rationale**: trạng thái khóa đọc qua `/users/:id` theo quyền của `directus_users` (quyết định 6 của Input), không
  cần route đọc. Mở khóa không đổi `status`, phiên, token hay bộ đếm DR (FR-021).
- **Alternatives considered**: controller mới (thêm một file và một dòng đăng ký module); mở khóa bằng `PATCH /users`
  (không giới hạn được ở `admin_access`).

## R7. Luật mới trong API password policies

- **Decision**: `backoffice-password-policies.service.ts`: thêm `lockout_attempts: 100`, `lockout_minutes: 1440` vào
  `RANGES` (`:17`; `FIELDS` tự có). Thêm luật chéo cạnh luật `min_age_days` (`:96`): sau khi gộp với dòng đang lưu, đúng
  một trong hai > 0 → `fail` ở ô còn thiếu. `GET /backoffice/users/:pk/password-rules` không đổi.
- **Rationale**: service kiểm bằng tay theo bảng `RANGES`, không dùng Joi (Input ghi "Joi"); theo khuôn có sẵn là ít
  code nhất và Environment Sync ghi qua chính service này (`sync/apply.ts:98`), thiếu tên cột trong `FIELDS` thì apply
  báo "Unknown field".
- **Hệ quả cần sửa câu chữ spec**: khuôn `RANGES` nhận 0 và rỗng là "tắt" như tám luật của 035. FR-002 ghi khoảng 1–100
  và 1–1440; plan ghi rõ 0 = rỗng = không đặt luật.

## R8. Environment Sync

- **Decision**: không code mới. `columnsOf` (`sync/state.ts`) đọc cột theo schema nên hai cột tự có trong state, diff
  và hash của kind `password_policy`; apply ghi qua service của R7. `directus_users` không thuộc group nào nên
  `bo_locked_until` không có trong state.
- **Kiểm**: unit `sync/state` + parity `sync/diff.test.ts` thêm một ca (đổi luật khóa ở nguồn → một dòng "changed").
- **[Inference]**: nguồn chưa có 038 thì bị từ chối bởi kiểm danh sách migration có sẵn của 032.

## R9. Web

- **Decision**: [contracts/web.md](./contracts/web.md). Form password policy thêm hai `number(...)` vào danh sách field
  của `PasswordPolicyItemRoute.vue` (`:82–92`). Trang user: `BoNotice` `warning` có `BoButton` bên trong, hiện khi
  `usePasswordPolicies().available` (admin + API Backoffice: probe của 035, không request mới) và `bo_locked_until` >
  now. Form đăng nhập không đổi.
- **Design-system đã đọc**: Alert (`component-specs.md:201`), Q-53 (form password policy), Q-54 (thông báo lỗi có nút
  `secondary` `sm` bên trong `BoNotice`, `UserSessions.vue:172`). Có tiền lệ cho "notice có nút"; chưa có recipe cho một
  notice trạng thái ở trang item (vị trí, loại, có hỏi lại không) → câu hỏi mở Q-56, không tự chọn.

## R10. Parity, E2E, benchmark, docs

- **Decision**: [contracts/tests.md](./contracts/tests.md). Parity `tests/parity/src/auth/lockout.test.ts` dùng helper
  của `login-attempts.test.ts` (`attempt`, `hostDb`, `redis`); rút ngắn thời gian khóa bằng cách sửa `bo_locked_until`
  qua `hostDb`. E2E `users-lockout.spec.ts` ở ba cấu hình. Docs: `guides/users.md` vi/en, supplement + `en.json`,
  chạy `sync-docs-api.mjs` trong cùng commit với route (bài học 036).
- **Passkey trong parity**: dùng fake authenticator của `auth/passkey.test.ts`.

## R11. `auth_login_attempts` chạy song song

- **Decision**: không đổi `consumeLoginAttempt`. Thứ tự ở một lần thử ngoài lúc khóa: bộ đếm DR tăng trước
  (`:144`), rồi mới kiểm mật khẩu và đếm khóa.
- **Hệ quả** [Inference, có ca parity]: số lần khóa nhỏ hơn `auth_login_attempts` → khóa tạm xảy ra trước; bằng → lần
  sai thứ N khóa tạm, sau khi hết khóa một lần sai nữa thì suspended; lớn hơn → suspended trước, không bao giờ khóa tạm
  (Edge Case của spec, chủ dự án yêu cầu ghi 2026-12-05).

## Kết quả đo ở lượt 1 (2026-12-05)

Đo trên máy dev, trước khi commit. Mục nào chưa đo ghi rõ.

- **`customDuration` (R2, trước là [Unverified])**: store bộ nhớ (unit `lockout.test.ts`): cửa sổ cố định từ lần sai
  đầu, lần sai sau không dời thời hạn, lần sai sau khi hết hạn đếm lại từ 1. Redis 7 (hai tiến trình API chạy từ `dist`
  trên cùng Postgres 13 và Redis, cổng riêng, không qua môi trường parity): sau một lần sai ở mỗi tiến trình, key
  `bo-lockout:<id>` là `2` với TTL 3599 giây (luật 3 lần / 60 phút); lần sai thứ ba khóa (`bo_locked_until` = lúc đó
  + 60 phút, kiểu `timestamp with time zone`) và xóa key.
- **Bộ đếm của DR**: `rlflx:<id>` là 3 sau ba lần sai, giữ 3 sau hai lần thử đúng mật khẩu trong lúc khóa; unlock không
  đổi nó; lần đăng nhập thành công sau unlock đặt nó về 0 (hành vi của DR).
- **Câu trả lời khi khóa**: body của lần thử đúng mật khẩu trong lúc khóa trùng từng byte với body sai mật khẩu
  (`cmp`), ở SQLite và Postgres.
- **SQLite và kiểu của `bo_locked_until`**: knex tạo cột `datetime`; không có `special` thì cả DR lẫn Backoffice đọc nó
  là `dateTime` và `GET /users/:id` trả giờ địa phương của máy chủ, không múi giờ (`2026-12-05T23:38:15` trên máy
  +07:00). Migration thêm `special: cast-timestamp` vào dòng `directus_fields` (cờ DR tự gắn cho field `timestamp` tạo
  trên SQLite, `DateHelperSQLite.fieldFlagForField`); sau đó cả SQLite và Postgres trả ISO có `Z`
  (`2026-12-05T16:40:10.015Z`), `GET /fields/directus_users/bo_locked_until` cho `type: timestamp`. Vendor khác không
  đổi (cột đã là timestamp).
- **Cache câu trả lời** (`CACHE_ENABLED=true`, Redis): `GET /users/:id?fields=bo_locked_until` đọc trước lúc khóa rồi
  đọc lại cùng URL sau lúc khóa vẫn trả `null` (Edge Case của spec: việc khóa không xóa cache); sau unlock trả giá trị
  mới. Trang user ở lượt 2 phải tính tới việc này.
- **Chi phí khi không có luật**: một lần đăng nhập thành công không có luật và không có khóa chạy cùng các câu query như
  trước 038 (2 select, 1 insert, 1 delete, 1 update; unit `authentication.service.test.ts`), thêm một lệnh `delete` ở
  rate limiter.
- **Unit API**: `api:test` cả bộ chạy hai lần trong lúc máy đang chạy môi trường benchmark của phiên khác; mỗi lần đỏ ở
  các test khác nhau không thuộc 038 (2 rồi 6 test: timeout 5 giây, `socket hang up`), các file đó chạy riêng thì xanh
  [Inference: do tải máy]. Các file của 038 xanh ở cả hai lần.
- **Parity Postgres** (môi trường parity trên máy dev): `auth/lockout` 14 ca (cả #13 đo thời gian, bộ `full`),
  `auth/login-attempts`, `auth/login`, `auth/passkey` (cả ca khóa của passkey), `auth/password-policies`,
  `auth/temporary-password`, `schema/overview` xanh. Lần chạy đầu đỏ một ca của `login-attempts` (không luật, không
  sửa file test): revision lúc DR-port chuyển user sang `suspended` có thêm `bo_locked_until: null` vì `data` của revision
  là dòng user đọc ở login (DR: `prepareDelta(user)`) và câu select đó nay có cột khóa. Sửa: bỏ cột khóa khỏi `data`
  của revision (`omit(user, LOCK_FIELD)`); chạy lại xanh.
- **MySQL, SQLite** (cùng bảy file auth và `schema/overview`): xanh ở cả hai (#13 chỉ chạy ở Postgres, bộ `full`);
  thời điểm `bo_locked_until` đọc qua API ở Backoffice và đặt qua `PATCH /users` ở Directus nên máy chạy test ở múi giờ
  khác không làm lệch. MariaDB, MSSQL, Oracle, CockroachDB không đo (`nightly.yml` chạy tay).
- **Profile `bootstrap`, `sync`** (Postgres): `bootstrap/*` (cli 38, cross 11, init, partial) và `sync/*` (gồm
  `password-policies.test.ts` với ca luật khóa) xanh, 104 ca. Bộ deploy (`deploy/lockout.test.ts`,
  `deploy/backoffice-migrations.test.ts`) không chạy trên máy dev: để CI job `deploy`.
- **CI lượt 1** (8d21aef4, run 47544822489): lần 1 đỏ vì Docker Hub `429 Too Many Requests` ở mọi bước env-up; lần 2
  chỉ `deploy` đỏ ở `tus.test.ts` (dừng replica quá 120 s, kéo theo `extension-upload.test.ts`), `deploy/lockout.test.ts`
  xanh ở cả hai lượt chạy; lần 3 xanh. Lỗi `tus.test.ts` này cũng có ở 01b8c4ea (trước 038) và d07ecebb, nên không do 038.

## Kết quả đo ở lượt 2 và lúc đóng (2026-12-06)

- **benchmark-auth** (run 47554781197 trên d07ecebb, đã có lượt 1; luật của job: hỏng khi p95 tệ hơn Directus quá 10 %
  và quá 10 ms, hoặc CPU quá 10 %): cả ba dòng `ok`. `POST /auth/login` (p95 ở 9 req/s) 505,1 / 505,6 ms (+0,1 %), CPU
  188,4 / 189,0 ms/req (+0,3 %); `POST /auth/refresh` (138 req/s) 12,6 / 13,6 ms (+8 %), CPU 3,73 / 3,94 (+5,5 %);
  `POST /users/me/tfa/generate` (171 req/s) 5,6 / 6,4 ms (+14 % nhưng 0,8 ms, dưới sàn 10 ms; route 038 không đổi), CPU
  3,28 / 3,29. Không có số nào chạm ngưỡng FR-029, nên không cần cache luật hay gộp câu select.
- **SC-004** đo bằng tay (ghi ở spec): chuột 7,2 s, bàn phím 10,2 s.
- **Chữ** (chủ dự án 2026-12-06, sau khi xem UI): mọi chữ của phần khóa ghi rõ là khóa tạm và khác trạng thái Suspended /
  Tạm ngưng (bảng ở `contracts/web.md`); E2E ba cấu hình chạy lại xanh sau khi build lại image web của môi trường parity.
- **CI lượt 2** (a4692f17, run 47562549346): xanh ngay lần 1, 25 job.
