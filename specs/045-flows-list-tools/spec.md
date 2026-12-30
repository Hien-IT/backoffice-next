# Feature Specification: Danh sách Flows: nhân bản flow, tìm kiếm và bộ lọc, tên flow dịch được (`$t:`)

**Feature Branch**: `045-flows-list-tools` (làm trên `main` như 012–044, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools`)
**Created**: 2026-12-30
**Status**: Xong 2026-12-30, hai lượt trên `main`: nhân bản và tên dịch được (`61e2dfec`, CI 52733262526); tìm kiếm, bộ lọc và
tài liệu (`ec6682e5`, CI 52784138904) (specify và clarify 2026-12-30, tám câu; plan 2026-12-30: research R1–R13, ba contract,
quickstart; D-251 đến D-251.2, Q-66 và hai lượt duyệt 2026-12-30; tasks và analyze 2026-12-30)
**Input**: User description: "Feature 045: ba cải tiến cho danh sách Flows (Settings > Flows) của app Backoffice: nhân bản
flow, ô tìm kiếm, tên flow dịch được bằng tiền tố $t:. Bối cảnh: trang /settings/flows (spec 017) là bảng các flow có sắp
xếp, chọn nhiều để bật, tắt (D-231), menu dòng (bật hoặc tắt, sửa, xóa). Muốn có một flow giống flow đã có thì phải dựng
lại từng thao tác; danh sách dài không tìm được; tên flow là chuỗi cố định trong khi nhãn của field và collection đã dịch
được bằng $t:. Directus 12 có ba việc này (một phần của PR 28206 và PR 27472); Backoffice làm hành vi tương đương, được
tham khảo và chép code của PR đó [...]. Phạm vi đã chốt: chỉ web, không DDL, không route mới, không đổi API. Nhân bản:
1–6 [...]. Tìm kiếm: 7–11 [...]. Tên dịch được: 12–16 [...]. Chung: 17–20 [...]. Khác biệt với Directus ghi từ D-251
[...]. Ngoài phạm vi: thư mục flow và module Flows riêng [...]; import, export flow bằng file [...]; nhân bản nhiều flow
một lần; nhân bản sang môi trường khác; dịch mô tả của flow và tên thao tác; các phần khác của PR 28206." (bản đầy đủ:
khối `/speckit.specify` trong `docs/speckit/045-flows-list-tools.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- [Inference] Không sửa constitution (3.6.1): không thêm bảng, cột, migration (Nguyên tắc II), route, biến môi trường
  (Nguyên tắc VIII) hay dependency; route và luồng màn hình của trang Flows giữ như Directus app (Nguyên tắc VI).
  `/speckit.plan` kiểm lại ở Constitution Check.
- Chủ dự án chốt tám câu ở `/speckit.clarify` ngày 2026-12-30 (mục "Clarifications"). Một câu khác tài liệu 045: trang Flows
  có bộ lọc theo field đầy đủ. `/speckit.plan` theo spec này, không theo cột đề xuất của tài liệu 045.
- D-251, D-251.1, D-251.2: chủ dự án kiêm tech lead duyệt ngày 2026-12-30, sau `/speckit.plan` (Nguyên tắc X).
- Giao diện theo recipe Q-66 (Nguyên tắc XII): chủ dự án kiêm chủ thiết kế duyệt cả bảy câu theo đề xuất ngày 2026-12-30
  ([contracts/web.md](./contracts/web.md) §7).
- Câu dựa trên đọc code mà chưa chạy thử có nhãn [Inference] hoặc [Unverified]. Câu ghi "đo" kèm ngày đã chạy thử
  (số đo đầy đủ ở [research.md](./research.md)).

Trong spec này, "thao tác" là operation của flow. "Tên hiển thị" của flow là tên đã dịch theo FR-025; với tên thường thì là
chính tên đó.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nhân bản một flow từ danh sách (Priority: P1) 🎯 MVP

Quản trị viên cần một flow gần giống flow đã có. Ở trang Flows, họ mở menu của dòng, chọn "Duplicate Flow", sửa tên trong
hộp thoại rồi xác nhận. Danh sách có thêm một flow mới, đang tắt, có đủ trigger, thao tác và các nối của flow gốc. Họ mở
flow mới, sửa chỗ khác nhau, rồi bật.

**Why this priority**: Đây là việc tốn công nhất hiện nay: phải dựng lại từng thao tác và từng nối bằng tay. Làm riêng story
này đã có giá trị, không cần hai story kia.

**Independent Test**: Nhân bản một flow có nhiều thao tác, có cả nhánh thành công và nhánh lỗi, rồi đọc hai flow qua API và
so từng trường: mọi trường ở FR-004 giống nhau, flow mới đang tắt, flow gốc không đổi.

**Acceptance Scenarios**:

1. **Given** danh sách có flow "Low stock alert", **When** quản trị viên chọn "Duplicate Flow" ở menu dòng đó, **Then** hộp
   thoại mở ra với ô tên điền sẵn "Low stock alert (copy)", nút Hủy và nút nhân bản.
2. **Given** hộp thoại đang mở, **When** họ xác nhận, **Then** hộp thoại đóng, danh sách có flow mới ở trạng thái tắt, có lời
   báo nêu tên flow mới, và họ vẫn ở trang danh sách.
3. **Given** flow gốc có trigger theo lịch và đang bật, **When** nhân bản xong, **Then** chỉ flow gốc chạy theo lịch; flow
   mới không chạy cho tới khi được bật.
4. **Given** flow gốc có thao tác nối theo cả nhánh thành công và nhánh lỗi, **When** mở flow mới, **Then** canvas có đủ các
   thao tác ở đúng vị trí, trigger nối vào đúng thao tác đầu, mọi nối giống flow gốc.
5. **Given** flow gốc có thao tác "Trigger Flow" trỏ tới flow B, **When** nhân bản xong, **Then** thao tác tương ứng của flow
   mới vẫn trỏ tới flow B.
6. **Given** ô tên rỗng hoặc chỉ có khoảng trắng, **When** nhìn nút nhân bản, **Then** nút bị tắt.
7. **Given** API từ chối ở giữa chừng, **When** câu trả lời về, **Then** lỗi của API hiện ra, hộp thoại vẫn mở với tên đã gõ,
   và danh sách không có flow dở nào sau khi tải lại trang.
8. **Given** quản trị viên bấm Hủy hoặc nhấn Esc, **When** hộp thoại đóng, **Then** không có gì được ghi và focus trở về nút
   menu của dòng đó.
9. **Given** người dùng không có quyền tạo flow hoặc không có quyền tạo thao tác, **When** họ mở menu dòng, **Then** mục
   "Duplicate Flow" có mặt nhưng bị tắt.

---

### User Story 2 - Tìm và lọc flow trong danh sách dài (Priority: P1)

Quản trị viên có hàng chục flow. Họ gõ vài chữ của tên hoặc mô tả vào ô tìm kiếm và bảng chỉ còn các flow khớp. Khi cần hẹp
hơn, ví dụ mọi flow theo lịch đang tắt, họ mở bộ lọc cạnh ô tìm kiếm và đặt điều kiện như ở trang Content.

**Why this priority**: Danh sách dài hiện chỉ sắp xếp được, không tìm được. Độc lập với nhân bản và làm được trước hoặc sau.

**Independent Test**: Với một danh sách có flow khớp theo tên, flow khớp theo mô tả và flow không khớp, gõ từ khóa và khẳng
định đúng các dòng còn lại, không có request nào được gửi, và dòng đang chọn bị bỏ chọn. Làm lại với một bộ lọc rồi so tập flow
còn lại với câu trả lời của API cho cùng bộ lọc.

**Acceptance Scenarios**:

1. **Given** danh sách có "Low stock alert" và "Weekly report", **When** gõ `STOCK`, **Then** chỉ còn "Low stock alert".
2. **Given** một flow có mô tả "Gửi báo cáo tồn kho", **When** gõ `ton kho`, **Then** flow đó còn trong bảng.
3. **Given** không có flow nào khớp, **When** gõ từ khóa, **Then** trang hiện trạng thái "No Results" có nút xóa từ khóa
   và bộ lọc; bấm nút đó thì danh sách đầy đủ hiện lại.
4. **Given** chưa có flow nào trong hệ thống, **When** mở trang, **Then** trang hiện trạng thái "No Flows" như hiện nay, không
   phải "No Results".
5. **Given** ba dòng đang được chọn, **When** từ khóa hoặc bộ lọc đổi, **Then** không còn dòng nào được chọn và nút bật,
   tắt hàng loạt biến mất.
6. **Given** bảng đang lọc theo từ khóa, **When** bấm tiêu đề cột để sắp xếp, **Then** các dòng khớp được sắp xếp lại và từ
   khóa giữ nguyên.
7. **Given** bảng đang lọc theo từ khóa, **When** bấm ô chọn tất cả rồi tắt hàng loạt, **Then** chỉ các flow đang hiện bị
   tắt.
8. **Given** một từ khóa hoặc bộ lọc đang có, **When** rời trang rồi quay lại, **Then** cả hai trống và danh sách đầy đủ.
9. **Given** bộ lọc đang mở, **When** chọn field Trigger rồi mở ô giá trị, **Then** ô liệt kê năm loại trigger bằng tên đã
   dịch, không phải `webhook` hay `schedule`.
10. **Given** bộ lọc "Trigger là Schedule" và "Status là Inactive", **When** áp dụng, **Then** bảng chỉ còn flow theo lịch đang
    tắt, và nút bộ lọc cho thấy có hai điều kiện.
11. **Given** một flow không có mô tả, **When** lọc "Description trống", **Then** flow đó còn trong bảng.
12. **Given** có cả từ khóa và bộ lọc, **When** nhìn bảng, **Then** chỉ còn flow khớp cả hai.

---

### User Story 3 - Tên flow hiện theo ngôn ngữ của người dùng (Priority: P2)

Quản trị viên đặt tên flow là `$t:<khóa>`. Người dùng tiếng Việt thấy tên tiếng Việt, người dùng tiếng Anh thấy tên tiếng
Anh, ở mọi nơi app hiện tên flow, kể cả nút chạy flow tay ở trang item.

**Why this priority**: Nút flow tay là phần người dùng thường nhìn thấy; hiện nó chỉ có một ngôn ngữ. Cần chuỗi dịch có sẵn ở
Settings > Translations nên giá trị đến sau hai story đầu.

**Independent Test**: Tạo một chuỗi dịch có bản tiếng Anh và tiếng Việt, đặt tên một flow tay là `$t:<khóa>`, rồi mở từng nơi
ở FR-027 bằng hai ngôn ngữ và khẳng định tên đúng, không nơi nào hiện `$t:`.

**Acceptance Scenarios**:

1. **Given** khóa `approve_order` có bản tiếng Việt "Duyệt đơn hàng" và flow tay tên `$t:approve_order`, **When** người dùng
   tiếng Việt mở trang item, **Then** nút flow ghi "Duyệt đơn hàng"; chạy xong thì lời báo cũng dùng tên đó.
2. **Given** cùng flow đó, **When** người dùng đổi ngôn ngữ của app sang tiếng Anh, **Then** tên tiếng Anh hiện ra mà không
   cần tải lại trang.
3. **Given** danh sách Flows có tên thường và tên `$t:`, **When** sắp xếp theo tên hoặc tìm kiếm, **Then** thứ tự và kết quả
   theo tên đang hiển thị.
4. **Given** tên flow là `$t:khoa_khong_co`, **When** hiện tên, **Then** tên hiện giống nhãn field có khóa không có bản dịch
   (FR-026).
5. **Given** flow tên `$t:approve_order`, **When** chọn "Duplicate Flow" bằng tiếng Việt, **Then** ô tên điền sẵn "Duyệt đơn
   hàng (copy)".
6. **Given** flow tên thường "Weekly report", **When** mở mọi nơi ở FR-027, **Then** tên hiện như trước feature này.

---

### User Story 4 - Chọn hoặc tạo khóa dịch ngay ở ô tên của flow (Priority: P3)

Trong drawer tạo hoặc sửa flow, quản trị viên gõ tên thường như trước, hoặc chọn một khóa dịch có sẵn, hoặc tạo khóa dịch
mới, giống ô nhãn của field.

**Why this priority**: Không có story này vẫn dùng được story 3 bằng cách gõ tay `$t:<khóa>`; story này làm việc đó dễ và ít
sai hơn.

**Independent Test**: Tạo một flow bằng tên thường, một flow bằng khóa có sẵn, một flow bằng khóa vừa tạo; đọc lại qua API và
khẳng định tên lưu là chuỗi thường hoặc `$t:<khóa>`.

**Acceptance Scenarios**:

1. **Given** drawer tạo flow đang mở, **When** gõ tên thường và lưu, **Then** flow được tạo với đúng tên đó, như trước
   feature này.
2. **Given** drawer sửa flow đang mở, **When** chọn khóa `approve_order` và lưu, **Then** tên lưu là `$t:approve_order` và
   danh sách hiện bản dịch.
3. **Given** chưa có khóa phù hợp, **When** tạo khóa mới từ ô tên, **Then** khóa mới được chọn vào ô tên mà các giá trị khác
   của drawer không mất.
4. **Given** ô tên rỗng, **When** nhìn tab thiết lập trigger, **Then** tab đó bị khóa như hiện nay.

---

### User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2)

Directus và Backoffice dùng chung DB. Flow tạo bằng nhân bản và flow có tên `$t:` không được làm Directus app hỏng, và ba
tính năng phải chạy được cả khi API là Directus.

**Why this priority**: Nguyên tắc II và IV. Không có giao diện mới nhưng là điều kiện để phát hành.

**Independent Test**: Nhân bản một flow ở Backoffice, mở và chạy flow đó ở Directus app; đặt tên `$t:<khóa>` cho một flow rồi
ghi lại Directus app hiện gì ở danh sách, trang flow và nút flow tay.

**Acceptance Scenarios**:

1. **Given** một flow vừa nhân bản từ Backoffice, **When** mở ở Directus app, **Then** canvas có đủ thao tác và nối; sau khi
   bật, flow chạy được.
2. **Given** app Backoffice chạy với API là Directus, **When** nhân bản, tìm kiếm và đặt tên `$t:`, **Then** kết quả giống khi
   API là Backoffice.
3. **Given** một flow tên `$t:approve_order`, **When** mở danh sách Flows ở Directus app, **Then** Directus app không báo lỗi;
   chuỗi nó hiện được đo và ghi vào D-251.1.

### Edge Cases

**Nhân bản**

- Flow không có thao tác nào: flow mới chỉ có trigger. Flow chưa có trigger cũng nhân bản được.
- Thao tác rời, chưa nối vào đâu: vẫn được sao chép ở đúng vị trí, vẫn rời.
- Thao tác "Trigger Flow" của flow gốc trỏ tới chính flow gốc: bản sao vẫn trỏ tới flow gốc, theo cùng quy tắc với mọi flow
  đích khác (FR-006).
- Trigger webhook: flow mới có URL khác vì URL chứa id của flow. Bên gọi cũ vẫn gọi flow gốc.
- Hai flow trùng tên: được phép, DB không ràng buộc. Người dùng có thể xóa " (copy)" và lưu.
- Tên dài hơn giới hạn của cột tên: API từ chối, lỗi hiện ra, hộp thoại vẫn mở.
- Người dùng gõ `$t:<khóa>` vào ô tên của hộp thoại: lưu nguyên chuỗi đó và hiện theo FR-025.
- Flow gốc bị người khác xóa sau khi danh sách nạp: nhân bản báo lỗi, không tạo gì.
- Flow gốc bị người khác sửa sau khi danh sách nạp: bản sao theo dữ liệu đọc lại lúc xác nhận (FR-012).
- Mất kết nối trước khi nhận được câu trả lời: hiện lỗi, không báo là đã nhân bản. Bản sao có thể đã tạo xong; khi đó nó đầy
  đủ và đang tắt, và hiện trong danh sách ở lần nạp sau. Không có trường hợp flow dở (FR-009).
- Flow có hơn 100 thao tác: bản sao có đủ mọi thao tác (FR-012). [Inference, đọc code] API cũng chỉ nạp 100 thao tác khi chạy
  flow, nên bản sao chạy thiếu giống hệt flow gốc; feature này không sửa API.
- Admin đã thêm một cột bắt buộc vào `directus_flows` hoặc `directus_operations`: API từ chối vì cột đó không được sao chép
  (FR-004); lỗi hiện ra, không có flow dở.
- Đang có từ khóa hoặc bộ lọc và flow mới không khớp (ví dụ đang lọc flow đang bật, mà bản sao thì tắt): flow mới không hiện
  trong bảng; từ khóa và bộ lọc giữ nguyên, lời báo nêu tên flow mới.

**Tìm kiếm và bộ lọc**

- Từ khóa chỉ có khoảng trắng: coi như không có từ khóa.
- Từ khóa có ký tự đặc biệt (`%`, `_`, `*`, `(`): là chữ thường, không có nghĩa riêng.
- Flow không có mô tả: chỉ so với tên.
- Từ khóa là `$t:` hoặc tên khóa: không khớp, vì tìm trên tên hiển thị; ngoại lệ là khóa không có bản dịch, khi đó tên khóa
  chính là tên hiển thị.
- Bật, tắt hay xóa một flow trong lúc đang tìm hoặc lọc: từ khóa và bộ lọc giữ nguyên, bảng cập nhật theo dữ liệu mới. Flow
  vừa bị tắt trong lúc lọc "đang bật" thì rời khỏi bảng.
- Bộ lọc có nhóm rỗng hoặc điều kiện chưa điền giá trị: phần đó bị bỏ qua cho tới khi có giá trị, nên bảng không trống trong
  lúc người dùng còn đang gõ. Trang Content gửi điều kiện đó tới API; API báo lỗi hoặc tìm chữ "null" (đo 2026-12-30).
- Bộ lọc theo ngày tạo với giá trị động (`$NOW`): tính tại lúc lọc.
- Flow không theo dõi (accountability trống): lọc bằng điều kiện "trống", vì đó không phải một giá trị có tên.

**Tên dịch được**

- Khóa có bản tiếng Anh mà không có bản tiếng Việt: hiện như nhãn field trong cùng tình huống (FR-026).
- Tên có `$t:` ở giữa (`Báo cáo $t:x`): là tên thường, không dịch.
- Tên chỉ có `$t:` mà không có khóa: vẫn phải hiện một tên nhìn thấy được, không để dòng, tiêu đề hay nút trống.
- Bản dịch có ký tự đặc biệt: `@`, `|`, `$` hiện đúng như admin gõ; phần trong ngoặc nhọn (`{total}`) là chỗ điền giá trị nên bị
  bỏ, như ở nhãn field (đo 2026-12-30).
- Đổi trạng thái, đổi mô tả hay xóa một flow có tên `$t:`: tên lưu trong DB không bị thay bằng tên đã dịch.

## Requirements *(mandatory)*

### Functional Requirements

**Nhân bản flow**

- **FR-001**: Menu của mỗi dòng ở trang Flows PHẢI có thêm mục "Duplicate Flow". Chọn mục đó PHẢI mở một hộp thoại có ô tên,
  nút Hủy và nút nhân bản. Ba mục có sẵn của menu giữ nguyên.
- **FR-002**: Tên của flow mới PHẢI được cắt khoảng trắng hai đầu trước khi ghi. Khi tên sau khi cắt là rỗng, nút nhân bản
  PHẢI bị tắt và phím Enter không ghi gì. Trùng tên với flow khác được phép.
- **FR-003**: Ô tên PHẢI điền sẵn "<tên hiển thị của flow gốc> (copy)" ở cả hai ngôn ngữ. Với flow gốc tên `$t:<khóa>`, phần
  điền sẵn dùng tên đã dịch, không dùng chuỗi `$t:<khóa> (copy)`. Người dùng sửa được.
- **FR-004**: Flow mới PHẢI có các giá trị sau giống hệt giá trị đang lưu của flow gốc:

  | Nơi | Sao chép | Không sao chép |
  |-----|----------|----------------|
  | Flow | mô tả, icon, màu, trigger, tùy chọn của trigger, cài đặt theo dõi (accountability), thao tác đầu mà trigger nối vào | id, tên (FR-003), trạng thái (FR-005), ngày tạo, người tạo |
  | Thao tác | tên, khóa, loại, tùy chọn, vị trí trên canvas, nối resolve, nối reject | id, flow chứa nó, ngày tạo, người tạo |

  Giá trị sao chép là giá trị đang lưu, không phải giá trị đã dịch: chuỗi `$t:` và mẫu `{{ }}` trong mô tả và tùy chọn giữ
  nguyên. Log của flow gốc (revisions, activity) và cột do admin thêm vào hai bảng không được sao chép.
- **FR-005**: Flow mới PHẢI ở trạng thái tắt (inactive) ngay từ lần ghi đầu, bất kể trạng thái của flow gốc.
- **FR-006**: Các nối của flow mới, gồm nối từ trigger tới thao tác đầu, PHẢI trỏ tới thao tác của flow mới, không trỏ tới
  thao tác nào của flow gốc. Thao tác "Trigger Flow" PHẢI giữ flow đích đang lưu, không đổi sang flow mới.
- **FR-007**: Nhân bản KHÔNG ĐƯỢC thay đổi flow gốc, thao tác của nó hay bất kỳ flow nào khác, và chỉ ghi vào
  `directus_flows`, `directus_operations` cùng các dòng activity, revisions mà API tự ghi cho flow mới.
- **FR-008**: Mục "Duplicate Flow" PHẢI bị tắt khi người dùng thiếu quyền tạo ở `directus_flows` hoặc ở
  `directus_operations`. Trang Flows hiện chỉ mở cho admin nên trong thực tế mục này luôn dùng được; quy tắc giữ cho đúng
  cách của nút tạo flow.
- **FR-009**: Với người dùng, nhân bản PHẢI là tất cả hoặc không gì cả: khi API từ chối một bước ghi, sau đó không còn flow
  mới hay thao tác mới nào trong hệ thống, lỗi của API hiện ra, hộp thoại vẫn mở với tên đã gõ. Việc này do API bảo đảm: cả
  flow và thao tác được ghi trong một lần ghi (đo 2026-12-30 ở cả hai API).
- **FR-010**: Trong lúc nhân bản, nút nhân bản PHẢI ở trạng thái đang chạy; bấm hay nhấn Enter lần nữa không tạo thêm bản
  sao.
- **FR-011**: Nhân bản xong, hộp thoại PHẢI đóng, danh sách có flow mới mà không cần tải lại trang, và một lời báo thành công
  nêu tên hiển thị của flow mới (FR-025), kể cả khi người dùng gõ `$t:<khóa>`. App PHẢI ở lại trang danh sách, không mở
  flow mới.
- **FR-012**: Khi người dùng xác nhận, app PHẢI đọc lại flow gốc và các thao tác của nó từ API rồi mới ghi; bản sao theo dữ
  liệu vừa đọc, không theo dữ liệu đã nạp trên trang. Phải đọc đủ mọi thao tác: mặc định API chỉ trả 100 thao tác của một
  flow (đo 2026-12-30). Không đọc được flow gốc, hoặc đọc không đủ, thì báo lỗi và không ghi gì.

**Tìm kiếm và bộ lọc**

- **FR-013**: Trang Flows PHẢI có một ô tìm kiếm. Gõ vào ô thì bảng chỉ còn các flow khớp, không cần nhấn Enter.
- **FR-014**: Một flow khớp khi mọi từ của từ khóa (tách theo khoảng trắng) đều có trong tên hiển thị hoặc trong mô tả đang
  lưu, theo chuỗi con. So sánh không phân biệt hoa thường và không phân biệt dấu tiếng Việt, kể cả `đ` với `d`, cùng quy tắc
  với ô tìm của trang tài liệu (033). Bộ lọc không bỏ dấu (FR-022).
- **FR-015**: Tìm kiếm PHẢI chạy trên danh sách đã nạp và không gửi request nào. Mở trang Flows vẫn không gửi request (017,
  CHK021).
- **FR-016**: Khi có flow nhưng không flow nào khớp, trang PHẢI hiện trạng thái "No Results" có một nút xóa cả
  từ khóa và bộ lọc. Khi hệ thống chưa có flow nào, trang PHẢI hiện trạng thái "No Flows" có sẵn, bất kể từ khóa và bộ lọc.
- **FR-017**: Mỗi lần từ khóa hoặc bộ lọc đổi, gồm cả khi bị xóa, PHẢI bỏ chọn mọi dòng. Ô chọn tất cả và nút bật, tắt
  hàng loạt (D-231) chỉ áp dụng cho các dòng đang hiện. Sắp xếp không bỏ chọn, như hiện nay.
- **FR-018**: Sắp xếp PHẢI hoạt động trên kết quả đang hiện; đổi cột sắp xếp không đổi từ khóa và bộ lọc. Sửa, bật, tắt, xóa
  hay nhân bản một flow cũng không xóa hai thứ đó.
- **FR-019**: Từ khóa và bộ lọc KHÔNG được lưu ở đâu: rời trang rồi quay lại, hoặc tải lại trang, thì cả hai trống và danh
  sách đầy đủ.
- **FR-020**: Trang Flows PHẢI có bộ lọc theo field cạnh ô tìm kiếm, cùng cách dùng với bộ lọc của trang Content: nhiều điều
  kiện, nhóm AND và OR, các toán tử theo kiểu của field (gồm ba toán tử của 044), số điều kiện đang có hiện trên nút. Từ
  khóa và bộ lọc cùng có thì flow phải khớp cả hai.
- **FR-021**: Bộ lọc PHẢI chỉ cho chọn field có một giá trị đơn mà danh sách đã nạp: chữ, số, đúng sai, ngày giờ, id, gồm cả
  cột admin thêm thuộc các kiểu này. Field quan hệ (người tạo, thao tác) và tùy chọn của trigger (json) không có trong danh
  sách chọn. Mục "JSON path" (023) và so hai field (028) không có ở đây, vì hai mục đó chỉ dành
  cho Content. Điều kiện trên tên so với tên hiển thị, như FR-029. Giới hạn: cột admin thêm mà đặt trong một nhóm field thì
  không có trong danh sách chọn.
- **FR-022**: Lọc PHẢI chạy trên danh sách đã nạp, không gửi request (FR-015), và PHẢI cho cùng tập flow như khi gửi cùng bộ
  lọc đó tới API trên Postgres, kể cả với giá trị trống (null). Các ngoại lệ: điều kiện trên tên so với tên hiển thị
  (FR-021); điều kiện chưa có giá trị thì bỏ qua; chữ `null` người dùng gõ là chữ, không phải giá trị trống; điều kiện mà API
  trả lỗi (ví dụ "trống" trên ngày giờ, 500) thì trang cho kết quả theo đúng nghĩa của nó. DB khác Postgres có thể coi hoa
  thường khác đi vì collation của DB. Điều kiện đủ giá trị mà app không kiểm được trên trang thì không được bỏ qua âm thầm.
- **FR-023**: Một bộ lọc chưa có điều kiện nào PHẢI được coi như không có bộ lọc: không đổi bảng, không hiện "No Results".
  Phần bộ lọc thêm cho trang Flows KHÔNG được đổi bộ lọc ở các nơi khác của app.
- **FR-024**: Trong bộ lọc, field có tập giá trị cố định (trạng thái, trigger, cài đặt theo dõi) PHẢI cho chọn giá trị từ danh
  sách với cùng tên mà drawer của flow dùng, theo ngôn ngữ của người dùng; người dùng không phải biết giá trị gốc
  (`active`, `webhook`). Danh sách này nằm ở app web; câu trả lời của `/fields` không đổi (FR-040).

**Tên flow dịch được**

- **FR-025**: Tên flow bắt đầu bằng `$t:` PHẢI hiện bằng bản dịch của khóa là toàn bộ phần sau `$t:`, theo ngôn ngữ đang dùng
  của người xem. Khóa là chuỗi do admin tạo ở Settings > Translations hoặc chuỗi có sẵn của app. Tên khác hiện nguyên như
  đang lưu.
- **FR-026**: Khi khóa không có bản dịch, tên PHẢI hiện giống cách app hiện nhãn dùng `$t:` với khóa không có bản dịch hiện
  nay. [Inference, đọc code] Đó là bản tiếng Anh nếu khóa là chuỗi có sẵn của app, nếu không thì là tên khóa không kèm `$t:`.
- **FR-027**: Quy tắc FR-025 PHẢI áp dụng ở mọi nơi app hiện tên flow:

  | # | Nơi | Chỗ hiện tên |
  |---|-----|--------------|
  | 1 | Danh sách Flows | ô tên, tooltip của ô tên, tên trợ năng của nút menu dòng, hộp thoại xóa, hộp thoại nhân bản, lời báo nhân bản xong |
  | 2 | Trang flow | tiêu đề trang (và tiêu đề của tab trình duyệt), tên trợ năng của vùng canvas, hộp thoại xóa |
  | 3 | Trang flow, hộp thoại "Copy To" của một thao tác | danh sách flow đích |
  | 4 | Drawer thao tác | dòng phụ dưới tiêu đề |
  | 5 | Trang item, trang collection | nút flow tay ở panel chi tiết |
  | 6 | Mọi nơi chạy được flow tay, gồm drawer item và hai interface header, links | lời báo chạy flow xong |
  | 7 | Cấu hình interface header và links | ô chọn flow tay |
  | 8 | Thao tác "Trigger Flow" | danh sách flow để chọn |

  `/speckit.plan` rà lại code và bổ sung bảng nếu còn nơi khác.
- **FR-028**: Khi người dùng đổi ngôn ngữ, hoặc khi admin tạo hay sửa chuỗi dịch trong cùng phiên, tên đang hiện PHẢI đổi theo
  mà không cần tải lại trang, như nhãn field.
- **FR-029**: Ở danh sách Flows, sắp xếp theo cột tên và tìm kiếm PHẢI dùng tên hiển thị.
- **FR-030**: Việc dịch chỉ ở lớp hiển thị. Mọi lần ghi flow PHẢI giữ nguyên chuỗi `$t:<khóa>` đang lưu, trừ khi người dùng
  sửa ô tên. Drawer sửa flow PHẢI cho thấy khóa đang lưu, không điền tên đã dịch vào ô tên.
- **FR-031**: KHÔNG dịch: mô tả của flow, tên thao tác, tên flow ở trang Environment Sync, trong activity, revisions, log của
  server và trong câu trả lời của API. Những nơi này giữ chuỗi đang lưu.

**Ô tên trong drawer của flow**

- **FR-032**: Ô tên trong drawer tạo và sửa flow PHẢI cho gõ tên thường, chọn một khóa dịch có sẵn, hoặc tạo khóa dịch mới,
  cùng cách với ô nhãn dịch được mà app đã có. Khóa được chọn PHẢI lưu thành `$t:<khóa>` trong `directus_flows.name`.
- **FR-033**: Các quy tắc có sẵn của drawer giữ nguyên: tên là bắt buộc, tab thiết lập trigger bị khóa khi chưa có tên, chỗ
  nhận focus khi drawer mở, body ghi có cùng các trường và thứ tự (017, FR-012, FR-016). Khi tên đang là khóa dịch, ô hiện
  khóa dưới dạng một nút mà nhấn Enter là xóa khóa, nên drawer KHÔNG được đặt focus vào nút đó lúc mở.

**Chung**

- **FR-040**: Feature KHÔNG được thêm hay đổi route API, bảng, cột, migration, biến môi trường hay dependency. Body ghi của các
  việc đã có trên trang (tạo, sửa, bật, tắt, xóa) PHẢI giữ như trước.
- **FR-041**: Ba tính năng PHẢI chạy ở cả ba cấu hình: API Backoffice, API Directus qua proxy, và khác domain (cross-site).
- **FR-042**: Mọi chuỗi mới PHẢI có bản en-US và vi-VN. Thuật ngữ kỹ thuật giữ tiếng Anh (flow).
- **FR-043**: Trang hướng dẫn Flows trong tài liệu của app (033) PHẢI có mục cho nhân bản, tìm kiếm và bộ lọc, tên dịch
  được ở cả hai ngôn ngữ, kèm một ảnh mới của danh sách. Chữ "Directus" không xuất hiện trong đó.
- **FR-044**: Giao diện PHẢI theo recipe Q-66 đã duyệt ([contracts/web.md](./contracts/web.md) §7).
- **FR-045**: Mọi việc trong feature PHẢI làm được bằng bàn phím. Hộp thoại nhân bản có tên, mở ra thì focus vào ô tên, đóng
  lại thì focus trở về nút menu của dòng, kể cả khi danh sách vừa nạp lại. Ô tìm kiếm có nhãn; số kết quả hoặc việc không có
  kết quả được báo cho trình đọc màn hình. Độ tương phản đạt WCAG AA ở sáng và tối.
- **FR-046**: Trang Flows PHẢI dùng được ở màn hình 360 px và trên màn hình cảm ứng (constitution 3.6.0, D-243).
- **FR-047**: Các điểm sau PHẢI được đo và ghi vào `research.md` trước khi viết phần phụ thuộc (đã đo đủ ở `/speckit.plan` ngày
  2026-12-30); lượt implement giữ chúng dưới dạng test: (a) Directus app 11.17.4 hiện gì
  với tên `$t:<khóa>` ở danh sách, trang flow và nút flow tay; (b) flow nhân bản từ Backoffice mở và chạy được ở Directus app,
  với trigger tay và webhook; (c) thời gian và số request khi nhân bản một flow 50 thao tác; (d) cách nhân bản được chọn có
  chạy trên cả hai API không; (e) kết quả của từng toán tử trên từng field của bộ lọc, so với API trên Postgres, gồm giá trị
  trống. Test cho kết quả khác `research.md` thì dừng và báo chủ dự án.
- **FR-048**: Test PHẢI có: unit cho hàm nhân bản (nội dung từng request, nối lại resolve, reject và thao tác đầu, không ghi gì
  khi đọc lỗi), hàm tìm kiếm và hàm lọc (bảng ca của FR-047e); test component của danh sách (menu, hộp thoại, tìm kiếm, bộ lọc,
  bỏ chọn, sắp xếp theo tên đã dịch); test trình duyệt (bàn phím, axe ở sáng và tối); E2E danh sách Flows ở ba cấu hình (nhân
  bản một flow nhiều thao tác rồi so với flow gốc qua API, tìm kiếm, bộ lọc so với câu trả lời của API, tên `$t:` ở hai ngôn
  ngữ); ca đo Directus app với tên `$t:`. Không có test đối chiếu API mới (Nguyên tắc V), vì feature không thêm hay sửa
  endpoint nào.
- **FR-049**: Trước khi đóng, feature PHẢI ghi chú "(045: ...)" cạnh các câu cũ không còn đúng, ít nhất FR-013 của spec 017
  ("ba mục, không nhân bản") và recipe Q-33.

### Key Entities

- **Flow** (`directus_flows`): một tự động hóa. Trường liên quan: tên (chuỗi thường hoặc `$t:<khóa>`), mô tả, trạng thái,
  trigger và tùy chọn, cài đặt theo dõi, thao tác đầu.
- **Thao tác** (`directus_operations`): một bước của flow. Nối tới bước kế tiếp qua resolve (thành công) và reject (lỗi). Mỗi
  thao tác chỉ có một nối đi vào theo mỗi loại.
- **Chuỗi dịch** (`directus_translations`): bản dịch của một khóa ở một ngôn ngữ, do admin tạo. Feature chỉ đọc, trừ khi người
  dùng tạo khóa mới từ ô tên (FR-032), việc mà ô nhãn dịch được đã làm.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-30; dòng ghi "đo" đã chạy thử. Đường dẫn tính từ `apps/web/src/` khi không ghi khác.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Danh sách Flows | Đọc từ store, sắp xếp theo giá trị đang lưu; menu dòng ba mục; chọn nhiều dòng (D-231); chưa có tìm kiếm | `modules/settings/routes/flows/FlowsOverviewRoute.vue:50`, `:87`, `:125` |
| 2 | Nơi hiện tên flow chưa dịch | Danh sách (`:224`, `:238`, `:247`), `FlowRoute.vue:154`, `:213`, `:276`, `OperationDetail.vue:153`, `components/CopyToDialog.vue:16`, `components/sidebar/FlowSidebarDetail.vue:38`, `composables/use-run-manual-flow.ts:284`, `interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue:32`, `operations/trigger/index.ts:22` | tìm `flow.name` trong `apps/web/src` |
| 3 | Nơi thiếu trong mô tả đầu vào | Hộp thoại "Copy To" và tên trợ năng của canvas; đã thêm vào FR-027 (hàng 2, 3). Directus 12 cũng không dịch hộp thoại "Copy To" trong PR 27472 | như dòng 2; diff của PR 27472 |
| 4 | Nối từ trigger tới thao tác đầu | Là một trường riêng của flow (`operation`), không nằm trong resolve, reject của thao tác. Bỏ sót thì bản sao có đủ thao tác nhưng không chạy bước nào; đã thêm vào FR-004, FR-006 | `apps/api/src/database/migrations/20220429A-add-flows.ts:17`; PR 28206, `use-duplicate.ts` |
| 5 | Hàm dịch có sẵn | Có hai cách: dịch cả chuỗi sau `$t:`, và thay từng `$t:<khóa>` trong chuỗi. Cách thứ hai không nhận dấu gạch dưới trong khóa, trong khi ô khóa dịch tạo khóa có gạch dưới. FR-025 theo cách thứ nhất, cách nhãn field dùng | `utils/translate-object-values.ts`; `interfaces/_system/system-input-translated-string/InputTranslatedString.vue` |
| 6 | Khóa không có bản dịch | [Inference] App hiện tên khóa không kèm `$t:` và ghi một cảnh báo ở console; E2E coi cảnh báo đó là lỗi, nên ca test của US3 kịch bản 4 cần được miễn | `lang/index.ts:43` |
| 7 | Bản dịch người dùng nạp được | Chỉ nạp chuỗi của ngôn ngữ đang dùng; người dùng có quyền vào app đọc được `directus_translations` | `stores/translations.ts`; `libs/system-data/src/app-access-permissions/app-access-permissions.yaml:85` |
| 8 | Quyền vào trang Flows | Module Settings chỉ mở cho admin, nên FR-008 chỉ kiểm được bằng test với quyền giả lập | `modules/settings.ts:299` |
| 9 | Xóa flow | Xóa flow thì thao tác của nó bị xóa theo ở DB | `20220429A-add-flows.ts`; `apps/api/src/services/flows.service.ts` |
| 10 | Mẫu có sẵn trong app | Nhân bản policy (hộp thoại một ô tên, ở lại danh sách), ô tìm của trang Policies, ô tìm bỏ dấu của trang tài liệu | `modules/settings/routes/policies/`; `docs/search.ts:22` |
| 11 | Directus app 11.17.4 | Danh sách Flows không có nhân bản, tìm kiếm hay bộ lọc, in thẳng tên. Đo 2026-12-30: hiện nguyên `$t:<khóa>` (D-251.1) | `directus/app/src/modules/settings/routes/flows/overview.vue` |
| 12 | Hàm kiểm điều kiện có sẵn ở web (validation, condition) | Đo 2026-12-30 trên mô tả trống (null): "trống" không khớp, "không trống" khớp, "khác x" và "không thuộc danh sách" khớp. API trên Postgres trả ngược lại ở cả bốn (đo cùng ngày): "trống" gồm null, ba điều kiện kia loại null. Directus 12 lọc bằng hàm này. FR-022 theo API, nên không dùng thẳng được | `@directus/utils` `validatePayload`; `apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts:196`, `:226`, `:311` |
| 13 | Bộ lọc có sẵn của app | Ô tìm kiếm chung đã có nút bộ lọc và số điều kiện; danh sách field đã có cách giới hạn field, nhưng bộ lọc chưa chuyển cách đó xuống | `components/SearchInput.vue`, `components/FieldList.vue:43`, `interfaces/_system/system-filter/` |
| 14 | Giá trị của Status, Trigger, accountability | Field không khai báo danh sách giá trị, nên bộ lọc hiện ô chữ thường (FR-024) | `libs/system-data/src/fields/flows.yaml`; `system-filter/InputGroup.vue:91` |

[Inference] Directus không phải đổi gì. Flow nhân bản là các dòng thường, tạo qua route có sẵn. Ảnh hưởng duy nhất là tên
`$t:<khóa>` trong bảng dùng chung (D-251.1): đội còn dùng Directus app sẽ thấy khóa thay cho tên.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–044). Mỗi mã có
một mục loại `doc` trong `tests/parity/accepted-differences.ts`, thêm ở lượt 1 cùng commit. Cả ba mã được chủ dự án
kiêm tech lead duyệt ngày 2026-12-30.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-251 | Danh sách Flows: nhân bản flow, ô tìm kiếm và bộ lọc | Không có ba tính năng này; menu dòng có ba mục | Thêm mục "Duplicate Flow" với hộp thoại đặt tên, ô tìm theo tên, mô tả, và bộ lọc theo field chạy trên trang; chỉ dùng route cả hai API đều có | Yêu cầu chủ dự án 2026-12-29; hành vi tương đương một phần của Directus 12 (PR 28206) | khác (`doc`, duyệt 2026-12-30) | — |
| D-251.1 | Tên flow dạng `$t:<khóa>` | App hiện nguyên chuỗi `$t:<khóa>` ở danh sách, tiêu đề trang flow, nút flow tay và lời báo sau khi chạy; không có lỗi trang, flow vẫn chạy (đo 2026-12-30) | App hiện bản dịch theo ngôn ngữ của người dùng; giá trị lưu giống nhau ở hai app | Yêu cầu chủ dự án 2026-12-29; như nhãn field, collection và như Directus 12 (PR 27472) | khác (`doc`, đã đo, duyệt 2026-12-30) | — |
| D-251.2 | Ô tên trong drawer của flow | Ô chữ thường | Ô chữ có thêm việc chọn hoặc tạo khóa dịch; tên thường lưu như trước | Để dùng được D-251.1 mà không phải gõ tay `$t:`; như Directus 12 (PR 27472) | khác (`doc`, duyệt 2026-12-30) | — |

**Cần xác nhận**: không còn câu nào cho chủ dự án (tám câu chốt ngày 2026-12-30, xem "Clarifications").
D-251, D-251.1, D-251.2 đã duyệt ngày 2026-12-30.

**Câu hỏi cho chủ thiết kế** (Nguyên tắc XII, recipe Q-66): không còn câu nào. Cả bảy câu duyệt theo đề xuất ngày
2026-12-30; câu trả lời ở [contracts/web.md](./contracts/web.md) §7:

1. Vị trí ô tìm kiếm và bộ lọc trên trang, và chúng có mặt hay không khi chưa có flow nào.
2. Trạng thái "No Results": icon, câu chữ, nút xóa từ khóa và bộ lọc.
3. Mục "Duplicate Flow": icon và vị trí trong menu dòng.
4. Hộp thoại nhân bản: bố cục, nhãn của ô tên và của nút xác nhận.
5. Ô tên dịch được trong drawer: chiều rộng và cách đứng cạnh ô Status.
6. Có làm nổi phần chữ khớp trong bảng như trang Policies hay không.
7. Các điểm trên ở màn hình 360 px và cảm ứng (D-243).

## Clarifications

### Session 2026-12-30 (chủ dự án, `/speckit.clarify`)

- Q: Sau khi nhân bản xong, app ở lại danh sách hay mở flow mới? → A: Ở lại danh sách; flow mới hiện trong bảng, lời báo nêu
  tên (FR-011).
- Q: Cạnh ô tìm kiếm có cần bộ lọc theo field không? → A: Có, bộ lọc đầy đủ như trang Content, giống Directus 12 (FR-020 đến
  FR-023). Đề xuất ban đầu là không.
- Q: Trong bộ lọc, người dùng nhập giá trị của trạng thái và trigger bằng cách nào? → A: Chọn từ danh sách có tên đã dịch,
  không phải gõ giá trị gốc (FR-024).
- Q: Từ khóa và bộ lọc có được nhớ sau khi rời trang không? → A: Không; mỗi lần mở trang là danh sách đầy đủ (FR-019).
- Q: Ô tìm kiếm có bỏ dấu tiếng Việt không? → A: Có, kể cả `đ` với `d`, như ô tìm của trang tài liệu; bộ lọc vẫn so đúng dấu
  (FR-014).
- Q: Ô tên trong drawer của flow có đổi sang ô chọn hoặc tạo khóa dịch không? → A: Có; gõ tên thường vẫn như trước (FR-032,
  FR-033, D-251.2).
- Q: Bản sao lấy nội dung từ dữ liệu đã nạp trên trang hay đọc lại từ API? → A: Đọc lại flow gốc từ API lúc người dùng xác
  nhận (FR-012).
- Q: Có sao chép cột do admin tự thêm vào `directus_flows`, `directus_operations` không? → A: Không; chỉ các trường chuẩn
  (FR-004).

### Sửa khi `/speckit.plan` (2026-12-30, theo số đo ở [research.md](./research.md))

- FR-009 và edge case mất kết nối: một lần ghi cho cả flow và thao tác, nên không còn trường hợp flow dở.
- FR-012: phải đọc đủ mọi thao tác; mặc định API cắt ở 100.
- FR-021: nêu kiểu của field; tùy chọn của trigger không lọc được.
- FR-022 và edge case điều kiện chưa điền: bỏ qua điều kiện chưa có giá trị. Câu cũ ("xử lý như ở trang Content, không làm
  bảng trống") tự mâu thuẫn. Thêm hai ngoại lệ: chữ `null`, điều kiện mà API trả lỗi.
- FR-047: đã đo đủ. D-251.1 ghi theo số đo.

### Duyệt 2026-12-30 (chủ dự án kiêm tech lead và chủ thiết kế, sau `/speckit.plan`: "Duyệt hết")

- D-251, D-251.1, D-251.2: duyệt, loại `doc`.
- Q-66: cả bảy câu theo đề xuất ở [contracts/web.md](./contracts/web.md) §7.
- Hai lượt: tên và nhân bản trước, tìm kiếm và bộ lọc sau ([plan.md](./plan.md) mục "Hai lượt"). Tài liệu 045 đề xuất một lượt.

### Sửa khi `/speckit.analyze` (2026-12-30, chủ dự án: sửa hết)

- FR-011, FR-027: lời báo nhân bản xong dùng tên hiển thị.
- FR-033: chỗ nhận focus khi drawer mở giữ như trước, và không bao giờ là nút khóa dịch, vì Enter ở đó xóa khóa. Câu cũ ghi ô
  tên nhận focus; đo trên app thật thì focus ở khung drawer khi tạo và ở tab đầu tiên khi sửa.
- FR-021 và edge case flow hơn 100 thao tác: ghi hai giới hạn.
- SC-003, SC-008, FR-043: sửa câu cho khớp cách ghi một lần, ba kịch bản không vào E2E được, và ảnh mới.
- `proxy-directus` không so được `_ieq`, `_nieq`, `_nicontains` với API vì Directus 11.17.4 từ chối (D-250); xem
  [contracts/tests.md](./contracts/tests.md).

### Sửa khi làm lượt 1 (2026-12-30)

- Edge case ký tự đặc biệt trong bản dịch: phần trong ngoặc nhọn bị bỏ, như nhãn field (chủ dự án chọn "Như nhãn field"). Câu
  cũ ghi hiện đúng như admin gõ.
- FR-027 không thêm nơi nào sau khi rà lại code (research R7).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Quản trị viên có một bản sao của flow 10 thao tác trong dưới 30 giây, từ lúc mở menu dòng tới lúc thấy flow mới
  trong danh sách, không phải dựng lại thao tác nào.
- **SC-002**: Với flow mẫu có đủ 15 loại thao tác và cả hai loại nhánh, 100% trường ở cột "Sao chép" của FR-004 giống flow gốc,
  100% nối trỏ trong flow mới, và flow gốc không đổi trường nào.
- **SC-003**: Trong mọi ca API từ chối lần ghi được kiểm, có 0 flow và 0 thao tác mới còn lại.
- **SC-004**: Bản sao của flow theo lịch và theo sự kiện chạy 0 lần trước khi được bật.
- **SC-005**: Trong danh sách 200 flow, kết quả hiện trong 0,2 giây sau mỗi lần gõ hoặc đổi bộ lọc, với 0 request được gửi.
- **SC-006**: 0 lần bật, tắt hàng loạt tác động lên một flow không hiện trên bảng.
- **SC-007**: Ở cả hai ngôn ngữ, 100% nơi trong bảng FR-027 hiện tên đã dịch và không nơi nào hiện chuỗi `$t:`.
- **SC-008**: 100% kịch bản của US1 đến US4 đạt ở cả ba cấu hình, bằng chuột và bằng bàn phím; công cụ kiểm trợ năng báo 0 lỗi
  ở sáng và tối. Ba kịch bản chỉ kiểm bằng unit test: US1 kịch bản 9 (cần quyền giả lập, dòng 8 của bảng hiện trạng), US2 kịch
  bản 4 (cần hệ thống chưa có flow nào), US3 kịch bản 4 (E2E coi cảnh báo thiếu khóa là lỗi, dòng 6).
- **SC-009**: Flow nhân bản từ Backoffice mở được ở Directus app với đủ thao tác và nối, và chạy được sau khi bật.
- **SC-010**: 0 bài kiểm hiện có về dữ liệu ghi của trang Flows và về bộ lọc ở các trang khác đổi kết quả.
- **SC-011**: Trên bảng ca gồm mọi toán tử mà bộ lọc cho chọn ở mỗi field, có và không có giá trị trống, 100% ca mà API trả lời
  được cho cùng tập flow với API trên Postgres.

## Assumptions

- Người dùng của danh sách Flows là admin; người dùng thường chỉ gặp tên flow ở nút flow tay và lời báo.
- Hậu tố " (copy)" giống nhau ở hai ngôn ngữ, như nhân bản policy và dashboard hiện nay.
- Thứ tự sắp xếp theo tên giữ cách so hiện nay; feature chỉ đổi giá trị đem so từ tên đang lưu sang tên hiển thị.
- Ô tên trong hộp thoại nhân bản là ô chữ thường; muốn dùng khóa dịch cho bản sao thì sửa ở drawer của flow mới.
- Chuyển flow có tên `$t:` sang môi trường khác bằng Environment Sync (032) thì chuỗi dịch phải được chuyển cùng (nhóm
  translations); feature không tự kèm.
- Extension của Directus đọc store flows nhận tên đang lưu, không phải tên đã dịch.
- [Unverified] Hành vi của Directus 12 lấy từ mô tả và diff của PR 28206, PR 27472; repo này chưa chạy bản đó. Khi spec khác
  Directus 12 thì theo spec.
- Phụ thuộc: trình chỉnh sửa Flows (017), chọn nhiều flow (D-231), chuỗi dịch của admin (010, 016), ô khóa dịch (013), nút
  flow tay (013, 014), bộ lọc của Content (014, 044), trang tài liệu (033), đổi ngôn ngữ nhanh (D-242), màn hình nhỏ (D-243).

**Ngoài phạm vi**: thư mục cho flow và module Flows riêng (cần cột mới và route mới: Nguyên tắc II, VI); import, export
flow bằng file (Environment Sync của 032 đã làm); nhân bản nhiều flow một lần; nhân bản sang môi trường khác; dịch mô tả
của flow và tên thao tác; lọc theo người tạo hoặc theo thao tác của flow; lưu bộ lọc thành bookmark; các phần khác của PR
28206 (vị trí "None (Hidden)" của trigger tay, From Name của thao tác gửi mail, ô Collections tìm được).
