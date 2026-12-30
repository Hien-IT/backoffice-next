# Feature Specification: Ba toán tử lọc không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)

**Feature Branch**: `044-insensitive-filter-operators` (làm trên `main` như 012–043, không tạo branch; script `.specify`
cần `SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators`)
**Created**: 2026-12-29
**Status**: Implemented 2026-12-30 (hai lượt trên `main`: f50fb952 API, 0a92b292 web và tài liệu; CI 52604282631,
52635226523; benchmark-items 52604743290: 14 dòng đạt). Specify 2026-12-29; clarify 2026-12-30, bảy
câu; plan 2026-12-30: research R1–R14, bốn contract, quickstart; checklist api-compat, ux 2026-12-30; D-250..D-250.5 duyệt
2026-12-30
**Input**: User description: "Feature 044: ba toán tử filter không phân biệt hoa thường _ieq (bằng), _nieq (khác),
_nicontains (không chứa). Bối cảnh: filter của Directus 11.17.4 và Backoffice có cặp _contains, _ncontains, _icontains và
các cặp _istarts_with, _nistarts_with, _iends_with, _niends_with, nhưng không có bằng, khác và không chứa ở dạng không
phân biệt hoa thường; người dùng muốn lọc email, mã, tên mà không cần gõ đúng hoa thường. [...] Directus 12 (PR 28350) đã
mở ba toán tử này; Backoffice làm hành vi tương đương, viết lại, không chép code. [...] Mục tiêu: 1. /items (GET, SEARCH),
export theo filter, aggregate và filter lồng qua quan hệ [...]. 2. Kiểu field có ba toán tử [...]. 3. Giá trị null [...],
giá trị không phải chuỗi [...] không được trả 500. 4. GraphQL [...]. 5. Trang Content [...]. 6. Permission [...] từ chối
khi lưu. 7. Validation [...] không nhận ba toán tử ở bản đầu. 8. Schema và dữ liệu không đổi; chạy song song với
Directus. [...] Khác biệt với Directus ghi từ D-250 [...]. Ngoài phạm vi: toán tử không phân biệt dấu tiếng Việt; _iin,
_nicontains cho mảng; index tự tạo cho LOWER(col); đổi collation của DB; sửa kiểu lỗi của _icontains trong validation; ba
toán tử trong filter json path của 023 và $FIELD của 028 (clarify xác nhận)." (bản đầy đủ: khối `/speckit.specify` trong
`docs/speckit/044-insensitive-filter-operators.md`)

Câu "không chép code" trong Input đã được thay bằng FR-027 (chủ dự án 2026-12-30).

**Điều kiện trước `/speckit.plan`** (Governance):

- [Inference] Không sửa constitution (3.6.1): Nguyên tắc III cho phép khác biệt API khi đã ghi theo Nguyên tắc X. Không
  thêm bảng, cột, migration (Nguyên tắc II), biến môi trường (Nguyên tắc VIII) hay dependency. `/speckit.plan` kiểm lại ở
  Constitution Check.
- Chủ dự án chọn làm feature này ngày 2026-12-29 và chốt bảy câu ở `/speckit.clarify` (mục "Clarifications"). Bốn câu
  trả lời khác tài liệu 044: validation và condition (câu 3), nơi hiện trên giao diện (câu 4), chữ `true`, `false` (câu
  6), đường dẫn json (câu 7). `/speckit.plan` theo spec này, không theo cột đề xuất của tài liệu 044.
- D-250..D-250.5: chủ dự án kiêm tech lead duyệt ngày 2026-12-30, sau `/speckit.plan` và `/speckit.checklist`.
- Nhãn, câu lỗi của form, vị trí của ba mục và gạch đầu dòng thêm vào recipe Q-7: chủ dự án kiêm chủ thiết kế duyệt ngày
  2026-12-30 (contracts/web.md §5).
- Câu dựa trên đọc code mà chưa chạy thử có nhãn [Inference] hoặc [Unverified]. Câu ghi "đo" kèm ngày đã
  chạy thử.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lọc item không cần gõ đúng hoa thường qua API (Priority: P1) 🎯 MVP

Một client (app khác, script, SDK) cần tìm khách hàng theo email. Email trong dữ liệu được nhập lúc hoa lúc thường
(`An.Nguyen@Example.com`, `an.nguyen@example.com`). Client gửi điều kiện "email bằng `AN.NGUYEN@example.com`, không phân
biệt hoa thường" và nhận mọi item khớp. Client cũng lọc được phần còn lại ("khác", "không chứa") theo cùng cách.

**Why this priority**: API là nền của mọi chỗ dùng. Giao diện (US2) và GraphQL (US4) chỉ gửi cùng điều kiện đó.

**Independent Test**: Tạo collection mẫu có field `string`, `text`, `csv` với các giá trị chỉ khác nhau ở hoa thường, có
giá trị chữ có dấu tiếng Việt, giá trị rỗng và null. Gửi từng toán tử tới `/items` trên Postgres, SQLite, MySQL và so tập
item trả về với tập đúng.

**Acceptance Scenarios**:

1. **Given** ba item có `code` là `ABC`, `abc`, `Abd`, **When** lọc `code` `_ieq` `aBc`, **Then** nhận đúng hai item `ABC`
   và `abc`; số đếm trong `meta.filter_count` là 2.
2. **Given** cùng dữ liệu, **When** lọc `code` `_nieq` `aBc`, **Then** chỉ nhận item `Abd`.
3. **Given** item có `name` là `Công ty ALPHA`, `công ty alpha miền Nam`, `Beta`, **When** lọc `name` `_nicontains`
   `Alpha`, **Then** chỉ nhận item `Beta`.
4. **Given** item có `name` là `Đà Nẵng`, **When** lọc `name` `_ieq` `Đà Nẵng` (đúng từng ký tự), **Then** item đó có
   trong kết quả ở mọi vendor; `_nieq` và `_nicontains` với cùng giá trị không trả item đó (FR-003).
5. **Given** một item có `code` null, **When** lọc `code` `_nieq` `abc` hoặc `_nicontains` `abc`, **Then** item đó không
   có trong kết quả, như `_neq` và `_ncontains` hiện nay.
6. **Given** một collection có quan hệ tới khách hàng, **When** lọc theo email của khách hàng bằng ba toán tử (lồng qua
   quan hệ, trong `_and`, `_or`, `_some`, `_none`), **Then** kết quả đúng như khi lọc trực tiếp trên khách hàng.
7. **Given** cùng bộ lọc, **When** gọi `SEARCH`, `?export=csv`, `/utils/export/<collection>` hoặc aggregate, **Then** kết
   quả chỉ tính các item khớp.
8. **Given** request không dùng ba toán tử, **When** gọi bất kỳ endpoint nào, **Then** câu trả lời giống Directus 11.17.4
   như trước feature này.

---

### User Story 2 - Người dùng chọn ba toán tử trong bộ lọc của trang Content và các bộ lọc khác (Priority: P1)

Trên `/content/<collection>`, người dùng mở bộ lọc, chọn field `Email`, mở danh sách toán tử và thấy ba mục mới: bằng,
khác, không chứa, đều không phân biệt hoa thường. Người dùng chọn một mục, gõ giá trị vào ô chữ, danh sách chỉ còn item
khớp. Người dùng lưu bookmark và mở lại sau vẫn đúng.

**Why this priority**: Đây là chỗ người dùng cuối gặp vấn đề: hiện phải gõ đúng hoa thường hoặc dùng "chứa" rồi lọc mắt.

**Independent Test**: Trên collection mẫu, làm luồng trên bằng chuột và bằng bàn phím ở ba cấu hình E2E; lưu bookmark, tải
lại trang, mở bookmark. Ở cấu hình proxy tới Directus, ghi lại kết quả Directus trả.

**Acceptance Scenarios**:

1. **Given** một dòng lọc trên field chuỗi, **When** người dùng mở danh sách toán tử, **Then** danh sách có ba mục mới với
   nhãn đọc được ở en-US và vi-VN; các mục cũ giữ nhãn và thứ tự với nhau như trước.
2. **Given** người dùng chọn một trong ba mục, **When** ô giá trị hiện ra, **Then** đó là ô nhập chữ như của "Contains
   (insensitive)", kể cả khi field có danh sách lựa chọn.
3. **Given** dòng lọc đã có giá trị, **When** người dùng xem danh sách, **Then** các item hiện ra đúng như API trả ở US1.
4. **Given** dòng lọc đã thêm, **When** lưu bookmark rồi mở lại, **Then** field, toán tử và giá trị còn nguyên và danh sách
   lọc đúng.
5. **Given** một dòng lọc trên field số, ngày, boolean, uuid, json hoặc hash, **When** người dùng mở danh sách toán tử,
   **Then** không có ba mục mới; dòng lọc theo đường dẫn json kiểu chữ thì có.
6. **Given** một chỗ khác có bộ lọc (drawer chọn item, Export, form preset, trang Users, Files, Activity, panel
   Insights, tùy chọn của interface quan hệ), **When** người dùng mở danh sách toán tử của field chuỗi, **Then** cũng có
   ba mục mới và bộ lọc đó cho kết quả đúng (FR-019).
7. **Given** cấu hình E2E proxy tới Directus, **When** áp dòng lọc có một trong ba toán tử, **Then** trang hiện kết quả lỗi
   mà Directus trả (400 `INVALID_QUERY`, đo 2026-12-30) và người dùng vẫn sửa hoặc xóa được dòng lọc.

---

### User Story 3 - Những chỗ không nhận ba toán tử thì báo rõ (Priority: P1)

Người dùng lọc sai kiểu field thì nhận câu lỗi rõ. Quản trị viên không vô tình lưu một rule lọc item làm hỏng Directus đang
chạy trên cùng dữ liệu.

**Why this priority**: Permission nằm ở bảng dùng chung với Directus 11.17.4. Một rule lọc item có `_ieq` ở đó làm Directus
trả lỗi cho người dùng khác.

**Independent Test**: Gửi ba toán tử tới từng kiểu field; lưu permission có rule lọc item chứa ba toán tử qua REST và
GraphQL; mở danh sách toán tử ở tab rule lọc item của permission.

**Acceptance Scenarios**:

1. **Given** field kiểu số, ngày, boolean, uuid, json, geometry hoặc hash, **When** lọc bằng một trong ba toán tử,
   **Then** nhận 400 `INVALID_QUERY` với cùng câu lỗi như hiện nay ("... field type does not contain the ... filter
   operator").
2. **Given** field chuỗi có giá trị được che (`conceal`), **When** lọc bằng một trong ba toán tử, **Then** nhận 400: field
   đó vẫn chỉ nhận các toán tử của kiểu hash, nên không dò được giá trị.
3. **Given** quản trị viên tạo hoặc sửa permission có rule lọc item chứa một trong ba toán tử (trực tiếp, trong `_and`,
   `_or`, hay lồng qua quan hệ), **When** lưu, **Then** nhận 400 `INVALID_PAYLOAD` với câu lỗi nêu tên toán tử;
   permission không đổi (FR-017).
4. **Given** tab rule lọc item của quyền đọc, tạo, sửa, xóa, **When** người dùng mở danh sách toán tử, **Then** danh sách
   giống trước feature này.
5. **Given** người dùng không có quyền đọc field `email`, **When** lọc `email` bằng một trong ba toán tử, **Then** nhận
   cùng lỗi như khi lọc `email` bằng `_eq`.
6. **Given** rule lọc item của một permission đã có ba toán tử (do app khác lưu), **When** quản trị viên mở tab rule đó,
   **Then** dòng hiện nhãn của toán tử (không hiện tên khóa thô) và không tự đổi; lưu lại rule đó thì nhận lỗi của FR-017.

---

### User Story 4 - Dùng ba toán tử trong GraphQL (Priority: P2)

Một client GraphQL lọc theo email bằng ba toán tử và nhận cùng tập item như REST, ở cả collection người dùng và collection
hệ thống (ví dụ tìm user theo email).

**Why this priority**: Client GraphQL cần cùng khả năng, nhưng REST và trang Content dùng được khi chưa có phần này.

**Independent Test**: Cùng dữ liệu của US1, gửi query GraphQL cho từng toán tử và so tập item với REST; so introspection và
SDL với Directus.

**Acceptance Scenarios**:

1. **Given** field chuỗi, **When** gửi query với `_ieq`, `_nieq` hoặc `_nicontains`, **Then** tập item bằng REST với cùng
   điều kiện.
2. **Given** khóa chính kiểu chuỗi, **When** lọc khóa chính bằng ba toán tử, **Then** tập item bằng REST.
3. **Given** khóa chính kiểu uuid, **When** lọc bằng ba toán tử, **Then** lỗi `INVALID_QUERY` như REST, vì kiểu đó không có
   ba toán tử. Khóa chính kiểu số: lỗi `GRAPHQL_VALIDATION`, như Directus, vì kiểu input của số không có ba field.
4. **Given** introspection và SDL của `/graphql` và `/graphql/system`, **When** so với Directus, **Then** ngoài ba field
   mới trong hai kiểu input lọc, phần còn lại giống hệt.
5. **Given** biến GraphQL của điều kiện không được truyền, **When** gửi query, **Then** lỗi `INVALID_QUERY`, như các toán tử
   một giá trị khác ở cả hai app (đo 2026-12-30).

---

### User Story 5 - Dùng ba toán tử trong validation và condition (Priority: P2)

Quản trị viên đặt luật cho field ở Data Model mà không phải lo hoa thường: mã phải bằng `VN` dù gõ `vn`, tên không được chứa
`test` dù gõ `TEST`, hoặc ẩn một field khi trạng thái bằng `draft` dù dữ liệu ghi `Draft`. Quản trị viên cũng dùng được ba
toán tử trong validation của permission và trong rule của quyền import, export.

**Why this priority**: Chủ dự án chọn làm cùng feature (clarify 2026-12-30). Lọc item (US1, US2) dùng được khi chưa có phần
này.

**Independent Test**: Tạo field có validation và condition dùng từng toán tử; ghi item đúng luật và sai luật qua form và qua
API; so bộ kiểm ở web với bộ kiểm ở API trên cùng một bảng ca.

**Acceptance Scenarios**:

1. **Given** field `code` có validation `_ieq` `vn`, **When** người dùng lưu item có `code` là `VN`, **Then** item được
   lưu; **When** `code` là `US`, **Then** API trả 400 `FAILED_VALIDATION` với loại lỗi `ieq`, và trang item hiện tên
   field cùng câu lỗi ở thông báo đầu form; trong drawer và layout Spreadsheet, lỗi hiện tại field trước khi gửi
   (FR-018a). 2. **Given** field `name` có validation `_nicontains` `test`, **When** lưu item có `name` là `Bản TEST`,
   **Then** bị từ chối với loại lỗi `nicontains`; `name` là `Bản chính` thì lưu được. 3. **Given** một condition ẩn
   field khi `status` `_ieq` `draft`, **When** item có `status` là `Draft`, **Then** field bị ẩn; **When** `status` là
   `published`, **Then** field hiện. 4. **Given** validation của permission có ba toán tử, **When** quản trị viên lưu
   permission, **Then** lưu được; người dùng của policy đó ghi giá trị trái luật thì bị từ chối như ở kịch bản 1. 5.
   **Given** quyền import có rule `region` `_ieq` `north`, **When** người dùng import file có một dòng `region` là
   `South`, **Then** cả file bị từ chối như với `_eq`; file chỉ có `North` và `NORTH` thì import được. Quyền export có
   cùng rule chỉ xuất các dòng khớp. 6. **Given** danh sách toán tử ở form validation, form condition, tab validation
   của permission và tab rule của quyền import, export, **When** người dùng mở, **Then** có ba mục mới ở field chuỗi,
   cùng nhãn với US2.

---

### Edge Cases

- **Giá trị null**: `_ieq` null khớp item có giá trị null; `_nieq` null khớp item có giá trị khác null, như `_eq`, `_neq`.
  Trên URL và trong JSON, chữ `null` và `NULL` được hiểu là null ở mọi toán tử (đo 2026-12-29), nên áp cùng quy tắc.
  `_nicontains` null hiểu là "không chứa chữ `null`", như `_ncontains` null hiện nay nhưng bỏ qua hoa thường.
- **Giá trị không phải chuỗi** (số, boolean, thời điểm từ `$NOW`): đổi về chữ rồi so như chuỗi (FR-006). Không trường
  hợp nào trả 500, trừ field `text` và `csv` trên Oracle, nơi mọi phép so bằng với giá trị khác null đều lỗi.
- **Chữ `true`, `false` gõ như văn bản**: API đổi chuỗi `"true"`, `"false"` trong filter thành boolean trước khi so (đo
  2026-12-29, cả Backoffice và Directus). Ba toán tử đổi ngược về chữ, nên `code` `_ieq` `true` khớp `true`, `True`,
  `TRUE` ở mọi vendor. `code` `_eq` `true` giữ như hiện nay: trên SQLite nó khớp item có giá trị `1` (đo 2026-12-29).
- **Chuỗi rỗng**: 400 với câu lỗi hiện nay (dùng `_empty`, `_nempty`), như `_eq`.
- **Danh sách hay object làm giá trị**: 400 `INVALID_QUERY` như `_eq`.
- **Không gửi giá trị** (`?filter[code][_ieq]`): cùng câu trả lời như `_eq` ở cùng dạng.
- **Ký tự `%`, `_` và `\` trong giá trị**: `_ieq`, `_nieq` coi là ký tự thường. `_nicontains` hiểu chúng như
  `_icontains` và `_ncontains` hiện nay: `%`, `_` là ký tự đại diện; `\` là ký tự thoát trên Postgres và MySQL (đo
  2026-12-30), nên giá trị có `\` có thể không khớp chính nó. Feature này không đổi quy tắc đó.
- **Chữ có dấu tiếng Việt trên SQLite**: SQLite chỉ đổi hoa thường cho chữ ASCII (đo 2026-12-29, SQLite 3.44.2). Nếu đổi
  giá trị gửi lên theo quy tắc khác với giá trị trong DB thì `_ieq` `Đà Nẵng` không khớp chính item `Đà Nẵng` (đo cùng
  ngày với cách viết có sẵn trong code). FR-003 cấm kết quả đó. `Đà Nẵng` và `ĐÀ NẴNG` vẫn là hai giá trị khác nhau trên
  SQLite: giới hạn của vendor, ghi ở trang hướng dẫn.
- **`_icontains` giữ như Directus** (FR-014), nên trên SQLite với chữ hoa ngoài ASCII, một item có thể không nằm trong kết
  quả của cả `_icontains` lẫn `_nicontains`. Ở vendor đổi được hoa thường của ký tự đó, hai kết quả bù nhau trên các item
  khác null.
- **Collation của cột**: nếu cột đã không phân biệt hoa thường (mặc định của MySQL, MSSQL), `_eq` đã cho kết quả của
  `_ieq`; ba toán tử vẫn đúng. Cột không phân biệt dấu thì ba toán tử cũng không phân biệt dấu: trên MySQL 8.4 với
  collation mặc định (`utf8mb4_0900_ai_ci`), `_ieq` `Đà Nẵng` khớp cả `Da Nang`; với `utf8mb4_unicode_ci` thì không, vì
  collation đó phân biệt `Đ` với `D` (đo 2026-12-30).
- **Field `binary`** (đo 2026-12-30): trên Postgres cột nhị phân không được đọc thành kiểu `binary` nên không có
  `_icontains` lẫn ba toán tử mới, request nhận 400. Trên MySQL phép đổi hoa thường không có tác dụng với cột nhị phân:
  so sánh vẫn phân biệt hoa thường, và giá trị có chữ hoa không khớp chính nó. Trên SQLite thì như cột chuỗi.
- **Field `text` và `csv` trên Oracle**: hai kiểu này nằm ở cột chữ dài (CLOB), nơi DB từ chối phép so bằng, nên `_ieq` và
  `_nieq` với giá trị khác null trả 500, như `_eq` hiện nay ở cả hai app (`text` đo ở 028; `csv` đo 2026-12-30).
  `_nicontains` chạy đúng. Ba toán tử không sửa giới hạn này.
- **Field `uuid` tạo không có special `uuid`** (qua API): trên MySQL và SQLite cả hai app đọc cột đó thành kiểu `string`, nên
  nó có `_icontains` như hiện nay và có ba toán tử mới. Có special `uuid` thì là kiểu `uuid` và trả 400 (đo 2026-12-30).
- **Field kiểu hàm** (`year(...)`, `count(...)`): kết quả là số, nên 400 như kiểu số.
- **Field quan hệ**: lọc thẳng trên field nhiều-một theo kiểu của cột khóa: khóa chuỗi thì nhận, khóa số thì 400 (đo
  2026-12-30). [Inference] Lọc thẳng trên field một-nhiều theo kiểu khóa chính của collection liên quan, như mọi toán tử
  hiện nay. Cột có kiểu mà app không nhận ra thì 400.
- **Filter theo đường dẫn json** (023) kiểu chữ: nhận ba toán tử (FR-010). Với `[*]`, `_nieq` nghĩa là "có một phần tử khác
  giá trị", không phải "mọi phần tử đều khác", như `_neq` của 023.
- **`$FIELD(b)`** (028) với ba toán tử: là chuỗi thường, như ở mọi toán tử ngoài sáu toán tử so sánh của 028.
- **Rule được kiểm ngoài DB**: validation của field và permission, condition của field, điều kiện dòng của quyền import,
  bước Condition của flow và bộ lọc email khi đăng ký dùng chung một bộ kiểm. Bộ kiểm đó hiện bỏ qua toán tử lạ nên mọi
  giá trị đều qua, ở cả hai app (đo 2026-12-29). Sau feature này Backoffice kiểm đúng ba toán tử ở mọi chỗ đó (FR-018,
  FR-018b); Directus vẫn bỏ qua (D-250.5).
- **Cùng rule, hai app khác kết quả**: giá trị trái validation có ba toán tử bị Backoffice từ chối nhưng ghi được qua
  Directus. Condition có ba toán tử luôn được áp dụng ở Directus app (ví dụ field luôn bị ẩn; đo 2026-12-30), vì
  không có lỗi nghĩa là condition khớp. Bộ lọc email khi đăng ký có ba toán tử cho mọi email qua ở Directus (đo 2026-12-30).
  Trang tài liệu triển khai song song (`deploy/README.md`) nêu ba điều này.
- **Hoa thường của chữ ngoài ASCII khi kiểm ngoài DB**: đổi được với mọi ký tự, không theo vendor. Trên SQLite, `ĐÀ NẴNG` có
  thể qua validation `_ieq` `Đà Nẵng` mà filter `_ieq` cùng giá trị không trả item đó.
- **Bộ lọc trong DB và rule kiểm ngoài DB khác nhau ở bốn chỗ**, cùng một điều kiện: (a) item null không khớp `_nieq`,
  `_nicontains` khi lọc, nhưng qua được khi kiểm rule, như `_neq`; (b) field `csv` được lọc như một chuỗi, còn khi kiểm
  rule là một danh sách; (c) chữ có dấu theo quy tắc của DB khi lọc, theo mọi ký tự khi kiểm rule; (d) với
  `_nicontains`, `%`, `_` và `\` có nghĩa riêng khi lọc, còn khi kiểm rule thì so nguyên văn, như `_icontains` hiện nay.
- **Permission có rule lọc item chứa ba toán tử do Directus lưu** (Directus không chặn): ở Backoffice rule chạy như bộ
  lọc; ở Directus request đọc của policy đó trả 400 (đo 2026-12-30). Như D-185 và D-204.
- **Environment Sync** (032): lượt đồng bộ mang một permission có rule lọc item chứa ba toán tử (do Directus lưu ở môi
  trường nguồn) dừng với lỗi của FR-017 và không ghi gì, như với D-185, D-204.
- **Flow theo lịch**: mỗi lượt chỉ một trong hai app chạy. [Inference] Flow có bước đọc item dùng ba toán tử sẽ lỗi khi
  Directus là app nhận lượt đó. `deploy/README.md` nêu giới hạn này (trang hướng dẫn không nhắc Directus).
- **Response cache dùng chung**: [Inference] cùng người dùng gửi cùng request tới Directus sau khi Backoffice đã trả lời có
  thể nhận câu trả lời của Backoffice thay vì lỗi, tới khi cache hết hạn. Câu trả lời đó tính theo quyền của chính người
  dùng đó.
- **Panel, interface, preset có ba toán tử mở ở Directus app**: [Inference] nhận lỗi của D-250; riêng panel Insights đọc
  dữ liệu qua GraphQL nên nhận 400 `GRAPHQL_VALIDATION` của D-250.3 (D-250.1). Người dùng Directus app phải đổi toán tử
  mới dùng lại được.
- **Bookmark cũ**: không đổi, không chuyển đổi.
- **API từ chối bộ lọc ở chỗ khác ngoài trang Content** (trang Users, Files, Activity, drawer, panel): màn hình hiện lỗi
  như khi API từ chối bộ lọc hiện nay; người dùng vẫn sửa hoặc xóa được dòng lọc.
- **Hạ về bản Backoffice cũ, hoặc hai bản chạy cùng lúc khi nâng cấp**: [Inference] bản cũ trả 400 với bộ lọc có ba toán
  tử và bỏ qua ba toán tử trong validation, condition, quyền import, như Directus. Không mất dữ liệu; nâng cấp lại thì
  mọi thứ đã lưu dùng được tiếp.
- **Collection lớn**: ba toán tử không dùng được index thường của cột nên quét cả bảng, trừ `_ieq` trên cột có index tìm
  kiếm của 030 ở Postgres 14 trở lên (FR-024).

## Requirements *(mandatory)*

### Functional Requirements

**Ý nghĩa của ba toán tử**

- **FR-001**: API PHẢI nhận ba toán tử `_ieq`, `_nieq`, `_nicontains` trong filter, cùng chỗ và cùng cách viết với các toán
  tử hiện có (tham số URL và JSON).
- **FR-002**: `_ieq` khớp khi giá trị trong DB và giá trị gửi lên bằng nhau sau khi bỏ qua hoa thường của cả hai.
  `_nieq` khớp mọi item khác null còn lại. `_nicontains` khớp item khác null không chứa giá trị gửi lên, bỏ qua hoa
  thường của cả hai. Hoa thường và dấu theo quy tắc của DB: SQLite chỉ đổi hoa thường cho chữ ASCII; cột có collation bỏ
  qua dấu (mặc định của MySQL) thì ba toán tử cũng bỏ qua dấu (Edge Cases).
- **FR-003**: Trên mọi vendor, một item có giá trị giống hệt giá trị gửi lên PHẢI khớp `_ieq`, và PHẢI KHÔNG khớp
  `_nieq` hay `_nicontains`, kể cả khi giá trị có ký tự ngoài ASCII. Ba ngoại lệ, chi tiết ở Edge Cases: `_nicontains`
  với `\`; cột `binary` trên MySQL; field `text` và `csv` trên Oracle, nơi DB từ chối phép so bằng, như `_eq`.
- **FR-004**: Item có giá trị null KHÔNG khớp `_nieq` và `_nicontains` với giá trị khác null, như `_neq` và `_ncontains`.
- **FR-005**: `_ieq` null PHẢI cho cùng tập item như `_eq` null; `_nieq` null như `_neq` null. `_nicontains` null PHẢI
  trả các item khác null không chứa chữ `null`, bỏ qua hoa thường.
- **FR-006**: Số và boolean gửi lên PHẢI được đổi về chữ (`5` thành `5`, `true` thành `true`; số viết `1.0` trong JSON
  là số 1 nên thành `1`) rồi so theo FR-002, cho cùng kết quả ở mọi vendor; thời điểm từ `$NOW` đổi về chuỗi ISO 8601
  (clarify 2026-12-30 câu 6). Giá trị null, số, boolean hay thời điểm KHÔNG được làm ba toán tử trả 500 ở chỗ mà một
  chuỗi thường không trả 500.
- **FR-007**: Giá trị gửi lên PHẢI được truyền tách khỏi câu lệnh, không ghép vào câu lệnh: dấu nháy, `;`, `--` trong giá
  trị không đổi được câu lệnh.
- **FR-008**: Chuỗi rỗng, danh sách và object làm giá trị PHẢI bị từ chối với cùng mã và cùng câu lỗi như `_eq` (câu lỗi
  mang tên toán tử đã gửi).

**Kiểu field và chỗ dùng**

- **FR-009**: Ba toán tử có ở các kiểu field đang có `_icontains`: `string`, `text`, `csv`, `binary` (clarify 2026-12-29
  câu 1). Mọi kiểu khác PHẢI trả 400 `INVALID_QUERY` với cùng câu lỗi như hiện nay. Field chuỗi có special `conceal` vẫn
  chỉ nhận các toán tử của kiểu hash.
- **FR-010**: Filter theo đường dẫn json của 023 có kiểu chữ PHẢI nhận ba toán tử, ở các vendor mà 023 hỗ trợ (Postgres,
  SQLite); với `[*]`, item khớp khi có ít nhất một phần tử thỏa toán tử, như mọi toán tử khác của 023. Đường dẫn kiểu số và
  boolean trả 400 (clarify 2026-12-30 câu 7). `$FIELD(...)` của 028 trong ba toán tử là chuỗi thường.
- **FR-011**: Ba toán tử PHẢI chạy ở mọi chỗ dùng chung bộ lọc của items: `GET` và `SEARCH /items`, export (`?export=`,
  `/utils/export`), `meta.filter_count`, aggregate, filter lồng qua quan hệ, trong `_and`, `_or`, `_some`, `_none`, và
  filter của `deep`. Cùng bộ lọc đó chạy ở endpoint của collection hệ thống (`/users`, `/files`...) và ở bước đọc item
  của flow; spec không chặn các chỗ này, bộ đối chiếu chỉ đo `/items`.
- **FR-012**: Quyền đọc field, điều kiện dòng của permission và các công tắc của 024, 025 PHẢI áp dụng cho ba toán tử như
  cho `_eq`: cùng mã lỗi, cùng câu lỗi, không lộ giá trị.
- **FR-013**: Schema và dữ liệu không đổi: không bảng, cột, index, migration, biến môi trường hay dependency mới.
- **FR-014**: Request không dùng ba toán tử PHẢI nhận câu trả lời như trước feature này, gồm các toán tử có sẵn, toán tử
  lạ khác và toán tử không hợp kiểu. Riêng cách `_icontains` so chữ ngoài ASCII không đổi. Ngoại lệ duy nhất là phần gợi
  ý tên ("Did you mean") trong câu lỗi GraphQL của một toán tử gõ sai (D-250.3).

**GraphQL**

- **FR-015**: `/graphql` và `/graphql/system` PHẢI có ba field `_ieq`, `_nieq`, `_nicontains` trong kiểu input lọc của field
  chuỗi và của field id (clarify 2026-12-30 câu 5), cho cùng tập item với REST. Khóa uuid trả lỗi `INVALID_QUERY`
  như REST. Khóa số dùng kiểu input của số, không có ba field, nên trả `GRAPHQL_VALIDATION` như Directus (đo và chủ dự án
  chọn 2026-12-30).
- **FR-016**: Ngoài ba field mới trong hai kiểu input đó, introspection và SDL PHẢI giống Directus. Phần gợi ý tên trong
  câu lỗi GraphQL theo ngoại lệ của FR-014.

**Permission, validation, condition**

- **FR-017**: API PHẢI từ chối với 400 `INVALID_PAYLOAD` khi tạo hoặc sửa permission ở `/permissions` (REST, GraphQL) có
  điều kiện dòng (rule lọc item) chứa một trong ba toán tử, ở mọi độ sâu; câu lỗi nêu tên toán tử; permission không đổi
  (clarify 2026-12-29 câu 2). Validation của permission, và điều kiện dòng cùng validation của quyền import, export ở
  `/backoffice/permissions`, PHẢI được nhận (clarify 2026-12-30 câu 3). Chỉ xét điều kiện dòng có trong body: sửa phần
  khác (field, preset, validation) của một permission đã có sẵn ba toán tử thì được nhận.
- **FR-018**: Validation của field, validation của permission, condition của field và điều kiện dòng của quyền import
  PHẢI kiểm ba toán tử với ý nghĩa của FR-002 (clarify 2026-12-30 câu 3). Giá trị null và không phải chuỗi trong rule
  theo FR-005, FR-006. Item có giá trị null không qua `_ieq`, qua `_nieq` và `_nicontains`. Danh sách không qua `_ieq`,
  qua `_nieq`, và qua `_nicontains` khi không phần tử nào chứa giá trị của rule. Field không có trong payload thì không
  kiểm, như các toán tử khác (sửa khi plan 2026-12-30, research R7: `_ncontains` với item null trả 500 ở Directus nên
  không làm mẫu được).
- **FR-018a**: Ghi item trái validation có ba toán tử PHẢI trả 400 `FAILED_VALIDATION` với loại lỗi là tên toán tử
  (`ieq`, `nieq`, `nicontains`) và giá trị của rule. Web PHẢI hiện câu lỗi en-US và vi-VN, kể cả khi luật nằm trong nhóm
  "và", "hoặc", ở đúng chỗ và đúng lúc như validation tùy chỉnh hiện nay: trang item hiện ở thông báo đầu form sau khi
  API từ chối; drawer item và layout Spreadsheet kiểm trước khi gửi và báo tại field; interface bản dịch cũng kiểm trước
  khi gửi. Cùng rule và cùng giá trị khác null, bộ kiểm ở web và ở API PHẢI cho cùng kết quả (một bảng ca dùng chung cho
  hai phía). Với giá trị null, bộ kiểm ở web bỏ qua, như với mọi toán tử hiện nay; API vẫn kiểm.
- **FR-018b**: Vì dùng chung bộ kiểm, bước Condition của flow và bộ lọc email khi đăng ký ở API Backoffice cũng PHẢI
  kiểm đúng ba toán tử thay vì bỏ qua. Rule không có ba toán tử không đổi kết quả ở bất kỳ chỗ nào. Đăng ký với email
  trái bộ lọc PHẢI nhận 403 như với các toán tử khác.
- **FR-018c**: Form validation của field, form condition của field, tab validation của permission và tab rule của quyền
  import, export PHẢI có ba mục mới trong danh sách toán tử của field chuỗi.

**Giao diện**

- **FR-019**: Mọi bộ lọc của app web PHẢI có thêm ba mục trong danh sách toán tử của field thuộc các kiểu ở FR-009: trang
  Content, drawer chọn item, Export, form preset, các trang Files, Users, Activity, panel Insights, tùy chọn của interface
  quan hệ, bộ lọc email khi đăng ký, và các form ở FR-018c (clarify 2026-12-30 câu 4). Dòng lọc theo đường dẫn json
  kiểu chữ cũng có ba mục (FR-010).
- **FR-020**: Chỉ tab rule lọc item của quyền đọc, tạo, sửa, xóa KHÔNG có ba mục, vì API từ chối khi lưu (FR-017).
- **FR-021**: Một dòng lọc đã có một trong ba toán tử PHẢI hiện đúng nhãn và không tự đổi khi mở, ở mọi chỗ dùng bộ lọc, kể
  cả tab ở FR-020.
- **FR-022**: Ô giá trị của ba toán tử PHẢI là ô nhập chữ, cùng loại với ô của `_icontains`. Ba mục có nhãn en-US và
  vi-VN, chọn được bằng bàn phím và đọc được bằng trình đọc màn hình như các mục cũ. Nhãn, câu lỗi và vị trí theo
  contracts/web.md §5: mỗi mục đứng ngay sau mục cùng nghĩa (chủ thiết kế 2026-12-30).
- **FR-023**: Bookmark và preset PHẢI lưu và mở lại được dòng lọc có ba toán tử, không đổi dạng dữ liệu của preset. Bộ
  lọc của panel Insights và của tùy chọn interface, validation, condition, và rule của quyền import, export cũng PHẢI
  lưu và mở lại đúng field, toán tử và giá trị.

**Giới hạn, tài liệu, kiểm thử**

- **FR-024**: Trang hướng dẫn trong app PHẢI có, ở tiếng Việt và tiếng Anh: ý nghĩa ba toán tử kèm ví dụ; các kiểu field
  có ba toán tử; chữ `null` gõ vào ô giá trị được hiểu là không có giá trị; ba giới hạn: (a) ba toán tử không dùng được
  index thường của cột nên chậm trên collection lớn, index tìm kiếm của 030 (chỉ có ở Postgres) giúp `_ieq` từ Postgres
  14 trở lên, không giúp ở Postgres 13, và không giúp `_nieq`, `_nicontains` ở bản nào (đo 2026-12-30 trên Postgres 13
  đến 16; trên 10 triệu dòng, `_ieq` mất khoảng 3 giây khi không có index đó và 0,23 giây khi có); (b) quy tắc hoa
  thường của chữ có dấu theo từng loại DB, và việc DB có collation bỏ qua dấu coi `Da Nang` bằng `Đà Nẵng`, theo số đo;
  (c) không dùng được ba toán tử trong rule lọc item của permission, và dùng được ở validation, condition, quyền import,
  export. Chữ "Directus" không xuất hiện ở trang hướng dẫn (quy tắc của 033). `deploy/README.md` nêu ảnh hưởng tới
  Directus chạy song song (D-250.1, D-250.5, và flow theo lịch).
- **FR-025**: Đo và ghi vào research, rồi sửa spec theo số đo. Lượt 1 PHẢI đo: câu trả lời của Directus 11.17.4 với ba
  toán tử ở REST, `SEARCH`, GraphQL, lưu bookmark, validation, bước Condition của flow và rule lọc item của permission
  trên Postgres, SQLite, MySQL; kết quả với chữ có dấu tiếng Việt và với cột `binary` ở từng vendor đó; thời gian của cả
  ba toán tử trên bảng 10 triệu dòng, có và không có index tìm kiếm của 030. Lượt 2 đo trên app Directus: mở bookmark,
  và condition của field, có ba toán tử. Kết quả trái với spec ở lượt nào thì dừng và báo chủ dự án.
- **FR-026**: Test PHẢI có: unit cho danh sách toán tử theo kiểu, cho ba toán tử (null, giá trị không phải chuỗi, ký tự
  đặc biệt, chữ có dấu), cho việc chặn permission và cho bộ kiểm validation ở API và ở web trên cùng bảng ca; đối chiếu
  với Directus trên Postgres, SQLite, MySQL (cùng request gửi hai app) theo mẫu của 028; GraphQL so với REST và so
  introspection, SDL; E2E ở ba cấu hình gồm bàn phím và bookmark, cấu hình proxy tới Directus ghi kết quả của Directus.
  E2E có ít nhất một chỗ ngoài Content (trang Users hoặc panel Insights), một validation và một condition.
- **FR-027**: Được tham khảo và chép code của Directus 12 PR 28350 cho ba toán tử (chủ dự án 2026-12-30), theo mục "Dùng
  code của Directus 12" của `docs/speckit/044-insensitive-filter-operators.md`. Chỗ spec này khác Directus 12 thì theo
  spec.

### Key Entities

- **Điều kiện lọc**: field, toán tử, giá trị. Feature này thêm ba giá trị cho phần toán tử.
- **Validation, condition của field** (`directus_fields`, dùng chung với Directus): rule có thể chứa ba toán tử; dạng dữ
  liệu không đổi.
- **Bookmark, preset** (`directus_presets`, dùng chung với Directus): phần filter chứa điều kiện lọc; dạng dữ liệu không
  đổi.
- **Permission** (`directus_permissions` dùng chung; `backoffice_permissions` của Backoffice): điều kiện dòng ở
  bảng dùng chung không được chứa ba toán tử khi lưu qua Backoffice; validation và quyền import, export thì được.

### Đánh giá hiện trạng và chạy song song với Directus 11.17.4

Đọc code và chạy thử ngày 2026-12-29. Dòng ghi "đo" đã chạy; dòng khác là đọc code.

| # | Điểm kiểm tra | Kết quả | Nguồn |
|---|---------------|---------|-------|
| 1 | Chỗ từ chối ba toán tử | Danh sách toán tử theo kiểu không có ba toán tử, API ném `INVALID_QUERY`; file của Backoffice và của Directus chỉ khác dòng import | `apps/api/src/database/run-ast/lib/apply-query/filter/validate-operator.ts:11`, `libs/utils/src/shared/get-filter-operators-for-type.ts:20` |
| 2 | Câu lệnh của ba toán tử | Đã có trong code port nhưng chưa bao giờ chạy tới; gọi hàm chỉ có ở chuỗi, nên giá trị số, boolean, null sẽ ném lỗi [Inference: 500] | `.../filter/operator.ts:227`, `:231`, `:247` |
| 3 | Đổi hoa thường ở hai phía | Code có sẵn đổi giá trị gửi lên ở API và giá trị trong bảng ở DB. Trên SQLite 3.44.2 (đo): `Đà Nẵng` chỉ khớp item `đà nẵng`, không khớp item `Đà Nẵng`; dạng "khác" lại trả item `Đà Nẵng`. Đổi cả hai phía ở DB thì khớp đúng item `Đà Nẵng` | như dòng 2; script tạm |
| 4 | Chuỗi `true`, `false`, `null` trong filter | Đổi thành boolean và null trước khi so (đo) | `libs/utils/src/shared/parse-filter.ts:34` |
| 5 | Kiểm giá trị (chuỗi rỗng, danh sách) | Ba toán tử đi nhánh mặc định, cùng quy tắc với `_eq` | `apps/api/src/utils/validate-query.ts:102` |
| 6 | Filter theo đường dẫn json kiểu chữ | Dùng danh sách toán tử của `string`, nên thêm ba toán tử vào danh sách là đường dẫn json cũng nhận, ở cả API và web (FR-010) | `apps/api/src/database/helpers/fn/json/parse-function.ts:144`, `apps/web/src/interfaces/_system/system-filter/Nodes.vue:342` |
| 7 | Rule kiểm ngoài DB | Bộ kiểm chung bỏ qua ba toán tử: giá trị `zzz` qua rule `_ieq` `abc` không có lỗi, trong khi `_eq` và `_icontains` báo lỗi (đo, cả bản Backoffice và gói `@directus/utils` 13.4.1) | `libs/utils/src/shared/generate-joi.ts`; nơi dùng: `process-payload.ts:119`, `import-access.ts:50`, `operations/condition/index.ts:21`, `users.service.ts:509`, web `validate-item.ts:46`, `apply-conditions.ts:26` (web dùng gói npm nên cần luật riêng cho FR-018a) |
| 8 | Chặn permission | Một hàm chung cho D-185 và D-204, `/permissions` và `/backoffice/permissions` đều gọi, kiểm cả điều kiện dòng và validation; FR-017 chỉ chặn điều kiện dòng ở `/permissions` nên ba toán tử cần nhánh hẹp hơn | `apps/api/src/services/permissions.service.ts:206` |
| 9 | GraphQL | Hai kiểu input có `_icontains` mà không có ba toán tử | `apps/api/src/services/graphql/schema/read.ts:67`, `:130` |
| 10 | Web | Danh sách toán tử lấy từ gói npm, không phải từ code của repo; nhãn đọc theo tên toán tử, chưa có nhãn cho ba toán tử; ô giá trị chọn theo một danh sách toán tử riêng | `Nodes.vue:360`, `:395`, `SystemFilter.vue:181`, `InputGroup.vue:384` |
| 11 | Nhãn đang có của các toán tử cùng loại | en-US: "Contains (insensitive)", "Starts with (insensitive)"...; vi-VN: "Chứa (không phân biệt hoa thường)" | `apps/web/src/lang/translations/en-US.json:939`, `lang/corrections/vi-VN.ts:44` |
| 12 | Chỗ cần tắt riêng trên web | Một tab dùng cho cả rule lọc item của `/permissions` và rule của quyền import, export; FR-020 chỉ tắt ba mục ở phần đầu | `system-permissions/detail/PermissionsTab.vue:37` |

[Inference] Directus không phải đổi gì: schema, dữ liệu, Redis, file và cấu hình giữ nguyên. Directus chỉ thấy bookmark
và filter lưu ở bảng dùng chung có toán tử mà nó từ chối (D-250.1), và rule validation, condition mà nó bỏ qua
(D-250.5). Từ 026 request của người dùng Backoffice không tới Directus.

## Khác biệt so với Directus *(mandatory)*

Bảng theo dạng `tests/parity/src/spec-differences.ts` đọc (cột `Mã` đứng đầu, cột `Gỡ ở` cuối, như spec 021–043). Mỗi mã có
một mục trong `tests/parity/accepted-differences.ts`, thêm ở lượt 1 cùng commit. Cả sáu mã được chủ dự án kiêm tech lead
duyệt ngày 2026-12-30.

| Mã | Hạng mục | Directus 11.17.4 | App mới | Lý do | Loại (đổi thương hiệu / ngoài phạm vi / khác) | Gỡ ở |
|----|----------|------------------|---------|-------|-----------------------------------------------|-------|
| D-250 | Request có `_ieq`, `_nieq`, `_nicontains` trong filter (REST, `SEARCH`, export, aggregate, mọi endpoint dùng chung bộ lọc) | Từ chối: 400 `INVALID_QUERY`, "string" field type does not contain the "_ieq" filter operator (đo 2026-12-30 trên Postgres, MySQL, SQLite) | Lọc không phân biệt hoa thường ở field chuỗi; kiểu khác vẫn 400 như Directus | Yêu cầu chủ dự án 2026-12-29; hành vi tương đương Directus 12 (PR 28350) | khác (`http`, chỉ cho collection của bài test; duyệt 2026-12-30) | — |
| D-250.1 | Bookmark, preset và filter khác lưu ở bảng dùng chung có ba toán tử (tùy chọn của panel Insights và của interface quan hệ, filter ghi trong flow) | Lưu được; app gửi filter đó và nhận lỗi của D-250 (panel Insights gửi qua GraphQL nên nhận lỗi của D-250.3): bookmark, panel hay danh sách chọn item đó không dùng được ở Directus app. Đo 2026-12-30: lưu bookmark 200; mở bookmark trên app thì request trả 400, trang báo lỗi kèm nút Reset Page Preferences. Panel và danh sách chọn item là [Inference] | Lọc đúng | Preset dùng chung (Nguyên tắc II); cùng tình huống với D-184.1, D-203.1; chủ dự án chấp nhận ngày 2026-12-30 | khác (`doc`, duyệt 2026-12-30) | — |
| D-250.2 | Lưu permission có ba toán tử trong điều kiện dòng (rule lọc item) ở `/permissions` | Lưu được (200); request đọc của user thuộc policy đó trả 400 `INVALID_QUERY` (đo 2026-12-30) | 400 `INVALID_PAYLOAD` khi lưu (REST, GraphQL); validation của permission lưu được ở cả hai app | Như D-185, D-204: tránh một rule làm hỏng mọi request của policy ở Directus | khác (`doc`: mục `http` của D-185 cùng endpoint và mã đã nhận khác biệt này, như D-204; duyệt 2026-12-30) | — |
| D-250.3 | GraphQL: `string_filter_operators` và `id_filter_operators` | Không có ba field: 400 `GRAPHQL_VALIDATION` (đo 2026-12-30) | Thêm `_ieq`, `_nieq`, `_nicontains`; bộ đối chiếu bỏ đúng ba field này khi so introspection và SDL. Gợi ý "Did you mean" khi gõ sai tên toán tử có thể kể tên ba toán tử mới | Cùng khả năng với REST | khác (`doc`, duyệt 2026-12-30) | — |
| D-250.4 | Danh sách toán tử của bộ lọc trên giao diện | Không có ba mục; dòng lọc có ba toán tử hiện tên khóa thô `_ieq` và không có ô giá trị (đo 2026-12-30) | Thêm ba mục ở mọi bộ lọc, trừ tab rule lọc item của quyền đọc, tạo, sửa, xóa | Người dùng lọc email, mã, tên mà không cần gõ đúng hoa thường; chủ dự án chọn mọi chỗ ngày 2026-12-30 | khác (`doc`, duyệt 2026-12-30) | — |
| D-250.5 | Rule có ba toán tử được kiểm ngoài DB: validation của field và của permission, condition của field, bước Condition của flow, bộ lọc email khi đăng ký | Bỏ qua ba toán tử: giá trị trái luật vẫn ghi được, `POST /items` trả 200; bước Condition của flow luôn đi nhánh đúng; đăng ký nhận mọi email; condition của field luôn được áp dụng (đo 2026-12-30) | Kiểm đúng; ghi trái luật trả 400 `FAILED_VALIDATION` với loại lỗi `ieq`, `nieq`, `nicontains`; đăng ký với email trái bộ lọc trả 403, như với các toán tử khác | Chủ dự án chọn 2026-12-30, chấp nhận dữ liệu trái luật vẫn vào được qua Directus | khác (`http`, chỉ cho collection của bài test; duyệt 2026-12-30) | — |

**Cần xác nhận**: không còn câu nào cho chủ dự án (bảy câu chốt ngày 2026-12-29 và 2026-12-30, xem "Clarifications").
D-250..D-250.5 đã duyệt ngày 2026-12-30.

**Câu hỏi cho chủ thiết kế** (Nguyên tắc XII): không còn câu nào. Bốn câu đã trả lời ngày 2026-12-30: nhãn, câu lỗi của
form, vị trí của ba mục, gạch đầu dòng thêm vào recipe Q-7. Nội dung ở [contracts/web.md](./contracts/web.md) §5.

## Clarifications

### Session 2026-12-29 (chủ dự án, `/speckit.clarify`)

- Q: Kiểu field nào có ba toán tử? → A: Nhóm chuỗi đang có `_icontains`: `string`, `text`, `csv`, `binary`; kiểu khác 400 như hiện nay. Kết quả trên cột `binary` của từng vendor đo ở lượt 1 và ghi thành giới hạn (FR-009, FR-025).
- Q: Permission có được dùng ba toán tử trong rule không? → A: Không với rule lọc item ở `/permissions`: API từ chối khi lưu với 400 `INVALID_PAYLOAD`, như D-185, D-204 (FR-017, D-250.2). Validation của permission và quyền import, export: xem câu 3.

### Session 2026-12-30 (chủ dự án, `/speckit.clarify`)

- Q: Validation và condition của field có được dùng ba toán tử không? → A: Có, khác đề xuất. API và web cùng kiểm; chấp nhận Directus bỏ qua rule đó khi ghi (FR-018, FR-018a, FR-018c, D-250.5). Làm rõ cùng câu: validation của permission và rule của quyền import, export cũng được dùng; chỉ còn rule lọc item ở `/permissions` bị từ chối (FR-017).
- Q: Ba mục mới hiện ở bộ lọc nào trên giao diện? → A: Mọi chỗ có bộ lọc, khác đề xuất (Content và drawer chọn item); chấp nhận bộ lọc lưu ở panel, interface, preset lỗi khi mở ở Directus app. Ngoại lệ duy nhất là tab rule lọc item của quyền đọc, tạo, sửa, xóa, vì API từ chối khi lưu (FR-019, FR-020, D-250.1, D-250.4).
- Q: GraphQL có ba toán tử trong cùng feature không? → A: Có, ở kiểu input lọc của field chuỗi và của field id; khóa kiểu uuid hoặc số trả `INVALID_QUERY` như REST (FR-015, D-250.3).
- Q: Chữ `true`, `false` gõ làm giá trị của ba toán tử thì so thế nào? → A: Đổi số và boolean về chữ rồi so không phân biệt hoa thường, khác mặc định của tài liệu 044 (so như `_eq`, `_neq`); chấp nhận khác Directus 12 ở trường hợp này (FR-006).
- Q: Filter theo đường dẫn json kiểu chữ có nhận ba toán tử không? → A: Có, khác phạm vi ban đầu của tài liệu 044; không cần bước chặn riêng, Directus đã trả 403 với mọi filter dạng này (D-184) (FR-010).

### Duyệt 2026-12-30 (chủ dự án kiêm tech lead)

- D-250, D-250.1, D-250.2, D-250.3, D-250.4, D-250.5: duyệt hết.
- Với vai chủ thiết kế: nhãn theo mẫu đang có, câu lỗi có "(case-insensitive)", vị trí cạnh mục cùng nghĩa, gạch đầu dòng
  của Q-7.

### Sửa khi `/speckit.plan` (2026-12-30, số đo ở [research.md](./research.md))

- FR-003, Edge Cases: thêm ngoại lệ cột `binary` trên MySQL.
- FR-018, FR-018a: item null qua `_nicontains`; form và API so ở giá trị khác null.
- FR-024: index tìm kiếm của 030 giúp `_ieq`, không giúp `_nieq`, `_nicontains`.
- Bảng khác biệt: cột Directus của D-250, D-250.1, D-250.2, D-250.3, D-250.5 là số đo trên SQLite; D-250.2 là `doc`.

### Sửa khi `/speckit.checklist` (2026-12-30, chủ dự án: sửa theo đề xuất)

- Mâu thuẫn: FR-014, FR-016 (gợi ý tên của GraphQL); FR-003, FR-006, SC-004 (`text` trên Oracle); FR-025 (lượt đo bookmark,
  condition; đo cả ba toán tử); câu lỗi của form vào câu hỏi cho chủ thiết kế.
- Bổ sung: FR-002, FR-017, FR-018a, FR-024; Edge Cases về field quan hệ, chỗ khác nhau giữa bộ lọc và rule, Environment
  Sync, lỗi ở chỗ khác ngoài Content, hạ phiên bản.

### Sửa khi `/speckit.analyze` (2026-12-30, chủ dự án: sửa hết)

- US5, FR-018a, SC-010: lỗi validation hiện ở đúng chỗ như validation tùy chỉnh hiện nay; trang item không kiểm trước khi
  gửi.
- D-250.5, FR-018b: thêm đăng ký tài khoản (403). D-250.1: panel Insights nhận lỗi của GraphQL.
- Edge Cases, FR-024: giới hạn của flow theo lịch nằm ở `deploy/README.md`.

### Sửa khi đánh giá checklist (2026-12-30, chủ dự án: sửa theo đề xuất)

- SC-005 nêu rõ bộ kiểm được tính; FR-023 thêm mọi bộ lọc và rule lưu được; FR-024 và Edge Cases thêm phiên bản Postgres.
- Edge Cases: chỗ khác nhau thứ tư giữa bộ lọc và rule (`%`, `_`, `\`). D-250.1: nhãn [Inference] cho phần chưa đo.

### Sửa khi làm lượt 1 (2026-12-30, chủ dự án: sửa spec theo số đo)

- US4, FR-015: lọc khóa chính kiểu số qua GraphQL trả `GRAPHQL_VALIDATION`, không phải `INVALID_QUERY`. Câu trả lời của câu 5
  ở trên giữ nguyên chữ lúc hỏi.
- US4 kịch bản 5: biến không truyền trả `INVALID_QUERY` như `_eq`, không phải bỏ qua điều kiện.

### Sửa sau `/speckit.converge` (2026-12-30, chủ dự án: sửa spec, code giữ nguyên)

- FR-003, Edge Cases: ngoại lệ của `text` trên Oracle gồm cả `csv`, vì hai kiểu cùng loại cột (T068, research R3).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng lọc được danh sách theo email không cần gõ đúng hoa thường, từ lúc mở bộ lọc tới lúc thấy kết quả
  trong dưới 30 giây, bằng chuột và bằng bàn phím.
- **SC-002**: 100% kịch bản của US1 và US3 đúng trên ba loại DB được kiểm ở mỗi lần đổi code; các loại DB còn lại được kiểm
  ở lượt chạy bổ sung.
- **SC-003**: Trong bộ dữ liệu mẫu có chữ hoa, chữ thường và chữ có dấu, 100% item được tìm lại bằng chính giá trị của nó
  với phép "bằng, không phân biệt hoa thường".
- **SC-004**: 0 trường hợp trong bộ kiểm (null, số, boolean, chuỗi rỗng, danh sách, ký tự đặc biệt) làm hệ thống trả lỗi
  nội bộ. Đo trên ba loại DB được kiểm ở mỗi lần đổi code.
- **SC-005**: 0 bài kiểm hiện có đổi kết quả: mọi request không dùng ba toán tử nhận câu trả lời như trước. Tính trên
  unit test, bộ đối chiếu, blackbox và E2E đang có, trừ ba test chỉ liệt kê danh sách (danh sách toán tử theo kiểu, danh
  sách toán tử của blackbox, danh sách file của bộ đối chiếu).
- **SC-006**: 100% điều kiện mẫu cho cùng tập item khi gửi qua hai loại API.
- **SC-007**: 100% lần thử lưu permission có rule lọc item chứa ba toán tử bị từ chối với câu lỗi nêu tên toán tử, và
  permission cũ còn nguyên.
- **SC-008**: Bookmark có ba toán tử mở lại cho cùng kết quả ở mọi lượt kiểm trên giao diện Backoffice.
- **SC-009**: Các phép đo hiệu năng hiện có không tệ hơn Directus quá 10% (Nguyên tắc X). Ba toán tử mới không có ngưỡng
  riêng; thời gian đo trên bảng 10 triệu dòng được ghi ở trang hướng dẫn dưới dạng giới hạn.
- **SC-010**: Trên bảng ca dùng chung cho validation và condition, bộ kiểm ở web và ở API cho cùng kết quả ở 100% ca;
  100% lần ghi trái luật qua Backoffice bị từ chối với câu lỗi nêu đúng luật.

## Assumptions

- Tên toán tử đúng như Directus 12, để bookmark và client không phải đổi nếu sau này Directus trên cùng DB được nâng lên bản
  có ba toán tử. [Unverified] Hành vi của Directus 12 lấy từ mô tả của PR 28350 trong tài liệu 044, repo này chưa chạy bản
  đó.
- Hai dạng chữ Unicode của cùng một chữ có dấu (dựng sẵn và tổ hợp) là hai chuỗi khác nhau, như với `_eq`.
- Danh sách toán tử trên giao diện không phụ thuộc API là Backoffice hay Directus, như mục đường dẫn json (023) và nút so
  hai field (028); với API là Directus, người dùng thấy lỗi của Directus.
- Lượt chạy song song với Directus dùng cùng dữ liệu; không có người dùng Backoffice nào gọi thẳng domain của Directus.
- Phụ thuộc: bộ lọc của items (005), GraphQL (011), trang Content (014), đường dẫn json (023), quyền import và export (025),
  so hai field (028), index tìm kiếm (030), trang tài liệu (033).

**Ngoài phạm vi**: toán tử không phân biệt dấu tiếng Việt; `_iin` và `_nicontains` cho mảng; index tự tạo cho phép so
không phân biệt hoa thường; đổi collation của DB; sửa kiểu lỗi của `_icontains` trong validation (giữ như Directus 11);
sửa câu trả lời của `_icontains`, `_istarts_with`, `_iends_with` và các dạng phủ định có sẵn khi giá trị không phải
chuỗi hoặc có chữ ngoài ASCII trên SQLite; `$FIELD` (028) trong ba toán tử.
