# Research: Ba toán tử lọc không phân biệt hoa thường (044)

Đọc code và đo thử ngày 2026-12-30, chưa viết code của feature. Phép đo dùng container tạm (đã xóa):
`directus/directus:11.17.4` với SQLite, `postgres:16-alpine` (16.16, `en_US.utf8`), `mysql:8` (8.4.13,
`utf8mb4_0900_ai_ci`), và SQLite 3.44.2 của gói `sqlite3`. "Đo" là đã chạy; câu không có nhãn đó là đọc code. Lượt 1 đo
lại trong bộ đối chiếu trên cả ba vendor (R11).

Chín quyết định mà khối `/speckit.plan` của tài liệu 044 yêu cầu:

| # | Quyết định | Mục |
|---|------------|-----|
| 1 | Danh sách toán tử theo kiểu, ở API và ở web | R1, R2 |
| 2 | So sánh trong DB: null, giá trị không phải chuỗi, `%` và `_` | R3, R4 |
| 3 | Chặn permission | R5 |
| 4 | GraphQL và normalizer | R6 |
| 5 | Web: nơi bật, nhãn, bookmark cũ | R2, R9 |
| 6 | Số đo | R3, R4, R10, R11 |
| 7 | Test | R12 |
| 8 | Tài liệu trong app | R13 |
| 9 | Câu hỏi cho chủ thiết kế | R9, contracts/web.md §5 |
| Thêm | Validation, condition và rule kiểm ngoài DB (clarify câu 3) | R7, R8 |

## R1. Danh sách toán tử theo kiểu ở API

**Decision**: trong nhóm `binary, string, text, csv` của `libs/utils/src/shared/get-filter-operators-for-type.ts`, thêm
`nicontains` ngay sau `icontains`, thêm `ieq` và `nieq` ngay sau `neq`. Danh sách có `includeValidation` cũng có ba toán
tử, vì clarify câu 3 cho dùng ở validation; không cần tách hai danh sách.

`validateOperator` không đổi: kiểu khác vẫn 400 với câu lỗi cũ, field `conceal` vẫn chỉ nhận toán tử của `hash`. Filter
theo đường dẫn json kiểu chữ dùng danh sách của `string` nên có ba toán tử mà không cần code thêm (FR-010).
`validate-query.ts` thêm ba dòng `case` để đọc rõ; nhánh `default` đã kiểm đúng quy tắc.

**Field `binary`** (đo):

| DB | Kết quả |
|----|---------|
| Postgres | `lower(bytea)` không tồn tại. Cột `bytea` được đọc thành kiểu `unknown`, không có `_icontains` hay ba toán tử, nên request nhận 400 và không tới DB |
| MySQL | cột đọc thành kiểu `binary`. `LOWER` không đổi gì trên cột nhị phân: `_ieq` `aBc` khớp `abc`, không khớp `ABC`; item `ABC` không khớp `_ieq` `ABC` |
| SQLite | cột đọc thành kiểu `binary`; như cột chuỗi |

Kết quả T002 (qua API, cột tạo bằng SQL, hai app như nhau): `_icontains` `abc` trên item `ABC` trả 400 ở Postgres
(`"unknown" field type...`), không có item nào ở MySQL, và có item đó ở SQLite. Khớp bảng trên.

MySQL với `binary` là ngoại lệ của FR-003, ghi thành giới hạn. **Alternatives considered**: `CONVERT(cột USING utf8mb4)`
cho riêng MySQL: thêm một nhánh theo vendor cho kiểu mà form Data Model không tạo được; không làm.

## R2. Danh sách toán tử và ô giá trị ở web

**Decision**: một hàm `filterOperatorsForType(type, options)` trong `system-filter/utils.ts` bọc hàm của gói npm
`@directus/utils` và chèn ba toán tử khi danh sách có `icontains`. Vị trí chèn theo
phương án A mà chủ thiết kế chọn ngày 2026-12-30 (contracts/web.md §5.3), trùng thứ tự ở API (R1). Chỉ `Nodes.vue`
(`getCompareOptions`) gọi nó. `SystemFilter.vue` giữ hàm của gói npm: chỗ đó chỉ lấy toán tử mặc định, vẫn là `contains`
hoặc `eq`.

**Nơi bật**: mọi bộ lọc đi qua `Nodes.vue` nên FR-019 đạt ở một chỗ. Không dùng mẫu prop bật của `includeJsonPath`,
`includeFieldCompare`. Ngược lại cần một prop tắt, `excludeInsensitive`, đi từ option của interface `system-filter` qua
`SystemFilter` tới `Nodes` và bản lồng nhau. `PermissionsTab.vue` bật nó khi `permission.action` không phải `import`,
`export` (FR-020).

**Ô giá trị**: `InputGroup.vue` thêm ba toán tử vào danh sách dùng `interface-input`. Ô đó là ô chữ kể cả khi field có
danh sách lựa chọn. `updateComparator` giữ giá trị khi đổi giữa hai toán tử một giá trị; không sửa.

**Bookmark cũ**: không đổi. Dòng lọc có sẵn đọc nhãn theo tên toán tử, không theo danh sách, nên FR-021 đạt khi có nhãn
(R9).

## R3. So sánh trong DB: đổi hoa thường cả hai phía ở DB

**Decision**: trong `applyWhere` của `operator.ts`:

| Toán tử | Câu lệnh | Binding |
|---------|----------|---------|
| `_ieq` | `LOWER(??) = LOWER(?)` | cột, chữ gửi lên |
| `_nieq` | `LOWER(??) <> LOWER(?)` | cột, chữ gửi lên |
| `_nicontains` | `LOWER(??) NOT LIKE LOWER(?)` | cột, `%<chữ gửi lên>%` |

Giá trị chỉ đi qua binding, không ghép vào câu lệnh. Bản port của Backoffice chỉ có một chỗ xử lý toán tử
(`applyWhere`), không có `applyOperatorToRaw` như Directus 12, nên cũng chỉ sửa một chỗ.

**Rationale**: code đang có đổi giá trị gửi lên bằng JavaScript và đổi cột bằng DB. Hai quy tắc khác nhau thì một giá
trị không khớp chính nó. Đo `_ieq` với `Đà Nẵng`:

| DB | Đổi ở JavaScript (code đang có, Directus 12) | Đổi cả hai ở DB |
|----|-----------------------------------------------|-----------------|
| SQLite | chỉ trả `đà nẵng`; thiếu `Đà Nẵng` | trả đúng `Đà Nẵng` |
| Postgres 16 | `Đà Nẵng`, `ĐÀ NẴNG`, `đà nẵng` | như cột trái |
| MySQL 8.4 | ba giá trị trên và `Da Nang` | như cột trái |

MySQL trả thêm `Da Nang` vì collation mặc định (`utf8mb4_0900_ai_ci`) bỏ qua dấu; `_eq` ở cột đó cũng vậy (đo: `_eq` `abc` khớp cả `ABC`).
MySQL của bộ đối chiếu dùng `utf8mb4_unicode_ci`: ba dạng của `Đà Nẵng` khớp nhau, `Da Nang` thì không, vì collation đó
phân biệt `Đ` với `D` (đo ở lượt 1; `_eq` cho cùng kết quả).
[Inference] Postgres với locale `C` có cùng lỗi như SQLite khi đổi ở JavaScript, vì `lower()` ở locale đó chỉ đổi ASCII.

**Ký tự `%`, `_`, `\`** (đo): `_ieq` `a%c` chỉ khớp `a%c`. `_nicontains` `a%c` loại cả `abc`, vì `%` là ký tự đại diện,
như `_icontains` hiện nay. `_nicontains` `a\b` ở Postgres và MySQL loại `abc` mà không loại `a\b`; ở SQLite thì đúng.
Giữ như `_icontains`, `_ncontains` (FR-003 đã ghi ngoại lệ `\`).

**Các vendor khác** (T068, T070, T071, 2026-12-30): lượt chạy `nightly.yml` 52674488461 trên `ad16bb2c`; CockroachDB, lần chạy
lại của Oracle và phần còn thiếu của MSSQL đo trong bộ đối chiếu trên máy. Cột "Toán tử" là
`items/insensitive-operators.test.ts`, cột "Json path" là `items/json-path.test.ts`, cột "GraphQL" là `graphql/read.test.ts`.

| DB | Toán tử | Json path | GraphQL |
|----|---------|-----------|---------|
| MariaDB | 48/48 | 400 như 023 | xanh |
| Postgres 10 | 48/48 | xanh | xanh |
| CockroachDB 24.3 | 48/48 | 400 như 023 | xanh |
| MSSQL | 48/48 sau khi sửa helper của test | 400 như 023 | xanh |
| Oracle 21 | 48/48 sau khi sửa spec và test | 400 như 023 | file không chạy được; đo bằng request trực tiếp, đúng |

- **Oracle, field `text` và `csv`**: Directus tạo cả hai thành cột CLOB, và DB từ chối phép so bằng trên CLOB (`ORA-00932`).
  Đo: `_eq` trả 500 ở cả hai app; `_ieq`, `_nieq` trả 500 ở Backoffice; `_ieq` null, `_nieq` null trả 200; `_nicontains` trả đúng
  item. FR-003 trước đó chỉ ghi `text`; chủ dự án chọn sửa spec, code giữ nguyên.
- **Oracle, GraphQL**: bộ dữ liệu chung của các file GraphQL không tạo được ở Directus trên Oracle, đã vậy từ lượt 2026-12-20. Request
  trực tiếp tới `/graphql` (`_ieq`, `_nieq`, `_nicontains`, `_ieq` null) và `/graphql/system` (`_ieq` trên `email`) trả đúng item. Field
  boolean là `Int` trong schema GraphQL ở đó, nên test gửi `0` thay cho `false`.
- **MSSQL, bước Condition của flow** (T071): Backoffice đi đúng nhánh với cả `_ieq`, `_nieq`, `_nicontains`; Directus luôn đi
  nhánh resolve, như ở các DB khác (D-250.5); `_eq` làm đối chứng đúng ở cả hai app. Ca test từng đỏ vì MSSQL lưu và trả uuid bằng
  chữ hoa, còn `seedFlow` của bộ đối chiếu gọi `/flows/trigger/<id>` bằng id chữ thường nên cả hai app trả 403. Helper giờ trả
  về id đã lưu.
- **Rule của quyền import, export** (`permissions/backoffice-permissions.test.ts`): CockroachDB 28/28 (T070), MSSQL 28/28 khi
  chạy riêng (T071). Trên MSSQL còn đo từng toán tử bằng request trực tiếp: export chỉ có dòng khớp; file có một dòng trái
  rule bị từ chối 403 và bảng không đổi; file khớp được ghi. Ở lượt nightly file này dừng vì `POST /shares` trả 400: một ca của
  `system/shares.test.ts` dừng giữa chừng do cùng lỗi id ở trên và để lại flow chặn tạo share.
- Các DB khác của lượt nightly (MariaDB, Postgres 10, Oracle) xanh ở file này.

**Alternatives considered**: chép nguyên SQL của Directus 12 (trái FR-003 trên SQLite); đăng ký hàm `lower` Unicode cho
SQLite (đổi cả `_icontains`, trái FR-014); `ILIKE`, `COLLATE NOCASE` (riêng từng vendor).

## R4. Giá trị null, số, boolean, thời điểm

**Decision**: `_ieq` null và `_nieq` null vào hai nhánh `whereNull`, `whereNotNull` đã có của `_eq`, `_neq` (chép từ
Directus 12). Giá trị khác đi qua một hàm nhỏ `filterText(value)` ở `libs/utils`: `Date` thành chuỗi ISO, còn lại
`String(value)`; gọi sau `cast`. `_nicontains` null thành chữ `null` theo cùng hàm (FR-005).

**Rationale**: `parseFilter` đổi `"true"` thành `true`, `"null"` thành null trước khi so (đo, cả hai app). Đo `_eq` trên
cột chuỗi: `true` khớp item `1` ở SQLite và MySQL, khớp `true` ở Postgres; số `5` khớp cả `5abc` ở MySQL. Đổi về chữ cho
cùng kết quả ở ba vendor: `true` khớp `true` và `TRUE`, `5` chỉ khớp `5`. Directus 12 so như `_eq`; spec chọn khác
(clarify câu 6).

**Phát hiện ngoài phạm vi**: `_icontains` với `true` trả 500 `compareValue.toLowerCase is not a function` ở Directus
11.17.4 (đo). [Inference] Backoffice cũng vậy vì cùng code. Spec giữ như Directus.

## R5. Từ chối ở permission

**Decision**: thêm `assertNoInsensitiveRowFilter(data)` trong `permissions.service.ts`, chỉ xét khóa `permissions`
(object hoặc chuỗi JSON), gọi ở `createOne` và `updateMany` của `PermissionsService`, cạnh `assertNoBackofficeFilter`.
Hàm đi hết cây filter và ném `InvalidPayloadError` với câu `Permission filters cannot use the "_ieq" operator`.
`BackofficePermissionsService` không gọi hàm này.

**Rationale**: khối lệnh gợi ý mở rộng hàm của D-185, D-204. Hàm đó dùng chung cho hai service và kiểm cả `validation`,
còn FR-017 chỉ chặn rule lọc item ở `/permissions` (clarify câu 2, câu 3). Thêm vào hàm chung thì phải truyền thêm hai
cờ. Các đường ghi khác (`createMany`, `updateBatch`, `upsertMany`, ghi lồng từ policy) đều đi qua hai hàm trên.

Đo trên Directus 11.17.4: lưu permission có `_ieq` trả 200, sau đó request đọc của user thuộc policy trả 400
`INVALID_QUERY`.

Environment Sync ghi permission qua cùng service, nên một rule như vậy do Directus lưu ở nguồn làm lượt áp dụng dừng với
câu lỗi trên, như D-185 và D-204.

## R6. GraphQL

**Decision**: thêm ba field vào `id_filter_operators` (`GraphQLID`) và `string_filter_operators` (`GraphQLString`) trong
`schema/read.ts`, chép từ Directus 12. Không cần bước đổi tên trong `replace-funcs.ts` trước `sanitizeQuery`: tên field
trùng tên toán tử của REST.

**Normalizer**: hai kiểu input này có ở cả hai app nên không bỏ cả kiểu như D-186, D-205.

- `withoutBackofficeIntrospection` bỏ ba `inputFields` theo tên, chỉ bên trong hai kiểu đó.
- `withoutBackofficeSdl` bỏ ba dòng, chỉ bên trong hai khối `input` đó. Hàm này thoát sớm khi không thấy tên kiểu
  Backoffice; phải thêm điều kiện `_nieq`, nếu không SDL của `/graphql/system` sẽ khác.
- `parity.ts` bỏ so ETag khi body có `_nieq`.

**Khác biệt phụ**: gợi ý "Did you mean ..." của GraphQL khi gõ sai tên toán tử có thể kể tên ba toán tử mới. Đo với thư
viện `graphql` của API trên một kiểu input cùng danh sách toán tử: `_ne` và `_like` đổi gợi ý, sáu tên sai khác thì
không (`_ne` có thêm `_ieq`, `_nieq`). Đã đọc các test GraphQL của bộ đối chiếu: không ca nào gõ sai tên toán tử lọc.
Ghi vào D-250.3 và FR-014.

Directus 11.17.4 trả 400 `GRAPHQL_VALIDATION` (`Field "_ieq" is not defined by type "string_filter_operators"`) ở cả hai
scope (đo). Vì vậy query có ba toán tử chỉ gửi Backoffice và so tập id với REST, như 028.

## R7. Kiểm rule ngoài DB ở API

**Decision**: một hàm thuần `matchesInsensitive(operator, rule, value)` ở `libs/utils/src/shared/insensitive.ts`, và một
nhánh trong `generateJoi` dùng `Joi.any().custom(...)` gọi hàm đó. Rule null dùng lại nhánh `_eq`, `_neq`. Mã lỗi Joi là
`string.ieq`, `string.nieq`, `string.nicontains`, cùng tên với Directus 12.

| Giá trị của item | `_ieq` | `_nieq` | `_nicontains` |
|------------------|--------|---------|---------------|
| chữ, số, boolean | qua khi bằng nhau, bỏ qua hoa thường | ngược với `_ieq` | qua khi không chứa |
| chuỗi rỗng | như chữ | như chữ | qua |
| null | không qua | qua | qua |
| danh sách | không qua | qua | qua khi không phần tử nào chứa |
| không có trong payload | bỏ qua; `requireAll` thì lỗi `any.required` | như bên trái | như bên trái |

Đã chạy thử `custom` với 13 loại giá trị và `requireAll`: đúng bảng này.

**Rationale**: không chép luật Joi của Directus 12 vì ba lý do.

1. Bản đó đổi `getStringSchema()` và cách đọc lỗi `alternatives.types`, tức là đổi kết quả của các toán tử có sẵn.
   FR-014 và điểm 2 của mục "Dùng code của Directus 12" không cho kéo theo.
2. Bản đó so số và boolean như `_eq`; spec đổi về chữ (FR-006).
3. Web cần cùng quy tắc mà không có Joi (R8). Một hàm thuần chép được sang web và dùng chung bảng ca.

**Item null với `_nicontains`**: spec ban đầu ghi "như `_ncontains`". Đo trên Directus 11.17.4: `_ncontains` với item
null hoặc số trả 500 (`Couldn't extract validation error type...`), nên theo đúng câu đó thì `_nicontains` cũng trả 500.
Chọn: null qua, như `_neq`. Spec đã sửa.

**Đọc lỗi**: `joi-to-error-extensions.ts` thêm ba nhánh, đặt sau nhánh `contains` vì `string.nicontains` cũng kết thúc
bằng `contains`: `ieq` có `valid`, `nieq` có `invalid`, `nicontains` có `substring`. `failed-validation.ts` thêm ba câu
chép từ Directus 12. Không chép phần sửa kiểu lỗi của `_icontains` (Ngoài phạm vi).

**Chỗ được hưởng** (FR-018b), không sửa file nào: `process-payload.ts`, `import-access.ts`, bước Condition của flow, bộ
lọc email khi đăng ký.

Hai file này đã được sửa ở 35e081df (bản vá bảo mật, D-247 và D-249). Đã đọc lại trên `main` ngày 2026-12-30: không còn
session nào đang sửa.

## R8. Kiểm rule ở web

**Decision**: file mới `apps/web/src/utils/validate-payload.ts` xuất `validatePayload` cùng chữ ký với bản của
`@directus/utils`. Hàm tự đi qua `_and`, `_or`. Ở điều kiện lá có ba toán tử: rule null của `_ieq`, `_nieq` được đổi
thành `_eq` null, `_neq` null rồi giao cho bản npm; mọi trường hợp còn lại, kể cả `_nicontains` null, tự kiểm bằng bản
chép của `matchesInsensitive`. Điều kiện khác giao nguyên cho bản npm. `validate-item.ts` và `apply-conditions.ts` đổi
một dòng import.

Không được giao thẳng `_ieq` null cho bản npm: bản đó bỏ qua toán tử lạ nên giá trị nào cũng qua, khác API.

**Rationale**: `apps/web` không dùng `@backoffice/*`, và gói npm bỏ qua toán tử lạ (đo). Thêm `joi` vào web là
dependency trực tiếp mới, trái FR-013. Bản npm vẫn kiểm mọi toán tử có sẵn nên kết quả cũ không đổi.

**Chống lệch**: `tests/fixtures/insensitive-rules/cases.json` là bảng ca chạy ở cả `libs/utils` và `apps/web`, như
`password-rules/cases.json` của 035.

**Giữ như hiện nay** (đọc code ngày 2026-12-30, giống app Directus): không phải form nào cũng chạy validation tùy chỉnh ở
trình duyệt.

| Chỗ | Kiểm trước khi gửi | Lỗi hiện ở đâu |
|-----|--------------------|----------------|
| Trang item (`use-item`), version (`use-versions`) | không | API từ chối, thông báo đầu form. Lỗi của API không mang tên collection nên field không được đánh dấu |
| Drawer item (`DrawerItem.vue`) | có | tại field |
| Layout Spreadsheet (`bo-spreadsheet`) | có | tại ô |
| Interface bản dịch (`InterfaceTranslations.vue`) | có | theo từng ngôn ngữ |
| Condition của field (`apply-conditions.ts`) | chạy ở mọi form | không phải lỗi |

Bộ kiểm ở web bỏ qua giá trị null hoặc chưa có, còn API vẫn kiểm. 044 không đổi hành vi nào ở bảng này, nên FR-018a so hai
bộ kiểm ở giá trị khác null.

## R9. Nhãn và câu lỗi

**Decision**: sáu khóa phẳng trong `lang/overlay/{en-US,vi-VN}.ts`: `operator_{ieq,nieq,nicontains}` và
`validation_error_{ieq,nieq,nicontains}`. Một hàm `withInsensitiveLabels(messages)` chép chúng vào `operators.<tên>` và
`validationError.<tên>` của một bản sao; `lang/index.ts` gọi nó cho en-US, `lang/set-language.ts` gọi cho vi-VN.

**Rationale**: overlay gộp nông, nên một khóa `operators` trong overlay sẽ xóa cả nhánh; `supplement` và `corrections`
chỉ nhận khóa có trong file en-US sinh tự động (có test chặn). Khóa phẳng được `overlay.test.ts` kiểm sẵn là có đủ hai
ngôn ngữ. Nối ở chỗ nạp thì bảy chỗ đang đọc `validationError.<loại>` và hai chỗ đọc `operators.<tên>` không phải sửa.

**Alternatives considered**: đổi khóa ở từng chỗ đọc (chín chỗ, dễ sót); `flatJson` của vue-i18n (file sinh tự động có
khóa chứa dấu chấm, sẽ bị tách sai).

`format-validation-structure.ts` thêm ba toán tử vào ba nhánh tham số (`valid`, `invalid`, `substring`), chép từ
Directus 12.

Câu chữ và vị trí: chủ thiết kế duyệt ngày 2026-12-30, contracts/web.md §5.

## R10. Hiệu năng và index

Đo trên Postgres 16, bảng 2 triệu dòng, một tiến trình đọc, cột chuỗi khoảng 45 ký tự, index trigram của 030 trên
`lower(cột)`:

| Điều kiện | Có index trigram | Không có |
|-----------|------------------|----------|
| `_ieq` một giá trị | 3,7 ms (dùng index) | 865 ms (quét bảng) |
| `_nicontains` | 1097 ms (quét bảng) | 1006 ms (quét bảng) |
| `_nieq` | 938 ms (quét bảng) | không đo |
| `_eq` với index thường, để so | 0,3 ms | không đo |

Đo thêm trên Postgres 13.16, 14.25 và 15.20, 200 nghìn dòng, cùng loại index: ở 13, `_ieq` quét cả bảng (50 ms), còn `LIKE
'%...%'` dùng index (1,6 ms); ở 14 và 15, `_ieq` dùng index, `_nieq` và `_nicontains` quét cả bảng.

**Kết quả T003** (2026-12-30): Postgres 16.16, 10 triệu dòng, bảng `bench_articles` dựng bằng câu `INSERT` và các index của
`seed-items.ts` trong một container riêng, không dựng cả env benchmark vì chỉ cần DB. Cột `title` (`article <số>`), chạy ba
lần, một tiến trình đọc:

| Điều kiện trên `title` | 100 dòng đầu theo `id`, không index trigram | có index trigram | đếm cả bảng, không / có index |
|------------------------|---------------------------------------------|------------------|-------------------------------|
| `_ieq` một giá trị | 3,0 đến 3,2 s | 0,23 đến 0,25 s | 2,4 s / 0,23 s |
| `_nieq` | 1,6 đến 2,4 ms | 1,4 đến 1,6 ms | 2,7 s / 2,6 s |
| `_nicontains` | 1,6 đến 1,7 ms | 1,5 ms | 2,8 s / 2,7 s |
| `_eq` với index thường, để so | 2,3 ms | không đo | không đo |

Hai toán tử phủ định lấy 100 dòng đầu nhanh vì gần như dòng nào cũng khớp; đếm số item (`meta=filter_count`) thì quét cả
bảng. [Inference] `_ieq` có index vẫn mất 0,23 s vì mọi giá trị của cột có chung phần đầu
(`article`), nên index phải đọc nhiều mục; cột có giá trị khác hẳn nhau thì nhanh hơn (3,7 ms ở bảng 2 triệu dòng).

**Kết luận**: index tìm kiếm của 030 (chỉ có ở Postgres) giúp `_ieq` từ Postgres 14 trở lên, không giúp ở Postgres 13,
và không giúp `_nieq`, `_nicontains` ở bản nào (đo 13 đến 16). MySQL và SQLite không có index này. Khối lệnh specify
đoán ngược ("chỉ giúp `_icontains` và `_nicontains`").

**Decision**: chỉ ghi giới hạn, không thêm dòng benchmark: Directus không có gì để so (SC-009). Số của T003
vào trang hướng dẫn ở lượt 2. Request không dùng ba toán tử không có thêm bước nào.

**SC-009** (sau lượt 1, `benchmark-items` run 52604743290 trên f50fb952): cả 14 dòng `ok`; không dòng nào có p95 hay CPU tệ
hơn Directus quá 10%.

## R11. Đo Directus 11.17.4

Đo lần đầu trên SQLite, rồi đo lại ngày 2026-12-30 trên Postgres, MySQL và SQLite của bộ đối chiếu (T002): ba vendor trả
như nhau, trừ cột nhị phân (R1).

| Request | Directus 11.17.4 |
|---------|------------------|
| `GET`, `SEARCH`, `?export=csv`, aggregate với ba toán tử trên `string` | 400 `INVALID_QUERY`, `"string" field type does not contain the "_ieq" filter operator` |
| `_ieq` null trên `string` | 400 như trên |
| `_ieq` trên `integer` | 400, câu lỗi mang `"integer"` |
| `/graphql`, `/graphql/system` | 400 `GRAPHQL_VALIDATION` |
| Lưu bookmark có `_ieq` | 200; mở bookmark: xem T040 |
| Lưu permission có `_ieq` trong rule lọc item | 200; user của policy đọc thì 400 `INVALID_QUERY` |
| `POST /items` trái validation `_ieq` của field, trái validation `_nicontains` của permission | 200, giá trị được ghi |
| `_ieq` với chuỗi rỗng, với danh sách | 400 `INVALID_QUERY`, cùng câu với Backoffice |
| `_ieq` trên field `conceal` | 400, câu của kiểu `string` |
| `_ieq` trên field không có quyền đọc | 403 `FORBIDDEN`, cùng câu với `_eq` |
| Bước Condition của flow (webhook) với rule sai của `_ieq`, `_nieq`, `_nicontains` | đi nhánh đúng; rule sai của `_eq` đi nhánh sai |
| `POST /users/register` với email trái bộ lọc `_nicontains` | 204, tạo user |

**Kết quả T040** (2026-12-30, app Directus 11.17.4, env parity Postgres):

| Trên app Directus | Kết quả |
|-------------------|---------|
| Mở bookmark có `_ieq` | request danh sách và request đếm trả 400 `INVALID_QUERY`; trang hiện Unexpected Error với câu lỗi và nút Reset Page Preferences |
| Dòng lọc của bookmark đó | hiện `_ieq` thay cho nhãn, không có ô giá trị |
| Condition ẩn field khi `country` `_ieq` `VN`, hoặc `_nicontains` `V` | field luôn ẩn: item mới, `VN` và `us` như nhau |
| Condition ẩn field khi `country` `_eq` `VN` (đối chứng) | chỉ ẩn ở item `VN` |

Khớp D-250.1, D-250.4, D-250.5.

**SC-001**: đo bằng Playwright trên app thật (không phải người dùng): lọc email ở trang Users từ lúc đăng nhập tới lúc thấy
kết quả mất 3,4 giây; lọc bằng bàn phím ở trang Content mất 2,9 giây.

Kết quả khác spec thì dừng và báo chủ dự án.

## R12. Test và thứ tự làm

- Mã khác biệt trong `accepted-differences.ts`:
  - D-250 `http`: `GET` và `SEARCH /items/parity_insensitive_*`, khi Directus trả 400 `INVALID_QUERY`.
  - D-250.2 `doc`, không phải `http` như khối specify: mục `http` D-185 có cùng endpoint và `backofficeCode:
    INVALID_PAYLOAD`, và `findAccepted` lấy mục khớp đầu tiên, nên một mục riêng không bao giờ được dùng (028 đã gặp ở
    D-204).
  - D-250.5 `http`: `POST` và `PATCH /items/parity_insensitive_*`, khi Backoffice trả `FAILED_VALIDATION`. Đăng ký tài
    khoản (Backoffice 403, Directus nhận) so riêng từng app.
  - D-250.1, D-250.3, D-250.4: `doc`.
- Các đường ngoài phạm vi hai mục `http` thì so riêng từng app, không dùng `assertParity`: `POST /utils/export`, ghi lồng
  qua `/policies`, mutation GraphQL, `/users/register`, bước Condition của flow.
- Bộ blackbox lấy danh sách toán tử từ `@backoffice/utils` (`tests/db/schema/string/index.ts`, dùng lại cho `text`, `csv`,
  `hash`) và ném `Unimplemented filter operator` với toán tử nó chưa có. Phải bỏ ba toán tử khỏi danh sách của blackbox:
  bộ đó chạy cùng ca với Directus 11.17.4, nơi ba toán tử trả 400.
- File mới `src/items/insensitive-operators.test.ts` phải có tên ở `REDUCED_FILES` và `FULL_FILES` của `suite.ts` và ở
  `vendors.test.ts`; thiếu thì MySQL và SQLite không chạy nó.
- D-250.2 và các đường ghi permission: thêm ca sửa phần khác của một permission đã có sẵn ba toán tử (ghi thẳng vào DB),
  mong 200 (FR-017).
- Kết quả mong đợi khác theo vendor: MySQL, MariaDB, MSSQL theo collation; SQLite chỉ đổi ASCII.
- **Hai lượt** như tài liệu 044. Lượt 1: API, gồm bộ kiểm ngoài DB ở API và bảng ca. Lượt 2: web (bộ kiểm, danh sách,
  nhãn), E2E, tài liệu. Giữa hai lượt, form chưa báo lỗi nhưng API đã chặn.

## R13. Tài liệu trong app

**Decision**: một mục mới trong `guides/content.md` (vi và en), không tạo trang mới: trang hướng dẫn mới bắt buộc có
ảnh, còn nội dung chỉ là ba toán tử và ba giới hạn. Thêm một câu ở `data-model.md` (validation, condition),
`roles-policies.md` (rule lọc item không nhận) và `import-export-permissions.md` (nhận).

Các ảnh hiện có không ảnh nào mở danh sách toán tử (theo mô tả ảnh của `content`, `field-compare-filter`,
`json-path-filter`), nên không chụp lại; lượt 2 kiểm bằng mắt. Chữ "Directus" không xuất hiện trong docs; ảnh hưởng tới
Directus chạy song song ghi ở `deploy/README.md`.

## R14. Dùng code của Directus 12 (PR 28350)

| File của PR | Ở Backoffice | Cách làm |
|-------------|--------------|----------|
| `packages/utils/shared/get-filter-operators-for-type.ts` | `libs/utils/src/shared/`, cùng tên | chép |
| `packages/types/src/filter.ts`, `packages/system-data/src/types.ts` | `libs/types/src/filter.ts`, `libs/system-data/src/types.ts` | chép |
| `api/.../graphql/schema/read.ts` | `apps/api`, cùng đường dẫn | chép |
| `api/src/utils/validate-query.ts` | `apps/api`, cùng đường dẫn | sửa: chỉ ba dòng của ba toán tử |
| `api/.../filter/operator.ts` | `apps/api`, cùng đường dẫn | sửa: nhánh null chép; phần so sánh tự viết (R3, R4) |
| `packages/utils/shared/generate-joi.ts` | cùng tên, và file mới `insensitive.ts` | tự viết (R7) |
| `packages/validation/src/utils/joi-to-error-extensions.ts` | `libs/validation/...` và bản ở web | sửa: chỉ ba nhánh mới |
| `packages/validation/src/errors/failed-validation.ts` | `libs/validation/...` | sửa: ba câu mới, giữ câu của `icontains` |
| `app/.../system-filter/input-group.vue` | `InputGroup.vue` | chép |
| `app/.../system-filter/utils.ts` | không có | không dùng: thuộc filter `_json` của Directus 12, Backoffice có 023 |
| `app/src/utils/format-validation-structure.ts` | `components/form/utils/`, cùng tên | sửa: bỏ dòng của `icontains` |
| `app/src/lang/translations/en-US.yaml` | `lang/overlay/en-US.ts` | sửa: sáu chuỗi theo câu chữ đã duyệt ở contracts/web.md §5, đổi khóa (R9) |
| `sdk/src/types/filters.ts` | không có | không dùng: Backoffice dùng `@directus/sdk` từ npm |
| Các file test | test của Backoffice | chép ca phù hợp, sửa theo spec |

Chỗ chép ghi comment `Backoffice (spec 044, D-250): from DR 12 PR 28350`.

## Sửa spec khi plan (2026-12-30)

| Chỗ sửa | Trước | Sau | Vì |
|---------|-------|-----|----|
| FR-003, Edge Cases | mọi vendor, mọi kiểu | trừ cột `binary` trên MySQL | R1, đo |
| FR-018 | item null như `_ncontains` | item null qua `_nicontains` | R7: `_ncontains` trả 500, đo |
| FR-018a | form và API cùng kết quả | ở giá trị khác null | R8 |
| FR-024 | index của 030 "giúp được tới đâu theo số đo" | giúp `_ieq`, không giúp `_nieq`, `_nicontains` | R10, đo |
| Edge Cases (collation) | [Unverified] | MySQL mặc định: `_ieq` `Đà Nẵng` khớp cả `Da Nang` | R3, đo |
| D-250, D-250.1, D-250.2, D-250.3, D-250.5 | [Inference] | số đo trên SQLite; D-250.2 là `doc` | R11, R12 |
| US5, FR-018a, SC-010 (analyze) | form báo lỗi tại field trước khi gửi | theo từng chỗ như validation tùy chỉnh hiện nay | R8, đọc code |
| D-250.1, D-250.5, FR-018b (analyze) | thiếu đăng ký; panel nhận lỗi của D-250 | đăng ký trả 403; panel nhận lỗi GraphQL | đọc code |
| FR-024, Edge Cases (đánh giá checklist) | index của 030 giúp `_ieq` | chỉ từ Postgres 14 | R10, đo trên 13 và 16 |
| US4, FR-015 (lượt 1) | khóa số qua GraphQL trả `INVALID_QUERY` | `GRAPHQL_VALIDATION`, như Directus | đo ở T027; chủ dự án chọn sửa spec |
| US4 kịch bản 5 (lượt 1) | biến GraphQL không truyền thì bỏ qua điều kiện | `INVALID_QUERY`, như `_eq` ở cả hai app | đo ở T027; chủ dự án chọn sửa spec |
| FR-003, Edge Cases (converge) | ngoại lệ trên Oracle: field `text` | field `text` và `csv` | R3, đo ở T068; chủ dự án chọn sửa spec |
