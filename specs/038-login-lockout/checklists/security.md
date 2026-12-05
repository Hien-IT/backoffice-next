# Security Requirements Checklist: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

**Purpose**: Kiểm chất lượng của yêu cầu về an toàn (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/api.md](../contracts/api.md)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định.

## Không lộ tài khoản và trạng thái khóa

- [x] CHK001 - Yêu cầu có nêu đủ các phần của câu trả lời phải giống nhau giữa "bị khóa" và "sai mật khẩu" (mã trạng thái, mã lỗi, nội dung, dạng)? [Completeness, Spec §FR-012, §SC-003]
- [x] CHK002 - Có nêu ba trường hợp phải không phân biệt được (email không tồn tại, sai mật khẩu, đúng mật khẩu khi bị khóa)? [Coverage, Spec US4 kịch bản 1]
- [x] CHK003 - Yêu cầu về thời gian trả lời có ngưỡng đo được và cách đo? [Measurability, Spec US4 kịch bản 2, research R5, contracts/tests.md parity ca 13]
- [x] CHK004 - Có nêu việc đếm và ghi khóa chạy trước mốc kéo thời gian, để nhánh có luật không trả lời chậm hơn nhánh không có luật? [Clarity, research R4 bước 3, R5]
- [x] CHK005 - Có nêu user có TFA đang bị khóa nhận "sai thông tin đăng nhập" chứ không phải "thiếu OTP"? [Coverage, Spec US4 kịch bản 3]
- [x] CHK006 - Có nêu form đăng nhập không đổi và user bị khóa không thấy thời điểm hết khóa? [Clarity, Spec §FR-026, giới hạn 2]
- [x] CHK007 - Có nêu ai đọc được trạng thái khóa qua API (không chỉ ai thấy thông báo)? [Clarity, Spec Key Entities, §FR-024, data-model.md]
- [x] CHK008 - Sự kiện đăng nhập phát cho flow và extension ở nhánh khóa có được nêu là giống nhánh sai mật khẩu, không có sự kiện mới? [Consistency, Spec §FR-016, US4 kịch bản 9]

## Không khóa nhầm, không bị lợi dụng thêm

- [x] CHK009 - Có nêu email không có tài khoản, user không `active` và user của provider khác không có bộ đếm và không ghi khóa? [Completeness, Spec §FR-014, §SC-005, US4 kịch bản 6]
- [x] CHK010 - Có nêu lần thử trong lúc khóa không kéo dài khóa, với ví dụ đo được? [Measurability, Spec §FR-011, US4 kịch bản 4]
- [x] CHK011 - Có nêu lần thử trong lúc khóa không tính vào `auth_login_attempts`, kèm lý do về thứ tự kiểm? [Clarity, Spec §FR-011, US4 kịch bản 5, research R4 bước 2]
- [x] CHK012 - Trường hợp số lần của luật khóa bằng và lớn hơn `auth_login_attempts` có được nêu kèm hậu quả? [Edge Case, Spec Edge Cases, contracts/tests.md parity ca 8]
- [x] CHK013 - Việc ai biết email cũng giữ được một tài khoản ở trạng thái khóa có được ghi là giới hạn đã chấp nhận? [Assumption, Spec giới hạn 1]
- [x] CHK014 - Trường hợp mọi admin đều bị khóa có đường ra được nêu? [Recovery, Spec Edge Cases, giới hạn 5]
- [x] CHK015 - "Liên tiếp" có được định nghĩa bằng mốc thời gian cụ thể và hậu quả ở ranh giới khoảng? [Clarity, Spec §FR-010, Edge Cases "Bộ đếm cũ"]
- [x] CHK016 - Luật đổi hoặc bị gỡ trong lúc đang khóa, và luật giảm số lần xuống dưới số đã sai, có yêu cầu rõ? [Edge Case, Spec §FR-006, Edge Cases]

## Passkey, OTP và các đường nhập mật khẩu khác

- [x] CHK017 - Có nêu passkey bị chặn trong lúc khóa và lần xác minh passkey thất bại nào thì tính? [Completeness, Spec §FR-008, §FR-011, Edge Cases "Passkey"]
- [x] CHK018 - Có phân biệt OTP sai (tính) với thiếu OTP (không tính, không đưa bộ đếm về 0)? [Clarity, Spec §FR-008, Edge Cases "OTP"]
- [x] CHK019 - Có nêu nhập lại mật khẩu trong phiên (bật TFA, thêm passkey), đặt lại mật khẩu và nhận lời mời không bị khóa chặn và không tính? [Coverage, Spec Edge Cases, bảng hiện trạng dòng 12]
- [x] CHK020 - Có nêu phiên đang có, static token và API token có tên không bị chặn, và vì sao? [Consistency, Spec §FR-015, §SC-008, bảng hiện trạng dòng 11]
- [x] CHK021 - Có nêu đủ các đường đặt mật khẩu mới làm mất khóa, và đường nào không? [Completeness, Spec §FR-022, contracts/api.md "/users"]

## Mở khóa

- [x] CHK022 - Quyền mở khóa có được nêu cho đủ loại người gọi (không đăng nhập, share, không admin, admin bằng phiên và hai loại token) kèm mã trả lời? [Completeness, Spec §FR-020, contracts/api.md bảng unlock]
- [x] CHK023 - Có nêu đường sửa user không được dùng để mở khóa hay đặt khóa? [Consistency, Spec §FR-020, contracts/api.md "/users", research R6]
- [x] CHK024 - Có nêu `:pk` lạ trả cùng mã với "không có quyền" để không dò được id user? [Clarity, contracts/api.md bảng unlock]
- [x] CHK025 - Có nêu mở khóa không đổi `status`, phiên, token, bộ đếm `auth_login_attempts`? [Clarity, Spec §FR-021]
- [x] CHK026 - Có nêu câu trả lời của mở khóa không vào cache dùng chung, và cache dữ liệu của user sau khi mở khóa? [Completeness, Spec §FR-023, Edge Cases "Trang user khi bật cache", contracts/api.md]

## Nhiều replica, kho đếm và log

- [x] CHK027 - Số lần sai trước khi khóa trên toàn cụm có được định lượng khi có kho đếm dùng chung, và giới hạn khi không có? [Measurability, Spec §FR-018, giới hạn 4, contracts/tests.md "Deploy"]
- [x] CHK028 - Yêu cầu có định lượng số lần đoán mật khẩu được **kiểm** (không chỉ được đếm) khi nhiều lần sai gửi cùng lúc trước khi khóa kịp ghi? [Completeness, Spec giới hạn 6, Edge Cases dòng 1–2]
- [x] CHK029 - Hành vi khi kho đếm không tới được có được nêu (trả lời gì, có đếm không, log gì)? [Exception Flow, Spec Edge Cases "Kho đếm không tới được", research R4]
- [x] CHK030 - Nội dung dòng log khi khóa và khi mở khóa có nêu rõ có gì và không có gì (email, mật khẩu)? [Clarity, Spec §FR-017, US4 kịch bản 7, contracts/api.md]
- [x] CHK031 - Có nêu key của bộ đếm chỉ chứa id user và tách khỏi key của `auth_login_attempts`? [Clarity, data-model.md "Bộ đếm lần sai"]
- [x] CHK032 - Có nêu khóa và mở khóa không ghi activity, và đây là quyết định chứ không phải bỏ sót? [Clarity, Spec §FR-017, Clarifications lần 2 câu 4]
- [x] CHK033 - Giả định về đồng hồ giữa các replica có được ghi? [Assumption, Spec Edge Cases "Đồng hồ", research R4]
- [x] CHK034 - Directus trên cùng DB không áp dụng khóa và sửa được field trạng thái khóa: có ghi là giới hạn đã biết? [Assumption, Spec D-222.1, giới hạn 3]

## Kết quả

34 trên 34 mục có yêu cầu tương ứng (33 khi viết checklist; CHK028 đóng 2026-12-05).

- **CHK028 (đóng 2026-12-05, chủ dự án chọn cách (a): chấp nhận, giới hạn 6 của spec đã ghi rộng)**: khóa được kiểm trước khi kiểm mật khẩu, còn bộ đếm tăng sau khi mật khẩu sai. K lần
  thử gửi cùng lúc đều qua bước kiểm khóa trước khi khóa kịp ghi, nên cả K mật khẩu đều được kiểm; giới hạn 6 của spec
  mới nêu một lần đúng lọt cùng lúc với lần sai thứ N [Inference từ thứ tự ở research R4, chưa chạy]. `auth_login_attempts`
  khi bật thì tăng trước khi kiểm mật khẩu nên vẫn chặn đúng số lần của nó. Hai cách đóng: (a) ghi rộng giới hạn 6
  thành "số mật khẩu được kiểm trong một loạt gửi cùng lúc có thể vượt số lần của luật" và chấp nhận; (b) tăng bộ đếm
  trước khi kiểm mật khẩu, khi đó mọi lần đăng nhập phải đọc luật (3–5 câu query, hoặc thêm cache luật) và R4, R5 phải
  viết lại.

Năm chỗ thiếu tìm thấy khi viết checklist đã thêm vào tài liệu trong cùng lần sửa: kho đếm không tới được, đồng hồ, cache
dữ liệu sau khi mở khóa (Spec Edge Cases, contracts/api.md, research R4, R6); payload sửa user không đổi được trạng thái
khóa (FR-020); Directus sửa được field trạng thái khóa (giới hạn 3).
