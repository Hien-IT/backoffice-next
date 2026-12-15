# Contract: web của 041

Đã đọc 2026-12-15: `design-system/README.md`, `qa/handoff-checklist.md`, `docs/component-specs.md` (quy ước nhãn và
hint `:20`, Select `:136`, Alert `:209`, Modal `:257`, Tooltip `:326`, Q-27 `:1774`, Q-48 `:2092`),
`docs/layout-patterns.md` (đề mục và phần Drawer `:391`). [Unverified: các phần khác của `layout-patterns.md` chưa đọc
lại ở lần này; lượt web đọc trước khi code.] Không dependency mới, không cặp màu mới (kiểm lại bằng test trình duyệt).

Các đoạn code dưới đây là hợp đồng về dạng dữ liệu và chữ ký hàm, không phải code hoàn chỉnh.

Bổ sung khi rà checklist 2026-12-15 (chủ dự án trả lời bốn câu, spec "Clarifications"): dòng lý do của field alias;
cảnh báo cắt chuỗi khi đích là `string` với độ dài dưới 255; dòng "interface hoặc display bị bỏ" trong hộp xác nhận;
lời báo "chưa rõ kết quả" khi không có câu trả lời; thông báo index ở lại tới khi admin đóng.

## Nhận biết API và vendor (FR-001, FR-003, FR-004; research R2)

- `useEnvironmentSync()` (`composables/use-environment-sync.ts`) giữ thêm `vendor` từ câu trả lời của
  `GET /backoffice/sync` mà nó đã gọi:

  ```ts
  export function useEnvironmentSync(): { available: Ref<boolean>; vendor: Ref<string | null>; ready: Promise<boolean> };
  ```

  `vendor` là `data.vendor` khi câu trả lời `ok`, ngược lại `null`. Không thêm probe: probe này chạy một lần
  cho mỗi API trong một phiên mở app, kể cả khi API là Directus (404). Từ 1280 px,
  `modules/settings/components/SettingsNavigation.vue` gọi `useEnvironmentSync()` ở mọi trang Settings, nên mở field
  không gửi thêm gì; dưới 1280 px menu nằm trong drawer đang đóng, nên lần gọi đầu có thể là khi mở field (FR-003,
  chủ dự án chấp nhận 2026-12-15, T071). Probe chưa trả lời hoặc lỗi mạng: `vendor` là `null`, ô khóa. Nơi đang dùng
  `available` (032, 040) không đổi.
- Vendor được mở: `postgres`, `mysql`, `sqlite`. Giá trị khác hoặc `null` → khóa. `mysql` gồm MySQL 8, MySQL 5.7 và
  MariaDB, dùng chung một danh sách: M9 đo hai bản sau cùng nhóm với MySQL 8 ở mọi cặp (D3, chủ dự án chọn (a)
  2026-12-15; P-1 của plan). MariaDB từ chối `string`, `text` sang `float` bằng 500 thay vì 400; lỗi trong drawer hiện
  nguyên văn nên web không cần biết bản.

## Bảng cặp kiểu (FR-008..FR-012; research R1)

- Nguồn: `tests/fixtures/field-type-change/pairs.json`, nội dung đúng FR-009 và FR-011 của spec.
- Web: `field-detail/type-change/pairs.ts`.

  ```ts
  export type TypeChangeVendor = 'postgres' | 'mysql' | 'sqlite';
  export type TypeChangeLoss =
    | 'round' | 'round_scale' | 'precision' | 'truncate'
    | 'time_part' | 'time_part_timezone' | 'date_part' | 'date_part_timezone' | 'timezone';
  export interface TypeChangeTarget { to: Type; group: 1 | 2 | 3; loss?: TypeChangeLoss }
  export function targetsFor(vendor: string | null, from: Type): TypeChangeTarget[]; // [] khi không có
  ```

- `loss` của nhóm 3 (Postgres, MySQL; bản sau số đo lượt 1 và D1, 2026-12-15):

  | Cặp | `loss` |
  |-----|--------|
  | `float`, `decimal` → `integer`, `bigInteger` | `round` |
  | `float`, `string`, `text` → `decimal` | `round_scale` |
  | `integer`, `bigInteger`, `decimal`, `string`, `text` → `float` | `precision` |
  | `text`, `json` → `string` | `truncate` |
  | `dateTime`, `string`, `text` → `date` | `time_part` |
  | `timestamp` → `date` | `time_part_timezone` |
  | `dateTime`, `string`, `text` → `time` | `date_part` |
  | `timestamp` → `time` | `date_part_timezone` |
  | `dateTime` ↔ `timestamp`; `date`, `string`, `text` → `timestamp`; `string`, `text` → `dateTime` | `timezone` |

  Giảm độ dài của `string` dùng `truncate`.

## Lý do khóa (FR-001..FR-005; research R2)

`use-type-change.ts` trả `lock`, lý do đầu tiên đúng theo thứ tự dưới, hoặc `null`:

| `lock` | Khi | Chuỗi |
|--------|-----|-------|
| `api` | `vendor` là `null` (API không trả lời `GET /backoffice/sync`; cũng là trạng thái khi probe chưa trả lời hoặc lỗi mạng) | `type_change_locked_api` |
| `vendor` | vendor ngoài ba vendor được mở | `type_change_locked_vendor` |
| `system` | collection hệ thống (`directus_*`, `backoffice_*`), kể cả field người dùng thêm | `type_change_locked_system` |
| `alias` | field không có cột (`type` là `alias`) | `type_change_locked_alias` |
| `relation` | `localType` khác `standard` và field có cột | `type_change_locked_relation` |
| `primary_key` | `schema.is_primary_key` | `type_change_locked_primary_key` |
| `auto_increment` | `schema.has_auto_increment` | `type_change_locked_auto_increment` |
| `generated` | `schema.is_generated` | `type_change_locked_generated` |
| `no_target` | `targetsFor(vendor, kiểu gốc)` rỗng | `type_change_locked_no_target` |

- Field alias giữ ô chữ "Alias" khóa như hiện nay; dòng lý do `type_change_locked_alias` hiện dưới ô đó (FR-002; bản
  đầu ghi "không có dòng lý do", sửa khi rà checklist).
- Field mới (`editing === '+'`): `lock` không áp dụng; ô Type và ô Length như hiện nay (FR-006).
- Ô Length của field `string` đã có: sửa được khi `lock` là `null` hoặc `no_target` (FR-013); các lý do khác khóa cả ô
  Length, dùng chung dòng lý do của ô Type. Ô Key luôn khóa (FR-007).
- "Kiểu gốc" là kiểu của field trong `fieldsStore` lúc mở drawer, không phải kiểu đang chọn.

## Form (`AdvancedSchema.vue`)

- Ô Type của field đã có: `:disabled="typeDisabled || (isExisting && lock !== null)"`; `:items` là kiểu gốc rồi các kiểu
  đích theo thứ tự của danh sách kiểu trong form tạo field. Field mới: `typeItems` như hiện nay.
- Ô Length: `:disabled="type !== 'string' || (isExisting && !lengthEditable)"`; thêm `:min="1"`.
- Khi `lock` khác `null` ở field đã có: một dòng lý do dưới ô Type (Q-59 câu 1), `id` cố định, nối vào ô Type bằng
  `aria-describedby`, và vào ô Length chỉ khi ô Length cũng khóa. Dòng lý do là chữ thường trong thứ tự đọc; ô khóa
  không cần nhận focus (FR-002).
- Khi kiểu của field đã có đổi (`store/alterations/standard.ts`, chỉ khi `state.editing !== '+'`):
  - `field.meta.special`: như hiện nay (`getSpecialForType`); trên SQLite và đích `timestamp` là `['cast-timestamp']`
    (M7: có cờ thì đọc lại `timestamp`). Luôn gửi, kể cả `null`: test parity của lượt 1 đo thấy `cast-json` còn lại
    trên cột đã đổi sang `string` làm `/fields` đọc lại kiểu `json` ở cả hai app.
  - `field.meta.interface`, `field.meta.options`: `null` khi interface đang chọn không hỗ trợ kiểu mới.
  - `field.meta.display`, `field.meta.display_options`: `null` khi display đang chọn không hỗ trợ kiểu mới.
  - `field.schema.default_value`: `null`.
  - đích `string`: `field.schema.max_length` = 255 nếu kiểu gốc không phải `string`.
  - đích `decimal`, `float`: `numeric_precision` = 10, `numeric_scale` = 5 nếu kiểu gốc không phải `decimal`, `float`.
  - Chọn lại kiểu gốc: các giá trị trên trở về giá trị gốc của field (FR-018).

## Thay đổi đang chờ và payload (research R3, R7)

```ts
// getter của field detail store; null khi field mới hoặc khi kiểu và độ dài bằng bản gốc
pendingTypeChange: null | {
  from: Type; to: Type;                     // bằng nhau khi chỉ đổi độ dài
  lengthFrom: number | null; lengthTo: number | null;
  group: 1 | 2 | 3 | null;                  // null khi chỉ đổi độ dài
  loss: TypeChangeLoss | null;              // của cặp; 'truncate' khi giảm độ dài, hoặc khi đích là string, kiểu gốc
                                            // không phải string và độ dài dưới 255 (FR-014)
  defaultDropped: unknown;                  // mặc định gốc khi nó khác null và giá trị gửi đi là null; ngược lại undefined
  metaDropped: ('interface' | 'display')[]; // cái đang có trên field gốc, không hợp kiểu mới, admin chưa chọn cái mới
}
```

`typeChangePayload(fieldUpdates, original)` trả body của PATCH: `fieldUpdates` cộng `type` (kiểu đích) và `schema` luôn
có mặt; `schema.max_length` khi đích là `string`; `schema.numeric_precision` và `schema.numeric_scale` khi đích là
`decimal` hoặc `float`; `schema.default_value` (`null` hoặc giá trị admin nhập). Không gửi khóa nào của `schema` mà admin
không đổi và 041 không cần (unique, index, nullable giữ theo cột cũ ở API).

## Hộp xác nhận (FR-019..FR-023, FR-026)

Mở khi admin bấm lưu và `pendingTypeChange` khác `null`. Nội dung, theo thứ tự:

1. Tiêu đề: `type_change_title` (đổi kiểu) hoặc `type_change_length_title` (chỉ đổi độ dài), có tên field.
2. Dòng "cũ → mới": tên kiểu cũ và kiểu mới (tên hiển thị của kiểu như trong ô Type); khi độ dài đổi, thêm độ dài cũ và
   mới. Mũi tên là icon trang trí, trình đọc màn hình đọc `type_change_to`.
3. Luôn có: `type_change_structure` (bảng bị sửa cấu trúc khi đang có dữ liệu, database ép dữ liệu cũ, không hoàn tác
   được trong app, bảng lớn có thể bị khóa trong lúc chạy).
4. Nhóm 2: `type_change_group2` (database từ chối nếu có giá trị không đổi được, khi đó không gì thay đổi). Đây không
   phải cảnh báo mất dữ liệu (FR-020). Sửa ở lượt 2 (2026-12-15, chờ chủ dự án duyệt): câu này cũng hiện cho cặp nhóm 3
   có kiểu gốc `string` hoặc `text` (database cũng có thể từ chối các cặp đó, ví dụ `text` sang `string` trên MySQL),
   không thêm bố cục mới.
5. `loss` khác `null` (nhóm 3, giảm độ dài, hoặc trường hợp của FR-014): một khối cảnh báo mất dữ liệu với chuỗi
   `type_change_loss_<loss>`.
6. `defaultDropped` khác `undefined`: `type_change_default_dropped` kèm giá trị mặc định cũ.
7. `metaDropped` không rỗng: `type_change_interface_dropped`, `type_change_display_dropped` (FR-016).
8. Có index bị bỏ hẳn (FR-026): `type_change_indexes_dropped` và tên từng index trong `code` (cách của hộp xóa field,
   Q-48).
9. Nút: Hủy (được focus khi mở), rồi nút danger `type_change_confirm` hoặc `type_change_length_confirm`.

Hủy hoặc Esc: đóng hộp, không request nào, form giữ nguyên lựa chọn. Hộp không đếm dòng và không gọi API để kiểm trước
(FR-022).

## Luồng lưu (FR-024..FR-031; research R6, R7)

Sau khi admin xác nhận, `save()` của store chạy lần lượt; `saving` là `true` suốt quá trình và nút lưu không bấm lại
được (FR-031):

1. Bỏ các index của FR-026 (M1, research R6): unique và index thường của field bằng một `PATCH /fields/:collection/:field`
   riêng với `schema.is_unique: false`, `schema.is_indexed: false` (gộp vào PATCH đổi kiểu thì database vẫn từ chối,
   M1); index của 030 (ghép, trigram) bằng `DELETE`. Các index khác giữ nguyên (nhánh 1: database giữ chúng).
2. `PATCH /fields/:collection/:field` với `typeChangePayload`.
3. Kiểm câu trả lời: `type` bằng kiểu đích, và `schema.max_length` bằng độ dài mong muốn khi đích là `string`. Khác →
   lỗi `type_change_not_applied`.
4. Không có bước tạo lại sau khi đổi thành công (M1: nhánh 1 trên ba vendor). Chỉ khi bước 2 lỗi, web tạo lại các
   index đã bỏ ở bước 1: unique và index thường bằng `PATCH /fields`; index của 030 bằng
   `POST /backoffice/collections/:collection/indexes` với cùng `fields`, `type`, `unique` (tạo lần lượt: hai job trigram
   cùng lúc trên database chưa có `pg_trgm` làm một job `failed`, research "Kết quả đo lượt 1").
5. Các bước còn lại của `save()` hiện có, `fieldsStore.hydrate`, tải lại thẻ Indexes (`useCollectionIndexes().load()`).
6. Drawer đóng, về danh sách field, như lần lưu thường.

Lỗi:

| Bước lỗi | Trạng thái sau đó | Giao diện |
|----------|-------------------|-----------|
| 1 | Kiểu cũ; web tạo lại các index đã bỏ, kể cả index mà lệnh bỏ không nhận được câu trả lời (có thể đã bị bỏ) | Drawer mở; lỗi `type_change_refused` kèm thông báo của API; index không tạo lại được thì báo tên như dòng 4 (index vẫn còn thì lý do là "Index already exists") |
| 2 (400 hoặc 500) | Kiểu cũ, dữ liệu cũ (Postgres, MySQL: đo 2026-12-15); web tạo lại các index đã bỏ ở bước 1 | Drawer mở với lựa chọn của admin; `type_change_refused` kèm thông báo của database; `fieldsStore` đã hoàn lại kiểu cũ |
| 3 | Theo database | Drawer mở; `type_change_not_applied` |
| 4 (tạo lại sau khi bước 2 lỗi; theo M1 không còn ca tạo lại sau khi kiểu đã đổi) | Kiểu cũ; các index khác vẫn tạo tiếp | Drawer mở; thông báo index chưa tạo lại kèm tên index và lý do, với `persist: true` (thông báo thường tự mất sau 3 giây, `composables/use-notices.ts:45`); index của 030 lỗi ở job nền hiện `failed` ở thẻ Indexes; unique và index thường thấy ở tab Schema. Lượt 2 sửa lời của `type_change_index_failed` thành "kiểu chưa đổi" (xem "Chuỗi mới"). |
| Không có câu trả lời (hết thời gian chờ, mất kết nối) ở bước 2 | Chưa rõ; database có thể vẫn đang chạy | Drawer mở; `type_change_unknown`; web đọc lại field (`fieldsStore.hydrate`) khi gọi được API; không báo thành công, không báo `type_change_refused` (FR-031) |

Lần lưu không có `pendingTypeChange` giữ nguyên hành vi hiện có (kể cả khi lỗi).

## Recipe Q-59: đổi kiểu của field đã có (design owner duyệt 2026-12-15, bốn câu theo đề xuất, Nguyên tắc XII)

Phần dùng nguyên recipe có sẵn: Select và Input khóa (`FIELD_DISABLED`), hint nối bằng `aria-describedby`, BoDialog theo
Modal với Hủy trước rồi nút danger (Q-27, Q-48), BoNotice `warning` và `danger` (Alert), tên index trong `code` với
`wrap-anywhere` (Q-48). Bốn điểm dưới đây chưa có recipe; mỗi câu làm theo cột "Đề xuất"; lượt web chép recipe vào
`design-system/docs/component-specs.md` trước khi code.

| # | Câu hỏi | Đề xuất | Phương án khác |
|---|---------|---------|----------------|
| 1 | Lý do khóa của ô Type và ô Length hiện ở đâu? | Một dòng chữ dưới ô Type, cùng kiểu chữ với ghi chú của ô Key (`mt-1 block text-theme-xs text-gray-500 dark:text-gray-400`), nối bằng `aria-describedby`; không icon, không màu trạng thái | BoNotice `normal` ở đầu tab Schema; tooltip (không được là nơi duy nhất, `component-specs.md:336`) |
| 2 | Danh sách của ô Type ở field đã có trình bày thế nào? | Danh sách phẳng: kiểu hiện tại đứng đầu, rồi các kiểu đích theo thứ tự của form tạo field; không nhãn nhóm, không dấu hiệu rủi ro trong danh sách (rủi ro nằm ở hộp xác nhận) | Ba nhóm có nhãn theo recipe "Select groups" (an toàn, database kiểm, mất dữ liệu) |
| 3 | Hộp xác nhận bố cục thế nào? | BoDialog (Modal): dòng "cũ → mới" là hai tên kiểu trong `code` với icon `arrow_forward` ở giữa; mục 3 và 4 là chữ thường (`text-sm text-gray-500 dark:text-gray-400`); mục 5 là BoNotice `warning`; mục 6, 7 và 8 là BoNotice `danger` chung một khối khi có; nút danger | Mọi mục trong một BoNotice `danger` dạng danh sách; hoặc mục 5 là `danger` |
| 4 | Lỗi của database khi lưu hiện ở đâu, và thông báo index không tạo lại được hiện thế nào? | Lỗi: BoNotice `danger` (`role="alert"`) ở đầu phần nội dung của drawer, thấy ở mọi tab, tiêu đề là chuỗi của feature, bên dưới là thông báo của database trong khối `font-mono text-theme-xs` cao tối đa 8rem, cuộn được, `wrap-anywhere`; mất khi lưu lại hoặc khi đổi kiểu. Index: toast lỗi của `NoticeStack` (D-172) có tên index, như `index_failed_notice` của 030, nhưng ở lại tới khi admin đóng | Lỗi ở hộp lỗi chung hiện có (`showUnexpectedError`) nhưng drawer vẫn mở; index: BoNotice ở trang danh sách field |

Câu chưa hỏi vì đã có tiền lệ: hộp mở chồng lên drawer field dùng `BoDialog` như các hộp khác mở từ drawer
(tiền lệ: `components/drawers/DrawerItem.vue` dùng `BoDialog` cho hộp hỏi bỏ thay đổi). Yêu cầu: bẫy focus trong hộp,
Esc chỉ đóng hộp, focus trả về nút lưu của drawer; test trình duyệt kiểm cả ba.

## Chuỗi mới (`lang/overlay/en-US.ts`, `vi-VN.ts`; duyệt 2026-12-15 cùng Q-59)

Khóa phẳng (overlay không nhận khóa lồng). Không chuỗi nào có chữ Directus.

| Khóa | en-US | vi-VN |
|------|-------|-------|
| `type_change_locked_api` | The type cannot be changed with this API. | API đang dùng không hỗ trợ đổi kiểu. |
| `type_change_locked_vendor` | Changing the type is not available on this database yet. | Chưa hỗ trợ đổi kiểu trên database này. |
| `type_change_locked_system` | Fields of system collections keep their type. | Field của collection hệ thống không đổi kiểu được. |
| `type_change_locked_alias` | This field has no column in the database, so it has no data type to change. | Field này không có cột trong database nên không có kiểu dữ liệu để đổi. |
| `type_change_locked_relation` | The type of a relational field follows its relationship. | Kiểu của field quan hệ theo quan hệ của nó. |
| `type_change_locked_primary_key` | The type of the primary key cannot be changed. | Không đổi được kiểu của khóa chính. |
| `type_change_locked_auto_increment` | The type of an auto-increment field cannot be changed. | Không đổi được kiểu của field tự tăng. |
| `type_change_locked_generated` | The type of a generated column cannot be changed. | Không đổi được kiểu của cột generated. |
| `type_change_locked_no_target` | This type cannot be changed to another type on this database. | Kiểu này không có kiểu đích trên database này. |
| `type_change_title` | Change the type of "{field}"? | Đổi kiểu của field "{field}"? |
| `type_change_length_title` | Change the length of "{field}"? | Đổi độ dài của field "{field}"? |
| `type_change_to` | to | thành |
| `type_change_length_value` | length {length} | độ dài {length} |
| `type_change_structure` | This changes the structure of a table that holds data. The database converts the existing values, and the change cannot be undone here. A large table can be locked while it runs. | Thao tác này sửa cấu trúc của bảng đang có dữ liệu. Database tự chuyển các giá trị đã có và không hoàn tác được tại đây. Bảng lớn có thể bị khóa trong lúc chạy. |
| `type_change_group2` | If a value cannot be converted, the database refuses the change and nothing changes. | Nếu có giá trị không chuyển được, database từ chối và không gì thay đổi. |
| `type_change_loss_round` | Values are rounded to whole numbers. | Giá trị bị làm tròn thành số nguyên. |
| `type_change_loss_round_scale` | Values are rounded to the scale of the new type. | Giá trị bị làm tròn theo scale của kiểu mới. |
| `type_change_loss_precision` | Large or very precise numbers can lose precision. | Số lớn hoặc số có nhiều chữ số có thể mất độ chính xác. |
| `type_change_loss_truncate` | Text longer than the new length is cut off, or the database refuses the change. | Chuỗi dài hơn độ dài mới bị cắt, hoặc database từ chối thay đổi. |
| `type_change_loss_time_part` | The time part of every value is lost. | Phần giờ của mọi giá trị bị mất. |
| `type_change_loss_time_part_timezone` | The time part of every value is lost. The date is taken in the time zone of the database connection and can shift by a day. | Phần giờ của mọi giá trị bị mất. Ngày được lấy theo múi giờ của kết nối database và có thể lệch một ngày. |
| `type_change_loss_date_part` | The date part of every value is lost. | Phần ngày của mọi giá trị bị mất. |
| `type_change_loss_date_part_timezone` | The date part of every value is lost. The time is taken in the time zone of the database connection and can shift. | Phần ngày của mọi giá trị bị mất. Giờ được lấy theo múi giờ của kết nối database và có thể lệch. |
| `type_change_loss_timezone` | Values are read in the time zone of the database connection and can shift. | Giá trị được hiểu theo múi giờ của kết nối database và có thể lệch. |
| `type_change_default_dropped` | The current default value ({value}) is removed. | Giá trị mặc định hiện tại ({value}) bị bỏ. |
| `type_change_interface_dropped` | The current interface does not fit the new type and is removed. | Interface hiện tại không hợp kiểu mới và bị bỏ. |
| `type_change_display_dropped` | The current display does not fit the new type and is removed. | Display hiện tại không hợp kiểu mới và bị bỏ. |
| `type_change_indexes_dropped` | These indexes cannot exist on the new type or are of no use on it, and are deleted: | Các index sau không tồn tại được hoặc không có ích trên kiểu mới và bị xóa: |
| `type_change_confirm` | Change Type | Đổi kiểu |
| `type_change_length_confirm` | Change Length | Đổi độ dài |
| `type_change_refused` | The database refused the change. The field keeps its type. | Database từ chối thay đổi. Field giữ kiểu cũ. |
| `type_change_database_message` | Message from the database | Thông báo của database |
| `type_change_not_applied` | The type was not changed. | Kiểu chưa được đổi. |
| `type_change_unknown` | No answer was received. The database may still be changing the table. Open the field again to see its current type. | Chưa nhận được câu trả lời. Database có thể vẫn đang đổi bảng. Mở lại field để xem kiểu hiện tại. |
| `type_change_index_failed` | The type was not changed, and this index could not be created again: {name}. {error} | Kiểu chưa đổi, và index này chưa tạo lại được: {name}. {error} |

`type_change_loss_truncate` nêu cả hai kết quả vì đo 2026-12-15: Postgres cắt, MySQL từ chối (SQLite giữ chuỗi dài
hơn, M5; SQLite không có nhóm 3, câu chỉ hiện khi giảm độ dài, tài liệu ghi). Hai khóa `*_timezone` và lời mới của
`type_change_indexes_dropped` thêm sau D1, D2 (chủ dự án chọn (a) 2026-12-15): 35 khóa (FR-036).
Sửa sau lượt 1 (lượt 2, 2026-12-15, chờ chủ dự án duyệt): lời của `type_change_index_failed` trước đây là "The type was
changed, but ..." / "Kiểu đã đổi, nhưng ...", sai cho ca duy nhất còn lại theo M1 (PATCH đổi kiểu bị từ chối, index đã
bỏ được tạo lại); giữ khóa, sửa lời, vẫn 35 khóa.

## Truy cập (FR-002, FR-021; SC-008)

- Dòng lý do khóa: chữ thường luôn hiện, trong thứ tự đọc, ngay sau ô; ô khóa không cần nhận focus để đọc được lý do
  (FR-002). Nối thêm bằng `aria-describedby`: `BoSelect` đặt attribute lạ lên `div` bọc ngoài (`components/BoSelect.vue:114`),
  không lên trigger, nên thêm prop `describedBy` cho trigger như `BoCombobox` đã có (`components/BoCombobox.vue:73`).
- Tên truy cập của hộp xác nhận là tiêu đề (có tên field); phần mô tả của hộp là dòng "cũ thành mới" và câu
  `type_change_structure`; hai nút có nhãn bằng chữ.
- Hộp xác nhận: bẫy focus, Esc đóng, focus trả về nút lưu (Reka, BoDialog); nút Hủy được focus khi mở; khối cảnh báo
  không chỉ dùng màu (có icon của BoNotice và chữ).
- Lỗi trong drawer: `role="alert"`; focus không bị chuyển đi; khối thông báo của database là vùng cuộn có
  `tabindex="0"` và nhãn `type_change_database_message` để cuộn được bằng bàn phím.
- Trạng thái đang lưu: nút lưu của drawer và nút xác nhận dùng `loading` của `BoButton` (`aria-busy`, không bấm lại
  được, `components/BoButton.vue:132`).
- Khi chọn kiểu mới, form bỏ mặc định, interface, display không hợp mà không có vùng live (như các alteration của
  form hiện nay); hộp xác nhận là nơi nêu các thay đổi đó bằng chữ trước khi lưu (FR-016, FR-017).
- Thông báo index chưa tạo lại: toast `persist` trong `NoticeStack` (`role="status"`, `aria-live="polite"`,
  `components/NoticeStack.vue:63`), đóng bằng nút của nó; sau khi đóng, trạng thái còn thấy ở thẻ Indexes
  và tab Schema (FR-027).
- Hộp và lỗi trong drawer dùng được ở cửa sổ rộng 375 px: nội dung dài xuống dòng (`wrap-anywhere`), không cuộn ngang.
- Sáng và tối, AA: kiểm bằng axe trong test trình duyệt; không thêm cặp màu ngoài bảng tương phản.

## Đối chiếu `qa/handoff-checklist.md`, phần Accessibility (rà checklist 2026-12-15)

| Điểm của handoff-checklist | Dòng lý do | Hộp xác nhận | Lỗi trong drawer |
|----------------------------|------------|--------------|------------------|
| Cặp màu có trong bảng tương phản | `gray-500` trên nền trắng, `gray-400` ở tối: có trong bảng; trên nền tint của tab [Unverified: axe kiểm] | recipe Modal, Alert có sẵn | recipe Alert có sẵn; khối `font-mono` dùng màu chữ của Alert |
| Bàn phím, `FOCUS`, Esc, focus trả về | không có phần tử tương tác | Hủy được focus khi mở, Esc đóng, focus về nút lưu | vùng cuộn nhận focus (`FOCUS`) |
| Bẫy focus trong dialog | không áp dụng | có (BoDialog) | không áp dụng |
| Nhãn, hint, lỗi nối với control; trạng thái không chỉ bằng màu | `aria-describedby`; là chữ | tiêu đề, mô tả; cảnh báo có icon và chữ | `role="alert"`; có tiêu đề bằng chữ |
| `prefers-reduced-motion` | không có chuyển động mới | chuyển động của BoDialog có sẵn | không có chuyển động mới |
| UI sweep | không thuộc form fixture; có test trình duyệt riêng | test trình duyệt riêng (`TypeChangeDialog.browser.test.ts`) | test trình duyệt riêng |

## Không đổi

- Form tạo field (FR-006): danh sách kiểu, alteration cho `editing === '+'`, snapshot test hiện có.
- Ô Key, ô precision và scale, các ô nullable, unique, index của field đã có.
- Directus app; trang của Backoffice app khi API là Directus (SC-009).
