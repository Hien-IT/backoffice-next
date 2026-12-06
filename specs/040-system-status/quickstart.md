# Quickstart: kiểm tay 040

Cần: Backoffice API và web đang chạy, một tài khoản admin, một tài khoản không phải admin. `$API` là địa chỉ API,
`$TOKEN` là token của admin.

## 1. API

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$API/backoffice/status" | jq '.data | {status, instance, sections: (.sections | keys)}'
```

- Mong đợi: `status` là `ok`, `warn` hoặc `error`; `instance` là hostname; `sections` có chín khóa `app`, `cache`,
  `database`, `extensions`, `flows`, `indexes`, `migrations`, `redis`, `storage`.
- Không token: 401. Token của user không phải admin: 403.
- Cùng lệnh tới Directus: 404.

## 2. Không lộ bí mật

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$API/backoffice/status" | grep -ci "directus\|$DB_PASSWORD\|$DB_HOST\|$SECRET"
```

- Mong đợi: `0` (khi không extension, collection hay index nào do người dùng đặt tên có chữ đó).

## 3. Trang

1. Đăng nhập admin, mở Settings: có dòng "System Status".
2. Mở trang: nhãn tổng ở đầu, chín card, mỗi card có nhãn bằng chữ; có dòng "số liệu chỉ của instance ...".
3. Để trang mở 5 phút với tab Network: không có request `/backoffice/status` mới.
4. Bấm Refresh: đúng một request; thời điểm đọc đổi.
5. Chỉ dùng bàn phím: Tab tới Refresh, Enter; trình đọc màn hình đọc nhãn tổng sau khi tải.
6. Chế độ tối và tiếng Việt: mọi chữ có bản dịch, không chữ "Directus".

## 4. Một phần không ổn

- Index lỗi: ở Data Model tạo một index unique trên cột có giá trị trùng; chờ lỗi; Refresh → card Index và nhãn tổng là
  Cảnh báo, có tên collection, tên index và chữ chỉ chỗ xem lỗi ở Data Model; thông báo lỗi không có trên trang.
- Log: làm một storage location không ghi được (bước dưới), Refresh → log của API có một dòng cảnh báo
  `[status] storage in ERROR state: <mã>`, không có thông báo gốc hay stack trace.
- Storage lỗi (môi trường thử): đổi quyền thư mục của một location local thành chỉ đọc; Refresh → dòng của location đó
  là Lỗi, tám card kia vẫn có số.
- Flow: tạo một flow active; Refresh → "Đang active" và "Instance này đang nạp" cùng tăng một.

## 5. Nhiều replica (deploy/compose, `BACKOFFICE_REPLICAS=3`)

- Gọi route nhiều lần qua load balancer: `instance` nhận các giá trị là tên của ba container.

## 6. API là Directus

- App trỏ vào Directus (`proxy-directus`): Settings không có dòng "System Status"; mở thẳng `/admin/settings/status` →
  trang not-found của Settings; tab Network không có request `/backoffice/status`.

## 7. Đo SC-001

- Từ Settings tới lúc đọc được nhãn tổng, bằng chuột và bằng bàn phím; ghi số đo vào spec khi đóng lượt web.

## 8. Bổ sung D-224.2: gom mọi instance (deploy/compose, `BACKOFFICE_REPLICAS=3`)

- Gọi route qua load balancer nhiều lần: mỗi câu trả lời có `instances` ba phần tử, đủ ba tên container, cả ba
  `answered: true`; đúng một phần tử `coordinator: true` và tên của nó bằng `instance`.
- `redis-cli SMEMBERS backoffice:status:directus:bus:instances` → ba `<id>`; `PTTL` của từng khóa mục từ 20000 đến 30000.
- `docker kill <một replica>` rồi gọi lại ngay: phần tử của nó `answered: false` với `last_seen_ms`; sau tối đa 40 giây
  nó không còn trong `instances`.
- `docker stop <một replica>`: lần gọi sau khi nó dừng không còn phần tử của nó.
- Trang: bảng ba dòng; chọn một dòng → chín card của instance đó, không có request mới trong tab Network.
