# Checklist data-safety: Ba layout nội bộ cho Content (Tree, Timeline, Spreadsheet)

**Purpose**: Kiểm chất lượng của các yêu cầu về an toàn dữ liệu khi ghi (Spreadsheet lưu một lần, Tree kéo thả) trong
spec, plan và contracts của 043. Không kiểm code.
**Created**: 2026-12-23
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md)

**Note**: Checklist này do lệnh `/speckit.checklist` tạo, sau `/speckit.analyze` (mục CQ1).
**Review Ownership**: Checklist thuộc về người duyệt. Chỉ đánh `[x]` khi người duyệt thấy tiêu chí về chất lượng yêu cầu
đã đạt.
**Marker Semantics**: `[x]` nghĩa là tiêu chí đã được duyệt và đạt về chất lượng yêu cầu. Không có nghĩa là code đã xong.

Mức kiểm: cổng chính thức trước lượt 1. Người đọc: người duyệt spec trước `/speckit.implement`.

## Requirement Completeness

- [x] CHK001 Yêu cầu có nêu, cho phần sửa của Spreadsheet, rằng một thay đổi bị từ chối thì không thay đổi nào được ghi,
  và nêu điều đó dựa trên hành vi nào của API? [Completeness, Spec §FR-039]
- [x] CHK002 Yêu cầu có nêu cùng điều đó cho phần tạo, và thứ tự hai phần (tạo trước, sửa sau) có được chốt hay còn là
  đề xuất chờ duyệt? [Completeness, Spec §FR-039, Plan bảng chờ duyệt]
- [x] CHK003 Trường hợp phần tạo xong mà phần sửa bị từ chối có đủ ba ý: item mới đã có, thay đổi của item đã có còn
  nguyên, lời báo nói rõ điều đó? [Completeness, Spec §FR-039, Edge Cases]
- [x] CHK004 Yêu cầu có nêu trạng thái của các dòng mới trên lưới sau trường hợp đó (đã thành item thật, không còn là
  dòng chờ lưu), để lần Lưu sau không tạo trùng? [Gap, Spec §FR-044c]
- [x] CHK005 Yêu cầu có nêu điều gì xảy ra khi request Lưu không có trả lời (mất mạng, hết giờ): thay đổi giữ nguyên,
  và người dùng được báo rằng không biết dữ liệu đã ghi hay chưa? [Gap, Exception Flow]
- [x] CHK006 Yêu cầu có nêu việc bấm Lưu hai lần liên tiếp (nút bị tắt trong lúc đang lưu) để không gửi hai lô? [Gap]
- [x] CHK007 FR-042 có liệt kê đủ mọi đường làm mất thay đổi chưa lưu: rời trang, đóng tab, đổi trang của lưới, đổi sắp
  xếp, đổi tìm kiếm hoặc bộ lọc, đổi layout, mở bookmark khác, đổi số dòng mỗi trang, đổi cột đang hiện, bấm Refresh?
  [Completeness, Spec §FR-042]
- [x] CHK008 Yêu cầu có nêu việc tự làm mới trang ghép thay đổi chưa lưu với dữ liệu mới thế nào khi giá trị gốc của ô
  đã đổi ở server, và khi dòng đó không còn? [Completeness, Spec §FR-045, Edge Cases]
- [x] CHK009 Yêu cầu của Tree có nêu "trạng thái trước" của FR-021 gồm những gì (cha, vị trí, trạng thái mở của hai cấp),
  và ca ghi field cha xong mà sắp xếp lỗi? [Completeness, Spec §FR-021, Plan điểm 5]
- [x] CHK010 Yêu cầu có nêu việc chặn thả vào con cháu chỉ dựa trên các nút đang hiện, và hậu quả khi con cháu chưa được
  nạp (có thể tạo vòng lặp không)? [Completeness, Spec §FR-019, Giới hạn G-1]

## Requirement Clarity

- [x] CHK011 "Trong một lần" ở US4 kịch bản 5, 6 có khớp với FR-039 (hai phần, tối đa hai request)? [Conflict, Spec §US4,
  §FR-039]
- [x] CHK012 FR-040 ("chỉ gửi các field người dùng đã đổi") có nói rõ ô được sửa rồi trả về giá trị gốc thì không gửi,
  và so sánh giá trị theo cách nào (chuỗi rỗng với null, số với chuỗi số)? [Clarity, Spec §FR-040]
- [x] CHK013 Hai edge case về lỗi theo dòng (dòng bị người khác xóa, quyền theo từng item) có còn nhãn [Inference], và
  có ghi phép đo nào sẽ bỏ nhãn đó? [Ambiguity, Spec Edge Cases, Research R6.5, R9 M4]
- [x] CHK014 "Lần ghi sau thắng, như trang item" có được nêu rõ là chấp nhận mất thay đổi của người khác ở các field
  người dùng đã đổi, và chỉ ở các field đó? [Clarity, Spec Edge Cases, §FR-040]

## Requirement Consistency

- [x] CHK015 FR-041 (lỗi hiện ở đúng ô khi API cho biết item và field) có nhất quán với research R6.5 (API không nêu
  dòng trong một lô)? [Consistency, Spec §FR-041, Research R6.5]
- [x] CHK016 FR-042a (ba nút hàng loạt bị tắt) và FR-042 (hỏi lại) có phủ hết các thao tác ghi khác trên trang khi còn
  thay đổi chưa lưu: import, flow chạy tay, sắp xếp tay bằng kéo dòng? [Consistency, Gap]
- [x] CHK017 Yêu cầu của Tree (lưu ngay từng thao tác) và của Spreadsheet (giữ tạm) có được nêu rõ là hai mô hình khác
  nhau trong trang hướng dẫn, để người dùng không chờ nút Lưu ở Tree? [Consistency, Spec §FR-017, §FR-038, §FR-047]

## Acceptance Criteria Quality

- [x] CHK018 SC-006 ("0 lần phần sửa hoặc phần tạo ghi dở dang") có nêu bộ ca kiểm gồm những ca nào và kiểm ở API nào
  (Backoffice, Directus qua proxy)? [Measurability, Spec §SC-006]
- [x] CHK019 SC-003 ("0 lần thả vào con cháu gửi request") có đo được cho cả đường menu bàn phím? [Measurability, Spec
  §SC-003]
- [x] CHK020 Có tiêu chí đo được cho "không ghi dữ liệu ngoài field người dùng vừa đổi" ở cả ba layout (Timeline không
  ghi gì; Tree chỉ ghi field cha và field sắp xếp; Spreadsheet theo FR-040)? [Measurability, Gap]

## Scenario & Edge Case Coverage

- [x] CHK021 Yêu cầu có phủ ca người dùng có quyền tạo mà không có quyền sửa, và ngược lại, đối với hai phần của Lưu?
  [Coverage, Spec Edge Cases]
- [x] CHK022 Yêu cầu có phủ ca dòng mới thiếu field bắt buộc không nhập được trên lưới: chặn trước khi gửi, và không gửi
  phần sửa khi phần tạo bị chặn? [Coverage, Spec §FR-044b, §FR-039]
- [x] CHK023 Yêu cầu có phủ ca preset (độ rộng cột, sắp xếp) được ghi trong lúc còn thay đổi chưa lưu: việc ghi preset
  không làm mất thay đổi? [Gap]
- [x] CHK024 Yêu cầu có phủ ca kéo thả của Tree khi một request trước chưa xong (hai thao tác liên tiếp trên cùng một
  nút)? [Gap, Spec §FR-017]
- [x] CHK025 Yêu cầu có nêu rằng ba layout không ghi gì vào database ngoài item và preset đúng dạng sẵn có (không DDL,
  không khóa mới ngoài `layout_options`, `layout_query`)? [Coverage, Spec §FR-052, Plan Storage]

## Dependencies & Assumptions

- [x] CHK026 Giả định "API ghi một lô trong một transaction ở cả hai API" có được ghi là chưa đo, có phép đo (M4) và có
  điều kiện dừng khi kết quả khác? [Assumption, Spec §FR-039, Research R9]
- [x] CHK027 Giả định về hành vi của flow và hook khi ghi theo lô (một sự kiện cho mỗi item, lỗi của hook hủy cả lô) có
  được ghi? [Assumption, Gap]

## Notes

- Chỉ đánh `[x]` sau khi người duyệt xác nhận tiêu chí về chất lượng yêu cầu đã đạt.
- Mục chưa rõ, cần sửa hoặc chờ người duyệt thì để trống.
- `/speckit.implement` đọc trạng thái ô kiểm như một cổng và không sửa dấu.
- `checklists/requirements.md` có vòng đời riêng do `/speckit.specify` và `/speckit.clarify` giữ.
- Ghi nhận xét ngay dưới mục liên quan.
