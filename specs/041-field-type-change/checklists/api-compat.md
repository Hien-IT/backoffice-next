# API Compatibility Requirements Checklist: Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model

**Purpose**: Kiểm chất lượng của yêu cầu về tương thích với Directus 11.17.4 (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-15
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/web.md](../contracts/web.md), [contracts/tests.md](../contracts/tests.md)

**Note**: Checklist này do lệnh `/speckit.checklist` tạo từ spec, plan và contracts của feature.
**Review Ownership**: Checklist thuộc về người duyệt yêu cầu. Chỉ đánh dấu `[x]` khi người duyệt xác định tiêu chí về chất lượng yêu cầu đã đạt.
**Marker Semantics**: `[x]` nghĩa là tiêu chí đã được duyệt và đạt về chất lượng yêu cầu. Nó không có nghĩa là phần code đã xong.

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Lúc tạo, mọi mục để trống theo Spec Kit 1.5.0; mục có nhãn
`[Conflict]` hoặc `[Gap]` là chỗ người viết checklist thấy cần xem trước.

Rà ngày 2026-12-15 theo yêu cầu của chủ dự án ("Đánh giá và sửa"): mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ
ghi kèm; "(sửa)" là chỗ thiếu hoặc mâu thuẫn đã sửa trong cùng lần rà; mục để trống là chỗ chưa đạt, lý do ghi kèm.

## `/fields` giống Directus

- [x] CHK001 - FR-032 có nêu đủ các mặt "không đổi" của `/fields`: đường dẫn, request nhận, câu trả lời, mã lỗi, kể cả 500 kèm thông báo của database và 400? [Completeness, Spec §FR-032]
  - Đánh giá: (sửa) FR-032.
- [x] CHK002 - "Trả lời giống nhau" có định nghĩa đo được (mã trả lời, kiểu đọc lại, dữ liệu đọc lại), và nội dung lỗi có nằm trong phép so không? [Clarity, Spec §FR-038, US5 kịch bản 2, contracts/tests.md "Parity"]
  - Đánh giá: (sửa) FR-038: so toàn bộ câu trả lời kể cả lời báo lỗi, kiểu, dữ liệu đọc lại và cấu trúc database,
    chạy lần lượt bằng `ddlScenario` của 006 (sửa lại sau `/speckit.analyze` 2026-12-15; bản trước không so lời báo lỗi).
- [x] CHK003 - Mỗi lớp ca của test đối chiếu có kết quả mong đợi ghi rõ: ép được, không ép được, nhóm 3, thiếu phần mô tả cột, alias, đổi ở app này rồi đọc ở app kia? [Completeness, Spec §FR-038, contracts/tests.md "Parity"]
  - Đánh giá: contracts/tests.md "Parity": mỗi lớp ca một dòng có kết quả mong đợi (sửa: dòng đổi ở Directus đặt lại cho đúng chỗ).
- [x] CHK004 - Ca "request thiếu phần mô tả cột" ghi "chưa đo, đọc code": kết quả mong đợi (mã trả lời, kiểu không đổi) có được nêu là giả thuyết chờ đo? [Assumption, Spec "Đánh giá hiện trạng", contracts/tests.md "Parity"]
  - Đánh giá: (sửa) contracts/tests.md: ca thiếu `schema` ghi là giả thuyết, test đo.
- [x] CHK005 - Ngoại lệ theo vendor trong test (MySQL từ chối `text` sang `string` và `integer` sang `float`) có được ghi là hành vi giống nhau giữa hai app, không phải khác biệt, kèm nguồn số đo? [Clarity, Spec Edge Cases, research R11]
  - Đánh giá: (sửa) FR-009 (ghi chú) và contracts/tests.md dòng nhóm 3: MySQL từ chối là hành vi giống nhau ở hai app, đo 2026-12-15.
- [x] CHK006 - Các ca chờ số đo (giá trị mặc định, NOT NULL, độ dài, unique, index) có yêu cầu tương ứng ở spec, hay chỉ có ở contracts? [Traceability, Spec §FR-038, contracts/tests.md "Parity"]
  - Đánh giá: (sửa) FR-038 liệt kê các ca thêm sau số đo.
- [x] CHK007 - Có nêu các request mà giao diện gửi (luôn có kiểu và phần mô tả cột, mặc định `null`, interface và display `null`) là request Directus cũng nhận và trả lời giống? [Coverage, Spec §FR-032, research R3, R4, R5, contracts/web.md "Thay đổi đang chờ và payload"]
  - Đánh giá: (sửa) FR-032; contracts/tests.md dòng "Request như giao diện gửi".
- [x] CHK008 - Có nêu mô tả OpenAPI và schema GraphQL không đổi do feature, và kiểu GraphQL của field sau khi đổi kiểu giống nhau ở hai app? [Gap, Spec §FR-032, §FR-034]
  - Đánh giá: (sửa) FR-032; contracts/tests.md dòng GraphQL.
- [x] CHK009 - FR-033 "không ghi activity riêng" có nêu những gì `/fields` đã ghi là giống Directus? [Clarity, Spec §FR-033]
  - Đánh giá: (sửa) FR-033.
- [x] CHK010 - Có nêu test đối chiếu chạy vendor nào ở CI và vendor nào chỉ đo một lần (MariaDB, MySQL 5.7)? [Clarity, Spec §FR-038, contracts/tests.md "Không test tự động", plan "Điểm chủ dự án duyệt" điểm 2]
  - Đánh giá: FR-038 (ba vendor); contracts/tests.md "Không test tự động": M9 đo `maria`, `mysql5` một lần.
- [x] CHK011 - Việc loại giá trị uuid tự sinh (D-192) khỏi phép so có được ghi trong yêu cầu test? [Consistency, Spec "Đánh giá hiện trạng", contracts/tests.md "Parity"]
  - Đánh giá: contracts/tests.md "Parity": giá trị `uuid` do test đặt sẵn (D-192).

## Bảng khác biệt và D-234.x

- [x] CHK012 - Dòng D-234 có đủ bảy cột theo dạng `spec-differences.ts` đọc, và việc chạy phép đọc đó có được ghi lại? [Measurability, Spec "Khác biệt so với Directus"]
  - Đánh giá: Đã chạy `readSpecDifferences('041')` ngày 2026-12-15, trước và sau khi sửa: đọc ra D-234, `removeAt` rỗng.
- [x] CHK013 - Dòng D-234 có kể đủ mọi khác biệt giao diện của feature: hộp xác nhận, dòng lý do khóa, lỗi hiện trong drawer và drawer không đóng, mặc định bị xóa, display bị bỏ, index được tạo lại hoặc bị xóa? [Completeness, Spec "Khác biệt so với Directus", §FR-016, §FR-017, §FR-029, contracts/web.md]
  - Đánh giá: (sửa) Dòng D-234 thêm lý do khóa, mặc định, interface, display bị bỏ, lỗi trong drawer.
- [x] CHK014 - Loại `doc` và "không mục nào trong `accepted-differences.ts`" có nhất quán với cách các feature trước ghi khác biệt chỉ ở giao diện? [Consistency, Spec "Khác biệt so với Directus", contracts/tests.md "Parity", plan "Điểm chủ dự án duyệt" điểm 1]
  - Đánh giá: (sửa) Bản đầu sai với quy ước: D-234 có một mục `doc` trong `accepted-differences.ts` (spec, plan điểm 1, research R11, contracts/tests.md).
- [x] CHK015 - Điều kiện sinh D-234.1 (số đo buộc sửa API) có nêu rõ ai quyết, ghi ở đâu, loại gì và mục nào ở `accepted-differences.ts`? [Clarity, Spec Clarifications, plan "Điểm chủ dự án duyệt" điểm 1 và 7]
  - Đánh giá: (sửa) Clarifications: chủ dự án duyệt; loại và mục xác định khi phát sinh (`http` nếu API trả lời khác).
- [x] CHK016 - Trạng thái duyệt của D-234 có nhất quán ở spec (Governance, bảng khác biệt, Clarifications), plan và contracts? [Consistency, Spec Governance, plan "Điểm chủ dự án duyệt"]
  - Đánh giá: Governance, bảng khác biệt, plan "Điểm chủ dự án duyệt", contracts/web.md Q-59: cùng ghi duyệt 2026-12-15; còn một "chờ duyệt" có chủ ý cho D-234.1.
- [x] CHK017 - Thay đổi ở các file port của web có được ghi là khác bản gốc, kèm cách đánh dấu trong code? [Traceability, plan Constitution Check I, IX, plan "Project Structure"]
  - Đánh giá: plan Constitution Check I và IX: file port bị sửa ghi `Backoffice (spec 041, D-234)`.

## Chạy song song trên cùng database

- [x] CHK018 - FR-034 ghi "đọc được", phần mô tả US5 ghi "đọc và ghi": yêu cầu về việc Directus ghi vào field sau khi đổi kiểu có được nêu và có ca kiểm? [Conflict, Spec US5, §FR-034, §SC-007]
  - Đánh giá: (sửa) FR-034 ghi đọc và ghi; contracts/tests.md có ca ghi ở app kia.
- [x] CHK019 - "Directus đọc được kiểu mới" có nêu qua endpoint nào, và sau bao lâu khi có cache schema và cache câu trả lời dùng chung? [Clarity, Gap, Spec §FR-034, US5 Independent Test]
  - Đánh giá: (sửa) FR-034: `/fields`, `/items`, không khởi động lại, cơ chế cache có sẵn của `/fields`.
- [x] CHK020 - Chiều Directus đổi kiểu rồi Backoffice đọc có số đo hoặc ca kiểm riêng, hay chỉ suy từ chiều kia? [Coverage, Spec §FR-034, contracts/tests.md "Parity"]
  - Đánh giá: contracts/tests.md dòng "Đổi ở Directus, đọc và ghi ở Backoffice" (sửa).
- [x] CHK021 - Cấu hình field để lại sau khi đổi (interface `null`, special mới, cờ đọc timestamp trên SQLite): có yêu cầu Directus app và API Directus dùng được field đó? [Gap, Spec US5 kịch bản 3, §FR-016, research R5]
  - Đánh giá: (sửa) FR-016: field không có interface hoặc display là trạng thái hợp lệ ở hai app; contracts/tests.md ca request như giao diện gửi; cờ timestamp trên SQLite theo M7.
- [x] CHK022 - Index do giao diện bỏ rồi tạo lại: có yêu cầu về điều Directus thấy trong và sau quá trình (cờ unique, cờ index của field)? [Gap, Spec §FR-025, §FR-035]
  - Đánh giá: (sửa) FR-035: Directus đọc cờ unique và index từ database; FR-027 về lúc index bị bỏ tạm.
- [x] CHK023 - FR-035 "không sửa code, cấu hình hay database của Directus" có được làm rõ so với việc đổi cấu trúc bảng dùng chung và dòng cấu hình của field? [Clarity, Spec §FR-035, plan Constitution Check II]
  - Đánh giá: (sửa) FR-035.
- [x] CHK024 - Environment Sync và snapshot schema mang thay đổi kiểu sang môi trường khác ghi "chưa đo": có nêu là ngoài phạm vi hay là giả thuyết chờ số đo? [Assumption, Spec Edge Cases, research R10]
  - Đánh giá: (sửa) Edge Cases và "Đánh giá hiện trạng": chưa đo, M8; research R10 nêu cách xử lý.

## Khi API là Directus

- [x] CHK025 - FR-003 và SC-009 ghi "khóa như hiện nay" và "0 thay đổi", contracts có dòng lý do `type_change_locked_api`: dòng lý do mới có được tính là thay đổi không, và có nhất quán với FR-002? [Conflict, Spec §FR-002, §FR-003, §SC-009, contracts/web.md "Lý do khóa", contracts/tests.md "E2E"]
  - Đánh giá: (sửa) FR-003 và SC-009: thay đổi duy nhất là dòng lý do (FR-002).
- [x] CHK026 - Cách nhận biết API là Directus có nêu không thêm request nào so với trước 041, và trạng thái của ô khi phép nhận biết chưa trả lời hoặc lỗi mạng? [Clarity, Coverage, Spec §FR-003, Assumptions, contracts/web.md "Nhận biết API và vendor"]
  - Đánh giá: (sửa) contracts/web.md "Nhận biết API và vendor": không thêm probe; dưới 1280 px lần hỏi của 032 có thể chạy khi mở field (chủ dự án chấp nhận 2026-12-15, T071); chưa trả lời hoặc lỗi mạng thì khóa.
- [x] CHK027 - Yêu cầu E2E có nêu mỗi cấu hình trong ba cấu hình kiểm điều gì, khớp FR-039? [Consistency, Spec §FR-039, contracts/tests.md "E2E"]
  - Đánh giá: FR-039 khớp bảng E2E của contracts/tests.md (`proxy-api`, `cors`, `proxy-directus`).
- [x] CHK028 - Có yêu cầu rằng ô Type của Directus app trên cùng database vẫn khóa và feature không đụng tới app đó, kèm cách kiểm? [Measurability, Spec US5 kịch bản 3, §FR-035]
  - Đánh giá: (sửa) FR-035: thay đổi của feature không có file nào của Directus, kiểm khi review.

## Notes

- Chỉ đánh dấu `[x]` sau khi người duyệt xác nhận tiêu chí về chất lượng yêu cầu đã đạt
- Để trống mục còn cần làm rõ, sửa, hoặc chờ người duyệt đánh giá
- `/speckit.implement` đọc trạng thái ô đánh dấu như một cổng và không được sửa ô
- `checklists/requirements.md` có vòng đời riêng do `/speckit.specify` và `/speckit.clarify` giữ
- Ghi nhận xét hoặc phát hiện ngay tại mục
- Mục được đánh số liên tục để dễ tham chiếu
