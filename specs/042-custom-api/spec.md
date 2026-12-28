# Feature Specification: Custom API (endpoint HTTP do admin định nghĩa bằng câu SQL có tham số)

**Feature Branch**: `042-custom-api` (làm trên `main` như 012–041, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api`)
**Created**: 2026-12-19
**Status**: Draft (spec và clarify 2026-12-19, 5 câu: có tham số mảng kiểu đơn, câu trả lời `affected` khi bước cuối
không trả dòng, thêm kiểu `json` ở body, path chỉ khác tên đoạn tham số là trùng và đoạn chữ thắng, endpoint tắt trả 404;
clarify lần 2 cùng ngày, 5 câu: chạy thử qua các kiểm của bước lưu, chưa đăng nhập luôn 401, `access_token` ở query dùng
được, vendor khác thì quản lý 503 và `/api/*` 404, ô số dòng trả về áp cho cả POST và PATCH; plan và bốn checklist cùng ngày,
câu chữ sửa theo checklist: FR-022, FR-032, FR-034, FR-044, FR-050, FR-052, G-3, SC-002, SC-005..SC-008, SC-010, ba Edge
Cases, một Assumption; chủ dự án duyệt 23 điểm của plan cùng ngày, xem Clarifications "duyệt 23 điểm của plan"; sáu khác biệt D-237..D-237.5 được duyệt cùng ngày; bốn điểm chốt sau `/speckit.analyze` cùng ngày, xem Clarifications; lượt 1 của implement (đo, API đọc, parity phần đọc) cùng ngày; lượt 2 (API ghi, xóa policy gỡ id, nhóm `endpoints` của Environment Sync, parity phần ghi, ca sync, deploy 3 replica) cùng ngày, xem tasks.md; recipe Q-60 và bảng chuỗi được design owner duyệt cùng ngày, xem Clarifications "duyệt Q-60"; lượt 3 (web, docs, ảnh docs:shots, ghi chú ở spec 020, 025, 032) cùng ngày, xem tasks.md; D-237..D-237.5 đã duyệt; còn kịch bản tay của quickstart (T107); đổi của chủ dự án 2026-12-21: POST, PATCH viết một
script nhiều câu thay cho các bước, không còn khoảng số dòng, gợi ý lỗi cú pháp ở form, xem Clarifications "đổi 2026-12-21")
**Input**: User description: "Feature 042: Custom API, endpoint HTTP do admin định nghĩa bằng câu SQL có tham số; chỉ
Backoffice. Bối cảnh: muốn có một API đọc hoặc ghi dữ liệu theo câu query riêng (join, báo cáo, cập nhật nhiều bảng
trong một transaction) thì hiện phải viết extension endpoint hoặc flow. Chủ dự án muốn admin cấu hình ngay trong
Settings: path của API, câu SQL có tham số, kết quả mẫu cho GET, và an toàn trước tấn công từ bên ngoài. Mục tiêu: 1.
Bật tắt bằng BACKOFFICE_CUSTOM_API_ENABLED [...]. 2. Trang Settings > Custom APIs, chỉ admin [...]. 3. Path /api/<path>
[...]. 4. Tham số có khai báo, chỉ đi vào SQL dưới dạng tham số đặt tên [...]. 5. :current_user, :current_role [...]. 6.
GET chỉ đọc, số dòng, timeout [...]. 7. Chạy thử cho GET [...]. 8-11. POST, PATCH nhiều bước trong một transaction,
khoảng số dòng bị ảnh hưởng, giá trị giữa các bước [...]. 12-13. Quyền gọi và mã trả lời [...]. 14-15. Bảo vệ bảng nhạy
cảm và kiểm khi lưu [...]. 16-18. Ghi vết, cache, rate limit [...]. 19. Environment Sync [...]. 20. Xóa access policy
[...]. 21. Nhiều instance [...]. 22. Postgres, MySQL, SQLite và các giới hạn [...]. Khác biệt với Directus ghi từ D-237
[...]. Ngoài phạm vi: method DELETE và câu delete; endpoint public; query builder JavaScript; ghi qua ItemsService; chạy
thử cho POST và PATCH; rate limit riêng; ghi activity; stream; role database riêng; tự sinh OpenAPI; GraphQL; lịch sử
phiên bản; màn tương ứng trên Directus app." (bản đầy đủ: khối `/speckit.specify` trong
`docs/speckit/042-custom-api.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution (3.4.0): bảng mới `backoffice_endpoints` đi qua migration riêng của Backoffice (Nguyên tắc II:
  chỉ bảng `backoffice_*`, chỉ `up`, mọi vendor, chạy lại được); biến `BACKOFFICE_CUSTOM_API_ENABLED` mang tiền tố
  `BACKOFFICE_` (Nguyên tắc VIII, như D-236); route mới ghi là khác biệt theo Nguyên tắc X.
- Không dependency mới.
- 22 mục tiêu và danh sách ngoài phạm vi: chủ dự án chốt 2026-12-19 (bảng "Quyết định của chủ dự án" cuối
  `docs/speckit/042-custom-api.md`). Tên bảng và tên route quản lý được duyệt cùng D-237, D-237.2;
  mục nào trong spec còn ghi "đề xuất" là mặc định chưa được hỏi riêng.
- Khác biệt D-237..D-237.5: chủ dự án kiêm tech lead duyệt cả sáu dòng ngày 2026-12-19 (Nguyên tắc X), nên điều kiện của
  điểm 19 của plan cho lượt 1 đã đạt. Recipe design-system Q-60: design owner duyệt
  ngày 2026-12-19 sau lượt 2 (cả 15 câu theo đề xuất), nên cổng của lượt 3 đã mở.
- Hành vi trên Postgres và MySQL (chỉ đọc, timeout, số dòng bị ảnh hưởng, nhiều câu lệnh) chưa đo; lượt 1 đo trước khi
  viết code phụ thuộc vào nó. Kết quả đo khác với spec thì dừng và báo chủ dự án.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin tạo endpoint GET, chạy thử và cho user gọi (Priority: P1) 🎯 MVP

Đội vận hành cần một API trả doanh thu theo tháng của một khách hàng (join ba bảng). Hôm nay phải viết extension
endpoint và triển khai lại. Với 042, admin mở Settings > Custom APIs, tạo endpoint GET `/api/reports/revenue/:customer`,
khai báo tham số `customer` (path, uuid, bắt buộc) và `year` (query, integer, mặc định năm nay, từ 2000 tới 2100), viết
câu `select` dùng `:customer` và `:year`, nhập giá trị thử và bấm chạy thử: bảng kết quả và JSON hiện ngay trong form
cùng thời gian chạy. Admin chọn access policy "Kế toán" được gọi, lưu, bật endpoint. Một user có policy đó gọi
`GET /api/reports/revenue/<id>?year=2026` và nhận `{ "data": [...] }`.

**Why this priority**: đây là giá trị cốt lõi: một API đọc theo query riêng mà không viết code, không triển khai lại.

**Independent Test**: với cờ bật, admin tạo một endpoint GET có một tham số, chạy thử thấy dòng dữ liệu, lưu; một user
có policy trong danh sách gọi endpoint và nhận đúng dữ liệu của câu `select`.

**Acceptance Scenarios**:

1. **Given** cờ bật và người xem là admin, **When** mở Settings, **Then** có dòng menu "Custom APIs"; trang hiện danh
   sách endpoint với tên, method, path, trạng thái.
2. **Given** form tạo endpoint GET với câu `select` đang soạn và chưa lưu, **When** admin nhập giá trị tham số và bấm
   chạy thử, **Then** form hiện tối đa 20 dòng kết quả dạng bảng và dạng JSON, cùng thời gian chạy; không có gì được
   lưu.
3. **Given** câu đang soạn lỗi cú pháp hoặc trỏ tới bảng không tồn tại, **When** chạy thử, **Then** admin thấy thông báo
   lỗi của database trong form.
4. **Given** endpoint GET đã lưu và đang bật, **When** một user có ít nhất một access policy trong danh sách của
   endpoint gọi đúng method và path với tham số hợp lệ, **Then** nhận 200 với `{ "data": [...] }`, các dòng đúng với câu
   `select`.
5. **Given** endpoint có số dòng trả về mặc định, **When** câu `select` cho ra 250 dòng, **Then** người gọi nhận 100
   dòng; khi admin đặt 500 thì nhận 250; khi đặt -1 thì nhận mọi dòng.
6. **Given** câu SQL dùng `:current_user` và `:current_role`, **When** hai user khác nhau gọi, **Then** mỗi người nhận
   kết quả theo id và role của chính mình; người gọi không truyền được hai giá trị này.
7. **Given** tham số có giá trị mặc định và người gọi không gửi nó, **When** gọi, **Then** câu SQL chạy với giá trị mặc
   định.
8. **Given** admin sửa câu SQL hoặc tắt endpoint, **When** lưu, **Then** lần gọi kế tiếp dùng định nghĩa mới; endpoint
   tắt không còn phục vụ.
9. **Given** admin xóa endpoint, **When** gọi lại path đó, **Then** nhận 404.

---

### User Story 2 - Người gọi không vượt được quyền và không chèn được SQL (Priority: P1)

Endpoint được gọi từ bên ngoài, nên mọi giá trị người gọi gửi đều không đáng tin. Người chưa đăng nhập, người không có
policy, người gửi tham số lạ hay chuỗi chứa SQL đều phải bị từ chối hoặc vô hại, và câu trả lời lỗi không được lộ cấu
trúc database.

**Why this priority**: yêu cầu "an toàn trước tấn công từ bên ngoài" là điều kiện để tính năng được bật ở môi trường
thật; thiếu nó thì US1 không dùng được.

**Independent Test**: gọi một endpoint GET đã lưu lần lượt: không token, bằng phiên share, bằng user không có policy,
với tham số thiếu, sai kiểu, ngoài khoảng, key lạ, và với giá trị chuỗi chứa `'; delete from ...`; đối chiếu mã trả lời
và kiểm dữ liệu không đổi.

**Acceptance Scenarios**:

1. **Given** cờ bật, **When** người chưa đăng nhập gọi một endpoint, một endpoint đang tắt hoặc một path `/api/...` không
   tồn tại, **Then** cả ba nhận cùng câu trả lời 401.
2. **Given** một phiên share, **When** gọi một endpoint, **Then** nhận 401 như người chưa đăng nhập; không câu SQL nào
   chạy.
3. **Given** user đã đăng nhập không có policy nào trong danh sách của endpoint và không phải admin, **When** gọi,
   **Then** nhận 403.
4. **Given** admin, **When** gọi endpoint có danh sách policy rỗng, **Then** gọi được.
5. **Given** policy của user có giới hạn IP và request tới từ IP ngoài giới hạn, **When** gọi, **Then** policy đó không
   được tính; user không còn policy nào khớp thì nhận 403.
6. **Given** path hoặc method không khớp endpoint nào, **When** người đã đăng nhập gọi, **Then** nhận 404.
7. **Given** request thiếu tham số bắt buộc, sai kiểu, ngoài khoảng giá trị, quá độ dài tối đa, hoặc có key không khai
   báo, **When** gọi, **Then** nhận 400 nêu tên tham số; không câu SQL nào chạy.
8. **Given** tham số kiểu string, **When** người gọi gửi một chuỗi chứa dấu nháy và lệnh SQL, **Then** chuỗi được dùng
   như một giá trị; không lệnh nào trong chuỗi được chạy và dữ liệu không đổi.
9. **Given** endpoint GET mà admin đã lưu một câu có tác dụng ghi lọt qua bước kiểm khi lưu, **When** gọi, **Then**
   database từ chối lệnh ghi, người gọi nhận lỗi chỉ kèm mã lỗi đã lọc, dữ liệu không đổi.
10. **Given** câu SQL lỗi khi chạy (bảng bị xóa, chia cho 0) hoặc quá timeout, **When** gọi, **Then** nhận 500 chỉ kèm
    mã lỗi đã lọc; câu trả lời không chứa tên bảng, tên cột hay câu SQL; log của máy chủ có đủ thông báo.
11. **Given** user dùng static token hoặc API token có tên (037), **When** gọi, **Then** quyền gọi được xét như phiên
    đăng nhập của user đó.
12. **Given** người gọi gửi `current_user` hoặc `current_role` ở query hay body, **When** gọi, **Then** bị từ chối 400
    như key không khai báo; giá trị dành riêng không đổi.

---

### User Story 3 - Admin tạo endpoint ghi nhiều câu trong một transaction (Priority: P2)

Admin cần một API "đặt hàng": tạo dòng đơn hàng, rồi trừ tồn kho. Admin tạo endpoint POST `/api/orders` và viết một
script như ở một công cụ SQL: câu `insert ... returning id as order_id;` rồi câu `update` trừ tồn kho `where id =
:order_id`. Người gọi nhận kết quả của câu cuối. Điều kiện nghiệp vụ (ví dụ hết hàng) do câu SQL quyết định: máy chủ
không đếm số dòng bị ảnh hưởng (đổi 2026-12-21).

**Why this priority**: mở rộng US1 sang ghi; có giá trị lớn nhưng US1 và US2 đứng được một mình.

**Independent Test**: tạo endpoint POST hai câu như trên; gọi (hai bảng đổi, nhận kết quả câu cuối); làm câu 2 lỗi
(không bảng nào đổi).

**Acceptance Scenarios**:

1. **Given** form của endpoint POST hoặc PATCH, **When** admin viết SQL, **Then** có một ô SQL nhận từ 1 tới 10 câu
   cách nhau bằng `;`.
2. **Given** endpoint hai câu hợp lệ, **When** gọi với body hợp lệ, **Then** hai câu chạy theo thứ tự trong một
   transaction, được commit, và câu trả lời là kết quả của câu cuối (các dòng câu cuối trả về, hoặc số dòng bị ảnh
   hưởng khi câu cuối không trả dòng nào).
3. **Given** câu 1 trả cột `order_id` (tên cột hoặc alias), **When** câu 2 dùng `:order_id`, **Then** giá trị lấy từ
   dòng đầu tiên của kết quả câu 1.
4. **Given** câu 3 dùng `:found_id` mà không câu trước nào trả cột đó (câu trước không trả dòng nào), **When** gọi,
   **Then** mọi câu bị rollback và người gọi nhận 400 `CUSTOM_API_STEP_MISSING_COLUMN` kèm số câu và tên.
5. **Given** một câu `update` thiếu `where`, **When** gọi, **Then** câu chạy như viết (máy chủ không giới hạn số dòng
   bị ảnh hưởng; Giới hạn G-10).
6. **Given** câu trả cột trùng tên một tham số đã khai báo hoặc `current_user`, `current_role`, **When** câu sau dùng
   tên đó, **Then** câu sau nhận giá trị của tham số, không nhận giá trị của cột.
7. **Given** câu 2 gây lỗi unique hoặc khóa ngoại, **When** gọi, **Then** câu 1 bị rollback và người gọi nhận 400 như
   lỗi cùng loại ở các route khác.
8. **Given** admin gõ một câu sai cú pháp, **When** đang soạn, **Then** form hiện gợi ý dòng, cột và chữ gần chỗ sai
   theo loại database; gợi ý không chặn lưu.
9. **Given** một lần gọi POST hoặc PATCH, **When** nó commit hoặc rollback, **Then** log của máy chủ có đúng một dòng với
   endpoint, method, path, user, IP, số dòng bị ảnh hưởng của từng câu, thời gian chạy và kết quả; dòng log không chứa
   body hay giá trị tham số; không có dòng activity hay revision mới.
10. **Given** form của endpoint POST hoặc PATCH, **When** admin tìm nút chạy thử, **Then** không có.
11. **Given** tham số vị trí body, **When** người gọi gửi JSON có đúng các key đã khai báo, **Then** giá trị được dùng
    như tham số đặt tên; key lạ trong body bị 400.

---

### User Story 4 - Định nghĩa sai hoặc nguy hiểm bị chặn khi lưu (Priority: P2)

Admin là người được tin nhưng có thể sơ suất: dán hai câu lệnh vào một ô, viết `delete`, dùng `select *` trên
`directus_users`, gõ sai tên tham số. Bước lưu chặn những lỗi này và nói rõ ở đâu, vì sao.

**Why this priority**: giảm sai sót của người viết SQL; không phải ranh giới bảo mật cứng (xem Giới hạn G-6).

**Independent Test**: lần lượt lưu các định nghĩa sai theo từng luật và kiểm rằng mỗi lần đều bị từ chối, lỗi nêu đúng ô
hoặc bước và lý do; lưu một câu join tới `directus_users` lấy tên và email thì được.

**Acceptance Scenarios**:

1. **Given** một ô SQL chứa hai câu lệnh, **When** lưu, **Then** bị từ chối, lỗi nêu ô hoặc bước đó.
2. **Given** endpoint GET với câu không phải `select`, hoặc một bước không phải `insert`, `update`, `select`, **When**
   lưu, **Then** bị từ chối kèm lý do.
3. **Given** câu SQL có `delete`, `begin`, `commit`, `rollback` hoặc `savepoint` là câu lệnh, **When** lưu, **Then** bị
   từ chối.
4. **Given** câu SQL nêu `directus_sessions`, `backoffice_tokens`, `backoffice_passkeys` hoặc
   `backoffice_password_history`, **When** lưu, **Then** bị từ chối.
5. **Given** câu SQL có `directus_users` hoặc `directus_shares` kèm dấu `*` hoặc tên một cột bí mật, **When** lưu,
   **Then** bị từ chối; câu join tới `directus_users` chỉ lấy `first_name`, `last_name`, `email` thì lưu được.
6. **Given** câu SQL dùng `:name` không phải tham số đã khai báo, giá trị dành riêng hay một từ có trong câu đứng trước
   của script, **When** lưu, **Then** bị từ chối, lỗi nêu tên đó và số câu dùng nó.
7. **Given** hai tham số trùng tên, hoặc một tham số tên `current_user` hay `current_role`, **When** lưu, **Then** bị
   từ chối.
8. **Given** path có ký tự ngoài chữ thường, số, gạch ngang, gạch chéo và đoạn `:name`, hoặc cặp method và path đã có,
   **When** lưu, **Then** bị từ chối.
9. **Given** path có đoạn `:name` không có tham số vị trí path cùng tên, hoặc ngược lại, **When** lưu, **Then** bị từ
   chối.
10. **Given** người không phải admin, **When** đọc danh sách, tạo, sửa, xóa hay chạy thử endpoint, **Then** bị từ chối;
    không có dòng menu.

---

### User Story 5 - Tính năng tắt mặc định và chỉ chạy trên database được hỗ trợ (Priority: P2)

Custom API cho admin quyền đọc ghi thẳng database, một mức quyền mà ở môi trường `MARKETPLACE_TRUST=sandbox` admin chưa
có. Vì vậy người vận hành phải chủ động bật bằng biến môi trường; khi chưa bật, tính năng như không tồn tại.

**Why this priority**: quyết định bật là của người vận hành hạ tầng, không của admin trong app.

**Independent Test**: khởi động không có biến: `/api/x` và `/backoffice/custom-apis` trả 404 cho admin, Settings không có
dòng menu; đặt biến `true` và khởi động lại: trang hiện, endpoint phục vụ.

**Acceptance Scenarios**:

1. **Given** biến không được đặt hoặc khác `true`, **When** ai đó (kể cả admin) gọi `/api/*` hoặc
   `/backoffice/custom-apis`, **Then** nhận 404 như route không tồn tại.
2. **Given** biến tắt, **When** admin mở Settings, **Then** không có dòng menu "Custom APIs"; mở thẳng URL của trang thì
   không vào được trang.
3. **Given** biến tắt và trong database đã có định nghĩa endpoint, **When** gọi endpoint, **Then** 404; định nghĩa còn
   nguyên và phục vụ lại khi bật.
4. **Given** biến bật trên database không phải Postgres, MySQL, SQLite, **When** admin mở trang hoặc gọi API quản lý,
   **Then** API quản lý trả 503 kèm lý do và trang hiện lý do "database này không được hỗ trợ"; không endpoint nào phục
   vụ (`/api/*` trả 404 cho người đã đăng nhập).
5. **Given** biến bật và có extension endpoint tên `api`, **When** gọi `/api/...`, **Then** Custom API trả lời;
   extension đó không gọi được (Giới hạn G-5).

---

### User Story 6 - Đồng bộ giữa môi trường, nhiều instance và xóa policy (Priority: P3)

Admin soạn endpoint ở staging rồi kéo sang production bằng Environment Sync (032). Production chạy nhiều replica. Khi
một access policy bị xóa, endpoint không được giữ id mồ côi.

**Why this priority**: cần cho vận hành thật nhưng US1 tới US5 dùng được ở một môi trường, một instance.

**Independent Test**: tạo endpoint ở nguồn, so sánh và áp dụng ở đích, gọi endpoint ở đích; trên 3 replica tạo endpoint ở
replica này và gọi ở replica khác; xóa một policy rồi đọc lại danh sách policy của endpoint.

**Acceptance Scenarios**:

1. **Given** nguồn và đích cùng loại database, **When** so sánh với nhóm endpoint được chọn, **Then** endpoint cùng
   method và path được coi là một; endpoint chỉ có ở nguồn hiện là thêm mới, khác nội dung hiện là thay đổi.
2. **Given** endpoint ở nguồn có policy mà đích không có, **When** so sánh, **Then** policy đó được báo là phụ thuộc còn
   thiếu.
3. **Given** nguồn và đích khác loại database, **When** so sánh hoặc áp dụng nhóm endpoint, **Then** nhóm này bị từ chối
   kèm lý do; các nhóm khác không bị ảnh hưởng.
4. **Given** cờ tắt ở đích, **When** áp dụng nhóm endpoint, **Then** định nghĩa được ghi; endpoint chưa phục vụ tới khi
   bật cờ.
5. **Given** file export của 032, **When** xuất với nhóm endpoint, **Then** file có nhóm này và đích nhập được như nguồn
   qua URL.
6. **Given** 3 replica, **When** admin tạo, sửa, xóa, bật hoặc tắt endpoint ở một replica, **Then** các replica khác
   phục vụ theo định nghĩa mới mà không khởi động lại.
7. **Given** một access policy nằm trong danh sách của hai endpoint, **When** policy bị xóa, **Then** id của nó biến mất
   khỏi cả hai danh sách; endpoint không còn policy nào thì chỉ admin gọi được.

---

### User Story 7 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung database và Redis. Tính năng mới không được làm Directus chạy khác đi.

**Why this priority**: Nguyên tắc II và III; điều kiện để triển khai cạnh Directus.

**Independent Test**: bộ đối chiếu gọi các route mới ở hai app; đọc `/collections`, `/fields`, OpenAPI và GraphQL của
hai app sau khi tính năng bật và có endpoint.

**Acceptance Scenarios**:

1. **Given** Directus trên cùng database, **When** gọi `/api/*` và `/backoffice/custom-apis`, **Then** Directus trả 404.
2. **Given** tính năng bật và có endpoint, **When** so `/collections`, `/fields`, OpenAPI, GraphQL của hai app, **Then**
   không lệch gì ngoài quy tắc bảng `backoffice_*` đã có từ 022.
3. **Given** một endpoint GET được gọi nhiều lần, **When** đọc response cache dùng chung với Directus, **Then** không có
   câu trả lời nào của `/api/*` hay `/backoffice/custom-apis` trong đó.
4. **Given** `CACHE_AUTO_PURGE` bật, **When** một lệnh ghi commit, **Then** response cache dùng chung được xóa như sau
   một lệnh ghi ở `/items`; lệnh bị rollback không xóa; khi `CACHE_AUTO_PURGE` tắt thì không xóa.
5. **Given** app Backoffice trỏ vào API Directus, **When** admin mở Settings, **Then** không có dòng menu "Custom APIs".

---

### Edge Cases

- Hai endpoint có path cùng hình dạng (`/orders/:id` và `/orders/:code`, cùng method): trùng, bị từ chối khi lưu.
  `/orders/recent` cạnh `/orders/:id`: lưu được, đoạn chữ thắng đoạn tham số khi so khớp (FR-011, FR-011a). Hệ quả:
  khi `/orders/recent` đang bật, giá trị `recent` không tới được endpoint `/orders/:id` (đang tắt thì tới được, FR-008).
- Environment Sync: nguồn có `/orders/:id`, đích có `/orders/:code` cùng method: khóa khác nhau nên hiện là thêm mới,
  nhưng lúc áp dụng bị bước kiểm khi lưu từ chối vì trùng path; lý do được báo (FR-048).
- `access_token` ở query là cách API nhận token, không phải tham số của endpoint: không tính là key không khai báo và
  không khai báo được tham số tên `access_token` (FR-014a).
- Path có hoặc không có dấu gạch chéo cuối: coi là một (mặc định của guide).
- Cùng path, khác method (GET và POST `/api/orders`): hai endpoint riêng.
- Endpoint `/orders/recent` đang tắt cạnh `/orders/:id` đang bật: request tới `/orders/recent` được `/orders/:id` phục
  vụ với `id` là `recent` (chốt 2026-12-19 sau `/speckit.analyze`: endpoint tắt không tham gia so khớp, FR-008). Hệ quả:
  bật hoặc tắt một endpoint có đoạn chữ làm đổi endpoint trả lời path đó; trang hướng dẫn nêu điều này.
- Tham số boolean, integer, number ở query và path tới dưới dạng chuỗi: được đổi sang kiểu đã khai báo rồi mới kiểm
  khoảng; chuỗi không đổi được thì 400.
- Tham số không bắt buộc, không có mặc định và người gọi không gửi: câu SQL nhận `null`.
- Tham số mảng: một phần tử sai kiểu hoặc ngoài khoảng thì cả request bị 400 nêu tên tham số; quá số phần tử tối đa thì
  400; tham số mảng không bắt buộc mà người gọi không gửi thì câu SQL nhận `null` (`in (null)` không khớp dòng nào).
- Một câu dùng `:name` mà không câu trước nào trả cột đó (câu trước không trả dòng, hoặc trả cột tên khác): rollback,
  400 `CUSTOM_API_STEP_MISSING_COLUMN` kèm số câu và tên (đổi 2026-12-21).
- Câu cuối là `insert` hoặc `update` không trả dòng nào (ví dụ MySQL không có `RETURNING`): câu trả lời là
  `{ "data": { "affected": <số dòng> } }` (FR-036). Cùng một định nghĩa vì thế có thể trả hai dạng trên hai database
  khác nhau; sync đã bị từ chối khi khác loại database (FR-060).
- Timeout tính cho từng câu lệnh: endpoint 10 bước với timeout 5 giây có thể chạy tới khoảng 50 giây.
- Người gọi ngắt kết nối khi câu lệnh đang chạy: câu lệnh bị hủy; với lệnh ghi thì transaction rollback (mặc định của
  guide; lượt 1 đo). Trên Postgres, MySQL connection đó bị bỏ khỏi pool trước khi gửi lệnh hủy, để lệnh hủy không trúng
  request khác dùng lại connection (audit 2026-12-21).
- Định nghĩa bị sửa trong lúc một request đang chạy: request đó chạy với định nghĩa lúc nó bắt đầu (chốt 2026-12-19, điểm 2 của plan).
- Hai request cùng gọi một endpoint ghi và khóa lẫn nhau (deadlock): database hủy một bên; bên đó rollback và nhận 500
  kèm mã lỗi đã lọc [Inference, lượt 1 đo].
- Câu SQL có tên cột của bảng khác trùng tên cột bí mật (ví dụ `orders.token`) và có join tới `directus_users`: bị từ
  chối khi lưu vì luật chỉ xét tên; admin đổi tên trong câu (ví dụ dùng view) hoặc bỏ join. Đây là chốt thô, chấp nhận.
- Tên bảng bị chặn nằm trong chuỗi hay chú thích của câu SQL: vẫn bị từ chối (luật xét văn bản; chốt 2026-12-19, điểm 10 của plan)
- Policy trong danh sách của endpoint bị xóa ở Directus (cùng DB): id mồ côi còn trong danh sách, không khớp user nào;
  không gây lỗi. Trạng thái của Environment Sync bỏ id không có trong `directus_policies` của nguồn; form bỏ id lạ khi
  nạp, lần lưu sau ghi danh sách sạch (chốt 2026-12-19, điểm 22 của plan).
- `QUERY_LIMIT_MAX` được đặt: số dòng trả về bị hạ xuống mức đó, cả khi endpoint đặt -1 hay số lớn hơn, như `/items`
  (mặc định của guide).
- `HEAD` và `OPTIONS` tới `/api/*`: theo cách API đang xử lý các route khác (mặc định của guide; plan đọc code).
- Snapshot schema (`/schema/snapshot`) không chứa bảng định nghĩa endpoint, như các bảng `backoffice_*` khác
  [Inference, kiểm bằng test có sẵn].
- Nâng cấp cuốn chiếu: replica chưa có 042 trả 404 cho route mới [Inference]; hết khi mọi replica lên bản mới.
- Admin bị giáng quyền trong lúc form đang mở: lần lưu hoặc chạy thử kế tiếp bị từ chối.
- Chạy thử một câu chạy lâu: bị dừng theo timeout đang nhập trong form; admin thấy lỗi timeout.
- Tham số ở query trùng tên một key query chung của API (`filter`, `limit`, `sort`, `fields`, …): lưu được (chốt 2026-12-19, điểm 6 của plan);
  middleware query chung của API chạy trước endpoint và có thể từ chối giá trị sai dạng của nó [Unverified, research
  M-15]. Trang hướng dẫn nêu điều này.
- Hai admin sửa cùng một endpoint: người lưu sau thắng, không phát hiện xung đột, như các form Settings khác.
- Các replica có giá trị cờ khác nhau: cấu hình sai; mỗi request được trả lời theo replica nhận nó (404 hoặc phục vụ),
  không có kiểm chéo. README deploy ghi cờ phải giống nhau trên mọi replica.
- `CACHE_AUTO_PURGE` tắt (mặc định): dữ liệu ghi qua endpoint chỉ hiện ở các câu trả lời đã nằm trong response cache sau
  khi cache hết hạn, như sau một lệnh ghi ở `/items` (FR-055) [Inference từ bảng hiện trạng dòng 6].

## Requirements *(mandatory)*

### Functional Requirements

**Bật tắt và database được hỗ trợ**

- **FR-001**: Tính năng PHẢI tắt mặc định và chỉ bật khi biến môi trường `BACKOFFICE_CUSTOM_API_ENABLED` là `true`.
- **FR-002**: Khi tắt, mọi request tới `/api/*` và `/backoffice/custom-apis` PHẢI nhận 404 như route không tồn tại, với
  mọi người gọi kể cả admin; trang Settings > Custom APIs và dòng menu của nó PHẢI ẩn. Ngoại lệ (chốt 2026-12-19, điểm 18 của plan):
  khi tắt, `/api/*` được trả lời như trước 042 (SC-015), nên một extension endpoint tên `api` vẫn trả lời; không có
  extension đó thì 404.
- **FR-003**: Định nghĩa đã lưu PHẢI còn nguyên khi tính năng tắt và phục vụ lại khi bật.
- **FR-004**: Tính năng PHẢI chạy trên Postgres, MySQL và SQLite. Trên vendor khác, khi cờ bật (chốt clarify 2026-12-19
  lần 2 câu 4): `/backoffice/custom-apis` PHẢI trả 503 kèm lý do "database không được hỗ trợ" cho admin (người không
  phải admin vẫn bị từ chối như FR-005); không endpoint nào phục vụ, `/api/*` trả 404 cho người đã đăng nhập và 401 cho
  người chưa đăng nhập (FR-050); trang PHẢI hiện lý do thay cho danh sách.

**Quản lý định nghĩa (chỉ admin)**

- **FR-005**: Chỉ admin (người có `admin_access`) được đọc danh sách, tạo, sửa, xóa và chạy thử endpoint; người khác bị
  từ chối và không thấy trang.
- **FR-006**: Trang Settings > Custom APIs PHẢI có danh sách endpoint (tên, method, path, trạng thái) và form tạo, sửa,
  xóa với: tên, method (GET, POST, PATCH), path, trạng thái bật hoặc tắt, tham số, câu SQL (GET) hoặc script nhiều câu
  (POST, PATCH; đổi 2026-12-21), danh sách access policy được gọi, số dòng trả về, timeout.
- **FR-007**: Xóa endpoint PHẢI hỏi xác nhận; sau khi xóa, path đó trả 404.
- **FR-008**: Endpoint ở trạng thái tắt KHÔNG được phục vụ: người gọi đã đăng nhập nhận 404 như path không tồn tại, kể
  cả admin (chốt clarify 2026-12-19 câu 5). Endpoint tắt KHÔNG tham gia so khớp path: request được một endpoint đang
  bật khác khớp path đó phục vụ, không có thì 404 (chốt 2026-12-19 sau `/speckit.analyze`).

**Path**

- **FR-009**: Endpoint PHẢI được gọi ở `/api/<path>`.
- **FR-010**: Path chỉ gồm chữ thường, số, dấu gạch ngang, dấu gạch chéo và đoạn tham số dạng `:name`; path khác bị từ
  chối khi lưu.
- **FR-011**: Cặp method và path PHẢI duy nhất; lưu cặp đã có bị từ chối. Hai path chỉ khác tên của đoạn tham số
  (`/orders/:id` và `/orders/:code`) là cùng một path (chốt clarify 2026-12-19 câu 4). Database PHẢI thực
  thi điều này bằng một ràng buộc unique theo method và hình dạng của path, để hai lần lưu cùng lúc không tạo được hai
  endpoint cùng hình dạng (chốt 2026-12-19, điểm 21 của plan).
- **FR-011a**: Khi một request khớp nhiều endpoint cùng method, ở đoạn đầu tiên khác nhau tính từ trái, endpoint có đoạn
  chữ PHẢI thắng endpoint có đoạn tham số (`/orders/recent` thắng `/orders/:id`; chốt clarify 2026-12-19 câu 4). Kết quả
  so khớp KHÔNG phụ thuộc thứ tự tạo endpoint.
- **FR-012**: Mỗi đoạn `:name` trong path PHẢI có đúng một tham số vị trí path cùng tên và ngược lại; lệch thì bị từ
  chối khi lưu.

**Tham số**

- **FR-013**: Admin PHẢI khai báo được cho mỗi tham số: tên, vị trí (path, query; thêm body cho POST và PATCH), kiểu
  (sáu kiểu đơn: string, integer, number, boolean, uuid, date; thêm `json` theo FR-013b), bắt buộc hay không, giá trị mặc định, khoảng giá trị (kiểu số) hoặc độ
  dài tối đa (kiểu string).
- **FR-013a**: Một tham số PHẢI khai báo được là mảng của một kiểu đơn ở FR-013 (chốt clarify 2026-12-19 câu 1), để dùng
  trong câu `in (:name)`. Mỗi phần tử được kiểm theo kiểu, khoảng giá trị và độ dài như tham số đơn; mảng có số phần tử
  tối đa do admin đặt. Các phần tử CHỈ đi vào câu SQL dưới dạng giá trị bind (FR-015). Chốt 2026-12-19 (điểm 11 của plan): mặc định
  tối đa 100 phần tử; chỉ ở vị trí query và body, không ở path; phần tử không thuộc kiểu `json`; mảng rỗng bị từ chối 400 (câu `in ()` lỗi cú pháp trên
  một số database [Inference]); cách viết mảng ở query do plan chốt. [Unverified] Cách bind mảng trên Postgres, MySQL,
  SQLite; lượt 1 đo.
- **FR-013b**: Tham số vị trí body của POST và PATCH PHẢI khai báo được kiểu `json` (chốt clarify 2026-12-19 câu 3): giá
  trị là một object hoặc mảng JSON bất kỳ, đi vào câu SQL nguyên khối như một giá trị bind (FR-015); nội dung bên trong
  KHÔNG được kiểm từng key; không có khoảng giá trị hay độ dài tối đa riêng (cỡ body theo giới hạn sẵn có của API). Giá
  trị không phải object hay mảng (chuỗi, số) bị 400. Kiểu `json` không có ở vị trí path và query, và không có ở GET.
- **FR-014**: Request thiếu tham số bắt buộc, có giá trị sai kiểu, ngoài khoảng, quá độ dài tối đa, hoặc có key không
  khai báo (ở query hay body) PHẢI bị từ chối 400; câu trả lời PHẢI nêu tên tham số; không câu SQL nào chạy.
- **FR-014a**: `access_token` ở query PHẢI dùng được để đăng nhập như ở các route khác (chốt clarify 2026-12-19 lần 2
  câu 3): nó KHÔNG bị coi là key không khai báo, KHÔNG đi vào câu SQL, và admin KHÔNG khai báo được tham số tên
  `access_token` (từ chối khi lưu). `access_token` trong body không có nghĩa đặc biệt: là key không khai báo, bị 400.
- **FR-015**: Giá trị của người gọi CHỈ đi vào câu SQL dưới dạng tham số đặt tên (`:name`); KHÔNG yêu cầu nào của spec
  cho phép nối giá trị vào chuỗi SQL, kể cả làm tên bảng hay tên cột.
- **FR-016**: Tên tham số và tên bước chỉ gồm chữ thường, số và gạch dưới (mặc định của guide).
- **FR-017**: Tên trùng nhau PHẢI bị từ chối khi lưu: hai tham số cùng tên, hai bước cùng tên, một tên dạng
  `<tên bước>_<tên cột>` trùng một tham số hoặc một tên khác cùng dạng.

**Giá trị dành riêng**

- **FR-018**: Mỗi request PHẢI có hai giá trị do máy chủ gán: `:current_user` (id của user đang gọi) và `:current_role`
  (role của user đó hoặc `null`).
- **FR-019**: Người gọi KHÔNG truyền và KHÔNG ghi đè được hai giá trị này; admin KHÔNG khai báo được tham số hay đặt tên
  bước trùng hai tên này.

**GET**

- **FR-020**: Endpoint GET có đúng một câu `select`, chạy ở chế độ chỉ đọc do database thực thi: mọi lệnh ghi PHẢI bị
  database từ chối, không dựa vào việc đọc câu SQL. Đo 2026-12-19 trên ba vendor (research M-1, M-7, M-8): lệnh ghi vào
  bảng bị từ chối. MySQL ghi được file trên máy database bằng `select … into outfile` trong transaction chỉ đọc; câu bọc
  của GET làm câu đó lỗi cú pháp và FR-042 cấm cụm này khi lưu (chủ dự án duyệt 2026-12-19 sau số đo).
- **FR-021**: Số dòng trả về mặc định là 100; admin đặt được số nguyên dương khác, hoặc -1 là không giới hạn. Khi
  `QUERY_LIMIT_MAX` được đặt, số dòng bị hạ xuống mức đó.
- **FR-022**: Timeout của mỗi câu lệnh mặc định là 5 giây; admin đặt được số giây nguyên dương bất kỳ, không có mức
  trần, hoặc `-1` là không có timeout (chốt 2026-12-19, điểm 1 của plan); `0` bị từ chối). Câu lệnh quá timeout PHẢI bị dừng. Đo 2026-12-19 trên ba vendor (research M-3).
- **FR-022a** (2026-12-21, sau lượt thử OWASP): Trên Postgres và MySQL, câu SQL của `/api/*` và của chạy thử PHẢI chạy
  trên một pool connection riêng của mỗi instance, tách khỏi pool của các route khác; số connection tối đa lấy từ
  `BACKOFFICE_CUSTOM_API_DB_POOL_MAX` (mặc định 5), không giữ connection khi rảnh, đóng khi instance tắt. Nạp định
  nghĩa, kiểm quyền và dịch lỗi dùng pool chính. SQLite dùng pool chính.
- **FR-022b** (2026-12-21, sau lượt thử OWASP): Trên Postgres, trước khi commit máy chủ PHẢI đưa thiết lập phiên của
  connection về mặc định (`reset all`, `reset role`, `reset session authorization`) và đặt lại search path, để thiết
  lập một câu đã đổi không sống qua lần gọi. Bảng tạm và advisory lock của phiên không được dọn.
- **FR-023**: Câu trả lời thành công PHẢI có dạng `{ "data": [...] }` như các route khác.

**Chạy thử (chỉ GET)**

- **FR-024**: Trong form của endpoint GET, admin PHẢI nhập được giá trị cho từng tham số và chạy câu đang soạn mà không
  cần lưu.
- **FR-025**: Kết quả chạy thử PHẢI hiện tối đa 20 dòng, dạng bảng và dạng JSON, cùng thời gian chạy; khi lỗi PHẢI hiện
  thông báo của database.
- **FR-026**: Chạy thử PHẢI ở chế độ chỉ đọc như FR-020, theo timeout đang nhập trong form, với `:current_user` và
  `:current_role` của admin đang thử; kết quả mẫu KHÔNG được lưu ở đâu.
- **FR-027**: Câu chạy thử PHẢI qua cùng các kiểm của bước lưu (FR-041 tới FR-047) trước khi chạy, gồm chặn bảng và cột
  bí mật; câu bị từ chối KHÔNG được chạy và admin thấy cùng lỗi như khi lưu (chốt clarify 2026-12-19 lần 2 câu 1).
- **FR-028**: Endpoint POST và PATCH KHÔNG có chạy thử.

**POST và PATCH**

Đổi của chủ dự án 2026-12-21: các bước có tên, cột xuất ra và khoảng số dòng được thay bằng một script; người viết SQL
viết như ở một công cụ SQL. Mã `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW` và khoảng số dòng bị bỏ (UAT chưa
dùng phần này, không chuyển dữ liệu cũ).

- **FR-029**: Endpoint POST hoặc PATCH có một script từ 1 tới 10 câu cách nhau bằng `;` (dấu `;` trong chuỗi, tên trong
  ngoặc kép và chú thích không tách câu), chạy theo thứ tự trong một transaction do máy chủ giữ. Script nằm ở cột `sql`;
  cột `steps` luôn `null`.
- **FR-030**: Mỗi câu là một câu `insert`, `update` hoặc `select`; KHÔNG có câu `delete` và KHÔNG có method DELETE.
- **FR-031**: Một câu lỗi thì mọi câu PHẢI bị rollback.
- **FR-032**: Máy chủ KHÔNG giới hạn số dòng bị ảnh hưởng: điều kiện nghiệp vụ do câu SQL quyết định (đổi 2026-12-21).
- **FR-033**: Bỏ từ 2026-12-21 (khoảng số dòng và mã `CUSTOM_API_STEP_REJECTED`).
- **FR-034**: Các cột của dòng đầu tiên một câu trả về là giá trị cho các câu sau, theo tên hoặc alias của cột
  (`returning id as order_id` cho `:order_id`; MySQL không có `RETURNING`: `select last_insert_id() as order_id`, research
  M-5). Cột cùng tên ở câu sau thay giá trị của câu trước. Cột KHÔNG ghi đè tham số đã khai báo hay `current_user`,
  `current_role`. Mỗi câu chỉ nhận các giá trị nó dùng (ép kiểu `::text` của Postgres không bị thay khi một câu trả
  cột tên `text`). Giá trị JSON (object, mảng: cột json/jsonb của Postgres, cột JSON của MySQL) đi vào câu sau dưới dạng
  chuỗi JSON như tham số kiểu `json`, không bị tách như tham số danh sách (audit 2026-12-21).
- **FR-035**: Một câu dùng `:name` mà lúc chạy không có giá trị (không câu trước nào trả cột đó) thì mọi câu PHẢI bị
  rollback, người gọi nhận 400 `CUSTOM_API_STEP_MISSING_COLUMN` kèm `statement` (số thứ tự của câu, đếm từ 1) và `name`.
- **FR-036**: Câu trả lời của POST và PATCH là kết quả của câu cuối: `{ "data": [...] }` khi câu cuối trả dòng (câu
  `select`, hoặc câu ghi có trả dòng trên database hỗ trợ); `{ "data": { "affected": <số dòng bị ảnh hưởng> } }` khi
  câu cuối là `insert` hoặc `update` không trả dòng nào (chốt clarify 2026-12-19 câu 2). Câu cuối là `select` không
  có dòng nào thì `{ "data": [] }`. Số dòng của `{ "data": [...] }` theo ô "số dòng trả về" của endpoint như FR-021
  (chốt clarify 2026-12-19 lần 2 câu 5): ô này chỉ cắt câu trả lời, KHÔNG ảnh hưởng số dòng được ghi.
- **FR-037**: Timeout của FR-022 áp cho từng câu.

**Quyền gọi**

- **FR-038**: Gọi endpoint PHẢI đăng nhập; phiên share KHÔNG gọi được: nhận 401 như người chưa đăng
  nhập, trước khi tra path (chốt 2026-12-19, điểm 15 của plan, theo bảng mã trả lời của phiên thiết kế).
- **FR-039**: Admin luôn gọi được. User khác gọi được khi có ít nhất một access policy nằm trong danh sách của endpoint;
  giới hạn IP của policy PHẢI được áp dụng như ở các route khác.
- **FR-040**: Static token và API token có tên (037) PHẢI dùng được như ở các route khác.

**Kiểm khi lưu**

- **FR-041**: Câu SQL của GET PHẢI là một câu lệnh duy nhất; script của POST, PATCH có từ 1 tới 10 câu (FR-029). Lỗi
  khi lưu của một câu trong script mang số thứ tự của câu đó (`path: [n]`), form hiện "Câu n: ...".
- **FR-041a** (đổi 2026-12-21): Form PHẢI hiện gợi ý lỗi cú pháp khi admin soạn câu SQL (GET và script), theo loại
  database của API, gồm dòng, cột và chữ gần chỗ sai; khi cú pháp đọc được, gợi ý nêu các bảng và cột không có trong
  schema mà app đã tải (cột thật của mọi bảng; alias, tên CTE và bảng ở schema khác như catalog không bị báo; cột không
  ghi tên bảng chỉ được kiểm khi mọi bảng của câu đều có trong schema). Gợi ý là cảnh báo, KHÔNG chặn lưu (bộ phân tích
  có thể không biết mọi cú pháp của database); database vẫn là bên quyết định khi câu chạy.
- **FR-041b** (2026-12-21, sau lượt thử OWASP): SQL của một endpoint, khi lưu, khi chạy thử, khi tới qua Environment
  Sync và khi nạp, PHẢI dài không quá 20.000 ký tự; dài hơn bị từ chối với `custom_api_sql_length` và không luật SQL
  nào khác chạy trên nó.
- **FR-042a** (2026-12-21, sau lượt thử OWASP): Cú pháp mà database đọc khác bộ quét của bước lưu PHẢI bị từ chối với
  `custom_api_sql_forbidden` kèm cú pháp đó: Postgres chuỗi `$$`/`$tag$`, chú thích lồng nhau, dấu backtick, tên
  `U&"..."` và chuỗi `U&'...'`; MySQL `/*! */`, `/*M! */`, chú thích `#`, `--` không có dấu cách hay ký tự điều khiển
  theo sau; SQLite `[tên]`; Postgres và MySQL: chuỗi có số lẻ dấu `\` ngay trước dấu nháy hoặc cuối chuỗi. Chú thích
  `--` kết thúc ở `\r` hoặc `\n`.
- **FR-042**: Loại câu lệnh PHẢI đúng chỗ dùng: GET chỉ `select`; mỗi câu của script chỉ `insert`, `update`, `select`. Chốt 2026-12-19 (điểm 8, 10, 16 của
  plan): từ bị cấm ở mọi câu, gồm các câu điều khiển transaction, là `begin`, `commit`, `rollback`, `savepoint`, `release`, `delete`, `truncate`, `drop`, `alter`,
  `create`, `grant`, `revoke` và cụm `into outfile`, `into dumpfile`; GET có thêm `insert`, `update`, `merge`. Câu bắt
  đầu bằng `with` tính là `select` ở GET và trong script: các từ `insert`, `update` bị từ chối trong câu đó. Dấu `?` (chủ dự án duyệt 2026-12-19 sau số đo M-11): Postgres từ chối `?` không có `\`
  đứng trước ở mọi chỗ, kể cả trong chuỗi (viết `\?`); MySQL và SQLite từ chối `?` ngoài chuỗi và chú thích, cho phép
  trong chuỗi; SQLite từ chối `\?` (SQLite giữ dấu `\`).
- **FR-043**: Mọi tên `:name` trong câu SQL PHẢI là một tham số đã khai báo, một giá trị dành riêng, hoặc (trong script)
  một từ có trong một câu đứng trước (cột hay alias mà câu đó có thể trả; kiểm theo chữ, câu chạy mới biết chắc, FR-035).
- **FR-044**: Câu SQL nêu tên bảng chỉ chứa bí mật (`directus_sessions`, `backoffice_tokens`, `backoffice_passkeys`,
  `backoffice_password_history`) PHẢI bị từ chối. Tiêu chí của danh sách: bảng mà mọi cột dữ liệu là bí mật hoặc dẫn
  xuất của bí mật (token, hash, khóa); feature nào thêm một bảng `backoffice_*` PHẢI xếp loại bảng đó (thêm 2026-12-19
  sau checklist security).
- **FR-044a** (chủ dự án 2026-12-21, "Thêm danh sách chặn"): Câu SQL nêu một tên chỉ superuser của Postgres dùng được
  PHẢI bị từ chối với `custom_api_sql_forbidden` kèm tên đó, đọc trên câu như đã viết (cả trong nháy kép, chuỗi, chú
  thích): các hàm `public` không được execute và các catalog `public` không được select trên Postgres 16, `set_config`,
  các hàm chạy SQL từ một chuỗi (`*_to_xml*`, `ts_stat`, `dblink*`). Danh sách ở `SUPERUSER_ONLY` của `blocklist.ts`,
  áp cho mọi vendor. Như FR-049, đây là chốt chống sơ suất: hàm của extension không nằm trong danh sách.
- **FR-045**: Câu SQL có `directus_users` hoặc `directus_shares` kèm dấu `*` hoặc tên một cột bí mật PHẢI bị từ chối. Cột
  bí mật là các field ẩn giá trị của hệ thống (hiện có: `password`, `tfa_secret`, `token` của `directus_users`,
  `password` của `directus_shares`) và `auth_data`; field ẩn giá trị thêm sau cũng được tính. Dấu `*` ở bất kỳ đâu trong câu có một trong
  hai bảng này bị từ chối, kể cả `count(*)` (chốt 2026-12-19, điểm 10 của plan).
- **FR-046**: Câu join tới `directus_users` để lấy tên, email PHẢI lưu được.
- **FR-047**: Lỗi khi lưu PHẢI nêu rõ ô hoặc bước và lý do.
- **FR-048**: Định nghĩa tới qua Environment Sync PHẢI qua cùng các kiểm này; một định nghĩa bị từ chối làm cả lần áp
  dụng rollback và lý do được báo (chốt 2026-12-19 sau `/speckit.analyze`).
- **FR-049**: Spec, trang quản lý và trang hướng dẫn PHẢI nói rõ FR-044 và FR-045 là chốt chống sơ suất, không phải ranh
  giới cứng (Giới hạn G-6).

**Mã trả lời và thông báo lỗi**

- **FR-050**: Mã trả lời của `/api/*` khi cờ bật: chưa đăng nhập 401 cho mọi path, kể cả path không tồn tại và endpoint
  đang tắt, để người chưa đăng nhập không dò được path (chốt clarify 2026-12-19 lần 2 câu 2); với người đã đăng nhập:
  path hoặc method không tồn tại, hoặc endpoint đang tắt (không tham gia so khớp, FR-008), 404; không có
  quyền 403; tham số sai 400; bước bị từ chối 400; lỗi unique hoặc khóa ngoại 400 với mã như các route khác (`RECORD_NOT_UNIQUE`,
  `INVALID_FOREIGN_KEY`) nhưng không kèm tên collection, field hay giá trị (chốt 2026-12-19, điểm 5 của plan); FR-051); lỗi database khác
  và hết timeout 500. Thứ tự kiểm (bảng "Thứ tự trả lời" của `contracts/api.md`): chưa đăng nhập hoặc phiên share (401,
  FR-038), không tồn tại hoặc đang tắt, không có quyền, tham số sai; 403 đứng trước 400 để người không có policy
  không dò được tham số của endpoint.
- **FR-050a** (2026-12-21, sau lượt thử OWASP): Lời gọi POST, PATCH của `/api/*` đăng nhập bằng cookie phiên (không có
  token ở header hay query) PHẢI có `Content-Type: application/json`, kể cả khi không có body; không thì 415
  `UNSUPPORTED_MEDIA_TYPE`, sau bước kiểm quyền và trước bước kiểm tham số. Lời gọi bằng token không đổi.
- **FR-051**: Câu trả lời 500 CHỈ kèm mã lỗi đã lọc. Thông báo của database (tên bảng, tên cột, câu SQL) KHÔNG được trả
  cho người gọi ở bất kỳ mã trả lời nào; chỉ admin thấy ở chạy thử và trong log của máy chủ.

**Ghi vết**

- **FR-052**: Mỗi lần gọi POST hoặc PATCH PHẢI ghi đúng một dòng log của máy chủ với endpoint, method, path của định
  nghĩa (ví dụ `/orders/:id`, không phải URL của request), user, IP,
  số dòng bị ảnh hưởng của từng bước, thời gian chạy và kết quả (commit, hoặc rollback kèm mã lỗi). Dòng `commit` ghi
  ngay sau commit; lỗi xảy ra sau commit (ví dụ xóa response cache) không ghi `rollback` (audit 2026-12-21).
- **FR-053**: Dòng log KHÔNG chứa body hay giá trị tham số. Lệnh ghi KHÔNG tạo activity hay revision. GET không ghi dòng
  riêng. Yêu cầu này chỉ nói về dòng log của Custom API; log request chung của API và log của proxy: G-9.

**Cache và rate limit**

- **FR-054**: Câu trả lời của `/api/*` và `/backoffice/custom-apis` KHÔNG được vào response cache dùng chung với
  Directus.
- **FR-055**: Sau khi một lệnh ghi commit, response cache PHẢI được xóa theo đúng quy tắc của `/items` (chỉ khi
  `CACHE_AUTO_PURGE` bật); lệnh bị rollback KHÔNG xóa cache.
- **FR-056**: `/api/*` PHẢI đi qua các rate limiter sẵn có của API (`RATE_LIMITER_*`, `RATE_LIMITER_GLOBAL_*`); không có
  giới hạn riêng từng endpoint.

**Environment Sync (032)**

- **FR-057**: Định nghĩa endpoint PHẢI là một nhóm mới của Environment Sync, chọn được ở so sánh, áp dụng và file export.
- **FR-058**: Hai môi trường coi là cùng một endpoint khi cùng method và path.
- **FR-059**: Mỗi access policy trong danh sách của endpoint là một phụ thuộc; policy thiếu ở đích PHẢI được báo.
- **FR-060**: Nhóm này PHẢI bị từ chối kèm lý do khi hai bên khác loại database; các nhóm khác không bị ảnh hưởng
  (chốt ở phiên thiết kế 2026-12-19, giữ nguyên khi duyệt điểm 9 của plan). Loại database là tên vendor mà API nhận ra:
  MariaDB và MySQL là cùng loại, phiên bản không xét (chốt 2026-12-19, điểm 12 của plan).
- **FR-061**: Nhóm PHẢI sync được khi tính năng đang tắt ở đích; endpoint chưa phục vụ tới khi bật.

**Xóa policy và nhiều instance**

- **FR-062**: Xóa một access policy PHẢI gỡ id của nó khỏi danh sách của mọi endpoint; endpoint không còn policy nào thì
  chỉ admin gọi được.
- **FR-063**: Tạo, sửa, xóa, bật, tắt endpoint PHẢI có hiệu lực trên mọi replica mà không khởi động lại; không trạng
  thái nào của tính năng chỉ nằm trong một tiến trình (Nguyên tắc IV). Khi cờ bật, mỗi replica PHẢI đọc lại định nghĩa ít
  nhất mỗi 60 giây, để một thông báo giữa các replica bị mất không giữ định nghĩa cũ lâu hơn mức đó (chốt 2026-12-19, điểm 20 của plan).
  Mỗi lần nạp, định nghĩa PHẢI qua lại các luật khi lưu (chỉ luật đọc câu chữ, không đọc database); dòng không qua (ví dụ
  ghi thẳng vào bảng qua `/items` của Directus cùng DB) không được phục vụ (404) và ghi một dòng log warn không chứa câu
  SQL (audit 2026-12-21).

**Giao diện, chuỗi và tài liệu**

- **FR-064**: Trang và form PHẢI theo `design-system/`; layout của danh sách, form (tham số, bước, policy) và khung chạy
  thử theo recipe Q-60, design owner duyệt 2026-12-19 (Nguyên tắc XII; `contracts/web.md`).
- **FR-065**: Trang, form, danh sách tham số và bước, khung chạy thử PHẢI dùng được bằng bàn phím, có nhãn, lỗi gắn với
  ô, đạt AA ở chế độ sáng và tối.
- **FR-066**: Mọi chuỗi mới PHẢI có ở en-US và vi-VN trong overlay.
- **FR-067**: Khi app trỏ vào API Directus hoặc cờ tắt, app PHẢI ẩn dòng menu và trang.
- **FR-068**: Tài liệu trong app (033) PHẢI có trang hướng dẫn mới ở tiếng Việt và tiếng Anh kèm mục "Giới hạn" chứa G-1
  tới G-11; mục API reference PHẢI có các route mới kèm ai được gọi; mục Configuration PHẢI có biến mới.
- **FR-068a** (chủ dự án 2026-12-21): Trang hướng dẫn PHẢI có mục "Mô tả cho công cụ AI" / "Brief for AI tools": một khối
  chữ có nút Copy nêu mục tiêu và luật của tính năng (các ô của endpoint, tham số, cách viết SQL, GET, POST và PATCH, mã
  trả lời) và phần người đọc điền (loại database, bảng và cột, việc API cần làm), để dán vào công cụ AI giúp viết SQL và
  cấu hình endpoint. Khối chữ xuống dòng thay vì cuộn ngang. Dòng loại database PHẢI được điền theo loại database của API
  khi probe của 032 trả lời (người đọc là admin); không trả lời thì giữ chỗ trống `<PostgreSQL | MySQL | SQLite>`.

**Kiểm thử**

- **FR-069**: Bộ đối chiếu PHẢI có suite cho 042 trên Postgres, SQLite, MySQL: Directus trả 404 cho các route mới; ở
  Backoffice: cờ tắt trả 404; CRUD định nghĩa chỉ admin; GET đọc đúng, lệnh ghi trong GET bị database từ chối, giới hạn
  số dòng, timeout; tham số sai bị 400; quyền theo policy (401, 403, 404); POST và PATCH nhiều bước commit và rollback
  đúng, khoảng số dòng bị ảnh hưởng, giá trị giữa các bước; các câu SQL bị chặn khi lưu; xóa policy gỡ id; sync giữa hai
  môi trường.
- **FR-070**: E2E PHẢI có `settings-custom-api.spec.ts` ở ba cấu hình: `proxy-api` (tạo endpoint GET, chạy thử thấy bảng
  kết quả, gọi endpoint, tạo endpoint POST hai bước và gọi); `proxy-directus` và `cors` (trang ẩn).
- **FR-071**: PHẢI có test trên nhiều replica: tạo endpoint ở replica này, gọi ở replica khác.

### Giới hạn đã biết (ghi vào spec và trang hướng dẫn)

Chủ dự án chấp nhận 2026-12-19.

- **G-1**: SQL thô bỏ qua permission engine (quyền theo field, validation), flow, activity, revision và các field đặc
  biệt (uuid, ngày tạo, người tạo, hash); người viết SQL tự lo.
- **G-2**: Kết quả được đọc hết vào bộ nhớ; -1 dòng trên bảng lớn có thể làm API hết bộ nhớ.
- **G-3**: Timeout dài hơn timeout của load balancer (300 giây ở cấu hình compose) thì người gọi mất kết nối trước.
  Timeout `-1` (không có timeout, FR-022) để một câu treo giữ connection tới khi database tự dừng nó.
  Câu chạy lâu cũng giữ một connection của pool database tới khi xong hoặc hết timeout; nhiều lần gọi cùng lúc làm
  các lời gọi Custom API khác của instance đó phải chờ connection; từ 2026-12-21 các route khác không còn chờ trên
  Postgres và MySQL (pool riêng, xem Clarifications "Session 2026-12-21"), trên SQLite vẫn chờ.
- **G-4**: Rate limiter sẵn có tắt mặc định (`RATE_LIMITER_ENABLED`); muốn giới hạn thì người vận hành phải bật.
- **G-5**: Extension endpoint tên `api` không gọi được khi tính năng bật [Inference, lượt 1 đo thứ tự route].
- **G-6**: Việc chặn tên bảng và cột bí mật khi lưu không phải ranh giới cứng [Inference: ví dụ tên bảng ghép từ nhiều
  chuỗi trong một hàm chạy SQL động, hay một view do người khác tạo]. Đo 2026-12-19 (research M-7): trong transaction chỉ
  đọc, Postgres từ chối CTE ghi và `query_to_xml('delete …')`; MySQL ghi được file bằng `select … into outfile` vào thư
  mục `secure_file_priv` của máy database (FR-042 cấm cụm này khi lưu; câu bọc của GET làm nó lỗi cú pháp).
  Đo 2026-12-29 (T126): câu đọc cả dòng mà không viết `*` hay tên cột (`to_jsonb(u)`, `row_to_json(u)`, `u::text`,
  `select u` với `directus_users u`) qua kiểm khi lưu và trên Postgres 16 trả mọi cột, gồm `password`. Chủ dự án chọn
  ghi vào Giới hạn của trang hướng dẫn, không chặn thêm.
- **G-7**: Ở môi trường `MARKETPLACE_TRUST=sandbox`, đây là mức quyền mới cho admin (đọc ghi thẳng database); vì vậy
  tính năng tắt mặc định.
- **G-8**: Thay đổi định nghĩa tới replica khác qua thông báo giữa các replica; khi một thông báo bị mất, endpoint vừa
  tắt, vừa xóa hoặc vừa bị gỡ policy còn được phục vụ ở replica đó tối đa 60 giây (FR-063; chốt 2026-12-19, điểm 20).
- **G-9**: Giá trị tham số ở path và query nằm trong URL, nên có thể nằm trong log request chung của API và log của
  proxy; dữ liệu nhạy cảm nên đi ở body (chốt 2026-12-19, điểm 17). Đọc code ở lượt 1 (T042): log request chung của API
  (`createExpressLogger` trong `apps/api/src/logger/index.ts`, pino-http) ghi URL gồm path và query string, chỉ thay
  giá trị `access_token` bằng `--redacted--` (`logger/redact-query.ts`); body không được ghi.
- **G-10** (đổi 2026-12-21): Máy chủ không giới hạn số dòng một câu của script ghi được: một câu `update` thiếu `where`
  chạy trên mọi dòng của bảng. Người viết SQL tự đặt điều kiện. Gợi ý lỗi cú pháp ở form đến từ một bộ phân tích chạy
  trong trình duyệt, không phải từ database: nó có thể báo sai ở cú pháp riêng của database, hoặc không báo một lỗi mà
  database báo.
- **G-11** (chủ dự án 2026-12-21, sau audit): MariaDB bỏ `order by` của bảng dẫn xuất. Câu GET bắt đầu bằng `select`
  chạy dạng `(<câu>) limit n` trên client mysql nên giữ thứ tự; câu bắt đầu bằng `with` giữ câu bọc cũ (`(with ...)
  limit n` lỗi cú pháp trên MariaDB), nên có `order by` và có giới hạn số dòng thì có thể sai thứ tự. Chủ dự án chọn ghi
  vào Giới hạn của trang hướng dẫn, không từ chối khi lưu (MySQL 8 chạy đúng câu đó). Tránh: không dùng `with`, hoặc
  thêm `limit` vào chính câu.

### Key Entities

- **Endpoint** (bảng mới `backoffice_endpoints`, tên duyệt cùng D-237.2): một API do admin định nghĩa; có tên, method, path,
  trạng thái, danh sách tham số, câu SQL (GET) hoặc script nhiều câu (POST, PATCH), danh sách id access policy được gọi,
  số dòng trả về, timeout, người và ngày tạo, sửa. Duy nhất theo method và path. Quy ước tên: "Custom API" là tên
  tính năng (route quản lý, thư mục code, trang); "endpoint" là một định nghĩa (bảng, service, nhóm `endpoints` của
  sync).
- **Tham số**: thuộc một endpoint; tên, vị trí, kiểu (sáu kiểu đơn, hoặc `json` ở body), là mảng hay không và số phần tử
  tối đa, bắt buộc, mặc định, khoảng giá trị hoặc độ dài tối đa.
- **Câu của script** (đổi 2026-12-21, thay cho "Bước"): một câu trong cột `sql` của endpoint POST hoặc PATCH; có số thứ
  tự; cột nó trả về là giá trị cho các câu sau.
- **Access policy** (`directus_policies`, có sẵn): được tham chiếu bằng id trong danh sách của endpoint; không đổi cấu
  trúc.
- Kết quả chạy thử không phải thực thể: không lưu.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-19, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, mục ghi [Unverified] chưa có nguồn kiểm;
plan PHẢI có số đo hoặc test xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Đã có route `/api` trong API chưa | Không thấy controller hay route `/api` nào | grep `apps/api/src` 2026-12-19 |
| 2 | Extension endpoint gắn ở đâu | Ở `/<tên>`; extension tên `api` gắn ở `/api`. [Inference] Route mới thắng khi cờ bật; chưa đo | `apps/api/src/extensions/manager.ts:1124` |
| 3 | Mẫu biến chỉ Backoffice, tắt mặc định | `BACKOFFICE_FILES_IMPORT_URL_ENABLED: false` của D-236 | `libs/env/src/constants/defaults.ts:211`, `apps/api/src/utils/url-import.ts` |
| 4 | Field ẩn giá trị của hệ thống | `password`, `tfa_secret`, `token` của `directus_users`; `password` của `directus_shares`. `auth_data` không mang `conceal` [Inference: chứa dữ liệu của nhà cung cấp SSO] | `libs/system-data/src/fields/users.yaml:23`, `:94`, `:209`, `:245`; `shares.yaml` |
| 5 | Mặc định liên quan | `QUERY_LIMIT_DEFAULT` 100; không có mặc định cho `QUERY_LIMIT_MAX`; `RATE_LIMITER_ENABLED` false (50 điểm mỗi giây); `CACHE_AUTO_PURGE` false; `MARKETPLACE_TRUST` `sandbox` | `libs/env/src/constants/defaults.ts:17`, `:30`–`:32`, `:86`, `:116` |
| 6 | Quy tắc xóa cache của `/items` | Chỉ xóa khi `CACHE_AUTO_PURGE` bật và collection không nằm trong `CACHE_AUTO_PURGE_IGNORE_LIST` | `apps/api/src/utils/should-clear-cache.ts` |
| 7 | Policy của người gọi | `fetchPolicies` cache theo `roles`, `user`, `ip`. [Unverified] Dạng giá trị trả về để so với danh sách của endpoint | `apps/api/src/permissions/lib/fetch-policies.ts:12` |
| 8 | Nhóm của Environment Sync | Mỗi loại dòng là một mục của `TABLE_KINDS`, thứ tự ghi ở `WRITE_ORDER`. Phụ thuộc hiện có là một id đơn trong một cột; danh sách id trong một cột là trường hợp mới (theo ghi chú của guide, chưa đọc lại `diff.ts`) | `apps/api/src/sync/groups.ts:35`, `:117` |
| 9 | Timeout của load balancer | `proxy_read_timeout 300s` | `deploy/compose/lb/shared.conf:25`, `standalone.conf:37` |
| 10 | SQLite: chỉ đọc, timeout, số dòng bị ảnh hưởng, nhiều câu lệnh | Đo 2026-12-19: chế độ chỉ đọc của thư viện không chặn ghi, cần cách riêng của SQLite; dừng câu lệnh theo thời gian được; đếm số dòng bị ảnh hưởng được; câu thứ hai trong một lần gọi không chạy | `docs/speckit/042-custom-api.md`, "Kết quả đo" |
| 11 | Postgres, MySQL: các hành vi trên | Đo 2026-12-19 (research M-1..M-12, M-17) | `research.md`, bảng số đo |
| 12 | Bộ đối chiếu đọc mã D | Bảng "Khác biệt so với Directus", cột `Mã` đầu, cột `Gỡ ở` cuối | `tests/parity/src/spec-differences.ts` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm một bảng
`backoffice_*` mà Directus không đọc. Lệnh ghi của endpoint đổi dữ liệu bằng SQL thô nên cả hai app đều không có
activity, revision hay flow cho thay đổi đó (G-1).

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–041). Chủ dự án
kiêm tech lead duyệt cả sáu mã ngày 2026-12-19, từng dòng một (D-237.5 thêm ở plan cùng ngày, duyệt với ba tên mã ghi
trong dòng). Câu "Directus trả 404" của D-237 đã đo ở lượt 1 (2026-12-19, Postgres; MySQL, SQLite chạy cùng file ở CI).

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-237 | Route `/api/*` (endpoint do admin định nghĩa) và `/backoffice/custom-apis` (quản lý, chạy thử; chỉ admin) | 404 (đo 2026-12-19 trên Postgres: sáu route quản lý và `GET`, `POST`, `PATCH /api/x`; `parity/custom-api/routes.test.ts`); extension endpoint tên `api` nếu có thì Directus vẫn phục vụ | Có khi `BACKOFFICE_CUSTOM_API_ENABLED=true`; khi tắt 404 như Directus; không vào cache dùng chung | Yêu cầu chủ dự án 2026-12-19: API theo query riêng mà không viết extension | khác (`http`, duyệt 2026-12-19) | — |
| D-237.1 | Tiền tố của route chỉ Backoffice có | Không áp dụng | `/api` nằm ngoài tiền tố `/backoffice/` mà D-189.6 (025) đặt cho route riêng của Backoffice; khi cờ bật, extension endpoint tên `api` bị che | Chủ dự án chọn `/api` 2026-12-19 (đề xuất ban đầu là `/backoffice/api`) | khác (`doc`, duyệt 2026-12-19) | — |
| D-237.2 | Bảng `backoffice_endpoints` trong DB dùng chung | Bảng không quản lý (không có trong `directus_collections`) | System collection ẩn: 403 trên `/items`, không có trong GraphQL, không có trong danh sách Data Model | Nguyên tắc II (3.2.0), như D-221.3 của 037 | khác (`doc`, duyệt 2026-12-19) | — |
| D-237.3 | Biến môi trường `BACKOFFICE_CUSTOM_API_ENABLED` | Không đọc | Bật tính năng; mặc định `false` | Nguyên tắc VIII; G-7 | khác (`doc`, duyệt 2026-12-19) | — |
| D-237.4 | Nhóm endpoint của Environment Sync (032) | Không có (D-214: Directus 404 ở `/backoffice/sync`) | Nhóm mới trong trạng thái, so sánh, áp dụng và file export; khóa là method và path; bị từ chối khi hai bên khác loại database | Cùng D-237 | khác (`doc`, duyệt 2026-12-19) | — |
| D-237.5 | Mã lỗi `CUSTOM_API_STEP_MISSING_COLUMN` (400, kèm `statement` và `name`) khi một câu của script POST, PATCH dùng tên mà không câu trước nào trả; `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW` bỏ từ 2026-12-21 | Không có mã này | Chỉ ở câu trả lời của `/api/*`; định nghĩa trong code của Custom API, không thêm vào danh sách mã lỗi port từ Directus | FR-035: người gọi phân biệt được câu bị từ chối với tham số sai | khác (`doc`, duyệt 2026-12-19, đổi 2026-12-21) | — |

**Cần xác nhận** (design owner, Nguyên tắc XII):

- Layout của trang danh sách, form endpoint (danh sách tham số, danh sách bước sắp xếp được, ô chọn nhiều policy, ô soạn
  SQL) và khung chạy thử (bảng, JSON, thời gian, lỗi): design-system chưa có mẫu cho màn này; ghi thành recipe Q-60 ở
  plan, design owner duyệt trước lượt web (đã duyệt 2026-12-19, cả 15 câu theo đề xuất).
- Tên chuỗi en-US và vi-VN (đề xuất "Custom APIs" / "API tùy chỉnh"; bảng đầy đủ ở plan).

## Clarifications

### Session 2026-12-21 (sau lượt thử OWASP Top 10)

Chủ dự án chọn "Sửa 3, 5, 6, 7" sau lượt thử trên API local (Postgres 16; MySQL 8 bằng CLI). Bốn thay đổi, không DDL,
không dependency mới:

- Q: Bộ quét đọc khác database (đo: script POST `with a as (select $$'$$), d as (delete ... /* ' */) ...` lưu được và
  đã xóa dòng trên Postgres; `select 1 /*! into outfile ... */` qua luật và MySQL 8 ghi file, kể cả dạng `(<câu>) limit n`
  của G-11)? → A: Từ chối khi lưu cú pháp bộ quét không đọc được (FR-042, `custom_api_sql_forbidden` kèm cú pháp đó):
  Postgres `$$`/`$tag$`, chú thích lồng, backtick; MySQL `/*! */`, `/*M! */`, `#`, `--` không có dấu cách hay ký tự điều
  khiển theo sau; SQLite `[`; Postgres và MySQL: chuỗi có số lẻ dấu `\` ngay trước dấu nháy hoặc cuối chuỗi. Chú thích
  `--` kết thúc ở `\r` hoặc `\n`. Định nghĩa đã lưu có cú pháp này không còn được phục vụ sau lần nạp kế (FR-063).
- Q: Thiết lập phiên một câu đặt (`set_config(..., false)`) sống qua lần gọi trên connection của pool (đo:
  `default_transaction_read_only = on` làm mọi lệnh ghi và đăng nhập của instance trả 500)? → A: Trên Postgres, trước
  commit máy chủ chạy `reset all; reset role; reset session authorization` rồi đặt lại search path của Knex. Còn lại:
  bảng tạm và advisory lock của phiên.
- Q: Cột `sql` không giới hạn độ dài (đo: 160 KB `/*` chạy 11,5 giây với timeout 5 giây, 900 KB hơn 5 phút)? → A: Tối đa
  20.000 ký tự cho định nghĩa và chạy thử, mã `custom_api_sql_length`.
- Q: POST với cookie phiên và `Content-Type: text/plain` từ site khác chạy được câu ghi (cookie `SameSite=Lax` là chốt
  duy nhất)? → A: POST, PATCH đăng nhập bằng cookie phiên phải có `Content-Type: application/json`, không thì 415
  `UNSUPPORTED_MEDIA_TYPE` trước khi kiểm tham số; lời gọi có token ở header hay query không đổi.

- Q: Role database của compose là superuser (`pg_read_file('/etc/passwd')` chạy được); chặn thêm tên hàm được không? →
  A: Chủ dự án chọn "Thêm danh sách chặn" (2026-12-21): `SUPERUSER_ONLY` của `blocklist.ts`, đọc trên câu như đã viết
  như bảng bí mật (FR-044), mã `custom_api_sql_forbidden` kèm tên: các hàm `public` không được execute và các catalog
  `public` không được select trên Postgres 16 (đo bằng `has_function_privilege`, `has_table_privilege`), `set_config`,
  các hàm chạy SQL từ chuỗi (`*_to_xml*`, `ts_stat`, `dblink*`); Postgres từ chối thêm `U&"..."` và `U&'...'`, vì cú
  pháp này viết được mọi tên bằng escape. Là chốt chống sơ suất như G-6, không phải ranh giới: hàm của extension
  (ví dụ PostGIS), ghi thẳng catalog khác `pg_authid` và hàm của phiên bản Postgres khác không nằm trong danh sách;
  role vẫn là superuser ở compose.

- Q: Một người gọi được phép gửi 40 lời gọi cùng lúc tới endpoint chạy 4 giây làm `GET /users` chờ 15,9 giây (G-3, đo
  trên Postgres 16, pool 10)? → A: Chủ dự án chọn "C1" (2026-12-21): trên Postgres và MySQL, câu SQL của `/api/*` và của
  chạy thử chạy trên một pool riêng của mỗi instance (`getCustomApiDatabase()`, cùng cấu hình kết nối, tối đa
  `BACKOFFICE_CUSTOM_API_DB_POOL_MAX` connection, mặc định 5, không giữ connection khi rảnh); nạp định nghĩa, kiểm
  quyền và dịch lỗi vẫn dùng pool chính. Đo lại: `GET /users` 23-26 ms trong lúc 40 lời gọi chạy, 5 câu chạy cùng lúc,
  40 lời gọi xong sau 32 giây. Còn lại: pool riêng đầy thì lời gọi Custom API khác phải chờ (đo: 30,9 giây); SQLite
  dùng pool chính; mỗi instance mở tới `DB_POOL__MAX` + mức này connection.

Hai điểm còn lại, chủ dự án quyết 2026-12-29 ("A2, B1", T126):

- Q: Đổi role database của compose sang role không phải superuser? → A: Không. Compose giữ nguyên; `deploy/README.md`
  mục "Custom API" khuyên production dùng role không phải superuser, kèm lệnh tạo.
- Q: Blocklist chặn thêm `to_jsonb(u)`, `u::text`? → A: Không. Ghi vào Giới hạn của trang hướng dẫn (G-6).

### Session 2026-12-19

- Q: Bản đầu có cần tham số kiểu mảng để viết câu `where id in (...)` không? → A: Có, mảng của một kiểu đơn (chủ dự án
  chọn; đề xuất của guide là chưa có).
- Q: Khi bước cuối của endpoint POST hoặc PATCH là câu `insert` hoặc `update` không trả dòng nào, người gọi nhận câu trả
  lời dạng nào? → A: `{ "data": { "affected": <số dòng bị ảnh hưởng> } }`; bước cuối có trả dòng thì `{ "data": [...] }`.
- Q: Body của POST hoặc PATCH có cần nhận object hoặc mảng lồng nhau để ghi vào cột json không? → A: Có, thêm kiểu tham
  số `json`, giá trị đi vào câu SQL nguyên khối.
- Q: Hai endpoint cùng method có path chồng nhau (`/orders/:id` với `/orders/:code`; `/orders/recent` với
  `/orders/:id`) thì xử lý thế nào? → A: Path chỉ khác tên đoạn tham số là trùng, bị từ chối khi lưu; đoạn chữ cạnh đoạn
  tham số thì lưu được và đoạn chữ thắng khi so khớp.
- Q: Một endpoint đang ở trạng thái tắt thì người gọi đã đăng nhập nhận mã nào? → A: 404, như path không tồn tại, với mọi
  người gọi kể cả admin.

### Session 2026-12-19, lần 2

- Q: Câu SQL mà admin chạy thử (chưa lưu) có phải qua các kiểm của bước lưu không, gồm chặn bảng nhạy cảm? → A: Có,
  kiểm như khi lưu.
- Q: Khi cờ bật, người chưa đăng nhập gọi một path `/api/...` không tồn tại thì nhận 401 hay 404? → A: Luôn 401 cho mọi
  `/api/*`; 404 chỉ dành cho người đã đăng nhập.
- Q: Với `/api/*`, `access_token` ở query (cách API nhận token) xử lý thế nào khi key không khai báo bị 400? → A: Cho
  phép như ở mọi route khác; không tính là key không khai báo, không đi vào câu SQL; không được đặt tham số tên
  `access_token`.
- Q: Khi cờ bật nhưng database không phải Postgres, MySQL, SQLite, API trả lời thế nào? → A: Route quản lý trả 503 kèm
  lý do cho admin; `/api/*` trả 404 cho người đã đăng nhập.
- Q: Ô "số dòng trả về" có áp cho kết quả bước cuối của endpoint POST hoặc PATCH không? → A: Có, cùng một ô cho cả ba
  method; nó cắt số dòng của câu trả lời, không ảnh hưởng số dòng được ghi.

Năm điểm còn lại của danh sách "Điểm chờ" ở Assumptions (3, 6, 7, 14, 15) không hỏi ở hai phiên: giữ là đề xuất, chủ dự
án duyệt sau `/speckit.plan` (điểm 6 là recipe Q-60 của design owner; điểm 3, 7, 14, 15 đã chốt ở phiên duyệt 23 điểm bên dưới). Bảng D-237..D-237.4 không đổi vì mười câu trả lời.

### Session 2026-12-19, duyệt 23 điểm của plan

Chủ dự án trả lời từng điểm của bảng "Điểm chủ dự án duyệt" ở `plan.md`. Điểm 9 và 15 (phiên share) hỏi hai lần: câu trả
lời lần đầu theo đề xuất của plan lệch với điều đã chốt ở phiên thiết kế cùng ngày (bảng "Thiết kế Custom API đã chốt");
câu trả lời lần hai là câu ghi ở đây.

- Q: Điểm 1, timeout có đặt được là không giới hạn không? → A: Có, bằng `-1`; `0` bị từ chối (FR-022, G-3).
- Q: Điểm 2, request đang chạy khi định nghĩa bị sửa dùng định nghĩa nào? → A: Định nghĩa lúc request bắt đầu.
- Q: Điểm 3, kiểu `date` nhận và bind dạng nào? → A: Chuỗi ISO 8601, bind nguyên chuỗi.
- Q: Điểm 4, bước không trả dòng hoặc thiếu cột đã khai báo trả lỗi gì? → A: Mã riêng cho từng trường hợp (FR-033,
  FR-035, D-237.5).
- Q: Điểm 5, lỗi unique, khóa ngoại trả gì? → A: Giữ mã và status, bỏ tên collection, field, giá trị (FR-050).
- Q: Điểm 6, tham số query trùng tên key query chung của API? → A: Cho phép (Edge Cases).
- Q: Điểm 7, chạy thử gặp lỗi của database trả lời thế nào? → A: 400, thông báo trong `errors` (contracts/api.md).
- Q: Điểm 8, dấu `?` trong SQL? → A: Từ chối khi lưu trừ khi viết `\?` (FR-042).
- Q: Điểm 9, sync khi hai bên khác loại database? → A: Giữ như đã chốt ở phiên thiết kế: chỉ nhóm endpoint bị khóa kèm
  lý do, các nhóm khác vẫn sync (FR-060 không đổi).
- Q: Điểm 10, danh sách từ bị cấm và dấu `*`? → A: Theo research R8, R9 (FR-042, FR-045).
- Q: Điểm 11, tham số mảng viết và giới hạn thế nào? → A: `in (:ids)`, máy chủ tách thành nhiều bind; mặc định 100 phần
  tử, chỉ query và body, mảng rỗng 400 (FR-013a).
- Q: Điểm 12, MariaDB, MySQL 5.7, Postgres 10? → A: Tính là được hỗ trợ, chỉ đo ở nightly (Assumptions, FR-060).
- Q: Điểm 13, biến mới ghi ở đâu trong deploy? → A: `deploy/README.md` và `.env.example`.
- Q: Điểm 14, activity và revision của định nghĩa? → A: Theo các service `backoffice_*`, đo ở M-17 (Assumptions).
- Q: Điểm 15, phiên share gọi `/api/*` nhận mã nào? → A: 401 như bảng của phiên thiết kế (FR-038, FR-050).
- Q: Điểm 15, SC-010 trong bao lâu? → A: Dưới 1 giây (SC-010).
- Q: Điểm 16, bước bắt đầu bằng `with`? → A: Tính là `select` (FR-042).
- Q: Điểm 17, giá trị ở URL trong log request chung? → A: Ghi thành Giới hạn (G-9).
- Q: Điểm 18, cờ tắt mà có extension tên `api`? → A: Extension trả lời như trước 042 (FR-002).
- Q: Điểm 19, duyệt D-237..D-237.5 chặn lượt nào? → A: Lượt 1.
- Q: Điểm 20, thông báo giữa các replica bị mất? → A: Đọc lại định nghĩa mỗi 60 giây (FR-063, G-8).
- Q: Điểm 21, hai admin lưu cùng lúc hai path cùng hình dạng? → A: Thêm cột hình dạng có unique (FR-011).
- Q: Điểm 22, id policy mồ côi? → A: Sync và form bỏ id lạ (Edge Cases).
- Q: Điểm 23, đổi method trên form đã có dữ liệu? → A: Giữ câu SQL và các bước trong phiên sửa (Q-60 câu 13).
- Q: Chủ dự án có duyệt sáu khác biệt D-237..D-237.5 không (hỏi từng dòng)? → A: Duyệt cả sáu; D-237.5 với ba tên mã
  `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW`, `CUSTOM_API_STEP_MISSING_COLUMN`.
### Session 2026-12-19, sau `/speckit.analyze`

- Q: Định nghĩa endpoint tới qua Environment Sync có phải qua cùng các kiểm khi lưu không? → A: Có; một định nghĩa bị
  từ chối làm cả lần áp dụng rollback và lý do được báo (FR-048).
- Q: Chạy thử mà database báo lỗi hoặc hết timeout thì câu trả lời 400 mang mã nào? → A: `INVALID_QUERY`, mã có sẵn
  của API (contracts/api.md).
- Q: Endpoint đang tắt có giữ path của nó khi so khớp không? → A: Không; request rơi xuống endpoint đang bật khác khớp
  path, không có thì 404 (FR-008, Edge Cases). Khác đề xuất của spec.
- Q: FR-056 (rate limiter sẵn có) có test không? → A: Một ca parity ở profile `ratelimit` (tasks T038a).
- Q: Tên cột của `backoffice_endpoints`, khóa JSON của tham số và bước, giá trị `type` của lỗi khi lưu (data-model.md)?
  → A: Duyệt như đề xuất, trước lượt 1.

### Session 2026-12-19, sau số đo của lượt 1

- Q: MySQL ghi được file bằng `select … into outfile` trong transaction chỉ đọc (M-7); làm gì? → A: Giữ hai lớp chặn:
  câu bọc của GET (lỗi cú pháp, đã đo) và luật khi lưu cấm `into outfile`, `into dumpfile`; ghi vào G-6 và trang hướng
  dẫn; thêm một ca parity (FR-020, FR-042).
- Q: `\?` ra `\?` trên SQLite, `?` trong chuỗi chỉ hỏng trên Postgres (M-11); luật `?` là gì? → A: Theo vendor: Postgres
  từ chối `?` không có `\` ở mọi chỗ; MySQL, SQLite từ chối `?` ngoài chuỗi; SQLite từ chối `\?` (FR-042).

### Session 2026-12-19, duyệt Q-60

- Q: Câu 1 tới 12 của recipe Q-60 (bố cục form, độ rộng, tham số, bước, ô SQL, method và trạng thái trong danh sách,
  kết quả chạy thử, lưới nhóm sync, dòng menu, cảnh báo SQL thô, trang khi database không hỗ trợ)? → A: Cả mười hai
  câu theo cột "Đề xuất" của `contracts/web.md` (FR-064).
- Q: Câu 14, rời ô SQL bằng bàn phím? → A: `Esc` rồi `Tab`, kèm một dòng chú thích dưới ô, áp cho mọi chỗ dùng
  `input-code` (FR-065).
- Q: Câu 15, yêu cầu riêng về phóng to 200 %? → A: Không thêm; mức hẹp nhất được kiểm là 768 px (FR-065).
- Q: Bảng chuỗi en-US và vi-VN? → A: Duyệt như bảng; lượt web được thêm khóa cho nhãn phụ còn thiếu theo cùng tiền tố.

### Session 2026-12-21, đổi của chủ dự án

- Q: Có cách nào để người biết SQL viết endpoint ghi mà không phải học tên bước, cột xuất ra và quy ước ghép tên? → A:
  Một ô SQL nhiều câu cách nhau bằng `;`; cột hay alias một câu trả về là giá trị cho câu sau (FR-029, FR-034).
- Q: Bắt lỗi cú pháp bằng cách nào? → A: Bộ phân tích chạy trong trình duyệt (node-sql-parser 5.4.0, Apache-2.0, một gói
  theo loại database tải khi cần); chỉ là gợi ý, không chặn lưu (FR-041a).
- Q: Bắt thêm tên bảng và tên cột sai được không? → A: Có, cùng dòng gợi ý: so tên bộ phân tích đọc ra với schema mà app
  đã tải (FR-041a).
- Q: Dữ liệu POST, PATCH cũ (cột `steps`)? → A: UAT chưa dùng phần này; không chuyển, cột `steps` luôn `null`.
- Q: Khoảng số dòng bị ảnh hưởng? → A: Bỏ; câu SQL quyết định (FR-032, FR-033, D-237.5).
- Q: Trang hướng dẫn có phần để dán vào công cụ AI không? → A: Có, mục có nút Copy; dòng loại database tự điền theo API
  khi người đọc là admin (FR-068a).
- Q: Câu GET bắt đầu bằng `with` trên MariaDB có thể sai thứ tự (audit 2026-12-21): ghi vào Giới hạn hay từ chối khi lưu?
  → A: Ghi vào Giới hạn (G-11).
- Q: Năm mục của ponytail audit (thứ tự trên MariaDB, giá trị JSON giữa các câu, lệnh hủy, log sau commit, kiểm lại khi
  nạp)? → A: Sửa cả năm (FR-034, FR-052, FR-063, Edge Cases, G-11).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin tạo được một endpoint GET có một tham số, chạy thử thấy kết quả và lưu trong dưới 3 phút kể từ lúc
  mở trang, bằng chuột và bằng bàn phím (kiểm tay theo quickstart).
- **SC-002**: 100% request tới endpoint GET đã lưu, từ user có policy và tham số hợp lệ, trả đúng các dòng của câu
  `select` trên Postgres, MySQL và SQLite (đo bằng suite của FR-069).
- **SC-003**: 0 lệnh ghi chạy được qua một endpoint GET hoặc qua chạy thử, trên cả ba database (đo bằng bộ đối chiếu).
- **SC-004**: 0 giá trị của người gọi làm đổi cấu trúc câu SQL: mọi ca thử chèn SQL trong bộ test để lại dữ liệu nguyên
  vẹn.
- **SC-005**: 100% request chưa đăng nhập, từ phiên share, từ user không có policy, tới endpoint tắt (khi không
  endpoint đang bật nào khác khớp path, FR-008) hoặc khi cờ tắt bị từ chối với đúng mã trả lời của FR-002, FR-008, FR-050; 0 câu SQL chạy cho các request đó (đo bằng suite của FR-069).
- **SC-006**: 0 câu trả lời cho người gọi chứa thông báo của database, tên bảng, tên cột hay câu SQL (đo bằng suite của
  FR-069 và unit test của bộ chạy).
- **SC-007**: 100% lần gọi POST hoặc PATCH có một câu lỗi hoặc thiếu giá trị (FR-035) để lại 0 thay đổi trong
  database (đo bằng suite của FR-069).
- **SC-008**: 100% lần gọi POST hoặc PATCH có đúng một dòng log; 0 dòng log chứa body hay giá trị tham số; 0 dòng
  activity hay revision mới (dòng log: unit test của controller; activity và revision: suite của FR-069).
- **SC-009**: 100% định nghĩa vi phạm một luật của FR-041 tới FR-045 bị từ chối khi lưu, với lỗi nêu đúng ô hoặc bước.
- **SC-010**: Thay đổi định nghĩa ở một replica có hiệu lực ở các replica khác trong dưới 1 giây tính từ lúc lần
  lưu trả lời, không khởi động lại (chốt 2026-12-19, điểm 15 của plan); khi thông báo giữa các replica bị mất, tối đa 60
  giây (FR-063). [Unverified] Mức 1 giây chưa đo; test deploy của lượt 2 đo.
- **SC-011**: Một lần so sánh và áp dụng của Environment Sync mang được endpoint từ nguồn sang đích cùng loại database;
  100% lần khác loại database bị từ chối kèm lý do.
- **SC-012**: Sau khi xóa một access policy, 0 endpoint còn giữ id của nó.
- **SC-013**: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả ngoài các điểm D-237.x; Directus trên cùng database
  chạy như trước khi tính năng bật.
- **SC-014**: Trang, form và khung chạy thử không có vi phạm axe mức serious trở lên, ở chế độ sáng và tối.
- **SC-015**: Với cờ tắt (mặc định), 0 khác biệt quan sát được so với trước 042 ngoài bảng mới trong database.

## Assumptions

Mục ghi "chốt 2026-12-19" là quyết định của chủ dự án; "mặc định của guide" là mục "Mặc định không hỏi, ghi vào spec" của
khối `/speckit.clarify` trong `docs/speckit/042-custom-api.md` (trạng thái "Đề xuất"); "đề xuất" là mặc định của spec,
chờ clarify hoặc duyệt sau plan.

- "Admin" trong spec là người có `admin_access` (như 036, 037, 040).
- Tên bảng `backoffice_endpoints` và route quản lý `/backoffice/custom-apis` là đề xuất của guide, chủ dự án duyệt cùng
  D-237 và D-237.2 ngày 2026-12-19.
- Người viết SQL chịu trách nhiệm về tính đúng của câu lệnh trên vendor đang chạy; spec không dịch SQL giữa các vendor
  (vì vậy sync bị từ chối khi khác loại database, chốt 2026-12-19).
- Mặc định của guide: `QUERY_LIMIT_MAX` hạ cả -1 và số lớn hơn; chạy thử luôn tối đa 20 dòng; tên bước và tên tham số
  chỉ gồm chữ thường, số, gạch dưới; path không phân biệt dấu gạch chéo cuối; `HEAD` và `OPTIONS` theo cách API đang xử
  lý các route khác; câu lệnh đang chạy bị hủy khi người gọi ngắt kết nối.
- Không có biện pháp chống giả mạo request riêng cho route ghi mới: như mọi route ghi dùng cookie phiên (như 034, 036,
  037).
- Người đã đăng nhập phân biệt được endpoint có thật mà mình không có quyền (403) với path không tồn tại (404): hệ quả
  của lựa chọn 404 cho path không tồn tại (chốt 2026-12-19, bảng quyết định của guide). Chỉ người chưa đăng nhập không
  dò được path (FR-050).
- Không `down` cho migration: gỡ tay bằng xóa bảng và dòng migration trong `backoffice_migrations`.
- Không thêm case benchmark (đề xuất của guide; plan ghi lý do).
- Activity và revision khi tạo, sửa, xóa định nghĩa endpoint: có, như các service `backoffice_*` có sẵn (đo 2026-12-19,
  research M-17): activity cho tạo, sửa, xóa; revision cho tạo và sửa, chứa cả dòng, gồm câu SQL và tham số (điểm 14 của
  plan; mục tiêu 16 chỉ nói về lần gọi endpoint).
- MariaDB, MySQL 5.7 và Postgres 10 tính là database được hỗ trợ (cùng tên vendor); chỉ đo ở `nightly.yml`, không ở CI
  thường (chốt 2026-12-19, điểm 12 của plan).
- **Điểm chờ** (điểm 1 tới 7 trùng khối `/speckit.clarify` của guide; 8 tới 15 phát sinh khi viết spec). Sau hai
  phiên clarify 2026-12-19: điểm 1, 2, 4, 5, 8, 9, 10, 11, 12, 13 đã chốt. Sau lần duyệt 23 điểm của plan cùng
  ngày: điểm 3, 7, 14, 15 đã chốt; điểm 6 (Q-60) chốt sau lượt 2 cùng ngày:
  1. Tham số kiểu mảng cho câu `IN`: chốt clarify 2026-12-19 câu 1, có (FR-013a).
  2. Dạng câu trả lời của lệnh ghi khi bước cuối không trả dòng nào: chốt clarify 2026-12-19 câu 2 (FR-036).
  3. Có cho đặt timeout "không giới hạn" không: chốt 2026-12-19, có, bằng `-1` (FR-022).
  4. Body nhận JSON phẳng hay cả object lồng cho cột json: chốt clarify 2026-12-19 câu 3, thêm kiểu `json` (FR-013b).
  5. Endpoint đang tắt trả 404 hay 403: chốt clarify 2026-12-19 câu 5, 404 (FR-008).
  6. Layout trang và form: design owner duyệt Q-60 2026-12-19, cả 15 câu theo đề xuất (`contracts/web.md`).
  7. Request đang chạy khi định nghĩa bị sửa: chốt 2026-12-19, định nghĩa lúc request bắt đầu.
  8. `access_token` ở query không tính là key không khai báo và không được dùng làm tên tham số: chốt clarify
     2026-12-19 lần 2 câu 3 (FR-014a).
  9. Path cùng hình dạng (`/a/:x` và `/a/:y`): chốt clarify 2026-12-19 câu 4, trùng; đoạn chữ thắng đoạn tham số
     (FR-011, FR-011a).
  10. Người chưa đăng nhập nhận 401 cho mọi `/api/*`, kể cả path không tồn tại: chốt clarify 2026-12-19 lần 2 câu 2
      (FR-050).
  11. Chạy thử cũng qua các kiểm của bước lưu, gồm chặn bảng nhạy cảm: chốt clarify 2026-12-19 lần 2 câu 1 (FR-027).
  12. Mã trả lời trên vendor không được hỗ trợ: chốt clarify 2026-12-19 lần 2 câu 4, quản lý 503, `/api/*` 404
      (FR-004).
  13. Ô "số dòng trả về" có áp cho kết quả bước cuối của POST, PATCH không: chốt clarify 2026-12-19 lần 2 câu 5, có
      (FR-036).
  14. Dạng giá trị của kiểu `date`: chốt 2026-12-19, chuỗi ISO 8601 (ngày hoặc ngày giờ), bind nguyên chuỗi.
  15. Mã trả lời khi bước có cột xuất ra không trả dòng nào: chốt 2026-12-19, 400 với mã riêng (FR-035).
- Ngoài phạm vi (chốt 2026-12-19): method DELETE và câu `delete`; endpoint public không cần đăng nhập; query builder
  viết bằng JavaScript; ghi qua `ItemsService`; chạy thử cho POST và PATCH; rate limit riêng từng endpoint; ghi
  activity; trả kết quả theo luồng (stream); role database riêng cho endpoint; tự sinh OpenAPI cho endpoint tùy chỉnh;
  GraphQL; lịch sử phiên bản của định nghĩa; màn tương ứng trên Directus app.
