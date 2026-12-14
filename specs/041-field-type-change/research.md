# Research: Đổi kiểu dữ liệu và độ dài của field đã có (041)

Đọc code ngày 2026-12-15. Số đo có sẵn là số đo cùng ngày ở `docs/speckit/041-field-type-change.md` (phần "Kết quả đo":
156 cặp kiểu, Postgres 13, MySQL 8, SQLite, cả Directus 11.17.4 và Backoffice). Mục ghi [Inference] là suy ra từ code
hoặc tài liệu, chưa chạy; mục ghi [Unverified] chưa có nguồn kiểm. Các mục còn lại có nguồn là file và dòng ghi kèm.
Phần "Số đo lượt 1" (R10) liệt kê những gì phải đo trước khi làm giao diện; kết quả ghi thêm vào file này.

## R1. Bảng cặp kiểu: một nguồn, hai nơi dùng

- **Decision**: nguồn là một file JSON `tests/fixtures/field-type-change/pairs.json`, theo cách 035 chia bảng ca
  `tests/fixtures/password-rules/cases.json` giữa API và web. Dạng:
  `{ "<vendor>": { "<kiểu nguồn>": [{ "to": "<kiểu đích>", "group": 1|2|3, "loss": "<khóa>"? }] } }`, vendor là
  `postgres`, `mysql`, `sqlite` (đúng chuỗi của `getDatabaseClient`, `apps/api/src/database/index.ts:247`). `loss` chỉ
  có ở nhóm 3: `round`, `round_scale`, `precision`, `truncate`, `time_part`, `date_part`, `timezone`.
  Web có bảng TypeScript `field-detail/type-change/pairs.ts` (kiểu chặt, hàm `targetsFor(vendor, type)`); một unit test
  của web so bảng đó với file JSON. Test parity đọc file JSON.
- **Rationale**: FR-012 cho phép "một danh sách duy nhất hoặc có test bảo đảm hai danh sách giống nhau". Code chạy của
  web không import từ `tests/`; test parity không import từ `apps/web`. Nội dung bảng chép từ FR-009, FR-010, FR-011
  của spec (kể cả `float` sang `decimal` nhóm 3, clarify câu 3).
- **Alternatives**: bảng ở một lib `@backoffice/*` mới dùng chung (thêm một project Nx cho 60 dòng dữ liệu); web import
  JSON từ `tests/fixtures` (code chạy phụ thuộc thư mục test).

## R2. Điều kiện mở ô Type và ô Length, và nguồn vendor

- **Hiện trạng** (`advanced/AdvancedSchema.vue`): ô Type khóa bởi `typeDisabled || isExisting` (`:383`), với
  `typeDisabled = localType !== 'standard'` (`:138`); ô Length khóa bởi `isExisting || type !== 'string'` (`:397`); field
  alias vẽ một ô chữ khóa thay cho select (`:378`). `isAlias` (`:155`), `isPrimaryKey` (`:159`), `isGenerated` (`:163`)
  đã có. `getLocalTypeForField` trả `standard` chỉ khi field không có relation nào (`utils/get-local-type.ts:16`–`:26`),
  nên `localType === 'standard'` đã gồm điều kiện "không có relation trỏ từ field này".
- **Decision**: một composable `field-detail/type-change/use-type-change.ts` trả `lock` (lý do khóa hoặc `null`),
  `targets` (kiểu đích của kiểu gốc theo vendor) và `lengthEditable`. Thứ tự xét lý do: API không phải Backoffice hoặc
  chưa biết vendor → `api`; vendor ngoài `postgres`, `mysql`, `sqlite` → `vendor`; collection hệ thống
  (`isSystemCollection`, `utils/get-item-route.ts:6`, cộng tiền tố `backoffice_`) → `system`; `localType` khác
  `standard` → `relation` (alias có ô riêng và lý do `alias`, thêm khi rà checklist); khóa chính → `primary_key`; `schema.has_auto_increment` →
  `auto_increment`; `is_generated` → `generated`; kiểu gốc không có kiểu đích → `no_target`. Kiểu gốc là kiểu của
  `fieldsStore.getField(collection, editing)`, không phải kiểu đang chọn trong form, để danh sách không đổi sau lần chọn
  đầu.
- **Nguồn vendor**: `GET /backoffice/sync` trả `{ data: { vendor, ... } }` (`apps/api/src/sync/types.ts:22`–`:27`) và đã
  là probe admin của 032 (`composables/use-environment-sync.ts`, hiện chỉ giữ `.ok`). Composable giữ thêm `vendor` từ
  cùng câu trả lời: không request mới, không route mới. API là Directus → 404 → `vendor` rỗng → khóa (FR-003).
- **Điểm hở, cần chủ dự án quyết (P-1)**: `getDatabaseClient` trả `mysql` cho cả MySQL 8, MySQL 5.7 và MariaDB (cùng
  `Client_MySQL2`), và `postgres` cho mọi bản Postgres. Web không phân biệt được MariaDB với MySQL qua route này, trong
  khi FR-004 ghi MariaDB là vendor chưa đo. `GET /backoffice/status` có `version` của database
  (`apps/api/src/status/status.ts:72`, `:102`) nhưng route đó chạy chín phép thử và hỏi các instance khác, và 040 đã
  quy định không dùng nó làm probe. Đề xuất: lượt 1 chạy lại bộ đo 156 cặp trên vendor `maria` và `mysql5` của môi
  trường parity; giống MySQL 8 thì MariaDB và MySQL 5.7 dùng chung danh sách `mysql` và FR-004 sửa theo; khác thì dừng,
  báo chủ dự án (khi đó phải thêm `version` vào một câu trả lời của API, tức sửa API).
- **Alternatives**: thêm `vendor` vào `/server/info` (đổi câu trả lời của route Directus, vi phạm III); gọi
  `/backoffice/status` (nặng, trái quy định của 040).

## R3. Payload: API chỉ ALTER khi request có `schema`

- **Đọc code**: `updateField` chỉ vào nhánh ALTER khi `hookAdjustedField.schema` có mặt
  (`apps/api/src/services/fields.service.ts:550`) và khác cột hiện có (`:563`, so `isEqual` với toàn bộ thông tin cột,
  nên một `schema` chỉ có vài khóa luôn khác). ALTER chạy trong `transaction` (`:567`). Field detail store chỉ gửi phần
  đã đổi (`store/index.ts:270`, `fieldUpdates`); đổi mỗi ô Type thì `fieldUpdates` là `{ type, meta: { special, ... } }`,
  không có `schema`, và API sẽ không đổi cột [Inference từ hai đoạn code trên; ca "thiếu schema" của parity xác nhận].
- **Decision**: khi lưu một thay đổi kiểu hoặc độ dài của field đã có, payload luôn có `type` và `schema`:
  - đích `string`: `schema.max_length` (giá trị của ô Length; mặc định 255 khi kiểu gốc không phải `string`);
  - đích `decimal` hoặc `float`: `schema.numeric_precision` và `schema.numeric_scale` (mặc định 10 và 5,
    `libs/constants/src/number.ts:3`–`:4`, cũng là placeholder của form). Thiếu hai khóa này thì API lấy của cột cũ
    (`fields.service.ts:951`–`:952`); cột `integer` cũ có precision 32, scale 0 [Inference từ số đo của Postgres; lượt 1
    đo];
  - kiểu khác: `schema` có ít nhất `default_value` (R4).
  Việc bổ sung nằm ở một hàm `typeChangePayload(fieldUpdates, original)` gọi trong `save()` của store, không rải ở form.
- **Alternatives**: sửa API để nhận `type` không kèm `schema` (đổi câu trả lời của `/fields` so với Directus, FR-032 cấm).

## R4. Giá trị mặc định: API áp lại mặc định cũ ở mỗi lần ALTER

- **Đọc code**: `addColumnToTable` lấy `field.schema.default_value` nếu khác `undefined`, không thì lấy mặc định của cột
  cũ, rồi `column.defaultTo(...)` (`fields.service.ts:981`–`:1002`). Vậy mặc định `'abc'` của cột `string` sẽ được áp
  lên cột `integer` mới nếu payload không nói gì về mặc định [Inference; database nhiều khả năng từ chối cả lần ALTER;
  lượt 1 đo, M3].
- **Decision** (clarify câu 5, FR-017): khi kiểu của field đã có đổi, store đặt `field.schema.default_value = null`.
  Giá trị này đi vào `fieldUpdates.schema`, nên payload có `default_value: null` và API bỏ mặc định cũ. Admin nhập mặc
  định mới thì giá trị mới thay cho `null`. Hộp xác nhận có dòng "mặc định cũ bị bỏ" khi field gốc có mặc định khác
  `null` và giá trị gửi đi là `null`.
- **Lưu ý cho form tạo field**: form tạo field hiện không xóa ô Default Value khi đổi kiểu (`alterations/standard.ts`
  chỉ đặt lại special và interface). Hành vi mới chỉ áp cho field đã có (`editing !== '+'`); form tạo field không đổi
  (FR-006). Câu "như ở form tạo field" trong khối clarify không đúng với code; spec đã sửa lời (R14).

## R5. Interface, display, special khi kiểu đổi

- **Hiện trạng** (`store/alterations/standard.ts:10`–`:31`): khi `field.type` đổi, `meta.special` đặt lại theo
  `getSpecialForType` và `meta.interface` thành `undefined` nếu interface không hỗ trợ kiểu mới. Display không bị đụng.
  `undefined` không có trong JSON gửi đi, nên với field đã có, interface cũ vẫn nằm trên server [Inference từ
  `JSON.stringify`; unit test của store xác nhận payload].
- **Decision**: cho field đã có (`editing !== '+'`), cùng alteration đặt `meta.interface` và `meta.options` thành `null`
  khi interface không hỗ trợ kiểu mới, và `meta.display`, `meta.display_options` thành `null` khi display không hỗ trợ
  kiểu mới (`useExtension('display', ...)`, cùng cách với interface). Form tạo field giữ `undefined` như bản port.
  Interface để trống thì form sửa item dùng interface mặc định của kiểu, như một field mới chưa chọn interface.
- **SQLite, đích `timestamp`**: API chỉ thêm cờ `cast-timestamp` lúc tạo field (`fields.service.ts:389`–`:392`,
  `fieldFlagForField` của `database/helpers/date/dialects/sqlite.ts:24`), không thêm ở `updateField`. Số đo 2026-12-15
  gửi `special: null` và đọc lại `dateTime`. Đề xuất: trên SQLite, khi đích là `timestamp`, web gửi
  `special: ['cast-timestamp']` [Inference: đọc lại sẽ là `timestamp`; lượt 1 đo, M7]. Nếu đo không ra `timestamp` thì
  cặp `date` sang `timestamp` trên SQLite trái FR-028; dừng, báo chủ dự án.

## R6. Index khi cột đổi kiểu

- **Chưa đo.** Giả thuyết đọc từ code và tài liệu của vendor:
  - `addColumnToTable` chỉ thêm unique và index thường khi cột cũ chưa có (`fields.service.ts:1010`–`:1023`), nên ALTER
    đổi kiểu không tự bỏ hay tạo lại chúng; chúng do database xử lý.
  - Postgres: `ALTER COLUMN ... TYPE` dựng lại các index của cột [Unverified: theo tài liệu Postgres, chưa chạy]. Index
    trigram của 030 là GIN trên `lower(col)`; với cột không còn là chuỗi, `lower()` không áp được, nên ALTER nhiều khả
    năng thất bại [Inference].
  - MySQL: `MODIFY COLUMN` giữ index của cột [Unverified].
  - SQLite: Knex đổi kiểu bằng cách dựng lại bảng [Unverified: chưa đọc bộ biên dịch SQLite của Knex ở lần này]; index
    có thể còn hoặc mất.
  - Dòng `backoffice_indexes` của 030 không bị `updateField` đụng tới (chỉ `deleteField` gọi `dropForField`,
    `fields.service.ts:723`–`:729`). `list` của 030 so dòng với catalog và báo `missing` khi database mất index
    (`backoffice-indexes.service.ts:284`–`:295`).
- **Decision (theo số đo M1, ba nhánh cho từng loại index và từng vendor)**:
  1. Database giữ index → web không làm gì; sau khi lưu, thẻ Indexes tải lại.
  2. Database bỏ index mà ALTER vẫn chạy → sau PATCH thành công, web tạo lại: unique và index thường bằng
     `PATCH /fields/:collection/:field` với `schema.is_unique` / `schema.is_indexed`; index của 030 bằng
     `DELETE` dòng cũ rồi `POST /backoffice/collections/:collection/indexes` với cùng `fields`, `type`, `unique` (tên do
     `generateIndexName` sinh từ cùng đầu vào nên giống tên cũ, `backoffice-indexes.service.ts:119`).
  3. Index chặn ALTER → trước PATCH, web bỏ index đó (`DELETE` của 030, hoặc `is_unique: false` / `is_indexed: false`
     trong cùng PATCH), sau PATCH tạo lại như nhánh 2.
  Index không tồn tại được trên kiểu mới (trigram khi đích không phải `string` hoặc `text`): luôn bỏ trước PATCH, nêu tên
  trong hộp xác nhận, không tạo lại (FR-026).
- **Thứ tự gọi và lỗi giữa chừng** (áp cho nhánh 2 và 3):
  1. Bỏ index trước PATCH: trước hết các index sẽ tạo lại (nhánh 3), sau cùng các index không tồn tại được trên kiểu
     mới. Một lần bỏ lỗi → dừng, web tạo lại các index đã bỏ, báo lỗi, drawer mở; kiểu chưa đổi.
  2. PATCH đổi kiểu. Lỗi → kiểu cũ còn nguyên (đo 2026-12-15 trên Postgres, MySQL); web tạo lại các index đã bỏ ở bước 1
     (kể cả index định bỏ hẳn, vì kiểu không đổi), báo lỗi của database, drawer mở.
  3. Tạo lại index. Một index lỗi → kiểu mới giữ nguyên, các index khác vẫn tạo tiếp, form báo tên index lỗi kèm lý do
     (FR-027, clarify câu 2); index của 030 lỗi ở job nền thì hiện `failed` ở thẻ Indexes (đã có sẵn, kèm toast).
  Mất kết nối giữa bước 2 và 3: field có kiểu mới, thiếu index; thẻ Indexes hiện dòng `missing` hoặc không còn dòng; tài
  liệu ghi cách tạo lại bằng tay.
- **Điều kiện dừng**: nếu số đo cho thấy không nhánh nào làm được từ web (ví dụ index unique của chính field không bỏ
  được qua `/fields` trước khi đổi kiểu, hoặc SQLite mất index mà route 030 không tạo lại được cùng tên) thì dừng, báo
  chủ dự án trước khi đề xuất sửa API (khi đó là D-234.1).
- **Alternatives**: API tự tạo lại index trong `updateField` (sửa code port, đổi hành vi `/fields` so với Directus);
  chặn đổi kiểu khi field có index (chủ dự án đã bác 2026-12-15).

## R7. Hộp xác nhận, lưu và lỗi

- **Hiện trạng**: `FieldDetail.vue` gọi `fieldDetail.save()` rồi luôn `router.push` về danh sách field (`:100`–`:108`).
  `save()` của store bắt mọi lỗi và mở hộp lỗi chung (`store/index.ts:296`, `showUnexpectedError`,
  `composables/use-notices.ts:81`), không ném lại. Vậy hôm nay một lần lưu lỗi vẫn đóng drawer [Inference từ hai đoạn
  code; bản Directus app có cùng cấu trúc ở `store/index.ts` gốc].
- **Decision**:
  - Getter `pendingTypeChange` của store: `null`, hoặc `{ from, to, lengthFrom, lengthTo, group, loss }` khi field đã có
    và kiểu hoặc `max_length` khác bản gốc trong `fieldsStore`. Chọn lại kiểu cũ → `null` (FR-018).
  - `FieldDetail.vue`: khi `pendingTypeChange` khác `null`, bấm lưu mở hộp xác nhận thay vì lưu; xác nhận mới gọi
    `save()`. Không có thay đổi kiểu hay độ dài → luồng cũ, không hộp (FR-023).
  - `save()` của store: khi có `pendingTypeChange`, lỗi của PATCH không đi vào hộp lỗi chung mà ném ra; `FieldDetail.vue`
    giữ drawer mở và hiện lỗi trong drawer (R9, Q-59). Lần lưu không đổi kiểu giữ nguyên hành vi cũ.
  - Lời báo lỗi: tiêu đề là chuỗi của feature theo mã HTTP và mã lỗi (`type_change_refused` cho 500 và 400 từ database);
    thông báo của database (`errors[0].message`) hiện bên dưới trong khối chữ `font-mono`, cuộn được, không làm tiêu đề
    (FR-029; Postgres trả cả câu `alter table ...`). Không có chữ Directus: chuỗi của feature do Backoffice viết; thông
    báo của database hiện nguyên văn [Unverified: chưa kiểm thông báo của ba vendor có chứa chữ đó không; không có lý do
    để có].
  - `fieldsStore.updateField` đã hoàn lại state khi PATCH lỗi (`stores/fields.ts:251`), nên kiểu cũ giữ nguyên ở
    mọi nơi (FR-029).
- **Kiểm sau khi lưu** (FR-028): `updateField` thay field trong store bằng câu trả lời của PATCH
  (`stores/fields.ts:244`). Nếu `type` (hoặc `schema.max_length`) đọc lại khác giá trị mong muốn, `save()` ném
  lỗi `type_change_not_applied` và drawer mở.
- **Alternatives**: hộp xác nhận nằm trong store (store của bản port không vẽ giao diện); đổi `save()` để mọi lần lưu
  lỗi đều giữ drawer (đổi hành vi ngoài phạm vi của 041).

## R8. Sau khi lưu

- `save()` kết thúc bằng `fieldsStore.hydrate` (`store/index.ts:294`), nên danh sách field, trang Content và các form
  đọc store thấy kiểu mới (FR-030) [Inference: các trang đó đọc `fieldsStore`; E2E xác nhận ở trang Content].
- Thẻ Indexes: gọi `load()` của `useCollectionIndexes` sau khi lưu (như hộp xóa field của 030 tải lại thẻ).
- Preset của collection có `sort` hoặc `filter` trên field vừa đổi kiểu: không tự sửa (ngoài phạm vi). Lượt 1 đo một ca
  (M8): preset lọc `_contains` trên field `string` đổi sang `integer` trả lời gì ở `/items`. Nếu là lỗi, trang Content
  đã có thông báo lỗi kèm nút đặt lại (D-227, `components/LayoutError.vue`); tài liệu ghi điều này.

## R9. Lời giải thích ô bị khóa và recipe Q-59

- Đã đọc 2026-12-15: `design-system/README.md`, `qa/handoff-checklist.md`, `docs/component-specs.md` (quy ước nhãn và
  hint `:20`, Select `:136`, Alert `:209`, Modal `:257`, Tooltip `:326`, Q-27 hộp xóa collection `:1774`, Q-48 thẻ
  Indexes và hộp xóa field `:2092`), `docs/layout-patterns.md` (đề mục, phần Drawer `:391`). [Unverified: các phần khác
  của `layout-patterns.md` chưa đọc lại ở lần này; lượt web đọc trước khi code.]
- Có sẵn: hint dưới control nối bằng `aria-describedby` (quy ước chung); hộp nguy hiểm Cancel trước rồi nút danger
  (Q-27, Q-48); BoNotice `warning` và `danger`; dòng liệt kê tên index bằng `code` (Q-48). Tooltip không được là nơi duy
  nhất chứa thông tin cần thiết (`:336`).
- Chưa có: (1) select khóa kèm dòng lý do; (2) hộp xác nhận có cặp "cũ → mới" cùng nhiều khối cảnh báo; (3) lỗi của
  database hiện trong drawer field; (4) danh sách kiểu đích có nhóm hay không. Bốn điểm này ghi thành câu hỏi mở của
  recipe Q-59 ở [contracts/web.md](./contracts/web.md), mỗi câu có đề xuất; không tự chọn (Nguyên tắc XII). `BoSelect`
  hiện không có prop hint (`components/BoSelect.vue:40`–`:52`); dòng lý do do `AdvancedSchema.vue` vẽ và nối bằng `id`.

## R10. Số đo lượt 1 (trước khi làm giao diện)

Chạy trên môi trường parity (`pnpm nx run parity-tests:env-up --vendor=<vendor>`), ba vendor, cả hai app khi phép đo
liên quan tới `/fields`. Kết quả ghi vào cuối file này, mục "Kết quả đo lượt 1".

| Mã | Đo gì | Quyết định phụ thuộc |
|----|-------|----------------------|
| M1 | Field có unique, index thường, index ghép 030, index trigram 030 (Postgres): đổi kiểu trong nhóm 1, 2, 3; sau đó đọc `is_unique`, `is_indexed`, catalog của database, `GET` route 030 | R6: nhánh 1, 2 hay 3 cho từng loại index và vendor; điều kiện dừng |
| M2 | Unique bị trùng sau khi làm tròn (`decimal` 1.5 và 2 sang `integer`, field unique) | Edge case của spec: database từ chối hay không |
| M3 | Field có mặc định: payload không có `default_value`, có `default_value: null`, có mặc định mới hợp kiểu | R4 |
| M4 | Field NOT NULL: đổi kiểu nhóm 1, 2, 3; đọc lại `is_nullable` | Điểm chờ 5 của spec |
| M5 | Tăng và giảm `max_length` của `string` (dữ liệu vừa và không vừa độ dài mới) | FR-013, FR-014; điểm chờ 8 (SQLite) |
| M6 | `dateTime` ↔ `timestamp` khi phiên database không ở UTC | Lời cảnh báo `timezone` |
| M7 | SQLite: đích `timestamp` với `special: ['cast-timestamp']`; payload thiếu precision và scale cho `decimal`, `float` trên ba vendor | R3, R5 |
| M8 | Preset có filter hoặc sort trên field vừa đổi kiểu; Environment Sync (032) so và áp thay đổi kiểu sang node đích (profile `sync`, Postgres) | R8; Edge case của spec |
| M9 | Bộ 156 cặp trên vendor `maria` và `mysql5` | P-1 ở R2 |
| M10 | Thời gian ALTER và việc chặn đọc ghi trên bảng 10 triệu dòng của seed benchmark (Postgres, một lần, `string` sang `text` và `integer` sang `bigInteger`) | Con số cho tài liệu (FR-041); không thêm case benchmark |
| M11 | Kiểu đích `string` với giá trị dài hơn độ dài: `json` dài hơn 255 ký tự sang `string`; `integer`, `uuid` sang `string` độ dài nhỏ (ba vendor) | FR-009 (nhóm của cặp), FR-014 |
| M12 | Chuỗi giữ nhiều thông tin hơn kiểu đích: chuỗi số nhiều chữ số thập phân sang `decimal`, `float`; chuỗi ngày giờ sang `date`, `time` (Postgres, MySQL) | FR-009 (nhóm của cặp) |
| M13 | Một PATCH có cả đổi kiểu bị database từ chối và thuộc tính khác (`meta.note`, `meta.interface`): phần nào được giữ (Postgres, MySQL) | Edge case của spec |

Kết quả nào là khác giả thuyết (thêm khi rà checklist 2026-12-15):

| Mã | Dừng và hỏi chủ dự án khi | Tự xử lý, chỉ báo lại |
|----|---------------------------|------------------------|
| M1 | Không nhánh nào của R6 làm được từ web cho một loại index trên một vendor | Chọn nhánh 1, 2 hoặc 3 |
| M2 | Database không từ chối và để hai dòng trùng trên field unique | — |
| M3 | `default_value: null` không bỏ được mặc định cũ, hoặc ALTER vẫn lỗi vì mặc định cũ | — |
| M4 | — | Dữ liệu sai hoặc `is_nullable` đổi: khóa field NOT NULL với một lý do, báo lại (plan điểm 9) |
| M5 | — | Dữ liệu sai hoặc độ dài đọc lại không đổi trên một vendor: khóa ô Length trên vendor đó (plan điểm 9) |
| M6 | Giá trị mất hoặc đổi theo cách lời cảnh báo `timezone` không nêu | — |
| M7 | SQLite không đọc lại `timestamp` dù có cờ; precision và scale mặc định không được áp | — |
| M8 | — | Preset lỗi theo cách D-227 không xử lý, hoặc sync không mang thay đổi kiểu: ghi tài liệu, báo lại |
| M9 | Một cặp của bảng cho kết quả khác MySQL 8 trên `maria` hoặc `mysql5` | — |
| M10 | — | Chỉ lấy con số |
| M11, M12 | — | Cặp mất dữ liệu không báo: chuyển sang nhóm 3 với `loss` tương ứng (chủ dự án 2026-12-15) |
| M13 | Một phần của lần lưu được giữ khi việc đổi kiểu bị từ chối | — |

Kết quả khác với spec hoặc với giả thuyết của R3–R6 ở điểm làm đổi hành vi người dùng thấy → dừng, báo chủ dự án trước
khi làm lượt 2. Chỉ cặp M11, M12 mất dữ liệu không báo là tự xử lý; mọi kết quả khác bảng ở cặp khác, kể cả khi lộ ra
lúc viết test parity, thì dừng (chủ dự án 2026-12-15, sau `/speckit.analyze`, phương án A).

## R11. Parity

- **Decision**: `tests/parity/src/schema/field-type-change.test.ts`, cùng khuôn `schema/indexes.test.ts` (collection tạo
  riêng mỗi lần chạy, `getDbsToTest`, `capture` hai app). Với mỗi cặp của `pairs.json` cho vendor đang chạy: dựng
  collection, field và dữ liệu mẫu, rồi chạy cùng PATCH lần lượt ở Directus và Backoffice với cùng tên bằng `ddlScenario`
  của `schema-management/ddl-scenario.ts` (006); so toàn bộ câu trả lời kể cả lời báo lỗi, kiểu đọc lại từ `/fields`,
  dữ liệu đọc lại từ `/items` và cấu trúc database để lại (sửa sau `/speckit.analyze` 2026-12-15: bản trước tạo hai field
  khác tên và không so lời báo lỗi, trái Nguyên tắc V). Ca theo nhóm: nhóm 1 dữ liệu hợp lệ → 200, dữ liệu đọc lại đúng;
  nhóm 2 thêm một dòng không ép được → không 2xx, kiểu và dữ liệu giữ nguyên; nhóm 3 → theo số đo của vendor (Postgres
  200 và dữ liệu đã đổi; MySQL từ chối ở `text` sang `string` có chuỗi dài và `integer`, `bigInteger` sang `float` có số
  lớn, đo 2026-12-15). Ngoại lệ theo vendor ghi trong test, không ghi trong `pairs.json`.
  Thêm: ca thiếu `schema` (200, cột không đổi), ca alias (400 ở cả hai app), ca đổi ở Backoffice rồi đọc ở Directus và
  ngược lại (FR-034), các ca index và mặc định theo kết quả M1, M3.
- Giá trị `uuid` tự sinh khác nhau giữa hai app (D-192): dữ liệu mẫu của field `uuid` do test đặt sẵn.
- Thêm một mục `doc` cho D-234 vào `tests/parity/accepted-differences.ts` như các feature trước (D-206, D-220.1,
  D-224.1); không mục `http` vì API không khác. Bản đầu ghi "không thêm mục" là sai với quy ước (sửa khi rà checklist
  2026-12-15).
- SQLite: chỉ các cặp của danh sách SQLite; mọi ca trả 200 (đo), test so dữ liệu đọc lại đúng kiểu.

## R12. E2E, unit, test trình duyệt

- **E2E** `apps/web-e2e/src/settings-data-model-field-type.spec.ts`, ba cấu hình, collection tạo riêng mỗi lần chạy
  (cách của `settings-data-model-indexes.spec.ts`): ở `proxy-api` và `cors` các ca của FR-039; ở `proxy-directus` ô Type
  và ô Length khóa. Request mới của web (không có: `GET /backoffice/sync` đã trong danh sách cho phép; kiểm lại
  `helpers/allowed-paths.ts` và `test-utils/fetch.ts` khi code).
- **Unit**: `pairs.test.ts` (bảng TS bằng file JSON; mỗi vendor không có cặp bị FR-010 cấm; SQLite không có nhóm 2, 3);
  `use-type-change.test.ts` (từng lý do khóa, danh sách kiểu đích); `store/index.test.ts` và `alterations.test.ts`
  (payload có `schema`, `default_value: null`, interface và display `null`, form tạo field không đổi: snapshot hiện có
  không đổi); `FieldDetail.test.ts` (hộp chặn lưu, hủy không gửi request, lỗi giữ drawer, thứ tự bỏ và tạo lại index).
- **Trình duyệt** (`*.browser.test.ts`): hộp xác nhận và ô khóa kèm lý do, sáng và tối, axe, bàn phím (Tab, Esc, focus
  trả về nút lưu).

## R13. Tài liệu trong app (033)

- Mục mới "Đổi kiểu của field đã có" trong `docs/content/guides/data-model.md` và `content/en/guides/data-model.md`:
  bảng cặp kiểu theo vendor, ba nhóm, mất mát của nhóm 3, field bị khóa, index, giới hạn (FR-040..FR-042, bảng lớn bị
  khóa với con số của M10), preset. Không có chữ Directus (`check-brand`). Ảnh hộp xác nhận bằng `docs:shots` ở hai ngôn
  ngữ. `content.test.ts` kiểm liên kết và ảnh.
- Không route mới nên không thêm mục vào `docs/api/supplement`.

## R14. Sửa lời của spec sau khi đọc code

Hai câu của spec viết trước khi đọc code và sai với code hiện có; đã sửa trong spec ngày 2026-12-15, không đổi phạm vi:

- FR-015 ghi precision và scale của field `decimal`, `float` đã có "vẫn khóa". Thực tế hai ô này không khóa ở field đã
  có, ở cả Directus app (`field-detail-advanced-schema.vue:380`–`:381`) và Backoffice (`AdvancedSchema.vue:406`–`:407`).
  Lời mới: 041 không đổi hành vi của hai ô này (vẫn sửa được như hiện nay, không có hộp xác nhận của 041).
- FR-016 và FR-017 ghi "như ở form tạo field" cho cả display và giá trị mặc định. Form tạo field chỉ đặt lại special và
  bỏ interface (R4, R5). Lời mới: special và interface như form tạo field; display và giá trị mặc định là hành vi của
  041 cho field đã có.

**P-2, cần chủ dự án biết**: vì hai ô precision và scale đã mở sẵn, hôm nay admin đổi precision của một field `decimal`
đã có thì API chạy ALTER mà không có hộp xác nhận nào. 041 không đụng tới (ngoài phạm vi theo spec). Nếu muốn hộp xác
nhận của 041 gồm cả trường hợp này thì là mở rộng phạm vi, cần quyết định riêng.

## R15. Chia lượt

- **Lượt 1 (đo và parity)**: M1–M13, ghi kết quả vào file này; `pairs.json`; `field-type-change.test.ts`. Không code
  web, không sửa API. Cuối lượt: đối chiếu kết quả với R3–R6, P-1; có điểm dừng thì báo chủ dự án.
- **Lượt 2 (web)**: recipe Q-59 đã duyệt chép vào `component-specs.md`; bảng TS, composable, alteration, store, form,
  hộp xác nhận, chuỗi; unit, trình duyệt, E2E; tài liệu 033 và ảnh.

## Kết quả đo lượt 1

Chưa đo. Lượt 1 ghi tại đây.
