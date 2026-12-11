# 040: Trang trạng thái hệ thống trong Settings

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 5 của danh sách, ý tưởng từ bản fork Scalabus); chủ dự án chọn làm
và chạy specify, clarify, plan, checklist (security, api-compat, ux), tasks, analyze ngày 2026-12-06, duyệt D-224, D-224.1,
Q-58 và 16 điểm của plan cùng ngày; implement 2026-12-06 hai lượt trên `main` (lượt 1 API 7e2812c6, lượt 2 web, E2E, docs), chủ dự án xem giao diện và duyệt
cùng ngày. Bổ sung 2026-12-06 (chủ dự án, D-224.2): gom mọi instance, có danh sách instance trên Redis, mỗi instance đủ chín phần; FR-035..FR-043 trong spec; plan (điểm 17–29), research R16–R22, tasks T042–T062 viết cùng ngày; chủ dự án duyệt điểm 17–29 theo đề xuất cùng ngày (lượt 3 API, lượt 4 web); lượt 3 (c6832980, 326cc9fb) và lượt 4 (web: bảng instance, guide, ảnh) implement cùng ngày trên `main`. `/speckit.specify` và `/speckit.clarify` chạy 2026-12-06 (khối plan, tasks, implement bên dưới đã sửa theo spec
cùng ngày: chín section, không probe riêng, không phần nào về Directus trên trang). Mục này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng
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

**Code port từ Directus bị sửa**: `apps/api/src/flows.ts` thêm một hàm chỉ đọc cho số flow đang nạp (clarify 2026-12-06
câu 3); `ServerService.health()` được gọi lại chứ không sửa; web
`modules/settings/components/SettingsNavigation.vue` (thêm một dòng menu theo probe của 032, không probe mới). Code mới: controller
`backoffice-status.controller.ts`, service gom dữ liệu, web `modules/settings/routes/status/StatusRoute.vue` và
`composables/use-system-status.ts`. Không chạm: `/server/*`, extension manager, index jobs, runner migration (chỉ đọc
trạng thái của chúng).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/040-system-status và đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Feature 040: trang trạng thái hệ thống trong Settings. Bối cảnh: Directus 11.17.4 chỉ có GET /server/health và /server/info dạng JSON, không có màn nào; Backoffice thêm migration riêng (022), job tạo index (030), extension tải lên (031), nhiều replica (019) nhưng admin muốn biết "hệ thống có ổn không" phải đọc log hoặc gọi API bằng tay. Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Admin mở Settings > System Status thấy một trang chỉ đọc gồm các phần: (a) Ứng dụng: phiên bản Backoffice, phiên bản Directus tương thích, phiên bản Node, thời gian đã chạy và tên của instance trả lời; (b) Database: loại, phiên bản, thời gian trả lời, số kết nối đang dùng và còn trống; (c) Migration: số migration của Directus đã chạy trên tổng số bản này biết, migration riêng của Backoffice đã chạy trên tổng số, liệt kê tên cái còn thiếu hoặc cái DB có mà bản này không biết; (d) Index: các index của 030 đang tạo hoặc lỗi kèm thông báo lỗi; (e) Cache: bật hay tắt, loại store, TTL, kết quả ghi đọc thử; (f) Redis: có cấu hình không, thời gian ping; (g) Storage: từng location với kết quả ghi đọc thử; (h) Extensions: số extension đã cài, đang bật, và extension có trong DB nhưng thiếu file. 2. Mỗi phần có nhãn trạng thái ok, cảnh báo, lỗi; đầu trang có một nhãn tổng là mức nặng nhất. 3. Nút Refresh tải lại; trang không tự gọi lại. 4. Trang không hiện giá trị bí mật nào: không biến môi trường, không chuỗi kết nối, không host, user, mật khẩu của DB, Redis, storage, không SECRET, không token. 5. Chỉ admin (admin_access) xem được; người khác không thấy dòng menu và gọi API bị từ chối. 6. Với nhiều replica, trang hiện trạng thái của instance đã trả lời request và ghi rõ tên instance đó. 7. Một phần lỗi hoặc chậm không làm hỏng cả trang: phần đó hiện lỗi, các phần khác vẫn hiện. 8. Khi API là Directus, dòng menu không hiện. API: một route GET dưới /backoffice/ chỉ admin, không vào response cache dùng chung; /server/health và /server/info không đổi. Khác biệt với Directus ghi từ D-224, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-224 route /backoffice/status, Directus 404. Parity: Directus 404; /server/health và /server/info giống Directus như hiện nay. E2E: settings-status.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; docs (033) có trang hướng dẫn mới ở hai ngôn ngữ và route mới trong API supplement. Ngoài phạm vi: nút hành động (xóa cache, chạy lại index, chạy migration, bật tắt extension), gom trạng thái của mọi replica vào một trang, biểu đồ theo thời gian, metric (đã có /metrics), cảnh báo qua email hay thông báo, xem log, xem biến môi trường, trạng thái của Directus chạy cạnh.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Hỏi nếu spec chưa rõ: nhiều replica thì hiện một instance trả lời hay gom mọi instance qua bus (đề xuất một instance kèm tên, gom để sau: cần request/response trên bus và xử lý instance không trả lời); có nút hành động nào không (đề xuất không ở 040, chỉ đọc); phần Database có hiện tên database và host không (đề xuất không: chỉ loại và phiên bản); có hiện số khóa cache và dung lượng Redis không (đề xuất không: đếm khóa trên Redis dùng chung với Directus là thao tác nặng); có hiện flows và lịch chạy không (đề xuất chỉ số flow đang active, không hiện lịch); người không phải admin nhưng có quyền Settings có xem được không (đề xuất không, chỉ admin_access); trang có tự refresh không (đề xuất không, chỉ nút Refresh: mỗi lần gọi là một lần ghi đọc thử storage và cache). Ghi "Clarifications" vào spec; D-224.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-224+)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Phần chung BE/FE như mục 7. Spec đã clarify 2026-12-06 (5 câu) và chủ dự án cùng ngày bỏ mọi phần về Directus khỏi trang; plan theo spec.md, không theo bản đề xuất cũ. Đọc trước: specs/040-system-status/spec.md (bảng hiện trạng 19 dòng, Clarifications, Assumptions điểm 10, 12, 13 còn là đề xuất), apps/api/src/services/server.service.ts (health từ :126 gom testDatabase, testCache, testRateLimiter, testRateLimiterGlobal, testStorage, testEmail ở :158–:163; lỗi của phép thử được gán nguyên vào output ở :283 và :407; người không phải admin chỉ nhận status ở :194), apps/api/src/controllers/server.controller.ts, apps/api/src/database/validate-migrations.ts (checkMigrations ở :65 trả boRequired, boCompleted, boMissing, boExtra; validateMigrations ở :112 thoát mã 1 khi thiếu hoặc thừa, gọi ở startup/run-startup-checks.ts:44), apps/api/src/database/backoffice-migrations/index.ts và run.ts, apps/api/src/services/backoffice-indexes.service.ts (STALE_MS ở :19, list nhận một collection ở :75, dòng creating quá 1 giờ đọc là failed ở :265, isStale ở :276), apps/api/src/services/extensions.service.ts (readAll ở :261, extension thiếu file có schema null), apps/api/src/extensions/manager.ts (handleExtensionError ở :1170 chỉ ghi log hoặc thoát, không giữ danh sách lỗi), apps/api/src/flows.ts (FlowManager: map flows và cờ isLoaded là private ở :66–:68, getFlow ở :159, load ở :163 nạp flow status active, unload ở :385), apps/api/src/redis/index.ts (useRedis, redisConfigAvailable), apps/api/src/cache.ts, apps/api/src/controllers/backoffice-sync.controller.ts (mẫu route chỉ admin ở :53–:60: chưa đăng nhập ném InvalidCredentialsError, không admin ném ForbiddenError, res.locals.cache = false), web: apps/web/src/modules/settings/routes/sync/SyncRoute.vue, composables/use-environment-sync.ts, modules/settings/components/SettingsNavigation.vue (:26), apps/web/src/modules/settings.ts (route settings-sync ở :230), apps/web-e2e/src/settings-parity-ui.spec.ts (phải bỏ dòng menu chỉ có ở Backoffice, bài học 035), apps/web/src/docs/nav.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Route GET /backoffice/status chỉ admin_access; chưa đăng nhập và không phải admin bị từ chối theo mẫu của backoffice-sync.controller (spec điểm 12, plan ghi mã trả lời vào contracts); share và public bị từ chối; res.locals.cache = false. Route KHÔNG là probe của web (clarify câu 1): nó chỉ được gọi khi admin mở trang hoặc bấm Refresh. 2. Dạng câu trả lời: { data: { status, instance, sections: { app, database, migrations, indexes, cache, redis, storage, extensions, flows } } }, chín section, mỗi section có status ok|warn|error và các trường riêng; ghi đủ trong contracts. Không tên trường và không giá trị cố định nào nhắc Directus (FR-006a): section app không có phiên bản Directus tương thích. 3. Mỗi section chạy độc lập bằng Promise.allSettled với timeout riêng (đề xuất 5 giây, spec điểm 13); section lỗi hoặc quá giờ trả status error và một thông báo đã lọc (mã lỗi hoặc câu cố định, không stack, không chuỗi kết nối). KHÔNG chuyển tiếp trường output của health: nó chứa nguyên đối tượng lỗi của driver. Plan thử một kết nối DB sai và một Redis sai để biết thông báo của Knex và ioredis có host, user hay không, rồi ghi cách lọc. 4. Dùng lại, không chép: database (thời gian trả lời, số kết nối đang dùng và còn trống), cache, storage lấy từ ServerService.health() với đúng phép thử có sẵn, không thêm bước đọc lại và không sửa code port (clarify câu 2: storage ghi một file thử, cache ghi rồi xóa một khóa; trang gọi là "phép thử ghi"); bỏ serviceId, releaseId, email và hai rate limiter (spec điểm 10). Phiên bản database: chưa có code đọc, plan chọn cách đọc theo từng vendor, không đọc được thì để trống. migrations: CHỈ migration riêng của Backoffice, lấy boRequired, boCompleted, boMissing, boExtra của checkMigrations (FR-009); không dùng info của /backoffice/sync (nó trả phiên bản và migration của Directus); migration của Directus và migration tùy biến không có trong câu trả lời. indexes: đọc backoffice_indexes của mọi collection với luật "creating quá 1 giờ" của 030; hàm list hiện nhận một collection, plan chọn cách đọc cả bảng mà không chép luật đó. extensions: ExtensionsService.readAll (số đã cài, số đang bật, dòng schema null là thiếu file); không sửa extension manager. redis: redisConfigAvailable, ping kèm thời gian, và bộ nhớ Redis đang dùng (clarify câu 5; không ngưỡng, không đổi mức độ, không đọc được thì để trống; không đếm khóa). flows (clarify câu 3, FR-014a): số flow status active trong DB theo từng loại trigger và số flow instance đang nạp; số đang nạp cần một hàm chỉ đọc thêm vào FlowManager (code port bị sửa: một hàm, comment theo Nguyên tắc IX); plan đọc unload để biết map flows có được dựng lại ở mỗi lần nạp lại không. 5. Luật mức độ theo FR-015 đến FR-017 (chốt clarify câu 4). error: không kết nối database, thiếu migration riêng của Backoffice (app không khởi động khi lệch migration, nên trường hợp thật là DB đổi sau khi instance đã chạy: ghi rõ), phép thử cache lỗi, Redis có cấu hình mà ping lỗi, một storage location thử lỗi, section không đọc được hoặc quá giờ. warn: DB có migration riêng của Backoffice mà bản đang chạy không biết (replica cũ lúc rolling update), index failed, extension thiếu file, số flow đang nạp khác số flow active, phép thử chậm quá ngưỡng mà health dùng cho thành phần đó. ok: còn lại (cache tắt, Redis không cấu hình kèm ghi chú "một instance", index creating kèm số lượng, extension tắt, không có extension, không có flow active). Nhãn tổng là mức nặng nhất. 6. Không trả giá trị nào của env: test duyệt toàn bộ body và khẳng định không chứa giá trị của SECRET, DB_PASSWORD, DB_HOST, DB_USER, tên database, REDIS (chuỗi và từng phần), STORAGE_*_SECRET, STORAGE_*_KEY, tên bucket, endpoint, ADMIN_PASSWORD của môi trường test, ở trạng thái khỏe và khi có section lỗi. Thêm test cho FR-006a: không tên trường nào chứa "directus" (không phân biệt hoa thường); dữ liệu do người dùng đặt tên (tên extension, collection, index, location) được miễn. 7. instance: tên máy (os.hostname) hoặc tên pod; plan kiểm rằng tên pod không phải thông tin nhạy cảm với admin. Thời gian đã chạy là của tiến trình. 8. Tải: mỗi lần gọi ghi một file thử vào từng storage location và một khóa cache như /server/health, nên không tự refresh, không gọi làm probe; không rate limit riêng (chỉ admin). Route không ghi activity, revision, không thêm khóa Redis hay bảng nào (FR-023). 9. Web: dòng menu "System Status" trong SettingsNavigation hiện theo useEnvironmentSync().available, không probe mới và không request mới ở các trang khác (FR-029; hệ quả: hiện và ẩn cùng dòng Environment Sync); StatusRoute.vue ở /settings/status gọi route khi mở trang và khi bấm Refresh (use-system-status.ts chỉ là hàm tải, nếu cần): nhãn tổng, chín section mỗi section một Card với Badge trạng thái (success, warning, error của theme) và danh sách mô tả, dòng "số liệu của instance <tên>", thời điểm đọc, nút Refresh khóa trong lúc tải, trạng thái loading (skeleton), lỗi tải (BoNotice + Retry), section lỗi hiện tại chỗ, danh sách index lỗi và extension thiếu file có giới hạn số dòng; plan ghi trang làm gì khi mở thẳng URL với API là Directus hoặc khi không phải admin (đọc cách của SyncRoute). Đọc design-system trước (layout-patterns, component-specs), thiếu recipe thì ghi câu hỏi mở Q-58 chứ không tự chọn; màu trạng thái luôn đi kèm chữ. Chuỗi en-US và vi-VN ở overlay, không chuỗi nào có chữ Directus (SC-013). 10. Parity tests/parity/src/server/status.test.ts (Directus 404 theo D-224; admin 200 với đủ chín section; không admin, share, chưa đăng nhập bị từ chối; body không chứa bí mật; /server/health và /server/info: test hiện có vẫn xanh), thêm ca index failed và extension thiếu file bằng fixture có sẵn của 030 và 031, ca số flow active theo trigger; bảng ca thử mức độ của SC-006 ở unit test; deploy test trên 3 replica: mỗi replica trả tên instance của nó. 11. E2E apps/web-e2e/src/settings-status.spec.ts ở ba cấu hình (proxy-api: mở trang, đủ chín section, Refresh, không request đọc trạng thái nào khi không bấm; proxy-directus: không có dòng menu), allowed-paths thêm route mới, settings-parity-ui.spec.ts bỏ dòng mới; các perf test liệt kê request của trang khác không đổi vì không có probe mới. 12. Docs 033: trang guide mới system-status.md (vi và en) thêm vào nav.ts của hai ngôn ngữ, ảnh bằng docs:shots, route mới trong API supplement kèm en.json rồi sync-docs-api.mjs; không nhắc Directus (luật thương hiệu của 033). Kết quả: research.md, data-model.md (dạng câu trả lời), contracts (OpenAPI và luồng web, câu hỏi mở Q-58), quickstart.md; bảng duyệt gồm D-224, D-224.1, Q-58 và ba điểm 10, 12, 13 của Assumptions.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. security: không giá trị env, chuỗi kết nối, host, user, token, đường dẫn tuyệt đối hay stack trace nào trong body và log của route; thông báo lỗi của driver được lọc; chỉ admin_access; không chạy cho share, public; không vào response cache dùng chung; route không ghi gì ngoài file thử của health. api-compat: /server/health, /server/info, /server/ping không đổi, D-224 ghi đủ trong bảng FR-101, Directus cùng DB không bị ảnh hưởng (không khóa Redis mới, không bảng mới). ux: mỗi trạng thái có chữ đi kèm màu, một section lỗi không che các section khác, bàn phím và screen reader đọc được nhãn trạng thái.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Chia hai lượt: lượt 1 API (service gom chín section + unit test từng section và ca section lỗi hoặc quá giờ, lọc thông báo lỗi, test không lộ bí mật, controller + unit test, parity server/status.test.ts, deploy test trên 3 replica, API supplement của docs, bảng D-224); lượt 2 web (StatusRoute.vue, dòng menu theo probe của 032, strings không có chữ Directus, E2E ba cấu hình, settings-parity-ui, a11y, trang guide vi và en, ảnh docs:shots). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Lượt 1: API (GET /backoffice/status chỉ admin, chín section dùng lại ServerService.health, checkMigrations (chỉ phần Backoffice), backoffice_indexes, ExtensionsService, FlowManager (thêm một hàm chỉ đọc), ping và bộ nhớ Redis, lọc lỗi, test không lộ bí mật, parity, deploy test, bảng D-224). Comment theo Nguyên tắc IX ("DR"). Route mới phải có mục trong apps/web/src/docs/api/supplement (backoffice.yaml + en.json) cùng commit. Chạy lint, unit API, parity server và deploy liên quan trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/040-system-status khi chạy script .specify. Lượt 2: Web (trang /settings/status, dòng menu theo probe của 032 (không probe mới), overlay en-US/vi-VN không có chữ Directus) với E2E ba cấu hình và a11y; trang guide system-status vi và en với ảnh docs:shots; cập nhật spec 016/019/030 ghi chú "(040: ...)"; đóng spec (Status, D-224.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đã chốt 2026-12-06 (Input của specify, clarify 5 câu, và quyết định "bỏ các phần liên quan đến Directus"); chi tiết ở
`specs/040-system-status/spec.md`, mục Clarifications:

| Câu hỏi                         | Kết quả                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| Làm không                       | Đã chạy specify và clarify; chưa plan                                                    |
| Các phần của trang              | Chín phần: Ứng dụng, Database, Migration, Index, Cache, Redis, Storage, Extensions, Flows |
| Phần về Directus trên trang     | Không có: bỏ phiên bản Directus tương thích và migration của Directus                    |
| Migration                       | Chỉ migration riêng của Backoffice                                                       |
| Flows                           | Phần riêng: số flow active theo trigger, số flow instance đang nạp, lệch là cảnh báo     |
| Nút hành động                   | Không ở 040: trang chỉ đọc                                                               |
| Nhiều replica                   | Hiện instance đã trả lời kèm tên; gom mọi instance để sau                                |
| Ai xem được                     | Chỉ `admin_access`                                                                       |
| Thông tin nhạy cảm              | Không env, không host, user, tên database, chuỗi kết nối; chỉ loại và phiên bản          |
| Số khóa cache, dung lượng Redis | Không đếm khóa; có một dòng bộ nhớ Redis đang dùng                                       |
| Phép thử cache và storage       | Phép thử có sẵn của `/server/health` (chỉ ghi), không thêm bước đọc lại                  |
| Luật mức độ                     | Theo FR-015 đến FR-017 của spec                                                          |
| Tự refresh                      | Không, chỉ nút Refresh                                                                   |
| `/server/health`                | Giữ nguyên, trang mới gọi lại service của nó                                             |
| Khi API là Directus             | Dùng lại probe của 032 (`GET /backoffice/sync`); không probe bằng route trạng thái        |

Còn chờ duyệt sau plan: D-224, D-224.1, recipe Q-58, và ba điểm 10, 12, 13 ở Assumptions của spec.

Ghi chú (đọc code 2026-12-05 và 2026-12-06, chưa chạy thử; bảng hiện trạng đầy đủ ở spec):

- `ServerService.health()` (`apps/api/src/services/server.service.ts:126`) gom `testDatabase`, `testCache`,
  `testRateLimiter`, `testRateLimiterGlobal`, `testStorage`, `testEmail` (`:158`–`:163`); lỗi của phép thử được gán
  nguyên vào `output` (`:283`, `:407`), nên route mới không chuyển tiếp trường đó.
- Index của 030 có `status` `creating`, `ready`, `failed` và cột `error` trong `backoffice_indexes`; dòng `creating` cũ
  hơn 1 giờ mà không có index hợp lệ đọc là `failed`.
- Extension manager không giữ danh sách extension nạp lỗi: `handleExtensionError` (`manager.ts:1170`) chỉ ghi log hoặc
  thoát. Phần Extensions chỉ hiện số đã cài, số đang bật và dòng thiếu file (`schema: null`).
- App không khởi động khi lệch migration: `validateMigrations` (`validate-migrations.ts:112`) thoát mã 1 khi thiếu hoặc
  thừa, gọi ở `startup/run-startup-checks.ts:44`.
- [Unverified] Thông báo lỗi của Knex và ioredis có chứa host, user hay không: plan thử bằng một kết nối sai rồi mới
  quyết định cách lọc.
- [Inference] Map flow của `FlowManager` được dựng lại ở mỗi lần nạp lại: plan đọc `unload` (`flows.ts:385`).
