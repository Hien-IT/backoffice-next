# Contract: web của 040

Đã đọc 2026-12-06: `design-system/docs/component-specs.md` (Badge `:181`, Card `:293`, Environment sync page Q-49
`:2091`), `docs/layout-patterns.md` §5 (content area, page header) và §12 (Settings sub-menu), các đề mục của
`qa/handoff-checklist.md`. [Unverified: chưa đọc lại `design-system/README.md` ở lần này; lượt web đọc trước khi code.]
Không component mới, không cặp màu mới, không dependency mới.

## Nhận biết API (FR-029, clarify câu 1)

- `useEnvironmentSync()` (`composables/use-environment-sync.ts`): `available` là `true` khi `GET /backoffice/sync` trả
  lời được, tức API là Backoffice và người xem là admin. Không request nhận biết mới.
- `SettingsNavigation.vue`: dòng System Status hiện khi `available`; ẩn cùng dòng Environment Sync.
- `GET /backoffice/status` chỉ được gọi từ `StatusRoute.vue`.

## Route

- `settings-status`, `path: 'status'`, trong `modules/settings.ts` cạnh `settings-sync`; component lazy
  `modules/settings/routes/status/StatusRoute.vue`.
- Probe của 032 trả `false` (API là Directus): trang hiện `ContentNotFound module="settings"` như `SyncRoute.vue:94`,
  không gọi API. Người không phải admin không có module Settings nên gặp trang not-found của app.

## Hành vi của trang

- Khi mount (sau `ready` của probe) và mỗi lần bấm Refresh: một `GET /backoffice/status`. Bắt đầu tải thì bỏ dữ liệu
  đang hiện; xong thì ghi thời điểm đọc theo đồng hồ trình duyệt. Không timer, không tự đọc lại.
- Lần gọi thất bại (mạng, 5xx, 404 của một replica bản trước 040, 401, 403): `BoNotice type="danger"` (đã là
  `role="alert"`, `BoNotice.vue:55`) với `translateAPIError` và nút thử lại; không hiện dữ liệu của lần trước.
- Section có `error`: card đó hiện nhãn Lỗi và một dòng chữ theo mã (`TIMEOUT` → `status_error_timeout`, mã khác →
  `status_error_code` với `{code}`); các card khác hiện bình thường. Trường riêng vắng mặt thì dòng tương ứng không vẽ.
- Số liệu: thời gian phép thử làm tròn 1 ms kèm đơn vị; `uptime` theo ngày/giờ/phút của ngôn ngữ đang dùng;
  `memory_bytes` theo `utils/format-filesize.ts` có sẵn; `null` thì không vẽ dòng ("để trống" ở FR-012 và Edge Cases
  của spec nghĩa là không có dòng đó, không phải một dòng có giá trị rỗng).
- Hàng phép thử (thời gian trả lời của Database, phép thử ghi của Cache, ping của Redis, từng storage location): giá
  trị gồm chữ của mức (`status_ok`, `status_warn`, `status_error`) rồi thời gian; mức warn thêm `status_slow`; mức error
  thay thời gian bằng chữ theo mã. Mức của một hàng không chỉ thể hiện bằng màu.
- Mọi tên lấy từ câu trả lời (instance, extension, collection, index, location) vẽ bằng nội
  suy chữ của Vue, không `v-html`, có `break-words`.
- Trang không có liên kết sang trang hướng dẫn; "nên làm gì" với từng mức nằm ở tài liệu trong app (FR-034).
- Index lỗi: mỗi dòng là `collection` và `name`; dưới danh sách là chữ `status_indexes_see_data_model` (chỉ chữ, không
  liên kết). Thông báo lỗi của index không có trên trang (FR-010).
- Danh sách tên (migration thiếu, migration không biết, extension thiếu file, index lỗi): vẽ nguyên văn, chữ
  `font-mono`; khi tổng lớn hơn số phần tử nhận được thì thêm dòng `status_more` với số còn lại.

## Recipe Q-58: trang System Status (design owner duyệt 2026-12-06, bảy câu theo đề xuất, Nguyên tắc XII)

Chưa có recipe cho một trang "bảng tình trạng" chỉ đọc. Đề xuất dưới đây ghép từ recipe có sẵn (Card, Badge, Q-49);
lượt web chép recipe này vào `design-system/docs/component-specs.md` trước khi code.

- **Dòng menu**: `settings_status`, icon `monitor_heart`, `menu-dropdown-item` như các dòng khác của §12.
- **Page header**: tiêu đề `settings_status`; hành động: `BoButton variant="secondary" icon="refresh"` `refresh`, có
  `loading` và `disabled` trong lúc tải.
- **Thân trang**: `max-w-6xl` (như Q-49), từ trên xuống:
  1. Hàng tổng `flex flex-wrap items-center gap-3`: nhãn tổng (Badge recipe, cỡ `md`, có icon), rồi
     `text-sm text-gray-500 dark:text-gray-400`: `status_instance_note` với `{instance}` và `status_read_at` với
     `{date}`. Trước nhãn tổng có chữ `status_overall`, để nhãn tổng và nhãn của một section đọc ra khác nhau. Hàng
     này nằm trong một vùng `role="status"` luôn có trong DOM: trong lúc tải vùng chỉ chứa chữ `loading` (có sẵn,
     `sr-only`), tải xong chứa hàng tổng. Vùng không bị gỡ rồi gắn lại, để trình đọc màn hình đọc ra lần đọc mới.
  2. Lưới `grid gap-4 md:gap-6 xl:grid-cols-2`, chín Card theo thứ tự của FR-002.
- **Card của một section** (Card recipe `:293`): `section` có `aria-labelledby` trỏ tới tiêu đề. Header
  `flex items-center justify-between px-6 py-5`: tiêu đề `h2` `text-base font-medium text-gray-800 dark:text-white/90`,
  cuối hàng là nhãn trạng thái. Body `border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800`: một `dl` các hàng
  `flex justify-between gap-4 text-sm` (`dt` `text-gray-500 dark:text-gray-400`, `dd`
  `text-gray-800 dark:text-white/90 text-end`); danh sách tên là `ul` dưới `dl`; dòng lỗi
  `text-sm text-error-700 dark:text-error-400`.
- **Nhãn trạng thái** (Badge recipe `:181`, kiểu Light, luôn có chữ và icon, màu không phải tín hiệu duy nhất; icon
  `aria-hidden`, tên truy cập là chữ của mức):

  | Mức | Màu | Icon | Chữ |
  |-----|-----|------|-----|
  | ok | success | `check_circle` | `status_ok` |
  | warn | warning | `warning` | `status_warn` |
  | error | error | `error` | `status_error` |

- **Đang tải**: chín Card với tiêu đề thật và ba hàng skeleton trong body (mẫu `animate-pulse rounded bg-gray-200 dark:bg-gray-800` của layout-patterns §8, §12), hàng tổng không vẽ
  (vùng `role="status"` vẫn còn); vùng lưới có `aria-busy="true"`.
- **Tiêu điểm**: nút Refresh là `disabled` trong lúc tải (`BoButton.vue:58`–`:66`). Tải xong, tiêu điểm PHẢI ở nút
  Refresh nếu người dùng vừa bấm nó [Inference: trình duyệt có thể bỏ tiêu điểm khỏi nút bị `disabled`; test browser
  xác nhận]. Thứ tự Tab: nút Refresh, rồi nội dung (trang không có phần tử tương tác nào khác ngoài nút thử lại).
- **Sáng và tối**: chỉ các cặp màu đã có trong bảng contrast của `migration-guide.md` (Card, Badge Light, gray-500 trên
  nền card; dòng lỗi `error-700` trên `white` 6.57:1 `:135`, `error-400` trên `gray-900` 6.37:1 `:156`).
- **768 px**: lưới một cột; hàng `dl` xuống dòng khi giá trị dài.

**Câu hỏi của Q-58** (đề xuất đứng trước):

1. Vị trí dòng menu: cuối nhóm đầu, sau Environment Sync (đề xuất: cùng điều kiện hiện), hay một nhóm riêng ở cuối?
2. Bố cục chín section: lưới hai cột từ `xl` (đề xuất), hay một cột?
3. Đang tải: skeleton trong từng card (đề xuất), hay một `BoProgressCircular` giữa trang?
4. Nhãn trạng thái: Badge Light có icon (đề xuất), hay `BoChip` như cột trạng thái của Q-49?
5. Icon của dòng menu: `monitor_heart` (đề xuất) hay icon khác trong Material Symbols?
6. Hàng tổng: có chữ `status_overall` đứng trước nhãn tổng (đề xuất), hay chỉ nhãn? (checklist ux CHK008)
7. Phép thử chậm quá ngưỡng: chữ `status_slow` cạnh thời gian (đề xuất), hay chỉ nhãn cảnh báo và thời gian?
   (checklist ux CHK011)

## Chuỗi overlay (en-US / vi-VN, đề xuất; không chuỗi nào có chữ Directus, SC-013)

| Key | en-US | vi-VN |
|-----|-------|-------|
| `settings_status` | System Status | Trạng thái hệ thống |
| `status_ok` | OK | Ổn |
| `status_warn` | Warning | Cảnh báo |
| `status_error` | Error | Lỗi |
| `status_overall` | Overall status | Trạng thái chung |
| `status_slow` | Slower than the threshold | Chậm hơn ngưỡng |
| `status_instance_note` | Figures of the instance {instance} only. | Số liệu chỉ của instance {instance}. |
| `status_read_at` | Read at {date} | Đọc lúc {date} |
| `status_load_failed` | The status could not be loaded. | Không tải được trạng thái. |
| `status_error_timeout` | No answer within the time limit. | Không trả lời trong thời gian cho phép. |
| `status_error_code` | Check failed ({code}). | Phép kiểm thất bại ({code}). |
| `status_more` | and {count} more | và {count} mục nữa |
| `status_app` | Application | Ứng dụng |
| `status_app_version` | Backoffice version | Phiên bản Backoffice |
| `status_app_node` | Node.js version | Phiên bản Node.js |
| `status_app_uptime` | Uptime | Thời gian đã chạy |
| `status_app_instance` | Instance | Instance |
| `status_database` | Database | Database |
| `status_database_vendor` | Type | Loại |
| `status_database_version` | Version | Phiên bản |
| `status_database_response` | Response time | Thời gian trả lời |
| `status_database_used` | Connections in use | Kết nối đang dùng |
| `status_database_free` | Connections free | Kết nối còn trống |
| `status_migrations` | Migrations | Migration |
| `status_migrations_applied` | Applied | Đã chạy |
| `status_migrations_count` | {applied} of {total} | {applied} trên {total} |
| `status_migrations_missing` | Not run yet | Chưa chạy |
| `status_migrations_unknown` | In the database, unknown to this version | Có trong database, bản này không biết |
| `status_indexes` | Indexes | Index |
| `status_indexes_creating` | Being created | Đang tạo |
| `status_indexes_failed` | Failed | Lỗi |
| `status_indexes_none` | No index is being created or has failed. | Không có index nào đang tạo hoặc lỗi. |
| `status_indexes_see_data_model` | See the error of each index in Settings > Data Model, on the page of its collection. | Xem lỗi của từng index ở Settings > Data Model, trong trang của collection. |
| `status_cache` | Cache | Cache |
| `status_cache_enabled` | Enabled | Bật |
| `status_cache_disabled` | Disabled | Tắt |
| `status_cache_store` | Store | Store |
| `status_cache_ttl` | TTL | TTL |
| `status_write_test` | Write test | Phép thử ghi |
| `status_redis` | Redis | Redis |
| `status_redis_configured` | Configured | Có cấu hình |
| `status_redis_not_configured` | Not configured: one instance only | Không cấu hình: chạy một instance |
| `status_redis_ping` | Ping | Ping |
| `status_redis_memory` | Memory in use | Bộ nhớ đang dùng |
| `status_redis_memory_note` | Of the whole Redis server, not only this application. | Của cả máy chủ Redis, không riêng ứng dụng này. |
| `status_storage` | Storage | Storage |
| `status_extensions` | Extensions | Extensions |
| `status_extensions_installed` | Installed | Đã cài |
| `status_extensions_enabled` | Enabled | Đang bật |
| `status_extensions_missing` | Files missing | Thiếu file |
| `status_flows` | Flows | Flows |
| `status_flows_active` | Active | Đang active |
| `status_flows_loaded` | Loaded by this instance | Instance này đang nạp |
| `status_flows_mismatch` | This instance has not loaded the same flows as the database. Refresh in a moment. | Instance này chưa nạp đúng các flow trong database. Bấm Làm mới sau giây lát. |

Tên trigger của flow dùng chuỗi có sẵn của trình soạn flow (017). Sửa khi code lượt 2 (2026-12-06): bản dịch sinh
từ Directus không có `refresh`, `retry` ở vi-VN (chỉ `deployment.provider.runs.refresh`, `ai.retry`, chỉ tiếng Anh), nên
nút Refresh dùng chuỗi mới `status_refresh` (Refresh / Làm mới) và nút thử lại dùng `sessions_retry` có sẵn (036);
tổng 55 chuỗi. Câu vi của `status_flows_mismatch` theo tên nút: "Bấm Làm mới sau giây lát."

| Key | en-US | vi-VN |
|-----|-------|-------|
| `status_refresh` | Refresh | Làm mới |

## Tài liệu trong app (033)

- `content/guides/system-status.md` và `content/en/guides/system-status.md`: từng phần nghĩa là gì; mỗi mức nghĩa là gì
  và nên làm gì; số liệu là của một instance; trang không hiện bí mật; "phép thử ghi" ghi một file thử vào từng storage
  location.
- `nav.ts`: mục `system-status` ở hai ngôn ngữ, trong nhóm tính năng riêng cạnh `environment-sync`.
- Một ảnh mỗi ngôn ngữ bằng `docs:shots` (`DOCS_LANG=en` cho bản tiếng Anh).

## Không đổi

- Trang Environment Sync, các trang Settings khác, `use-environment-sync.ts`.
- Không auto refresh, không nút hành động nào khác Refresh và thử lại.
