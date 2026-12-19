API tùy chỉnh cho admin tạo endpoint HTTP riêng bằng một câu SQL có tham số, ngay trong **Cài đặt**: một báo cáo nối nhiều
bảng, hay một lần cập nhật nhiều bảng trong cùng một transaction, mà không phải viết extension hay flow. Endpoint được
gọi ở `/api/<path>` như mọi route khác của API.

## Bật tính năng

Tính năng tắt mặc định. Người vận hành bật bằng biến
[`BACKOFFICE_CUSTOM_API_ENABLED`](/docs/configuration/data#custom-api)`=true`, cùng một giá trị trên mọi instance. Khi
tắt, `/api/*` và `/backoffice/custom-apis` trả 404 và trang không hiện trong menu.

Tính năng chạy trên Postgres, MySQL và SQLite. Trên loại database khác, trang chỉ nêu lý do và không có nút tạo.

## Ai dùng được

- **Tạo, sửa, xóa, chạy thử**: chỉ admin.
- **Gọi**: người đã đăng nhập (phiên, token tĩnh hoặc [API token](/docs/guides/users#api-token)). Admin luôn gọi được. Người khác
  gọi được khi có ít nhất một access policy nằm trong danh sách **Access policy được gọi** của endpoint; giới hạn IP
  của policy được áp dụng. Phiên share không gọi được.

## Tạo endpoint GET

1. Mở **Cài đặt** → **API tùy chỉnh** (cuối nhóm đầu tiên, dưới **Trạng thái hệ thống**), bấm **Tạo API tùy chỉnh**.
2. Card **Endpoint**: nhập **Tên**, chọn **Method** `GET`, nhập **Path** (ví dụ `/orders/:id`: chữ thường, số, gạch
   ngang, gạch chéo và đoạn `:tên` cho tham số ở path). Cặp method và path là duy nhất.
3. Card **Tham số**: bấm **Thêm tham số** cho mỗi giá trị người gọi gửi lên (xem [Tham số](#tham-so)).
4. Card **Câu SQL**: viết một câu `select`. Giá trị đi vào câu dưới dạng `:tên`, không bao giờ được nối vào chuỗi SQL.
5. Card **Access policy được gọi**: chọn các policy được gọi. Không chọn policy nào thì chỉ admin gọi được.
6. Card **Chạy thử**: nhập giá trị tham số, bấm **Chạy** (xem [Chạy thử](#chay-thu)).
7. Bấm **Lưu**. Lỗi khi lưu hiện ngay dưới ô có lỗi, kèm một thông báo ở đầu trang.

![Form của một endpoint GET: card Endpoint với tên, method GET, path /products/low-stock, trạng thái Đang bật, số dòng trả về 100 và timeout 5 giây; card Tham số với tham số below ở query, kiểu integer, giá trị mặc định 20](./images/custom-apis-1.png)

Trong ô soạn SQL, phím Tab thụt dòng. Muốn rời ô bằng bàn phím: nhấn Esc rồi Tab.

**Số dòng trả về** mặc định 100; `-1` là không giới hạn. **Timeout mỗi câu lệnh** mặc định 5 giây; `-1` là không có
timeout. Câu GET chạy trong transaction chỉ đọc do database thực thi: mọi lệnh ghi trong đó bị database từ chối.

## Tham số

| Ô | Nghĩa |
| --- | --- |
| **Tên** | Chữ thường, số, gạch dưới, bắt đầu bằng chữ. Không trùng `current_user`, `current_role` hay tên một bước. |
| **Vị trí** | `path`, `query`; thêm `body` cho POST và PATCH. Tham số ở path luôn bắt buộc. |
| **Kiểu** | `string`, `integer`, `number`, `boolean`, `uuid`, `date`; `json` chỉ ở body (giá trị đi vào câu nguyên khối). |
| **Danh sách giá trị** | Một mảng của kiểu đơn, dùng trong `in (:tên)`; tối đa 100 phần tử, không ở path. Ở query gửi key lặp lại (`?ids=1&ids=2`). |
| **Bắt buộc**, **Giá trị mặc định** | Tham số không bắt buộc mà người gọi không gửi thì nhận giá trị mặc định, hoặc `null`. |
| **Nhỏ nhất**, **Lớn nhất**, **Độ dài tối đa** | Khoảng giá trị cho số, độ dài tối đa cho chuỗi. |

Mỗi request còn có hai giá trị do máy chủ gán, người gọi không gửi được: `:current_user` (id người gọi) và
`:current_role` (role của người đó, hoặc `null`).

Request thiếu tham số bắt buộc, sai kiểu, ngoài khoảng hoặc có key không khai báo bị từ chối 400 và nêu tên tham số.

## Endpoint POST và PATCH

Chọn **Method** `POST` hoặc `PATCH`: card SQL thành card **Các bước**. Endpoint có từ 1 đến 10 bước, chạy theo thứ tự
trong **một transaction**; một bước lỗi thì mọi bước bị hoàn lại. Không viết `begin`, `commit`, `rollback` hay
`savepoint`: máy chủ giữ transaction. Đổi method không xóa câu SQL hay các bước đang soạn.

- Mỗi bước là một câu `insert`, `update` hoặc `select`. Chưa có câu `delete`.
- Bước `insert`, `update` có **Số dòng bị ảnh hưởng tối thiểu** (mặc định 0) và **tối đa** (mặc định 1, `-1` là không
  giới hạn). Số dòng ra ngoài khoảng thì mọi bước bị hoàn lại và người gọi nhận 400 `CUSTOM_API_STEP_REJECTED` kèm tên
  bước. Nhờ vậy một câu `update` thiếu `where` bị hoàn lại; đặt tối thiểu 1 khi bước phải khớp một dòng (ví dụ trừ tồn
  kho).
- **Cột xuất ra**: bước sau đọc giá trị từ dòng đầu tiên của bước trước bằng `:<tên bước>_<tên cột>`. Bước có cột xuất
  ra mà không trả dòng nào thì mọi bước bị hoàn lại (400 `CUSTOM_API_STEP_NO_ROW`); dòng thiếu một cột đã khai báo cũng
  vậy (400 `CUSTOM_API_STEP_MISSING_COLUMN`).
- Kéo một bước để đổi thứ tự.

Người gọi nhận kết quả của bước cuối: `{ "data": [...] }` khi bước cuối trả dòng, `{ "data": { "affected": <số dòng> } }`
khi không (ví dụ câu `insert` trên MySQL, không có `returning`). Thêm một bước `select` cuối nếu cần cùng một dạng trên
mọi database.

## Chạy thử

Chỉ endpoint GET có chạy thử. **Chạy** chạy câu đang soạn (chưa cần lưu) với giá trị đã nhập, ở chế độ chỉ đọc, tối đa
20 dòng. Kết quả hiện ở hai tab **Bảng** và **JSON** cùng số dòng và thời gian chạy; giá trị rỗng hiện `NULL`. Database
từ chối câu thì khung hiện mã lỗi và thông báo của database. Kết quả không được lưu.

![Card Chạy thử: ô below bằng 20, nút Chạy, tab Bảng với bốn sản phẩm có cột name, sku, stock](./images/custom-apis-2.png)

Ô giá trị của một tham số danh sách nhận các phần tử cách nhau bằng dấu phẩy.

## Gọi endpoint

```bash
curl -H "Authorization: Bearer <token>" https://backoffice.example.com/api/orders/42
```

```bash
curl -X POST -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"product": 7, "qty": 1}' https://backoffice.example.com/api/orders
```

| Trả lời | Khi nào |
| --- | --- |
| 200 | Thành công. |
| 400 | Tham số sai (nêu tên tham số), bước bị từ chối, lỗi unique hoặc khóa ngoại. |
| 401 | Chưa đăng nhập, hoặc phiên share. |
| 403 | Không có policy nào trong danh sách của endpoint. |
| 404 | Không có endpoint đang bật nào khớp method và path, hoặc tính năng tắt. |
| 500 | Lỗi khác của database hoặc hết timeout; chỉ kèm mã lỗi đã lọc, không có thông báo của database. |

Thông báo của database (tên bảng, tên cột, câu SQL) không bao giờ trả cho người gọi; admin thấy nó ở chạy thử và trong log
của máy chủ. Mỗi lần gọi POST, PATCH ghi một dòng log của máy chủ (endpoint, người gọi, số dòng mỗi bước, thời gian, kết
quả), không ghi body hay giá trị tham số. Câu trả lời không vào cache; sau khi một lệnh ghi commit, cache được xóa như
khi ghi qua `/items` (khi `CACHE_AUTO_PURGE` bật).

## Bảng bị chặn

Khi lưu, câu SQL nêu tên một bảng chỉ chứa bí mật (phiên đăng nhập, token, passkey, lịch sử mật khẩu) bị từ chối. Câu có
bảng người dùng hoặc bảng share kèm `*` hay tên một cột bí mật (mật khẩu, token, khóa xác thực hai bước, `auth_data`)
cũng bị từ chối; nối tới bảng người dùng để lấy tên, email vẫn được.

## Giới hạn

- SQL chạy thẳng trên database: bỏ qua quyền theo field, validation, flow, activity, revision và các field đặc biệt
  (uuid, ngày tạo, người tạo, hash). Người viết SQL tự lo phần đó.
- Kết quả được đọc hết vào bộ nhớ: `-1` dòng trên bảng lớn có thể làm API hết bộ nhớ. Khi `QUERY_LIMIT_MAX` được đặt, số
  dòng bị hạ xuống mức đó, cả khi endpoint đặt `-1`.
- Timeout dài hơn timeout của load balancer (300 giây ở cấu hình compose) thì người gọi mất kết nối trước. Timeout `-1`
  để một câu treo giữ connection tới khi database tự dừng nó; câu chạy lâu giữ một connection của pool, nhiều lần gọi
  cùng lúc có thể làm các route khác phải chờ.
- Rate limiter sẵn có tắt mặc định (`RATE_LIMITER_ENABLED`); muốn giới hạn số lần gọi thì người vận hành phải bật.
- Extension endpoint tên `api` không gọi được khi tính năng bật.
- Việc chặn bảng và cột bí mật là chốt chống sơ suất, không phải ranh giới cứng: một câu SQL động hay một view vẫn có thể
  đọc được.
- Khi `MARKETPLACE_TRUST=sandbox`, đây là mức quyền mới cho admin (đọc, ghi thẳng database); vì vậy tính năng tắt mặc
  định.
- Sửa, tắt, xóa một endpoint có hiệu lực trên mọi instance; nếu thông báo giữa các instance bị mất, một instance có thể
  còn phục vụ định nghĩa cũ tối đa 60 giây.
- Giá trị ở path và query nằm trong URL, nên có thể nằm trong log request và log của proxy; dữ liệu nhạy cảm nên gửi ở
  body.

## Đồng bộ môi trường

[Đồng bộ môi trường](/docs/guides/environment-sync) có nhóm **API tùy chỉnh**. Hai môi trường coi là cùng một endpoint khi
cùng method và path; mỗi access policy trong danh sách là một phụ thuộc. Nhóm chỉ đồng bộ được giữa hai database cùng
loại; khác loại thì các dòng của nhóm không chọn được và nêu lý do. Nhóm vẫn đồng bộ khi tính năng đang tắt ở môi trường
đích: endpoint chỉ phục vụ khi bật.

## Liên quan

- API: [liệt kê endpoint tùy chỉnh](/docs/api/backoffice#liet-ke-endpoint-tuy-chinh),
  [chạy thử](/docs/api/backoffice#chay-thu-cau-sql-cua-mot-endpoint-get),
  [gọi một endpoint](/docs/api/backoffice#goi-mot-endpoint-tuy-chinh).
- [Vai trò và policy](/docs/guides/roles-policies), [Đồng bộ môi trường](/docs/guides/environment-sync).
