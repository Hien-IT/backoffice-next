# Feature Specification: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

**Feature Branch**: `034-temporary-password` (làm trên `main` như 012–033, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=034-temporary-password`)
**Created**: 2026-12-01
**Status**: Implemented 2026-12-01, hai lượt trên `main` (lượt 1 API 0d1b2262: migration `20261201A`,
`GET`/`POST /backoffice/users/me/password`, parity `auth/temporary-password` 15 ca; lượt 2 web: store, guard,
`/change-password`, toggle sau Password, E2E ba cấu hình, hướng dẫn vi/en); local xanh: unit API và web, browser (axe
sáng/tối), parity Postgres, E2E `proxy-api`, `cors`, `proxy-directus`; CI 46636904766 xanh trên c2f3c330 (25 job: MySQL,
SQLite, `bootstrap`, `sync`, E2E ba cấu hình; c2f3c330 thêm field mới vào test `bootstrap/cli.test.ts`). D-217, D-217.2, D-217.3 duyệt 2026-12-01. Spec và clarify 2026-12-01, 5 câu; plan 2026-12-01: research R1–R10, D-217.1 bỏ; D-217, D-217.2,
D-217.3 và ba điểm của plan duyệt 2026-12-01; checklist security và api-compat 2026-12-01, 18 phát hiện đã sửa, bốn điểm
phát sinh chủ dự án xác nhận 2026-12-01; tasks 2026-12-01: 38 task, hai lượt; analyze 2026-12-01: 19 phát hiện đã sửa)
**Input**: User description: "Feature 034: admin đặt mật khẩu tạm cho user, user phải đổi mật khẩu ở lần đăng nhập
Backoffice kế tiếp. Bối cảnh: Directus 11.17.4 không có tính năng này; gần nhất là enforce_tfa của policy, Directus chỉ
chặn ở app [...], API không chặn; đây là tính năng chỉ của Backoffice (như 022, 029). Mục tiêu: 1. Admin mở trang user,
gõ mật khẩu mới vào ô Password có sẵn và bật toggle "Bắt đổi mật khẩu khi đăng nhập" [...], bấm Save [...]. 2. User đăng
nhập vào app Backoffice [...] → app chuyển thẳng sang trang /change-password, không vào được trang nào khác của app
[...]. 3. Trang đổi mật khẩu: mật khẩu mới + nhập lại; phải theo password policy, phải khác mật khẩu hiện tại [...]. 4.
User thường không cần quyền update directus_users để đổi mật khẩu ở trang này [...]. 5. Chỉ user provider = default
[...]. 6. Khi API là Directus [...] app không chuyển trang. Dữ liệu: cột boolean bo_password_change_required trên
directus_users [...]. Khác biệt với Directus ghi từ D-217 [...]. Ngoài phạm vi: [...] chặn ở API Backoffice (chủ dự án
chốt 2026-12-01: chỉ chặn ở app như Directus làm với enforce_tfa [...])" (bản đầy đủ: lệnh `/speckit.specify` của 034
trong `SPECKIT-GUIDE.md` mục 6)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution: cột `bo_password_change_required` trên `directus_users` và dòng `directus_fields` của nó đi qua
  migration riêng của Backoffice (Nguyên tắc II từ 3.2.0: cột `bo_*` trên bảng `directus_*` kèm dòng `directus_fields`,
  chỉ `up`, mọi vendor, chạy lại được); khác biệt API và giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với
  Directus", tech lead duyệt).
- Không dependency mới, không biến môi trường mới.
- Chủ dự án chốt 2026-12-01: chỉ chặn ở app như Directus làm với `enforce_tfa`; API Backoffice không chặn request của
  user có cờ bật. Chặn ở API để sau nếu cần, không thuộc 034.
- Khác biệt D-217, D-217.2, D-217.3 (D-217.1 bỏ khi plan): chủ dự án kiêm tech lead duyệt 2026-12-01.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin đặt mật khẩu tạm cho user (Priority: P1) 🎯 MVP

Một user quên mật khẩu hoặc vừa được tạo tài khoản. Admin mở trang của user đó trong module Users, gõ một mật khẩu vào ô
Password có sẵn, bật toggle "Bắt đổi mật khẩu khi đăng nhập" nằm ngay sau ô đó, rồi bấm Save. Admin tự trao mật khẩu tạm cho
user (nói trực tiếp, chat nội bộ); hệ thống không gửi email.

**Why this priority**: không có bước này thì không có gì để bắt đổi; đây là nửa đầu của tính năng và dùng lại gần như
toàn bộ trang user đã có.

**Independent Test**: admin mở trang một user local, đặt mật khẩu và bật toggle, Save; đọc lại user thấy cờ bật, đăng
nhập bằng mật khẩu vừa đặt được, mọi phiên cũ của user đó không còn dùng được.

**Acceptance Scenarios**:

1. **Given** admin đang ở trang của một user local, **When** gõ mật khẩu mới đạt password policy, bật toggle và Save,
   **Then** mật khẩu mới có hiệu lực, cờ bật, và mọi phiên đang mở của user đó kết thúc (như khi admin đổi mật khẩu hiện
   nay).
2. **Given** admin gõ mật khẩu không đạt password policy của Settings, **When** Save, **Then** lần lưu bị từ chối với
   thông báo policy như hiện nay và cờ không đổi. (035 D-219.1, chủ dự án 2026-12-02: Backoffice không kiểm `auth_password_policy` nữa, chỉ kiểm password policy của 035.)
3. **Given** admin chỉ bật toggle mà không gõ mật khẩu, **When** Save, **Then** cờ bật, mật khẩu giữ nguyên, phiên đang
   mở của user không bị kết thúc; user bị đưa sang trang đổi mật khẩu ở lần tải app hoặc lần đăng nhập kế tiếp.
4. **Given** cờ đang bật, **When** admin tắt toggle và Save, **Then** cờ tắt và user không còn bị đưa sang trang đổi.
5. **Given** admin tạo user mới ở trang tạo user, **When** gõ mật khẩu, bật toggle và Save, **Then** user mới có cờ bật
   ngay từ đầu.
6. **Given** một user không có quyền sửa user khác, **When** mở trang user khác, **Then** không sửa được toggle (theo
   quyền sửa `directus_users` như mọi field khác).
7. **Given** user mới hoặc user có sẵn trước khi cài tính năng, **When** đọc cờ, **Then** cờ tắt.

---

### User Story 2 - User bị đưa sang trang đổi mật khẩu và đổi xong thì vào app (Priority: P1)

User nhận mật khẩu tạm từ admin, mở app Backoffice và đăng nhập. Thay vì vào trang làm việc, app đưa thẳng sang trang
"Đổi mật khẩu" (bố cục như trang đăng nhập). User gõ mật khẩu mới hai lần và bấm lưu; từ đó app hoạt động bình thường
và mật khẩu tạm không còn dùng được.

**Why this priority**: đây là giá trị của tính năng: mật khẩu admin biết chỉ sống tới lần đăng nhập đầu tiên trong app.

**Independent Test**: bật cờ cho một user test (qua US1 hoặc fixture), đăng nhập trong app, kiểm tra bị đưa sang trang
đổi, thử mở trang khác bị đưa về lại, đổi mật khẩu, kiểm tra vào được app và đăng nhập lại bằng mật khẩu mới không bị
hỏi nữa.

**Acceptance Scenarios**:

1. **Given** user local có cờ bật, **When** đăng nhập bằng mật khẩu (và OTP nếu có TFA), **Then** app mở trang đổi mật
   khẩu thay cho trang đích.
2. **Given** user đang ở trang đổi mật khẩu, **When** gõ địa chỉ của bất kỳ trang nào khác trong app (Content, Users,
   Settings, Docs), **Then** app đưa về lại trang đổi mật khẩu và nhớ trang định mở.
3. **Given** user ở trang đổi mật khẩu, **When** bấm đăng xuất, **Then** đăng xuất được và về trang đăng nhập.
4. **Given** user gõ mật khẩu mới đạt policy và nhập lại khớp, **When** lưu, **Then** cờ tắt, phiên đang dùng còn hiệu
   lực, các phiên khác của user kết thúc, app mở trang định mở trước đó hoặc trang mở lần cuối.
5. **Given** hai ô không khớp, **When** lưu, **Then** báo lỗi ngay dưới ô nhập lại, không gửi gì đi.
6. **Given** mật khẩu mới không đạt password policy, **When** lưu, **Then** báo lỗi policy ở thông báo của form như form
   đặt lại mật khẩu, cờ vẫn bật.
7. **Given** mật khẩu mới trùng mật khẩu hiện tại (mật khẩu tạm), **When** lưu, **Then** bị từ chối với thông báo rõ,
   cờ vẫn bật.
8. **Given** user chỉ có quyền tối thiểu của app (không có quyền sửa `directus_users`), **When** đổi mật khẩu ở trang
   này, **Then** vẫn đổi được.
9. **Given** đã đổi xong, **When** đăng xuất rồi đăng nhập bằng mật khẩu mới, **Then** vào thẳng app; đăng nhập bằng
   mật khẩu tạm cũ thất bại.
10. **Given** user có cờ tắt, **When** mở thẳng địa chỉ trang đổi mật khẩu, **Then** app đưa về trang mở lần cuối, không
    hiện form.
11. **Given** user có cờ bật và đang ở trang đổi, **When** tải lại trang hoặc mở app ở tab khác, **Then** vẫn ở trang
    đổi mật khẩu.
12. **Given** user có cờ bật và role bắt buộc TFA mà chưa cài, **When** đăng nhập, **Then** đổi mật khẩu trước, xong mới
    tới màn hình cài TFA.
13. **Given** user có cờ bật và có passkey (029), **When** đăng nhập bằng passkey, **Then** cũng bị đưa sang trang đổi
    mật khẩu.
14. **Given** user đổi mật khẩu ở trang này, **When** admin xem activity của user, **Then** thấy một lần cập nhật user do
    chính user đó làm; mật khẩu không hiện ở activity, revision hay log.
15. **Given** user chỉ dùng bàn phím hoặc trình đọc màn hình, **When** dùng trang đổi mật khẩu, **Then** làm được mọi
    thao tác; ô có nhãn, lỗi gắn với ô.

---

### User Story 3 - Các trường hợp tính năng không áp dụng (Priority: P2)

Cờ chỉ có nghĩa với user đăng nhập bằng mật khẩu của Backoffice. Ở mọi trường hợp khác app không được đưa người dùng vào
một trang mà họ không thể hoàn thành.

**Why this priority**: tránh khóa nhầm người dùng; không chặn MVP nhưng phải có trước khi phát hành.

**Independent Test**: bật cờ trên user LDAP/SSO, trên user local khi app trỏ vào API Directus, và gọi thẳng API bằng
token của user có cờ bật; kiểm tra không ai bị kẹt.

**Acceptance Scenarios**:

1. **Given** user LDAP hoặc SSO có cờ bật, **When** đăng nhập, **Then** vào app bình thường, không thấy trang đổi mật
   khẩu; yêu cầu đổi mật khẩu của họ gửi thẳng lên máy chủ bị từ chối.
2. **Given** app Backoffice đang trỏ vào API Directus (không có chức năng đổi mật khẩu của 034), **When** user có cờ bật
   đăng nhập, **Then** vào app bình thường.
3. **Given** user có cờ bật, **When** gọi thẳng API bằng phiên hoặc token của mình (không qua app), **Then** request
   chạy như thường (giới hạn đã chấp nhận, chủ dự án 2026-12-01).
4. **Given** phiên xem chia sẻ (share) hoặc người chưa đăng nhập, **When** gửi yêu cầu đổi mật khẩu của 034, **Then** bị
   từ chối.
5. **Given** user có cờ bật, **When** đăng nhập ở Directus app trên domain của Directus, **Then** vào bình thường và cờ
   vẫn bật cho lần đăng nhập Backoffice kế tiếp (D-217.2).

---

### User Story 4 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung DB. Thêm cột và dòng field mới không được làm Directus lỗi hay trả khác đi ở những chỗ
không nằm trong bảng khác biệt.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V), không phải giá trị người dùng trực tiếp.

**Independent Test**: bộ đối chiếu của 034 ở profile parity; dump schema ở profile `bootstrap`; E2E ở ba cấu hình.

**Acceptance Scenarios**:

1. **Given** DB chưa có cột, **When** Backoffice khởi tạo hoặc nâng cấp, **Then** cột và dòng field được thêm; chạy lại
   không lỗi, không tạo dòng trùng.
2. **Given** cột đã có, **When** Directus chạy trên cùng DB, **Then** Directus khởi động, đọc và ghi user bình thường;
   trang user của Directus app hiện toggle và giá trị ghi ở đó Backoffice đọc được.
3. **Given** hai app cùng DB, **When** admin đọc và sửa user (kèm mật khẩu và cờ) qua API của từng app, **Then** kết quả
   giống nhau.
4. **Given** yêu cầu đổi mật khẩu của 034 gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy"
   (D-217).
5. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 034, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt.

---

### Edge Cases

- Admin bật cờ cho chính mình: lần tải app kế tiếp admin cũng bị đưa sang trang đổi mật khẩu; đổi xong thì hết.
- Admin đặt mật khẩu mới lần nữa trong khi cờ đang bật: cờ theo đúng giá trị toggle lúc Save (vẫn bật nếu không tắt).
- Admin đặt mật khẩu thường (toggle tắt): hành vi như hiện nay, user không bị bắt đổi.
- User có cờ bật đổi mật khẩu bằng đường khác (trang user của mình khi có quyền sửa, đặt lại mật khẩu qua liên kết,
  Directus app, lệnh quản trị): mật khẩu đổi nhưng cờ không tự tắt; lần vào app Backoffice kế tiếp vẫn phải đổi một lần
  nữa ở trang đổi mật khẩu (chốt clarify 2026-12-01 câu 5).
- User có quyền sửa `directus_users` trên chính mình (policy tùy biến) tự tắt được cờ qua API như mọi field khác; quyền
  tối thiểu của app không cho. Cùng nhóm với giới hạn "API không chặn" (chốt clarify 2026-12-01 câu 4).
- User đang ở trang đổi mật khẩu thì admin tắt cờ: lần lưu bị từ chối (yêu cầu đổi của 034 chỉ dùng được khi cờ bật),
  app đọc lại trạng thái và đưa về trang mở lần cuối; mật khẩu không đổi (sửa khi plan 2026-12-01, R4).
- User đang ở trang đổi mật khẩu thì admin đặt mật khẩu khác: phiên của user đã bị kết thúc, lần lưu báo hết phiên và về
  trang đăng nhập.
- User bị khóa (`suspended`) hoặc không còn hoạt động trong lúc ở trang đổi: yêu cầu bị từ chối như mọi request của
  phiên đã mất hiệu lực.
- Hai tab cùng ở trang đổi, tab A đổi xong: tab B lưu sau bị từ chối vì cờ đã tắt, app đưa tab B về trang mở lần cuối
  (sửa khi plan 2026-12-01, R4).
- Trang định mở trước đó (`redirect`) trỏ ra ngoài app: xử lý như trang cài TFA hiện nay (chỉ nhận địa chỉ an toàn).
- Password policy đổi sau khi admin đặt mật khẩu tạm: mật khẩu mới của user kiểm theo policy tại lúc đổi.
- User không có quyền vào app (`app_access` tắt): không dùng app nên không gặp trang đổi; cờ không ảnh hưởng tới API.
- Người được mời (invite) tự đặt mật khẩu khi nhận lời mời: cờ tắt theo mặc định, không bị hỏi đổi.
- Giá trị cờ rỗng (null) do Directus hay công cụ khác ghi: coi như tắt. Vendor lưu boolean dạng số: 1 là bật, 0 là tắt.
- User local chưa có mật khẩu (tạo không mật khẩu, chỉ dùng passkey) mà cờ bật: không có gì để so, user đặt được mật
  khẩu đầu tiên ở trang đổi (sửa khi checklist 2026-12-01).
- "Kết thúc phiên" chỉ gồm phiên lưu ở máy chủ. Static token của user không bị thu hồi khi đặt hay đổi mật khẩu; access
  token dạng JSON đã phát còn dùng được tới khi hết hạn; như Directus [Inference, có ca kiểm]. Request đổi mật khẩu
  không gắn phiên (token JSON, static token) làm mọi phiên của user kết thúc (sửa khi checklist 2026-12-01). (037:
  token có tên `bo_...` cũng không bị thu hồi khi đặt hay đổi mật khẩu, và cũng không gắn phiên như static token.)
- `schema diff/apply` và đồng bộ môi trường (032): mỗi môi trường có cột và dòng field nhờ migration riêng nên hai bên
  giống nhau, không có khác biệt để áp; giá trị cờ là dữ liệu user, không thuộc đồng bộ cấu hình [Inference, suite schema
  có sẵn kiểm] (sửa khi checklist 2026-12-01).

## Requirements *(mandatory)*

### Functional Requirements

**Đặt mật khẩu tạm (trang user)**

- **FR-001**: Trang user (xem, sửa, tạo mới) PHẢI có toggle "Bắt đổi mật khẩu khi đăng nhập" đặt ngay sau ô Password,
  có nhãn ở en-US và vi-VN (không ghi chú: ghi chú của dòng field không theo ngôn ngữ; sửa khi checklist 2026-12-01).
  Ở Directus app toggle nằm cuối form user (field không hệ thống; plan R2).
- **FR-002**: Người sửa được user đó PHẢI lưu được mật khẩu và cờ trong cùng một lần Save; mật khẩu kiểm theo password
  policy của Settings như mọi lần đặt mật khẩu; lần lưu ghi activity như mọi lần sửa user (sửa khi checklist
  2026-12-01).
- **FR-003**: Khi mật khẩu của user bị người khác đổi, mọi phiên đang mở của user đó PHẢI kết thúc như hiện nay; 034
  không đổi luật này.
- **FR-004**: Cờ PHẢI tắt theo mặc định cho user mới và user có sẵn; giá trị rỗng coi như tắt.
- **FR-005**: Việc đọc và sửa cờ PHẢI theo quyền trên `directus_users` như mọi field khác; 034 không thêm luật quyền
  riêng cho field này.
- **FR-006**: Hệ thống KHÔNG gửi email hay thông báo nào chứa mật khẩu tạm (D-33).

**Chuyển sang trang đổi mật khẩu (app Backoffice)**

- **FR-007**: Khi user đăng nhập bằng tài khoản local có cờ bật, app PHẢI mở trang đổi mật khẩu thay cho trang đích, với
  mọi cách đăng nhập của user local (mật khẩu, mật khẩu + OTP, passkey); app không phân biệt phiên do cách nào tạo ra.
- **FR-008**: Khi cờ bật, mọi trang cần đăng nhập của app PHẢI đưa về trang đổi mật khẩu, kèm địa chỉ trang định mở; chỉ
  trang đổi mật khẩu và đăng xuất dùng được.
- **FR-009**: Khi cờ tắt, mở trang đổi mật khẩu PHẢI đưa về trang mở lần cuối của user.
- **FR-010**: Khi cờ và yêu cầu cài TFA cùng có hiệu lực, app PHẢI xử lý đổi mật khẩu trước, rồi tới cài TFA.
- **FR-011**: App KHÔNG chuyển trang khi user không phải tài khoản local, khi là phiên chia sẻ, hoặc khi máy chủ không
  có chức năng đổi mật khẩu của 034 (API là Directus).
- **FR-012**: App PHẢI biết được cờ của user đang đăng nhập kể cả khi user chỉ có quyền tối thiểu của app; app đọc qua
  chức năng của 034 dưới `/backoffice/`, không thêm field vào quyền đọc tối thiểu (plan R3). Giá trị đọc là giá trị
  hiện tại, không lấy từ cache; khi không đọc được (lỗi mạng, máy chủ lỗi) app coi như không bắt đổi để không khóa
  người dùng, lần tải app kế tiếp đọc lại (sửa khi checklist 2026-12-01).

**Trang đổi mật khẩu**

- **FR-013**: Trang PHẢI dùng bố cục của trang đăng nhập, có tiêu đề, lời giải thích ngắn, hai ô mật khẩu (mới và nhập
  lại), nút lưu và lối đăng xuất.
- **FR-014**: Trang PHẢI từ chối khi hai ô không khớp mà không gửi yêu cầu.
- **FR-015**: Hệ thống PHẢI từ chối mật khẩu mới không đạt password policy và hiện lý do trên form (thông báo của form
  như form đặt lại mật khẩu; lỗi hai ô không khớp gắn với ô nhập lại). Mật khẩu rỗng bị từ chối; khi Settings không đặt
  policy thì không có luật nào khác, như Directus (sửa khi checklist 2026-12-01). (035 D-219.1, chủ dự án 2026-12-02: Backoffice không kiểm `auth_password_policy` nữa, chỉ kiểm password policy của 035; không password policy nào áp
  cho user thì không có luật nào.)
- **FR-016**: Hệ thống PHẢI từ chối mật khẩu mới trùng mật khẩu hiện tại.
- **FR-017**: User PHẢI đổi được mật khẩu ở trang này mà không cần quyền sửa `directus_users`.
- **FR-018**: Trang KHÔNG hỏi mật khẩu hiện tại (chốt clarify 2026-12-01 câu 3).
- **FR-019**: Khi đổi thành công, hệ thống PHẢI tắt cờ và lưu mật khẩu mới trong cùng một thao tác; không có trạng thái
  mật khẩu đã đổi mà cờ còn bật do lỗi giữa chừng.
- **FR-020**: Khi đổi thành công, phiên đang dùng PHẢI còn hiệu lực và mọi phiên khác của user PHẢI kết thúc.
- **FR-021**: Khi đổi thành công, app PHẢI mở trang định mở trước đó nếu an toàn, nếu không thì trang mở lần cuối.
- **FR-022**: Việc đổi PHẢI được ghi vào activity như một lần cập nhật user do chính user làm; activity và revision che
  mật khẩu như field Password hiện nay; 034 không thêm dòng log hay phản hồi nào chứa mật khẩu, phần còn lại (phản hồi
  lỗi, log của đường cập nhật user) như `PATCH /users` của Directus (sửa khi checklist 2026-12-01).
- **FR-023**: Yêu cầu đổi mật khẩu của 034 PHẢI bị từ chối với người chưa đăng nhập, phiên chia sẻ, user không phải
  tài khoản local và user có cờ không bật (plan R4: đường này chỉ dùng được khi đang bị bắt đổi). (035: `GET` trả thêm
  `expired`, `change_required` gồm cả mật khẩu hết hạn theo password policy, `POST` cũng chạy khi hết hạn; trang đổi
  có checklist luật giữa hai ô và lời giải thích hết hạn; mật khẩu mới kiểm theo password policy và lịch sử, regex của
  Settings không còn kiểm (D-219.1); spec 035 D-218, D-218.4.)
- **FR-024**: Trang PHẢI dùng được hoàn toàn bằng bàn phím, có nhãn cho từng ô, lỗi gắn với ô, không vi phạm a11y mức
  serious trở lên ở chế độ sáng và tối; ô lỗi và ô bắt buộc được đánh dấu cho công nghệ hỗ trợ (design-system); chuỗi có ở en-US và vi-VN.

**Dữ liệu và vòng đời**

- **FR-025**: Cờ PHẢI là cột boolean `bo_password_change_required` trên `directus_users` (mặc định false), thêm bằng
  migration riêng của Backoffice cùng dòng `directus_fields` của nó; chỉ `up`, viết bằng Knex schema builder cho cả 7 vendor như các migration riêng
  trước, chạy lại được; đo ở 034 trên ba vendor của CI (SC-007).
- **FR-026**: Cờ KHÔNG tự tắt khi mật khẩu đổi bằng đường khác ngoài trang đổi mật khẩu của 034 (trang user, đặt lại qua
  liên kết, Directus, lệnh quản trị) (chốt clarify 2026-12-01 câu 5).
- **FR-027**: 034 KHÔNG có hạn dùng cho mật khẩu tạm, không lịch sử mật khẩu, không đổi định kỳ (Ngoài phạm vi).

**Song song với Directus và kiểm thử**

- **FR-028**: API Backoffice KHÔNG chặn request của user có cờ bật (chủ dự án 2026-12-01); mọi endpoint ngoài chức năng
  đổi mật khẩu của 034 PHẢI trả như Directus, trừ các điểm trong bảng khác biệt.
- **FR-029**: Chức năng đổi mật khẩu của 034 PHẢI nằm dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm
  thấy".
- **FR-030**: Directus trên cùng DB PHẢI khởi động và làm việc với user bình thường sau khi có cột mới; Directus app
  không đọc cờ (D-217.2). Ở Directus app toggle sửa được ở cuối form user, nhãn theo en-US/vi-VN, ngôn ngữ khác hiện tên
  field đã định dạng; Data Model của cả hai app liệt kê field như field thường, không phải "Database Only" (sửa khi
  checklist 2026-12-01).
- **FR-031**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-032**: Bộ đối chiếu PHẢI có suite cho 034: Directus trả "không tìm thấy" ở chức năng mới; admin đọc và sửa user
  kèm mật khẩu và cờ cho kết quả giống nhau ở hai app; user có cờ bật vẫn gọi được API dữ liệu ở cả hai app; dump của
  profile `bootstrap` có cột mới. Cột và dòng field mới lộ ra giống nhau ở hai app trên cùng DB (REST `/users`,
  `/fields`, GraphQL introspection/SDL, OAS, `schema snapshot`): các suite đối chiếu có sẵn của những bề mặt đó phải
  xanh nguyên (sửa khi checklist 2026-12-01).
- **FR-033**: E2E PHẢI có spec cho 034 ở ba cấu hình: `proxy-api` (admin bật cờ, user đăng nhập bị đưa sang trang đổi,
  không mở được trang Content, đổi xong vào app), `proxy-directus` (không chuyển trang), `cors`.
- **FR-034**: Trang hướng dẫn Users của tài liệu trong app (033) PHẢI có mục mới về mật khẩu tạm, ở tiếng Việt và tiếng
  Anh.

### Key Entities

- **User** (`directus_users`, có sẵn): thêm thuộc tính "phải đổi mật khẩu" (`bo_password_change_required`, boolean, mặc
  định false). Chỉ có nghĩa với `provider = default`.
- **Field** (`directus_fields`, có sẵn): thêm một dòng cho thuộc tính trên, để form user của cả hai app hiện toggle.
- **Session** (`directus_sessions`, có sẵn): không đổi cấu trúc; 034 chỉ dựa vào luật có sẵn "đổi mật khẩu thì kết thúc
  các phiên khác".
- **Settings** (`directus_settings`, có sẵn): `auth_password_policy` là luật mật khẩu dùng cho cả hai đường đặt mật
  khẩu. (035 D-219.1, chủ dự án 2026-12-02: Backoffice không kiểm `auth_password_policy` nữa, chỉ kiểm password policy của 035.)

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-01, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, plan PHẢI có test xác nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Directus có "bắt đổi mật khẩu" không | Không. Gần nhất là `enforce_tfa`: chỉ ghi vào token lúc login và trả ở `/policies/me/globals`; không middleware nào chặn request theo nó | `directus/api/src/services/authentication.ts:237`–`:247`, `directus/api/src/permissions/modules/fetch-accountability-policy-globals/fetch-accountability-policy-globals.ts:17`–`:23`; grep `enforce_tfa` trong `directus/api/src` 2026-12-01 |
| 2 | App chuyển sang trang cài TFA ở đâu | Router guard của web: nhánh `/tfa-setup` (có `redirect`, bỏ qua phiên share); mẫu cho nhánh mới | `apps/web/src/router/guard.ts:83`–`:100` |
| 3 | Bố cục trang cài TFA | `PublicView` + `BoInput`, `BoButton`, `BoNotice`; `useSafeRedirect` cho `redirect`; route `/tfa-setup` có `meta.track: false` | `apps/web/src/routes/TfaSetupRoute.vue`, `apps/web/src/router/index.ts:75` |
| 4 | User tự đổi mật khẩu qua `/users/me` | Chạy `UsersService` với accountability của user → cần quyền update `directus_users`; quyền tối thiểu của app chỉ có read `directus_users` với danh sách field cố định, không có update → cần đường đổi riêng (FR-017) | `apps/api/src/controllers/users.controller.ts:175`, `libs/system-data/src/app-access-permissions/app-access-permissions.yaml:108` |
| 5 | User thường đọc được cột mới không | Danh sách read tối thiểu không có cột mới; store web đọc `/users/me` với `['*', 'role.id']` → user thường sẽ không nhận được cờ nếu không làm gì thêm (FR-012; plan R3: đọc qua `GET` dưới `/backoffice/`, cũng là probe) | `app-access-permissions.yaml:108`, `apps/web/src/stores/user.ts:70` |
| 6 | Đổi mật khẩu và phiên | `updateMany`: có `password` → `checkPasswordPolicy` (theo `auth_password_policy`), rồi xóa mọi phiên của user trừ `this.accountability?.session`; admin đổi mật khẩu user khác thì mọi phiên của user đó bị xóa (FR-003 có sẵn) | `apps/api/src/services/users.service.ts:95`, `:254`, `:302` |
| 7 | Giữ phiên đang dùng khi tự đổi | Gọi service với `accountability: null` (như admin tắt TFA) sẽ xóa cả phiên đang dùng; đường đổi của 034 phải giữ phiên hiện tại (FR-020) [Inference] | `apps/api/src/controllers/users.controller.ts:447`, `users.service.ts:131` |
| 8 | Mẫu cột `bo_*` + dòng `directus_fields` | Migration 20261026A: cột boolean, dòng field `cast-boolean`, `interface: boolean`, translations en/vi, chạy lại được; form của cả hai app hiện toggle | `apps/api/src/database/backoffice-migrations/20261026A-add-collection-ui-toggles.ts` |
| 9 | Vị trí toggle | Field `password` của user: `input-hash`, width half | `libs/system-data/src/fields/users.yaml:23` |
| 10 | Nhận biết API là Directus | Probe một lần mỗi API URL, lỗi hay 404 = tắt (029); dùng lại cách này (FR-011) | `apps/web/src/composables/use-passkey-support.ts` |
| 11 | Mẫu endpoint `/backoffice/users/me/*` | Controller passkey của 029 | `apps/api/src/controllers/backoffice-passkeys.controller.ts` |
| 12 | Token và refresh | `enforce_tfa` thêm vào token lúc login, `refresh()` dựng lại payload mà không thêm; 034 không dùng claim (chỉ chặn ở app) | `apps/api/src/services/authentication.service.ts:283`–`:307`, `:471` |
| 13 | Bộ đối chiếu đọc mã D | Bảng "Khác biệt so với Directus" (cột `Mã` đầu, `Gỡ ở` cuối); D-216 đã dùng 2026-11-18 | `tests/parity/src/spec-differences.ts` |
| 14 | `/fields`, `/users` của admin ở hai app | [Inference] cùng DB nên giống nhau (Directus cũng đọc cột và dòng field); GraphQL, OAS và `schema snapshot` cũng vậy (022 ghi snapshot của DB Backoffice có field `bo_*` của bảng `directus_*`); kiểm bằng parity (contracts/tests.md) | — |
| 15 | Thứ tự field trên form | `BoForm` xếp field hệ thống trước, field từ `directus_fields` sau, nên dòng mới luôn ở cuối form; trang user tự dựng danh sách field nên sắp lại được ở web (plan R2) | `apps/web/src/stores/fields.ts:342`, `apps/web/src/modules/users/routes/UserItemRoute.vue:150` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm một cột `bo_*`
và một dòng `directus_fields` mà Directus đọc được như field thường.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–029). Mã
D-217.1 (user thường đọc cột mới ở `GET /users/me`) bỏ khi plan 2026-12-01: app đọc cờ qua D-217, quyền đọc tối thiểu
không đổi; các mã còn lại giữ số.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-217 | Chức năng của 034 dưới `/backoffice/`: đọc trạng thái "phải đổi mật khẩu" của mình và đổi mật khẩu của mình | 404 | Có: đọc trả cờ (cũng là cách app nhận biết API là Backoffice); đổi chỉ khi cờ bật và user local, không cần quyền sửa `directus_users`, kiểm policy, khác mật khẩu hiện tại, tắt cờ, giữ phiên đang dùng; bộ đối chiếu: entry `doc`, test từng app | Yêu cầu chủ dự án 2026-12-01 | khác (duyệt 2026-12-01) | — |
| D-217.2 | User có cờ bật đăng nhập ở app | Directus app không đọc cờ: vào bình thường, cờ giữ nguyên | App Backoffice đưa sang trang đổi mật khẩu; API của cả hai app không chặn | Chủ dự án 2026-12-01: chỉ chặn ở app Backoffice | khác (`doc`, duyệt 2026-12-01) | — |
| D-217.3 | Giao diện: trang đổi mật khẩu và nhánh chuyển trang; vị trí toggle | Không có trang; toggle ở cuối form user | Trang và nhánh chuyển trang có, chỉ khi API là Backoffice; toggle ngay sau ô Password (web sắp lại, cùng dòng `directus_fields`), cả trong popup user và Batch Edit (bổ sung 2026-12-16); khi API là Directus app gửi thêm một yêu cầu đọc trạng thái mỗi lần tải và nhận 404 (sửa khi checklist 2026-12-01); bộ đối chiếu: entry `doc` | Cùng D-217 | khác (duyệt 2026-12-01) | — |

**Cần xác nhận**:

- Trang đổi mật khẩu ghép từ `PublicView`, `BoInput`, `BoButton`, `BoNotice` có sẵn theo đúng trang cài TFA; không
  component mới, không mẫu bố cục mới (chủ dự án kiêm design owner duyệt 2026-12-01).
- Toggle trên form user là interface `boolean` có sẵn, rộng nửa hàng như ô Password; nhãn "Bắt đổi mật khẩu khi đăng
  nhập" / "Require Password Change at Login"; đứng ngay sau ô Password ở Backoffice (chủ dự án kiêm design owner duyệt
  2026-12-01).

## Clarifications

Đã chốt trước khi viết spec:

- Chủ dự án 2026-12-01: chỉ chặn ở app như Directus làm với `enforce_tfa`; API Backoffice không chặn (FR-028).

### Session 2026-12-01 (chủ dự án, `/speckit.clarify`)

- Q: Admin đặt mật khẩu tạm bằng cách nào trên trang user? → A: Ô Password có sẵn + toggle "Bắt đổi mật khẩu khi đăng
  nhập", Save một lần; không nút riêng, không hộp thoại, không sinh mật khẩu ngẫu nhiên, không endpoint admin mới. Cờ
  theo đúng giá trị toggle lúc Save (US1, FR-001, FR-002).
- Q: User có cờ bật đăng nhập bằng passkey (029) thì app làm gì? → A: Vẫn đưa sang trang đổi mật khẩu; cờ áp dụng cho
  mọi phiên của user local, không phân biệt cách đăng nhập (US2 kịch bản 13, FR-007).
- Q: Trang đổi mật khẩu có bắt nhập lại mật khẩu hiện tại không? → A: Không; chỉ hai ô (mật khẩu mới, nhập lại). Máy
  chủ vẫn kiểm mật khẩu mới khác mật khẩu hiện tại (FR-016, FR-018).
- Q: Ai được bật/tắt cờ của một user qua API? → A: Theo quyền trên `directus_users` như mọi field, không luật riêng;
  role không phải admin nhưng có quyền sửa user thì đặt được mật khẩu tạm; user có policy cho sửa chính mình với mọi
  field tự tắt được cờ bằng gọi API (chấp nhận, cùng nhóm với "API không chặn"); không sửa code port (FR-005).
- Q: User có cờ bật đổi mật khẩu bằng đường khác (API `/users/me`, đặt lại qua liên kết, Directus app) thì cờ thế nào?
  → A: Cờ giữ nguyên; chỉ trang đổi mật khẩu của 034 và người sửa được user tắt cờ; user đó phải đổi thêm một lần khi
  vào app Backoffice; không sửa code port (FR-026).

Không hỏi (hết 5 câu, tác động thấp): cờ và yêu cầu cài TFA cùng có hiệu lực thì đổi mật khẩu trước (FR-010); chủ dự
án duyệt 2026-12-01.

### Sửa câu chữ khi `/speckit.plan` (2026-12-01, research R2, R3, R4, R6)

- D-217.1 bỏ: app đọc cờ qua chức năng đọc của D-217 (cũng là probe); FR-012, bảng hiện trạng #5 sửa theo.
- Yêu cầu đổi của 034 chỉ dùng được khi cờ bật (FR-023, hai mục Edge Cases); hẹp hơn mặc định ban đầu (duyệt
  2026-12-01).
- Lỗi policy và lỗi trùng mật khẩu hiện ở thông báo của form (US2 kịch bản 6, FR-015).
- Toggle ngay sau Password ở Backoffice, cuối form ở Directus app (FR-001, D-217.3, bảng hiện trạng #15).

### Sửa khi `/speckit.checklist` (2026-12-01, checklists/security.md, checklists/api-compat.md)

- FR-001: toggle chỉ có nhãn hai ngôn ngữ, không ghi chú (ghi chú của dòng field không dịch được).
- FR-002, FR-012, FR-015, FR-022, FR-030, FR-032: thêm câu về activity của lần đặt mật khẩu tạm, đọc trạng thái (không
  cache, không đọc được thì cho qua), mật khẩu rỗng và không có policy, phạm vi của "không lộ mật khẩu", tiêu chí "hiện
  đúng" ở Directus app, các bề mặt phải giống nhau ở hai app.
- Edge Cases: boolean dạng số, user chưa có mật khẩu, loại token không bị thu hồi, request không gắn phiên, snapshot và
  đồng bộ môi trường.
- D-217.3: thêm yêu cầu đọc trạng thái gửi tới API Directus (404) và loại entry `doc`.
- Assumptions: mục "Giới hạn đã chấp nhận", CSRF, kiểm migration lúc khởi động.
- data-model, research R1/R4, contracts/api.md: "cờ bật" là giá trị thật sau khi ép kiểu (true hoặc 1), không
  `=== true` (lỗi thiết kế trên vendor trả 1/0).

### Duyệt 2026-12-01 (chủ dự án kiêm tech lead và design owner, sau `/speckit.plan`)

"Duyệt như đề xuất":

- D-217, D-217.2, D-217.3 (D-217.1 đã bỏ).
- Yêu cầu đổi mật khẩu của 034 trả "không được phép" khi cờ không bật (plan R4).
- Toggle ngay sau ô Password ở Backoffice nhờ web sắp lại, cuối form ở Directus app (plan R2); nếu `BoForm` không giữ
  thứ tự field truyền vào thì quay lại hỏi chủ dự án trước khi để toggle ở cuối form.
- Đổi mật khẩu trước, cài TFA sau (FR-010).
- Trang đổi mật khẩu ghép từ component có sẵn; nhãn toggle như ở "Cần xác nhận".

### Xác nhận 2026-12-01 (chủ dự án, sau `/speckit.checklist`)

- Toggle không có ghi chú, chỉ nhãn en-US/vi-VN (FR-001).
- Static token của user và access token JSON đã phát không bị thu hồi khi đặt mật khẩu tạm (giới hạn 5). (037: token
  có tên cũng vậy, specs/037-api-tokens.)
- App không đọc được trạng thái thì cho qua, không khóa người dùng (FR-012, giới hạn 6).
- Flow và extension nhận dữ liệu của lần cập nhật user như mọi lần cập nhật khác (giới hạn 7).

### Sửa khi `/speckit.analyze` (2026-12-01, chủ dự án: sửa tất cả)

- Nguyên tắc XII: bước plan ghi đã đọc bốn tài liệu design-system nhưng mới dò từ khóa. Đã đọc toàn bộ `README.md` và
  `qa/handoff-checklist.md`, và các mục liên quan của `component-specs.md` (Conventions, Focus-visible, Shared form
  classes, Tiers, Button, Input, Toggle, Alert) và `layout-patterns.md` (§6 trang công khai, §7, yêu cầu a11y, §8 Form
  grid). Phần còn lại của hai tài liệu dài (recipe của component mà 034 không dùng) chưa đọc. Kết quả: FR-024 thêm chế
  độ tối và đánh dấu ô lỗi/ô bắt buộc; contracts/web.md thêm mục "Theo design-system".
- FR-025, SC-007: đo trên ba vendor của CI; bốn vendor còn lại không đo ở 034.
- SC-001, SC-002: kiểm tay.
- US1: toggle "ngay sau" ô Password (không phải "ngay cạnh").
- tasks.md: thêm ca kiểm quyền sửa cờ (FR-005), cờ giữ nguyên (FR-026), activity (FR-002), `meta` của field (FR-030);
  file parity luôn nằm trong bộ rút gọn.

### Handoff checklist (design-system `qa/handoff-checklist.md`, lượt 2, 2026-12-01)

- Theme: chỉ component có sẵn (`PublicView`, `BoInput`, `BoButton`, `BoNotice`, `BoIcon`) và class của liên kết hủy ở trang
  cài TFA; không hex, không màu ngoài theme, không cặp màu mới ngoài bảng contrast.
- Layout: trang công khai §6 (card giữa trang); toggle trên form user nửa hàng, cột trái của hàng sau Password.
- Components: state disabled (nút lưu khi ô trống), loading (`aria-busy`), invalid (ô nhập lại), lỗi API (`role="alert"`).
- Dark mode: axe không vi phạm serious ở chế độ sáng và tối (browser test); E2E chụp ở chế độ sáng.
- Accessibility: nhãn nhìn thấy, lỗi nối bằng `aria-describedby`, `aria-invalid`; thứ tự Tab theo thứ tự nhìn thấy (mật
  khẩu mới, nhập lại, đăng xuất, lưu); Enter gửi form; không truyền đạt trạng thái chỉ bằng màu (chữ lỗi và icon).
- Câu hỏi mở: không còn (nhãn và vị trí toggle duyệt 2026-12-01).

## Assumptions

Mục ghi "chốt clarify" đã có câu trả lời của chủ dự án ở Clarifications; các mục còn lại là mặc định của spec.

- Đăng nhập bằng passkey khi cờ bật cũng bị đưa sang trang đổi mật khẩu (chốt clarify 2026-12-01 câu 2).
- Trang đổi mật khẩu không hỏi mật khẩu hiện tại: user vừa đăng nhập, phiên passkey không biết mật khẩu tạm (chốt
  clarify 2026-12-01 câu 3).
- Admin đặt bằng ô Password và toggle trên form user; không nút riêng, không hộp thoại, không sinh mật khẩu ngẫu nhiên
  (chốt clarify 2026-12-01 câu 1).
- Cờ theo đúng giá trị toggle lúc Save; đặt mật khẩu thường không tự bật hay tắt cờ (chốt clarify 2026-12-01 câu 1).
- Cờ và yêu cầu cài TFA cùng có hiệu lực: đổi mật khẩu trước (không hỏi ở clarify; chủ dự án duyệt 2026-12-01).
- Không luật quyền riêng cho cờ: ai có quyền sửa `directus_users` trên chính mình thì tự tắt được qua API; quyền tối
  thiểu của app không cho (chốt clarify 2026-12-01 câu 4).
- Cờ không tự tắt khi mật khẩu đổi bằng đường khác (FR-026): ít chỗ sửa code port nhất; hệ quả là user có thể phải đổi
  thêm một lần (chốt clarify 2026-12-01 câu 5).
- "Admin" trong spec là người có quyền sửa user đó theo policy, không riêng `admin_access`.
- Mật khẩu mới chỉ so với mật khẩu hiện tại, không so với các mật khẩu cũ hơn.
- Không giới hạn số lần thử ở trang đổi mật khẩu ngoài các giới hạn request chung đã có; user đã đăng nhập.
- Không `down`: gỡ tay bằng xóa cột, dòng `directus_fields` và dòng `20261201A` trong `backoffice_migrations`.
- Không ngưỡng benchmark riêng: tính năng không nằm trong scenario benchmark; SC giữ các ngưỡng hiện có.
- Không biện pháp chống giả mạo request riêng cho route ghi mới: như mọi route ghi dùng cookie phiên (`SESSION_COOKIE_*`,
  CORS) (sửa khi checklist 2026-12-01).
- Backoffice kiểm migration riêng lúc khởi động (cơ chế có sẵn của 022), nên 034 không định nghĩa hành vi khi DB thiếu
  cột (sửa khi checklist 2026-12-01).
- **Giới hạn đã chấp nhận** (gom lại khi checklist 2026-12-01): (1) API không chặn request của user có cờ bật; (2)
  Directus app không đọc cờ; (3) user có quyền sửa `directus_users` trên chính mình tự tắt được cờ; (4) mật khẩu tạm
  không có hạn dùng; (5) static token và access token JSON đã phát không bị thu hồi khi đặt mật khẩu tạm; (6) app không
  đọc được trạng thái thì cho qua; (7) flow và extension nhận dữ liệu của lần cập nhật user như mọi lần cập nhật khác
  (hành vi Directus). Điểm 1–4 chủ dự án chốt khi clarify và plan; điểm 5–7 chủ dự án xác nhận 2026-12-01 sau
  checklist.
- Ngoài phạm vi: hạn dùng của mật khẩu tạm, gửi mật khẩu qua email, lịch sử mật khẩu, đổi định kỳ, chặn trên Directus
  app, chặn ở API Backoffice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin đặt mật khẩu tạm cho một user trong dưới 30 giây từ lúc mở trang user, bằng một lần Save (kiểm tay theo quickstart, không test tự động).
- **SC-002**: User có cờ bật đổi xong mật khẩu và vào được app trong dưới 1 phút từ lúc đăng nhập, bằng chuột và bằng
  bàn phím (kiểm tay theo quickstart, không test tự động).
- **SC-003**: 100% lần mở một trang cần đăng nhập của app khi cờ bật đều về trang đổi mật khẩu; 0 trang làm việc hiện
  ra trước khi đổi (đo ở E2E `proxy-api`).
- **SC-004**: Sau khi đổi, mật khẩu tạm bị từ chối 100% lần đăng nhập; phiên đang dùng còn hiệu lực 100%; phiên khác của
  user mất hiệu lực 100%.
- **SC-005**: 0 user LDAP/SSO và 0 user ở cấu hình app trỏ vào Directus bị đưa vào trang đổi mật khẩu.
- **SC-006**: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả ngoài các điểm D-217.x.
- **SC-007**: Khởi tạo trên Postgres và SQLite thêm cột và chạy lại không lỗi; khởi động trên Postgres, MySQL và SQLite
  của CI không báo thiếu migration sau khi cột có; Directus trên cùng DB khởi động và sửa được user. MSSQL, Oracle,
  CockroachDB, MariaDB không đo ở 034: `nightly.yml` đang tắt lịch và chỉ chạy tay (sửa khi analyze 2026-12-01).
- **SC-008**: Trang đổi mật khẩu không có vi phạm axe mức serious trở lên ở E2E a11y.
