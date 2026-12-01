# Specification Quality Checklist: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-01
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

- Kiểm 2026-12-01 sau khi viết spec. Spec nêu tên cột, tiền tố `/backoffice/` và file tham chiếu như các spec 021–029
  của dự án (Nguyên tắc II, X yêu cầu ghi khác biệt và cột `bo_*` trong spec); không nêu đường dẫn endpoint cụ thể, tên
  file mới hay cách cài đặt (để plan/contracts). Bảng "Đánh giá hiện trạng" là phần riêng của dự án, có đường dẫn code
  theo thông lệ.
- Không có marker [NEEDS CLARIFICATION]. Lúc viết spec (đã chốt ở clarify, xem dòng dưới), các điểm chưa chốt ghi ở
  Assumptions với giá trị mặc định "chờ clarify" (passkey
  khi cờ bật, hỏi mật khẩu hiện tại, cách admin đặt, cờ khi đặt mật khẩu thường, thứ tự với cài TFA, user tự tắt cờ) và
  nằm trong lệnh `/speckit.clarify` của 034 ở `SPECKIT-GUIDE.md` mục 6.
- Đã chốt trước spec (chủ dự án 2026-12-01): chỉ chặn ở app, API không chặn (FR-028).
- `/speckit.clarify` 2026-12-01 (5 câu): ô Password + toggle; passkey cũng bị đưa sang trang đổi; không hỏi mật khẩu
  hiện tại; cờ theo quyền `directus_users`; cờ giữ nguyên khi đổi mật khẩu bằng đường khác. Còn một mặc định chưa hỏi:
  thứ tự với cài TFA (FR-010), duyệt 2026-12-01.
- D-217.1 bỏ khi `/speckit.plan` 2026-12-01 (research R3: app đọc cờ qua chức năng đọc của D-217).
- Chủ dự án duyệt 2026-12-01: D-217, D-217.2, D-217.3 và ba điểm của plan (POST 403 khi cờ tắt, vị trí toggle, đổi mật
  khẩu trước cài TFA).
