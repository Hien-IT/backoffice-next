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

Trong ô soạn SQL, phím Tab thụt dòng. Muốn rời ô bằng bàn phím: nhấn Esc rồi Tab. Khi câu có thể sai cú pháp, dưới ô
hiện một gợi ý với dòng, cột và chữ gần chỗ sai, theo loại database của API. Gợi ý không chặn lưu: database mới là bên
quyết định khi câu chạy.

**Số dòng trả về** mặc định 100; `-1` là không giới hạn. **Timeout mỗi câu lệnh** mặc định 5 giây; `-1` là không có
timeout. Câu GET chạy trong transaction chỉ đọc do database thực thi: mọi lệnh ghi trong đó bị database từ chối.

## Tham số

| Ô | Nghĩa |
| --- | --- |
| **Tên** | Chữ thường, số, gạch dưới, bắt đầu bằng chữ. Không trùng `current_user`, `current_role`. |
| **Vị trí** | `path`, `query`; thêm `body` cho POST và PATCH. Tham số ở path luôn bắt buộc. |
| **Kiểu** | `string`, `integer`, `number`, `boolean`, `uuid`, `date`; `json` chỉ ở body (giá trị đi vào câu nguyên khối). |
| **Danh sách giá trị** | Một mảng của kiểu đơn, dùng trong `in (:tên)`; tối đa 100 phần tử, không ở path. Ở query gửi key lặp lại (`?ids=1&ids=2`). |
| **Bắt buộc**, **Giá trị mặc định** | Tham số không bắt buộc mà người gọi không gửi thì nhận giá trị mặc định, hoặc `null`. |
| **Nhỏ nhất**, **Lớn nhất**, **Độ dài tối đa** | Khoảng giá trị cho số, độ dài tối đa cho chuỗi. |

Mỗi request còn có hai giá trị do máy chủ gán, người gọi không gửi được: `:current_user` (id người gọi) và
`:current_role` (role của người đó, hoặc `null`).

Request thiếu tham số bắt buộc, sai kiểu, ngoài khoảng hoặc có key không khai báo bị từ chối 400 và nêu tên tham số.

## Endpoint POST và PATCH

Chọn **Method** `POST` hoặc `PATCH`: card SQL thành card **Các câu lệnh SQL**. Viết từ 1 đến 10 câu cách nhau bằng `;`,
như ở một công cụ SQL. Các câu chạy theo thứ tự trong **một transaction**; một câu lỗi thì mọi câu bị hoàn lại. Không viết
`begin`, `commit`, `rollback` hay `savepoint`: máy chủ giữ transaction.

- Mỗi câu là một câu `insert`, `update` hoặc `select`. Chưa có câu `delete`.
- Cột của dòng đầu tiên một câu trả về là giá trị cho các câu sau, theo tên hoặc alias của cột: `returning id as
  order_id` cho `:order_id`. Trên MySQL (không có `returning`) dùng câu `select last_insert_id() as order_id`. Cột không
  ghi đè tham số đã khai báo hay `:current_user`, `:current_role`.
- Câu dùng một tên mà không câu trước nào trả (ví dụ câu trước không có dòng nào) thì mọi câu bị hoàn lại và người gọi
  nhận 400 `CUSTOM_API_STEP_MISSING_COLUMN` kèm số câu và tên.
- Máy chủ không đếm số dòng bị ảnh hưởng: điều kiện nghiệp vụ (ví dụ còn hàng) nằm trong câu SQL.
- Lỗi khi lưu của một câu ghi "Câu n: ...".

```sql
insert into orders (customer, total) values (:current_user, :total) returning id as order_id;
update stock set qty = qty - 1 where product = :product and qty > 0;
select id, total from orders where id = :order_id
```

Người gọi nhận kết quả của câu cuối: `{ "data": [...] }` khi câu cuối trả dòng, `{ "data": { "affected": <số dòng> } }`
khi không (ví dụ câu `insert` trên MySQL, không có `returning`). Thêm một câu `select` cuối nếu cần cùng một dạng trên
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
| 400 | Tham số sai (nêu tên tham số), câu dùng tên mà không câu trước nào trả, lỗi unique hoặc khóa ngoại. |
| 401 | Chưa đăng nhập, hoặc phiên share. |
| 403 | Không có policy nào trong danh sách của endpoint. |
| 404 | Không có endpoint đang bật nào khớp method và path, hoặc tính năng tắt. |
| 500 | Lỗi khác của database hoặc hết timeout; chỉ kèm mã lỗi đã lọc, không có thông báo của database. |

Thông báo của database (tên bảng, tên cột, câu SQL) không bao giờ trả cho người gọi; admin thấy nó ở chạy thử và trong log
của máy chủ. Mỗi lần gọi POST, PATCH ghi một dòng log của máy chủ (endpoint, người gọi, số dòng mỗi câu, thời gian, kết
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
  để một câu treo giữ connection tới khi database tự dừng nó.
- Trên PostgreSQL và MySQL, các câu chạy trên một pool connection riêng (`BACKOFFICE_CUSTOM_API_DB_POOL_MAX`, mặc định 5
  trên mỗi instance), nên câu chạy lâu không làm các route khác phải chờ. Khi pool đó đầy, lời gọi endpoint tùy chỉnh kế
  tiếp chờ tới lượt: một người gọi nhiều lần câu chậm vẫn làm chậm những người gọi endpoint tùy chỉnh khác. Trên SQLite
  chỉ có một connection cho mọi việc.
- Rate limiter sẵn có tắt mặc định (`RATE_LIMITER_ENABLED`); muốn giới hạn số lần gọi thì người vận hành phải bật.
- Extension endpoint tên `api` không gọi được khi tính năng bật.
- Việc chặn bảng và cột bí mật là chốt chống sơ suất, không phải ranh giới cứng: một câu SQL động hay một view vẫn có thể
  đọc được. Câu trả cả dòng của bảng người dùng hoặc bảng share mà không viết `*` hay tên cột cũng lưu được và trả cả
  hash mật khẩu, token: trên PostgreSQL là `to_jsonb(u)`, `row_to_json(u)`, `u::text` hay `select u`. Với hai bảng này,
  luôn nêu tên từng cột cần lấy.
- Trên PostgreSQL, các tên chỉ superuser của database dùng được bị từ chối khi lưu, cả khi nằm trong chuỗi hay chú
  thích: hàm đọc file của máy chủ (`pg_read_file`, `pg_ls_dir`, `lo_import` và các hàm cùng loại), hàm quản trị máy
  chủ, catalog chứa mật khẩu của role (`pg_authid`, `pg_shadow`), `set_config`, hàm chạy SQL từ một chuỗi
  (`query_to_xml` và các hàm cùng loại, `ts_stat`, `dblink`), tên `U&"..."` và chuỗi `U&'...'`. Đây cũng là chốt chống
  sơ suất: hàm của extension không nằm trong danh sách, nên người vận hành nên cấp cho API một role database không phải
  superuser.
- SQL của một endpoint dài tối đa 20.000 ký tự.
- Cú pháp chỉ một loại database có, và làm cho chữ trong chuỗi hay chú thích chạy được, bị từ chối khi lưu: PostgreSQL
  chuỗi `$$`, chú thích lồng trong chú thích, dấu backtick; MySQL `/*! */`, chú thích `#`, `--` không có dấu cách theo
  sau; SQLite `[tên]`; trên PostgreSQL và MySQL, chuỗi có số lẻ dấu `\` đứng ngay trước dấu nháy hoặc cuối chuỗi (viết
  `\\`).
- Lời gọi POST, PATCH đăng nhập bằng cookie phiên phải gửi `Content-Type: application/json`, cả khi body rỗng; content
  type khác trả 415. Lời gọi bằng token không bị ảnh hưởng.
- Khi `MARKETPLACE_TRUST=sandbox`, đây là mức quyền mới cho admin (đọc, ghi thẳng database); vì vậy tính năng tắt mặc
  định.
- Sửa, tắt, xóa một endpoint có hiệu lực trên mọi instance; nếu thông báo giữa các instance bị mất, một instance có thể
  còn phục vụ định nghĩa cũ tối đa 60 giây.
- Giá trị ở path và query nằm trong URL, nên có thể nằm trong log request và log của proxy; dữ liệu nhạy cảm nên gửi ở
  body.
- Máy chủ không giới hạn số dòng một câu ghi được: câu `update` thiếu `where` chạy trên mọi dòng. Người viết SQL tự đặt
  điều kiện.
- Gợi ý cú pháp đến từ một bộ phân tích chạy trong trình duyệt, không phải từ database: nó có thể báo sai ở cú pháp
  riêng của database, hoặc bỏ sót một lỗi mà database báo.
- MariaDB: câu GET bắt đầu bằng `with` có `order by` có thể trả các dòng sai thứ tự khi **Số dòng trả về** có giới hạn.
  Viết câu không dùng `with`, hoặc thêm `limit` vào chính câu đó. MySQL, Postgres và SQLite không bị.

## Đồng bộ môi trường

[Đồng bộ môi trường](/docs/guides/environment-sync) có nhóm **API tùy chỉnh**. Hai môi trường coi là cùng một endpoint khi
cùng method và path; mỗi access policy trong danh sách là một phụ thuộc. Nhóm chỉ đồng bộ được giữa hai database cùng
loại; khác loại thì các dòng của nhóm không chọn được và nêu lý do. Nhóm vẫn đồng bộ khi tính năng đang tắt ở môi trường
đích: endpoint chỉ phục vụ khi bật.

## Mô tả cho công cụ AI

Muốn một công cụ AI giúp viết SQL và cấu hình endpoint: bấm **Sao chép** ở khối dưới đây, điền phần "CẦN TÔI ĐIỀN", rồi dán
vào công cụ đó. Với admin, dòng loại database đã điền sẵn theo database của API này. Khối này nêu các luật của tính năng để câu trả lời lưu được ngay. Kết quả của công cụ AI
chỉ là bản nháp: chạy thử (GET), đọc lại câu SQL và gọi thử với một tài khoản không phải admin trước khi bật endpoint.

```text
Bạn giúp tôi viết SQL và cấu hình một "API tùy chỉnh" (Custom API) của Backoffice. Theo đúng các luật dưới đây; luật nào không chắc thì hỏi lại tôi, đừng đoán.

CẦN TÔI ĐIỀN
- Loại database: <PostgreSQL | MySQL | SQLite>
- Các bảng và cột liên quan (dán CREATE TABLE hoặc danh sách cột và kiểu): <...>
- API cần làm gì, ai gọi, gửi lên giá trị nào, nhận về gì: <...>

TÍNH NĂNG
- Admin định nghĩa một endpoint HTTP bằng SQL có tham số; endpoint được gọi ở /api/<path>.
- Người gọi phải đăng nhập (phiên, token tĩnh hoặc API token). Admin luôn gọi được; người khác cần ít nhất một access policy nằm trong danh sách của endpoint. Danh sách rỗng: chỉ admin gọi được.
- SQL chạy thẳng trên database: không qua quyền theo field, validation, flow, activity, revision, và không tự điền uuid, ngày tạo, người tạo hay hash. Câu SQL tự làm những việc đó nếu cần.

CÁC Ô CỦA MỘT ENDPOINT
- Tên: bắt buộc.
- Method: GET, POST hoặc PATCH (chưa có DELETE).
- Path: chữ thường, số, "-", "/" và đoạn ":tên" cho tham số ở path, ví dụ /orders/:id. Cặp method và path là duy nhất; hai path chỉ khác tên của đoạn ":tên" cũng tính là trùng.
- Trạng thái: bật hoặc tắt (tắt thì trả 404).
- Số dòng trả về: mặc định 100, -1 là không giới hạn.
- Timeout mỗi câu lệnh (giây): mặc định 5, -1 là không có timeout.
- Access policy được gọi: danh sách policy.

THAM SỐ (mỗi giá trị người gọi gửi lên)
- Tên: khớp ^[a-z][a-z0-9_]*$; không là current_user, current_role, access_token; không trùng nhau.
- Vị trí: path hoặc query; body chỉ ở POST và PATCH. Mỗi đoạn ":tên" của path cần đúng một tham số vị trí path cùng tên và ngược lại; tham số ở path luôn bắt buộc.
- Kiểu: string, integer, number, boolean, uuid, date; json chỉ ở body (đi vào câu nguyên khối).
- Danh sách giá trị: mảng của một kiểu đơn, tối đa 100 phần tử, không ở path, dùng trong "in (:tên)". Ở query gửi key lặp lại: ?ids=1&ids=2.
- Bắt buộc; Giá trị mặc định (không gửi thì nhận giá trị mặc định, hoặc null); Nhỏ nhất, Lớn nhất (số); Độ dài tối đa (chuỗi).
- Key không khai báo, sai kiểu, ngoài khoảng: 400 kèm tên tham số.

VIẾT SQL
- Giá trị chỉ đi vào câu dưới dạng :tên. Không bao giờ nối chuỗi.
- Hai giá trị máy chủ gán cho mỗi request: :current_user (id người gọi), :current_role (role của người đó, hoặc null).
- Mỗi :tên phải là một tham số đã khai báo, :current_user, :current_role, hoặc (POST, PATCH) một cột mà một câu đứng trước trả về.
- Không dùng "?" làm placeholder. PostgreSQL: dấu ? thật viết \? ở mọi chỗ, kể cả trong chuỗi. MySQL, SQLite: ? chỉ được nằm trong chuỗi hoặc chú thích.
- Không viết :tên: hay ??. PostgreSQL: không đặt tên một tham số ngay sau :: (ví dụ ::status).
- Từ bị cấm ở mọi câu: begin, commit, rollback, savepoint, release, delete, truncate, drop, alter, create, grant, revoke, into outfile, into dumpfile. Máy chủ tự giữ transaction.
- Cũng bị từ chối: PostgreSQL chuỗi $$, chú thích lồng nhau, dấu backtick; MySQL /*! */, chú thích #, -- không có dấu cách theo sau; SQLite [tên]; PostgreSQL và MySQL: chuỗi có số lẻ dấu \ đứng ngay trước dấu nháy hoặc cuối chuỗi. PostgreSQL: không dùng U&"..." hay U&'...', không set_config, không hàm đọc file hay quản trị máy chủ (pg_read_file, pg_ls_dir, lo_import, ...), không pg_authid hay pg_shadow, không query_to_xml, ts_stat hay dblink. SQL dài tối đa 20.000 ký tự.
- Không dùng bảng chỉ chứa bí mật (phiên đăng nhập, token, passkey, lịch sử mật khẩu). Với bảng người dùng và bảng share: không dùng * và không dùng cột bí mật (password, token, tfa_secret, auth_data); lấy tên, email thì được.

GET
- Đúng một câu select (câu bắt đầu bằng with được, nhưng bên trong không có insert, update).
- Chạy trong transaction chỉ đọc; máy chủ bọc thêm limit theo Số dòng trả về.
- Trả về { "data": [ ...các dòng... ] }.

POST, PATCH
- Một script từ 1 tới 10 câu insert, update hoặc select, cách nhau bằng ";", chạy theo thứ tự trong một transaction; một câu lỗi thì mọi câu bị hoàn lại.
- Các cột của dòng đầu tiên một câu trả về là giá trị cho các câu sau, theo tên hoặc alias của cột: "returning id as order_id" cho :order_id. MySQL không có returning: thêm câu "select last_insert_id() as order_id". Cột không ghi đè tham số hay :current_user, :current_role.
- Một câu dùng :tên mà không câu trước nào trả cột đó (ví dụ câu trước không có dòng nào): mọi câu bị hoàn lại, 400 CUSTOM_API_STEP_MISSING_COLUMN.
- Máy chủ không giới hạn số dòng bị ảnh hưởng: điều kiện nghiệp vụ (ví dụ còn hàng) nằm trong câu
  SQL.
- Trả về kết quả của câu cuối: { "data": [...] } khi câu cuối trả dòng; { "data": { "affected": n } } khi câu cuối là insert, update không trả dòng; { "data": [] } khi select không có dòng.

MÃ TRẢ LỜI
- 400 tham số sai, lỗi unique hoặc khóa ngoại; 401 chưa đăng nhập; 403 không có policy phù hợp; 404 không có endpoint đang bật khớp method và path; 415 lời gọi POST, PATCH đăng nhập bằng cookie phiên không có Content-Type: application/json; 500 lỗi khác của database hoặc hết timeout (chỉ có mã lỗi, không có thông báo của database).

HÃY TRẢ VỀ
1. Method, Path, Số dòng trả về, Timeout.
2. Bảng tham số: Tên, Vị trí, Kiểu, Danh sách giá trị, Bắt buộc, Mặc định, Nhỏ nhất, Lớn nhất, Độ dài tối đa.
3. Câu SQL (GET) hoặc script (POST, PATCH), đúng cú pháp của loại database đã chọn.
4. Một lệnh curl mẫu (header Authorization: Bearer <token>).
5. Các giả định và những điều tôi cần kiểm lại.
```

## Liên quan

- API: [liệt kê endpoint tùy chỉnh](/docs/api/backoffice#liet-ke-endpoint-tuy-chinh),
  [chạy thử](/docs/api/backoffice#chay-thu-cau-sql-cua-mot-endpoint-get),
  [gọi một endpoint](/docs/api/backoffice#goi-mot-endpoint-tuy-chinh).
- [Vai trò và policy](/docs/guides/roles-policies), [Đồng bộ môi trường](/docs/guides/environment-sync).
