# Specification Quality Checklist: Hành động mặc định của nút Save ở trang item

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

- Kiểm 2026-12-30 sau khi viết spec. Lượt 1 thiếu yêu cầu cho US3 kịch bản 5 (item mới không đọc lại được) và FR-007 trái với
  kịch bản đó: thêm FR-007a. Lượt 2 đạt 16/16.
- Mục "No implementation details" đạt theo quy ước của dự án (spec 021–045): tên bảng, tên cột, ba chuỗi giá trị và route là phần
  dùng chung với Directus mà Nguyên tắc II, X yêu cầu ghi trong spec. Đường dẫn file chỉ có ở bảng "Đánh giá hiện trạng".
- Không có marker [NEEDS CLARIFICATION]: bảy câu mở nằm ở bảng "Cần xác nhận", spec viết theo cột đề xuất. Khối
  `/speckit.clarify` trong tài liệu 046 chưa có câu 6 đến 9.
- Mô tả đầu vào khác với code ở bốn chỗ:
  1. Người thường không tự đọc được field mới của `directus_settings` ở API Backoffice từ D-262 (FR-005). Tài liệu 046 đã ghi ở
     phần "Ghi chú"; mục tiêu 9 của khối specify thì chưa.
  2. Ở `proxy-directus` DB có cột, nên ca "không có cột, hành vi cũ" không xảy ra ở đó (FR-022, FR-031, câu 6).
  3. Ghi chú trong `directus_fields` không có bản dịch theo ngôn ngữ (FR-004, FR-018).
  4. "Có hiệu lực ở lần mở trang item kế tiếp" chỉ đúng trong tab vừa đổi; tab khác cần tải lại trang (FR-015, câu 7).
- Một việc mô tả đầu vào không nêu: cột mới phải vào danh sách cột `bo_*` được giữ khi áp dụng snapshot cũ (FR-020). Vì vậy lượt 1
  có sửa một file tiện ích của API, dù tài liệu 046 ghi "không sửa service nào".
- Chưa có số đo nào; mọi câu về Directus app và Environment Sync có nhãn [Inference], FR-023 yêu cầu đo ở lượt 1.
- `tests/parity/src/accepted-differences.test.ts` xanh với spec này (chạy 2026-12-30); `spec-differences.ts` đọc đủ D-252 đến
  D-252.3. Mục của bốn mã trong `tests/parity/accepted-differences.ts` thêm ở lượt 1.
