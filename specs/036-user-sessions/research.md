# Research: Quản lý phiên đăng nhập (036)

Đọc code ngày 2026-12-04 và 2026-12-05, chưa chạy thử. Mục ghi [Inference] hoặc [Unverified] phải có test xác nhận ở
lượt implement (contracts/tests.md ghi ca nào kiểm).

## R1. Migration riêng `20261205A`: hai cột thời điểm trên `directus_sessions`

- **Decision**: file `apps/api/src/database/backoffice-migrations/20261205A-add-session-dates.ts` thêm
  `bo_date_created` và `bo_last_used` (Knex `timestamp`, `nullable()` ghi rõ) trên `directus_sessions`, kèm một dòng
  `directus_fields` cho mỗi cột: `interface: 'datetime'`, `readonly: true`, `hidden: true`, `width: 'half'`, `special`
  rỗng, `translations` en-US/vi-VN ("Signed In" / "Đăng nhập lúc", "Last Used" / "Dùng lần cuối"). Theo đúng khuôn
  `20261101A` (cột `bo_passkey`): `hasColumn` + `try/catch` cho hai tiến trình chạy cùng lúc, chèn dòng field khi chưa
  có, xóa dòng trùng giữ dòng đầu. Chỉ `up`.
- **Rationale**: clarify 2026-12-05 câu 1; Nguyên tắc II (3.2.0) cho cột `bo_*` trên bảng `directus_*` kèm dòng
  `directus_fields`. Dòng field giữ cho Data Model của hai app không ghi cột là "Database Only" (chủ dự án 2026-11-01,
  ghi ở `backoffice-migrations/index.ts:6`). `nullable()` ghi rõ vì MySQL 5.7 cho cột timestamp thứ hai NOT NULL
  (comment ở `20261101A`).
- **Alternatives considered**: bảng riêng `backoffice_session_dates` khóa theo token: token đổi sau mỗi lần gia hạn nên
  phải chép dòng ở cùng ba chỗ, thêm một bảng và một lần ghi; bác. `special: date-created`: chỉ có nghĩa với
  `ItemsService`, dòng phiên ghi bằng Knex; bác.
- **Phải sửa theo**: `backoffice-migrations/index.ts`, các test có danh sách version
  (`apps/api/src/database/validate-migrations.test.ts`, `tests/parity/src/bootstrap/cross.test.ts`,
  `tests/parity/src/deploy/backoffice-migrations.test.ts`), danh sách field `bo_*` của
  `tests/parity/src/bootstrap/cli.test.ts:206` (bài học 034).
- [Inference] Kiểu `timestamp` của Knex cho cùng kiểu cột với `expires` (seed `12-sessions.yaml` ghi `type: timestamp`);
  parity `schema/overview.test.ts` phải xanh nguyên vì hai app đọc cùng cột và cùng dòng field.

## R2. Ghi hai cột ở ba chỗ ghi dòng phiên (code port bị sửa)

- **Decision**: trong `apps/api/src/services/authentication.service.ts`, mỗi chỗ một comment
  `Backoffice (spec 036, D-220)`:
  1. `finishLogin`, insert ở `:339`: thêm `bo_date_created: now`, `bo_last_used: now` (cùng một `Date`).
  2. `refresh`, câu select ở `:393`: thêm `session_bo_date_created: 's.bo_date_created'` cạnh `session_bo_passkey`.
  3. `refresh` kiểu refresh token, update ở `:483`: thêm `bo_last_used: new Date()`.
  4. `updateStatefulSession`, insert ở `:590`: thêm `bo_date_created: sessionRecord['session_bo_date_created'] ?? null`,
     `bo_last_used: new Date()`.
- **Rationale**: FR-036, FR-037. Không thêm câu truy vấn nào: các giá trị đi cùng insert/update có sẵn.
- **Không sửa**: nhánh "đã gia hạn rồi" của `updateStatefulSession` (`:551`, chỉ kéo dài hạn của dòng mới);
  `shares.service.ts:121` (phiên share không cần giá trị, FR-038); `logout`; `verify-session-jwt.ts`.
- **Alternatives considered**: cập nhật `bo_last_used` ở mỗi request (trong `verifySessionJWT`): một lần ghi DB cho mỗi
  request có cookie phiên, hoặc một bộ giãn nhịp trong process (Nguyên tắc VII); bác, spec FR-037 đã nêu rõ.
- **Giới hạn cần chủ dự án biết** [Inference]: app web gia hạn phiên khi tải trang (`apps/web/src/auth.ts:117`) và
  trước khi cookie phiên hết hạn (`apps/web/src/api/sdk.ts:92`); `SESSION_COOKIE_TTL` mặc định `1d`. Một tab mở liên
  tục vì vậy chỉ cập nhật "lần dùng cuối" khoảng một lần mỗi ngày; mỗi lần tải lại trang thì cập nhật ngay. Ghi ở bảng
  "Điểm chủ dự án duyệt" của plan (duyệt 2026-12-05).
- Dòng do DR ghi không có hai cột (DR nêu tên cột khi insert): rỗng. DR gia hạn kiểu cookie tạo dòng mới nên mất cả
  hai giá trị; DR gia hạn kiểu refresh token giữ dòng nên `bo_date_created` còn, `bo_last_used` cũ [Inference, parity
  kiểm ca DR tạo phiên].

## R3. Mã của phiên: sha256 của token, tính lúc đọc

- **Decision**: `id = sha256(token)` dạng hex (64 ký tự), `node:crypto`, không lưu. Thu hồi: đọc các dòng thuộc danh
  sách của user (R4), tính mã từng dòng, so với mã gửi lên.
- **Rationale**: FR-006 (từ mã không suy ra token: token là 64 ký tự ngẫu nhiên của `nanoid`), và FR-030: phiên do DR
  tạo cũng phải thu hồi được, mà DR không ghi cột `bo_*` nào. Cột mã cố định vì vậy vẫn cần đường dự phòng theo token
  cho dòng của DR: nhiều code hơn.
- **Hệ quả**: mã đổi sau mỗi lần gia hạn. Thu hồi bằng mã cũ nhận câu trả lời "không có" (R5) và web tải lại danh sách
  (FR-009, FR-015).
- **Alternatives considered**: cột `bo_id` cố định (bác, lý do trên); mã hóa token bằng `SECRET` (lộ token nếu lộ
  `SECRET`, không lợi gì hơn hash); bác.

## R4. Dòng nào thuộc danh sách, phiên nào là phiên đang dùng, xóa dòng nào

- **Decision** (một module thuần `apps/api/src/auth/sessions/sessions.ts`, nhận `knex`):
  - Danh sách của user U: `user = U`, `share IS NULL`, `expires >= now`, `next_token IS NULL`, sắp theo `expires` giảm
    dần. Dòng cũ của một phiên đang trong grace period có `next_token` nên không hiện; dòng mới của nó hiện (FR-005).
  - Chuỗi của một phiên: khi phiên được gia hạn kiểu cookie nhiều lần trong grace period, các dòng nối nhau qua
    `next_token` (A → B → C). Dòng cuối là dòng không còn `next_token`; "chuỗi của C" là C cộng mọi dòng tới được C
    qua `next_token` (tìm lặp `next_token IN (tập)` tới khi không thêm, tối đa bằng số dòng của user).
  - Phiên đang dùng: `S = accountability.session`; đi theo `next_token` từ `S` tới dòng cuối C (request gửi bằng
    cookie cũ trong grace period vẫn trỏ về đúng dòng hiện trong danh sách). Người gọi không có `session` (access
    token JSON, static token): không dòng nào là `current` (FR-025).
  - Thu hồi một mã: chỉ khớp với dòng không có `next_token` (dòng có trong danh sách). Mã của một dòng cũ, kể cả khi
    dòng đó còn trong grace period (danh sách đã cũ sau khi thiết bị kia gia hạn), trả 403 như mã lạ (FR-015). Dòng
    khớp có token T: `DELETE WHERE user = U AND share IS NULL AND token IN (chuỗi của T)` (FR-005, FR-013).
  - "Mọi phiên khác" của mình: giữ chuỗi của C (dòng cuối và mọi dòng cũ trỏ tới nó, dù người gọi dùng cookie mới
    hay cookie cũ), xóa các dòng khác của U có `share IS NULL`; không có `session` thì xóa hết (FR-025, clarify
    câu 4).
  - "Mọi phiên" của user khác (admin): `DELETE WHERE user = U AND share IS NULL`.
- **Rationale**: đọc `updateStatefulSession` (`authentication.service.ts:545`–`:603`) và `verify-session-jwt.ts`: dòng
  cũ còn được chấp nhận tới hết `SESSION_REFRESH_GRACE_PERIOD` (mặc định `10s`), nên chỉ xóa dòng mới là chưa đủ.
  `verifySessionJWT` không đi theo `next_token`: mọi dòng còn hạn của chuỗi đều dùng được. App web gia hạn mỗi lần tải
  trang (`apps/web/src/auth.ts:117`), nên tải lại hai lần trong 10 giây đã tạo chuỗi ba dòng (sửa khi
  `/speckit.analyze` 2026-12-05, I1, I2: bản trước chỉ xóa dòng khớp và dòng trỏ thẳng tới nó, bỏ sót dòng đầu của
  chuỗi ba dòng và dòng sau của một mã cũ; "mọi phiên khác" bỏ sót dòng cũ của phiên đang dùng).
- **Giới hạn đã chấp nhận** (shortcut): một lần gia hạn chạy đúng lúc thu hồi (giữa câu đọc và câu `DELETE`) có thể
  thêm dòng mới sau khi xóa; khi đó phiên còn sống tới lần thu hồi sau. Chặn hẳn cần khóa dòng ở mọi vendor; khoảng hở
  vài mili giây, không đáng thêm khóa ở 036.
- Dòng share có `user` rỗng (`shares.service.ts:121` không ghi `user`), nên lọc theo `user` đã loại chúng;
  `share IS NULL` giữ thêm cho chắc (FR-002, SC-006).
- Không dùng `UsersService.clearUserSessions` (`users.service.ts:110`): hàm `private`, và sửa nó là sửa code port.
- **Alternatives considered**: hiện cả hai dòng trong grace period và để người dùng tự hiểu; bác (FR-005).

## R5. Route, mã lỗi, cache

- **Decision**: controller mới `apps/api/src/controllers/backoffice-sessions.controller.ts`, sáu route dưới
  `@Controller('backoffice')`, các route `me` đứng trước `:pk` như controller passkey:

  | Route | Ai | Trả |
  |---|---|---|
  | `GET users/me/sessions` | mọi user đã đăng nhập | 200 `{ data: Session[] }` |
  | `DELETE users/me/sessions/:id` | chủ phiên | 204; phiên đang dùng → 400 `INVALID_PAYLOAD`; mã lạ, mã cũ, mã của người khác → 403 `FORBIDDEN` |
  | `DELETE users/me/sessions` | chủ phiên | 204 (mọi phiên khác) |
  | `GET users/:pk/sessions` | admin | 200; user không tồn tại → 403 |
  | `DELETE users/:pk/sessions/:id` | admin | 204; mã lạ → 403 |
  | `DELETE users/:pk/sessions` | admin | 204 (mọi phiên của user đó) |

  Không user (public, share) → 401 `INVALID_CREDENTIALS` như `me()` của controller passkey; có user mà không admin ở
  route `:pk` → 403. Khi `:pk` là chính người gọi, route `:pk` chạy theo luật `me` (FR-020): admin không tự xóa phiên
  đang dùng bằng đường này.
- **403 thay cho 404 của bản nháp trong guide**: cùng cách với passkey (`passkey.service.ts:146`: "403 for another
  user's id or none") và với quy ước của DR cho item không có hoặc không được phép. FR-015 chỉ đòi cùng một câu trả lời.
- **Cache**: hai `GET` đặt `res.locals['cache'] = false` (mẫu `backoffice-passkeys.controller.ts:64`). Cache câu trả
  lời dùng chung khóa theo user, không theo phiên, nên `current` sẽ sai nếu được lưu (FR-022). [Inference] Không cần
  chặn lượt đọc cache: không app nào ghi key của route này (Backoffice không ghi, DR trả 404 và không lưu lỗi).
- **Không ghi activity, không phát sự kiện** (clarify câu 2): xóa dòng bằng Knex. `emitter` trong
  `authentication.service.ts` chỉ được gọi ở `:87`, `:122`, `:316`, `:501` (đăng nhập và các filter của token); đăng
  xuất hiện nay cũng không phát sự kiện nào, nên flow và extension không mất gì.
- **Không gọi `logout` của provider**: hàm này chỉ có một định nghĩa rỗng ở `apps/api/src/auth/auth.ts:66`.
- **Log**: một dòng `info` cho mỗi lần thu hồi, có id người gọi, id chủ phiên và số dòng xóa; không token, không mã.
- **Đăng ký**: thêm controller vào `app.module.ts`. Không provider mới (logic ở module thuần của R4, như
  `auth/password-policy/*` của 035), controller chỉ kiểm quyền và gọi hàm.

## R6. Dạng câu trả lời

- **Decision**: mỗi phần tử: `id` (R3), `ip`, `user_agent`, `origin`, `expires`, `date_created`, `last_used`, `passkey`
  (boolean), `current` (boolean). Thời điểm là chuỗi ISO hoặc `null`. Không `token`, không `next_token`, không `user`,
  không `share`. Phần tử `current` đứng đầu, sau đó theo `expires` giảm dần.
- **Chuẩn hóa thời điểm** [Unverified, test đơn vị kiểm]: driver trả `Date` (Postgres, MySQL), số mili giây hoặc chuỗi
  (SQLite; `auth/password-policy/history.ts:43` đã xử lý số). Hàm chuẩn hóa nhận `Date`, số, chuỗi số và chuỗi ngày.
  Hàm `toIso` của `passkey.service.ts:64` không xử lý số nên không dùng lại nguyên.
- `passkey`: `Boolean(row.bo_passkey)` vì MySQL và SQLite trả `1`/`0`.
- Tên `date_created`, `last_used` trùng với câu trả lời passkey (`use-passkeys.ts`), để web dùng chung cách hiện.

## R7. Web: composable, card, cách hiện thiết bị

- **Decision**:
  - `apps/web/src/composables/use-sessions.ts`: `sessions`, `loading`, `error`, `available`, `load`, `revoke(id)`,
    `revokeOthers()`; đường dẫn `me` khi là trang của mình, `:pk` khi là user khác (như `use-passkeys.ts`). Không
    composable probe riêng: lượt `GET` đầu là probe; 404 → `available = false`, card ẩn, không báo lỗi (FR-029); lỗi
    khác → trạng thái lỗi trong card.
  - `apps/web/src/modules/users/components/UserSessions.vue`, đặt sau `<UserPasskeys>` trong `UserItemRoute.vue:477`
    với cùng props (`userId`, `isCurrentUser`); hiện khi `isCurrentUser || userStore.isAdmin` và `available`; mọi
    provider (FR-008).
  - `apps/web/src/utils/user-agent.ts`: hàm thuần rút tên trình duyệt (Edge, Opera, Chrome, Firefox, Safari) và hệ
    điều hành (Windows, macOS, iOS, Android, Linux) từ chuỗi user agent, không dependency; không nhận ra thì trả rỗng
    và card ghi "Không rõ"; chuỗi đầy đủ ở `title` (mặc định của spec, chưa hỏi ở clarify).
  - Thu hồi nhận 403: tải lại danh sách và hiện thông báo "phiên không còn" (FR-009).
- **Design-system** (Nguyên tắc XII): card dùng nguyên recipe Card và BoTable của Q-47 (Passkeys) và hộp thoại xác
  nhận Q-19; nhãn dùng `BoChip`. Hai điểm Q-47 không có và tôi KHÔNG tự chọn: (a) ô "Thiết bị" có hai dòng (tên thiết
  bị kèm nhãn, bên dưới là IP và origin) để bảng vừa cột form 47.375rem thay vì sáu cột; (b) nút "Đăng xuất mọi phiên
  khác" ở đầu card. Ghi thành recipe **Q-54** trong contracts/web.md, design owner duyệt 2026-12-05. Q-53 đã
  dùng ở 035 (`component-specs.md:2246`); ghi chú "Q-53" trong guide đã sửa.
- **Alternatives considered**: sáu cột riêng (tràn cột form ở 1280 px); thư viện đọc user agent (dependency mới cho vài
  dòng regex); bác.

## R8. Parity

- **Decision**: `tests/parity/src/auth/sessions.test.ts`, thêm vào bộ rút gọn ở `tests/parity/src/suite.ts` (cạnh
  `auth/passkey.test.ts`); `tests/parity/accepted-differences.ts` thêm D-220 và D-220.1 loại `doc` (như D-217: route
  chỉ có ở Backoffice, test từng app). Danh sách ca ở contracts/tests.md.
- Đọc và chờ thay đổi của bảng phiên bằng DB của host, không qua API có cache (bài học 009).
- Profile `bootstrap`: dump có hai cột và hai dòng field; `cli.test.ts` thêm hai tên field.

## R9. E2E

- **Decision**: `apps/web-e2e/src/users-sessions.spec.ts`; `helpers/allowed-paths.ts` và
  `apps/web/src/test-utils/fetch.ts` thêm sáu request (id kế tiếp sau 245).
  - `proxy-api`: hai browser context cùng một user; context một thấy hai dòng, dòng của mình có nhãn "Thiết bị này";
    thu hồi dòng kia; context hai bị đưa về trang đăng nhập ở lần điều hướng kế tiếp; admin đăng xuất mọi phiên của một
    user; axe ở card và hộp thoại, sáng và tối.
  - `proxy-directus`: card không hiện, lượt `GET` nhận 404.
  - `cors`: [Unverified] web ở `localhost:8181` gọi API ở `127.0.0.1:8163` (`playwright.config.ts:5`); chưa đọc
    `helpers/config.ts` để biết đó là API nào. Lượt web đọc rồi viết ca tương ứng (card hiện nếu là Backoffice).
- [Unverified] Bộ E2E coi `console.error` là lỗi; lượt `GET` nhận 404 ở `proxy-directus` có thể ghi lỗi tải tài nguyên.
  034 và 035 đã có probe nhận 404 ở cấu hình này (`helpers/api.ts:82`); lượt web làm theo đúng cách đó.

## R10. Docs 033

- **Decision**: mục "Phiên đăng nhập" / "Sessions" trong `apps/web/src/docs/content/guides/users.md` và
  `content/en/guides/users.md`; sáu operation và schema `BackofficeSessions` trong
  `apps/web/src/docs/api/supplement/backoffice.yaml`, chữ tiếng Anh trong `supplement/en.json`, chạy
  `sync-docs-api.mjs` để sinh lại file JSON. Không ảnh mới.
- `check-brand` quét cả `.md`, `.yaml`, `.json`: phần docs không được có chữ Directus.

## R11. Hai lượt

- **Decision**: lượt 1 API (R1–R6, R8); lượt 2 web (R7, R9, R10, recipe Q-54, đóng spec). Lượt 2 chỉ bắt đầu khi CI của
  lượt 1 xanh và Q-54 được duyệt.

## Điều đã kiểm bằng đọc code, thay cho [Inference] của spec

- Access token JSON không bị kiểm theo dòng phiên: `get-accountability-for-token.ts:28` chỉ gọi `verifySessionJWT` khi
  payload có `session`, và `session` chỉ được thêm ở chế độ phiên (`authentication.service.ts:313`, `:480`). Vẫn cần
  ca parity (chưa chạy).
- Đăng xuất hiện nay không phát sự kiện flow/extension (R5).

## Kết quả đo ở lượt 1 (2026-12-05)

- Parity `src/auth/sessions.test.ts` trên Postgres (máy local, image build từ `main` + thay đổi lượt 1): 21/21 xanh ở lần
  chạy đầu. Các điểm [Inference] của R2 đã đo: Directus gia hạn kiểu refresh token một phiên của Backoffice thì dòng giữ
  `bo_date_created` và `bo_last_used` cũ; Directus gia hạn kiểu cookie thì dòng mới có hai giá trị rỗng; phiên Directus
  tạo có hai giá trị rỗng và thu hồi được ở Backoffice (cookie đó 401 ở Directus). Access token JSON của một phiên đã thu
  hồi còn dùng được ở cả hai app; refresh token của nó 401 ở cả hai app (`parity()` không khác).
- Chuỗi gia hạn trong grace period (A → B hai lần cùng cookie cũ, rồi B → C) đúng như R4: danh sách một dòng, thu hồi xóa
  ba dòng, ba cookie 401; mã đọc trước lần gia hạn → 403.
- Unit: DB test SQLite của `createAuthDb` (`apps/api/test/directus-db.ts`) thêm hai cột: từ 036 mọi lần đăng nhập và gia
  hạn ghi chúng, nên 17 ca có sẵn của `auth.controller.test.ts` và `backoffice-passkeys.controller.test.ts` đỏ khi DB
  test thiếu cột. Trên DB thật `start` dừng khi thiếu migration `20261205A` (`validate-migrations`), nên không có đường
  nào ghi vào bảng thiếu cột.
- SQLite trả timestamp dạng số mili giây hoặc chuỗi `YYYY-MM-DD HH:MM:SS`: `toIso` dùng lại `toDate` của 035 và nhận thêm
  chuỗi số; unit kiểm cả năm dạng.
- Bộ parity có sẵn trên Postgres (`auth/{login,login-db,refresh,logout,passkey,shares,temporary-password,
  password-policies,password,token-matrix,user-status}`, `schema/overview`, `schema-management/crud`,
  `graphql/{schema,system}`, `server/oas`): 200 xanh, 6 đỏ ở phần "rows written" của `login-db` và `refresh` (dòng phiên
  Backoffice có hai thời điểm, Directus `null`). Chủ dự án chọn 2026-12-05: `auth/db-effects.ts` bỏ hai cột khỏi dòng
  phiên khi so, không mã D mới (ghi trong lý do của D-220); giá trị của chúng do `auth/sessions.test.ts` kiểm.
- Sau khi sửa: Postgres `auth/{login-db,refresh,sessions}` 55/55; profile `bootstrap` (`src/bootstrap`, gồm `cli` với hai
  field `bo_*` mới và `cross` với hai cột, hai dòng field) 72 qua, 3 bỏ qua (ca chỉ MySQL). MySQL và SQLite
  (`PARITY_SUITE=reduced`, `auth/{sessions,login,login-db,refresh,logout,passkey}`, `schema/overview`): 106 và 105 qua
  (bỏ qua 10 và 11 là ca chỉ `full`); `auth/sessions` 21/21 ở cả hai: thời điểm đọc ra chuỗi ISO, `passkey` boolean.
  Chưa chạy cả bộ `reduced` trên MySQL, SQLite và cả bộ `full` trên Postgres ở máy local (CI chạy).
- CI của lượt 1 (6cd775fc, CI 47398529910, runner GitHub-hosted): parity Postgres/MySQL/SQLite (`full` và `reduced`),
  `bootstrap`, `deploy`, e2e-web xanh; ba job đỏ không do code của 036 mà do môi trường hoặc thiếu sót đi kèm: `quality`
  (`apps/web/scripts/sync-docs-api.test.ts` đòi mỗi route `/backoffice/*` có mục trong docs supplement: phần T048 làm
  sớm ở a7bf2dd1), `security` (GHSA-hrxw-jjj6-2g2j của DOMPurify: lên 3.5.1, chủ dự án duyệt 2026-12-05), `deploy-k8s`
  (ubuntu-latest là ubuntu-26.04 với containerd image store, `kind load docker-image` hỏng với image nhiều platform:
  `kind-test.sh` lưu một platform rồi `kind load image-archive`). CI 47409647046 của a7bf2dd1 xanh; `deploy` đỏ một lần ở
  `tus.test.ts` ("goes on at another instance after the one of the last chunk stops", hết 120 s, replica 2 chỉ được bật
  lại sau đó nên `extension-upload.test.ts` đỏ theo), xanh khi chạy lại job; [Inference] flake: commit không chạm API,
  CI trước cùng code API xanh, helper `tus()` không có timeout cho từng request.
- `benchmark-auth` (analyze M4) chạy trên a7bf2dd1 (run 47423579531), so với run 46333502241 (2026-11-30, trước 036);
  Directus / Backoffice: login p95 505.1 / 505.3 ms, 17 / 17 req/s, CPU 190.7 / 191.6 ms/req (trước: 506.4 / 505.6,
  15 / 15); refresh (json) p95 441.1 / 406.5 ms, 238 / 231 req/s, CPU 4.37 / 3.95 (trước: 13.4 / 14.6 ms, 248 / 261);
  `tfa/generate` p95 6.3 / 7.9 ms, 336 / 331 req/s. Không chỉ số nào tệ hơn Directus quá 10% (lệch lớn nhất: refresh
  req/s −2.9%); cả ba dòng "ok". Lần đo login đầu đỏ vì Directus trả 4 lỗi 500 trong 2000 request, Backoffice không lỗi.
  p95 của refresh tăng ở cả hai app so với 2026-11-30: [Inference] do runner (ubuntu-26.04), không do hai cột ghi thêm.

## Kết quả ở lượt 2 (2026-12-05)

- R9 `cors`: web ở `localhost:8181` gọi API Backoffice, nên spec chạy ba ca của Backoffice (danh sách và thu hồi, admin,
  user không phải admin); `proxy-directus` chạy ca card ẩn. `users-sessions.spec.ts` xanh ở `proxy-api` (chromium-768,
  chromium-1280), `proxy-directus` và `cors` (CI 47423677862 của f53cc419).
- R9 `console.error`: lượt `GET` 404 ở `proxy-directus` không làm đỏ kiểm console chung (ca "no Sessions card when the
  API is Directus" xanh), như probe của 034 và 035.
- `quality` của CI 47423677862 đỏ một lần ở `content/keyboard.browser.test.ts` (độ rộng cột qua menu đầu cột: 12 s trên
  runner, 440 ms ở máy; file đó xanh 12/12 ở máy với code lượt 2, gồm các ca focus của hộp thoại); [Inference] flake của
  runner tải cao như CI 39103368273 và 39603142732.
