# Feature Specification: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

**Feature Branch**: `038-login-lockout` (làm trên `main` như 012–037, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=038-login-lockout`)
**Created**: 2026-12-05
**Status**: Implemented (xong 2026-12-06: lượt 1 API 8d21aef4, lượt 2 web a4692f17; CI 47544822489 lần 3, 47562549346;
benchmark-auth 47554781197 đạt; SC-004 đo bằng tay) (approved 2026-12-05: plan.md, research R1–R11, data-model, contracts, quickstart; D-222..D-222.4 và 14 điểm của plan đã duyệt; checklist security 34/34, api-compat 32/32; tasks.md 48 task, hai lượt; analyze 2026-12-05 sửa hết) (spec và clarify 2026-12-05, 5 câu, cả năm theo đề xuất: lần thử trong lúc khóa không kéo dài khóa và
không tính vào `auth_login_attempts`; chỉ `admin_access` mở khóa; static token và API token có tên không bị chặn; sai
OTP và passkey thất bại tính, thiếu OTP không tính; bộ đếm tự về 0 sau số phút khóa. Clarify lần 2 cùng ngày, 5 câu: mặc
định hệ thống luôn tham gia gộp luật khóa (phương án C, khác đề xuất), đặt mật khẩu mới xóa khóa, đổi luật không đổi
khóa đang có, không ghi activity, khoảng 1–100 lần và 1–1440 phút. Plan và duyệt cùng ngày. Lượt 1 (API) implement
2026-12-05; lượt 2 (web)
implement 2026-12-06, SC-004 đo bằng tay)
**Input**: User description: "Feature 038: khóa tài khoản tạm thời sau nhiều lần đăng nhập sai. Bối cảnh: Directus
11.17.4 chỉ có setting auth_login_attempts: đủ số lần sai thì user bị suspended vĩnh viễn, admin phải mở tay; không có
khóa tự mở sau một thời gian. Backoffice đã có password policy có tên (035) [...]. Đây là tính năng chỉ của Backoffice,
mở rộng 035. Mục tiêu: 1. Password policy có thêm hai luật: số lần đăng nhập sai liên tiếp trước khi khóa và số phút
khóa; để trống là không khóa. 2. Luật hiệu lực của một user tính như 035 [...]. 3. User local (provider default) sai
mật khẩu đủ số lần thì bị khóa trong số phút đó [...] kể cả đúng mật khẩu và kể cả bằng passkey (029); hết thời gian thì
tự đăng nhập lại được [...]. 4. Đăng nhập đúng trước khi đủ số lần thì bộ đếm về 0. 5. Câu trả lời khi bị khóa giống hệt
khi sai mật khẩu (mã, nội dung, thời gian trả lời) [...]. 6. Admin thấy ở trang user rằng tài khoản đang bị khóa tới lúc
nào và có nút mở khóa ngay. 7. Phiên đang đăng nhập của user không bị ảnh hưởng [...]. 8. auth_login_attempts của
Directus giữ nguyên và chạy song song [...]. 9. Luật mới đi theo password policy trong Environment Sync (032). 10. Khi
API là Directus, hai luật mới và thông báo khóa không hiện. [...] Khác biệt với Directus ghi từ D-222 [...]. Ngoài phạm
vi: khóa theo IP, CAPTCHA, email báo cho user hay admin, khóa user LDAP/SSO (provider tự lo), khóa tăng dần theo số lần
bị khóa, áp dụng khóa ở Directus app, đổi hành vi của auth_login_attempts." (bản đầy đủ: khối `/speckit.specify` trong
`docs/speckit/038-login-lockout.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution: cột mới trên bảng `backoffice_password_policies` và trạng thái khóa của user (cột
  `bo_locked_until` trên `directus_users` kèm dòng `directus_fields`, duyệt 2026-12-05) đi qua migration riêng của Backoffice (Nguyên tắc II từ
  3.2.0: chỉ bảng `backoffice_*` và cột `bo_*` trên `directus_*`, chỉ `up`, mọi vendor, chạy lại được). Khác biệt API
  và giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt).
- Không dependency mới, không biến môi trường mới.
- Chủ dự án chạy `/speckit.specify` và `/speckit.clarify` cho feature này 2026-12-05. Nội dung soạn từ đề xuất
  2026-12-04 của Claude; mười điểm ở mục "Điểm chờ `/speckit.clarify`" (Assumptions) đã chốt cả mười (ba ở Input, hai
  phiên clarify 2026-12-05).
- D-222, D-222.1, D-222.2, D-222.3: chờ chủ dự án kiêm tech lead duyệt sau `/speckit.plan`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sai mật khẩu nhiều lần thì bị khóa một lúc, hết giờ tự vào lại (Priority: P1) 🎯 MVP

Admin muốn chặn việc dò mật khẩu mà không phải mở tay từng tài khoản như với `auth_login_attempts` của Directus. Admin
mở một password policy ở Settings > Password Policies, nhập "5 lần sai" và "khóa 15 phút". Một user local thuộc policy
đó gõ sai mật khẩu 5 lần liên tiếp: từ lúc đó mọi lần đăng nhập của user bị từ chối trong 15 phút, kể cả khi gõ đúng mật
khẩu hoặc dùng passkey. Sau 15 phút user đăng nhập lại bình thường, không cần ai làm gì.

**Why this priority**: đây là giá trị của tính năng: dò mật khẩu bị chậm lại, và tài khoản tự mở.

**Independent Test**: đặt luật 3 lần / 10 phút cho policy của một user; đăng nhập sai 3 lần, lần thứ 4 đúng mật khẩu bị
từ chối; đẩy thời điểm hết khóa về quá khứ (hoặc chờ), đăng nhập đúng mật khẩu thành công.

**Acceptance Scenarios**:

1. **Given** form của một password policy, **When** admin nhập số lần sai và số phút khóa rồi lưu, **Then** hai giá trị
   được lưu và hiện lại khi mở lại form.
2. **Given** form của một password policy, **When** admin để trống cả hai ô, **Then** policy đó không có luật khóa.
3. **Given** form của một password policy, **When** admin chỉ điền một trong hai ô, hoặc điền số ngoài khoảng cho phép,
   **Then** lần lưu bị từ chối với lỗi ở đúng ô; không có gì được lưu.
4. **Given** user local có luật hiệu lực N lần / M phút, **When** user đăng nhập sai mật khẩu N lần liên tiếp, **Then**
   lần sai thứ N nhận câu trả lời "sai thông tin đăng nhập" như thường và tài khoản bị khóa M phút tính từ lúc đó.
5. **Given** tài khoản đang bị khóa, **When** user đăng nhập bằng đúng mật khẩu, **Then** bị từ chối với cùng câu trả
   lời như sai mật khẩu.
6. **Given** tài khoản đang bị khóa và user có passkey (029), **When** user đăng nhập bằng passkey, **Then** bị từ chối
   như một lần đăng nhập passkey thất bại.
7. **Given** thời gian khóa đã hết, **When** user đăng nhập bằng đúng mật khẩu (hoặc passkey), **Then** thành công mà
   không cần ai mở khóa; bộ đếm lần sai bắt đầu lại từ 0.
8. **Given** user đã sai N−1 lần, **When** user đăng nhập đúng, **Then** thành công và bộ đếm về 0: user lại có đủ N lần
   sai trước khi bị khóa.
9. **Given** user có luật khóa và đang có phiên đăng nhập ở một trình duyệt, **When** tài khoản bị khóa do các lần sai
   ở nơi khác, **Then** phiên đang có vẫn dùng được và vẫn gia hạn được; chỉ lần đăng nhập mới bị chặn.
10. **Given** user không có luật khóa hiệu lực, **When** đăng nhập sai bao nhiêu lần cũng vậy, **Then** không bị khóa
    tạm; mọi câu trả lời như trước 038.
11. **Given** user dùng form đăng nhập của app, **When** tài khoản bị khóa, **Then** form hiện đúng thông báo của một lần
    sai mật khẩu; không có thông báo riêng về khóa.

---

### User Story 2 - Admin thấy tài khoản đang bị khóa và mở khóa ngay (Priority: P1)

Một nhân viên gọi cho admin: "tôi gõ đúng mật khẩu mà không vào được". Admin mở trang của user đó và thấy một thông báo
"tài khoản bị khóa tới 14:35" kèm nút mở khóa. Admin bấm nút; user đăng nhập được ngay.

**Why this priority**: câu trả lời khi bị khóa không nói gì với user (US4), nên admin phải có chỗ nhìn thấy và gỡ; thiếu
phần này thì tính năng tạo ra cuộc gọi hỗ trợ mà không ai giải được trước khi hết giờ.

**Independent Test**: làm một user bị khóa; admin mở trang user, thấy thông báo có thời điểm hết khóa, bấm mở khóa; lần
đăng nhập kế tiếp bằng đúng mật khẩu thành công.

**Acceptance Scenarios**:

1. **Given** một user đang bị khóa, **When** admin mở trang của user đó, **Then** có thông báo nêu tài khoản bị khóa tới
   thời điểm nào (theo giờ và ngôn ngữ của admin) và một nút mở khóa.
2. **Given** thông báo đang hiện, **When** admin bấm mở khóa, **Then** thông báo biến mất và lần đăng nhập kế tiếp của
   user bằng đúng mật khẩu thành công; bộ đếm lần sai về 0.
3. **Given** một user không bị khóa hoặc đã hết thời gian khóa, **When** admin mở trang của user đó, **Then** không có
   thông báo và không có nút.
4. **Given** người không phải admin (kể cả người có quyền đọc và sửa `directus_users`), **When** gửi yêu cầu mở khóa
   thẳng lên máy chủ, **Then** bị từ chối; app không hiện thông báo và nút cho họ (chốt clarify 2026-12-05 câu 2).
5. **Given** admin gọi mở khóa cho một user không bị khóa, **When** máy chủ trả lời, **Then** thành công và không đổi gì.
6. **Given** admin gọi mở khóa cho một user không tồn tại, **When** máy chủ trả lời, **Then** là câu trả lời "không có
   quyền hoặc không tồn tại" như các chức năng user khác dưới `/backoffice/`.
7. **Given** lần mở khóa đang chạy hoặc bị lỗi, **When** admin nhìn thông báo, **Then** nút có trạng thái đang chạy; lỗi
   hiện ra và thông báo khóa còn nguyên.
8. **Given** admin chỉ dùng bàn phím hoặc trình đọc màn hình, **When** tới trang user, **Then** thông báo được đọc ra,
   nút tới được và có tên truy cập; sau khi mở khóa focus không bị mất.
9. **Given** admin đặt mật khẩu mới cho user đang bị khóa, **When** lưu, **Then** khóa và bộ đếm được xóa (chốt clarify
   2026-12-05 lần 2 câu 2).

---

### User Story 3 - Luật hiệu lực theo "nghiêm nhất", mặc định hệ thống luôn tham gia (Priority: P2)

Một user có hai access policy: một qua role (password policy "Nhân viên": 10 lần / 5 phút) và một gán trực tiếp
(password policy "Tài chính": 3 lần / 60 phút). Luật khóa của user là 3 lần / 60 phút: mỗi luật lấy giá trị nghiêm nhất,
như cách 035 gộp các luật mật khẩu. Riêng với luật khóa, password policy mặc định của hệ thống luôn tham gia phép gộp
(chốt clarify 2026-12-05 lần 2 câu 1): không nhóm user local nào có luật khóa lỏng hơn mặc định.

**Why this priority**: không có luật gộp thì admin không đoán được user nào bị khóa sau bao nhiêu lần; nhưng MVP chạy
được với một policy.

**Independent Test**: gán hai password policy có luật khóa khác nhau cho hai access policy của một user; user bị khóa
đúng ở số lần nhỏ hơn và trong số phút lớn hơn.

**Acceptance Scenarios**:

1. **Given** user có hai access policy với password policy A (10 lần / 5 phút) và B (3 lần / 60 phút), **When** user
   đăng nhập sai 3 lần, **Then** bị khóa 60 phút.
2. **Given** A có 3 lần / 5 phút và B có 10 lần / 60 phút, **When** user đăng nhập sai 3 lần, **Then** bị khóa 60 phút
   (số lần nhỏ nhất và số phút lớn nhất được lấy riêng từng luật).
3. **Given** access policy của user gán password policy A không có luật khóa và B có luật khóa, **When** tính luật hiệu
   lực, **Then** luật khóa của B áp dụng (gộp với luật khóa của mặc định hệ thống nếu mặc định có).
4. **Given** không access policy nào của user gán password policy, và password policy mặc định của hệ thống có luật
   khóa, **When** user đăng nhập sai đủ số lần, **Then** bị khóa theo luật mặc định.
5. **Given** ít nhất một access policy của user gán password policy và không cái nào trong số đó có luật khóa, **When**
   password policy mặc định của hệ thống có luật khóa, **Then** user bị khóa theo luật khóa của mặc định (khác tám luật
   mật khẩu của 035, nơi mặc định chỉ dùng khi không access policy nào của user gán password policy).
6. **Given** password policy của user có 10 lần / 5 phút và mặc định hệ thống có 5 lần / 15 phút, **When** user đăng
   nhập sai 5 lần, **Then** bị khóa 15 phút (mặc định nghiêm hơn ở cả hai luật).
7. **Given** password policy của user có 3 lần / 60 phút và mặc định hệ thống có 5 lần / 15 phút, **When** user đăng
   nhập sai 3 lần, **Then** bị khóa 60 phút (policy của user nghiêm hơn; mặc định không nới lỏng).
8. **Given** mặc định hệ thống không có luật khóa hoặc Settings không chọn password policy mặc định, **When** tính luật
   hiệu lực, **Then** chỉ các password policy của user được gộp.
9. **Given** access policy tới user qua role cha (cây role), **When** tính luật hiệu lực, **Then** password policy của nó
   được tính như 035 (không xét giới hạn IP của access policy, không tính policy công khai).
10. **Given** user của LDAP hoặc SSO thuộc cùng các access policy, **When** đăng nhập sai, **Then** không có luật khóa
    nào áp dụng, kể cả luật của mặc định hệ thống.
11. **Given** admin đổi hoặc gỡ luật khóa của một password policy, **When** user đăng nhập sai lần kế tiếp, **Then** luật
    mới áp dụng từ lần đó; một khóa đang có giữ nguyên thời điểm hết khóa của nó.

---

### User Story 4 - Khóa không làm lộ thông tin và không bị lợi dụng thêm (Priority: P2)

Người đứng ngoài không được biết một email có tài khoản hay không, tài khoản đó có bị khóa hay không. Câu trả lời khi bị
khóa giống hệt câu trả lời khi sai mật khẩu, kể cả thời gian trả lời. Lần thử trong lúc khóa không kéo dài khóa và không
đẩy user tới trạng thái suspended của Directus nhanh hơn.

**Why this priority**: không chặn MVP nhưng phải có trước khi phát hành: sai ở đây là lộ tài khoản hoặc biến khóa tạm
thành công cụ khóa vĩnh viễn.

**Independent Test**: so câu trả lời (mã trạng thái, thân, header không tính ngày giờ) và thời gian trả lời của ba lần
đăng nhập: email không tồn tại, sai mật khẩu, đúng mật khẩu khi bị khóa; cả ba không phân biệt được.

**Acceptance Scenarios**:

1. **Given** một tài khoản đang bị khóa, **When** gửi đúng mật khẩu, sai mật khẩu, và một email không tồn tại, **Then**
   ba câu trả lời có cùng mã trạng thái, cùng mã lỗi và cùng nội dung.
2. **Given** ba trường hợp của kịch bản 1, **When** đo thời gian trả lời nhiều lần, **Then** thời gian của nhánh bị khóa
   không lệch khỏi nhánh sai mật khẩu quá ngưỡng của plan (cả hai được kéo tới cùng mốc như hiện nay).
3. **Given** tài khoản đang bị khóa và user có TFA, **When** gửi đúng mật khẩu không kèm OTP, **Then** câu trả lời là
   "sai thông tin đăng nhập", không phải "thiếu OTP".
4. **Given** tài khoản đang bị khóa tới 14:35, **When** có thêm 20 lần thử trong lúc khóa, **Then** thời điểm hết khóa
   vẫn là 14:35 (chốt clarify 2026-12-05 câu 1).
5. **Given** tài khoản đang bị khóa và `auth_login_attempts` của Directus đang bật, **When** có thêm lần thử trong lúc
   khóa ở Backoffice, **Then** các lần đó không được tính vào bộ đếm của `auth_login_attempts` và user không bị
   suspended vì chúng (chốt clarify 2026-12-05 câu 1).
6. **Given** một email không có tài khoản, một user không `active`, hoặc một user của provider khác, **When** đăng nhập
   sai nhiều lần, **Then** không có bộ đếm nào tăng và không có trạng thái khóa nào được ghi.
7. **Given** tài khoản bị khóa, **When** đọc log của máy chủ, **Then** có một dòng ghi việc khóa không kèm email hay mật
   khẩu; activity không có dòng mới do việc khóa hay mở khóa tạo ra (chốt clarify 2026-12-05 lần 2 câu 4).
8. **Given** tài khoản bị khóa, **When** user dùng phiên đang có, static token hoặc API token có tên (037), **Then** các
   lời gọi đó chạy như trước: khóa tạm không đổi `status` của user (chốt clarify 2026-12-05 câu 3).
9. **Given** một flow hoặc extension nghe sự kiện đăng nhập, **When** một lần đăng nhập bị từ chối vì khóa, **Then** nó
   nhận sự kiện "thất bại" như với một lần sai mật khẩu; không có sự kiện mới.
10. **Given** người chưa đăng nhập hoặc phiên xem chia sẻ, **When** gọi mở khóa, **Then** bị từ chối.
11. **Given** chức năng mở khóa, **When** hai admin gọi liền nhau, **Then** mỗi người nhận câu trả lời của chính lần gọi
    đó (không lấy từ cache câu trả lời dùng chung).

---

### User Story 5 - Chạy song song với Directus 11.17.4 và với Environment Sync (Priority: P2)

Backoffice và Directus dùng chung DB và Redis. Khi không password policy nào có luật khóa, mọi câu trả lời đăng nhập
phải giống Directus từng byte như hôm nay. `auth_login_attempts` giữ nguyên ở cả hai app. Khóa tạm chỉ Backoffice biết:
Directus trên cùng DB vẫn cho user đó đăng nhập. Luật khóa đi theo password policy khi kéo cấu hình giữa hai môi trường.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V).

**Independent Test**: bộ đối chiếu của 038 ở profile parity (không luật: suite `login-attempts` hiện có xanh nguyên
văn; có luật: Backoffice từ chối, Directus cho qua); E2E ở ba cấu hình; một lần so sánh của Environment Sync thấy hai
luật mới.

**Acceptance Scenarios**:

1. **Given** không password policy nào có luật khóa, **When** chạy các kịch bản đăng nhập, sai mật khẩu và suspended theo
   `auth_login_attempts` ở hai app, **Then** câu trả lời và hiệu ứng trên DB giống nhau như trước 038.
2. **Given** user có luật khóa và đã bị khóa ở Backoffice, **When** đăng nhập bằng đúng mật khẩu ở Backoffice và ở
   Directus trên cùng DB, **Then** Backoffice từ chối (D-222), Directus cho đăng nhập (D-222.1).
3. **Given** cả luật khóa (N lần) và `auth_login_attempts` (M lần) cùng bật, **When** user sai liên tục ngoài các khoảng
   bị khóa mà không có lần đăng nhập thành công nào, **Then** user vẫn bị suspended ở đúng lần thử mà Directus sẽ
   suspend khi chỉ tính các lần thử ngoài lúc khóa; suspended vẫn cần admin kích hoạt lại như cũ.
4. **Given** yêu cầu mở khóa gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy" (D-222.2).
5. **Given** DB chưa có cột mới, **When** Backoffice khởi tạo hoặc nâng cấp, **Then** các cột được thêm; chạy lại không
   lỗi; Directus trên cùng DB khởi động và chạy như trước.
6. **Given** nguồn có password policy với luật khóa và đích chưa có, **When** so sánh và áp dụng Environment Sync (032),
   **Then** đích nhận đúng hai giá trị; chỉ khác luật khóa cũng hiện là một dòng "thay đổi".
7. **Given** một user ở nguồn đang bị khóa, **When** đọc state của Environment Sync hoặc file xuất môi trường, **Then**
   không có trạng thái khóa hay bộ đếm của user nào trong đó.
8. **Given** app Backoffice trỏ vào API Directus, **When** mở trang user của một user có trạng thái khóa trong DB,
   **Then** thông báo khóa và nút mở khóa không hiện, không báo lỗi; trang Password Policies vốn đã ẩn (035).
9. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 038, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt.

---

### Edge Cases

- Lần sai thứ N và một lần đúng mật khẩu gửi cùng lúc: lần đúng đã qua bước kiểm khóa trước khi khóa được ghi thì có thể
  thành công [Inference]; lần kế tiếp bị từ chối.
- Nhiều lần sai gửi song song: tổng số lần sai được đếm trước khi khóa không vượt N khi các replica dùng chung kho đếm
  (Redis); khi không có Redis mỗi replica đếm riêng, như bộ đếm `auth_login_attempts` của Directus hôm nay [Inference,
  plan kiểm].
- OTP: đúng mật khẩu nhưng sai OTP tính là một lần sai (chốt clarify 2026-12-05 câu 4; Directus cũng để lại một điểm ở
  `auth_login_attempts` trong trường hợp này [Inference]). Đúng mật khẩu nhưng chưa gửi OTP (bước đầu của form đăng nhập
  với user có TFA) không tính là lần sai và cũng không đưa bộ đếm về 0, vì đăng nhập chưa xong (chốt cùng câu).
- Passkey: lần xác minh passkey thất bại của một user local đã xác định tính là một lần sai (chốt clarify 2026-12-05
  câu 4; 029 đã tính nó vào `auth_login_attempts`). Challenge sai, hết hạn hoặc passkey không rõ của ai thì không có
  user để đếm.
- Bộ đếm cũ: bộ đếm tự về 0 sau một khoảng bằng số phút khóa tính từ lần sai đầu của chuỗi (chốt clarify 2026-12-05
  câu 5; mốc "lần sai đầu" chủ dự án chốt 2026-12-05 sau plan), để "liên tiếp" không cộng dồn qua nhiều tuần. Các lần
  sai sau không dời mốc. Hệ quả đã chấp nhận: người thử ít hơn N lần trong mỗi khoảng đó không bao giờ bị khóa tạm; một
  chuỗi sai vắt qua lúc khoảng hết (ví dụ N - 1 lần ở cuối khoảng rồi 1 lần ngay sau) không khóa;
  `auth_login_attempts` nếu bật vẫn đếm các lần đó.
- Luật bị gỡ hoặc đổi trong lúc một user đang bị khóa: khóa giữ tới thời điểm đã ghi; admin dùng nút mở khóa nếu muốn gỡ
  sớm, từng user một (chốt clarify 2026-12-05 lần 2 câu 3).
- Luật có số lần giảm xuống dưới số lần user đã sai: user bị khóa ở lần sai kế tiếp.
- User vừa bị khóa tạm vừa bị suspended theo `auth_login_attempts`: hai trạng thái độc lập. Kích hoạt lại user không xóa
  khóa tạm; mở khóa tạm không kích hoạt lại user và không đổi bộ đếm của `auth_login_attempts`.
- Số lần của luật khóa ≥ `auth_login_attempts` (chủ dự án yêu cầu ghi 2026-12-05; app không cảnh báo, không chặn khi
  lưu luật). Directus để user `active` sau đúng N lần sai (N = `auth_login_attempts`) và chuyển `suspended` ở lần thử
  thứ N + 1, trước khi kiểm mật khẩu (`login-attempts.test.ts`).
  - Lớn hơn: user bị suspended trước khi đủ số lần của luật khóa, khóa tạm không bao giờ xảy ra.
  - Bằng: lần sai thứ N khóa tạm user (chưa suspended). Các lần thử trong lúc khóa không tính vào bộ đếm nào (FR-011).
    Hết thời gian khóa, bộ đếm của `auth_login_attempts` vẫn giữ N: đúng mật khẩu thì vào được và cả hai bộ đếm về 0;
    sai thêm một lần thì user bị suspended [Inference từ thứ tự kiểm ở FR-011 và code `consumeLoginAttempt`; plan có
    test parity cho cả hai trường hợp].
  - Muốn khóa tạm xảy ra trước và lặp lại được, admin đặt số lần của luật khóa nhỏ hơn `auth_login_attempts`.
- Mọi admin đều bị khóa: chờ hết thời gian khóa (tối đa theo giới hạn số phút), hoặc gọi mở khóa bằng static token hay
  API token có tên của một admin (token không bị khóa chặn), hoặc đăng nhập ở Directus app trên cùng DB (D-222.1).
- Nhập lại mật khẩu khi đang có phiên (bật TFA, thêm passkey của 029): không phải đăng nhập, không tính vào bộ đếm và
  không bị khóa chặn, như `auth_login_attempts` hôm nay [Inference từ các nơi gọi `verifyPassword`, plan kiểm].
- Kho đếm không tới được (Redis hỏng) lúc ghi một lần sai: câu trả lời vẫn là sai thông tin đăng nhập, lần đó không
  được đếm, máy chủ ghi một dòng log lỗi (plan R4, duyệt 2026-12-05). Khóa đã ghi vẫn có hiệu lực vì nằm ở DB.
- Nâng cấp cuốn chiếu: replica chưa có 038 không kiểm khóa và không đếm, như Directus (D-222.1), cho tới khi mọi replica
  chạy bản mới (checklist api-compat 2026-12-05).
- Đồng hồ: thời điểm hết khóa được ghi và so bằng giờ của process API; các replica được coi là đồng bộ giờ như với hạn
  của phiên và token.
- Trang user khi bật cache câu trả lời: mở khóa xóa cache dữ liệu như một lần sửa user; việc khóa (ghi lúc đăng nhập
  sai) thì không, như lúc Directus chuyển user sang suspended, nên thông báo khóa có thể hiện trễ tới khi cache hết hạn.
- Đặt lại mật khẩu bằng liên kết (reset) và nhận lời mời: không phải đăng nhập, không bị khóa chặn; lần đặt lại thành công
  cũng xóa khóa (FR-022).
- Cờ "phải đổi mật khẩu" (034) và mật khẩu hết hạn (035): chỉ có tác dụng sau khi đăng nhập được; user bị khóa không tới
  được trang đổi mật khẩu cho tới khi hết khóa.
- Đăng nhập qua GraphQL (`auth_login`) và mọi chế độ của REST (`json`, `cookie`, `session`): cùng luật, vì đi chung một
  đường xử lý.
- Phiên chia sẻ (share) không phải đăng nhập của user: không liên quan.
- Đồng hồ của các replica lệch nhau: thời điểm hết khóa là một giá trị được lưu, mỗi replica so với đồng hồ của mình;
  sai số bằng độ lệch đồng hồ [Inference].
- Nâng cấp cuốn chiếu: replica chưa có 038 không đếm và không chặn [Inference]; hết khi mọi replica đã lên bản mới.
- Xóa user: trạng thái khóa mất cùng user; bộ đếm còn lại trong kho đếm tự hết hạn (theo FR-010).
- Directus app trên cùng DB thấy trường trạng thái khóa của user như một field ẩn, chỉ đọc; không dùng nó.

## Requirements *(mandatory)*

### Functional Requirements

**Luật khóa trong password policy**

- **FR-001**: Mỗi password policy (035) PHẢI có thêm hai luật tùy chọn: số lần đăng nhập sai liên tiếp trước khi khóa và
  số phút khóa. Cả hai để trống nghĩa là policy đó không đặt luật khóa (luật khóa của mặc định hệ thống, nếu có, vẫn áp
  dụng cho user của policy đó, FR-004).
- **FR-002**: Hai luật PHẢI đi cùng nhau: chỉ có một trong hai thì lần lưu bị từ chối với lỗi ở ô còn thiếu. Giá trị là
  số nguyên; khoảng cho phép là 1–100 lần và 1–1440 phút (chốt clarify 2026-12-05 lần 2 câu 5); ngoài khoảng thì bị từ chối. Rỗng và 0 đều là không đặt luật, như các luật của 035 (plan R7, duyệt 2026-12-05).
- **FR-003**: Form của password policy ở Settings > Password Policies PHẢI có hai ô số cho hai luật, đặt cạnh nhau, có
  nhãn, lời giải thích "để trống là policy này không đặt luật khóa; luật khóa của policy mặc định vẫn áp dụng", lỗi gắn với ô, dùng được bằng bàn phím; chuỗi có ở en-US và vi-VN.
- **FR-004**: Luật khóa hiệu lực của một user local PHẢI được gộp từ hai nguồn (chốt clarify 2026-12-05 lần 2 câu 1):
  (a) các password policy mà 035 chọn cho user đó qua access policy (trực tiếp và qua cây role, không xét giới hạn IP,
  không tính policy công khai) và (b) password policy mặc định của hệ thống, LUÔN tham gia dù user có password policy
  riêng hay không. Trong tập đó, số lần là giá trị nhỏ nhất và số phút là giá trị lớn nhất, lấy riêng từng luật; không
  policy nào trong tập có luật khóa thì user không có luật khóa. Tám luật mật khẩu của 035 KHÔNG đổi cách tính (mặc
  định chỉ khi không access policy nào của user gán password policy).
- **FR-005**: Luật khóa CHỈ áp dụng cho user local (`provider = default`). User của LDAP, SSO không bao giờ bị khóa tạm.
- **FR-006**: Đổi hoặc gỡ luật khóa PHẢI có hiệu lực từ lần đăng nhập sai kế tiếp; khóa đang có KHÔNG bị đổi: nó giữ
  thời điểm hết khóa đã ghi, kể cả khi luật bị gỡ (chốt clarify 2026-12-05 lần 2 câu 3).
- **FR-007**: Luật khóa KHÔNG thuộc danh sách "luật của mật khẩu" mà 035 trả cho checklist khi gõ mật khẩu; checklist và
  trang đổi mật khẩu không đổi.

**Đếm lần sai và khóa**

- **FR-008**: Với user local `active` có luật khóa hiệu lực, mỗi lần đăng nhập bằng mật khẩu bị từ chối vì sai mật khẩu
  PHẢI tăng bộ đếm lần sai của user đó thêm một. Sai OTP sau khi đúng mật khẩu và xác minh passkey thất bại cũng tính
  (chốt clarify 2026-12-05 câu 4); đúng mật khẩu nhưng chưa gửi OTP thì không tính và không đưa bộ đếm về 0.
- **FR-009**: Khi bộ đếm đạt số lần của luật, tài khoản PHẢI bị khóa trong số phút của luật, tính từ lần sai đó; thời
  điểm hết khóa được ghi lại và bộ đếm về 0.
- **FR-010**: Một lần đăng nhập thành công PHẢI đưa bộ đếm về 0. Bộ đếm cũng tự về 0 sau một khoảng bằng số phút khóa của
  luật tính từ lần sai đầu của chuỗi; các lần sai sau không dời mốc đó (clarify 2026-12-05 câu 5; mốc "lần sai đầu" chủ
  dự án chốt 2026-12-05 sau plan, plan R2).
- **FR-011**: Trong lúc khóa, mọi lần đăng nhập của user đó bằng mật khẩu (REST và GraphQL, mọi chế độ) và bằng passkey
  PHẢI bị từ chối, kể cả khi thông tin đúng. Các lần này KHÔNG tăng bộ đếm, KHÔNG kéo dài khóa và KHÔNG được tính vào
  `auth_login_attempts`: khóa được kiểm trước bộ đếm của Directus (chốt clarify 2026-12-05 câu 1).
- **FR-012**: Câu trả lời khi bị khóa PHẢI giống câu trả lời khi sai mật khẩu ở mã trạng thái, mã lỗi, nội dung và dạng
  header; với passkey thì giống một lần đăng nhập passkey thất bại. Thời gian trả lời của nhánh bị khóa PHẢI được kéo
  tới cùng mốc như nhánh sai mật khẩu. User có TFA bị khóa KHÔNG nhận câu trả lời "thiếu OTP".
- **FR-013**: Khi thời gian khóa hết, user PHẢI đăng nhập lại được mà không cần thao tác của ai; không có việc chạy nền
  nào để mở khóa (khóa hết hiệu lực theo thời điểm đã ghi).
- **FR-014**: Email không có tài khoản, user không `active` và user của provider khác KHÔNG có bộ đếm và KHÔNG ghi trạng
  thái khóa; câu trả lời của các trường hợp đó không đổi.
- **FR-015**: Khóa tạm CHỈ chặn đăng nhập mới. Nó KHÔNG đổi `status` của user, KHÔNG kết thúc hay chặn gia hạn phiên
  đang có (036), KHÔNG chặn static token và API token có tên (037) (chốt clarify 2026-12-05 câu 3).
- **FR-016**: Lần đăng nhập bị từ chối vì khóa PHẢI phát sự kiện đăng nhập "thất bại" như một lần sai mật khẩu để flow
  và extension đang nghe vẫn chạy; 038 không thêm sự kiện mới.
- **FR-017**: Việc khóa và mở khóa KHÔNG ghi activity hay revision (chốt clarify 2026-12-05 lần 2 câu 4); máy chủ ghi một dòng log mức cảnh báo khi khóa
  và một dòng khi mở khóa, không kèm email, mật khẩu hay giá trị bí mật nào.
- **FR-018**: Khi các replica dùng chung kho đếm, số lần sai được chấp nhận trước khi khóa trên toàn cụm PHẢI bằng số
  lần của luật; khi không dùng chung, mỗi replica đếm riêng (giới hạn biết trước, như bộ đếm của Directus).

**Mở khóa**

- **FR-019**: Admin PHẢI mở khóa được một user ngay lập tức: xóa thời điểm hết khóa và đưa bộ đếm về 0. Gọi cho user
  không bị khóa thì thành công và không đổi gì; user không tồn tại nhận câu trả lời "không có quyền hoặc không tồn tại".
- **FR-020**: Chỉ người có quyền admin mở khóa được (chốt clarify 2026-12-05 câu 2); người chưa đăng nhập, phiên
  share và người không phải admin bị từ chối, kể cả khi policy cho sửa `directus_users`. Admin gọi được bằng phiên,
  static token hoặc API token có tên. Thời điểm hết khóa KHÔNG nhận từ payload của lần sửa user ở Backoffice (plan R6,
  duyệt 2026-12-05; D-222.4).
- **FR-021**: Mở khóa KHÔNG đổi `status`, phiên, token hay bộ đếm `auth_login_attempts` của user.
- **FR-022**: Đặt mật khẩu mới cho một user local qua các đường của dịch vụ user (admin sửa user, user tự đổi trong
  phiên đang có, đặt lại, `POST /backoffice/users/me/password` của 034) PHẢI xóa khóa và bộ đếm của user đó (chốt clarify
  2026-12-05 lần 2 câu 2), kể cả khi người đặt không phải admin. Mật khẩu đặt ở Directus app hoặc bằng lệnh quản trị
  không đi qua Backoffice nên không xóa khóa.
- **FR-023**: Câu trả lời của chức năng mở khóa KHÔNG được lấy từ hay ghi vào cache câu trả lời dùng chung.

**Trang user**

- **FR-024**: Khi một user đang bị khóa, trang của user đó PHẢI hiện cho admin một thông báo nêu thời điểm hết khóa
  (định dạng theo ngôn ngữ và múi giờ của người xem) và nút mở khóa. Không bị khóa hoặc đã hết khóa thì không hiện gì.
- **FR-025**: Nút mở khóa PHẢI có trạng thái đang chạy và báo lỗi khi thất bại; sau khi mở khóa thông báo biến mất mà
  không cần tải lại trang. Thông báo và nút PHẢI dùng được bằng bàn phím và trình đọc màn hình, không vi phạm a11y mức
  serious trở lên ở chế độ sáng và tối; chuỗi có ở en-US và vi-VN.
- **FR-026**: Form đăng nhập KHÔNG đổi: user bị khóa thấy thông báo của một lần sai mật khẩu.
- **FR-027**: Khi API là Directus, hai ô luật khóa, thông báo khóa và nút mở khóa KHÔNG hiện và không báo lỗi; app nhận
  biết bằng cách đã có của 035, không thêm yêu cầu nhận biết mới (plan R9: `usePasswordPolicies().available`).

**Song song với Directus, Environment Sync và kiểm thử**

- **FR-028**: `auth_login_attempts` của Directus PHẢI giữ nguyên ở cả hai app và chạy song song: mọi lần thử ngoài lúc
  khóa vẫn được tính vào bộ đếm dùng chung như trước, đủ số lần thì user bị suspended như cũ.
- **FR-029**: Khi user không có luật khóa hiệu lực và không có khóa đang ghi, mọi câu trả lời của các route đăng nhập
  PHẢI giống Directus từng byte như trước 038, và 038 KHÔNG thêm lượt ghi DB nào vào một lần đăng nhập. Đường đăng nhập
  không có luật khóa KHÔNG được chậm đi quá 10% so với Directus ở `benchmark-auth`.
- **FR-030**: Chức năng mở khóa PHẢI nằm dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm thấy". 038 KHÔNG
  thêm route nào khác; các route đăng nhập giữ đường dẫn và dạng câu trả lời.
- **FR-031**: Dữ liệu mới PHẢI đi qua migration riêng của Backoffice (chỉ `up`, mọi vendor, chạy lại được, an toàn khi
  hai tiến trình chạy cùng lúc): hai cột cho phép rỗng trên `backoffice_password_policies` và trạng thái khóa của user.
  Trạng thái khóa là cột `bo_locked_until` trên `directus_users` (duyệt 2026-12-05); cùng migration PHẢI thêm dòng
  `directus_fields` của nó (ẩn, chỉ đọc). Directus trên cùng DB PHẢI chạy như trước. Version của migration theo ngày viết.
- **FR-032**: Hai luật mới PHẢI đi theo password policy trong Environment Sync (032): có trong state, trong so sánh và
  trong áp dụng. Trạng thái khóa và bộ đếm của user KHÔNG BAO GIỜ có trong state hay file xuất môi trường.
- **FR-033**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-034**: Bộ đối chiếu PHẢI có suite cho 038. Không luật khóa: suite `login-attempts` hiện có xanh nguyên văn. Có
  luật: N lần sai rồi đúng mật khẩu → Backoffice từ chối, Directus cho qua; hết thời gian (rút ngắn bằng cách sửa trạng
  thái khóa trong DB) → đăng nhập được; mở khóa → đăng nhập được; passkey bị chặn trong lúc khóa; lần thử trong lúc khóa
  không đổi thời điểm hết khóa và không tăng bộ đếm `auth_login_attempts`; `auth_login_attempts` vẫn suspend khi cả hai
  cùng bật; phiên đang có vẫn gia hạn được; mở khóa ở Directus trả "không tìm thấy"; người không phải admin mở khóa bị
  từ chối; số lần của luật khóa bằng và lớn hơn `auth_login_attempts` (Edge Cases). Dump của profile `bootstrap` PHẢI
  có các cột mới.
- **FR-035**: E2E PHẢI có `users-lockout.spec.ts` ở ba cấu hình: `proxy-api` (đặt luật, sai đủ số lần, đúng mật khẩu bị
  từ chối với thông báo sai mật khẩu, admin thấy thông báo, mở khóa, đăng nhập được), `proxy-directus` (ô luật, thông
  báo, nút đều ẩn), `cors` (theo plan).
- **FR-036**: Trang hướng dẫn Users của tài liệu trong app (033), mục password policy, PHẢI có đoạn mới về khóa tạm ở
  tiếng Việt và tiếng Anh (gồm: user bị khóa thấy thông báo sai mật khẩu, admin mở khóa ở đâu, khác gì với
  `auth_login_attempts`, nên đặt số lần khóa nhỏ hơn `auth_login_attempts` vì từ bằng trở lên user bị suspended trước
  hoặc ngay sau lần khóa đầu, luật khóa của policy mặc định áp dụng cho mọi user local); phần API reference PHẢI có chức năng mở khóa kèm ai được gọi.

### Key Entities

- **Password policy** (`backoffice_password_policies`, có sẵn từ 035): thêm hai thuộc tính tùy chọn, số lần sai trước
  khi khóa và số phút khóa.
- **Trạng thái khóa của user**: thời điểm hết khóa của một user local; rỗng hoặc đã qua nghĩa là không bị khóa. Nơi lưu
  theo plan R1 (cột thời điểm cho phép rỗng `bo_locked_until` trên `directus_users`, đọc được ở trang user theo
  quyền của `directus_users`; khác biệt của cột `bo_*` đã có ở D-180 của 022).
- **Bộ đếm lần sai**: số lần đăng nhập sai liên tiếp của một user kể từ lần thành công, lần khóa hoặc lần mở khóa gần
  nhất; riêng với bộ đếm `auth_login_attempts` của Directus; tự hết hạn; nơi giữ theo plan R2 (limiter riêng `bo-lockout` trên kho đếm dùng
  chung đang giữ bộ đếm của Directus, không ghi DB ở mỗi lần sai).
- **User** (`directus_users`, có sẵn): `status`, mật khẩu, phiên và token không đổi vì khóa tạm.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-05, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, plan PHẢI có test xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Directus xử lý nhiều lần đăng nhập sai thế nào | Mỗi lần đăng nhập của user `active` đúng provider tiêu một điểm của bộ đếm theo `user.id` trước khi kiểm mật khẩu; hết điểm thì `status = 'suspended'`, ghi activity và revision, đặt bộ đếm về 0; không có khóa tự mở | `apps/api/src/services/authentication.service.ts:144`, `:169`–`:233` |
| 2 | Bộ đếm của Directus có tự hết hạn không | Không: tạo với `duration: 0`; về 0 khi đăng nhập xong hoặc khi suspend | `authentication.service.ts:38`, `:221`, `:374` |
| 3 | Câu trả lời cho user không `active` hoặc sai provider | `InvalidCredentialsError` sau `stall(STALL_TIME)`, có phát sự kiện `fail`: mẫu cho nhánh bị khóa | `authentication.service.ts:137`–`:142` |
| 4 | Sai mật khẩu | `provider.login` ném lỗi, phát `fail`, `stall`, ném lại; bộ đếm của Directus đã bị tiêu ở bước trước | `authentication.service.ts:146`–`:152` |
| 5 | OTP | Kiểm sau mật khẩu, trong `finishLogin`; thiếu hoặc sai OTP ném `InvalidOtpError` trước chỗ đặt bộ đếm về 0 [Inference: cả hai để lại một điểm ở `auth_login_attempts`] | `authentication.service.ts:257`–`:274`, `:373` |
| 6 | Passkey (029) | Kiểm `status` và provider, gọi cùng `consumeLoginAttempt`, rồi xác minh; thất bại → `InvalidCredentialsError` sau `stall` | `apps/api/src/services/passkey.service.ts:367`–`:395` |
| 7 | Luật hiệu lực của 035 | `fetchPasswordRules`: chỉ `provider = default`; access policy trực tiếp và qua cây role; mặc định của Settings chỉ khi không access policy nào gán password policy còn tồn tại (luật khóa cần thêm dòng mặc định vào phép gộp, FR-004); `mergeRules` lấy nghiêm nhất từng luật; không cache, 3–5 câu query mỗi lần [Inference: gọi ở mỗi lần đăng nhập sẽ thêm các câu query đó; plan chọn đọc khi nào] | `apps/api/src/auth/password-policy/rules.ts:71`–`:160` |
| 8 | Giới hạn giá trị của password policy | Kiểm trong service của 035 (`RANGES`, luật chéo `min_age_days` < `expiry_days`) | `apps/api/src/services/backoffice-password-policies.service.ts:17`, `:93`–`:96` |
| 9 | Environment Sync đọc cột nào của password policy | `columnsOf` lấy mọi cột không phải alias và không có special ẩn theo schema [Inference: hai cột mới tự có trong state và trong hash; plan kiểm bằng test] | `apps/api/src/sync/state.ts:21`–`:27`, `apps/api/src/sync/groups.ts:37`–`:42` |
| 10 | Mẫu cột `bo_*` trên `directus_users` | Migration của 034: `hasColumn` + `try/catch` cho hai tiến trình chạy cùng lúc, dòng `directus_fields` trong cùng migration | `apps/api/src/database/backoffice-migrations/20261201A-add-password-change-required.ts` |
| 11 | Token và phiên khi user bị suspended | Static token và API token có tên chỉ nhận user `status = active`; khóa tạm không đổi `status` nên các nhánh đó không đọc nó [Inference] | `apps/api/src/utils/get-accountability-for-token.ts:51` |
| 12 | Nhập lại mật khẩu trong phiên | `verifyPassword` được gọi ở bật TFA (REST, GraphQL) và thêm passkey; không qua `login` [Inference: không tiêu bộ đếm nào] | `apps/api/src/controllers/users.controller.ts:359`, `apps/api/src/services/passkey.service.ts:178`, `apps/api/src/services/graphql/resolvers/system-global.ts:311` |
| 13 | Chỗ đặt thông báo ở trang user | Trang đã có ba card ngoài form (Passkeys, Sessions, API Tokens) | `apps/web/src/modules/users/routes/UserItemRoute.vue:485`–`:500` |
| 14 | Nhận biết API là Backoffice cho phần của 035 | Composable `usePasswordPolicies` (probe `GET /backoffice/password-policies`) | `apps/web/src/composables/use-password-policies.ts:37` |
| 15 | Bộ đối chiếu hiện có cho `auth_login_attempts` | Bốn ca: sai xen kẽ hai app, cùng khóa Redis, đăng nhập đúng ở app kia đưa bộ đếm về 0, `null` = không suspend | `tests/parity/src/auth/login-attempts.test.ts:46`–`:77` |
| 16 | Danh sách cột `bo_*` của profile `bootstrap` | Test so snapshot có danh sách field `bo_*` trên `directus_*`; cột mới phải thêm vào (bài học 034) | `tests/parity/src/bootstrap/cli.test.ts:84`–`:86`, `:196` |
| 17 | Migration riêng trong ngày | `20261205A` (036) và `20261205B` (037) đã dùng | `apps/api/src/database/backoffice-migrations/` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm hai cột trên
một bảng `backoffice_*` và một cột `bo_*` (`bo_locked_until`) trên `directus_users`. Code port bị sửa ở ba chỗ của đường
đăng nhập (kiểm khóa trước bộ đếm của Directus, đếm khi thất bại, đưa về 0 khi thành công) và ở đường passkey của 029;
user không có luật khóa và không có khóa đang ghi phải đi qua đúng các bước như hôm nay.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–037). Bốn mã đầu chủ dự án duyệt 2026-12-05 sau `/speckit.plan`, D-222.4 duyệt cùng ngày sau checklist (cả năm loại `doc`). D-222.3 không có trong khối `/speckit.specify`; spec thêm theo mẫu D-218.3 của 035 và D-221.2 của 037. D-223 (lời báo cho user Suspended, chỉ giao diện) chủ dự án yêu cầu và duyệt 2026-12-06 sau khi 038 xong, như D-219 của 035.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-222 | Đăng nhập (mật khẩu qua REST và GraphQL, passkey) của user local đang bị khóa tạm theo password policy | Không có khóa tạm: đúng mật khẩu thì 200; mọi lần thử đều tính vào `auth_login_attempts` | Từ chối như sai mật khẩu (401 `INVALID_CREDENTIALS`, cùng thời gian trả lời) tới khi hết thời gian khóa hoặc admin mở; lần thử trong lúc khóa không kéo dài khóa và không tính vào `auth_login_attempts` (khóa kiểm trước bộ đếm của Directus; chốt clarify 2026-12-05 câu 1); phiên đang có, static token và API token có tên không bị chặn (câu 3); giống Directus khi không có luật khóa | Đề xuất 2026-12-04; chủ dự án chạy specify 2026-12-05 | khác (`doc`, duyệt 2026-12-05) | — |
| D-222.1 | User bị khóa tạm ở Backoffice đăng nhập ở Directus trên cùng DB | Cho đăng nhập (Directus không đọc trạng thái khóa và không đếm theo luật khóa); lần đăng nhập thành công ở Directus không xóa khóa của Backoffice | Như D-222 | Directus không đổi (Nguyên tắc II) | khác (`doc`, duyệt 2026-12-05) | — |
| D-222.2 | Chức năng mở khóa một user dưới `/backoffice/` | 404 | Có, chỉ cho người có `admin_access` (chốt clarify 2026-12-05 câu 2): xóa khóa và bộ đếm; không vào cache dùng chung | Cùng D-222 | khác (`doc`, duyệt 2026-12-05) | — |
| D-222.3 | Giao diện: hai ô luật khóa ở form password policy; thông báo khóa và nút mở khóa ở trang user | Không có | Có, chỉ khi API là Backoffice; thông báo và nút chỉ hiện cho admin (chốt clarify 2026-12-05 câu 2); form đăng nhập không đổi | Cùng D-222 | khác (`doc`, duyệt 2026-12-05) | — |
| D-222.4 | `PATCH /users/:id` (REST, GraphQL, import) có `bo_locked_until` trong payload | Ghi như một field thường của `directus_users` theo quyền (200) | 400 `INVALID_PAYLOAD`, như `tfa_secret`: trạng thái khóa chỉ đổi qua khóa, mở khóa, đặt mật khẩu mới, đăng nhập thành công. Từ 2026-12-29 operation `item-update` của flow cũng bị từ chối, vì nó đi qua service của user (D-264 của 009) | Giữ FR-020 (chỉ admin mở khóa); tìm thấy ở checklist api-compat 2026-12-05 | khác (`doc`, duyệt 2026-12-05) | — |
| D-223 | Trang user của một tài khoản có status `suspended` (đặt tay hoặc do `auth_login_attempts`) | Không có lời báo; Status chỉ thấy ở phần Admin Options cuối form và ở danh sách | Lời báo đỏ ở trên form (trên lời báo khóa tạm nếu có) và nút Kích hoạt (hỏi lại bằng hộp xác nhận, rồi PATCH `status: active`) cho người được sửa ô Status; hiện với cả hai API vì Suspended là của Directus; API không đổi | Chủ dự án 2026-12-06 sau khi xem lời báo khóa tạm: hai trạng thái làm user không đăng nhập được hiện cùng chỗ, chữ khác nhau | khác (`doc`, duyệt 2026-12-06) | — |

**Đã xác nhận 2026-12-05** (design owner; recipe Q-56 và bảng chuỗi theo đề xuất ở `contracts/web.md`):

- Hai ô số ở form password policy ghép từ component có sẵn của form 035. Thông báo khóa kèm nút hành động ở trang user
  (một thông báo cảnh báo có nút, đặt ở đâu so với form và ba card) chưa có recipe: plan PHẢI đọc `design-system/`
  trước và ghi phần chưa có mẫu thành câu hỏi mở ở `contracts/web.md`; không tự chọn. Recipe Q-56 đã duyệt 2026-12-05.
- Tên chuỗi (duyệt 2026-12-05; chủ dự án đổi 2026-12-06 để ghi rõ là khóa tạm, không lẫn với trạng thái Suspended /
  Tạm ngưng; bảng đầy đủ ở `contracts/web.md`): "Temporary Lockout After Failed Logins" / "Số lần đăng nhập sai trước khi
  khóa tạm", "Temporary Lockout Duration (Minutes)" / "Số phút khóa tạm", lời báo "This account is temporarily locked after
  failed logins until {date}. Unlike Suspended, this lock ends by itself." / "Tài khoản này bị khóa tạm do đăng nhập sai
  nhiều lần, tới {date}. Khác trạng thái Tạm ngưng, khóa này tự hết.", "Unlock" / "Mở khóa", toast "Temporary lock
  removed" / "Đã gỡ khóa tạm".

## Clarifications

Đã chốt trước khi viết spec:

- Chủ dự án 2026-12-05: chạy `/speckit.specify` cho feature này với mười mục tiêu, ba mã D-222.x và danh sách ngoài
  phạm vi ở Input. Các lựa chọn không có trong Input là đề xuất của spec; chúng được chốt ở `/speckit.clarify` và ở lần
  duyệt sau `/speckit.plan`.

### Session 2026-12-05 (chủ dự án, `/speckit.clarify`)

- Q: Lần đăng nhập trong lúc tài khoản đang bị khóa được xử lý thế nào (kéo dài khóa, tính vào `auth_login_attempts`)?
  → A: Không kéo dài khóa và không tính vào `auth_login_attempts`; Backoffice kiểm khóa trước bộ đếm của Directus
  (FR-011, US4 kịch bản 4 và 5, D-222).
- Q: Ai được mở khóa một user và thấy thông báo khóa ở trang user? → A: Chỉ người có `admin_access`; người không phải
  admin không thấy thông báo, không có nút và bị máy chủ từ chối, kể cả khi policy cho sửa `directus_users` (FR-020,
  FR-024, US2 kịch bản 4).
- Q: Trong lúc bị khóa, static token và API token có tên (037) của user còn gọi API được không? → A: Được, cả hai;
  khóa tạm chỉ chặn đăng nhập mới và không đổi `status` (FR-015, US4 kịch bản 8).
- Q: Ngoài sai mật khẩu, lần nào tính là "đăng nhập sai" (sai OTP, thiếu OTP, xác minh passkey thất bại)? → A: Sai OTP
  tính, passkey thất bại tính, thiếu OTP không tính và không đưa bộ đếm về 0 (FR-008, Edge Cases).
- Q: Bộ đếm lần sai có tự về 0 khi một thời gian không có lần sai nào không? → A: Có, sau một khoảng bằng số phút khóa
  của luật không có lần sai nào; không thêm ô cấu hình (FR-010, Edge Cases). Sửa 2026-12-05 sau plan (chủ dự án, "Từ
  lần sai đầu"): khoảng đó tính từ lần sai đầu của chuỗi, không phải từ lần sai cuối.

Không hỏi ở phiên này (hết 5 câu); cả năm điểm được hỏi và chốt ở lần 2 bên dưới:

- Đặt mật khẩu mới cho user có xóa khóa không (FR-022): hỏi ở lần 2 bên dưới.
- Khóa và mở khóa có ghi activity không (FR-017): hỏi ở lần 2 bên dưới.
- Khoảng giá trị của hai luật (FR-002): hỏi ở lần 2 bên dưới.
- Mặc định hệ thống khi password policy của user không có luật khóa (US3 kịch bản 5): hỏi ở lần 2 bên dưới.
- Đổi hoặc gỡ luật khi có user đang bị khóa (FR-006): hỏi ở lần 2 bên dưới.

Ba điểm trong danh sách clarify đã có ở Input nên không hỏi: câu trả lời khi bị khóa giống sai mật khẩu (mục tiêu 5),
không áp dụng cho user LDAP/SSO (ngoài phạm vi), phiên đang có không bị ảnh hưởng (mục tiêu 7).

### Session 2026-12-05, lần 2 (chủ dự án, `/speckit.clarify` chạy lại trước plan)

- Q: Mặc định hệ thống có luật khóa, password policy riêng của user để trống luật khóa: user có bị khóa tạm không? → A:
  Có. Với luật khóa, password policy mặc định của hệ thống luôn tham gia phép gộp "nghiêm nhất" cùng các password
  policy của user (phương án C; khác đề xuất A của spec và khác cách 035 tính tám luật mật khẩu) (FR-001, FR-004, US3).
- Q: Đặt mật khẩu mới cho một user đang bị khóa có xóa khóa và bộ đếm không? → A: Có, mọi lần đặt mật khẩu thành công
  qua dịch vụ user của Backoffice, kể cả khi người đặt không phải admin (FR-022, US2 kịch bản 9).
- Q: Admin gỡ hoặc đổi luật khóa khi có user đang bị khóa: khóa đang có thế nào? → A: Giữ nguyên tới thời điểm đã ghi;
  luật mới áp dụng từ lần sai kế tiếp; muốn gỡ sớm thì admin mở khóa từng user (FR-006, Edge Cases).
- Q: Khóa tạm và mở khóa có ghi một dòng vào Activity không? → A: Không, cả hai; chỉ một dòng log mức cảnh báo của máy
  chủ cho mỗi việc, không kèm email hay mật khẩu (FR-017, US4 kịch bản 7).
- Q: Hai luật nhận giá trị trong khoảng nào? → A: Số lần 1–100, số phút 1–1440 (FR-002).

Sau lần 2, mười điểm của danh sách clarify đều đã chốt.

### Duyệt 2026-12-05 (chủ dự án kiêm tech lead và design owner, sau `/speckit.plan`)

- "Từ lần sai đầu": bộ đếm về 0 sau số phút khóa tính từ lần sai đầu của chuỗi (FR-010; sửa câu 5 của phiên đầu).
- "duyệt": D-222, D-222.1, D-222.2, D-222.3 (loại `doc`); mười ba điểm còn lại ở bảng duyệt của `plan.md` theo cột
  "Đề xuất của plan" (nơi giữ bộ đếm và trạng thái khóa, thứ tự đọc luật, limiter lỗi thì vẫn trả sai mật khẩu, `PATCH
  /users` có `bo_locked_until` bị từ chối, 0 = không đặt luật, mã trả lời của mở khóa, recipe Q-56 và sửa Q-53, bảng
  chuỗi, sáu "giới hạn biết trước", notice không có đồng hồ, ngưỡng test thời gian, hai lượt).
- "Theo đề xuất" (sau `/speckit.checklist`): D-222.4 (loại `doc`); giới hạn 6 ghi rộng cho loạt lần thử gửi cùng lúc,
  không đổi thứ tự đếm (security CHK028, api-compat CHK014).
- "Sửa hết" (sau `/speckit.analyze`): test thời gian của SC-003 đo 50 lần mỗi nhánh, hai trung vị lệch không quá 50 ms,
  như `stall.test.ts` của 003 (thay điểm 13 của plan: 5 lần, 100 ms); các sửa còn lại là câu chữ và độ phủ test, không
  đổi hành vi nào đã duyệt.

## Assumptions

Mục ghi "Chốt clarify" đã có câu trả lời của chủ dự án ở Clarifications; các mục còn lại là mặc định của spec (đề xuất
2026-12-04 và 2026-12-05), duyệt 2026-12-05 sau `/speckit.plan` (mục "Duyệt 2026-12-05" ở Clarifications).

**Điểm chờ `/speckit.clarify`** (theo khối clarify của `docs/speckit/038-login-lockout.md`):

1. Câu trả lời khi bị khóa giống sai mật khẩu (Input đã nêu ở mục tiêu 5); form đăng nhập không báo "bị khóa tới ...".
2. Lần thử trong lúc khóa không kéo dài khóa và không tính vào `auth_login_attempts` (kiểm khóa trước bộ đếm của
   Directus; nếu tính thì kẻ thử sai liên tục biến khóa tạm thành suspended). **Chốt clarify 2026-12-05 câu 1.**
3. Bộ đếm tự về 0 sau một khoảng bằng số phút khóa tính từ lần sai đầu của chuỗi. **Chốt clarify 2026-12-05 câu 5;
   mốc "lần sai đầu" chốt 2026-12-05 sau plan.**
4. Chỉ `admin_access` mở khóa được và thấy thông báo; không theo quyền trên `directus_users`. **Chốt clarify
   2026-12-05 câu 2.**
5. Đặt mật khẩu mới cho user xóa khóa và bộ đếm. **Chốt clarify 2026-12-05 lần 2 câu 2.**
6. Sai OTP tính là một lần sai; thiếu OTP không tính. **Chốt clarify 2026-12-05 câu 4.**
7. Xác minh passkey thất bại tính là một lần sai. **Chốt clarify 2026-12-05 câu 4.**
8. Khóa và mở khóa không ghi activity; chỉ log của máy chủ. **Chốt clarify 2026-12-05 lần 2 câu 4.**
9. Không áp dụng cho user LDAP/SSO (Input đã nêu ở phần ngoài phạm vi).
10. Trong lúc khóa, phiên đang có (Input mục tiêu 7), static token và API token có tên vẫn gọi API được. **Chốt
    clarify 2026-12-05 câu 3.**

**Mặc định khác**:

- Khoảng giá trị: 1–100 lần, 1–1440 phút (tối đa một ngày, để "mọi admin bị khóa" tự hết trong một ngày; chốt clarify
  2026-12-05 lần 2 câu 5). Hệ quả đã chấp nhận: đặt được "1 lần sai là khóa", app không cảnh báo.
- Với luật khóa, password policy mặc định của hệ thống luôn tham gia phép gộp "nghiêm nhất" (chốt clarify 2026-12-05
  lần 2 câu 1); đây là điểm luật khóa khác tám luật mật khẩu của 035. Hệ quả đã chấp nhận: không tắt được khóa cho
  riêng một nhóm user local khi mặc định có luật khóa (ví dụ tài khoản dùng cho tích hợp); muốn nhóm đó không bị khóa
  thì mặc định không được đặt luật khóa.
- Thời điểm hết khóa cố định lúc khóa; đổi hoặc gỡ luật sau đó không đổi nó (chốt clarify 2026-12-05 lần 2 câu 3).
- "Admin" trong spec là người có `admin_access` (như 036, 037).
- Danh sách user và trang Password Policies không thêm cột hay bộ lọc "đang bị khóa".
- Không `down`: gỡ tay bằng xóa cột và dòng migration trong `backoffice_migrations`.
- Không biện pháp chống giả mạo request riêng cho route mở khóa: như mọi route ghi dùng cookie phiên (như 034, 036, 037).
- **Giới hạn biết trước** (chấp nhận, duyệt 2026-12-05): (1) ai biết email của một user có luật khóa thì giữ được tài khoản đó ở trạng
  thái khóa bằng cách thử sai đủ số lần sau mỗi lần hết khóa (khóa theo IP và CAPTCHA ngoài phạm vi;
  `auth_login_attempts` của Directus có cùng điểm yếu với hậu quả vĩnh viễn); (2) user thật bị khóa chỉ thấy "sai thông
  tin đăng nhập", phải hỏi admin hoặc chờ; (3) Directus app trên cùng DB không áp dụng khóa (D-222.1), nên khi cả hai
  app cùng mở ra ngoài thì khóa tạm không chặn được việc dò mật khẩu qua Directus, và người sửa được field trạng thái
  khóa của `directus_users` ở Directus xóa được khóa ở đó; (4) không có Redis thì mỗi replica
  đếm riêng; (5) mọi admin bị khóa thì chờ hết giờ, dùng token của admin hoặc Directus app; (6) khóa được kiểm trước khi kiểm mật khẩu, bộ đếm tăng sau khi mật khẩu sai: trong một loạt lần thử gửi cùng lúc, số mật
  khẩu được kiểm có thể vượt số lần của luật, và một lần đúng trong loạt đó có thể lọt; `auth_login_attempts` khi bật
  vẫn chặn đúng số lần của nó (chủ dự án chấp nhận 2026-12-05, checklist security CHK028).
- Ngoài phạm vi: khóa theo IP, CAPTCHA, email báo cho user hay admin, khóa user LDAP/SSO (provider tự lo), khóa tăng dần
  theo số lần bị khóa, áp dụng khóa ở Directus app, đổi hành vi của `auth_login_attempts`, lệnh CLI mở khóa, cột hay bộ
  lọc "đang bị khóa" ở danh sách user, cho user tự mở khóa.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% user local có luật khóa N lần / M phút bị khóa ở đúng lần sai thứ N liên tiếp và đăng nhập lại được
  sau M phút mà không cần thao tác của ai.
- **SC-002**: 100% lần đăng nhập trong lúc khóa (đúng mật khẩu, sai mật khẩu, passkey) bị từ chối; 0 lần trong số đó đổi
  thời điểm hết khóa hoặc làm user bị suspended.
- **SC-003**: Câu trả lời khi bị khóa và khi sai mật khẩu giống nhau ở mã trạng thái, mã lỗi và nội dung trong 100% lần
  so; trung vị thời gian trả lời của hai nhánh lệch nhau không quá 50 ms trên 50 lần đo mỗi nhánh (như SC-003 của 003,
  `stall.test.ts`; đo ở bộ đầy đủ trên Postgres).
- **SC-004**: Admin mở khóa một user trong dưới 30 giây kể từ lúc mở trang của user đó, bằng chuột và bằng bàn phím; lần
  đăng nhập kế tiếp của user thành công. Mốc 30 giây kiểm bằng tay theo quickstart mục 4 khi đóng lượt web; E2E kiểm
  các bước, không đo thời gian. Đo 2026-12-06 (API local SQLite, app dev, theme tối): bằng chuột 7,2 giây, bằng bàn phím
  10,2 giây (8 lần Tab tới Unlock rồi Enter; focus về tiêu đề trang), tính từ lúc mở trang và gồm cả độ trễ của công cụ
  điều khiển trình duyệt; sau mỗi lần user đăng nhập được (200).
- **SC-005**: 0 lần người không phải admin mở khóa được; 0 trạng thái khóa hay bộ đếm được ghi cho email không tồn tại,
  user không `active` hoặc user LDAP/SSO.
- **SC-006**: Không có luật khóa: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả; suite `login-attempts` xanh
  nguyên văn; đường đăng nhập không chậm hơn Directus quá 10% ở `benchmark-auth`.
- **SC-007**: Có luật khóa: 100% ca của suite đối chiếu 038 cho đúng cặp kết quả Backoffice từ chối / Directus cho qua;
  `auth_login_attempts` vẫn suspend đúng lần thử như Directus khi chỉ tính các lần thử ngoài lúc khóa.
- **SC-008**: 0 phiên đang có, static token hay API token có tên bị từ chối vì khóa tạm.
- **SC-009**: Luật gộp: với mọi ca của bảng ca thử (hai policy, một policy không có luật, chỉ mặc định, policy riêng
  không có luật khóa cùng mặc định có luật, mặc định nghiêm hơn, mặc định lỏng hơn, không có mặc định), số lần và số
  phút hiệu lực đúng như FR-004; tám luật mật khẩu của 035 cho cùng kết quả như trước 038.
- **SC-010**: Một lần so sánh và áp dụng của Environment Sync mang đúng hai luật mới; 0 trạng thái khóa hay bộ đếm trong
  state và file xuất.
- **SC-011**: 0 ô luật khóa, thông báo khóa hay nút mở khóa hiện ở cấu hình app trỏ vào Directus.
- **SC-012**: Hai ô luật, thông báo và nút không có vi phạm axe mức serious trở lên, ở chế độ sáng và tối.
- **SC-013**: Khởi tạo trên Postgres và SQLite thêm các cột mới và chạy lại không lỗi; khởi động trên Postgres, MySQL và
  SQLite của CI không báo thiếu migration; Directus trên cùng DB chạy như trước. Các vendor khác không đo ở 038
  (`nightly.yml` chỉ chạy tay).
