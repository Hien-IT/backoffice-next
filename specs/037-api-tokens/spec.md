# Feature Specification: Nhiều API token có tên và hạn dùng cho mỗi user

**Feature Branch**: `037-api-tokens` (làm trên `main` như 012–036, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=037-api-tokens`)
**Created**: 2026-12-05
**Status**: Implemented (xong 2026-12-05: lượt 1 API 444630ce + b1b65549, lượt 2 web 60946985 + 8c60c6ec; CI
47503098397 và 47514462246 xanh; `benchmark-items` 47514545139: token có tên chậm hơn static token khoảng 4 %, hai dòng
PATCH cao hơn Directus quá 10 % về CPU, chủ dự án "Đóng 037, PATCH để riêng"; spec và clarify 2026-12-05, 5 câu: token có tên không quản lý token (403), admin tạo được token cho
user khác, cho phép "không hết hạn" với mặc định 90 ngày, không ghi activity, không đòi mật khẩu và mọi provider tạo
được; plan 2026-12-05; clarify lần 2 sau plan, 3 câu: tối đa 20 token, "lần dùng cuối" tới một phút, token hết hạn giữ
tới khi xóa. D-221..D-221.3, recipe Q-55, bảng chuỗi và mười bốn điểm của plan.md chủ dự án duyệt 2026-12-05 ("Duyệt,
chạy tasks"); tasks (61 task, hai lượt) và analyze 2026-12-05, 15 phát hiện đã sửa. Lượt 1 (API) implement 2026-12-05
(commit 444630ce, push cùng stack tới 6a1c9e51; CI 47498066348 đỏ ở normalizer GraphQL và mốc giờ MySQL, sửa ở b1b65549, CI 47503098397 xanh); lượt 2 (web) implement 2026-12-05, thêm D-221.4
khi chủ dự án xem giao diện (ẩn field Token tĩnh khi API là Backoffice). E2E ba cấu hình chỉ chạy ở CI, xanh ở
47508811002 và 47514462246.)
**Input**: User description: "Feature 037: nhiều API token có tên và hạn dùng cho mỗi user. Bối cảnh: Directus 11.17.4
cho mỗi user đúng một static token (directus_users.token, lưu nguyên văn trong DB, không tên, không hạn, đổi là mất
token cũ); script, CI và Environment Sync (032, cần static token của admin) phải dùng chung một token không hết hạn. Đây
là tính năng chỉ của Backoffice (như 029, 034, 035, 036). Mục tiêu: 1. User mở trang của mình thấy card "API Tokens" sau
card Sessions [...]. 2. User tạo token: nhập tên, chọn hạn [...]; giá trị token hiện đúng một lần [...]. 3. User đổi tên
và xóa token của mình [...]. 4. Token dùng như static token của Directus [...]. 5. Admin mở trang của user khác thấy
cùng card, tạo và xóa token của user đó [...]. 6. Giá trị token không lưu trong DB (chỉ lưu hash) [...]. 7. Xóa user thì
token của user đó mất. 8. Token có tên của admin dùng được làm token nguồn của Environment Sync (032). 9. Static token
của Directus [...] giữ nguyên. 10. Khi API là Directus [...] card không hiện. [...] Khác biệt với Directus ghi từ D-221
[...]. Ngoài phạm vi: phạm vi quyền riêng cho từng token (scope, chỉ đọc, theo collection), giới hạn IP cho từng token,
xoay vòng token tự động, token không gắn user (service account), thông báo trước khi token hết hạn, bỏ static token của
Directus, màn tương ứng trên Directus app." (bản đầy đủ: khối `/speckit.specify` trong `docs/speckit/037-api-tokens.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution: bảng `backoffice_tokens` mới đi qua migration riêng của Backoffice (Nguyên tắc II từ 3.2.0:
  chỉ bảng `backoffice_*`, chỉ `up`, mọi vendor, chạy lại được; như `backoffice_passkeys` của 029). Khác biệt API và
  giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt).
- Không dependency mới, không biến môi trường mới.
- Chủ dự án chọn làm feature này 2026-12-05. Nội dung của spec soạn từ đề xuất 2026-12-04 của Claude; các lựa chọn
  được chốt ở clarify và duyệt sau plan (mục Clarifications).
- Khác biệt D-221, D-221.1, D-221.2, D-221.3: chủ dự án kiêm tech lead duyệt 2026-12-05 sau `/speckit.plan`.
- D-221.4 (đổi 2026-12-05 khi xem giao diện ở lượt 2): chủ dự án yêu cầu "ẩn ui phần static Token cũ ở backoffice luôn";
  FR-034 và kịch bản 3 của US4 sửa theo.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - User tạo token có tên và dùng nó gọi API (Priority: P1) 🎯 MVP

Một user cần cho script sao lưu hằng đêm gọi API. Hôm nay user chỉ có một static token cho mọi việc, không hết hạn; lộ
token thì phải đổi ở mọi nơi đang dùng. Với 037, user mở trang của chính mình, ở card "API Tokens" bấm tạo, nhập tên
("Sao lưu hằng đêm") và chọn hạn dùng. App hiện giá trị token đúng một lần kèm nút chép. Script gửi token đó như static
token và chạy với đúng quyền của user.

**Why this priority**: đây là giá trị của tính năng: mỗi nơi dùng một token riêng, có hạn, bỏ được riêng lẻ.

**Independent Test**: user tạo một token hạn 30 ngày, chép giá trị, gọi "thông tin của tôi" bằng token đó và nhận đúng
user của mình; đóng hộp thoại rồi không tìm lại được giá trị ở đâu trong app.

**Acceptance Scenarios**:

1. **Given** user ở trang của mình, **When** bấm tạo token, nhập tên và giữ hạn mặc định, **Then** app hiện giá trị
   token trong hộp thoại có nút chép và câu cảnh báo "giá trị này chỉ hiện một lần".
2. **Given** hộp thoại giá trị token đã đóng, **When** user tải lại trang hoặc đọc mọi câu trả lời của máy chủ, **Then**
   không ở đâu có giá trị token; danh sách chỉ có vài ký tự cuối.
3. **Given** một token còn hạn, **When** client gửi nó ở header `Authorization: Bearer` tới một endpoint REST, **Then**
   request chạy với đúng user, role, policies, quyền admin và quyền app của chủ token, như khi gửi static token của user
   đó.
4. **Given** một token còn hạn, **When** client gửi nó ở query `access_token`, **Then** kết quả như kịch bản 3.
5. **Given** một token còn hạn, **When** client gửi nó tới GraphQL (items và system), **Then** kết quả như kịch bản 3.
6. **Given** hộp thoại tạo đang mở, **When** user chọn hạn 7, 30, 90, 365 ngày, một ngày tự chọn hoặc "không hết hạn",
   **Then** token được tạo với đúng hạn đó; ngày tự chọn trong quá khứ bị từ chối.
7. **Given** tên để trống hoặc dài quá giới hạn, **When** user bấm tạo, **Then** app báo lỗi ở ô tên và không tạo gì.
8. **Given** user đã có số token tối đa, **When** tạo thêm, **Then** bị từ chối với lý do rõ; không token nào bị đổi.
9. **Given** user đăng nhập bằng LDAP hoặc SSO, **When** mở trang của mình, **Then** card hiện và tạo token được như
   user local.
10. **Given** user tạo hai token, **When** dùng từng token, **Then** cả hai cùng chạy; tạo token mới không làm token cũ
    hay static token mất hiệu lực.
11. **Given** user chỉ có quyền tối thiểu của app (không có quyền sửa `directus_users`), **When** tạo token cho mình,
    **Then** vẫn làm được.

---

### User Story 2 - User xem, đổi tên và xóa token của mình (Priority: P1)

User mở card "API Tokens" và thấy mỗi token một dòng: tên, vài ký tự cuối để nhận ra, ngày tạo, lần dùng cuối, hạn hết.
User đổi tên một token cho đúng nơi đang dùng, và xóa token của một script đã bỏ; từ lúc đó token ấy bị từ chối.

**Why this priority**: không có danh sách và nút xóa thì token có tên không hơn gì static token; "lần dùng cuối" cho
biết token nào còn được dùng.

**Independent Test**: user có hai token; xóa một token; lời gọi bằng token đã xóa nhận 401, lời gọi bằng token còn lại
vẫn chạy.

**Acceptance Scenarios**:

1. **Given** user có ba token, **When** mở trang của mình, **Then** card liệt kê đúng ba dòng, mỗi dòng có tên, vài ký
   tự cuối, ngày tạo, lần dùng cuối, hạn hết; token chưa dùng lần nào ghi "Chưa dùng", token không hết hạn ghi "Không
   hết hạn".
2. **Given** một token vừa được dùng để gọi API, **When** user tải lại danh sách, **Then** lần dùng cuối của dòng đó là
   thời điểm gần đây (độ chính xác theo Assumptions).
3. **Given** một token đã quá hạn, **When** danh sách hiện, **Then** dòng đó còn trong danh sách với nhãn "Đã hết hạn"
   tới khi user xóa.
4. **Given** user bấm đổi tên ở một dòng, **When** nhập tên mới và lưu, **Then** danh sách hiện tên mới; giá trị, hạn
   dùng và hiệu lực của token không đổi.
5. **Given** user bấm xóa ở một dòng và xác nhận, **When** xóa xong, **Then** dòng biến mất và lời gọi kế tiếp bằng
   token đó nhận 401 như token sai.
6. **Given** hộp thoại xác nhận xóa đang mở, **When** user hủy, **Then** không có gì thay đổi.
7. **Given** user chưa có token nào, **When** card hiện, **Then** có trạng thái rỗng kèm nút tạo.
8. **Given** danh sách chưa tải xong hoặc tải lỗi, **When** card hiện, **Then** có trạng thái đang tải hoặc thông báo
   lỗi, không hiện danh sách rỗng gây hiểu nhầm.
9. **Given** user chỉ dùng bàn phím hoặc trình đọc màn hình, **When** dùng card và bốn hộp thoại (tạo, giá trị, đổi
   tên, xóa),
   **Then** đọc được mọi dòng và nhãn, tới được mọi nút, focus trở về đúng chỗ khi hộp thoại đóng.

---

### User Story 3 - Admin quản lý token của user khác (Priority: P2)

Một tài khoản dùng cho tích hợp (user "ci-bot") do admin quản lý. Admin mở trang của user đó, thấy card "API Tokens" với
mọi token của user, tạo token mới cho user đó (giá trị hiện cho admin một lần) và xóa token cũ. Khi một nhân viên nghỉ
việc, admin xóa các token của người đó mà không phải đổi gì khác.

**Why this priority**: tài khoản dịch vụ thường không có người đăng nhập; không có đường của admin thì phải đăng nhập
thay tài khoản đó.

**Independent Test**: admin mở trang của user khác, tạo một token, dùng nó gọi "thông tin của tôi" và nhận đúng user
kia (không phải admin); xóa token, lời gọi kế tiếp nhận 401.

**Acceptance Scenarios**:

1. **Given** admin mở trang của user khác, **When** card hiện, **Then** liệt kê mọi token của user đó với cùng các cột
   như ở trang của chính user.
2. **Given** admin ở trang của user khác, **When** tạo token, **Then** giá trị hiện một lần cho admin; token chạy với
   quyền của user kia, không phải của admin.
3. **Given** admin ở trang của user khác, **When** xóa một token và xác nhận, **Then** token đó không còn dùng được.
4. **Given** admin ở trang của user khác, **When** nhìn một dòng, **Then** không có nút đổi tên (đổi tên chỉ dành cho
   chủ token).
5. **Given** người không phải admin nhưng có quyền đọc và sửa `directus_users`, **When** mở trang của user khác,
   **Then** không thấy card; yêu cầu đọc, tạo hay xóa token của user khác gửi thẳng lên máy chủ bị từ chối.
6. **Given** admin mở trang của chính mình, **When** dùng card, **Then** hành vi như US1 và US2 (có đổi tên).
7. **Given** user không tồn tại, **When** admin gọi đọc token của user đó, **Then** nhận câu trả lời "không có quyền
   hoặc không tồn tại" như các route user khác.

---

### User Story 4 - Token không lộ và không vượt quyền (Priority: P2)

Token là bí mật cho quyền của cả một user. Giá trị chỉ ra đúng một lần; token hết hạn, đã xóa hoặc của user không còn
hoạt động bị từ chối giống hệt token sai; một token có tên bị lộ không tự sinh thêm token khác.

**Why this priority**: không chặn MVP nhưng phải có trước khi phát hành: sai ở đây là lộ quyền truy cập.

**Independent Test**: tạo token rồi tìm giá trị của nó trong DB, log, activity, revisions và mọi câu trả lời sau lần
tạo: không có; gọi API bằng token hết hạn, token đã xóa, token của user bị khóa: cả ba nhận cùng 401.

**Acceptance Scenarios**:

1. **Given** một token vừa tạo, **When** đọc bảng lưu token trong DB, **Then** không cột nào chứa giá trị token; chỉ có
   dạng băm một chiều và vài ký tự cuối.
2. **Given** một token vừa tạo và vừa được dùng (header và query), **When** đọc log của máy chủ, activity và revisions,
   **Then** không ở đâu có giá trị token.
3. **Given** một token đã quá hạn, **When** dùng nó, **Then** nhận 401 với cùng nội dung như một token không tồn tại.
4. **Given** một token của user có trạng thái khác `active` (bị khóa, lưu trữ, nháp...), **When** dùng nó, **Then**
   nhận 401 như kịch bản 3; user được kích hoạt lại thì token chưa hết hạn dùng lại được.
5. **Given** người gọi xác thực bằng một token có tên, **When** gọi tạo, đổi tên hoặc xóa token (của mình hay của user
   khác), **Then** bị từ chối (403); đọc danh sách thì được. Người gọi bằng phiên đăng nhập hoặc static token quản lý
   token bình thường.
6. **Given** user A biết mã (id) một token của user B, **When** A gọi đổi tên hoặc xóa bằng mã đó trên token của mình,
   **Then** nhận cùng câu trả lời như với mã không tồn tại; token của B còn nguyên.
7. **Given** người chưa đăng nhập hoặc phiên xem chia sẻ (share), **When** gọi chức năng của 037, **Then** bị từ chối.
8. **Given** một user bị xóa, **When** xóa xong, **Then** mọi token của user đó mất và bị từ chối ở lần dùng kế tiếp.
9. **Given** user tạo hoặc xóa token, **When** admin xem activity của user đó, **Then** không có dòng mới nào do thao
   tác đó tạo ra (chốt clarify 2026-12-05 câu 4).
10. **Given** danh sách token của một user, **When** hai người gọi khác nhau (chủ token và admin) đọc liền nhau,
    **Then** mỗi người nhận câu trả lời của chính lần đọc đó (không lấy từ cache dùng chung).
11. **Given** request gửi token ở cả header lẫn query, **When** máy chủ xử lý, **Then** bị từ chối như với static token
    (luật có sẵn, không đổi).

---

### User Story 5 - Chạy song song với Directus 11.17.4 và với Environment Sync (Priority: P2)

Backoffice và Directus dùng chung DB. Static token của Directus phải chạy y như trước ở cả hai app; token có tên chỉ
Backoffice hiểu; bảng mới không làm Directus lỗi. Token có tên của một admin dùng được làm token nguồn khi một Backoffice
khác kéo cấu hình (032), nên admin không còn phải để một static token không hết hạn cho việc đó.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V) và là lý do thứ hai của tính năng (032).

**Independent Test**: bộ đối chiếu của 037 ở profile parity; E2E ở ba cấu hình; một lần so sánh của Environment Sync
dùng token có tên của admin ở nguồn.

**Acceptance Scenarios**:

1. **Given** yêu cầu của 037 gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy" (D-221).
2. **Given** một token có tên còn hạn, **When** gửi tới Backoffice và tới Directus trên cùng DB, **Then** Backoffice
   nhận (200), Directus trả 401 như token sai (D-221.1).
3. **Given** một user có static token của Directus, **When** dùng nó ở cả hai app trước và sau khi cài 037, **Then**
   kết quả như nhau và như trước. (D-221.4: khi API là Backoffice app Backoffice không hiện field Token ở trang user;
   khi API là Directus field vẫn hiện như trước.)
4. **Given** DB chưa có bảng token, **When** Backoffice khởi tạo hoặc nâng cấp, **Then** bảng được tạo; chạy lại không
   lỗi; Directus trên cùng DB khởi động và chạy như trước.
5. **Given** admin ở môi trường nguồn có một token có tên, **When** môi trường đích kết nối bằng URL và token đó,
   **Then** so sánh và áp dụng chạy như với static token.
6. **Given** một lần đồng bộ hoặc xuất môi trường (032), **When** đọc state, **Then** không có token nào (không tên,
   không băm) trong đó.
7. **Given** app Backoffice trỏ vào API Directus, **When** mở trang user, **Then** card "API Tokens" không hiện và không
   báo lỗi.
8. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 037, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt.

---

### Edge Cases

- Static token của một user trùng dạng với token có tên (ai đó tự đặt static token bắt đầu bằng cùng tiền tố): static
  token được tra trước như ở Directus, nên nó vẫn là static token của user đó; không ảnh hưởng token có tên nào.
- Token được dùng đúng lúc đang bị xóa hoặc vừa quá hạn: request đã qua bước xác thực thì chạy xong; request kế tiếp bị
  từ chối.
- Hai request tạo token cùng lúc khi user còn đúng một chỗ trống: có thể vượt số tối đa một token (plan R6: đếm rồi
  ghi, không khóa; duyệt 2026-12-05).
- Đổi mật khẩu, đặt mật khẩu tạm (034), mật khẩu hết hạn (035), thu hồi phiên (036): token có tên không bị xóa và vẫn
  dùng được, như static token của Directus. Muốn cắt thì xóa token hoặc khóa user.
- User có `enforce_tfa` hoặc đăng nhập bằng passkey: token có tên không qua bước TFA, như static token.
- Policy có giới hạn IP: áp dụng cho request bằng token có tên như cho static token (theo user, không theo token).
- Token có tên dùng được ở mọi nơi static token dùng được, gồm cả việc sửa chính user đó trong phạm vi quyền của user
  (ví dụ đặt static token hoặc đổi mật khẩu của mình nếu policy cho). Luật "token có tên không quản lý token có tên"
  (US4 kịch bản 5) vì thế chỉ chặn một đường, không biến token thành token hạn chế quyền; phạm vi quyền riêng cho token
  nằm ngoài 037. Quyền tối thiểu của app không có quyền sửa `directus_users` (đọc
  `libs/system-data/src/app-access-permissions/app-access-permissions.yaml` 2026-12-05), nên đường này chỉ mở khi một
  policy cho user sửa field `token` hoặc `password` của chính mình.
- User bị xóa ở Directus (cùng DB): dòng token của user đó còn lại trong bảng (Directus không biết bảng này) nhưng không
  xác thực được vì không còn user; danh sách của admin không tới được user đã xóa.
- Ngày tự chọn: token hết hạn vào cuối ngày đã chọn theo giờ của trình duyệt người tạo (đề xuất).
- Token đã hết hạn không tự bị xóa; nó còn tính vào số tối đa tới khi user hoặc admin xóa (chốt clarify 2026-12-05
  lần 2 câu 3).
- Hai token cùng tên của một user: được phép; vài ký tự cuối và ngày tạo phân biệt chúng (đề xuất).
- Admin tạo token cho một user đang bị khóa: tạo được, token chỉ dùng được khi user `active`.
- Người gọi bằng token có tên đọc danh sách phiên hoặc thu hồi phiên (036): chạy như static token (036 đã cho mọi loại
  token của user).
- Cờ "phải đổi mật khẩu" (034): user đang bị giữ ở trang đổi mật khẩu không tới được trang user nên không dùng card;
  token có tên vẫn gọi API được (API không chặn, như 034).
- Giới hạn số lần thử: token sai không có bộ đếm riêng, như static token của Directus (chỉ có rate limiter chung nếu
  bật); 256 bit ngẫu nhiên không dò được bằng cách thử.
- Nâng cấp cuốn chiếu: trong lúc còn replica chưa có 037, replica đó trả 401 cho token có tên và 404 cho route mới
  [Inference]; hết khi mọi replica đã lên bản mới.
- Snapshot schema (`/schema/snapshot`, CLI `schema snapshot`) không chứa bảng token, như các bảng `backoffice_*` khác
  [Inference, lượt 1 kiểm bằng test có sẵn của snapshot].
- WebSocket và GraphQL subscription: Backoffice không có transport (D-17), 037 không thêm gì.
- Flow và extension: 037 không phát sự kiện mới; hook `authenticate` của extension vẫn chạy trước và thắng như hiện nay.

## Requirements *(mandatory)*

### Functional Requirements

**Tạo token**

- **FR-001**: Trang user của một user có sẵn PHẢI có card "API Tokens" đặt sau card Sessions, khi người xem là chính
  user đó hoặc là admin.
- **FR-002**: User PHẢI tạo được token cho mình bằng cách nhập tên và chọn hạn dùng: 7, 30, 90, 365 ngày, một ngày tự
  chọn trong tương lai (không có trần), hoặc không hết hạn; lựa chọn mặc định là 90 ngày (chốt clarify 2026-12-05 câu
  3).
- **FR-003**: Tên PHẢI có, tối đa 255 ký tự; tên không cần duy nhất.
- **FR-004**: Giá trị token PHẢI do máy chủ sinh ngẫu nhiên, đủ dài để không đoán được, và có một tiền tố cố định để
  nhận ra đó là token của Backoffice.
- **FR-005**: Giá trị token PHẢI được trả đúng một lần, trong câu trả lời của lần tạo; app PHẢI hiện nó trong hộp thoại
  có nút chép và câu cảnh báo, và KHÔNG giữ nó sau khi hộp thoại đóng.
- **FR-006**: Mỗi user có tối đa 20 token (chốt clarify 2026-12-05 lần 2 câu 1); vượt thì lần tạo bị từ chối với lý do rõ.
- **FR-007**: User của mọi provider (local, LDAP, SSO) PHẢI tạo được token; tạo token KHÔNG đòi nhập lại mật khẩu (chốt
  clarify 2026-12-05 câu 5).
- **FR-008**: User PHẢI tạo, đổi tên, xóa được token của mình mà không cần quyền sửa `directus_users`.

**Danh sách, đổi tên, xóa**

- **FR-009**: Danh sách PHẢI gồm mọi token của user đó và chỉ của user đó, mỗi dòng có: mã (id), tên, vài ký tự cuối
  của giá trị, ngày tạo, lần dùng cuối (rỗng = chưa dùng), hạn hết (rỗng = không hết hạn). Token đã hết hạn còn trong
  danh sách với nhãn "Đã hết hạn".
- **FR-010**: User PHẢI đổi được tên token của mình; đổi tên KHÔNG đổi giá trị, hạn dùng hay hiệu lực.
- **FR-011**: User PHẢI xóa được token của mình sau một bước xác nhận; token đã xóa bị từ chối từ request kế tiếp.
- **FR-012**: Hạn dùng và giá trị của một token KHÔNG sửa được sau khi tạo; muốn đổi thì tạo token mới.
- **FR-013**: Card PHẢI có trạng thái đang tải, rỗng và lỗi.

**Dùng token**

- **FR-014**: Token có tên còn hạn của user `active` PHẢI được nhận ở mọi nơi static token của Directus được nhận:
  header `Authorization: Bearer` và query `access_token`, trên REST và GraphQL; request chạy với user, role, cây role,
  quyền admin và quyền app của chủ token, y như static token của user đó.
- **FR-015**: Token hết hạn, token đã xóa, token của user không `active` và token của user không còn tồn tại PHẢI nhận
  401 với cùng nội dung như một token không tồn tại. Cách tra token KHÔNG được để thời gian trả lời cho biết giá trị
  token đúng tới đâu (plan R2: tra theo dạng băm).
- **FR-016**: Static token của Directus và token dạng JWT (phiên, access token) PHẢI được xử lý đúng như trước 037, theo
  đúng thứ tự cũ; 037 KHÔNG thêm lượt đọc DB nào vào đường của hai loại đó khi chúng hợp lệ.
- **FR-017**: Hệ thống PHẢI ghi lần dùng cuối của token; để không ghi DB ở mỗi request, giá trị được cập nhật nhiều
  nhất một lần mỗi phút cho mỗi token (chốt clarify 2026-12-05 lần 2 câu 2; plan R5: ngưỡng tính trên giá trị trong
  DB, không state trong process), và lỗi khi ghi KHÔNG làm request thất bại.
- **FR-018**: Token có tên KHÔNG có phạm vi quyền riêng, giới hạn IP riêng hay xoay vòng tự động (Ngoài phạm vi).

**Admin và user khác**

- **FR-019**: Admin PHẢI xem được danh sách token của bất kỳ user nào, tạo token cho user đó (giá trị hiện cho admin
  một lần; chốt clarify 2026-12-05 câu 2) và xóa token của user đó sau một bước xác nhận. Admin KHÔNG đổi tên token của user khác.
- **FR-020**: Người không phải admin KHÔNG xem, tạo, đổi tên hay xóa được token của user khác, kể cả khi policy cho đọc
  và sửa `directus_users`; app không hiện card cho họ ở trang của user khác.
- **FR-021**: Khi admin dùng card ở trang của chính mình, luật của "token của mình" PHẢI áp dụng.

**An toàn**

- **FR-022**: Giá trị token KHÔNG được lưu trong DB; chỉ lưu dạng băm một chiều và vài ký tự cuối.
- **FR-023**: Giá trị token và dạng băm của nó KHÔNG BAO GIỜ có trong câu trả lời nào ngoài lần tạo (chỉ giá trị, một
  lần), trong log, activity, revisions, cache câu trả lời dùng chung hay state của Environment Sync.
- **FR-024**: Người gọi xác thực bằng token có tên KHÔNG tạo, đổi tên hay xóa được token có tên (403); đọc danh sách
  thì được (chốt clarify 2026-12-05 câu 1). Luật này áp dụng cho cả route "của mình" lẫn route của admin với user khác.
  Một static token của Directus trùng tiền tố với token có tên vẫn là static token và quản lý token được (plan R4).
- **FR-025**: Đổi tên hoặc xóa bằng mã không tồn tại hoặc mã của token thuộc user khác PHẢI nhận cùng một câu trả lời,
  không làm lộ mã đó có thật hay không (403 `FORBIDDEN`, plan R6).
- **FR-026**: Mọi chức năng của 037 PHẢI từ chối người chưa đăng nhập và phiên share.
- **FR-027**: Câu trả lời của 037 KHÔNG được lấy từ hay ghi vào cache câu trả lời dùng chung.
- **FR-028**: Xóa một hay nhiều user ở Backoffice PHẢI xóa token của các user đó.
- **FR-029**: Tạo, đổi tên và xóa token KHÔNG ghi dòng nào vào activity, kể cả khi admin làm cho user khác
  (chốt clarify 2026-12-05 câu 4); máy chủ ghi một dòng log
  không kèm giá trị token.
- **FR-030**: Card và bốn hộp thoại PHẢI dùng được hoàn toàn bằng bàn phím, có nhãn và tên truy cập cho từng nút, trả
  focus về đúng chỗ, không vi phạm a11y mức serious trở lên ở chế độ sáng và tối; chuỗi có ở en-US và vi-VN.

**Song song với Directus, Environment Sync và kiểm thử**

- **FR-031**: Chức năng của 037 PHẢI nằm dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm thấy". Mọi
  endpoint khác PHẢI trả như Directus, trừ các điểm trong bảng khác biệt. `/server/specs/oas`, introspection và SDL của
  GraphQL KHÔNG đổi vì 037.
- **FR-032**: App PHẢI nhận biết máy chủ có chức năng của 037 hay không; khi không có (API là Directus) card KHÔNG hiện
  và không báo lỗi.
- **FR-033**: Bảng token PHẢI được tạo bằng migration riêng của Backoffice (chỉ `up`, mọi vendor, chạy lại được), là
  system collection ẩn ở Backoffice (không đọc ghi được qua `/items`, không có trong GraphQL) và là bảng Directus không
  quản lý; Directus trên cùng DB PHẢI chạy như trước. Version của migration theo ngày viết (`20261205B` nếu viết
  2026-12-05; plan R1).
- **FR-034**: Static token của Directus PHẢI chạy như trước ở cả hai app (API không đổi, giá trị giữ trong DB). (Đổi
  2026-12-05, D-221.4.) App Backoffice KHÔNG hiện field Token (interface `system-token`) ở trang user (của mình, của
  người khác, user mới) khi API là Backoffice, nhận biết bằng một lần đọc `GET /backoffice/users/me/tokens` cho cả
  phiên của app; khi API là Directus (404) hoặc lần đọc lỗi, field hiện như trước. Directus app không đổi. Nhãn ô token
  nguồn của Environment Sync đổi từ "Static admin token of the source" thành "Admin token of the source" (vi-VN "Token
  admin của nguồn").
- **FR-035**: Token có tên của một admin PHẢI dùng được làm token nguồn của Environment Sync (032); state của
  Environment Sync KHÔNG BAO GIỜ chứa dữ liệu của bảng token.
- **FR-036**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-037**: Bộ đối chiếu PHẢI có suite cho 037: Directus trả "không tìm thấy" ở chức năng mới; token có tên gọi
  "thông tin của tôi" ở Backoffice 200 (REST và GraphQL), ở Directus 401; static token của Directus chạy như cũ ở hai
  app; token hết hạn, đã xóa, của user bị khóa nhận 401; giá trị token không có trong câu trả lời sau lần tạo và không
  có nguyên văn trong DB; không dòng activity mới; token có tên gọi tạo/đổi tên/xóa token nhận 403. Dump của profile
  `bootstrap` PHẢI có bảng mới.
- **FR-038**: E2E PHẢI có spec cho 037 ở ba cấu hình: `proxy-api` (tạo, thấy giá trị một lần, gọi API bằng token, xóa,
  gọi lại nhận 401), `proxy-directus` (card ẩn), `cors` (theo plan).
- **FR-039**: Trang hướng dẫn Users của tài liệu trong app (033) PHẢI có mục mới về API token ở tiếng Việt và tiếng
  Anh; trang hướng dẫn Environment Sync PHẢI nhắc token có tên dùng được làm token nguồn; phần API reference PHẢI có các
  chức năng mới kèm ai được gọi.
- **FR-040**: Đường xác thực của static token của Directus KHÔNG được chậm đi quá 10% so với trước 037 (đo bằng
  `benchmark-items`, vốn xác thực bằng static token; plan R11); đường của token có tên có một dòng đo riêng, chỉ ở Backoffice.

### Key Entities

- **API token** (bảng mới `backoffice_tokens`, tên là đề xuất): một token có tên của một user; có mã, user sở hữu, tên,
  dạng băm của giá trị, vài ký tự cuối của giá trị, hạn hết (có thể rỗng), ngày tạo, lần dùng cuối (có thể rỗng).
  Không có giá trị nguyên văn.
- **User** (`directus_users`, có sẵn): chủ của các token; không đổi cấu trúc. Cột `token` (static token của Directus)
  giữ nguyên.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-05, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, plan PHẢI có test xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Directus xác thực token không phải JWT thế nào | Tra `directus_users.token = <token>` với `status = 'active'`; không thấy thì lỗi `InvalidCredentials` (401). Bản port của Backoffice giống bản gốc từng dòng (so bằng `diff` 2026-12-05) | `apps/api/src/utils/get-accountability-for-token.ts:44`–`:56`, `directus/api/src/utils/get-accountability-for-token.ts` |
| 2 | Token là JWT của Directus | Kiểm chữ ký trước, không tra `directus_users.token` | `get-accountability-for-token.ts:25`–`:43` |
| 3 | Token được đọc từ đâu | Query `access_token`, header `Authorization: Bearer`, cookie phiên; header và query cùng lúc → 400 | `apps/api/src/middleware/extract-token.ts:20`–`:51` |
| 4 | Nơi gọi hàm xác thực | Một chỗ: middleware `authenticate`, sau hook `authenticate` của extension; REST và GraphQL đi chung [Inference: không đường nào khác đọc static token] | `apps/api/src/middleware/authenticate.ts:32`–`:51`; grep `getAccountabilityForToken` trong `apps/api/src` 2026-12-05 |
| 5 | Static token lưu thế nào | Nguyên văn trong `directus_users.token`; field có `special: conceal`, interface `system-token` | `libs/system-data/src/fields/users.yaml:209`–`:213` |
| 6 | Log có lộ token không | Log HTTP che `req.headers.authorization`, `req.headers.cookie`, `req.query.access_token` và che `access_token` trong URL | `apps/api/src/logger/index.ts:101`, `apps/api/src/logger/redact-query.ts:8` |
| 7 | Cache câu trả lời dùng chung | Khóa có `user`, không có cách xác thực [Inference: request bằng token có tên dùng chung khóa với phiên và static token của user đó; plan kiểm] | `apps/api/src/utils/get-cache-key.ts:51` |
| 8 | Mẫu chức năng "của mình" và "của user khác, chỉ admin" dưới `/backoffice/` | Controller phiên của 036: `me` nhận mọi loại token của user; `:pk` chỉ `admin`; id sai dạng hay user lạ → 403; `res.locals.cache = false` | `apps/api/src/controllers/backoffice-sessions.controller.ts:22`–`:48` |
| 9 | Mẫu bảng theo user không khóa ngoại | `backoffice_passkeys`: system collection ẩn, không vào GraphQL, dòng xóa cùng user ở `UsersService` | `apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts`, `libs/system-data/src/collections/collections.yaml:139`, `apps/api/src/services/graphql/schema/index.ts:54`, `apps/api/src/services/users.service.ts:342`–`:345` |
| 10 | Environment Sync gửi token nguồn | `Authorization: Bearer <token>` tới nguồn [Inference: nguồn là Backoffice nên token có tên chạy được mà không sửa gì; plan kiểm bằng test] | `apps/api/src/sync/source.ts:40` |
| 11 | Chỗ đặt card | Card Passkeys rồi card Sessions nằm ngoài card form của trang user | `apps/web/src/modules/users/routes/UserItemRoute.vue:478`, `:486` |
| 12 | Nhận biết API là Directus | Lần đọc danh sách đầu tiên cũng là probe; 404 = card ẩn (036) | `apps/web/src/composables/use-sessions.ts:39`–`:58` |
| 13 | Migration riêng trong ngày | `20261205A` đã dùng ở 036; migration viết cùng ngày lấy chữ kế tiếp | `apps/api/src/database/backoffice-migrations/` |
| 14 | Bộ đối chiếu đọc mã D | Bảng "Khác biệt so với Directus" (cột `Mã` đầu, `Gỡ ở` cuối) | `tests/parity/src/spec-differences.ts` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm một bảng
`backoffice_*` mà Directus không đọc. Chỗ duy nhất của code port bị sửa ở API là nhánh "token không phải JWT" của hàm
xác thực, ngay trước lệnh ném lỗi, nên static token hợp lệ không đi qua code mới.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–036). Cả
năm mã chủ dự án duyệt 2026-12-05 (D-221.4 khi xem giao diện ở lượt 2).

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-221 | Chức năng của 037 dưới `/backoffice/`: đọc, tạo, đổi tên, xóa token có tên của mình; admin đọc, tạo, xóa token của user khác | 404 | Có: danh sách không kèm giá trị hay băm (cũng là cách app nhận biết API là Backoffice); lần tạo trả giá trị một lần; không vào cache dùng chung | Đề xuất 2026-12-04, chủ dự án chọn làm 2026-12-05 | khác (`doc`, duyệt 2026-12-05) | — |
| D-221.1 | Token có tên gửi làm access token (header Bearer, query `access_token`; REST, GraphQL) | 401 `INVALID_CREDENTIALS` (Directus chỉ biết `directus_users.token`) | Nhận: request chạy với quyền của chủ token; hết hạn, đã xóa, user không `active` → 401 như token sai | Cùng D-221 | khác (`doc`, duyệt 2026-12-05) | — |
| D-221.2 | Giao diện: card API Tokens trên trang user | Không có | Card sau card Sessions, chỉ khi API là Backoffice và người xem là chính user hoặc admin; khi API là Directus app gửi một yêu cầu nhận biết và nhận 404 | Cùng D-221 | khác (`doc`, duyệt 2026-12-05) | — |
| D-221.3 | Bảng `backoffice_tokens` trong DB dùng chung | Bảng không quản lý (không có trong `directus_collections`) | System collection ẩn: 403 trên `/items`, không có trong GraphQL, không có trong danh sách Data Model | Nguyên tắc II (3.2.0), như D-207.1 của 029 | khác (`doc`, duyệt 2026-12-05) | — |
| D-221.4 | Field Token (static token, interface `system-token`) ở trang user | Hiện (đặt, tạo lại, xóa static token) | Không hiện khi API là Backoffice (card API Tokens thay), cả trong popup user (ví dụ Users in Role) và Batch Edit (bổ sung 2026-12-16); giá trị giữ trong DB và vẫn đăng nhập được ở hai app; muốn đặt hay xóa static token phải dùng Directus app hoặc API; khi API là Directus field vẫn hiện; user có quyền sửa `directus_users` nhưng không phải admin mất cách đặt token cho user khác ở app Backoffice | Yêu cầu chủ dự án 2026-12-05 ("ẩn ui phần static Token cũ ở backoffice luôn"), như D-219 | khác (`doc`, duyệt 2026-12-05) | — |

**Cần xác nhận** (design owner, Nguyên tắc XII):

- Card API Tokens ghép từ component có sẵn theo card Sessions của 036 (recipe Q-54: card ngoài form, bảng, chip nhãn,
  hộp thoại xác nhận, nút ở đầu card). Plan phải đọc `design-system/` trước; phần chưa có mẫu (hộp thoại hiện giá trị
  bí mật một lần kèm nút chép, lựa chọn hạn dùng có "ngày tự chọn") ghi thành recipe Q-55 ở `contracts/web.md`, design
  owner duyệt 2026-12-05.
- Tên chuỗi (bảng đầy đủ ở `contracts/web.md`, duyệt 2026-12-05): "API Tokens" / "API token", "Create Token" / "Tạo token", "Expires" / "Hết hạn", "No expiry" /
  "Không hết hạn", "Never used" / "Chưa dùng", "Expired" / "Đã hết hạn", "Copy this token now. You will not be able to
  see it again." / "Hãy chép token này ngay. Bạn sẽ không xem lại được."

## Clarifications

Đã chốt trước khi viết spec:

- Chủ dự án 2026-12-05: làm feature này. Phạm vi và các lựa chọn còn là đề xuất; chúng được chốt ở `/speckit.clarify`
  và ở lần duyệt sau `/speckit.plan`.

### Session 2026-12-05 (chủ dự án, `/speckit.clarify`)

- Q: Một request xác thực bằng token có tên có được tạo, đổi tên, xóa token có tên không? → A: Không, 403; đọc danh
  sách thì được. Chỉ phiên đăng nhập và static token quản lý token (FR-024).
- Q: Admin có được tạo token có tên cho user khác không, hay chỉ xem và xóa? → A: Được tạo; giá trị hiện cho admin
  một lần (FR-019).
- Q: Token có bắt buộc có hạn dùng không, hay cho chọn "không hết hạn"? → A: Cho phép "không hết hạn"; hộp thoại chọn
  sẵn 90 ngày; ngày tự chọn không có trần (FR-002).
- Q: Tạo và xóa token có tên có ghi một dòng vào Activity không? → A: Không ghi, kể cả khi admin làm cho user khác;
  chỉ một dòng log của máy chủ không kèm giá trị token (FR-029).
- Q: Tạo token có đòi nhập lại mật khẩu không, và user LDAP/SSO có tạo được không? → A: Không đòi mật khẩu; user của
  mọi provider tạo được (FR-007).

Không hỏi ở phiên này (hết 5 câu); ba điểm đầu được hỏi và chốt ở lần 2 bên dưới:

- Số token tối đa mỗi user: 20, tính cả token đã hết hạn (FR-006).
- "Lần dùng cuối" ghi nhiều nhất một lần mỗi phút cho mỗi token (FR-017).
- Token hết hạn không tự bị xóa (Edge Cases).
- Duyệt 2026-12-05 sau `/speckit.plan`: ngày tự chọn hết hạn vào cuối ngày theo giờ của trình duyệt người tạo; tên không
  cần duy nhất (Edge Cases).

### Session 2026-12-05, lần 2 (chủ dự án, `/speckit.clarify` chạy lại sau plan)

- Q: Mỗi user được có tối đa bao nhiêu token có tên? → A: 20 (FR-006).
- Q: "Lần dùng cuối" của token cần chính xác tới đâu? → A: Tới một phút: ghi nhiều nhất một lần mỗi 60 giây cho mỗi
  token (FR-017).
- Q: Token đã hết hạn thì xử lý thế nào? → A: Giữ trong danh sách với nhãn "Đã hết hạn" tới khi user hoặc admin xóa;
  tính vào giới hạn 20; không dọn tự động (FR-006, FR-009).

Sau lần 2, hai mặc định còn lại (duyệt 2026-12-05 cùng plan): tên không cần duy nhất; ngày tự chọn hết hạn cuối ngày theo giờ trình
duyệt.

### Sửa câu chữ khi `/speckit.plan` (2026-12-05, research R1, R2, R4, R5, R6, R11)

- **FR-025, US3 kịch bản 7, US4 kịch bản 6** (R6): "cùng một câu trả lời" là 403 `FORBIDDEN`, như passkey của 029 và
  phiên của 036.
- **FR-009, Assumptions** (R2): "vài ký tự cuối" là 4 ký tự.
- **FR-033** (R1): version của migration theo ngày viết.
- **FR-024** (R4): người gọi là token có tên khi giá trị gửi lên có trong bảng token; không thêm dấu vào accountability.
- **FR-017** (R5): ngưỡng một phút tính trên giá trị đọc từ DB.
- **Edge Cases** (R6): hai lần tạo đồng thời có thể vượt giới hạn một token.
- **Bảng khác biệt** (R11): bốn mã loại `doc`.
- **Edge Cases, quyền tối thiểu của app**: đã đọc `app-access-permissions.yaml`, thay cho ghi chú [Unverified] của bản
  đầu.

Mười bốn điểm ở mục "Điểm chủ dự án duyệt" của [plan.md](./plan.md) (ba điểm đã chốt ở clarify lần 2); recipe Q-55 và bảng chuỗi ở
[contracts/web.md](./contracts/web.md).

### Duyệt 2026-12-05 (chủ dự án kiêm tech lead và design owner, sau `/speckit.plan` và clarify lần 2)

"Duyệt, chạy tasks":

- D-221, D-221.1, D-221.2, D-221.3 (loại `doc`).
- D-221.4 (loại `doc`), thêm khi xem giao diện ở lượt 2: "ẩn ui phần static Token cũ ở backoffice luôn".
- Recipe Q-55 và bảng chuỗi của `contracts/web.md`.
- Mười bốn điểm của plan.md, theo cột "Đề xuất của plan": dạng token `bo_` + 43 ký tự và lưu sha256; giữ thứ tự tra
  của Directus; không thêm dấu vào accountability; "lần dùng cuối" tới một phút; tối đa 20 token, tạo đồng thời có thể
  vượt một; mã lỗi 403/400/401; admin không đổi tên token của user khác; token hết hạn giữ tới khi xóa; tên không cần
  duy nhất, ngày tự chọn hết hạn cuối ngày; sáu giới hạn biết trước; đo bằng `benchmark-items`.

Không nằm trong lần duyệt (hai mục mở của `checklists/security.md`, giữ mặc định): CHK008 một câu khuyên dùng header
trong guide Users (đưa vào task docs của lượt 2); CHK030 cảnh báo token không hết hạn lâu không dùng (không làm ở 037).

### Sửa khi `/speckit.analyze` (2026-12-05, 15 phát hiện: 0 CRITICAL, 0 HIGH, 6 MEDIUM, 9 LOW)

Không mục nào đổi một quyết định đã duyệt; đều là sửa cho khớp giữa các tài liệu và thêm ca test còn thiếu.

- **I1** (MEDIUM): "bốn route ghi" ở plan điểm 4 và `contracts/tests.md` thành "năm" (`POST`, `PATCH`, `DELETE` của
  `me`; `POST`, `DELETE` của `:pk`), khớp `contracts/api.md`.
- **I2** (MEDIUM): "ba hộp thoại" ở US2 kịch bản 9, FR-030, SC-009, quickstart, tests thành "bốn" (tạo, giá trị, đổi
  tên, xóa), khớp `contracts/web.md`.
- **G1** (MEDIUM): FR-007 chưa có test → unit `findTokenUser` với user provider khác `default` và parity ca 18.
- **G2** (MEDIUM): FR-008 chưa có ca "user không có quyền sửa `directus_users` tự tạo token" → parity ca 6 nêu rõ.
- **G3** (MEDIUM): FR-029, US4 kịch bản 2 chưa có test cho nội dung dòng log → unit controller (T011, T018).
- **G4** (MEDIUM): FR-012 chưa có ca `PATCH` kèm `expires` hoặc `token` → 400 (T018).
- **G5..G7** (LOW): token còn lại và static token vẫn chạy sau khi xóa một token (US1 kịch bản 10); gửi token ở cả
  header lẫn query (US4 kịch bản 11, parity ca 19); admin tạo token cho user `suspended`, chủ token đọc danh sách
  ngay sau khi admin tạo (US4 kịch bản 10).
- **Q1, Q2** (LOW): `checklists/security.md` CHK008 đã có task (T056) nên đánh dấu xong; CHK030 ghi vào "Ngoài phạm vi".
- **I3..I5, S1** (LOW, chỉ ở tasks.md): T013 trỏ sai task (T029), T010 và T003 nói "nếu chưa có" cho file đã có, T056
  không thêm ảnh (mục "Phiên đăng nhập" không có ảnh), T036 và T037 nằm dưới tiêu đề "Tests".

### Handoff checklist (design-system `qa/handoff-checklist.md`, lượt 2, 2026-12-05)

- Theme: chỉ component có sẵn (`BoTable`, `BoDialog`, `BoButton`, `BoMenu`, `BoSelect`, `BoDatePicker`, `BoInput`,
  `BoChip`, `BoNotice`, `BoIcon`) và class của card Q-54; `web:lint` (không hex, không màu ngoài theme, không chữ
  "Directus") xanh; không cặp màu mới.
- Layout: card ngay sau Sessions, ngoài card form; bảng cuộn ngang trong khung riêng; browser test 20 token không làm
  card tràn cột.
- Components: đang tải, rỗng, lỗi tải với nút thử lại, nút "Create Token" tắt ở 20 token (`aria-describedby` vào dòng
  giới hạn), nút xác nhận `loading`; chip "Expired" là chữ; hộp thoại giá trị `persistent`.
- Dark mode và accessibility: browser test axe sáng và tối (card trang mình, trang admin, hộp thoại tạo, giá trị, xóa),
  E2E axe sáng và tối; đổi tên chỉ bằng bàn phím; Esc đóng; focus về nút đã mở, dòng đã mất thì về nút đầu card (prop
  `fallbackFocus`); lỗi ngày tự chọn gắn bằng `aria-describedby`; nút icon có `aria-label` nêu tên token.
- Đã xem bằng mắt ở preview local (API Backoffice trên SQLite, 1280 px): card, hộp thoại tạo, hộp thoại giá trị; field
  Token không còn trong form (D-221.4).
- Ảnh `docs:shots` `environment-sync-1` (vi, en) chụp lại 2026-12-05 sau khi đổi nhãn ô token, trên DB SQLite mới
  (đích và nguồn), token nguồn là một API token có tên của admin nguồn; chỉ nhãn và câu mô tả đổi, số dòng so sánh như
  ảnh cũ; `environment-sync-2` không đổi.
- E2E ba cấu hình (T055) chỉ chạy ở CI: `e2e-web` proxy-api 4/4, proxy-directus 3/3, cors 1/1 xanh ở CI 47508811002 và
  47514462246.
- Chưa kiểm: 768/1024 px với API thật.
- Câu hỏi mở: không còn.

## Assumptions

Mục ghi "chốt clarify" đã có câu trả lời của chủ dự án ở Clarifications; các mục còn lại là mặc định của spec (đề xuất
2026-12-04), duyệt 2026-12-05 sau `/speckit.plan` (mục "Duyệt 2026-12-05" ở Clarifications).

- Tạo token không đòi nhập lại mật khẩu: Directus cho đặt static token không cần mật khẩu; thêm passkey của 029 thì cần
  (chốt clarify 2026-12-05 câu 5). Hệ quả đã chấp nhận: ai dùng được một phiên đang mở thì tạo được token.
- Token có tên không tạo, đổi tên, xóa được token có tên; phiên đăng nhập và static token thì được (chốt clarify
  2026-12-05 câu 1).
- Admin tạo được token cho user khác, không chỉ xóa (chốt clarify 2026-12-05 câu 2).
- Tối đa 20 token mỗi user, tính cả token đã hết hạn (chốt clarify 2026-12-05 lần 2 câu 1, 3).
- Cho phép "không hết hạn"; mặc định của hộp thoại là 90 ngày (chốt clarify 2026-12-05 câu 3).
- Tạo, đổi tên, xóa token không ghi activity, như thu hồi phiên của 036; có một dòng log của máy chủ (chốt clarify
  2026-12-05 câu 4).
- "Lần dùng cuối" được ghi nhiều nhất một lần mỗi phút cho mỗi token (chốt clarify 2026-12-05 lần 2 câu 2).
- User LDAP/SSO tạo token được, như static token của Directus không phân biệt provider (chốt clarify 2026-12-05 câu 5).
- "Admin" trong spec là người có `admin_access`; không theo quyền trên `directus_users` (như 036).
- Token có tên có đủ quyền của user; không phạm vi riêng. Nó bỏ qua TFA và sống qua lần đổi mật khẩu, như static token.
- Token hết hạn còn trong danh sách tới khi xóa; không có việc dọn tự động (chốt clarify 2026-12-05 lần 2 câu 3).
- Mã (id) của token là mã không bí mật, dùng để đổi tên và xóa.
- "Vài ký tự cuối" là 4 ký tự cuối của giá trị (plan R2).
- Danh sách xếp theo ngày tạo, mới nhất trước; không phân trang (tối đa 20 dòng).
- Danh sách không tự làm mới theo thời gian; tải khi mở trang và sau mỗi thao tác.
- Không `down`: gỡ tay bằng xóa bảng và dòng migration trong `backoffice_migrations`.
- Không biện pháp chống giả mạo request riêng cho route ghi mới: như mọi route ghi dùng cookie phiên (như 034, 036).
- **Giới hạn biết trước** (duyệt 2026-12-05): (1) token có tên có mọi quyền của user, gồm cả sửa chính user đó nếu
  policy cho; (2) Directus app không có màn này và Directus không nhận token có tên; (3) token của user bị xóa ở
  Directus để lại dòng mồ côi trong bảng; (4) lần dùng cuối chính xác tới một phút; (5) tạo và xóa token không để lại
  dòng activity; (6) admin thấy giá trị token mình tạo cho user khác.
- Ngoài phạm vi: phạm vi quyền riêng cho từng token (scope, chỉ đọc, theo collection), giới hạn IP cho từng token, xoay
  vòng token tự động, token không gắn user (service account), thông báo trước khi token hết hạn, bỏ static token của
  Directus, màn tương ứng trên Directus app, dọn tự động token hết hạn, cảnh báo token không hết hạn lâu không dùng
  (checklist security CHK030).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: User tạo được một token và chép giá trị trong dưới 30 giây từ lúc mở trang của mình, bằng chuột và bằng
  bàn phím (kiểm tay theo quickstart).
- **SC-002**: 100% request bằng token có tên còn hạn của user `active` chạy với cùng quyền như static token của user
  đó, trên REST và GraphQL.
- **SC-003**: 100% token đã xóa, đã hết hạn hoặc của user không `active` bị từ chối ở request kế tiếp, với cùng câu trả
  lời như token không tồn tại.
- **SC-004**: 0 chỗ chứa giá trị token sau lần tạo: DB, câu trả lời, log, activity, revisions, state của Environment
  Sync.
- **SC-005**: 0 lần người không phải admin đọc, tạo, đổi tên hay xóa được token của user khác; 0 lần một token có tên
  tạo, đổi tên hay xóa được token.
- **SC-006**: 0 card API Tokens hiện ở cấu hình app trỏ vào Directus; 0 test đối chiếu, blackbox và E2E hiện có đổi kết
  quả ngoài các điểm D-221.x.
- **SC-007**: Static token của Directus cho cùng kết quả ở hai app trước và sau 037; đường xác thực của nó không chậm
  hơn quá 10%.
- **SC-008**: Một lần so sánh của Environment Sync chạy được với token có tên của admin ở nguồn.
- **SC-009**: Card và bốn hộp thoại không có vi phạm axe mức serious trở lên, ở chế độ sáng và tối.
- **SC-010**: Khởi tạo trên Postgres và SQLite tạo bảng mới và chạy lại không lỗi; khởi động trên Postgres, MySQL và
  SQLite của CI không báo thiếu migration; Directus trên cùng DB chạy như trước. Các vendor khác không đo ở 037
  (`nightly.yml` chỉ chạy tay).
- **SC-011**: Xóa một user ở Backoffice để lại 0 token của user đó.
