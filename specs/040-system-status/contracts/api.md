# Contract: API của 040

Một route mới, chỉ ở Backoffice (D-224; tiền tố `/backoffice/`, D-189.6). Directus trả 404 `ROUTE_NOT_FOUND`. Không route
nào khác đổi: `/server/health`, `/server/info`, `/server/ping` giữ đường dẫn, quyền và dạng câu trả lời (FR-027).

## `GET /backoffice/status`

Trạng thái của instance đã trả lời. Không tham số. Web gọi khi admin mở trang System Status và khi bấm Refresh; không
dùng làm lần gọi nhận biết (FR-029).

| Người gọi | Trả lời |
|-----------|---------|
| Admin (`admin_access`), bằng phiên, static token hoặc API token có tên | 200 `{ "data": SystemStatus }` |
| Đã đăng nhập, không phải admin | 403 `FORBIDDEN` |
| Chưa đăng nhập, phiên share | 401 `INVALID_CREDENTIALS` |

- Như `backoffice-sync.controller.ts:53`–`:60` (spec điểm 12). Không dữ liệu nào trong câu trả lời 401, 403.
- `res.locals.cache = false`: không đọc và không ghi cache câu trả lời dùng chung (FR-022); `respond` khi đó đặt
  `Cache-Control: no-cache` và `Vary: Origin, Cache-Control` (`middleware/respond.ts:78`–`:79`), như các route
  `/backoffice/` khác.
- Không ghi activity, revision; không bảng, khóa Redis hay lock mới; không gửi tin nào lên bus (FR-023). (Bổ sung D-224.2:
  thêm mục danh sách instance và hai kênh bus, mục "Bổ sung D-224.2" bên dưới.)
- Kiểm quyền chạy trước mọi thứ: người gọi bị từ chối không làm chạy phép thử nào (không file thử, không khóa cache).
- Log (FR-019a): mỗi section `error` ghi một dòng mức `warn`, chuỗi cố định gồm tên section và mã đã lọc (ví dụ
  `[status] storage in ERROR state: ECONNREFUSED`); không đối tượng lỗi, không `message`, không `stack`. Section `warn`
  và `ok` không ghi. Log của `/server/health` không đổi.
- Public policy có `admin_access` không mở route: không có user thì 401 trước khi xét `admin`.
- `/server/specs/oas`, `/server/specs/graphql` và schema GraphQL không đổi: không field GraphQL nào cho trạng thái.
- Replica chạy bản trước 040 trả 404 `ROUTE_NOT_FOUND` cho route này; web hiện lỗi tải kèm nút thử lại.
- Luôn 200 khi người gọi là admin và request tới được controller, kể cả khi section nào đó lỗi: lỗi nằm trong
  `sections.<tên>.status` và `status` tổng. Mã HTTP không phản ánh sức khỏe (máy giám sát dùng `/server/health`).
- Thời gian trả lời không quá giới hạn của một section (5 giây) cộng phần xử lý: chín section chạy cùng lúc (FR-025).

### `SystemStatus`

Dạng đầy đủ và luật mức độ ở [data-model.md](../data-model.md). Ví dụ trên một hệ thống khỏe (Postgres, Redis, một
storage location, hai flow):

```json
{
  "data": {
    "status": "ok",
    "instance": "backoffice-api-7c9d8f5b6-x2k4q",
    "sections": {
      "app": { "status": "ok", "version": "1.38.0", "node": "22.21.0", "uptime": 86400 },
      "database": {
        "status": "ok",
        "vendor": "postgres",
        "version": "16.4",
        "response": { "status": "ok", "ms": 1.204 },
        "connections": { "used": 1, "free": 4 }
      },
      "migrations": { "status": "ok", "applied": 9, "total": 9, "missing": [], "unknown": [] },
      "indexes": { "status": "ok", "creating": 0, "failed": 0, "items": [] },
      "cache": { "status": "ok", "enabled": true, "store": "redis", "ttl": "5m", "write": { "status": "ok", "ms": 0.911 } },
      "redis": { "status": "ok", "configured": true, "ping": { "status": "ok", "ms": 0.402 }, "memory_bytes": 5242880 },
      "storage": { "status": "ok", "locations": [{ "name": "local", "status": "ok", "ms": 2.317 }] },
      "extensions": { "status": "ok", "installed": 3, "enabled": 2, "missing": [], "missing_total": 0 },
      "flows": { "status": "ok", "active": 2, "loaded": 2, "by_trigger": { "event": 1, "schedule": 1 } }
    }
  }
}
```

Các số trong ví dụ là minh họa, không phải kết quả đo.

Ví dụ section không ổn:

```json
"migrations": { "status": "warn", "applied": 9, "total": 9, "missing": [], "unknown": ["20270115A"] }
"indexes": { "status": "warn", "creating": 1, "failed": 1,
  "items": [{ "collection": "orders", "name": "orders_code_unique" }] }
"storage": { "status": "error", "locations": [
  { "name": "local", "status": "ok", "ms": 2.1 },
  { "name": "s3", "status": "error", "ms": 1203.5, "error": "ECONNREFUSED" }] }
"redis": { "status": "error", "error": "TIMEOUT" }
```

### Luật của câu trả lời

- `error` (ở section hoặc ở một phép thử) chỉ là `TIMEOUT`, `ERROR`, hoặc `code` của lỗi khi khớp
  `^[A-Za-z0-9_]{1,40}$`. Không `message`, không `stack` (FR-019; đo ở research R3).
- `indexes.items[]` chỉ có `collection` và `name`. Thông báo lỗi đã lưu ở `backoffice_indexes.error` là `message` gốc
  của driver (`services/backoffice-indexes/jobs.ts:97`–`:101`), nên không có trong câu trả lời (FR-010, chủ dự án
  2026-12-06); admin xem nó ở Settings > Data Model như 030.
- `indexes.items` và `extensions.missing` có tối đa 20 phần tử; tổng thật ở `indexes.failed` và
  `extensions.missing_total`.
- `migrations` chỉ nói về migration riêng của Backoffice (FR-009).
- Không khóa nào chứa chuỗi `directus`; không phiên bản tương thích (FR-006a).
- Không giá trị bí mật, host, cổng, user, tên database, chuỗi kết nối, bucket, endpoint, đường dẫn tuyệt đối (FR-018).
- `cache.store` và `cache.ttl` là giá trị cấu hình `CACHE_STORE`, `CACHE_TTL`; `storage.locations[].name` là tên trong
  `STORAGE_LOCATIONS`.

## Code port bị sửa

| File | Sửa | Hành vi của route có sẵn |
|------|-----|--------------------------|
| `apps/api/src/services/server.service.ts` | `testDatabase`, `testCache`, `testStorage` ra mức module và `export` (research R4, điểm duyệt 1) | `/server/health` không đổi; test có sẵn canh |
| `apps/api/src/flows.ts` | thêm `loadedCount()` chỉ đọc (research R10) | không đổi |

Không sửa: extension manager, `validate-migrations.ts`, `cache.ts`, `redis/*`.

## Tài liệu API (033)

Một operation mới trong `apps/web/src/docs/api/supplement/backoffice.yaml` (nhóm route chỉ có ở Backoffice): mô tả, ai
được gọi (chỉ admin), dạng `SystemStatus`; bản dịch trong `supplement/en.json`; chạy `sync-docs-api.mjs` trong cùng
commit với route. Chữ trong mô tả không nhắc Directus (luật thương hiệu của 033).

## Bổ sung D-224.2: gom mọi instance (research R16–R19)

Không route mới; `GET /backoffice/status` giữ quyền, cache và log như trên. Thời gian trả lời tối đa `PEER_WAIT_MS`
(6 giây) cộng phần xử lý; xong sớm khi mọi instance của danh sách đã trả lời (SC-016).

### Câu trả lời

Ba khóa cũ giữ nguyên ý nghĩa, trừ `status` (giờ là của cả cụm); thêm `instances` và `peers_unreachable`:

```json
{
  "data": {
    "status": "error",
    "instance": "backoffice-api-7c9d8f5b6-x2k4q",
    "sections": { "app": { "status": "ok", "...": "chín section của instance điều phối, như lượt 1" } },
    "peers_unreachable": false,
    "instances": [
      {
        "id": "5f0c2a9e4b7d1c3e8a6f0b2d4c6e8a1f",
        "name": "backoffice-api-7c9d8f5b6-x2k4q",
        "version": "1.38.0",
        "coordinator": true,
        "answered": true,
        "status": "ok",
        "sections": { "...": "chín section" }
      },
      {
        "id": "9a1b3c5d7e9f0a2b4c6d8e0f1a3b5c7d",
        "name": "backoffice-api-7c9d8f5b6-m8n2p",
        "version": "1.38.0",
        "coordinator": false,
        "answered": false,
        "status": "error",
        "last_seen_ms": 12400
      }
    ]
  }
}
```

Các số và mã trong ví dụ là minh họa.

- `status` = mức nặng nhất của mọi phần tử `instances[].status`, và `error` khi `peers_unreachable` (FR-038, FR-039).
- `instances` xếp theo `name` rồi `id`; luôn có đúng một phần tử `coordinator: true`, phần tử đó luôn `answered: true`.
- `instances[].sections` có dạng và luật như `sections` của lượt 1 (lọc lỗi, giới hạn danh sách, không bí mật).
- `answered: false` chỉ có `id`, `name`, `version`, `coordinator`, `answered`, `status`, `last_seen_ms`.
- Không có Redis: `instances` có một phần tử, `peers_unreachable: false`.
- Replica chưa có bổ sung trả câu trả lời không có `instances`; web dựng một phần tử từ `instance` và `sections` (R18).

### Redis và bus (không route; Directus không đọc, không ghi, không trả lời)

| Tên | Loại | Ai ghi | Nội dung |
|-----|------|--------|----------|
| `backoffice:status:<bus>:instance:<id>` | string, `PX 30000` | instance `<id>`, mỗi 10 giây | `{ "name", "version" }` |
| `backoffice:status:<bus>:instances` | set | mỗi instance (`SADD`); instance điều phối `SREM` mục hết hạn | các `<id>` |
| kênh `backoffice-status:ask` | bus | instance điều phối | `{ "id", "origin" }` |
| kênh `backoffice-status:answer` | bus | instance được hỏi | `{ "id", "from", "name", "version", "data" }` |

- `<bus>` = `REDIS_BUS_NAMESPACE` (mặc định `directus:bus`); `<id>` = `processId()`.
- `data` là đúng giá trị `readStatus` của instance đó (`status`, `instance`, `sections`), đã lọc như câu trả lời HTTP.
- Không lock, không bảng, không cột. Dừng êm xóa khóa và `SREM`; chết đột ngột thì khóa hết hạn sau 30 giây.

### Code bị sửa thêm

| File | Sửa |
|------|-----|
| `apps/api/src/status/registry.ts` (mới) | ghi, đọc, xóa mục của danh sách (R16) |
| `apps/api/src/status/peers.ts` (mới) | đăng ký hai kênh, trả lời câu hỏi, gom câu trả lời; `readClusterStatus` (R17, R18; ở đây, không ở `status.ts`: `peers.ts` đã import `status.ts`) |
| `apps/api/src/status/status.ts` | `accountability` nhận `null`; export `worst` |
| `apps/api/src/controllers/backoffice-status.controller.ts` | gọi `readClusterStatus` |
| `apps/api/src/app.ts` | `startSchedules()` gọi `startStatusPeers()` (R19) |

Không sửa file port nào trong bổ sung này.

### Tài liệu API (033)

Operation `GET /backoffice/status` trong `supplement/backoffice.yaml` và `en.json`: thêm `instances`,
`peers_unreachable`, đổi mô tả `status` (cả cụm); chạy `sync-docs-api.mjs` trong cùng commit.
