# Specification Quality Checklist: Danh sách Flows: nhân bản flow, ô tìm kiếm, tên flow dịch được (`$t:`)

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Kiểm 2026-12-30 sau khi viết spec. Lượt 1 sửa FR-009 và SC-003: câu cũ hứa "không còn gì" cả khi app mất hẳn kết nối, trái
  với Edge Cases. Lượt 2 đạt 16/16.
- Mục "No implementation details" đạt theo quy ước của dự án (spec 021–044): tên bảng, tên trường, chuỗi `$t:` và route là
  giao diện dùng chung với Directus mà Nguyên tắc II, X yêu cầu ghi trong spec. Đường dẫn file chỉ có ở bảng "Đánh giá hiện
  trạng". Cách ghi khi nhân bản (một hay nhiều request) để `/speckit.plan` chọn.
- Không có marker [NEEDS CLARIFICATION]: năm câu của tài liệu 045 và hai câu tìm thấy khi viết spec (câu 6, 7) nằm ở bảng
  "Cần xác nhận", spec viết theo đề xuất. Khối `/speckit.clarify` trong tài liệu 045 chưa có câu 6 và 7.
- Điều tìm thấy khi viết spec, khác với mô tả đầu vào:
  1. Nối từ trigger tới thao tác đầu là một trường riêng của flow, không thuộc resolve, reject. Mô tả chỉ nêu resolve, reject;
     bỏ sót thì bản sao không chạy bước nào (FR-004, FR-006).
  2. Hai nơi hiện tên flow không có trong danh sách của mô tả: hộp thoại "Copy To" và tên trợ năng của canvas (FR-027).
  3. Một trong hai hàm dịch có sẵn không nhận khóa có dấu gạch dưới, là dạng khóa mà ô khóa dịch tự tạo. FR-025 nêu khóa là
     toàn bộ phần sau `$t:` để plan không chọn nhầm hàm.
- Điều chưa đo mà spec dựa vào, đều có nhãn trong spec: Directus app với tên `$t:` (D-251.1), cách hiện khóa không có bản dịch
  (FR-026), hành vi của Directus 12.
- `tests/parity/src/accepted-differences.test.ts` xanh với spec này (chạy 2026-12-30); `spec-differences.ts` đọc đủ D-251,
  D-251.1, D-251.2. Mục của ba mã trong `tests/parity/accepted-differences.ts` thêm ở lượt implement.
- Cập nhật 2026-12-30 sau `/speckit.clarify`, `/speckit.plan`, `/speckit.tasks`, `/speckit.analyze`: bảy câu "Cần xác nhận" và
  một câu phát sinh đã chốt; D-251 đến D-251.2 và Q-66 đã duyệt; Directus app với tên `$t:` đã đo; hai điều còn lại chưa đo:
  cách hiện khóa không có bản dịch (có unit test ở T003) và hành vi của Directus 12. Rà lại 16 mục: không mục nào đổi trạng
  thái (16/16).
- Chưa chạy `/speckit.checklist` (bước tùy chọn) nên không có checklist riêng cho a11y và an toàn dữ liệu. Các yêu cầu đó có
  test làm cổng: FR-007, FR-009 ở T007, T010; FR-012 ở T007; FR-045 ở T009, T024, T038, T039.
