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
  báo chủ dự án (khi đó phải thêm `version` vào một câu trả lời của API, tức sửa API). **Kết quả (M9, D3)**: cùng nhóm
  với MySQL 8 ở mọi cặp; chủ dự án chọn (a) 2026-12-15: dùng chung danh sách `mysql`, không sửa API.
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
- **Kết quả M1 (2026-12-15)**: nhánh 1 cho unique, index thường, index ghép 030 và trigram 030 ở mọi ALTER database
  chạy được, trên ba vendor; nhánh 2 và 3 không dùng. Index database không tạo được trên kiểu đích (Postgres `json`;
  MySQL `text`, `json`) làm cả ALTER bị từ chối: web bỏ hẳn index đó trước PATCH bằng request riêng (bỏ trong cùng
  PATCH không được) và không tạo lại (FR-026). Trigram trên đích không phải `string`, `text`: database giữ (viết lại
  thành `lower((col)::text)`), web vẫn bỏ vì không có ích trên kiểu không phải chuỗi (D2, chủ dự án chọn (a) 2026-12-15;
  [Inference: `?search=` không tìm chuỗi trên field số, chưa đo]). Bảng theo vendor: "Kết quả đo lượt 1", M1.
- **Decision (theo số đo M1, ba nhánh cho từng loại index và từng vendor)**:
  1. Database giữ index → web không làm gì; sau khi lưu, thẻ Indexes tải lại.
  2. Database bỏ index mà ALTER vẫn chạy → sau PATCH thành công, web tạo lại: unique và index thường bằng
     `PATCH /fields/:collection/:field` với `schema.is_unique` / `schema.is_indexed`; index của 030 bằng
     `DELETE` dòng cũ rồi `POST /backoffice/collections/:collection/indexes` với cùng `fields`, `type`, `unique` (tên do
     `generateIndexName` sinh từ cùng đầu vào nên giống tên cũ, `backoffice-indexes.service.ts:119`).
  3. Index chặn ALTER → trước PATCH, web bỏ index đó (`DELETE` của 030, hoặc `is_unique: false` / `is_indexed: false`
     trong cùng PATCH), sau PATCH tạo lại như nhánh 2.
  Index bị bỏ hẳn (FR-026: index database không tạo được trên kiểu đích, trigram khi đích không phải `string` hoặc
  `text`): luôn bỏ trước PATCH, nêu tên trong hộp xác nhận, không tạo lại.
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

Đo ngày 2026-12-15 (lượt 1 của implement) trên môi trường parity (`env-up --vendor=<vendor>`), Directus 11.17.4 và image
`backoffice-api:local` của máy (mã `apps/api` không đổi từ 61f21886, `main` ở 92289ce1). Script đo nằm ngoài repo, không commit. Mỗi phép đo trên `/fields` chạy ở Directus
rồi ở Backoffice với cùng tên collection và field. Hai app trả lời giống nhau ở mọi phép đo trên ba vendor và trên
`maria`, `mysql5`: status, body kể cả lời báo lỗi (sau khi chuẩn hóa tên bảng tạm như 006), kiểu, độ dài, mặc định,
`is_nullable`, `is_unique`, `is_indexed` đọc lại, dữ liệu đọc lại, index trong catalog. Khác duy nhất: route 030 chỉ có
ở Backoffice (đúng 030).

**Kết luận: có ba điểm dừng (D1 ở M6, D2 ở M1, D3 ở M9; mục "Điểm dừng" cuối phần này). Chủ dự án trả lời cùng ngày:
chọn (a) cả ba. Phần "Tự xử lý" và ba câu trả lời đã áp vào `pairs.json`, spec, contracts (T011).**

### Bảng tổng kết

| Mã | Kết quả | Khớp giả thuyết | Việc phải làm |
|----|---------|-----------------|---------------|
| M1 | Unique, index thường của field, index ghép 030: database giữ (cùng tên, `is_unique`/`is_indexed` đọc lại đúng, 030 `ready`, không `missing`) ở mọi ALTER chạy được, ba vendor. Database từ chối ALTER (500) khi field có unique hoặc index và đích là `json` (Postgres, MySQL) hoặc `text` (MySQL). Trigram 030 (Postgres): database giữ với mọi đích đã đo (`text`, `integer`, `json`, độ dài) | Một phần: giả thuyết "trigram làm ALTER lỗi" sai; R6 "bỏ trong cùng PATCH" không làm được | Đã áp: nhánh 1 (R6), danh sách FR-026 theo vendor; trigram: D2 (a) |
| M2 | Postgres, MySQL: 400 `RECORD_NOT_UNIQUE`, kiểu và dữ liệu giữ | Có | Không |
| M3 | Payload không có `default_value` và mặc định cũ không hợp kiểu mới: 500, kiểu giữ (Postgres, MySQL). `default_value: null`: 200, không còn mặc định. Mặc định mới hợp kiểu: 200 | Có | Không (R4 giữ nguyên) |
| M4 | NOT NULL, năm ca (nhóm 1, 2, 3, độ dài): 200, `is_nullable` vẫn `false`, dữ liệu đúng, ba vendor | Có | Không khóa field NOT NULL |
| M5 | Độ dài đọc lại là độ dài mới, ba vendor. Giảm độ dài khi có chuỗi dài hơn: Postgres cắt không báo; MySQL 400, dữ liệu giữ; SQLite 200, chuỗi giữ nguyên dài hơn độ dài khai báo | Có (FR-014 đã cảnh báo) | Không khóa ô Length; ghi chú lời báo MySQL và SQLite (dưới) |
| M6 | Postgres, phiên database `Asia/Seoul`: ngoài `dateTime` ↔ `timestamp`, cả `timestamp` sang `date`, `time`, `date` sang `timestamp` (nhóm 1) và chuỗi không có múi giờ sang `timestamp` (nhóm 2) cho giá trị theo múi giờ của phiên. MySQL `+09:00`: qua API không lệch trừ chuỗi có múi giờ sang `dateTime`, `timestamp` | Không | Dừng: D1; chủ dự án chọn (a), đã áp |
| M7 | Có cờ `cast-timestamp`: SQLite đọc lại `timestamp`. Thiếu precision và scale: API lấy của cột cũ (Postgres `integer` sang `decimal` thành `decimal(32,0)`, MySQL `decimal(10,0)`); có `10`, `5` thì áp đúng | Có | Không (R3, R5 giữ nguyên) |
| M8 | Preset lọc `_contains` trên field vừa đổi `string` sang `integer`: `/items` 400 `INVALID_QUERY` ở cả hai app, ba vendor (D-227 hiện lỗi kèm nút đặt lại); chỉ sort thì 200. Sync (Postgres): diff ra dòng `changed`, apply 200, node đích đổi kiểu và chuyển dữ liệu, unique giữ, diff sau đó rỗng | Có | Tài liệu (T058) ghi preset |
| M9 | `maria` (MariaDB 11.4): mọi cặp của bảng cùng nhóm với MySQL 8 (từ chối hay nhận, kiểu, dữ liệu); khác chi tiết ở 6 trên 195 dòng của bảng: `string`, `text` sang `float` bị từ chối bằng 500 `Truncated incorrect DOUBLE value` thay vì 400, `json` sang `string`, `text` giữ chuỗi JSON như lúc ghi. `mysql5` (MySQL 5.7): Directus 11.17.4 không cài được trên cấu hình mặc định của môi trường parity; với `--explicit_defaults_for_timestamp=1` thì giống hệt MySQL 8 ở cả 468 dòng | Gần như (khác chi tiết ở MariaDB) | Hỏi chủ dự án: D3; chọn (a), FR-004 đã sửa |
| M10 | Postgres, 10,2 triệu dòng (2,27 GB): `string` → `text` 0,8 s, không chặn; `integer` → `bigInteger` 19,2 s, đọc và ghi bảng đó chờ tới khi ALTER xong (tới 18,5 s), không lỗi | — | Con số cho tài liệu (FR-041) |
| M11 | Postgres cắt không báo (`json` dài sang `string(255)`, `json` sang `string(5)`, `integer` sang `string(3)`, `bigInteger` sang `string(5)`, `uuid` sang `string(10)`, `text` sang `string(100)`). MySQL 400 `... is too long.`, dữ liệu giữ. SQLite giữ nguyên chuỗi | — | Đã áp: `json` sang `string` thành nhóm 3 `truncate`; độ dài dưới 255 đã có cảnh báo FR-014 |
| M12 | Postgres, MySQL: chuỗi sang `decimal` làm tròn theo scale, sang `float` mất độ chính xác (MySQL `float(10,5)` còn từ chối số lớn hơn 99999.99999), sang `date` mất phần giờ, sang `time` mất phần ngày, sang `dateTime` mất hoặc đổi múi giờ của chuỗi; không báo lỗi | — | Đã áp: mười cặp `string`, `text` sang `decimal`, `float`, `date`, `time`, `dateTime` thành nhóm 3 (cộng `timestamp` theo D1) |
| M13 | Postgres, MySQL: lần đổi kiểu bị từ chối thì `meta.note`, `meta.interface`, `meta.display` không đổi; lần được nhận thì đổi hết | Có | Không |

### Chi tiết

**Bảng cặp (T003, đo lại bộ 2026-12-15).** Postgres (65 cặp của `pairs.json`), MySQL 8 và SQLite (cả 156 cặp, gồm
65 và 19 cặp của bảng): mỗi cặp nhóm 1 trả 200, dữ liệu đọc lại đúng; mỗi cặp nhóm 2 bị từ chối khi có dòng không ép
được (Postgres 500; MySQL 500, 400 khi số vượt khoảng, 400 `contains null values` ở `string`, `text` sang `float`),
kiểu và dữ liệu giữ, và trả 200 đúng khi mọi dòng hợp; nhóm 3 đổi dữ liệu như bảng FR-009, MySQL từ chối `text` sang
`string` có chuỗi dài và `integer`, `bigInteger` sang `float` có số lớn (cột `float(10,5)`, R3). SQLite: 19 cặp đúng,
`date` sang `timestamp` đúng khi có cờ (M7). Hai app giống nhau ở mọi cặp đã chạy.

**M1, nhánh của R6.**

| Index | Postgres | MySQL | SQLite |
|-------|----------|-------|--------|
| Unique, index thường của field (`/fields`) | Nhánh 1. Đích `json`: database từ chối (`data type json has no default operator class for access method "btree"`); index không tồn tại được trên `json` | Nhánh 1. Đích `text` (`BLOB/TEXT column ... used in key specification without a key length`) và `json` (`JSON column ... supports indexing only via generated columns`): database từ chối; index không tồn tại được | Nhánh 1 (Knex dựng lại bảng, giữ index cùng tên) |
| Index ghép 030 | Nhánh 1; field đích `json` như trên | Nhánh 1; field đích `text`, `json` như trên | Nhánh 1 |
| Trigram 030 | Database giữ: index thành `gin (lower((col)::text) gin_trgm_ops)` với `integer`, `json`, vẫn dùng cho `LIKE`; `GET` 030 `ready` | — | — |

- Bỏ index trong cùng PATCH đổi kiểu (`schema.is_unique: false` hoặc `is_indexed: false` cùng `type`) không làm được
  trên Postgres, MySQL: ALTER chạy trước, vẫn 500. Một PATCH riêng `{ schema: { is_unique: false } }` trước rồi PATCH
  đổi kiểu thì 200. Nhánh 3 phải dùng PATCH riêng (hoặc `DELETE` của 030), không gộp.
- Danh sách FR-026 đo được: Postgres: unique, index thường, index ghép 030 có field đổi sang `json`; MySQL: như vậy khi
  đích là `text` hoặc `json`. Trigram: D2.
- 030, ngoài phạm vi 041: hai job trigram chạy cùng lúc trên database chưa có `pg_trgm` thì một job `failed` với
  `CREATE EXTENSION IF NOT EXISTS pg_trgm - duplicate key value violates unique constraint "pg_extension_name_index"`
  (gặp ở lần đo đầu). Khi web tạo lại nhiều index trigram (nhánh 2, 3), tạo lần lượt.

**M2.** `decimal` 1.5 và 2 sang `integer`, field unique: `Value for field "m2" in collection "..." has to be unique.`
(400), Postgres và MySQL. SQLite không có cặp này.

**M3.** Mặc định `'abc'`, payload không có `default_value`, đích `integer`: Postgres 500 `alter table ... set default
'abc' - invalid input syntax for type integer: "abc"`, MySQL 500 `... Invalid default value for 's1'`. `string` sang
`text` không có `default_value`: Postgres giữ `'abc'`, MySQL bỏ (cột `TEXT`). Cả hai không ảnh hưởng R4 vì web luôn gửi
`default_value` (`null` hoặc mặc định mới).

**M5.** MySQL trả lời giảm độ dài có chuỗi dài hơn bằng `Field "l1" in collection "..." contains null values.` (400,
cả hai app; câu sai nghĩa, cũng gặp ở `string` sang `float` có chuỗi không phải số). Hộp lỗi (FR-029) hiện nguyên câu
này. SQLite không cắt và không từ chối: câu `type_change_loss_truncate` ("bị cắt hoặc database từ chối") không đúng
trên SQLite; đề xuất giữ câu (SQLite không có nhóm 3, chỉ giảm độ dài dùng câu này), ghi chú trong tài liệu.

**M6.** Đổi cấu hình rồi khởi động lại hai app: Postgres `ALTER DATABASE directus SET timezone TO 'Asia/Seoul'`, MySQL
`SET GLOBAL time_zone = '+09:00'`; trả lại sau khi đo. Dữ liệu mẫu: `dateTime` `2024-05-06T12:34:56`, `timestamp`
`2024-05-06T20:34:56Z`, `date` `2024-05-06`.

| Cặp (nhóm) | Postgres UTC | Postgres Seoul | MySQL UTC | MySQL +09:00 |
|------------|--------------|----------------|-----------|--------------|
| `dateTime` → `timestamp` (3) | `12:34:56Z` | `03:34:56Z` | `12:34:56Z` | `12:34:56Z` |
| `timestamp` → `dateTime` (3) | `12:34:56` | `21:34:56` | `12:34:56` | `12:34:56` |
| `timestamp` → `date` (3, `time_part`) | `2024-05-06` | `2024-05-07` | `2024-05-06` | `2024-05-06` |
| `timestamp` → `time` (3, `date_part`) | `20:34:56` | `05:34:56` | `20:34:56` | `20:34:56` |
| `timestamp` → `string` (1) | `2024-05-06 20:34:56+00` | `2024-05-07 05:34:56+09` | `2024-05-06 20:34:56` | `2024-05-06 20:34:56` |
| `date` → `timestamp` (1) | `2024-05-06T00:00:00Z` | `2024-05-05T15:00:00Z` | `2024-05-06T00:00:00Z` | `2024-05-06T00:00:00Z` |
| `string` `2024-05-06 12:34:56` → `timestamp` (2) | `12:34:56Z` | `03:34:56Z` | `12:34:56Z` | `12:34:56Z` |
| `string` `...12:34:56+07:00` → `timestamp` (2) | `05:34:56Z` | `05:34:56Z` | `05:34:56Z` | `14:34:56Z` |
| `string` `...12:34:56+07:00` → `dateTime` (2) | `12:34:56` | `12:34:56` | `05:34:56` | `14:34:56` |

`dateTime` ↔ `timestamp` lệch đúng như câu `timezone`. Các dòng khác lệch theo múi giờ của phiên mà không có câu nào
nêu (D1). Trên MySQL `+09:00`, API đọc `timestamp` theo giờ của phiên như thể UTC, nên dòng có `+07:00` đọc lại
`14:34:56Z` (thời điểm thật là `05:34:56Z`); đây là cách đọc chung của API với mọi field `timestamp` trên phiên không
UTC, không riêng 041.

**M7.** `date` sang `timestamp` và `dateTime` sang `timestamp` có `special: ['cast-timestamp']`: SQLite đọc lại
`timestamp` (`2024-05-06T00:00:00.000Z`); không có cờ: `dateTime`. Postgres, MySQL: `timestamp` có hay không có cờ.
Thiếu precision và scale: `integer` sang `decimal` lấy precision, scale của cột cũ (Postgres 32/0, MySQL 10/0),
`bigInteger` sang `decimal` (Postgres 64/0, MySQL 19/0), `integer` sang `float` trên MySQL thành `float(10,0)`; từ
`string`: 10/5. Có `numeric_precision: 10, numeric_scale: 5` trong payload: đọc lại 10/5 (Postgres `float` là `real`,
precision 24).

**M8.** Collection có preset `filter: { f: { _contains: '4' } }`, `sort: ['f']`, field `f` đổi `string` sang
`integer`: `GET /items` với filter đó 400 `Invalid query. "integer" field type does not contain the "_contains" filter
operator.`, `_starts_with` cũng 400, `_eq` 200, chỉ sort 200; giống nhau ở hai app trên Postgres, MySQL, SQLite. Sync
(profile `sync`, Postgres): field `f` (`integer` sang `string` ở nguồn rồi `string` sang `integer`) và `u` unique
(`bigInteger` sang `integer`): `POST /backoffice/sync/diff` ra hai dòng `changed` với `type`, `schema.data_type`,
`max_length`, `numeric_precision`; `apply` 200 (`updated.schema: 2`); node đích có kiểu mới, dữ liệu đã chuyển (`'42'`
thành `42`), `u` vẫn unique; diff lần ba rỗng.

**M9.** Bộ 156 cặp (ba cột mỗi cặp: mọi giá trị mẫu, giá trị hợp, `null`; 468 dòng) trên `maria` và `mysql5`, so từng
dòng với MySQL 8 (nhóm status 2xx hay mã lỗi, kiểu đọc lại, dữ liệu đọc lại); hai app giống nhau trên cả hai vendor.
- `maria`: 14 dòng khác, 6 thuộc bảng: `json` → `string`, `text` (cột mọi giá trị và cột giá trị hợp): MariaDB lưu
  JSON dạng chuỗi như lúc ghi (`{"a":1}`), MySQL 8 chuẩn hóa (`{"a": 1}`), nên chuỗi đọc lại khác dấu cách, cả hai
  200 và đúng; `string`, `text` → `float` có giá trị không phải số: cả hai từ chối, kiểu và dữ liệu giữ, MySQL 8 400
  `contains null values`, MariaDB 500 `alter table ... float(10, 5) null - Truncated incorrect DOUBLE value: ''`. 8 dòng
  ngoài bảng (số sang `time` làm tròn khác, `uuid`, `json` sang số 500 thay vì 400).
- `mysql5`: container Directus thoát khi cài (`ER_INVALID_DEFAULT`, `Invalid default value for 'uploaded_on'`, câu
  `alter table directus_files add uploaded_on timestamp`) trên cấu hình mặc định của service `mysql5` (MySQL 5.7
  không bật `explicit_defaults_for_timestamp`). Đo lại với file override ngoài repo (`command:
  --explicit_defaults_for_timestamp=1`): 0 dòng khác MySQL 8 trên 468 dòng.

**M10.** Môi trường benchmark (`benchmark:env-up`, Postgres, cờ V8 của benchmark), `seed()` của
`tests/benchmark/src/seed-items.ts` (10 200 000 dòng, 2 269 847 552 byte, 138 s), chỉ Backoffice, một lần; trong lúc
ALTER chạy, mỗi 500 ms một `GET` và một `PATCH` một item của bảng đó.
- `title` `string` → `text`: `PATCH /fields` 200 sau 785 ms; 4 lần đọc ghi trong lúc đó, chậm nhất 656 ms (Postgres
  không viết lại bảng khi `varchar(255)` thành `text`).
- Thêm field `n041` `integer` mặc định 1 (69 ms), rồi `integer` → `bigInteger` với `default_value: null`: 200 sau
  19 161 ms; 78 lần đọc ghi trong lúc đó, mọi lần chờ tới khi ALTER xong (lần đầu chờ 18,2 s đọc, 18,5 s ghi), sau đó
  đều 200; Postgres viết lại cả bảng và giữ khóa `ACCESS EXCLUSIVE` suốt thời gian đó. Đọc lại item: `n041` = `"1"`.
- Sau đó `cleanup()` của seed, `benchmark:env-down`.

**FR-034, kiểm nhanh hai app** (Postgres, môi trường benchmark): đổi `string` sang `integer` ở một app, app kia đọc
ngay kiểu mới (`integer`), đọc item đúng số, ghi 200 và filter `_gt` đúng; cả hai chiều (Backoffice đổi, Directus đọc
và ngược lại) giống nhau.

**M11.** Postgres: `json` dài hơn 255 ký tự sang `string` (255) đọc lại 255 ký tự đầu; `{"a":1}` sang `string(5)`
thành `{"a":`; `12345` sang `string(3)` thành `123`; `3000000000` sang `string(5)` thành `30000`; uuid sang
`string(10)` cắt; `text` 300 ký tự sang `string(100)` cắt. MySQL: mọi ca trên 400 `Value for field "..." in collection
"..." is too long.`, dữ liệu giữ. SQLite: 200, dữ liệu giữ nguyên.

**M12.** Dữ liệu và kết quả (Postgres | MySQL), mọi ca 200 trừ khi ghi:

| Cặp | Giá trị | Postgres | MySQL |
|-----|---------|----------|-------|
| `string`, `text` → `decimal(10,5)` | `1.123456789` | `1.12346` | `1.12346` |
| `string`, `text` → `float` | `1.123456789`; `123456789.123` | `1.1234568`; `123456790` | `1.12346`; 400 `out of range` (`float(10,5)`) |
| `string`, `text` → `date` | `2024-05-06 12:34:56` | `2024-05-06` | `2024-05-06` |
| `string`, `text` → `time` | `2024-05-06 12:34:56`; `...56.789` | `12:34:56`; `12:34:56.789` | `12:34:56`; `12:34:57` |
| `string` → `time` | `12:34:56+07:00` | `12:34:56` | 500 `Incorrect time value` |
| `string`, `text` → `dateTime` | `2024-05-06T12:34:56+07:00` | `2024-05-06T12:34:56` (bỏ múi giờ) | `2024-05-06T05:34:56` (đổi sang múi giờ phiên) |
| `string` → `dateTime` | `2024-05-06 12:34:56.123456789` | `2024-05-06T12:34:56` | `2024-05-06T12:34:56` |
| `string` → `timestamp` | `2024-05-06T12:34:56+07:00` | `05:34:56Z` (đúng) | `05:34:56Z` (đúng, phiên UTC) |
| `string` → `integer` | `1.5e3` | 500 (từ chối) | `1500` |

**M13.** `string` sang `integer` có dòng `'abc'`, cùng `meta.note`, `meta.interface: 'select-dropdown'`, `meta.display`:
Postgres, MySQL 500, cả ba khóa meta giữ giá trị cũ. Cùng PATCH với dữ liệu hợp: 200, đổi hết.

**Ghi chú khác.**
- MySQL: field `uuid` chỉ đọc là `uuid` khi `meta.special` có `uuid` hoặc `file` (`get-local-type.ts`); cột `char(36)`
  không có cờ đọc là `string`. Web dùng kiểu đọc từ `fieldsStore`, nên không ảnh hưởng bảng cặp.
- `boolean` sang `string`: Postgres `true`/`false`, MySQL và SQLite `1`/`0` (nhóm 1, chỉ khác cách viết).

### Điểm dừng

**D1: chủ dự án chọn (a), 2026-12-15** ("Chọn (a) cả ba"). Áp: loại mất mát `time_part_timezone`,
`date_part_timezone` cho nguồn `timestamp` (nguồn `dateTime`, `string`, `text` giữ `time_part`, `date_part`, không có
múi giờ nào áp cho chúng [Inference cho chuỗi có múi giờ sang `date`: chưa đo]); `date` sang `timestamp` và `string`,
`text` sang `timestamp`, `dateTime` là nhóm 3 `timezone`.

**D1 (M6, cột "Dừng" của bảng R10: giá trị đổi theo cách lời cảnh báo `timezone` không nêu).** Trên Postgres khi phiên
database không ở UTC, bốn cặp ngoài `dateTime` ↔ `timestamp` cũng cho giá trị theo múi giờ của phiên:
`timestamp` → `date` (ngày có thể lệch một ngày; câu `time_part` chỉ nói mất phần giờ), `timestamp` → `time` (giờ lệch;
câu `date_part` chỉ nói mất phần ngày), `date` → `timestamp` (nhóm 1, không có cảnh báo; thành nửa đêm theo múi giờ
của phiên), chuỗi không có múi giờ sang `timestamp` (nhóm 2, không có cảnh báo). Trên MySQL, chuỗi có múi giờ sang
`dateTime`, `timestamp` đổi theo múi giờ của phiên. Theo FR-020 mỗi cặp chỉ có một loại mất mát, nên sửa phải là quyết
định của chủ dự án. Đề xuất để chọn:
- (a) Thêm vào câu `time_part`, `date_part` ý "theo múi giờ của kết nối database"; chuyển `date` → `timestamp` sang
  nhóm 3 `timezone`; `string`, `text` → `timestamp` dùng `timezone` (cùng lúc với M12, các cặp sang `dateTime` cũng
  `timezone`).
- (b) Giữ bảng, chỉ ghi giới hạn vào tài liệu (giả định database chạy ở UTC như môi trường parity).

**D2: chủ dự án chọn (a), 2026-12-15.** Web bỏ trigram trước PATCH khi đích không phải `string`, `text`, nêu tên trong
hộp xác nhận; FR-026 và R6 đổi lời từ "không thể tồn tại" sang "không có ích trên kiểu không phải chuỗi".

**D2 (M1, khác giả thuyết ở điểm người dùng thấy).** Index trigram không làm ALTER lỗi và vẫn còn sau khi đích là
`integer` hoặc `json` (Postgres viết lại thành `lower((col)::text)`). FR-026 ghi trigram là "index không thể tồn tại
trên kiểu mới". Chọn:
- (a) Giữ FR-026: web vẫn bỏ trigram trước PATCH khi đích không phải `string`, `text` (nêu trong hộp xác nhận), vì
  `?search=` không tìm chuỗi trên field số [Inference từ cách search của 030, chưa đo]; sửa lời của FR-026 và R6 (không
  còn "không thể tồn tại").
- (b) Nhánh 1: để database giữ index, hộp xác nhận không nêu trigram.

**D3: chủ dự án chọn (a), 2026-12-15.** MariaDB và MySQL 5.7 tính như MySQL 8 (một danh sách `mysql`); FR-004 bỏ
MariaDB khỏi danh sách vendor chưa đo. Ghi nhận: MySQL 5.7 cần `explicit_defaults_for_timestamp=1` thì chính Directus
11.17.4 mới cài được (service `mysql5` của môi trường parity không bật, nên không chạy được ở đó); MariaDB trả 500 thay
vì 400 ở `string`, `text` sang `float` có giá trị không phải số. Test đối chiếu không chạy MariaDB, MySQL 5.7.

**D3 (M9, cột "Dừng": một cặp của bảng cho kết quả khác MySQL 8 trên `maria` hoặc `mysql5`).** MariaDB 11.4: cùng nhóm
ở mọi cặp của bảng, khác mã lỗi và lời báo ở `string`, `text` sang `float` (500 thay vì 400) và cách viết JSON ở `json`
sang `string`, `text` (dữ liệu đúng ở cả hai). MySQL 5.7: Directus 11.17.4 không cài được trên cấu hình mặc định;
với `explicit_defaults_for_timestamp` bật thì giống hệt MySQL 8. Chọn:
- (a) Coi MariaDB và MySQL 5.7 là giống MySQL 8 (cùng nhóm ở mọi cặp): FR-004 bỏ MariaDB khỏi danh sách vendor chưa
  đo, ba bản dùng chung danh sách `mysql` (plan điểm 2); test parity ghi mã lỗi theo vendor.
- (b) Giữ FR-004: MariaDB khóa; khi đó cần biết MariaDB qua API (P-1: thêm `version` vào một câu trả lời, tức sửa API).

### Phần "Tự xử lý" (đã áp 2026-12-15 sau câu trả lời D1–D3, T011)

Nội dung đã áp:
- M11, M12 (FR-009 phương án A): Postgres và MySQL, nhóm 3: `json` → `string` `truncate`; `string`, `text` →
  `decimal` `round_scale`, → `float` `precision`, → `date` `time_part`, → `time` `date_part`, → `dateTime` `timezone`.
  Nhóm 2 của `string`, `text` còn `integer`, `bigInteger`, `boolean`, `json` (`timestamp` thành nhóm 3 theo D1).
  Cập nhật `pairs.json`, FR-009, bảng `loss` của `contracts/web.md`. SQLite không đổi.
- R6: nhánh theo bảng M1; nhánh 3 dùng PATCH riêng; FR-026 thêm danh sách theo vendor (Postgres `json`; MySQL `text`,
  `json`); trigram theo D2.
- M4, M5: không thêm lý do khóa.
- D1: hai loại mất mát `*_timezone`, `date` sang `timestamp` nhóm 3 (FR-009, FR-020, FR-036, contracts/web.md).
- M9: theo D3 (a), FR-004 bỏ MariaDB khỏi danh sách vendor chưa đo; plan điểm 2, contracts/web.md.
- `contracts/tests.md`: điền các dòng "sau M" theo kết quả trên.
- `checklists/data-safety.md` CHK018 có số đo (M1, M5, M11, M12) để chủ dự án duyệt; agent không tick.

## Kết quả lượt 2 (web, 2026-12-15, chạy không người)

- T060 (rà tài liệu cũ): thêm ghi chú `(041: ...)` ở `specs/006-schema-management/spec.md` (US `PATCH /fields` đổi
  kiểu), `specs/016-settings-module/spec.md` (tab Schema: `type`, `length` của field có sẵn),
  `specs/030-collection-indexes/spec.md` (index khi đổi kiểu), `specs/032-environment-sync/contracts/web.md` (probe cho
  thêm `vendor`). `specs/040-system-status/tasks.md` nhắc `useEnvironmentSync` với `available`, vẫn đúng.
  `design-system/docs/component-specs.md` có mục Q-59 (Field type change), ghi chú `describedBy` của BoSelect và slot
  `description` của BoDialog. `deploy/README.md`, `tests/parity/README.md`, `apps/web/src/docs` (ngoài
  `guides/data-model.md`) không có câu nào cần sửa.
- T035: alteration của field đã có viết ở `field-detail/type-change/alteration.ts` (không sửa
  `store/alterations/standard.ts`: `alterations.test.ts` so từng file trong thư mục đó với nguồn Directus). Kiểu do
  alteration interface của Directus (`setTypeForInterface`) đặt khi chọn interface không tính là đổi kiểu: chỉ
  `field.type` admin chọn ở ô Type mới mở luồng đổi kiểu (edge case "chỉ sửa interface").
- Hai sửa lời sau lượt 1 (chờ chủ dự án duyệt, `contracts/web.md`): `type_change_index_failed` thành "kiểu chưa đổi"
  (theo M1 chỉ tạo lại index khi PATCH đổi kiểu bị từ chối); câu `type_change_group2` hiện cả cho cặp nhóm 3 có kiểu gốc
  `string`, `text`.
- A11y (T054, cho chủ dự án duyệt `checklists/a11y.md` CHK005, CHK022): test trình duyệt (chromium) không có vi phạm
  serious/critical của axe ở sáng và tối cho dòng lý do (gray-500 trên nền tint của tab với màu dự án mặc định, gray-400
  trên gray-900), danh sách của ô Type đang mở, hộp xác nhận với mọi khối, lỗi trong drawer và toast index. Dòng lý do là
  chữ ngay sau ô trong thứ tự đọc, nối bằng `aria-describedby`, hiện không cần focus. Không thêm cặp màu ngoài bảng
  tương phản. Hai điều thấy khi test, không sửa trong 041: (1) trong lúc drawer mở, bẫy focus của drawer không cho bàn
  phím tới nút đóng của toast `type_change_index_failed` (toast vẫn trong vùng `role="status"`, không bị `aria-hidden`;
  đóng được bằng bàn phím sau khi đóng drawer); (2) ô giá trị mặc định JSON của tab Schema (CodeMirror) không có nhãn
  (axe `label`) với mọi field `json`, có từ trước 041.
- Không làm được khi chạy không người: T059 (ảnh `docs:shots`: máy không có trình duyệt của Playwright, tải về cần chủ
  dự án cho phép; làm xong cùng ngày sau khi chủ dự án cho phép, xem `tasks.md` T059), T062 (kiểm tay mười một bước, VoiceOver, SC-001 dưới 1 phút, bước Directus
  app). E2E `settings-data-model-field-type.spec.ts` chỉ chạy ở CI `e2e-web` (cùng lý do); test trình duyệt chạy tại máy
  bằng Chromium cài sẵn (CocCoc) qua cấu hình tạm ngoài repo.
- CI 49481380837 (commit b7dc0c09): `quality`, `parity` (Postgres, SQLite, MySQL), `e2e-web` ở cả ba cấu hình xanh; chỉ
  `security` đỏ (GHSA-2mw9-3rwf-qwcg của `tedious`: xanh ở run 49090512319 trước 041, đỏ từ run lượt 1 49451888921; 041
  không đổi dependency). Hai run trước đỏ vì test, không vì code: một lỗi
  không bắt trong test trình duyệt (GET field thô không có câu trả lời giả) và hai bộ chọn sai của E2E mới (tên của ô Type
  là "Type Required" vì nhãn có dấu sao; chữ của mục trong danh sách có khoảng trắng ở đầu).
