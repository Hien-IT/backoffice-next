# Specification Quality Checklist: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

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

Các ghi chú xếp theo thời gian. Ghi chú của bước trước giữ nguyên làm lịch sử: chữ "đề xuất", "chờ duyệt", "chưa
duyệt" trong đó là trạng thái của lúc viết; trạng thái hiện tại ở các ghi chú cuối và ở dòng Status của spec.

- Kiểm 2026-12-05 sau khi viết spec, một lượt, không mục nào phải sửa lại. Spec nêu tên bảng, tên setting
  `auth_login_attempts`, tiền tố `/backoffice/`, mã lỗi `INVALID_CREDENTIALS` và file tham chiếu như các spec 021–037
  của dự án (Nguyên tắc II, X yêu cầu ghi khác biệt trong spec; mã lỗi là hành vi của Directus mà client thấy); không
  nêu đường dẫn của route mở khóa, tên file mới hay cách cài đặt (để plan/contracts). Tên cột `bo_locked_until` và nơi
  giữ bộ đếm chỉ có ở Key Entities với chữ "đề xuất". Bảng "Đánh giá hiện trạng" là phần riêng của dự án, có đường dẫn
  code theo thông lệ; số dòng đọc 2026-12-05.
- Không có marker [NEEDS CLARIFICATION]. Mười điểm chưa chốt ghi ở Assumptions ("Điểm chờ `/speckit.clarify`") và ở các
  FR, kịch bản với chữ "đề xuất, clarify"; chúng trùng khối `/speckit.clarify` của `docs/speckit/038-login-lockout.md`.
  Ba điểm trong đó Input đã nêu (câu trả lời giống sai mật khẩu, không áp dụng cho LDAP/SSO, phiên đang có không bị ảnh
  hưởng); bảy điểm còn lại là đề xuất của spec.
- Chưa câu nào được chủ dự án duyệt. D-222, D-222.1, D-222.2 theo Input; D-222.3 (giao diện) spec thêm theo mẫu D-218.3
  và D-221.2. Cả bốn và sáu "giới hạn biết trước" chờ duyệt sau `/speckit.plan`.
- Spec thêm so với Input, cần chủ dự án để ý khi clarify: (a) US3 kịch bản 5: access policy gán password policy không
  có luật khóa làm user không nhận luật khóa của mặc định hệ thống (đọc "như 035" theo FR-013 của 035); (b) thiếu OTP
  không tính là lần sai, sai OTP thì tính; (c) khoảng giá trị 1–100 lần, 1–1440 phút; (d) đổi luật không đổi khóa đang
  có; (e) giới hạn 1 và 3 ở Assumptions (giữ tài khoản bị khóa bằng cách thử sai lặp lại; Directus trên cùng DB không
  áp dụng khóa).
- Chưa chạy thử gì: mọi dòng [Inference] của bảng hiện trạng và Edge Cases phải có test ở plan.
- `/speckit.clarify` 2026-12-05 (5 câu, cả năm theo đề xuất): lần thử trong lúc khóa không kéo dài khóa và không tính
  vào `auth_login_attempts`; chỉ `admin_access` mở khóa và thấy thông báo; static token và API token có tên không bị
  chặn; sai OTP và passkey thất bại tính, thiếu OTP không tính; bộ đếm tự về 0 sau số phút khóa không có lần sai. Chưa
  hỏi, giữ mặc định chờ duyệt sau plan: đặt mật khẩu mới xóa khóa, không ghi activity, khoảng 1–100 lần và 1–1440
  phút, mặc định hệ thống theo FR-013 của 035 (US3 kịch bản 5), đổi luật không đổi khóa đang có. Bảng D-222.x đã cập
  nhật theo câu 1, 2, 3; không thêm mã mới.
- `/speckit.clarify` lần 2, 2026-12-05 trước plan (5 câu): với luật khóa, password policy mặc định của hệ thống luôn
  tham gia phép gộp (phương án C, khác đề xuất A của spec; FR-001, FR-004, US3 kịch bản 5–8, SC-009 và chuỗi của ô luật
  sửa theo; mục (a) ở trên không còn đúng); đặt mật khẩu mới xóa khóa; đổi hoặc gỡ luật không đổi khóa đang có; không
  ghi activity; khoảng 1–100 lần và 1–1440 phút. Mười điểm của danh sách clarify đã chốt cả mười. Còn chờ duyệt sau
  plan: D-222..D-222.3, sáu giới hạn biết trước, recipe Q-56 và bảng chuỗi, nơi lưu trạng thái khóa và bộ đếm.
- `/speckit.plan` 2026-12-05: plan.md, research.md (R1–R11), data-model.md, contracts/{api,web,tests}.md, quickstart.md.
  Spec sửa câu chữ ở FR-002, FR-010 (ghi chú, chưa đổi nghĩa), FR-027, FR-034, Key Entities; Edge Cases thêm mục số lần
  khóa ≥ `auth_login_attempts` theo yêu cầu của chủ dự án. 14 điểm chờ duyệt ở cuối plan; điểm 2 (cửa sổ của bộ đếm) đổi
  câu trả lời clarify câu 5: chủ dự án chốt 2026-12-05 "Từ lần sai đầu", FR-010, Edge Cases, Clarifications và
  Assumptions đã sửa theo; 13 điểm còn lại chờ duyệt. Chưa chạy test hay code nào.
- Duyệt 2026-12-05 (chủ dự án kiêm tech lead và design owner, "duyệt"): D-222..D-222.3 loại `doc`, recipe Q-56, bảng
  chuỗi và 13 điểm còn lại của bảng duyệt ở plan theo cột "Đề xuất của plan". Các dòng "chờ duyệt" ở những ghi chú phía
  trên là trạng thái của lúc viết. Spec chuyển Approved.
- `/speckit.checklist` 2026-12-05: `security.md` (34 mục), `api-compat.md` (32 mục); hai mục mở đóng cùng ngày theo đề
  xuất (giới hạn 6 ghi rộng; D-222.4 loại `doc`).
- `/speckit.tasks` 2026-12-05: `tasks.md`, 47 task, lượt 1 API (T001–T035), lượt 2 web (T036–T047). Bảng ca của luật gộp
  nằm ở `rules.test.ts`, không ở `cases.json` (khác lời lệnh, lý do ở mục Quy ước của tasks.md).
- `/speckit.analyze` 2026-12-05: 1 CRITICAL (thiếu parity cho hai cột của `/backoffice/password-policies`), 2 HIGH, 5
  MEDIUM, 6 LOW, 1 về checklist này. Chủ dự án "Sửa hết": tasks.md 48 task (T006 mới, lượt 1 T001–T036, lượt 2
  T037–T048); SC-003 và ca #13 dùng 50 lần / 50 ms như `stall.test.ts`; ca #2, #4, #12, #17 và E2E axe sáng/tối ở
  `contracts/tests.md`; chữ "đề xuất" còn sót ở spec đã thay; plan ghi D-222..D-222.4. Chưa chạy test hay code nào.
