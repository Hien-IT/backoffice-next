# Research: 042 Custom API

Đọc code ngày 2026-12-19, **chưa chạy thử gì ngoài số đo SQLite của guide** (`docs/speckit/042-custom-api.md`, "Kết quả
đo"). Số dòng (`file:dòng`) lấy từ bốn lượt đọc code bằng agent cùng ngày; chưa mở lại từng dòng một lần nữa khi viết
file này. [Inference] = suy ra từ code đã đọc, có test hoặc số đo xác nhận ở mục "Số đo của lượt 1". [Unverified] = chưa
đọc hoặc chưa đo. Mọi hành vi trên Postgres và MySQL trong file này là [Unverified] cho tới khi lượt 1 đo.

Quy tắc dừng (chủ dự án, khối `/speckit.plan` điểm 13): số đo khác với spec hoặc với một quyết định dưới đây thì dừng,
báo chủ dự án, không viết code phụ thuộc vào nó.

## R1. Bảng `backoffice_endpoints` và migration

- **Decision**: một Backoffice migration `<ngày viết>A-create-backoffice-endpoints.ts` (`20261219A` nếu viết ngày
  2026-12-19) theo khuôn `20261205B-create-backoffice-tokens.ts` (`hasTable`, `try` rồi kiểm lại khi hai process cùng
  chạy, `up` only). Cột ở [data-model.md](./data-model.md). Unique `(method, path)`. Không khóa ngoại, không dòng
  `directus_fields`, không cột `bo_*` trên bảng `directus_*`.
- **Chỗ đăng ký** (đọc code): `backoffice-migrations/index.ts:8-16`, `:25-35`; `libs/system-data/src/collections/
  collections.yaml` (`hidden: true`, test `index.test.ts:72-89`); danh sách loại khỏi GraphQL
  `services/graphql/schema/index.ts:50-61`; web `stores/collections.ts:25-48` và Data Model `CollectionsRoute.vue:93-101`;
  `app.module.ts` (`useCollection`, danh sách controller); `providers.ts:213-221`; parity `normalizers.ts:133-134`
  (regex `BACKOFFICE_TABLE` nêu tên từng bảng), `accepted-differences.ts` (một mục mỗi bảng), `bootstrap/cross.test.ts:
  250-293` (`BO_VERSIONS`, `hasTable`); `deploy/README.md` (mục migration kèm SQL gỡ tay).
- `/items/backoffice_endpoints` trả 403 nhờ `isSystemCollection` (`items.controller.ts:41`…), không cần code mới.
  [Inference] Snapshot schema tự bỏ bảng (`get-snapshot.ts:61` lọc `meta.system`).
- **Rationale**: Nguyên tắc II (3.2.0); khuôn đã chạy trên 7 vendor.
- **Alternatives**: bảng con cho tham số và bước (nhiều bảng, sync phức tạp hơn; tham số và bước luôn đọc ghi cùng
  endpoint nên JSON đủ); lưu trong `directus_settings` (không có unique, không sync theo dòng).

## R2. Cờ `BACKOFFICE_CUSTOM_API_ENABLED`

- **Decision**: thêm vào `libs/env/src/constants/defaults.ts` (`false`) và `type-map.ts` (`'boolean'`), như D-236
  (`defaults.ts:211`, `type-map.ts:33`). Helper `isCustomApiEnabled()` trong `apps/api/src/custom-api/` theo khuôn
  `utils/url-import.ts:7`. [Inference] Không cần mục trong `SUPPORTED_VARIABLES`: danh sách đó chỉ phục vụ cảnh báo cho
  biến của Directus (`warn-unsupported-variables.ts:29`).
- **Khi tắt**: hai controller gọi `next()` thay vì trả lời, để request đi tiếp tới router của extension rồi handler 404
  như trước 042 (SC-015: extension endpoint tên `api` vẫn chạy khi cờ tắt). [Inference] Đường này dựa trên thứ tự đăng ký
  của Nest (R4); lượt 1 đo (M-13).
- **Web biết bằng cách nào**: probe `GET /backoffice/custom-apis` (R15). Câu trả lời không vào response cache dùng chung
  (R12).
- **Alternatives**: `RouteNotFoundError` ném thẳng trong controller (như `metrics.controller.ts:18`): extension tên `api`
  sẽ bị che cả khi cờ tắt, trái SC-015.

## R3. Route quản lý `/backoffice/custom-apis`

- **Decision**: `controllers/backoffice-custom-apis.controller.ts` mỏng (cờ, 401, 403, vendor, gọi service), theo
  `backoffice-password-policies.controller.ts` (REST thường: GET danh sách, POST, GET `:pk`, PATCH `:pk`, DELETE `:pk`)
  cộng `POST /backoffice/custom-apis/test`. Service `services/backoffice-endpoints.service.ts` kế thừa `ItemsService`
  theo `backoffice-password-policies.service.ts` (nâng quyền admin ở `super`, `validate()` gom lỗi rồi ném mảng) và dùng
  `withCasts(schema)` của `backoffice-indexes.service.ts:333-343` cho ba cột JSON.
- Kiểm khi lưu (R8, R9) nằm trong service, nên Environment Sync ghi qua cùng đường (`sync/apply.ts:238-245` gọi
  `createOne`, `updateOne` của service).
- Thứ tự kiểm ở controller: cờ tắt → `next()`; không user → 401 `INVALID_CREDENTIALS`; không admin → 403 `FORBIDDEN`;
  vendor không hỗ trợ → 503 `SERVICE_UNAVAILABLE` (`ServiceUnavailableError`, đã dùng ở `sync/source.ts:15`); rồi mới
  gọi service. `res.locals.cache = false` ở mọi câu trả lời.
- **Lỗi khi lưu**: mảng `FAILED_VALIDATION`, mỗi lỗi có `field` là đường dẫn tới ô (`path`, `sql`, `params.0.name`,
  `steps.1.sql`) và `type` là một giá trị `custom_api_*` (bảng ở data-model), như 035 đã thêm `password_*`. Cặp method và
  path đã có: `RECORD_NOT_UNIQUE` với `field: path`.
- [Unverified] Service kế thừa `ItemsService` nên tạo, sửa, xóa định nghĩa **có thể ghi activity và revision** (lượt
  đọc code báo `BackofficeIndexesService` ghi). Assumptions của spec đang ghi "không ghi activity (đề xuất, theo các bảng
  `backoffice_*` khác)". Lượt 1 đo trên `backoffice_password_policies` rồi sửa câu đó cho đúng với hành vi của các
  service có sẵn (chốt 2026-12-19, điểm 14 của plan).
- **Alternatives**: module thuần nhận `knex` như 037 (không có `createOne`/`updateOne` cho sync, phải viết writer riêng
  trong `apply.ts`).

## R4. Route `/api/*` và thứ tự so với extension

- **Decision**: `controllers/custom-api.controller.ts`, một handler cho mọi method dưới `/api` (kể cả method không hỗ
  trợ, để khi cờ bật extension tên `api` không nhận được request nào: G-5). Path lấy từ `req.path`.
- **Thứ tự** (đọc code): `nest.init()` chạy `registerRouter` (route của controller) trước `callInitHook`
  (`@nestjs/core` 12.1.2 `nest-application.js:124-127`); `ExtensionsModule.onModuleInit` mới gắn app của extension
  (`extensions/extensions.module.ts:16-22`, chú thích ở `lib/endpoint-app.ts:8-10`); handler 404 đăng ký sau cùng
  (`:216-218`). [Inference] Controller Nest ở `/api/*` thắng extension tên `api`; handler gọi `next()` thì request rơi
  xuống extension. Lượt 1 đo cả hai chiều (M-13).
- **Thứ tự trả lời khi cờ bật** (FR-050, FR-038, FR-004, FR-008):
  1. phiên share (`accountability.share`) → 401 `INVALID_CREDENTIALS` như không user (chốt 2026-12-19, điểm 15 của plan, theo bảng mã trả lời của
     phiên thiết kế);
  2. không user → 401 `INVALID_CREDENTIALS`, với mọi path và mọi method;
  3. vendor không hỗ trợ, method ngoài GET/POST/PATCH, không endpoint đang bật nào khớp (endpoint đang tắt
     không tham gia so khớp, R6) → 404
     `ROUTE_NOT_FOUND`;
  4. không phải admin và không có policy chung (R10) → 403;
  5. tham số sai → 400 `INVALID_QUERY` (path, query) hoặc `INVALID_PAYLOAD` (body), `reason` nêu tên tham số;
  6. chạy.
- Rate limiter chạy trước mọi controller (`app-pipeline.ts:162-167`), không cần code (FR-056); một ca parity ở profile
  `ratelimit` giữ điều đó (tasks T038a; chốt 2026-12-19 sau `/speckit.analyze`).
- `HEAD`, `OPTIONS`: không thêm mục vào `middleware/router-options.ts` (danh sách tĩnh theo path, `:17-113`; path của
  Custom API là động). [Unverified] `HEAD` có tới handler GET không; `OPTIONS` không phải preflight nhận gì. Lượt 1 đo và
  ghi vào contract (M-14).
- **Alternatives**: gắn một Express router động trước Nest (ngoài kiến trúc controller của Nguyên tắc VI).

## R5. Cache định nghĩa trong tiến trình, xóa qua bus

- **Decision**: `custom-api/definitions.ts` giữ một biến module: danh sách đã biên dịch của mọi endpoint đang bật (R6),
  nạp bằng một câu `select` ở lần gọi đầu. Mọi lần service ghi (tạo, sửa, xóa), xóa policy (R11) và sau commit của sync
  (R13): xóa biến ở tiến trình đó và `useBus().publish('backoffice-custom-api', { type: 'reload' })`; mọi tiến trình
  `subscribe` kênh đó lúc khởi động và xóa biến. Khuôn là kênh `flows` (`flows.ts:86-97`, `:111-115`).
- Nguyên tắc IV: nguồn là bảng trong DB dùng chung; biến trong tiến trình chỉ là bản dựng lại được. Request đang chạy
  giữ đối tượng định nghĩa nó lấy lúc bắt đầu (đối tượng không bị sửa tại chỗ, chỉ bị thay): chốt 2026-12-19, điểm 2 của plan.
- `useBus()` trả bus Redis hoặc bus cục bộ (`bus/lib/use-bus.ts:15-37`), nên một instance không Redis vẫn chạy.
- **Lưới an toàn** (chốt 2026-12-19, điểm 20 của plan): biến trong tiến trình giữ thời điểm nạp; lần gọi đầu tiên sau 60 giây nạp lại từ
  bảng (không timer). Một thông điệp bus bị mất giữ định nghĩa cũ tối đa 60 giây (G-8), khác flows và
  `collection-toggles`, là hai mẫu không có lưới này. Chi phí: một câu `select` trên `backoffice_endpoints` mỗi 60 giây
  ở mỗi tiến trình đang nhận request `/api/*`. SC-010 (dưới 1 giây, điểm 15) dựa vào bus; đo ở lượt 2: 9–35 ms (M-18).
- **Alternatives**: `localSchemaCache` + kênh `schemaChanged` (mỗi lần sửa endpoint xóa cả schema cache của mọi
  replica); đọc DB ở mỗi request (một câu query thêm cho mọi lần gọi `/api/*`).

## R6. So khớp path

- **Decision**: `custom-api/path.ts`, module thuần. Path lưu dạng `/orders/:id` (bắt đầu bằng `/`, không có `/` cuối,
  không đoạn rỗng). Request: bỏ tiền tố `/api`, bỏ `/` cuối, tách theo `/`, `decodeURIComponent` từng đoạn. Ứng viên là
  endpoint cùng method, cùng số đoạn, mọi đoạn chữ bằng nhau (phân biệt hoa thường). Nhiều ứng viên: so từng đoạn từ
  trái, đoạn chữ thắng đoạn `:name` (FR-011a); kết quả không phụ thuộc thứ tự tạo. Endpoint đang tắt không tham gia so
  khớp: request rơi xuống endpoint đang bật khác khớp path, không có thì 404 (chốt 2026-12-19 sau `/speckit.analyze`,
  FR-008; trước đó plan đề xuất endpoint tắt giữ path).
- "Cùng hình dạng" (FR-011): thay mọi `:name` bằng `:` rồi so chuỗi. Service kiểm khi lưu bằng cách đọc các endpoint cùng
  method. Cột `path_shape` giữ chuỗi đó, service ghi lại mỗi lần lưu, và DB có unique `(method, path_shape)` cạnh unique
  `(method, path)` (chốt 2026-12-19, điểm 21 của plan): hai admin lưu cùng lúc hai path cùng hình dạng thì lần thứ hai bị DB từ chối.
  [Inference] Lỗi đó qua `translateDatabaseError` thành 400 `RECORD_NOT_UNIQUE`; web gắn vào ô path như lỗi trùng path.
  `path_shape` là giá trị suy ra: không nằm trong trạng thái của sync, không sửa được qua API.
- **Alternatives** (đã bỏ): chỉ kiểm ở service và chấp nhận cuộc đua.

## R7. Tham số: kiểm và bind

- **Decision**: `custom-api/params.ts` dựng một schema Joi từ danh sách tham số, `abortEarly` để lỗi nêu tham số đầu
  tiên sai; không câu SQL nào chạy khi schema lỗi (FR-014).
  - `string` (độ dài tối đa), `integer`, `number` (khoảng), `boolean` (`true`/`false`), `uuid`: Joi đổi kiểu từ chuỗi
    ở path và query.
  - `date` (điểm chờ 14): chuỗi ISO 8601, ngày hoặc ngày giờ; kiểm dạng rồi **bind nguyên chuỗi**, database tự ép kiểu.
    Không đổi sang `Date` của JS vì mỗi driver ghi `Date` một kiểu [Inference].
  - `json` (FR-013b, chỉ body): object hoặc mảng; bind `JSON.stringify(value)` (pg biến mảng JS thành mảng Postgres nếu
    đưa thẳng, `pg/lib/utils.js:73`).
  - Mảng (FR-013a): ở query nhận key lặp lại (`?ids=1&ids=2`) hoặc `ids[]=1`; một giá trị đơn là mảng một phần tử;
    không tách theo dấu phẩy (chuỗi có thể chứa dấu phẩy). Ở body là mảng JSON.
  - Key không khai báo ở query (trừ `access_token`, FR-014a) hoặc body → 400.
  - Không gửi, không bắt buộc, không mặc định → `null`.
- **Bind**: một object cho `knex.raw(sql, bindings)`: tham số đã kiểm, `current_user`, `current_role`, cột xuất ra của
  các bước trước, `__limit`. Người gọi không đặt được tên nào ngoài tham số đã khai báo, và tên khai báo phải khớp
  `^[a-z][a-z0-9_]*$` nên không trùng được `__limit`.
- **Mảng và `:name`** (đọc mã Knex): một giá trị mảng thành **một** `?` giữ cả mảng (`client.js:409`); pg gửi mảng
  Postgres (câu `in (:ids)` lỗi), mysql2 tự tách (`sql-escaper`), sqlite3 bind sai. Vì vậy bộ chạy tự thay `:ids` trong
  câu SQL bằng `:__ids_0, :__ids_1, …` (tên do máy chủ sinh, số lượng theo mảng đã kiểm) rồi bind từng phần tử. Chỉ tên
  placeholder được ghép vào câu; giá trị vẫn là bind (FR-015). [Inference] Chạy giống nhau trên ba vendor; lượt 1 có
  unit test và ca parity (M-10).
- **Tên query trùng tham số chung của API**: `sanitizeQuery` chạy cho mọi request trước controller
  (`app-pipeline.ts:175`) và đọc các key như `fields`, `filter`, `limit`, `sort`, `search`, `export`. Một tham số query
  tên `filter` sẽ bị middleware đó đọc trước (JSON sai → 400 của nó). **Chốt** (2026-12-19, điểm 6 của plan): cho phép,
  không có luật khi lưu; trang hướng dẫn nêu các tên nên tránh. [Unverified] Danh sách key chính xác, và `sanitizeQuery`
  có sửa `req.query` mà bộ chạy đọc hay không; lượt 1 đọc `sanitize-query.ts` (M-15).
- **Alternatives**: `= any(:ids)` trên Postgres và `in (:ids)` trên MySQL (admin viết khác nhau theo vendor, SQLite
  không có cách); tự viết bộ kiểm thay Joi (Joi đã là thư viện của các controller khác).

## R8. Kiểm khi lưu (và trước khi chạy thử)

`custom-api/checks.ts`, module thuần, không cần DB. Luật xét văn bản.

- **Bộ quét**: một hàm bỏ nội dung chuỗi `'...'`, định danh `"..."` và `` `...` ``, chú thích `--` và `/* */` theo SQL
  chuẩn (không hiểu `\'` của MySQL hay `$$` của Postgres; khi không chắc thì coi là code, nên sai lệch chỉ dẫn tới từ
  chối thừa). Ba luật đầu chạy trên văn bản đã quét; luật `:name` và danh sách chặn chạy trên văn bản gốc.
- **Một câu lệnh** (FR-041): bỏ một dấu `;` cuối; còn `;` nào khác → từ chối.
- **Từ khóa đầu câu** (FR-042): GET `select` hoặc `with`; bước `insert`, `update`, `select`, `with`. Bước `with` tính là
  `select` (chốt 2026-12-19, điểm 16 của plan): không có khoảng số dòng, và `insert`, `update`, `merge` bị cấm trong câu đó như ở GET.
- **Từ bị cấm** (từ đứng riêng, ở bất kỳ đâu): `begin`, `commit`, `rollback`, `savepoint`, `release`, `delete`,
  `truncate`, `drop`, `alter`, `create`, `grant`, `revoke`; cụm `into outfile`, `into dumpfile`. GET có thêm `insert`,
  `update`, `merge` (chốt 2026-12-19, điểm 10 của plan; chốt cứng vẫn là transaction chỉ đọc của R9). Hệ quả: `with x as (delete …) select …` bị
  chặn khi lưu ở cả GET và bước.
- **Placeholder** (chủ dự án duyệt 2026-12-19 sau số đo M-11): Postgres đổi mọi `?` không có `\` trong câu cuối thành
  `$n` (`postgres/index.js:140-149`), cả trong chuỗi (đo: `'a?b'` thành `'a$1b'`, không lỗi) → từ chối `?` không có `\`
  ở mọi chỗ; `\?` ra `?`. MySQL và SQLite coi `?` ngoài chuỗi là placeholder gốc (lệch số bind), trong chuỗi là chữ (đo)
  → từ chối `?` ngoài chuỗi và chú thích. SQLite giữ dấu `\` của `\?` (đo) → từ chối `\?` trên SQLite. Vì vậy
  `checks.ts` nhận vendor. `:name:` (bind kiểu định danh, `rawFormatter.js:37-79`) → từ chối.
- **Tên `:name`** (FR-043): quét bằng đúng biểu thức của Knex (`rawFormatter.js:44`) để cái bộ kiểm thấy là cái Knex
  bind. Tên hợp lệ phải là tham số, `current_user`, `current_role` hoặc cột xuất ra của bước đứng trước. `\:name` là chữ
  (Knex bỏ dấu `\`). Một ép kiểu `x::int`: Knex thử `:int` làm tên; nếu có tham số tên `int` thì câu bị đổi nghĩa, nên
  từ chối tên tham số xuất hiện ngay sau `::`. Tên bắt đầu bằng số (`'10:30'`) không phải tên hợp lệ: bỏ qua.
- **Danh sách chặn** (R9b).
- **Alternatives**: bộ phân tích SQL đầy đủ (dependency mới, ba phương ngữ); để database báo lỗi lúc chạy (admin chỉ
  biết khi có người gọi).

## R9. GET: chỉ đọc, câu bọc, timeout, hủy

`custom-api/runner.ts`, module thuần nhận `knex`, test được không cần HTTP.

- **Chỉ đọc**:
  - Postgres: `knex.transaction(fn, { readOnly: true })` phát `BEGIN TRANSACTION READ ONLY;`
    (`pg-transaction.js:4-16`). [Unverified] database từ chối mọi lệnh ghi (M-1).
  - MySQL: cùng lệnh; Knex phát `SET TRANSACTION READ ONLY;` rồi `BEGIN;` (`transaction.js:101-116`). [Unverified]
    (M-1).
  - SQLite (đã đo): `readOnly` của Knex không chặn ghi. Giữ một connection, `BEGIN`, `PRAGMA query_only = ON`, chạy,
    `PRAGMA query_only = OFF` trong `finally`, kết thúc transaction, trả connection; `OFF` lỗi thì hủy connection. Pool
    SQLite của Knex mặc định `{min:1, max:1}` (`sqlite3/index.js:215-216`), repo không đặt mặc định khác
    (`database/index.ts:38-44`): mọi request xếp hàng trên một connection nên `PRAGMA` của request này không lọt sang
    request khác. [Unverified] khi người vận hành đặt `DB_POOL__MAX` lớn hơn 1 (M-8).
- **Câu bọc**: `select * from (\n<sql>\n) as t limit :__limit` (xuống dòng trước và sau câu của admin: một chú thích `--`
  cuối câu làm câu bọc hỏng trên ba vendor, đo M-9); bỏ `limit` khi số dòng là -1 và `QUERY_LIMIT_MAX` không đặt;
  `QUERY_LIMIT_MAX` đặt thì hạ cả -1 và số lớn hơn (FR-021). Đo trên ba vendor với `select` thường và CTE (M-9). Chạy
  thử dùng 20. Cột trùng tên (`select a.id, b.id`): MySQL lỗi `ER_DUP_FIELDNAME`, Postgres giữ một cột, SQLite đổi tên
  thành `id:1` (đo); trang hướng dẫn nêu: đặt alias cho cột trùng tên.
- **Một câu lệnh ở tầng driver**: Postgres thêm `.options({ queryMode: 'extended' })` cho mọi `raw` (Knex đưa
  `obj.options` vào cấu hình query, `postgres/index.js:219-226`; pg dùng giao thức mở rộng khi `queryMode ===
  'extended'`, `query.js:36-37`), vì câu không có bind sẽ đi giao thức đơn giản (`query.js:180`). MySQL:
  `multipleStatements` mặc định `false` (`connection_config.js:150`); repo không đặt, nhưng `DB_MULTIPLE_STATEMENTS` đi
  thẳng vào cấu hình (`getConfigFromEnv('DB_')`). SQLite (đã đo): câu thứ hai không chạy. [Unverified] Postgres, MySQL
  (M-2).
- **Timeout** (FR-022, FR-037), theo câu lệnh; giá trị `-1` (chốt 2026-12-19, điểm 1 của plan) thì không đặt timeout nào, chỉ còn hủy khi
  người gọi ngắt:
  - Postgres: `select set_config('statement_timeout', :ms, true)` đầu transaction (tương đương `SET LOCAL`, nhận bind).
  - MySQL: `knex.raw(...).timeout(ms, { cancel: true })` (Knex mở connection khác và chạy `KILL QUERY`,
    `mysql/index.js:175-187`), dừng cả `select` và lệnh ghi (đo M-3). Không dùng `MAX_EXECUTION_TIME`: không dừng lệnh
    ghi (đo), không có ở MariaDB.
  - SQLite (đã đo): hẹn giờ rồi `conn.interrupt()`.
- **Hủy khi người gọi ngắt**: `destroyOnDisconnect(res, cancel)` (`utils/destroy-on-disconnect.ts:10`); `cancel` là
  `knex.client.cancelQuery(conn)` trên Postgres và MySQL [Unverified: hàm nội bộ của Knex], `interrupt()` trên SQLite.
  Lượt 1 đo (M-12).
- **Lỗi** (FR-051): bộ chạy bắt mọi lỗi của database, ghi thông báo đầy đủ vào log (`useLogger().error`) và ném một lỗi
  500 chỉ có `code: INTERNAL_SERVER_ERROR`, thông báo chung và `database_code` đã lọc bằng `errorCode()` của
  `status/status.ts:44-47` (hết timeout: `TIMEOUT`). Phải tự ném vì handler chung trả `err.message` cho admin
  [Unverified: đọc theo cách DR làm; lượt 1 đọc `errors/error-handler.filter.ts`], mà FR-051 cấm cả với admin gọi
  `/api/*`.

### R9b. Danh sách chặn bảng và cột bí mật

- **Decision**: `custom-api/blocklist.ts`. Bảng chỉ chứa bí mật là hằng số: `directus_sessions`, `backoffice_tokens`,
  `backoffice_passkeys`, `backoffice_password_history`. Cột bí mật: mọi field có `special` chứa `conceal` trong
  `systemFieldRows` (`libs/system-data/src/fields/index.ts:35`), gom theo collection, cộng `auth_data` của
  `directus_users`. Hiện có (đọc code): `password`, `tfa_secret`, `token` của `directus_users` (`users.yaml:23`, `:94`,
  `:209`), `password` của `directus_shares` (`shares.yaml:27`); không file nào khác có `conceal`. Field `conceal` thêm
  sau tự vào danh sách.
- Luật (văn bản gốc, không phân biệt hoa thường, theo ranh giới từ): có tên bảng bí mật → từ chối; có tên một bảng có
  cột bí mật **và** (dấu `*` ở bất kỳ đâu **hoặc** tên một cột bí mật của bảng đó) → từ chối. Hệ quả: `select count(*)
  from directus_users` bị từ chối (viết `count(id)`).
- Không phải ranh giới cứng (G-6): view, hàm chạy SQL động. Lượt 1 đo `query_to_xml` trong transaction chỉ đọc (M-7).

## R10. Quyền gọi

- **Decision**: `accountability.admin` → qua. Còn lại: `fetchPolicies({ roles, user, ip }, { knex, schema })` trả mảng
  id policy đã lọc theo IP (`permissions/lib/fetch-policies.ts:12-20`, `filter-policies-by-ip.ts:5-19`: policy có
  `ip_access` mà IP không khớp bị bỏ); giao với cột `policies` của endpoint khác rỗng → qua; không thì 403. Kết quả của
  `fetchPolicies` đã cache theo `{roles, user, ip}` (`with-cache.ts:24-25`), không thêm cache.
- Phiên share: `accountability.share` (`fetch-permissions.ts:43`). Static token và token có tên (037) đi qua
  `authenticate` như mọi route, không cần code.
- Cache đó là cache quyền có sẵn (`permissions/utils/with-cache.ts` gọi `useCache()` của `permissions/cache.ts`); service
  của policy và access xóa nó khi ghi (`policies.service.ts:15-16`, `access.service.ts:12-13`). Khi có Redis,
  cache đó là loại `multi` (Redis namespace `permissions` cộng 100 key trong tiến trình; `permissions/cache.ts:12-33`), nên
  đổi policy ở replica khác có hiệu lực ở `/api/*` như ở mọi route. [Inference] Lớp trong tiến trình được xóa qua bus
  (chú thích ở `:3` nhắc kết nối bus; chưa đọc `CacheMulti`). 042 không thêm gì.
- **Alternatives**: so theo role (spec chốt theo access policy).

## R11. Xóa access policy gỡ id

- **Decision**: trong `PoliciesService.deleteMany` (`services/policies.service.ts:100-118`): mở một `transaction(
  this.knex, …)` bao cả việc gỡ id khỏi cột `policies` của các endpoint (đọc các dòng, lọc mảng trong JS, ghi lại dòng
  đổi) và lệnh xóa policy, như `backoffice-password-policies.service.ts:52-66`; sau commit phát `reload` (R5). Chỗ sửa
  code port ghi `Backoffice (spec 042, D-237)`.
- Lệnh xóa `backoffice_permissions` của 025 (`:108-110`) hiện chạy sau `super.deleteMany`, [Inference] ngoài
  transaction; 042 không đổi chỗ đó.
- Policy bị xóa ở Directus: id mồ côi còn trong cột, không khớp user nào (Edge Cases của spec).
- Lưu một endpoint cùng lúc với lệnh xóa policy có thể ghi lại id vừa bị gỡ: thành id mồ côi, vô hại như trường hợp
  trên. Không thêm khóa.

## R12. Cache dùng chung và xóa cache sau lệnh ghi

- **Decision**: hai controller đặt `res.locals.cache = false`. Dòng đó chỉ chặn **ghi** cache (`respond.ts:39-45`);
  lượt **đọc** cache chạy trước controller (`checkCacheMiddleware`, `app-pipeline.ts:189`). Thêm
  `middleware/custom-api-cache-guard.ts` theo `url-import-cache-guard.ts:8-15`, gắn cạnh nó (`app-pipeline.ts:187`): khi
  cờ bật và path bắt đầu bằng `/api/` hoặc `/backoffice/custom-apis` thì đặt `skipCacheRead`, `skipCacheWrite`. Khi cờ
  tắt guard không làm gì (SC-015).
- [Inference] Không có mục cache nào cho các path này hôm nay (Directus trả 404, lỗi không đi qua `respond`); guard là
  chốt cho trường hợp Directus cùng Redis có extension tên `api` ghi cache.
- **Sau commit của lệnh ghi** (FR-055): `if (shouldClearCache(cache, undefined)) await cache.clear()` với `cache` của
  `getCache()` (`items.service.ts:61`, `:425`). Không có collection để so với `CACHE_AUTO_PURGE_IGNORE_LIST`.
  Đọc ở lượt 2 (`should-clear-cache.ts:13-31`): collection rỗng bỏ qua bước so với `CACHE_AUTO_PURGE_IGNORE_LIST`;
  `opts` rỗng thì `autoPurgeCache !== false` đúng; vậy hàm trả `true` khi `CACHE_AUTO_PURGE` bật và có cache. Controller
  gọi `shouldClearCache(cache)`. Ba file env của cặp chính parity (`postgres.env`, `mysql.env`, `sqlite3.env`) đều bật
  `CACHE_AUTO_PURGE` và `CACHE_STATUS_HEADER`, nên `write.test.ts` kiểm xóa cache trên ba vendor.

## R13. POST, PATCH: các bước trong một transaction

- **Decision**: một `knex.transaction` (gọi thẳng Knex, không qua `utils/transaction.ts` vì hàm đó chạy lại handler khi
  lỗi serialization, `:15-52`; chạy lại các bước của admin là điều không ai yêu cầu). Mỗi bước: đặt timeout (R9), chạy
  `raw` với bind, đọc số dòng bị ảnh hưởng, kiểm khoảng, lấy cột xuất ra từ dòng đầu.
- **Số dòng bị ảnh hưởng** [Unverified trên Postgres, MySQL; M-4]: pg `result.rowCount`; mysql2 `affectedRows` của
  `ResultSetHeader`; SQLite `select changes() as n` ngay sau bước (đã đo).
- **Bước trả dòng**: `rows.length > 0`. Bước cuối: có dòng → `{ data: rows }` cắt theo "số dòng trả về" trong JS; không
  dòng và là `insert`/`update` → `{ data: { affected: n } }`; `select` không dòng → `{ data: [] }` (FR-036).
- **Bước bị từ chối** (FR-033, FR-035): ba lỗi mới, 400, `extensions: { step }` (chốt 2026-12-19, điểm 4 của plan; tên hai mã sau do
  plan đặt, chủ dự án duyệt cùng ngày): `CUSTOM_API_STEP_REJECTED` (số dòng ngoài khoảng), `CUSTOM_API_STEP_NO_ROW` (có cột xuất ra mà không trả
  dòng), `CUSTOM_API_STEP_MISSING_COLUMN` (dòng đầu thiếu cột đã khai báo); thông báo không có SQL. Định nghĩa bằng `createError`
  ngay trong `custom-api/` (không sửa enum `ErrorCode` của `libs/errors`, là code port mà danh sách "throw error" của
  flows dùng). Là ba mã chỉ Backoffice có → dòng **D-237.5** (`doc`).
- **Lỗi unique, khóa ngoại**: `translateDatabaseError(err, {}, trx)` (`database/errors/translate.ts:24`; trả mảng cho
  unique nhiều cột). Lỗi không dịch được → 500 của R9. **Xung đột trong spec**: lỗi của DR mang tên collection và field
  trong thông báo và `extensions`; FR-051 và SC-006 cấm tên bảng, tên cột trong mọi câu trả lời. **Chốt** (2026-12-19, điểm 5 của plan): trả đúng
  mã và status của lỗi đã dịch (`RECORD_NOT_UNIQUE`, `INVALID_FOREIGN_KEY`, 400) nhưng không kèm collection, field,
  value.
- **Giá trị giữa các bước**: `RETURNING` trên Postgres và SQLite (SQLite đã đo); MySQL không có `RETURNING` nên bước
  sau dùng một bước `select last_insert_id() as id`. [Unverified] (M-5).
- **Log** (FR-052, FR-053): một dòng `info` sau commit hoặc rollback, chuỗi thường như các controller khác
  (`backoffice-sessions.controller.ts:52`): id endpoint, method, path, user, IP, `<bước>=<số dòng>` từng bước, số ms,
  `commit` hoặc `rollback (<mã>)`. Không body, không giá trị tham số.
- **Deadlock**: database hủy một bên; bên đó rollback và nhận 500 với mã đã lọc. [Unverified] (M-6).
- Người gọi ngắt giữa chừng: hủy câu lệnh, transaction rollback, dòng log ghi `rollback (CLIENT_CLOSED)`.

## R14. Environment Sync

Chi tiết ở [contracts/sync.md](./contracts/sync.md).

- **Decision**: nhóm thứ mười một `endpoints` trong `GROUP_KEYS` (`sync/types.ts:4-15`), một mục `TABLE_KINDS`:
  `{ group: 'endpoints', kind: 'endpoint', table: 'backoffice_endpoints', key: ['method', 'path'], ignore: ['id',
  'date_created', 'user_created', 'date_updated', 'user_updated'] }`; `WRITE_ORDER` thêm `endpoint` sau `policy`. Các
  chỗ phải chạm (đọc code): `state.ts:101-103` (nhóm một bảng đọc trong vòng lặp), `apply.ts:87-107` (`services()`),
  `source.ts:115-145` (`stateSchema`), `:192-216` (`filterState` cần một nhánh mỗi nhóm), `diff.ts:316-345`
  (`tableState`), `:367-380` (`labels`, thiếu mục là hỏng), `:405-416` (`GROUP_ORDER`), `:439-492` (`link()`),
  `backoffice-sync.service.ts:338-348` (`targetRefs`), `groups.test.ts:5-24`.
- **Phụ thuộc**: trong `link()`, mỗi id trong `data.policies` thêm `access/policy:<id>`, và `?access/policy:<id>` khi
  đích chưa có policy đó. Danh sách id trong một cột JSON đã có tiền lệ: `index` lặp `data.fields`
  (`diff.ts:482-487`).
- **Khác vendor** (FR-060): hôm nay không có cơ chế từ chối riêng một nhóm; chỉ có `compareInfo` từ chối **cả request**
  với 400 khi `schema` được chọn và vendor khác nhau (`backoffice-sync.service.ts:86-90`). **Chốt** (phiên thiết kế 2026-12-19, giữ khi
  duyệt điểm 9 của plan): không đụng điều kiện đó; nhóm `endpoints` vẫn có trong kết quả so sánh, mọi dòng
  `selectable=false` kèm lý do khác loại database, và `apply` từ chối một dòng `endpoint` được chọn khi vendor khác; các
  nhóm khác trong cùng request chạy bình thường (FR-060). "Cùng loại" so theo tên vendor: MariaDB và MySQL là một
  (điểm 12). Phương án đã bỏ: từ chối cả request như nhóm `schema`.
- **Cờ tắt ở đích** (FR-061): service không đọc cờ (chỉ controller đọc), nên sync ghi được.
- **Sau commit**: phát `reload` (R5) trong `afterCommit` (`apply.ts:321-389`).
- Cột JSON tới code sync (M-16, lượt 2): trên SQLite là chuỗi (đo); `readEndpoints` trong `state.ts` đưa `params`,
  `steps`, `policies` qua `fromJson` trên mọi vendor, bỏ `path_shape` và id policy không còn trong `directus_policies`.
  MySQL 8: mảng (đo bằng knex). `fromJson` nhận cả mảng lẫn chuỗi nên kết quả như nhau.
- Web: `GROUP_KEYS` chép ở `routes/sync/types.ts:2-13`; `SyncGroupPicker.vue:24-31` tự lặp; thêm chuỗi
  `sync_group_endpoints`, `sync_kind_endpoint` và câu lý do.

## R15. Web

Chi tiết và recipe nháp Q-60 ở [contracts/web.md](./contracts/web.md).

- **Probe**: `composables/use-custom-apis.ts` theo `use-password-policies.ts` (`apiFetch`, giữ `Response`, một lần cho
  mỗi API URL): 200 → `available`; 503 → `available` và `unsupported` (trang hiện lý do, FR-004); mã khác (404 khi cờ
  tắt hoặc API là Directus, 403 khi không phải admin) → ẩn. Chưa probe nào hiện có phân biệt 503 với 404.
- **Menu và route**: một dòng trong `SettingsNavigation.vue:22-52`; route `settings-custom-apis` và
  `settings-custom-apis-item` trong `modules/settings.ts`, trang hiện `ContentNotFound` khi probe xong mà không có.
- **Form**: `BoInput`, `BoSelect`, `BoSwitch`, `BoMultiSelect` (policy), `BoSortableList` (bước; đổi thứ tự bằng bàn
  phím qua menu "Move up"/"Move down" của từng dòng, `:106-107`), `InputCode` với `language="sql"`
  (`import-codemirror-mode.ts:189-190`), `BoTable` và `BoNotice` cho khung chạy thử, `BoDialog` cho xác nhận xóa,
  `useEditsGuard` như 035.
- `InputCode` chỉ gắn nhãn qua `inject(FORM_FIELD_A11Y)` (`InputCode.vue:63`, `:127-133`): ngoài `BoForm` trang phải
  `provide` giá trị đó cho từng ô SQL. [Unverified] ba chỗ dùng ngoài `BoForm` hiện có gắn nhãn thế nào; lượt web đọc.
- **Layout**: design-system chưa có recipe cho danh sách lặp các form con và cho bảng xem trước kết quả (đọc
  `component-specs.md`: gần nhất là "SortableList row menu" `:1028`, "EditorFrame" `:782`, "Table, simple" `:886`).
  Ghi thành **Q-60**, câu hỏi mở cho design owner; plan không tự chọn (Nguyên tắc XII).

## R16. Parity, deploy, E2E, unit

Chi tiết ở [contracts/tests.md](./contracts/tests.md).

- **Parity**: `tests/parity/src/custom-api/` trên Postgres, SQLite, MySQL. Cờ bật ở chín file `tests/parity/env/
  <vendor>.env` (Directus bỏ qua biến lạ, như dòng 11 của D-236). Cặp giữ tắt: **dùng lại cặp `assets-limit`**
  (`env/profile-assets-limit.env` không đặt biến nên mặc định `false`; `urls('assets-limit')`), không thêm service
  compose. Ca sync ở profile `sync`.
- **Vendor ngoài ba loại** (mssql, oracle, cockroachdb của `nightly.yml`): cờ bật nên route quản lý trả 503; suite chỉ
  chạy một ca 503 ở đó.
- [Inference] `getDatabaseClient` trả `mysql` cho cả MariaDB và MySQL 5.7, `postgres` cho Postgres 10: ba profile đó
  được coi là vendor hỗ trợ nhưng chỉ chạy ở `nightly.yml` (thủ công).
- **Đo ở Nightly 50582943533** (2026-12-20, commit 2616bbfc, T109, T110). Kết quả của bảy file `custom-api/`:
  - postgres10 và maria: cả bảy file xanh, như Postgres 13 và MySQL 8 ở CI. Bỏ qua 9 ca FR-004 của `routes.test.ts`;
    trên maria bỏ thêm ca chỉ Postgres của `read.test.ts`. FR-003 (cặp `assets-limit` cờ tắt, 404) chạy và xanh.
  - mssql và oracle: `routes.test.ts` xanh, chỉ bỏ ca "list 200". Kết quả: route quản lý 503 `SERVICE_UNAVAILABLE` cho
    admin, 401 khi chưa đăng nhập, 403 với user không phải admin; `/api/parity-x` 404 với admin cho GET, POST, PATCH;
    FR-003 404. `definitions.test.ts` có 1 ca chạy, xanh. Năm file còn lại bỏ qua (`skipIf(!SUPPORTED)`). Khớp FR-004.
    Ca `/api/*` khi chưa đăng nhập không có trong suite trên hai vendor này.
  - cockroachdb: không đo được. `env-up` dừng vì container `backoffice-api-assets-stress` thoát khi chạy Backoffice
    migration 20261026A (022): `column "bo_show_search" ... already exists`, mã 42701. Đây là hai container chạy cùng
    migration trên một database ([Inference], đọc từ log, chưa dựng lại). Nightly 41284677752 (2026-11-01, trước 042) hỏng đúng chỗ này.
    Đo ở máy ngày 2026-12-20 (commit 4adb91c8, `env-up --vendor=cockroachdb` không profile: chỉ cặp chính, một container
    Backoffice; migration chạy xong, không lỗi): `routes.test.ts` 30 ca xanh, gồm 9 ca FR-004 (503 cho sáu route quản lý,
    404 cho `/api/parity-x`) và 401, 403; bỏ qua 9 ca FR-003 (không có cặp `assets-limit`) và ca "list 200".
    `definitions.test.ts` 1 ca xanh, năm file còn lại bỏ qua. Khớp FR-004, như mssql và oracle.
  - Cả bốn job vẫn đỏ vì các file khác ngoài `custom-api/`: postgres10 có 12 file đỏ, maria 16, mssql 48, oracle 28.
    Trên postgres10 đó là `extensions/*`, `system/extensions`, `startup/*`, `redis-down`, `server/health`, `schema/field-type-change`, và
    `db-unchanged` (checksum của bảng ngay sau `directus_migrations` đổi; [Inference] `directus_notifications`). Chưa xem từng lỗi.
- **Deploy**: `tests/parity/src/deploy/custom-api.test.ts` theo `backoffice-permissions.test.ts` (ghi ở `replicaUrl(1)`,
  đọc ở `replicaUrl(2)`). Đọc ở lượt 2: Directus và các replica BE đọc chung một file env (`.env.deploy-test`, do
  `init-env.sh` tạo trong `global-setup.ts`); cờ được thêm vào file đó (Directus bỏ qua biến).
- **Compose, Helm**: đọc code thấy **không có** danh sách biến `BACKOFFICE_*` nào trong `deploy/compose` (dùng
  `env_file` chung) hay `deploy/helm` (`envFrom` ConfigMap của Directus, `values.yaml` không có danh sách env). Biến mới
  vì vậy được ghi ở `deploy/README.md` (cạnh mục D-236, `:149-160`) và một dòng chú thích trong `.env.example` của
  compose; không thêm khóa nào vào `values.yaml` (chốt 2026-12-19, điểm 13 của plan). README ghi thêm: cờ phải giống nhau trên mọi replica
  (Edge Cases của spec).
- **E2E**: `apps/web-e2e/src/settings-custom-api.spec.ts`. `proxy-api`: cờ bật, chạy đủ luồng. `proxy-directus`: API
  Directus, trang ẩn. `cors`: API Backoffice riêng (`helpers/config.ts`: cổng 8163) **giữ cờ tắt** để đo "cờ tắt thì
  ẩn". Đọc ở lượt 3: cổng 8163 là container riêng `backoffice-api-web-cors` (profile `web` của
  `tests/parity/docker-compose.yml`), không chung với `proxy-api`; nó đọc `env/${TEST_DB}.env`, `env/extensions.env` rồi
  `env/profile-web-cors.env` (file sau thắng), nên `profile-web-cors.env` đặt `BACKOFFICE_CUSTOM_API_ENABLED=false`. Thêm "Custom APIs" vào danh sách dòng chỉ
  Backoffice có ở `settings-parity-ui.spec.ts:283-285`.

- **Rà spec cũ (T105, lượt 3)**: ghi chú `(042: ...)` thêm ở spec 025 (bảng khác biệt, dòng D-189.6: `/api/*` ngoài
  tiền tố `/backoffice/`), spec 032 (FR-007 nhóm 11 Custom API, FR-008 và kịch bản US1 "mười một nhóm"), spec 020
  (FR-015: extension endpoint id `api` không gọi được khi cờ bật). Không cần ghi chú: câu "biến duy nhất bản Backoffice
  đặt riêng" của 026 nói về `PUBLIC_URL` khi chạy cạnh Directus, không phải danh sách biến `BACKOFFICE_*`; danh sách bảng
  `backoffice_*` trong README parity là quy tắc chung (`backoffice_*`), không liệt kê từng bảng; dòng menu Settings chỉ
  Backoffice có chỉ nằm ở `settings-parity-ui.spec.ts` (đã thêm "Custom APIs").

## R17. Docs (033)

- Trang hướng dẫn `custom-apis` ở `content/guides/` và `content/en/guides/`, một mục `guide(...)` trong `nav.ts`
  (`FEATURE_GUIDES`, `:77`); `content.test.ts:54-58` đếm 9 + 9 guide, sửa thành 9 + 10. Mục "Giới hạn" chứa G-1..G-9.
- API: sáu operation `/backoffice/custom-apis*` (`x-access: admin`) và ba operation `/api/{path}` (`x-access:
  authenticated`, mô tả chung) trong `api/supplement/backoffice.yaml`, bản dịch trong `en.json`, chạy
  `sync-docs-api.mjs`. Cùng commit với controller (bài học 036).
- Configuration: `v('BACKOFFICE_CUSTOM_API_ENABLED', …)` trong `configuration/variables.ts` và `variables.en.ts`, chạy
  `sync-docs-config.mjs` (`supported.generated.json`).
- Ảnh bằng `docs:shots`; `check-brand.mjs` giữ chữ Directus ngoài docs. Mỗi ảnh có mô tả (văn bản thay thế) như mọi
  guide của 033; `content.test.ts` đã kiểm điều đó ("every image … has a description", `:3-4`).
- Trang hướng dẫn nêu thêm hai điều ngoài G-1..G-9: sync không kiểm bảng mà câu SQL dùng có ở đích không
  (contracts/sync.md); `CACHE_AUTO_PURGE` tắt thì dữ liệu ghi qua endpoint hiện chậm ở câu trả lời đã cache (Edge Cases
  của spec).

## R18. Không thêm case benchmark

- **Decision**: không case mới. Lý do: thời gian của một lần gọi là thời gian của câu SQL do admin viết; Directus không
  có route tương ứng để so (Nguyên tắc X đo so với Directus); với cờ tắt, phần thêm vào mỗi request của các route khác
  là một lần so tiền tố path trong guard (R12), và chỉ khi cờ bật. Các workflow benchmark hiện có chạy như cũ.

## R19. Ba lượt

Như khối `/speckit.tasks` của guide: lượt 1 đo và API đọc; lượt 2 API ghi, xóa policy, sync, deploy; lượt 3 web và docs,
chỉ bắt đầu sau khi design owner duyệt Q-60.

## Số đo của lượt 1 (và lượt 2 cho M-16, M-18)

Mỗi mục: viết thành unit test hoặc ca parity, ghi kết quả vào bảng này. Cột "Mong đợi" là điều spec hoặc quyết định trên
dựa vào; kết quả khác → dừng, báo chủ dự án.

| # | Đo gì | Vendor | Mong đợi | Kết quả |
|---|-------|--------|----------|---------|
| M-1 | `insert`, `update` trong transaction `readOnly` | Postgres, MySQL | database từ chối, không dòng nào đổi | **Khớp.** Postgres 13.16: `insert`, `update` → `25006` "cannot execute INSERT/UPDATE in a read-only transaction". MySQL 8.4.13: `ER_CANT_EXECUTE_IN_READ_ONLY_TRANSACTION` (1792, `25006`). Bảng nguyên. |
| M-2 | Hai câu lệnh trong một lần gọi, có và không có bind; Postgres có và không có `queryMode: 'extended'` | Postgres, MySQL | chỉ một câu chạy hoặc lỗi; với `extended` Postgres từ chối cả khi không có bind | **Khớp.** Postgres không `extended`, không bind: cả hai câu chạy; trong transaction chỉ đọc `select 1; commit; insert …` **commit được dòng ghi** (đo). Có bind hoặc có `extended`: `42601` "cannot insert multiple commands into a prepared statement". MySQL: `ER_PARSE_ERROR` cả có và không bind. SQLite: không lỗi, câu thứ hai không chạy. |
| M-3 | Đặt và hết timeout cho `select` và cho lệnh ghi; connection dùng lại được | Postgres, MySQL | câu lệnh dừng trong khoảng timeout; chọn cách cho MySQL | **Khớp, chọn A cho MySQL.** Postgres `set_config('statement_timeout', :ms, true)`: `select` và `update` dừng ở ~305 ms (`57014`), giá trị không lọt sang lần sau (`show statement_timeout` = 0). MySQL A `.timeout(ms, { cancel: true })` (`KILL QUERY` từ connection khác): `select` và `update` dừng ở ~310 ms (`KnexTimeoutError`), connection dùng lại được, không câu nào còn trong processlist. MySQL B `MAX_EXECUTION_TIME`: dừng `select` (`ER_QUERY_TIMEOUT` 3024), **không** dừng `update` (phải `KILL` tay sau 330 s). SQLite `interrupt()`: `SQLITE_INTERRUPT` ở 301 ms. |
| M-4 | Số dòng bị ảnh hưởng của `insert`, `update` qua `knex.raw` | Postgres, MySQL | `rowCount`, `affectedRows` | **Khớp.** `insert` 1, `update` 5 dòng 5, không dòng 0 trên ba vendor (pg `rowCount`, mysql2 `affectedRows`, SQLite `select changes()`). MySQL đếm dòng khớp, không phải dòng đổi (`update` cùng giá trị: `affectedRows` 5, `changedRows` 0), cùng cách với Postgres, SQLite. |
| M-5 | `RETURNING` và `last_insert_id()` giữa hai bước; rollback khi vượt khoảng | Postgres, MySQL | giá trị tới bước sau; bảng nguyên sau rollback | **Khớp.** `RETURNING` đưa id sang bước sau trên Postgres, SQLite; MySQL `returning` → `ER_PARSE_ERROR`, `select last_insert_id() as id` đưa id sang bước sau. Ném lỗi khi số dòng ngoài khoảng: bảng nguyên trên ba vendor. |
| M-6 | Hai request cùng một endpoint ghi khóa lẫn nhau | Postgres, MySQL | một bên bị hủy, rollback, mã lỗi lọc được | **Khớp.** Postgres `40P01` "deadlock detected" (sau ~1 s), MySQL `ER_LOCK_DEADLOCK` (1213, `40001`); bên kia commit; hai mã qua `errorCode()`. SQLite (pool 1): hai request xếp hàng, cả hai commit. |
| M-7 | `with x as (delete … returning *) select …` và `query_to_xml('delete …')` trong transaction chỉ đọc; `select … into outfile` | Postgres; MySQL | database từ chối ghi; ghi kết quả vào G-6 | **KHÁC ở MySQL.** Postgres: CTE `delete … returning` → `25006`; bọc trong câu bọc → `0A000` "WITH clause containing a data-modifying statement must be at the top level" (cả khi không chỉ đọc); `query_to_xml('delete …')` → `0A000` "DELETE is not allowed in a non-volatile function"; `setval`, `create temp table` → `25006`. MySQL: `secure_file_priv` của image `mysql:8` là `/var/lib/mysql-files/`; `select … into outfile '/var/lib/mysql-files/…'` **chạy được trong transaction chỉ đọc và ghi một file trên máy database** (5 dòng); đường ngoài thư mục đó → `ER_OPTION_PREVENTS_STATEMENT`; trong câu bọc của GET → `ER_PARSE_ERROR`. `select … into @var` chạy được (biến phiên, không ghi bảng). |
| M-8 | `PRAGMA query_only` với nhiều request đồng thời; pool mặc định và `DB_POOL__MAX=2` | SQLite | pool 1: không lọt; pool 2: ghi kết quả, nếu lọt thì báo | **Khớp.** Pool mặc định `{min:1,max:1}` và `DB_POOL__MAX=2`: 40 request đọc (ghi thử bên trong bị `SQLITE_READONLY`) xen 40 request ghi: 0 dòng lọt từ request đọc, 40/40 request ghi thành công. `OFF` sau câu lỗi: connection ghi lại được. `readOnly` của Knex trên SQLite: lệnh ghi chạy (đo lại, như guide). |
| M-9 | Câu bọc với `select` thường và CTE | Postgres, MySQL (SQLite đã đo) | chạy đúng, giới hạn đúng | **Khớp với `select` thường và CTE** (ba vendor, giới hạn đúng, `order by` bên trong giữ thứ tự). Hai điều ngoài cột "Mong đợi": câu SQL kết thúc bằng chú thích `--` làm câu bọc hỏng trên ba vendor (câu bọc phải xuống dòng trước `)`); cột trùng tên (`select a.id, b.id`): MySQL `ER_DUP_FIELDNAME`, Postgres giữ một cột `id`, SQLite đổi thành `id:1`. |
| M-10 | Mảng: `in (:ids)` sau khi bộ chạy tách tên | ba vendor | khớp đúng các dòng | **Khớp.** `in (:__ids_0, :__ids_1, :__ids_2)` đúng dòng trên ba vendor (số và chuỗi có dấu nháy). Không tách: Postgres `22P02`, MySQL đúng (mysql2 tự tách), SQLite **trả 0 dòng, không lỗi**. |
| M-11 | `\?` và `\:name` trong câu SQL | ba vendor | ra `?` và `:name` chữ | **KHÁC ở SQLite.** `\:name` ra `:name` trên ba vendor. `\?` ra `?` trên Postgres, MySQL, nhưng **ra `\?` (giữ dấu gạch) trên SQLite**. `?` không gạch trong chuỗi: Postgres hỏng (`'a?b'` thành `'a$1b'`, kể cả khi không có tham số nào: không lỗi, sai giá trị), MySQL và SQLite đúng. Toán tử jsonb `\?` đúng trên Postgres. `'5'::int` khi có tham số tên `int`: `42601` (đúng như luật R8 dự đoán). |
| M-12 | Người gọi ngắt kết nối khi câu lệnh đang chạy | ba vendor | câu lệnh bị hủy; lệnh ghi rollback | **Khớp.** Postgres `knex.client.cancelQuery(conn)` → `57014` "canceling statement due to user request" (~260 ms), MySQL → `ER_QUERY_INTERRUPTED` (1317, ~208 ms), cả `select` và `update`; bảng nguyên, connection dùng lại được. SQLite `interrupt()` trong transaction ghi: `SQLITE_INTERRUPT`, SQLite tự rollback (`rollback` sau đó báo "no transaction is active"), bảng nguyên. |
| M-13 | `/api/x` với extension tên `api`: cờ bật và cờ tắt | — | bật: Custom API trả lời; tắt: extension trả lời | **Khớp.** Bản build local trên SQLite với một endpoint extension `id: 'api'` (`router.all('/x')`). Cờ tắt: `GET`, `POST`, `HEAD`, `OPTIONS /api/x` → 200 của extension; `/backoffice/custom-apis` và `/api/nothing` → 404 `ROUTE_NOT_FOUND` của handler 404. Cờ bật: `GET /api/x` → 200 của endpoint Custom API; `POST`, `PATCH`, `DELETE`, `OPTIONS /api/x` → 404 của Custom API, extension không nhận request nào (G-5). |
| M-14 | `HEAD`, `OPTIONS` tới `/api/x` | — | ghi lại hành vi vào contract | **Đo, đã ghi vào contract.** Route khác của API: `HEAD` đi vào handler `GET` (200, không body); `OPTIONS` có `Allow` cho path trong `router-options.ts`, 404 cho `/backoffice/*`. Bản đầu của controller trả 404 cho `HEAD`; đã sửa để `HEAD` chạy endpoint `GET` như mọi route (unit test). `OPTIONS /api/x`: có user → 404; không user → 401 (dòng 2 của bảng thứ tự trả lời); preflight khi `CORS_ENABLED` do middleware CORS trả lời trước controller [Inference, chưa đo với CORS bật]. |
| M-15 | Danh sách key của `sanitizeQuery`; `?filter=` sai dạng tới `/api/x` | — | danh sách tên nêu trong trang hướng dẫn; `sanitizeQuery` có sửa `req.query` không | **Đo.** `sanitizeQuery` không sửa `req.query`: tham số query tên `filter`, `limit`, `fields` nhận đúng giá trị chuỗi (`fields=a,b` → `"a,b"`). Nhưng nó kiểm trước controller: `filter` không phải JSON → 400 `Invalid JSON for filter object`; `meta` khác `total_count`, `filter_count` → 400; `alias` không phải object → 400; `aggregate=x` → 500 (có sẵn ở mọi route, ví dụ `/server/info?aggregate=x`). `sort`, `search`, `export`, `deep`, `page`, `offset`, `groupBy`, `version` qua được middleware và chỉ bị từ chối khi không khai báo. Câu trả lời 400 đó giống nhau cho mọi path và cả khi chưa đăng nhập (đo `/api/nothing?filter=abc`). Trang hướng dẫn nêu: tránh `filter`, `meta`, `alias`, `aggregate` làm tên tham số query. |
| M-16 | Cột JSON của `backoffice_endpoints` qua `readState()` của sync | MySQL, SQLite | mảng; nếu là chuỗi thì thêm cast | **SQLite: chuỗi** (đọc thẳng file DB của cặp parity, lượt 2: `params`, `policies` là `string`). **MySQL 8: mảng** (mysql2 tự đọc cột `json`; đo bằng knex trên database của cặp parity, không qua `ItemsService`). Đã thêm cast (`fromJson` trong `readEndpoints`, mọi vendor); cast nhận cả hai dạng. |
| M-17 | Tạo, sửa, xóa `backoffice_password_policies` có ghi activity, revision không | Postgres | ghi lại; sửa Assumptions của spec cho khớp | **Đo: có ghi.** Postgres, qua `POST/PATCH/DELETE /backoffice/password-policies`: `directus_activity` có ba dòng `create`, `update`, `delete`; `directus_revisions` có một dòng cho `create` và một cho `update`, `data` là **cả dòng** (với 042 là cả câu SQL và tham số), `delta` là phần đổi; `delete` không có revision. Theo điểm 14 của plan: sửa Assumptions của spec. |
| M-18 | Thời gian từ lúc tạo, sửa, tắt, xóa endpoint ở một replica tới lúc replica khác trả lời theo định nghĩa mới | Postgres, 3 replica (`deploy/compose`) | dưới 1 giây (SC-010) | **Khớp.** Bản build local của lượt 2, 2026-12-19: 10 lần đo (5 endpoint, replica 2 và 3) 9, 10, 11, 11, 12, 12, 12, 18, 27, 35 ms; sửa, tắt, xóa ở replica 2 thấy ở replica 3 dưới 1 giây (ngưỡng của test; thời gian từng bước không in ra). Test giữ ngưỡng 1 giây. |

Số đo ngày 2026-12-19 (T003–T010), script ở thư mục scratchpad của phiên, không commit: Postgres 13.16 (postgis
13-3.4-alpine), MySQL 8.4.13 (`mysql:8`), SQLite qua sqlite3 5.1.7; knex 3.1.0, pg 8.16.3, mysql2 3.22.6. M-13..M-15 đo
ở T033a (bản build local của commit lượt 1 trên SQLite, cùng ngày), M-16 ở lượt 2. T002: đọc bảy file đã nêu, không thấy chỗ nào khác R1–R13. Cổng T033a: extension tên `api` không thắng route mới (M-13), không dừng.

**T042 (đọc code, lượt 1)**: log request chung của API là pino-http (`createExpressLogger`,
`apps/api/src/logger/index.ts`); serializer `req` ghi `url` gồm path và query string qua `redactQuery`
(`logger/redact-query.ts`), chỉ thay `access_token`. Body không có trong dòng log. G-9 của spec ghi theo đó.

**Cổng T011: dừng, rồi mở.** Hai dòng khác cột "Mong đợi": M-7 (MySQL ghi được file trong transaction chỉ đọc) và M-11
(`\?` trên SQLite). Chủ dự án duyệt hai đề xuất ngày 2026-12-19: M-7 giữ câu bọc và luật khi lưu, ghi vào G-6; M-11 luật
`?` theo vendor (R8). Các dòng còn lại khớp.

## Audit 2026-12-21 (ponytail audit, sửa theo chủ dự án)

- MariaDB 11.4.14 bỏ `order by` của bảng dẫn xuất: `select * from (select code from t order by code desc) as t limit 2`
  trả `a, b` (MySQL 8.4.13 giữ thứ tự); dạng `(\n<sql>\n) limit n` đúng thứ tự trên cả hai, kể cả khi câu có `limit`
  riêng (đo bằng CLI ở session audit). Từ nay trên client mysql, câu GET bắt đầu bằng `select` chạy dạng ngoặc (hoặc
  nguyên câu khi số dòng không giới hạn); Postgres, SQLite và câu bắt đầu bằng `with` giữ câu bọc cũ. Hệ quả của dạng
  ngoặc: cột trùng tên (`select a.id, b.id`) không còn lỗi `ER_DUP_FIELDNAME` trên MySQL (M-9), mysql2 giữ một khóa như
  Postgres (chưa đo). Câu `with` trên MariaDB vẫn có thể mất thứ tự: `(with ...) limit n` lỗi cú pháp 1064 ở đó; chủ
  dự án chọn ghi vào Giới hạn của guide (G-11), không từ chối khi lưu. MySQL 5.7 chưa đo. Ca parity "the row limit cuts the
  answer" đổi sang `order by code desc`; CI của mỗi commit chạy MySQL 8, MariaDB chỉ có ở nightly (`maria`), nên lỗi này
  chỉ lộ ở nightly.
- Giá trị JSON một câu trả về (pg json/jsonb, cột JSON mysql2 đã parse) được bind thành chuỗi JSON như tham số `json`;
  trước đó một mảng bị tách như tham số danh sách (`set tags = :__a_tags_0, :__a_tags_1`).
- Khi người gọi ngắt trên Postgres, MySQL: connection được đánh dấu bỏ (`__knex__disposed`) trước khi gửi lệnh hủy, để
  lệnh hủy không trúng request khác nhận lại connection đó (khả năng này là suy luận, chưa tái hiện).
- Log `commit` và xóa response cache nằm ngoài `try` của lệnh ghi: xóa cache lỗi sau commit trả 500 nhưng không ghi
  `rollback`.
- Định nghĩa đọc từ bảng chạy lại luật khi lưu (chỉ luật chữ) mỗi lần nạp; dòng không qua (ví dụ ghi qua `/items` của
  Directus cùng DB) không được phục vụ, kèm một dòng log warn không chứa câu SQL.
