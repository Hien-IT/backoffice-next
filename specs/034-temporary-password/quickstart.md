# Quickstart: Mật khẩu tạm do admin đặt (034)

Kiểm tay sau khi làm xong hai lượt. Môi trường local như các feature trước (parity env profile `web`).

## 1. Migration

```bash
node apps/api/cli.js bootstrap
```

- Bảng `directus_users` có cột `bo_password_change_required`; `backoffice_migrations` có dòng `20261201A`.
- Chạy lại lệnh: không lỗi, vẫn một dòng `directus_fields` cho field này.

## 2. Admin đặt mật khẩu tạm

1. Đăng nhập app Backoffice bằng admin, mở Users → một user local.
2. Gõ mật khẩu vào ô Password, bật "Bắt đổi mật khẩu khi đăng nhập" (ngay sau ô Password), Save.
3. Kiểm: user đó đang đăng nhập ở trình duyệt khác bị đăng xuất ở request kế tiếp.

## 3. User đổi mật khẩu

1. Đăng nhập bằng user đó với mật khẩu tạm → app mở `/admin/change-password`.
2. Gõ `/admin/content` trên thanh địa chỉ → về lại trang đổi.
3. Hai ô khác nhau → lỗi ở ô nhập lại. Gõ lại đúng mật khẩu tạm → báo phải khác mật khẩu hiện tại.
4. Gõ mật khẩu mới hợp lệ → vào app (trang định mở hoặc trang mở lần cuối).
5. Đăng xuất; mật khẩu tạm không đăng nhập được; mật khẩu mới vào thẳng app.

## 4. API

```bash
# Backoffice: trạng thái của người gọi
curl -s -b cookies.txt http://localhost:8091/backoffice/users/me/password
# → {"data":{"change_required":false}}

# Directus trên cùng DB: không có route
curl -s -o /dev/null -w '%{http_code}\n' -b cookies.txt http://localhost:8090/backoffice/users/me/password
# → 404
```

## 5. Không áp dụng

- App trỏ vào API Directus (`proxy-directus`): user có cờ bật vào app bình thường.
- User LDAP/SSO có cờ bật: vào app bình thường.
- Directus app: toggle hiện ở cuối form user; user có cờ bật vào bình thường.
- Gọi thẳng API bằng token của user có cờ bật: chạy như thường (giới hạn đã chấp nhận).

## 6. Test tự động

```bash
pnpm nx run api:test -- backoffice-users-password 20261201A                       # unit API
pnpm nx run web:test:unit -- ChangePasswordRoute guard stores/user                  # unit web
TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/temporary-password         # parity (cặp chính)
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 temporary-password   # E2E (profile web)
```

Lệnh theo dạng của `specs/029-passkey-login/quickstart.md`; chưa chạy ở bước plan.
