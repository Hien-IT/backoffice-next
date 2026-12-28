Đồng bộ môi trường kéo cấu hình từ một môi trường Backoffice khác vào môi trường bạn đang dùng, ví dụ đứng ở môi
trường thử nghiệm kéo cấu hình đã duyệt từ môi trường phát triển. Cấu hình gồm data model, flow, vai trò và quyền,
cài đặt, bản dịch, dấu trang chung, dashboard, index, thư mục và trạng thái bật, tắt của extension. Dữ liệu (bản ghi,
file, người dùng) không được chép.

## Ai dùng được

Chỉ admin, ở cả hai môi trường. Môi trường đích cần một [API token](/docs/guides/users#api-token) của một admin ở
nguồn, hoặc một file do admin của nguồn xuất ra. Nên tạo một token riêng có hạn cho việc đồng bộ và xóa khi không dùng
nữa.

## Điều kiện

- Hai môi trường cùng phiên bản Backoffice và cùng danh sách migration.
- Máy chủ của môi trường đích gọi được tới URL của nguồn. Nếu không, dùng file xuất của nguồn: xem
  [Khi đích không gọi được tới nguồn](#khi-dich-khong-goi-duoc-toi-nguon).
- URL, token và file không được lưu: tải lại trang là phải nhập hoặc chọn lại.

## Các bước

1. Mở **Cài đặt** → **Đồng bộ môi trường**.
2. Ở **Nguồn**, giữ **Backoffice khác qua URL**, nhập **URL nguồn** và **Token admin của nguồn**; chọn các nhóm
   cần so sánh.
3. Bấm **So sánh**. Form thu lại thành một dòng ghi nguồn (bấm **Đổi nguồn** để mở lại). Mỗi nhóm có khác biệt là một
   thẻ; từng dòng cấu hình ghi trạng thái: khác nhau, chỉ ở nguồn, chỉ ở đây, giống nhau. Các nhóm không có dòng nào
   được nêu tên ở cuối trang.
4. Bấm vào tên một dòng để mở phần thay đổi ngay dưới dòng: mỗi thuộc tính có giá trị **Ở đây (hiện tại)** và giá trị
   **Sau khi áp dụng (nguồn)**. Một thay đổi ngắn hiện luôn trên dòng.
5. Tick các dòng cần lấy. Dòng chỉ ở đây được tick để xóa; các dòng bị xóa kèm được tick và khóa tự động.
6. Bấm **Áp dụng**, đọc hộp xác nhận (các dòng bị xóa, các flow sẽ chạy ngay) rồi xác nhận.

![Trang Đồng bộ môi trường sau khi so sánh: dòng ghi nguồn với nút Đổi nguồn, tab Khác biệt, ô tìm theo tên và thẻ Data model với orders chỉ ở nguồn, products chỉ ở đây](./images/environment-sync-1.png)

### Đọc nhóm Data model

Field và relation nằm dưới collection của chúng. Mỗi dòng được tick riêng:

- **Cài đặt collection** là các thuộc tính của chính collection (ghi chú, mẫu hiển thị, icon). Tick dòng này không lấy
  các field của collection.
- Một collection chỉ có ở nguồn được tạo cùng các field của nó trong một dòng.
- Một collection chỉ có ở đây: tick là xóa collection và dữ liệu của nó ở môi trường này.

## Khi đích không gọi được tới nguồn

Dùng file khi máy chủ của môi trường đích không gọi được tới URL của nguồn, ví dụ nguồn nằm trong một mạng nội bộ.

1. Ở môi trường nguồn, mở **Cài đặt** → **Đồng bộ môi trường** và bấm **Xuất môi trường này**.
2. Ở trang xuất, tick các nhóm cần đưa vào file (mặc định cả mười nhóm), bấm **Xuất** và lưu file JSON. Muốn file
   chỉ có data model của một số collection: xem [Chỉ xuất một số collection](#chi-xuat-mot-so-collection).
3. Chuyển file sang máy bạn dùng để mở môi trường đích.
4. Ở môi trường đích, mở **Cài đặt** → **Đồng bộ môi trường**, chọn nguồn **File xuất**, bấm **Chọn file** và chọn file
   vừa lưu. Các nhóm cần so sánh tự tick theo những nhóm có trong file.
5. Bấm **So sánh**, rồi làm tiếp từ bước 4 ở trên.

![Trang Xuất môi trường này: mười nhóm cần xuất đều được tick, Collection của Data model đặt ở Chỉ các collection đã chọn với products được tick, cảnh báo giữ file như một bí mật và nút Xuất](./images/environment-sync-2.png)

File chứa cấu hình của các nhóm đã tick ở nguồn tại lúc xuất; các trường được mã hóa hoặc che giấu không có trong file.
Nhóm không có trong file thì không so sánh được. Xuất lại khi nguồn đổi. Hai môi trường vẫn phải cùng phiên bản
Backoffice và cùng danh sách migration.

> [!WARNING]
> File xuất chứa quyền, flow và cài đặt của nguồn. Chỉ admin xuất được file; giữ file như một bí mật và xóa sau khi
> dùng.

### Chỉ xuất một số collection

Khi nhóm **Data model** được tick, trang xuất có mục **Collection của Data model**:

- **Mọi collection** (mặc định): file chứa cả data model.
- **Chỉ các collection đã chọn**: tick các collection cần đưa vào file; ô tìm lọc theo tên. Tick hay bỏ tick một thư mục
  thì mọi collection bên trong theo cùng, kể cả mục ô tìm đang ẩn. File chỉ có collection, field và relation của các
  collection đó. Collection hệ thống chỉ có trong danh sách khi admin đã thêm field cho nó
  (ghi **field tự thêm**).

Nếu một collection đã chọn dùng một collection chưa chọn (phía kia của một relation, collection nối, thư mục chứa nó),
trang nêu tên các collection đó, mỗi tên kèm các collection đã chọn liên kết với nó, và có nút **Thêm n collection**.
Trang không tự tick. Thông báo tính theo mọi collection đang tick, kể cả những mục đã cuộn khỏi danh sách; nút
**Bỏ chọn tất cả** cạnh số đã chọn bỏ hết các ô tick.

Ở môi trường đích, một file như vậy chỉ so các collection có trong file; thẻ **Data model** ghi tên các collection đó.
Collection khác của đích không hiện thành dòng "chỉ ở đây", nên không bị tick xóa nhầm. Một dòng cần một collection
hoặc thư mục mà đích chưa có thì không tick được và ghi tên thứ còn thiếu: xuất lại kèm collection đó. Các nhóm khác
(quyền, index, preset, flow) vẫn được xuất đủ, không lọc theo collection đã chọn.

## Khi có lỗi

- Mọi thay đổi của một lượt áp dụng nằm trong một transaction: lỗi giữa chừng thì không dòng nào được ghi.
- Nếu một trong hai môi trường đã đổi sau khi so sánh, lượt áp dụng bị từ chối; bấm **So sánh lại**.
- Thao tác làm mất quyền admin của chính bạn bị từ chối.

> [!WARNING]
> Token admin của nguồn đi qua trình duyệt và máy chủ đích ở mỗi lượt. Dùng URL `https` cho nguồn; `http` chỉ trong mạng
> nội bộ tin cậy. Với nguồn là file thì không cần token của nguồn ở đích.

## Liên quan

- Máy chủ đích chặn các địa chỉ trong [`IMPORT_IP_DENY_LIST`](/docs/configuration/files#import-tu-url).
- API: [đọc trạng thái cấu hình](/docs/api/backoffice#doc-trang-thai-cau-hinh) (nội dung của file xuất),
  [so sánh](/docs/api/backoffice#so-sanh-cau-hinh-voi-mot-moi-truong-nguon),
  [áp dụng](/docs/api/backoffice#ap-dung-cac-dong-da-chon).
