# Contract: API của 042 (chỉ Backoffice, D-237, D-237.1, D-237.5)

Soạn từ spec và [research.md](../research.md), chưa chạy. Directus trả 404 `ROUTE_NOT_FOUND` cho mọi route dưới đây
[Inference, parity đo]. Các endpoint khác của API không đổi.

## Cờ

`BACKOFFICE_CUSTOM_API_ENABLED` khác `true` (mặc định): mọi route dưới đây không tồn tại. Request đi tiếp tới router của
extension rồi handler 404 (R2): `/backoffice/custom-apis*` trả 404 `ROUTE_NOT_FOUND`; `/api/*` trả 404, hoặc câu trả lời
của extension endpoint tên `api` nếu có, như trước 042.

Phần còn lại của file này là khi cờ bật.

## Chung cho `/backoffice/custom-apis*` (quản lý, chỉ admin)

- Không user (public, phiên share): 401 `INVALID_CREDENTIALS`.
- Không có `admin_access`: 403 `FORBIDDEN`.
- Database không phải Postgres, MySQL, SQLite: 503 `SERVICE_UNAVAILABLE`, `reason` nêu database không được hỗ trợ
  (sau hai kiểm trên, nên người không phải admin vẫn nhận 403).
- Mọi câu trả lời: `res.locals.cache = false`, và guard bỏ lượt đọc cache (R12).
- Mọi lần ghi thành công: cache định nghĩa của mọi replica được xóa (R5).

### Endpoint (đối tượng trả ra)

```json
{
  "id": "0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21",
  "name": "Đơn hàng theo trạng thái",
  "method": "GET",
  "path": "/orders/:status",
  "status": "active",
  "params": [{ "name": "status", "in": "path", "type": "string", "array": false, "max_items": null,
               "required": true, "default": null, "min": null, "max": null, "max_length": 20 }],
  "sql": "select id, total from orders where status = :status",
  "steps": null,
  "policies": ["7c1b8e21-0d2f-4c6e-9a55-5a1d0b6f3c1e"],
  "row_limit": 100,
  "timeout": 5,
  "path_shape": "/orders/:",
  "date_created": "2026-12-19T08:00:00.000Z",
  "user_created": "…",
  "date_updated": null,
  "user_updated": null
}
```

Dạng của `params` và script trong `sql`: [data-model.md](../data-model.md); `steps` chỉ nhận `null` (đổi 2026-12-21).
Lỗi khi lưu của một câu trong script có `extensions.path: [n]` (số thứ tự của câu, đếm từ 1). `path_shape` chỉ đọc: có trong câu trả lời, body
gửi khóa này bị 400 `INVALID_PAYLOAD`.

### `GET /backoffice/custom-apis`

Danh sách. Cũng là probe của web.

- 200 `{ "data": Endpoint[] }`. Nhận `fields`, `sort`, `limit`, `offset`, `meta` như route danh sách của 035.

### `POST /backoffice/custom-apis`

Body: Endpoint không có `id` và bốn cột ngày, người. `status` mặc định `active`, `policies` mặc định `[]`, `row_limit`
100, `timeout` 5. `timeout` nhận số nguyên dương hoặc `-1` (không có timeout; chốt 2026-12-19, điểm 1 của plan).

- 200 `{ "data": Endpoint }`.
- 400: mảng lỗi `FAILED_VALIDATION` (mỗi lỗi có `field` và `type` `custom_api_*`), `RECORD_NOT_UNIQUE` cho cặp method
  và path đã có, hoặc `INVALID_PAYLOAD` cho body sai dạng. Không gì được ghi.

### `GET /backoffice/custom-apis/:pk`

- 200 `{ "data": Endpoint }`. `:pk` lạ hoặc sai dạng: 403 `FORBIDDEN` (như các route `backoffice_*` dùng `ItemsService`
  [Inference]).

### `PATCH /backoffice/custom-apis/:pk`

Body: một phần của Endpoint. Định nghĩa sau khi gộp phải qua mọi kiểm như `POST`.

- 200 `{ "data": Endpoint }`; 400 như `POST`.

### `DELETE /backoffice/custom-apis/:pk`

- 204. Sau đó path trả 404 ở mọi replica.

### `POST /backoffice/custom-apis/test` (chạy thử, chỉ câu `select` của GET)

Body:

```json
{
  "sql": "select id, total from orders where status = :status",
  "params": [{ "name": "status", "in": "query", "type": "string", "required": true }],
  "values": { "status": "paid" },
  "timeout": 5
}
```

- `sql` và `params` qua đúng các kiểm của bước lưu cho endpoint GET (FR-027); `values` qua đúng bộ kiểm tham số của
  `/api/*`. Sai: 400 như `POST` (định nghĩa) hoặc 400 nêu tên tham số (giá trị); không câu SQL nào chạy.
- Chạy trong transaction chỉ đọc, với `current_user`, `current_role` của admin đang gọi, timeout của body, tối đa 20
  dòng. Không lưu gì.
- 200 khi câu chạy xong:

  ```json
  { "data": { "rows": [{ "id": 1, "total": 120 }], "duration_ms": 12, "error": null } }
  ```

- 400 khi database báo lỗi hoặc hết timeout (chốt 2026-12-19, điểm 7 của plan); mã lỗi là `INVALID_QUERY`, mã có sẵn của API
  (chốt 2026-12-19 sau `/speckit.analyze`):

  ```json
  { "errors": [{ "message": "<thông báo của database>",
                 "extensions": { "code": "INVALID_QUERY", "database_code": "57014" } }] }
  ```

  Câu trả lời này không có thời gian chạy; `error` trong câu trả lời 200 luôn là `null`.

  Đây là chỗ duy nhất của API trả thông báo của database, và chỉ cho admin (FR-025, FR-051).
- Header `Cache-Control: no-store`.

## `/api/<path>` (gọi endpoint)

Method phục vụ: `GET`, `POST`, `PATCH`. Người gọi: bất kỳ cách đăng nhập nào của một user (cookie phiên, access token,
static token, token có tên của 037; `access_token` ở query như mọi route).

### Thứ tự trả lời

| # | Điều kiện | Câu trả lời |
|---|-----------|-------------|
| 1 | Phiên share | 401 `INVALID_CREDENTIALS` như dòng 2, trước khi tra path (chốt 2026-12-19, điểm 15 của plan) |
| 2 | Không user | 401 `INVALID_CREDENTIALS`, với mọi path và method |
| 3 | Database không hỗ trợ; method khác ba method trên; không endpoint `active` nào khớp method và path (endpoint `inactive` không tham gia so khớp) | 404 `ROUTE_NOT_FOUND` (cả với admin) |
| 4 | Không phải admin và không có access policy nào (đã lọc theo IP) nằm trong `policies` của endpoint | 403 `FORBIDDEN` |
| 4a | POST, PATCH đăng nhập bằng cookie phiên (không token ở header hay query) mà `Content-Type` không phải `application/json` (2026-12-21, sau lượt thử OWASP) | 415 `UNSUPPORTED_MEDIA_TYPE` |
| 5 | Tham số thiếu, sai kiểu, ngoài khoảng, quá dài, quá số phần tử, mảng rỗng, key không khai báo | 400 `INVALID_QUERY` (path, query) hoặc `INVALID_PAYLOAD` (body); `reason` nêu tên tham số |
| 6 | Chạy | bên dưới |

Không câu SQL nào chạy trước bước 6. Rate limiter của API chạy trước cả bảng này (429). Middleware query chung của API
cũng chạy trước và trả 400 cho query sai dạng: `filter` không phải JSON, `meta` lạ, `alias` không phải object (đo M-15). Hai câu trả lời đó
giống nhau cho mọi path, nên không cho biết path nào tồn tại.

### So khớp path

Bỏ `/` cuối; phân biệt hoa thường; đoạn chữ thắng đoạn `:name` ở đoạn khác nhau đầu tiên từ trái; endpoint `inactive`
không tham gia so khớp: request rơi xuống endpoint `active` khác khớp path, không có thì 404 (chốt 2026-12-19 sau
`/speckit.analyze`, FR-008).

### Tham số

- `path`: đoạn `:name`, đã giải mã URL.
- `query`: key của query string. Mảng: key lặp lại (`?ids=1&ids=2`) hoặc `ids[]=1`; một giá trị là mảng một phần tử.
  `access_token` không tính là key không khai báo và không vào câu SQL.
- `body` (POST, PATCH): object JSON; key là tên tham số. Body không phải object: 400.
- `date`: chuỗi ISO 8601, ngày hoặc ngày giờ (chốt 2026-12-19, điểm 3 của plan).

### `GET`

- 200 `{ "data": [ …dòng… ] }`, tối đa `row_limit` dòng (hạ theo `QUERY_LIMIT_MAX` khi biến đó được đặt).
- Chạy trong transaction chỉ đọc; lệnh ghi bị database từ chối và người gọi nhận 500 bên dưới.

### `POST`, `PATCH`

Các câu của script (cột `sql`, đổi 2026-12-21) chạy theo thứ tự trong một transaction; máy chủ không giới hạn số dòng
bị ảnh hưởng.

- 200 `{ "data": [ …dòng của câu cuối… ] }` khi câu cuối trả dòng (cắt theo `row_limit`); `{ "data": [] }` khi câu
  cuối là `select` không có dòng; `{ "data": { "affected": 3 } }` khi câu cuối là `insert` hoặc `update` không trả
  dòng.
- 400 `CUSTOM_API_STEP_MISSING_COLUMN` (D-237.5) khi một câu dùng `:name` mà không câu trước nào trả cột đó, mọi câu
  đã rollback:

  ```json
  { "errors": [{ "message": "Statement 3 uses :found_id, which no earlier statement returned.",
                 "extensions": { "code": "CUSTOM_API_STEP_MISSING_COLUMN", "statement": 3, "name": "found_id" } }] }
  ```

  `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW` bỏ từ 2026-12-21.
- 400 `RECORD_NOT_UNIQUE`, `INVALID_FOREIGN_KEY`: mã và status như các route khác; không kèm tên collection,
  field, value (chốt 2026-12-19, điểm 5 của plan).
- Sau commit: response cache dùng chung được xóa khi `CACHE_AUTO_PURGE` bật; rollback không xóa.
- Mỗi lần gọi: đúng một dòng log `info` (R13); không activity, không revision.

### Lỗi database khác và hết timeout (cả ba method)

```json
{ "errors": [{ "message": "An unexpected error occurred.",
               "extensions": { "code": "INTERNAL_SERVER_ERROR", "database_code": "57014" } }] }
```

500. `database_code` là mã lỗi đã lọc (chữ, số, gạch dưới, tối đa 40 ký tự; không có thì `ERROR`; hết timeout:
`TIMEOUT`). Không câu trả lời nào của `/api/*` có thông báo của database, tên bảng, tên cột hay câu SQL, kể cả khi người
gọi là admin. Thông báo đầy đủ nằm trong log của máy chủ.

### `HEAD`, `OPTIONS`

Đo ở M-14. `HEAD` chạy endpoint `GET` cùng path như Express làm cho mọi route `GET` khác (200, không body; các mã lỗi như
`GET`). `OPTIONS` đi qua bảng thứ tự trả lời như mọi method khác: không user → 401, có user → 404 (không có endpoint
`OPTIONS`); route `/backoffice/*` cũng trả 404 cho `OPTIONS`. Preflight khi `CORS_ENABLED` bật do middleware CORS trả
lời trước controller [Inference, chưa đo].

## Không đổi

`/items`, `/policies` (trừ việc xóa policy gỡ id, R11), `/server/specs/oas`, GraphQL, `/extensions`: dạng câu trả lời
không đổi.
