# Quickstart: kiểm 038 bằng tay

Cần: API Backoffice đã chạy migration của 038, web trỏ vào API đó, một admin và một user local thường. Các lệnh soạn
theo quickstart của 037, chưa chạy với 038.

## Chạy test

```bash
pnpm nx run api:test -- lockout add-login-lockout rules authentication.service passkey.service users.service backoffice-password
```

```bash
pnpm nx run web:test:unit -- UserItemRoute PasswordPolicyItemRoute
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/lockout auth/login-attempts
```

```bash
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 users-lockout settings-password-policies
```

## Bằng tay

1. Settings > Password Policies: tạo policy, điền 3 lần / 5 phút. Chỉ điền một ô → lỗi ở ô còn thiếu.
2. Settings > Project: chọn policy đó làm Default Password Policy.
3. Cửa sổ ẩn danh: đăng nhập user thường sai mật khẩu 3 lần, lần 4 đúng mật khẩu → vẫn báo sai thông tin đăng nhập.
4. Admin mở trang user đó → thông báo "bị khóa tới ..." và nút Unlock. Bấm → thông báo mất.
5. User đăng nhập đúng mật khẩu → vào được.
6. Khóa lại, chờ 5 phút → vào được mà không cần mở khóa.
7. Log API: một dòng `warn` khi khóa, một dòng `info` khi mở khóa, không có email.

## Bằng curl

```bash
curl -i -X POST "$API/backoffice/users/$USER_ID/unlock" -H "Authorization: Bearer $ADMIN_TOKEN"
```

204 ở Backoffice, 404 ở Directus, 403 với token không phải admin.
