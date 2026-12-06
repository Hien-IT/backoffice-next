# Contract: test của 040

## Unit API (Vitest, `apps/api`)

- **`status/status.test.ts`** (các nguồn được giả; `RATE_LIMITER`, storage và Redis không thật):
  - Hệ thống khỏe: đủ chín section, mỗi section có `status`, `status` tổng là `ok`, `instance` là hostname.
  - Bảng ca mức độ (SC-006), mỗi ca một dòng `test.each`: thiếu migration → error; migration không biết → warn; index
    lỗi → warn; index đang tạo → ok kèm số; cache tắt → ok không có `write`; phép thử cache lỗi → error; cache chậm quá
    ngưỡng → warn; Redis không cấu hình → ok; ping lỗi → error; `info` lỗi → `memory_bytes: null`, mức không đổi; một
    storage location lỗi → error, location kia vẫn có số; storage chậm → warn; extension thiếu file → warn; extension
    tắt → ok; `loaded !== active` → warn; không flow → ok; database không kết nối → error.
  - Mức tổng: error thắng warn, warn thắng ok.
  - Quá giờ (timer giả): một section treo → section đó `error: 'TIMEOUT'`, tám section kia có dữ liệu, cả lần gọi xong
    khi timer tới 5000 ms (SC-005).
  - Một section ném lỗi → `error` là `code` khi hợp lệ, `ERROR` khi `code` vắng hoặc không khớp mẫu; `message` có host
    và user không xuất hiện ở đâu trong kết quả (R3).
  - Không lộ bí mật (SC-003): đặt env giả (`SECRET`, `DB_PASSWORD`, `DB_HOST`, `DB_USER`, `DB_DATABASE`, `REDIS`,
    `REDIS_PASSWORD`, `STORAGE_S3_KEY`, `STORAGE_S3_SECRET`, `STORAGE_S3_BUCKET`, `STORAGE_S3_ENDPOINT`,
    `ADMIN_PASSWORD`, và ba biến đường dẫn tuyệt đối `STORAGE_LOCAL_ROOT`, `EXTENSIONS_PATH`, `DB_FILENAME`) với giá trị dễ
    nhận; `JSON.stringify` của kết quả ở trạng thái khỏe và ở trạng thái mọi section lỗi
    không chứa giá trị nào, cũng không chứa từng phần của chuỗi kết nối Redis.
  - FR-006a: duyệt đệ quy mọi khóa của kết quả, không khóa nào khớp `/directus/i`; không có khóa `releaseId`,
    `serviceId`.
  - Giới hạn danh sách: 25 index lỗi → `items` 20 phần tử, `failed` 25; tương tự `extensions.missing`.
  - Index lỗi (FR-010): dòng có `error` chứa một host giả → `items[0]` chỉ có hai khóa `collection`, `name`; chuỗi lỗi
    không xuất hiện ở đâu trong kết quả.
  - Log (FR-019a, logger giả): section lỗi có `message` chứa host và user → đúng một lần `warn` cho section đó, với một
    chuỗi duy nhất gồm tên section và mã; không đối số nào là đối tượng lỗi; không đối số nào chứa host, user hay
    `stack`; section `warn` và `ok` không gọi logger.
  - Phiên bản database: bảng vendor → câu truy vấn; câu truy vấn lỗi → `version: null`, section không lỗi.
- **`controllers/backoffice-status.controller.test.ts`** (supertest như `backoffice-sync.controller.test.ts`): 200 cho
  admin; 401 không user; 403 không admin; `res.locals.cache` là `false`; không gọi module trạng thái khi bị từ chối.
- **`services/server.service.test.ts`**: test có sẵn xanh nguyên sau khi ba phép thử ra mức module; thêm một test gọi
  thẳng từng hàm export.
- **`flows.test.ts`**: `loadedCount()` là 0 trước khi nạp, bằng số flow active sau `initialize`, và chờ hàng đợi nạp lại.
- **`services/backoffice-indexes.service.test.ts`**: `pending()` trả dòng `creating` và `failed` của mọi collection;
  dòng `creating` quá 1 giờ không có index hợp lệ đọc là `failed`; không trả dòng `ready`; người không phải admin bị từ
  chối như `list`.

## Unit web (Vitest `unit` + `browser`)

- `StatusRoute`: đang tải → skeleton, nút Refresh khóa; có dữ liệu → nhãn tổng, chín card đúng thứ tự, mỗi card có nhãn
  trạng thái bằng chữ; section có `error` → chữ lỗi tại card đó, card khác vẫn có số; lần gọi thất bại → notice lỗi và
  nút thử lại, không còn dữ liệu của lần trước; bấm Refresh → một request mới; không request nào khi không bấm (timer
  giả chạy 5 phút, SC-011); probe của 032 trả `false` → `ContentNotFound`, không request `/backoffice/status`.
- `StatusRoute.browser.test.ts`: axe không có vi phạm serious trở lên ở sáng và tối, với dữ liệu có đủ ba mức; nhãn
  trạng thái đọc được bằng tên truy cập; Tab tới được nút Refresh; sau khi bấm Refresh bằng bàn phím và tải xong, tiêu
  điểm ở nút Refresh; vùng `role="status"` có trong DOM trước, trong và sau lúc tải; tên index và tên extension có ký
  tự HTML được vẽ như chữ; danh sách index lỗi có chữ chỉ chỗ xem lỗi ở Data Model.
- `SettingsNavigation`: dòng System Status có khi probe của 032 là `true`, không có khi `false`.
- `modules/settings.test.ts`: route `settings-status`.
- Chuỗi: test có sẵn so khóa en-US và vi-VN; thêm kiểm không chuỗi `status_*` nào chứa "Directus" (SC-013).

## Parity (`tests/parity`)

- **`src/server/status.test.ts`** (thêm vào danh sách `src/server/*` của `suite.ts`):
  - Directus: `GET /backoffice/status` với token admin → 404 (D-224).
  - Backoffice, admin: 200, đủ chín section, `status` thuộc ba mức, `instance` không rỗng; `database.vendor` đúng vendor
    của lần chạy; `database.version` không rỗng trên Postgres, MySQL, SQLite; `migrations.applied === total`,
    `missing` và `unknown` rỗng.
  - Backoffice: user không phải admin → 403; không token → 401; token của phiên share → 401.
  - Bí mật: body không chứa giá trị nào của các biến bí mật trong env file của vendor đang chạy (đọc từ env của test),
    gồm ba biến đường dẫn tuyệt đối khi có.
  - Không cache dùng chung (FR-022): gọi, tạo một flow `manual` active, gọi lại → `flows.active` tăng một (env parity bật
    `CACHE_ENABLED=true`, câu trả lời lấy từ cache sẽ không đổi); header `Cache-Control: no-cache`.
  - Không ghi DB (FR-023, Nguyên tắc V): `snapshot` của `db-snapshot.ts` trước và sau hai lần gọi bằng JWT admin → bằng
    nhau, như `db-unchanged.test.ts`.
  - Static token của một user admin và API token có tên của admin (037) → 200.
  - Index lỗi: tạo một index unique trên dữ liệu trùng bằng route của 030, chờ `failed` → `indexes.failed >= 1` có
    đúng tên, mức warn, dòng của nó không có khóa `error`; xóa index → về ok.
  - Flows: tạo một flow active trigger `manual` → `flows.active` và `by_trigger.manual` tăng một, `loaded` bằng
    `active` sau khi chờ nạp lại; xóa flow → về số cũ.
  - Extension thiếu file: chèn một dòng `directus_extensions` có `folder` không tồn tại bằng `hostDb()`, đúng cách của
    `extensions/list.test.ts:9`–`:23` (020), rồi xóa ở `afterAll` → `extensions.missing` có tên thư mục đó,
    `missing_total >= 1`, mức warn. [Inference] cặp chính (không có extension nào) liệt kê dòng đó như cặp `extensions`;
    nếu không thì ca này chuyển sang profile `extensions`.
- `/server/health`, `/server/info`, `/server/ping`: các test có sẵn (`health.test.ts`, `info.test.ts`, `ping.test.ts`)
  xanh nguyên văn, không sửa.
- `server/oas.test.ts` và bộ `graphql` có sẵn xanh nguyên văn (không route nào vào mô tả OAS, không field GraphQL mới).
- `accepted-differences.ts`: D-224, D-224.1 loại `doc`, `feature: '040'`.

## Deploy (`tests/parity/src/deploy`)

- **`status.test.ts`**: gọi thẳng từng replica (theo `instances.ts`): mỗi replica trả 200 với `instance` khác nhau và
  đúng hostname của container đó; qua load balancer, N lần gọi chỉ trả các tên trong tập đó (SC-007). Chạy ở cả chế độ
  cạnh Directus và standalone như các ca deploy khác.

## E2E (`apps/web-e2e`, ba cấu hình)

- **`settings-status.spec.ts`**:
  - `proxy-api`: Settings có dòng "System Status"; mở trang → nhãn tổng và chín card; mỗi card có nhãn trạng thái bằng
    chữ; bấm Refresh → đúng một request `GET /backoffice/status` mới và thời điểm đọc đổi; trong lúc mở Settings ở
    trang khác không có request `/backoffice/status` nào; SC-001: từ lúc vào trang tới lúc chín nhãn hiện dưới 3000 ms
    (chỉ `chromium-1280`).
  - `proxy-directus`: không có dòng menu; mở thẳng `/admin/settings/status` → trang not-found của Settings; không
    request `/backoffice/status`.
  - `cors`: như `proxy-api`, bản rút gọn (mở trang, đủ chín card).
- `helpers/allowed-paths.ts` và `apps/web/src/test-utils/fetch.ts`: thêm `GET /backoffice/status`.
- `settings-parity-ui.spec.ts`: thêm "System Status" vào bộ lọc dòng menu chỉ có ở Backoffice.
- Các perf test liệt kê request của trang khác không đổi: không có lần gọi nhận biết mới.

## Docs

- `content.test.ts` có sẵn: liên kết, anchor, ảnh của trang guide mới ở hai ngôn ngữ.
- `sync-docs-api.test.ts` có sẵn: route mới có trong supplement (bài học 036).
- `check-brand`: không chữ Directus trong guide, supplement và chuỗi mới.

## Đo tay khi đóng lượt web

- SC-001: từ Settings tới lúc đọc được nhãn tổng, bằng chuột và bằng bàn phím; ghi số đo vào spec như SC-004 của 038.

## Bổ sung D-224.2: gom mọi instance (research R21)

### Unit API (lượt 3)

- **`status/registry.test.ts`** (Redis giả có `pipeline`, `smembers`, `srem`, `del`): ghi `SET … PX 30000` và `SADD`
  trong một pipeline; đọc trả mục còn hạn với `last_seen_ms = 30000 − PTTL`; `<id>` hết hạn bị `SREM`; dừng gọi `DEL` và
  `SREM`; tên khóa có namespace của bus (mặc định và `REDIS_BUS_NAMESPACE` riêng); lỗi Redis khi ghi bị bỏ qua.
- **`status/peers.test.ts`** (hai instance trong một tiến trình trên bus `local`, danh sách giả, timer giả): mọi instance
  trả lời thì xong sớm, không chờ 6 giây; một instance im lặng → `answered: false` sau 6 giây; câu trả lời đến sau thời
  hạn bị bỏ; câu hỏi sai dạng và câu hỏi của chính mình không được trả lời; một `id` được trả lời một lần; instance có
  `getSchema` lỗi không trả lời; danh sách hoặc `publish` lỗi → `peers_unreachable: true` và chỉ instance điều phối;
  không có Redis → không đăng ký kênh, không timer; quét bí mật trên tin của kênh trả lời (như test bí mật của lượt 1).
- **`status/peers.test.ts`** (lượt 3 đặt ở đây, không ở `status.test.ts`, vì `readClusterStatus` ở `peers.ts`):
  `readClusterStatus` gộp: thứ tự theo `name` rồi `id`, đúng một `coordinator`, hợp của mục còn hạn và instance đã trả
  lời, `status` là mức nặng nhất (một phần tử `answered: false` → `error`), ba khóa của lượt 1 giữ nguyên; `readStatus`
  của instance được hỏi chạy với `accountability: null`. Tin trả lời được so đúng từng khóa (`id`, `from`, `name`,
  `version`, `data` = giá trị `readStatus`), nên không gì khác đi trên bus; quét bí mật của giá trị đó là test lượt 1.
- **`backoffice-status.controller.test.ts`**: gọi `readClusterStatus`; người bị từ chối không làm phát câu hỏi nào.
- **`app.test.ts`**: `startSchedules()` gọi `startStatusPeers()`.

### Parity (lượt 3)

- **`src/server/status.test.ts`** thêm: `instances` có phần tử `coordinator: true` mang tên bằng `instance` và chín
  section; mọi phần tử `answered: true` (môi trường khỏe); `peers_unreachable: false`; quét bí mật trên toàn body (gồm
  mọi phần tử). Khi profile `multi` chạy: có tên của `backoffice-api-2`. Khi profile `cache-config` chạy: không có node
  của nó (namespace bus riêng). Không so số phần tử (số node Backoffice trên cùng Redis tùy profile được bật).
- `accepted-differences.ts`: D-224.2 loại `doc`, `feature: '040'`.

### Deploy (lượt 3)

- **`status.test.ts`** thêm: qua load balancer, mọi câu trả lời có đủ ba tên container trong `instances`, cả ba đã trả
  lời; `docker kill` một replica → lần đọc kế tiếp có nó `answered: false`, sau tối đa 40 giây thì mất; `docker kill -s
  TERM` một replica → không còn ở lần đọc sau khi nó dừng; cuối file dựng lại replica (`compose up -d --wait
  backoffice-api`).

### Unit web, E2E, docs (lượt 4)

- **`StatusRoute.test.ts`**: bảng theo `instances`; câu trả lời cũ (không `instances`) thành một dòng; chọn mặc định theo
  câu 9; chọn dòng khác đổi chín card và không gọi API; dòng `answered: false` có `status_no_answer`,
  `status_last_seen`, không có nút; `peers_unreachable` hiện `BoNotice`; sau Refresh giữ instance đang chọn nếu còn.
- **`StatusRoute.browser.test.ts`**: axe sáng và tối với ba dòng (ok, warn, không trả lời); Tab tới nút chọn của từng
  dòng, Enter đổi chi tiết và tiêu điểm ở lại; 768 px bảng cuộn ngang, cột Instance dính.
- **`settings-status.spec.ts`**: bảng có ít nhất một dòng, mọi dòng đã trả lời, đúng một dòng `status_coordinator`;
  có hơn một dòng thì chọn dòng khác và kiểm tiêu đề `status_details_of`, số request không đổi; axe sáng và tối.
- **`overlay.test.ts`**: 65 chuỗi `status_*` và `settings_status` ở mỗi overlay.
- Docs: `content.test.ts`, `sync-docs-api.test.ts`, `check-brand` như lượt 2.
