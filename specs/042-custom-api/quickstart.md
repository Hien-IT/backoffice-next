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
8. **POST hai câu (SC-007; script từ 2026-12-21)**: endpoint POST `/orders`, tham số body `total` (number); script
   `insert into qs_orders (status, total) values ('new', :total) returning id as order_id;` (Postgres, SQLite) rồi
   `update qs_orders set status = 'paid' where id = :order_id`. Gọi: 200. Thêm ở giữa câu
   `select id as order_id from qs_orders where id = -1;` (không dòng nào, nên `:order_id` vẫn là giá trị của câu 1) và
   đổi câu cuối dùng `:missing_id` từ một câu `select id as missing_id ... where id = -1`: 400
   `CUSTOM_API_STEP_MISSING_COLUMN` với `statement` và `name`; bảng không có dòng mới. Gõ sai `frm` hoặc tên cột: dòng
   gợi ý hiện dưới ô, lưu vẫn được.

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

## Kết quả chạy tay (T107, 2026-12-20)

Môi trường: parity Postgres, profile `web` và `sync` ở máy (proxy-api 8162, cors 8181 với API 8163 cờ tắt, proxy-directus
8161, Directus 8155, hai node đích 10856/10857). Trình duyệt trong app, curl và psql; bảng `qs_orders` 3 dòng, policy
thử và hai user thử (một có policy, một không). Ba lỗi tìm thấy đã sửa trong cùng commit với phần ghi này, rồi chạy lại
trên image web mới.

| # | Kết quả | Ghi chú |
| --- | --- | --- |
| 1 | Đạt | API 8163: 404 ở cả hai lệnh; app 8181 không có dòng Custom APIs (Environment Sync vẫn có). |
| 2 | Đạt, có lỗi đã sửa | Tạo, chạy thử (2 dòng, bảng, JSON, thời gian), lưu ở 1280 px: 62 giây do công cụ thao tác, không phải người đo, nên SC-001 chưa có số đo của người. Làm lại bằng bàn phím: chỉ phần chạy thử (gõ giá trị, Tab, Enter); lần đầu focus rơi về `body` sau khi chạy, trái với contracts/web.md và recipe Q-60 ("focus stays on the Run button") → **lỗi 2** đã sửa. Ô chọn policy hiện policy Public là chuỗi thô `$t:public_label` → **lỗi 3** đã sửa. Chưa làm lại toàn bộ việc tạo chỉ bằng bàn phím. |
| 3 | Đạt | 200 với các dòng `paid`. |
| 4 | Đạt, có lỗi đã sửa | 401 không token (cả path lạ), 403 user không policy, 404 path lạ, 400 `"x" is not allowed`. Tắt endpoint trong form: lưu báo `"path_shape" is not allowed`, không sửa được endpoint nào đã có trong form → **lỗi 1** (`payloadFor` gửi lại cả cột chỉ đọc của câu trả lời) đã sửa; sau sửa: Disabled lưu được, admin và user đều 404. |
| 5 | Đạt | Chạy thử câu update bị từ chối ở ô ("This kind of statement is not allowed here."); câu update sửa thẳng trong DB: 500 chỉ có mã 42601 (lỗi cú pháp của câu bọc, chưa tới lớp chỉ đọc); ca thêm `select nextval(...)`: 500 mã 25006 (transaction chỉ đọc), sequence không đổi; bảng nguyên. Khung chạy thử ghi "The custom API was not saved. Fix the marked fields." khi câu bị từ chối ở bước kiểm: câu này nói về việc lưu, chưa sửa (chờ chủ thiết kế chọn câu). |
| 6 | Đạt | 200 `data: []`, bảng nguyên. |
| 7 | Đạt (qua API) | Sáu câu bị từ chối 400 `FAILED_VALIDATION` ở field `sql`; `select first_name, email from directus_users` lưu được. Chưa thử lần lượt từng câu trong form. |
| 8 | Đạt (script, T117, 2026-12-22) | Bản bước 2026-12-19: đạt (`CUSTOM_API_STEP_REJECTED` nay đã bỏ). Bản script, parity Postgres ở máy, app 8162, image từ 10f2ad81: tạo trong form (POST `/orders`, tham số body `total` number, hai câu, policy thử), gọi bằng token của user thử: 200 `{"data":{"affected":1}}`, dòng mới `paid 12.50`, log `steps=1=1,2=1 ... commit`. Thêm câu giữa `select id as order_id ... where id = -1`: 200, dòng mới `paid 7.25`, log `steps=1=1,2=0,3=1`. Câu cuối dùng `:missing_id`: 400 `CUSTOM_API_STEP_MISSING_COLUMN` với `statement: 3`, `name: missing_id`, không có dòng mới, log `rollback (CUSTOM_API_STEP_MISSING_COLUMN)`. Gợi ý dưới ô: `frm` → "Possible syntax error at line 2, column 15"; bảng sai → "Not found in the schema: qs_orderz"; cột sai → "Not found in the schema: no_such_col"; bản cột sai lưu được, gọi: 500 chỉ có `database_code` 42703, không có dòng mới. Bảng sai che gợi ý về cột của nó. Thao tác trong form do công cụ làm, không phải người. |
| 9 | Đạt | Một dòng INFO mỗi lần gọi (user, IP, số dòng từng bước, thời gian, commit/rollback kèm mã); `12.5` không có trong log; activity và revisions không có dòng cho `qs_orders`. |
| 10 | Đạt | 500 chỉ có `database_code` 42703; chạy thử trong form hiện mã và thông báo của database. |
| 11 | Đạt | Xóa policy trong Settings: id bị gỡ, danh sách policy của endpoint về rỗng (API và form); user 403; admin 200. |
| 12 | Không chạy ở máy | Cùng nội dung đã có ở test deploy `tests/parity/src/deploy/custom-api.test.ts` (3 replica), job `deploy` xanh ở CI 50519178240. |
| 13 | Đạt (qua API) | So sánh `access` + `endpoints` ở node đích: endpoint `source_only` phụ thuộc policy mới; chỉ chọn nhóm `endpoints` thì `sync_needs_row`; áp dụng endpoint + policy: `created {access: 1, endpoints: 1}`; cả hai node đích trả 200 sau khi tạo bảng thử ở đích. `GET /backoffice/sync/state?groups=endpoints` (nội dung file export) có 4 endpoint. Chưa làm trên trang sync. |
| 14 | Đạt | Directus 8155: `ROUTE_NOT_FOUND` ở cả hai URL; app 8161 không có dòng Custom APIs. |
| 15 | Đạt, có giới hạn | Form GET có kết quả chạy thử ở 768 tối và 1024 sáng, form POST hai bước ở 768 tối, danh sách và form ở 1280 sáng: không cuộn ngang, mọi ô có nhãn, dòng kết quả là `role="status"`, lỗi database là `role="alert"`. Không chạy trình đọc màn hình thật; axe sáng và tối đã có ở `CustomApiItemRoute.browser.test.ts`. |
