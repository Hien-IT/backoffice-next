# Data Safety Requirements Checklist: Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model

**Purpose**: Kiểm chất lượng của yêu cầu về an toàn dữ liệu (đủ, rõ, nhất quán, đo được, không hứa điều chưa đo), không kiểm code
**Created**: 2026-12-15
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/web.md](../contracts/web.md), [contracts/tests.md](../contracts/tests.md)

**Note**: Checklist này do lệnh `/speckit.checklist` tạo từ spec, plan và contracts của feature.
**Review Ownership**: Checklist thuộc về người duyệt yêu cầu. Chỉ đánh dấu `[x]` khi người duyệt xác định tiêu chí về chất lượng yêu cầu đã đạt.
**Marker Semantics**: `[x]` nghĩa là tiêu chí đã được duyệt và đạt về chất lượng yêu cầu. Nó không có nghĩa là phần code đã xong.

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Lúc tạo, mọi mục để trống theo Spec Kit 1.5.0; mục có nhãn
`[Conflict]` hoặc `[Gap]` là chỗ người viết checklist thấy cần xem trước.

Rà ngày 2026-12-15 theo yêu cầu của chủ dự án ("Đánh giá và sửa"): mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ
ghi kèm; "(sửa)" là chỗ thiếu hoặc mâu thuẫn đã sửa trong cùng lần rà; mục để trống là chỗ chưa đạt, lý do ghi kèm.

## Cảnh báo của cặp nhóm 3 và của việc giảm độ dài

- [x] CHK001 - Mỗi cặp nhóm 3 của bảng FR-009 (15 cặp) có được gán đúng một loại mất mát, và năm loại ở FR-020 có khớp bảy khóa `loss` của contracts không? [Consistency, Spec §FR-009, §FR-020, contracts/web.md "Bảng cặp kiểu"]
  - Đánh giá: (sửa) FR-020 liệt kê bảy loại mất mát theo cặp (15 cặp), khớp bảy khóa `loss` của contracts.
- [x] CHK002 - Có yêu cầu cho lời cảnh báo khi một lần lưu có hai mất mát cùng lúc (ví dụ `text` sang `string` kèm độ dài tự chọn, hoặc đổi kiểu nhóm 3 cùng giảm độ dài)? [Coverage, Spec Edge Cases, §FR-014, §FR-020]
  - Đánh giá: (sửa) FR-020: một lần lưu có nhiều nhất một loại mất mát; FR-014 cho đích `string`.
- [x] CHK003 - Lời cảnh báo của `text` sang `string` có nêu cả hai kết quả đã đo (Postgres cắt, MySQL từ chối) ở mức yêu cầu, hay FR-020 chỉ ghi "cắt chuỗi"? [Clarity, Spec §FR-020, Edge Cases, contracts/web.md `type_change_loss_truncate`]
  - Đánh giá: (sửa) FR-020 ghi "bị cắt hoặc bị database từ chối"; chuỗi `type_change_loss_truncate` nêu cả hai.
- [x] CHK004 - `integer` hoặc `bigInteger` sang `float` trên MySQL bị từ chối với số lớn (đo): tên nhóm 3 "mất dữ liệu không báo lỗi" và SC-002 "đúng như nhóm của nó" có còn đúng cho các cặp này trên MySQL? [Conflict, Spec §FR-009, §SC-002, Edge Cases]
  - Đánh giá: (sửa) FR-009 (ghi chú sau bảng): nhóm ghi kết quả xấu nhất, MySQL từ chối hai cặp; SC-002 theo kết quả đã đo của vendor.
- [x] CHK005 - "Giảm độ dài" có ngưỡng rõ (độ dài mới nhỏ hơn độ dài cũ, bất kể dữ liệu), và kết quả theo vendor (cắt hay từ chối) có được ghi là chưa đo? [Clarity, Assumption, Spec §FR-014, điểm chờ 8]
  - Đánh giá: (sửa) FR-014 định nghĩa giảm độ dài; FR-013, FR-014 ghi chưa đo (M5, M11).
- [x] CHK006 - Kiểu đích `string` của cặp nhóm 1, với độ dài mặc định 255 hoặc độ dài admin tự sửa: có yêu cầu cảnh báo khi giá trị đổi ra dài hơn độ dài đó (ví dụ `json` dài, `uuid` với độ dài dưới 36), hay nhóm 1 được gọi "an toàn" mà không kèm điều kiện? [Gap, Spec §FR-009, §FR-016]
  - Đánh giá: (sửa) Chủ dự án 2026-12-15: đo thêm M11 và cảnh báo cắt chuỗi khi đích `string` dưới 255 (FR-009, FR-014).
- [x] CHK007 - "Không mất dữ liệu" của nhóm 2 có kèm điều kiện cho nguồn `string` hoặc `text` mà kiểu đích giữ ít thông tin hơn chuỗi gốc (chuỗi số nhiều chữ số thập phân sang `decimal` hoặc `float`, chuỗi ngày giờ sang `date`)? [Assumption, Gap, Spec §FR-009]
  - Đánh giá: (sửa) Chủ dự án 2026-12-15: đo thêm M12; cặp mất dữ liệu không báo chuyển sang nhóm 3 (FR-009).
- [x] CHK008 - Precision và scale của kiểu đích `decimal` hoặc `float` sửa được trước khi lưu: có yêu cầu cảnh báo khi scale admin chọn làm tròn giá trị ở một cặp nhóm 2? [Gap, Spec §FR-015, §FR-009]
  - Đánh giá: (sửa) FR-009: M12 đo với scale admin chọn; đo thấy làm tròn thì cặp sang nhóm 3.
- [x] CHK009 - Câu "nhóm 1 và nhóm 2 không hiện cảnh báo mất dữ liệu" có phân biệt rõ với các dòng "mặc định cũ bị bỏ" và "index bị xóa", vốn có thể hiện ở mọi nhóm? [Consistency, Spec §FR-017, §FR-020, §FR-026, §SC-005]
  - Đánh giá: (sửa) FR-020: ba dòng mất cấu hình tách khỏi cảnh báo mất dữ liệu; SC-005.
- [x] CHK010 - Các giới hạn FR-040..FR-042 "ghi trong hộp xác nhận khi liên quan": "khi liên quan" có được định nghĩa, và việc không hoàn tác được có là yêu cầu của hộp không? [Ambiguity, Spec §FR-019, §FR-040, §FR-041, §FR-042, contracts/web.md "Hộp xác nhận" mục 3]
  - Đánh giá: (sửa) FR-019: hộp luôn nêu ba điều (database ép dữ liệu, không hoàn tác, bảng lớn bị khóa); FR-042 chỉ ở tài liệu.

## Database từ chối và lần lưu dở dang

- [x] CHK011 - "Lỗi dễ hiểu" của FR-029 có định nghĩa đo được (tiêu đề cố định, chỗ đặt thông báo của database, không câu SQL làm tiêu đề)? [Clarity, Spec §FR-029, contracts/web.md Q-59 câu 4]
  - Đánh giá: (sửa) FR-029: tiêu đề cố định, thông báo database nguyên văn bên dưới, không làm tiêu đề.
- [x] CHK012 - "Field giữ kiểu cũ ở mọi nơi trên giao diện": các nơi đó có được liệt kê (danh sách field, drawer, trang Content, thẻ Indexes)? [Clarity, Spec §FR-029, §FR-030]
  - Đánh giá: (sửa) FR-029 liệt kê bốn nơi.
- [x] CHK013 - "Không thay đổi nào của lần lưu được giữ" khi database từ chối và lần lưu có cả thuộc tính khác: đây là số đo hay kỳ vọng chưa đo, và có ghi riêng cho MySQL không? [Assumption, Spec Edge Cases, §SC-004]
  - Đánh giá: (sửa) Edge Cases: ghi là kỳ vọng chưa đo, M13 trên Postgres và MySQL, điều kiện dừng.
- [x] CHK014 - Các yêu cầu về "database từ chối" (FR-029, SC-004) có giới hạn rõ ở Postgres và MySQL, khi SQLite đo được là không bao giờ từ chối? [Consistency, Spec §FR-011, §FR-029, §SC-004]
  - Đánh giá: (sửa) FR-029 và SC-004 giới hạn ở Postgres và MySQL.
- [x] CHK015 - MySQL không ở chế độ kiểm dữ liệu chặt (nhóm 2 có thể không bị từ chối): có yêu cầu nào về lời trong hộp xác nhận hoặc việc khóa, hay chỉ ghi ở tài liệu? [Gap, Assumption, Spec Assumptions]
  - Đánh giá: (sửa) Assumptions: giao diện không nhận biết, hộp không đổi; chỉ tài liệu (FR-037).
- [x] CHK016 - Request hết thời gian chờ hoặc mất kết nối khi database còn đang đổi một bảng lớn: có yêu cầu giao diện báo gì và admin biết kết quả bằng cách nào? [Gap, Exception Flow, Spec §FR-031, §FR-041, Edge Cases]
  - Đánh giá: (sửa) Chủ dự án 2026-12-15: FR-031 báo chưa rõ kết quả, đọc lại field; chuỗi `type_change_unknown`.
- [x] CHK017 - FR-028 (kiểu đọc lại phải là kiểu mới, nếu không thì báo lỗi) có nhất quán với cặp mà database đọc lại kiểu khác đã đo, như `date` sang `timestamp` trên SQLite đọc lại `dateTime`? [Conflict, Spec §FR-011, §FR-028, Edge Cases]
  - Đánh giá: (sửa) Edge Cases và FR-011: cặp `date` sang `timestamp` trên SQLite có điều kiện M7, dừng nếu không đọc lại `timestamp`.

## Index

- [ ] CHK018 - "Index không thể tồn tại trên kiểu mới" có quy tắc đủ theo loại index, kiểu đích và vendor (ví dụ unique hoặc index thường khi đích là `text` hoặc `json`), hay chỉ có một ví dụ trigram? [Clarity, Gap, Spec §FR-026, research R6]
  - Đánh giá: Chưa đạt: FR-026 nêu quy tắc đã biết (trigram) và giao phần còn lại cho M1; quy tắc đủ theo loại index, kiểu đích, vendor chỉ có sau lượt 1.
- [x] CHK019 - FR-025 và SC-006 hứa index "tồn tại trở lại: cùng tên, cùng cột, cùng unique, cùng loại" khi hành vi của index lúc đổi kiểu chưa đo: yêu cầu có ghi là giả thuyết và có điều kiện dừng theo M1? [Assumption, Spec §FR-025, §SC-006, research R6, R10]
  - Đánh giá: (sửa) FR-025: ghi chưa đo, chọn cách theo M1, điều kiện dừng; SC-006 theo ca kiểm có index.
- [x] CHK020 - Khi phải bỏ index trước lúc đổi kiểu rồi database từ chối: spec có yêu cầu index đã bỏ được tạo lại, và báo thế nào nếu việc tạo lại đó cũng lỗi? [Gap, Recovery, contracts/web.md "Luồng lưu"]
  - Đánh giá: (sửa) FR-027: index đã bỏ phải được tạo lại khi database từ chối; lỗi tạo lại báo như FR-027.
- [x] CHK021 - Khoảng thời gian field không có ràng buộc unique (giữa lúc bỏ và lúc tạo lại): có yêu cầu hoặc giới hạn được ghi về dòng trùng được thêm vào trong lúc đó? [Gap, Spec §FR-025, §FR-027]
  - Đánh giá: (sửa) FR-027: ghi giới hạn lúc ràng buộc unique không có hiệu lực; tài liệu (FR-037).
- [x] CHK022 - FR-027 ghi "form báo" trong khi luồng lưu đã đóng drawer và dùng thông báo dạng toast: hai chỗ có nhất quán, và sau khi thông báo mất admin còn thấy unique hoặc index thường chưa tạo lại ở đâu? [Consistency, Gap, Spec §FR-027, contracts/web.md "Luồng lưu" bước 4]
  - Đánh giá: (sửa) FR-027: "giao diện báo" bằng thông báo ở lại tới khi admin đóng; unique và index thường thấy ở tab Schema. Code: thông báo thường tự mất sau 3 giây (`use-notices.ts:45`).
- [x] CHK023 - Chỉ đổi độ dài trên field có index (FR-024 cho phép): có yêu cầu tương ứng FR-025..FR-027 cho trường hợp này? [Coverage, Spec §FR-024, §FR-025, §FR-026, §FR-027]
  - Đánh giá: (sửa) FR-024: FR-025..FR-027 áp cho lần lưu chỉ đổi độ dài.

## Khóa và lý do khóa

- [x] CHK024 - Mỗi điều kiện của FR-001 (alias, khóa chính, tự tăng, quan hệ, generated, hệ thống, không có kiểu đích, API, vendor) có đúng một lý do khóa được đặt tên, kèm thứ tự khi nhiều điều kiện cùng đúng? [Completeness, Spec §FR-001, §FR-002, contracts/web.md "Lý do khóa"]
  - Đánh giá: (sửa) contracts/web.md "Lý do khóa": chín lý do theo thứ tự, thêm `alias`.
- [x] CHK025 - Field alias: FR-002 và US4 kịch bản 1 đòi lý do, contracts ghi "không có dòng lý do mới". Hai chỗ có mâu thuẫn không? [Conflict, Spec §FR-002, US4 kịch bản 1, contracts/web.md "Lý do khóa"]
  - Đánh giá: (sửa) Spec thắng: contracts thêm `alias` và chuỗi `type_change_locked_alias`.
- [x] CHK026 - "Quan hệ trỏ từ field này" có bao gồm field được dùng theo cách khác: field sắp xếp của o2m, field tên collection của m2a, và field cấu hình của collection (sort field, archive field)? [Gap, Clarity, Spec §FR-001]
  - Đánh giá: (sửa) Chủ dự án 2026-12-15: không khóa, ghi tài liệu (Edge Cases, FR-037). [Inference từ đọc `get-local-type.ts` và `stores/relations.ts`: các field này là `standard`; chưa chạy thử.]
- [x] CHK027 - Điều kiện khóa và lý do của ô Length có được nêu riêng, kể cả khi ô Type khóa vì "không có kiểu đích" mà ô Length vẫn mở? [Clarity, Spec §FR-013, contracts/web.md "Lý do khóa"]
  - Đánh giá: contracts/web.md "Lý do khóa": dòng về ô Length (`null` hoặc `no_target`); "Form": dòng lý do nối vào ô Length chỉ khi ô Length khóa (sửa).
- [x] CHK028 - FR-004 ghi MariaDB phải khóa, plan P-1 ghi giao diện không phân biệt được MariaDB và MySQL 5.7 với MySQL 8: yêu cầu nào có hiệu lực cho tới khi có số đo M9? [Conflict, Spec §FR-004, điểm chờ 3, plan "Điểm chủ dự án duyệt" điểm 2]
  - Đánh giá: (sửa) FR-004: M9 đo trước khi làm giao diện; giống thì dùng bảng MySQL, khác thì dừng.
- [x] CHK029 - Giả định "bản Postgres khác 13 và MySQL khác 8 coi là cùng hành vi" có nhất quán với FR-042 "cặp và vendor khác chỉ thêm khi có số đo"? [Assumption, Consistency, Spec Assumptions, §FR-042]
  - Đánh giá: (sửa) FR-042: bản khác của cùng vendor theo Assumptions.

## SQLite

- [x] CHK030 - Mỗi cặp của FR-011 có truy được tới một ô "dữ liệu đúng" trong ma trận đo ngày 2026-12-15, và không cặp nào ngoài ma trận? [Traceability, Spec §FR-011, docs/speckit/041-field-type-change.md "Kết quả đo"]
  - Đánh giá: Hướng dẫn `docs/speckit/041-field-type-change.md` "Điều đo được", dòng SQLite: danh sách cặp dữ liệu đúng ghi bằng lời, khớp FR-011; ma trận SQLite không ghi theo ô (cả 156 cặp trả 200).
- [x] CHK031 - `date` sang `timestamp` trên SQLite (đọc lại `dateTime`) có đúng nghĩa "đo sạch", và việc cần thêm cờ đọc timestamp (M7) có làm cặp này thành điều chưa đo? [Conflict, Assumption, Spec §FR-011, Edge Cases, research R5]
  - Đánh giá: (sửa) FR-011: `date` sang `timestamp` có điều kiện M7.
- [x] CHK032 - Ô Length trên SQLite: có nêu kỳ vọng khi database không ép độ dài chuỗi (độ dài đọc lại, chuỗi dài hơn độ dài mới)? [Gap, Spec §FR-013, §FR-028, điểm chờ 8]
  - Đánh giá: (sửa) FR-013: M5 đo; vendor đo sai hoặc độ dài đọc lại không đổi thì khóa ô Length.

## Không hứa điều chưa đo

- [x] CHK033 - Mỗi yêu cầu dựa trên hành vi chưa đo (FR-013, FR-014, FR-017, FR-025, FR-027, field NOT NULL, giá trị trùng trên field unique, múi giờ của kết nối, Environment Sync) có ghi ngay trong câu yêu cầu là giả thuyết và trỏ tới phép đo tương ứng? [Traceability, Spec "Đánh giá hiện trạng", Edge Cases, research R10]
  - Đánh giá: (sửa) FR-013, FR-014 (M5, M11), FR-017 (M3), FR-025, FR-026, FR-027 (M1), Edge Cases (M2, M4, M6, M7, M8, M13), FR-004 (M9).
- [x] CHK034 - Điều kiện dừng "kết quả khác spec thì dừng và hỏi" có đo được: với từng phép đo M1..M13 có nêu kết quả nào là "khác spec"? [Measurability, Spec Assumptions, research R10, contracts/tests.md]
  - Đánh giá: (sửa) research R10: bảng "kết quả nào là khác giả thuyết" cho M1–M13.
- [x] CHK035 - "Đo sạch" và "an toàn" có định nghĩa và bộ dữ liệu mẫu được ghi lại (null, số âm, số ở biên, chuỗi dài, ngày ở biên) để kết luận lặp lại được? [Measurability, Spec §FR-009, §FR-011]
  - Đánh giá: (sửa) contracts/tests.md: bộ dữ liệu mẫu và định nghĩa "dữ liệu đúng" nằm trong test. Bộ mẫu của lần đo 2026-12-15 không được ghi lại; định nghĩa này chủ dự án chưa duyệt riêng.
- [x] CHK036 - Các tiêu chí ghi "100%" (SC-002, SC-004, SC-005, SC-006) có chỉ rõ tập ca kiểm mà con số áp dụng, để không thành lời hứa cho mọi dữ liệu? [Measurability, Spec §SC-002, §SC-004, §SC-005, §SC-006]
  - Đánh giá: (sửa) SC-002, SC-004, SC-005, SC-006 gắn với bộ ca kiểm của contracts/tests.md.
- [x] CHK037 - Lời còn lại từ bản đầu có nhất quán với phần đã sửa: "Ngoài phạm vi" còn ghi đổi precision và scale (FR-015 ghi hai ô đó hiện sửa được), US1 kịch bản 6 ghi display bị bỏ "như ở form tạo field" (FR-016 ghi là hành vi riêng của 041)? [Conflict, Spec §FR-015, §FR-016, US1 kịch bản 6, "Ngoài phạm vi"]
  - Đánh giá: (sửa) "Ngoài phạm vi" và US1 kịch bản 6 đã sửa theo FR-015, FR-016.
- [x] CHK038 - Các chỗ dùng field mà không tự đổi (preset, quyền, flow, display template, điều kiện của form): có yêu cầu báo cho admin trước khi lưu, hay chỉ ghi ở Edge Cases và tài liệu? [Gap, Spec Edge Cases, "Ngoài phạm vi"]
  - Đánh giá: (sửa) Chủ dự án 2026-12-15: chỉ ghi tài liệu (Edge Cases, FR-037); hộp nêu interface, display, mặc định bị bỏ (FR-016, FR-017).

## Notes

- Chỉ đánh dấu `[x]` sau khi người duyệt xác nhận tiêu chí về chất lượng yêu cầu đã đạt
- Để trống mục còn cần làm rõ, sửa, hoặc chờ người duyệt đánh giá
- `/speckit.implement` đọc trạng thái ô đánh dấu như một cổng và không được sửa ô
- `checklists/requirements.md` có vòng đời riêng do `/speckit.specify` và `/speckit.clarify` giữ
- Ghi nhận xét hoặc phát hiện ngay tại mục
- Mục được đánh số liên tục để dễ tham chiếu
