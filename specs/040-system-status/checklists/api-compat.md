# API Compatibility Requirements Checklist: Trang trạng thái hệ thống trong Settings

**Purpose**: Kiểm chất lượng của yêu cầu về tương thích với Directus 11.17.4 (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-06
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/api.md](../contracts/api.md), [contracts/tests.md](../contracts/tests.md)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định. "(sửa)" là chỗ thiếu tìm thấy khi viết checklist và đã thêm
vào tài liệu trong cùng lần sửa.

## Route có sẵn không đổi

- [x] CHK001 - Có nêu `/server/health`, `/server/info`, `/server/ping` không đổi ở cả ba mặt: đường dẫn, quyền, dạng câu trả lời? [Completeness, Spec §FR-027, contracts/api.md]
- [x] CHK002 - Ba route đó có được nêu đủ ở mọi chỗ nói "không đổi" (kịch bản, tiêu chí đo, bảng khác biệt, suite đối chiếu)? [Consistency, Spec US5 kịch bản 1, §SC-008, §FR-031, D-224] (sửa: `/server/ping` thiếu ở bốn chỗ)
- [x] CHK003 - "Không đổi" sau khi đưa ba phép thử của health ra mức module có được định nghĩa đo được (nội dung hàm, thứ tự gọi, test nào canh)? [Measurability, research R4, contracts/api.md "Code port bị sửa", contracts/tests.md `server.service.test.ts` và parity]
- [x] CHK004 - Có nêu rõ `/server/health` vẫn trả đối tượng lỗi gốc cho admin như hôm nay, dù route mới thì lọc? [Clarity, Spec §FR-019, hiện trạng 4 và 5]
- [x] CHK005 - Thay đổi ở bộ quản lý flow có được nêu là một hàm chỉ đọc, không đổi hành vi nạp và chạy flow, kèm test? [Clarity, research R10, contracts/api.md "Code port bị sửa", contracts/tests.md `flows.test.ts`]
- [x] CHK006 - Có nêu mô tả OpenAPI, SDL và schema GraphQL không đổi (không field GraphQL cho trạng thái), kèm test canh? [Completeness, contracts/api.md, contracts/tests.md parity] (sửa)
- [x] CHK007 - Có nêu không có mã lỗi HTTP mới và câu trả lời từ chối dùng lỗi có sẵn? [Consistency, Plan Constraints, contracts/api.md bảng người gọi]
- [x] CHK008 - Có nêu 040 không thêm route nào khác ngoài một route đọc dưới `/backoffice/`? [Clarity, Spec §FR-028]

## D-224 và bảng khác biệt

- [x] CHK009 - Bảng khác biệt có đủ cột theo dạng `spec-differences.ts` đọc, và phép đọc đã chạy? [Measurability, Spec §FR-030, "Khác biệt so với Directus"; `accepted-differences.test.ts` 5/5 ngày 2026-12-06]
- [x] CHK010 - Dòng D-224 có khớp spec sau clarify (chín phần, chỉ admin, không bí mật, không cache dùng chung, Directus 404)? [Consistency, Spec D-224, §FR-002, §FR-020, §FR-022]
- [x] CHK011 - Khác biệt giao diện có mã riêng (D-224.1), gồm điều kiện hiện dòng menu và cách nhận biết? [Completeness, Spec D-224.1, §FR-029]
- [x] CHK012 - Trạng thái duyệt của hai mã có ghi rõ (chờ duyệt), và mục tương ứng trong `accepted-differences.ts` có trong kế hoạch test? [Traceability, Spec "Khác biệt so với Directus", contracts/tests.md parity]
- [x] CHK013 - Hai chỗ sửa code port có được ghi lại dù không phải khác biệt hành vi? [Traceability, contracts/api.md "Code port bị sửa", Plan Constitution Check I]
- [x] CHK014 - Phép so giao diện Settings với app Directus có yêu cầu bỏ dòng menu chỉ có ở Backoffice? [Coverage, Spec US5 kịch bản 5, contracts/tests.md E2E]

## Directus trên cùng DB, Redis, storage

- [x] CHK015 - Có nêu không bảng, cột, migration hay DDL mới? [Completeness, Spec "Điều kiện trước `/speckit.plan`", Plan Technical Context "Storage", data-model.md]
- [x] CHK016 - Có nêu không khóa Redis, lock hay tin bus mới, và hai lệnh Redis của route chỉ đọc? [Completeness, Spec §FR-023, research R8, contracts/api.md] (sửa: thêm "không gửi tin lên bus")
- [x] CHK017 - Những gì route ghi vào storage và cache dùng chung có được nêu là đúng những gì `/server/health` đã ghi? [Consistency, Spec §FR-023, US5 kịch bản 4, hiện trạng 4 và 5]
- [x] CHK018 - Có nêu app trỏ vào API Directus không gửi request mới nào tới Directus để nhận biết? [Clarity, Spec §FR-029, US5 kịch bản 3, §SC-009]
- [x] CHK019 - Tải của một lần gọi lên DB và Redis dùng chung có được định lượng? [Measurability, Plan Technical Context "Performance Goals"] (liệt kê số câu query và lệnh Redis, không đo; không scenario benchmark nào gọi route [Inference], điểm duyệt 13 không chạy benchmark)
- [x] CHK020 - Việc trang không nói gì về migration của Directus có được ghi kèm hậu quả? [Assumption, Spec Edge Cases, giới hạn biết trước 6]
- [x] CHK021 - Replica chạy bản trước 040 trong lúc nâng cấp cuốn chiếu có yêu cầu rõ (route trả gì, trang hiện gì)? [Edge Case, Spec Edge Cases, contracts/api.md, contracts/web.md] (sửa)
- [x] CHK022 - Hành vi theo vendor có được nêu, và vendor nào chưa kiểm có ghi rõ? [Coverage, research R5, Spec Edge Cases "Vendor database", plan điểm duyệt 3]
- [x] CHK023 - Cả hai chế độ triển khai (cạnh Directus, standalone) và nhiều replica có trong yêu cầu test? [Coverage, Spec §FR-032, §SC-007, contracts/tests.md "Deploy"]
- [x] CHK024 - Có nêu không biến môi trường, image, lb hay Helm nào đổi? [Completeness, Plan Constraints, Constitution Check VIII]

## Kết quả

24 trên 24 mục có yêu cầu tương ứng. Không mục nào chờ quyết định riêng của checklist này; điểm duyệt 1 của plan (đưa ba
phép thử của health ra mức module) vẫn chờ chủ dự án như các điểm khác ở cuối plan.md.

Bốn chỗ thiếu đã thêm vào tài liệu trong cùng lần sửa: `/server/ping` ở US5 kịch bản 1, SC-008, FR-031 và dòng D-224;
OpenAPI và GraphQL không đổi, không tin bus (contracts/api.md, contracts/tests.md); replica bản trước 040 (Edge Cases,
contracts/api.md, contracts/web.md). Ca "extension thiếu file" của FR-031 trước đây ghi [Unverified]; cách tạo dòng đã có
ở `tests/parity/src/extensions/list.test.ts:9`–`:23`, contracts/tests.md đã sửa theo; [Inference] cặp chính liệt kê
dòng đó như cặp `extensions`, tasks xác nhận.
