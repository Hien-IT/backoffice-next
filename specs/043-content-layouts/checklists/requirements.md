# Specification Quality Checklist: Ba layout riêng của Backoffice cho Content (Tree, Timeline, Spreadsheet)

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-23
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

- Kiểm 2026-12-23 sau khi viết spec, một lượt, không sửa gì. Spec nêu id layout (`bo-tree`, ...), tên kiểu field
  (`date`, `dateTime`, `timestamp`), tên feature cũ (013, 014, 018, 022, 024, 025, 030, 033) và hai file tham chiếu của
  Directus app, như các spec 021–042 của dự án: id layout nằm trong preset dùng chung nên là hành vi nhìn thấy được, và
  Nguyên tắc II, X yêu cầu ghi hành vi so với Directus trong spec. Spec không nêu tên file mới, component, thư viện cụ
  thể hay dạng request (để plan).
- Không có marker [NEEDS CLARIFICATION]. Mười hai điểm chờ ghi ở Assumptions ("Điểm chờ `/speckit.clarify`") và ở các FR
  với chữ "(đề xuất, clarify)". Điểm 1 tới 8, 10 và 12 trùng khối `/speckit.clarify` của
  `docs/speckit/043-content-layouts.md`. Điểm 9 (field nhóm dòng của Timeline) và 11 (thao tác hàng loạt khi còn thay đổi
  chưa lưu) tìm thấy khi viết spec và chưa có trong khối clarify.
- Ba điểm đáng hỏi nhất ở clarify, vì đổi phạm vi hoặc ảnh hưởng người dùng Directus app: điểm 2 (lưu id thật của layout
  mới vào preset dùng chung, hay giữ layout bảng và lưu ở khóa riêng), điểm 5 (Spreadsheet giữ tạm rồi lưu một lần, hay
  mỗi ô lưu ngay), điểm 4 (thư viện vẽ Timeline).
- Điều chưa đo mà spec dựa vào, đều có nhãn trong spec: hành vi của Directus app với preset có layout mới (D-239.1,
  FR-051); ghi một lô là tất cả hoặc không gì cả ở cả hai API (FR-039); thư viện biểu đồ đã có vẽ được thanh theo khoảng
  thời gian và báo sự kiện bấm (FR-034); thời gian nạp cây trên bảng lớn (SC-002); item có cha không đọc được (Edge
  Cases); extension layout trùng id (Edge Cases). SC-002 và SC-009 là con số đề xuất, viết lại theo số đo của lượt 1.
- D-239, D-239.1, D-239.2 chờ tech lead duyệt sau `/speckit.plan`; mục loại `doc` trong
  `tests/parity/accepted-differences.ts` thêm ở lượt 1. `tests/parity/src/accepted-differences.test.ts` xanh với spec
  này (chạy 2026-12-23): parser đọc được ba mã, cột "Gỡ ở" là `—`.
- Sau `/speckit.clarify` 2026-12-23 (năm câu): điểm 2, 3, 4, 5, 6 chốt; điểm 3 khác đề xuất (ba layout có trong drawer
  chọn item ở chế độ chọn, FR-008a mới). Bảy điểm còn lại (1, 7, 8, 9, 10, 11, 12) vẫn là đề xuất. Rà lại 16 mục: không
  mục nào đổi trạng thái (16/16).
- Sau lượt `/speckit.clarify` thứ hai 2026-12-23 (bảy câu, theo yêu cầu của chủ dự án): cả mười hai điểm chờ đã chốt.
  Khác đề xuất: Spreadsheet có dòng mới ở cuối lưới (FR-044 đến FR-044c mới, FR-039 viết lại: phần tạo và phần sửa là hai
  lần gửi), nút hàng loạt bị tắt khi còn thay đổi chưa lưu (FR-042a mới); Timeline bỏ nhóm dòng (FR-032). Bốn chi tiết
  của dòng mới là đề xuất, chờ duyệt sau plan (Assumptions). Rà lại 16 mục: không mục nào đổi trạng thái (16/16).
- Sau `/speckit.analyze` 2026-12-23: câu "Spec không nêu ... thư viện cụ thể" ở ghi chú đầu không còn đúng từ lượt
  clarify thứ nhất: mục Clarifications nêu apexcharts, là câu trả lời của chủ dự án về thư viện vẽ Timeline (FR-034).
  Mục "No implementation details" vẫn được đánh dấu theo cùng lý do với id layout: đó là điều chủ dự án chốt, không phải
  thiết kế spec tự chọn. SC-002 đổi sang 10 triệu item; ba edge case viết lại theo research. 16/16 không đổi.
