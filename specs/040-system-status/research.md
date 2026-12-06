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

## Bổ sung D-224.2: gom mọi instance (2026-12-06)

Đọc code 2026-12-06 sau khi chủ dự án chốt ba câu của bổ sung (spec, mục Clarifications "Bổ sung 2026-12-06"). Chưa chạy
thử phần nào dưới đây.

## R16. Danh sách instance trên Redis

- **Decision**: mỗi instance một khóa `backoffice:status:<bus>:instance:<id>` (giá trị JSON `{ name, version }`, ghi bằng
  `SET … PX 30000`) và một set `backoffice:status:<bus>:instances` chứa các `<id>` (`SADD`); hai lệnh đi chung một
  pipeline mỗi 10 giây, lần đầu ngay khi khởi động. `<id>` = `processId()` của `@backoffice/utils/node` (md5 của tên máy,
  pid và mốc khởi động; extension manager đã dùng, `apps/api/src/extensions/manager.ts:170`), nên hai replica trùng tên
  máy là hai mục và một instance khởi động lại là mục mới. `<bus>` = `REDIS_BUS_NAMESPACE` (mặc định `directus:bus`,
  `apps/api/src/bus/lib/use-bus.ts:27`): danh sách có đúng phạm vi của bus, instance nào có trên danh sách thì nhận được
  câu hỏi (FR-036), và hai cụm dùng chung Redis nhưng khác namespace của bus không thấy nhau.
- Đọc: `SMEMBERS`, rồi một pipeline `GET` + `PTTL` cho từng `<id>`. Khóa còn giá trị là mục còn hạn; "thấy lần cuối" =
  `30000 − PTTL` ms, tính bằng đồng hồ của Redis, không so đồng hồ hai máy (Edge Cases của bổ sung). `<id>` có khóa đã
  hết hạn bị `SREM` khỏi set ngay lúc đọc. Dừng êm: `DEL` khóa và `SREM` (FR-035).
- Dùng kết nối `useRedis()` sẵn có (`apps/api/src/redis/index.ts`), không mở kết nối mới; không shutdown task nào của
  Backoffice đóng kết nối đó (`grep onServerShutdown`, 2026-12-06), nên việc xóa mục lúc dừng không phụ thuộc thứ tự task.
- Không có Redis (`redisConfigAvailable()` sai): không ghi gì, không timer; câu trả lời chỉ có chính instance đó.
- Lỗi khi ghi mục (Redis không tới được): bỏ qua, không log mỗi 10 giây; phần Redis của trang đã báo lỗi. Trong lúc đó
  instance này mất khỏi danh sách sau 30 giây.
- **Alternatives**: một khóa mỗi instance và `SCAN` theo tiền tố (quét toàn bộ khóa trên Redis dùng chung với Directus,
  lý do spec đã bỏ việc đếm khóa); một hash với mốc thời gian trong giá trị (phải so đồng hồ hai máy, hoặc Lua `TIME`);
  `HEXPIRE` theo field (cần Redis ≥ 7.4 [Unverified] cho mọi nơi triển khai); kv của `@backoffice/memory` (`ttl` theo
  instance của kv, không có phép liệt kê khóa: `libs/memory/src/kv/types/class.ts`).

## R17. Hỏi và trả lời qua bus

- **Decision**: hai kênh trên `useBus()` (bus tự thêm namespace): `backoffice-status:ask` và `backoffice-status:answer`.
  Directus không đăng ký kênh nào bắt đầu bằng `backoffice` [Inference: kênh của bus trong code port là `schemaChanged`,
  `schemaCache--done`, kênh nạp lại của extension manager và của flows, `websocket.event`, khóa máy của đồng bộ
  extension; Directus 11.17.4 dùng cùng bộ đó]. Mỗi instance có Redis đăng ký cả hai kênh khi khởi động.
- Câu hỏi `{ id, origin }`: `id` là `nanoid` của lần đọc, `origin` là `<id>` của instance điều phối. Instance nhận câu
  hỏi bỏ qua câu hỏi sai dạng (`id` không khớp `^[A-Za-z0-9_-]{1,32}$`, `origin` không phải chuỗi), câu hỏi của chính nó,
  và `id` đã gặp (giữ 100 `id` gần nhất). Nó đọc trạng thái bằng `readStatus` với context hệ thống
  (`getDatabase()`, `await getSchema()`, `accountability: null`; `ExtensionsService` và `BackofficeIndexesService` nhận
  `null`, `apps/api/src/services/extensions.service.ts:46`, `backoffice-indexes.service.ts:61`) rồi gửi
  `{ id, from, name, version, data }` lên kênh trả lời; `data` là đúng giá trị `readStatus` trả (đã lọc, FR-018, FR-019).
  Lỗi trước khi đọc (ví dụ `getSchema` lỗi) thì không trả lời: instance điều phối ghi "không trả lời".
- Instance điều phối: đọc danh sách (R16), gửi câu hỏi, đọc chính nó bằng context của người gọi như lượt 1, và gom câu
  trả lời có đúng `id` vào một map theo `from` (mỗi `from` một lần). Dừng chờ khi mọi `<id>` khác của danh sách đã trả
  lời, hoặc sau `PEER_WAIT_MS = 6000` (hằng số, không biến môi trường, Nguyên tắc VIII); câu trả lời đến sau bị bỏ. Kết
  thúc sớm giữ SC-001 (3 giây) khi mọi instance khỏe.
- Đọc danh sách hoặc gửi câu hỏi lỗi → `peers_unreachable: true` và chỉ có chính instance điều phối (FR-039).
- Câu hỏi chỉ phát ra sau bước kiểm admin của controller (FR-040). Ai ghi được lên Redis cũng phát được câu hỏi và làm
  mọi instance chạy phép thử; Redis là hạ tầng tin cậy (như mọi kênh bus khác), không thêm chữ ký.
- **Alternatives**: một kênh trả lời riêng theo từng câu hỏi (mỗi lần đọc một lệnh `SUBSCRIBE`/`UNSUBSCRIBE` lên Redis);
  gọi HTTP thẳng tới từng instance (cần địa chỉ nội bộ của từng pod và token: không có ở compose, Helm phải thêm Service
  headless); mỗi instance tự ghi trạng thái lên Redis theo chu kỳ (chạy phép thử ghi storage và cache liên tục, trái
  FR-004 và Giới hạn (4)).

## R18. Câu trả lời mở rộng, tương thích với lượt 1 và lượt 2

- **Decision**: giữ ba khóa của lượt 1 và thêm hai khóa:
  - `status`: mức nặng nhất trên mọi instance và cờ `peers_unreachable` (FR-038, FR-039);
  - `instance`, `sections`: tên và chín section của instance điều phối, như lượt 1;
  - `instances`: mỗi instance một phần tử, xếp theo `name` rồi `id`;
  - `peers_unreachable`: `true` khi không hỏi được (R17).
- Phần tử của `instances`: `{ id, name, version, coordinator, answered: true, status, sections }` hoặc
  `{ id, name, version, coordinator: false, answered: false, status: "error", last_seen_ms }`. `last_seen_ms` là số ms kể
  từ lần ghi gần nhất của mục (R16).
- Web lượt 2 đọc câu trả lời mới vẫn chạy (đọc `status`, `instance`, `sections`); trong lúc FE cũ chạy cùng BE mới, nhãn
  tổng của trang cũ có thể nặng hơn chín thẻ nó hiện (nhãn tổng là của cả cụm). Web lượt 4 đọc câu trả lời cũ (replica
  chưa có bổ sung) bằng cách dựng `instances` một phần tử từ `instance` và `sections` (Edge Cases của bổ sung).
- `id` là md5 hex, không chứa giá trị nào của danh sách cấm FR-018; tên trường không có chữ Directus (FR-006a).

## R19. Khởi động và dừng

- **Decision**: `startStatusPeers()` trong `startSchedules()` (`apps/api/src/app.ts`, sau `metricsSchedule`): khi có
  Redis thì ghi mục ngay, đặt `setInterval` 10 giây (`unref`), đăng ký hai kênh, và thêm một shutdown task: dừng timer,
  `DEL` + `SREM` mục của mình. Task của bus (`bus.disconnect`) đăng ký trước, ở lần gọi `useBus()` đầu tiên
  (`subscribeSchemaChanged`, `app.ts:29`), nên khi dừng instance ngừng nhận câu hỏi trước khi xóa mục; một lần đọc đúng
  lúc đó thấy nó "không trả lời" một lần (Edge Cases của bổ sung).
- Constitution VII: timer và map câu hỏi đang chờ là state tạm của tiến trình, danh sách instance nằm ở Redis; không
  lock. Không đổi hành vi SIGTERM ngoài một task tối đa `SHUTDOWN_TASK_TIMEOUT` (1 giây).
- `app.test.ts` gọi `startSchedules()`: test đó cần mock `startStatusPeers` hoặc chạy không Redis.

## R20. Web (lượt 4)

- **Decision**: `StatusRoute.vue` đọc `instances` (hoặc dựng một phần tử từ câu trả lời cũ, R18), hiện bảng instance ×
  chín section và chín thẻ của instance được chọn; chọn instance không gọi lại API. Bố cục chưa có mẫu: bổ sung recipe
  Q-58, câu 8 đến 13 ở [contracts/web.md](./contracts/web.md), design owner duyệt 2026-12-06 phương án (a) cả sáu
  câu (Nguyên tắc XII).
- Chuỗi mới ở overlay (bảng ở contracts/web.md); `status_instance_note` đổi nội dung.
- Không composable mới; không đổi request: vẫn một `GET /backoffice/status` khi mở và mỗi lần Refresh.

## R21. Kiểm thử

- Unit API: `status/registry.test.ts` (Redis giả có pipeline), `status/peers.test.ts` (hai instance trong một tiến
  trình trên bus `local` của `@backoffice/memory`, timer giả), `status/status.test.ts` (gộp câu trả lời), controller.
- Parity: trong môi trường parity mọi node Backoffice của cặp chính dùng chung `redis://redis:6379` và namespace mặc định
  của bus (`tests/parity/env/postgres.env:18`), nên một lần đọc ở `backoffice-api` liệt kê mọi node Backoffice đang chạy
  của các profile được bật. Test chỉ đòi: instance điều phối có trong `instances` với chín section, mọi phần tử đều trả
  lời, không phần tử nào chứa giá trị bí mật; khi profile `multi` chạy thì có tên của `backoffice-api-2`
  (`tests/parity/docker-compose.yml:501`); khi profile `cache-config` chạy thì không có node của nó (namespace bus riêng,
  `env/profile-cache-config.env`).
- Deploy: `deploy/status.test.ts` thêm hai ca trên ba replica: mọi câu trả lời qua load balancer có đủ ba tên đã trả
  lời; `docker kill` (SIGKILL) một replica → lần đọc kế tiếp có nó với `answered: false`, sau tối đa 40 giây thì mất;
  `docker kill -s TERM` một replica → mất ở lần đọc sau khi nó dừng; cuối file `compose up -d --wait backoffice-api`
  (cách của `shutdown.test.ts:81`, `tus.test.ts:94`).
- E2E: môi trường `web` có thể có hơn một node Backoffice trên cùng Redis (`backoffice-api-passkey`), nên test đòi ít
  nhất một dòng, mọi dòng đã trả lời, dòng của instance điều phối được đánh dấu.

## R22. Hai lượt của bổ sung

- Lượt 2 push trước, như đã duyệt (CI lượt 1 xanh).
- Lượt 3 (API): R16–R19, parity, deploy, API supplement của docs, contracts.
- Lượt 4 (web): R20, E2E, guide vi/en và ảnh, recipe Q-58 bổ sung vào `component-specs.md`. Không bắt đầu trước khi câu
  8–13 của Q-58 được duyệt.
