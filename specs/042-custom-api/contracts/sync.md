# Contract: nhóm `endpoints` của Environment Sync (D-237.4)

Nguồn: [research.md](../research.md) R14. Mở rộng 032; route `/backoffice/sync*` giữ nguyên dạng, chỉ thêm một nhóm.

## Nhóm

| Mục | Giá trị |
|-----|---------|
| Tên nhóm (`GROUP_KEYS`) | `endpoints` (nhóm thứ mười một) |
| Loại dòng (`kind`) | `endpoint` |
| Bảng | `backoffice_endpoints` |
| Khóa so khớp | `method` + `path` (FR-058) |
| Cột không so và không chép | `id`, `date_created`, `user_created`, `date_updated`, `user_updated` |
| Thứ tự ghi | sau `policy` trong `WRITE_ORDER`; xóa theo thứ tự ngược |
| Nhãn của dòng | `<METHOD> <path>` (ví dụ `GET /orders/:status`) |

Cột được so và chép: `name`, `method`, `path`, `status`, `params`, `sql`, `steps`, `policies`, `row_limit`, `timeout`.

## Trạng thái (`GET /backoffice/sync/state?groups=endpoints`, file export)

```json
{ "data": { "info": { … }, "state": { "endpoints": [ { "name": "…", "method": "GET", "path": "/orders/:status", … } ] } } }
```

Trạng thái bỏ `path_shape` (service của đích tính lại) và bỏ khỏi `policies` mọi id không có trong `directus_policies`
của nguồn (chốt 2026-12-19, điểm 21, 22 của plan).

File export của 032 mang nhóm này khi nó được chọn; file không có nhóm mà request đòi thì 400 như các nhóm khác.

Nguồn hoặc đích chưa chạy migration của 042: request bị từ chối 400 (`Migration mismatch`) trước khi đọc cấu hình, theo
kiểm có sẵn của 032 (`backoffice-sync.service.ts:63-83`). Không code mới.

## So sánh

- Bốn trạng thái dòng như các nhóm khác (chỉ ở nguồn, chỉ ở đích, khác, giống).
- **Phụ thuộc** (FR-059): mỗi id trong `policies` là một phụ thuộc `access/policy:<id>`. Policy chưa có ở đích và không
  nằm trong lần so sánh này: dòng không chọn được, lý do `sync_needs_row` (cơ chế `?<id>` có sẵn).
- `/orders/:id` ở nguồn và `/orders/:code` ở đích, cùng method: khóa khác nhau nên hiện là "chỉ ở nguồn"; lúc áp dụng
  service từ chối vì trùng hình dạng (FR-048) và lý do được báo.

## Khác loại database (FR-060)

Chốt ở phiên thiết kế 2026-12-19, giữ nguyên khi duyệt điểm 9 của plan: khi `vendor` của hai bên khác nhau, nhóm
`endpoints` vẫn có trong kết quả so sánh nhưng mọi dòng của nó không chọn được, kèm lý do khác loại database; `apply`
từ chối một dòng `endpoint` được chọn. Các nhóm khác trong cùng request chạy bình thường. "Cùng loại" so theo tên
vendor: MariaDB và MySQL là một, phiên bản không xét (điểm 12).

Phương án đã bỏ: từ chối cả request 400 như nhóm `schema` (`backoffice-sync.service.ts:86-90`).

## Áp dụng

- Ghi qua `BackofficeEndpointsService` (`createOne`; `updateOne` theo id của dòng ở đích), trong transaction và dưới
  lock `backoffice-sync-apply` có sẵn. Mọi kiểm khi lưu chạy (FR-048); một dòng bị từ chối làm cả lần áp dụng rollback
  như các nhóm khác.
- Service không đọc cờ: nhóm sync được khi `BACKOFFICE_CUSTOM_API_ENABLED` tắt ở đích (FR-061).
- Sau commit: phát `reload` cho cache định nghĩa (R5).
- Không có gì bí mật trong nhóm: không token, không giá trị tham số, không kết quả chạy thử.
- Lỗi của một dòng bị từ chối là lỗi của service: mảng `FAILED_VALIDATION` với `type` `custom_api_*`, hoặc
  `RECORD_NOT_UNIQUE` [Inference: `apply` không đổi lỗi của service; lượt 2 đo]. Đây là chỗ duy nhất ngoài
  `/backoffice/custom-apis` mà các `type` đó tới người gọi.
- Sync không kiểm bảng và cột mà câu SQL dùng có ở đích không: thiếu thì endpoint vẫn lưu được và lỗi chỉ hiện lúc gọi
  (500 với mã đã lọc). Nên sync nhóm `schema` trước.

## Web (trang `/settings/sync`)

- `GROUP_KEYS` của web thêm `endpoints`; `SyncGroupPicker.vue` tự hiện ô chọn mới (lưới `lg:grid-cols-5` thành ba hàng,
  hàng cuối một ô: Q-60 câu 9, design owner giữ năm cột ngày 2026-12-19).
- Chuỗi mới: `sync_group_endpoints`, `sync_kind_endpoint`, câu lý do khác loại database (bảng ở
  [web.md](./web.md)).
- Trang sync hiện nhóm này cả khi tính năng Custom API tắt ở đích.
