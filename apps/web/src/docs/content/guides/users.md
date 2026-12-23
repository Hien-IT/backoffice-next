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

## Đổi ngôn ngữ

1. Bấm nút tròn cạnh chuông ở cuối thanh bên. Nút hiện ngôn ngữ sẽ chuyển sang: **VI** là tiếng Việt, **EN** là tiếng
   Anh.
2. App đổi ngay và giữ những thay đổi bạn chưa lưu. Ngôn ngữ được lưu vào trang người dùng của bạn.

Nút không hiện khi chính sách truy cập không cho bạn sửa ngôn ngữ của chính mình. Trang đăng nhập có cùng nút này ở góc
trên của thẻ; ngôn ngữ chọn ở đó được lưu vào trang người dùng khi bạn đăng nhập.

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

## Password policy

Password policy là bộ luật có tên cho mật khẩu: độ dài tối thiểu (1 đến 128), bắt buộc chữ hoa, chữ thường, chữ số, ký tự
đặc biệt, số ngày hết hạn (1 đến 3650), số ngày tối thiểu giữa hai lần đổi (1 đến 365, nhỏ hơn số ngày hết hạn), số mật
khẩu cũ không được dùng lại (tối đa 10) và một regex. Ô số để trống hoặc 0 là tắt luật đó. Dưới mỗi ô của form có một ghi
chú giải thích ô đó.

1. Mở **Cài đặt**, chọn **Password policy** ở thanh bên (chỉ admin thấy), bấm nút **+**, đặt tên và bật các luật cần
   có, rồi bấm lưu.
2. Gán cho cả hệ thống: ở trang **Cài đặt** của dự án, chọn policy ở ô **Password policy mặc định** trong phần bảo
   mật.
3. Gán theo chính sách truy cập: mở chính sách ở **Access Policies**, chọn policy ở ô **Password policy** ngay sau ô bắt
   buộc xác thực hai bước.

Luật của một người dùng:

- Nếu một hay nhiều chính sách truy cập của người đó (gán trực tiếp hoặc qua vai trò) có password policy, các policy đó
  gộp lại và lấy luật chặt nhất của từng mục; policy mặc định chỉ dùng khi không chính sách nào có.
- Ô **Quy định về mật khẩu** cũ không còn hiện ở trang Cài đặt và không còn được kiểm; chỉ password policy được áp.
- Luật áp từ lần đặt mật khẩu kế tiếp; mật khẩu đang dùng không bị kiểm lại khi policy được gán hay siết.
- Chỉ áp cho tài khoản đăng nhập bằng email và mật khẩu của Backoffice; tài khoản LDAP hay SSO không bị kiểm.

Khi đặt mật khẩu:

- Ở trang người dùng và trang **Đổi mật khẩu**, dưới ô mật khẩu có danh sách luật đang áp, mỗi luật được đánh dấu đạt
  khi bạn gõ. Luật không dùng lại mật khẩu cũ được kiểm khi lưu.
- Mật khẩu không đạt bị từ chối khi lưu, với một lỗi cho mỗi luật vi phạm.
- Số ngày tối thiểu chỉ chặn người dùng tự đổi mật khẩu của mình; admin đặt mật khẩu cho người khác, đặt lại qua liên
  kết, nhận lời mời và trang đổi mật khẩu bắt buộc không bị chặn.

Hết hạn:

- Quá số ngày hết hạn kể từ lần đổi gần nhất, ứng dụng mở trang **Đổi mật khẩu** với lời báo mật khẩu đã hết hạn, như
  khi có mật khẩu tạm.
- Mật khẩu đổi ngoài Backoffice (qua lệnh CLI hoặc một ứng dụng khác trên cùng cơ sở dữ liệu) được ghi nhận ở lần mở
  ứng dụng kế tiếp và hạn tính lại từ lúc đó; độ mạnh của lần đổi đó không kiểm được.
- Chỉ ứng dụng chặn: một chương trình gọi thẳng API bằng tài khoản đã hết hạn vẫn chạy.

Khóa tạm sau nhiều lần đăng nhập sai:

- Hai ô ở cuối form password policy, **Số lần đăng nhập sai trước khi khóa tạm** (1 đến 100) và **Số phút khóa tạm**
  (1 đến 1440), phải điền cùng nhau; để trống cả hai là policy đó không đặt khóa tạm.
- Người dùng đăng nhập sai liên tiếp đủ số lần thì bị khóa trong số phút đó: mọi lần đăng nhập trong lúc khóa đều bị từ
  chối, kể cả đúng mật khẩu và kể cả bằng passkey. Người bị khóa chỉ thấy lời báo sai email hoặc mật khẩu, giống hệt
  khi gõ sai. Hết thời gian thì đăng nhập lại được, không cần ai mở.
- Đăng nhập đúng trước khi đủ số lần thì bộ đếm về 0; mã OTP sai cũng tính là một lần sai.
- Luật khóa của policy mặc định áp cho mọi tài khoản đăng nhập bằng email và mật khẩu, kể cả khi chính sách truy cập
  của người đó có policy riêng; khi có nhiều luật, số lần nhỏ nhất và số phút lớn nhất được dùng.
- Khóa tạm chỉ chặn đăng nhập mới: phiên đang đăng nhập và API token vẫn dùng được.
- Admin mở trang của người dùng đang bị khóa tạm sẽ thấy lời báo tài khoản bị khóa tạm tới lúc nào và nút **Mở khóa**;
  đặt mật khẩu mới cho người đó cũng mở khóa. Khóa tạm không đổi trạng thái của tài khoản (khác **Tạm ngưng**).
- Trang của một tài khoản đang **Tạm ngưng** có lời báo đỏ ở trên form và nút **Kích hoạt** (cho người được sửa ô
  Trạng thái); bấm nút và xác nhận thì trạng thái về **Kích hoạt** và người đó đăng nhập được, khóa tạm nếu có vẫn
  giữ. Nút **Mở khóa** cũng hỏi lại trước khi mở.
- Ô **Số lần đăng nhập sai tối đa** ở trang Cài đặt vẫn chạy song song: đủ số lần đó thì tài khoản chuyển sang trạng thái
  **Tạm ngưng** cho tới khi admin kích hoạt lại. Nên đặt số lần khóa tạm nhỏ hơn số đó, để khóa tạm xảy ra trước.

Xóa một password policy đang được gán sẽ gỡ nó khỏi Cài đặt và khỏi mọi chính sách truy cập; hộp thoại xóa liệt kê nơi
đang dùng.

## Phiên đăng nhập

Thẻ **Phiên đăng nhập** ở trang người dùng, ngay sau thẻ Passkey, liệt kê mỗi thiết bị đang đăng nhập tài khoản một
dòng: trình duyệt và hệ điều hành, địa chỉ IP, trang đã đăng nhập, lúc đăng nhập, lần dùng cuối và lúc hết hạn. Thiết
bị bạn đang dùng có nhãn **Thiết bị này**; phiên đăng nhập bằng passkey có nhãn **Passkey**.

1. Mở trang của chính mình (menu ảnh đại diện, **Hồ sơ**).
2. Đăng xuất một thiết bị: bấm nút đăng xuất ở cuối dòng của thiết bị đó rồi xác nhận. Lần thao tác kế tiếp trên thiết bị
   đó đưa về trang đăng nhập.
3. Đăng xuất mọi thiết bị khác: bấm **Đăng xuất mọi phiên khác** ở đầu thẻ rồi xác nhận. Thiết bị đang dùng vẫn đăng
   nhập.
4. Thiết bị đang dùng không đăng xuất ở thẻ này: dùng **Đăng xuất** ở menu ảnh đại diện.

Người quản trị mở trang của người dùng khác cũng thấy thẻ này, đăng xuất được từng phiên hoặc bấm **Đăng xuất mọi
phiên**. Người không phải quản trị viên không thấy phiên của người khác, kể cả khi được sửa người dùng.

Lưu ý:

- **Dùng lần cuối** tính theo lần đăng nhập hoặc gia hạn phiên gần nhất, không theo từng thao tác.
- Phiên do một ứng dụng khác dùng chung cơ sở dữ liệu tạo hiện **Không xác định** ở lúc đăng nhập và lần dùng cuối.
- API token và token tĩnh của người dùng không phải phiên và không bị ảnh hưởng. Access token đã cấp cho một chương
  trình vẫn dùng được tới khi hết hạn.
- Đăng xuất một phiên không ghi vào nhật ký hoạt động.

## API token

Thẻ **API Tokens** ở trang người dùng, ngay sau thẻ Phiên đăng nhập, giữ các token có tên cho script, CI và tích hợp.
Mỗi token chạy với đúng quyền của người dùng đó. Mỗi dòng có tên, vài ký tự cuối của token để nhận ra, lúc tạo, lần dùng
cuối và lúc hết hạn; token đã hết hạn có nhãn **Expired**.

1. Mở trang của chính mình (menu ảnh đại diện, **Hồ sơ**).
2. Bấm **Create Token**, nhập tên và chọn hạn: 7, 30, 90 (mặc định) hay 365 ngày, một ngày tự chọn (token chạy tới hết
   ngày đó) hoặc không hết hạn.
3. Bấm **Create Token**. Hộp thoại hiện giá trị token đúng một lần: bấm **Copy** rồi lưu vào nơi an toàn. Đóng hộp
   thoại là không xem lại được.
4. Gửi token trong header `Authorization: Bearer <token>` hoặc tham số `access_token`, ở REST và GraphQL. Nên dùng
   header: tham số trên URL có thể nằm lại trong log của máy chủ và proxy.
5. Đổi tên hay xóa: mở menu ở cuối dòng. Xóa xong, mọi nơi còn dùng token đó nhận lỗi 401.

Người quản trị mở trang của người dùng khác cũng thấy thẻ này, tạo được token cho người đó (ví dụ tài khoản dịch vụ) và
xóa từng token. Người không phải quản trị viên không thấy token của người khác, kể cả khi được sửa người dùng.

Lưu ý:

- Mỗi người dùng có tối đa 20 token, tính cả token đã hết hạn: xóa bớt để tạo thêm.
- Token hết hạn, đã xóa hoặc của người dùng không còn hoạt động nhận lỗi 401 như token sai.
- Một request dùng API token không tạo, đổi tên hay xóa được token: hãy đăng nhập để quản lý token.
- **Dùng lần cuối** được ghi nhiều nhất một lần mỗi phút cho mỗi token.
- Tạo và xóa token không ghi vào nhật ký hoạt động.
- Ô **Token** tĩnh của trang người dùng không còn hiện; token tĩnh đã đặt trước đó vẫn dùng được. Dùng API token thay
  cho nó, kể cả làm token nguồn của [Đồng bộ môi trường](/docs/guides/environment-sync).

## Liên quan

- Quyền của người dùng đến từ vai trò và chính sách truy cập: xem [Vai trò và chính sách](/docs/guides/roles-policies).
- API: [liệt kê người dùng](/docs/api/users#list-users), [mời người dùng](/docs/api/users#invite-user-s).
- API: [đổi mật khẩu tạm](/docs/api/backoffice#doi-mat-khau-tam-cua-user-hien-tai).
- API: [password policy](/docs/api/backoffice#liet-ke-chinh-sach-mat-khau),
  [luật mật khẩu của một user](/docs/api/backoffice#xem-luat-mat-khau-dang-ap-cho-mot-user),
  [mở khóa một user](/docs/api/backoffice#mo-khoa-mot-user-bi-khoa-tam).
- API: [phiên đăng nhập của user hiện tại](/docs/api/backoffice#liet-ke-phien-dang-nhap-cua-user-hien-tai),
  [phiên đăng nhập của một user](/docs/api/backoffice#liet-ke-phien-dang-nhap-cua-mot-user).
- API: [API token của user hiện tại](/docs/api/backoffice#liet-ke-api-token-co-ten-cua-user-hien-tai),
  [API token của một user](/docs/api/backoffice#liet-ke-api-token-co-ten-cua-mot-user).
- Cấu hình: [link mời và đặt lại mật khẩu](/docs/configuration/auth#link-moi-dat-lai-mat-khau-va-dang-ky).
