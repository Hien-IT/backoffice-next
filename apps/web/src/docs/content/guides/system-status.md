Trạng thái hệ thống cho admin biết nhanh hệ thống có ổn không mà không phải đọc log hay gọi API bằng tay: phiên bản,
database, migration, index, cache, Redis, storage, extension và flow, mỗi phần có một nhãn trạng thái. Trang chỉ đọc:
không có nút nào sửa hay chạy lại gì.

## Ai xem được

Chỉ admin. Người khác không thấy dòng menu, mở thẳng đường dẫn thì gặp trang không tìm thấy.

## Mở trang

1. Mở **Cài đặt** → **Trạng thái hệ thống** (ngay dưới **Đồng bộ môi trường**).
2. Đọc nhãn **Trạng thái chung** ở đầu trang, rồi bảng instance: dòng nào có nhãn **Cảnh báo** hoặc **Lỗi**.
3. Bấm tên một instance trong bảng để xem chín card của instance đó ở dưới bảng.
4. Bấm **Làm mới** để đọc lại. Trang không tự đọc lại.

![Trang Trạng thái hệ thống: nhãn Trạng thái chung, số instance, bảng instance một dòng với nhãn Chung và nhãn của chín phần, rồi các card Ứng dụng, Database, Migration, Index của instance đó](./images/system-status-1.png)

## Các mức

| Nhãn | Nghĩa | Nên làm gì |
| --- | --- | --- |
| **Ổn** | Phần đó chạy bình thường. | Không cần làm gì. |
| **Cảnh báo** | Vẫn chạy nhưng có điều cần xem: một phép thử chậm hơn ngưỡng, index lỗi, extension thiếu file, migration lạ, flow chưa nạp đủ. | Xem dòng ghi chú của phần đó; xử lý khi tiện. |
| **Lỗi** | Phần đó không dùng được hoặc không trả lời trong 5 giây. | Xử lý ngay: xem log của máy chủ hoặc gọi `/server/health` để có lỗi đầy đủ. |

**Trạng thái chung** là mức nặng nhất của mọi instance; cạnh nó là số instance theo từng mức. Nhãn **Chung** của một
dòng là mức nặng nhất trong các phần của instance đó. Một phần lỗi không làm mất các phần khác: phần đó hiện mã lỗi tại
chỗ, các phần còn lại vẫn hiện số liệu.

## Bảng instance

Mỗi dòng là một instance của Backoffice đang chạy (mỗi replica một dòng), xếp theo tên: tên, phiên bản, nhãn **Chung**
và nhãn của từng phần. Dòng ghi **Đã nhận request này** là instance đã nhận lần đọc đó và hỏi các instance còn lại.

- Bấm tên một instance để xem chín card của nó dưới tiêu đề **Chi tiết: tên instance**. Chọn instance không đọc lại; khi
  mở trang, instance có mức nặng nhất được chọn sẵn. **Làm mới** giữ instance đang chọn nếu nó vẫn trả lời.
- **Không trả lời**: instance vẫn có tên trong danh sách instance nhưng không trả lời trong 6 giây, thường do treo, kênh
  liên lạc giữa các instance của nó hỏng hoặc quá chậm. Ô **Chung** của dòng đó ghi **Không trả lời**, tính như **Lỗi**,
  kèm thời điểm thấy lần cuối; xem log của replica đó. Một instance đã dừng ra khỏi bảng ngay khi tắt đúng cách, hoặc
  sau khoảng 30 giây nếu bị dừng đột ngột.
- **Không hỏi được các instance khác**: instance nhận lần đọc không đọc được danh sách instance hoặc không gửi được câu
  hỏi (thường do Redis lỗi). Trang chỉ có số liệu của instance đó và **Trạng thái chung** là **Lỗi**.
- Không cấu hình Redis thì hệ thống chạy một instance: bảng có một dòng.

## Các phần

- **Ứng dụng**: phiên bản Backoffice, phiên bản Node.js, thời gian đã chạy và tên instance.
- **Database**: loại, phiên bản, thời gian trả lời, số kết nối đang dùng và còn trống.
- **Migration**: số migration riêng của Backoffice đã chạy trên tổng số bản này có; tên migration chưa chạy (Lỗi) và
  tên migration có trong database mà bản này không biết (Cảnh báo, thường gặp khi một instance khác chạy bản mới hơn).
- **Index**: số index đang tạo và số index lỗi, với tên collection và tên index. Thông báo lỗi của từng index xem ở
  [Index của collection](/docs/guides/collection-indexes), trong trang của collection đó.
- **Cache**: bật hay tắt, loại store, TTL và kết quả phép thử ghi.
- **Redis**: có cấu hình không, thời gian ping và bộ nhớ đang dùng của cả máy chủ Redis (không riêng ứng dụng này).
  Không cấu hình Redis nghĩa là hệ thống chạy một instance.
- **Storage**: kết quả phép thử ghi ở từng storage location.
- **Extensions**: số extension đã cài, số đang bật, và tên extension có trong database nhưng thiếu file.
- **Flows**: số flow đang active theo từng loại trigger và số flow instance này đang nạp. Hai số khác nhau ngay sau khi
  sửa flow là bình thường; bấm **Làm mới** sau giây lát.

Danh sách dài chỉ hiện 20 tên đầu, kèm số mục còn lại.

## Lưu ý

- Mỗi lần đọc (mở trang hoặc bấm **Làm mới**) chạy **phép thử ghi** trên mọi instance: mỗi instance ghi rồi xóa một
  file thử ở từng storage location và một khóa thử của cache, như `/server/health`.
- Trang không hiện giá trị bí mật nào: không biến môi trường, chuỗi kết nối, host, tên người dùng, mật khẩu hay token.
  Phần lỗi chỉ có mã lỗi.

## Liên quan

- API: [đọc trạng thái hệ thống](/docs/api/backoffice#doc-trang-thai-he-thong).
- [Index của collection](/docs/guides/collection-indexes), [Tải extension lên](/docs/guides/extension-upload),
  [Flows](/docs/guides/flows).
