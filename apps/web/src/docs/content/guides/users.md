Module **Danh mục tài khoản** liệt kê người dùng theo trạng thái và theo vai trò. Admin mời người mới, sửa thông tin,
đổi vai trò hay tạm khóa tài khoản ở đây; mỗi người tự sửa trang của chính mình.

## Mở module

1. Bấm ô **Danh mục tài khoản** trong khối module.
2. Chọn một nhóm trong thanh bên: người dùng đang hoạt động, bị tạm khóa, đã được mời, tất cả, hoặc một vai trò.

![Danh mục tài khoản: bảng người dùng với tên, email và vai trò, thanh bên có các nhóm theo trạng thái và theo vai trò](./images/users-1.png)

## Mời người dùng

1. Bấm nút **+** ở góc trên, chọn **Mời Người dùng**.
2. Nhập email và chọn vai trò, rồi gửi lời mời.
3. Backoffice không gửi email: link mời được ghi vào log của máy chủ. Lấy link ở đó và chuyển cho người được mời.
4. Người được mời mở link, đặt mật khẩu và đăng nhập.

## Sửa một người dùng

1. Bấm một dòng để mở trang người dùng.
2. Sửa tên, email, vai trò, ngôn ngữ hay giao diện rồi bấm nút lưu.
3. Đổi **Trạng thái** sang tạm khóa để chặn đăng nhập mà vẫn giữ dữ liệu của người đó.
4. Ở trang của chính mình, bạn đặt mật khẩu mới, bật xác thực hai bước và thêm [passkey](/docs/guides/passkey).

![Trang người dùng Lan Nguyễn: thẻ tên với email và vai trò Biên tập viên, form với Tên, Họ, Địa chỉ email và Mật khẩu](./images/users-2.png)

## Đặt mật khẩu tạm

Khi một người quên mật khẩu hoặc vừa có tài khoản, người quản trị đặt cho họ một mật khẩu tạm và bắt họ đổi ở lần đăng
nhập kế tiếp.

1. Mở trang của người dùng đó, gõ mật khẩu vào ô **Mật khẩu**.
2. Bật **Bắt đổi mật khẩu khi đăng nhập** ngay bên dưới, rồi bấm nút lưu. Các phiên đăng nhập đang mở của người đó kết
   thúc.
3. Backoffice không gửi email: tự trao mật khẩu tạm cho người dùng.
4. Khi người dùng đăng nhập, ứng dụng mở trang **Đổi mật khẩu** trước mọi trang khác. Họ gõ mật khẩu mới hai lần; mật khẩu
   mới phải theo chính sách mật khẩu và khác mật khẩu tạm. Đổi xong thì vào ứng dụng như thường, và mật khẩu tạm không còn
   dùng được.

Lưu ý:

- Chỉ áp dụng cho tài khoản đăng nhập bằng email và mật khẩu của Backoffice, kể cả khi họ đăng nhập bằng passkey; tài
  khoản LDAP hay SSO không bị hỏi.
- Chỉ ứng dụng chặn: một chương trình gọi thẳng API bằng tài khoản đó vẫn chạy cho tới khi mật khẩu được đổi.

## Liên quan

- Quyền của người dùng đến từ vai trò và chính sách truy cập: xem [Vai trò và chính sách](/docs/guides/roles-policies).
- API: [liệt kê người dùng](/docs/api/users#list-users), [mời người dùng](/docs/api/users#invite-user-s).
- API: [đổi mật khẩu tạm](/docs/api/backoffice#doi-mat-khau-tam-cua-user-hien-tai).
- Cấu hình: [link mời và đặt lại mật khẩu](/docs/configuration/auth#link-moi-dat-lai-mat-khau-va-dang-ky).
