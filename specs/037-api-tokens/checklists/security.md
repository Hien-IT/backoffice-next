# Security Requirements Checklist: Nhiều API token có tên và hạn dùng cho mỗi user

**Purpose**: Kiểm chất lượng của yêu cầu về an toàn (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/api.md](../contracts/api.md)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định.

## Giá trị token chỉ ra một lần

- [x] CHK001 - Yêu cầu có nêu rõ giá trị token xuất hiện ở đúng một câu trả lời (lần tạo) và ở những câu trả lời nào thì không? [Completeness, Spec §FR-005, §FR-023, contracts/api.md "Chung"]
- [x] CHK002 - Yêu cầu có liệt kê đủ các nơi giá trị token không được có mặt (DB, log, activity, revisions, cache dùng chung, state của Environment Sync)? [Completeness, Spec §FR-022, §FR-023, §SC-004]
- [x] CHK003 - Có nêu dạng băm của token cũng không được trả ra, không chỉ giá trị? [Clarity, Spec §FR-023]
- [x] CHK004 - Yêu cầu về việc app không giữ giá trị sau khi hộp thoại đóng có đo được không (nơi giữ, lúc xóa)? [Measurability, Spec §FR-005, contracts/web.md Q-55 điểm 2]
- [x] CHK005 - Có nêu nội dung dòng log của máy chủ khi tạo, đổi tên, xóa (có gì, không có gì)? [Clarity, Spec §FR-029, contracts/api.md "Chung"]
- [x] CHK006 - Token gửi qua query `access_token` có yêu cầu che trong log không, và nguồn của yêu cầu đó có ghi không? [Coverage, Spec bảng hiện trạng dòng 6]
- [x] CHK007 - Có yêu cầu để câu trả lời của lần tạo không bị lưu ở lớp trung gian (header cache)? [Completeness, contracts/api.md `POST`, research R6]
- [ ] CHK008 - Có yêu cầu hoặc lời khuyên trong tài liệu người dùng về việc ưu tiên header thay cho query (URL có thể nằm trong log của proxy bên ngoài)? [Gap, contracts/web.md "Docs 033" chỉ nêu "cách gửi (header Bearer)"]

## Lưu và tra token

- [x] CHK009 - Yêu cầu "không lưu nguyên văn" có nêu cụ thể cái gì được lưu thay thế? [Clarity, Spec §FR-022, data-model.md]
- [x] CHK010 - Có yêu cầu về việc thời gian trả lời không cho biết giá trị token đúng tới đâu, kèm lý do của cách tra? [Completeness, Spec §FR-015, research R2]
- [x] CHK011 - Độ dài và nguồn ngẫu nhiên của token có được định lượng? [Clarity, research R2, contracts/api.md `POST`]
- [x] CHK012 - Phần lộ ra để nhận diện (hint) có được định lượng và đánh giá ảnh hưởng tới độ khó dò? [Clarity, Spec Assumptions, research R2]
- [x] CHK013 - Có nêu vì sao không cần giới hạn số lần thử riêng cho token sai? [Assumption, Spec Edge Cases]

## Từ chối giống nhau

- [x] CHK014 - Bốn trường hợp bị từ chối (hết hạn, đã xóa, user không `active`, user không còn) có được liệt kê và yêu cầu cùng một câu trả lời với token không tồn tại? [Consistency, Spec §FR-015, §SC-003, contracts/api.md D-221.1]
- [x] CHK015 - Có nêu điều gì xảy ra khi user được kích hoạt lại? [Coverage, Spec US4 kịch bản 4]
- [x] CHK016 - Mã không tồn tại và mã của user khác có được yêu cầu trả cùng một câu trả lời, với mã lỗi cụ thể? [Clarity, Spec §FR-025, contracts/api.md "Chung"]
- [x] CHK017 - `:pk` sai dạng, không tồn tại và "không phải admin" có cùng câu trả lời theo yêu cầu? [Consistency, contracts/api.md "Chung"]

## Ai được làm gì

- [x] CHK018 - "Admin" có được định nghĩa bằng một điều kiện duy nhất, và có nêu quyền trên `directus_users` không đủ? [Clarity, Spec §FR-020, Assumptions]
- [x] CHK019 - Bảng quyền (chủ token, admin với user khác, người khác) có đủ cho cả bốn thao tác đọc, tạo, đổi tên, xóa? [Completeness, Spec §FR-008, §FR-019, §FR-020, §FR-021]
- [x] CHK020 - Luật "token có tên không quản lý token" có nêu rõ thao tác nào bị chặn, thao tác nào được, và áp dụng cho route của admin? [Clarity, Spec §FR-024, contracts/api.md "Chung"]
- [x] CHK021 - Có nêu cách phân biệt token có tên với một static token trùng tiền tố? [Edge Case, Spec §FR-024, research R4]
- [x] CHK022 - Giới hạn của luật ở CHK020 (token có tên vẫn sửa được chính user nếu policy cho) có được ghi là giới hạn biết trước chứ không để ngầm? [Assumption, Spec Edge Cases, Assumptions "Giới hạn biết trước" (1)]
- [x] CHK023 - Người chưa đăng nhập và phiên share có yêu cầu từ chối, với mã lỗi cụ thể? [Coverage, Spec §FR-026, contracts/api.md "Chung"]
- [x] CHK024 - Việc admin thấy giá trị token tạo cho user khác có được ghi là hệ quả đã biết? [Assumption, Spec Assumptions "Giới hạn biết trước" (6)]
- [x] CHK025 - Hệ quả của việc không đòi mật khẩu khi tạo (ai dùng được phiên đang mở thì tạo được token) có được ghi? [Assumption, Spec Assumptions, Clarifications câu 5]
- [x] CHK026 - Quan hệ với TFA, đổi mật khẩu, thu hồi phiên, giới hạn IP của policy có được nêu cho token có tên? [Coverage, Spec Edge Cases]

## Vòng đời và dọn dẹp

- [x] CHK027 - Có yêu cầu xóa token khi xóa một hay nhiều user, và nêu trường hợp user bị xóa ở Directus? [Coverage, Spec §FR-028, Edge Cases, research R9]
- [x] CHK028 - Hạn dùng có luật rõ (bắt buộc gửi, rỗng hoặc tương lai, không sửa sau khi tạo)? [Clarity, Spec §FR-002, §FR-012, contracts/api.md `POST`]
- [x] CHK029 - Số tối đa có nêu cách đếm (gồm token hết hạn) và trường hợp tạo đồng thời? [Edge Case, Spec §FR-006, Edge Cases, research R6]
- [ ] CHK030 - Có yêu cầu nào cho token không hết hạn không được dùng lâu ngày (cảnh báo, nhãn)? [Gap; "thông báo trước khi hết hạn" và dọn tự động nằm ngoài phạm vi, trường hợp này chưa được nêu là ngoài phạm vi]

## Dấu vết

- [x] CHK031 - Việc không ghi activity có được chốt và ghi là giới hạn, kèm dấu vết thay thế? [Assumption, Spec §FR-029, Clarifications câu 4, "Giới hạn biết trước" (5)]
- [x] CHK032 - Độ chính xác của "lần dùng cuối" có được định lượng và nêu điều gì xảy ra khi ghi lỗi? [Clarity, Spec §FR-017, research R5]

## Kết quả

30 trên 32 mục có yêu cầu tương ứng. Hai mục mở (CHK008, CHK030) là đề xuất nhỏ cho chủ dự án, không chặn plan:

- CHK008: thêm một câu trong mục "API token" của guide Users khuyên dùng header `Authorization` (đã đưa vào
  contracts/web.md "Docs 033" và task docs của lượt 2).
- CHK030: "cảnh báo token không hết hạn lâu không dùng" không làm ở 037 (mặc định, chủ dự án chưa quyết định khác).

Bốn chỗ thiếu tìm thấy khi viết checklist đã được thêm vào spec và research trong cùng lần sửa: yêu cầu về thời gian
tra (FR-015), giới hạn số lần thử, nâng cấp cuốn chiếu (Edge Cases), độ khó dò còn lại sau khi lộ hint (R2).
