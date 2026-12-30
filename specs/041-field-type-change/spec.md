# Feature Specification: Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model

**Feature Branch**: `041-field-type-change` (làm trên `main` như 012–040, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change`)
**Created**: 2026-12-15
**Status**: Lượt 1 xong 2026-12-15 (đo M1–M13, D1–D3 chủ dự án chọn (a), test parity `schema/field-type-change` xanh
ở Postgres, SQLite, MySQL; commit `test(parity): field type change on /fields for the three vendors`); lượt 2 (web) xong
2026-12-15 (commit `feat(web): change the type and length of an existing field in Data Model (spec 041, lượt 2)`,
CI 49481380837; D-234 duyệt 2026-12-15, không có D-234.x). Ảnh hộp xác nhận (T059) xong
2026-12-15. Còn chờ chủ dự án: phần kiểm tay của `quickstart.md` (T062); duyệt lời mới của
`type_change_index_failed` và câu `type_change_group2` cho cặp nhóm 3 từ `string`, `text` (`contracts/web.md`)
**Input**: User description: "Feature 041: đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model. Bối
cảnh: ở Settings > Data Model, ô Type và ô Length của field đã tồn tại bị khóa, giống Directus app; muốn đổi phải gọi
API bằng tay. API PATCH /fields/:collection/:field đã nhận type mới và đổi kiểu cột. Số đo ngày 2026-12-15 [...]: hai
app trả lời giống nhau; trên Postgres và MySQL khi DB từ chối thì kiểu và dữ liệu cũ giữ nguyên; [...] SQLite không bao
giờ từ chối và để lại dữ liệu sai kiểu. Mục tiêu: 1. Admin mở field thường đã có, chọn kiểu khác ở ô Type và lưu [...].
2. Ô Type của field đã có chỉ liệt kê kiểu hiện tại và các kiểu đích được phép (ba nhóm trên Postgres và MySQL) [...].
3. Trên SQLite chỉ có các cặp đã đo là dữ liệu đúng [...]. 4. Trên vendor chưa đo và khi API là Directus, ô Type và ô
Length vẫn khóa [...]. 5. Field vẫn khóa ô Type: alias, khóa chính, field tự tăng, field quan hệ, field hệ thống, cột
generated [...]. 6. Field string đã có sửa được ô Length [...]. 7. Field đang có unique, index thường hoặc index của 030
vẫn đổi kiểu được; sau khi đổi kiểu xong, các index đó tồn tại trở lại [...]. 8. Khi kiểu đổi, interface, display và
special không còn hợp kiểu mới bị bỏ như ở form tạo field [...]. 9. Trước khi lưu luôn có hộp xác nhận [...]. 10. Khi DB
từ chối, form báo lỗi dễ hiểu kèm thông báo của DB, field giữ kiểu cũ [...]. 11. Lưu thành công thì danh sách field,
trang Content và các form hiện theo kiểu mới [...]. 12. Không thêm quyền mới. [...] Khác biệt với Directus ghi từ D-234
[...]. Ngoài phạm vi: đổi tên field, đổi kiểu khóa chính, đổi kiểu field quan hệ, kiểm trước từng dòng dữ liệu, tự sao
lưu cột cũ, hoàn tác, đổi kiểu hàng loạt, đổi kiểu không khóa bảng, đổi precision và scale của field decimal hoặc float
đã có, màn tương ứng trên Directus app." (bản đầy đủ: khối `/speckit.specify` trong
`docs/speckit/041-field-type-change.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution: feature không thêm bảng, cột, migration hay route. Màn hình khác Directus app ghi theo Nguyên
  tắc X (bảng "Khác biệt so với Directus", tech lead duyệt). Câu trả lời của API `/fields` giữ như Directus (Nguyên tắc
  III).
- Không dependency mới, không biến môi trường mới.
- Bản 041 soạn ngày 2026-12-13 đã bị chủ dự án bỏ và không dùng lại. Spec này viết từ các câu trả lời của chủ dự án ngày
  2026-12-15 (mục "Clarifications") và từ số đo cùng ngày (`docs/speckit/041-field-type-change.md`, phần "Kết quả đo").
- D-234 và recipe Q-59 (hộp xác nhận, lời giải thích ô bị khóa, lỗi trong drawer; bốn câu ở `contracts/web.md`): chủ dự
  án kiêm tech lead và design owner duyệt 2026-12-15 sau `/speckit.plan`, cùng mười hai điểm của `plan.md`.
- Lượt `/speckit.clarify` ngày 2026-12-15 chốt năm trong tám điểm ở mục "Điểm chờ `/speckit.clarify`" (Assumptions). Ba
  điểm còn lại (3, 5, 8) duyệt theo đề xuất ngày 2026-12-15 sau `/speckit.plan`; điểm 5 và 8 chờ số đo của lượt đầu.
- Rà ba checklist ngày 2026-12-15 (`checklists/data-safety.md`, `api-compat.md`, `a11y.md`): chủ dự án trả lời bốn câu
  (mục "Clarifications", phần rà checklist); các chỗ sửa lời theo checklist ghi "rà checklist".
- `/speckit.analyze` ngày 2026-12-15: chủ dự án duyệt bản sửa ("Áp, IN2 theo A"): test đối chiếu so cả lời báo lỗi, chạy lần
  lượt như 006 (FR-038); luật dừng của lượt đầu chỉ cho tự xử lý cặp M11, M12 (FR-009).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Đổi kiểu một field thường ngay trên Data Model (Priority: P1) 🎯 MVP

Admin đã tạo một field với kiểu chưa đúng (ví dụ lưu số trong field `string`) và collection đã có dữ liệu. Admin mở
field đó trong Settings > Data Model, chọn kiểu khác ở ô Type, xác nhận và lưu. Cột đổi kiểu, dữ liệu cũ được database ép
sang kiểu mới. Nếu database từ chối vì có dòng không hợp kiểu mới, admin thấy lý do và field giữ nguyên như trước.

**Why this priority**: đây là giá trị chính của feature. Hiện nay admin phải gọi API bằng tay, và phải biết rằng request
cần gửi kèm phần mô tả cột thì cột mới đổi.

**Independent Test**: tạo collection có field `string` chứa `"42"`, đổi sang `integer` trên giao diện, mở trang Content
và thấy số 42; lặp lại với dữ liệu có `"abc"` và thấy lỗi, kiểu cũ còn nguyên.

**Acceptance Scenarios**:

1. **Given** field thường kiểu `string` trên Postgres, mọi dòng là chuỗi số, **When** admin chọn `integer` ở ô Type,
   bấm lưu và xác nhận, **Then** field có kiểu `integer`, mọi dòng đọc ra là số, drawer đóng.
2. **Given** field `string` có một dòng `"abc"`, **When** admin đổi sang `integer` và xác nhận, **Then** form báo lỗi dễ
   hiểu kèm thông báo của database, field vẫn là `string`, dữ liệu không đổi, drawer vẫn mở với lựa chọn của admin.
3. **Given** field thường kiểu `integer`, **When** admin mở ô Type, **Then** danh sách chỉ có `integer` và các kiểu đích
   của `integer` trong bảng cặp kiểu của vendor đang chạy; không có kiểu nào khác.
4. **Given** admin đã chọn kiểu mới, **When** hộp xác nhận hiện, **Then** hộp nêu kiểu cũ, kiểu mới và việc bảng bị sửa
   cấu trúc khi đang có dữ liệu; bấm Hủy thì không request nào được gửi và form giữ nguyên.
5. **Given** lưu thành công, **When** admin mở danh sách field, trang Content của collection và form sửa item,
   **Then** cả ba hiện theo kiểu mới mà không phải tải lại trang.
6. **Given** kiểu mới không hợp interface đang chọn, **When** admin chọn kiểu mới, **Then** interface, display và
   special không hợp bị bỏ (FR-016), admin chọn lại trước khi lưu, và hộp xác nhận nêu interface hoặc display bị bỏ nếu
   admin chưa chọn lại.
7. **Given** field `bigInteger` có giá trị 3000000000, **When** admin đổi sang `integer`, **Then** form báo số vượt
   khoảng, field vẫn là `bigInteger`.

---

### User Story 2 - Biết trước khi nào dữ liệu sẽ mất (Priority: P1)

Một số cặp kiểu đổi được nhưng database tự sửa dữ liệu mà không báo lỗi: làm tròn số, giảm độ chính xác, cắt chuỗi, bỏ
phần giờ. Với các cặp này, và khi giảm độ dài của field `string`, hộp xác nhận nêu đúng điều sẽ mất để admin quyết định.

**Why this priority**: đổi kiểu trên bảng đang có dữ liệu không hoàn tác được. Không có lời cảnh báo đúng cặp thì feature
gây mất dữ liệu mà người dùng không biết.

**Independent Test**: đổi `decimal` sang `integer` trên field có 1.5 và thấy câu cảnh báo làm tròn trước khi lưu; sau khi
lưu giá trị là 2.

**Acceptance Scenarios**:

1. **Given** field `decimal`, **When** admin đổi sang `integer`, **Then** hộp xác nhận nêu giá trị sẽ bị làm tròn; với
   `float` sang `decimal`, hộp nêu giá trị bị làm tròn theo scale của kiểu mới.
2. **Given** field `text` trên Postgres, **When** admin đổi sang `string`, **Then** hộp xác nhận nêu chuỗi dài hơn độ dài
   tối đa sẽ bị cắt.
3. **Given** field `timestamp`, **When** admin đổi sang `date`, **Then** hộp xác nhận nêu phần giờ sẽ mất và ngày được
   lấy theo múi giờ của kết nối database; với field `dateTime` hộp chỉ nêu phần giờ sẽ mất (D1, chủ dự án 2026-12-15).
4. **Given** field `dateTime`, **When** admin đổi sang `timestamp` hoặc ngược lại, **Then** hộp xác nhận nêu giá trị
   được hiểu theo múi giờ của kết nối database.
5. **Given** field `string` độ dài 255, **When** admin sửa ô Length thành 100, **Then** hộp xác nhận nêu độ dài cũ, độ
   dài mới và rủi ro cắt chuỗi; sửa thành 1000 thì hộp chỉ nêu độ dài cũ, độ dài mới và việc bảng bị sửa cấu trúc.
6. **Given** cặp thuộc nhóm 1 hoặc nhóm 2, **When** hộp xác nhận hiện, **Then** hộp không có câu cảnh báo mất dữ liệu.
7. **Given** bất kỳ lần đổi kiểu hay độ dài nào, **When** hộp xác nhận hiện, **Then** nút xác nhận có dạng hành động
   nguy hiểm và hộp dùng được hoàn toàn bằng bàn phím.

---

### User Story 3 - Field có index vẫn đổi kiểu được và index còn sau khi đổi (Priority: P2)

Field đang có unique, index thường, hoặc nằm trong index ghép hay index trigram (feature 030) vẫn đổi kiểu được. Sau khi
đổi xong, các index đó tồn tại trở lại mà admin không phải tạo tay. Index sẽ bị bỏ (index database không tạo được trên
kiểu mới, index trigram khi kiểu mới không phải chuỗi) được nêu tên trước khi admin xác nhận.

**Why this priority**: field đã dùng lâu thường có index. Nếu đổi kiểu làm mất index mà không ai biết thì truy vấn chậm
đi và ràng buộc unique biến mất.

**Independent Test**: tạo field `integer` có unique và một index ghép, đổi sang `bigInteger`, mở thẻ Indexes và phần
Schema của field: unique và index ghép còn đủ.

**Acceptance Scenarios**:

1. **Given** field `integer` có unique, **When** admin đổi sang `bigInteger`, **Then** sau khi lưu field vẫn unique và
   thêm một dòng trùng giá trị bị từ chối.
2. **Given** field nằm trong một index ghép của 030, **When** admin đổi kiểu field, **Then** sau khi lưu index ghép đó
   có trong thẻ Indexes với trạng thái sẵn sàng, cùng tên, cùng các cột.
3. **Given** field `string` có index trigram, **When** admin đổi sang `integer`, **Then** hộp xác nhận nêu tên index
   trigram là sẽ bị bỏ vì không dùng được trên kiểu không phải chuỗi; sau khi admin xác nhận và lưu, index đó không còn
   trong thẻ Indexes.
4. **Given** kiểu đã đổi xong nhưng một index không tạo lại được, **When** việc lưu kết thúc, **Then** field giữ kiểu
   mới, giao diện báo index nào chưa tạo lại được kèm lý do bằng một thông báo ở lại tới khi admin đóng, và kiểu không
   bị đổi ngược về kiểu cũ.

---

### User Story 4 - Ô bị khóa nói rõ vì sao (Priority: P2)

Không phải field nào, database nào cũng đổi kiểu được. Khi ô Type hoặc ô Length khóa, admin đọc được lý do: loại field
không hỗ trợ, database chưa được đo, hoặc API đang dùng không phải Backoffice.

**Why this priority**: không có lý do thì admin không phân biệt được "không được phép" với "lỗi giao diện", và sẽ tìm
cách đổi bằng tay ở những chỗ không an toàn.

**Independent Test**: mở khóa chính, một field m2o, một field alias và một field `csv`; ô Type khóa ở cả bốn (với field alias
là ô Alias) và mỗi ô có lý do đọc được bằng bàn phím.

**Acceptance Scenarios**:

1. **Given** field là khóa chính, field tự tăng, field quan hệ (m2o, file), field alias, cột generated hoặc field của
   collection hệ thống, **When** admin mở field, **Then** ô Type khóa và có lý do tương ứng.
2. **Given** database là SQLite, **When** admin mở ô Type của field `string`, **Then** danh sách chỉ có `string` và
   `text`.
3. **Given** database là SQLite và field có kiểu `text`, `time`, `dateTime` hoặc `timestamp`, **When** admin mở field,
   **Then** ô Type khóa với lý do "không có kiểu đích trên database này".
4. **Given** database là vendor chưa đo, **When** admin mở field thường đã có, **Then** ô Type và ô Length khóa như hiện
   nay, kèm lý do.
5. **Given** API là Directus, **When** admin mở field thường đã có, **Then** ô Type và ô Length khóa như hiện nay, kèm
   lý do, và giao diện không gửi request nào mới ngoài lần hỏi `GET /backoffice/sync` của 032 (FR-003).
6. **Given** field có kiểu `csv`, `hash` hoặc `geometry`, **When** admin mở field, **Then** ô Type khóa vì kiểu này
   không có kiểu đích.
7. **Given** form tạo field mới, **When** admin mở ô Type, **Then** danh sách kiểu như hiện nay, không bị bảng cặp kiểu
   giới hạn.

---

### User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung database. Sau khi Backoffice đổi kiểu một field, Directus đọc và ghi field đó theo kiểu
mới. API `/fields` của Backoffice vẫn trả lời giống Directus với cùng request.

**Why this priority**: Nguyên tắc II, III và IV của constitution. Đổi cấu trúc bảng dùng chung là thay đổi mà bên kia phải
thấy đúng.

**Independent Test**: đổi kiểu ở Backoffice rồi đọc `/fields` và `/items` ở Directus trên cùng database; kiểu và giá trị
giống hai bên. Gửi cùng một request đổi kiểu cho hai app, lần lượt trên cùng một field dựng lại như nhau; câu trả lời giống nhau.

**Acceptance Scenarios**:

1. **Given** hai app trên cùng database, **When** Backoffice đổi `string` sang `integer`, **Then** Directus trả kiểu
   `integer` cho field đó và trả giá trị số cho các item.
2. **Given** cùng một request đổi kiểu của một cặp trong bảng, **When** gửi cho Directus và cho Backoffice trên cùng một
   field dựng lại như nhau, **Then** mã trả lời, body (kể cả lời báo lỗi), kiểu đọc lại và dữ liệu đọc lại giống nhau, cả ca ép được và ca không ép được.
3. **Given** Directus app trên cùng database, **When** mở field vừa đổi kiểu, **Then** Directus app hiện kiểu mới; ô Type
   của Directus app vẫn khóa như trước.
4. **Given** request đổi kiểu sang hoặc từ alias, **When** gửi cho hai app, **Then** cả hai từ chối như hiện nay.

---

### Edge Cases

- Cột chỉ có null hoặc bảng chưa có dòng nào: mọi cặp trong bảng đổi được; hộp xác nhận vẫn hiện.
- Admin chọn kiểu mới rồi chọn lại kiểu cũ trước khi lưu: không có hộp xác nhận về kiểu, không request đổi kiểu.
- Admin chỉ sửa thuộc tính khác của field đã có (ghi chú, interface, bắt buộc): lưu như hiện nay, không có hộp xác nhận.
- Đổi kiểu và sửa thuộc tính khác trong cùng một lần lưu: nếu database từ chối việc đổi kiểu thì không thay đổi nào của
  lần lưu đó được giữ. Đo 2026-12-15 (M13): Postgres và MySQL từ chối thì `meta.note`, `meta.interface`,
  `meta.display` giữ giá trị cũ.
- `text` sang `string` kèm độ dài tự chọn: hộp xác nhận nêu độ dài mới và rủi ro cắt chuỗi. Trên MySQL chuỗi dài hơn độ
  dài mới làm database từ chối (đo 2026-12-15); trên Postgres chuỗi bị cắt.
- `integer` sang `float` trên MySQL với số lớn: database từ chối (đo); trên Postgres số lớn mất độ chính xác (đo:
  2147483647 thành 2147483600).
- Kiểu đích `timestamp` trên SQLite đọc lại là `dateTime` khi request không kèm cờ đọc timestamp (đo 2026-12-15). Giao
  diện gửi kèm cờ đó (plan điểm 8); có cờ thì đọc lại `timestamp` (M7, đo 2026-12-15).
- `bigInteger` trên Postgres đọc ra dạng chuỗi (đo, như hiện nay với mọi field `bigInteger`): sau `integer` sang
  `bigInteger` trang Content hiện giá trị như một field `bigInteger` tạo mới.
- Đổi kiểu làm hai dòng thành trùng nhau trên field unique (ví dụ `decimal` sang `integer`: 1.5 và 2 cùng thành 2):
  Postgres và MySQL từ chối (400, lời báo "has to be unique"), kiểu cũ giữ nguyên (M2, đo 2026-12-15).
- Field có giá trị mặc định: mặc định bị xóa khỏi form khi kiểu đổi và hộp xác nhận nêu điều đó (FR-017). Request không
  nói gì về mặc định thì API áp lại mặc định cũ, và mặc định không hợp kiểu mới làm database từ chối (500, M3).
- Field NOT NULL: đổi kiểu được, `is_nullable` vẫn `false`, dữ liệu đúng trên ba vendor (M4, đo 2026-12-15).
- Field được dùng trong sort hoặc filter của preset, trong quyền, flow, display template hay điều kiện của form: các chỗ
  đó không tự đổi. Preset có filter không còn hợp kiểu mới hiện lỗi của trang danh sách kèm nút đặt lại (D-227; M8:
  filter `_contains` sau `string` sang `integer` làm `/items` trả 400 ở cả hai app). Cũng vậy với field đang là field sắp xếp của collection hoặc của một quan hệ, field archive của collection
  và field tên collection của m2a: ô Type của chúng mở như field thường (chủ dự án 2026-12-15, rà checklist: chỉ ghi
  vào tài liệu). Hộp xác nhận không liệt kê nơi dùng field; tài liệu nêu (FR-037).
- Bảng lớn: database có thể khóa bảng trong lúc đổi kiểu, các request đọc ghi vào bảng chờ tới khi xong (M10, Postgres,
  10,2 triệu dòng: `integer` sang `bigInteger` 19 giây, đọc ghi bảng đó chờ suốt thời gian đó; `string` sang `text`
  dưới 1 giây). Giao diện hiện trạng thái đang lưu tới khi có câu trả lời. Request hết thời gian chờ hoặc mất kết nối trước khi có câu trả lời:
  FR-031.
- Hai admin đổi cùng một field cùng lúc: lần lưu sau thấy kiểu hiện tại khác kiểu lúc mở; kết quả theo database, form
  đọc lại kiểu thật sau khi lưu.
- Request đổi kiểu trả thành công nhưng kiểu đọc lại vẫn là kiểu cũ: form báo lỗi, không báo thành công.
- Mất kết nối giữa lúc đổi kiểu và lúc tạo lại index: mở lại field thấy kiểu mới; index còn thiếu thấy ở thẻ Indexes và
  phần Schema.
- Environment Sync (032): thay đổi kiểu hiện ở nhóm schema khi so hai môi trường như mọi thay đổi field khác; áp sang
  môi trường đích đổi kiểu và chuyển dữ liệu, unique giữ (M8, Postgres, đo 2026-12-15).
- Người không phải admin: không vào được Data Model như hiện nay.

## Requirements *(mandatory)*

### Functional Requirements

**Điều kiện mở ô Type và ô Length**

- **FR-001**: Ô Type của một field đã có PHẢI sửa được khi đủ mọi điều kiện: field có cột trong database (không phải
  alias: o2m, m2m, m2a, translations, presentation, group); không phải khóa chính; không tự tăng; không có quan hệ trỏ
  từ field này (m2o, file); không phải cột generated; không thuộc collection hệ thống; kiểu hiện tại có ít nhất một kiểu
  đích trong bảng cặp kiểu của vendor đang chạy; API là Backoffice; vendor đã đo (Postgres, MySQL, SQLite).
- **FR-002**: Khi một điều kiện của FR-001 không đạt, ô Type PHẢI khóa như hiện nay và PHẢI có lời giải thích lý do. Lời
  giải thích PHẢI đọc được bằng bàn phím và bằng screen reader, không chỉ hiện khi rê chuột: nó là chữ luôn hiện cạnh
  ô, nằm trong thứ tự đọc của trang, và không đòi focus vào ô đang khóa. Mỗi điều kiện có một lý do được đặt tên, kèm
  thứ tự khi nhiều điều kiện cùng đúng, ở `contracts/web.md` (rà checklist).
- **FR-003**: Khi API là Directus, ô Type và ô Length của field đã có PHẢI khóa như hiện nay, kèm lý do (FR-002), và
  giao diện KHÔNG gửi request nào mới so với trước 041 (chủ dự án 2026-12-15), trừ lần hỏi `GET /backoffice/sync` có
  sẵn của 032: mỗi phiên mở app hỏi một lần cho một API, Directus trả 404. Ở cửa sổ từ 1280 px menu Settings hỏi trước
  khi mở field; dưới 1280 px menu nằm trong drawer đang đóng, nên lần hỏi này có thể chạy khi mở field (chủ dự án chấp
  nhận 2026-12-15, T071).
- **FR-004**: Trên vendor chưa đo (MSSQL, Oracle, CockroachDB và vendor khác), ô Type và ô Length của field đã có PHẢI
  khóa, kèm lý do. Vendor chỉ được mở khi có số đo của vendor đó (chủ dự án 2026-12-15). API báo chung một tên cho
  MySQL 8, MySQL 5.7 và MariaDB; M9 (2026-12-15) đo MariaDB 11.4 và MySQL 5.7 cùng nhóm với MySQL 8 ở mọi cặp của bảng,
  nên ba bản dùng chung bảng `mysql` (D3, chủ dự án chọn (a) 2026-12-15; plan điểm 2). Khác biệt đã đo: MariaDB từ chối
  `string`, `text` sang `float` bằng 500 thay vì 400 (lời báo hiện nguyên văn, FR-029), và từ chối chuỗi có múi giờ sang
  `dateTime` bằng 500, kiểu và dữ liệu giữ nguyên (đo 2026-12-31; MySQL 8 đổi giờ); MySQL 5.7 cần
  `explicit_defaults_for_timestamp=1` thì Directus mới cài được.
- **FR-005**: Mọi field của collection hệ thống (`directus_*`, `backoffice_*`) PHẢI giữ ô Type và ô Length khóa, kể cả
  field người dùng thêm vào collection đó, kèm lý do (chốt clarify 2026-12-15 câu 4).
- **FR-006**: Form tạo field mới KHÔNG ĐƯỢC đổi: danh sách kiểu, các ô phụ và hành vi như hiện nay.
- **FR-007**: Ô Key của field đã có PHẢI vẫn khóa (đổi tên field ngoài phạm vi).

**Bảng cặp kiểu**

- **FR-008**: Ô Type của field đã có PHẢI chỉ liệt kê kiểu hiện tại và các kiểu đích của kiểu đó theo bảng dưới, đúng
  vendor đang chạy. Cặp không có trong bảng KHÔNG ĐƯỢC chọn được.
- **FR-009**: Trên Postgres và MySQL, bảng cặp kiểu PHẢI là (chủ dự án chốt 2026-12-15; `float` sang `decimal` thêm ở
  clarify câu 3 cùng ngày; các cặp sang nhóm 3 theo số đo lượt 1 M11, M12 và D1 cùng ngày, đoạn dưới bảng):

  | Kiểu hiện tại | Nhóm 1: an toàn                          | Nhóm 2: database từ chối dòng không hợp                                                        | Nhóm 3: mất dữ liệu không báo lỗi |
  |---------------|------------------------------------------|------------------------------------------------------------------------------------------------|-----------------------------------|
  | `string`      | `text`                                   | `integer`, `bigInteger`, `boolean`, `json`                                                     | `float`, `decimal`, `date`, `time`, `dateTime`, `timestamp` |
  | `text`        | —                                        | `integer`, `bigInteger`, `boolean`, `json`                                                     | `string`, `float`, `decimal`, `date`, `time`, `dateTime`, `timestamp` |
  | `integer`     | `bigInteger`, `string`, `text`           | `decimal`                                                                                      | `float`                           |
  | `bigInteger`  | `string`, `text`                         | `integer`, `decimal`                                                                           | `float`                           |
  | `float`       | `string`, `text`                         | —                                                                                              | `integer`, `bigInteger`, `decimal` |
  | `decimal`     | `string`, `text`                         | —                                                                                              | `integer`, `bigInteger`, `float`  |
  | `boolean`     | `string`, `text`, `integer`              | —                                                                                              | —                                 |
  | `date`        | `string`, `text`, `dateTime`              | —                                                                                             | `timestamp`                       |
  | `time`        | `string`, `text`                         | —                                                                                              | —                                 |
  | `dateTime`    | `string`, `text`                         | —                                                                                              | `date`, `time`, `timestamp`       |
  | `timestamp`   | `string`, `text`                         | —                                                                                              | `date`, `time`, `dateTime`        |
  | `uuid`        | `string`, `text`                         | —                                                                                              | —                                 |
  | `json`        | `text`                                   | —                                                                                              | `string`                          |

  Nhóm ghi kết quả xấu nhất đã đo trên hai vendor. Trên MySQL, `text` sang `string` có chuỗi dài hơn độ dài mới và
  `integer`, `bigInteger` sang `float` có số lớn bị từ chối thay vì mất dữ liệu (đo); kết quả theo vendor ghi trong test
  đối chiếu. Nhóm 1 và nhóm 2 xếp theo số đo ngày 2026-12-15 với dữ liệu mẫu của lần đo. Lượt 1 (2026-12-15) đo hai
  trường hợp mà chủ dự án cho tự xử lý (rà checklist, phương án A sau `/speckit.analyze`) và chuyển sang nhóm 3 các cặp
  database sửa dữ liệu mà không báo lỗi: `json` sang `string` (Postgres cắt chuỗi dài hơn độ dài, M11); `string`,
  `text` sang `decimal` (làm tròn theo scale), `float` (mất độ chính xác), `date` (mất phần giờ), `time` (mất phần
  ngày), `dateTime` (bỏ hoặc đổi múi giờ của chuỗi) (M12). Theo D1 (chủ dự án chọn (a) 2026-12-15) `date` sang
  `timestamp` và `string`, `text` sang `timestamp` cũng là nhóm 3 `timezone`. Nguồn `string`, `text` ở nhóm 3 vẫn có
  thể bị database từ chối khi có giá trị không đổi được (như nhóm 2). Mọi kết quả khác bảng ở cặp khác (cặp nhóm 2
  không bị từ chối, cặp nhóm 1 mất dữ liệu, cặp SQLite sai, hai app trả lời khác) thì dừng và hỏi chủ dự án (chủ dự án
  2026-12-15, sau `/speckit.analyze`).

- **FR-010**: Các cặp sau KHÔNG ĐƯỢC có trong danh sách trên mọi vendor: `string` hoặc `text` sang `uuid`; `integer`
  sang `boolean`; `boolean` sang `bigInteger`, `float`, `decimal`; mọi cặp giữa kiểu số và kiểu ngày giờ; `time` sang
  `date`, `dateTime`, `timestamp`; `uuid` hoặc `json` sang kiểu không phải chuỗi; kiểu không phải chuỗi sang `json`;
  mọi cặp có `csv`, `hash`, `geometry` ở một trong hai phía.
- **FR-011**: Trên SQLite, bảng cặp kiểu PHẢI chỉ gồm các cặp đã đo là dữ liệu đúng (chủ dự án 2026-12-15): `string` sang
  `text`; `integer` sang `bigInteger`, `string`, `text`; `bigInteger`, `float`, `decimal`, `uuid`, `json` sang `string`,
  `text`; `boolean` sang `string`, `text`, `integer`; `date` sang `dateTime`, `timestamp`. Trên SQLite không có nhóm 2
  và nhóm 3. `date` sang `timestamp` ở trong bảng: có cờ `cast-timestamp` thì kiểu đọc lại là `timestamp` (M7, Edge
  Cases).
- **FR-012**: Bảng cặp kiểu PHẢI là một danh sách duy nhất mà giao diện và test đối chiếu cùng dùng, hoặc có test bảo
  đảm hai danh sách giống nhau.

**Độ dài của field string**

- **FR-013**: Ô Length của field `string` đã có PHẢI sửa được (tăng hoặc giảm) khi field đạt các điều kiện của FR-001
  trừ điều kiện về kiểu đích (chủ dự án 2026-12-15). Giới hạn giá trị như ở form tạo field. M5 (2026-12-15): độ dài
  đọc lại là độ dài mới trên ba vendor, nên ô Length mở trên cả ba (điểm chờ 8).
- **FR-014**: Giảm độ dài (độ dài mới nhỏ hơn độ dài hiện tại, bất kể dữ liệu) PHẢI được coi là thay đổi có rủi ro cắt
  chuỗi và cảnh báo như nhóm 3. Tăng độ dài chỉ cần hộp xác nhận chung. Khi kiểu đích là `string`, kiểu hiện tại không
  phải `string` và độ dài chọn dưới 255, hộp xác nhận cũng PHẢI có cảnh báo cắt chuỗi (chủ dự án 2026-12-15, rà
  checklist). Khi có chuỗi dài hơn độ dài mới (M5, M11): Postgres cắt không báo, MySQL từ chối (400), SQLite giữ
  nguyên chuỗi dài hơn độ dài khai báo.
- **FR-015**: 041 KHÔNG đổi hành vi của ô precision và scale của field `decimal` hoặc `float` đã có: hai ô này hiện sửa
  được như ở Directus app và không có hộp xác nhận của 041 (sửa lời ở plan 2026-12-15 sau khi đọc code, research R14;
  bản đầu ghi "vẫn khóa" là sai). Khi kiểu đích là `decimal` hoặc `float`, precision và scale lấy mặc định của form tạo
  field và sửa được trước khi lưu.

**Form khi kiểu đổi**

- **FR-016**: Khi admin chọn kiểu mới, special PHẢI đặt lại theo kiểu mới và interface không hợp kiểu mới PHẢI bị bỏ,
  như ở form tạo field; display không hợp kiểu mới cũng PHẢI bị bỏ (hành vi của 041 cho field đã có; form tạo field
  không đụng display, research R5). Admin chọn lại trước khi lưu. Sau khi lưu, interface và display đã bỏ không còn trên
  field. Các ô phụ của Schema (độ dài, precision, scale) PHẢI theo kiểu mới như ở form tạo field. Field không có
  interface hoặc display là trạng thái hợp lệ ở cả hai app (dùng mặc định của kiểu). Khi interface hoặc display bị bỏ
  mà admin chưa chọn cái mới, hộp xác nhận PHẢI nêu điều đó (chủ dự án 2026-12-15, rà checklist).
- **FR-017**: Giá trị mặc định của field PHẢI bị xóa khỏi form khi kiểu của field đã có đổi (form tạo field không đổi,
  research R4); admin nhập lại nếu cần. Khi field có mặc định trước khi đổi và admin không nhập lại, hộp xác nhận PHẢI
  nêu mặc định cũ sẽ bị bỏ, và sau khi lưu field không còn giá trị mặc định (chốt clarify 2026-12-15 câu 5). Request
  có `default_value: null` thì API bỏ mặc định cũ (M3, đo 2026-12-15).
- **FR-018**: Admin chọn lại kiểu cũ trước khi lưu thì form PHẢI trở về trạng thái không đổi kiểu: không hộp xác nhận về
  kiểu, không request đổi kiểu.

**Hộp xác nhận**

- **FR-019**: Trước khi lưu một thay đổi kiểu hoặc độ dài của field đã có, giao diện PHẢI hiện hộp xác nhận nêu: tên
  field, kiểu cũ và kiểu mới (hoặc độ dài cũ và độ dài mới), và việc bảng bị sửa cấu trúc khi đang có dữ liệu. Hộp luôn
  nêu thêm: database tự chuyển dữ liệu cũ (FR-040), thay đổi không hoàn tác được trong app, và bảng lớn có thể bị khóa
  trong lúc chạy (FR-041). Không xác nhận thì KHÔNG ĐƯỢC gửi request nào.
- **FR-020**: Với cặp nhóm 3 và khi giảm độ dài, hộp xác nhận PHẢI nêu đúng một loại mất mát của cặp đó: làm tròn thành
  số nguyên (`float`, `decimal` sang `integer`, `bigInteger`); làm tròn theo scale của kiểu mới (`float`, `string`,
  `text` sang `decimal`); mất độ chính xác (`integer`, `bigInteger`, `decimal`, `string`, `text` sang `float`); chuỗi
  dài hơn độ dài mới bị cắt hoặc bị database từ chối (`text`, `json` sang `string`, giảm độ dài, và trường hợp của
  FR-014); mất phần giờ (`dateTime`, `string`, `text` sang `date`); mất phần giờ và ngày lấy theo múi giờ của kết nối
  database (`timestamp` sang `date`); mất phần ngày (`dateTime`, `string`, `text` sang `time`); mất phần ngày và giờ lấy
  theo múi giờ của kết nối database (`timestamp` sang `time`); giá trị hiểu theo múi giờ của kết nối database
  (`dateTime` và `timestamp` đổi cho nhau, `date` sang `timestamp`, `string`, `text` sang `dateTime`, `timestamp`). M6
  đo với phiên database ở `Asia/Seoul` (Postgres) và `+09:00` (MySQL); D1, chủ dự án chọn (a) 2026-12-15. Cặp nhóm 1 và
  nhóm 2 KHÔNG ĐƯỢC hiện
  câu cảnh báo mất dữ liệu, trừ trường hợp của FR-014. Các dòng "mặc định cũ bị bỏ" (FR-017), "interface hoặc display
  bị bỏ" (FR-016) và "index bị xóa" (FR-026) là mất cấu hình: chúng có thể hiện ở mọi nhóm và không tính là cảnh báo mất
  dữ liệu. Một lần lưu có nhiều nhất một loại mất mát: lần lưu đổi kiểu dùng loại của cặp (đích `string` là cắt chuỗi),
  lần lưu chỉ đổi độ dài dùng cắt chuỗi.
- **FR-021**: Nút xác nhận PHẢI có dạng hành động nguy hiểm theo design-system. Hộp PHẢI dùng được bằng bàn phím, có
  nhãn, đạt AA ở chế độ sáng và tối.
- **FR-022**: Hộp xác nhận KHÔNG đếm số dòng bị ảnh hưởng và KHÔNG kiểm trước từng dòng (ngoài phạm vi).
- **FR-023**: Lưu field đã có mà không đổi kiểu và không đổi độ dài PHẢI như hiện nay, không có hộp xác nhận này.

**Index**

- **FR-024**: Field đang có unique, index thường, hoặc nằm trong index ghép hay index trigram của 030 PHẢI vẫn đổi kiểu
  và đổi độ dài được (chủ dự án 2026-12-15). FR-025..FR-027 áp cho cả lần lưu chỉ đổi độ dài.
- **FR-025**: Sau khi đổi kiểu thành công, mọi index có trước đó và tồn tại được trên kiểu mới PHẢI tồn tại trở lại mà
  admin không phải tạo tay: cùng tên, cùng các cột, cùng tính unique, cùng loại (chủ dự án 2026-12-15: "sau khi đổi xong
  tự tạo lại index"). M1 (2026-12-15): database giữ unique, index thường, index ghép và index trigram của field (cùng
  tên, cùng cột) ở mọi lần đổi kiểu mà database chạy, trên ba vendor (nhánh 1 của research R6), nên web không bỏ và
  không tạo lại chúng, trừ index của FR-026; không cần sửa API (không có D-234.1).
- **FR-026**: Index bị bỏ khi đổi kiểu PHẢI được nêu tên trong hộp xác nhận. Quy tắc đủ theo M1 (2026-12-15):
  - unique, index thường của field và index ghép của 030 có field, khi database không tạo được index đó trên kiểu đích:
    Postgres đích `json`; MySQL đích `text`, `json`; SQLite không có. Database từ chối cả lần đổi kiểu khi index còn
    (500), và bỏ index trong cùng PATCH đổi kiểu không được, nên web bỏ index bằng request riêng trước PATCH;
  - index trigram của 030 khi kiểu đích không phải `string` hoặc `text`: database giữ được (Postgres viết lại thành
    `lower((col)::text)`), nhưng web bỏ vì index không có ích trên kiểu không phải chuỗi [Inference: `?search=` không
    tìm chuỗi trên field số, chưa đo] (D2, chủ dự án chọn (a) 2026-12-15).
  Admin xác nhận thì kiểu được đổi và index đó bị xóa hẳn (không còn trong thẻ Indexes); admin hủy thì không gì thay
  đổi. Kiểu đích đó vẫn chọn được (chốt clarify 2026-12-15 câu 1).
- **FR-027**: Khi kiểu đã đổi nhưng một index không tạo lại được, field PHẢI giữ kiểu mới và giao diện PHẢI báo index
  nào chưa tạo lại được kèm lý do, bằng một thông báo ở lại tới khi admin đóng. Index của 030 hiện trạng thái lỗi ở thẻ
  Indexes; unique và index thường chưa tạo lại thấy ở ô Unique và ô Index của tab Schema; admin sửa dữ liệu rồi tạo
  lại. Hệ thống KHÔNG ĐƯỢC tự đổi ngược về kiểu cũ (chốt clarify 2026-12-15 câu 2). Các index khác của field vẫn được
  tạo lại. Theo M1 trường hợp này không xảy ra trên ba vendor đã đo: database giữ các index tồn tại được trên kiểu mới
  (FR-025) và index của FR-026 bị bỏ hẳn. Khi database từ chối việc đổi kiểu, các index đã bỏ theo FR-026 PHẢI được
  tạo lại, và index nào không tạo lại được cũng được báo như trên; trong lúc index bị bỏ, ràng buộc unique
  không có hiệu lực, dòng trùng được thêm vào lúc đó làm việc tạo lại thất bại, và tài liệu ghi giới hạn này.

**Lưu và lỗi**

- **FR-028**: Lưu thành công nghĩa là cột đã đổi: sau khi lưu, kiểu (hoặc độ dài) đọc lại từ API PHẢI là giá trị mới.
  Nếu API trả thành công mà kiểu đọc lại vẫn cũ, form PHẢI báo lỗi.
- **FR-029**: Khi database từ chối (dữ liệu không ép được, số vượt khoảng, chuỗi quá dài; Postgres và MySQL, vì SQLite
  không từ chối), form PHẢI báo lỗi dễ hiểu kèm thông báo của database: một tiêu đề cố định của feature (database từ
  chối, field giữ kiểu cũ), bên dưới là thông báo của database nguyên văn, không dùng làm tiêu đề. Field PHẢI giữ kiểu
  cũ ở mọi nơi trên giao diện (danh sách field, drawer của field khi mở lại, trang Content, thẻ Indexes); drawer PHẢI
  vẫn mở với lựa chọn của admin. Lời báo của feature KHÔNG ĐƯỢC dùng chữ Directus.
- **FR-030**: Sau khi lưu thành công, danh sách field, trang Content của collection và các form dùng field đó PHẢI hiện
  theo kiểu mới mà không phải tải lại trang.
- **FR-031**: Trong lúc chờ câu trả lời, giao diện PHẢI hiện trạng thái đang lưu và KHÔNG cho gửi lần hai. Khi không nhận
  được câu trả lời (hết thời gian chờ, mất kết nối) trong lúc database có thể vẫn đang chạy, giao diện PHẢI giữ drawer
  mở và báo là chưa rõ kết quả, KHÔNG báo thành công và KHÔNG báo field giữ kiểu cũ, rồi đọc lại field từ API khi có
  thể để hiện kiểu thật (chủ dự án 2026-12-15, rà checklist).

**API và quyền**

- **FR-032**: Feature KHÔNG thêm route và KHÔNG đổi câu trả lời của `/fields`: với cùng request, Backoffice trả lời như
  Directus 11.17.4, kể cả mã 500 kèm thông báo của database và mã 400 (chủ dự án 2026-12-15). Mô tả OpenAPI và schema
  GraphQL không đổi do feature; kiểu GraphQL của field sau khi đổi kiểu do database quyết định và giống nhau ở hai app.
  Mọi request giao diện gửi là request Directus cũng nhận và trả lời giống.
- **FR-033**: Chỉ admin vào được Data Model như hiện nay. Feature KHÔNG thêm quyền, KHÔNG ghi activity riêng ngoài
  những gì API `/fields` đã ghi; 041 không sửa code API nên phần ghi activity và revision của `/fields` giữ như
  Directus.

**Chạy song song với Directus**

- **FR-034**: Sau khi Backoffice đổi kiểu một field, Directus 11.17.4 trên cùng database PHẢI đọc được kiểu mới của field
  (`/fields`) và đọc, ghi dữ liệu theo kiểu mới (`/items`) mà không phải khởi động lại; chiều ngược lại cũng vậy. Việc
  làm mới cache schema và cache câu trả lời dùng chung là cơ chế có sẵn của `/fields`; 041 không đổi cơ chế đó.
- **FR-035**: Feature KHÔNG sửa code hay cấu hình của Directus và KHÔNG đụng bảng `directus_*` nào ngoài dòng cấu hình
  của chính field mà `/fields` vốn ghi; cột của collection người dùng đổi qua `/fields` như Directus làm. Directus app
  giữ ô Type và ô Length khóa: thay đổi của feature không có file nào của Directus (kiểm khi review). Unique và index
  thường do giao diện bỏ rồi tạo lại đi qua `/fields`, nên Directus đọc cờ unique và index của field từ database như
  Backoffice, kể cả trong lúc index bị bỏ tạm (FR-027); index của 030 là dữ liệu riêng của Backoffice như ở 030.

**Chuỗi, tài liệu, kiểm thử**

- **FR-036**: Mọi chuỗi mới PHẢI có bản en-US và vi-VN (35 khóa `type_change_*` của `contracts/web.md`; 33 ở bản duyệt
  đầu, thêm `type_change_loss_time_part_timezone`, `type_change_loss_date_part_timezone` theo D1; lượt 2 sửa lời của
  `type_change_index_failed`, không thêm khóa).
- **FR-037**: Trang hướng dẫn Data Model trong tài liệu của app (033) PHẢI có mục mới ở hai ngôn ngữ, gồm bảng cặp kiểu
  theo vendor, rủi ro của nhóm 3, các field bị khóa, giới hạn của feature (FR-040..FR-042; MySQL không ở chế độ kiểm dữ
  liệu chặt; lúc index bị bỏ tạm), và các nơi dùng field không tự đổi theo kiểu mới (preset, quyền, flow, display
  template, field sắp xếp, field archive, field tên collection của m2a); ảnh chụp cập nhật.
- **FR-038**: Test đối chiếu PHẢI chạy trên Postgres, SQLite, MySQL cho mọi cặp của bảng: cùng request ở hai app, chạy
  lần lượt với cùng tên trên database dùng chung như 006; so toàn bộ câu trả lời (mã, body kể cả lời báo lỗi, chỉ chuẩn
  hóa tên bảng tạm như 006), kiểu đọc lại, dữ liệu đọc lại và cấu trúc database để lại (sửa sau `/speckit.analyze`
  2026-12-15: bản trước không so lời báo lỗi, trái Nguyên tắc V), với ca ép được, ca không ép được, ca request thiếu phần mô tả cột và ca alias; ca đổi ở một app rồi đọc và ghi ở app kia; một
  ca request đúng như giao diện gửi; một ca đọc qua GraphQL sau khi đổi. Sau số đo lượt đầu thêm ca giá trị mặc định,
  NOT NULL, đổi độ dài, unique và index. Dữ liệu mẫu nằm trong test để lặp lại được.
- **FR-039**: E2E PHẢI chạy ở ba cấu hình. Với API Backoffice: đổi `string` sang `integer` với dữ liệu ép được (hộp xác
  nhận, lưu, trang Content hiện số); ca dữ liệu không ép được (lỗi, kiểu cũ còn nguyên); ca nhóm 3 (câu cảnh báo của
  cặp); ca field có index (index còn sau khi đổi); đổi độ dài. Với API Directus: ô Type và ô Length khóa.

**Giới hạn PHẢI ghi trong tài liệu; FR-040 và FR-041 cũng luôn có trong hộp xác nhận (FR-019)**

- **FR-040**: Việc ép dữ liệu do database quyết định; Backoffice không kiểm trước từng dòng.
- **FR-041**: Bảng lớn có thể bị khóa trong lúc đổi kiểu.
- **FR-042**: Bảng cặp kiểu là danh sách đã đo; cặp và vendor khác chỉ thêm khi có số đo. Bản khác của Postgres và
  MySQL được coi là cùng hành vi (Assumptions): giao diện không biết bản của database.

**Ngoài phạm vi**: đổi tên field (key); đổi kiểu khóa chính; đổi kiểu field quan hệ; kiểm trước từng dòng dữ liệu (dry
run); tự sao lưu cột cũ; hoàn tác; đổi kiểu hàng loạt nhiều field; đổi kiểu không khóa bảng; hộp xác nhận cho việc đổi
precision và scale của field `decimal` hoặc `float` đã có (hai ô đó giữ hành vi hiện nay, FR-015); màn tương ứng trên
Directus app; tự sửa preset, quyền, flow hay display template
đang dùng field.

### Key Entities

- **Field đã có**: một cột của collection người dùng cùng phần cấu hình giao diện của nó (interface, display, special,
  ghi chú). Feature đổi kiểu và độ dài của cột; cấu hình giao diện không hợp kiểu mới bị bỏ.
- **Bảng cặp kiểu**: với mỗi vendor đã đo và mỗi kiểu hiện tại, danh sách kiểu đích kèm nhóm (1, 2, 3) và loại mất mát
  của cặp nhóm 3. Là dữ liệu cố định của feature, không lưu trong database.
- **Index của field**: unique và index thường của chính field, và các index của 030 (ghép, trigram) có chứa field. Mỗi
  index hoặc tồn tại trở lại sau khi đổi kiểu, hoặc được nêu là bị bỏ.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Số đo ngày 2026-12-15 (cách đo và hai ma trận 13×13 ở `docs/speckit/041-field-type-change.md`):

| Điều đo được | Kết quả |
|--------------|---------|
| Directus 11.17.4 và Backoffice, cùng request, 156 cặp kiểu, ba vendor | Trả lời giống nhau (mã, kiểu đọc lại, dữ liệu đọc lại); chỗ lệch duy nhất là giá trị uuid tự sinh (D-192) |
| Postgres 13 và MySQL 8, khi database từ chối | Kiểu và dữ liệu đọc lại giống trước khi gọi, ở mọi lần bị từ chối đã đo |
| Dữ liệu không ép được | 500, nội dung là thông báo của database (Postgres kèm câu lệnh) |
| Số vượt khoảng, chuỗi quá dài (MySQL) | 400 với lời báo riêng |
| SQLite | 200 ở cả 156 cặp; dữ liệu khác họ để lại sai kiểu (`"abc"` trong cột số, ngày thành `0NaN-NaN-NaN`, ngày sang chuỗi thành số mili giây) |
| Request chỉ có kiểu mới, không có phần mô tả cột | 200, kiểu giữ nguyên ở cả hai app: API không đổi cột (test đối chiếu của lượt 1) |

Hiện trạng giao diện: ô Key, ô Type và ô Length của field đã có khóa, giống Directus app
(`directus/app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-schema.vue`).
Form tạo field đã xử lý việc chọn kiểu: đặt lại special và bỏ interface không hợp.

Lượt 1 (2026-12-15) đo M1–M13 của research R10: field có unique hoặc index; field có giá trị mặc định; field NOT NULL;
đổi độ dài; kết nối database không ở UTC; MariaDB và MySQL 5.7; bảng lớn; Environment Sync; request thiếu precision và
scale cho `decimal`, `float`; kiểu đích `string` với giá trị dài hơn độ dài chọn (M11); chuỗi giữ nhiều thông tin hơn
kiểu đích (M12); lần lưu có cả đổi kiểu bị từ chối và thuộc tính khác (M13). Kết quả và ba điểm dừng D1–D3 (chủ dự án
chọn (a) cả ba): research "Kết quả đo lượt 1".

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–040). D-234
duyệt 2026-12-15 (chủ dự án kiêm tech lead, sau `/speckit.plan`). D-234 có một mục loại `doc` trong
`tests/parity/accepted-differences.ts`, như khác biệt giao diện của các feature trước (D-206, D-220.1, D-224.1).

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-234 | Giao diện: ô Type và ô Length của field thường đã có ở Settings > Data Model | Khóa; đổi kiểu phải gọi API bằng tay | Sửa được theo bảng cặp kiểu của vendor (Postgres, MySQL, SQLite), có hộp xác nhận nêu rủi ro, index còn sau khi đổi, index không tồn tại được trên kiểu mới và index trigram khi kiểu mới không phải chuỗi bị bỏ sau khi xác nhận; ô khóa có dòng lý do; mặc định cũ, interface và display không hợp kiểu mới bị bỏ; lần lưu đổi kiểu bị lỗi thì drawer vẫn mở và lỗi hiện trong drawer; không mở cho field của collection hệ thống; chỉ khi API là Backoffice; API `/fields` không đổi | Chủ dự án 2026-12-15: admin cần sửa kiểu đã chọn sai mà không gọi API bằng tay | khác (`doc`) | — |

**Đã xác nhận** (design owner, 2026-12-15, sau `/speckit.plan`: recipe Q-59 và bảng chuỗi ở `contracts/web.md`, theo
đề xuất):

- Hộp xác nhận hành động nguy hiểm có danh sách (kiểu cũ, kiểu mới, câu cảnh báo, tên index bị bỏ) và lời giải thích của
  ô bị khóa: plan PHẢI đọc `design-system/` trước và ghi phần chưa có mẫu thành câu hỏi mở (recipe Q-59); không tự chọn.
- Tên chuỗi en-US và vi-VN: plan đề xuất bảng chuỗi, design owner duyệt.

## Clarifications

Đã chốt trước khi viết spec (chủ dự án, 2026-12-15):

- Bỏ hẳn bản 041 ngày 2026-12-13 và bàn lại từ đầu; làm theo luồng Spec Kit đầy đủ.
- Bảng cặp kiểu ba nhóm trên Postgres và MySQL theo đề xuất sau khi đo ("Chốt như đề xuất").
- SQLite: chỉ các cặp đo sạch.
- Khi API là Directus: ô Type và ô Length khóa.
- Vendor chưa đo: khóa; mở thêm khi có số đo.
- Lỗi 500 kèm câu lệnh của database: API giữ như Directus; giao diện hiện lời báo dễ hiểu kèm thông báo của database.
- Field có unique hoặc index: "cho đổi kiểu, sau khi đổi xong tự tạo lại index".
- Ô Length của field `string` đã có: mở.

### Session 2026-12-15 (chủ dự án, `/speckit.clarify`)

- Q: Khi field có một index không thể tồn tại trên kiểu mới (ví dụ index trigram của field `string` mà kiểu mới là
  `integer`), giao diện làm gì? → A: Hộp xác nhận nêu tên từng index sẽ bị bỏ; admin xác nhận thì đổi kiểu và index đó
  bị xóa (theo đề xuất).
- Q: Khi kiểu của field đã đổi xong nhưng một index không tạo lại được (ví dụ unique bị trùng sau khi làm tròn số), hệ
  thống làm gì? → A: Field giữ kiểu mới; form báo index nào chưa tạo lại được kèm lý do; index của 030 hiện trạng thái
  lỗi ở thẻ Indexes; không đổi ngược về kiểu cũ (theo đề xuất).
- Q: Cặp `float` sang `decimal` (không có trong danh sách đã chốt, đo 2026-12-15 thấy đổi được trên Postgres và MySQL) có
  được thêm vào bảng cặp kiểu không? → A: Có, thêm vào nhóm 3 trên Postgres và MySQL với cảnh báo làm tròn theo scale của
  kiểu mới; không mở trên SQLite (theo đề xuất).
- Q: Field do người dùng thêm vào một collection hệ thống (ví dụ một cột thêm vào `directus_users`) có được đổi kiểu trên
  giao diện không? → A: Không. Mọi field của collection hệ thống (`directus_*`, `backoffice_*`) giữ ô Type và ô Length
  khóa, kể cả field người dùng thêm (theo đề xuất).
- Q: Khi admin đổi kiểu một field đang có giá trị mặc định (ví dụ mặc định `"abc"` của field `string`, kiểu mới là
  `integer`), ô Default Value trên form xử lý thế nào? → A: Ô Default Value bị xóa khi kiểu đổi, như ở form tạo field;
  hộp xác nhận nêu mặc định cũ sẽ bị bỏ nếu admin không nhập lại (theo đề xuất).

Mặc định không hỏi, ghi theo khối `/speckit.clarify` (chủ dự án, 2026-12-15):

- Hộp xác nhận dùng lời cảnh báo theo cặp kiểu, không đếm số dòng bị ảnh hưởng (FR-020, FR-022).
- Không ghi activity riêng cho việc đổi kiểu ngoài những gì API `/fields` đã ghi (FR-033).
- Precision và scale của kiểu đích `decimal` hoặc `float` lấy mặc định của form tạo field và sửa được trước khi lưu
  (FR-015).

Chưa hỏi vì hết năm câu của một lượt clarify, giữ đề xuất: giao diện biết vendor từ đâu (điểm 3, cách làm thuộc plan);
field NOT NULL (điểm 5, theo số đo lượt đầu); ô Length trên SQLite (điểm 8, theo số đo lượt đầu).

D-234: năm câu trả lời trên không tạo khác biệt mới về API; không có D-234.1. Nếu số đo lượt đầu cho thấy phải sửa API
`/fields` để index tồn tại trở lại (FR-025), plan ghi mã D-234.1 và chờ chủ dự án duyệt; loại và mục của nó trong
`accepted-differences.ts` xác định lúc đó (API trả lời khác Directus thì loại `http`).

### Session 2026-12-15 (chủ dự án, rà checklist sau `/speckit.checklist`)

- Q: Hai trường hợp database có thể sửa dữ liệu mà không báo lỗi nhưng chưa có cảnh báo và chưa đo (kiểu đích `string`
  với giá trị dài hơn độ dài chọn; chuỗi sang `decimal`, `float`, `date` khi chuỗi giữ nhiều thông tin hơn kiểu đích)
  xử lý thế nào? → A: Lượt đầu đo thêm (M11, M12); cặp nào đo thấy mất dữ liệu không báo thì chuyển sang nhóm 3 với cảnh
  báo tương ứng, không cần hỏi lại; thêm cảnh báo cắt chuỗi khi kiểu đích là `string` và độ dài chọn dưới 255 (FR-009,
  FR-014).
- Q: Field đang là field sắp xếp của collection hoặc của một quan hệ, field archive, hoặc field tên collection của m2a
  (được coi là field thường) có bị khóa không? → A: Không khóa; ghi vào tài liệu cùng preset, quyền, flow (Edge Cases,
  FR-037).
- Q: Hộp xác nhận có nêu interface và display bị bỏ không? → A: Có, một dòng cùng khối với "mặc định cũ bị bỏ", khi
  admin chưa chọn cái mới (FR-016).
- Q: Khi request đổi kiểu hết thời gian chờ hoặc mất kết nối trong lúc database còn chạy, giao diện báo gì? → A: Drawer
  vẫn mở, báo chưa rõ kết quả, đọc lại field từ API khi có thể; không báo thành công, không báo field giữ kiểu cũ
  (FR-031).

### Session 2026-12-15 (chủ dự án, ba điểm dừng ở T011 của lượt 1)

- Q: D1 (M6): khi phiên database không ở UTC, ngoài `dateTime` ↔ `timestamp`, cả `timestamp` sang `date`, `time`,
  `date` sang `timestamp` và chuỗi sang `timestamp`, `dateTime` cho giá trị theo múi giờ của phiên. Xử lý thế nào? →
  A: (a) Câu cảnh báo của `timestamp` sang `date`, `time` nêu thêm múi giờ của kết nối database (loại mất mát riêng
  `time_part_timezone`, `date_part_timezone`; nguồn `dateTime`, `string`, `text` giữ `time_part`, `date_part`); `date`
  sang `timestamp` thành nhóm 3 `timezone`; `string`, `text` sang `timestamp`, `dateTime` dùng `timezone` (FR-009,
  FR-020, FR-036).
- Q: D2 (M1): index trigram của 030 vẫn còn sau khi đích là `integer` hoặc `json` (Postgres viết lại thành
  `lower((col)::text)`), trái lời "không thể tồn tại" của FR-026. Xử lý thế nào? → A: (a) Web vẫn bỏ trigram trước khi
  đổi kiểu khi đích không phải `string`, `text` và nêu tên trong hộp xác nhận; lý do là index không có ích trên kiểu
  không phải chuỗi (FR-026, research R6).
- Q: D3 (M9): MariaDB 11.4 và MySQL 5.7 cùng nhóm với MySQL 8 ở mọi cặp của bảng (MariaDB từ chối `string`, `text` sang
  `float` bằng 500 thay vì 400; MySQL 5.7 cần `explicit_defaults_for_timestamp=1` để Directus cài được). Xử lý thế nào?
  → A: (a) Coi như MySQL 8, dùng chung danh sách `mysql`; FR-004 bỏ MariaDB khỏi danh sách vendor chưa đo; test đối
  chiếu không chạy MariaDB (FR-004, plan điểm 2).

### Session 2026-12-15 (chủ dự án, T071 sau `/speckit.converge`)

- Q: Khi API là Directus và cửa sổ hẹp hơn 1280 px, mở field gửi thêm `GET /backoffice/sync` (404) vì menu Settings chưa
  mở nên lần hỏi của 032 chưa chạy; chấp nhận hay sửa code? → A: Chấp nhận, sửa lời FR-003, SC-009 và contract; không
  đổi code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin đổi kiểu một field hợp lệ, từ lúc mở field tới lúc thấy kiểu mới ở danh sách field, trong dưới 1
  phút và không dùng công cụ nào ngoài app (không tính thời gian database đổi cấu trúc bảng lớn).
- **SC-002**: 100% cặp của bảng cặp kiểu cho kết quả đã đo của nhóm và vendor của nó (bảng ca kiểm ở
  `contracts/tests.md`) trên Postgres, MySQL và SQLite, và hai app trả lời giống nhau ở 100% các ca đó (kiểm tự động).
- **SC-003**: 0 cặp ngoài bảng chọn được trên giao diện; 0 field thuộc loại bị khóa (FR-001) sửa được ô Type.
- **SC-004**: Ở 100% ca database từ chối của bộ ca kiểm trên Postgres và MySQL, kiểu và dữ liệu của field không đổi và admin thấy lời
  báo lỗi mà không mất lựa chọn đã nhập.
- **SC-005**: 100% cặp nhóm 3 của bảng và 100% ca kiểm giảm độ dài hiện đúng câu cảnh báo của mình trước khi lưu; 0 cặp
  nhóm 1 và nhóm 2 hiện câu cảnh báo mất dữ liệu, trừ trường hợp của FR-014.
- **SC-006**: Ở 100% ca kiểm có index (unique, index thường, index ghép, trigram), sau khi đổi kiểu thành công mọi index
  có trước đó và tồn tại được trên kiểu mới có mặt trở lại mà admin không thao tác thêm.
- **SC-007**: Sau khi Backoffice đổi kiểu, Directus trên cùng database đọc kiểu và dữ liệu của field giống Backoffice ở
  100% ca kiểm.
- **SC-008**: Hộp xác nhận, mọi lời giải thích ô bị khóa, lỗi hiện trong drawer và thông báo index chưa tạo lại dùng
  được chỉ bằng bàn phím và không có lỗi tương phản hay nhãn ở mức AA, chế độ sáng và tối (kiểm tự động bằng axe trên
  các trạng thái liệt kê ở `contracts/tests.md`, và kiểm tay bằng bàn phím theo `quickstart.md`).
- **SC-009**: Với API Directus, ô Type và ô Length của field đã có vẫn khóa và không có request nào mới so với trước
  041, ngoài tối đa một lần `GET /backoffice/sync` của 032 (FR-003); thay đổi duy nhất trên trang field là dòng lý do
  khóa (FR-002).

## Assumptions

- Người dùng là admin đã quen Data Model; feature không thêm vai trò hay quyền.
- "Field thường" là field có cột trong database và không thuộc các loại bị khóa của FR-001.
- "Vendor đang chạy" là database mà API Backoffice kết nối; giao diện biết vendor qua thông tin có sẵn của API
  Backoffice dành cho admin, không thêm route (duyệt 2026-12-15 sau plan: câu trả lời của
  `GET /backoffice/sync`).
- Collection hệ thống gồm các bảng `directus_*` và `backoffice_*`.
- Postgres đã đo là bản 13 của môi trường test đối chiếu; MySQL là bản 8 với chế độ kiểm dữ liệu mặc định. Bản khác của
  hai vendor này được coi là cùng hành vi cho tới khi có số đo khác.
- Trên MySQL không ở chế độ kiểm dữ liệu chặt, các cặp nhóm 2 có thể không bị từ chối; tài liệu của feature ghi giới hạn
  này. Giao diện không nhận biết chế độ đó và hộp xác nhận không đổi theo nó.
- Dependency: 006 (API `/fields`), 016 (form field của Data Model), 030 (index và thẻ Indexes), 032 (thông tin instance
  của API Backoffice), 033 (trang tài liệu).
- Không ghi activity riêng cho việc đổi kiểu ngoài những gì API `/fields` đã ghi.
- Việc đo thêm (mười ba phép đo M1–M13 của research R10: index, giá trị mặc định, NOT NULL, độ dài, múi giờ, SQLite
  `timestamp`, MariaDB và MySQL 5.7, bảng lớn, Environment Sync, M11–M13) làm ở lượt đầu của implement (2026-12-15);
  ba kết quả khác spec (D1–D3) đã hỏi chủ dự án, chủ dự án chọn (a) cả ba (Clarifications); cặp M11, M12 chuyển sang
  nhóm 3 theo FR-009.

**Điểm chờ `/speckit.clarify`** (sau lượt clarify 2026-12-15: điểm 1, 2, 4, 6, 7 đã chốt; điểm 3, 5, 8 duyệt theo đề
xuất ngày 2026-12-15 sau `/speckit.plan`; điểm 5 và 8 có số đo lượt 1 cùng ngày):

1. Index không thể tồn tại trên kiểu mới. **Chốt 2026-12-15 (clarify câu 1)**: hộp xác nhận nêu tên index sẽ bị bỏ,
   admin xác nhận rồi mới đổi (FR-026).
2. Tạo lại index thất bại sau khi kiểu đã đổi. **Chốt 2026-12-15 (clarify câu 2)**: giữ kiểu mới, báo index chưa tạo
   lại được kèm lý do, không đổi ngược (FR-027).
3. Giao diện biết vendor từ đâu. **Duyệt 2026-12-15 (plan điểm 4)**: câu trả lời của `GET /backoffice/sync` (032),
   không thêm route. API báo chung `mysql` cho MySQL 8, MySQL 5.7 và MariaDB; M9 đo `maria` và `mysql5` cùng nhóm với
   MySQL 8, chủ dự án chọn dùng chung danh sách `mysql` (D3, 2026-12-15; FR-004).
4. Giá trị mặc định không hợp kiểu mới. **Chốt 2026-12-15 (clarify câu 5)**: xóa khỏi form khi kiểu đổi, hộp xác nhận
   nêu mặc định cũ bị bỏ, admin nhập lại (FR-017).
5. Field NOT NULL có được đổi kiểu không. **Duyệt 2026-12-15 (plan điểm 9)**: có, nếu lượt 1 đo thấy dữ liệu đúng.
   **Đo 2026-12-15 (M4)**: dữ liệu đúng, `is_nullable` giữ; không khóa.
6. Field người dùng thêm vào collection hệ thống (ví dụ một cột thêm vào `directus_users`). **Chốt 2026-12-15 (clarify
   câu 4)**: khóa như field hệ thống (FR-005).
7. `float` sang `decimal`. **Chốt 2026-12-15 (clarify câu 3)**: thêm vào nhóm 3 trên Postgres và MySQL với cảnh báo làm
   tròn theo scale (FR-009, FR-020); không mở trên SQLite, nơi kiểu đích `decimal` đọc lại là `float` (đo).
8. Ô Length trên SQLite. **Duyệt 2026-12-15 (plan điểm 9)**: mở trên cả ba vendor nếu lượt đầu đo thấy dữ liệu đúng;
   vendor nào đo sai thì khóa ô Length trên vendor đó. **Đo 2026-12-15 (M5)**: độ dài đọc lại đúng trên ba vendor; mở
   (SQLite không cắt chuỗi dài hơn độ dài mới, tài liệu ghi).
