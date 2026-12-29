**Flows** tự động hóa công việc: khi một sự kiện xảy ra (bản ghi được tạo hay sửa, một lịch chạy, một webhook, hay
người dùng bấm nút), flow chạy một chuỗi bước (operation) như kiểm tra điều kiện, đọc hay ghi dữ liệu, gọi một URL,
gửi thông báo.

## Mở trang

1. Bấm ô **Cài đặt** trong khối module.
2. Chọn **Flows** ở thanh bên. Bảng liệt kê các flow với trạng thái bật hay tắt.

Để bật hoặc tắt nhiều flow cùng lúc, đánh dấu các dòng rồi bấm nút **Bật các flow đã chọn** (dấu tích) hoặc **Tắt các
flow đã chọn** (biểu tượng cấm) ở đầu trang. Mỗi nút chỉ hiện khi trong các dòng đã chọn có flow đổi được.

## Tạo flow

1. Bấm nút **+**, đặt tên và icon.
2. Chọn kiểu kích hoạt: sự kiện, lịch (biểu thức cron), webhook, chạy tay, hoặc gọi từ flow khác; điền tùy chọn của
   kiểu đó (ví dụ collection và loại sự kiện). Flow chạy tay chỉ chạy khi người gọi đã đăng nhập; để người chưa đăng
   nhập kích hoạt được, chọn webhook: ai có URL đều gọi được.
3. Lưu để mở canvas của flow.

## Thêm bước

1. Trên canvas, bấm nút sửa (biểu tượng bút).
2. Bấm vào điểm nối của một bước, chọn loại operation và điền tùy chọn. Đường xanh là nhánh thành công, đường đỏ là
   nhánh lỗi.
3. Kéo các bước để sắp xếp trên lưới.
4. Bấm lưu; mọi thay đổi của lượt sửa được ghi một lần.

![Canvas của flow Cảnh báo hàng sắp hết: kích hoạt khi sửa sản phẩm, bước Kiểm tra tồn kho, rồi bước Ghi log](./images/flows-1.png)

Bước tạo, cập nhật hoặc xóa dữ liệu trên collection hệ thống, ví dụ người dùng, theo cùng luật với API: mật khẩu phải
đạt [password policy](/docs/guides/users#password-policy), email phải hợp lệ. Bước bị từ chối thì flow đi theo nhánh
lỗi.

## Xem log

Thanh bên phải của flow có mục log: mỗi lần chạy ghi dữ liệu vào, ra của từng bước. Log che các bí mật thường
gặp: `password`, `token`, `credentials` trong payload và body, header `Authorization`, `Cookie` và tham số
`access_token`.

> [!WARNING]
> Bí mật mang tên khác, ví dụ `api_key`, được lưu nguyên trong log. Header và nội dung bạn gõ ở bước
> **Webhook / Gọi URL** cũng vậy. Đặt bí mật vào biến môi trường rồi lấy qua `$env`: log che giá trị của các biến này.

> [!NOTE]
> Operation gửi email chạy đủ các bước nhưng không gửi thư: Backoffice ghi nội dung vào log của máy chủ.

> [!NOTE]
> Bước cập nhật hoặc xóa dữ liệu mà không có ID nào và không có truy vấn thì không làm gì. Để áp dụng cho mọi bản ghi,
> đặt truy vấn `{ "limit": -1 }`. Collection singleton chỉ có một bản ghi nên không cần ID.

> [!WARNING]
> Flow kích hoạt bằng sự kiện chạy với mọi thay đổi khớp điều kiện, kể cả thay đổi do import hay do flow khác.

## Liên quan

- Biến môi trường flow đọc được qua `$env`, giới hạn của operation chạy script:
  [Flows](/docs/configuration/flows-extensions#flows).
- API: [flow](/docs/api/flows#list-flows), [operation](/docs/api/operations#list-operations).
