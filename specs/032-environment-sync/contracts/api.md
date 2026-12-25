# Contract: API REST (D-214)

Bốn route mới dưới `/backoffice/sync` (tiền tố D-189.6); Directus 11.17.4 trả 404 `ROUTE_NOT_FOUND` (D-214, `doc`).
Chỉ REST: không GraphQL, không có trong `/server/specs/oas`, `/server/info` không đổi. Mọi route: chỉ admin
(`accountability.admin === true`; không token 401 `INVALID_CREDENTIALS`, không admin 403 `FORBIDDEN`), đặt
`res.locals.cache = false`, đi qua rate limiter, CORS và cookie session như các route `/backoffice/` khác. Kiểu ở
[data-model.md](../data-model.md). Lỗi chỉ dùng mã có sẵn.

## `GET /backoffice/sync`

| | |
|-|-|
| Response 200 | `{ "data": SyncInfo }` |
| Mục đích | probe của web (mục menu hiện khi 200); đích gọi ở nguồn để kiểm phiên bản (FR-005) |

## `GET /backoffice/sync/state?groups=schema,flows`

| | |
|-|-|
| Query | `groups`: danh sách `GroupKey` cách nhau dấu phẩy; bỏ trống = cả mười nhóm; giá trị lạ → 400 `INVALID_QUERY` |
| Response 200 | `{ "data": { "info": SyncInfo, "state": SyncState } }` |
| Ghi chú | đọc với accountability của người gọi; field có special `encrypt`, `conceal`, `hash` không có trong `state` (R9); không ghi gì |

## `POST /backoffice/sync/diff`

| | |
|-|-|
| Request | `{ "url": string, "token": string, "groups"?: GroupKey[] }` |
| Response 200 | `{ "data": { "hash": string, "source": SyncInfo, "groups": GroupKey[], "rows": SyncRow[] } }`; dòng `same` không mang `changes`, `source`, `target` |
| Tác dụng phụ | không; không ghi DB, log, activity (FR-015) |

Trình tự: kiểm body → chuẩn hóa URL → `GET <url>/backoffice/sync` ở nguồn → so `SyncInfo` với của đích →
`GET <url>/backoffice/sync/state` → kiểm hình dạng → `readState()` ở đích → tính dòng, phụ thuộc, `impact`, `hash`.

## `POST /backoffice/sync/apply`

| | |
|-|-|
| Request | `{ "url": string, "token": string, "hash": string, "groups": GroupKey[], "selected": string[] }` (`selected` là `SyncRow.id`) |
| Response 200 | `{ "data": SyncResult }` |
| Tác dụng phụ | các dòng được chọn được tạo, sửa, xóa ở đích trong một transaction; activity và revision của từng dòng dưới tên người gọi (FR-028); sau commit: cache, reload flow, reload extension, job index |

Trình tự (sửa khi checklist 2026-11-14, CHK032): kiểm body → chuẩn hóa URL → `GET <url>/backoffice/sync` và so
`SyncInfo` → **giữ khóa** → đọc lại state hai bên → tính dòng và `hash` → so `hash` → kiểm `selected` (tồn tại,
`selectable`, đủ `depends`, đủ `cascade`) → transaction (thứ tự ở data-model) → commit → nhả khóa → việc sau commit →
kết quả. Lỗi ở việc sau commit không đổi status 200; `SyncResult.warnings` nêu bước lỗi (FR-025).

## Lỗi của `diff` và `apply`

| Status, mã | Khi | `reason` (tiếng Anh, không chứa URL hay token) |
|---|---|---|
| 400 `INVALID_PAYLOAD` | body sai | thông điệp của Joi |
| 400 `INVALID_PAYLOAD` | URL không phải http/https, có user/password | `"url" must be an http or https URL without credentials` |
| 400 `INVALID_PAYLOAD` | địa chỉ nằm trong `IMPORT_IP_DENY_LIST` | `The source address is not allowed` |
| 400 `INVALID_PAYLOAD` | nguồn trả 401 | `The source rejected the token` |
| 400 `INVALID_PAYLOAD` | nguồn trả 403 | `The source token does not belong to an admin` |
| 400 `INVALID_PAYLOAD` | nguồn trả 404 ở `/backoffice/sync` (Directus, Backoffice cũ) | `The source does not support environment sync` |
| 400 `INVALID_PAYLOAD` | lệch phiên bản hoặc migration | `Version mismatch: source Backoffice <a>, target <b>` hoặc `Migration mismatch: <n> differ` (kèm `extensions.source`, `extensions.target` là `SyncInfo` rút gọn) |
| 400 `INVALID_PAYLOAD` | nhóm `schema` khi hai bên khác vendor | `Data model cannot be compared between <a> and <b>` (chỉ khi `groups` có `schema`; clarify 5) |
| 400 `INVALID_PAYLOAD` | `hash` không khớp (apply) | `The comparison is out of date, compare again` |
| 400 `INVALID_PAYLOAD` | dòng lạ, không tick được, thiếu phụ thuộc, thiếu dòng xóa kèm (apply) | `Unknown row "<id>"`; `Row "<id>" cannot be applied: <reason>`; `Row "<id>" needs "<id phụ thuộc>"`; `Deleting "<id>" also deletes "<id xóa kèm>"` |
| 400 `INVALID_PAYLOAD` | người gọi mất quyền admin sau khi ghi (apply) | `This change would remove your own admin access` |
| lỗi của service | một dòng lỗi khi ghi (apply) | lỗi gốc của service (ví dụ `RECORD_NOT_UNIQUE`, lỗi kiểm admin cuối), thêm `extensions.row = <SyncRow.id>` |
| 503 `SERVICE_UNAVAILABLE` (`service: 'sync'`) | nguồn không tới được, quá 30 giây, trả 3xx, trả sai hình dạng, quá 100 MB | `The source could not be reached`; `The source timed out`; `The source redirected the request`; `The source returned an unexpected response` |
| 503 `SERVICE_UNAVAILABLE` (`service: 'sync'`) | một lượt áp dụng khác đang chạy | `Another sync is being applied` |

Token sai ở nguồn không bao giờ là 401 ở đích (R11). Sau mọi lỗi ở `apply` trước commit, đích không đổi (FR-025).

## Route có sẵn

Không route nào đổi. `GET /schema/snapshot`, `POST /schema/diff`, `POST /schema/apply` và CLI `schema` giữ nguyên.

## Log

Không dòng log mới chứa URL, token hay nội dung cấu hình. Một dòng `info` sau mỗi lượt áp dụng thành công:
`Environment sync applied: <n> created, <n> updated, <n> deleted` (không tên nguồn).

## Bổ sung 2026-12-02: nguồn là file xuất (D-214.2)

`diff` và `apply` nhận đúng một trong hai nguồn (Joi `xor('url', 'file')`, `and('url', 'token')`):

| Request | `diff` | `apply` |
|---|---|---|
| nguồn gọi qua URL (như trên) | `{ url, token, groups? }` | `{ url, token, hash, groups, selected }` |
| nguồn là file | `{ file, groups? }` | `{ file, hash, groups, selected }` |

- `file` là câu trả lời của `GET /backoffice/sync/state` ở nguồn, nguyên dạng: `{ "data": { "info": SyncInfo, "state":
  SyncState } }` (trang lưu bằng nút "Xuất môi trường này"; `curl` cho cùng file).
- `Content-Type: application/vnd.backoffice.sync+json`: bộ đọc JSON chung bỏ qua kiểu này; controller đọc thân sau bước
  kiểm admin, giới hạn 100 MB (`SOURCE_MAX_BYTES`). Người không phải admin nhận 401/403 trước khi thân được đọc. Thân
  `application/json` (tới `MAX_PAYLOAD_SIZE`) cũng nhận `file`.
- Trình tự với file: kiểm body → kiểm hình dạng file → so `SyncInfo` trong file với của đích → kiểm mọi nhóm được hỏi có
  trong file → lọc bảng và cột lạ → như cũ (`readState()` ở đích, dòng, `hash`; `apply`: khóa, so `hash`, transaction).
  Không có lời gọi ra ngoài.

| Status, mã | Khi | `reason` |
|---|---|---|
| 400 `INVALID_PAYLOAD` | có cả `url` và `file`, thiếu cả hai, `url` thiếu `token` | thông điệp của Joi |
| 400 `INVALID_PAYLOAD` | `file` không phải `{ data: { info, state } }` đúng hình dạng, hoặc snapshot trong file không hợp lệ | `The file is not an environment export` |
| 400 `INVALID_PAYLOAD` | nhóm được hỏi không có trong `file` | `The file has no "<group>" group` |
| 400 `INVALID_PAYLOAD` | thân lớn hơn 100 MB hoặc không phải JSON | thông điệp của body-parser |

Lệch phiên bản, migration, vendor: cùng `reason` như nguồn gọi qua URL.

## Bổ sung 2026-12-25 (duyệt 2026-12-25; ba lượt xong): chọn collection của nhóm Data model (D-214.3)

Spec: FR-046..FR-055; task T085–T100 (`tasks.md` Phase 14, lượt 1 và 2).

`GET /backoffice/sync/state?groups=schema,flows&collections=orders,invoices`

| | |
|---|---|
| `collections` | tùy chọn; chỉ có nghĩa khi `groups` gồm `schema` (hoặc `groups` trống = mọi nhóm); danh sách tên cách nhau bằng dấu phẩy |
| Không có `collections` | câu trả lời như hôm nay: `state.schema` là cả snapshot |
| Có `collections` | `state.schema` vắng; `state.schema_partial = { "scope": ["invoices", "orders"], "collections": [...], "fields": [...], "relations": [...] }` cùng các khóa còn lại của snapshot (`version`, `directus`, `vendor`) |
| Phạm vi (FR-047) | `collections[]` có `collection` thuộc `scope`; `fields[]` có `collection` thuộc `scope`; `relations[]` có `collection` thuộc `scope` |
| 400 `INVALID_QUERY` (như tên nhóm lạ của `groups`) | `collections` rỗng; có `collections` mà `groups` không gồm `schema`; một tên không có collection, field hay relation nào trong snapshot (`Unknown collection "<name>"`) |

`diff` và `apply` với `file`:

- `stateSchema` nhận thêm `schema_partial` (`scope`: mảng chuỗi, tối thiểu 1; `collections`, `fields`, `relations` bắt
  buộc). File có cả `schema` và `schema_partial`, có dòng mà `collection` không thuộc `scope`, hoặc có tên trong `scope`
  không có dòng nào: 400 `The file is not an environment export` (FR-054).
- Nhóm `schema` được coi là có trong file khi file có `schema` hoặc `schema_partial` (bước "kiểm mọi nhóm được hỏi có
  trong file" của D-214.2).
- Với `schema_partial`: snapshot của đích đọc bằng `readState()` rồi thu hẹp theo `scope` bằng cùng hàm lọc với phía
  xuất (một hàm dùng cho cả hai bên), sau đó mới vào `diffSchema()`. `hash` tính trên hai snapshot đã thu hẹp (FR-053).
- `link()` trong `diff.ts`: marker `?schema/collection:<name>` hiện chỉ được thêm khi nhóm `schema` không được so; với
  `schema_partial` nó cũng được thêm cho collection ngoài `scope` mà đích chưa có. Dòng relation thêm cùng kiểm tra cho
  `related_collection` và từng tên trong `meta.one_allowed_collections` (M2A) ngoài `scope`, dòng collection cho
  `meta.group` ngoài `scope` (FR-050). "Đích đã có" = có trong schema overview của đích, hoặc trong danh sách collection
  của data model đầy đủ của đích (thư mục không có bảng), hoặc là collection hệ thống (`directus_*`, `backoffice_*`).
  Tên mà chính dòng đó ở đích đang giữ sẵn thì bỏ qua (một tên treo ở đích không chặn thay đổi khác của dòng).
- Câu trả lời của `diff` thêm `schema_scope: string[]` khi file có `schema_partial` (FR-052); không có thì vắng.
- Dòng của `diff` (lượt 3, chủ dự án 2026-12-25, FR-050): dòng bị chặn vì phụ thuộc mà đích chưa có và không nằm trong
  lần so sánh (marker `?<id>`) có thêm `missing: string[]`, các id `<nhóm>/<loại>:<khóa>` đó, không trùng, cho mọi
  nhóm (`schema/collection:customers`, `folders/folder:<id>`, `access/policy:<id>`...). `selectable: false` và
  `reason: "sync_needs_row"` giữ nguyên. Dòng bị chặn vì một dòng phụ thuộc hoặc cascade không tick được thì không có
  `missing`. Dòng tick được không có khóa này.
- `apply` (lượt 2, xong; lượt 1 từ chối file một phần): delta của các dòng được tick tính trên hai snapshot đã thu hẹp
  (`selectSchemaDiff`); `compare()` trả thêm `targetSchema` (data model đầy đủ của đích) và `applySchema()` chuyển nó cho `applyDiff`, nên `applyDiff` vẫn nhận
  snapshot đích ĐẦY ĐỦ như hôm nay, vì nó dò thư mục cha của một collection mới trong snapshot hiện tại
  (`currentSnapshot.collections`, đọc trong `apps/api/src/utils/apply-diff.ts`): với snapshot thu hẹp, một collection
  mới nằm trong thư mục ngoài phạm vi mà đích đã có sẽ bị coi là thiếu cha. Không đường ghi mới.
- Nguồn gọi qua URL: đích vẫn gọi `GET <url>/backoffice/sync/state?groups=` không kèm `collections` (FR-055).

Bản build chưa có bổ sung này, đọc trong code 2026-12-25 (chưa đo): `stateSchema` có `unknown(true)` nên file qua bước
kiểm hình dạng, rồi bước kiểm nhóm trả 400 `The file has no "schema" group` khi nhóm Data model được hỏi. Trang web cũ
dò khóa `schema` để tick nhóm theo file: file còn nhóm khác thì Data model không được tick và không được so; file chỉ có
`schema_partial` thì mọi nhóm vẫn tick và API trả 400 như trên.

