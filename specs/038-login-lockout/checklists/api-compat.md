# API Compatibility Requirements Checklist: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

**Purpose**: Kiểm chất lượng của yêu cầu về tương thích với Directus 11.17.4 (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/](../contracts/)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định.

## Đăng nhập khi không có luật khóa

- [x] CHK001 - Có yêu cầu mọi câu trả lời của các route đăng nhập giống Directus từng byte khi user không có luật và không có khóa đang ghi? [Completeness, Spec §FR-029, §SC-006]
- [x] CHK002 - Điều kiện "không có luật" có tính cả password policy mặc định của hệ thống (luôn tham gia)? [Clarity, Spec §FR-004, §FR-029]
- [x] CHK003 - Có nêu suite `login-attempts` hiện có phải xanh nguyên văn, không sửa file? [Measurability, Spec §FR-034, contracts/tests.md parity ca 1]
- [x] CHK004 - Có định lượng chi phí thêm của một lần đăng nhập thành công và ngưỡng so với Directus? [Measurability, Spec §FR-029, research R5]
- [x] CHK005 - Có nêu route đăng nhập giữ đường dẫn, dạng câu trả lời và không có mã lỗi mới? [Completeness, Spec §FR-030, contracts/api.md "Đăng nhập"]
- [x] CHK006 - Đăng nhập qua GraphQL và mọi chế độ REST có được nêu là cùng luật? [Coverage, Spec §FR-011, Edge Cases]

## `auth_login_attempts`

- [x] CHK007 - Có yêu cầu `auth_login_attempts` giữ nguyên ở cả hai app và code đếm của nó không bị sửa? [Completeness, Spec §FR-028, research R11]
- [x] CHK008 - Key dùng chung với Directus trong kho đếm có được nêu là không đổi tên, không đổi giá trị? [Clarity, data-model.md, plan Constitution IV]
- [x] CHK009 - Khác biệt "lần thử trong lúc khóa không tính vào `auth_login_attempts` ở Backoffice, có tính ở Directus" có nằm trong bảng khác biệt? [Consistency, Spec D-222]
- [x] CHK010 - Có ca đối chiếu cho user vẫn bị suspended đúng số lần khi cả hai cùng bật, và cho số lần khóa bằng, lớn hơn? [Coverage, Spec §FR-034, contracts/tests.md parity ca 7, 8]
- [x] CHK011 - Có nêu mở khóa và đăng nhập thành công không đụng trạng thái `suspended`, và kích hoạt lại user không xóa khóa tạm? [Clarity, Spec §FR-021, Edge Cases]

## Bảng khác biệt (FR-101)

- [x] CHK012 - Mỗi hành vi khác Directus của đường đăng nhập có một mã (từ chối khi khóa; Directus cho qua)? [Completeness, Spec D-222, D-222.1]
- [x] CHK013 - Route mới và giao diện mới có mã riêng? [Completeness, Spec D-222.2, D-222.3]
- [x] CHK014 - `PATCH /users/:id` có `bo_locked_until` trả 400 ở Backoffice và 200 ở Directus: có mã và đã được duyệt? [Completeness, Spec D-222.4, contracts/api.md "/users"]
- [x] CHK015 - Bảng theo đúng dạng `spec-differences.ts` đọc (cột `Mã` đầu, `Gỡ ở` cuối)? [Consistency, Spec §FR-033]
- [x] CHK016 - Có nêu vì sao ba cột mới không cần mã riêng (cột `bo_*` đã thuộc D-180)? [Clarity, Spec Key Entities, plan bảng duyệt điểm 1]
- [x] CHK017 - Hai field mới ở `/backoffice/password-policies` có được nêu là nằm trong route chỉ có ở Backoffice (đã có mã của 035), không phải khác biệt mới? [Clarity, contracts/api.md, research R7]

## Directus trên cùng DB

- [x] CHK018 - Có yêu cầu Directus chạy như trước khi cột `bo_locked_until` có mặt, không cần file hay cấu hình mới? [Completeness, Spec §FR-031, bảng hiện trạng "Kết luận"]
- [x] CHK019 - Có ca đối chiếu cho đăng nhập và gia hạn phiên ở Directus khi user đang có khóa của Backoffice? [Coverage, contracts/tests.md parity ca 2, 9]
- [x] CHK020 - Có nêu đăng nhập thành công ở Directus không xóa khóa của Backoffice? [Clarity, Spec D-222.1]
- [x] CHK021 - `GET /users`, `/fields`, OAS và introspection GraphQL với cột mới: có nêu hai app trả như nhau và có ca kiểm? [Coverage, contracts/tests.md parity ca 15]
- [x] CHK022 - Hành vi trong lúc nâng cấp cuốn chiếu (replica cũ và mới cùng chạy) có được nêu? [Edge Case, Spec Edge Cases "Nâng cấp cuốn chiếu"]

## Migration và `directus_fields`

- [x] CHK023 - Có yêu cầu migration chỉ `up`, chạy lại được, an toàn khi hai tiến trình chạy cùng lúc, trên mọi vendor? [Completeness, Spec §FR-031, research R1]
- [x] CHK024 - Vendor nào được đo ở CI và vendor nào chỉ ở lượt nightly có được nêu? [Measurability, Spec §SC-013, contracts/tests.md]
- [x] CHK025 - Dòng `directus_fields` của `bo_locked_until` có được nêu đủ thuộc tính (interface, ẩn, chỉ đọc, nhãn hai ngôn ngữ) và nằm trong cùng migration? [Clarity, data-model.md, research R1]
- [x] CHK026 - Có nêu vì sao hai cột trên `backoffice_password_policies` không có dòng `directus_fields` (SchemaOverview dùng chung)? [Clarity, research R1, data-model.md]
- [x] CHK027 - Danh sách `bo_*` của profile `bootstrap` và các test có danh sách version có trong việc phải làm? [Completeness, research R1 "Việc kéo theo", contracts/tests.md]
- [x] CHK028 - Kiểu cột thời điểm có được chọn để so sánh giống nhau trên mọi vendor? [Clarity, research R1]

## Environment Sync, flow, cache

- [x] CHK029 - Có nêu hai luật mới đi theo password policy và trạng thái khóa không bao giờ nằm trong state hay file xuất? [Completeness, Spec §FR-032, §SC-010, research R8]
- [x] CHK030 - Nguồn hoặc đích chưa có 038 trong Environment Sync có hành vi được nêu? [Edge Case, research R8]
- [x] CHK031 - Sự kiện `auth.login` cho flow và extension có được nêu là không đổi dạng, không thêm sự kiện? [Consistency, Spec §FR-016]
- [x] CHK032 - Route mới dưới `/backoffice/` có entry tài liệu API đi cùng (bài học 036)? [Completeness, Spec §FR-036, contracts/web.md "Docs trong app"]

## Kết quả

32 trên 32 mục có yêu cầu tương ứng (31 khi viết checklist; CHK014 đóng 2026-12-05).

- **CHK014 (đóng 2026-12-05, chủ dự án duyệt D-222.4 loại `doc`)**: plan R6 (đã duyệt) từ chối `bo_locked_until` trong payload của
  `PATCH /users/:id`; Directus trên cùng DB ghi field đó như một field thường. Đây là một endpoint có sẵn trả khác
  Directus nên cần một mã: đề xuất D-222.4 loại `doc`, đã thêm vào bảng của spec và ca parity 16. Phương án khác: bỏ việc từ chối, để field theo quyền của `directus_users` như cờ của 034 (khi đó người có
  quyền sửa field mở khóa được, trái FR-020).

Ba chỗ thiếu tìm thấy khi viết checklist đã thêm vào tài liệu trong cùng lần sửa: nâng cấp cuốn chiếu (Spec Edge Cases),
ca parity cho `/fields` và cho phiên, static token ở cả hai app (contracts/tests.md ca 9, 15).
