# Feature Specification: Hành động mặc định của nút Save ở trang item

**Feature Branch**: `046-default-save-action` (làm trên `main` như 012–045, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action`)
**Created**: 2026-12-30
**Status**: Xong 2026-12-31, hai lượt trên `main`: migration và quyền đọc (`d73980d5`, CI 52824369423); trang item, Settings >
Project, tài liệu (`f63b5e2d`, CI 52834750611). Specify, clarify và plan 2026-12-30; D-252 đến D-252.4 và Q-67 duyệt 2026-12-30;
analyze 2026-12-31. Kết quả đo: [research.md](./research.md) "Mốc"
**Input**: User description: "Feature 046: hành động mặc định của nút Save ở trang item (default-save-action). Bối cảnh: ở
trang item của Content, nút Save chính luôn lưu rồi quay về danh sách; lưu rồi ở lại, lưu rồi tạo mới, lưu thành bản sao và
bỏ thay đổi nằm trong menu bên cạnh (và phím tắt). Người nhập liệu liên tục phải mở menu mỗi lần. Directus 12 (PR 27993) có
một cài đặt chọn hành động mặc định của nút Save; Backoffice làm hành vi tương đương [...]. Mục tiêu 1–15 [...]. Khác biệt với
Directus ghi từ D-252 [...]. Ngoài phạm vi: cài đặt theo collection, theo user, theo role hay policy; nhớ hành động vừa dùng
lần trước; đổi phím tắt; hành động mặc định cho drawer và cho nút lưu của phiên bản; đồng bộ với cột default_save_action của
Directus 12." (bản đầy đủ: khối `/speckit.specify` trong `docs/speckit/046-default-save-action.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- [Inference] Không sửa constitution (3.6.1): cột mới là cột `bo_*` trên bảng `directus_*`, thêm bằng migration riêng của
  Backoffice kèm dòng `directus_fields` (Nguyên tắc II, VII). Không route mới, không biến môi trường, không dependency mới.
  `/speckit.plan` kiểm lại ở Constitution Check.
- Chủ dự án đã chốt ngày 2026-12-29: cài đặt cho cả dự án, một giá trị cho mọi collection và mọi người dùng, sửa ở
  Settings > Project. Năm câu khác chốt ở `/speckit.clarify` ngày 2026-12-30 (mục "Clarifications").
- D-252 đến D-252.4: chủ dự án kiêm tech lead duyệt ngày 2026-12-30 (Nguyên tắc X); D-252.4 khi checklist.
- Giao diện theo recipe Q-67 (Nguyên tắc XII): chủ dự án kiêm chủ thiết kế duyệt cả năm câu theo đề xuất ngày 2026-12-30
  ([contracts/web.md](./contracts/web.md) §6).
- Câu có nhãn [Inference] dựa trên đọc code, chưa chạy thử. Câu ghi "đo" kèm ngày đã chạy thử, với bản nháp của migration (số đo
  đầy đủ ở [research.md](./research.md)).

Trong spec này, "hành động thật sự" là hành động nút Save chính sẽ chạy sau khi áp dụng các trường hợp lùi về (FR-008). Tên
ba hành động trên giao diện dùng chuỗi có sẵn của app:

| Giá trị lưu | en-US | vi-VN |
|-------------|-------|-------|
| `save-and-quit` | Save and Quit | Lưu và thoát |
| `save-and-stay` | Save and Stay | Lưu và Tiếp Tục Sửa Đổi |
| `save-and-create-new` | Save and Create New | Lưu và Tạo Mới |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nút Save chạy hành động mà dự án đã chọn (Priority: P1) 🎯 MVP

Đội nhập liệu tạo hàng chục item liên tiếp. Hiện nay mỗi lần lưu xong app quay về danh sách, họ phải mở menu cạnh nút Save để
chọn "Save and Create New". Admin vào Settings > Project, chọn hành động mặc định là lưu rồi tạo mới. Từ đó người nhập liệu
chỉ bấm Save: item được lưu và form trống mở ra ngay.

**Why this priority**: Đây là toàn bộ giá trị của feature. Làm riêng story này đã bỏ được thao tác mở menu.

**Independent Test**: Admin đặt từng giá trị trong ba giá trị; với mỗi giá trị, một người dùng không phải admin mở một item,
sửa, bấm Save, rồi kiểm app đang ở trang nào và item đã lưu chưa.

**Acceptance Scenarios**:

1. **Given** mặc định là lưu rồi tạo mới, **When** người dùng điền form item mới và bấm Save, **Then** item được lưu, form tạo
   mới trống mở ra và focus ở ô nhập đầu tiên.
2. **Given** mặc định là lưu rồi tạo mới, **When** người dùng sửa một item đã có và bấm Save, **Then** thay đổi được lưu và
   form tạo mới của cùng collection mở ra.
3. **Given** mặc định là lưu rồi ở lại, **When** người dùng sửa một item đã có và bấm Save, **Then** thay đổi được lưu, app ở
   lại trang item đó, form hiện dữ liệu vừa lưu.
4. **Given** mặc định là lưu rồi ở lại, **When** người dùng lưu một item mới, **Then** app chuyển sang trang của item vừa tạo.
5. **Given** mặc định là lưu rồi quay về danh sách, **When** người dùng bấm Save, **Then** app quay về danh sách như hiện nay.
6. **Given** một trong ba giá trị, **When** người dùng di chuột lên nút Save hoặc trình đọc màn hình đọc nút, **Then** tên và
   tooltip nêu hành động sẽ chạy (FR-009).
7. **Given** một trong ba giá trị và form có lỗi (thiếu trường bắt buộc, hoặc API từ chối), **When** người dùng bấm Save,
   **Then** app ở lại trang, lỗi hiện như hiện nay và mọi thay đổi đang gõ còn nguyên.
8. **Given** admin vừa lưu cài đặt mới ở Settings > Project, **When** admin mở một item trong cùng tab, **Then** nút Save theo
   giá trị mới mà không phải tải lại trang hay đăng nhập lại.
9. **Given** người dùng vừa lưu rồi tạo mới và form trống đã mở, **When** họ bấm Save thêm lần nữa mà chưa nhập gì, **Then** nút đang
   tắt và không có item nào được tạo; khi họ sửa một trường thì nút bật lại.
10. **Given** một lần lưu đang chạy, **When** người dùng bấm nút, chọn một mục lưu trong menu hoặc nhấn phím tắt, **Then** app không gửi
    thêm lần lưu nào.

---

### User Story 2 - Menu cạnh nút Save có đủ các cách lưu còn lại (Priority: P1)

Mặc định của dự án là lưu rồi tạo mới, nhưng lần này người dùng muốn lưu xong rồi về danh sách. Họ mở menu cạnh nút Save và
chọn "Save and Quit". Menu không có mục trùng với việc nút chính đang làm.

**Why this priority**: Khi mặc định không còn là quay về danh sách, không có mục này thì người dùng không còn cách "lưu rồi về
danh sách" nào trên giao diện. US1 không phát hành được nếu thiếu US2.

**Independent Test**: Với từng hành động thật sự, mở menu và so danh sách mục với bảng ở FR-012, rồi chạy từng mục.

**Acceptance Scenarios**:

1. **Given** hành động thật sự là lưu rồi tạo mới, **When** mở menu, **Then** có "Save and Quit" và "Save and Stay", không có
   "Save and Create New".
2. **Given** hành động thật sự là lưu rồi ở lại, **When** mở menu, **Then** có "Save and Quit" và "Save and Create New", không
   có "Save and Stay".
3. **Given** chưa chọn cài đặt, **When** mở menu, **Then** menu có đúng các mục như hiện nay, không có "Save and Quit"; tên
   của nút chính là "Save and Quit".
4. **Given** menu có "Save and Quit", **When** chọn mục đó bằng chuột hoặc bàn phím, **Then** item được lưu và app về danh sách.
5. **Given** bất kỳ giá trị nào, **When** nhấn Ctrl/Cmd + S hoặc Ctrl/Cmd + Shift + S, **Then** app lưu rồi ở lại, hoặc lưu rồi
   tạo mới, đúng như hiện nay.

---

### User Story 3 - Nút Save vẫn chạy đúng khi không làm được hành động mặc định (Priority: P2)

Mặc định của dự án là lưu rồi tạo mới. Một biên tập viên chỉ có quyền sửa, không có quyền tạo; một người khác mở collection
singleton "Cấu hình trang chủ". Cả hai bấm Save và không gặp lỗi hay trang trống: item được lưu, app làm như trước feature này.

**Why this priority**: Một giá trị áp dụng cho mọi collection và mọi người, nên các trường hợp này xảy ra ngay khi admin đổi
cài đặt. Không xử lý thì người dùng bị đưa tới form mà họ không được phép dùng.

**Independent Test**: Đặt mặc định là lưu rồi tạo mới; lưu item bằng người không có quyền tạo, lưu một singleton, và lưu item
khi giá trị cài đặt trống, lạ hoặc thiếu.

**Acceptance Scenarios**:

1. **Given** mặc định là lưu rồi tạo mới và người dùng không có quyền tạo ở collection đó, **When** họ sửa item và bấm Save,
   **Then** item được lưu, app về danh sách, và tên của nút là "Save and Quit".
2. **Given** bất kỳ giá trị nào và collection singleton, **When** bấm Save, **Then** item được lưu, app ở lại trang, không có
   menu cạnh nút, và tên của nút vẫn là "Save".
3. **Given** cột có một giá trị không thuộc ba giá trị, **When** mở trang item, **Then** app làm như khi chưa chọn, không báo
   lỗi.
4. **Given** câu trả lời của API không có cài đặt này, **When** mở và lưu item, **Then** app làm như khi chưa chọn, không báo
   lỗi và không có lỗi ở console.
5. **Given** mặc định là lưu rồi ở lại và người dùng tạo được item nhưng không đọc được item vừa tạo (ví dụ chỉ được đọc bài đã
   xuất bản), **When** họ lưu item mới, **Then** app báo đã tạo và về danh sách, không mở trang "không tìm thấy".

---

### User Story 4 - Dùng chung DB với Directus và chuyển cấu hình sang môi trường khác (Priority: P3)

Đội vận hành chạy Backoffice cạnh Directus trên một DB. Sau khi nâng cấp, Directus chạy như trước. Admin chọn cài đặt ở UAT
rồi dùng Environment Sync đưa sang production cùng các cài đặt khác của dự án.

**Why this priority**: Nguyên tắc II và IV. Không có giao diện mới nhưng là điều kiện để phát hành.

**Independent Test**: Chạy migration trên DB dùng chung, mở và lưu form Project Settings ở Directus app, rồi so hai môi trường
bằng Environment Sync.

**Acceptance Scenarios**:

1. **Given** DB đã chạy migration, **When** admin mở và lưu form Project Settings ở Directus app, **Then** form lưu được, và nút
   Save ở trang item của Directus app không đổi hành vi.
2. **Given** hai môi trường Backoffice có giá trị khác nhau, **When** admin so nhóm Settings bằng Environment Sync, **Then** cài
   đặt này là một dòng khác nhau, áp dụng được như các dòng khác của nhóm.
3. **Given** app Backoffice chạy với API Directus trên DB đã chạy migration và cài đặt là lưu rồi ở lại, **When** người dùng
   bấm Save ở trang item, **Then** app lưu rồi ở lại, như khi API là Backoffice.
4. **Given** DB đã chạy migration, **When** migration chạy lại hoặc hai tiến trình cùng chạy, **Then** không có lỗi, không có cột
   hay dòng thừa.
5. **Given** một file snapshot schema tạo trước feature này, **When** áp dụng file đó ở Backoffice, **Then** cột của cài đặt này
   còn nguyên.

### Edge Cases

**Lưu**

- Bấm hoặc nhấn lưu lần nữa trong lúc một lần lưu đang chạy: bị bỏ qua (FR-011). Bấm lần nữa khi form trống đã mở ra: không tạo
  item trống (FR-011a).
- Mất kết nối hoặc API báo lỗi: app ở lại trang với mọi giá trị của cài đặt, thay đổi còn nguyên. Nếu API đã lưu xong rồi mới mất kết
  nối, app không biết điều đó và lưu lại sẽ tạo item thứ hai. Đây là giới hạn có từ trước, feature này không đổi.
- Lưu rồi tạo mới khi đang ở form tạo mới: sau khi API xác nhận đã lưu, form về trạng thái trống, không giữ giá trị vừa nhập.
- Lưu rồi ở lại một item đã có mà sau khi sửa người dùng không còn đọc được: item đã lưu; lời báo đã lưu vẫn hiện, còn
  trang hiện như khi chọn "Save and Stay" trong menu hiện nay, không về danh sách (FR-007a chỉ cho item mới).
- Mở item từ một bookmark: lưu rồi quay về danh sách trở lại bookmark đó như hiện nay. [Inference, đọc code] Sau khi lưu rồi tạo
  mới, hoặc lưu item mới rồi ở lại, nút quay lại mở danh sách thường, như hai mục cùng tên trong menu hiện nay; feature này
  không đổi.
- Collection có khóa chính nhập tay, bật xem trước (live preview), hoặc bật lưu trữ: chạy như mục cùng tên trong menu hiện nay.

**Cài đặt**

- Admin xóa lựa chọn (đặt về trống): trở lại như chưa chọn.
- Admin đổi cài đặt trong lúc người khác đang mở một item: nút và hành động của tab đó không đổi giữa chừng (FR-015).
- Người dùng có hai vai trò, một vai trò có quyền tạo: quyền tạo tính như chỗ ẩn mục "Save and Create New" hiện nay.
- Đang ở một phiên bản của item: nút lưu của phiên bản không theo cài đặt; quay về bản chính thì nút Save lại theo cài đặt.

**DB**

- Directus app hoặc API ghi một chuỗi khác ba giá trị: API nhận như mọi ô chọn khác, không thêm luật kiểm; app coi như chưa
  chọn (FR-010). Ô cài đặt hiện nguyên chuỗi đó; chọn lại hoặc bỏ chọn thì sửa được.
- Sau này nâng DB dùng chung lên Directus 12: hai cài đặt cùng tồn tại, không đồng bộ (D-252.3).

## Requirements *(mandatory)*

### Functional Requirements

**Cài đặt**

- **FR-001**: Dự án PHẢI có một cài đặt "hành động mặc định khi lưu" với đúng ba giá trị: `save-and-quit`, `save-and-stay`,
  `save-and-create-new`. Cài đặt có thể để trống, nghĩa là chưa chọn.
- **FR-002**: Cài đặt là một giá trị cho cả dự án, áp dụng cho mọi collection và mọi người dùng.
- **FR-003**: Admin PHẢI chọn, đổi và xóa được giá trị ở Settings > Project (trang này chỉ mở cho admin). Người khác có quyền sửa
  `directus_settings` đổi được qua API. Feature không thêm luật quyền riêng.
- **FR-004**: Khi DB đã có cột, ô cài đặt PHẢI hiện đúng một lần trong form Project; DB chưa có cột thì không có ô. Ô chỉ cho chọn ba
  giá trị hoặc để trống, có nhãn và ghi chú giải thích ở en-US và vi-VN, ghi chú được nối với ô cho trình đọc màn hình. Tên ba lựa
  chọn dùng cùng chữ với nút Save và menu. Vị trí và dạng của ô theo Q-67.
- **FR-005**: Mọi người dùng app PHẢI đọc được giá trị này, kể cả người chỉ có quyền tối thiểu để vào app. API Backoffice chỉ cho
  người đó đọc một danh sách field của `directus_settings` (D-262, spec 004), nên field mới PHẢI được thêm vào danh sách đó.

**Nút Save của trang item**

- **FR-006**: Ở trang item của Content (không ở phiên bản), bấm nút Save chính PHẢI chạy hành động thật sự.
- **FR-007**: Mỗi hành động chạy từ nút chính PHẢI có cùng kết quả với mục cùng tên của menu hoặc của nút Save hiện nay: request
  gửi đi, trang mở ra sau khi lưu, chỗ nhận focus, lời báo. Ngoại lệ là FR-007a, FR-011 và FR-011a, áp dụng cho cả nút, menu và phím tắt.
- **FR-007a**: Khi lưu rồi ở lại một item mới mà API không trả lại item vừa tạo (người dùng không được đọc nó), app PHẢI báo đã
  tạo và về danh sách, không mở trang không tồn tại. Áp dụng cho mọi cách chạy hành động này: nút chính, menu, phím tắt. Item đã
  có thì giữ như mục "Save and Stay" hiện nay.
- **FR-008**: Hành động thật sự PHẢI theo bảng sau. "Tạo được" là điều kiện mà menu hiện nay dùng để hiện "Save and Create New".

  | Giá trị của cài đặt | Collection thường, tạo được | Collection thường, không tạo được | Singleton |
  |---------------------|-----------------------------|-----------------------------------|-----------|
  | trống, lạ hoặc thiếu | lưu rồi quay về danh sách | lưu rồi quay về danh sách | lưu, ở lại trang (như hiện nay) |
  | `save-and-quit` | lưu rồi quay về danh sách | lưu rồi quay về danh sách | lưu, ở lại trang (như hiện nay) |
  | `save-and-stay` | lưu rồi ở lại | lưu rồi ở lại | lưu, ở lại trang (như hiện nay) |
  | `save-and-create-new` | lưu rồi tạo mới | lưu rồi quay về danh sách | lưu, ở lại trang (như hiện nay) |

- **FR-009**: Tên trợ năng của nút Save PHẢI là tên của hành động thật sự, kể cả khi chưa chọn cài đặt ("Save and Quit") và khi nút
  đang tắt vì chưa có gì để lưu. Tooltip là tên đó, kèm phím tắt khi hành động có phím (FR-013), ví dụ "Save and Stay (Ctrl+S)". Hai
  ngoại lệ, áp dụng cho cả tên và tooltip: singleton giữ "Save" vì lưu xong không rời trang; người không có quyền lưu thấy "Not
  Allowed" như hiện nay. Tên và hành động PHẢI luôn lấy từ cùng một kết quả của FR-008. Quyền tạo chưa nạp xong thì tính như không
  tạo được.
- **FR-010**: Khi giá trị trống, không thuộc ba giá trị, hoặc không có trong câu trả lời của API (DB chưa có cột, cài đặt chưa nạp
  được), app PHẢI làm như chưa chọn và không báo lỗi.
- **FR-011**: App chỉ được rời trang hoặc xóa trống form sau khi API xác nhận đã lưu. Lưu không thành công, vì lỗi kiểm dữ liệu, lỗi
  API hay mất kết nối, thì app PHẢI ở lại trang và giữ mọi thay đổi chưa lưu, với mọi giá trị của cài đặt. Trong lúc một lần lưu đang
  chạy, nút chính, các mục lưu của menu (gồm "Save as Copy") và phím tắt PHẢI bị bỏ qua. "Đang chạy" tính từ lúc bắt đầu lưu tới khi trang
  đã chuyển xong, hoặc tới khi lưu lỗi. Lưu của phiên bản không đổi (FR-024).
- **FR-011a**: Sau khi lưu rồi tạo mới, bằng nút chính, menu hay phím tắt, nút Save của form vừa mở PHẢI tắt và phím tắt không lưu gì,
  cho tới khi form có thay đổi. Mở form tạo mới theo cách khác thì giữ như hiện nay: lưu được ngay với giá trị mặc định.

**Menu cạnh nút Save**

- **FR-012**: Menu PHẢI có đúng các mục sau, theo hành động thật sự:

  | Hành động thật sự | Save and Quit | Save and Stay | Save and Create New | Save as Copy | Discard All Changes |
  |-------------------|---------------|---------------|---------------------|--------------|---------------------|
  | lưu rồi quay về danh sách | không | có | có, khi tạo được | như hiện nay | có |
  | lưu rồi ở lại | có | không | có, khi tạo được | như hiện nay | có |
  | lưu rồi tạo mới | có | có | không | như hiện nay | có |

  "Save and Quit" đứng đầu menu; các mục khác giữ thứ tự hiện nay. "Như hiện nay": ẩn khi item mới hoặc không có quyền tạo.
  Singleton không có menu.
- **FR-013**: Phím tắt PHẢI giữ nguyên với mọi giá trị: Ctrl/Cmd + S lưu rồi ở lại, Ctrl/Cmd + Shift + S lưu rồi tạo mới, và ba
  phím của phiên bản. "Save and Quit" không có phím tắt mới.

**Khi nào app đọc cài đặt**

- **FR-014**: App đọc cài đặt cùng lúc với các cài đặt khác của dự án: khi mở app, tải lại trang, đăng nhập, và ngay sau khi người
  dùng lưu Settings > Project trong tab đó. Mở trang item KHÔNG gửi thêm request.
- **FR-015**: Giá trị mới PHẢI có hiệu lực: trong tab vừa đổi, từ lần mở trang item kế tiếp; ở các tab và người dùng khác, từ lần
  mở app hoặc tải lại trang kế tiếp. Không ai phải đăng nhập lại. Giới hạn có sẵn của mọi cài đặt dự án (đo 2026-12-30 ở cả hai
  API): khi response cache bật mà `CACHE_AUTO_PURGE` tắt (mặc định), trang vừa tải lại có thể nhận giá trị cũ, lâu nhất bằng
  `CACHE_TTL` (mặc định 5 phút). Người chỉ có app access ở API Backoffice không bị.

**DB, API và chạy cạnh Directus**

- **FR-016**: Giá trị PHẢI lưu ở cột `directus_settings.bo_default_save_action`: chuỗi, cho phép null, không có giá trị mặc định;
  null là chưa chọn. Giá trị ghi vào là đúng ba chuỗi của FR-001.
- **FR-017**: Cột và dòng `directus_fields` của nó PHẢI được thêm trong cùng một migration riêng của Backoffice, chỉ có chiều lên,
  chạy được trên mọi vendor của Nguyên tắc II, chạy lại được, và an toàn khi hai tiến trình cùng chạy.
- **FR-018**: Dòng `directus_fields` PHẢI làm field hiện thành ô chọn ba giá trị, có nhãn en-US và vi-VN. Ghi chú của một field
  không có bản dịch riêng trong bảng này (đã gặp ở 034), nên ghi chú hai ngôn ngữ của FR-004 nằm trong chuỗi của app web và
  cột ghi chú để trống. Directus app KHÔNG ĐƯỢC hiện khóa dịch thô (chuỗi `$t:...`).
- **FR-019**: Feature KHÔNG ĐƯỢC thêm hay đổi route, biến môi trường, dependency, và không thêm luật kiểm giá trị ở API.
- **FR-020**: Áp dụng một snapshot schema tạo trước feature này KHÔNG ĐƯỢC xóa cột: cột mới PHẢI vào danh sách cột `bo_*` được
  giữ lại (D-267, spec 006).
- **FR-021**: Environment Sync PHẢI đọc, so và áp dụng cài đặt này như các field khác của nhóm Settings.
- **FR-022**: App Backoffice chạy với API Directus trên DB đã có cột PHẢI không lỗi; nút Save theo giá trị trong cột, vì Directus
  trả cột đó như một field thường. App KHÔNG hỏi API có phải Backoffice hay không để quyết định.
- **FR-023**: Các điểm sau PHẢI được đo và ghi vào `research.md` trước khi viết phần phụ thuộc: (a) Directus app 11.17.4 hiện
  field ở đâu, dạng gì trong Project Settings, và lưu form có lỗi không; (b) `GET /settings` ở hai app, với admin và với người
  chỉ có quyền tối thiểu; (c) migration trên Postgres, SQLite, MySQL; (d) cột mới có trong kết quả đọc và so của Environment
  Sync. Đã đo đủ ở `/speckit.plan` ngày 2026-12-30 với bản nháp của migration; lượt implement giữ chúng dưới dạng test. Kết quả của
  test khác `research.md` thì dừng và báo chủ dự án.

**Phạm vi không đổi**

- **FR-024**: Các chỗ sau PHẢI giữ nguyên hành vi, tên nút và các mục menu: nút lưu của phiên bản; trang file, user, role, role
  Public, policy, translation; drawer sửa item của field quan hệ; sửa hàng loạt; layout Spreadsheet.
- **FR-025**: Khi chưa chọn cài đặt, request và điều hướng của trang item PHẢI giống hệt trước feature này. Ba ngoại lệ áp dụng với mọi
  giá trị: FR-007a (item mới không đọc lại được), FR-011 (bỏ qua lệnh lưu khi đang lưu), FR-011a (form vừa mở lại chưa lưu được).

**Chung**

- **FR-026**: Mọi chuỗi mới PHẢI có bản en-US và vi-VN.
- **FR-027**: Trang hướng dẫn Content trong tài liệu của app (033) PHẢI nói về cài đặt này ở cả hai ngôn ngữ: ba giá trị, chỗ đổi,
  khi nào có hiệu lực (gồm giới hạn của response cache), hai trường hợp lùi về, và bảng phím tắt lưu của trang item; đoạn cũ về mũi
  tên cạnh nút lưu sửa theo. Ảnh cũ có nút Save mà hình đã đổi thì chụp lại. Chữ "Directus" không xuất hiện trong đó.
- **FR-028**: Giao diện PHẢI theo recipe Q-67 đã duyệt ([contracts/web.md](./contracts/web.md) §6).
- **FR-029**: Nút, menu và ô cài đặt (gồm việc bỏ chọn) PHẢI dùng được bằng bàn phím. Sau khi lưu rồi ở lại bằng bàn phím, phím Tab đi
  tiếp từ chỗ nút Save, không quay về đầu trang. Tên của nút đổi thì vẫn là nút đó, focus giữ nguyên. Khi trang không đổi sau khi lưu,
  trình đọc màn hình PHẢI đọc được lời báo đã lưu. Độ tương phản đạt WCAG AA ở sáng và tối.
- **FR-030**: Trang item và form Project PHẢI dùng được ở 360 px và màn hình cảm ứng (D-243): trang không cuộn ngang, nút Save cao ít
  nhất 40 px và chữ nhìn thấy trên nút trùng với tên trợ năng, kể cả với tên hành động dài nhất ở cả hai ngôn ngữ.
- **FR-031**: Test PHẢI có:
  - unit cho migration (thêm cột và dòng `directus_fields`, chạy lại) và cho hàm chọn hành động (mọi ô của bảng FR-008);
  - component cho trang item và menu (nút chạy đúng hành động, đúng mục, đúng tên; lệnh lưu thứ hai bị bỏ qua; form
    vừa mở lại chưa lưu được; sáu trang khác không đổi);
  - trình duyệt (bàn phím, axe ở sáng và tối);
  - đối chiếu: cột mới trong so sánh schema của profile `bootstrap`, danh sách field `bo_*` của `bootstrap/cli.test.ts`, snapshot
    cũ không xóa cột, `GET /settings` ở hai app với hai loại người dùng;
  - E2E trang item ở ba cấu hình: đổi cài đặt ở Settings > Project rồi lưu item (ở lại, tạo mới, quay về). Trường hợp API không
    trả cột kiểm bằng cách bỏ khóa khỏi câu trả lời, vì ở cấu hình `proxy-directus` DB có cột.

  Test hiện có tìm nút Save của trang item bằng đúng tên "Save" PHẢI sửa theo FR-009; test chạy cùng thao tác trên cả hai app dùng tên
  riêng của từng app. Cài đặt áp dụng cho cả dự án, nên test đổi nó PHẢI trả lại giá trị cũ, kể cả khi test hỏng.
- **FR-032**: Trước khi đóng, feature PHẢI ghi chú "(046: ...)" cạnh các câu cũ không còn đúng, ít nhất FR-053 của spec 014,
  FR-070 của spec 016 và recipe Q-8.

### Key Entities

- **Cài đặt dự án** (`directus_settings`): một dòng cho cả dự án, dùng chung với Directus. Feature thêm một thuộc tính: hành động
  mặc định khi lưu (một trong ba giá trị, hoặc trống).
- **Hành động thật sự**: không lưu ở đâu. Tính từ giá trị của cài đặt, loại collection (thường hay singleton) và quyền tạo của
  người dùng.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-30; dòng ghi "đo" đã chạy thử. Đường dẫn tính từ gốc repo.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Nút Save chính | Luôn gọi lưu rồi quay về danh sách; tên là "Save". Singleton: lưu xong không chuyển trang | `apps/web/src/modules/content/routes/ItemRoute.vue:540`, `:701`, `:705` |
| 2 | Menu | Bốn mục, chưa có "Save and Quit"; chỉ hiện khi lưu được và không phải singleton | `apps/web/src/components/SaveOptions.vue`; `ItemRoute.vue:257`, `:707` |
| 3 | Trang khác dùng chung menu | Sáu trang: file, user, role, role Public, policy, translation. Mục mới không được tự hiện ở đó (FR-024) | tìm `SaveOptions` trong `apps/web/src` |
| 4 | Tên giá trị | Mục "Save and Create New" của menu dùng mã `save-and-add-new`, giá trị của cài đặt là `save-and-create-new`. Directus 12 cũng có hai tên này; plan phải nối đúng | `SaveOptions.vue`; diff của PR 27993 |
| 5 | Khi nào app đọc cài đặt | Khi nạp app; sau khi lưu ở Settings > Project thì tab đó có ngay giá trị mới. Tab khác giữ giá trị cũ tới lần tải lại | `apps/web/src/stores/settings.ts`; `apps/web/src/hydrate.ts` |
| 6 | Người thường đọc cài đặt | Khác mô tả đầu vào: từ D-262 (2026-12-29) API Backoffice chỉ cho đọc field có trong danh sách. Quên thêm thì admin thấy đúng, người thường vẫn như cũ mà không có lỗi nào báo | `libs/system-data/src/app-access-permissions/settings-fields.yaml` |
| 7 | API là Directus | Khác mô tả đầu vào: ở cấu hình E2E `proxy-directus`, DB đã chạy migration của Backoffice nên Directus có trả cột `bo_*`. "Không có cột" chỉ đúng với DB chưa chạy migration | `apps/web-e2e/src/content-collection-toggles.spec.ts:1`; `apps/web-e2e/src/settings-password-policies.spec.ts:76` |
| 8 | Snapshot schema cũ | Không có trong mô tả đầu vào: các cột `bo_*` phải có trong danh sách giữ lại, nếu không áp dụng một snapshot cũ sẽ xóa cột | `apps/api/src/utils/diff-kind.ts:18` |
| 9 | Ghi chú của field | Khác mô tả đầu vào: dòng `directus_fields` chỉ có bản dịch cho nhãn, không có cho ghi chú | `apps/api/src/database/backoffice-migrations/20261201A-add-password-change-required.ts:3` |
| 10 | Item mới không đọc lại được | Đo 2026-12-30: API tạo xong trả 204 không có dữ liệu (cả hai API); "Save and Stay" khi đó mở `/content/<collection>/undefined`, "Page Not Found"; hiện chỉ gặp khi chọn mục đó trong menu, sau feature này có thể gặp ở mỗi lần bấm Save | `apps/api/src/controllers/items.controller.ts:68`; `ItemRoute.vue:492` |
| 11 | Environment Sync | Nhóm Settings đọc mọi cột trừ cột bị che, nên cột mới tự vào. Đo 2026-12-30: đọc, so và áp dụng đều được | `apps/api/src/sync/state.ts:24`, `:152` |
| 12 | Directus app 11.17.4 | Không có cài đặt này (tìm `default_save_action` không có kết quả); nút Save luôn lưu rồi quay về danh sách | `directus/app/src/modules/content/routes/item.vue:800` |
| 13 | Directus 12, PR 27993 | Cột `default_save_action` không null, mặc định `save-and-quit`; ô chọn nửa hàng, ngay sau ngôn ngữ mặc định; chỉ trang item của Content; lùi về khi singleton hoặc không có quyền tạo; menu ẩn mục đang là mặc định, thêm "Save and Quit" ở đầu. Tên nút vẫn là "Save" (khác FR-009) | diff của PR 27993 |
| 14 | Lưu lần hai khi đang lưu | Đo 2026-12-30: nhấn Ctrl+S hai lần trong lúc lưu gửi hai `POST` giống nhau; bấm đúp nút Save chỉ gửi một | `apps/web/src/composables/use-item/index.ts:149` |
| 15 | Form trống sau khi lưu rồi tạo mới | Đo 2026-12-30: nút Save bật sẵn; bấm thêm một lần gửi `{}` và tạo item có `title` rỗng | `ItemRoute.vue:214`; `components/form/utils/get-default-values-from-fields.ts` |

Directus không phải đổi gì: với nó đây là một field thường của `directus_settings` (đo 2026-12-30: đọc, hiện, ghi được).

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–045). Mỗi mã có
một mục loại `doc` trong `tests/parity/accepted-differences.ts`, thêm ở lượt 1 cùng commit.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-252 | Cột `directus_settings.bo_default_save_action` và field của nó | Không có trong DB do Directus tạo. Trên DB đã chạy migration của Backoffice, Directus đọc và ghi nó như một field thường, nên `GET /settings` của admin có khóa này ở cả hai app. Field cũng có ở mọi nơi mà một field thường của `directus_settings` có: `/fields`, `/permissions/me`, GraphQL system, mô tả OpenAPI, snapshot. Snapshot tạo trước feature này xóa cột khi áp dụng ở Directus (như D-267; đo 2026-12-30 cho `GET`, `PATCH`) | Có sau khi chạy migration riêng của Backoffice; người chỉ có quyền tối thiểu vẫn đọc được field này (thêm vào danh sách của D-262); snapshot cũ không xóa cột | Yêu cầu chủ dự án 2026-12-29; Nguyên tắc II | khác (`doc`, duyệt 2026-12-30) | — |
| D-252.1 | Form Project Settings của Directus app | Hiện thêm field này ở cuối form, sau vạch ngăn: ô chọn có ba lựa chọn đã dịch và "Deselect"; lưu được; nút Save ở trang item của Directus app vẫn đưa về danh sách (đo 2026-12-30) | Ô chọn ở Settings > Project, nút Save của trang item theo giá trị | Directus app không biết cài đặt này | khác (`doc`, duyệt 2026-12-30) | — |
| D-252.2 | Nút Save chính và menu của trang item trong Content | Nút luôn lưu rồi quay về danh sách, tên "Save"; menu bốn mục | Nút chạy hành động mặc định của dự án và mang tên hành động đó, kể cả khi chưa chọn ("Save and Quit"; singleton giữ "Save"); tooltip kèm phím tắt; menu bỏ mục đang là mặc định, thêm "Save and Quit" khi mặc định là hành động khác; lưu rồi ở lại một item mới không đọc lại được thì về danh sách (FR-007a) | Yêu cầu chủ dự án 2026-12-29; hành vi tương đương Directus 12 (PR 27993) | khác (`doc`, duyệt 2026-12-30) | — |
| D-252.3 | Cài đặt cùng nghĩa của Directus 12 (`default_save_action`) | Bản 11.17.4 không có | Rủi ro đã biết: nếu DB dùng chung lên Directus 12, hai cột cùng tồn tại và không đồng bộ; mỗi app theo cột của mình | Backoffice chỉ được thêm cột `bo_*` (Nguyên tắc II); đồng bộ hai cột ngoài phạm vi | khác (`doc`, duyệt 2026-12-30) | — |
| D-252.4 | Lưu trùng và lưu form trống ở trang item của Content | Nhấn phím tắt hai lần trong lúc lưu gửi hai request; sau khi lưu rồi tạo mới, nút Save của form trống bật sẵn và tạo item rỗng khi bấm ([Inference] cùng code gốc với app Backoffice; đo 2026-12-30 ở app Backoffice) | Bỏ qua lệnh lưu khi đang lưu (nút, menu, phím tắt); nút Save của form vừa mở lại tắt tới khi có thay đổi. Áp dụng với mọi giá trị của cài đặt, kể cả chưa chọn | Với mặc định "tạo mới", lần bấm Save nào cũng có nguy cơ tạo item thừa; chủ dự án chọn 2026-12-30 | khác (`doc`, duyệt 2026-12-30) | — |

**Cần xác nhận**: không còn câu nào cho chủ dự án (năm câu chốt ngày 2026-12-30, xem "Clarifications"). D-252 đến D-252.4 đã
duyệt ngày 2026-12-30.

**Câu hỏi cho chủ thiết kế** (Nguyên tắc XII, recipe Q-67): không còn câu nào. Cả năm câu duyệt theo đề xuất ngày 2026-12-30; câu trả
lời ở [contracts/web.md](./contracts/web.md) §6:

1. Nút Save khi hành động thật sự không phải quay về danh sách: icon giữ hay đổi theo hành động, có chữ cạnh icon không.
2. Mục "Save and Quit" trong menu: icon và vị trí. Directus 12 đặt đầu menu với icon `arrow_back`.
3. Ô cài đặt ở Settings > Project: vị trí trong form, chiều rộng, chữ khi chưa chọn, nhãn và ghi chú. Directus 12 đặt ngay sau ngôn
   ngữ mặc định, nửa hàng.
4. Phím tắt của hành động đang là mặc định: menu ẩn mục đó nên gợi ý phím cũng mất; có đưa vào tooltip của nút không.
5. Các điểm trên ở 360 px và cảm ứng: ở màn hình hẹp, page header có thể hiện tên nút thành chữ (D-243), và tên hành động dài hơn "Save".

## Clarifications

### Session 2026-12-30 (chủ dự án, `/speckit.clarify`)

- Q: Cài đặt áp dụng cho nút Save ở những trang nào? → A: Chỉ trang item của Content; trang file, user, role, role Public, policy,
  translation giữ nguyên (FR-006, FR-024).
- Q: API là Directus mà DB dùng chung đã có cột thì nút Save làm theo cài đặt hay giữ hành vi cũ? → A: Theo giá trị trong cột,
  như ba công tắc của 022 (FR-022). Chỉ khi câu trả lời không có giá trị thì mới giữ hành vi cũ (FR-010).
- Q: Admin đổi cài đặt trong lúc người khác đang mở app, khi nào nút Save của họ theo giá trị mới? → A: Sau khi họ tải lại trang
  hoặc mở lại app, như các cài đặt dự án khác; không thêm request (FR-014, FR-015).
- Q: "Lưu rồi ở lại" mà người dùng không đọc được item vừa lưu thì app làm gì? → A: Item mới: báo đã tạo rồi về danh sách. Item đã
  có: giữ như mục "Save and Stay" hiện nay (FR-007a).
- Q: Khi chưa chọn cài đặt, tên trợ năng và tooltip của nút Save là gì? → A: "Save and Quit", cùng quy tắc với mọi giá trị; tên nút
  đổi ở mọi dự án ngay sau khi nâng cấp (FR-009, D-252.2).

Ghi theo đề xuất của tài liệu 046, chủ dự án không yêu cầu hỏi:

- Các giá trị: ba giá trị, trống là quay về danh sách, không có "lưu thành bản sao" (FR-001).
- Ai được đổi: theo quyền sửa `directus_settings`, không thêm luật riêng (FR-003).

### Sửa khi `/speckit.plan` (2026-12-30, theo số đo ở [research.md](./research.md))

- FR-015: thêm giới hạn của response cache; hành vi có sẵn của mọi cài đặt, feature không đổi.
- FR-018: ghi chú hai ngôn ngữ nằm ở app web, cột ghi chú để trống.
- FR-023: đã đo đủ. D-252, D-252.1 và dòng 10, 11 của bảng hiện trạng ghi theo số đo.

### Duyệt 2026-12-30 (chủ dự án kiêm tech lead và chủ thiết kế, sau `/speckit.plan`: "Duyệt hết")

- D-252, D-252.1, D-252.2, D-252.3: duyệt, loại `doc`.
- Q-67: cả năm câu theo đề xuất ở [contracts/web.md](./contracts/web.md) §6. Theo câu 4, FR-009 thêm phím tắt vào tooltip.

### Sửa khi `/speckit.checklist` (2026-12-30, chủ dự án chọn bốn điểm rồi yêu cầu sửa hết)

- Q: Nút Save của form trống mở ra sau khi lưu rồi tạo mới có tắt tới khi có sửa không? → A: Có; mở form tạo mới theo cách khác giữ như
  hiện nay (FR-011a, D-252.4).
- Q: Đang lưu thì có bỏ qua lệnh lưu thứ hai không? → A: Có, ở nút, menu và phím tắt của trang item (FR-011, D-252.4).
- Q: Người chỉ dùng bàn phím biết phím tắt của hành động mặc định bằng cách nào? → A: Bảng phím tắt trong trang hướng dẫn Content
  (FR-027); giao diện Q-67 không đổi.
- Q: Giữa hai lượt, ô cài đặt hiện mà nút Save chưa theo thì sao? → A: Chấp nhận; lượt web làm ngay khi CI của lượt API xanh.
- D-252.4: duyệt, loại `doc`.
- Sửa câu chữ: FR-003 (ai đổi được, ở đâu), FR-004 (khi DB có cột), FR-009 (nút đang tắt, quyền chưa nạp), FR-012 (thứ tự mục), FR-025
  (ba ngoại lệ), FR-029, FR-030 (focus, lời báo, con số), D-252 (các nơi có field mới), SC-004, SC-010, Edge Cases, Assumptions.

### Sửa khi `/speckit.analyze` (2026-12-31, chủ dự án: sửa hết)

- FR-011, SC-011: "đang lưu" tính tới khi trang chuyển xong, vì nút bật lại ngay khi API trả lời.
- FR-007: nêu ba ngoại lệ. SC-009: liệt kê năm việc phải làm được bằng bàn phím, thay cho mọi kịch bản.
- Không đổi yêu cầu nào khác; phần còn lại sửa ở contracts, research, tasks (sinh lại dữ liệu quyền của web ở lượt 1, ca bàn phím ở ba trình
  duyệt, ca cho bookmark, khóa nhập tay, live preview, phiên chia sẻ).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Với mặc định là lưu rồi tạo mới, người nhập liệu tạo 10 item liên tiếp mà không mở menu và không dùng phím tắt lần
  nào (hiện nay: 10 lần mở menu hoặc phím tắt).
- **SC-002**: 100% ô của bảng FR-008 cho đúng hành động, đúng tên nút và đúng các mục menu của FR-012, với item mới và item đã có.
- **SC-003**: Khi chưa chọn cài đặt, 0 bài kiểm hiện có về request và điều hướng của trang item đổi kết quả.
- **SC-004**: Trong mọi ca lưu lỗi được kiểm (thiếu trường bắt buộc, API từ chối, mất kết nối), với cả ba giá trị, 0 lần app rời trang và 0 thay đổi chưa lưu bị mất.
- **SC-005**: Admin đổi cài đặt và thấy nút Save của trang item chạy theo giá trị mới trong dưới 1 phút, không tải lại trang, không
  đăng nhập lại.
- **SC-006**: Người dùng không phải admin và admin có cùng quyền tạo thấy cùng một hành động ở 100% ca được kiểm.
- **SC-007**: Mở trang item gửi 0 request nhiều hơn trước feature này.
- **SC-008**: 0 thay đổi ở nút lưu và menu của các chỗ nêu ở FR-024.
- **SC-009**: 100% kịch bản của US1 đến US3 đạt. Năm việc sau làm được chỉ bằng bàn phím: lưu bằng nút chính, mở menu, chọn một mục, dùng
  hai phím tắt, chọn và bỏ chọn ở ô cài đặt. Công cụ kiểm trợ năng báo 0 lỗi ở sáng và tối.
- **SC-010**: Sau migration, Directus app mở và lưu Project Settings được, và 0 bài đối chiếu hiện có đổi kết quả ngoài các điểm
  D-252.x và các danh sách version, field nêu ở [research.md](./research.md) R12.
- **SC-011**: Trong mọi ca lưu được kiểm mà người dùng bấm hoặc nhấn lưu thêm một lần (khi đang lưu, khi API đã trả lời mà trang chưa chuyển
  xong, hoặc ngay sau khi form trống mở ra), có 0 item thừa.

## Assumptions

- Giữa lượt API và lượt web, admin thấy ô cài đặt ở cuối trang Project mà nút Save chưa theo. Chủ dự án chấp nhận khoảng này.
- Migration đã đo trên Postgres, MySQL, SQLite, là ba vendor CI chạy. Bốn vendor còn lại không đo ở 046; cách viết giống các migration
  thêm cột `bo_*` trước đó.
- Nâng cấp nhiều replica theo quy tắc có sẵn của migration riêng (`deploy/README.md`): replica bản cũ khởi động lại trên DB đã có migration
  mới sẽ dừng và báo cần image mới hơn.
- Phiên chia sẻ (share) không nạp cài đặt của dự án, nên trang item của phiên đó chạy như chưa chọn.
- Đổi cài đặt được ghi vào activity và revisions như mọi field khác của Settings; feature không thêm log.
- Môi trường đích của Environment Sync có cùng phiên bản và cùng danh sách migration (yêu cầu có sẵn của 032), nên không có trường
  hợp đích thiếu cột.
- [Unverified] Hành vi của Directus 12 lấy từ mô tả và diff của PR 27993; repo này chưa chạy bản đó. Khi spec khác Directus 12 thì
  theo spec.
- Chủ dự án cho phép tham khảo và chép code của PR 27993 (2026-12-30), không chép migration của PR.
- Phụ thuộc: trang item và menu lưu (014), Settings > Project (016), migration riêng của Backoffice (022), danh sách field cài đặt
  người thường đọc được (D-262, spec 004), danh sách cột `bo_*` được giữ (D-267, spec 006), Environment Sync (032), tài liệu trong
  app (033), màn hình nhỏ (D-243).

**Ngoài phạm vi**: cài đặt theo collection, theo user, theo role hay policy; nhớ hành động vừa dùng lần trước; đổi hay thêm phím
tắt; hành động mặc định cho drawer và cho nút lưu của phiên bản; đồng bộ với cột `default_save_action` của Directus 12; giữ
bookmark sau khi lưu rồi tạo mới.
