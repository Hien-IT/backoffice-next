# API Compatibility Requirements Checklist: Nhiều API token có tên và hạn dùng cho mỗi user

**Purpose**: Kiểm chất lượng của yêu cầu về tương thích với Directus 11.17.4 (đủ, rõ, nhất quán, đo được), không kiểm code
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md), [research.md](../research.md), [contracts/](../contracts/)

Mức: chuẩn. Người dùng: người duyệt plan và người viết tasks. Mục đánh dấu là yêu cầu đã có trong tài liệu ở chỗ ghi
kèm; mục chưa đánh dấu là chỗ còn thiếu hoặc chờ quyết định.

## Endpoint ngoài `/backoffice/`

- [x] CHK001 - Có yêu cầu mọi endpoint ngoài `/backoffice/` trả như Directus, và nêu đúng một ngoại lệ (token có tên được nhận)? [Completeness, Spec §FR-031, D-221.1]
- [x] CHK002 - Có nêu `/server/specs/oas`, introspection và SDL của GraphQL không đổi? [Completeness, Spec §FR-031]
- [x] CHK003 - Có nêu bảng mới không đọc ghi được qua `/items` và không có trong GraphQL, với câu trả lời cụ thể? [Clarity, Spec §FR-033, D-221.3, contracts/tests.md parity ca 15]
- [x] CHK004 - Luật "header và query cùng lúc bị từ chối" có được ghi là luật có sẵn, không đổi? [Consistency, Spec US4 kịch bản 11, bảng hiện trạng dòng 3]
- [x] CHK005 - Câu trả lời khi token có tên bị từ chối có dùng đúng mã lỗi có sẵn của Directus cho token sai? [Consistency, Spec §FR-015, contracts/api.md D-221.1]

## Đường xác thực có sẵn

- [x] CHK006 - Có yêu cầu thứ tự xử lý JWT và static token giữ nguyên, và nêu chỗ duy nhất code port bị sửa? [Clarity, Spec §FR-016, bảng hiện trạng "Kết luận", research R3]
- [x] CHK007 - "Không thêm lượt đọc DB" cho JWT và static token hợp lệ có đo được (cách đếm)? [Measurability, Spec §FR-016, contracts/tests.md `get-accountability-for-token.test.ts`]
- [x] CHK008 - Có nêu token sai không có tiền tố cũng không thêm câu query? [Coverage, research R3]
- [x] CHK009 - Ngưỡng hiệu năng cho đường static token có số cụ thể và cách đo? [Measurability, Spec §FR-040, §SC-007, research R11]
- [x] CHK010 - Chi phí thêm của token có tên (số câu query, số lần ghi) có được định lượng? [Clarity, plan.md Performance Goals, research R3, R5]
- [x] CHK011 - Có nêu hook `authenticate` của extension vẫn chạy trước và không đổi? [Coverage, Spec Edge Cases, research R3]
- [x] CHK012 - Static token của Directus và field Token có yêu cầu giữ nguyên ở cả hai app, kèm ca so sánh trước và sau? [Completeness, Spec §FR-034, US5 kịch bản 3, contracts/tests.md parity ca 5]
- [x] CHK013 - Trường hợp một static token trùng tiền tố của token có tên có được nêu? [Edge Case, Spec Edge Cases, research R4]

## Bảng khác biệt (FR-101)

- [x] CHK014 - Mọi khác biệt với Directus của 037 có một mã D trong bảng, theo dạng `spec-differences.ts` đọc được (cột `Mã` đầu, `Gỡ ở` cuối)? [Completeness, Spec "Khác biệt so với Directus", §FR-036]
- [x] CHK015 - Mỗi mã có nêu câu trả lời của Directus và của Backoffice đủ cụ thể để viết test? [Clarity, Spec D-221..D-221.3]
- [x] CHK016 - Loại của từng mã ở bộ đối chiếu có được nêu? [Clarity, Spec bảng khác biệt, research R11]
- [ ] CHK017 - Bốn mã đã được tech lead duyệt chưa? [Dependency; chờ duyệt sau `/speckit.plan`, plan.md điểm 1]
- [x] CHK018 - Có nêu hai mã D-221.2, D-221.3 là phần spec thêm so với khối lệnh của guide? [Traceability, checklists/requirements.md Notes, plan.md điểm 1]

## DB dùng chung

- [x] CHK019 - Có yêu cầu Directus trên cùng DB chạy như trước khi bảng mới có mặt, và nêu Directus thấy bảng đó thế nào? [Completeness, Spec §FR-033, US5 kịch bản 4, D-221.3]
- [x] CHK020 - Có nêu bảng mới không làm lệch SchemaOverview dùng chung với Directus, kèm lý do? [Coverage, research R1]
- [x] CHK021 - Có nêu bảng không có khóa ngoại tới bảng của Directus và hệ quả (dòng mồ côi)? [Clarity, data-model.md, Spec Edge Cases]
- [x] CHK022 - Có nêu 037 không ghi gì vào các bảng `directus_*`? [Completeness, data-model.md "Không đổi"]
- [x] CHK023 - Snapshot schema có được nêu là không chứa bảng token? [Coverage, Spec Edge Cases; ghi [Inference], lượt 1 kiểm]

## Migration

- [x] CHK024 - Yêu cầu của migration có đủ: chỉ `up`, mọi vendor, chạy lại được, an toàn khi hai process cùng chạy? [Completeness, Spec §FR-033, research R1]
- [x] CHK025 - Phạm vi vendor được đo có nêu rõ (vendor nào đo ở CI, vendor nào không)? [Clarity, Spec §SC-010]
- [x] CHK026 - Cách đặt version của migration có rõ khi ngày viết khác ngày lập plan? [Clarity, Spec §FR-033, research R1]
- [x] CHK027 - Có nêu cách gỡ tay khi không có `down`? [Coverage, Spec Assumptions]
- [x] CHK028 - Có nêu hành vi trong lúc nâng cấp cuốn chiếu (replica cũ và mới cùng chạy)? [Edge Case, Spec Edge Cases; ghi [Inference]]

## Cache, Redis, Environment Sync

- [x] CHK029 - Có nêu vì sao token có tên không cần guard riêng cho cache câu trả lời dùng chung với Directus, kèm ca kiểm? [Clarity, research R7, contracts/tests.md parity ca 16]
- [x] CHK030 - Có nêu không Redis key, không biến môi trường mới? [Completeness, plan.md Storage, Constitution VIII]
- [x] CHK031 - Yêu cầu với Environment Sync có đủ hai chiều (token có tên làm token nguồn; state không chứa bảng token) và có ca kiểm? [Coverage, Spec §FR-035, research R8]

## Kiểm thử và tài liệu

- [x] CHK032 - Có yêu cầu bộ kiểm thử hiện có không đổi kết quả ngoài các mã D? [Measurability, Spec §SC-006, US5 kịch bản 8]
- [x] CHK033 - Suite đối chiếu của 037 có liệt kê ca cho từng mã D? [Traceability, Spec §FR-037, contracts/tests.md]
- [x] CHK034 - Có yêu cầu app nhận biết API là Directus và ẩn card, kèm ca E2E? [Coverage, Spec §FR-032, §FR-038]
- [x] CHK035 - Route mới có yêu cầu vào docs API supplement trong cùng commit? [Completeness, Spec §FR-039, research R12]

## Kết quả

34 trên 35 mục có yêu cầu tương ứng. Mục mở duy nhất (CHK017) là việc duyệt D-221..D-221.3 của chủ dự án.

Hai mục dựa trên [Inference] chưa đo (CHK023 snapshot schema, CHK028 nâng cấp cuốn chiếu): yêu cầu đã được viết, kết
quả đo thuộc lượt 1.

Ba chỗ thiếu tìm thấy khi viết checklist đã được thêm vào spec và research trong cùng lần sửa: `/server/specs/oas` và
GraphQL không đổi (FR-031), snapshot schema (Edge Cases), SchemaOverview dùng chung (R1).
