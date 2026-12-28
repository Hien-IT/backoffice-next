# Feature Specification: Password policy chi tiết theo hệ thống và theo access policy

**Feature Branch**: `035-password-policies` (làm trên `main` như 012–034, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=035-password-policies`)
**Created**: 2026-12-02
**Status**: Implemented 2026-12-02 (ba lượt trên `main`: fc534901 API lõi, 1d60160a đồng bộ môi trường và docs API,
b0a21800 web; sửa sau CI ff051dd9, 006cfbf1, 2d387190, d5603c1a; CI 46771386223 xanh). Trước đó: spec và clarify
2026-12-02, 5 câu; plan: research R1–R14, data-model, contracts, quickstart; D-218..D-218.5 duyệt; checklist security và
api-compat: 23 phát hiện đã sửa, thêm Min Age Days; tasks: 81 task, ba lượt; analyze: 39 phát hiện, chủ dự án chọn sửa
tất cả. Chưa kiểm: xem bằng mắt các màn hình và quickstart mục 1–7 (Handoff checklist), điểm [Inference] #9.
**Input**: User description: "Feature 035: password policy chi tiết cho Backoffice. Bối cảnh: Directus 11.17.4 chỉ có một
regex directus_settings.auth_password_policy [...], kiểm ở UsersService.checkPasswordPolicy; đây là tính năng chỉ của
Backoffice (như 022, 029, 034). Mục tiêu: 1. Admin tạo, sửa, xóa nhiều password policy có tên trong Settings. Mỗi policy
gồm: Name, Min Length, Require Uppercase, Require Lowercase, Require Number, Require Special, Expiry Days, Password
History Count (0 đến 10), Regex [...]. 2. Gán: Settings chọn một policy mặc định cho toàn hệ thống; mỗi access policy
chọn được một password policy [...]. Chỉ áp cho user local. 3. Luật hiệu lực của một user: [...] gộp theo từng luật, lấy
giá trị chặt nhất [...]; policy mặc định chỉ dùng khi không access policy nào của user có password policy. 4. Kiểm ở mọi
chỗ Backoffice đặt mật khẩu [...]; regex auth_password_policy của Directus giữ nguyên và vẫn được kiểm [...]. 5. Lịch
sử: [...] tối đa 10 [...]. 6. Hết hạn: [...] app Backoffice đưa user sang trang /change-password của 034 [...]; API không
chặn. 7. Mật khẩu đang có: không kiểm lại [...]. 8. Mật khẩu đổi không qua API Backoffice [...]: phát hiện bằng so hash
[...]. 9. Xóa một password policy đang được gán: xóa và gỡ gán [...]. 10. Web: trang quản lý [...], ô chọn [...],
checklist [...] tick từng luật khi gõ [...]" (bản đầy đủ: lệnh `/speckit.specify` của 035 trong `SPECKIT-GUIDE.md` mục
6)

**Điều kiện trước `/speckit.plan`** (Governance):

- [Inference] Không sửa constitution: bảng `backoffice_*`, cột `bo_*` trên bảng `directus_*` và dòng `directus_fields`
  của chúng đi qua migration riêng của Backoffice (Nguyên tắc II từ 3.2.0: chỉ `up`, mọi vendor, chạy lại được); khác
  biệt API và giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt). Plan kiểm lại ở
  Constitution Check.
- Không dependency mới, không biến môi trường mới (đề xuất; plan xác nhận).
- Chủ dự án chốt 2026-12-02 (tám câu trả lời và một bổ sung, xem Clarifications): cách gộp, hết hạn chỉ chặn ở app, kiểm
  cả regex của Directus, không kiểm lại mật khẩu đang có, xóa thì gỡ gán, phát hiện đổi bên ngoài bằng so hash,
  checklist tick khi gõ, lịch sử tối đa 10.
- Khác biệt D-218..D-218.5: chủ dự án kiêm tech lead duyệt 2026-12-02 (D-218.5 khi checklist).
- Checklist luật mật khẩu là mẫu giao diện chưa có trong design-system (Q-52): chủ dự án kiêm design owner duyệt đề
  xuất của plan 2026-12-02 (lớp "Hint"/"Success message" có sẵn, icon khác hình, chữ `sr-only`; contracts/web.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin tạo password policy và gán cho hệ thống hoặc cho access policy (Priority: P1) 🎯 MVP

Tổ chức cần luật mật khẩu khác nhau cho từng nhóm người dùng (ví dụ nhóm xử lý thanh toán theo PCI-DSS). Admin mở
Settings, vào trang Password Policies, tạo một policy có tên (ví dụ "PCI-DSS") với độ dài tối thiểu, các loại ký tự bắt
buộc, số ngày hết hạn, số mật khẩu cũ không được dùng lại và một regex tùy chọn. Sau đó admin chọn policy này làm mặc
định cho toàn hệ thống ở Settings, hoặc chọn nó trên một access policy, cạnh ô Enforce TFA.

**Why this priority**: không có policy và chỗ gán thì không có luật nào để kiểm; đây là phần dữ liệu của mọi story sau.

**Independent Test**: admin tạo một policy, gán làm mặc định, gán một policy khác cho một access policy; đọc lại thấy
đúng giá trị; sửa và xóa được; người không phải admin không làm được.

**Acceptance Scenarios**:

1. **Given** admin ở trang Password Policies, **When** tạo policy với Name và các luật hợp lệ, **Then** policy xuất hiện
   trong danh sách với đúng giá trị.
2. **Given** đã có policy tên "PCI-DSS", **When** tạo policy khác cùng tên, **Then** bị từ chối với thông báo tên đã
   dùng.
3. **Given** form policy, **When** nhập Password History Count lớn hơn 10, số âm, hoặc regex không hợp lệ, **Then**
   không lưu được và lỗi gắn với đúng ô.
4. **Given** một policy có sẵn, **When** admin chọn nó ở ô "Password Policy mặc định" của Settings và Save, **Then** mọi
   user local không có password policy nào qua access policy chịu luật của policy này từ lần đặt mật khẩu kế tiếp.
5. **Given** một access policy, **When** admin chọn một password policy ở ô cạnh Enforce TFA và Save, **Then** user có
   access policy đó (gán trực tiếp hoặc qua role) chịu luật của password policy này.
6. **Given** một password policy đang được gán ở Settings và ở hai access policy, **When** admin bấm xóa, **Then** hộp
   thoại nêu rõ ba nơi đang dùng; xác nhận thì policy bị xóa và cả ba nơi trở về "không chọn".
7. **Given** user không phải admin, **When** mở trang Password Policies hoặc gọi chức năng quản lý, **Then** bị từ chối.
8. **Given** admin sửa một policy đang được gán, **When** Save, **Then** luật mới áp dụng từ lần đặt mật khẩu kế tiếp
   của các user liên quan; mật khẩu đang có không bị kiểm lại.
9. **Given** admin chỉ dùng bàn phím hoặc trình đọc màn hình, **When** dùng trang danh sách, form và hộp thoại xóa,
   **Then** làm được mọi thao tác.

---

### User Story 2 - Mật khẩu mới phải đạt luật hiệu lực của user, có checklist khi gõ (Priority: P1)

Một user (hoặc admin thay cho user đó) đặt mật khẩu mới. Dưới ô mật khẩu có danh sách các luật đang áp cho user đó; mỗi
luật được tick ngay khi mật khẩu đang gõ đạt luật. Khi lưu, máy chủ kiểm lại toàn bộ; mật khẩu không đạt thì bị từ chối
và mỗi luật vi phạm có một thông báo riêng.

**Why this priority**: đây là giá trị chính: mật khẩu yếu không vào được hệ thống, và người dùng biết lý do trước khi
gửi.

**Independent Test**: gán policy (min 12, hoa, thường, số, ký tự đặc biệt) cho một user test; đặt mật khẩu thiếu từng
luật và kiểm tra bị từ chối với đúng luật; đặt mật khẩu đạt thì lưu được; kiểm tra checklist tick đúng khi gõ.

**Acceptance Scenarios**:

1. **Given** user chịu policy có Min Length 12, **When** đặt mật khẩu 11 ký tự, **Then** bị từ chối với lỗi nêu luật độ
   dài và giá trị 12.
2. **Given** policy bật cả bốn luật ký tự, **When** mật khẩu thiếu chữ hoa và thiếu ký tự đặc biệt, **Then** phản hồi có
   đúng hai lỗi, mỗi lỗi một luật.
3. **Given** user có hai access policy, một gán password policy A (min 8, cần số), một gán B (min 12, cần chữ hoa),
   **When** đặt mật khẩu, **Then** phải dài ít nhất 12, có số và có chữ hoa.
4. **Given** A và B đều có regex, **When** đặt mật khẩu, **Then** mật khẩu phải khớp cả hai regex.
5. **Given** user có access policy gán password policy A và Settings có policy mặc định D, **When** đặt mật khẩu,
   **Then** chỉ luật của A được dùng; D không được gộp vào.
6. **Given** user không có access policy nào gán password policy và Settings có policy mặc định D, **When** đặt mật
   khẩu, **Then** luật của D được dùng.
7. **Given** không có policy nào áp cho user, **When** đặt mật khẩu, **Then** không luật nào được kiểm (D-219.1, chủ dự
   án 2026-12-02 sau khi xong: Backoffice không kiểm regex `auth_password_policy` của Settings nữa; Directus vẫn kiểm).
8. **Given** Settings có regex `auth_password_policy` và user chịu một password policy, **When** mật khẩu đạt password
   policy nhưng không khớp regex đó, **Then** được nhận (D-219.1; trước đó: bị từ chối như hiện nay).
9. **Given** admin đặt mật khẩu cho user khác, **When** lưu, **Then** luật được tính theo user được đặt mật khẩu, không
   theo admin.
10. **Given** admin đổi cùng một mật khẩu cho nhiều user trong một lần, **When** lưu, **Then** mật khẩu phải đạt luật
    của từng user; chỉ cần một user không đạt thì cả lần lưu bị từ chối.
11. **Given** user local đang ở trang của mình hoặc trang `/change-password`, **When** bắt đầu gõ mật khẩu, **Then** thấy
    danh sách luật đang áp cho mình và từng luật được tick khi đạt.
12. **Given** admin ở trang của user khác, **When** gõ vào ô Password, **Then** checklist hiện luật của user đó.
13. **Given** user đặt lại mật khẩu qua liên kết, nhận lời mời, hoặc được tạo mới, **When** mật khẩu không đạt, **Then**
    bị từ chối với lỗi theo từng luật (các trang này không có checklist khi gõ).
14. **Given** user LDAP hoặc SSO, **When** ai đó đặt mật khẩu cho user đó, **Then** password policy không được áp (hành
    vi như hiện nay).
15. **Given** người dùng trình đọc màn hình, **When** gõ mật khẩu, **Then** trạng thái đạt/chưa đạt của từng luật được
    đọc ra, không chỉ thể hiện bằng màu.

---

### User Story 3 - Không dùng lại mật khẩu cũ (Priority: P2)

Policy có Password History Count = N (1 đến 10). Khi user đổi mật khẩu, mật khẩu mới không được trùng N mật khẩu gần
nhất của chính user đó, tính cả mật khẩu hiện tại.

**Why this priority**: yêu cầu của các chuẩn bảo mật (mockup của chủ dự án), nhưng hệ thống vẫn dùng được khi chưa có.

**Independent Test**: policy với History Count 3; đổi mật khẩu qua P1 → P2 → P3 → P4; thử đặt lại P2 bị từ chối, đặt
P1 được (đã ra khỏi ba mật khẩu gần nhất).

**Acceptance Scenarios**:

1. **Given** History Count 3 và user đã dùng P1, P2, P3 (P3 hiện tại), **When** đổi sang P2, **Then** bị từ chối với lỗi
   nêu luật lịch sử và giá trị 3.
2. **Given** cùng user đã đổi tiếp sang P4, **When** đổi sang P1, **Then** được chấp nhận.
3. **Given** user đã đổi mật khẩu 15 lần, **When** xem dữ liệu lưu của user đó, **Then** có đúng 10 bản ghi lịch sử, là
   10 mật khẩu gần nhất.
4. **Given** bất kỳ ai, kể cả admin, **When** tìm cách đọc hash của lịch sử mật khẩu qua API, GraphQL, export hoặc đồng
   bộ môi trường, **Then** không đọc được hash (sửa khi analyze 2026-12-02: admin export bảng thấy dòng với cột hash bị
   che).
5. **Given** một user bị xóa, **When** xóa xong, **Then** lịch sử mật khẩu của user đó cũng bị xóa.
6. **Given** History Count 0 hoặc trống, **When** user đổi mật khẩu, **Then** không kiểm trùng lịch sử.
7. **Given** mật khẩu mới trùng lịch sử và đồng thời thiếu chữ hoa, **When** lưu, **Then** phản hồi có cả hai lỗi.
8. **Given** policy có Min Age Days 1 và user vừa tự đổi mật khẩu hôm nay, **When** user tự đổi lần nữa, **Then** bị từ
   chối với lỗi nêu luật tuổi tối thiểu và giá trị 1; sau đủ 1 ngày thì đổi được.
9. **Given** cùng user đó, **When** admin đặt mật khẩu cho user, hoặc user đặt lại qua liên kết, **Then** không bị luật
   tuổi tối thiểu chặn.
10. **Given** user đang bị bắt đổi (cờ của 034 hoặc hết hạn) và lần đổi gần nhất chưa đủ Min Age Days, **When** đổi ở
    trang đổi mật khẩu, **Then** không bị luật tuổi tối thiểu chặn.

---

### User Story 4 - Mật khẩu hết hạn thì phải đổi khi vào app (Priority: P2)

Policy có Expiry Days = N. Khi mật khẩu của user đã dùng quá N ngày, lần mở app Backoffice kế tiếp user được đưa sang
trang `/change-password` (trang của 034) với lời giải thích "mật khẩu đã hết hạn", và không vào được trang nào khác cho
tới khi đổi.

**Why this priority**: phụ thuộc US1 và trang của 034; không chặn MVP.

**Independent Test**: policy Expiry Days 1, đặt ngày đổi gần nhất của user test lùi 2 ngày (fixture), mở app: bị đưa
sang trang đổi; đổi xong vào app; mở lại không bị hỏi nữa.

**Acceptance Scenarios**:

1. **Given** user local có mật khẩu quá hạn, **When** đăng nhập hoặc tải lại app, **Then** app mở trang đổi mật khẩu
   thay cho trang đích, với lời giải thích hết hạn.
2. **Given** user đang bị bắt đổi vì hết hạn, **When** mở địa chỉ trang khác của app, **Then** bị đưa về trang đổi; chỉ
   đổi mật khẩu hoặc đăng xuất được.
3. **Given** user đổi mật khẩu đạt luật ở trang này, **When** lưu, **Then** hạn được tính lại từ lúc đổi, phiên đang
   dùng còn hiệu lực, app mở trang định mở trước đó hoặc trang mở lần cuối.
4. **Given** mật khẩu hết hạn và cờ "bắt đổi mật khẩu" của 034 cùng bật, **When** user đổi một lần, **Then** cả hai
   điều kiện hết.
5. **Given** user có mật khẩu quá hạn, **When** gọi thẳng API bằng phiên hoặc token của mình, **Then** request chạy như
   thường (giới hạn đã chấp nhận, như D-217.2).
6. **Given** Expiry Days 0 hoặc trống, **When** user mở app, **Then** không bao giờ bị coi là hết hạn.
7. **Given** user chưa hết hạn, **When** mở thẳng trang đổi mật khẩu, **Then** app đưa về trang mở lần cuối (như 034).
8. **Given** user hết hạn và role bắt buộc TFA mà chưa cài, **When** đăng nhập, **Then** đổi mật khẩu trước, rồi mới cài
   TFA (như 034).
9. **Given** user có mật khẩu quá hạn và có passkey (029), **When** đăng nhập bằng passkey, **Then** cũng bị đưa sang
   trang đổi mật khẩu.

---

### User Story 5 - Mật khẩu đổi ngoài Backoffice và các trường hợp không áp dụng (Priority: P2)

Directus app trên cùng DB và lệnh quản trị có thể đổi mật khẩu mà Backoffice không biết. Khi user mở app Backoffice, hệ
thống nhận ra mật khẩu đã đổi, ghi nhận vào lịch sử và tính lại hạn. Ở mọi trường hợp tính năng không áp dụng, không ai
bị đưa vào một trang họ không hoàn thành được.

**Why this priority**: tránh báo hết hạn sai và tránh khóa nhầm; phải có trước khi phát hành.

**Independent Test**: user có mật khẩu quá hạn đổi mật khẩu ở Directus app; mở app Backoffice: không bị bắt đổi, lịch
sử có thêm một bản ghi. User LDAP/SSO và app trỏ vào API Directus: không thấy trang đổi, không thấy checklist.

**Acceptance Scenarios**:

1. **Given** user đổi mật khẩu ở Directus app, **When** mở app Backoffice, **Then** lần đổi được ghi vào lịch sử, hạn
   tính từ lúc ghi nhận, user không bị bắt đổi vì hết hạn.
2. **Given** lần đổi bên ngoài dùng mật khẩu không đạt password policy, **When** user mở app Backoffice, **Then** không
   bị từ chối và không bị bắt đổi (giới hạn đã chấp nhận, D-218.2).
3. **Given** user LDAP hoặc SSO thuộc access policy có password policy với Expiry Days, **When** đăng nhập, **Then** vào
   app bình thường.
4. **Given** app Backoffice trỏ vào API Directus, **When** dùng app, **Then** không có trang Password Policies, không có
   hai ô chọn, không có checklist, không bị chuyển trang vì hết hạn.
5. **Given** phiên xem chia sẻ hoặc người chưa đăng nhập, **When** gọi chức năng đọc luật hoặc quản lý policy, **Then**
   bị từ chối.
6. **Given** user local chưa có mật khẩu (chỉ dùng passkey), **When** mở app, **Then** không bị coi là hết hạn.
7. **Given** user chưa từng được Backoffice ghi nhận mật khẩu (user có trước khi cài 035), **When** mở app lần đầu sau
   khi có policy với Expiry Days, **Then** mật khẩu hiện tại được ghi nhận và hạn tính từ lúc đó; không hết hạn ngay.

---

### User Story 6 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung DB. Bảng và cột mới không được làm Directus lỗi hay trả khác đi ở những chỗ không nằm
trong bảng khác biệt.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V), không phải giá trị người dùng trực tiếp.

**Independent Test**: bộ đối chiếu của 035 ở profile parity; dump schema ở profile `bootstrap`; E2E ở ba cấu hình.

**Acceptance Scenarios**:

1. **Given** DB chưa có bảng và cột mới, **When** Backoffice khởi tạo hoặc nâng cấp, **Then** chúng được thêm; chạy lại
   không lỗi, không tạo dòng trùng.
2. **Given** bảng và cột đã có, **When** Directus chạy trên cùng DB, **Then** Directus khởi động, đọc và ghi user,
   settings, policy bình thường.
3. **Given** không có password policy nào, **When** đặt mật khẩu qua API user của từng app, **Then** kết quả giống nhau.
4. **Given** chức năng mới dưới `/backoffice/` gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy"
   (D-218).
5. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 035, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt.

---

### Edge Cases

- Luật độ mạnh (độ dài, loại ký tự, regex, lịch sử) không bao giờ kiểm lại mật khẩu đang có. Hết hạn thì tính theo thời
  gian: gán hoặc rút ngắn Expiry Days có thể làm một mật khẩu đang dùng thành quá hạn ngay ở lần mở app kế tiếp, nếu lần
  đổi gần nhất đã được ghi nhận từ lâu.
- User có nhiều access policy, một cái có Expiry Days 90, một cái trống: hạn là 90 (luật trống không nới luật khác).
- Access policy gán password policy đã bị xóa giữa chừng (gỡ gán chưa xong vì lỗi): coi như không gán.
- Admin xóa policy mặc định: user không có policy nào khác chỉ còn regex của Settings.
- Regex của policy hợp lệ lúc lưu nhưng không mật khẩu nào khớp được cùng các luật khác: mọi lần đặt mật khẩu của user
  liên quan bị từ chối cho tới khi admin sửa policy; lỗi nêu rõ luật regex.
- Min Length lớn hơn độ dài tối đa mà ô mật khẩu cho gõ: form policy giới hạn Min Length (Assumptions).
- Tạo user mới: user chưa tồn tại, luật tính theo role và access policy có sẵn được nêu trong chính yêu cầu tạo; không
  có thì dùng policy mặc định. Role hay access policy được tạo mới lồng trong cùng yêu cầu không được tính (sửa khi
  plan 2026-12-02, R2).
- Đăng ký công khai (public registration): luật tính theo role mà Settings gán cho user tự đăng ký.
- Admin đổi role hoặc access policy của user: luật mới áp từ lần đặt mật khẩu kế tiếp; hạn tính theo luật mới ở lần mở
  app kế tiếp.
- Đổi role và mật khẩu trong cùng một lần lưu: luật tính theo role mới. Access policy gán trực tiếp đổi trong cùng
  lần lưu đó chưa được tính; luật mới áp từ lần đặt mật khẩu kế tiếp (sửa khi plan 2026-12-02, R2).
- Admin (có `admin_access`) cũng chịu password policy như mọi user local; admin hết hạn vẫn đổi được ở trang đổi nên
  không tự khóa mình.
- User đang ở trang đổi vì hết hạn thì admin bỏ Expiry Days: lần lưu bị từ chối (không còn bị bắt đổi), app đọc lại
  trạng thái và đưa về trang mở lần cuối (như 034).
- Hai tab cùng ở trang đổi, tab A đổi xong: tab B lưu sau bị từ chối, app đưa tab B về trang mở lần cuối (như 034).
- Mật khẩu đổi bên ngoài về lại một mật khẩu đã có trong lịch sử: được ghi nhận như một bản ghi mới; không bị từ chối.
- Đồng hồ máy chủ: hạn tính theo giờ máy chủ, không theo giờ trình duyệt.
- Checklist ở trình duyệt và kiểm tra ở máy chủ cho kết quả khác nhau (ví dụ ký tự Unicode ghép): kết quả của máy chủ
  là quyết định; lỗi của máy chủ hiện trên form.
- Luật lịch sử không kiểm được ở trình duyệt: checklist hiện luật này ở trạng thái "kiểm khi lưu".
- App không đọc được luật hiệu lực (lỗi mạng, máy chủ lỗi): không hiện checklist, không chuyển trang vì hết hạn; lần
  lưu vẫn được máy chủ kiểm (như 034: không đọc được thì cho qua).
- Giá trị rỗng (null) ở cột gán do Directus hay công cụ khác ghi: coi như không chọn. Giá trị trỏ tới policy không tồn
  tại: coi như không chọn.
- Static token và access token JSON đã phát không bị thu hồi khi mật khẩu hết hạn (như 034). (037: token có tên cũng
  vậy và vẫn gọi API được khi mật khẩu hết hạn, vì chỉ app chặn; specs/037-api-tokens.)
- Đồng bộ môi trường kéo một access policy có gán password policy mà người dùng không tick password policy đó: policy
  được kéo theo như phụ thuộc (FR-055). Xóa một password policy qua đồng bộ cũng gỡ gán ở đích như xóa tay (FR-010).
- Người có quyền sửa `directus_policies` hoặc `directus_settings` mà không phải admin đổi được chỗ gán password policy,
  kể cả nới luật của chính mình; quyền tối thiểu của app không cho. Như `enforce_tfa` (sửa khi checklist 2026-12-02).
- Admin duy nhất hết hạn trong khi luật không thể thỏa (regex viết sai ý): API không chặn nên admin sửa policy bằng
  gọi thẳng API; hoặc đặt mật khẩu bằng lệnh `users passwd` (không qua policy), lần tải app kế tiếp ghi nhận và hạn
  tính lại (sửa khi checklist 2026-12-02).
- User có trước 035 vừa được ghi nhận mật khẩu lần đầu, hoặc vừa đổi mật khẩu ở Directus app: Min Age Days tính từ lúc
  ghi nhận, nên phải chờ đủ số ngày mới tự đổi được; admin đặt hộ thì không bị chặn (giới hạn 11).
- Xóa user ở Directus app (cùng DB): các dòng lịch sử của user đó còn lại, không gắn với user nào (giới hạn 9).
- `schema snapshot`, `schema diff/apply`: hai cột `bo_*` có ở mọi môi trường nhờ migration riêng nên không có khác biệt
  để áp; hai bảng mới là collection hệ thống nên không nằm trong snapshot [Inference, suite schema có sẵn kiểm] (sửa
  khi checklist 2026-12-02).
- Activity của việc tạo, sửa, xóa password policy nằm trong `directus_activity` nên trang Activity của Directus app
  cũng hiện các dòng này, với tên một collection nó không quản lý [Inference, như `backoffice_permissions` của 025].
- Admin đặt mật khẩu cho user mà không bật cờ "bắt đổi" của 034, policy có Min Age Days: user phải chờ đủ số ngày mới
  tự đổi được mật khẩu admin vừa đặt. Muốn user đổi ngay thì admin bật cờ của 034: user đang bị bắt đổi được miễn
  Min Age (FR-058) (thêm khi analyze 2026-12-02).
- Hai môi trường có password policy trùng tên khác id: ở trang đồng bộ dòng đó không tick được, kèm lý do; người
  dùng đổi tên một bên rồi so lại (chủ dự án duyệt 2026-12-02 khi analyze).

## Requirements *(mandatory)*

### Functional Requirements

Số FR theo thứ tự thêm vào: FR-055 đến FR-060 thêm khi clarify và checklist, đặt trong nhóm chủ đề của chúng.

**Quản lý password policy**

- **FR-001**: Admin PHẢI tạo, xem, sửa, xóa được nhiều password policy ở một trang riêng trong Settings.
- **FR-002**: Mỗi password policy PHẢI có: Name (bắt buộc, duy nhất), Min Length, Require Uppercase, Require Lowercase,
  Require Number, Require Special, Expiry Days, Min Age Days, Password History Count, Regex (tùy chọn). Min Age Days
  thêm khi checklist 2026-12-02 (chủ dự án).
- **FR-003**: Ô số để trống hoặc 0 PHẢI có nghĩa là luật đó tắt; ô bật/tắt mặc định tắt; Regex trống là không có.
- **FR-004**: Hệ thống PHẢI từ chối khi lưu: Name trống hoặc trùng, số âm hoặc không nguyên, Password History Count lớn
  hơn 10, Regex không hợp lệ, Min Age Days không nhỏ hơn Expiry Days khi cả hai bật (FR-059); lỗi gắn với đúng ô.
- **FR-005**: Chỉ admin PHẢI quản lý được password policy; mọi người khác, phiên chia sẻ và người chưa đăng nhập bị từ
  chối.
- **FR-006**: Tạo, sửa, xóa password policy PHẢI được ghi vào activity như các thay đổi cấu hình khác.

**Gán**

- **FR-007**: Settings PHẢI có ô chọn một password policy mặc định cho toàn hệ thống, đặt cạnh ô Auth Password Policy;
  không chọn là không có mặc định. (Chủ dự án 2026-12-02, D-219: khi API là Backoffice ô Auth Password Policy không hiện
  và ô mặc định đứng vào chỗ của nó; giá trị cũ vẫn được kiểm theo FR-018.)
- **FR-008**: Mỗi access policy PHẢI có ô chọn một password policy, đặt cạnh ô Enforce TFA; không chọn là không gán.
- **FR-009**: Việc đọc và sửa hai ô chọn PHẢI theo quyền trên Settings và trên access policy như mọi field khác của
  chúng; 035 không thêm luật quyền riêng.
- **FR-010**: Xóa một password policy đang được gán PHẢI xóa policy và gỡ gán ở Settings và mọi access policy trong
  cùng một thao tác; hộp thoại xóa PHẢI nêu các nơi đang dùng trước khi xác nhận.

**Luật hiệu lực của một user**

- **FR-011**: Password policy CHỈ áp cho user local (`provider = default`), không phụ thuộc `status` của user. Khi
  `provider` đổi trong cùng lần lưu, luật tính theo `provider` sau lần lưu đó; tạo user không nêu `provider` là user
  local (sửa khi checklist 2026-12-02).
- **FR-012**: Khi user có ít nhất một access policy (gán trực tiếp hoặc qua role, kể cả role cha) có password policy,
  luật hiệu lực PHẢI là gộp của các password policy đó theo từng luật: Min Length lớn nhất; mỗi luật Require bật nếu bất
  kỳ policy nào bật; Expiry Days nhỏ nhất trong các giá trị lớn hơn 0; Min Age Days lớn nhất; Password History Count lớn
  nhất; mọi Regex đều phải khớp. Access policy có giới hạn IP vẫn được tính, không xét IP của request: luật của một user
  giống nhau ở mọi nơi gửi request và không phụ thuộc người thực hiện (chốt clarify 2026-12-02 câu 2; khác cách
  `enforce_tfa` lọc theo IP).
- **FR-013**: Policy mặc định của Settings CHỈ được dùng khi không access policy nào của user có password policy; khi đó
  luật hiệu lực là luật của policy mặc định, không gộp với gì khác.
- **FR-014**: Khi không policy nào áp cho user, hệ thống PHẢI hành xử như trước 035.
- **FR-015**: Luật PHẢI tính theo user được đặt mật khẩu, không theo người thực hiện.
- **FR-016**: User local đã đăng nhập PHẢI đọc được luật hiệu lực của chính mình; người sửa được một user PHẢI đọc được
  luật hiệu lực của user đó; không ai khác đọc được luật của user khác. Luật đọc ra là điều máy chủ kiểm, nên từ
  D-219.1 không còn regex `auth_password_policy` của Settings (trước đó có, plan R2, R7). Tên và id của password policy
  không có trong câu trả lời (sửa khi checklist 2026-12-02).

**Kiểm khi đặt mật khẩu**

- **FR-017**: Hệ thống PHẢI kiểm luật hiệu lực ở mọi chỗ Backoffice đặt mật khẩu cho user local: tạo user (một hoặc
  nhiều), sửa user (một hoặc nhiều, kể cả user sửa chính mình), đăng ký công khai, đặt lại mật khẩu qua liên kết, nhận
  lời mời, và chức năng đổi mật khẩu của 034; tức mọi đường đi qua dịch vụ user của Backoffice: REST, GraphQL, import
  file, extension dùng dịch vụ user. Không kiểm (như regex của Settings ở Directus): thao tác dựng sẵn "tạo/sửa dữ liệu"
  của flow (bản port ghi bằng dịch vụ item chung, không qua dịch vụ user; sửa khi implement lượt 1; **từ 2026-12-29 có
  kiểm**, vì hai thao tác đó đi qua dịch vụ user: D-264 của spec 009), lệnh `users passwd`
  (FR-022), Directus app, ghi thẳng DB (D-218.2); các mật khẩu đó được ghi nhận vào lịch sử ở lần tải app kế tiếp
  (FR-037). Password policy được kiểm đúng lúc regex của Settings hiện nay được kiểm: khi tạo, payload có key
  `password`; khi sửa và khi tạo nhiều, giá trị `password` khác rỗng. Đặt `password` về null (xóa mật khẩu) không bị
  kiểm và không ghi lịch sử (sửa khi checklist 2026-12-02).
- **FR-018**: (Đổi 2026-12-02 sau khi xong, D-219.1.) Backoffice KHÔNG kiểm regex `auth_password_policy` của Settings ở
  bất cứ chỗ nào đặt mật khẩu; chỉ password policy được kiểm. Giá trị giữ nguyên trong DB và Directus vẫn kiểm nó.
  Trước đó: regex vẫn được kiểm, password policy là lớp kiểm thêm.
- **FR-019**: Khi mật khẩu vi phạm, phản hồi PHẢI có một lỗi cho mỗi luật vi phạm, nêu luật và giá trị yêu cầu, để app
  hiện được bằng en-US và vi-VN; nhiều regex của các password policy cùng không khớp gộp thành một lỗi regex. Mật khẩu
  không được lưu và lần lưu bị từ chối KHÔNG ghi gì, kể cả bảng lịch sử (việc kiểm chỉ đọc; sửa khi analyze
  2026-12-02). GraphQL trả lỗi đầu tiên của danh sách như mọi lỗi nhiều phần tử hiện nay (plan R3). (Câu "mật khẩu đã
  không khớp regex `auth_password_policy` thì trả lỗi hiện nay" bỏ theo D-219.1.)
- **FR-020**: Mật khẩu gửi lên KHÔNG được xuất hiện trong phản hồi lỗi, activity, revision hay log do 035 thêm.
- **FR-021**: Require Uppercase và Require Lowercase PHẢI tính cả chữ có dấu (ví dụ tiếng Việt); Require Special là ký
  tự không phải chữ, số hay khoảng trắng (duyệt 2026-12-02, điểm 14 của plan).
- **FR-022**: Lệnh quản trị đặt mật khẩu (`users passwd`) GIỮ như Directus: ghi thẳng, không kiểm password policy; lần
  đổi đó được phát hiện bằng so hash như đổi ở Directus app (FR-037) (chủ dự án 2026-12-02).
- **FR-060**: Regex của một password policy đang lưu mà không dựng được (dữ liệu bị sửa ngoài luồng) PHẢI bị bỏ qua
  riêng luật đó, kèm một dòng log cảnh báo không chứa mật khẩu; các luật khác vẫn được kiểm. Regex vẫn được kiểm hợp
  lệ khi admin lưu policy (FR-004) (chủ dự án chốt 2026-12-02, khi checklist).

**Lịch sử mật khẩu**

- **FR-023**: Khi luật hiệu lực có Password History Count = N (1 đến 10), mật khẩu mới KHÔNG được trùng N mật khẩu gần
  nhất của user đó, tính cả mật khẩu hiện tại.
- **FR-024**: Password History Count PHẢI nằm trong khoảng 0 đến 10; form và API từ chối giá trị lớn hơn 10.
- **FR-025**: Hệ thống PHẢI ghi lịch sử cho mọi user local (không ghi cho user có `provider` khác `default`) mỗi lần
  Backoffice đặt mật khẩu, dù user có password policy hay không và dù Password History Count của luật hiệu lực là bao
  nhiêu; mỗi user giữ không quá 10 bản ghi gần nhất, tính cả mật khẩu hiện tại; khi có bản ghi thứ 11, bản cũ nhất bị
  xóa (chốt clarify 2026-12-02 câu 1).
- **FR-026**: Lịch sử CHỈ lưu dạng đã băm như mật khẩu hiện tại. Với mọi dịch vụ dữ liệu của Backoffice, cột hash của
  bảng lịch sử PHẢI coi như không tồn tại, kể cả với admin: đọc `*` không có cột này; hỏi, filter, group hay aggregate
  trên nó đều lỗi; export ra file, flow đọc item và extension dùng dịch vụ item đều không thấy nó; đồng bộ môi trường
  không mang bảng này. Ghi lịch sử KHÔNG sinh activity hay revision và hash không ra log. Cách làm không đổi schema
  dùng chung với Directus (chủ dự án chốt 2026-12-02, T002 cách A2: cách "field hệ thống `special: conceal`" làm
  SchemaOverview của hai app khác nhau nên bỏ). Đường không đóng được ghi ở giới hạn 10.
- **FR-027**: Xóa user PHẢI xóa lịch sử mật khẩu của user đó.
- **FR-028**: Khi kiểm luật lịch sử, mật khẩu hiện tại của user PHẢI luôn được tính là mật khẩu gần nhất, dù đã có trong
  lịch sử hay chưa, để lần đổi đầu tiên sau khi cài 035 cũng không dùng lại được mật khẩu vừa bỏ. Sau khi mật khẩu mới
  được ghi thành công, hệ thống ghi vào lịch sử mật khẩu vừa bỏ (nếu chưa được ghi nhận) rồi mật khẩu mới (sửa khi
  analyze 2026-12-02: trước đó ghi "ghi trước khi kiểm", trái FR-019).
- **FR-029**: Luật lịch sử PHẢI được kiểm cả khi người khác (admin) đặt mật khẩu cho user: luật theo user được đặt, như
  FR-015. Hệ quả đã chấp nhận: người đặt biết được mật khẩu vừa gõ trùng một mật khẩu cũ của user đó (chủ dự án
  2026-12-02).

**Tuổi tối thiểu của mật khẩu** (thêm khi checklist 2026-12-02, chủ dự án)

- **FR-057**: Khi luật hiệu lực có Min Age Days = N (lớn hơn 0) và mật khẩu hiện tại được ghi nhận chưa đủ N ngày, lần
  user tự đổi mật khẩu PHẢI bị từ chối với một lỗi nêu luật và số ngày. Mốc là bản ghi lịch sử của mật khẩu hiện tại,
  bất kể ai đã đặt nó (user, admin, lúc tạo, hay lần ghi nhận khi tải app). Mật khẩu hiện tại chưa được ghi nhận thì
  tuổi không rõ và luật không chặn. Khi gộp nhiều password policy, lấy giá trị lớn nhất (sửa khi analyze 2026-12-02).
- **FR-058**: Min Age Days CHỈ áp khi user đã đăng nhập đổi mật khẩu của chính mình (kể cả admin sửa chính mình) và
  không đang bị bắt đổi. KHÔNG áp khi: người khác đặt mật khẩu cho user, đặt lại qua liên kết, nhận lời mời, tạo
  user, và khi user đang bị bắt đổi (cờ của 034 bật hoặc mật khẩu hết hạn).
- **FR-059**: Trong một password policy, Min Age Days PHẢI nhỏ hơn Expiry Days khi cả hai bật. Khi gộp nhiều policy
  mà Min Age Days vẫn không nhỏ hơn Expiry Days, user hết hạn được miễn theo FR-058 nên không bị kẹt.

**Hết hạn**

- **FR-030**: Khi luật hiệu lực có Expiry Days = N (lớn hơn 0) và lần đổi mật khẩu gần nhất được ghi nhận đã quá N ngày,
  user PHẢI được coi là "phải đổi mật khẩu". Mọi lần Backoffice đặt mật khẩu cho user (không chỉ trang đổi của 034) đều
  ghi một dòng lịch sử mới nên hạn được tính lại từ lúc đó (sửa khi checklist 2026-12-02).
- **FR-031**: App Backoffice PHẢI đưa user "phải đổi mật khẩu" vì hết hạn sang trang đổi mật khẩu của 034 theo đúng các
  luật chuyển trang của 034 (mọi trang cần đăng nhập, nhớ trang định mở, trước bước cài TFA, chỉ đổi hoặc đăng xuất),
  với lời giải thích riêng cho trường hợp hết hạn. Luật này áp cho mọi cách đăng nhập của user local, kể cả passkey
  (chốt clarify 2026-12-02 câu 5).
- **FR-032**: Chức năng đổi mật khẩu của 034 PHẢI dùng được khi user hết hạn, không chỉ khi cờ của 034 bật; đổi thành
  công thì hạn tính lại và cờ của 034 (nếu bật) tắt.
- **FR-033**: API Backoffice KHÔNG chặn request của user hết hạn (như D-217.2).
- **FR-034**: User không có mật khẩu, user không phải local, phiên chia sẻ KHÔNG bao giờ bị coi là hết hạn.
- **FR-035**: Trạng thái hết hạn app đọc PHẢI là giá trị hiện tại, không lấy từ cache dùng chung; không đọc được thì app
  coi như không hết hạn (như FR-012 của 034).

**Mật khẩu đang có và mật khẩu đổi bên ngoài**

- **FR-036**: Gán, sửa hay siết policy KHÔNG kiểm lại mật khẩu đang có và KHÔNG bật cờ bắt đổi của 034; luật độ mạnh và
  lịch sử áp từ lần đặt mật khẩu kế tiếp.
- **FR-037**: Khi user mở app Backoffice và mật khẩu hiện tại khác bản ghi lịch sử mới nhất (hoặc chưa có bản ghi nào),
  hệ thống PHẢI ghi nhận mật khẩu hiện tại vào lịch sử và tính hạn từ lúc ghi nhận. User chưa có bản ghi nào vì vậy
  không hết hạn ngay: hạn của họ bắt đầu ở lần ghi nhận đầu tiên, dù mật khẩu thật đã cũ hơn (chốt clarify 2026-12-02
  câu 3).
- **FR-038**: Lần đổi được phát hiện theo FR-037 KHÔNG bị kiểm độ mạnh hay trùng lịch sử (không kiểm được; D-218.2).

**Giao diện**

- **FR-039**: Trang Password Policies PHẢI có danh sách và form theo mockup của chủ dự án (các ô theo thứ tự: Name, Min
  Length, Require Uppercase, Require Lowercase, Require Number, Require Special, Expiry Days, Min Age Days, Password
  History Count, Regex), có mục trong menu Settings (icon `password`, xác nhận 2026-12-02). Dưới mỗi ô của form, kể cả
  hai ô khóa tạm của 038, PHẢI có một ghi chú gắn với ô, nói ô đó dùng để làm gì; với các ô luật số của 035, ghi chú nêu
  cả khoảng giá trị nhận được và việc để trống hoặc 0 là tắt luật; hai ô khóa tạm cũng nêu khoảng (1 đến 100, 1 đến 1440)
  (chủ dự án 2026-12-24; trước đó chỉ ô số phút khóa tạm có ghi chú).
- **FR-040**: Dưới ô mật khẩu ở trang user (của mình và của user khác mà người xem sửa được) và ở trang đổi mật khẩu
  PHẢI có checklist các luật hiệu lực của user đó; mỗi luật độ mạnh được đánh dấu đạt/chưa đạt ngay khi gõ; luật lịch
  sử hiện ở trạng thái "kiểm khi lưu"; luật hết hạn và tuổi tối thiểu hiện dạng thông tin. Ở trang user, checklist nằm
  trong ô Password và app đọc luật ở lần đầu người dùng bấm vào ô (plan R7).
- **FR-041**: Khi không password policy nào áp cho user, checklist KHÔNG hiện, kể cả khi Settings có regex
  `auth_password_policy` (regex đó một mình không tạo checklist; sửa khi analyze 2026-12-02).
- **FR-042**: Lỗi theo từng luật máy chủ trả về PHẢI hiện trên form ở mọi trang đặt mật khẩu của app (trang user, tạo
  user, đổi mật khẩu, đặt lại qua liên kết, nhận lời mời).
- **FR-043**: Khi máy chủ không có chức năng của 035 (API là Directus), app PHẢI ẩn trang Password Policies, mục menu,
  hai ô chọn và checklist, và không chuyển trang vì hết hạn.
- **FR-044**: Mọi phần giao diện mới PHẢI dùng được hoàn toàn bằng bàn phím, có nhãn, lỗi gắn với ô, trạng thái của
  checklist đọc được bằng công nghệ hỗ trợ và không chỉ bằng màu, không vi phạm a11y mức serious trở lên ở chế độ sáng
  và tối; chuỗi có ở en-US và vi-VN.
- **FR-045**: Checklist là mẫu giao diện mới: PHẢI có recipe trong design-system do design owner duyệt (câu hỏi mở Q-52)
  trước khi làm; các phần còn lại dùng mẫu có sẵn.

**Dữ liệu**

- **FR-046**: Password policy và lịch sử mật khẩu PHẢI nằm trong bảng riêng của Backoffice (`backoffice_*`); hai chỗ gán
  là cột `bo_*` trên `directus_settings` và `directus_policies` kèm dòng `directus_fields`; tất cả thêm bằng migration
  riêng của Backoffice, chỉ `up`, chạy trên 7 vendor, chạy lại được.
- **FR-047**: Hai bảng mới PHẢI là collection hệ thống ẩn của Backoffice như các bảng `backoffice_*` trước: `/items` và
  GraphQL không truy cập được, không hiện ở Data Model. Dịch vụ nội bộ chạy với quyền admin (export ra file, flow) vẫn
  đọc được dòng của bảng lịch sử nhưng không có cột hash (FR-026).

**Đồng bộ môi trường (032)**

- **FR-055**: Environment Sync PHẢI so sánh và kéo được password policy (tạo, sửa, xóa) như các dòng cấu hình khác, và
  hai chỗ gán đi theo dòng Settings và dòng access policy của chúng; một chỗ gán trỏ tới password policy mà môi trường
  đích chưa có PHẢI kéo theo policy đó như một phụ thuộc, không để lại giá trị trỏ tới policy không tồn tại (chốt
  clarify 2026-12-02 câu 4).
- **FR-056**: Lịch sử mật khẩu KHÔNG bao giờ nằm trong dữ liệu đồng bộ, ở cả phía nguồn và phía đích.

**Song song với Directus và kiểm thử**

- **FR-048**: Mọi chức năng mới PHẢI nằm dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm thấy".
- **FR-049**: Directus trên cùng DB PHẢI khởi động và làm việc với user, settings, access policy bình thường sau khi có
  bảng và cột mới; Directus app không đọc password policy (D-218.2). Ở Directus app hai field `bo_*` là ô nhập ở cuối
  form Settings và form access policy, nhãn theo en-US/vi-VN, ngôn ngữ khác hiện tên field đã định dạng; Data Model
  của cả hai app liệt kê chúng như field thường, không phải "Database Only" (sửa khi checklist 2026-12-02).
- **FR-050**: Mọi endpoint ngoài chức năng mới PHẢI trả như Directus, trừ các điểm trong bảng khác biệt; khi không có
  password policy nào thì việc đặt mật khẩu cho kết quả giống Directus.
- **FR-051**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-052**: Bộ đối chiếu PHẢI có suite cho 035: Directus trả "không tìm thấy" ở chức năng mới; đặt mật khẩu giống
  nhau ở hai app khi không có password policy; khác nhau đúng theo D-218.1 khi có; dump của profile `bootstrap` có bảng
  và cột mới.
- **FR-053**: E2E PHẢI có spec cho 035 ở ba cấu hình: `proxy-api` (tạo policy, gán, đặt mật khẩu bị từ chối và được
  chấp nhận, checklist, hết hạn), `proxy-directus` (mọi phần của 035 ẩn), `cors`.
- **FR-054**: Tài liệu trong app (033) PHẢI có hướng dẫn về password policy ở tiếng Việt và tiếng Anh, và mô tả các chức
  năng mới dưới `/backoffice/` trong phần API.

### Key Entities

- **Password policy** (mới): bộ luật có tên. Thuộc tính: tên, độ dài tối thiểu, bốn luật loại ký tự, số ngày hết hạn,
  số ngày tối thiểu giữa hai lần tự đổi, số mật khẩu cũ không được dùng lại (0–10), regex. (038: thêm số lần đăng
  nhập sai trước khi khóa (1–100) và số phút khóa (1–1440), đi cùng nhau; xem spec 038.)
- **Password history** (mới): mỗi bản ghi là một mật khẩu đã băm của một user và thời điểm ghi nhận; tối đa 10 bản ghi
  mỗi user; bản mới nhất ứng với mật khẩu hiện tại và cho biết thời điểm tính hạn.
- **Settings** (`directus_settings`, có sẵn): thêm thuộc tính "password policy mặc định"; `auth_password_policy` giữ
  nguyên.
- **Access policy** (`directus_policies`, có sẵn): thêm thuộc tính "password policy".
- **User** (`directus_users`, có sẵn): không đổi cấu trúc. Luật hiệu lực suy ra từ role, access policy và Settings; cờ
  `bo_password_change_required` của 034 dùng chung trang đổi mật khẩu.
- **Field** (`directus_fields`, có sẵn): thêm hai dòng cho hai thuộc tính gán.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-02, chưa chạy thử. Mục ghi [Inference] là suy ra, plan PHẢI có test hoặc đọc code xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Luật mật khẩu hiện có | Một regex `auth_password_policy` của Settings; `checkPasswordPolicy` chỉ nhận danh sách mật khẩu, không biết user nào → luật theo user cần thêm thông tin user (FR-015) | `apps/api/src/services/users.service.ts:95`–`:120` |
| 2 | Các chỗ đặt mật khẩu có kiểm | `createOne` `:175`, `createMany` `:207`, `updateMany` `:255`, `resetPassword` `:549`; `acceptInvite` gọi `updateOne` `:408`; `registerUser` truyền `password` `:450` [Inference: đi qua `createOne`] | `users.service.ts` |
| 3 | Field Settings | `auth_password_policy`: select-dropdown None/Weak/Strong, cho nhập khác | `libs/system-data/src/fields/settings.yaml:113` |
| 4 | `enforce_tfa` gộp thế nào | Tính cho người gọi: lấy access policy của người gọi (đã lọc theo IP của request), một policy bật là bật; phiên passkey thì tắt (D-207.5). Password policy cần tính cho user được đặt mật khẩu, nên không dùng lại nguyên hàm này | `apps/api/src/permissions/modules/fetch-accountability-policy-globals/fetch-accountability-policy-globals.ts` |
| 5 | Field Enforce TFA trên access policy | Field hệ thống của `directus_policies` | `libs/system-data/src/fields/policies.yaml:56` |
| 6 | Chức năng của 034 | Đọc trạng thái trả `change_required`; đổi trả "không được phép" khi cờ tắt → 035 phải mở cho trường hợp hết hạn (FR-032) | `apps/api/src/controllers/backoffice-users-password.controller.ts:51`, `:63` |
| 7 | Lệnh quản trị `users passwd` | Ghi thẳng hash vào `directus_users`, không gọi `checkPasswordPolicy` (FR-022) | `apps/api/src/cli/commands/users/passwd.ts` |
| 8 | Bảng `backoffice_*` gắn với user | `backoffice_passkeys` không có FK; xóa user thì xóa passkey trong `deleteMany` → mẫu cho FR-027 | `users.service.ts:337`–`:340` |
| 9 | Migration riêng hiện có | `20261026A`, `20261028A`, `20261101A`, `20261103A`, `20261201A` | `apps/api/src/database/backoffice-migrations/` |
| 10 | Chuyển trang ở app | Nhánh `/change-password` của 034 đọc `userStore.passwordChangeRequired` và đứng trước nhánh `/tfa-setup`; 035 không sửa guard vì `change_required` đã gồm hết hạn | `apps/web/src/router/guard.ts:85`–`:95`, `:97`–`:117` |
| 11 | Vị trí field `bo_*` trên form | `BoForm` sắp theo `meta.group`, `meta.sort` rồi tách field hệ thống và field thường; đặt "cạnh" một field hệ thống cần web đưa một bản sao có `system: true` và `sort` + 0.5, như toggle của 034 | `apps/web/src/components/form/get-form-fields.ts:19`, `:47`–`:64`; `UserItemRoute.vue:169`–`:186` |
| 12 | Đồng bộ môi trường (032) | `readState` đọc dòng Settings và dòng access policy với mọi cột có trong schema (`readTable` → `columnsOf`), nên hai cột `bo_*` mới tự đi theo đồng bộ; password policy là bảng mới, chưa thuộc nhóm nào → phải thêm vào đồng bộ (FR-055), nếu không môi trường đích có giá trị trỏ tới policy không tồn tại. [Inference] chưa đọc `columnsOf`, phần diff và apply | `apps/api/src/sync/state.ts:40`–`:49`, `:91`–`:104` |
| 13 | Bộ đối chiếu đọc mã D | Bảng "Khác biệt so với Directus" (cột `Mã` đầu, `Gỡ ở` cuối); D-217.x đã dùng | `tests/parity/src/spec-differences.ts` |
| 14 | Kiểm trùng lịch sử | So mật khẩu mới với từng hash cũ, tối đa 10 lần cho một lần đặt mật khẩu. Đo 2026-12-02 trên máy dev (arm64, Node 24, tùy chọn băm mặc định): 10 lần lần lượt 272 ms. [Unverified] trên container Linux amd64 | research R4 |
| 15 | Chỗ vẽ thêm dưới một field | `BoForm` và `FormField` không có slot theo field; interface nhận `collection`, `field`, `primary-key` nên `input-hash` tự biết nó là ô Password của user | `apps/web/src/components/form/BoForm.vue:506`, `FormFieldInterface.vue:63`–`:87` |
| 16 | Lấy access policy của một user bất kỳ | `fetchPolicies` luôn lọc theo IP và bỏ policy có `ip_access` khi không có IP; không dùng được cho luật mật khẩu (clarify câu 2) | `apps/api/src/permissions/lib/fetch-policies.ts:12`, `permissions/utils/filter-policies-by-ip.ts:14`–`:16` |
| 17 | Trả nhiều lỗi trong một phản hồi | Trình xử lý lỗi nhận mảng lỗi và trả từng phần tử trong `errors[]` | `apps/api/src/errors/error-handler.ts:28` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm hai bảng
`backoffice_*`, hai cột `bo_*` và hai dòng `directus_fields` mà Directus đọc được như field thường.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–034). Cả
tám mã chủ dự án kiêm tech lead duyệt 2026-12-02 (D-219 và D-219.1 sau khi xong, khi xem giao diện).

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-218 | Chức năng của 035 dưới `/backoffice/`: quản lý password policy, đọc luật hiệu lực của một user, và chức năng của 034 (D-217) mở rộng: đọc trả thêm trạng thái hết hạn, đổi dùng được khi hết hạn; Environment Sync (D-214) mang thêm password policy | 404 | Có; bộ đối chiếu: entry `doc`, test từng app | Yêu cầu chủ dự án 2026-12-02 | khác (`doc`, duyệt 2026-12-02) | — |
| D-218.1 | Đặt mật khẩu cho user local qua API user (một và nhiều), đặt lại mật khẩu, nhận lời mời, đăng ký, import file vào `directus_users`, extension dùng dịch vụ user, khi mật khẩu vi phạm password policy của Backoffice | Chấp nhận (chỉ kiểm regex `auth_password_policy`) | Từ chối, một lỗi `FAILED_VALIDATION` cho mỗi luật vi phạm (`type` mới `password_*`); giống Directus khi không có password policy nào và Settings không có regex (Backoffice không kiểm regex đó, D-219.1); bộ đối chiếu: entry `doc`, test từng app | Cùng D-218 | khác (`doc`, duyệt 2026-12-02) | — |
| D-218.2 | Mật khẩu đặt ở Directus app, bằng lệnh quản trị `users passwd` của một trong hai app, hoặc bằng công cụ ngoài API Backoffice | Chỉ kiểm regex cũ; không lịch sử, không hạn | Không kiểm được lần đổi đó; ghi nhận bằng so hash khi user mở app Backoffice, hạn tính từ lúc ghi nhận | Directus không đổi (Nguyên tắc II) | khác (`doc`, duyệt 2026-12-02) | — |
| D-218.3 | Giao diện: trang Password Policies, hai ô chọn, checklist luật, chuyển sang trang đổi khi hết hạn | Không có; hai cột `bo_*` hiện ở cuối form Settings và form access policy như field thường | Có, chỉ khi API là Backoffice; ô mặc định ở chỗ của Auth Password Policy (ô đó ẩn, D-219), ô của access policy cạnh Enforce TFA (web sắp lại), cả trong popup mở từ field Policies của role, user (bổ sung 2026-12-16). Khi API là Directus app vẫn gửi `GET /backoffice/password-policies` (lúc mở Settings) và `GET /backoffice/users/:pk/password-rules` (lúc bấm vào ô Password, lúc mở trang đổi) và nhận 404; bộ đối chiếu: entry `doc` | Cùng D-218 | khác (`doc`, duyệt 2026-12-02) | — |
| D-218.4 | User có mật khẩu quá hạn | Directus app không đọc hạn: vào bình thường | App Backoffice đưa sang trang đổi mật khẩu; API của cả hai app không chặn | Chủ dự án 2026-12-02: chỉ chặn ở app, như D-217.2 | khác (`doc`, duyệt 2026-12-02) | — |
| D-218.5 | Bảng `backoffice_password_policies`, `backoffice_password_history` | Bảng chưa quản lý: không có trong `/collections`, `/fields`, OAS, GraphQL; admin Directus có thể đưa vào quản lý (giới hạn 10); trang Activity của Directus app hiện dòng activity của `backoffice_password_policies` | Collection hệ thống ẩn: `/items` trả 403, không có trong GraphQL; cột hash của lịch sử được che; bộ đối chiếu bỏ hai bảng bằng normalizer, entry `doc` | Nguyên tắc II (bảng `backoffice_*`), như D-207.1 | khác (`doc`, duyệt 2026-12-02) | — |
| D-219 | Ô Auth Password Policy (`auth_password_policy`) ở `/settings/project` | Hiện | Không hiện khi API là Backoffice (trang Password Policies có), ô Default Password Policy đứng vào chỗ của nó; giá trị giữ trong DB cho Directus app, chỉ Directus kiểm nó (D-219.1); admin muốn đổi hay xóa regex đó phải dùng Directus app hoặc API; khi API là Directus ô vẫn hiện; bộ đối chiếu: entry `doc` | Yêu cầu chủ dự án 2026-12-02 (như D-191) | khác (`doc`, duyệt 2026-12-02) | — |
| D-219.1 | Regex `auth_password_policy` của Settings khi đặt mật khẩu: tạo, sửa (một và nhiều), đặt lại, nhận lời mời, đăng ký, `POST /backoffice/users/me/password` | Kiểm: mật khẩu không khớp → 400 `FAILED_VALIDATION`; regex hỏng → 500 ở mọi mật khẩu | Không kiểm; chỉ password policy được kiểm; luật đọc ra (`/backoffice/users/:pk/password-rules`, checklist) không có regex đó; giá trị giữ trong DB cho Directus app; bộ đối chiếu: entry `doc`, test từng app | Yêu cầu chủ dự án 2026-12-02 ("bỏ luôn kiểm regex Auth Password Policy ở API"): password policy thay cho regex | khác (`doc`, duyệt 2026-12-02) | — |

**Cần xác nhận** (design owner; đề xuất ở contracts/web.md duyệt 2026-12-02; icon mục menu `password` xác nhận
2026-12-02 khi checklist):

- Q-52: recipe checklist luật mật khẩu (vị trí dưới ô, icon và màu cho đạt/chưa đạt/"kiểm khi lưu", cách đọc cho công
  nghệ hỗ trợ, chế độ tối). Chưa có mẫu trong design-system; không tự chọn.
- Trang Password Policies ghép từ mẫu danh sách + form có sẵn của Settings (như Presets, Translations); các ô của form
  theo mockup (ô số có nút tăng/giảm, ô bật/tắt dạng checkbox "Enabled").
- Nhãn hai ô chọn và mục menu ở en-US và vi-VN.
- Lời giải thích trên trang đổi mật khẩu khi hết hạn.

## Clarifications

Đã chốt trước khi viết spec (chủ dự án, 2026-12-02):

- Q: Phạm vi gán? → A: Policy có tên; một mặc định ở Settings và một trên mỗi access policy, như `enforce_tfa`; chỉ
  user local (FR-007, FR-008, FR-011).
- Q: User có nhiều access policy và còn policy mặc định thì gộp thế nào? → A: Access policy thắng mặc định: gộp chặt
  nhất theo từng luật giữa các access policy của user; mặc định chỉ dùng khi không cái nào gán (FR-012, FR-013).
- Q: Hết hạn chặn ở đâu? → A: Chỉ app Backoffice, qua trang đổi mật khẩu của 034; API không chặn (FR-031, FR-033).
- Q: Regex `auth_password_policy` của Directus? → A: Giữ nguyên, kiểm cả hai (FR-018).
- Q: Mật khẩu đang có khi policy được gán hoặc sửa? → A: Chỉ kiểm ở lần đổi kế tiếp; không bắt đổi (FR-036).
- Q: Xóa policy đang được gán? → A: Xóa và gỡ gán (FR-010).
- Q: Mật khẩu đổi không qua API Backoffice? → A: Phát hiện bằng so hash khi user mở app; ghi lịch sử và tính lại hạn
  (FR-037, FR-038).
- Q: Hiển thị luật ở ô mật khẩu? → A: Checklist tick khi gõ (FR-040).
- Bổ sung: Password History Count tối đa 10; mỗi user lưu không quá 10 bản ghi lịch sử (FR-024, FR-025).

### Session 2026-12-02 (chủ dự án, hai marker của `/speckit.specify`)

- Q: Lệnh quản trị `users passwd` có áp password policy không? → A: Giữ như Directus, không kiểm; lần đổi được phát hiện
  bằng so hash (FR-022, D-218.2).
- Q: Admin đặt mật khẩu cho user khác có kiểm trùng lịch sử của user đó không? → A: Có kiểm (FR-029).

### Session 2026-12-02 (chủ dự án, `/speckit.clarify`)

- Q: Lịch sử mật khẩu được ghi cho user nào và đếm 10 bản ghi thế nào? → A: Ghi cho mọi user local dù có policy hay
  không; giữ 10 bản ghi gần nhất, tính cả mật khẩu hiện tại (FR-025, FR-028).
- Q: Access policy có giới hạn IP có được tính khi gộp luật mật khẩu không? → A: Có, luôn tính; mọi access policy gắn
  với user đều được gộp, không xét IP của request (FR-012).
- Q: User chưa có bản ghi lịch sử nào thì hạn tính từ đâu? → A: Từ lần đầu Backoffice ghi nhận mật khẩu hiện tại; không
  ai hết hạn ngay khi 035 được cài hay khi policy được gán lần đầu (FR-037, US5 kịch bản 7).
- Q: Environment Sync (032) có kéo password policy không? → A: Có; password policy và hai chỗ gán đi theo đồng bộ như
  cấu hình, policy được gán là phụ thuộc phải có ở đích; lịch sử mật khẩu không bao giờ đi theo (FR-055, FR-056).
- Q: Phiên đăng nhập bằng passkey (029) khi mật khẩu quá hạn? → A: Vẫn bị đưa sang trang đổi mật khẩu, như cờ của 034;
  hạn là của mật khẩu, không phụ thuộc cách đăng nhập (FR-031, US4 kịch bản 9).

Không hỏi (hết 5 câu), giữ mặc định của spec, chủ dự án duyệt cùng plan: Require Special là mọi ký tự không phải chữ,
số hay khoảng trắng; chữ hoa/thường tính theo Unicode (FR-021); gán hoặc rút ngắn Expiry Days có thể làm mật khẩu đang
dùng quá hạn ngay (giới hạn 6 ở Assumptions).

### Sửa câu chữ khi `/speckit.plan` (2026-12-02, research R2, R3, R4, R7, R9)

- Edge Cases: role mới trong cùng lần lưu được tính, access policy gán trực tiếp đổi trong cùng lần lưu thì chưa; role
  hay access policy tạo lồng khi tạo user không tính.
- FR-016: luật đọc ra gồm regex của Settings. FR-019: regex Settings sai thì dừng ở lỗi hiện nay; GraphQL trả lỗi đầu.
  FR-040: checklist ở trang user nằm trong ô Password.
- D-218.1: loại `doc`, lỗi là `FAILED_VALIDATION` với `type` mới.
- Bảng hiện trạng: #10, #11, #14 cập nhật theo code đã đọc; thêm #15, #16, #17.
- Assumptions: giới hạn 7 và 8; SC-010 có số đo ban đầu.
- 15 điểm của plan nằm ở bảng cuối plan.md.

### Duyệt 2026-12-02 (chủ dự án kiêm tech lead và design owner, sau `/speckit.plan`)

"Duyệt như đề xuất":

- D-218, D-218.1 (loại `doc`), D-218.2, D-218.3, D-218.4.
- 15 điểm của plan.md: định dạng lỗi `FAILED_VALIDATION` với `type` `password_*`; regex Settings sai thì dừng ở lỗi
  hiện nay; role mới trong cùng lần lưu được tính, access policy gán trực tiếp thì chưa; `GET
  /backoffice/users/me/password` có ghi lịch sử; route `GET /backoffice/users/:pk/password-rules`; checklist trong ô
  Password; recipe Q-52 và bảng chuỗi; ba lượt; không giới hạn số user khi sửa nhiều user; chấp nhận dòng lịch sử
  trùng; bảng policy không có cột ngày; hướng dẫn là mục mới trong trang Users; hai mặc định chưa hỏi ở clarify; cột
  `unique` của đồng bộ 032 chỉ báo, không sửa ở 035.
- Giới hạn 4 và 5 ở Assumptions và icon mục menu: xác nhận 2026-12-02 khi checklist (mục dưới).

### Sửa khi `/speckit.checklist` (2026-12-02, checklists/security.md, checklists/api-compat.md)

- FR-011, FR-016, FR-017, FR-026, FR-030, FR-049: thêm câu về `status` và `provider`, nội dung luật trả về, các đường
  gián tiếp và mật khẩu rỗng, dấu che và các kênh đọc hash, tính lại hạn ở mọi lần đặt, tiêu chí "hiện đúng" ở Directus
  app.
- FR-060 mới (regex hỏng thì bỏ qua luật đó); nhóm "Tuổi tối thiểu" mới (FR-057 đến FR-059); FR-002, FR-004, FR-039,
  US3 kịch bản 8 đến 10, SC-014 theo Min Age Days.
- Edge Cases: người không phải admin gán được, đường thoát của admin duy nhất, mốc của Min Age Days, xóa user ở
  Directus app, snapshot, activity ở Directus app.
- D-218.5 mới (hai bảng `backoffice_*`).
- Assumptions: danh sách giới hạn thành 11 điểm; khoảng của Min Age Days.
- research R13, data-model, contracts/ sửa theo (xem plan.md, mục "Sửa sau `/speckit.checklist`").

### Xác nhận 2026-12-02 (chủ dự án, khi `/speckit.checklist`)

- Q: Bảo vệ cột hash của lịch sử thế nào? → A: Đánh dấu che như `directus_users.password`; extension của admin và
  việc admin Directus đưa bảng vào quản lý là giới hạn đã chấp nhận (FR-026, giới hạn 10).
- Q: Regex đang lưu mà không dựng được? → A: Bỏ qua riêng luật đó, ghi log (FR-060).
- Q: Đổi liên tiếp để quay lại mật khẩu cũ? → A: Thêm Min Age Days; chỉ áp khi user tự đổi và không đang bị bắt đổi
  (FR-057 đến FR-059).
- Xác nhận: token đã phát không bị thu hồi khi hết hạn (giới hạn 4); app không đọc được luật thì cho qua (giới hạn
  5); xóa user ở Directus app để lại dòng lịch sử mồ côi (giới hạn 9); D-218.5; icon mục menu `password`.

### Sửa khi `/speckit.analyze` (2026-12-02, 39 phát hiện, chủ dự án: sửa tất cả)

- Kiểm mật khẩu chỉ đọc, ghi lịch sử sau khi lưu thành công: FR-019, FR-028; trước đó bước ghi nhận chạy trước khi
  kiểm nên một lần lưu bị từ chối vẫn chèn được dòng.
- Mốc của Min Age Days: FR-057 (bản ghi của mật khẩu hiện tại, bất kể ai đặt; chưa ghi nhận thì không chặn); Edge
  Cases thêm trường hợp admin đặt hộ không bật cờ của 034.
- FR-012, FR-040 thêm Min Age Days; FR-025 nêu rõ không ghi cho user không local; FR-041 và FR-047 nói rõ phạm vi;
  US3 kịch bản 4 và SC-009 nói "hash"; SC-010 có ngưỡng kiểm.
- Bảng khác biệt: D-218 (không trả luật ở route của 034, thêm loại entry), D-218.1 (import, flow, extension), D-218.3
  (hai request nhận 404 ở Directus), D-218.5 (activity ở Directus app).
- Lý do `sync_duplicate_name` ở đồng bộ môi trường: chủ dự án duyệt 2026-12-02.
- Nguyên tắc XII: đã đọc nốt design-system (xem Constitution Check của plan); contracts/web.md thêm chi tiết của
  trang danh sách và trang item theo recipe có sẵn.
- Số liệu và câu chữ cũ: "tám câu trả lời", "sáu mã", R1–R14, số dòng code ở bảng hiện trạng #2.

### Implement lượt 1 (2026-12-02)

- T002: cách đã duyệt (field hệ thống `special: conceal` cho cột hash) làm SchemaOverview do Backoffice dựng khác bản
  Directus dựng (parity `schema/overview.test.ts` bắt bằng nhau), và vì cache schema dùng chung qua Redis, việc che sẽ
  tùy app nào dựng cache. Dừng và hỏi theo T002; chủ dự án chốt 2026-12-02 cách A2: `ItemsService` của bảng lịch sử
  làm việc trên một bản sao schema không có cột hash (không lưu, không gửi đi; schema dùng chung không đổi). FR-026,
  FR-047, D-218.5, giới hạn 10 sửa theo.
- Thao tác dựng sẵn của flow ghi bằng dịch vụ item chung (bản port của Directus), không qua dịch vụ user, nên không bị
  kiểm password policy, như Directus không kiểm regex ở đó: FR-017, D-218.1 sửa câu, thêm giới hạn 12; ca parity flow
  của T024 bỏ.

### Implement lượt 3 (2026-12-02)

- `select-dropdown` hiện giá trị không có trong `choices` dưới dạng chữ thô, nên một gán trỏ tới password policy đã xóa
  sẽ hiện uuid: thêm `withoutStalePolicy` (chỉ đổi giá trị ban đầu của form thành rỗng, không ghi gì) ở Project và form
  access policy. `PolicyItemRoute` truyền `fields` cho `BoForm` thay cho `collection` (BoForm bỏ qua `fields` khi có
  `collection`; danh sách field vẫn lấy từ cùng store).
- `BoInput` ghi đè `aria-describedby` do trang truyền vào: sửa để gộp với id lỗi (trang đổi mật khẩu cần nối ô với
  checklist); ô tên của trang tạo collection nhờ đó cũng nối được ghi chú của nó.
- Trang nhận lời mời ẩn dòng "xin link mới" khi lỗi là lỗi theo luật mật khẩu (dòng đó không áp cho lỗi này).
- Trên trang user, lỗi theo luật hiện trong notice đầu form, không dưới ô Password như contracts/web.md ghi lúc plan:
  lỗi `FAILED_VALIDATION` của máy chủ không có `collection`, và `BoForm` (bản port của v-form) chỉ gắn lỗi vào ô khi
  `collection` khớp. Directus app cũng hiện lỗi regex của Settings như vậy, nên giữ như Directus; E2E đầu tiên trên CI
  (cấu hình `cors`) bắt được điểm này. Contract sửa theo.

### Handoff checklist (design-system `qa/handoff-checklist.md`, lượt 3, 2026-12-02)

- Theme: chỉ component có sẵn (`BoTable`, `BoForm`, `BoDialog`, `BoButton`, `BoNotice`, `BoIcon`, `ValueNull`) và class
  của Shared form classes; `web:lint` (không hex, không màu ngoài theme, không chữ "Directus") xanh; một cặp màu mới
  (`success-400` trên `white/0.03`, 8.63:1) có trong bảng contrast.
- Layout: hai trang trong wrapper `max-w-5xl` của Settings; mục menu ở nhóm hai sau Access Policies; ô chọn nửa hàng
  ngay sau field mốc; checklist ngay dưới ô mật khẩu.
- Components: trạng thái đang tải (`aria-busy`), rỗng (blank state), lỗi tải (notice), invalid (lỗi dưới ô), loading của
  nút xóa trong hộp thoại; checklist ba trạng thái bằng hình icon và chữ `sr-only`.
- Dark mode và accessibility: browser test axe sáng và tối của hai trang, checklist và trang đổi mật khẩu; thứ tự Tab;
  lỗi nối bằng `aria-describedby`/`aria-invalid`; hộp thoại giữ focus, Esc đóng, focus về nút mở. Browser test chạy ở
  máy bằng Chromium 1255 (máy không có bản 1248 Playwright cần); CI chạy bằng bản của nó.
- Chưa kiểm: xem bằng mắt ở 768/1024/1280 px và so với màn tham chiếu, kiểm tay quickstart mục 1–7 (SC-001); cần chạy
  app với API thật, để chủ dự án xem khi duyệt.
- Câu hỏi mở: không còn.

## Assumptions

Mục ghi "chốt clarify" đã có câu trả lời của chủ dự án ở Clarifications; các mục còn lại là mặc định của spec.

- 10 bản ghi lịch sử tính cả mật khẩu hiện tại; lịch sử được ghi cho mọi user local dù policy của user có Password
  History Count nhỏ hơn 10 hay không có policy, để khi admin tăng Count hoặc gán policy thì luật có dữ liệu ngay (chốt
  clarify 2026-12-02 câu 1). Hệ quả: hash của mật khẩu cũ được lưu cả cho user không có policy.
- Access policy có giới hạn IP vẫn được tính khi gộp luật: luật mật khẩu không phụ thuộc IP của request (chốt clarify
  2026-12-02 câu 2).
- User chưa có bản ghi lịch sử thì hạn tính từ lúc Backoffice ghi nhận mật khẩu lần đầu; không hết hạn ngay (chốt
  clarify 2026-12-02 câu 3).
- Phiên passkey (029) cũng bị đưa sang trang đổi khi mật khẩu hết hạn, như cờ của 034 (chốt clarify 2026-12-02 câu
  5).
- Đồng bộ môi trường (032) kéo cả password policy và hai chỗ gán như một phần của cấu hình; lịch sử mật khẩu không bao
  giờ đi theo đồng bộ (chốt clarify 2026-12-02 câu 4; bảng hiện trạng #12). Password policy thuộc nhóm nào của trang
  đồng bộ (nhóm access có sẵn hay nhóm riêng) do plan quyết định.
- Require Special: mọi ký tự không phải chữ, số hay khoảng trắng. Chữ hoa/thường tính theo Unicode (duyệt 2026-12-02,
  điểm 14 của plan).
- Giới hạn của form: Min Length 0–128, Expiry Days 0–3650, Min Age Days 0–365; Name tối đa 255 ký tự, so trùng sau khi
  bỏ khoảng trắng đầu cuối (đề xuất, plan xác nhận).
- Regex của policy viết theo cùng cú pháp với `auth_password_policy` (có hoặc không có dấu `/` bao quanh). Regex do
  admin viết nên rủi ro regex chạy chậm ngang với regex của Settings hiện nay; 035 không thêm biện pháp riêng.
- "Admin" ở phần quản lý password policy là user có `admin_access`. Ở phần đặt mật khẩu cho user khác, "admin" là người
  có quyền sửa user đó theo access policy.
- Trang tạo user, đặt lại mật khẩu qua liên kết và nhận lời mời không có checklist khi gõ: user chưa tồn tại hoặc chưa
  đăng nhập nên app chưa đọc được luật; lỗi theo từng luật hiện sau khi gửi (FR-042).
- Checklist và luật hiệu lực chỉ đọc ở app khi cần (mở ô mật khẩu, tải app); không báo trước "sắp hết hạn".
- Không `down`: gỡ tay bằng xóa hai bảng, hai cột, hai dòng `directus_fields` và dòng migration trong
  `backoffice_migrations`.
- Không biện pháp chống giả mạo request riêng cho route ghi mới: như mọi route ghi dùng cookie phiên (như 034).
- Flow và extension đặt mật khẩu qua dịch vụ user của Backoffice cũng chịu luật [Inference: cùng đường kiểm; plan xác
  nhận].
- Không giới hạn số lần thử đặt mật khẩu hay đọc luật ngoài các giới hạn request chung đã có; người gọi đã đăng nhập
  (như 034) (thêm khi analyze 2026-12-02).
- **Giới hạn đã chấp nhận**: (1) API không chặn request của user hết hạn; (2) Directus app không đọc password policy,
  mật khẩu đặt ở đó không bị kiểm theo policy; (3) mật khẩu đang có không bị kiểm lại; (4) static token và access token
  JSON đã phát không bị thu hồi khi hết hạn; (5) app không đọc được luật thì cho qua; (6) gán hoặc rút ngắn Expiry Days
  có thể làm mật khẩu đang dùng quá hạn ngay; (7) một lần sửa đặt cùng mật khẩu cho nhiều user có luật lịch sử chậm
  theo số user (mỗi user tối đa 10 phép so); (8) hai lần tải app cùng lúc sau khi mật khẩu đổi bên ngoài có thể ghi
  hai dòng lịch sử giống nhau, chiếm một trong 10 chỗ; (9) xóa user ở Directus app để lại dòng lịch sử mồ côi; (10)
  hash lịch sử (argon2, gồm cả hash hiện tại) vẫn đọc được bởi extension của admin có truy cập DB, và ở mô hình chung
  DB bởi admin Directus qua `/items` của Directus (với Directus đây là bảng chưa quản lý; sửa câu khi implement lượt 1);
  (12) thao tác dựng sẵn của flow ghi mật khẩu không qua dịch vụ user nên không bị kiểm, như regex của Settings ở
  Directus (FR-017; hết từ 2026-12-29, D-264 của spec 009); (11) Min Age Days tính từ lần ghi nhận gần nhất, kể cả
  lần ghi nhận đầu tiên của user cũ và lần ghi nhận sau khi đổi ở Directus app. Điểm 1–3 chủ dự án chốt 2026-12-02 khi
  viết spec; điểm 6–8 duyệt 2026-12-02 cùng plan; điểm 4, 5, 9, 10 xác nhận 2026-12-02 khi checklist; điểm 11 là hệ
  quả của cách tính đã nêu trong câu hỏi về Min Age Days, chưa hỏi riêng; điểm 12 tìm ra khi implement lượt 1
  (giống Directus), chưa hỏi riêng.
- Ngoài phạm vi: khóa tài khoản sau N lần sai (đã có `auth_login_attempts`), idle timeout, user LDAP/SSO, chặn ở API khi
  hết hạn, chặn trên Directus app, email hay thông báo sắp hết hạn, kiểm mật khẩu trong danh sách mật khẩu bị lộ, độ dài
  tối đa, cấm chứa tên hay email của user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin tạo một password policy và gán cho một access policy trong dưới 2 phút từ lúc mở Settings (kiểm tay
  theo quickstart).
- **SC-002**: 100% mật khẩu vi phạm ít nhất một luật hiệu lực bị từ chối ở mọi đường đặt mật khẩu của Backoffice nêu ở
  FR-017; 0 mật khẩu vi phạm được lưu (đo ở bộ đối chiếu và unit test, mỗi luật và mỗi đường ít nhất một ca; đường
  extension không có ca riêng vì dùng cùng dịch vụ user với flow).
- **SC-003**: Mỗi luật vi phạm cho đúng một lỗi; user đọc được lý do bằng ngôn ngữ của mình ở en-US và vi-VN.
- **SC-004**: Với mọi tổ hợp access policy ở các ca kiểm, luật hiệu lực tính ra đúng bằng luật chặt nhất theo FR-012 và
  FR-013 (bảng ca kiểm có ít nhất: một policy, hai policy khác nhau từng luật, qua role cha, chỉ mặc định, không có gì).
- **SC-005**: Không user nào có quá 10 bản ghi lịch sử sau 15 lần đổi; mật khẩu trong N lần gần nhất bị từ chối 100%;
  mật khẩu cũ hơn được chấp nhận.
- **SC-006**: 100% lần mở một trang cần đăng nhập của app khi mật khẩu quá hạn đều về trang đổi mật khẩu; đổi xong vào
  app trong dưới 1 phút (đo ở E2E `proxy-api`; thời gian kiểm tay).
- **SC-007**: 0 user LDAP/SSO, 0 user không có mật khẩu và 0 user ở cấu hình app trỏ vào Directus bị đưa vào trang đổi
  hay thấy phần giao diện của 035.
- **SC-008**: User đổi mật khẩu ở Directus app rồi mở app Backoffice không bị báo hết hạn sai trong 100% ca kiểm.
- **SC-009**: Hash của lịch sử mật khẩu không xuất hiện ở bất kỳ phản hồi API, GraphQL, file export, dữ liệu đồng bộ
  hay log nào trong các ca kiểm.
- **SC-010**: Đổi mật khẩu khi lịch sử đã đủ 10 bản ghi hoàn tất trong dưới 5 giây (bộ đối chiếu kiểm ngưỡng này trên
  runner của CI; đo ban đầu 2026-12-02 trên máy dev: 10 phép so mất 272 ms).
- **SC-011**: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả ngoài các điểm D-218.x.
- **SC-012**: Khởi tạo trên Postgres và SQLite thêm bảng, cột và chạy lại không lỗi; khởi động trên Postgres, MySQL và
  SQLite của CI không báo thiếu migration; Directus trên cùng DB khởi động và sửa được user, settings, access policy.
  Bốn vendor còn lại không đo ở 035 (như 034).
- **SC-013**: Các phần giao diện mới không có vi phạm axe mức serious trở lên ở chế độ sáng và tối.
- **SC-014**: 100% lần user tự đổi mật khẩu khi chưa đủ Min Age Days bị từ chối; 0 lần người khác đặt hộ, đặt lại qua
  liên kết hay đổi khi đang bị bắt đổi bị luật này chặn (đo ở unit và bộ đối chiếu).
