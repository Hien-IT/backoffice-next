# Contract: test của 042

Nguồn: [research.md](../research.md) R16 và bảng số đo M-1..M-17. Chưa test nào được viết hay chạy.

## Số đo (lượt 1, trước code phụ thuộc)

M-1..M-12 và M-17 đo trước code phụ thuộc, M-13..M-15 ngay sau khi có hai controller (tasks T033a); chúng viết thành unit test của bộ chạy trên database thật (Postgres, MySQL của môi trường parity; SQLite
tệp tạm) hoặc ca parity; kết quả ghi vào bảng cuối `research.md`. M-16 ở lượt 2. Kết quả khác cột "Mong đợi": dừng, báo
chủ dự án.

## Unit API (Vitest, `apps/api`)

- **Migration**: tạo bảng đúng cột, unique `(method, path)` và `(method, path_shape)`; chạy lại không lỗi; các test có danh sách version thêm
  version mới.
- **`custom-api/path.ts`**: dạng path hợp lệ và không hợp lệ; hình dạng (`/a/:x` = `/a/:y`, giá trị của `path_shape`); so khớp: `/` cuối, hoa
  thường, đoạn chữ thắng đoạn tham số bất kể thứ tự tạo, endpoint `inactive` không tham gia so khớp, giải mã URL của đoạn tham số.
- **`custom-api/params.ts`**: từng kiểu (đổi từ chuỗi, sai kiểu), khoảng, độ dài, bắt buộc, mặc định, `null` khi không
  gửi; mảng (key lặp, `[]`, một giá trị, rỗng, quá số phần tử, một phần tử sai); `json` (object, mảng, chuỗi bị từ
  chối); key không khai báo ở query và body; `access_token` ở query được bỏ qua, ở body bị từ chối; lỗi nêu tên tham số.
- **`custom-api/checks.ts`**: một test cho mỗi `type` của data-model; bộ quét chuỗi và chú thích; `;` cuối được bỏ, `;`
  giữa bị từ chối; `\:name`, `x::int`, `'10:30'`; `with … (delete …)` bị từ chối; câu join `directus_users` lấy
  `first_name`, `email` qua.
- **`custom-api/blocklist.ts`**: bốn bảng bí mật; `directus_users` kèm `*`, kèm từng cột bí mật; `directus_shares` kèm
  `password`; danh sách cột lấy từ system data (thêm một field `conceal` giả vào dữ liệu test thì bị chặn); hoa thường;
  tên trong chuỗi và chú thích vẫn bị chặn.
- **`custom-api/runner.ts`** (SQLite thật trong test; Postgres, MySQL qua parity):
  - đọc: câu bọc và giới hạn, -1, `QUERY_LIMIT_MAX`; lệnh ghi trong GET bị từ chối và bảng nguyên; `PRAGMA` được tắt
    lại cả khi câu lỗi; timeout; bind mảng; `current_user`, `current_role` không ghi đè được bằng query hay body;
  - ghi (script, đổi 2026-12-21): nhiều câu commit; một câu lỗi rollback hết; cột hay alias một câu trả về tới câu
    sau; cột không ghi đè tham số, giá trị dành riêng; `::text` không bị thay; tên thiếu giá trị thành
    `CUSTOM_API_STEP_MISSING_COLUMN` kèm `statement`, `name`; không giới hạn số dòng; dạng câu trả lời của câu cuối
    (dòng, `[]`, `affected`); cắt theo `row_limit`;
  - audit 2026-12-21: `selectSql` (client mysql: câu `select` trong ngoặc, `with` và vendor khác giữ câu bọc);
    `asBinding` (object, mảng thành chuỗi JSON; Date, Buffer, số giữ nguyên);
  - lỗi: thông báo của database không có trong lỗi ném ra; mã đã lọc; unique và khóa ngoại thành 400 không kèm tên.
  - chèn SQL (SC-004): giá trị `'; drop table t; --`, `1 or 1=1`, tên key lạ; bảng nguyên sau mỗi ca.
- **Quyền gọi**: admin; user có policy trong danh sách; policy có `ip_access` không khớp; không policy; danh sách rỗng;
  phiên share.
- **`custom-api/definitions.ts`**: nạp một lần; `reload` qua bus xóa cache; đối tượng đã lấy không đổi sau `reload`; nạp lại sau 60 giây với đồng hồ
  giả (FR-063); dòng không qua luật khi lưu không được phục vụ, một dòng warn không chứa câu SQL (audit 2026-12-21).
- **Controller** (supertest như `backoffice-password-policies.controller.test.ts`): cờ tắt gọi `next()` ở cả hai
  controller; 401, 403, 503; `res.locals.cache` là `false`; sáu route quản lý; bảng "Thứ tự trả lời" của `/api/*` từng
  dòng; một dòng log cho POST, PATCH, không có body hay giá trị tham số trong dòng đó; GET không có dòng riêng; xóa cache
  lỗi sau commit: 500, chỉ một dòng `commit`, không dòng `rollback` (audit 2026-12-21).
- **Sau lượt thử OWASP 2026-12-21** (FR-022a, FR-022b, FR-041b, FR-042a, FR-044a, FR-050a):
  - `checks.test.ts`: cú pháp bị từ chối theo từng vendor kèm tên cú pháp, các dạng hợp lệ gần đó vẫn qua; chú thích
    `--` kết thúc ở `\r`; SQL hơn 20.000 ký tự chỉ ra `custom_api_sql_length`; `U&` trên Postgres.
  - `blocklist.test.ts`: tên chỉ superuser dùng được, cả trong nháy kép, sau schema, trong chuỗi; `pg_stat_activity`,
    `current_setting` và tên chứa một phần không bị chặn.
  - `runner.test.ts`: với transaction giả của Postgres, sau các câu là `reset all; reset role; reset session
    authorization` rồi search path; câu lỗi thì không reset. Không ca parity: `set_config` bị từ chối khi lưu, nên không
    định nghĩa nào đổi được thiết lập phiên qua API (đo tay 2026-12-21 trước khi có danh sách chặn).
  - `custom-api.controller.test.ts`: cookie phiên với `text/plain` hoặc không body 415, với JSON 200, Bearer không body
    200.
  - `database/index.test.ts`: `getCustomApiDatabase()` trên pg tạo instance thứ hai với pool riêng và cùng object
    connection, đóng ở shutdown; SQLite và instance không phải instance chính trả về chính nó. `libs/env`:
    `BACKOFFICE_CUSTOM_API_DB_POOL_MAX` mặc định 5, kiểu số.
- **`custom-api-cache-guard`**: cờ bật đặt hai dấu cho hai tiền tố; cờ tắt không đặt gì; path khác không đặt gì.
- **`policies.service.test.ts`**: xóa policy gỡ id khỏi mọi endpoint trong cùng transaction; lỗi khi xóa thì cột
  `policies` nguyên.
- **`sync`**: `groups.test.ts` (danh sách, `WRITE_ORDER`); diff: bốn trạng thái, phụ thuộc policy, policy thiếu; khác
  vendor: mọi dòng `endpoint` không chọn được kèm lý do, `apply` từ chối dòng được chọn, các nhóm khác chạy; định nghĩa
  không qua kiểm khi lưu làm cả lần áp dụng rollback (FR-048); `filterState`, `stateSchema` nhận nhóm mới; apply gọi service và phát `reload`.
- **`libs/system-data`**: `backoffice_endpoints` là system collection ẩn. **`libs/env`**: mặc định `false`, kiểu
  boolean.

## Parity (`tests/parity/src/custom-api/`, Postgres, SQLite, MySQL; FR-069)

Cờ bật ở env của cặp chính; cặp `assets-limit` giữ tắt. Bảng thử tạo riêng mỗi lần chạy.

| File | Nội dung |
|------|----------|
| `routes.test.ts` | Directus 404 cho sáu route quản lý và `/api/x` (D-237 `http`); Backoffice cặp `assets-limit` (cờ tắt) 404 cho admin; cờ bật: 401 không user, 403 user thường ở route quản lý |
| `definitions.test.ts` | CRUD chỉ admin; từng luật kiểm khi lưu bị 400 với đúng `field` và `type`; trùng method và path; `/items/backoffice_endpoints` 403; `/collections`, `/fields`, OAS, GraphQL của hai app không lệch ngoài quy tắc `backoffice_*` |
| `read.test.ts` | GET đọc đúng dòng; tham số path, query, mảng, mặc định; 400 nêu tên tham số; giới hạn số dòng (giữ `order by ... desc`, audit 2026-12-21); người gọi ngắt giữa chừng: câu bị hủy, các lần gọi sau vẫn trả lời (Postgres, MySQL); timeout → 500 chỉ có mã; lệnh ghi trong GET bị database từ chối và bảng nguyên; chạy thử: bảng, lỗi của database chỉ ở đây, tối đa 20 dòng, câu bị chặn không chạy |
| `access.test.ts` | 401 mọi path khi chưa đăng nhập; 404 path lạ, endpoint tắt (cả admin); endpoint tắt cạnh endpoint có đoạn tham số đang bật: endpoint đang bật trả lời; 403 không policy; 401 phiên share; policy có IP; static token và token có tên gọi được |
| `write.test.ts` | POST, PATCH: script nhiều câu commit; rollback khi một câu lỗi; câu SQL quyết định số dòng (không khoảng); `CUSTOM_API_STEP_MISSING_COLUMN`; cột hay alias giữa các câu (`RETURNING ... AS` trên Postgres, SQLite; `select last_insert_id() AS` trên MySQL); mảng JSON một câu trả về tới câu sau nguyên khối (audit 2026-12-21); dạng câu trả lời; unique, khóa ngoại 400; không activity, không revision; cache dùng chung chỉ bị xóa sau commit khi `CACHE_AUTO_PURGE` bật (cặp chính của ba vendor bật biến đó, research R12); hai lần gọi khóa lẫn nhau trên Postgres, MySQL (M-6) |
| (thêm 2026-12-21, sau lượt thử OWASP) | `definitions.test.ts`: cú pháp bị từ chối của vendor đang chạy, năm tên chỉ superuser dùng được trên mọi vendor, SQL hơn 20.000 ký tự; `write.test.ts`: cookie phiên với `text/plain`, form, không body 415, JSON 200, Bearer không body 200; `read.test.ts` (Postgres, MySQL): 12 lời gọi 3 giây cùng lúc, route quản lý vẫn trả lời dưới 2 giây và cả 12 trả 200 (FR-022a) |
| `policy-delete.test.ts` | xóa policy ở Backoffice gỡ id khỏi hai endpoint; xóa ở Directus để lại id mồ côi, không lỗi |
| `cache.test.ts` | gọi GET nhiều lần: không khóa nào của `/api/*` hay `/backoffice/custom-apis` trong cache dùng chung; dữ liệu đổi thì câu trả lời đổi |

- `tests/parity/src/sync/endpoints.test.ts` (profile `sync`, Postgres): so sánh, phụ thuộc policy thiếu, áp dụng, gọi
  endpoint ở cả hai node đích, file export mang nhóm. Hai node đích đọc `env/postgres.env` (cờ bật), nên "cờ tắt ở đích
  vẫn ghi được" (FR-061) là unit (`custom-api.controller.test.ts`). Khác vendor: unit (profile `sync` chỉ có Postgres).
- `accepted-differences.ts`: D-237 (`http`, các route mới), D-237.1..D-237.5 (`doc`), một mục cho bảng
  `backoffice_endpoints`. `normalizers.ts`: thêm tên bảng vào `BACKOFFICE_TABLE`. `bootstrap/cross.test.ts`: version và
  bảng mới. `suite.ts`: các file mới.
- Vendor ngoài ba loại (`nightly.yml`): một ca, route quản lý trả 503; các file khác của suite bỏ qua (tasks T049a).
- Profile `ratelimit` (`server/errors.test.ts`): `/api/x` nhận 429 như mọi route (FR-056, tasks T038a).
- `suite.ts`: `src/custom-api/**` vào `FULL_FILES`; bảy file của `custom-api/` vào `REDUCED_FILES` (MySQL, SQLite).

## Deploy (`tests/parity/src/deploy/custom-api.test.ts`, 3 replica; FR-071, SC-010)

Tạo endpoint ở replica 1, gọi ở replica 2 và 3 trong dưới 1 giây (SC-010; đo local 9–35 ms, research M-18; runner CI
chưa đo); sửa, tắt, xóa ở replica 2, kiểm ở replica 3.

## Unit và trình duyệt web (Vitest, `apps/web`)

- `use-custom-apis.test.ts`: 200, 503, 404, 403; một lần cho mỗi API URL.
- `CustomApisRoute`, `CustomApiItemRoute`, `ParamList`, `TestRunPanel`: đổi method đổi thân form; ô theo
  kiểu; thêm, xóa, đổi thứ tự; lỗi của máy chủ gắn đúng ô (lỗi câu n của script: "Statement n: ..."); không nút chạy thử
  ở POST, PATCH; kết quả và lỗi của chạy thử; trang 503; not-found khi probe "không". `StepList` bỏ từ 2026-12-21.
- `syntax.test.ts` (2026-12-21): lỗi cú pháp kèm dòng, cột; vendor lạ hoặc câu rỗng không gợi ý; alias, CTE, tham số,
  `*`, schema khác không bị báo (ba vendor); bảng lạ; cột lạ có và không có tên bảng; schema rỗng không so tên.
  `CustomApiItemRoute` (unit và trình duyệt): dòng gợi ý hiện dưới ô SQL, nằm trong `aria-describedby`, không chặn Lưu.
- `DocsRoute.test.ts` (FR-068a): khối mô tả cho công cụ AI của trang hướng dẫn có dòng loại database theo probe.
- `.browser.test.ts`: axe sáng và tối cho danh sách, danh sách rỗng, form GET có kết quả chạy thử, form POST hai bước,
  form có lỗi, hộp thoại xóa, trang khi database không hỗ trợ, ô chọn nhóm của trang sync với 11 nhóm; bàn phím cho
  thêm, xóa, đổi thứ tự; focus sau khi thêm, xóa, đổi thứ tự và sau khi lưu lỗi; tên của từng nhóm tham số, bước.
- Tương phản của ô SQL có nội dung (màu token của mode `sql`) ở sáng và tối. [Unverified] axe có đo được chữ trong
  CodeMirror không; nếu không thì so màu tính toán của từng loại token với nền.
- `SettingsNavigation`, `stores/collections`, `CollectionsRoute`, `sync` (nhóm mới): test có sẵn thêm ca.
- Docs: `content.test.ts` (9 + 10 guide), `sync-docs-api.test.ts`, `sync-docs-config.test.ts`, `variables.test.ts`,
  `check-brand`.

## E2E (`apps/web-e2e/src/settings-custom-api.spec.ts`; FR-070)

| Cấu hình | Nội dung |
|----------|----------|
| `proxy-api` (cờ bật) | tạo endpoint GET có một tham số, chạy thử thấy bảng kết quả, lưu, gọi `/api/...`; tạo endpoint POST hai bước, gọi, kiểm dữ liệu; lỗi khi lưu hiện ở đúng ô; xóa; axe. Endpoint và bảng thử tạo riêng mỗi lần chạy, dọn sau |
| `proxy-directus` | không dòng menu; mở thẳng URL không vào được trang |
| `cors` (API Backoffice, cờ tắt) | như trên [Unverified: xem R16] |

`settings-parity-ui.spec.ts`: thêm "Custom APIs" vào danh sách dòng chỉ Backoffice có. `helpers/allowed-paths.ts`: các
request mới.

## Ngưỡng

Coverage BE ≥ 80 %, FE ≥ 60 % (Nguyên tắc X). Không case benchmark mới (R18).
