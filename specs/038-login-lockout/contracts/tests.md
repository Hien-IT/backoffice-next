# Contract: test của 038

## Unit API (Vitest, `apps/api`)

- **Migration** (`<version>-add-login-lockout.test.ts`, SQLite trong bộ nhớ như test của `20261205A`): ba cột có, cho
  phép rỗng; dòng `directus_fields` của `bo_locked_until` ẩn, chỉ đọc, có hai nhãn; chạy lại không lỗi, không dòng trùng.
  Các test có danh sách version thêm version mới.
- **`rules.ts`**: `fetchPasswordRules` cho cùng kết quả và cùng số câu query như trước (test có sẵn xanh nguyên).
  `fetchLockoutRule`: không policy nào có luật → `null`; chỉ mặc định có → luật của mặc định; access policy có + mặc
  định có → nhỏ nhất / lớn nhất; access policy gán policy không có luật + mặc định có → luật của mặc định (FR-004);
  dòng chỉ có một cột → không tham gia; 0 như rỗng; user `provider` khác `default` → `null`; DB không có cột → `null`.
- **`lockout.ts`** (`RATE_LIMITER_STORE=memory`):
  - `isLocked`: rỗng, quá khứ → `false`; tương lai → `true`; giá trị dạng chuỗi và dạng số của SQLite.
  - `registerFailedLogin`: không luật → không gọi limiter, không UPDATE; lần 1..N-1 → không UPDATE; lần N → một UPDATE
    `bo_locked_until` ≈ now + phút, key bị xóa, một dòng `warn` không có email; luật giảm xuống dưới số đã sai → khóa ở
    lần kế; `customDuration` đúng số giây, lần sai sau không dời thời hạn (FR-010), hết hạn thì đếm lại từ 1 (xác nhận [Unverified] của R2); limiter ném lỗi →
    không ném ra ngoài, có dòng `error`.
  - `clearLockout`: một UPDATE cho các id, xóa key từng id.
- **`authentication.service.test.ts`**:
  - Đang khóa: `InvalidCredentialsError`, `stall` được gọi với cùng tham số như nhánh sai mật khẩu, `emitStatus('fail')`
    chạy, không gọi `consumeLoginAttempt`, không gọi `provider.login`, không đọc luật.
  - Sai mật khẩu → `registerFailedLogin` một lần; OTP sai → một lần; thiếu OTP → không lần nào và không xóa bộ đếm.
  - Thành công: xóa key; `bo_locked_until` cũ → có trong câu UPDATE `last_access`; rỗng → câu UPDATE như trước 038.
  - Không luật, không khóa: số câu query của một lần đăng nhập thành công bằng trước 038.
  - Provider khác `default`: không kiểm khóa, không đếm.
- **`passkey.service.test.ts`**: đang khóa → từ chối qua `refuse`, không `consumeLoginAttempt`; xác minh thất bại →
  `registerFailedLogin`; thành công → bộ đếm xóa.
- **`users.service.test.ts`**: `updateMany` có `password` → `clearLockout(keys)` sau khi lưu, kể cả người gọi không
  phải admin; không có `password` → không gọi; payload có `bo_locked_until` → `InvalidPayloadError`.
- **Controller unlock** (supertest như `backoffice-sessions.controller.test.ts`): 204; 401; 403 không admin; 403 `:pk`
  lạ và sai dạng; `res.locals.cache` là `false`; một dòng `info`; cache dữ liệu được xóa khi `CACHE_AUTO_PURGE` bật.
- **`backoffice-password-policies.service.test.ts`**: hai cột trong khoảng → lưu; 101, 1441, số âm, số lẻ → lỗi ở ô
  đó; chỉ một cột > 0 (tạo, và sửa một cột khi dòng đang lưu thiếu cột kia) → lỗi ở ô còn thiếu; cả hai rỗng hoặc 0 →
  lưu.
- **`sync/state`**: state của `password_policy` có hai cột; không kind nào đọc `directus_users`.

## Unit web (Vitest `unit` + `browser`)

- `PasswordPolicyItemRoute`: hai ô có nhãn, min/max, note; lỗi API hiện dưới đúng ô; axe sạch ở sáng và tối (browser).
- `UserItemRoute`: `available` + `bo_locked_until` tương lai → notice có ngày và nút; quá khứ, rỗng, `available` sai
  (Directus, không admin) → không có; bấm nút → một POST đúng path, `loading`, 204 → notice mất + toast; lỗi → notice
  còn + toast lỗi; bàn phím tới được nút. Axe của notice đo ở E2E (trình duyệt thật, sáng và tối), không ở happy-dom.
- Danh sách request cho phép (`fetch.ts`) có #259.

## Parity (`tests/parity/src/auth/lockout.test.ts`, Postgres; ca giảm chạy ở SQLite, MySQL)

Dùng helper của `login-attempts.test.ts`. Mỗi ca tạo user và password policy riêng, dọn sau ca.

1. Không luật: `login-attempts.test.ts` có sẵn xanh nguyên văn, không sửa file đó.
2. Luật 3 lần / 60 phút: 3 lần sai rồi đúng mật khẩu → Backoffice 401 `INVALID_CREDENTIALS` (D-222), Directus 200
   (D-222.1); câu trả lời 401 của Backoffice giống câu trả lời sai mật khẩu ở body từng byte và ở header trừ header
   ngày giờ (FR-012). GraphQL `auth_login` qua `POST /graphql/system` trong lúc khóa: Backoffice trả cùng `errors` như
   khi sai mật khẩu, Directus trả token.
3. Sửa `bo_locked_until` về quá khứ (qua `PATCH /users` của Directus: test không ghi được file SQLite ở CI) →
   Backoffice 200.
4. Khóa lại, `POST /backoffice/users/:pk/unlock` bằng admin → 204, rồi đăng nhập 200; Directus 404 cho route đó
   (D-222.2); non-admin 403; không token 401; `status` của user và key `rlflx:<id>` trước và sau unlock bằng nhau
   (FR-021).
5. Passkey của user đang khóa → bị từ chối như đăng nhập passkey sai (ca nằm ở `auth/passkey.test.ts`, cạnh helper
   passkey).
6. Trong lúc khóa: 5 lần thử nữa → `bo_locked_until` không đổi, key `rlflx:<id>` của `auth_login_attempts` không tăng.
7. `auth_login_attempts = 5`, luật 3/60: 3 lần sai → khóa, `status` vẫn `active`; không luật, cùng setting: lần thử
   thứ 6 → `suspended` ở cả hai app.
8. Số lần khóa bằng `auth_login_attempts` (3 và 3): lần sai thứ 3 → khóa, `active`; hết khóa (sửa DB) rồi sai một lần →
   `suspended`. Lớn hơn (5 và 3): `suspended` ở lần thử thứ 4, `bo_locked_until` rỗng.
9. Phiên có trước lúc khóa: `/auth/refresh` 200, `GET /users/me` 200 ở cả hai app; static token 200 ở cả hai app; API
   token có tên 200 ở Backoffice.
10. OTP: user bật TFA, mật khẩu đúng + OTP sai N lần → khóa; thiếu OTP → không đếm.
11. Đặt mật khẩu mới cho user đang khóa qua `PATCH /users/:id` → đăng nhập bằng mật khẩu mới 200.
12. Luật hiệu lực: mặc định 3/60, access policy gán policy không có luật → khóa ở lần 3; access policy 2/10 + mặc định
    3/60 → khóa ở lần 2, thời gian khóa 60 phút (±1 phút). Gỡ luật khi user đang khóa → đúng mật khẩu vẫn 401,
    `bo_locked_until` không đổi (FR-006).
13. Thời gian (SC-003), theo `auth/stall.test.ts`: chỉ ở bộ `full` trên Postgres, `auth_login_attempts: null`, không
    luật khóa nào có hiệu lực; 50 lần mỗi nhánh ở Backoffice: user có `bo_locked_until` tương lai (đặt qua `hostDb`) +
    đúng mật khẩu, và user khác + sai mật khẩu; hai trung vị lệch không quá 50 ms (chủ dự án 2026-12-05, thay 5 lần /
    100 ms).
14. Không activity, không revision sau khi khóa và mở khóa (đếm dòng trước và sau).
15. `GET /fields/directus_users/bo_locked_until` cho cùng `meta` (ẩn, chỉ đọc, hai nhãn, `special: cast-timestamp`) ở hai app; `/server/specs/oas`
    và introspection GraphQL có sẵn xanh nguyên (hai app đọc cùng cột của DB dùng chung) [Inference].
16. `PATCH /users/:id` với `bo_locked_until`: Backoffice 400 `INVALID_PAYLOAD`, Directus 200 (D-222.4).
17. `auth/password-policies.test.ts`, khối `routes (D-218)`: Backoffice tạo, đọc, sửa policy với `lockout_attempts`,
    `lockout_minutes`; chỉ một cột > 0 → 400 `FAILED_VALIDATION` ở ô còn thiếu; Directus 404 cho cùng request.
- `sync/password-policies.test.ts` (file của 035 về password policy trong sync, thay `sync/diff.test.ts`): thêm ca đổi luật khóa ở nguồn → một dòng `password_policy` "changed"; apply → đích có hai cột.
- Vendor: Postgres, SQLite, MySQL ở CI; MariaDB, MSSQL, Oracle, CockroachDB chỉ ở `nightly.yml` (chạy tay), không đo ở
  038 trừ khi chủ dự án yêu cầu.
- `bootstrap`: dump có ba cột và dòng field; `cli.test.ts`, `cross.test.ts` cập nhật danh sách `bo_*`.
- `accepted-differences.ts`: D-222..D-222.4 loại `doc` (duyệt 2026-12-05).

## Deploy (`tests/parity/src/deploy`)

- File mới `lockout.test.ts`, một ca trên 3 replica dùng chung Redis: N lần sai rải qua lb → khóa đúng ở lần N (FR-018).

## E2E (`apps/web-e2e`)

- `users-lockout.spec.ts`: `proxy-api`: admin đặt luật ở form password policy, gán làm mặc định; user sai N lần; đúng
  mật khẩu → form báo sai thông tin đăng nhập; admin mở trang user → notice có ngày, axe sạch ở sáng và ở tối khi notice đang hiện; Unlock → notice mất; user đăng
  nhập được. `proxy-directus`: hai ô luật và notice không có (set `bo_locked_until` tương lai qua DB). `cors`: như
  `proxy-api`, rút gọn tới bước notice + Unlock.
- `settings-password-policies.spec.ts`: thêm hai ô (lưu, đọc lại, lỗi khi chỉ điền một).
- `settings-parity-ui.spec.ts`, payload suites: không đổi [Inference; chạy xác nhận].

## Benchmark

- `benchmark-auth` (`POST /auth/login`, `POST /auth/refresh`): chạy sau khi làm; không chỉ số nào tệ hơn Directus quá
  10%. Không thêm kịch bản.
