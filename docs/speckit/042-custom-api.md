# 042: Custom API (endpoint do admin định nghĩa bằng SQL có tham số)

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-19 từ trao đổi với chủ dự án cùng ngày (bảng "Quyết định của chủ dự án" cuối file); cùng ngày
đã chạy specify, clarify hai lần, plan, checklist, tasks, analyze và lượt 1 của implement (đo, API đọc) và lượt 2 (API
ghi, sync, deploy); chủ thiết kế duyệt Q-60 cùng ngày (cả 15 câu theo đề xuất); lượt 3 (web, docs) cùng ngày; còn kịch bản tay của quickstart (T107) cho chủ dự án. Phần "Kết quả đo" là số đo cùng ngày trên SQLite và phần đọc mã nguồn thư viện; phần "Ghi chú" là đọc code của
repo cùng ngày. Thư mục: `specs/042-custom-api/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn
lại". Không sửa constitution (3.4.0): bảng mới `backoffice_endpoints` theo Nguyên tắc II, biến
`BACKOFFICE_CUSTOM_API_ENABLED` theo Nguyên tắc VIII, route mới ghi là khác biệt theo Nguyên tắc X từ D-237 (D-236 là mã
cuối đã dùng). Không dependency mới. Có một Backoffice migration (ngày của migration là ngày viết). Recipe design-system
kế tiếp là Q-60 (Q-59 dùng ở 041).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- `/api/*` và `/backoffice/custom-apis` chỉ có ở Backoffice. [Inference] Directus trả 404 `ROUTE_NOT_FOUND` như mọi route
  `/backoffice/*` khác; parity đo rồi ghi vào D-237.
- `/api` nằm ngoài tiền tố `/backoffice/` mà D-189.6 đặt cho route riêng của Backoffice: ngoại lệ do chủ dự án chọn ngày
  2026-12-19, ghi thành một dòng khác biệt riêng.
- Bảng `backoffice_endpoints` là bảng chưa quản lý ở Directus (`GET /collections` của hai app khác nhau ở bảng
  `backoffice_*`, quy tắc đã có từ 022).
- Lệnh ghi của endpoint đổi dữ liệu bằng SQL thô: không activity, không revision, không flow, ở cả hai app. Response cache
  dùng chung chỉ được xóa khi `CACHE_AUTO_PURGE` bật, như `/items`.
- Extension endpoint tên `api` (gắn ở `/api`, `apps/api/src/extensions/manager.ts:1124`): Directus vẫn phục vụ.
  [Inference] Backoffice che nó khi cờ bật; lượt 1 đo thứ tự route.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 042, D-237)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; plan chốt danh sách sau khi đọc code): `libs/env/src/constants/defaults.ts` và danh sách biến
được hỗ trợ (biến mới), service xóa access policy (gỡ id khỏi cột `policies` của endpoint, như 025 và 035 đã làm với dữ
liệu gắn theo policy), điều hướng Settings của web (dòng menu mới sau probe). Code của Backoffice mở rộng:
`apps/api/src/sync/*` (nhóm mới của 032), web `SyncGroupPicker.vue`. Không chạm: `ItemsService`, permission engine,
GraphQL, flows, `libs/specs` (`/server/specs/oas` giữ giống Directus).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/042-custom-api và đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Feature 042: Custom API, endpoint HTTP do admin định nghĩa bằng câu SQL có tham số; chỉ Backoffice. Bối cảnh: muốn có một API đọc hoặc ghi dữ liệu theo câu query riêng (join, báo cáo, cập nhật nhiều bảng trong một transaction) thì hiện phải viết extension endpoint hoặc flow. Chủ dự án muốn admin cấu hình ngay trong Settings: path của API, câu SQL có tham số, kết quả mẫu cho GET, và an toàn trước tấn công từ bên ngoài. Mọi điểm dưới đây chủ dự án đã chốt ngày 2026-12-19 (bảng cuối docs/speckit/042-custom-api.md). Mục tiêu: 1. Bật tắt: tính năng tắt mặc định, bật bằng biến môi trường BACKOFFICE_CUSTOM_API_ENABLED=true; khi tắt, /api/* và /backoffice/custom-apis trả 404 như route không tồn tại và trang Settings ẩn. 2. Trang Settings > Custom APIs, chỉ admin: danh sách endpoint và form tạo, sửa, xóa với tên, method (GET, POST, PATCH), path, trạng thái bật hoặc tắt, tham số, câu SQL (GET) hoặc các bước (POST, PATCH), danh sách access policy được gọi, số dòng trả về, timeout. Chỉ admin tạo, sửa, xóa và chạy thử endpoint. 3. Path: endpoint được gọi ở /api/<path>; path gồm chữ thường, số, dấu gạch ngang, dấu gạch chéo và đoạn tham số dạng :name; cặp method và path là duy nhất. 4. Tham số: admin khai báo tên, vị trí (path, query; thêm body cho POST và PATCH), kiểu (string, integer, number, boolean, uuid, date), bắt buộc hay không, giá trị mặc định, khoảng giá trị hoặc độ dài tối đa. Request thiếu tham số bắt buộc, sai kiểu, ngoài khoảng hoặc có key không khai báo bị từ chối 400 và nêu tên tham số. Giá trị của người gọi chỉ đi vào câu SQL dưới dạng tham số đặt tên (:name), không bao giờ được nối vào chuỗi SQL. 5. Hai giá trị dành riêng do server gán cho mỗi request, người gọi không truyền và không ghi đè được: :current_user (id của user đang gọi) và :current_role (role của user đó hoặc null); không được khai báo tham số hay đặt tên bước trùng hai tên này. 6. GET: một câu select chạy ở chế độ chỉ đọc, mọi lệnh ghi bị database từ chối. Số dòng trả về: mặc định 100, admin đặt số dương khác hoặc -1 là không giới hạn. Timeout mỗi câu lệnh: mặc định 5 giây, admin đặt số giây dương bất kỳ, không có mức trần. Response dạng {data: [...]} như các route khác. 7. Chạy thử, chỉ cho GET: trong form, admin nhập giá trị tham số và chạy câu đang soạn mà không cần lưu; thấy tối đa 20 dòng kết quả dạng bảng và dạng JSON cùng thời gian chạy; khi lỗi thấy thông báo của database. Kết quả mẫu không được lưu. POST và PATCH không có chạy thử. 8. POST và PATCH: endpoint có từ 1 đến 10 bước chạy theo thứ tự trong một transaction; mỗi bước là một câu insert, update hoặc select; chưa có câu delete và chưa có method DELETE. Admin không viết begin, commit, rollback, savepoint: server giữ transaction. Một bước lỗi thì mọi bước bị rollback. 9. Mỗi bước insert hoặc update có khoảng số dòng bị ảnh hưởng: tối thiểu mặc định 0, tối đa mặc định 1, tối đa -1 là không giới hạn. Số dòng ra ngoài khoảng thì rollback toàn bộ và trả 400 với mã lỗi riêng kèm tên bước; nhờ đó một câu update thiếu where bị hoàn lại, và admin đặt tối thiểu 1 cho bước là điều kiện nghiệp vụ (ví dụ trừ tồn kho). 10. Giá trị giữa các bước: mỗi bước có tên và có thể khai báo các cột xuất ra; bước sau dùng :<tên bước>_<tên cột>, lấy từ dòng đầu tiên của kết quả bước trước. Bước có khai báo cột xuất ra mà không trả dòng nào thì rollback. Khi lưu, mọi tên tham số trong câu SQL phải trỏ tới một tham số đã khai báo, một giá trị dành riêng hoặc một cột xuất ra của bước đứng trước; tên trùng nhau bị từ chối. 11. Response của POST và PATCH là kết quả của bước cuối. 12. Quyền gọi: bắt buộc đăng nhập, phiên share không được gọi. Admin luôn gọi được. User khác gọi được khi có ít nhất một access policy nằm trong danh sách của endpoint; giới hạn IP của policy được áp dụng. Token tĩnh và API token có tên (037) dùng được như ở các route khác. Endpoint ở trạng thái tắt không phục vụ. 13. Mã trả lời: chưa đăng nhập 401; path hoặc method không tồn tại 404; không có quyền 403; tham số sai 400; bước bị từ chối 400; lỗi unique hoặc khóa ngoại 400 như các route khác; lỗi database khác và hết timeout 500 chỉ kèm mã lỗi đã lọc. Thông báo của database (tên bảng, tên cột, câu SQL) không bao giờ trả cho người gọi; chỉ admin thấy ở chạy thử và trong log của server. 14. Bảo vệ bảng nhạy cảm khi lưu định nghĩa: câu SQL nêu tên bảng chỉ chứa bí mật (directus_sessions, backoffice_tokens, backoffice_passkeys, backoffice_password_history) bị từ chối; câu SQL có directus_users hoặc directus_shares kèm dấu * hoặc tên một cột bí mật (các field ẩn giá trị của hệ thống như password, token, tfa_secret, và auth_data) bị từ chối; join tới directus_users để lấy tên, email vẫn được. Spec ghi rõ đây là chốt chống sơ suất, không phải ranh giới cứng. 15. Kiểm khi lưu: mỗi ô SQL là một câu lệnh duy nhất; loại câu lệnh đúng với chỗ dùng (GET chỉ select; bước chỉ insert, update, select); lỗi nêu rõ bước và lý do. 16. Ghi vết: mỗi lần gọi POST hoặc PATCH ghi một dòng log của server với endpoint, method, path, user, IP, số dòng bị ảnh hưởng của từng bước, thời gian chạy và kết quả (commit hay rollback kèm mã lỗi); không ghi body hay giá trị tham số; không tạo activity hay revision. GET không ghi dòng riêng. 17. Cache: kết quả của endpoint không vào response cache dùng chung với Directus; sau khi một lệnh ghi commit, response cache được xóa theo đúng quy tắc của /items (chỉ khi CACHE_AUTO_PURGE bật); lệnh bị rollback không xóa cache. 18. Rate limit: dùng các rate limiter sẵn có của API (RATE_LIMITER_*, RATE_LIMITER_GLOBAL_*), không có giới hạn riêng từng endpoint. 19. Environment Sync (032): định nghĩa endpoint là một nhóm mới; hai môi trường coi là cùng một endpoint khi cùng method và path; mỗi access policy trong danh sách là một phụ thuộc, policy thiếu ở đích được báo; nhóm này bị từ chối kèm lý do khi hai bên khác loại database; nhóm vẫn sync khi tính năng đang tắt ở đích (endpoint chưa phục vụ tới khi bật); file export của 032 mang theo nhóm này. 20. Xóa một access policy thì id của nó bị gỡ khỏi danh sách của mọi endpoint; endpoint không còn policy nào thì chỉ admin gọi được. 21. Nhiều instance: tạo, sửa, xóa, bật, tắt endpoint có hiệu lực trên mọi replica mà không khởi động lại. 22. Database: Postgres, MySQL, SQLite. Trên vendor khác tính năng không dùng được: API từ chối và trang nêu lý do. Giới hạn ghi rõ trong spec và trong trang hướng dẫn: SQL thô bỏ qua permission engine (quyền theo field, validation), flow, activity, revision và các field đặc biệt (uuid, ngày tạo, người tạo, hash), người viết SQL tự lo; kết quả được đọc hết vào bộ nhớ nên -1 dòng trên bảng lớn có thể làm API hết bộ nhớ; timeout dài hơn timeout của load balancer (300 giây ở cấu hình compose) thì người gọi mất kết nối trước; rate limiter sẵn có tắt mặc định; extension endpoint tên api không gọi được khi tính năng bật; việc chặn tên bảng không phải ranh giới cứng; ở môi trường MARKETPLACE_TRUST=sandbox đây là mức quyền mới cho admin (đọc ghi thẳng database), vì vậy tính năng tắt mặc định. Khác biệt với Directus ghi từ D-237, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-237 các route /api/* và /backoffice/custom-apis chỉ có ở Backoffice (Directus 404), loại http; D-237.1 route /api nằm ngoài tiền tố /backoffice/ của D-189.6, loại doc; D-237.2 bảng backoffice_endpoints là collection hệ thống ẩn ở Backoffice và bảng chưa quản lý ở Directus, loại doc; D-237.3 biến BACKOFFICE_CUSTOM_API_ENABLED chỉ Backoffice đọc, loại doc; D-237.4 nhóm endpoints của Environment Sync, loại doc. Parity trên Postgres, SQLite, MySQL: Directus trả 404 cho các route mới; ở Backoffice: cờ tắt trả 404; CRUD định nghĩa chỉ admin; GET đọc đúng, lệnh ghi trong GET bị database từ chối, giới hạn số dòng, timeout; tham số sai bị 400; quyền theo policy (401, 403, 404); POST và PATCH nhiều bước commit và rollback đúng, khoảng số dòng bị ảnh hưởng, giá trị giữa các bước; các câu SQL bị chặn khi lưu; xóa policy gỡ id; sync giữa hai môi trường. E2E settings-custom-api.spec.ts ở ba cấu hình (proxy-api: tạo endpoint GET, chạy thử thấy bảng kết quả, gọi endpoint, tạo endpoint POST hai bước và gọi; proxy-directus và cors: trang ẩn). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn mới trong docs (033) ở hai ngôn ngữ, mục API reference và Configuration có route và biến mới. Ngoài phạm vi: method DELETE và câu delete; endpoint public không cần đăng nhập; query builder viết bằng JavaScript; ghi qua ItemsService; chạy thử cho POST và PATCH; rate limit riêng từng endpoint; ghi activity; trả kết quả theo luồng (stream); role database riêng cho endpoint; tự sinh OpenAPI cho endpoint tùy chỉnh; GraphQL; lịch sử phiên bản của định nghĩa; màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Đã chốt với chủ dự án ngày 2026-12-19, không hỏi lại: SQL có tham số đặt tên (không query builder JavaScript, không ItemsService); method GET, POST, PATCH, chưa có delete; tiền tố /api; tắt mặc định bằng BACKOFFICE_CUSTOM_API_ENABLED; chỉ admin tạo, sửa, chạy thử; bắt buộc đăng nhập, quyền gọi theo danh sách access policy trên form endpoint; chỉ :current_user và :current_role; số dòng mặc định 100 và -1 không giới hạn; timeout mặc định 5 giây không có trần; tối đa 10 bước, khoảng số dòng bị ảnh hưởng mặc định 0 đến 1 và -1; giá trị giữa các bước lấy từ kết quả bước trước; chặn tên bảng và cột bí mật khi lưu; lệnh ghi chỉ ghi log; chỉ GET có chạy thử; dùng rate limiter sẵn có; 401, 404, 403; cache theo quy tắc của /items; có trong Environment Sync với khóa method và path, từ chối khi khác loại database, sync cả khi cờ tắt ở đích; hỗ trợ Postgres, MySQL, SQLite. Hỏi nếu spec chưa rõ: tham số kiểu mảng cho câu IN (đề xuất: chưa có ở bản đầu; phương án khác: có, bind theo từng vendor); dạng response của lệnh ghi khi bước cuối không trả dòng nào, ví dụ MySQL không có RETURNING (đề xuất: {data: {affected: <số dòng>}}; phương án khác: thêm một bước select cuối là bắt buộc); có cho đặt timeout bằng "không giới hạn" không (đề xuất: không, chỉ số giây dương; chủ dự án đã nói trần không giới hạn cho con số); body của POST và PATCH nhận JSON phẳng hay cả object lồng cho cột json (đề xuất: thêm kiểu tham số json, giá trị bind nguyên khối); endpoint đang tắt trả 404 hay 403 (đề xuất: 404 như path không tồn tại); layout trang danh sách và form (đề xuất: câu hỏi mở Q-60 cho chủ thiết kế, plan không tự chọn); sau khi sửa một endpoint đang có người gọi thì request đang chạy dùng định nghĩa cũ hay mới (đề xuất: định nghĩa lúc request bắt đầu). Mặc định không hỏi, ghi vào spec: QUERY_LIMIT_MAX khi được đặt thì hạ cả -1 và số lớn hơn xuống mức đó, như /items; chạy thử luôn tối đa 20 dòng; tên bước và tên tham số chỉ gồm chữ thường, số, gạch dưới; path không phân biệt dấu gạch chéo cuối; HEAD và OPTIONS theo cách API đang xử lý các route khác; câu lệnh đang chạy bị hủy khi người gọi ngắt kết nối. Ghi "Clarifications" vào spec; D-237.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-237+ và recipe Q-60)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Phần chung BE và FE như mục 7. Đọc trước: phần "Kết quả đo" và "Ghi chú" ở docs/speckit/042-custom-api.md; apps/api/src/controllers/backoffice-indexes.controller.ts và backoffice-status.controller.ts (controller /backoffice/* chỉ admin), apps/api/src/services/backoffice-indexes.service.ts và bảng backoffice_indexes (bảng backoffice_* là collection hệ thống ẩn: system-data, 403 ở /items, ngoài crudSafeSystemCollections, normalizer của parity), apps/api/src/database/backoffice-migrations (danh sách tĩnh, run.ts), apps/api/src/utils/url-import.ts và middleware url-import-cache-guard (mẫu D-236: biến BACKOFFICE_* mặc định false, helper assert, giữ câu trả lời ngoài response cache), libs/env/src/constants/defaults.ts (QUERY_LIMIT_DEFAULT ở :17, RATE_LIMITER_ENABLED ở :30, CACHE_AUTO_PURGE ở :86) và danh sách SUPPORTED_VARIABLES, apps/api/src/permissions/lib/fetch-policies.ts (fetchPolicies ở :12, cache theo roles, user, ip), apps/api/src/utils/should-clear-cache.ts, apps/api/src/utils/destroy-on-disconnect.ts, apps/api/src/status/status.ts (errorCode: chỉ trả mã lỗi đã lọc), apps/api/src/rate-limiter.ts và middleware rate-limiter-ip.ts, rate-limiter-global.ts (thứ tự so với controller mới), apps/api/src/middleware/router-options.ts (:68, method được phép theo path), apps/api/src/extensions/manager.ts (:1124 router của extension gắn ở /<tên>) và chỗ app-pipeline gắn router extension và handler 404, mẫu cache trong tiến trình xóa qua bus của 024 (localSchemaCache key collection-toggles, kênh schemaChanged), apps/api/src/sync/groups.ts (TABLE_KINDS ở :35, WRITE_ORDER ở :117), state.ts (:112), apply.ts (:98), source.ts (:199, :214), diff.ts (:266 phụ thuộc theo id) và trang web của 032 (SyncGroupPicker.vue), service xóa access policy và chỗ 025, 035 gỡ dữ liệu gắn theo policy, translateDatabaseError (030: trả mảng lỗi), libs/system-data/src/fields/users.yaml (field special conceal ở :23, :94, :209) và shares.yaml, node_modules knex lib/execution/transaction.js (:58, :104 readOnly), lib/dialects/postgres/index.js (:219-229 queryConfig nhận obj.options), lib/dialects/sqlite3/execution/sqlite-transaction.js (:16 chỉ cảnh báo), pg lib/query.js (:35-57 requiresPreparation, queryMode extended), mysql2 lib/connection_config.js (:150 multipleStatements mặc định false); web: apps/web/src/composables/use-tokens.ts (probe một lần cho mỗi API URL), use-environment-sync.ts, các trang Settings của 030, 032, 035 (dòng menu sau probe, BoTable, form), apps/web/src/interfaces/input-code/import-codemirror-mode.ts (:190 mode sql), design-system/docs/component-specs.md và layout-patterns.md, apps/web/src/docs (guides, api/supplement/backoffice.yaml và en.json, configuration/variables.ts), deploy/compose/lb/shared.conf (:25 proxy_read_timeout 300s). Quyết định kỹ thuật cần ghi ở plan: 1. Bảng backoffice_endpoints bằng một Backoffice migration (ngày viết): id uuid v4, name, method, path, status, params (JSON), sql (GET), steps (JSON), policies (JSON danh sách id), row_limit, timeout, các cột ngày và người tạo, sửa; unique (method, path); không FK; collection hệ thống ẩn; không cột bo_* nào trên bảng directus_*. 2. Cờ BACKOFFICE_CUSTOM_API_ENABLED: thêm vào defaults và danh sách biến; khi tắt, hai nhóm route trả ROUTE_NOT_FOUND; ghi cách web biết (probe GET /backoffice/custom-apis, câu trả lời không vào response cache dùng chung). 3. CRUD /backoffice/custom-apis và POST chạy thử: controller mỏng, service theo mẫu các service backoffice_* có sẵn; kiểm tra khi lưu nằm trong service để Environment Sync ghi qua cùng đường. 4. Route /api/*: một controller catch-all cho GET, POST, PATCH; đo và ghi thứ tự so với router của extension và handler 404; định nghĩa đọc từ cache trong tiến trình, xóa qua bus (Nguyên tắc IV: không giữ state quan trọng trong một process); so khớp path có đoạn :name. 5. Bộ chạy (một module thuần, test được không cần HTTP): kiểm tham số bằng Joi; named bindings của knex.raw; hai giá trị dành riêng; GET trong transaction chỉ đọc (Postgres và MySQL bằng readOnly của Knex; SQLite bằng PRAGMA query_only bật rồi tắt trên cùng connection trong try/finally, tắt không được thì hủy connection); câu bọc select * from (<sql>) as t limit :__limit, bỏ limit khi -1, tôn trọng QUERY_LIMIT_MAX; trên Postgres ép queryMode extended qua .options() để câu không có binding cũng không chạy được nhiều lệnh; timeout theo vendor (Postgres SET LOCAL statement_timeout; MySQL và SQLite chọn theo số đo: MAX_EXECUTION_TIME, KILL QUERY, interrupt()); hủy câu lệnh khi người gọi ngắt kết nối. 6. Lệnh ghi: vòng lặp các bước trong một knex.transaction; số dòng bị ảnh hưởng theo vendor (đo: rowCount của pg, affectedRows của mysql2, select changes() của SQLite); cột xuất ra của bước thành binding cho bước sau; lỗi unique và khóa ngoại qua translateDatabaseError; mã lỗi mới cho bước bị từ chối (ghi là khác biệt nếu là mã chỉ Backoffice có); một dòng log sau commit hoặc rollback; shouldClearCache sau commit. 7. Kiểm khi lưu: một câu lệnh mỗi ô; từ khóa đầu câu được phép theo chỗ dùng; danh sách từ bị cấm (begin, commit, rollback, savepoint, delete và các lệnh DDL); không binding kiểu identifier (??, :name:); mọi :name đã khai báo; đo data-modifying CTE trên Postgres (with x as (delete ...) select) và ghi cách chặn. 8. Danh sách chặn bảng và cột bí mật: bảng chỉ chứa bí mật là hằng số; cột bí mật đọc từ system data (field special conceal) cộng auth_data, để field conceal thêm sau tự được chặn. 9. Quyền gọi: accountability có user và không phải share; admin qua; còn lại giao giữa policies của endpoint và fetchPolicies(accountability). 10. Xóa access policy gỡ id khỏi policies của endpoint trong cùng transaction với việc xóa. 11. Environment Sync: một mục trong TABLE_KINDS (group endpoints, kind endpoint, key method và path, bỏ id và các cột ngày, người tạo), WRITE_ORDER sau policy, state, apply, source, diff với phụ thuộc là danh sách id trong một cột JSON, từ chối nhóm khi vendor của hai bên khác nhau, làm mới cache định nghĩa sau commit; web thêm nhóm vào ô chọn và chuỗi tên nhóm. 12. Web: route settings-custom-apis (danh sách và form), composable probe, dòng menu Settings chỉ hiện khi probe trả lời (bỏ dòng này trong settings-parity-ui.spec.ts), form dùng component có sẵn (BoInput, BoSelect, input-code mode sql, danh sách tham số, danh sách bước sắp xếp được, ô chọn nhiều policy), khung chạy thử (BoTable và JSON thô, thời gian, lỗi); layout là câu hỏi mở Q-60 cho chủ thiết kế, không tự chọn; khóa overlay phẳng; a11y sáng và tối. 13. Lượt 1 đo và ghi vào research.md: trên Postgres và MySQL: lệnh ghi trong transaction readOnly bị từ chối; nhiều câu lệnh trong một lần gọi với và không có binding, có và không có queryMode extended; cách đặt và hủy timeout cho select và cho lệnh ghi; số dòng bị ảnh hưởng; rollback khi vượt khoảng; RETURNING và last_insert_id() giữa các bước; data-modifying CTE; hàm chạy SQL động như query_to_xml trong transaction chỉ đọc; deadlock khi hai request chạy cùng một endpoint ghi. Trên SQLite: PRAGMA query_only khi nhiều request đồng thời và cỡ pool của repo. Chung: thứ tự route /api so với extension tên api; hủy câu lệnh khi client ngắt; câu bọc với CTE trên ba vendor. Kết quả khác với spec thì dừng, báo chủ dự án. 14. Parity tests/parity/src/custom-api trên ba vendor theo danh sách của spec; cờ bật ở env parity của Backoffice và một cặp giữ tắt để đo 404 (như cặp assets-limit của D-236); ca sync ở profile sync. 15. Deploy: một test trên 3 replica (tạo endpoint ở replica này, gọi ở replica khác); README và values của Helm, compose có biến mới. 16. E2E apps/web-e2e/src/settings-custom-api.spec.ts ở ba cấu hình, endpoint và bảng thử tạo riêng mỗi lần chạy. 17. Unit: bộ chạy (tham số, binding, chỉ đọc, bước, khoảng số dòng, cột xuất ra), kiểm khi lưu (từng luật), danh sách chặn, so khớp path, quyền gọi; web: form, probe, khung chạy thử, test trình duyệt a11y. 18. Docs 033: trang hướng dẫn mới vi và en (kèm mục "Giới hạn"), bổ sung API (mọi route /backoffice/custom-apis và mô tả /api/*), biến mới ở Configuration, ảnh bằng docs:shots; chữ Directus không xuất hiện trong docs. 19. Không thêm case benchmark; ghi lý do. Kết quả: research.md (số đo), data-model.md (bảng, JSON của params và steps), contracts (route quản lý, route /api, luồng web, nhóm sync), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. security: mọi đường giá trị của người gọi đi vào SQL đều là tham số bind, không yêu cầu nào cho phép nối chuỗi; yêu cầu nêu rõ ai tạo, ai gọi, điều gì xảy ra khi chưa đăng nhập, không có quyền, phiên share, endpoint tắt, cờ tắt; GET có yêu cầu chỉ đọc do database thực thi, không dựa vào việc đọc câu SQL; lệnh ghi có yêu cầu về transaction, khoảng số dòng bị ảnh hưởng và rollback; danh sách chặn bảng và cột bí mật có yêu cầu và có câu nói rõ nó không phải ranh giới cứng; không yêu cầu nào trả thông báo của database cho người gọi; log không chứa body hay giá trị tham số; mỗi giới hạn đã chấp nhận (-1 dòng, timeout không trần, rate limiter tắt mặc định, bỏ qua permission engine, flow, activity, revision) đều có trong mục Giới hạn và trong trang hướng dẫn; không yêu cầu nào hứa điều chưa đo. api-compat: Directus trả 404 cho mọi route mới, D-237.x ghi đủ trong bảng FR-101, bảng backoffice_endpoints không làm /collections, /fields, OAS, GraphQL của hai app lệch ngoài quy tắc backoffice_* đã có, response cache dùng chung không chứa câu trả lời của route mới, Directus cùng DB chạy bình thường khi tính năng bật. multi-instance: định nghĩa đổi ở một replica có hiệu lực ở replica khác, không state quan trọng trong một process, sync giữa hai môi trường. a11y: trang danh sách, form, danh sách tham số và bước, khung chạy thử dùng được bằng bàn phím, có nhãn, lỗi gắn với ô, đạt AA ở sáng và tối.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Chia ba lượt: lượt 1 đo và API đọc (script đo của plan điểm 13 ghi vào research.md; migration và bảng backoffice_endpoints; cờ BACKOFFICE_CUSTOM_API_ENABLED; CRUD /backoffice/custom-apis chỉ admin; kiểm khi lưu và danh sách chặn; route /api cho GET với chỉ đọc, giới hạn số dòng, timeout, quyền theo policy, mã lỗi; chạy thử; cache định nghĩa qua bus; parity phần đọc trên ba vendor; bảng D-237); lượt 2 API ghi và sync (POST, PATCH nhiều bước trong transaction, khoảng số dòng bị ảnh hưởng, giá trị giữa các bước, log, cache; xóa policy gỡ id; nhóm endpoints của Environment Sync ở API; parity phần ghi và ca sync; test deploy 3 replica); lượt 3 web và docs (probe, dòng menu, danh sách, form, khung chạy thử theo Q-60, nhóm mới ở trang sync, strings en-US/vi-VN, unit và test trình duyệt, E2E ba cấu hình, docs guides vi và en, bổ sung API, Configuration, ảnh docs:shots, rà spec và tài liệu cũ). Nếu lượt 1 đo ra kết quả khác spec (chỉ đọc không chặn được ghi trên một vendor, không đặt được timeout, extension tên api thắng route mới) thì dừng, báo chủ dự án trước lượt 2. Lượt 3 chỉ bắt đầu sau khi chủ dự án duyệt recipe Q-60. Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Lượt 1: đo và API đọc (số đo của plan ghi vào research.md trước khi viết code phụ thuộc vào nó; migration backoffice_endpoints; cờ BACKOFFICE_CUSTOM_API_ENABLED; CRUD /backoffice/custom-apis; kiểm khi lưu và danh sách chặn; GET /api/* chỉ đọc với giới hạn số dòng, timeout, quyền theo policy; chạy thử; cache định nghĩa qua bus; parity phần đọc trên Postgres, SQLite, MySQL; bảng D-237). Comment theo Nguyên tắc IX ("DR"); mỗi chỗ sửa code port ghi `Backoffice (spec 042, D-237)`; route /backoffice/* mới có mục trong docs supplement cùng commit (bài học 036). Kết quả đo khác spec thì dừng và báo. Chạy lint, unit và parity custom-api trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Lượt 2: API ghi và sync (POST, PATCH nhiều bước trong một transaction, khoảng số dòng bị ảnh hưởng, giá trị giữa các bước, mã lỗi bước bị từ chối, dòng log, cache theo shouldClearCache; xóa access policy gỡ id; nhóm endpoints của Environment Sync ở API với phụ thuộc policy và từ chối khi khác vendor; parity phần ghi và ca sync ở profile sync; test deploy 3 replica). Không sửa ItemsService hay permission engine. Chạy lint, unit, parity custom-api và sync trước khi commit; commit thẳng main khi CI xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Lượt 3: Web và docs, sau khi chủ dự án duyệt Q-60 (probe, dòng menu Settings sau probe, danh sách, form với tham số, SQL, các bước, policy, khung chạy thử; nhóm endpoints ở trang sync; overlay en-US/vi-VN) với unit, test trình duyệt, E2E ba cấu hình và a11y; trang hướng dẫn mới trong docs vi và en kèm mục Giới hạn, bổ sung API, biến mới ở Configuration, ảnh docs:shots; README và values của deploy có biến mới; rà spec và tài liệu cũ (ghi chú "(042: ...)" ở spec 025 chỗ D-189.6, spec 032 chỗ danh sách nhóm, spec 020 chỗ extension endpoint); cập nhật CLAUDE.md (Active Technologies, Recent Changes); đóng spec (Status, D-237.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau một lượt implement khi nghi còn phần chưa làm; lệnh so
code với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Không thêm task cho phần ngoài phạm vi (delete, endpoint public, chạy thử cho lệnh ghi, rate limit riêng, activity, stream). Thiếu số đo hay thiếu ca parity thì thêm task đo.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-19):

| Câu hỏi                          | Trả lời                                                                                   | Trạng thái |
| -------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| Dạng query                       | SQL có tham số đặt tên, chạy bằng `knex.raw`                                              | Chốt       |
| Method                           | GET, POST, PATCH (lúc đầu chỉ GET, đổi cùng ngày)                                         | Chốt       |
| Transaction                      | Nhiều câu lệnh của một endpoint trong một transaction                                     | Chốt       |
| Giá trị giữa các bước            | Kết quả của bước trước (không dùng id do server sinh)                                     | Chốt       |
| Người gọi                        | Bắt buộc đăng nhập và phân quyền; không có endpoint public                                | Chốt       |
| Nơi cấp quyền gọi                | Danh sách access policy trên form endpoint                                                | Chốt       |
| Ai tạo, sửa, chạy thử            | Chỉ admin                                                                                 | Chốt       |
| Database                         | Postgres, MySQL, SQLite                                                                   | Chốt       |
| Ghi dữ liệu ở POST, PATCH        | SQL có tham số (không qua `ItemsService`)                                                 | Chốt       |
| Bảng nhạy cảm                    | Chặn tên bảng và cột bí mật khi lưu                                                       | Chốt       |
| Ghi vết lệnh ghi                 | Chỉ ghi log, không activity                                                               | Chốt       |
| Câu `delete`                     | Chưa cho                                                                                  | Chốt       |
| Chạy thử                         | Chỉ GET                                                                                   | Chốt       |
| Environment Sync                 | Có trong bản đầu                                                                          | Chốt       |
| Tiền tố URL                      | `/api/<path>` (đề xuất của Claude là `/backoffice/api`, chủ dự án chọn `/api`)            | Chốt       |
| Bật tắt                          | Tắt mặc định, bật bằng `BACKOFFICE_CUSTOM_API_ENABLED`                                    | Chốt       |
| Binding dành riêng               | Chỉ `:current_user`, `:current_role`                                                      | Chốt       |
| Số dòng trả về của GET           | Mặc định 100; `-1` không giới hạn                                                         | Chốt       |
| Timeout                          | Mặc định 5 giây, trần không giới hạn                                                      | Chốt       |
| Giới hạn lệnh ghi                | Tối đa 10 bước; `affected` mặc định 0 đến 1, cho phép `-1`                                | Chốt       |
| Rate limit                       | Dùng rate limiter sẵn có                                                                  | Chốt       |
| Path không tồn tại               | 404 (không có quyền 403, chưa đăng nhập 401)                                              | Chốt       |
| Cache sau lệnh ghi               | Giống `/items` (`CACHE_AUTO_PURGE`)                                                       | Chốt       |
| Sync: khóa, vendor khác, cờ tắt  | Khóa `method` + `path`; từ chối khi khác vendor; sync cả khi cờ tắt ở đích                | Chốt       |
| Tên bảng, tên route quản lý      | `backoffice_endpoints`, `/backoffice/custom-apis`                                         | Đề xuất    |
| Tham số mảng, response lệnh ghi  | Xem khối `/speckit.clarify`                                                               | Đề xuất    |
| `QUERY_LIMIT_MAX`, hủy khi ngắt  | Tôn trọng `QUERY_LIMIT_MAX`; hủy câu lệnh khi người gọi ngắt kết nối                      | Đề xuất    |
| D-237+, recipe Q-60              | D-237+ duyệt trước lượt 1; Q-60 duyệt sau lượt 2, cả 15 câu theo đề xuất                  | Chốt       |

## Kết quả đo (2026-12-19)

Cách đo: script Node chạy `knex` 3.1.0 và `sqlite3` 5.1.7 của repo trên một file SQLite tạm ngoài repo, Node v24.18.0
(repo dùng Node 22). Script nằm ở scratchpad của session, không commit: lượt 1 viết lại thành unit test và test parity.

SQLite:

- Câu bọc `select * from (<sql>) as t limit :__limit` chạy đúng, cả khi `<sql>` là CTE.
- `insert` nằm trong câu bọc: lỗi cú pháp, không ghi.
- Hai câu lệnh trong một lần gọi (`select 1 as x; delete from t`, có hoặc không có binding): chỉ câu đầu chạy, bảng còn
  nguyên.
- `knex.transaction(..., { readOnly: true })` **không chặn ghi**: dòng vẫn được thêm (Knex chỉ ghi cảnh báo rồi chạy
  `BEGIN;`, `sqlite-transaction.js:16-21`).
- `PRAGMA query_only = ON` trong transaction chặn ghi (`SQLITE_READONLY`); `OFF` rồi thì connection ghi lại bình thường.
- `conn.interrupt()` dừng một câu đệ quy vô hạn sau 301 ms (hẹn 300 ms), lỗi `SQLITE_INTERRUPT`; connection dùng tiếp
  được.
- `select changes() as n` trong cùng transaction cho số dòng bị ảnh hưởng; ném lỗi khi vượt giới hạn thì `update` không
  có `where` bị hoàn lại.
- `insert ... returning id, name` trả về dòng vừa tạo.
- Connection thứ hai mở với `flags: ['OPEN_READONLY']` (thử cả kèm `OPEN_FULLMUTEX`): mọi câu lệnh lỗi `SQLITE_MISUSE`,
  chưa tìm ra nguyên nhân; không dùng cách này.

Đọc mã nguồn thư viện, chưa đo trên database thật:

- Knex 3.1.0 phát `READ ONLY` khi `readOnly` cho Postgres (`pg-transaction.js:7`) và nhánh chung (`transaction.js:104`).
- `pg` 8.16.3 dùng prepared statement khi có ít nhất một giá trị hoặc `queryMode === 'extended'` (`query.js:35-57`); Knex
  đưa `obj.options` vào cấu hình query của pg (`postgres/index.js:219-229`). [Inference] Postgres từ chối nhiều lệnh
  trong một prepared statement.
- `mysql2` 3.22.6 mặc định `multipleStatements = false` (`connection_config.js:150`). [Unverified] Cấu hình `DB_*` của
  repo có bật lại không.

Chưa đo: mọi hành vi trên Postgres và MySQL (chỉ đọc, timeout, số dòng bị ảnh hưởng, nhiều câu lệnh, RETURNING,
`last_insert_id()`, data-modifying CTE, hàm chạy SQL động); `PRAGMA query_only` khi nhiều request đồng thời; thứ tự route
`/api` so với extension; hủy câu lệnh khi client ngắt; deadlock giữa hai request ghi.

## Ghi chú đưa vào spec và plan 042 (đọc code ngày 2026-12-19)

- Route riêng của Backoffice nằm ở `apps/api/src/controllers/backoffice-*.controller.ts`; 33 controller hiện có không
  cái nào tên `api` và grep không thấy route `/api` nào trong `apps/api/src`.
- Extension endpoint gắn ở `/<tên>` (`extensions/manager.ts:1124`). [Inference] Controller Nest đăng ký trước router của
  extension nên route mới thắng; chưa đo.
- Load balancer: mọi đường ngoài `/admin` về API (`deploy/compose/lb/*.conf`), không cần đổi; `proxy_read_timeout 300s`
  (`shared.conf:25`, `standalone.conf:37`).
- Hiến pháp 3.4.0 không quy định tiền tố `/backoffice/` cho route; tiền tố đó là D-189.6 của 025.
- `fetchPolicies` (`permissions/lib/fetch-policies.ts:12`) cache theo `roles`, `user`, `ip`. [Unverified] Dạng giá trị trả
  về để so với cột `policies`.
- Field `special: conceal` trong system data: `password`, `tfa_secret`, `token` của `directus_users`
  (`libs/system-data/src/fields/users.yaml:23`, `:94`, `:209`) và một field của `directus_shares` (`shares.yaml`).
  [Inference] `auth_data` không mang `conceal` nhưng chứa dữ liệu của nhà cung cấp SSO.
- Mặc định của env (`libs/env/src/constants/defaults.ts`): `QUERY_LIMIT_DEFAULT` 100 (`:17`), không có mặc định cho
  `QUERY_LIMIT_MAX`, `RATE_LIMITER_ENABLED` false với 50 điểm mỗi giây (`:30-32`), `CACHE_AUTO_PURGE` false (`:86`).
- `shouldClearCache` (`utils/should-clear-cache.ts`) chỉ trả true khi `CACHE_AUTO_PURGE` bật và collection không nằm trong
  `CACHE_AUTO_PURGE_IGNORE_LIST`.
- Environment Sync: mỗi loại dòng là một mục của `TABLE_KINDS` (`sync/groups.ts:35`), thứ tự ghi ở `WRITE_ORDER`
  (`:117`); `password_policy` của 035 chạm thêm `state.ts:112`, `apply.ts:98`, `source.ts:214`, `diff.ts:266`. Phụ thuộc
  hiện có là một id đơn trong một cột; danh sách id trong cột JSON là trường hợp mới.
- CodeMirror đã có mode `sql` (`apps/web/src/interfaces/input-code/import-codemirror-mode.ts:190`).
- [Unverified] Directus dùng action `run` trong `directus_activity` cho lần chạy flow; không còn cần vì chủ dự án chọn chỉ
  ghi log.
- [Inference] Ở môi trường `MARKETPLACE_TRUST=sandbox`, admin không chạy được code tùy ý; Custom API cho admin quyền đọc
  ghi thẳng database, nên cờ tắt mặc định là bắt buộc.
- [Inference] Trên Postgres, hàm có sẵn `query_to_xml` chạy được câu SQL ghép từ chuỗi, nên việc chặn tên bảng khi lưu
  không phải ranh giới cứng; lượt 1 đo trong transaction chỉ đọc.
