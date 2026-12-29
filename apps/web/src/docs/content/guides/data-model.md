**Mô hình dữ liệu** (trong Cài đặt) là nơi admin tạo collection và trường. Mỗi collection là một bảng của cơ sở dữ
liệu; mỗi trường là một cột, kèm cách nhập (interface) và cách hiện (display) trong app.

## Mở trang

1. Bấm ô **Cài đặt** trong khối module.
2. Chọn **Mô Hình Dữ Liệu** ở thanh bên.

![Trang Mô hình dữ liệu: danh sách collection gồm products, nhóm collection hệ thống ở cuối](./images/data-model-1.png)

## Tạo collection

1. Bấm nút **+**, nhập tên collection (chữ thường, không dấu, dùng dấu gạch dưới) và chọn kiểu khóa chính.
2. Chọn các trường hệ thống muốn có sẵn (trạng thái, người tạo, ngày tạo...) rồi lưu.
3. Kéo collection để xếp thứ tự trong menu Nội dung, hoặc đưa vào một thư mục.

## Thêm và sửa trường

1. Bấm một collection để mở trang của nó.
2. Bấm **Tạo thêm trường**, chọn loại (chữ, số, ngày, JSON, quan hệ...), đặt tên rồi cấu hình interface, display và
   các ràng buộc.
3. Kéo các trường để đổi thứ tự trên form; chọn độ rộng nửa hay cả dòng.
4. Bấm một trường để sửa; menu của trường có lệnh xóa. Xóa trường xóa luôn cột và dữ liệu của nó.

Phần **Kiểm tra dữ liệu** và **Điều kiện** của trường dùng được cả ba phép so sánh
[không phân biệt hoa thường](/docs/guides/content#loc-khong-phan-biet-hoa-thuong).

![Trang collection products: các trường id, status, name, sku, price, stock, min_stock và specs, cùng thẻ Index và các thẻ cài đặt](./images/data-model-2.png)

Bên dưới danh sách trường là các thẻ cài đặt của collection: hiển thị, bản dịch, lưu trữ, sắp xếp, và hai thẻ chỉ có ở
Backoffice: [Index](/docs/guides/collection-indexes) và
[Content: tìm kiếm, Import, Export](/docs/guides/collection-toggles).

> [!WARNING]
> Xóa collection xóa bảng và mọi dữ liệu trong đó. Không hoàn tác được.

## Đổi kiểu và độ dài của trường

Với API Backoffice trên Postgres, MySQL hoặc SQLite, trường đã có dữ liệu vẫn đổi được kiểu và độ dài: mở trường, chọn
kiểu mới ở ô **Kiểu** hoặc sửa ô **Độ dài** (trường Chuỗi) trong tab **Cấu trúc dữ liệu**, rồi bấm lưu. Ô Kiểu chỉ có
kiểu hiện tại và các kiểu đổi được trên database đang dùng.

Trước khi gửi, app mở hộp xác nhận nêu kiểu cũ và kiểu mới, câu cảnh báo theo cặp kiểu, giá trị mặc định, interface,
display và index sẽ bị bỏ. Database tự chuyển các giá trị đã có; thao tác không hoàn tác được trong app. Nếu database từ
chối, drawer vẫn mở, hiện thông báo của database và trường giữ kiểu cũ.

![Hộp xác nhận đổi kiểu của trường price từ Số nguyên sang Số thực, kèm cảnh báo mất độ chính xác và nút Đổi kiểu](./images/data-model-3.png)

Các nhóm của bảng dưới:

- **An toàn**: mọi giá trị chuyển được, không mất gì.
- **Có thể bị từ chối**: một giá trị không chuyển được (ví dụ chuỗi `abc` sang Số nguyên) làm database từ chối cả thay
  đổi, không gì bị sửa.
- **Đổi dữ liệu**: database chuyển mọi giá trị mà không báo lỗi nhưng có thể làm tròn số, cắt chuỗi, bỏ phần giờ hoặc
  phần ngày, hay hiểu giá trị theo múi giờ của kết nối database. Hộp xác nhận nêu đúng rủi ro của cặp đã chọn.

Postgres và MySQL:

| Kiểu hiện tại | An toàn | Có thể bị từ chối | Đổi dữ liệu |
| --- | --- | --- | --- |
| Chuỗi | Đoạn văn bản | Số nguyên, Số nguyên lớn, Boolean, JSON | Số thực, Dạng thập phân, Ngày tháng, Thời gian, Ngày Giờ, Mốc thời gian |
| Đoạn văn bản | | Số nguyên, Số nguyên lớn, Boolean, JSON | Số thực, Dạng thập phân, Ngày tháng, Thời gian, Ngày Giờ, Mốc thời gian, Chuỗi |
| Số nguyên | Số nguyên lớn, Chuỗi, Đoạn văn bản | Dạng thập phân | Số thực |
| Số nguyên lớn | Chuỗi, Đoạn văn bản | Số nguyên, Dạng thập phân | Số thực |
| Số thực | Chuỗi, Đoạn văn bản | | Số nguyên, Số nguyên lớn, Dạng thập phân |
| Dạng thập phân | Chuỗi, Đoạn văn bản | | Số nguyên, Số nguyên lớn, Số thực |
| Boolean | Chuỗi, Đoạn văn bản, Số nguyên | | |
| Ngày tháng | Chuỗi, Đoạn văn bản, Ngày Giờ | | Mốc thời gian |
| Thời gian | Chuỗi, Đoạn văn bản | | |
| Ngày Giờ | Chuỗi, Đoạn văn bản | | Ngày tháng, Thời gian, Mốc thời gian |
| Mốc thời gian | Chuỗi, Đoạn văn bản | | Ngày tháng, Thời gian, Ngày Giờ |
| UUID | Chuỗi, Đoạn văn bản | | |
| JSON | Đoạn văn bản | | Chuỗi |

SQLite chỉ có các cặp an toàn: Chuỗi sang Đoạn văn bản; Số nguyên sang Số nguyên lớn, Chuỗi, Đoạn văn bản; Boolean sang
Chuỗi, Đoạn văn bản, Số nguyên; Ngày tháng sang Ngày Giờ, Mốc thời gian; Số nguyên lớn, Số thực, Dạng thập phân, UUID và
JSON sang Chuỗi, Đoạn văn bản.

Giảm độ dài của trường Chuỗi có thể cắt chuỗi dài hơn (Postgres) hoặc bị database từ chối (MySQL); SQLite giữ nguyên
chuỗi dài hơn. Tăng độ dài thì không mất gì.

### Trường không đổi được kiểu

Ô Kiểu bị khóa và có một dòng dưới ô nói lý do khi: API không phải Backoffice, database khác Postgres, MySQL, SQLite,
trường thuộc collection hệ thống, trường không có cột (bí danh, nhóm, trình bày), trường quan hệ, khóa chính, trường tự
tăng, cột generated, hoặc kiểu hiện tại không có kiểu đích trên database đó (ví dụ CSV).

### Index

Unique, index thường, index ghép và index trigram của thẻ [Index](/docs/guides/collection-indexes) còn nguyên sau khi đổi
kiểu. Index không tồn tại được trên kiểu mới (JSON trên Postgres; Đoạn văn bản và JSON trên MySQL) và index trigram khi
kiểu mới không phải Chuỗi hay Đoạn văn bản bị xóa; hộp xác nhận nêu tên từng index. Các index đó bị xóa trước khi đổi
kiểu: nếu database từ chối, app tạo lại chúng và báo index nào chưa tạo lại được. Trong lúc đó ràng buộc unique không có
hiệu lực, dòng trùng thêm vào lúc ấy làm việc tạo lại thất bại.

### Giới hạn

- Việc chuyển dữ liệu do database quyết định; Backoffice không kiểm trước từng dòng.
- Bảng lớn có thể bị khóa trong lúc đổi kiểu. Đo trên Postgres với 10,2 triệu dòng: Số nguyên sang Số nguyên lớn mất 19
  giây và mọi lệnh đọc, ghi bảng đó chờ tới khi xong; Chuỗi sang Đoạn văn bản dưới 1 giây.
- Bảng cặp kiểu là danh sách đã đo; bản khác của Postgres và MySQL được coi là cùng hành vi.
- MySQL không ở chế độ kiểm dữ liệu chặt có thể chuyển giá trị không hợp thay vì từ chối; app không nhận biết chế độ đó.
- Các nơi dùng trường không tự đổi theo kiểu mới: bookmark và tùy chọn hiển thị (filter, sắp xếp), quyền, flow, display
  template, điều kiện của form, trường sắp xếp và trường lưu trữ của collection, trường tên collection của quan hệ m2a.
  Một bookmark có filter không còn hợp kiểu mới làm trang danh sách báo lỗi kèm nút đặt lại.

## Liên quan

- API: [collection](/docs/api/collections#list-collections), [trường](/docs/api/fields#list-all-fields).
