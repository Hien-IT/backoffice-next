# Specification Quality Checklist: Password policy chi tiết theo hệ thống và theo access policy

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-02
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

- Kiểm 2026-12-02 sau khi viết spec. Spec nêu tiền tố `/backoffice/`, tên bảng `directus_*`, tiền tố `backoffice_*` /
  `bo_*` và file tham chiếu như các spec 021–034 của dự án (Nguyên tắc II, X yêu cầu ghi khác biệt và dữ liệu riêng trong spec); không
  nêu cách cài đặt (để plan/contracts). Sau checklist và analyze, bảng khác biệt nêu tên hai bảng mới (D-218.5) và hai
  route mà app gọi (D-218.3). Bảng
  "Đánh giá hiện trạng" là phần riêng của dự án, có đường dẫn code theo thông lệ.
- Hai marker [NEEDS CLARIFICATION] của mô tả (lệnh `users passwd`, admin và lịch sử) chủ dự án trả lời 2026-12-02 ngay
  sau khi viết spec: FR-022 giữ như Directus, FR-029 có kiểm. Không còn marker.
- `/speckit.clarify` 2026-12-02 (5 câu, chủ dự án chọn cả năm đề xuất): lịch sử ghi cho mọi user local và giữ 10 tính
  cả mật khẩu hiện tại; access policy có giới hạn IP vẫn được gộp; hạn của user chưa có lịch sử tính từ lần ghi nhận
  đầu; Environment Sync kéo password policy và hai chỗ gán (FR-055, FR-056 mới), lịch sử không đi theo; phiên passkey
  cũng bị đưa sang trang đổi khi hết hạn.
- Còn mặc định chưa hỏi (hết 5 câu), duyệt cùng plan: định nghĩa ký tự đặc biệt và chữ hoa/thường (FR-021); giới hạn 6
  (gán hoặc rút ngắn Expiry Days làm mật khẩu đang dùng quá hạn ngay).
- (Lúc viết spec) chưa duyệt: D-218..D-218.4, recipe Q-52, giới hạn 4–6. Tất cả đã duyệt hoặc xác nhận 2026-12-02; xem
  các dòng dưới.
- SC-010 (dưới 5 giây khi lịch sử đủ 10) là mục tiêu đề xuất, chưa đo; plan đo và sửa nếu cần.
- Bảng hiện trạng #2, #10, #11, #12, #14 có phần [Inference]; plan phải đọc code hoặc có test xác nhận (#12: phần đọc
  trạng thái của 032 đã đọc khi clarify, phần diff và apply thì chưa).
- `/speckit.plan` 2026-12-02: research R1–R12, data-model, contracts, quickstart; spec sửa câu chữ ở Edge Cases, FR-016,
  FR-019, FR-040, D-218.1 (loại `doc`), bảng hiện trạng #10, #11, #14 và thêm #15–#17, giới hạn 7–8, SC-010.
- Chủ dự án duyệt 2026-12-02 ("Duyệt như đề xuất"): D-218..D-218.4 và 15 điểm của plan.md, gồm recipe Q-52 và bảng
  chuỗi. Còn chờ xác nhận: giới hạn 4 và 5 ở Assumptions, icon mục menu.
- `/speckit.checklist` 2026-12-02: security.md (41 mục, 15 phát hiện) và api-compat.md (26 mục, 8 phát hiện), đã sửa.
  Chủ dự án chốt cùng ngày: dấu che cho hash lịch sử, regex hỏng thì bỏ qua luật đó, thêm Min Age Days (FR-057 đến
  FR-059), D-218.5, giới hạn 4, 5, 9, 10, icon mục menu. Giới hạn 11 chưa hỏi riêng.
- `/speckit.tasks` 2026-12-02: 81 task, ba lượt (T001–T041, T042–T051, T052–T081).
- `/speckit.analyze` 2026-12-02: 39 phát hiện (1 CRITICAL, 6 HIGH, 22 MEDIUM, 10 LOW), chủ dự án chọn sửa tất cả; đã
  sửa cùng ngày (spec mục "Sửa khi `/speckit.analyze`", plan, research R14, contracts, tasks).
