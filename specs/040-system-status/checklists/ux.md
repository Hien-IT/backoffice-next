# UX Requirements Checklist: Trang trạng thái hệ thống trong Settings

**Purpose**: Kiểm chất lượng của yêu cầu về giao diện và a11y (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-06
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [contracts/web.md](../contracts/web.md), [data-model.md](../data-model.md), [contracts/tests.md](../contracts/tests.md)

Mức: chuẩn. Người dùng: design owner duyệt Q-58 và người viết tasks của lượt web. Mục đánh dấu là yêu cầu đã có trong
tài liệu ở chỗ ghi kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định. "(sửa)" là chỗ thiếu tìm thấy khi viết
checklist và đã thêm vào tài liệu trong cùng lần sửa. Mọi mục dẫn tới recipe Q-58 là bản nháp cho tới khi Q-58 được duyệt.

## Nhãn trạng thái

- [x] CHK001 - Mỗi mức (ổn, cảnh báo, lỗi) có được nêu đủ ba tín hiệu: chữ, icon, màu? [Completeness, Spec §FR-006, §SC-010, contracts/web.md bảng "Nhãn trạng thái"]
- [x] CHK002 - Ba mức có tên nhất quán giữa spec, dạng câu trả lời và chuỗi? [Consistency, Spec §FR-002, data-model.md `Level`, contracts/web.md `status_ok`, `status_warn`, `status_error`]
- [x] CHK003 - Luật của nhãn tổng (mức nặng nhất) và vị trí của nó có được nêu? [Clarity, Spec §FR-003, contracts/web.md "Thân trang"]
- [x] CHK004 - Mức của từng hàng phép thử (từng storage location, cache, ping, database) có yêu cầu thể hiện bằng chữ, không chỉ màu? [Completeness, contracts/web.md "Hành vi của trang"] (sửa)
- [x] CHK005 - Các cặp màu ở chế độ sáng và tối có dẫn tới số contrast đã đo? [Measurability, contracts/web.md "Sáng và tối", `migration-guide.md:100`, `:135`, `:156`, `:160`] (sửa: thêm cặp của dòng lỗi)
- [x] CHK006 - Icon của nhãn có được nêu là trang trí, tên truy cập là chữ của mức? [Clarity, contracts/web.md "Nhãn trạng thái"] (sửa)

## Trình đọc màn hình và bàn phím

- [x] CHK007 - Cấu trúc của trang có được nêu (tiêu đề trang, tiêu đề từng phần, vùng có tên, danh sách)? [Completeness, contracts/web.md "Card của một section"]
- [x] CHK008 - Nhãn tổng và nhãn của một phần có đọc ra khác nhau? [Clarity, contracts/web.md "Thân trang", Q-58 câu 6] (sửa)
- [x] CHK009 - Trạng thái đang tải và kết quả của lần đọc mới có yêu cầu được đọc ra, với vùng thông báo tồn tại trước khi nội dung đổi? [Completeness, Spec US1 kịch bản 16, contracts/web.md "Thân trang", "Đang tải"] (sửa)
- [x] CHK010 - Tiêu điểm bàn phím sau khi bấm Refresh (nút bị khóa trong lúc tải) và thứ tự Tab có yêu cầu? [Coverage, contracts/web.md "Tiêu điểm", contracts/tests.md browser] (sửa)
- [x] CHK011 - Lý do của mức cảnh báo vì phép thử chậm có được nói bằng chữ? [Completeness, Spec US3 kịch bản 4, contracts/web.md `status_slow`, Q-58 câu 7] (sửa)
- [x] CHK012 - Lỗi tải cả trang có yêu cầu được thông báo cho trình đọc màn hình và có nút thử lại? [Coverage, Spec §FR-005, US3 kịch bản 5, contracts/web.md "Hành vi của trang"]
- [x] CHK013 - Yêu cầu a11y có đo được (mức vi phạm, hai chế độ, dữ liệu có đủ ba mức)? [Measurability, Spec §SC-010, contracts/tests.md `StatusRoute.browser.test.ts`]

## Một phần lỗi không che phần khác

- [x] CHK014 - Có yêu cầu lỗi của một phần hiện tại chỗ của nó và các phần khác hiện bình thường? [Completeness, Spec §FR-005, §FR-024, US3 kịch bản 1–3, §SC-005]
- [x] CHK015 - Dạng dữ liệu của một phần lỗi (chỉ mức và mã) và việc web coi mọi trường riêng là có thể vắng có được nêu? [Clarity, data-model.md, contracts/web.md "Hành vi của trang"]
- [x] CHK016 - Mỗi nguyên nhân không ổn có chữ riêng (quá giờ, mã lỗi, migration chưa chạy, migration không biết, index lỗi kèm chỗ xem lỗi, extension thiếu file, flow nạp lệch, phép thử chậm)? [Coverage, contracts/web.md bảng chuỗi]
- [x] CHK017 - Lỗi tải cả trang có được phân biệt với lỗi của một phần, và kết quả cũ không hiện như kết quả mới? [Clarity, Spec US3 kịch bản 5, contracts/web.md]

## Trạng thái của trang

- [x] CHK018 - Trạng thái đang tải có được nêu (khung của chín phần, nút khóa)? [Completeness, Spec §FR-005, US3 kịch bản 6, contracts/web.md "Đang tải"]
- [x] CHK019 - Trạng thái rỗng của từng phần có chữ hoặc số (không index, cache tắt, Redis không cấu hình, không extension, không flow)? [Coverage, Spec §FR-017, US1 kịch bản 8–10, contracts/web.md bảng chuỗi]
- [x] CHK020 - Giá trị vắng (phiên bản database, bộ nhớ Redis) có một cách hiện nhất quán giữa spec và contract? [Consistency, Spec §FR-012, Edge Cases, contracts/web.md] (sửa: "để trống" nghĩa là không có dòng)
- [x] CHK021 - Danh sách dài và chuỗi dài có yêu cầu (giới hạn số dòng, "và N mục nữa", xuống dòng)? [Edge Case, Spec Edge Cases, contracts/api.md, contracts/web.md] (sửa: thêm `break-words`)
- [x] CHK022 - Có nêu trang không tự đọc lại, ghi thời điểm đọc, và có đo được? [Measurability, Spec §FR-004, §SC-011]
- [x] CHK023 - Có yêu cầu trang nói rõ số liệu là của một instance? [Completeness, Spec §FR-026, US4 kịch bản 1, `status_instance_note`]
- [x] CHK024 - Định dạng số (thời gian phép thử, thời gian đã chạy, dung lượng, ngày giờ) có được nêu theo ngôn ngữ? [Clarity, contracts/web.md "Hành vi của trang", Spec Edge Cases]
- [x] CHK025 - Chuỗi có đủ ở en-US và vi-VN và không nhắc Directus? [Completeness, Spec §FR-006, §FR-006a, §SC-013, contracts/web.md bảng chuỗi (54 chuỗi)]
- [x] CHK026 - Bố cục ở màn hình hẹp có được nêu? [Coverage, contracts/web.md "768 px"]
- [x] CHK027 - Dòng menu (vị trí, điều kiện hiện) và việc mở thẳng địa chỉ có yêu cầu? [Coverage, Spec §FR-001, §FR-021, §FR-029, Edge Cases, contracts/web.md "Route"]
- [x] CHK028 - Việc trang không có liên kết sang trang hướng dẫn có được ghi là quyết định? [Clarity, contracts/web.md "Hành vi của trang", Spec §FR-034] (sửa)
- [x] CHK029 - Thời gian để biết "hệ thống có ổn không" có ngưỡng và cách đo? [Measurability, Spec §SC-001, contracts/tests.md "Đo tay khi đóng lượt web"]

## Design system

- [x] CHK030 - Recipe của trang đã có trong `design-system/` hoặc đã được design owner duyệt (Nguyên tắc XII)? [Assumption, contracts/web.md "Recipe Q-58", plan điểm duyệt 11] (duyệt 2026-12-06, bảy câu theo đề xuất; tasks T028 chép vào `component-specs.md`)

## Kết quả

30 trên 30 mục có yêu cầu tương ứng (29 khi viết checklist; CHK030 đóng 2026-12-06 khi chủ dự án kiêm design owner
duyệt Q-58 theo đề xuất).

- **CHK030 (Q-58)**: recipe của trang có bảy câu hỏi (vị trí dòng menu, số cột, kiểu đang tải, Badge hay
  `BoChip`, icon, chữ "Trạng thái chung" trước nhãn tổng, chữ "Chậm hơn ngưỡng"). Đã duyệt cả bảy theo phương án đề xuất. [Unverified] `design-system/README.md` chưa được đọc lại ở plan; lượt web đọc trước khi code.

Tám chỗ thiếu đã thêm vào contracts/web.md trong cùng lần sửa: mức của hàng phép thử bằng chữ; cặp màu của dòng lỗi; icon
trang trí; chữ trước nhãn tổng (Q-58 câu 6); vùng thông báo luôn có trong DOM; tiêu điểm sau Refresh; chữ cho phép thử
chậm (Q-58 câu 7); nghĩa của "để trống", `break-words` và không liên kết sang trang hướng dẫn. Bảng chuỗi tăng từ 51 lên
53 (`status_overall`, `status_slow`), rồi 54 sau khi chủ dự án chốt CHK010 của checklist security
(`status_indexes_see_data_model`). Yêu cầu về tiêu điểm dựa trên [Inference] rằng trình duyệt có thể bỏ tiêu điểm khỏi
nút bị `disabled`; test browser xác nhận.
