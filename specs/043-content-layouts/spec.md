# Feature Specification: Ba layout riêng của Backoffice cho Content (Tree, Timeline, Spreadsheet)

**Feature Branch**: `043-content-layouts` (làm trên `main` như 012–042, không tạo branch; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts`)
**Created**: 2026-12-23
**Status**: Lượt 1 (phần chung và Tree) viết xong 2026-12-23; lượt 2 (Timeline) và lượt 3
(Spreadsheet, tài liệu) viết xong 2026-12-24. CI lượt 1: 51389783637 xanh;
lượt 2 và 3: 51418568949 xanh (9a93e406; một job parity quá giờ, chạy lại xanh)
**Input**: User description: "Feature 043: ba layout mới cho trang collection của module Content, chỉ có ở app
Backoffice: Tree, Timeline, Spreadsheet. Bối cảnh: Content có năm layout của Directus (tabular, cards, calendar, kanban,
map). Người dùng có dữ liệu cha con (danh mục, menu, đơn vị), dữ liệu có ngày bắt đầu và ngày kết thúc (kế hoạch, hợp
đồng, chiến dịch) và nhu cầu sửa nhanh nhiều dòng thì hiện phải dùng bảng rồi mở từng item. Chủ dự án chốt ngày
2026-12-23: viết layout nội bộ của Backoffice (không cài extension layout của Directus) và làm cả ba trong một feature.
[...] Phần chung: 1. Ba layout xuất hiện trong ô chọn Layout của trang collection Content cùng năm layout có sẵn [...].
2. Tìm kiếm, bộ lọc, chọn nhiều item [...] hoạt động như ở layout bảng. 3. Layout thiếu điều kiện dữ liệu hiện lời báo
[...]. 4. Preset có layout mới mở ở app Directus: spec ghi hành vi đo được [...]. 5. Ba layout chạy ở cả ba cấu hình
[...]. Tree: 6–12 [...]. Timeline: 13–18 [...]. Spreadsheet: 19–24 [...]. Chung: 25–27 [...]. Khác biệt với Directus
ghi từ D-239 [...]. Ngoài phạm vi: extension layout của Directus cho cùng việc; Timeline kéo thả đổi ngày và phụ thuộc
giữa các thanh (Gantt); Spreadsheet dán vùng, kéo điền, công thức, thêm dòng tại chỗ, sửa field quan hệ tại chỗ; Tree
nhiều cột như bảng; ba layout trong drawer chọn item và trên các trang Files, Users, Activity; layout Form, Gallery,
Chart; mọi thay đổi ở API." (bản đầy đủ: khối `/speckit.specify` trong `docs/speckit/043-content-layouts.md`)

**Điều kiện trước `/speckit.plan`** (Governance):

- [Inference] Không sửa constitution (3.5.0): feature chỉ thêm layout ở app web; không thêm bảng, cột, migration, route
  hay biến môi trường; năm layout có sẵn, route và luồng màn hình của Content giữ như Directus app (Nguyên tắc VI). Ba
  layout mới ghi theo Nguyên tắc X (bảng "Khác biệt so với Directus", tech lead duyệt). `/speckit.plan` kiểm lại ở
  Constitution Check.
- Không dependency mới: Timeline dùng thư viện biểu đồ đã cài (chủ dự án, clarify 2026-12-23). Nếu số đo của lượt 1 buộc
  đổi thư viện thì dừng, ghi giấy phép, phiên bản, kích thước và hỏi chủ dự án trước.
- Chủ dự án chốt hai điểm ngày 2026-12-23 trước khi viết spec và mười hai điểm ở hai lượt `/speckit.clarify` cùng ngày
  (mục "Clarifications"). Mười hai điểm chờ ở Assumptions đều đã chốt; chi tiết mới của dòng thêm tại chỗ (FR-039,
  FR-044a đến FR-044c) được chủ dự án duyệt ngày 2026-12-23 sau `/speckit.plan`.
- D-239, D-239.2: chủ dự án duyệt ngày 2026-12-23. D-239.1: duyệt theo số đo M1, cùng ngày.
- Recipe Q-61 (Tree) và Q-63 (Spreadsheet): chủ dự án kiêm chủ thiết kế duyệt ngày 2026-12-23. Q-62 (Timeline): duyệt
  cùng ngày; câu 3 (hình của mốc: hình thoi) duyệt 2026-12-24 sau phép đo M3. Câu trả lời ở [contracts/web.md](./contracts/web.md) §6.
- Lượt 1 đã đo M1 đến M4 (2026-12-23, research.md mục "Kết quả đo lượt 1"). Câu dựa trên đọc code mà chưa chạy thử có
  nhãn [Inference] hoặc [Unverified].

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Xem dữ liệu cha con thành cây (Priority: P1) 🎯 MVP

Người quản lý nội dung có một collection mà mỗi item có thể có item cha trong cùng collection (danh mục, menu, đơn vị).
Họ chọn layout Tree ở trang collection và thấy các item gốc; mở một nút thì thấy các con của nó. Mỗi nút hiện tiêu đề
theo template và một dòng phụ tùy chọn. Bấm một nút thì mở item như ở layout bảng.

**Why this priority**: Layout bảng không cho thấy quan hệ cha con; đây là nhu cầu đầu tiên chủ dự án nêu và là lát cắt
nhỏ nhất dùng được.

**Independent Test**: Trên một collection có field cha, sáu item ở ba cấp: test component khẳng định request nạp cấp gốc,
request nạp con khi mở một nút, request biết nút nào có con, và `layout_options` ghi ra; E2E mở cây tới cấp ba rồi mở
một item.

**Acceptance Scenarios**:

1. **Given** collection có đúng một field cha, **When** người dùng chọn layout Tree, **Then** field cha được chọn sẵn và
   cây hiện các item không có cha, theo thứ tự của FR-015.
2. **Given** cây đang hiện, **When** người dùng mở một nút có con, **Then** các con của nút đó được nạp và hiện thụt vào
   một cấp; các nút khác không nạp lại.
3. **Given** một nút không có con, **When** cây hiện nút đó, **Then** nút không có nút mở, trước khi người dùng thử mở.
4. **Given** một cấp có nhiều item hơn số nạp mỗi lần, **When** người dùng bấm nạp thêm ở cuối cấp đó, **Then** phần kế
   tiếp của cấp đó hiện ra, các cấp khác giữ nguyên.
5. **Given** collection không có field cha nào, **When** người dùng chọn layout Tree, **Then** layout hiện lời báo nêu
   cần một field quan hệ nhiều-một trỏ về chính collection, không hiện lỗi.
6. **Given** người dùng đang tìm kiếm hoặc đặt bộ lọc, **When** kết quả hiện, **Then** các item khớp hiện thành danh
   sách phẳng có phân trang kèm lời báo rằng cây đang tắt vì đang lọc (FR-022).
7. **Given** người dùng đóng một nút rồi tải lại trang, **When** cây hiện lại, **Then** mọi nút ở trạng thái đóng (trạng
   thái mở không lưu vào preset).

---

### User Story 2 - Sắp xếp lại cây bằng kéo thả hoặc bàn phím (Priority: P1)

Người quản lý nội dung kéo một nút sang cha khác, ra cấp gốc, hoặc đổi vị trí giữa các anh em. Người dùng bàn phím làm
được cùng các việc đó qua menu của nút. Khi API từ chối, cây trở về như trước và lời báo hiện ra.

**Why this priority**: Xem cây mà không sắp xếp được thì vẫn phải mở từng item để đổi cha; hai story này cùng nhau mới
thay được cách làm hiện nay.

**Independent Test**: Test trình duyệt kéo một nút sang cha khác và khẳng định request ghi field cha; đổi thứ tự anh em
và khẳng định request sắp xếp; làm lại cả hai bằng menu bàn phím; giả lập API trả 403 và khẳng định cây trở về trạng
thái trước.

**Acceptance Scenarios**:

1. **Given** người dùng có quyền sửa field cha, **When** họ thả nút A vào nút B, **Then** A thành con của B, lưu ngay,
   và cây hiện A dưới B.
2. **Given** nút A có con cháu đang hiện, **When** người dùng kéo A lên chính nó hoặc lên một con cháu của nó, **Then**
   chỗ thả bị từ chối và không có request nào được gửi.
3. **Given** collection có field sắp xếp tay, **When** người dùng thả một nút vào giữa hai anh em, **Then** thứ tự mới
   được lưu và giữ sau khi tải lại.
4. **Given** collection không có field sắp xếp tay, **When** người dùng kéo một nút, **Then** chỉ đổi cha được; không có
   chỗ thả để đổi thứ tự giữa các anh em.
5. **Given** người dùng chỉ dùng bàn phím, **When** họ mở menu của một nút, **Then** có các mục tương đương mọi thao tác
   kéo thả: lên, xuống (khi có field sắp xếp tay), chuyển vào nút đứng trước, chuyển vào một nút bất kỳ ("Chuyển vào…"),
   chuyển ra ngoài một cấp, chuyển ra gốc.
6. **Given** người dùng không có quyền sửa field cha, **When** cây hiện, **Then** không có tay kéo và menu không có mục
   đổi cha; không có quyền sửa field sắp xếp thì không có mục đổi thứ tự.
7. **Given** API từ chối một lần lưu, **When** câu trả lời về, **Then** nút trở về vị trí cũ và lời báo lỗi hiện ra.
8. **Given** người dùng đang tìm kiếm hoặc lọc, **When** danh sách phẳng hiện, **Then** không kéo thả được và menu không
   có mục di chuyển.

---

### User Story 3 - Xem item có ngày bắt đầu và ngày kết thúc trên trục thời gian (Priority: P2)

Người lập kế hoạch có collection với ngày bắt đầu và ngày kết thúc (kế hoạch, hợp đồng, chiến dịch). Họ chọn layout
Timeline, chọn hai field ngày, và thấy mỗi item là một thanh trên trục thời gian nằm ngang. Họ lùi, tới, về hôm nay, đổi
mức thời gian, và bấm một thanh để mở item. Bản đầu chỉ xem.

**Why this priority**: Calendar cho thấy item theo ngày nhưng không cho so độ dài và sự chồng lấn của nhiều item; đây là
nhu cầu thứ hai chủ dự án nêu. Không chặn Tree.

**Independent Test**: Trên collection có hai field ngày và các item: có đủ hai ngày, thiếu ngày kết thúc, thiếu ngày bắt
đầu, nằm ngoài khoảng xem. Test component khẳng định filter của request theo khoảng đang xem, request đếm item thiếu
ngày bắt đầu, và `layout_options` ghi ra; test trình duyệt khẳng định bảng thay thế có đủ các item đang hiện.

**Acceptance Scenarios**:

1. **Given** collection có ít nhất một field ngày, **When** người dùng chọn field bắt đầu và field kết thúc, **Then**
   mỗi item giao với khoảng đang xem hiện thành một thanh từ ngày bắt đầu tới ngày kết thúc.
2. **Given** một item không có ngày kết thúc, hoặc chưa chọn field kết thúc, **When** trục hiện, **Then** item hiện
   thành một mốc ở ngày bắt đầu.
3. **Given** có item không có ngày bắt đầu, **When** trục hiện, **Then** các item đó không hiện trên trục và một dòng
   báo nêu số item như vậy.
4. **Given** người dùng bấm lùi, tới hoặc hôm nay, **When** khoảng xem đổi, **Then** chỉ item giao với khoảng mới được
   nạp; khoảng đang xem và mức thời gian được lưu vào preset.
5. **Given** số item giao với khoảng đang xem vượt giới hạn một lần nạp, **When** trục hiện, **Then** một lời báo nêu
   rằng còn item chưa hiện; không có item nào bị bỏ mà không báo.
6. **Given** người dùng bấm một thanh hoặc một mốc, **When** bấm, **Then** item mở như ở layout bảng.
7. **Given** người dùng bàn phím hoặc trình đọc màn hình, **When** họ tới layout, **Then** có một chế độ Bảng nhìn thấy
   được, liệt kê các item đang hiện với tiêu đề, ngày bắt đầu, ngày kết thúc; bấm một dòng, hoặc nhấn Enter hay Space
   trên dòng, là mở item.
8. **Given** đã chọn field màu, **When** trục hiện, **Then** thanh mang màu của item; tiêu đề nằm ở nhãn dòng, không nằm
   trên thanh, và màu không là kênh duy nhất mang thông tin.
9. **Given** nhiều item giao với khoảng đang xem, **When** trục hiện, **Then** mỗi item nằm trên một dòng riêng, theo thứ
   tự ngày bắt đầu (FR-032).
10. **Given** collection không có field ngày nào, **When** người dùng chọn layout Timeline, **Then** layout hiện lời báo
    nêu cần một field ngày, không hiện lỗi.

---

### User Story 4 - Sửa nhanh nhiều ô ngay trên lưới (Priority: P2)

Người nhập liệu cần sửa cùng lúc vài field của nhiều item. Họ chọn layout Spreadsheet, đi giữa các ô bằng phím mũi tên,
sửa giá trị ngay trong ô, thấy ô nào đã đổi, rồi bấm Lưu một lần. Lỗi kiểm tra dữ liệu hiện ở đúng ô. Họ hủy được mọi
thay đổi, được hỏi lại khi rời trang còn thay đổi chưa lưu, và thêm được item mới ở dòng trống cuối lưới.

**Why this priority**: Giảm số lần mở item khi sửa hàng loạt; nhu cầu thứ ba chủ dự án nêu. Rủi ro dữ liệu cao hơn hai
layout kia nên làm sau cùng.

**Independent Test**: Trên collection có field chuỗi, số, boolean, ngày giờ, field có lựa chọn và một field quan hệ: test
trình duyệt sửa ba ô ở hai dòng, bấm Lưu và khẳng định có đúng một request ghi chứa đúng ba thay đổi; giả lập API trả
lỗi kiểm tra dữ liệu và khẳng định lỗi nằm ở đúng ô, thay đổi còn nguyên.

**Acceptance Scenarios**:

1. **Given** layout Spreadsheet đang hiện, **When** người dùng chọn cột, đổi độ rộng cột, sắp xếp, đổi trang, **Then**
   các việc đó hoạt động và lưu vào preset như ở layout bảng.
2. **Given** một ô của field kiểu chuỗi, số, boolean, ngày giờ hoặc field có danh sách lựa chọn, **When** người dùng
   nhấn Enter hoặc F2 (hoặc bấm đúp), **Then** ô vào chế độ sửa với ô nhập hợp kiểu; Enter nhận giá trị, Esc bỏ.
3. **Given** một ô của field quan hệ, file, JSON, soạn thảo, field nhóm, field chỉ đọc, field có điều kiện hiển thị,
   khóa chính hoặc field hệ thống tự sinh, **When** người dùng thử sửa, **Then** ô không vào chế độ sửa và có cách mở
   item để sửa.
4. **Given** người dùng đã đổi vài ô, **When** họ nhìn lưới, **Then** mỗi ô đã đổi có dấu, và có nút Lưu, nút Hủy cùng
   số thay đổi chưa lưu.
5. **Given** có thay đổi chưa lưu, **When** người dùng bấm Lưu, **Then** các item mới được gửi trước thành một phần, rồi
   thay đổi của các item đã có thành một phần (FR-039); thành công thì dấu biến mất và lưới hiện giá trị đã lưu.
6. **Given** API từ chối một thay đổi trong lô (kiểm tra dữ liệu hoặc quyền), **When** câu trả lời về, **Then** không
   thay đổi nào của phần đó được ghi, ô gây lỗi có lời báo khi app xác định được ô (FR-041), một lời báo chung hiện ra,
   và mọi thay đổi vẫn còn để sửa tiếp.
7. **Given** có thay đổi chưa lưu, **When** người dùng rời trang, đổi trang của lưới, đổi sắp xếp, đổi bộ lọc hoặc đổi
   layout, **Then** app hỏi lại trước khi bỏ thay đổi, như trang item.
8. **Given** người dùng bấm Hủy, **When** xác nhận, **Then** mọi ô trở về giá trị đã lưu.
9. **Given** người dùng chỉ dùng bàn phím, **When** họ ở trong lưới, **Then** phím mũi tên chuyển ô, và lưới là một điểm
   dừng Tab của trang: khi không sửa, Tab rời lưới; khi đang sửa một ô, Tab nhận giá trị rồi sang ô sửa được kế tiếp.
10. **Given** người dùng không có quyền sửa một field, **When** lưới hiện, **Then** ô của field đó chỉ hiện giá trị.
11. **Given** người dùng bấm nút tạo item, **When** bấm, **Then** trang item mới mở như hiện nay.
12. **Given** người dùng có quyền tạo item, **When** họ nhập giá trị vào dòng trống cuối lưới, **Then** dòng đó thành một
    item chờ lưu có dấu riêng, và một dòng trống mới hiện ra.
13. **Given** có item chờ lưu và có ô đã đổi, **When** người dùng bấm Lưu, **Then** các item mới được tạo trước, rồi các
    thay đổi được ghi; một lời báo nêu số item đã tạo.
14. **Given** collection có field bắt buộc mà dòng mới không nhập được trên lưới, **When** người dùng bấm Lưu, **Then**
    dòng mới có lời báo nêu tên field, và không có gì được gửi.
15. **Given** còn thay đổi chưa lưu, **When** người dùng chọn vài item, **Then** các nút xóa, lưu trữ, sửa hàng loạt bị
    tắt kèm lời giải thích; Lưu hoặc Hủy xong thì dùng lại được.

---

### User Story 5 - Ba layout dùng preset, bookmark, tìm kiếm, bộ lọc và chọn nhiều như năm layout có sẵn (Priority: P2)

Người dùng chọn một trong ba layout mới ở ô Layout, chỉnh tùy chọn ở panel Layout, lưu thành bookmark, và lần sau mở lại
thấy đúng layout và tùy chọn đó. Tìm kiếm, bộ lọc, chọn nhiều item để sửa hàng loạt, xóa, lưu trữ, và tải trang hiện
tại thành CSV hoạt động như ở layout bảng.

**Why this priority**: Không có phần này thì ba layout là ba màn rời, không thuộc trang collection. Mỗi layout tự kiểm
phần này trong story của mình; story này kiểm phần dùng chung.

**Independent Test**: Với từng layout: chọn layout, đổi một tùy chọn, tạo bookmark, tải lại, khẳng định preset ghi ra và
layout hiện lại đúng; đặt bộ lọc và khẳng định request mang bộ lọc; chọn hai item và khẳng định thanh thao tác hàng
loạt hiện.

**Acceptance Scenarios**:

1. **Given** trang collection của Content, **When** người dùng mở ô Layout, **Then** có tám mục: năm layout có sẵn và ba
   layout mới, mỗi mục có tên và icon.
2. **Given** người dùng chọn một layout mới và đổi tùy chọn, **When** tải lại trang hoặc mở bookmark, **Then** layout và
   tùy chọn hiện lại như đã lưu.
3. **Given** một layout mới đang hiện, **When** người dùng tìm kiếm hoặc đặt bộ lọc, **Then** dữ liệu của layout theo
   tìm kiếm và bộ lọc đó, và dòng đếm item đổi theo.
4. **Given** một layout mới đang hiện, **When** người dùng chọn nhiều item, **Then** sửa hàng loạt, xóa, lưu trữ dùng
   được theo quyền, như ở layout bảng.
5. **Given** collection tắt ô tìm kiếm hoặc tắt export (022) hoặc người dùng không có quyền export (025), **When** một
   layout mới hiện, **Then** ô tìm kiếm và mục tải CSV ẩn như ở layout bảng.
6. **Given** các trang Files, Users, Activity, Presets (danh sách), Translations, **When** người dùng mở ô Layout ở đó,
   **Then** ba layout mới không có trong danh sách (D-239.2).
7. **Given** collection có preset với một layout mới, **When** người dùng mở drawer chọn item của một field quan hệ trỏ
   tới collection đó, **Then** drawer hiện layout đó ở chế độ chọn: bấm một item là chọn nó; không kéo thả, không sửa ô
   (FR-008a).

---

### User Story 6 - Chạy song song với Directus 11.17.4 (Priority: P2)

Một hệ thống chạy cả Directus app và Backoffice trên cùng DB. Người dùng lưu preset với layout mới ở Backoffice rồi mở
cùng collection ở Directus app. Hành vi của Directus app được đo, ghi lại, và người dùng có cách trở về một layout của
Directus. Năm layout có sẵn và preset của chúng không đổi.

**Why this priority**: Preset nằm ở bảng dùng chung (Nguyên tắc II); phải biết trước ảnh hưởng tới người dùng Directus
app.

**Independent Test**: Ở cấu hình E2E proxy-directus: tạo preset của user với layout mới qua Backoffice, mở cùng
collection ở Directus app, ghi điều nhìn thấy (vùng danh sách, ô chọn layout, lỗi console), đổi về layout bảng ở Directus
app, rồi mở lại ở Backoffice.

**Acceptance Scenarios**:

1. **Given** preset có layout mới, **When** mở collection ở Directus app, **Then** hành vi khớp với mô tả đã đo ở
   D-239.1.
2. **Given** tình huống trên, **When** người dùng chọn một layout của Directus ở Directus app, **Then** preset trở về
   layout đó và cả hai app hiện đúng.
3. **Given** API là Directus (cấu hình proxy-directus hoặc cross-site), **When** người dùng dùng ba layout mới ở
   Backoffice, **Then** chúng hoạt động như khi API là Backoffice.
4. **Given** preset của năm layout có sẵn, **When** feature này có mặt, **Then** request và preset ghi ra của năm layout
   đó không đổi.

---

### Edge Cases

- Tree: collection có hai field cha trở lên: không tự chọn, người dùng chọn ở tùy chọn; chưa chọn thì hiện lời báo.
- Tree: dữ liệu đã có vòng lặp cha con (A là cha của B, B là cha của A): các item đó không có đường tới gốc nên không
  hiện trong cây; layout không tìm và không sửa vòng lặp (Giới hạn G-1). Chúng vẫn hiện ở danh sách phẳng khi lọc.
- Tree: item có cha mà người dùng không được đọc: item không hiện ở cấp gốc, và không tới được qua
  cha vì cha cũng không hiện (đo ở M2, cả hai API). Item vẫn hiện ở danh sách phẳng khi lọc.
- Tree: xóa một nút có con: kết quả theo luật xóa của quan hệ trong data model (như ở layout bảng); cây nạp lại.
- Tree: chọn một nút cha không chọn các con của nó.
- Tree: người khác đổi cây trong lúc mình đang xem: cây chỉ đúng sau khi nạp lại; một lần thả dựa trên dữ liệu cũ vẫn
  gửi và API quyết định.
- Tree: thả một nút vào nút đang đóng: nút được chuyển; nút đích hiện là có con.
- Tree: item trong một cấp chưa có số thứ tự hoặc có số trùng: lần đổi thứ tự đầu tiên ở cấp đó đánh số lại cả cấp.
- Timeline: ngày kết thúc trước ngày bắt đầu: hiện thành một mốc ở ngày bắt đầu.
- Timeline: field bắt đầu và field kết thúc khác kiểu (`date` và `dateTime`): cả hai dùng được; múi giờ như calendar.
- Timeline: item rất dài, bắt đầu trước và kết thúc sau khoảng đang xem: thanh phủ hết khoảng, có dấu cho biết còn tiếp
  ở hai đầu.
- Spreadsheet: tự làm mới trang (auto refresh) khi còn thay đổi chưa lưu: thay đổi chưa lưu giữ nguyên trên dữ liệu mới.
- Spreadsheet: dòng có thay đổi chưa lưu bị người khác xóa: lần lưu bị API từ chối. API không cho biết dòng
  nào hỏng trong một lô (đo ở M4: 403 chỉ nêu field và collection), nên chỉ có lời báo chung (FR-041).
- Spreadsheet: người khác sửa cùng ô: lần ghi sau thắng, như trang item.
- Spreadsheet: xóa, lưu trữ hoặc sửa hàng loạt khi còn thay đổi chưa lưu: các nút đó bị tắt tới khi Lưu hoặc Hủy
  (FR-042a).
- Spreadsheet: dòng mới chỉ có ô trống (người dùng vào sửa rồi bỏ): không tính là item chờ lưu.
- Spreadsheet: phần tạo thành công, phần sửa bị từ chối: item mới đã có và hiện sau khi nạp lại; thay đổi của item đã có
  còn nguyên (FR-039).
- Spreadsheet: người dùng có quyền tạo nhưng không có quyền sửa: dòng trống vẫn có; ô của item đã có chỉ hiện giá trị.
- Spreadsheet: quyền theo từng item (luật của policy) chỉ biết khi lưu: ô vẫn sửa được. API từ chối thì chỉ có
  lời báo chung, vì lỗi quyền của API không nêu item (đo ở M4; FR-041).
- Spreadsheet: flow và hook chạy theo từng item của lô. Ở phần sửa, khi một item bị từ chối thì flow kiểu action của
  các item đứng trước đã chạy dù dữ liệu được hoàn lại (đo ở M4, cả hai API). Ở phần tạo thì flow không chạy. Điều này
  cũng áp cho lần chuyển nút của Tree.
- Spreadsheet: giá trị rỗng của field bắt buộc: báo ở ô trước khi lưu khi app biết được; nếu không, API báo.
- Chung: preset có layout mới mà layout thiếu field phù hợp (field đã bị xóa): lời báo của FR-006, không lỗi.
- Chung: màn hình hẹp (768px): ba layout không làm trang cuộn ngang; phần rộng tự cuộn bên trong.
- Chung: collection singleton không có trang danh sách nên không có ba layout.
- Chung: một extension layout đăng ký cùng id với layout mới: [Inference] layout nội bộ thắng; plan ghi hành vi đo được.

## Requirements *(mandatory)*

### Functional Requirements

**Chung**

- **FR-001**: App PHẢI có ba layout mới cho trang collection của Content: Tree, Timeline, Spreadsheet. Chúng là layout
  nội bộ của Backoffice, không phải extension, và có mặt mà không cần cài gì (chủ dự án, 2026-12-23).
- **FR-002**: Ô chọn Layout của trang collection Content PHẢI liệt kê ba layout mới cùng năm layout có sẵn, mỗi layout có
  tên (en-US, vi-VN) và icon.
- **FR-003**: Mỗi layout mới PHẢI có phần tùy chọn ở panel Layout và lưu tùy chọn, truy vấn của mình vào preset và
  bookmark theo đúng dạng preset sẵn có (một khóa theo id layout), không ghi gì khác vào DB.
- **FR-004**: Id của ba layout trong preset là `bo-tree`, `bo-timeline`, `bo-spreadsheet` (chủ dự án, clarify 2026-12-23).
- **FR-005**: Ở ba layout mới, các việc sau PHẢI hoạt động như ở layout bảng: tìm kiếm, bộ lọc, chọn nhiều item, sửa
  hàng loạt, xóa, lưu trữ, mở item khi bấm, dòng đếm item, quyền theo collection và field, công tắc tìm kiếm và export
  của collection (022, 024), quyền export theo policy (025), mục tải trang hiện tại thành CSV.
- **FR-006**: Layout thiếu điều kiện dữ liệu PHẢI hiện lời báo nêu loại field cần có và không hiện lỗi: Tree cần một
  field quan hệ nhiều-một trỏ về chính collection; Timeline cần một field ngày.
- **FR-007**: Ba layout mới PHẢI hoạt động ở cả ba cấu hình (API Backoffice, API Directus qua proxy, cross-site); chúng
  chỉ dùng các route mà cả hai API đều có. Không có probe.
- **FR-008**: Ba layout mới xuất hiện ở trang collection của Content, ở trang Settings > Presets (form của một preset của
  collection người dùng) và trong drawer chọn item. Các trang Files, Users, Activity, danh sách Presets, Translations
  giữ năm layout (chủ dự án, clarify 2026-12-23; D-239.2).
- **FR-008a**: Drawer chọn item gặp preset có layout mới PHẢI dựng layout đó ở chế độ chọn, như năm layout có sẵn: bấm
  một item là chọn hoặc bỏ chọn nó, không mở item. Ở chế độ chọn: Tree mở, đóng và nạp thêm được nhưng không kéo thả và
  không có menu di chuyển; Timeline lùi, tới, đổi mức thời gian được, bấm một thanh là chọn, và bảng thay thế có ô chọn
  cho từng dòng; Spreadsheet không sửa ô, không có dòng trống, không có nút Lưu và Hủy. Thay đổi tùy chọn layout trong drawer không ghi vào
  preset, như năm layout có sẵn.
- **FR-009**: Năm layout có sẵn, preset của chúng và request chúng gửi KHÔNG ĐƯỢC đổi.
- **FR-010**: Người không dùng ba layout mới KHÔNG phải tải phần hiển thị của chúng khi mở trang Content.
- **FR-011**: Preset có id layout mà app không biết vẫn rơi về layout bảng như hiện nay (FR-020 của 014).

**Tree**

- **FR-012**: Field cha là một field quan hệ nhiều-một trỏ về chính collection. Người dùng chọn field cha ở tùy chọn; khi
  collection chỉ có một field như vậy, nó được chọn sẵn. Loại field khác không chọn được.
- **FR-013**: Mỗi nút PHẢI hiện tiêu đề theo một template hiển thị (mặc định là template hiển thị của collection) và một
  dòng phụ tùy chọn theo template thứ hai. Tree không có nhiều cột (chủ dự án, clarify 2026-12-23).
- **FR-014**: Cây PHẢI nạp theo cấp: ban đầu chỉ các item có field cha rỗng; con của một nút nạp khi mở nút đó. Mỗi cấp
  nạp 100 item mỗi lần và có nút nạp thêm (chủ dự án, clarify 2026-12-23). Mỗi nút PHẢI biết mình có con hay không trước
  khi mở. Focus ở lại nút nạp thêm; lần nạp cuối làm nút biến mất thì focus sang item đầu tiên vừa nạp.
- **FR-015**: Thứ tự anh em: theo field sắp xếp tay của collection nếu có; nếu không, theo field và chiều chọn ở tùy
  chọn (mặc định khóa chính, tăng dần).
- **FR-016**: Trạng thái mở, đóng của nút KHÔNG lưu vào preset; mở lại trang thì mọi nút đóng.
- **FR-017**: Người có quyền sửa field cha PHẢI kéo thả được một nút sang cha khác hoặc ra gốc; thay đổi lưu ngay.
- **FR-018**: Khi collection có field sắp xếp tay và người dùng có quyền sửa nó, người dùng PHẢI kéo thả được để đổi thứ
  tự giữa các anh em. Không có field sắp xếp tay thì không đổi thứ tự được.
  Thứ tự lưu bằng cách đánh số lại field sắp xếp của các anh em trong cấp đó, và chỉ của cấp đó. Cấp chưa nạp hết item
  thì chưa đổi được thứ tự trong cấp; chuyển một nút vào cấp như vậy chỉ ghi field cha.
- **FR-019**: App PHẢI chặn việc thả một nút vào chính nó hoặc vào con cháu của nó, trước khi gửi request, dựa trên các
  nút đang hiện. Với mục "Chuyển vào…" (FR-020), đích có thể chưa hiện trên cây, nên app PHẢI đọc chuỗi cha của đích và
  từ chối khi gặp chính nút đang chuyển, hoặc khi chuỗi đó không đọc được tới
  gốc (thiếu quyền, hoặc vòng lặp có sẵn).
- **FR-020**: Mọi thao tác kéo thả của Tree PHẢI có cách làm tương đương bằng bàn phím qua menu của nút (lên, xuống,
  chuyển vào nút đứng trước, chuyển vào một nút bất kỳ, chuyển ra ngoài một cấp, chuyển ra gốc). Mục "Chuyển vào…" mở
  drawer chọn item có sẵn, chọn một item làm cha mới (chủ dự án, 2026-12-23: không có mục này thì collection không có
  field sắp xếp tay có những lần kéo thả mà bàn phím không làm được).
- **FR-021**: Khi API từ chối một lần lưu của Tree, cây PHẢI trở về trạng thái trước và hiện lời báo lỗi. Trạng thái trước
  gồm: field cha, vị trí, số con và trạng thái mở của hai cấp bị ảnh hưởng. Đổi cha và đổi thứ tự của một thao tác PHẢI
  gửi trong một request, nên không có ca ghi field cha xong mà thứ tự bị từ chối (chủ dự án, 2026-12-23; bản trước gửi
  hai request). API ghi một lô trong một transaction (đo ở M4, cả hai API).
- **FR-021a**: Khi một lần lưu của Tree chưa xong, kéo thả và các mục di chuyển PHẢI bị khóa tới khi có kết quả.
- **FR-022**: Khi đang tìm kiếm hoặc có bộ lọc, Tree PHẢI hiện các item khớp thành danh sách phẳng (không thụt cấp, có
  phân trang như layout bảng) kèm lời báo rằng cây đang tắt vì đang lọc; không kéo thả, không menu di chuyển (chủ dự án,
  clarify 2026-12-23). Bỏ tìm kiếm và bộ lọc thì cây hiện lại.
- **FR-023**: Dòng đếm item của Tree nêu tổng số item của collection theo tìm kiếm và bộ lọc hiện tại, không phải số nút
  đang hiện.

**Timeline**

- **FR-024**: Timeline dùng được khi collection có ít nhất một field kiểu `date`, `dateTime` hoặc `timestamp`. Tùy chọn:
  field bắt đầu (bắt buộc), field kết thúc, template tiêu đề, field màu (như calendar, D-233), mức thời gian.
- **FR-025**: Mỗi item giao với khoảng đang xem PHẢI hiện thành một thanh từ ngày bắt đầu tới ngày kết thúc. Item không
  có ngày kết thúc, hoặc có ngày kết thúc trước ngày bắt đầu, hiện thành một mốc ở ngày bắt đầu.
- **FR-026**: Item không có ngày bắt đầu KHÔNG hiện trên trục; một dòng báo PHẢI nêu số item như vậy (theo tìm kiếm và bộ
  lọc hiện tại).
- **FR-027**: Mức thời gian là ngày, tuần, tháng hoặc quý và quyết định độ dài của khoảng đang xem. Có nút lùi, tới (dịch
  đúng một khoảng) và hôm nay. Khoảng đang xem và mức thời gian PHẢI lưu vào preset.
- **FR-028**: Timeline chỉ nạp item giao với khoảng đang xem. Khi số item vượt giới hạn một lần nạp, layout PHẢI hiện
  lời báo; không bỏ item mà không báo. Giới hạn là 500 item cho khoảng đang xem
  (chủ dự án, clarify 2026-12-23); con số chỉ đổi sau khi báo chủ dự án, nếu lượt 1 đo thấy biểu đồ chậm ở 500 thanh.
  Lời báo PHẢI chỉ cách thấy các item còn lại: chọn mức thời gian ngắn hơn, hoặc lọc.
- **FR-029**: Bấm một thanh hoặc một mốc PHẢI mở item như ở layout bảng. Bản đầu chỉ xem: không kéo thanh để đổi ngày.
- **FR-030**: Timeline PHẢI có một bảng thay thế cho người dùng bàn phím và trình đọc màn hình: một chế độ Bảng nhìn
  thấy được, chuyển bằng nút, mỗi item đang hiện một dòng với tiêu đề, ngày bắt đầu, ngày kết thúc; dòng nhận focus, bấm
  hoặc nhấn Enter, Space là mở item như layout bảng (chủ dự án, 2026-12-23; bản đầu ghi "link mở item"). Khi đã chọn
  field màu, bảng có thêm cột của field đó, hiện giá trị như layout bảng.
- **FR-031**: Khi có field màu, thanh mang màu của item; không có màu thì dùng màu của theme. Tiêu đề của item nằm ở
  nhãn dòng, không nằm trên thanh (chủ dự án, 2026-12-23; bản đầu yêu cầu chữ trên thanh đạt AA). Màu không là kênh duy
  nhất mang thông tin.
- **FR-032**: Timeline bản đầu KHÔNG nhóm dòng theo field: mỗi item một dòng, sắp theo ngày bắt đầu rồi theo khóa chính
  (chủ dự án, clarify 2026-12-23).
- **FR-033**: Múi giờ và cách đọc `date`, `dateTime`, `timestamp` của Timeline như ở calendar.
- **FR-034**: Timeline PHẢI vẽ bằng thư viện biểu đồ đã có trong app (thư viện của Insights, 018), không thêm dependency
  (chủ dự án, clarify 2026-12-23). Thư viện đó vẽ được 500 thanh trong dưới 0,1 giây và báo sự kiện bấm vào thanh
  (đo ở M3 trên máy phát triển). Người dùng
  bàn phím tới từng item qua bảng thay thế của FR-030, không qua từng thanh.

**Spreadsheet**

- **FR-035**: Spreadsheet là một lưới có cùng các việc của layout bảng: chọn cột, đổi độ rộng cột, sắp xếp, phân trang,
  chọn dòng; các tùy chọn đó lưu vào preset dưới id của Spreadsheet, tách khỏi layout bảng.
- **FR-036**: Ô sửa được tại chỗ: field kiểu chuỗi, số, boolean, ngày giờ và field có danh sách lựa chọn (một giá trị).
  Plan ghi danh sách kiểu và interface thành một bảng cố định có test.
- **FR-037**: Ô KHÔNG sửa tại chỗ: field quan hệ, file, JSON, soạn thảo, field nhóm, field chỉ đọc, field có điều kiện
  hiển thị, khóa chính, field hệ thống tự sinh (ngày tạo, người tạo, ngày sửa, người sửa), và field người dùng không có
  quyền sửa. Các ô này hiện giá trị như layout bảng, và người dùng mở item để sửa.
- **FR-038**: Thay đổi PHẢI được giữ tạm trên trang cho tới khi Lưu hoặc Hủy. Mỗi ô đã đổi có dấu; trang hiện số thay
  đổi chưa lưu cùng nút Lưu và nút Hủy (chủ dự án, clarify 2026-12-23). Không có chế độ mỗi ô lưu ngay.
- **FR-039**: Lưu PHẢI gửi mọi thay đổi của các item đã có trong một lần, và phần đó là tất cả hoặc không gì cả: một
  thay đổi bị từ chối thì không thay đổi nào của phần đó được ghi. Các item mới (FR-044) gửi thành một phần riêng, cũng
  tất cả hoặc không gì cả, trước phần sửa; phần tạo bị từ chối thì phần sửa không được gửi. Khi phần tạo thành công mà
  phần sửa bị từ chối, các item mới đã có, thay đổi của item đã có còn nguyên để sửa tiếp, và lời báo PHẢI nói rõ điều
  đó (thứ tự hai phần: chủ dự án duyệt 2026-12-23). API hoàn lại cả lô sửa và cả lô tạo khi có một
  dòng sai (đo ở M4, cả hai API).
- **FR-039a**: Trong lúc đang lưu, nút Lưu, nút Hủy và việc sửa ô PHẢI bị khóa, để một lần bấm không gửi hai lô.
- **FR-039b**: Khi request Lưu không có trả lời (mất mạng, hết giờ), mọi thay đổi và dòng mới còn nguyên, và lời báo PHẢI
  nói app không biết dữ liệu đã ghi hay chưa. Lưới PHẢI nạp lại được trước khi cho Lưu lần nữa, để người dùng đối chiếu
  và bỏ các dòng mới đã được tạo.
- **FR-040**: Lưu chỉ gửi các field người dùng đã đổi của các item đã đổi. Một ô chỉ tính là đã đổi khi giá trị, sau khi
  đưa về kiểu của field, khác giá trị gốc; chuỗi rỗng và null là hai giá trị khác nhau.
- **FR-041**: Lỗi kiểm tra dữ liệu và lỗi quyền của API khi lưu PHẢI hiện ở đúng ô khi API cho biết item và field, kèm
  một lời báo chung; khi API không cho biết ô thì chỉ có lời báo chung. Thay đổi vẫn còn để sửa tiếp. Khi API chỉ nêu
  field mà không nêu item, app đánh dấu ô của field đó ở các dòng có thay đổi ở field đó, và lời báo nói rằng API không
  nêu dòng (chủ dự án, 2026-12-23; research R6.5). Lời báo chung có nút đưa focus tới ô lỗi đầu tiên khi có ô được đánh
  dấu.
- **FR-042**: Khi còn thay đổi chưa lưu (ô đã đổi hoặc dòng mới), app PHẢI hỏi lại trước khi: rời trang, đổi trang của
  lưới, đổi số dòng mỗi trang, đổi sắp xếp, đổi tìm kiếm hoặc bộ lọc, đổi layout, mở bookmark khác, mở item, đóng tab,
  bỏ một cột đang có thay đổi chưa lưu. Refresh không hỏi, vì thay đổi được giữ (FR-045). Đổi độ rộng cột, thêm cột hay
  đổi chỗ cột vẫn ghi vào preset như layout bảng và KHÔNG ĐƯỢC làm mất thay đổi.
- **FR-042a**: Khi còn thay đổi chưa lưu, các nút xóa, lưu trữ và sửa hàng loạt PHẢI bị tắt, kèm lời giải thích rằng cần
  Lưu hoặc Hủy trước; chúng dùng lại được ngay sau khi Lưu thành công hoặc Hủy (chủ dự án, clarify 2026-12-23; đề xuất
  ban đầu là hỏi lại). Import, chạy flow bằng tay và sắp xếp tay bằng kéo dòng cũng bị tắt như vậy. Lời giải thích PHẢI là
  chữ nhìn thấy được cạnh nút Lưu, không chỉ là tên hay `title` của nút, vì nút bị tắt không nhận focus.
- **FR-043**: Lưới PHẢI dùng được bằng bàn phím theo mẫu lưới: phím mũi tên chuyển ô, Enter hoặc F2 vào sửa, Enter nhận,
  Esc bỏ; lưới là một điểm dừng Tab của trang: khi không sửa, Tab rời lưới; khi đang sửa một ô, Tab nhận giá trị rồi
  sang ô sửa được kế tiếp (chủ dự án, 2026-12-23). Trường hợp biên: ở ô không sửa được, Enter và F2 không làm gì; ở ô
  boolean, Enter vào sửa và Space đổi giá trị; khi bộ chọn ngày hoặc danh sách đang mở, Esc đầu tiên chỉ đóng bộ chọn,
  Esc tiếp theo bỏ sửa; Ctrl/Cmd + A khi đang sửa chọn hết chữ của ô.
- **FR-044**: Người có quyền tạo item PHẢI thêm được item mới ngay trên lưới: cuối lưới có một dòng trống, nhập vào các ô
  sửa được tại chỗ của dòng đó là thêm một item chờ lưu; item mới được tạo khi bấm Lưu (chủ dự án, clarify 2026-12-23;
  đề xuất ban đầu là không thêm dòng). Mỗi ô nhập được của dòng trống
  hiện một khung nét đứt ghi tên cột (chủ dự án chọn mẫu B, 2026-12-24): bấm khung nào, hoặc Enter, F2 hay gõ chữ ở ô đó,
  là vào sửa ô đó; bấm dấu cộng ở đầu dòng thì vào ô chữ hoặc số đầu tiên. Khung của các ô khác đứng yên trong lúc sửa.
  Dòng mới đã có giá trị giữ khung ở các ô còn trống. Bấm sang ô khác khi vừa gõ xong PHẢI mở đúng ô đó, kể cả khi thanh
  Lưu vừa hiện ra đẩy lưới xuống. Bấm ra ngoài ô đang sửa, kể cả vào khoảng trống của trang hay cuối dòng, PHẢI giữ giá trị
  và đóng ô nhập. Nút tạo item vẫn mở trang item như hiện nay. Người không có quyền tạo, và drawer chọn
  item, không có dòng trống.
- **FR-044a**: Sau khi một dòng trống có giá trị, một dòng trống mới PHẢI hiện ra, để thêm được nhiều item trong một lần
  lưu. Dòng mới chưa lưu có dấu riêng, được tính vào số thay đổi chưa lưu, bỏ được từng dòng, và mất khi Hủy (chủ dự án
  duyệt 2026-12-23).
- **FR-044b**: Dòng mới chỉ nhận giá trị ở các ô sửa được tại chỗ (FR-036); ô khác để trống và API đặt giá trị mặc định.
  Khi collection có field bắt buộc không có mặc định mà dòng mới không nhập được (không nằm trong các cột đang hiện,
  hoặc thuộc loại không sửa tại chỗ), app PHẢI báo ở dòng đó, nêu tên field, trước khi gửi; người dùng thêm cột hoặc
  dùng nút tạo item (chủ dự án duyệt 2026-12-23).
- **FR-044c**: Sau khi lưu, lưới nạp lại theo sắp xếp và trang hiện tại; một lời báo PHẢI nêu số item đã tạo, vì item
  mới có thể không nằm ở trang đang xem (chủ dự án duyệt 2026-12-23).
- **FR-045**: Tự làm mới trang KHÔNG ĐƯỢC làm mất thay đổi chưa lưu. Giá trị gốc của ô đã đổi ở server thì ô vẫn giữ giá
  trị người dùng nhập. Dòng có thay đổi mà không còn trên trang sau khi làm mới thì vẫn hiện, có dấu riêng, tới khi Lưu
  hoặc Hủy.

**Chuỗi, tài liệu, thiết kế, a11y**

- **FR-046**: Mọi chuỗi mới PHẢI có en-US và vi-VN.
- **FR-047**: Trang hướng dẫn Content trong docs (033) PHẢI có mục cho ba layout ở hai ngôn ngữ, có ảnh, và nêu các giới
  hạn G-1 tới G-7. Trang PHẢI nói rõ Tree lưu ngay từng thao tác, còn Spreadsheet chỉ lưu khi bấm Lưu.
- **FR-048**: Giao diện của ba layout chưa có mẫu trong design-system. Plan PHẢI ghi phần chưa có mẫu thành câu hỏi mở
  cho design owner (Q-61 Tree, Q-62 Timeline, Q-63 Spreadsheet: ba recipe riêng, mỗi recipe duyệt trước lượt của
  layout đó; chủ dự án, clarify 2026-12-23) và không tự chọn (Nguyên tắc XII).
- **FR-049**: Ba layout PHẢI dùng được bằng bàn phím, có nhãn cho mọi điều khiển, giữ thứ tự focus hợp lý, trả focus sau
  khi đóng menu hay hộp thoại, và đạt AA ở sáng và tối. Ngoại lệ, nếu có, PHẢI được chủ dự án duyệt và ghi vào spec.
- **FR-049a**: Thứ tự focus: thanh công cụ của layout (Timeline) hoặc thanh Lưu (Spreadsheet), rồi vùng chính, rồi phân
  trang. Trong một dòng của Tree: ô chọn, tiêu đề, nút mở đóng, menu. Sau khi Lưu thành công, focus về ô đang chọn của
  lưới; Lưu lỗi thì về lời báo; đóng hộp hỏi lại thì về nơi đã mở nó.
- **FR-049b**: Trình đọc màn hình PHẢI được báo khi: một nút được chuyển, một cấp nạp xong, khoảng đang xem của Timeline
  đổi, số thay đổi chưa lưu đổi, Lưu lỗi. Vùng đang nạp có `aria-busy`; layout rỗng có lời báo. Mỗi ô của lưới có tên
  gồm tên cột; dòng mới có tên riêng; ô không sửa được có `aria-readonly`.
- **FR-049c**: Ngoại lệ a11y (chủ dự án duyệt 2026-12-23): tay đổi độ rộng cột của Spreadsheet chỉ dùng chuột, như layout
  bảng. Tay kéo của Tree chỉ dùng chuột và không phải ngoại lệ, vì menu của nút làm được mọi việc của nó (FR-020).
- **FR-050**: Ba layout KHÔNG ĐƯỢC làm trang cuộn ngang ở màn hình từ 360px (768px trước D-243 của spec 012).

**Chạy song song với Directus**

- **FR-051**: Lượt 1 PHẢI đo hành vi của Directus app khi mở preset có layout mới (preset của user, của role, global) và
  ghi vào D-239.1 trước khi viết layout đầu tiên. Kết quả nặng hơn dự kiến (Directus app không dùng được trang collection
  và không đổi lại layout được) thì dừng và báo chủ dự án.
- **FR-052**: Backoffice PHẢI lưu id thật của layout mới vào preset, đúng dạng preset sẵn có; không có khóa riêng nào
  khác cho layout (chủ dự án, clarify 2026-12-23).

**Test**

- **FR-053**: Mỗi layout PHẢI có test component khẳng định request đọc (field, filter, sort, limit) và tùy chọn ghi vào
  preset; test trình duyệt cho bàn phím, kéo thả (Tree) và a11y sáng, tối; E2E ở ba cấu hình trên một collection tạo
  riêng mỗi lần chạy (có field cha, field sắp xếp, hai field ngày). Mỗi layout PHẢI có test cho chế độ chọn trong drawer
  chọn item (FR-008a): bấm là chọn, không có kéo thả hay sửa ô.
- **FR-054**: PHẢI có một ca E2E ở cấu hình proxy-directus đo Directus app với preset có layout mới (FR-051).
- **FR-055**: Không có test parity mới: API không đổi. Các mã D-239.x có mục loại `doc` trong danh sách khác biệt đã
  chấp nhận.

**Giới hạn** (ghi trong spec và trong trang hướng dẫn)

- **G-1**: Tree không tìm và không sửa vòng lặp cha con đã có sẵn trong dữ liệu; item trong vòng lặp không hiện trong cây.
  Khi người khác vừa đổi cây mà màn hình chưa nạp lại, một lần thả vẫn có thể tạo ra vòng lặp.
- **G-2**: Collection lớn cần index trên field cha (030) để cây nạp nhanh; app không tự tạo index.
- **G-3**: Timeline bản đầu chỉ xem.
- **G-4**: Spreadsheet không dán nhiều ô, không kéo điền, không sửa field quan hệ tại chỗ. Dòng mới chỉ
  nhận các field sửa được tại chỗ (FR-044b).
- **G-5**: Preset có layout mới mở ở Directus app theo D-239.1.
- **G-6**: Trạng thái mở, đóng của cây không được nhớ.
- **G-7**: Tree đánh số thứ tự riêng trong từng cấp, nên hai cấp có thể có số trùng nhau. Sau đó sắp xếp tay ở layout bảng
  làm API đánh số lại cả collection (hành vi có sẵn của API khi có số trùng).

**Ngoài phạm vi**: extension layout của Directus cho cùng việc; Timeline kéo thả đổi ngày và phụ thuộc giữa các thanh
(Gantt); Timeline nhóm dòng theo field; Spreadsheet dán vùng, kéo điền, công thức, sửa field quan hệ tại chỗ; Tree nhiều cột như
bảng; ba layout trên các trang Files, Users, Activity, Translations và danh sách Presets; kéo thả và sửa ô trong drawer
chọn item; layout Form, Gallery, Chart; mọi thay đổi ở API. (Bản mô tả ban đầu để cả drawer chọn item ngoài phạm vi;
clarify 2026-12-23 đưa drawer vào (FR-008a), đưa thêm dòng tại chỗ vào (FR-044) và bỏ nhóm dòng của Timeline (FR-032).)

### Key Entities

- **Preset / bookmark** (bảng dùng chung với Directus): layout đang chọn, tùy chọn và truy vấn theo từng id layout, tìm
  kiếm, bộ lọc. Feature này chỉ thêm ba id layout và các khóa tùy chọn của chúng; không thêm cột.
- **Field cha**: field quan hệ nhiều-một của một collection trỏ về chính collection đó; rỗng nghĩa là item gốc.
- **Field sắp xếp tay**: field sắp xếp mà collection khai báo trong data model; quyết định thứ tự anh em và việc có đổi
  thứ tự được hay không.
- **Tùy chọn của Tree**: field cha, template tiêu đề, template dòng phụ, field và chiều sắp xếp.
- **Tùy chọn của Timeline**: field bắt đầu, field kết thúc, template tiêu đề, field màu, mức thời gian,
  khoảng đang xem.
- **Tùy chọn của Spreadsheet**: các cột, độ rộng cột, sắp xếp, số dòng mỗi trang.
- **Thay đổi chưa lưu** (Spreadsheet): theo khóa chính của item và tên field, cùng các item mới chưa có khóa chính; chỉ
  sống trên trang, không lưu ở đâu.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code ngày 2026-12-23 (chi tiết: phần "Ghi chú" của `docs/speckit/043-content-layouts.md`); các dòng ghi "đo" có số ở research.md.

| Điều đã đọc | Kết quả |
|-------------|---------|
| Layout hiện có ở Backoffice | Năm layout của Directus; layout của extension chạy được từ 020 |
| Backoffice gặp id layout lạ trong preset | Rơi về layout bảng (FR-020 của 014) |
| Directus app gặp id layout lạ trong preset | Vùng danh sách trống, ô Layout hiện chữ `bo-tree` và vẫn đổi được (đo ở M1) |
| Ô chọn Layout | Dùng chung ở sáu trang: Content, Files, Users, Activity, Presets, Translations; chưa lọc theo trang |
| Ghi nhiều item trong một request | Cả hai API nhận, trong một transaction: một dòng sai thì cả lô được hoàn lại (đo ở M4) |
| Thứ có sẵn để dùng lại | Cây kéo thả lồng nhau của interface quan hệ dạng cây (013), thư viện biểu đồ của Insights (018), bảng của layout bảng (014) |

Lượt 1 đã đo và ghi vào research (2026-12-23): Directus app với preset có layout mới (user, role, global); ba request của Tree trên bảng
tự tham chiếu lớn, có và không có index trên field cha; thư viện biểu đồ với 100, 500, 2000 thanh; ghi một lô có một dòng
sai ở cả hai API.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–042). Cả ba
mã chờ tech lead duyệt sau `/speckit.plan`; D-239.1 và D-239.2 viết lại theo số đo của lượt 1 và câu trả lời của
`/speckit.clarify`. Mỗi mã có một mục loại `doc` trong `tests/parity/accepted-differences.ts`, thêm ở lượt 1.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-239 | Giao diện: layout của trang collection Content | Năm layout: tabular, cards, calendar, kanban, map | Thêm ba layout nội bộ Tree, Timeline, Spreadsheet; chỉ dùng các route cả hai API đều có; không đổi API, DB | Yêu cầu chủ dự án 2026-12-23 | khác (`doc`, duyệt 2026-12-23) | — |
| D-239.1 | Preset trong bảng dùng chung có id của layout mới | Directus app không có layout đó (đo ở M1 với preset của user, role, global): vùng danh sách trống, không lỗi console, không ghi gì khi mở; ô Layout hiện chữ `bo-tree`; chọn Table ở ô đó thì bảng hiện lại (preset của user bị sửa thành `tabular`; với preset của role, global thì app tạo preset riêng cho user, preset chung giữ `bo-tree`) | Hiện layout mới; id lạ khác rơi về bảng | Preset dùng chung (Nguyên tắc II); Backoffice không ghi gì ngoài dạng preset sẵn có | khác (`doc`, đã đo, chờ duyệt) | — |
| D-239.2 | Nơi ô chọn Layout liệt kê layout | Mọi layout đã đăng ký hiện ở mọi trang có ô chọn Layout và trong drawer chọn item | Ba layout mới ở trang collection Content, form preset và drawer chọn item (chế độ chọn); không có ở các trang Files, Users, Activity, danh sách Presets, Translations | Ba layout viết cho collection người dùng; chủ dự án chọn ở clarify 2026-12-23 | khác (`doc`, duyệt 2026-12-23) | — |

**Cần xác nhận** (design owner, Nguyên tắc XII; plan viết câu hỏi và đề xuất, không tự chọn). Đã duyệt ngày
2026-12-23, Q-62 câu 3 duyệt 2026-12-24; câu trả lời ở [contracts/web.md](./contracts/web.md) §6:

- Q-61 Tree: hàng nút, thụt cấp, nút mở đóng, tay kéo, chỉ báo chỗ thả, menu di chuyển, nút nạp thêm, danh sách phẳng
  khi lọc, trạng thái rỗng và thiếu field.
- Q-62 Timeline: thanh công cụ (lùi, tới, hôm nay, mức thời gian), trục, thanh, mốc, dấu còn tiếp ở hai đầu,
  các dòng báo, bảng thay thế.
- Q-63 Spreadsheet: ô đang chọn, ô đang sửa, ô đã đổi, ô lỗi, ô chỉ đọc, thanh Lưu và Hủy với số thay đổi, hộp hỏi lại,
  dòng mới ở cuối lưới, nút thao tác hàng loạt bị tắt kèm lời giải thích.
- Tên và icon của ba layout, chuỗi en-US và vi-VN: plan đề xuất bảng chuỗi, design owner duyệt.

## Clarifications

Đã chốt trước khi viết spec (chủ dự án, 2026-12-23):

- Viết layout nội bộ của Backoffice; không cài extension layout của Directus cho cùng việc.
- Làm cả ba layout Tree, Timeline, Spreadsheet trong một feature.

### Session 2026-12-23

- Q: Khi người dùng chọn layout Tree, Timeline hoặc Spreadsheet, Backoffice lưu gì vào preset dùng chung với Directus
  app? → A: Lưu id thật của layout mới, đúng dạng preset sẵn có; lượt 1 đo Directus app rồi ghi D-239.1, nặng hơn dự
  kiến thì dừng và báo (FR-051, FR-052).
- Q: Ở layout Spreadsheet, một ô vừa sửa được ghi vào database lúc nào? → A: Giữ tạm trên trang; một nút Lưu gửi tất cả
  trong một lần, tất cả hoặc không gì cả; có Hủy và hộp hỏi lại khi rời trang (FR-038, FR-039, FR-042).
- Q: Ba layout mới xuất hiện trong ô chọn Layout ở những nơi nào? → A: Trang collection của Content, form preset, và
  drawer chọn item (ở chế độ chọn: không kéo thả, không sửa ô); các trang Files, Users, Activity, danh sách Presets,
  Translations giữ năm layout (FR-008, FR-008a, D-239.2). Đề xuất ban đầu là drawer hiện bảng; chủ dự án chọn có drawer.
- Q: Ở layout Tree, khi người dùng đang tìm kiếm hoặc đặt bộ lọc, kết quả hiện thế nào? → A: Danh sách phẳng có phân
  trang kèm lời báo rằng cây đang tắt vì đang lọc; không kéo thả, không menu di chuyển (FR-022).
- Q: Layout Timeline vẽ trục thời gian và các thanh bằng gì? → A: Thư viện biểu đồ đã cài của Insights (apexcharts, kiểu
  thanh theo khoảng), không dependency mới, chỉ xem; lượt 1 chạy thử 100, 500, 2000 thanh, không đạt thì dừng và báo
  (FR-034).

- Q: Ba layout mới mang id nào trong preset? → A: `bo-tree`, `bo-timeline`, `bo-spreadsheet` (FR-004).
- Q: Mỗi nút của layout Tree hiện những gì? → A: Một template tiêu đề và một template dòng phụ tùy chọn; không có nhiều
  cột (FR-013).
- Q: Mỗi lần nạp, Tree lấy bao nhiêu item cho một cấp và Timeline lấy tối đa bao nhiêu item cho khoảng đang xem? → A: Tree
  100 mỗi cấp có nút nạp thêm; Timeline 500, vượt thì hiện lời báo (FR-014, FR-028).
- Q: Timeline bản đầu có nhóm các dòng theo một field không? → A: Không; mỗi item một dòng, nhóm dòng ra ngoài phạm vi
  (FR-032).
- Q: Layout Spreadsheet bản đầu có cho thêm item mới ngay trên lưới không? → A: Có, một dòng trống ở cuối lưới; item mới
  được tạo cùng lần Lưu, gửi thành phần riêng trước phần sửa (FR-039, FR-044 đến FR-044c). Đề xuất ban đầu là không.
- Q: Ở Spreadsheet, khi còn thay đổi chưa lưu mà người dùng bấm xóa, lưu trữ hoặc sửa hàng loạt thì app làm gì? → A: Các
  nút đó bị tắt tới khi Lưu hoặc Hủy, kèm lời giải thích (FR-042a).
- Q: Chủ thiết kế duyệt giao diện của ba layout theo mấy recipe? → A: Ba recipe Q-61, Q-62, Q-63, mỗi recipe duyệt trước
  lượt của layout đó (FR-048).

Bảy câu sau là lượt clarify thứ hai cùng ngày, theo yêu cầu của chủ dự án ("clarify tiếp 7 điểm còn lại"); cả mười hai
điểm chờ đã có câu trả lời.

Sau `/speckit.analyze` 2026-12-23 (chủ dự án: "Sửa tất cả"):

- SC-002 đo trên collection 10 triệu item, theo Nguyên tắc X (test hiệu năng dùng dữ liệu cỡ 10 triệu bản ghi); bản đầu
  ghi 1 triệu.
- Hai edge case của Spreadsheet (dòng bị người khác xóa, quyền theo từng item) và edge case "item có cha không đọc
  được" của Tree viết lại theo research R6.5 và phép đo M2, M4; chưa có số đo.

Duyệt sau `/speckit.plan` (chủ dự án kiêm chủ thiết kế, 2026-12-23: "Duyệt các điểm chờ"):

- D-239 và D-239.2 được duyệt, loại `doc`. D-239.1 chờ phép đo M1 (duyệt cùng ngày, sau khi lượt 1 viết xong).
- Bảng "Điểm chủ dự án duyệt" của plan: điểm 1 và 3 đến 23 được duyệt theo đề xuất; điểm 2 là D-239.1.
- Q-61 Tree: cả tám câu theo đề xuất; cây là danh sách lồng nhau như trang Data Model.
- Q-62 Timeline: thanh công cụ nằm trong layout như calendar (đề xuất ban đầu của plan là header trang); vạch "hôm nay"
  màu error-500; chế độ Bảng mở item bằng dòng bấm được; các câu 2, 4, 6, 7, 8, 9 theo đề xuất; câu 3 (duyệt 2026-12-24): mốc là hình thoi.
- Q-63 Spreadsheet: cả chín câu theo đề xuất; thanh Lưu, Hủy dính phía trên lưới.
- Đánh giá hai checklist a11y và data-safety (chủ dự án: "Sửa và đánh dấu", 2026-12-23): 28 mục thiếu được bổ sung ở
  FR-014, FR-018 đến FR-021a, FR-028, FR-030, FR-039a đến FR-043, FR-045, FR-047, FR-049a đến FR-049c, G-1, G-7, SC-003,
  SC-006, SC-007, SC-014 và Edge Cases. Hai thay đổi thiết kế: Tree thêm mục "Chuyển vào…", và Tree lưu cha cùng thứ tự
  bằng một request thay cho hai (thay câu trả lời của điểm 5 ở plan).
- Theo các câu trả lời của Q-61 đến Q-63, đã sửa FR-021, FR-030, FR-031, FR-039, FR-041, FR-043, FR-044a đến FR-044c, US3 kịch bản 7, 8
  và US4 kịch bản 5, 6, 9.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng chuyển một item sang cha khác trong dưới 30 giây mà không mở trang item, bằng chuột và bằng bàn
  phím.
- **SC-002**: Ở collection 10 triệu item có index trên field cha, cấp gốc của cây và con của một nút hiện trong dưới 2
  giây mỗi lần (M2 đo dưới 0,05 giây mỗi request qua API, cả hai app). Cỡ 10 triệu theo Nguyên tắc X (chủ dự án, sau
  `/speckit.analyze` 2026-12-23; bản đầu ghi 1 triệu).
- **SC-003**: 100% thao tác kéo thả của Tree (đổi thứ tự, vào một nút, ra ngoài một cấp, ra gốc) có cách làm tương đương
  bằng một trong sáu mục menu của FR-020; 0 lần thả vào con cháu gửi request.
- **SC-004**: Ở Timeline, 100% item giao với khoảng đang xem hoặc hiện trên trục hoặc được nêu trong một lời báo; 0 item
  bị bỏ mà không báo trong bộ ca kiểm.
- **SC-005**: Người dùng sửa 20 ô ở 10 item và lưu bằng một lần bấm, trong dưới 2 phút, không mở trang item nào.
- **SC-006**: Trong bộ ca kiểm của Spreadsheet, 0 lần phần sửa hoặc phần tạo ghi dở dang (mỗi phần là
  tất cả hoặc không gì cả); 100% lỗi mà API cho biết item và field hiện ở
  đúng ô; 0 lần mất thay đổi chưa lưu mà không hỏi lại. Bộ ca kiểm nằm ở `contracts/tests.md`, có ca phần tạo xong mà
  phần sửa bị từ chối, và chạy với cả hai API.
- **SC-007**: 0 vi phạm AA ở kiểm tự động của ba layout, ở sáng và tối; 0 chỗ trang cuộn ngang ở 768px.
  Phần kiểm tự động không thấy được (thứ tự focus, tên có nghĩa, màu không là kênh duy nhất) được kiểm tay theo
  `design-system/qa/handoff-checklist.md` khi đóng mỗi lượt.
- **SC-008**: Test của năm layout có sẵn xanh mà không sửa kỳ vọng nào về request hay preset.
- **SC-009**: Hành vi của Directus app với preset có layout mới được đo và ghi ở D-239.1 trước khi layout đầu tiên được
  viết; người dùng Directus app trở về một layout của Directus trong không quá 3 thao tác (M1: ba lần bấm:
  mở mục Layout Options, mở ô Layout, chọn Table).
- **SC-010**: Mở trang Content với layout bảng không tải phần hiển thị của ba layout mới (kiểm tự động).
- **SC-011**: Trang hướng dẫn Content có mục cho cả ba layout ở hai ngôn ngữ, mỗi layout ít nhất một ảnh.
- **SC-012**: E2E của ba layout xanh ở cả ba cấu hình.
- **SC-013**: Người dùng thêm 5 item mới trên lưới Spreadsheet và lưu bằng một lần bấm, không mở trang item nào.
- **SC-014**: Trong bộ ca kiểm, 0 request ghi ngoài phạm vi: Timeline không gửi request ghi; Tree chỉ ghi field cha và
  field sắp xếp của các anh em trong cấp đích; Spreadsheet chỉ ghi field người dùng đã đổi và item mới.

## Assumptions

- Người dùng đích là người quản lý nội dung và người nhập liệu trên desktop và tablet (từ 768px), như các màn Content
  khác.
- Collection dùng Tree có field cha do admin tạo ở Data Model; feature không tạo field.
- Phân quyền, kiểm tra dữ liệu, flow, activity, revision đi qua API như mọi lần ghi của trang Content; feature không đổi
  chúng.
- Ba layout không cần route mới, nên chạy được khi API là Directus. [Inference] Chưa đo.
- [Unverified] Một thư viện trục thời gian của bên thứ ba cần giấy phép thương mại; chưa kiểm, nên đề xuất không dùng.

**Điểm chờ `/speckit.clarify`** (mười hai đề xuất của Claude; cả mười hai chốt ở hai lượt clarify 2026-12-23, câu trả
lời ở mục "Clarifications"):

1. Id layout trong preset: **chốt**: `bo-tree`, `bo-timeline`, `bo-spreadsheet` (FR-004).
2. Preset có layout mới ở Directus app: **chốt**: lưu id thật, đo, ghi D-239.1 (FR-052).
3. Nơi ba layout xuất hiện: **chốt, khác đề xuất**: trang collection Content, form preset và drawer chọn item ở chế độ chọn
   (FR-008, FR-008a).
4. Thư viện vẽ Timeline: **chốt**: thư viện biểu đồ đã có, chỉ xem (FR-034).
5. Cách lưu của Spreadsheet: **chốt**: giữ tạm, một nút Lưu (FR-038).
6. Tree khi lọc hoặc tìm kiếm: **chốt**: danh sách phẳng có phân trang (FR-022).
7. Tree nhiều cột: **chốt**: không (FR-013).
8. Giới hạn nạp: **chốt**: Tree 100 mỗi cấp, Timeline 500 (FR-014, FR-028).
9. Field nhóm dòng của Timeline: **chốt**: không ở bản đầu (FR-032).
10. Spreadsheet thêm dòng tại chỗ: **chốt, khác đề xuất**: có dòng mới ở cuối lưới (FR-044).
11. Thao tác hàng loạt khi còn thay đổi chưa lưu ở Spreadsheet: **chốt, khác đề xuất cũ**: tắt nút tới khi Lưu hoặc Hủy
    (FR-042a).
12. Recipe: **chốt**: Q-61, Q-62, Q-63 riêng, duyệt trước lượt của layout đó (FR-048).

**Điểm duyệt sau `/speckit.plan`** (chi tiết của dòng thêm tại chỗ, Claude đề xuất khi ghi câu trả lời 10; chủ dự án
duyệt cả bốn ngày 2026-12-23):

1. Lần Lưu gửi phần tạo trước, phần sửa sau; phần tạo lỗi thì không gửi phần sửa (FR-039). Vì hai phần là hai lần gửi,
   lần Lưu không còn là tất cả hoặc không gì cả cho cả hai phần cộng lại.
2. Thêm được nhiều dòng mới trong một lần lưu; bỏ được từng dòng (FR-044a).
3. Field bắt buộc mà lưới không nhập được: báo ở dòng trước khi gửi (FR-044b).
4. Sau khi lưu, lời báo nêu số item đã tạo (FR-044c).
