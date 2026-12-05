# Feature Specification: Quản lý phiên đăng nhập (xem và thu hồi phiên)

**Feature Branch**: `036-user-sessions` (làm trên `main` như 012–035, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE=036-user-sessions`)
**Created**: 2026-12-05
**Status**: Implemented 2026-12-05 (hai lượt trên `main`: 6cd775fc API, f53cc419 web; sửa sau CI a7bf2dd1 (docs API
của sáu route, DOMPurify 3.5.1, nạp image của kind trên ubuntu-26.04); CI 47409647046 và 47423677862 xanh, mỗi run
chạy lại một job flake; `benchmark-auth` 47423579531 không tệ hơn Directus quá 10%). Trước đó: spec và clarify
2026-12-05, 5 câu: hai cột thời điểm `bo_*`, không ghi activity, phiên đang dùng không thu hồi ở card, token không gắn
phiên xóa mọi phiên, chỉ admin và thấy IP; plan 2026-12-05; D-220, D-220.1, recipe Q-54 và bảy điểm của plan duyệt
2026-12-05; D-220.2 bỏ; tasks và analyze 2026-12-05, 11 phát hiện đã sửa; normalizer phiên của `auth/db-effects.ts` chủ
dự án chọn 2026-12-05. Chưa kiểm: xem bằng mắt card và hai hộp thoại ở 768/1024/1280 px, kiểm tay SC-001 và SC-009
(quickstart mục 1, 5; E2E đã chạy cùng luồng nhưng không đo thời gian của người dùng).
**Input**: User description: "Feature 036: quản lý phiên đăng nhập. Bối cảnh: Directus 11.17.4 lưu mỗi lần đăng nhập
thành một dòng directus_sessions [...] nhưng không có route hay màn nào cho người dùng xem hoặc thu hồi phiên; cách duy
nhất là đổi mật khẩu (xóa mọi phiên khác) hoặc đăng xuất từng thiết bị. Đây là tính năng chỉ của Backoffice (như 029,
034, 035). Mục tiêu: 1. User mở trang của mình thấy card "Sessions" sau card Passkeys [...]. 2. User thu hồi một phiên
khác [...] và có nút "Đăng xuất mọi phiên khác" [...]. 3. Admin mở trang của user khác thấy cùng card, thu hồi từng
phiên hoặc mọi phiên của user đó [...]. 4. Thiết bị bị thu hồi: request kế tiếp nhận 401 [...]. 5. Áp dụng cho mọi
provider [...]. 6. Token của phiên không bao giờ có trong câu trả lời, log hay activity [...]. 7. Trong thời gian
SESSION_REFRESH_GRACE_PERIOD một phiên có hai dòng [...]. 8. Khi API là Directus [...] card không hiện. [...] Khác biệt
với Directus ghi từ D-220 [...]. Ngoài phạm vi: thời điểm đăng nhập và lần dùng cuối của phiên [...], vị trí địa lý theo
IP, thông báo khi có đăng nhập mới, giới hạn số phiên cùng lúc, thu hồi access token JSON trước hạn, thu hồi static
token, thu hồi phiên của share, màn tương ứng trên Directus app." (bản đầy đủ: lệnh `/speckit.specify` của 036 trong
`SPECKIT-GUIDE.md` mục 6)

**Điều kiện trước `/speckit.plan`** (Governance):

- Không sửa constitution: hai cột `bo_*` mới trên `directus_sessions` (thời điểm đăng nhập, lần dùng cuối; clarify
  2026-12-05 câu 1) và dòng `directus_fields` của chúng đi qua migration riêng của Backoffice (Nguyên tắc II từ 3.2.0:
  cột `bo_*` trên bảng `directus_*` kèm dòng `directus_fields`, chỉ `up`, mọi vendor, chạy lại được; như `bo_passkey`
  của 029). Khác biệt API và giao diện ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt).
- Không dependency mới, không biến môi trường mới.
- Chủ dự án chọn làm feature này 2026-12-05 ("Chạy specify"). Nội dung của spec soạn 2026-12-04 là đề xuất; các lựa
  chọn được chốt ở clarify và duyệt sau plan ngày 2026-12-05 (mục Clarifications).
- Khác biệt D-220, D-220.1: chủ dự án kiêm tech lead duyệt 2026-12-05 sau `/speckit.plan` (D-220.2 bỏ khi clarify).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - User xem các phiên đăng nhập của mình (Priority: P1) 🎯 MVP

Một user đăng nhập Backoffice ở máy công ty, máy ở nhà và điện thoại. User mở trang của chính mình trong module Users và
thấy card "Sessions" nằm sau card Passkeys: mỗi phiên còn hạn là một dòng, có thiết bị, địa chỉ IP, nơi gửi request
(origin), thời điểm đăng nhập, lần dùng cuối và thời điểm hết hạn. Phiên đang dùng mang nhãn "Thiết bị này"; phiên tạo bằng passkey mang nhãn "Passkey".

**Why this priority**: không có danh sách thì không biết phiên nào để thu hồi; đây là nửa đầu của tính năng và tự nó đã
cho user biết tài khoản đang được dùng ở đâu.

**Independent Test**: một user đăng nhập ở hai trình duyệt, mở trang của mình ở trình duyệt thứ nhất và thấy đúng hai
dòng, dòng của trình duyệt đang dùng có nhãn "Thiết bị này".

**Acceptance Scenarios**:

1. **Given** user đang đăng nhập ở hai thiết bị, **When** mở trang của mình, **Then** card Sessions liệt kê đúng hai
   phiên, mỗi phiên có thiết bị, IP, origin, thời điểm đăng nhập, lần dùng cuối, thời điểm hết hạn.
2. **Given** danh sách đang hiện, **When** user nhìn dòng của phiên đang dùng, **Then** dòng đó có nhãn "Thiết bị này"
   và không có nút thu hồi.
3. **Given** một phiên được tạo bằng passkey (029), **When** danh sách hiện, **Then** dòng đó có nhãn "Passkey".
4. **Given** một phiên đã hết hạn, **When** danh sách hiện, **Then** phiên đó không có trong danh sách.
5. **Given** user chỉ có một phiên (phiên đang dùng), **When** mở trang, **Then** danh sách có một dòng và nút "Đăng xuất
   mọi phiên khác" không bấm được.
6. **Given** phiên đang dùng vừa được gia hạn (máy chủ đang giữ cả dòng cũ lẫn dòng mới của cùng một phiên trong vài
   giây), **When** danh sách hiện, **Then** phiên đó chỉ là một dòng.
7. **Given** danh sách đang hiện, **When** đọc nội dung trang và câu trả lời của máy chủ, **Then** không có token của
   bất kỳ phiên nào.
8. **Given** một phiên được tạo ở Directus (cùng DB) hoặc có từ trước khi cài 036, **When** danh sách hiện, **Then**
   thời điểm đăng nhập và lần dùng cuối của dòng đó ghi "Không rõ"; các cột khác hiện như thường.
9. **Given** một phiên của Backoffice vừa được gia hạn, **When** tải lại danh sách, **Then** thời điểm đăng nhập của nó
   không đổi và lần dùng cuối là thời điểm gia hạn.
10. **Given** user đăng nhập bằng LDAP hoặc SSO, **When** mở trang của mình, **Then** card hiện và liệt kê phiên như user
   local.
11. **Given** user chỉ dùng bàn phím hoặc trình đọc màn hình, **When** dùng card, **Then** đọc được mọi dòng và nhãn, tới
    được mọi nút.
12. **Given** danh sách chưa tải xong hoặc tải lỗi, **When** card hiện, **Then** có trạng thái đang tải hoặc thông báo
    lỗi, không hiện danh sách rỗng gây hiểu nhầm.

---

### User Story 2 - User thu hồi phiên của mình (Priority: P1)

User thấy một phiên không còn dùng (máy cũ, máy mượn) hoặc không nhận ra. User bấm thu hồi ở dòng đó, xác nhận trong hộp
thoại, và thiết bị kia bị đăng xuất. User cũng có nút "Đăng xuất mọi phiên khác" để giữ lại riêng phiên đang dùng.

**Why this priority**: đây là giá trị của tính năng: cắt quyền truy cập của một thiết bị mà không phải đổi mật khẩu.

**Independent Test**: user đăng nhập ở hai trình duyệt; ở trình duyệt một thu hồi phiên của trình duyệt hai; trình duyệt
hai bị đưa về trang đăng nhập ở lần điều hướng kế tiếp, trình duyệt một vẫn làm việc.

**Acceptance Scenarios**:

1. **Given** user có phiên ở thiết bị khác, **When** bấm thu hồi ở dòng đó và xác nhận, **Then** dòng biến mất khỏi danh
   sách và phiên đó không còn dùng được.
2. **Given** hộp thoại xác nhận đang mở, **When** user hủy, **Then** không có gì thay đổi.
3. **Given** phiên ở thiết bị B vừa bị thu hồi, **When** thiết bị B gửi request kế tiếp hoặc gia hạn phiên, **Then** bị
   từ chối như phiên hết hạn và app ở thiết bị B đưa về trang đăng nhập (theo cách app nhận biết phiên hết hiện nay).
4. **Given** user có ba phiên, **When** bấm "Đăng xuất mọi phiên khác" và xác nhận, **Then** chỉ còn phiên đang dùng,
   hai phiên kia không dùng được.
5. **Given** phiên định thu hồi vừa được gia hạn ở thiết bị kia (mã của nó đã đổi hoặc phiên đã hết), **When** user xác
   nhận thu hồi, **Then** app báo phiên không còn và tải lại danh sách; không phiên nào khác bị ảnh hưởng.
6. **Given** phiên bị thu hồi đang trong vài giây chuyển tiếp của lần gia hạn, **When** thu hồi xong, **Then** cả dòng
   cũ lẫn dòng mới của phiên đó đều mất: thiết bị kia không còn cách nào dùng tiếp.
7. **Given** user gửi thẳng yêu cầu thu hồi phiên đang dùng lên máy chủ, **When** máy chủ xử lý, **Then** bị từ chối với
   lý do rõ (dùng Sign Out); phiên đang dùng còn nguyên.
8. **Given** user thu hồi một phiên, **When** admin xem activity của user đó, **Then** không có dòng mới nào do lần thu
   hồi tạo ra.
9. **Given** user chỉ có quyền tối thiểu của app (không có quyền sửa `directus_users`), **When** thu hồi phiên của mình,
   **Then** vẫn làm được.
10. **Given** user thu hồi một phiên tạo ở Directus app (domain Directus, cùng DB), **When** thu hồi xong, **Then**
    Directus app ở thiết bị đó cũng bị đăng xuất.

---

### User Story 3 - Admin xem và thu hồi phiên của user khác (Priority: P2)

Một nhân viên báo mất máy hoặc nghỉ việc. Admin mở trang của user đó, thấy card Sessions với mọi phiên của user, thu hồi
từng phiên hoặc bấm "Đăng xuất mọi phiên" để user đó phải đăng nhập lại ở mọi nơi.

**Why this priority**: hôm nay admin chỉ có cách đổi mật khẩu của user hoặc khóa tài khoản; thu hồi phiên nhẹ hơn và
dùng được cho user LDAP/SSO, là những user Backoffice không đổi mật khẩu được.

**Independent Test**: admin mở trang của một user đang đăng nhập ở hai trình duyệt, bấm "Đăng xuất mọi phiên"; cả hai
trình duyệt của user đó bị đưa về trang đăng nhập; phiên của admin không đổi.

**Acceptance Scenarios**:

1. **Given** admin mở trang của user khác, **When** card Sessions hiện, **Then** liệt kê mọi phiên còn hạn của user đó;
   không dòng nào mang nhãn "Thiết bị này".
2. **Given** admin ở trang của user khác, **When** thu hồi một phiên và xác nhận, **Then** phiên đó không còn dùng được
   và dòng biến mất.
3. **Given** admin ở trang của user khác, **When** bấm "Đăng xuất mọi phiên" và xác nhận, **Then** user đó không còn
   phiên nào; phiên của admin không bị ảnh hưởng.
4. **Given** người không phải admin nhưng có quyền đọc và sửa `directus_users`, **When** mở trang của user khác,
   **Then** không thấy card Sessions; yêu cầu đọc hay thu hồi phiên của user khác gửi thẳng lên máy chủ bị từ chối.
5. **Given** admin thu hồi phiên của user khác, **When** xem activity, **Then** không có dòng mới nào do lần thu hồi tạo
   ra (như khi đổi mật khẩu xóa phiên hiện nay).
6. **Given** admin mở trang của chính mình, **When** dùng card, **Then** hành vi như US1 và US2 (có "Thiết bị này",
   không thu hồi phiên đang dùng, nút là "Đăng xuất mọi phiên khác").
7. **Given** user không tồn tại, **When** admin gọi đọc phiên của user đó, **Then** nhận câu trả lời "không có quyền
   hoặc không tồn tại" như các route user khác.

---

### User Story 4 - Trường hợp không áp dụng và an toàn (Priority: P2)

Danh sách phiên là thông tin nhạy cảm (IP, thiết bị) và thu hồi là hành động cắt quyền truy cập. Mọi đường không hợp lệ
phải bị từ chối mà không lộ thông tin, và app không được hiện card ở nơi nó không hoạt động.

**Why this priority**: tránh lộ thông tin và tránh card hỏng; không chặn MVP nhưng phải có trước khi phát hành.

**Independent Test**: gọi các chức năng của 036 bằng phiên share, không đăng nhập, mã phiên của người khác, và mở app
trỏ vào API Directus; kiểm tra không lộ gì và không có card hỏng.

**Acceptance Scenarios**:

1. **Given** người chưa đăng nhập hoặc phiên xem chia sẻ (share), **When** gọi chức năng của 036, **Then** bị từ chối.
2. **Given** user A biết mã phiên của user B, **When** A gọi thu hồi bằng mã đó trên phiên của mình, **Then** nhận cùng
   câu trả lời như với mã không tồn tại; phiên của B còn nguyên.
3. **Given** một phiên share (người xem liên kết chia sẻ), **When** bất kỳ danh sách nào hiện, **Then** phiên share
   không có trong đó và không thu hồi được qua 036.
4. **Given** app Backoffice trỏ vào API Directus, **When** mở trang user, **Then** card Sessions không hiện.
5. **Given** người gọi dùng access token dạng JSON hoặc static token (không gắn với phiên nào), **When** đọc danh sách
   của mình, **Then** nhận danh sách không có dòng nào là phiên hiện tại; "đăng xuất mọi phiên khác" xóa mọi phiên của
   user.
6. **Given** một access token dạng JSON đã phát từ phiên vừa bị thu hồi, **When** dùng token đó, **Then** còn dùng được
   tới khi hết hạn của nó (giới hạn đã chấp nhận, như đăng xuất và đổi mật khẩu của Directus); gia hạn bằng refresh
   token của phiên đó thì bị từ chối.
7. **Given** user có static token, **When** mọi phiên bị thu hồi, **Then** static token vẫn dùng được (không phải phiên).
8. **Given** câu trả lời của 036 phụ thuộc người gọi và phiên đang dùng, **When** hai phiên của cùng user đọc danh sách
   liền nhau, **Then** mỗi phiên thấy nhãn "Thiết bị này" ở đúng dòng của mình (câu trả lời không lấy từ cache dùng
   chung).

---

### User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2)

Backoffice và Directus dùng chung bảng phiên. Đọc và xóa dòng phiên từ Backoffice không được làm Directus lỗi hay trả
khác đi ở những chỗ không nằm trong bảng khác biệt.

**Why this priority**: điều kiện nền của dự án (Nguyên tắc II–V), không phải giá trị người dùng trực tiếp.

**Independent Test**: bộ đối chiếu của 036 ở profile parity; E2E ở ba cấu hình.

**Acceptance Scenarios**:

1. **Given** yêu cầu của 036 gửi tới Directus, **When** Directus trả lời, **Then** là "không tìm thấy" (D-220).
2. **Given** hai app cùng DB và một phiên bị thu hồi ở Backoffice, **When** cookie phiên hoặc refresh token của phiên đó
   được gửi tới từng app, **Then** cả hai app từ chối như nhau.
3. **Given** user đăng nhập ở Directus (cùng DB), **When** đọc danh sách ở Backoffice, **Then** phiên đó có trong danh
   sách.
4. **Given** Backoffice đã xóa một số dòng phiên, **When** Directus tiếp tục login, refresh, logout cho các phiên còn
   lại, **Then** chạy như trước.
5. **Given** bộ kiểm thử hiện có (đối chiếu, blackbox, E2E), **When** chạy sau 036, **Then** không test nào đổi kết quả
   ngoài các điểm trong bảng khác biệt.
6. **Given** DB chưa có hai cột thời điểm, **When** Backoffice khởi tạo hoặc nâng cấp, **Then** hai cột và hai dòng field
   được thêm; chạy lại không lỗi, không tạo dòng trùng.
7. **Given** hai cột đã có, **When** Directus trên cùng DB đăng nhập và gia hạn phiên, **Then** chạy như trước; dòng
   phiên Directus ghi có hai cột rỗng.

---

### Edge Cases

- Danh sách đang mở thì một phiên khác hết hạn hoặc tự đăng xuất: lần thu hồi dòng đó báo "phiên không còn" và danh sách
  tải lại; không coi là lỗi của hệ thống.
- Mã của một phiên đổi sau mỗi lần phiên đó gia hạn (plan R3: mã suy ra từ token): thu hồi bằng mã cũ báo "phiên
  không còn" (403 như FR-015, kể cả khi dòng cũ còn trong grace period), app tải lại danh sách và user thu hồi lại
  được ở dòng mới.
- Phiên gia hạn hai lần trong vài giây (tải lại trang hai lần) có ba dòng nối nhau qua token chuyển tiếp: danh sách
  hiện một dòng, thu hồi xóa cả ba, "đăng xuất mọi phiên khác" giữ cả ba nếu đó là phiên đang dùng (FR-005, FR-013;
  plan R4).
- Hai tab của cùng một phiên: cả hai thấy cùng dòng "Thiết bị này".
- User bấm "Đăng xuất mọi phiên khác" trong lúc một thiết bị khác đang đăng nhập mới: phiên tạo sau thời điểm xử lý còn
  lại; lần tải danh sách kế tiếp hiện nó.
- Admin bấm "Đăng xuất mọi phiên" của user khác trong khi user đó đang ở giữa một thao tác: request kế tiếp của user bị
  từ chối như phiên hết hạn; dữ liệu chưa lưu trong form của user đó mất như mọi lần hết phiên.
- User bị khóa (`suspended`) hoặc không còn hoạt động: các phiên của user vẫn có thể hiện với admin (dòng còn hạn trong
  DB) và admin thu hồi được; bản thân user không gọi được gì.
- User có rất nhiều phiên (đăng nhập bằng script nhiều lần): danh sách hiện tất cả phiên còn hạn; spec không đặt giới
  hạn số phiên (ngoài phạm vi); card hiện mọi phiên, không phân trang, bảng cuộn trong khung riêng
  (contracts/web.md, Q-54).
- Thông tin thiết bị rỗng hoặc lạ (client không gửi user agent, công cụ dòng lệnh): dòng vẫn hiện, phần thiết bị ghi
  "Không rõ" kèm chuỗi gốc nếu có.
- Một phiên đăng nhập ở Backoffice rồi được dùng ở Directus app (cùng cookie không xảy ra vì hai domain riêng từ 026;
  client API dùng refresh token thì có thể): Directus gia hạn kiểu refresh token giữ dòng nên thời điểm đăng nhập còn,
  lần dùng cuối không được cập nhật [Inference, parity kiểm: contracts/tests.md ca 5].
- IP rỗng hoặc là IP của proxy: hiện đúng giá trị đã lưu; 036 không suy ra vị trí.
- Phiên tạo bằng refresh token (client API, không phải app) cũng là một dòng và thu hồi được như phiên của app.
- Đổi mật khẩu, khóa user, đặt mật khẩu tạm (034): các luật có sẵn vẫn xóa phiên như hiện nay; danh sách phản ánh kết
  quả ở lần tải kế tiếp.
- Cờ "phải đổi mật khẩu" (034) hoặc mật khẩu hết hạn (035): user đang bị giữ ở trang đổi mật khẩu không tới được trang
  user nên không dùng card; chức năng của 036 gọi thẳng vẫn chạy (API không chặn, như 034).
- Đồng bộ môi trường (032): phiên không phải cấu hình, không thuộc đồng bộ.
- Flow và extension: 036 xóa dòng phiên trực tiếp như đăng xuất của Directus; không phát sự kiện mới (plan R5: đăng xuất
  hiện nay cũng không phát sự kiện nào).

## Requirements *(mandatory)*

### Functional Requirements

**Danh sách phiên**

- **FR-001**: Trang user của một user có sẵn PHẢI có card "Sessions" đặt sau card Passkeys, khi người xem là chính user
  đó hoặc là admin.
- **FR-002**: Danh sách PHẢI gồm mọi phiên còn hạn của user đó và chỉ của user đó; phiên hết hạn và phiên share KHÔNG
  thuộc danh sách.
- **FR-003**: Mỗi dòng PHẢI hiện: thiết bị (suy ra từ thông tin trình duyệt đã lưu), địa chỉ IP, origin, thời điểm đăng
  nhập, lần dùng cuối, thời điểm hết hạn; giá trị thiếu hiện là "Không rõ" (clarify 2026-12-05 câu 1).
- **FR-004**: Phiên mà người xem đang dùng PHẢI mang nhãn "Thiết bị này"; phiên tạo bằng passkey PHẢI mang nhãn
  "Passkey".
- **FR-005**: Một phiên PHẢI hiện đúng một dòng, kể cả trong khoảng chuyển tiếp của lần gia hạn khi máy chủ giữ hai dòng
  cho cùng một phiên.
- **FR-006**: Mỗi phiên PHẢI có một mã không bí mật để gọi thu hồi; từ mã KHÔNG suy ra được token.
- **FR-007**: Token của phiên (cả token chuyển tiếp) KHÔNG BAO GIỜ xuất hiện trong câu trả lời hay log của 036.
- **FR-008**: Danh sách PHẢI áp dụng cho user của mọi provider (local, LDAP, SSO).
- **FR-009**: Card PHẢI có trạng thái đang tải, rỗng và lỗi; khi thao tác thu hồi thất bại vì phiên không còn, card PHẢI
  tải lại danh sách.

**Thu hồi phiên của mình**

- **FR-010**: User PHẢI thu hồi được từng phiên khác của mình, sau một bước xác nhận.
- **FR-011**: User PHẢI có thao tác "Đăng xuất mọi phiên khác": xóa mọi phiên của user trừ phiên đang dùng, sau một
  bước xác nhận.
- **FR-012**: Phiên đang dùng KHÔNG thu hồi được qua 036 (không nút ở card; yêu cầu gửi thẳng bị từ chối với lý do rõ);
  user dùng Sign Out (chốt clarify 2026-12-05 câu 3).
- **FR-013**: Thu hồi một phiên PHẢI làm phiên đó mất hiệu lực hoàn toàn ở máy chủ: cookie phiên và refresh token của nó
  bị từ chối ở request kế tiếp, kể cả khi phiên đang trong khoảng chuyển tiếp của một hay nhiều lần gia hạn liền nhau.
- **FR-014**: User PHẢI thu hồi được phiên của mình mà không cần quyền sửa `directus_users`.
- **FR-015**: Thu hồi bằng mã không tồn tại, mã đã cũ hoặc mã của phiên thuộc user khác PHẢI nhận cùng một câu trả lời,
  không làm lộ mã đó có thật hay không.
- **FR-016**: Thu hồi phiên KHÔNG ghi dòng nào vào activity, kể cả khi admin thu hồi phiên của user khác (clarify
  2026-12-05 câu 2); dấu vết duy nhất là dòng phiên không còn.

**Admin và user khác**

- **FR-017**: Admin PHẢI xem được danh sách phiên của bất kỳ user nào, gồm cả IP và thiết bị (chốt clarify 2026-12-05 câu 5).
- **FR-018**: Admin PHẢI thu hồi được từng phiên của user khác và có thao tác "Đăng xuất mọi phiên" của user đó, mỗi
  thao tác sau một bước xác nhận.
- **FR-019**: Người không phải admin KHÔNG xem hay thu hồi được phiên của user khác, kể cả khi policy cho đọc và sửa
  `directus_users`; app không hiện card cho họ ở trang của user khác.
- **FR-020**: Khi admin dùng card ở trang của chính mình, luật của "phiên của mình" (FR-010–FR-012) PHẢI áp dụng.

**An toàn và phạm vi**

- **FR-021**: Mọi chức năng của 036 PHẢI từ chối người chưa đăng nhập và phiên share.
- **FR-022**: Câu trả lời của 036 KHÔNG được lấy từ hay ghi vào cache câu trả lời dùng chung (nội dung phụ thuộc người
  gọi và phiên đang dùng).
- **FR-023**: Thu hồi phiên KHÔNG thu hồi static token và KHÔNG làm access token dạng JSON đã phát hết hạn sớm; spec ghi
  đây là giới hạn đã chấp nhận, giống đăng xuất và đổi mật khẩu của Directus. (037: token có tên trong
  `backoffice_tokens` cũng không bị xóa khi thu hồi phiên; user xóa nó ở card API Tokens, specs/037-api-tokens.)
- **FR-024**: Thu hồi phiên của user LDAP/SSO chỉ kết thúc phiên ở Backoffice và Directus; 036 KHÔNG gọi nhà cung cấp
  đăng nhập (không hỏi ở clarify, duyệt 2026-12-05).
- **FR-025**: Người gọi không gắn với phiên nào (access token dạng JSON, static token) PHẢI đọc được danh sách của mình
  mà không dòng nào là phiên hiện tại; "đăng xuất mọi phiên khác" khi đó xóa mọi phiên của user (chốt clarify
  2026-12-05 câu 4). (037: người gọi bằng token có tên `bo_...` cũng không gắn phiên nên được xử lý như static token.)
- **FR-026**: 036 KHÔNG suy ra vị trí từ IP, không giới hạn số phiên, không gửi thông báo (Ngoài phạm vi).
- **FR-027**: Card PHẢI dùng được hoàn toàn bằng bàn phím, có nhãn và tên truy cập cho từng nút, hộp thoại xác nhận trả
  focus về đúng chỗ, không vi phạm a11y mức serious trở lên ở chế độ sáng và tối; chuỗi có ở en-US và vi-VN.

**Song song với Directus và kiểm thử**

- **FR-028**: Chức năng của 036 PHẢI nằm dưới tiền tố `/backoffice/` (D-189.6); Directus trả "không tìm thấy". Mọi
  endpoint khác PHẢI trả như Directus, trừ các điểm trong bảng khác biệt.
- **FR-029**: App PHẢI nhận biết máy chủ có chức năng của 036 hay không; khi không có (API là Directus) card KHÔNG hiện
  và không báo lỗi.
- **FR-030**: Directus trên cùng DB PHẢI login, gia hạn và đăng xuất bình thường sau khi Backoffice đọc và xóa dòng
  phiên; phiên tạo ở Directus PHẢI hiện và thu hồi được ở Backoffice.
- **FR-031**: Bảng "Khác biệt so với Directus" PHẢI theo dạng `tests/parity/src/spec-differences.ts` đọc được (FR-101
  của 001).
- **FR-032**: Dump của profile `bootstrap` PHẢI có hai cột mới và hai dòng field; Directus trên cùng DB PHẢI đăng nhập
  và gia hạn được khi hai cột có mặt. Bộ đối chiếu PHẢI có suite cho 036: Directus trả "không tìm thấy" ở chức năng mới; phiên thu hồi ở
  Backoffice bị cả hai app từ chối (cookie phiên và refresh token); phiên tạo ở Directus có trong danh sách; phiên share
  không có; mã của user khác không thu hồi được; token không có trong câu trả lời.
- **FR-033**: E2E PHẢI có spec cho 036 ở ba cấu hình: `proxy-api` (hai phiên của cùng user, phiên một thấy hai dòng, thu
  hồi phiên kia, phiên kia bị đưa về trang đăng nhập ở lần điều hướng kế), `proxy-directus` (card ẩn), `cors` (theo
  plan).
- **FR-034**: Trang hướng dẫn Users của tài liệu trong app (033) PHẢI có mục mới về phiên đăng nhập, ở tiếng Việt và
  tiếng Anh; phần API reference của tài liệu PHẢI có các chức năng mới kèm ai được gọi.

**Thời điểm đăng nhập và lần dùng cuối (clarify 2026-12-05 câu 1)**

- **FR-035**: `directus_sessions` PHẢI có hai cột thời điểm `bo_*` (thời điểm đăng nhập, lần dùng cuối), cho phép rỗng,
  thêm bằng migration riêng của Backoffice cùng dòng `directus_fields` của từng cột (ẩn, chỉ đọc, như `bo_passkey` của
  029); chỉ `up`, mọi vendor, chạy lại được. Tên cột: `bo_date_created`, `bo_last_used`; migration `20261205A` (plan R1).
- **FR-036**: Khi Backoffice tạo phiên (mọi cách đăng nhập của user, mọi provider), cả hai cột PHẢI nhận thời điểm đăng
  nhập.
- **FR-037**: Khi Backoffice gia hạn một phiên, thời điểm đăng nhập PHẢI giữ nguyên và lần dùng cuối PHẢI là thời điểm
  gia hạn, ở cả hai kiểu gia hạn (refresh token và cookie phiên). "Lần dùng cuối" trong 036 là lần đăng nhập hoặc gia
  hạn gần nhất tại Backoffice, không phải request gần nhất: 036 KHÔNG ghi DB ở mỗi request.
- **FR-038**: Phiên do Directus tạo, phiên có từ trước 036 và phiên bị Directus gia hạn kiểu cookie (Directus tạo dòng
  mới không có hai cột) có giá trị rỗng; app hiện "Không rõ" và mọi chức năng khác của 036 vẫn chạy trên các phiên đó.
  Phiên share không cần hai giá trị này.

### Key Entities

- **Session** (`directus_sessions`, có sẵn): một lần đăng nhập còn hiệu lực của một user; có token (bí mật, là khóa
  chính), user, thời điểm hết hạn, IP, thông tin trình duyệt, origin, liên kết share (nếu là phiên share), token chuyển
  tiếp của lần gia hạn, và dấu passkey của 029. 036 đọc và xóa, và thêm hai thuộc tính: thời điểm đăng nhập và lần dùng
  cuối (cột `bo_*`, rỗng với phiên của Directus).
- **Field** (`directus_fields`, có sẵn): thêm một dòng cho mỗi cột mới.
- **User** (`directus_users`, có sẵn): chủ của các phiên; không đổi cấu trúc.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-04 và 2026-12-05, chưa chạy thử. Mục ghi [Inference] là suy ra từ code, plan PHẢI có test xác
nhận.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Directus có danh sách hay thu hồi phiên không | Không. `directus_sessions` chỉ được dùng ở đăng nhập, gia hạn, đăng xuất, share, đổi mật khẩu, kiểm token và websocket; không controller nào đọc nó cho người dùng | grep `directus_sessions` trong `directus/api/src` 2026-12-05: `services/authentication.ts`, `services/users.ts`, `services/shares.ts`, `utils/verify-session-jwt.ts`, `services/graphql/schema/index.ts`, `websocket/*`, seed |
| 2 | Đọc qua `/items` hay GraphQL | Không được: `/items/directus_*` trả lỗi không có quyền; GraphQL system bỏ `directus_sessions` | `directus/api/src/controllers/items.ts:19`, `apps/api/src/controllers/items.controller.ts:41`, `apps/api/src/services/graphql/schema/index.ts:42`–`:47` |
| 3 | Cấu trúc bảng | `token` chuỗi 64 ký tự là khóa chính; `user`, `expires`, `ip`, `user_agent`, `origin`, `share`, `next_token`; không có thời điểm tạo hay lần dùng cuối. `bo_passkey` thêm ở 029 | `directus/api/src/database/seeds/12-sessions.yaml`, `libs/system-data/src/fields/sessions.yaml`, migration `20261101A` |
| 4 | Đăng nhập ghi phiên | Một dòng mỗi lần đăng nhập, rồi xóa mọi dòng hết hạn | `apps/api/src/services/authentication.service.ts:339`, `:350` |
| 5 | Gia hạn kiểu refresh token | Đổi `token` và `expires` của chính dòng đó: khóa chính đổi sau mỗi lần gia hạn | `authentication.service.ts:483` |
| 6 | Gia hạn kiểu phiên (cookie của app) | Dòng cũ nhận `next_token` và hạn ngắn `SESSION_REFRESH_GRACE_PERIOD` (mặc định `10s`), dòng mới được thêm với token mới: một phiên có hai dòng trong khoảng đó (FR-005, FR-013) | `authentication.service.ts:545`–`:603`, `libs/env/src/constants/defaults.ts:64` |
| 7 | Phiên bị xóa thì request thế nào | Token có claim `session` được kiểm theo dòng (`token`, `user`, `share`, `expires >= now`); không có dòng → từ chối. Token không có claim này không được kiểm theo dòng [Inference: access token dạng JSON còn dùng được tới hết `ACCESS_TOKEN_TTL`, mặc định `15m`] | `apps/api/src/utils/verify-session-jwt.ts`, `apps/api/src/utils/get-accountability-for-token.ts:28`–`:31`, `defaults.ts:52` |
| 8 | Biết phiên đang dùng | `accountability.session` có khi token mang claim `session`; mẫu "trừ phiên đang dùng" có sẵn | `get-accountability-for-token.ts:30`, `apps/api/src/services/users.service.ts:110` |
| 9 | Đăng xuất hiện nay làm gì | Gọi `logout` của provider, ghi activity `logout` trên `directus_users`, xóa dòng. `logout` của provider chỉ có một định nghĩa rỗng ở lớp gốc, không driver nào ghi đè | `authentication.service.ts:605`–`:635`, `apps/api/src/auth/auth.ts:66`; grep `async logout(` trong `apps/api/src/auth` 2026-12-05 |
| 10 | Cache câu trả lời | Cache dùng chung khóa theo user, không theo phiên (bài học 029); câu trả lời passkey tắt cache bằng một cờ của response | `apps/api/src/controllers/backoffice-passkeys.controller.ts:64`, `apps/api/src/middleware/passkey-session-cache-guard.ts` |
| 11 | Mẫu chức năng "của mình" và "của user khác, chỉ admin" dưới `/backoffice/` | Controller passkey của 029 | `apps/api/src/controllers/backoffice-passkeys.controller.ts` |
| 12 | Chỗ đặt card | Card Passkeys nằm ngoài card form của trang user, chỉ khi user có sẵn; nhận `userId`, `provider`, `isCurrentUser` | `apps/web/src/modules/users/routes/UserItemRoute.vue:476`–`:482`, `apps/web/src/modules/users/components/UserPasskeys.vue` |
| 13 | Nhận biết API là Directus | Probe một lần mỗi API URL, lỗi hay 404 = tắt (029) | `apps/web/src/composables/use-passkey-support.ts` |
| 14 | TTL mặc định của phiên | Refresh token `7d`, cookie phiên `1d` | `defaults.ts:55`, `:60` |
| 15 | Bộ đối chiếu đọc mã D | Bảng "Khác biệt so với Directus" (cột `Mã` đầu, `Gỡ ở` cuối); D-219.1 là mã mới nhất đã dùng | `tests/parity/src/spec-differences.ts` |
| 16 | Xóa dòng phiên từ Backoffice có ảnh hưởng Directus không | [Inference] Không: Directus tự xóa dòng trong đăng xuất, đổi mật khẩu và dọn phiên hết hạn; một dòng mất chỉ làm phiên đó bị từ chối. Kiểm bằng parity | `directus/api/src/services/authentication.ts`, `directus/api/src/services/users.ts` |

**Kết luận** [Inference]: Directus không phải làm gì; Redis, file, cấu hình Directus không đổi; DB thêm hai cột `bo_*`
trên `directus_sessions` và hai dòng `directus_fields` (clarify 2026-12-05 câu 1), Directus ghi dòng phiên không có hai
cột đó (cột cho phép rỗng); ngoài ra Backoffice chỉ đọc và xóa dòng `directus_sessions` như Directus vẫn làm.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–035). Cả hai
mã chủ dự án duyệt 2026-12-05; D-220.2 (dòng activity khi thu hồi) bỏ khi clarify 2026-12-05 câu 2, không dùng lại số.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-220 | Chức năng của 036 dưới `/backoffice/`: đọc và thu hồi phiên của mình; admin đọc và thu hồi phiên của user khác | 404 | Có: danh sách phiên còn hạn không kèm token (cũng là cách app nhận biết API là Backoffice); thu hồi một phiên, mọi phiên khác của mình, mọi phiên của user khác (chỉ admin); không vào cache dùng chung | Đề xuất 2026-12-04, chủ dự án chọn làm 2026-12-05 | khác (`doc`, duyệt 2026-12-05) | — |
| D-220.1 | Giao diện: card Sessions trên trang user | Không có | Card sau card Passkeys, chỉ khi API là Backoffice và người xem là chính user hoặc admin; khi API là Directus app gửi một yêu cầu nhận biết và nhận 404; bộ đối chiếu: entry `doc` | Cùng D-220 | khác (`doc`, duyệt 2026-12-05) | — |

**Cần xác nhận** (design owner, Nguyên tắc XII):

- Card Sessions ghép từ component có sẵn theo đúng card Passkeys của 029 (card ngoài form, bảng, chip nhãn, hộp thoại
  xác nhận, nút ở đầu card). Plan phải đọc `design-system/` trước; nếu thiếu mẫu cho bảng có chip "Thiết bị này" hoặc
  cho hàng nút "Đăng xuất mọi phiên khác" thì ghi thành câu hỏi mở, không tự chọn. Plan: recipe Q-54 ở `contracts/web.md` (ô "Thiết bị" hai dòng, nút
  ở đầu card), design owner duyệt 2026-12-05.
- Tên chuỗi: "Sessions" / "Phiên đăng nhập", "This device" / "Thiết bị này", "Sign out all other sessions" / "Đăng xuất
  mọi phiên khác", "Sign out all sessions" / "Đăng xuất mọi phiên" (trang của user khác); duyệt 2026-12-05. Nhãn cột thời điểm đăng nhập là "Signed In" / "Đăng
  nhập lúc", cùng nhãn field (analyze L3).

## Clarifications

Đã chốt trước khi viết spec:

- Chủ dự án 2026-12-05: làm feature này ("Chạy specify"). Lúc đó phạm vi và các lựa chọn còn là đề xuất; chúng được chốt ở các mục bên dưới.

### Session 2026-12-05 (chủ dự án, `/speckit.clarify`)

- Q: Card Sessions có cần hiện thời điểm đăng nhập và lần dùng cuối không (bảng không lưu)? → A: Có cả hai: thêm hai
  cột `bo_*` trên `directus_sessions` (FR-035–FR-038).
- Q: Thu hồi phiên có ghi một dòng vào Activity không? → A: Không ghi, kể cả khi admin thu hồi phiên của người khác
  (FR-016); D-220.2 bỏ.
- Q: Phiên đang dùng có thu hồi được ngay trong card không? → A: Không, dùng Sign Out; dòng "Thiết bị này" không có
  nút, yêu cầu gửi thẳng bị từ chối (FR-012).
- Q: Người gọi bằng access token JSON hoặc static token (không gắn phiên) gọi "đăng xuất mọi phiên khác" thì sao? → A:
  Xóa mọi phiên của user; danh sách không có dòng nào là "Thiết bị này" (FR-025).
- Q: Ai được xem và thu hồi phiên của user khác, và có thấy IP không? → A: Chỉ admin (`admin_access`), thấy đủ thiết
  bị, IP, origin (FR-017, FR-019).

Không hỏi ở phiên này (hết 5 câu), giữ mặc định của spec, duyệt cùng D-220 ngày 2026-12-05:

- Thiết bị hiện bằng tên trình duyệt và hệ điều hành rút từ chuỗi user agent, không thêm dependency.
- Thu hồi phiên của user LDAP/SSO không gọi nhà cung cấp (FR-024). Đọc code 2026-12-05: `logout` của provider chỉ có
  một định nghĩa rỗng ở lớp gốc, không driver nào ghi đè, nên hiện không có gì để gọi.

### Sửa câu chữ khi `/speckit.plan` (2026-12-05, research R1, R2, R3, R5, R7)

- **FR-015, US3 kịch bản 7, US4 kịch bản 2** (R5): "cùng một câu trả lời" là 403 `FORBIDDEN`, như route passkey của
  029 (bản nháp trong guide ghi 404); duyệt 2026-12-05.
- **FR-035** (R1): hai cột là `bo_date_created`, `bo_last_used`; migration `20261205A`.
- **FR-020** (R5): route của user khác gọi với id của chính người gọi chạy theo luật "phiên của mình".
- **Mã của phiên** (R3): sha256 của token tính lúc đọc, không thêm cột mã; phiên do Directus tạo cũng thu hồi được.
- **Edge Cases, flow và extension** (R5): đọc code: đăng xuất hiện nay không phát sự kiện nào; 036 cũng không.
- **Assumptions, lần dùng cuối** (R2): chỉ đổi khi đăng nhập và khi gia hạn; app gia hạn khi tải trang và trước khi
  cookie hết hạn, nên với `SESSION_COOKIE_TTL` mặc định `1d` một tab mở liên tục có thể trễ tới khoảng một ngày
  [Inference từ `apps/web/src/auth.ts:117` và `apps/web/src/api/sdk.ts:92`, chưa đo]; duyệt 2026-12-05.
- **Cần xác nhận** (R7): số recipe là Q-54 (Q-53 đã dùng ở 035).

### Duyệt 2026-12-05 (chủ dự án kiêm tech lead và design owner, sau `/speckit.plan`)

"Duyệt, chạy tasks":

- D-220, D-220.1 (loại `doc`).
- Recipe Q-54 và bảng chuỗi của `contracts/web.md`.
- Bảy điểm của plan.md: "dùng lần cuối" chỉ đổi khi đăng nhập và gia hạn; mã phiên lạ trả 403; mã của phiên là
  sha256 của token; recipe Q-54; thiết bị hiện bằng tên trình duyệt và hệ điều hành; thu hồi không gọi nhà cung cấp
  LDAP/SSO; sáu giới hạn đã chấp nhận ở Assumptions.

### Sửa khi `/speckit.analyze` (2026-12-05, 11 phát hiện, chủ dự án "Sửa cả 11 mục")

- **I1** (HIGH): một phiên gia hạn kiểu cookie nhiều lần trong grace period có nhiều dòng nối nhau (A → B → C).
  Thu hồi xóa cả chuỗi; mã của một dòng cũ (danh sách đã cũ) trả 403 như FR-015, không xóa gì. Edge Cases thêm một
  dòng; FR-013 ghi "một hay nhiều lần gia hạn liền nhau"; research R4, data-model, contracts/api.md, tasks T012, T014,
  T015 sửa theo.
- **I2** (HIGH): "Đăng xuất mọi phiên khác" giữ cả chuỗi của phiên đang dùng, dù người gọi dùng cookie mới hay cũ
  (bản trước xóa dòng cũ của chính phiên đó, một tab đang gửi request bằng cookie cũ có thể nhận 401).
- **M1**: parity có ca đọc danh sách bằng hai phiên liền nhau khi bật cache dùng chung (FR-022, US4 kịch bản 8).
- **M2**: E2E tạo cho user test một policy đọc và sửa `directus_users` để kiểm US3 kịch bản 4.
- **M3**: danh sách dài hiện hết, không phân trang, bảng cuộn trong khung riêng (Edge Cases, contracts/web.md).
- **M4**: chạy `benchmark-auth` một lần sau lượt 1 (đăng nhập và gia hạn ghi thêm hai cột).
- **L1, CQ1**: câu chữ "chờ duyệt" còn sót ở spec, plan, research, checklist đổi thành "duyệt 2026-12-05".
- **L2**: điều kiện "người xem là admin" của card chuyển sang task của US3 để có test trước code.
- **L3**: nhãn cột thời điểm đăng nhập là "Đăng nhập lúc", cùng nhãn field.
- **L4**: quickstart có lệnh chạy test browser của `UserSessions`.

### Handoff checklist (design-system `qa/handoff-checklist.md`, lượt 2, 2026-12-05)

- Theme: chỉ component có sẵn (`BoTable`, `BoDialog`, `BoButton`, `BoChip`, `BoNotice`, `BoIcon`) và class của card
  Q-47; `web:lint` (không hex, không màu ngoài theme, không chữ "Directus") xanh; không cặp màu mới (các cặp chữ
  gray-800/gray-700/gray-500 trên nền trắng, white/90 và gray-400 trên `white/0.03` là các cặp của card Passkeys).
- Layout: card ngay sau Passkeys, ngoài card form; bảng cuộn ngang trong khung riêng; browser test 20 phiên không làm
  card tràn cột.
- Components: đang tải (BoTable `loading`), rỗng (slot `empty`), lỗi tải (BoNotice danger + nút "Thử lại"), nút đầu
  card tắt khi không còn phiên để thu hồi, nút xác nhận `loading`; chip là chữ.
- Dark mode và accessibility: browser test axe sáng và tối của card (trang mình và trang admin), E2E axe sáng và tối;
  chỉ bàn phím mở và xác nhận hộp thoại; Esc đóng; focus về nút đã mở, dòng đã mất thì về nút đầu card, nút đó tắt
  thì về tiêu đề card (prop `fallbackFocus` mới của `BoDialog`); nút icon có `aria-label` nêu thiết bị.
- Chưa kiểm: xem bằng mắt ở 768/1024/1280 px với API thật; E2E ba cấu hình (T046) chỉ chạy ở CI.
- Câu hỏi mở: không còn.

## Assumptions

Mục ghi "chốt clarify" đã có câu trả lời của chủ dự án ở Clarifications; mục ghi "duyệt 2026-12-05" được duyệt sau
`/speckit.plan` (mục "Duyệt 2026-12-05" ở Clarifications); các mục còn lại là mặc định của spec.

- Hiện thời điểm đăng nhập và lần dùng cuối bằng hai cột `bo_*` mới; code port ở ba chỗ ghi dòng phiên (đăng nhập, hai
  kiểu gia hạn) bị sửa (chốt clarify 2026-12-05 câu 1). Lần dùng cuối chính xác tới lần gia hạn gần nhất.
- Không `down`: gỡ tay bằng xóa hai cột, hai dòng `directus_fields` và dòng migration trong `backoffice_migrations`.
- Backoffice kiểm migration riêng lúc khởi động (cơ chế có sẵn của 022), nên 036 không định nghĩa hành vi khi DB thiếu
  cột.
- Thu hồi không ghi activity (chốt clarify 2026-12-05 câu 2): admin cắt phiên của người khác không để lại dấu vết trong
  Activity; đây là giới hạn chủ dự án đã chọn.
- Người gọi không gắn với phiên: không dòng nào là "Thiết bị này", "đăng xuất mọi phiên khác" xóa hết (chốt clarify
  2026-12-05 câu 4).
- Phiên đang dùng không thu hồi ở card; dùng Sign Out để cookie ở trình duyệt cũng được xóa (chốt clarify 2026-12-05
  câu 3).
- Thiết bị hiện bằng tên trình duyệt và hệ điều hành rút từ chuỗi user agent, không thêm dependency; chuỗi đầy đủ xem
  được khi cần (không hỏi ở clarify, duyệt 2026-12-05).
- Admin thấy IP của user khác: admin đã đọc được IP ở activity (chốt clarify 2026-12-05 câu 5).
- Thu hồi phiên của user LDAP/SSO không gọi nhà cung cấp (không hỏi ở clarify, duyệt 2026-12-05); phiên ở nhà cung cấp còn thì user đăng nhập lại
  được ngay, đây là hành vi giống đăng xuất hiện nay.
- "Admin" trong spec là người có `admin_access`; không theo quyền trên `directus_users` (khác 034, vì danh sách phiên lộ
  IP và thu hồi cắt quyền truy cập) (chốt clarify 2026-12-05 câu 5).
- Mã của phiên đổi sau mỗi lần gia hạn (plan R3: sha256 của token, duyệt 2026-12-05); app xử lý bằng cách tải lại
  danh sách.
- Danh sách không tự làm mới theo thời gian; tải khi mở trang và sau mỗi thao tác.
- Không biện pháp chống giả mạo request riêng cho route ghi mới: như mọi route ghi dùng cookie phiên (như 034).
- Không ngưỡng benchmark riêng: tính năng không nằm trong scenario benchmark.
- **Giới hạn đã chấp nhận** (duyệt 2026-12-05; điểm 6 chốt khi clarify): (1) access token dạng JSON đã phát còn dùng được tới khi hết hạn;
  (2) static token không bị thu hồi; (3) Directus app không có màn này; (4) phiên ở nhà cung cấp LDAP/SSO không bị kết
  thúc; (5) thời điểm đăng nhập và lần dùng cuối rỗng với phiên do Directus tạo hoặc gia hạn kiểu cookie, và lần dùng
  cuối chỉ chính xác tới lần gia hạn gần nhất; (6) thu hồi không để lại dòng activity.
- Ngoài phạm vi: lần dùng cuối theo từng request, vị trí địa lý theo IP, thông báo khi có đăng nhập mới, giới hạn
  số phiên cùng lúc, thu hồi access token JSON trước hạn, thu hồi static token, thu hồi phiên share, màn tương ứng trên
  Directus app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: User tìm và thu hồi được một phiên của mình trong dưới 30 giây từ lúc mở trang của mình, bằng chuột và
  bằng bàn phím (kiểm tay theo quickstart).
- **SC-002**: 100% phiên bị thu hồi bị từ chối ở request kế tiếp dùng cookie phiên hoặc refresh token của phiên đó, ở cả
  Backoffice lẫn Directus trên cùng DB, kể cả khi thu hồi rơi vào khoảng chuyển tiếp của lần gia hạn.
- **SC-003**: Sau "Đăng xuất mọi phiên khác", phiên đang dùng còn hiệu lực 100% và 0 phiên khác của user còn dùng được.
- **SC-004**: 0 câu trả lời và dòng log của 036 chứa token của phiên; 0 dòng activity mới sau một lần thu hồi.
- **SC-005**: 0 lần người không phải admin đọc hay thu hồi được phiên của user khác; mã lạ và mã của người khác cho
  cùng một câu trả lời.
- **SC-006**: 0 phiên share xuất hiện trong danh sách; 0 card Sessions hiện ở cấu hình app trỏ vào Directus.
- **SC-007**: 0 test đối chiếu, blackbox và E2E hiện có đổi kết quả ngoài các điểm D-220.x.
- **SC-008**: Card Sessions và hộp thoại xác nhận không có vi phạm axe mức serious trở lên, ở chế độ sáng và tối.
- **SC-009**: Admin đăng xuất được mọi phiên của một user trong dưới 30 giây từ lúc mở trang của user đó (kiểm tay theo
  quickstart).
- **SC-010**: Khởi tạo trên Postgres và SQLite thêm hai cột và chạy lại không lỗi; khởi động trên Postgres, MySQL và
  SQLite của CI không báo thiếu migration; Directus trên cùng DB đăng nhập và gia hạn được. Các vendor khác không đo ở
  036 (`nightly.yml` chỉ chạy tay).
- **SC-011**: 100% phiên do Backoffice tạo có thời điểm đăng nhập; sau mỗi lần gia hạn ở Backoffice thời điểm đăng nhập
  không đổi và lần dùng cuối không sớm hơn lần gia hạn đó.
