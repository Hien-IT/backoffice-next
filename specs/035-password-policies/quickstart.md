# Quickstart: Password policy chi tiết (035)

Kiểm tay sau khi làm xong ba lượt. Môi trường local như các feature trước (parity env profile `web`).

## 1. Migration

```bash
node apps/api/cli.js bootstrap
```

- Có bảng `backoffice_password_policies`, `backoffice_password_history`; `directus_settings` và `directus_policies` có
  cột `bo_password_policy`; `backoffice_migrations` có dòng `20261202A`.
- Chạy lại lệnh: không lỗi, mỗi field vẫn một dòng `directus_fields`.

## 2. Tạo và gán policy

1. Đăng nhập app Backoffice bằng admin, mở Settings → Password Policies → tạo "PCI-DSS": Min Length 12, bật bốn ô
   Require, Expiry Days 90, Password History Count 4.
2. Thử Password History Count 11, tên trùng: lỗi nằm dưới đúng ô.
3. Settings → Project: chọn một policy ở "Password policy mặc định" (chỗ của Auth Password Policy, ô đó ẩn từ D-219), Save.
4. Settings → Access Policies → một policy: chọn "PCI-DSS" ở ô ngay sau Enforce TFA, Save.

## 3. Đặt mật khẩu

1. Mở Users → một user local thuộc access policy đó. Bấm vào ô Password: checklist hiện dưới ô, các dòng tick dần khi
   gõ.
2. Save với `abc`: lỗi theo luật dưới ô, mật khẩu không đổi.
3. Save với mật khẩu đạt: lưu được. Đổi lần nữa về mật khẩu vừa bỏ: lỗi "không trùng 4 mật khẩu gần nhất".
4. User có hai access policy với hai password policy khác nhau: phải đạt luật chặt hơn của từng dòng.
5. User không thuộc access policy nào có password policy: luật của policy mặc định.
6. Policy có Min Age Days 1: admin vừa đặt mật khẩu cho user (không bật cờ "bắt đổi") → user tự đổi ở trang của mình bị
   từ chối; lùi mốc của dòng lịch sử mới nhất 2 ngày (như mục 4) → user tự đổi được; tự đổi lần nữa ngay → bị từ chối;
   admin đặt hộ user đó ngay sau đó → được. Bật cờ "bắt đổi" của 034 cho user → user đổi được ngay ở trang đổi mật khẩu.

## 4. Hết hạn

```sql
-- lùi mốc ghi nhận của user test 100 ngày (Postgres)
update backoffice_password_history set date_created = now() - interval '100 days'
where id = (select max(id) from backoffice_password_history where "user" = '<id>');
```

1. User đó tải lại app → `/admin/change-password` với câu "Mật khẩu của bạn đã hết hạn"; mở `/admin/content` → về lại.
2. Đổi mật khẩu đạt luật → vào app; tải lại không bị hỏi nữa.
3. Lặp lại bước lùi mốc, rồi đổi mật khẩu của user ở **Directus app** (domain Directus); mở app Backoffice → vào bình
   thường, bảng lịch sử có thêm một dòng.

## 5. API

```bash
# Luật hiệu lực của một user
curl -s -b cookies.txt http://localhost:8091/backoffice/users/<id>/password-rules
# → {"data":{"rules":{"min_length":12,"require_uppercase":true,...,"patterns":[]}}}

# Mật khẩu yếu qua endpoint có sẵn: một lỗi cho mỗi luật
curl -s -b cookies.txt -X PATCH http://localhost:8091/users/<id> -H 'content-type: application/json' -d '{"password":"abc"}'
# → 400, errors[].extensions.type = password_min_length, password_uppercase, ...

# Trạng thái của người gọi
curl -s -b cookies.txt http://localhost:8091/backoffice/users/me/password
# → {"data":{"change_required":false,"expired":false}}

# Directus trên cùng DB: không có route, và nhận mật khẩu yếu
curl -s -o /dev/null -w '%{http_code}\n' -b cookies.txt http://localhost:8090/backoffice/password-policies
# → 404
```

## 6. Xóa và đồng bộ

- Xóa "PCI-DSS": hộp thoại liệt kê "Mặc định của hệ thống" và tên access policy đang gán; xác nhận → hai ô về trống.
- Settings → Environment Sync từ một môi trường khác: nhóm Access có dòng password policy; tick một access policy đang
  trỏ tới password policy mà đích chưa có thì password policy bị kéo theo; không dòng nào của lịch sử mật khẩu.

## 7. Không áp dụng

- App trỏ vào API Directus (`proxy-directus`): không mục menu Password Policies, không ô chọn, không checklist, không
  chuyển trang vì hết hạn.
- User LDAP/SSO: không checklist, không hết hạn.
- Directus app: hai ô `bo_password_policy` hiện là ô nhập uuid ở cuối form Settings và form access policy; mật khẩu
  yếu đặt ở đó được chấp nhận (D-218.2).
- Gọi thẳng API bằng token của user hết hạn: chạy như thường (giới hạn đã chấp nhận).
- `node apps/api/cli.js users passwd`: không kiểm policy (FR-022). Đây cũng là đường thoát khi admin duy nhất hết hạn
  mà luật không thể thỏa: đặt mật khẩu bằng lệnh này, tải lại app, hạn được tính lại.
- Admin export `backoffice_password_history` ra file: cột `password` là dấu che.

## 8. Test tự động

```bash
pnpm nx run api:test -- password-policy password-policies users.service backoffice-users-password sync   # unit API
pnpm nx run web:test:unit -- PasswordRules password-rules password-policies ChangePasswordRoute input-hash  # unit web
TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/password-policies                                 # parity (cặp chính)
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 password-polic                    # E2E (profile web)
```

Lệnh theo dạng của `specs/034-temporary-password/quickstart.md`; chưa chạy ở bước plan.
