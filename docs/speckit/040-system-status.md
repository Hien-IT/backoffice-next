# 040: Trang trạng thái hệ thống trong Settings

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 5 của danh sách, ý tưởng từ bản fork Scalabus), chủ dự án chưa chọn
làm; chưa chạy bước nào. Mục này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng
cuối mục là đề xuất. Thư mục: `specs/040-system-status/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature
còn lại". Không sửa constitution, không DDL, không migration, không dependency mới, không biến môi trường mới. Khác biệt
API ghi theo Nguyên tắc X từ D-224.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 có `GET /server/health` (admin thấy chi tiết DB, cache, rate limiter, storage, email) và
  `GET /server/info`, không có màn nào trong app. Hai route đó giữ nguyên ở Backoffice (parity hiện có).
- Trang mới chỉ đọc, không ghi gì vào DB, Redis hay storage dùng chung ngoài các file thử mà `/server/health` vốn đã
  ghi.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa**: không có (đề xuất: gọi lại `ServerService.health()` chứ không sửa nó); web
`modules/settings/components/SettingsNavigation.vue` (thêm một dòng menu sau probe). Code mới: controller
`backoffice-status.controller.ts`, service gom dữ liệu, web `modules/settings/routes/status/StatusRoute.vue` và
`composables/use-system-status.ts`. Không chạm: `/server/*`, extension manager, index jobs, runner migration (chỉ đọc
trạng thái của chúng).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/040-system-status và đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Feature 040: trang trạng thái hệ thống trong Settings. Bối cảnh: Directus 11.17.4 chỉ có GET /server/health và /server/info dạng JSON, không có màn nào; Backoffice thêm migration riêng (022), job tạo index (030), extension tải lên (031), nhiều replica (019) nhưng admin muốn biết "hệ thống có ổn không" phải đọc log hoặc gọi API bằng tay. Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Admin mở Settings > System Status thấy một trang chỉ đọc gồm các phần: (a) Ứng dụng: phiên bản Backoffice, phiên bản Directus tương thích, phiên bản Node, thời gian đã chạy và tên của instance trả lời; (b) Database: loại, phiên bản, thời gian trả lời, số kết nối đang dùng và còn trống; (c) Migration: số migration của Directus đã chạy trên tổng số bản này biết, migration riêng của Backoffice đã chạy trên tổng số, liệt kê tên cái còn thiếu hoặc cái DB có mà bản này không biết; (d) Index: các index của 030 đang tạo hoặc lỗi kèm thông báo lỗi; (e) Cache: bật hay tắt, loại store, TTL, kết quả ghi đọc thử; (f) Redis: có cấu hình không, thời gian ping; (g) Storage: từng location với kết quả ghi đọc thử; (h) Extensions: số extension đã cài, đang bật, và extension có trong DB nhưng thiếu file. 2. Mỗi phần có nhãn trạng thái ok, cảnh báo, lỗi; đầu trang có một nhãn tổng là mức nặng nhất. 3. Nút Refresh tải lại; trang không tự gọi lại. 4. Trang không hiện giá trị bí mật nào: không biến môi trường, không chuỗi kết nối, không host, user, mật khẩu của DB, Redis, storage, không SECRET, không token. 5. Chỉ admin (admin_access) xem được; người khác không thấy dòng menu và gọi API bị từ chối. 6. Với nhiều replica, trang hiện trạng thái của instance đã trả lời request và ghi rõ tên instance đó. 7. Một phần lỗi hoặc chậm không làm hỏng cả trang: phần đó hiện lỗi, các phần khác vẫn hiện. 8. Khi API là Directus, dòng menu không hiện. API: một route GET dưới /backoffice/ chỉ admin, không vào response cache dùng chung; /server/health và /server/info không đổi. Khác biệt với Directus ghi từ D-224, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-224 route /backoffice/status, Directus 404. Parity: Directus 404; /server/health và /server/info giống Directus như hiện nay. E2E: settings-status.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; docs (033) có trang hướng dẫn mới ở hai ngôn ngữ và route mới trong API supplement. Ngoài phạm vi: nút hành động (xóa cache, chạy lại index, chạy migration, bật tắt extension), gom trạng thái của mọi replica vào một trang, biểu đồ theo thời gian, metric (đã có /metrics), cảnh báo qua email hay thông báo, xem log, xem biến môi trường, trạng thái của Directus chạy cạnh.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Hỏi nếu spec chưa rõ: nhiều replica thì hiện một instance trả lời hay gom mọi instance qua bus (đề xuất một instance kèm tên, gom để sau: cần request/response trên bus và xử lý instance không trả lời); có nút hành động nào không (đề xuất không ở 040, chỉ đọc); phần Database có hiện tên database và host không (đề xuất không: chỉ loại và phiên bản); có hiện số khóa cache và dung lượng Redis không (đề xuất không: đếm khóa trên Redis dùng chung với Directus là thao tác nặng); có hiện flows và lịch chạy không (đề xuất chỉ số flow đang active, không hiện lịch); người không phải admin nhưng có quyền Settings có xem được không (đề xuất không, chỉ admin_access); trang có tự refresh không (đề xuất không, chỉ nút Refresh: mỗi lần gọi là một lần ghi đọc thử storage và cache). Ghi "Clarifications" vào spec; D-224.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-224+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/server.service.ts (health từ :126 gom testDatabase, testCache, testRateLimiter, testRateLimiterGlobal, testStorage, testEmail ở :158–:163; serverInfo ở :36), apps/api/src/controllers/server.controller.ts, apps/api/src/services/backoffice-sync.service.ts (info ở :152: phiên bản, vendor, danh sách migration đã chạy; checkMigrations của database/validate-migrations), apps/api/src/database/backoffice-migrations/run.ts và index.ts (danh sách tĩnh, bảng backoffice_migrations), apps/api/src/database/migrations/run.ts, apps/api/src/services/backoffice-indexes.service.ts (status creating, ready, failed; dòng creating cũ hơn 1 giờ đọc là failed), apps/api/src/extensions/manager.ts (các map theo source, extension Missing có schema null), apps/api/src/cache.ts, apps/api/src/bus và lock (Redis có hay không), apps/api/src/controllers/backoffice-sync.controller.ts (mẫu route chỉ admin kiêm probe), web: apps/web/src/modules/settings/routes/sync/SyncRoute.vue, composables/use-environment-sync.ts, modules/settings/components/SettingsNavigation.vue, apps/web-e2e/src/settings-parity-ui.spec.ts (phải bỏ dòng menu chỉ có ở Backoffice, bài học 035), apps/web/src/docs/nav.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Route GET /backoffice/status chỉ admin_access (không admin → 403; share, public → 403), res.locals.cache = false, kiêm probe của web (Directus 404). 2. Dạng câu trả lời: { data: { status, instance, sections: { app, database, migrations, indexes, cache, redis, storage, extensions } } }, mỗi section có status ok|warn|error và các trường riêng; ghi đủ trong contracts. 3. Mỗi section chạy độc lập bằng Promise.allSettled với timeout riêng (đề xuất 5 giây); section lỗi trả status error và một thông báo đã lọc (không stack, không chuỗi kết nối: lỗi của driver DB và Redis có thể chứa host và user, nên chỉ trả mã lỗi hoặc câu cố định). 4. Dùng lại, không chép: database, cache, storage lấy từ ServerService.health() rồi ánh xạ sang section (bỏ serviceId = PUBLIC_URL nếu clarify không cho hiện; email và rate limiter: plan quyết định có hiện không); migrations lấy từ code của /backoffice/sync info cộng danh sách tĩnh của hai runner để tính cái thiếu và cái lạ; indexes đọc backoffice_indexes với luật "creating quá 1 giờ" của 030; extensions đọc từ extension manager. 5. Luật mức độ: migration thiếu → error (app vốn không start khi thiếu, nên trường hợp thật là replica cũ trong lúc rolling update: ghi rõ); migration lạ (DB mới hơn bản đang chạy) → warn; index failed → warn; index creating → ok kèm số lượng; cache hoặc storage thử lỗi → error; Redis không cấu hình → ok với ghi chú "một instance"; extension thiếu file → warn. 6. Không trả giá trị nào của env: test duyệt toàn bộ body và khẳng định không chứa giá trị của SECRET, DB_PASSWORD, DB_HOST, DB_USER, REDIS (chuỗi và từng phần), STORAGE_*_SECRET, STORAGE_*_KEY, ADMIN_PASSWORD của môi trường test. 7. instance: tên máy (os.hostname) hoặc tên pod; plan kiểm rằng tên pod không phải thông tin nhạy cảm với admin. 8. Tải: route ghi đọc thử storage và cache như /server/health, nên không tự refresh; không rate limit riêng (chỉ admin). 9. Web: use-system-status.ts (probe một lần, 404 = ẩn menu), StatusRoute.vue ở /settings/status: nhãn tổng, mỗi section một Card với Badge trạng thái (success, warning, error của theme) và danh sách mô tả, nút Refresh, trạng thái loading (skeleton), lỗi tải (BoNotice + Retry), phần lỗi hiện tại chỗ; dòng menu "System Status" trong SettingsNavigation; đọc design-system trước (layout-patterns, component-specs), thiếu recipe thì ghi câu hỏi mở Q kế tiếp chứ không tự chọn; màu trạng thái luôn đi kèm chữ. 10. Parity tests/parity/src/server/status.test.ts (Directus 404 theo D-224; admin 200 với đủ tám section; không admin 403; body không chứa bí mật; /server/health và /server/info: test hiện có vẫn xanh), thêm ca index failed và extension thiếu file bằng fixture có sẵn của 030 và 031; deploy test trên 3 replica: mỗi replica trả tên instance của nó. 11. E2E apps/web-e2e/src/settings-status.spec.ts ở ba cấu hình (proxy-directus: không có dòng menu), allowed-paths thêm route mới, settings-parity-ui.spec.ts bỏ dòng mới. 12. Docs 033: trang guide mới system-status.md (vi và en) thêm vào nav.ts của hai ngôn ngữ, ảnh bằng docs:shots, route mới trong API supplement kèm en.json rồi sync-docs-api.mjs. Kết quả: research.md, data-model.md (dạng câu trả lời), contracts (OpenAPI và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. security: không giá trị env, chuỗi kết nối, host, user, token, đường dẫn tuyệt đối hay stack trace nào trong body và log của route; thông báo lỗi của driver được lọc; chỉ admin_access; không chạy cho share, public; không vào response cache dùng chung; route không ghi gì ngoài file thử của health. api-compat: /server/health, /server/info, /server/ping không đổi, D-224 ghi đủ trong bảng FR-101, Directus cùng DB không bị ảnh hưởng (không khóa Redis mới, không bảng mới). ux: mỗi trạng thái có chữ đi kèm màu, một section lỗi không che các section khác, bàn phím và screen reader đọc được nhãn trạng thái.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Chia hai lượt: lượt 1 API (service gom tám section + unit test từng section và ca section lỗi hoặc quá giờ, lọc thông báo lỗi, test không lộ bí mật, controller + unit test, parity server/status.test.ts, deploy test trên 3 replica, API supplement của docs, bảng D-224); lượt 2 web (use-system-status, StatusRoute.vue, dòng menu, strings, E2E ba cấu hình, settings-parity-ui, a11y, trang guide vi và en, ảnh docs:shots). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Lượt 1: API (GET /backoffice/status chỉ admin, tám section dùng lại ServerService.health, info của sync, backoffice_indexes và extension manager, lọc lỗi, test không lộ bí mật, parity, deploy test, bảng D-224). Comment theo Nguyên tắc IX ("DR"). Route mới phải có mục trong apps/web/src/docs/api/supplement (backoffice.yaml + en.json) cùng commit. Chạy lint, unit API, parity server và deploy liên quan trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Lượt 2: Web (use-system-status, trang /settings/status, dòng menu sau probe, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; trang guide system-status vi và en với ảnh docs:shots; cập nhật spec 016/019/030 ghi chú "(040: ...)"; đóng spec (Status, D-224.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                    | Đề xuất                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Làm không                  | Chưa chọn                                                                                |
| Các phần của trang         | Ứng dụng, Database, Migration, Index, Cache, Redis, Storage, Extensions                  |
| Nút hành động              | Không ở 040: trang chỉ đọc                                                               |
| Nhiều replica              | Hiện instance đã trả lời kèm tên; gom mọi instance để sau                                |
| Ai xem được                | Chỉ `admin_access`                                                                       |
| Thông tin nhạy cảm         | Không env, không host, user, chuỗi kết nối; chỉ loại và phiên bản                        |
| Số khóa cache, dung lượng Redis | Không hiện                                                                          |
| Tự refresh                 | Không, chỉ nút Refresh                                                                   |
| `/server/health`           | Giữ nguyên, trang mới gọi lại service của nó                                             |
| Khi API là Directus        | Probe `GET /backoffice/status`; 404 thì ẩn dòng menu                                     |

Ghi chú đưa vào spec và plan 040 (đọc code ngày 2026-12-05, chưa chạy thử):

- `ServerService.health()` (`apps/api/src/services/server.service.ts:126`) gom `testDatabase`, `testCache`,
  `testRateLimiter`, `testRateLimiterGlobal`, `testStorage`, `testEmail` (`:158`–`:163`) theo dạng health check của
  IETF; `releaseId` là phiên bản Directus tương thích, `serviceId` là `PUBLIC_URL`.
- `/backoffice/sync` đã trả thông tin instance (phiên bản Backoffice, phiên bản Directus, vendor, migration đã chạy):
  `backoffice-sync.service.ts:152` (`info`), dùng `checkMigrations` của `database/validate-migrations`.
- Index của 030 có `status` `creating`, `ready`, `failed` và cột `error` trong `backoffice_indexes`; dòng `creating` cũ
  hơn 1 giờ mà không có index hợp lệ đọc là `failed` (CLAUDE.md, mục 030).
- Trang Settings chỉ có ở Backoffice đi sau một probe: `use-environment-sync.ts` và `SettingsNavigation.vue` (032).
- [Unverified] Extension manager có giữ danh sách extension nạp lỗi không: `manager.ts` chỉ thấy ghi log khi nạp lỗi
  (`:1167`–`:1174`, `EXTENSION_MUST_LOAD`); nếu không giữ thì phần Extensions chỉ hiện số đã cài, đang bật và dòng
  thiếu file (`schema: null`), không sửa manager.
- [Unverified] App có start được khi thiếu migration không (022 ghi "checked at start"): plan đọc lại để đặt đúng mức
  cho phần Migration.
- [Unverified] Thông báo lỗi của Knex và ioredis có chứa host, user hay không: plan thử bằng một kết nối sai rồi mới
  quyết định cách lọc.
