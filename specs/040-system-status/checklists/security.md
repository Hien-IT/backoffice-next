# Security Requirements Checklist: Trang trạng thái hệ thống trong Settings

**Purpose**: Kiểm chất lượng của yêu cầu về an toàn (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-06
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/api.md](../contracts/api.md), [contracts/tests.md](../contracts/tests.md)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định. "(sửa)" là chỗ thiếu tìm thấy khi viết checklist và đã thêm
vào tài liệu trong cùng lần sửa.

## Không lộ bí mật trong câu trả lời

- [x] CHK001 - Yêu cầu có liệt kê đủ các loại giá trị bị cấm (giá trị biến môi trường bí mật, chuỗi kết nối, host, cổng, user, tên database, bucket, endpoint, đường dẫn tuyệt đối, stack trace)? [Completeness, Spec §FR-018, data-model.md "Không có trong câu trả lời"]
- [x] CHK002 - Chữ "host" có phạm vi rõ (host của database, Redis, storage) và tên instance mà Input yêu cầu hiện có được ghi là ngoại lệ? [Clarity, Spec §FR-018, §FR-026] (sửa)
- [x] CHK003 - Các giá trị lấy từ cấu hình mà câu trả lời được phép mang (loại store, TTL, tên storage location) có là một danh sách đóng? [Completeness, Spec §FR-018, contracts/api.md "Luật của câu trả lời", research R4] (sửa)
- [x] CHK004 - "Không lộ" có đo được: danh sách biến được quét, ở cả trạng thái khỏe và trạng thái mọi phần lỗi? [Measurability, Spec §SC-003, contracts/tests.md unit "Không lộ bí mật", parity "Bí mật"]
- [x] CHK005 - Tên instance, phiên bản Node và phiên bản database có được ghi là không bí mật với admin, kèm căn cứ? [Assumption, Spec Assumptions "Mặc định khác", research R11] (sửa: R11 trả lời câu "plan kiểm lại" của spec)
- [x] CHK006 - Phần Redis có nêu rõ con số bộ nhớ là của cả máy chủ, không đếm khóa, không tên hay host? [Clarity, Spec §FR-012, research R8]
- [x] CHK007 - Tài liệu trong app có yêu cầu nói rõ trang không hiện bí mật và phép thử ghi một file? [Completeness, Spec §FR-034, contracts/web.md "Tài liệu trong app"]

## Thông báo lỗi của driver

- [x] CHK008 - Luật lọc có được nêu bằng dạng cụ thể (mã khớp một mẫu, nếu không thì `ERROR`, quá giờ `TIMEOUT`) thay cho chữ "đã lọc"? [Clarity, Spec §FR-019, research R3, contracts/api.md "Luật của câu trả lời"]
- [x] CHK009 - Căn cứ của luật (thông báo của driver có host và cổng) có nguồn là phép đo, và phần chưa đo có ghi rõ? [Assumption, research R3, Spec kết luận bảng hiện trạng]
- [x] CHK010 - Thông báo lỗi đã lưu của index (FR-010) có nhất quán với "thông báo gốc không được chuyển thẳng ra câu trả lời" (FR-019) và "không host" (FR-018)? [Consistency, Spec §FR-010, Clarifications "sau `/speckit.checklist`", contracts/api.md, data-model.md, plan điểm duyệt 7] (chốt 2026-12-06, cách (a))
- [x] CHK011 - Có nêu rõ trường `output` của phép thử health không bao giờ đi sang câu trả lời, chỉ `code` của nó qua cùng bộ lọc? [Clarity, research R3] (sửa)

## Log

- [x] CHK012 - Yêu cầu về log của route có nêu một phần lỗi ghi gì (mức, nội dung, có thông báo gốc và stack trace hay không), và có nhất quán với câu "không stack trace trong log của route"? [Consistency, Spec §FR-019a, US2 kịch bản 6, research R3, contracts/api.md, contracts/tests.md unit "Log", plan điểm duyệt 16] (chốt 2026-12-06, cách (a))

## Quyền

- [x] CHK013 - Ba nhóm người gọi (admin, đã đăng nhập không phải admin, chưa đăng nhập) có mã trả lời riêng và câu trả lời từ chối không mang dữ liệu? [Completeness, Spec §FR-020, US2 kịch bản 3–4, contracts/api.md bảng người gọi, research R1]
- [x] CHK014 - Phiên share và người gọi public (kể cả khi public policy có `admin_access`) có được nêu là bị từ chối? [Coverage, Spec Edge Cases, contracts/api.md] (sửa)
- [x] CHK015 - Ba cách xác thực của admin (phiên, static token, API token có tên) có được nêu là cho cùng kết quả? [Consistency, Spec §FR-020, US2 kịch bản 7]
- [x] CHK016 - Có nêu quyền trên Settings mà không có `admin_access` là không đủ? [Clarity, Spec Assumptions điểm 6, US2 kịch bản 3]
- [x] CHK017 - Dòng menu và trang ở web có yêu cầu cho người không phải admin, gồm cả khi mở thẳng địa chỉ? [Coverage, Spec §FR-021, Edge Cases, contracts/web.md "Route"]
- [x] CHK018 - Có nêu người gọi bị từ chối không làm chạy phép thử nào (không ghi file thử, không ghi khóa cache)? [Clarity, Spec §FR-023, contracts/api.md, contracts/tests.md controller] (sửa)

## Cache

- [x] CHK019 - "Không vào cache câu trả lời dùng chung" có nêu cả hai chiều (không đọc, không ghi) và cách đo? [Measurability, Spec §FR-022, US2 kịch bản 5, contracts/api.md, contracts/tests.md parity "hai lần gọi"]
- [x] CHK020 - Header cache gửi cho trình duyệt và proxy có được nêu? [Completeness, contracts/api.md] (sửa)

## Ghi và tài nguyên

- [x] CHK021 - Những gì route được ghi có là một danh sách đóng (file thử ở từng location, khóa thử của cache), kèm "không activity, không revision"? [Completeness, Spec §FR-023, US5 kịch bản 4, contracts/api.md]
- [x] CHK022 - Việc ghi của bước xác thực (ví dụ `last_used` của API token có tên) có được tách khỏi "route không ghi gì"? [Clarity, Spec §FR-023] (sửa)
- [x] CHK023 - File thử có tên cố định và ghi đè nên không tích tụ: có ghi là giả định kèm nguồn? [Assumption, Spec hiện trạng 5; hành vi có sẵn của `/server/health`, 040 không đổi và không có test riêng]
- [x] CHK024 - Việc không có giới hạn tần suất riêng có được ghi là quyết định, kèm lý do? [Assumption, Spec Assumptions "Mặc định khác"]
- [x] CHK025 - Khi một phần quá giờ, việc bên dưới chạy tiếp: hậu quả khi bấm Refresh nhiều lần lúc dịch vụ treo có được ghi? [Edge Case, Spec Edge Cases "Bấm Refresh liên tục", research R12] (sửa)
- [x] CHK026 - Có yêu cầu web không gọi route (không chạy phép thử ghi) khi admin chưa mở trang, và có đo được? [Consistency, Spec §FR-029, §SC-011, contracts/web.md "Nhận biết API"]
- [x] CHK027 - Có yêu cầu web vẽ tên và chuỗi lấy từ câu trả lời như chữ (không HTML)? [Completeness, contracts/web.md "Hành vi của trang", contracts/tests.md browser] (sửa)

## Kết quả

27 trên 27 mục có yêu cầu tương ứng (25 khi viết checklist; CHK010 và CHK012 đóng 2026-12-06, chủ dự án chọn cách (a)
cho cả hai).

- **CHK010 (index lỗi)**: job của 030 lưu `message` gốc của driver, cắt 1000 ký tự
  (`apps/api/src/services/backoffice-indexes/jobs.ts:97`–`:101`), có thể chứa host khi index lỗi vì mất kết nối
  [Inference từ phép đo ở research R3, chưa tạo ca này]. Cách (a): câu trả lời và trang chỉ có collection và tên của
  index lỗi, trang chỉ chỗ xem lỗi ở Settings > Data Model (chuỗi `status_indexes_see_data_model`). Đổi so với Input mục
  tiêu 1d ("kèm thông báo lỗi"); ghi ở Clarifications. Sửa: FR-010, US1 Independent Test và kịch bản 7, research R7,
  data-model.md, contracts/api.md, contracts/web.md, contracts/tests.md, quickstart.md.
- **CHK012 (log)**: `health()` ghi `logger.error(output, ...)` sau khi gom kết quả (`server.service.ts:184`); ba phép
  thử tự chúng không ghi log, nên module trạng thái phải tự ghi (R4 gọi riêng từng phép thử). Cách (a): mỗi phần lỗi
  ghi một dòng `warn` gồm tên phần và mã đã lọc; không thông báo gốc, không stack trace, không đối tượng lỗi; phần
  cảnh báo và phần ổn không ghi; log của `/server/health` không đổi. Sửa: FR-019a mới, US2 kịch bản 6, research R3,
  contracts/api.md, contracts/tests.md, quickstart.md.

Mười chỗ thiếu đã thêm vào tài liệu khi viết checklist: phạm vi của "host" và danh sách đóng các giá trị cấu hình được
hiện (FR-018); bước xác thực và người bị từ chối (FR-023); public policy có `admin_access`, việc bên dưới chạy tiếp sau
khi quá giờ (Edge Cases); `output` chỉ cho `code`, tên instance (research R3, R11); header cache, kiểm quyền trước phép
thử (contracts/api.md); vẽ chuỗi như chữ (contracts/web.md, contracts/tests.md).
