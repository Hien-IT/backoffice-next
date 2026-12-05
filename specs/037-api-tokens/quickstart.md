# Quickstart: kiểm 037 bằng tay

Cần: API Backoffice đã chạy migration tạo `backoffice_tokens`, web trỏ vào API đó, một admin và một user thường. Các
lệnh dưới đây soạn theo quickstart của 036, chưa chạy với 037.

## Chạy test

```bash
pnpm nx run api:test -- tokens create-backoffice-tokens get-accountability-for-token users.service
```

```bash
pnpm nx run web:test:unit -- use-tokens UserItemRoute
```

```bash
pnpm --dir apps/web exec vitest run --project browser --coverage.enabled=false UserTokens
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/api-tokens
```

```bash
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 users-tokens
```

## Kịch bản tay

1. **Tạo và dùng (SC-001)**: đăng nhập user thường, mở trang của mình, card "API token" nằm sau card "Phiên đăng nhập".
   Bấm "Tạo token", nhập tên, giữ 90 ngày, bấm Tạo. Chép giá trị, bấm Xong. Đo thời gian từ lúc mở trang: dưới 30
   giây, làm lại chỉ bằng bàn phím.

   ```bash
   curl -s -H "Authorization: Bearer $TOKEN" "$API/users/me"
   ```

   Kết quả mong đợi: 200 với đúng user.
2. **Không xem lại được**: tải lại trang; dòng mới chỉ có 4 ký tự cuối.
3. **Đổi tên, xóa**: đổi tên ở menu của dòng; xóa và xác nhận; chạy lại lệnh `curl` ở bước 1: 401.
4. **Token có tên không quản lý token**:

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"name":"x","expires":null}' "$API/backoffice/users/me/tokens"
   ```

   Kết quả mong đợi: 403.
5. **Admin**: đăng nhập admin, mở trang của user thường: thấy card, tạo token (có dòng "chạy với quyền của"), token gọi
   `/users/me` trả user thường; không có "Đổi tên"; xóa được.
6. **Người không phải admin**: user có policy đọc và sửa `directus_users` mở trang user khác: không có card.
7. **Hết hạn**: tạo token với ngày tự chọn là hôm nay, sửa `expires` trong DB về quá khứ: dòng có nhãn "Đã hết hạn",
   `curl` trả 401.
8. **Directus**: gửi cùng token tới Directus trên cùng DB: 401. Static token của user: 200 ở cả hai app.
9. **Environment Sync**: ở môi trường đích, kết nối tới nguồn bằng URL và token có tên của admin nguồn: so sánh chạy.
10. **Giao diện**: card và bốn hộp thoại ở 768, 1024, 1280 px, sáng và tối; trình đọc màn hình đọc được tên nút và nhãn.
