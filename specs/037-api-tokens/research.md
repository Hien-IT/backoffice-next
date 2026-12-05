# Research: 037 API token có tên

Đọc code ngày 2026-12-05, chưa chạy thử. [Inference] = suy ra từ code, có test xác nhận ở `contracts/tests.md`.
[Unverified] = chưa đọc hoặc chưa đo.

## R1. Migration riêng: bảng `backoffice_tokens`

- **Decision**: một migration riêng tạo bảng theo khuôn `20261101A-create-backoffice-passkeys.ts` (`hasTable`, `try` rồi
  kiểm lại khi hai process cùng chạy, không khóa ngoại, không dòng `directus_fields`). Version theo ngày viết migration:
  `20261205B` nếu viết trong ngày 2026-12-05 (`20261205A` đã dùng ở 036), ngày khác thì `<ngày>A`. Cột ở
  [data-model.md](./data-model.md). Bảng là system collection ẩn: một dòng trong
  `libs/system-data/src/collections/collections.yaml`, một tên trong danh sách loại khỏi GraphQL
  (`apps/api/src/services/graphql/schema/index.ts:54`), một tên trong danh sách ẩn của web
  (`apps/web/src/stores/collections.ts:36`).
- **Rationale**: Nguyên tắc II (3.2.0); đây là khuôn đã chạy trên 7 vendor và đã có test chạy lại.
- **Alternatives considered**: cột `bo_*` trên `directus_users` (chỉ được một token mỗi user); bảng có khóa ngoại tới
  `directus_users` (Directus thấy một ràng buộc lạ khi xóa user, 029 đã bỏ cách này ở D-207.2).
- **SchemaOverview dùng chung với Directus**: bảng không có dòng `directus_fields` nên không có `special` nào; cả hai
  app dựng cùng một overview cho nó từ cột trong DB, như `backoffice_passkeys` (bài học 035: chỉ `special` trên bảng
  `backoffice_*` mới làm overview lệch). Parity `schema/overview.test.ts` có sẵn phải xanh nguyên.
- **Ghi chú**: `date_created` đứng trước hai cột timestamp cho phép rỗng, và hai cột đó khai `nullable()` rõ ràng
  (MySQL 5.7 không có `explicit_defaults_for_timestamp` tự đặt NOT NULL cho cột timestamp thứ hai, ghi chú ở
  `20261101A`).

## R2. Dạng token và cách lưu

- **Decision**: giá trị = `bo_` + `crypto.randomBytes(32)` mã base64url (43 ký tự), tổng 46 ký tự, không có dấu chấm
  nên `isDirectusJWT` không nhận nhầm. DB chỉ lưu `token_hash` = sha256 dạng hex (64 ký tự, unique) và `hint` = 4 ký tự
  cuối của giá trị.
- **Rationale**: 256 bit ngẫu nhiên không dò được nên không cần hàm băm chậm; sha256 cho phép tra bằng một câu
  `WHERE token_hash = ?` trên index unique. Tiền tố cho phép bỏ qua lượt tra bảng mới với mọi token không phải của
  Backoffice. So khớp bằng index trên giá trị băm: thời gian tra không cho biết gì về giá trị token (kẻ dò chỉ điều
  khiển được đầu vào của sha256). `hint` lộ 4 trong 43 ký tự ngẫu nhiên; phần còn lại vẫn hơn 230 bit.
- **Alternatives considered**: argon2 như mật khẩu (mỗi request tốn hàng chục ms và không tra được bằng index); lưu
  nguyên văn như `directus_users.token` (trái FR-022); JWT ký bằng `SECRET` (không thu hồi từng token được nếu không
  tra DB, và Directus sẽ nhận nó).

## R3. Xác thực: chỗ sửa code port

- **Decision**: giữ đúng thứ tự của DR trong `apps/api/src/utils/get-accountability-for-token.ts`: JWT (`:25`), rồi
  `directus_users.token` (`:45`–`:52`). Chỉ khi lượt tra đó không thấy user mới gọi `findTokenUser(database, token)`
  của module mới `apps/api/src/auth/tokens/tokens.ts`; hàm này trả `undefined` ngay khi token không bắt đầu bằng
  `bo_`, nếu không thì chạy một câu `backoffice_tokens` join `directus_users` theo `token_hash`, lọc
  `directus_users.status = 'active'`, rồi so `expires` với giờ hiện tại trong JS (qua `toDate` của
  `auth/password-policy/history.ts`, hàm 036 đã dùng cho mọi vendor). Thấy thì phần dựng accountability phía dưới
  (`:58`–`:65`) chạy y như static token; không thấy thì `InvalidCredentialsError` như cũ. Phần sửa ở file port là ba
  dòng, ghi comment `Backoffice (spec 037, D-221.1)`.
- **Rationale**: static token hợp lệ và JWT không đi qua dòng mới nào (FR-016). Token sai không có tiền tố cũng không
  thêm câu query. Token có tên tốn hai câu (một lượt trượt trên index unique `directus_users.token`, migration
  `20211103A` của DR, rồi lượt trúng).
- **Alternatives considered**: tra bảng mới trước khi có tiền tố (đổi thứ tự của DR, và một static token trùng tiền tố
  sẽ tốn thêm một câu); tra bảng mới cho mọi token không thấy (mỗi token sai thêm một câu query).
- **Nơi gọi**: một chỗ, `apps/api/src/middleware/authenticate.ts:51`, sau hook `authenticate` của extension; REST,
  GraphQL, TUS, assets đều qua middleware này. Token đọc từ query, header, cookie ở
  `apps/api/src/middleware/extract-token.ts` (không sửa).

## R4. Biết người gọi dùng token có tên (clarify câu 1), không thêm dấu vào `Accountability`

- **Decision**: không thêm thuộc tính nào vào `Accountability` hay `res.locals`. Bốn route ghi (POST, PATCH, DELETE của
  `me`; POST, DELETE của `:pk`) gọi `isNamedToken(knex, req.token)`: token có tiền tố `bo_` và sha256 của nó có trong
  `backoffice_tokens` → 403 `FORBIDDEN`. Một câu query trên index unique, chỉ ở các route ghi và chỉ khi token có tiền
  tố.
- **Rationale**: lượt tra static token chạy trước, nên token có tiền tố mà không có trong bảng thì là static token (một
  user tự đặt static token `bo_...`): người đó vẫn quản lý token được. Không state mới, không đổi kiểu dùng chung, không
  sửa thêm file port.
- **Alternatives considered** (khối lệnh của guide gợi ý một dấu trên accountability hoặc `res.locals`): thuộc tính mới
  trên `Accountability` (kiểu dùng chung với extension và mọi service); `WeakSet` các object accountability (khó thấy
  khi đọc code); gán `req.namedToken` trong `authenticate.ts` (sửa thêm một file port và phải đổi kiểu trả về của
  `getAccountabilityForToken`).
- **Giới hạn**: luật này chỉ chặn route của 037. Token có tên vẫn có mọi quyền khác của user, gồm đặt static token
  hoặc đổi mật khẩu của chính mình khi một policy cho sửa `directus_users` (quyền tối thiểu của app không cho; spec,
  Edge Cases).

## R5. `last_used`: nhiều nhất một lần mỗi phút, không state trong process

- **Decision**: câu `select` của R3 đọc luôn `last_used`. Nếu rỗng hoặc cũ hơn 60 giây, `findTokenUser` phát một câu
  `UPDATE backoffice_tokens SET last_used = <now> WHERE id = ?` không chờ kết quả; lỗi chỉ ghi một dòng `warn` không kèm
  token. Trong vòng 60 giây không có câu ghi nào.
- **Rationale**: không thêm round trip ở đa số request; không bộ đếm trong process (Nguyên tắc VII: nhiều replica vẫn
  đúng, mỗi replica đọc giá trị trong DB). Vài request đồng thời ngay lúc quá 60 giây có thể cùng ghi: vô hại.
- **Alternatives considered**: ghi ở mọi request (một câu UPDATE mỗi request); `UPDATE ... WHERE last_used < ?` ở mọi
  request (vẫn một round trip); gom trong bộ nhớ rồi ghi định kỳ (state trong process, mất khi SIGTERM).

## R6. Route, mã lỗi, cache

- **Decision**: controller mới `apps/api/src/controllers/backoffice-tokens.controller.ts` theo
  `backoffice-sessions.controller.ts` (hàm `me`, `target`), bảy route ở [contracts/api.md](./contracts/api.md). Logic ở
  module thuần `auth/tokens/tokens.ts` nhận `knex` (list, create, rename, remove, `findTokenUser`, `isNamedToken`,
  `deleteTokensOfUsers`). Mã lỗi: không user → 401; `:pk` không phải admin, `:pk` lạ hay sai dạng, `:id` lạ, sai dạng
  hay của user khác, người gọi bằng token có tên ở route ghi → 403 `FORBIDDEN`; body sai → 400 `INVALID_PAYLOAD` (Joi,
  như controller passkey); quá 20 token → 400 `INVALID_PAYLOAD` với `reason` nêu giới hạn. Mọi câu trả lời đặt
  `res.locals.cache = false`; câu trả lời của POST thêm header `Cache-Control: no-store`.
- **Rationale**: đúng mã lỗi của 029 và 036 (403 cho id lạ để không lộ id có thật); không mã lỗi mới.
- **Số tối đa**: đếm rồi insert, không khóa. Hai lần tạo đồng thời khi còn một chỗ có thể vượt một token; ghi comment
  `shortcut:` ở code. Chấp nhận vì giới hạn là để chặn lạm dụng, không phải ràng buộc dữ liệu.
- **Alternatives considered**: `BackofficeTokensService extends ItemsService` như 025 (kéo theo permissions, activity,
  revisions mà clarify câu 4 không muốn; phải giấu cột băm như 035).

## R7. Response cache dùng chung

- **Decision**: không guard mới. Khóa cache có `user` và không có cách xác thực (`apps/api/src/utils/get-cache-key.ts:51`),
  nên request bằng token có tên dùng chung khóa với phiên và static token của cùng user: cùng user, cùng quyền, cùng
  câu trả lời. Các route của 037 không ghi cache (R6) nên cũng không đọc được gì từ cache.
- **Kiểm**: một ca parity đọc `/items` hai lần bằng token có tên ở cặp bật cache [Inference tới khi ca đó xanh].

## R8. Environment Sync (032)

- **Decision**: không sửa `apps/api/src/sync/`. Nguồn nhận `Authorization: Bearer` (`sync/source.ts:40`) qua middleware
  `authenticate` như mọi request, nên token có tên của admin ở nguồn chạy được [Inference]. Bảng token không có trong
  `sync/groups.ts`, nên state không chứa nó.
- **Kiểm**: một ca trong `tests/parity/src/sync/diff.test.ts` dùng token có tên của admin nguồn; một unit test khẳng
  định không group nào của `groups.ts` trỏ vào `backoffice_tokens`.

## R9. Xóa theo user

- **Decision**: thêm một lệnh xóa cạnh lệnh của passkey ở `UsersService.deleteMany`
  (`apps/api/src/services/users.service.ts:342`–`:345`), cùng cách kiểm `hasTable`. REST, GraphQL, flow và extension
  đều xóa user qua service này (comment của 029).
- **Giới hạn**: user bị xóa ở Directus để lại dòng mồ côi; dòng đó không xác thực được vì câu join của R3 không thấy
  user. Không dọn tự động (ngoài phạm vi).

## R10. Web

- **Decision**: `composables/use-tokens.ts` theo `use-sessions.ts` (lượt `GET` đầu là probe, 404 = ẩn);
  `modules/users/components/UserTokens.vue` trên recipe Q-54 (card) và Q-47 (menu dòng Rename/Delete, nút đầu card tắt
  khi tới giới hạn); đặt sau `UserSessions` ở `UserItemRoute.vue:486`. Không component mới: `BoTable`, `BoDialog`
  (`persistent`, `fallbackFocus`), `BoInput`, `BoSelect`, `BoDatePicker` (`type="date"`), `BoButton`, `BoChip`,
  `BoMenu`, `BoNotice`, `useClipboard`.
- **Chưa có recipe** (ghi thành Q-55 ở [contracts/web.md](./contracts/web.md), chờ design owner duyệt, không tự chọn):
  hộp thoại hiện giá trị bí mật một lần; ô chọn hạn dùng có "ngày tự chọn".
- **Hạn dùng**: web gửi `expires` là một thời điểm ISO hoặc `null`. N ngày = lúc tạo + N × 24 giờ; ngày tự chọn = 23:59:59
  của ngày đó theo giờ của trình duyệt; API chỉ kiểm `expires` ở tương lai.
- **Giá trị token**: chỉ nằm trong một `ref` của component tới khi hộp thoại đóng; không vào store, URL, log (như
  `SystemToken.vue`).

## R11. Parity, benchmark

- **Decision**: `tests/parity/src/auth/api-tokens.test.ts` trong bộ rút gọn của `suite.ts` (cạnh `auth/sessions.test.ts`),
  kiểm từng app như suite của 036; bốn mã D-221..D-221.3 loại `doc` trong `tests/parity/accepted-differences.ts`.
  Normalizer đã bỏ mọi collection `backoffice_*` theo tiền tố (`tests/parity/src/normalizers.ts:42`), không cần sửa.
  Các test có danh sách version hoặc bảng thêm bảng mới: `bootstrap/cli.test.ts`, `bootstrap/cross.test.ts`,
  `deploy/backoffice-migrations.test.ts`, `apps/api/src/database/validate-migrations.test.ts`.
- **Benchmark**: `benchmark-items` đã xác thực bằng static token (`tests/benchmark/src/seed-items.ts:123`), nên đo
  đường static token trước và sau lượt 1 bằng chính workflow đó (không tệ hơn Directus quá 10 %). Thêm một dòng chỉ
  Backoffice "GET /items (named token)" cùng cách dòng `?search=` của 030.

## R12. E2E, docs

- **E2E**: `apps/web-e2e/src/users-tokens.spec.ts` ở ba cấu hình; `helpers/allowed-paths.ts` và
  `apps/web/src/test-utils/fetch.ts` thêm bảy request (id 252–258, sau 251 của 036).
- **Docs 033**: mục "API token" sau "Phiên đăng nhập" trong `guides/users.md` (vi và en); một câu ở
  `guides/environment-sync.md` (vi và en); bảy operation trong `api/supplement/backoffice.yaml` + `en.json`, rồi
  `sync-docs-api.mjs` trong cùng commit với route (bài học 036: thiếu thì `quality` đỏ).

## R13. Hai lượt

Lượt 1 API (migration, module, chỗ sửa `get-accountability-for-token.ts`, controller, xóa theo user, parity, docs API
supplement, benchmark). Lượt 2 web (composable, card, chuỗi, E2E, guides, recipe Q-55 vào `component-specs.md`, ghi chú
"(037: ...)" ở spec 003, 015, 032, đóng spec).

## Điều đã kiểm bằng đọc code, thay cho [Unverified] của guide

- Chỗ đọc token: query `access_token`, header Bearer, cookie phiên ở `extract-token.ts`; một nơi gọi hàm xác thực.
  WebSocket không có transport (D-17), 037 không thêm gì.
- Response cache khóa theo user (`get-cache-key.ts:51`), không theo cách xác thực.
- Log HTTP che header `authorization`, `cookie` và `access_token` (`apps/api/src/logger/index.ts:101`,
  `redact-query.ts:8`).
- `directus_users.token` có index unique (migration `20211103A-set-unique-to-user-token.ts` của DR).
- Quyền tối thiểu của app không có quyền sửa `directus_users`.
- `BoDatePicker` nhận `type: 'date'`; `BoDialog` có `persistent` (Esc vẫn đóng) và `fallbackFocus`.

## Kết quả đo ở lượt 1

Đo trên máy dev ngày 2026-12-05 (macOS, Node 22.23.1), trước commit của lượt 1:

- `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web,benchmark`: xanh (chỉ các cảnh báo
  `vue/require-default-prop` có sẵn).
- Unit: `api/auth/tokens/tokens.test.ts` 14, `get-accountability-for-token.test.ts` 10,
  `backoffice-tokens.controller.test.ts` 29, `users.service.test.ts` 15, migration `20261205B` 7,
  `sync/groups.test.ts` 5, `libs/system-data` 46, web `collections`, `CollectionsRoute`, `sync-docs-api` 32,
  benchmark `compare.test.ts` 18: xanh. Bộ `api:test` đầy đủ chạy hai lần: mỗi lần 4764/4765, mỗi lần hỏng một ca
  khác, không dính tới token (lần 1 `backoffice-sessions.controller.test.ts` nhận 404 thay vì 403, lần 2
  `crud-controllers.test.ts` `/panels` "socket hang up"), cả hai xanh khi chạy riêng; máy đang chạy thêm môi
  trường benchmark của phiên khác. `pnpm nx run api:build`: xanh.
- Parity (`auth/api-tokens`, profile `bootstrap`, profile `sync`): không chạy trên máy dev vì một phiên khác đang
  dùng môi trường benchmark trên cùng Docker (đo song song làm lệch số của phiên đó); chạy ở CI (Postgres, MySQL,
  SQLite; `bootstrap` trên Postgres và SQLite; `sync` trên Postgres). Kết quả: CI 47498066348 đỏ (normalizer GraphQL
  chưa bỏ `backoffice_tokens`, MySQL làm tròn `expires` tới giây), sửa ở b1b65549; CI 47503098397 và 47514462246 xanh
  ở mọi job parity (Postgres full hai phần có `bootstrap` và `sync`, SQLite reduced có `bootstrap`, MySQL reduced).
- Docs API: `sync-docs-api.mjs` sinh 47 operation cho tài nguyên Backoffice (40 trước 037), `--missing` rỗng.

Các điểm [Inference] và [Unverified]:

- Environment Sync với token có tên (FR-035): ca `spec 037 FR-035` trong `parity/sync/diff.test.ts` (profile `sync`);
  `sync/groups.test.ts` khẳng định không group nào đọc bảng `backoffice_tokens`. Ca parity xanh ở CI 47503098397 và
  47514462246.
- Snapshot schema không chứa bảng token: `backoffice_tokens` là system collection trong
  `libs/system-data/src/collections/collections.yaml` (test `index.test.ts`), nên snapshot và `/collections` bỏ nó như
  `backoffice_passkeys`; ca normalizer trong `parity/normalizers.test.ts`. `schema/overview` và `bootstrap` xanh ở CI
  47503098397 và 47514462246.
- Admin đọc `token_hash` qua flow hoặc extension (đọc code): chỉ `items.controller.ts` chặn system collection
  (`isSystemCollection`, 403 trên `/items`); `ItemsService` không chặn, nên một flow chạy với quyền admin (thao tác
  `item-read`) hay một extension phía server đọc được `token_hash` và `hint`, như `public_key` của
  `backoffice_passkeys`. User không admin không có dòng quyền nào trên bảng này nên bị từ chối. sha256 của 256 bit ngẫu
  nhiên không cho ra token, và admin vốn đã tạo được token cho bất kỳ user nào (FR-019), nên không thêm chặn.
- Cache #16: ca parity xanh ở CI 47503098397 và 47514462246 (không cần guard cache mới).
- Thời gian thêm của lượt trượt cho token có tên: dòng "GET list with a named API token" (static và named, cùng user,
  `no-store`) trong `tests/benchmark/src/items.ts`; số đo ở mục "Benchmark" bên dưới.

## Benchmark

`benchmark-items` 47514545139 (2026-12-05, commit 8c60c6ec, runner GitHub-hosted `ubuntu-latest`):

- Token có tên so với static token, cùng user, `no-store`: named 177.9 req/s, p95 327.2 ms, 0 lỗi; static 185.7 req/s,
  p95 324.4 ms, 0 lỗi (named chậm hơn khoảng 4 % req/s, p95 gần bằng).
- 14 trên 16 dòng so với Directus ok. Hai dòng đỏ, cả hai vì CPU: `PATCH update (admin)` 8.184 ms/request so với
  7.093 của Directus (+15 %, hỏng 2/2 lần), `PATCH update (user)` 10.575 so với 9.51 (+11 %, hỏng 2/3 lần). Run xanh
  trước đó 46333502241 (2026-11-30, 6dbb5be7): hai dòng PATCH ngang Directus (CPU Backoffice/Directus 5.322/5.339 và 6.329/6.789 ms/request).
- [Inference] Không do 037: benchmark xác thực bằng static token, nhánh token có tên chỉ chạy sau khi static token
  không thấy, nên đường của PATCH không thêm câu query nào; các dòng GET đi cùng đường xác thực vẫn ok;
  `benchmark-permissions` 47490369041 ở b0326408 (trước 037) đã đỏ CPU quá 10 % ở ba dòng; CI về runner
  GitHub-hosted ngày 2026-12-05. Chưa đo lại ở commit trước 037 trên cùng loại runner.
- Chủ dự án 2026-12-05: "Đóng 037, PATCH để riêng": 037 đóng, khoảng chênh CPU của PATCH là việc riêng.

## Chưa kiểm

- [Unverified] Hai dòng PATCH của `benchmark-items` có cao hơn Directus trước 037 trên runner GitHub-hosted không
  (mục "Benchmark"); việc riêng sau 037.
