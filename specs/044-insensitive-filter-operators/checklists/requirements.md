# Specification Quality Checklist: Ba toán tử lọc không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-29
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

- Kiểm 2026-12-29 sau khi viết spec. Lượt 1 sửa ba câu: FR-003 và Edge Cases (ngoại lệ của `_nicontains` là ký tự `\`,
  không phải `%`, `_`), FR-006 (không trả 500 là yêu cầu không điều kiện), FR-007 (bỏ `\` khỏi danh sách ký tự thường vì
  trái với Edge Cases). Lượt 2 đạt 16/16.
- Mục "No implementation details" đạt theo quy ước của dự án (spec 021–043): tên toán tử, endpoint, mã lỗi, tên kiểu field
  và kiểu input GraphQL là giao diện nhìn thấy được và Nguyên tắc V, X yêu cầu ghi trong spec. Đường dẫn file chỉ có ở bảng
  "Đánh giá hiện trạng". Phần yêu cầu không chọn cách viết câu lệnh.
- Không có marker [NEEDS CLARIFICATION]: năm câu của tài liệu 044 và hai câu tìm thấy khi viết spec nằm ở bảng "Cần xác
  nhận", spec viết theo đề xuất. Câu 7 (đường dẫn json) đã có trong khối `/speckit.clarify` của tài liệu 044; câu 6 (chữ
  `true`, `false`) thì chưa, tài liệu đang coi là mặc định không hỏi.
- Điều tìm thấy khi viết spec, khác với phần "Ghi chú" của tài liệu 044:
  1. Câu lệnh có sẵn của ba toán tử không đúng với chữ có dấu trên SQLite (đo: `_ieq` `Đà Nẵng` không khớp item `Đà Nẵng`),
     nên có thêm FR-003. Plan phải đổi câu lệnh, không chỉ mở danh sách toán tử.
  2. Thêm ba toán tử vào danh sách theo kiểu thì filter đường dẫn json kiểu chữ cũng nhận, nên FR-010 cần một bước chặn.
  3. Quyền import (025) kiểm điều kiện dòng ngoài DB và bỏ qua toán tử lạ, nên FR-017 giữ việc chặn ở
     `/backoffice/permissions` bất kể câu trả lời của câu 2.
  4. D-250.2 ghi loại `http` như yêu cầu; mục `http` của D-185 có cùng endpoint và mã lỗi nên có thể khớp trước, khi đó
     D-250.2 là `doc` như D-204.
- Điều chưa đo mà spec dựa vào, đều có nhãn trong spec và nằm trong FR-025: câu trả lời của Directus 11.17.4 (D-250,
  D-250.1, D-250.2), chữ có dấu trên Postgres và MySQL, cột `binary`, thời gian trên bảng lớn.
- `tests/parity/src/accepted-differences.test.ts` xanh với spec này (chạy 2026-12-29). Mục của D-250..D-250.4 trong
  `tests/parity/accepted-differences.ts` thêm ở lượt 1.
- Sau `/speckit.clarify`, `/speckit.plan`, `/speckit.checklist` và `/speckit.analyze` (2026-12-30), hai điểm trong danh sách
  "Điều tìm thấy khi viết spec" không còn đúng: điểm 2 (chủ dự án cho đường dẫn json kiểu chữ nhận ba toán tử, nên không cần
  bước chặn; FR-010) và điểm 3 (bộ kiểm ngoài DB sẽ biết ba toán tử, nên `/backoffice/permissions` nhận; FR-017, FR-018).
  Bảy câu "Cần xác nhận" đã chốt, D-250 đến D-250.5 đã duyệt; D-250.2 là `doc`. Rà lại 16 mục: không mục nào đổi trạng thái
  (16/16).
