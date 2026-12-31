Module **Nội dung** là nơi làm việc hằng ngày với dữ liệu: mỗi collection (bảng) do admin tạo ở Mô hình dữ liệu hiện
thành một mục ở menu bên trái, và mỗi dòng của bảng là một bản ghi bạn xem, tạo, sửa hay xóa được. Bạn chỉ thấy các
collection và các trường mà vai trò của bạn được đọc.

## Mở module

1. Bấm ô **Nội dung** trong khối module ở đầu thanh bên.
2. Chọn một collection trong menu bên trái, ví dụ **Sản phẩm**. Các dấu trang (bookmark) của collection nằm ngay dưới
   tên collection.

![Danh sách collection Sản phẩm ở dạng bảng: các cột Tên sản phẩm, Giá, Mã SKU và Trạng thái, thanh tìm kiếm và nút lọc ở góc trên](./images/content-1.png)

## Xem, tìm và lọc

- **Tìm kiếm**: gõ vào ô tìm kiếm ở góc trên; danh sách lọc theo mọi trường chữ.
- **Lọc**: bấm nút **Bộ lọc**, chọn **Thêm bộ lọc**, chọn trường, phép so sánh và giá trị. Có thể ghép nhiều điều kiện
  bằng nhóm "và", "hoặc".
- **Bố cục**: mở thanh bên phải (nút **i**) để đổi bố cục giữa bảng, thẻ, lịch, kanban và bản đồ, chọn cột và cách sắp
  xếp. Bố cục lịch có thêm **Trường màu**: chọn một trường kiểu chọn màu để tô mỗi sự kiện bằng màu của bản ghi.
- **Kéo thẻ kanban trên màn hình cảm ứng**: giữ thẻ khoảng nửa giây rồi kéo; vuốt nhanh thì cuộn bảng. Menu của thẻ cũng
  chuyển được thẻ sang nhóm khác.
- **Ghim cột**: ở bố cục bảng, bấm tiêu đề một cột rồi chọn **Ghim cột**. Cột ghim chuyển lên đầu bảng và đứng yên khi
  bạn cuộn ngang; **Bỏ ghim cột** đưa cột về chỗ cũ. Lựa chọn được nhớ như độ rộng cột. Trên màn hình hẹp chỉ nên ghim ít
  cột: phần cột ghim rộng hơn màn hình thì không xem được các cột còn lại.
- **Dấu trang**: sau khi lọc, bấm biểu tượng dấu trang cạnh tiêu đề để lưu cách xem này với một tên; dấu trang hiện
  trong menu bên trái.

Hai kiểu lọc chỉ có ở Backoffice được mô tả ở trang riêng: [lọc theo đường dẫn trong field JSON](/docs/guides/json-path-filter)
và [so sánh hai field](/docs/guides/field-compare-filter).

## Lọc không phân biệt hoa thường

Trường chữ (kiểu Chuỗi, Đoạn văn bản, CSV) có thêm ba phép so sánh bỏ qua chữ hoa, chữ thường. Chúng có ở mọi bộ lọc của
app, và ở đường dẫn trong trường JSON khi chọn kiểu Chữ.

| Phép so sánh | Ví dụ với giá trị `aBc` | Qua API |
|--------------|-------------------------|---------|
| **Bằng (không phân biệt hoa thường)** | thấy `ABC` và `abc` | `_ieq` |
| **Không bằng (không phân biệt hoa thường)** | bỏ `ABC` và `abc`, giữ `abd` | `_nieq` |
| **Không chứa (không phân biệt hoa thường)** | bỏ `xABCx`, giữ `abd` | `_nicontains` |

Bản ghi có trường trống (null) không khớp phép nào trong ba phép trên. Số và `true`, `false` gõ vào ô giá trị được so như
chữ. Gõ `null` thì được hiểu là không có giá trị: phép bằng tìm các bản ghi trống, phép không bằng tìm các bản ghi có giá
trị.

- **Collection lớn**: ba phép này không dùng được index thường của trường nên database phải đọc cả bảng. Trên PostgreSQL
  từ bản 14, một [index trigram](/docs/guides/collection-indexes) trên trường giúp phép bằng: đo với 10 triệu bản ghi,
  khoảng 3 giây khi không có index và 0,23 giây khi có. Index đó không giúp phép không bằng và phép không chứa.
- **Chữ có dấu** theo quy tắc của database. PostgreSQL coi `Đà Nẵng`, `ĐÀ NẴNG` và `đà nẵng` là như nhau. MySQL với
  collation mặc định của bản 8 còn bỏ qua dấu, nên `Da Nang` cũng khớp. SQLite chỉ đổi hoa thường cho chữ không dấu, nên
  `Đà Nẵng` không khớp `ĐÀ NẴNG`.
- **Quyền**: không dùng được trong bộ lọc dòng của quyền đọc, cập nhật và xóa. Dùng được trong phần Kiểm tra dữ liệu và
  Điều kiện của [trường](/docs/guides/data-model#them-va-sua-truong), phần Xác Thực Trường của quyền, và
  [quyền import, export](/docs/guides/import-export-permissions).

## Ba bố cục của Backoffice

Ngoài năm bố cục trên, danh sách bản ghi của module Nội dung còn có **Cây**, **Dòng thời gian** và **Bảng tính**. Chọn
chúng ở ô **Bố cục** của thanh bên phải; các tùy chọn nằm ngay dưới ô đó và được nhớ như của bố cục bảng. Các trang File
và Người dùng không có ba bố cục này.

### Cây

Dùng cho collection có một trường quan hệ nhiều-một trỏ về chính nó, ví dụ danh mục cha của một danh mục.

![Bố cục Cây của collection Danh mục: danh mục đầu tiên đang mở và hiện các danh mục con, mỗi dòng có tay kéo và menu](./images/content-3.png)

1. Chọn trường cha trong tùy chọn; khi collection chỉ có một trường phù hợp thì trường đó được chọn sẵn.
2. Bấm mũi tên của một dòng để mở các bản ghi con. Bấm tiêu đề để mở bản ghi.
3. Kéo tay cầm ở đầu dòng để đổi thứ tự hoặc chuyển bản ghi sang cha khác. Menu ở cuối dòng có cùng các thao tác đó cho
   bàn phím: chuyển lên, xuống, vào trong, ra ngoài, ra gốc và **Chuyển vào…**.

Mỗi lần kéo hay chọn trong menu được **lưu ngay**, không có nút Lưu.

- Khi đang tìm kiếm hoặc lọc, kết quả là danh sách phẳng và không kéo thả được.
- Trạng thái mở, đóng của các dòng không được nhớ.
- Muốn đổi thứ tự thì collection cần có trường sắp xếp; số thứ tự được đánh riêng trong từng cấp, nên sắp xếp tay ở bố
  cục bảng sau đó có thể làm đổi thứ tự trong cây.
- Bản ghi nằm trong một vòng cha con (A là cha của B, B là cha của A) không hiện trong cây.
- Collection có nhiều bản ghi cần [index](/docs/guides/collection-indexes) trên trường cha để cây mở nhanh.

### Dòng thời gian

Dùng cho collection có ít nhất một trường ngày.

![Bố cục Dòng thời gian của collection Chiến dịch: bốn chiến dịch trên trục mười hai tháng, một chiến dịch là mốc hình thoi, có vạch hôm nay](./images/content-4.png)

1. Chọn trường ngày bắt đầu; có thể chọn thêm trường ngày kết thúc và trường màu.
2. Chọn mức **Ngày**, **Tuần**, **Tháng** hoặc **Quý**, rồi dùng nút lùi, tới và **Hôm nay** để đổi khoảng đang xem.
3. Bấm một thanh để mở bản ghi, hoặc chuyển sang **Bảng** để xem cùng các bản ghi đó dưới dạng bảng.

Bản ghi không có ngày kết thúc, hoặc ngày kết thúc không sau ngày bắt đầu, là một hình thoi. Bản ghi không có ngày bắt đầu
không hiện và được đếm ở dòng số bản ghi. Mỗi lần hiện nhiều nhất 500 bản ghi; khi còn nữa, trang báo cho bạn. Bố cục này
chỉ để xem: không kéo thanh để đổi ngày được.

### Bảng tính

Như bố cục bảng, kể cả ghim cột, nhưng sửa được ngay trong ô.

![Bố cục Bảng tính của collection Sản phẩm: hai ô giá đã đổi có dấu ở góc, một ô đang sửa, thanh Lưu phía trên và dòng cuối có khung chờ nhập ở từng cột](./images/content-5.png)

1. Bấm đúp một ô, hoặc chọn ô rồi nhấn **Enter** hay **F2**. Nhấn **Enter** hoặc bấm ra ngoài ô để giữ giá trị, **Esc**
   để bỏ, **Tab** để sang ô kế.
2. Bấm một khung nét đứt ở dòng cuối bảng rồi nhập để thêm bản ghi mới. Mỗi khung ghi tên cột của nó.
3. Bấm **Lưu thay đổi** để ghi tất cả, hoặc **Hủy thay đổi** để bỏ.

Thay đổi **chỉ được lưu khi bấm Lưu thay đổi**. Khi còn thay đổi chưa lưu, trang hỏi lại trước khi bạn sang trang khác, đổi
sắp xếp, tìm kiếm, lọc hay rời đi, và các nút xóa, lưu trữ, sửa hàng loạt, import tạm tắt. Khi có lỗi, ô sai được đánh dấu
và các thay đổi vẫn còn để bạn sửa tiếp.

- Sửa được trong ô: chữ, số, có hay không, ngày giờ và danh sách lựa chọn. Quan hệ, file, JSON, văn bản có định dạng và
  trường có điều kiện hiển thị thì mở bản ghi để sửa (nút ở cuối dòng).
- Không dán nhiều ô cùng lúc và không kéo để điền.
- Bản ghi mới được lưu trước, bản ghi đã sửa được lưu sau. Nếu phần sau bị từ chối, trang nói rõ bản ghi mới đã được tạo.

## Tạo, sửa, xóa bản ghi

1. Bấm nút **+** ở góc trên để tạo bản ghi mới, hoặc bấm một dòng để mở bản ghi.
2. Điền các trường của form. Trường có dấu `*` là bắt buộc. Nếu collection dùng id tự nhập kiểu chuỗi, id chỉ được có
   chữ Latinh không dấu, chữ số, `-`, `_`, `.` và `:`, ví dụ `don-hang_01`; app báo lỗi ngay khi bạn rời ô id.
3. Bấm nút lưu (dấu tích) ở góc trên: bản ghi được lưu và danh sách mở lại. Nút ba chấm cạnh nút lưu có thêm các
   cách lưu khác, ví dụ **Lưu và Tạo Mới** hay **Lưu thành bản sao**.
4. Để xóa, mở bản ghi rồi bấm biểu tượng thùng rác, hoặc chọn nhiều dòng trong danh sách rồi bấm xóa.

![Trang một bản ghi: form với Trạng thái, Tên sản phẩm, Mã SKU, Giá, Tồn kho, Tồn tối thiểu và trường Thông số dạng JSON](./images/content-2.png)

Thanh bên phải của trang bản ghi có lịch sử sửa (revision), bình luận, các flow chạy tay và mục so sánh phiên bản.

> [!NOTE]
> Admin có thể ẩn ô tìm kiếm, phần import hay phần export của từng collection: xem
> [Ẩn hiện tìm kiếm, import, export](/docs/guides/collection-toggles).

### Chọn việc nút lưu làm

Admin chọn việc nút lưu làm sau khi lưu, cho cả dự án: mở **Cài đặt**, ô **Hành động mặc định khi lưu** (ngay sau
**Ngôn ngữ mặc định**), chọn một mục rồi lưu trang.

| Mục | Sau khi lưu |
| --- | --- |
| **Lưu và thoát** | Mở lại danh sách. Để trống ô cũng như vậy |
| **Lưu và Tiếp Tục Sửa Đổi** | Ở lại bản ghi vừa lưu |
| **Lưu và Tạo Mới** | Mở form trống để nhập bản ghi tiếp theo |

- Tên nút lưu là việc nút sẽ làm; đưa chuột lên nút để xem. Việc đó không lặp lại trong menu ba chấm, các cách lưu còn
  lại vẫn ở đó.
- Người khác thấy lựa chọn mới ở lần tải lại trang kế tiếp. Khi máy chủ bật cache, có thể phải chờ tới 5 phút.
- Người không có quyền tạo bản ghi: **Lưu và Tạo Mới** thành **Lưu và thoát**. Collection chỉ có một bản ghi
  (singleton) luôn ở lại trang.
- Khi bạn không được đọc bản ghi mình vừa tạo, danh sách mở lại thay cho bản ghi đó.
- Trên form trống vừa mở lại sau **Lưu và Tạo Mới**, nút lưu tắt cho tới khi bạn nhập gì đó, nên bấm thừa không tạo bản
  ghi trống.

Phím tắt ở trang bản ghi không đổi theo lựa chọn trên (macOS dùng `⌘` thay cho `Ctrl`):

| Phím | Việc |
| --- | --- |
| `Ctrl` + `S` | Lưu và ở lại bản ghi |
| `Ctrl` + `Shift` + `S` | Lưu và tạo bản ghi mới |

## Liên quan

- API: [liệt kê bản ghi](/docs/api/items#list-items), [tạo bản ghi](/docs/api/items#create-an-item).
- Cấu hình: số bản ghi mặc định và tối đa mỗi trang ở
  [Giới hạn truy vấn và người dùng](/docs/configuration/security#gioi-han-truy-van-va-nguoi-dung).
