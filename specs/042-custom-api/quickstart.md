# Quickstart: kiểm 042 bằng tay

Cần: API Backoffice đã chạy migration tạo `backoffice_endpoints` và khởi động với
`BACKOFFICE_CUSTOM_API_ENABLED=true`, web trỏ vào API đó, một admin, một user thường có một access policy, một bảng thử
`qs_orders (id, status, total)` có vài dòng. Các lệnh dưới đây soạn theo quickstart của 035 và 037, **chưa chạy với
042**; tên filter của test là tên file dự kiến ở [contracts/tests.md](./contracts/tests.md).

Dạng request và câu trả lời: [contracts/api.md](./contracts/api.md). Dạng tham số và bước:
[data-model.md](./data-model.md).

## Chạy test

```bash
pnpm nx run api:test -- custom-api create-backoffice-endpoints backoffice-endpoints policies.service
```

```bash
pnpm nx run web:test:unit -- use-custom-apis CustomApi
```

```bash
pnpm --dir apps/web exec vitest run --project browser --coverage.enabled=false CustomApi
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- custom-api
```

```bash
TEST_DB=mysql pnpm nx run parity-tests:parity -- custom-api
```

```bash
TEST_DB=sqlite3 pnpm nx run parity-tests:parity -- custom-api
```

```bash
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 settings-custom-api
```

## Kịch bản tay

Đặt `API` là URL của API, `ADMIN` và `USER` là token của admin và của user thường.

1. **Cờ tắt (SC-015)**: khởi động không có biến. Kết quả mong đợi: 404 ở cả hai lệnh, Settings không có dòng "API tùy
   chỉnh".

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $ADMIN" "$API/backoffice/custom-apis"
   ```

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $ADMIN" "$API/api/orders"
   ```

2. **Tạo endpoint GET và chạy thử (SC-001)**: bật cờ, khởi động lại. Đăng nhập admin, Settings > API tùy chỉnh > Tạo.
   Tên bất kỳ, method GET, path `/orders/:status`, một tham số `status` (path, string), câu
   `select id, total from qs_orders where status = :status`. Nhập `paid` ở khung chạy thử, bấm Chạy: thấy bảng, JSON và
   thời gian. Chọn policy của user thường, lưu. Đo từ lúc mở trang: dưới 3 phút; làm lại chỉ bằng bàn phím.
3. **Gọi endpoint (SC-002)**. Kết quả mong đợi: 200 `{ "data": [...] }` đúng các dòng `paid`.

   ```bash
   curl -s -H "Authorization: Bearer $USER" "$API/api/orders/paid"
   ```

4. **Người gọi sai (SC-005)**: không token → 401 (cả với path không tồn tại); user không có policy → 403; path lạ → 404;
   thêm `?x=1` → 400 nêu `x`; tắt endpoint trong form → 404 cả với admin.
5. **GET không ghi được (SC-003)**: ở chạy thử nhập `update qs_orders set total = 0` → bị từ chối khi kiểm, không chạy.
   Sửa thẳng một dòng trong DB để endpoint chứa câu ghi (bỏ qua bước lưu) rồi gọi: 500 chỉ có mã, bảng nguyên.
6. **Chèn SQL (SC-004)**. Kết quả mong đợi: 200 với `data` rỗng; `qs_orders` còn nguyên.

   ```bash
   curl -s -H "Authorization: Bearer $USER" "$API/api/orders/paid'%3B%20drop%20table%20qs_orders%3B%20--"
   ```

7. **Kiểm khi lưu (SC-009)**: lần lượt thử lưu: hai câu lệnh trong một ô; `delete from qs_orders`; `select * from
   directus_users`; `select token from directus_users`; `select id from directus_sessions`; `:name` chưa khai báo. Mỗi
   lần bị từ chối, lỗi hiện ở đúng ô. `select first_name, email from directus_users` lưu được.
8. **POST hai bước (SC-007)**: endpoint POST `/orders`, tham số body `total` (number); bước `order`: `insert into
   qs_orders (status, total) values ('new', :total) returning id` (Postgres, SQLite) với cột xuất ra `id`; bước `mark`:
   `update qs_orders set status = 'paid' where id = :order_id`, tối thiểu 1, tối đa 1. Gọi: 200. Sửa bước `mark` thành
   `where id = -1` rồi gọi: 400 `CUSTOM_API_STEP_REJECTED` với `step: mark`; bảng không có dòng mới.

   ```bash
   curl -s -X POST -H "Authorization: Bearer $USER" -H "Content-Type: application/json" -d '{"total":12.5}' "$API/api/orders"
   ```

9. **Log (SC-008)**: sau mỗi lần gọi ở bước 8, log của API có đúng một dòng với endpoint, user, IP, số dòng từng bước,
   thời gian, `commit` hoặc `rollback`; không có `12.5`. `directus_activity` và `directus_revisions` không có dòng mới
   cho `qs_orders`.
10. **Thông báo của database (SC-006)**: sửa câu của một endpoint thành tên cột sai (qua DB), gọi: 500, câu trả lời
    không có tên bảng hay cột; chạy thử cùng câu trong form: admin thấy thông báo của database.
11. **Xóa policy (SC-012)**: xóa access policy đã chọn ở bước 2; mở lại form: danh sách policy rỗng; user thường gọi →
    403; admin gọi → 200.
12. **Nhiều replica (SC-010)**: với compose 3 replica, sửa câu của endpoint qua replica 1, gọi qua replica 2 và 3 trong
    1 giây: câu trả lời theo định nghĩa mới.
13. **Environment Sync (SC-011)**: ở môi trường đích cùng loại database, so sánh với nhóm "API tùy chỉnh": endpoint
    hiện là thêm mới, policy thiếu được báo; áp dụng; gọi endpoint ở đích. File export có nhóm này.
14. **Directus (SC-013)**: cùng database, gọi hai URL của bước 1 ở Directus: 404. App Backoffice trỏ vào API Directus:
    không có dòng menu.
15. **Giao diện (SC-014)**: danh sách, form GET có kết quả chạy thử, form POST hai bước ở 768, 1024, 1280 px, sáng và
    tối; trình đọc màn hình đọc được nhãn, lỗi và kết quả chạy thử.
