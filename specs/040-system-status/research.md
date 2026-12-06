# Research: Trang trạng thái hệ thống trong Settings (040)

Đọc code và đo ngày 2026-12-06. Mục ghi [Inference] là suy ra từ code hoặc tài liệu, chưa chạy; mục ghi [Unverified]
chưa có nguồn kiểm. Các mục còn lại có nguồn là file và dòng ghi kèm, hoặc phép đo ghi ở R3.

## R1. Route và quyền

- **Decision**: một route `GET /backoffice/status` trong controller mới `backoffice-status.controller.ts`, theo đúng
  khuôn `private service(req, res)` của `backoffice-sync.controller.ts:53`–`:60`: không có `accountability.user` →
  `InvalidCredentialsError` (401); có user mà không `admin` → `ForbiddenError` (403); `res.locals.cache = false`. Câu trả
  lời `{ data }` qua `respond`. Phiên share không có `user` nên nhận 401 [Inference; test parity xác nhận].
- **Rationale**: spec điểm 12 chọn "như các route chỉ admin khác dưới `/backoffice/`"; không đặt mã riêng cho 040.
- **Alternatives**: 403 cho mọi trường hợp (khác các route `/backoffice/` khác, không có lợi ích).

## R2. Nơi đặt logic

- **Decision**: một module thuần `apps/api/src/status/status.ts` xuất `readStatus(context)`; context gồm `knex`,
  `schema`, `accountability` và hai factory có sẵn (`ExtensionsService` ở `providers.ts:97`, `BackofficeIndexesService`
  ở `providers.ts:221`). Controller chỉ kiểm quyền rồi gọi. Chín section là chín hàm nhỏ trong cùng module, gom bằng
  `Promise.allSettled`.
- **Rationale**: như `auth/sessions/sessions.ts` của 036: không provider mới, không lib mới; dễ unit test từng section.
- **Alternatives**: `BackofficeStatusService` là provider (thêm một dòng `providers.ts` mà không có state nào để giữ).

## R3. Lọc thông báo lỗi (đo 2026-12-06)

- **Đo**: script Node gọi Knex 3.1 + `pg` và `ioredis` của repo với cấu hình sai (host `127.0.0.1:1`, host
  `db-internal.invalid`, user `secretuser`, database `secretdb`):

  | Ca | `code` | `message` | Thuộc tính khác |
  |----|--------|-----------|-----------------|
  | Postgres, cổng đóng | `ECONNREFUSED` | `connect ECONNREFUSED 127.0.0.1:1` | `address`, `port` |
  | Postgres, DNS sai | `ENOTFOUND` | `getaddrinfo ENOTFOUND db-internal.invalid` | `hostname` |
  | Redis, cổng đóng (`lazyConnect`, không retry) | không có | `Connection is closed.` | không |

  Kết luận: `message` và các thuộc tính của lỗi kết nối Postgres chứa host và cổng. [Inference] Lỗi xác thực của
  Postgres có tên user trong `message` (`password authentication failed for user "..."`); không đo.
- **Decision**: section lỗi trả `error: <mã>`; mã là `error.code` khi nó là chuỗi khớp `^[A-Za-z0-9_]{1,40}$`, nếu
  không thì `ERROR`; quá giờ là `TIMEOUT`. Không bao giờ trả `message`, `stack`, hay thuộc tính nào khác của lỗi. Trường
  `output` của các phép thử health (`server.service.ts:283`, `:407`) không bao giờ được chuyển sang câu trả lời; module
  chỉ lấy `output.code` rồi cho qua cùng bộ lọc mã ở trên.
- **Log (chủ dự án 2026-12-06, cách (a), FR-019a)**: `health()` ghi `logger.warn` và `logger.error(output, ...)` sau
  khi gom kết quả (`server.service.ts:175`, `:184`); ba phép thử tự chúng không ghi log. Vì R4 gọi riêng từng phép thử,
  module trạng thái tự ghi: mỗi section có `status: 'error'` ghi một dòng `useLogger().warn` với chuỗi cố định gồm tên
  section và mã đã lọc (ví dụ `[status] storage in ERROR state: ECONNREFUSED`); không truyền đối tượng lỗi, `message`
  hay `stack` vào logger. Section `warn` (chậm quá ngưỡng, index lỗi, extension thiếu file, flow lệch) và section `ok`
  không ghi. Log của `/server/health` không đổi.
- **Alternatives**: bảng dịch mã sang câu chữ ở API (web đã có i18n, làm ở web); regex xóa host khỏi `message` (không
  chứng minh được là đủ).

## R4. Database, cache, storage: dùng lại phép thử của health

- **Hiện trạng**: `testDatabase`, `testCache`, `testStorage` là hàm lồng trong `ServerService.health()`
  (`server.service.ts:200`, `:257`, `:382`), dùng `env` và `checkID` của hàm ngoài; `health()` chạy cả sáu phép thử trong
  một `Promise.all` (`:157`).
- **Decision (đề xuất, điểm duyệt 1)**: đưa ba hàm đó ra mức module của `server.service.ts` và `export` chúng (nhận
  `checkID` làm tham số, đọc `env` bằng `useEnv()`); `health()` gọi lại đúng ba hàm đó theo thứ tự cũ. Nội dung hàm
  không đổi một dòng; `/server/health` trả cùng kết quả (test `server.service.test.ts` và parity `server/health.test.ts`
  hiện có canh). Module trạng thái gọi từng hàm riêng, mỗi hàm một giới hạn thời gian.
- **Rationale**: FR-024 đòi mỗi phần có giới hạn riêng. Nếu gọi `health()` một lần cho ba section thì một storage treo
  làm cả Database và Cache cùng "quá thời gian" (sai thông tin cho admin), và hai phép thử rate limiter chạy thừa.
- **Alternatives**: (B) gọi `health()` một lần, ba section chung một giới hạn thời gian: không sửa file port nhưng vi
  phạm tinh thần FR-024 khi storage treo; (C) chép ba phép thử sang module mới: hai bản phải giữ đồng bộ, trái "dùng lại,
  không chép".
- **Ánh xạ**: Database lấy `responseTime` (ms, mức), `connectionsUsed`, `connectionsAvailable`; Cache lấy
  `cache:responseTime`; Storage lấy từng `storage:<location>:responseTime`. Mức `warn` của health (chậm quá ngưỡng
  `*_HEALTHCHECK_THRESHOLD`) giữ nguyên (FR-016). `CACHE_ENABLED` khác `true` → section Cache `enabled: false`, mức ok.
- Loại database: `getDatabaseClient(knex)` (tên vendor, không phải giá trị `DB_CLIENT`). Store và TTL của cache: giá trị
  `CACHE_STORE`, `CACHE_TTL` (Input yêu cầu hiện; không phải bí mật).

## R5. Phiên bản database

- **Hiện trạng**: không có code nào đọc (spec, hiện trạng 3).
- **Decision**: một bảng câu truy vấn theo vendor trong module trạng thái, bọc `try/catch`; lỗi hoặc vendor không có
  trong bảng → `version: null` (trang để trống dòng đó). Chuỗi kết quả cắt còn 100 ký tự.

  | Vendor | Câu truy vấn | Kiểm |
  |--------|--------------|------|
  | postgres, cockroachdb, redshift | `SHOW server_version` | Postgres: unit + parity; hai vendor kia [Unverified] |
  | mysql (gồm MariaDB) | `SELECT VERSION()` | parity MySQL |
  | sqlite | `SELECT sqlite_version()` | unit + parity |
  | mssql | `SELECT SERVERPROPERTY('ProductVersion')` | [Unverified] |
  | oracle | không có câu nào | `null` |

- **Rationale**: CI chỉ chạy Postgres, MySQL, SQLite; vendor khác không đo được ở 040, nên lỗi phải rơi về trống thay vì
  làm hỏng section.
- **Alternatives**: `knex.client.version` (chỉ dialect `pg` đặt giá trị này [Inference]).

## R6. Migration

- **Decision**: gọi `checkMigrations(knex)` (`validate-migrations.ts:65`) và chỉ dùng `boRequired`, `boCompleted`,
  `boMissing`, `boExtra`: `total = boRequired.length`, `applied = total - boMissing.length`, `missing = boMissing`,
  `unknown = boExtra`. Mức: `missing` có phần tử → error; `unknown` có phần tử → warn.
- **Ghi chú**: hàm đó cũng đọc `directus_migrations` và thư mục migration tùy biến; kết quả của phần đó bị bỏ, không vào
  câu trả lời (FR-009). Không viết hàm mới chỉ để bớt một câu `select`.
- App thoát mã 1 khi lệch migration lúc khởi động (`validate-migrations.ts:112`–`:152`), nên `missing` chỉ xảy ra khi
  dòng `backoffice_migrations` bị xóa sau khi instance đã chạy; `unknown` xảy ra ở replica bản cũ lúc rolling update.

## R7. Index

- **Hiện trạng**: `list(collection)` nhận một collection (`backoffice-indexes.service.ts:75`); luật "creating quá 1 giờ"
  ở `view` và `isStale` (`:263`, `:276`), đều `private`.
- **Decision**: thêm một hàm public `pending()` vào `BackofficeIndexesService` (code riêng của Backoffice từ 030): đọc
  các dòng `status` là `creating` hoặc `failed` của mọi collection, đưa từng dòng qua `view` có sẵn (nên dòng `creating`
  quá hạn đọc thành `failed`), trả hai nhóm. Section: `creating` (số), `failed` (số), `items` là tối đa 20 dòng lỗi
  `{ collection, name }`. Mức: `failed > 0` → warn.
- **Ghi chú (chủ dự án 2026-12-06, cách (a), FR-010)**: cột `error` là `message` gốc của driver, cắt 1000 ký tự
  (`services/backoffice-indexes/jobs.ts:97`–`:101`), có thể chứa host khi index lỗi vì mất kết nối [Inference từ phép
  đo ở R3]. Module trạng thái không đọc cột đó; `pending()` có thể trả nó (trang Data Model của 030 hiện chuỗi này cho
  admin) nhưng section `indexes` chỉ lấy `collection` và `name`. Web ghi chỗ xem lỗi là Settings > Data Model.
- **Alternatives**: chép luật `STALE_MS` sang module trạng thái (hai nơi giữ một luật).

## R8. Redis

- **Decision**: `redisConfigAvailable()` (`redis/index.ts:4`) → `configured`. Khi có: `useRedis().ping()` có đo thời
  gian; `useRedis().info('memory')` rồi đọc dòng `used_memory:<số>` → `memory_bytes` (số byte, web định dạng). `info`
  lỗi hoặc không có dòng đó → `memory_bytes: null`, không đổi mức. Ping lỗi hoặc quá giờ → error. Không ngưỡng cho ping
  (health không có ngưỡng Redis). Không `SCAN`, không `DBSIZE`.
- **Ghi chú**: `useRedis()` trả kết nối dùng chung của tiến trình (`use-redis.ts:20`); không mở kết nối mới khi Redis đã
  được bus dùng. ioredis xếp hàng lệnh khi mất kết nối [Inference], nên giới hạn thời gian của section là thứ kết thúc
  lần đọc.

## R9. Extensions

- **Decision**: `ExtensionsService.readAll()` (`extensions.service.ts:261`). Chỉ tính dòng mức trên (`bundle === null`):
  `installed` = số dòng, `enabled` = số dòng có `meta.enabled`, `missing` = tên (`meta.folder`) của dòng có
  `schema === null`, tối đa 20 tên kèm `missing_total`. Mức: `missing_total > 0` → warn.
- **Ghi chú**: `readAll` chờ manager nạp xong (`isReloading`); extension con của bundle không đếm riêng. Extension có
  file nhưng nạp lỗi không nhận ra được (`manager.ts:1170` chỉ ghi log), đã là giới hạn (2) của spec.

## R10. Flows

- **Hiện trạng**: `FlowManager` giữ `private flows` và `private isLoaded` (`flows.ts:66`–`:68`); `unload` đặt
  `this.flows = {}` và `isLoaded = false` (`:402`, `:407`), nên map được dựng lại ở mỗi lần nạp lại (trả lời điểm
  [Inference] của hiện trạng 19). Hai hàm public đã có mẫu chờ hàng đợi nạp lại: `if (this.reloadQueue.pending > 0)
  await this.reloadQueue.onIdle()` (`:126`, `:145`).
- **Decision**: thêm một hàm public `loadedCount(): Promise<number>` vào `FlowManager` với đúng mẫu chờ đó, trả số khóa
  của `flows` (0 khi chưa nạp). Comment `Backoffice (spec 040, FR-014a)` theo Nguyên tắc IX. Section đếm
  `directus_flows` có `status = 'active'` nhóm theo `trigger` (một câu `select ... group by`), `active` là tổng,
  `loaded` là kết quả của hàm mới. Mức: `loaded !== active` → warn.
- **Ghi chú**: `load` đưa mọi flow active vào map trước khi xét trigger (`:177`), nên flow active chưa có trigger cũng
  được tính ở cả hai phía; nhóm đó có khóa `none` trong `by_trigger`. Tin nạp lại đi qua bus: giữa lúc một flow được sửa
  và lúc instance nhận tin, hai số có thể lệch trong chốc lát (Edge Cases của spec).
- **Alternatives**: đọc `flows` bằng ép kiểu từ ngoài (không sửa file port nhưng phá `private`).

## R11. Ứng dụng và instance

- **Decision**: `version` = `BACKOFFICE_VERSION` (`apps/api/src/version.ts:3`), `node` = `process.versions.node`,
  `uptime` = `Math.floor(process.uptime())` giây, `instance` = `os.hostname()` (tên pod ở Kubernetes, mã container ở
  compose [Inference]). `instance` nằm ở mức trên của câu trả lời, section `app` không lặp lại. Section `app` luôn ok.
- Tên instance có bí mật không (spec Assumptions "plan kiểm lại"): trên máy ảo, hostname có thể là tên nội bộ đầy đủ của
  máy chạy API [Inference]. Nó chỉ tới admin, Input mục tiêu 6 yêu cầu hiện, và nó không phải host của database, Redis
  hay storage (FR-018 đã ghi ngoại lệ). Giữ nguyên giá trị, không cắt, không băm.
- Trạng thái "đang tắt" (`SERVER_ONLINE === false`, `/server/health` báo error) không đưa vào 040 (điểm duyệt 5).

## R12. Giới hạn thời gian và mức tổng

- **Decision**: hằng `SECTION_TIMEOUT_MS = 5000` trong module (không biến môi trường mới). Mỗi section chạy trong
  `Promise.race` với một timer; hết giờ → `{ status: 'error', error: 'TIMEOUT' }`. Việc bên dưới không bị hủy (Knex,
  ioredis, storage không có nút hủy chung); nó tự kết thúc theo timeout của driver. `status` tổng là mức nặng nhất của
  chín section.
- SC-005 ("giới hạn của một phần cộng 2 giây") kiểm bằng unit test với một section giả treo và timer giả.

## R13. Web: nhận biết, route, trang

- **Decision**: dòng menu trong `SettingsNavigation.vue` hiện theo `useEnvironmentSync().available` (clarify câu 1), không
  composable mới. Route `settings-status` (`path: 'status'`) trong `modules/settings.ts` cạnh `settings-sync`.
  `StatusRoute.vue` theo khuôn `SyncRoute.vue:32`–`:34`, `:94`: chờ `ready`, `available` là `false` thì hiện
  `ContentNotFound` của Settings và không gọi API (trả lời điểm "mở thẳng địa chỉ" của Edge Cases). Người không phải
  admin không có module Settings (`modules/index.test.ts:54` [Inference]) nên gặp trang not-found của app.
- Trang gọi `GET /backoffice/status` bằng `apiFetch` khi mount (sau `ready`) và khi bấm Refresh; khi bắt đầu tải thì bỏ
  dữ liệu cũ (US3 kịch bản 5). Không `setInterval`, không dùng `use-auto-refresh`. Thời điểm đọc lấy ở trình duyệt.
- Không cần `use-system-status.ts`: trạng thái của trang là ba `ref` trong `StatusRoute.vue`.
- Bố cục chưa có recipe: Q-58 ở [contracts/web.md](./contracts/web.md), design owner duyệt 2026-12-06 theo đề xuất
  (Nguyên tắc XII).

## R14. Parity, deploy, E2E, docs

- Parity: `tests/parity/src/server/status.test.ts`, thêm vào danh sách `src/server/*` của `suite.ts:4`. D-224 và D-224.1
  loại `doc` trong `accepted-differences.ts` (như D-220, D-222.2: test kiểm từng app, không so hai câu trả lời).
- Deploy: `tests/parity/src/deploy/status.test.ts` gọi thẳng từng replica qua `instances.ts`.
- E2E: `settings-status.spec.ts`; thêm một dòng `GET /backoffice/status` vào `helpers/allowed-paths.ts` và
  `apps/web/src/test-utils/fetch.ts` (`KNOWN_REQUESTS`); `settings-parity-ui.spec.ts:284` thêm `'System Status'` vào bộ
  lọc dòng menu chỉ có ở Backoffice (bài học 035).
- Docs 033: `guides/system-status.md` (vi, en), `nav.ts`, một ảnh mỗi ngôn ngữ bằng `docs:shots`, route trong
  `api/supplement/backoffice.yaml` + `en.json`, chạy `sync-docs-api.mjs` trong cùng commit với route (bài học 036).
- Chi tiết ở [contracts/tests.md](./contracts/tests.md).

## R15. Hai lượt

- Lượt 1 (API): R1–R12, parity, deploy, API supplement của docs, bảng D-224 trong `accepted-differences.ts`.
- Lượt 2 (web): R13, E2E, a11y, guide vi/en và ảnh, recipe Q-58 vào `component-specs.md`, đóng spec.
- Lượt 2 không bắt đầu trước khi Q-58 được duyệt.
