# Specification Quality Checklist: Nhiều API token có tên và hạn dùng cho mỗi user

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-05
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

- Kiểm 2026-12-05 sau khi viết spec. Spec nêu tên bảng, tiền tố `/backoffice/`, cách gửi token (header Bearer, query
  `access_token`) và file tham chiếu như các spec 021–036 của dự án (Nguyên tắc II, X yêu cầu ghi khác biệt trong
  spec; cách gửi token là hành vi của Directus mà client thấy); không nêu đường dẫn endpoint cụ thể, thuật toán băm,
  tên file mới hay cách cài đặt (để plan/contracts). Bảng "Đánh giá hiện trạng" là phần riêng của dự án, có đường dẫn
  code theo thông lệ.
- Không có marker [NEEDS CLARIFICATION]. Tám điểm chưa chốt ghi ở Assumptions và ở các FR với chữ "đề xuất, clarify"
  (nhập lại mật khẩu, token có tên quản lý token, admin tạo cho user khác, số tối đa, hạn dùng, activity, độ chính xác
  của lần dùng cuối, user LDAP/SSO); chúng nằm trong khối `/speckit.clarify` của `docs/speckit/037-api-tokens.md`.
- Chưa câu nào được chủ dự án duyệt; chủ dự án mới chọn làm feature (2026-12-05). D-221, D-221.1, D-221.2, D-221.3 và
  sáu "giới hạn biết trước" chờ duyệt sau `/speckit.plan`.
- D-221.2 (card) và D-221.3 (bảng) không có trong khối `/speckit.specify`; spec thêm theo mẫu D-220.1 của 036 và
  D-207.1 của 029.
- `/speckit.clarify` 2026-12-05 (5 câu, cả năm theo đề xuất): token có tên không quản lý token (403, đọc danh sách
  được); admin tạo được token cho user khác; cho phép "không hết hạn", mặc định 90 ngày, ngày tự chọn không trần; không
  ghi activity; không đòi mật khẩu, mọi provider. Chưa hỏi, giữ mặc định chờ duyệt sau plan: tối đa 20 token, lần dùng
  cuối một lần mỗi phút, ngày tự chọn hết hạn cuối ngày, token hết hạn không tự xóa, tên không cần duy nhất.
- `/speckit.clarify` lần 2, 2026-12-05 sau plan (3 câu, cả ba theo đề xuất): tối đa 20 token; "lần dùng cuối" chính
  xác tới một phút; token hết hạn giữ tới khi xóa và tính vào giới hạn. Tên không cần duy
  nhất, ngày tự chọn hết hạn cuối ngày: duyệt 2026-12-05 cùng plan.
