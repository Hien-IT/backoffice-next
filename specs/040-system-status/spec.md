# Feature Specification: Trang trạng thái hệ thống trong Settings

**Feature Branch**: `040-system-status` (làm trên `main` như 012–038, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=040-system-status`)
**Created**: 2026-12-06
**Status**: Approved (duyệt 2026-12-06: plan.md, research R1–R15, data-model, contracts, quickstart; D-224, D-224.1,
recipe Q-58 bảy câu theo đề xuất và 16 điểm của plan; checklist security 27/27, api-compat 24/24, ux 30/30; tasks.md
41 task, hai lượt; analyze 2026-12-06 sửa hết 14 phát hiện; implement 2026-12-06 hai lượt trên `main`: lượt 1 API 7e2812c6, lượt 2 web,
E2E, docs; chủ dự án xem giao diện trên API cục bộ và duyệt cùng ngày; bổ sung D-224.2 gom mọi instance: lượt 3 API c6832980 +
326cc9fb, lượt 4 web 97feb6f7 + 0b10177a, CI 47676485771 xanh) (spec và clarify 2026-12-06, 5 câu: nhận biết bằng probe của 032, phép thử có sẵn của health, phần
Flows riêng là phần thứ chín, luật mức độ theo đề xuất, thêm dòng bộ nhớ Redis; chủ dự án cùng ngày: trang không có phần nào về
Directus; plan 2026-12-06; checklist security, api-compat, ux 2026-12-06, chủ dự án chốt lỗi index và log theo cách
(a))
**Bổ sung 2026-12-06** (chủ dự án, D-224.2; plan, research R16–R22, contracts, tasks T042–T062 viết 2026-12-06; chủ dự án duyệt
plan điểm 17–29 theo đề xuất cùng ngày, gồm D-224.2 và Q-58 bổ sung câu 8–13 phương án (a)): gom trạng thái của mọi instance Backoffice vào
một trang, có danh sách instance trên Redis để biết instance nào không trả lời, mỗi instance đủ chín phần; FR-035..FR-043
ở mục Clarifications "Bổ sung 2026-12-06", làm thành lượt 3 (API) và lượt 4 (web) sau lượt 2. Lượt 3 (API) làm
2026-12-06 (c6832980, sửa 326cc9fb; CI 47650461549 xanh; `readClusterStatus` ở `status/peers.ts`).
**Input**: User description: "Feature 040: trang trạng thái hệ thống trong Settings. Bối cảnh: Directus 11.17.4 chỉ có
GET /server/health và /server/info dạng JSON, không có màn nào; Backoffice thêm migration riêng (022), job tạo index
(030), extension tải lên (031), nhiều replica (019) nhưng admin muốn biết "hệ thống có ổn không" phải đọc log hoặc gọi
API bằng tay. Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Admin mở Settings > System Status thấy một trang chỉ đọc
gồm các phần: (a) Ứng dụng [...]; (b) Database [...]; (c) Migration [...]; (d) Index [...]; (e) Cache [...]; (f) Redis
[...]; (g) Storage [...]; (h) Extensions [...]. 2. Mỗi phần có nhãn trạng thái ok, cảnh báo, lỗi; đầu trang có một nhãn
tổng là mức nặng nhất. 3. Nút Refresh tải lại; trang không tự gọi lại. 4. Trang không hiện giá trị bí mật nào [...]. 5.
Chỉ admin (admin_access) xem được [...]. 6. Với nhiều replica, trang hiện trạng thái của instance đã trả lời request và
ghi rõ tên instance đó. 7. Một phần lỗi hoặc chậm không làm hỏng cả trang [...]. 8. Khi API là Directus, dòng menu không
hiện. API: một route GET dưới /backoffice/ chỉ admin, không vào response cache dùng chung; /server/health và
/server/info không đổi. Khác biệt với Directus ghi từ D-224 [...]. Ngoài phạm vi: nút hành động (xóa cache, chạy lại
index, chạy migration, bật tắt extension), gom trạng thái của mọi replica vào một trang, biểu đồ theo thời gian, metric
(đã có /metrics), cảnh báo qua email hay thông báo, xem log, xem biến môi trường, trạng thái của Directus chạy cạnh."
(bản đầy đủ: khối `/speckit.specify` trong `docs/speckit/040-system-status.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution, không DDL, không migration, không dependency mới, không biến môi trường mới. Khác biệt API và
  giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt).
- Chủ dự án chạy `/speckit.specify` và `/speckit.clarify` cho feature này 2026-12-06. Nội dung soạn từ đề xuất
  2026-12-04 của Claude; trong mười ba điểm ở mục "Điểm đã chốt" (Assumptions), bốn điểm có ở Input, sáu điểm chốt ở
  clarify, ba điểm (10, 12, 13) duyệt 2026-12-06 cùng plan.
- D-224, D-224.1: chủ dự án kiêm tech lead duyệt 2026-12-06 sau `/speckit.plan` và `/speckit.checklist`.
- Trang mới chưa có recipe trong `design-system/`: plan PHẢI đọc `design-system/` trước và ghi phần chưa có mẫu thành
  câu hỏi mở (Q kế tiếp là Q-58); không tự chọn.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin nhìn một trang là biết hệ thống có ổn không (Priority: P1) 🎯 MVP

Sau một lần nâng cấp, admin muốn biết mọi thứ đã chạy đúng chưa. Hôm nay admin phải đọc log của từng replica hoặc gọi
`/server/health` bằng tay rồi đọc JSON, và vẫn không thấy migration riêng của Backoffice, index đang tạo hay extension
thiếu file. Admin mở Settings > System Status: đầu trang có một nhãn tổng (ổn, cảnh báo hoặc lỗi), bên dưới là chín phần,
mỗi phần có nhãn của nó và vài dòng số liệu. Admin bấm Refresh để đọc lại.

**Why this priority**: đây là toàn bộ giá trị của tính năng: một chỗ nhìn, không cần log, không cần gọi API bằng tay.

**Independent Test**: trên một hệ thống đang chạy bình thường, admin mở Settings > System Status và thấy nhãn tổng "ổn"
cùng đủ chín phần có số liệu; tạo một index lỗi (fixture của 030) rồi bấm Refresh: phần Index và nhãn tổng chuyển sang
cảnh báo, kèm tên collection và tên của index đó.

**Acceptance Scenarios**:

1. **Given** admin ở Settings, **When** bấm dòng menu "System Status", **Then** trang hiện nhãn tổng và chín phần: Ứng
   dụng, Database, Migration, Index, Cache, Redis, Storage, Extensions, Flows, mỗi phần có nhãn trạng thái bằng chữ.
2. **Given** trang đang hiện, **When** admin đọc phần Ứng dụng, **Then** thấy phiên bản Backoffice, phiên bản Node,
   thời gian đã chạy và tên của instance đã trả lời; không có dòng nào về Directus.
3. **Given** trang đang hiện, **When** admin đọc phần Database, **Then** thấy loại database, phiên bản, thời gian trả
   lời, số kết nối đang dùng và số còn trống; không thấy host, tên database, user hay chuỗi kết nối.
4. **Given** mọi migration đã chạy, **When** admin đọc phần Migration, **Then** thấy "M trên M" cho migration riêng
   của Backoffice, nhãn ổn; migration của Directus không có trên trang.
5. **Given** DB có một migration riêng của Backoffice mà bản đang chạy không biết (ví dụ một replica bản cũ trong lúc nâng cấp cuốn chiếu),
   **When** admin đọc phần Migration ở replica đó, **Then** tên migration đó được liệt kê và phần này có nhãn cảnh báo.
6. **Given** bản đang chạy biết một migration riêng của Backoffice mà DB chưa có, **When** admin đọc phần Migration, **Then** tên migration
   đó được liệt kê và phần này có nhãn lỗi.
7. **Given** có một index của 030 đang tạo và một index lỗi, **When** admin đọc phần Index, **Then** thấy số index đang
   tạo, và index lỗi với tên collection, tên index và câu chỉ chỗ xem lỗi (Settings > Data Model của collection đó);
   thông báo lỗi của index không có trên trang; phần này có nhãn cảnh báo.
8. **Given** không có index nào đang tạo hoặc lỗi, **When** admin đọc phần Index, **Then** phần này ghi "không có index
   nào đang tạo hoặc lỗi", nhãn ổn.
9. **Given** cache đang bật, **When** admin đọc phần Cache, **Then** thấy cache bật, loại store, TTL và kết quả của phép
   thử; cache tắt thì phần này ghi "tắt", nhãn ổn, không có phép thử.
10. **Given** Redis có cấu hình, **When** admin đọc phần Redis, **Then** thấy "có cấu hình", thời gian ping và bộ nhớ Redis đang dùng; không
    cấu hình thì phần này ghi "không cấu hình: chạy một instance", nhãn ổn.
11. **Given** có hai storage location, **When** admin đọc phần Storage, **Then** mỗi location một dòng với tên location,
    kết quả phép thử và thời gian; không thấy bucket, endpoint, key hay đường dẫn gốc.
12. **Given** có extension đã cài, **When** admin đọc phần Extensions, **Then** thấy số extension đã cài, số đang bật;
    extension có dòng trong DB nhưng thiếu file được liệt kê tên và phần này có nhãn cảnh báo.
13. **Given** có flow đang active, **When** admin đọc phần Flows, **Then** thấy số flow active trong DB theo từng loại
    trigger và số flow instance đã trả lời đang nạp; hai số bằng nhau thì nhãn ổn, lệch nhau thì nhãn cảnh báo.
14. **Given** các phần có nhãn ổn, cảnh báo và lỗi lẫn nhau, **When** admin nhìn đầu trang, **Then** nhãn tổng là mức
    nặng nhất trong chín phần.
15. **Given** trang đang hiện, **When** admin bấm Refresh, **Then** nút có trạng thái đang chạy, mọi phần được đọc lại
    và trang ghi thời điểm đọc gần nhất; nếu không bấm thì trang không tự gọi lại, dù để mở bao lâu.
16. **Given** admin chỉ dùng bàn phím hoặc trình đọc màn hình, **When** tới trang, **Then** nhãn tổng, tên từng phần và
    nhãn của nó được đọc ra; nút Refresh tới được và có tên truy cập; trạng thái không chỉ thể hiện bằng màu.
17. **Given** app ở tiếng Việt hoặc tiếng Anh, chế độ sáng hoặc tối, **When** admin mở trang, **Then** mọi chữ của trang
    có ở ngôn ngữ đó và trang đọc được ở cả hai chế độ.

---

### User Story 2 - Trang không làm lộ bí mật và chỉ admin xem được (Priority: P1)

Trang gom thông tin về database, Redis và storage vào một chỗ, nên là nơi dễ làm lộ cấu hình nhất. Một người vận hành
chụp màn hình trang gửi cho nhà cung cấp, hoặc dán câu trả lời của máy chủ vào một ticket: trong đó không được có giá
trị bí mật nào. Người không phải admin không thấy dòng menu và không đọc được dữ liệu của trang.

**Why this priority**: cùng mức với US1: thiếu phần này thì trang là một lỗ hổng, không phát hành được.

**Independent Test**: gọi chức năng trạng thái bằng tài khoản admin trên môi trường test, quét toàn bộ câu trả lời tìm
giá trị của các biến môi trường bí mật và các thành phần của chuỗi kết nối: không có kết quả; gọi bằng tài khoản không
phải admin, phiên share và không đăng nhập: đều bị từ chối.

**Acceptance Scenarios**:

1. **Given** môi trường có mật khẩu DB, SECRET, khóa và secret của storage, mật khẩu Redis, **When** admin đọc trạng thái,
   **Then** câu trả lời và trang không chứa giá trị nào trong số đó, cũng không chứa host, cổng, user, tên database,
   chuỗi kết nối, tên bucket, endpoint hay đường dẫn tuyệt đối trên máy chủ.
2. **Given** một phần bị lỗi và thư viện bên dưới trả một thông báo lỗi có host hoặc user, **When** admin đọc trạng thái,
   **Then** phần đó hiện một thông báo đã lọc (mã lỗi hoặc câu cố định); thông báo gốc và stack trace không có trong câu
   trả lời.
3. **Given** người đăng nhập không có quyền admin (kể cả người vào được các phần khác của app), **When** mở app, **Then**
   không thấy dòng menu "System Status"; gọi thẳng chức năng trạng thái thì bị từ chối và không nhận dữ liệu nào.
4. **Given** người chưa đăng nhập hoặc phiên xem chia sẻ, **When** gọi chức năng trạng thái, **Then** bị từ chối (plan R1:
   401, người đã đăng nhập không phải admin 403).
5. **Given** hai admin đọc trạng thái liền nhau, **When** máy chủ trả lời, **Then** mỗi người nhận kết quả của chính lần
   đọc đó (không lấy từ cache câu trả lời dùng chung).
6. **Given** một phần bị lỗi, **When** admin xem log của máy chủ, **Then** lần đọc đó ghi một dòng cảnh báo cho mỗi
   phần lỗi, gồm tên phần và mã đã lọc; dòng đó không có thông báo gốc của thư viện, stack trace, host, user hay giá trị
   bí mật nào. Phần ổn không ghi dòng nào.
7. **Given** admin gọi bằng static token hoặc API token có tên (037), **When** máy chủ trả lời, **Then** nhận cùng dữ
   liệu như khi gọi bằng phiên.

---

### User Story 3 - Một phần hỏng không làm mất cả trang (Priority: P2)

Lúc admin cần trang này nhất là lúc có thứ đang hỏng. Storage S3 không tới được, hoặc Redis trả lời rất chậm: trang vẫn
phải hiện, phần hỏng ghi rõ là lỗi hoặc quá thời gian, tám phần còn lại vẫn có số liệu.

**Why this priority**: không chặn MVP trên hệ thống khỏe, nhưng thiếu thì trang vô dụng đúng lúc cần.

**Independent Test**: làm một storage location không ghi được; mở trang: phần Storage có nhãn lỗi ở đúng location đó,
nhãn tổng là lỗi, tám phần kia vẫn hiện số liệu như thường.

**Acceptance Scenarios**:

1. **Given** một storage location không ghi được, **When** admin mở trang, **Then** dòng của location đó ghi lỗi, phần
   Storage và nhãn tổng là lỗi, các phần khác hiện bình thường.
2. **Given** một phần không trả lời trong thời gian cho phép, **When** admin mở trang, **Then** phần đó ghi "quá thời
   gian" với nhãn lỗi, các phần khác hiện bình thường, và cả trang có kết quả trong thời gian cho phép của một phần cộng
   một khoảng nhỏ (không cộng dồn thời gian của từng phần).
3. **Given** phép thử cache hoặc Redis lỗi, **When** admin mở trang, **Then** phần đó có nhãn lỗi và thông báo đã lọc.
4. **Given** một phép thử chạy được nhưng chậm hơn ngưỡng mà `/server/health` đang dùng cho nó, **When** admin mở trang,
   **Then** phần đó có nhãn cảnh báo kèm thời gian đo được.
5. **Given** cả lần gọi lên máy chủ thất bại (mất mạng, máy chủ không trả lời), **When** admin mở trang hoặc bấm
   Refresh, **Then** trang hiện thông báo lỗi tải kèm nút thử lại; kết quả của lần đọc trước (nếu có) không được hiện
   như kết quả mới.
6. **Given** trang đang tải, **When** admin nhìn trang, **Then** có trạng thái đang tải; nút Refresh không bấm được lần
   hai trong lúc đó.

---

### User Story 4 - Nhiều replica: biết instance nào đã trả lời (Priority: P2)

Hệ thống chạy ba replica sau một load balancer. Mỗi lần đọc trạng thái do một replica trả lời. Trang ghi rõ tên của
instance đó, để admin không nhầm "replica này ổn" thành "cả cụm ổn", và để khi bấm Refresh mà kết quả đổi thì biết là do
replica khác trả lời.

**Why this priority**: Input đặt việc gom mọi replica ra ngoài phạm vi; phần còn lại là không gây hiểu nhầm.

**Independent Test**: chạy ba replica; đọc trạng thái nhiều lần: mỗi câu trả lời mang tên của đúng replica đã trả lời,
và tập tên thu được nằm trong tên của ba replica.

**Acceptance Scenarios**:

1. **Given** ba replica đang chạy, **When** admin mở trang, **Then** phần Ứng dụng ghi tên của instance đã trả lời và
   trang có một dòng nói rõ số liệu là của riêng instance đó.
2. **Given** admin bấm Refresh và một replica khác trả lời, **When** trang hiện lại, **Then** tên instance đổi theo; thời
   gian đã chạy và số kết nối là của instance mới.
3. **Given** một replica bản cũ trong lúc nâng cấp cuốn chiếu, **When** replica đó trả lời, **Then** phần Migration của
   nó có cảnh báo (US1 kịch bản 5) trong khi replica bản mới trả lời "ổn".
4. **Given** hệ thống chạy một instance không có Redis, **When** admin mở trang, **Then** tên instance vẫn hiện và phần
   Redis ghi "không cấu hình".

---

### User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung DB, Redis và storage. `/server/health` và `/server/info` phải trả lời như hôm nay ở cả
hai app. Chức năng trạng thái chỉ có ở Backoffice; Directus trả "không tìm thấy". App Backoffice trỏ vào API Directus
thì không có dòng menu.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V).

**Independent Test**: bộ đối chiếu của 040 ở profile parity (Directus "không tìm thấy", Backoffice trả đủ chín phần; các
test hiện có của `/server/health` và `/server/info` xanh nguyên văn); E2E ở ba cấu hình.

**Acceptance Scenarios**:

1. **Given** hai app trên cùng DB, **When** gọi `/server/health`, `/server/info` và `/server/ping` như các test đối chiếu hiện có,
   **Then** kết quả giống trước 040.
2. **Given** yêu cầu đọc trạng thái gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy" (D-224).
3. **Given** app Backoffice trỏ vào API Directus, **When** admin mở Settings, **Then** không có dòng menu "System
   Status" và không có thông báo lỗi nào do việc nhận biết gây ra.
4. **Given** admin đọc trạng thái ở Backoffice nhiều lần, **When** Directus trên cùng DB, Redis và storage tiếp tục chạy,
   **Then** Directus không bị ảnh hưởng: không bảng mới, không khóa Redis mới, không dữ liệu nào bị ghi ngoài những gì
   một lần gọi `/server/health` vốn đã ghi.
5. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 040, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt (dòng menu chỉ có ở Backoffice được bỏ khỏi phép so giao diện Settings, như 035).

---

### Edge Cases

- Database không tới được: bước xác thực của mọi request cần DB, nên chức năng trạng thái không trả lời được [Inference];
  trang hiện lỗi tải (US3 kịch bản 5). `/server/health` công khai vẫn là nơi máy giám sát đọc trường hợp này.
- Redis không cho đọc thông tin bộ nhớ (dịch vụ Redis thuê ngoài có thể chặn lệnh đó [Inference]): dòng bộ nhớ để trống,
  ping vẫn quyết định mức độ của phần.
- Redis có cấu hình nhưng không tới được: phần Redis là lỗi; các phần dùng Redis (cache store redis) cũng có thể lỗi
  hoặc quá thời gian, mỗi phần báo riêng.
- Cache tắt: phần Cache ghi "tắt", nhãn ổn, không có store, TTL hay phép thử.
- Thiếu migration lúc đang chạy: app không khởi động khi DB thiếu hoặc thừa migration (hiện trạng 9), nên trường hợp
  thật là DB đổi sau khi instance khởi động: một bản mới hơn đã chạy migration của nó (replica cũ thấy migration "không
  biết"), hoặc dòng migration bị xóa tay (thấy "còn thiếu").
- Migration của Directus và migration tùy biến (thư mục migration của người dùng): không có trên trang (chủ dự án
  2026-12-06). Lệch ở danh sách đó sau khi instance đã chạy (ví dụ Directus trên cùng DB được nâng cấp) không hiện ở
  đây; lần khởi động kế tiếp của Backoffice vẫn dừng và ghi log như hôm nay (hiện trạng 9).
- Index `creating` quá 1 giờ mà không có index hợp lệ: đọc là lỗi, theo luật của 030; trang không tự đặt luật khác.
- Rất nhiều index lỗi hoặc rất nhiều extension thiếu file: trang liệt kê có giới hạn và ghi số còn lại (giới hạn theo
  plan).
- Extension bị tắt: tính vào "đã cài", không tính vào "đang bật", không phải cảnh báo.
- Extension nạp lỗi lúc khởi động (file có nhưng code hỏng): máy chủ hôm nay chỉ ghi log, không giữ danh sách (hiện
  trạng 12), nên trang không hiện được; ghi là giới hạn biết trước.
- Flow vừa được sửa, bật hoặc tắt: các instance nạp lại sau một khoảng ngắn, nên phần Flows có thể báo lệch trong lúc
  đó; bấm Refresh sau đó thì hết. Lệch kéo dài nghĩa là instance này không nhận được tin nạp lại.
- Bộ quản lý flow của instance chưa nạp xong (ngay sau khi khởi động): số đang nạp là 0, phần Flows báo lệch nếu DB có
  flow active.
- Bấm Refresh liên tục: mỗi lần là một lần chạy lại các phép thử (ghi một file thử vào từng storage location, ghi và xóa
  một khóa cache); nút bị khóa trong lúc đang tải nên một người không chồng được nhiều lần đọc. Khi một phần quá thời
  gian, việc đọc bên dưới không bị hủy mà tự kết thúc theo giới hạn của thư viện (plan R12): bấm Refresh nhiều lần trong
  lúc một dịch vụ treo thì mỗi lần thêm một việc đang chờ; chấp nhận, vì chỉ admin gọi được.
- Public policy có `admin_access` [Inference: Directus cho cấu hình như vậy]: người chưa đăng nhập vẫn bị từ chối, vì
  chức năng trạng thái đòi một user đã đăng nhập trước khi xét quyền admin (plan R1).
- Replica chạy bản trước 040 trong lúc nâng cấp cuốn chiếu (hoặc web mới hơn API): replica đó trả "không tìm thấy" cho
  chức năng trạng thái trong khi dòng menu vẫn hiện; trang hiện lỗi tải kèm nút thử lại (US3 kịch bản 5).
- Phiên hết hạn trong lúc trang mở: lần Refresh kế tiếp xử lý như mọi trang khác của app.
- Mở thẳng địa chỉ của trang khi API là Directus hoặc khi không phải admin: như trang Environment Sync (032) trong cùng
  tình huống (plan R13): API là Directus thì hiện trang not-found của Settings và không gọi chức năng trạng thái; người
  không phải admin không có module Settings nên gặp trang not-found của app [Inference từ hiện trạng 16, E2E xác nhận].
- Hai replica chạy hai phiên bản: mỗi replica báo phiên bản và migration theo bản của nó; trang không so giữa các replica.
- Tên instance trùng nhau giữa các replica (cấu hình hostname giống nhau): trang hiện đúng giá trị nhận được, không tự
  sinh tên khác.
- Vendor database không cho đọc phiên bản bằng cách chung: dòng phiên bản để trống, phần Database vẫn hiện các dòng khác.
- Thời gian đã chạy và mốc "đọc lúc": định dạng theo ngôn ngữ của người xem.

## Requirements *(mandatory)*

### Functional Requirements

**Trang và điều hướng**

- **FR-001**: Settings PHẢI có dòng menu "System Status" mở một trang chỉ đọc. Trang KHÔNG có nút hành động nào ngoài
  Refresh (và nút thử lại khi tải lỗi).
- **FR-002**: Trang PHẢI hiện một nhãn tổng ở đầu trang và chín phần theo thứ tự: Ứng dụng, Database, Migration, Index,
  Cache, Redis, Storage, Extensions, Flows. Mỗi phần PHẢI có tên, nhãn trạng thái (ổn, cảnh báo, lỗi) và các dòng số liệu.
- **FR-003**: Nhãn tổng PHẢI là mức nặng nhất trong chín phần (lỗi nặng hơn cảnh báo, cảnh báo nặng hơn ổn).
- **FR-004**: Trang PHẢI đọc trạng thái một lần khi mở và mỗi lần admin bấm Refresh; KHÔNG tự đọc lại theo thời gian.
  Trang PHẢI ghi thời điểm của lần đọc đang hiện.
- **FR-005**: Trang PHẢI có trạng thái đang tải, trạng thái lỗi tải kèm nút thử lại, và hiện lỗi của từng phần tại chỗ
  của phần đó.
- **FR-006**: Mọi nhãn trạng thái PHẢI có chữ đi cùng màu. Trang PHẢI dùng được bằng bàn phím và trình đọc màn hình,
  không vi phạm a11y mức serious trở lên ở chế độ sáng và tối; chuỗi có ở en-US và vi-VN.
- **FR-006a** (chủ dự án 2026-12-06): Trang, các chuỗi của nó và tên trường trong câu trả lời của chức năng trạng thái
  KHÔNG nhắc Directus: không tên, không phiên bản tương thích, không migration của Directus, không ghi chú "dùng chung
  với Directus". Dữ liệu do người dùng đặt tên (tên extension, collection, index, storage location) hiện nguyên văn.
  Trang hướng dẫn của tài liệu trong app theo luật thương hiệu sẵn có của 033.

**Nội dung từng phần**

- **FR-007** (Ứng dụng): phiên bản Backoffice, phiên bản Node, thời gian đã chạy của tiến trình, tên của instance đã trả
  lời. KHÔNG có phiên bản Directus tương thích (chủ dự án 2026-12-06).
- **FR-008** (Database): loại database, phiên bản (khi đọc được), thời gian trả lời, số kết nối đang dùng và số còn
  trống của instance đã trả lời.
- **FR-009** (Migration): CHỈ migration riêng của Backoffice (022): số đã chạy trên tổng số bản đang chạy biết; tên các
  migration còn thiếu và tên các migration DB có mà bản đang chạy không biết, tách theo hai nhóm đó. Phép so PHẢI dùng
  cùng cách tính với phép kiểm tra lúc khởi động. Migration của Directus và migration tùy biến KHÔNG có trong phần này
  và KHÔNG ảnh hưởng mức độ của nó (chủ dự án 2026-12-06).
- **FR-010** (Index): số index của 030 đang tạo, số index lỗi; với mỗi index lỗi: collection và tên index. Thông báo
  lỗi đã lưu của index KHÔNG có trong câu trả lời và trên trang (nó là thông báo gốc của database, có thể chứa host);
  trang ghi chỗ xem lỗi là Settings > Data Model của collection đó (chủ dự án 2026-12-06, checklist security CHK010).
  Trạng thái của một index PHẢI đọc theo luật của 030 (gồm luật "đang tạo quá 1 giờ").
- **FR-011** (Cache): bật hay tắt; khi bật: loại store, TTL, kết quả và thời gian của phép thử ghi. Phép thử là phép thử
  có sẵn của `/server/health` (ghi rồi xóa một khóa, không đọc lại; chốt clarify 2026-12-06 câu 2).
- **FR-012** (Redis): có cấu hình hay không; khi có: kết quả và thời gian ping, và bộ nhớ Redis đang dùng (chốt clarify
  2026-12-06 câu 5). Con số bộ nhớ là của cả máy chủ Redis, không riêng phần của Backoffice; trang PHẢI ghi rõ điều đó
  mà không nhắc Directus. Nó
  KHÔNG có ngưỡng và KHÔNG đổi mức độ của phần; không đọc được thì dòng đó để trống. Trang KHÔNG đếm khóa.
- **FR-013** (Storage): mỗi storage location một dòng: tên location, kết quả và thời gian của phép thử ghi. Phép thử là
  phép thử có sẵn của `/server/health` (ghi một file thử, không đọc lại, không xóa; chốt clarify 2026-12-06 câu 2); trang
  và tài liệu PHẢI gọi nó là "phép thử ghi", không phải "ghi đọc".
- **FR-014** (Extensions): số extension đã cài, số đang bật, và tên các extension có dòng trong DB nhưng thiếu file.
- **FR-014a** (Flows; chốt clarify 2026-12-06 câu 3): số flow có trạng thái active trong DB, tách theo loại trigger
  (event, schedule, webhook, manual, operation), và số flow mà instance đã trả lời đang nạp. Phần này KHÔNG hiện lịch
  chạy, lần chạy gần nhất, log hay nội dung của flow.

**Mức độ của từng phần** (chốt clarify 2026-12-06 câu 4)

- **FR-015**: Lỗi khi: không kết nối được database; còn thiếu migration; phép thử cache lỗi; Redis có cấu hình mà ping
  lỗi; phép thử của ít nhất một storage location lỗi; một phần không đọc được hoặc quá thời gian.
- **FR-016**: Cảnh báo khi: DB có migration mà bản đang chạy không biết; có index lỗi; có extension thiếu file; số flow
  instance đang nạp khác số flow active trong DB; một phép
  thử chạy được nhưng chậm hơn ngưỡng mà `/server/health` đang dùng cho thành phần đó.
- **FR-017**: Ổn trong các trường hợp còn lại, gồm: cache tắt; Redis không cấu hình (kèm ghi chú "chạy một instance");
  có index đang tạo (kèm số lượng); có extension bị tắt; không có extension nào; không có flow active nào.

**Bảo mật và quyền**

- **FR-018**: Câu trả lời của chức năng trạng thái và trang KHÔNG được chứa: giá trị của bất kỳ biến môi trường bí mật
  nào (mật khẩu, SECRET, khóa, token), chuỗi kết nối, host, cổng, user, tên database, tên bucket, endpoint, đường dẫn
  tuyệt đối trên máy chủ, stack trace. Những gì được hiện về database và storage chỉ là loại, phiên bản, tên location
  và số đo. "Host" ở đây là host của database, Redis và storage (Input mục tiêu 4); tên của instance đã trả lời (FR-026,
  Input mục tiêu 6) là ngoại lệ duy nhất. Giá trị cấu hình không bí mật được hiện là một danh sách đóng: loại store và
  TTL của cache, tên các storage location (checklist security 2026-12-06).
- **FR-019**: Thông báo lỗi của một phần PHẢI là mã lỗi hoặc câu cố định; thông báo gốc của thư viện bên dưới KHÔNG được
  chuyển thẳng ra câu trả lời. (Hôm nay `/server/health` trả nguyên đối tượng lỗi cho admin, hiện trạng 4 và 5; route đó
  không đổi, nhưng chức năng mới không được lặp lại điều đó.)
- **FR-019a** (chủ dự án 2026-12-06, checklist security CHK012): Khi một phần lỗi hoặc quá thời gian, máy chủ PHẢI ghi
  một dòng log mức cảnh báo gồm tên phần và mã đã lọc của FR-019; dòng đó KHÔNG có thông báo gốc, stack trace hay đối
  tượng lỗi. Phần ổn không ghi log. Muốn xem lỗi đầy đủ thì gọi `/server/health` như hôm nay (hành vi log của route đó
  không đổi).
- **FR-020**: Chỉ người có `admin_access` đọc được trạng thái, bằng phiên, static token hoặc API token có tên. Người
  không phải admin, người chưa đăng nhập và phiên share PHẢI bị từ chối mà không nhận dữ liệu nào.
- **FR-021**: Dòng menu KHÔNG hiện cho người không phải admin.
- **FR-022**: Câu trả lời của chức năng trạng thái KHÔNG được lấy từ hay ghi vào cache câu trả lời dùng chung.
- **FR-023**: Chức năng trạng thái KHÔNG ghi activity, revision, và KHÔNG ghi gì vào DB, Redis hay storage ngoài những gì
  một lần gọi `/server/health` vốn đã ghi (file thử ở từng storage location, khóa thử của cache) và phép ping Redis.
  Bước xác thực request ghi như ở mọi route khác (ví dụ `last_used` của API token có tên, 037); đó không phải việc ghi
  của chức năng trạng thái. Người gọi bị từ chối KHÔNG làm chạy phép thử nào.

**Chịu lỗi**

- **FR-024**: Mỗi phần PHẢI được đọc độc lập với một giới hạn thời gian riêng (đề xuất 5 giây, điểm 13 ở Assumptions, duyệt cùng plan). Một phần lỗi
  hoặc quá thời gian KHÔNG làm các phần khác mất dữ liệu; phần đó có nhãn lỗi và lý do (lỗi hoặc quá thời gian).
- **FR-025**: Thời gian trả lời của cả chức năng KHÔNG cộng dồn giới hạn của từng phần: các phần được đọc cùng lúc.

**Nhiều replica**

- **FR-026**: Mỗi câu trả lời PHẢI mang tên của instance đã trả lời; trang PHẢI ghi rõ số liệu là của riêng instance đó.
  040 KHÔNG gom trạng thái của các instance khác. (Bổ sung 2026-12-06, D-224.2: câu sau thay bằng FR-035..FR-043; câu
  trả lời vẫn mang tên của instance đã nhận request.)

**Song song với Directus và kiểm thử**

- **FR-027**: `/server/health`, `/server/info` và `/server/ping` KHÔNG đổi ở đường dẫn, quyền và dạng câu trả lời.
- **FR-028**: Chức năng trạng thái PHẢI là một route đọc dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm
  thấy" (D-224). 040 KHÔNG thêm route nào khác.
- **FR-029**: Khi API là Directus, dòng menu KHÔNG hiện và không có thông báo lỗi. App PHẢI nhận biết bằng cách đã có
  của Environment Sync (032), không thêm yêu cầu nhận biết mới; chức năng trạng thái CHỈ được gọi khi admin mở trang
  hoặc bấm Refresh (chốt clarify 2026-12-06 câu 1). Hệ quả: dòng menu System Status hiện và ẩn cùng dòng Environment
  Sync.
- **FR-030**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-031**: Bộ đối chiếu PHẢI có suite cho 040: Directus trả "không tìm thấy"; Backoffice trả đủ chín phần cho admin;
  người không phải admin, phiên share và người chưa đăng nhập bị từ chối; toàn bộ câu trả lời không chứa giá trị bí mật
  nào của môi trường test (FR-018); có ca index lỗi (route của 030) và ca extension thiếu file (một dòng
  `directus_extensions` không có thư mục, cách của test danh sách extension của 020); các test hiện có của
  `/server/health`, `/server/info` và `/server/ping` xanh nguyên văn.
- **FR-032**: Bộ kiểm thử triển khai (019) PHẢI có ca trên ba replica: mỗi replica trả tên instance của chính nó.
- **FR-033**: E2E PHẢI có `settings-status.spec.ts` ở ba cấu hình: `proxy-api` (mở trang, đủ chín phần, Refresh),
  `proxy-directus` (không có dòng menu), `cors` (theo plan).
- **FR-034**: Tài liệu trong app (033) PHẢI có một trang hướng dẫn mới về System Status ở tiếng Việt và tiếng Anh (gồm:
  từng phần nghĩa là gì, mỗi mức độ nghĩa là gì và nên làm gì, số liệu là của một instance, trang không hiện bí mật);
  phần API reference PHẢI có chức năng trạng thái kèm ai được gọi.

### Key Entities

Không có dữ liệu mới được lưu. Các khái niệm của câu trả lời:

- **Trạng thái hệ thống**: một lần đọc, gồm nhãn tổng, tên instance đã trả lời, thời điểm đọc và chín phần.
- **Phần**: tên, mức độ (ổn, cảnh báo, lỗi), các số liệu của phần đó, và lý do khi không ổn.
- **Instance**: tiến trình API đã trả lời request; có tên, phiên bản và thời gian đã chạy.
- Nguồn có sẵn, chỉ đọc: `backoffice_migrations` (022), `backoffice_indexes` (030), `directus_extensions` và các
  extension đã nạp (020, 031), `directus_flows` và các flow đã nạp (009). `directus_migrations` có bị đọc bởi phép so
  migration dùng chung với lúc khởi động (FR-009), nhưng kết quả của nó không vào câu trả lời.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-06, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, plan PHẢI có test xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Directus có gì về trạng thái hệ thống | `GET /server/health` gom sáu phép thử (database, cache, hai rate limiter, storage, email) theo dạng health check của IETF; người không phải admin chỉ nhận `{ status }`, admin nhận đủ `checks`, `releaseId` (phiên bản Directus tương thích) và `serviceId` (`PUBLIC_URL`) | `apps/api/src/services/server.service.ts:126`, `:158`–`:163`, `:194` |
| 2 | Phép thử database | Thời gian của một lần kiểm kết nối (ngưỡng cảnh báo `DB_HEALTHCHECK_THRESHOLD`, mặc định 150 ms), số kết nối còn trống và đang dùng của pool; không có phiên bản database | `server.service.ts:200`–`:255` |
| 3 | Phiên bản database | Không nơi nào trong `apps/api/src` đọc phiên bản database (tìm `getDatabaseVersion`, `version()`, `sqlite_version`, 2026-12-06): cần cách đọc mới theo từng vendor | tìm trong `apps/api/src` |
| 4 | Phép thử cache | Chỉ khi `CACHE_ENABLED`; ghi rồi xóa một khóa `directus-health-<id>` (không đọc lại); lỗi thì `output` là nguyên đối tượng lỗi | `server.service.ts:257`–`:297` |
| 5 | Phép thử storage | Với mỗi `STORAGE_LOCATIONS`: ghi file `directus-health-file` (tên cố định, không đọc lại, không xóa; [Inference] lần sau ghi đè nên không tích tụ); ngưỡng cảnh báo mặc định 750 ms; lỗi thì `output` là nguyên đối tượng lỗi | `server.service.ts:382`–`:422` |
| 6 | Email trong health | Luôn `ok` (Backoffice không gửi mail, D-07) | `server.service.ts:426` |
| 7 | Redis | Health không có phép thử Redis; có hàm cho biết Redis có cấu hình hay không và hàm lấy kết nối dùng chung | `apps/api/src/redis/index.ts:3`–`:4` |
| 8 | So migration | `checkMigrations` trả sẵn `required`, `completed`, `missing`, `extra` cho Directus (gồm migration tùy biến) và `boRequired`, `boCompleted`, `boMissing`, `boExtra` cho Backoffice (040 chỉ dùng bốn giá trị `bo*`, FR-009) | `apps/api/src/database/validate-migrations.ts:65`–`:91` |
| 9 | App có khởi động khi lệch migration không | Không: thiếu hoặc thừa ở một trong hai danh sách thì ghi log và thoát mã 1; gọi ở bước kiểm tra khi khởi động | `validate-migrations.ts:112`–`:152`, `apps/api/src/startup/run-startup-checks.ts:44` |
| 10 | Thông tin instance đã có | `info` của Environment Sync trả phiên bản Backoffice, phiên bản Directus, vendor và danh sách migration đã chạy, chỉ cho admin (040 không hiện phiên bản Directus, FR-007) | `apps/api/src/services/backoffice-sync.service.ts:152`–`:162` |
| 11 | Index của 030 | `status` `creating`, `ready`, `failed`; dòng `creating` quá 1 giờ không có index hợp lệ đọc là `failed` với lỗi "Index build stopped (replica shut down)"; hàm liệt kê hiện nhận một collection | `apps/api/src/services/backoffice-indexes.service.ts:19`, `:75`, `:265`, `:276` |
| 12 | Extension nạp lỗi | Manager giữ bốn map theo nguồn; khi nạp hoặc đăng ký lỗi chỉ ghi log (hoặc thoát khi `EXTENSIONS_MUST_LOAD`), không giữ danh sách lỗi | `apps/api/src/extensions/manager.ts:88`–`:97`, `:1170`–`:1180` |
| 13 | Extension thiếu file | Danh sách extension của service có dòng trong DB mà không có file thì `schema: null` (031, D-212.1) | `apps/api/src/services/extensions.service.ts:261` |
| 14 | Mẫu route chỉ admin dưới `/backoffice/` | Chưa đăng nhập → lỗi "sai thông tin đăng nhập"; không phải admin → "không có quyền"; không vào cache dùng chung; route `GET` gốc kiêm nhận biết của web | `apps/api/src/controllers/backoffice-sync.controller.ts:53`–`:60`, `:76` |
| 15 | Nhận biết API là Backoffice ở web | `useEnvironmentSync`: một lần gọi `GET /backoffice/sync` cho mỗi địa chỉ API trong phiên app; dòng menu Environment Sync hiện sau nó | `apps/web/src/composables/use-environment-sync.ts`, `apps/web/src/modules/settings/components/SettingsNavigation.vue:26` |
| 16 | Ai thấy module Settings | [Inference] chỉ admin: test đăng ký module liệt kê `settings` cho ca `admin` | `apps/web/src/modules/index.test.ts:54` |
| 17 | Tên instance, thời gian đã chạy | Chưa nơi nào trong `apps/api/src` đọc hostname hay uptime của tiến trình (tìm 2026-12-06) | tìm trong `apps/api/src` |
| 18 | Mã khác biệt và recipe kế tiếp | D-224 và Q-58 chưa dùng (tìm trong `specs`, `docs`, `design-system`, `tests/parity/src`, 2026-12-06); Q-57 là recipe gần nhất | `design-system/docs/component-specs.md:2352` |
| 19 | Flow đã nạp ở instance | Bộ quản lý flow nạp các flow `status = active` kèm operations vào một map riêng của tiến trình và có cờ "đã nạp"; cả hai là `private`, chỉ có hàm lấy một flow theo id là `public`: cần thêm một hàm chỉ đọc (số flow đang nạp) vào code port (plan R10: `unload` đặt lại map về rỗng trước mỗi lần nạp lại) | `apps/api/src/flows.ts:66`–`:68`, `:159`, `:163`–`:177`, `:402` |

**Kết luận** [Inference]: Directus không phải làm gì; DB, Redis, storage và cấu hình của Directus không đổi; không có
bảng, cột hay khóa mới. Phần lớn số liệu đã có sẵn ở code (hiện trạng 1, 2, 4, 5, 8, 10, 11, 13); phần phải viết mới là
phiên bản database (3), ping Redis (7), tên instance và thời gian đã chạy (17), số flow đang nạp (19, một hàm chỉ đọc
thêm vào code port của bộ quản lý flow), và việc lọc thông báo lỗi (4, 5). Hai
điểm [Unverified] của bản đề xuất đã có câu trả lời từ code: app không khởi động khi lệch migration (9), và manager
không giữ danh sách extension nạp lỗi (12). Điểm thứ ba đã đo ở plan (research R3, 2026-12-06, Knex + `pg` và ioredis
với kết nối sai): thông báo lỗi của `pg` có host và cổng, nên câu trả lời chỉ mang mã lỗi, không mang thông báo. Phép đo
chỉ gồm Postgres và Redis; driver MySQL, SQLite và storage chưa đo, luật "chỉ mã lỗi" áp cho mọi phần nên không phụ thuộc
vào chúng.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–038). Cả hai
mã được chủ dự án duyệt 2026-12-06. D-224.1 không có trong khối `/speckit.specify`; spec thêm theo mẫu D-218.3
của 035 và D-222.3 của 038 (khác biệt giao diện ghi riêng).

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-224 | Route đọc trạng thái hệ thống `/backoffice/status` | 404 | Có, chỉ cho người có `admin_access`: nhãn tổng, tên instance và chín phần (ứng dụng, database, migration, index, cache, Redis, storage, extensions, flows); không chứa giá trị bí mật; không vào cache dùng chung; `/server/health`, `/server/info` và `/server/ping` giống Directus như trước | Đề xuất 2026-12-04; chủ dự án chạy specify 2026-12-06 | khác (`doc`, duyệt 2026-12-06) | — |
| D-224.1 | Giao diện: dòng menu và trang Settings > System Status | Không có | Có, chỉ khi API là Backoffice và người xem là admin (nhận biết bằng cách đã có của 032, chốt clarify 2026-12-06 câu 1); trang chỉ đọc với nút Refresh, không tự đọc lại | Cùng D-224 | khác (`doc`, duyệt 2026-12-06) | — |
| D-224.2 | `/backoffice/status` gom mọi instance Backoffice; trang thêm bảng instance × chín phần | 404 (route của D-224) | Có: instance nhận request hỏi các instance khác qua bus dùng chung, chờ có hạn, trả danh sách instance (mỗi instance chín phần, hoặc "không trả lời" theo danh sách instance có hạn trên Redis); kênh bus và khóa của danh sách có tên riêng của Backoffice, Directus không đọc, không ghi, không trả lời; trang thêm bảng instance × chín phần (bổ sung recipe Q-58) | Yêu cầu chủ dự án 2026-12-06 | khác (`doc`, chủ dự án yêu cầu và duyệt cùng plan 2026-12-06) | — |

## Clarifications

Đã chốt trước khi viết spec:

- Chủ dự án 2026-12-06: chạy `/speckit.specify` cho feature này với tám mục tiêu, mã D-224 và danh sách ngoài phạm vi ở
  Input. Các lựa chọn không có trong Input là đề xuất của spec; chúng được chốt ở `/speckit.clarify` và ở lần duyệt sau
  `/speckit.plan`.

### Session 2026-12-06 (chủ dự án, `/speckit.clarify`)

- Q: Web nhận biết "API là Backoffice" để hiện dòng menu System Status bằng cách nào? → A: Dùng lại cách nhận biết của
  Environment Sync (032); route trạng thái không được gọi khi admin chưa mở trang (FR-029, US5 kịch bản 3, D-224.1).
- Q: Cache và Storage dùng phép thử nào ("ghi đọc thử" của Input so với phép thử có sẵn chỉ ghi)? → A: Dùng đúng phép
  thử có sẵn của `/server/health` (storage: ghi một file thử; cache: ghi rồi xóa một khóa), không thêm bước đọc lại,
  không sửa code port; trang gọi nó là "phép thử ghi" (FR-011, FR-013, Assumptions).
- Q: Trang có hiện gì về flows không? → A: Có, một phần Flows riêng (phần thứ chín): số flow active trong DB theo loại
  trigger và số flow instance đã trả lời đang nạp, nhãn cảnh báo khi hai số lệch; không hiện lịch chạy (FR-002,
  FR-014a, FR-016, US1 kịch bản 13, D-224; khác đề xuất "không hiện" của spec).
- Q: Luật mức độ của các phần theo FR-015 đến FR-017 có đúng không (index lỗi và migration không biết là cảnh báo hay
  lỗi)? → A: Theo đề xuất: lỗi chỉ cho thứ làm hệ thống không chạy đúng ngay lúc này; index lỗi, migration bản đang chạy
  không biết, extension thiếu file, flow nạp lệch và phép thử chậm quá ngưỡng là cảnh báo (FR-015, FR-016, FR-017).
- Q: Trang có hiện thêm tên database, số khóa cache hoặc dung lượng Redis không? → A: Chỉ dung lượng Redis: một dòng bộ
  nhớ Redis đang dùng ở phần Redis, không ngưỡng, không đổi mức độ; không tên database, không đếm khóa (FR-012, US1 kịch
  bản 10).

### Chủ dự án 2026-12-06 (sau `/speckit.clarify`)

- "Bỏ các phần liên quan đến Directus ra": trang không có phiên bản Directus tương thích (Input mục tiêu 1a), không có
  số migration của Directus (Input mục tiêu 1c) và không nhắc Directus ở chỗ nào khác (FR-006a, FR-007, FR-009, FR-012,
  SC-013). Phần Migration chỉ còn migration riêng của Backoffice. Hệ quả ghi ở Edge Cases và "Giới hạn biết trước" (6).
  Input ở đầu spec giữ nguyên văn làm lịch sử.

### Chủ dự án 2026-12-06 (sau `/speckit.checklist`)

- Thông báo lỗi của index (checklist security CHK010) → cách (a): câu trả lời và trang chỉ có collection và tên của
  index lỗi, trang chỉ chỗ xem lỗi ở Data Model; khác Input mục tiêu 1d ("kèm thông báo lỗi") vì chuỗi đã lưu là thông
  báo gốc của database (FR-010, US1 kịch bản 7).
- Log khi một phần lỗi (checklist security CHK012) → cách (a): một dòng cảnh báo gồm tên phần và mã đã lọc, không
  thông báo gốc, không stack trace (FR-019a, US2 kịch bản 6).

Phiên clarify ở trên không hỏi các điểm sau vì Input đã nêu: một instance kèm tên (mục tiêu 6), không nút hành động (ngoài phạm vi), chỉ
`admin_access` (mục tiêu 5), không tự refresh (mục tiêu 3). Hết 5 câu; ba điểm còn lại của Assumptions (10, 12, 13) giữ
theo đề xuất của spec và được duyệt cùng plan.

### Bổ sung 2026-12-06 (chủ dự án): gom mọi instance (D-224.2)

Yêu cầu: "tôi muốn mở rộng spec thêm gom mọi instance" (sau khi lượt 2 đã commit, trước khi push). Chủ dự án chốt cùng
ngày ba câu: (1) ghi vào 040 thành bổ sung, làm thành lượt 3 (API) và lượt 4 (web), lượt 2 vẫn push như đã duyệt; (2) có
danh sách instance trên Redis để trang biết instance nào không trả lời; (3) mỗi instance gửi đủ chín phần, bằng đúng hàm
đọc hiện có. Không bảng, cột, migration hay dependency mới. Con số ghi "đề xuất" là mặc định của spec; plan chốt và chủ
dự án duyệt 2026-12-06 ("Duyệt như đề xuất": plan điểm 17–29, research R16–R22): 10 giây, 30 giây, 6 giây; bảng
instance theo Q-58 bổ sung câu 8–13 phương án (a). Đọc code 2026-12-06: bus dùng chung có `publish`/`subscribe` trên Redis (namespace
`REDIS_BUS_NAMESPACE`, chung với Directus) hoặc chỉ trong tiến trình khi không có Redis (`apps/api/src/bus/lib/use-bus.ts`);
đã có mẫu hỏi đáp qua bus (`schemaCache--done` trong `apps/api/src/schema/get-database-schema.ts`); mã riêng của tiến
trình đã có (`processId` của `@backoffice/utils/node`, extension manager dùng); kv trên Redis ghi được khóa có hạn (`ttl`
của `libs/memory/src/kv/lib/redis.ts`) nhưng không có phép liệt kê khóa.

- **FR-035** (Danh sách instance): Mỗi instance Backoffice PHẢI ghi một mục của chính nó vào danh sách instance dùng
  chung trên Redis khi khởi động và ghi lại định kỳ; mỗi mục có hạn (đề xuất: ghi mỗi 10 giây, hết hạn sau 30 giây).
  Instance dừng êm PHẢI xóa mục của nó trước khi đóng kết nối Redis; instance chết đột ngột thì mục tự hết hạn. Mỗi mục
  nhận diện theo mã riêng của tiến trình, không theo tên máy, nên hai replica trùng tên máy là hai mục. Mục chỉ gồm mã,
  tên instance (như FR-026), phiên bản Backoffice và mốc ghi gần nhất; KHÔNG có giá trị nào của danh sách cấm ở FR-018.
  Không có Redis thì danh sách chỉ có chính instance đó.
- **FR-036** (Hỏi các instance): Khi admin đọc trạng thái, instance nhận request (instance điều phối) PHẢI gửi một câu
  hỏi tới mọi instance qua bus dùng chung, đọc trạng thái của chính nó cùng lúc, và chờ câu trả lời trong một thời hạn
  cố định (đề xuất 6 giây: giới hạn 5 giây của một phần cộng 1 giây). Mỗi instance nhận câu hỏi PHẢI chạy đúng hàm đọc
  chín phần hiện có (cùng giới hạn thời gian, luật mức độ, việc lọc và log của FR-015..FR-019a) rồi gửi kết quả qua bus.
  Câu trả lời đến sau thời hạn bị bỏ.
- **FR-037** (Câu trả lời): Câu trả lời PHẢI có nhãn tổng, thời điểm đọc, tên instance điều phối và danh sách instance.
  Mỗi instance trong danh sách có mã, tên, phiên bản, nhãn tổng của nó, và hoặc chín phần (đã trả lời) hoặc trạng thái
  "không trả lời" kèm mốc ghi gần nhất của mục. Danh sách là hợp của mọi mục còn hạn và mọi instance đã trả lời (một
  instance vừa khởi động có thể trả lời trước khi mục của nó được đọc). Instance điều phối luôn có trong danh sách.
- **FR-038** (Mức độ): Nhãn tổng của một instance là mức nặng nhất trong chín phần của nó (FR-003). "Không trả lời" là
  lỗi. Nhãn tổng của trang là mức nặng nhất trên mọi instance.
- **FR-039** (Không hỏi được): Khi không dùng được bus hoặc danh sách instance (ví dụ Redis có cấu hình nhưng không tới
  được), câu trả lời PHẢI vẫn có trạng thái của instance điều phối, kèm cờ "không hỏi được các instance khác" ở mức lỗi;
  trang PHẢI ghi rõ điều đó. Không có Redis (một instance, FR-017) không phải trường hợp này.
- **FR-040** (Bảo mật, chạy cạnh Directus): Câu hỏi qua bus chỉ mang mã câu hỏi và mã instance điều phối; câu trả lời
  qua bus mang đúng dữ liệu đã lọc như câu trả lời HTTP (FR-018, FR-019). Kênh bus và khóa của danh sách instance PHẢI có
  tên riêng của Backoffice, không trùng kênh hay khóa nào Directus dùng; Directus không đọc, không ghi chúng và không
  trả lời. Một instance chỉ trả lời câu hỏi đúng dạng, mỗi mã câu hỏi một lần. Câu hỏi chỉ phát ra từ route chỉ admin
  (FR-020); người gọi bị từ chối không làm phát câu hỏi.
- **FR-041** (Việc ghi): FR-023 thêm hai việc ghi: mục của chính instance trong danh sách (định kỳ, kể cả khi không ai
  mở trang) và các tin trên bus của một lần đọc. Mỗi lần đọc, mỗi instance chạy phép thử ghi của storage và cache một
  lần: N instance là N lần. Không lock Redis mới, không bảng, không cột.
- **FR-042** (Giao diện, bổ sung recipe Q-58; design owner duyệt ở plan): Trang PHẢI hiện nhãn tổng, số instance theo
  mức (ví dụ "3 instance: 2 ổn, 1 lỗi"), một bảng instance × chín phần với nhãn bằng chữ ở mỗi ô (instance không trả
  lời: một ô "Không trả lời" kèm mốc thấy lần cuối), và chín thẻ chi tiết của một instance được chọn. Chọn instance bằng
  bàn phím được; bảng có tiêu đề hàng và cột cho trình đọc màn hình; đổi instance không gọi lại API. Instance được chọn
  mặc định, thứ tự các dòng, cách hiện một instance duy nhất và bố cục ở màn hẹp: câu hỏi mở của plan, không tự chọn.
  Nút Refresh và luật "không tự đọc lại" giữ nguyên (FR-004, SC-011).
- **FR-043** (Kiểm thử, tài liệu): unit API cho phần điều phối (thời hạn, câu trả lời muộn, câu hỏi sai dạng, mã câu hỏi
  trùng, mục hết hạn, không Redis); parity: route trả danh sách instance và không có giá trị bí mật trong câu trả lời
  của instance nào (plan chọn profile có hai node Backoffice trên cùng Redis nếu có); bộ kiểm thử triển khai (019) trên
  ba replica: mỗi câu trả lời qua load balancer liệt kê đủ ba replica với chín phần, một replica bị kill hiện "không trả
  lời" ở lần đọc kế tiếp rồi mất khỏi danh sách sau hạn của mục, một replica dừng êm không còn ở lần đọc kế tiếp; unit và
  browser test của bảng và việc chọn instance (axe sáng và tối); E2E `settings-status.spec.ts` cập nhật ở ba cấu hình;
  hướng dẫn trong app (vi, en) đổi "số liệu là của một instance" thành gom mọi instance và nêu nghĩa của "không trả
  lời", ảnh chụp mới; API supplement cập nhật câu trả lời.
- Kịch bản nghiệm thu:
  1. **Given** ba replica khỏe sau load balancer, **When** admin mở trang và bấm Refresh nhiều lần, **Then** mỗi lần
     trang hiện nhãn tổng "ổn", "3 instance: 3 ổn" và một bảng ba dòng mang tên ba replica, bất kể replica nào nhận
     request.
  2. **Given** một replica có phần không ổn (ví dụ bản cũ thấy migration "không biết", hoặc phép thử storage của riêng
     nó lỗi), **When** trang hiện, **Then** dòng của replica đó mang nhãn tương ứng, nhãn tổng theo mức nặng nhất, và
     chọn dòng đó thì thấy chín thẻ của nó.
  3. **Given** một replica bị kill, **When** admin bấm Refresh trong hạn của mục, **Then** dòng của nó ghi "Không trả
     lời" (lỗi) kèm mốc thấy lần cuối; sau hạn của mục, dòng đó không còn.
  4. **Given** một replica còn chạy và còn ghi mục nhưng không nhận được tin trên bus, **When** admin đọc trạng thái,
     **Then** dòng của nó ghi "Không trả lời" và cả trang có kết quả trong thời hạn chờ cộng 2 giây.
  5. **Given** một instance không có Redis, **When** admin mở trang, **Then** danh sách có đúng một instance.
  6. **Given** Redis có cấu hình nhưng không tới được, **When** admin đọc trạng thái, **Then** trang hiện trạng thái của
     instance điều phối và dòng "không hỏi được các instance khác" (lỗi).
  7. **Given** Directus chạy trên cùng Redis, **When** admin đọc trạng thái nhiều lần, **Then** Directus không có trên
     trang và không test đối chiếu hay blackbox nào của Directus đổi kết quả.
- Edge cases của bổ sung:
  - Nâng cấp cuốn chiếu: replica bản trước bổ sung không ghi mục và không trả lời câu hỏi nên không có trên trang; khi
    chính nó nhận request HTTP thì câu trả lời có dạng một instance như trước bổ sung, và trang PHẢI hiện được dạng đó
    (plan chốt cách web đọc cả hai dạng).
  - Hai replica trùng tên máy: hai dòng cùng tên, khác mã (FR-035).
  - Nhiều instance (HPA): mọi instance có trên trang; câu trả lời lớn dần theo số instance; plan đặt thứ tự dòng.
  - Đồng hồ các máy lệch nhau: mốc "thấy lần cuối" và việc hết hạn của mục không được dựa vào việc so đồng hồ giữa hai
    máy (plan chốt cách tính).
  - Hai admin đọc cùng lúc: hai mã câu hỏi; mỗi instance trả lời từng câu (mỗi câu một lần chạy phép thử).
  - Instance đang dừng (SIGTERM): mục bị xóa khi dừng; một lần đọc đúng lúc đó có thể thấy nó "không trả lời" một lần.
  - "Không trả lời" không phân biệt được instance treo, bus của nó hỏng hay nó quá chậm; hướng dẫn trong app chỉ cách
    xem log của replica đó.
- Các yêu cầu cũ đọc cùng bổ sung này: FR-026 (câu "KHÔNG gom") thay bằng FR-035..FR-043; FR-023 và US5 kịch bản 4
  ("không khóa Redis mới, không dữ liệu nào bị ghi ngoài health") có thêm mục danh sách instance và tin trên bus
  (FR-041); FR-002, FR-003 áp cho từng instance, nhãn tổng của trang theo FR-038; FR-024 và SC-005 áp trong từng
  instance, thời hạn chờ của FR-036 giới hạn cả câu trả lời; FR-032 và SC-007 mở rộng theo FR-043; FR-034 ("số liệu là
  của một instance") đổi theo FR-043; US4 kịch bản 1 và 2 thay bằng kịch bản nghiệm thu 1 và 3 ở trên; Assumptions
  điểm 1, "Giới hạn biết trước" (1) và dòng "gom trạng thái của mọi replica" ở phần ngoài phạm vi không còn đúng; D-224
  và D-224.1 đọc cùng D-224.2.
- Tiêu chí thành công thêm:
  - **SC-014**: Trên ba replica, 100% lần đọc qua load balancer liệt kê đủ ba replica theo tên, mỗi replica có chín
    phần, bất kể replica nào nhận request.
  - **SC-015**: Replica bị kill hiện "không trả lời" ở lần đọc kế tiếp trong hạn của mục và không còn trên trang sau hạn
    của mục cộng một chu kỳ ghi; replica dừng êm không còn ở lần đọc kế tiếp.
  - **SC-016**: Cả câu trả lời có trong không quá thời hạn chờ của FR-036 cộng 2 giây, kể cả khi một replica không trả
    lời.
  - **SC-017**: 0 giá trị bí mật của môi trường test trong câu trả lời của mọi instance và trong tin trên bus (đo như
    SC-003).
  - **SC-018**: 0 test đối chiếu và blackbox của Directus trên cùng Redis đổi kết quả; 0 dòng nào về Directus trên trang.
- Giới hạn biết trước thêm: (7) replica bản cũ không có trên trang trong lúc nâng cấp cuốn chiếu; (8) "không trả lời"
  không nói nguyên nhân; (9) mỗi lần đọc chạy phép thử trên mọi instance, nên N replica là N file thử và N khóa thử mỗi
  lần bấm Refresh.

## Assumptions

Mục ghi "Input" đã có trong mô tả của chủ dự án; mục ghi "Chốt clarify" đã có câu trả lời ở Clarifications; các mục còn
lại là mặc định của spec (đề xuất 2026-12-04, 2026-12-05 và 2026-12-06), duyệt 2026-12-06 cùng plan (điểm 10, 12, 13
là điểm 8, 9, 10 của bảng duyệt trong plan.md).

**Điểm đã chốt** (trước đây "Điểm chờ `/speckit.clarify`"; bảy điểm đầu theo khối clarify của
`docs/speckit/040-system-status.md`; sáu điểm sau tìm thấy khi đọc code 2026-12-06; cả mười ba đã chốt 2026-12-06):

1. Nhiều replica: hiện instance đã trả lời kèm tên; gom mọi instance để sau (Input mục tiêu 6 và phần ngoài phạm vi). (Bổ sung 2026-12-06: gom mọi instance, D-224.2.)
2. Không có nút hành động ở 040 (Input phần ngoài phạm vi).
3. Phần Database không hiện tên database và host; chỉ loại và phiên bản (host: Input mục tiêu 4; tên database: **chốt
   clarify 2026-12-06 câu 5**).
4. Không hiện số khóa cache (đếm khóa trên Redis dùng chung với Directus là thao tác nặng). Bộ nhớ Redis đang dùng thì
   hiện, một dòng ở phần Redis (FR-012). **Chốt clarify 2026-12-06 câu 5 (khác đề xuất "không hiện" của spec).**
5. Flows: Input không có phần Flows trong tám phần; khối clarify đề xuất "chỉ số flow đang active, không hiện lịch".
   Chủ dự án chọn một phần Flows riêng, phần thứ chín: số flow active theo loại trigger, số flow instance đang nạp, cảnh
   báo khi lệch; không hiện lịch (FR-014a). **Chốt clarify 2026-12-06 câu 3 (khác đề xuất của spec).**
6. Chỉ `admin_access` xem được; quyền trên Settings không đủ (Input mục tiêu 5).
7. Trang không tự refresh, chỉ nút Refresh (Input mục tiêu 3).
8. Cách web nhận biết API là Backoffice: dùng lại cách nhận biết của Environment Sync (hiện trạng 15), không thêm
   request, không chạy phép thử khi chưa mở trang (bản đề xuất cũ dùng chính route trạng thái, mà mỗi lần gọi route đó
   ghi một file thử vào từng storage location và một khóa cache). **Chốt clarify 2026-12-06 câu 1.**
9. "Kết quả ghi đọc thử" của Cache và Storage: dùng đúng phép thử có sẵn của `/server/health`, chỉ ghi (storage) và ghi
   rồi xóa (cache), không đọc lại (hiện trạng 4, 5); trang gọi là "phép thử ghi"; không sửa code port từ Directus.
   **Chốt clarify 2026-12-06 câu 2.**
10. Hai phép thử rate limiter và phép thử email của `/server/health` không hiện trên trang (không thuộc tám phần của
    Input; email luôn `ok` ở Backoffice).
11. Luật mức độ như FR-015 đến FR-017 (thiếu migration là lỗi, migration không biết là cảnh báo, index lỗi là cảnh báo,
    index đang tạo là ổn, Redis không cấu hình là ổn, extension thiếu file là cảnh báo, phép thử chậm quá ngưỡng của
    health là cảnh báo; flow nạp lệch là cảnh báo). **Chốt clarify 2026-12-06 câu 4.**
12. Người chưa đăng nhập nhận loại từ chối nào: như các route chỉ admin khác dưới `/backoffice/` (hiện trạng 14), không
    đặt luật riêng cho 040.
13. Giới hạn thời gian của mỗi phần: 5 giây.

**Mặc định khác**:

- "Admin" trong spec là người có `admin_access` (như 036, 037, 038).
- Tên instance là tên máy mà tiến trình API nhìn thấy (tên pod ở Kubernetes, tên container ở compose). Với admin, tên đó
  không phải thông tin bí mật; plan kiểm lại.
- Phiên bản Node và phiên bản database được coi là không bí mật với admin (Input yêu cầu hiện).
- Thời gian đã chạy là của tiến trình API, không phải của máy hay của pod.
- Số kết nối database là của pool của instance đã trả lời, không phải tổng số kết nối trên máy chủ database.
- Dòng menu đặt ở đâu trong Settings, tên icon, bố cục chín phần: theo recipe mà design owner duyệt ở plan (Q-58).
- Không giới hạn tần suất riêng cho chức năng trạng thái: chỉ admin gọi được, nút Refresh khóa trong lúc tải.
- **Giới hạn biết trước** (chấp nhận nếu chủ dự án duyệt): (1) trang chỉ nói về instance đã trả lời, admin có ba replica
  phải bấm Refresh nhiều lần mới có thể gặp cả ba, và không chọn được replica; (bỏ bởi bổ sung D-224.2) (2) extension có file nhưng nạp lỗi không
  hiện trên trang (hiện trạng 12); (3) database không tới được thì trang không tải được, vì đăng nhập cũng cần database;
  (4) mỗi lần đọc ghi một file thử vào từng storage location, như `/server/health`, và một storage ghi được mà
  không đọc được không bị phát hiện (chốt clarify 2026-12-06 câu 2); (5) trang không nói gì về Directus
  chạy cạnh; (6) lệch migration của Directus sau khi instance đã chạy không hiện trên trang, chỉ thấy ở log của lần khởi
  động kế tiếp (chủ dự án 2026-12-06).
- Ngoài phạm vi: nút hành động (xóa cache, chạy lại index, chạy migration, bật tắt extension), gom trạng thái của mọi
  replica vào một trang (bỏ bởi bổ sung D-224.2), biểu đồ theo thời gian, metric (đã có `/metrics`), cảnh báo qua email hay thông báo, xem log,
  xem biến môi trường, trạng thái của Directus chạy cạnh, tự refresh, sửa `/server/health`, sửa extension manager để giữ
  danh sách lỗi.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Trên một hệ thống khỏe, admin biết được "hệ thống có ổn không" trong dưới 10 giây kể từ lúc ở Settings,
  bằng một lần bấm, không đọc log và không gọi API bằng tay; trang hiện đủ trong dưới 3 giây ở môi trường E2E.
- **SC-002**: 100% lần đọc trên hệ thống khỏe trả đủ chín phần, mỗi phần có nhãn trạng thái, và một nhãn tổng bằng mức
  nặng nhất của chín phần.
- **SC-003**: 0 giá trị bí mật của môi trường test (mật khẩu DB, SECRET, khóa và secret của storage, mật khẩu Redis, mật
  khẩu admin) và 0 host, user, tên database, chuỗi kết nối xuất hiện trong câu trả lời, ở cả trạng thái khỏe và trạng
  thái có phần lỗi.
- **SC-004**: 0 lần người không phải admin, phiên share hoặc người chưa đăng nhập đọc được trạng thái; 0 dòng menu hiện
  cho họ.
- **SC-005**: Khi một phần lỗi hoặc quá thời gian, 100% tám phần còn lại vẫn có số liệu; cả trang có kết quả trong không
  quá giới hạn thời gian của một phần cộng 2 giây.
- **SC-006**: Mỗi ca của bảng ca thử mức độ (thiếu migration, migration không biết, index lỗi, index đang tạo, cache tắt,
  phép thử cache lỗi, Redis không cấu hình, Redis lỗi, một storage location lỗi, extension thiếu file, extension tắt,
  số flow đang nạp lệch số flow active) cho
  đúng mức của FR-015 đến FR-017.
- **SC-007**: Trên ba replica, 100% câu trả lời mang tên của đúng replica đã trả lời.
- **SC-008**: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả ngoài các điểm của bảng khác biệt; các test của
  `/server/health`, `/server/info` và `/server/ping` xanh nguyên văn.
- **SC-009**: 0 dòng menu "System Status" và 0 thông báo lỗi ở cấu hình app trỏ vào Directus.
- **SC-010**: Trang không có vi phạm axe mức serious trở lên ở chế độ sáng và tối; 100% nhãn trạng thái có chữ.
- **SC-011**: Trang không gửi request đọc trạng thái nào khi admin không bấm Refresh, đo trong 5 phút để trang mở.
- **SC-012**: Tài liệu trong app có trang hướng dẫn System Status ở hai ngôn ngữ và chức năng trạng thái trong API
  reference; phép kiểm tra tài liệu hiện có (liên kết, ảnh, thương hiệu) xanh.
- **SC-013**: 0 lần chữ "Directus" trong các chuỗi của trang (en-US và vi-VN) và trong tên trường của câu trả lời; 0 số
  liệu về phiên bản hay migration của Directus trên trang.
