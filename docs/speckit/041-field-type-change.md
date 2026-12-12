# 041: Đổi kiểu dữ liệu của field đã có trên giao diện Data Model

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-13 từ câu hỏi của chủ dự án ("tạo field xong đổi kiểu dữ liệu được không", "có thể thêm lên giao
diện không"); chưa chạy lệnh nào, chủ dự án chưa chọn làm. Mọi dòng ở bảng cuối file là đề xuất, chưa câu nào được chốt.
Phần "Kết quả đo" là số đo thật ngày 2026-12-13 trên API Backoffice (SQLite và Postgres 16); phần "Ghi chú" là đọc code
cùng ngày. Thư mục: `specs/041-field-type-change/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn
lại". Không sửa constitution: màn hình khác Directus app ghi là khác biệt theo Nguyên tắc X từ D-234 (D-233 đã dùng
2026-12-12), như các thay đổi giao diện D-193..D-233. Không dependency mới, không migration, không biến môi trường mới.
Recipe design-system kế tiếp là Q-59 (Q-58 dùng ở 040).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus app khóa ô Type của field đã có
  (`directus/app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-schema.vue:357`).
  Backoffice mở ô này: khác biệt màn hình D-234.
- API không đổi: `PATCH /fields/:collection/:field` đã nhận `type` mới (port của `FieldsService.updateField`).
  [Unverified] Directus 11.17.4 trả lời giống Backoffice ở route này: chưa đo, lượt 1 đo bằng parity.
- DB dùng chung: cột bị đổi kiểu ở Backoffice thì Directus thấy kiểu mới qua schema cache dùng chung (kênh
  `schemaChanged`). [Inference] Từ cách 006 xóa cache sau `updateField`; lượt 1 kiểm bằng parity.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 041, D-234)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web
`apps/web/src/modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue` (điều kiện khóa ô Type),
store `field-detail/store/index.ts` (gửi kèm `schema` khi kiểu đổi, hộp xác nhận trước khi lưu). Không chạm:
`fields.service.ts`, các alteration (`store/alterations/*.ts` là bản port nguyên văn), relations, permissions, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/041-field-type-change và đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Feature 041: đổi kiểu dữ liệu của field đã có trên giao diện Data Model. Bối cảnh: ở Settings > Data Model, ô Type của field đã tồn tại bị khóa, giống Directus app; muốn đổi kiểu phải gọi API bằng tay. API PATCH /fields/:collection/:field đã nhận type mới và đổi kiểu cột (đo 2026-12-13 trên SQLite và Postgres 16, bảng kết quả ở docs/speckit/041-field-type-change.md): body phải có key schema, nếu không API trả 200 mà không đổi gì; Postgres ép dữ liệu cũ và từ chối khi có dòng không ép được (500, cột và dữ liệu giữ nguyên), số thực bị làm tròn, text sang string bị cắt còn 255 ký tự mà không báo lỗi, timestamp sang date mất phần giờ; SQLite luôn trả 200 nhưng để lại dữ liệu sai kiểu; đổi sang hoặc từ alias trả 400; meta của field (interface, display, options) không tự đổi. Mục tiêu: 1. Admin mở field thường đã có trong Data Model, chọn kiểu khác ở ô Type của tab Schema và lưu; cột đổi kiểu, dữ liệu cũ được DB ép sang kiểu mới. 2. Chỉ field thường: không mở cho field alias (o2m, m2m, m2a, translations, presentation, group), khóa chính, field quan hệ (m2o, file), field hệ thống của collection directus_*, cột generated. 3. Khi kiểu đổi, interface, display và special không còn hợp kiểu mới bị bỏ như ở form tạo field; người dùng chọn lại trước khi lưu. Các ô phụ của Schema (độ dài, precision, scale, giá trị mặc định) theo kiểu mới như ở form tạo field. 4. Trước khi lưu có hộp xác nhận nêu kiểu cũ, kiểu mới và rủi ro mất dữ liệu của cặp kiểu đó (làm tròn, cắt chuỗi, mất phần giờ, bảng bị sửa cấu trúc khi đang có dữ liệu); nút xác nhận là hành động nguy hiểm. 5. Khi DB từ chối (dữ liệu không ép được, số vượt khoảng), form báo lỗi rõ ràng, field giữ kiểu cũ, drawer vẫn mở để sửa. 6. Lưu thành công thì danh sách field, trang Content và các form dùng field đó hiện theo kiểu mới mà không phải tải lại trang. 7. Khi API là Directus (cấu hình proxy-directus của E2E) ô Type vẫn khóa như hiện nay. 8. Không có quyền admin thì không vào được Data Model như hiện nay; không thêm quyền mới. Giới hạn ghi rõ trong spec: việc ép dữ liệu do DB quyết định, Backoffice không kiểm trước từng dòng; trên SQLite dữ liệu không ép được vẫn nằm lại trong cột; bảng lớn có thể bị khóa trong lúc đổi kiểu. API: không route mới, không đổi câu trả lời của /fields. Khác biệt với Directus ghi từ D-234, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-234 ô Type của field thường đã có sửa được ở Backoffice app (Directus app khóa), loại doc. Parity: cùng một PATCH đổi kiểu trả lời giống nhau ở Directus và Backoffice trên Postgres, SQLite, MySQL (ca ép được, ca không ép được, ca alias, ca thiếu schema); sau khi một app đổi kiểu, app kia đọc /fields và /items thấy kiểu mới. E2E: settings-data-model-field-type.spec.ts ở ba cấu hình (proxy-api: đổi string sang integer với dữ liệu ép được, thấy hộp xác nhận, lưu, trang Content hiện số; ca dữ liệu không ép được thấy lỗi và kiểu cũ còn nguyên; proxy-directus: ô Type khóa). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Data Model của docs (033) có mục mới ở hai ngôn ngữ. Ngoài phạm vi: đổi tên field (key), đổi kiểu khóa chính, đổi kiểu field quan hệ, kiểm trước từng dòng dữ liệu (dry run), tự sao lưu cột cũ, hoàn tác, đổi kiểu hàng loạt nhiều field, đổi kiểu không khóa bảng, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Hỏi nếu spec chưa rõ: trên SQLite có mở không (đề xuất có, hộp xác nhận nêu rõ dữ liệu không ép được vẫn nằm lại; phương án khác: ẩn trên SQLite, khi đó web phải biết vendor của DB); khi API là Directus có mở không (đề xuất không: chỉ mở khi API là Backoffice, như các tính năng riêng khác; phương án khác: mở ở cả hai nếu parity lượt 1 cho thấy hai API trả lời giống nhau); danh sách kiểu đích (đề xuất: mọi kiểu của form tạo field thường, DB quyết định ép được hay không; phương án khác: chỉ các cặp đã đo là không mất dữ liệu); lỗi 500 kèm câu SQL của DB khi dữ liệu không ép được (đề xuất: API giữ nguyên như Directus, web hiện lời báo dễ hiểu kèm thông báo của DB; phương án khác: API đổi thành 400, là một khác biệt D-234.x); field có unique, index thường hay index của 030 có được đổi kiểu không (đề xuất: có nếu lượt 1 đo thấy index còn sau khi đổi, nếu không thì khóa và nêu lý do ở title của ô). Mặc định không hỏi, ghi vào spec: hộp xác nhận dùng lời cảnh báo theo nhóm cặp kiểu (số sang số, chuỗi sang kiểu khác, ngày giờ sang ngày), không đếm dòng bị ảnh hưởng; không ghi activity riêng ngoài revision mà /fields đã ghi. Ghi "Clarifications" vào spec; D-234.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-234+ và recipe Q-59)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Phần chung FE như mục 7; phần BE chỉ có test, không sửa code API. Đọc trước: apps/web/src/modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue (ô Type khóa bởi `typeDisabled || isExisting` ở :383, typeDisabled = localType khác standard, isAlias, isPrimaryKey, isGenerated từ :155), field-detail/store/index.ts (save ở :226 gửi this.fieldUpdates qua fieldsStore.upsertField ở :270: chỉ phần đã đổi), field-detail/store/alterations/standard.ts (khi field.type đổi: setSpecialForType và bỏ interface không hợp kiểu) và alterations/global.ts (resetSchema, setTypeForInterface), apps/web/src/stores/fields.ts (upsertField, cập nhật store sau khi lưu), apps/web/src/composables/use-collection-indexes.ts (probe Backoffice của 030 trên cùng trang) và use-environment-sync.ts (probe admin của 032), apps/api/src/services/fields.service.ts (updateField từ :505; alias bị từ chối ở :540; chỉ ALTER khi body có schema ở :549 và schema khác cột hiện có; addColumnToTable từ :915; lỗi DB qua translateDatabaseError), directus/app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-schema.vue:357 (bản gốc khóa ô), design-system/docs/component-specs.md (hộp xác nhận hành động nguy hiểm, BoSelect disabled kèm lý do, BoNotice trong drawer), apps/web/src/docs/content/guides/data-model.md và bản en, bảng "Kết quả đo" ở docs/speckit/041-field-type-change.md. Quyết định kỹ thuật cần ghi ở plan: 1. Điều kiện mở ô Type: field đã có, localType standard, có schema (không alias), không khóa chính, không generated, không thuộc collection hệ thống, không có relation trỏ từ field này (m2o, file), API là Backoffice (chọn probe có sẵn, không thêm route; ghi lý do chọn probe nào). Mỗi lý do khóa có lời giải thích đọc được bằng bàn phím và screen reader. 2. Payload: khi field.type nằm trong fieldUpdates thì luôn gửi key schema (ít nhất {}), kèm max_length, numeric_precision, numeric_scale, default_value theo kiểu mới; đo xem schema cũ còn lại trong payload có làm ALTER sai không (ví dụ max_length 255 gửi kèm kiểu integer). 3. Hộp xác nhận: chỉ hiện khi kiểu của field đã có thay đổi; nội dung theo nhóm cặp kiểu lấy từ bảng kết quả đo; nếu design-system thiếu recipe thì ghi câu hỏi mở Q-59 chứ không tự chọn. 4. Lỗi: 400 và 500 của PATCH hiện trong drawer, kiểu cũ trong store giữ nguyên, không đóng drawer; lời báo không dùng chữ Directus. 5. Sau khi lưu: fieldsStore cập nhật, các trang đang mở đọc kiểu mới; kiểm preset của collection có sort hoặc filter trên field đó còn chạy không (bài học D-227: preset sort theo field đã xóa trả 403). 6. Lượt 1 đo và ghi vào research.md: field có unique, index thường, index ghép và trigram của 030 sau khi đổi kiểu trên Postgres, SQLite, MySQL; MySQL với các cặp ở bảng kết quả đo; Directus 11.17.4 với cùng các request; thời gian khóa bảng trên seed 10 triệu dòng của benchmark (một lần, không thêm case benchmark). 7. Parity tests/parity/src/schema/field-type-change.test.ts trên ba vendor: cùng request ở hai app, so status, kiểu đọc lại từ /fields, dữ liệu đọc lại từ /items; đổi ở một app rồi đọc ở app kia; ca thiếu schema trả 200 và không đổi gì. 8. E2E apps/web-e2e/src/settings-data-model-field-type.spec.ts ở ba cấu hình, collection tạo riêng mỗi lần chạy, allowed-paths không đổi (PATCH /fields đã có). 9. Unit: AdvancedSchema (các điều kiện khóa), store (payload có schema khi kiểu đổi, hộp xác nhận chặn save), test trình duyệt cho hộp xác nhận (a11y, bàn phím, sáng và tối). 10. Docs 033: mục mới trong guides/data-model.md (vi và en) với bảng rủi ro theo cặp kiểu, ảnh bằng docs:shots. Kết quả: research.md (số đo), contracts (luồng web, không OpenAPI mới), quickstart.md; không data-model.md mới vì không bảng, không cột.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. data-safety: mỗi cặp kiểu có rủi ro mất dữ liệu đều có lời cảnh báo trong hộp xác nhận; yêu cầu nêu rõ điều gì xảy ra khi DB từ chối và khi SQLite không ép được; khóa chính, field quan hệ, field hệ thống, alias, generated đều có yêu cầu khóa và lý do; không yêu cầu nào hứa điều chưa đo. api-compat: /fields giống Directus ở mọi ca của parity, D-234.x ghi đủ trong bảng FR-101, Directus cùng DB đọc đúng kiểu mới sau khi Backoffice đổi, khi API là Directus ô Type khóa. a11y: hộp xác nhận và lý do khóa ô dùng được bằng bàn phím, có nhãn, đạt AA ở sáng và tối.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Chia hai lượt: lượt 1 đo và parity (script đo unique/index/MySQL/Directus/bảng lớn ghi vào research.md, parity schema/field-type-change.test.ts trên Postgres, SQLite, MySQL, bảng D-234; không sửa code API); lượt 2 web (điều kiện khóa ô Type, payload có schema, hộp xác nhận theo Q-59, lỗi trong drawer, strings en-US/vi-VN, unit và test trình duyệt, E2E ba cấu hình, docs guides/data-model.md vi và en, ảnh docs:shots). Nếu lượt 1 đo ra kết quả khác đề xuất của spec (index mất sau khi đổi, Directus trả lời khác) thì dừng, báo chủ dự án trước lượt 2. Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Lượt 1: đo và parity (đo field có unique/index, MySQL, Directus 11.17.4, bảng lớn; ghi số vào research.md; parity schema/field-type-change.test.ts trên ba vendor; bảng D-234). Không sửa code trong apps/api. Kết quả khác đề xuất của spec thì dừng và báo. Chạy lint và parity schema trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Lượt 2: Web (mở ô Type theo điều kiện của plan, payload có schema khi kiểu đổi, hộp xác nhận Q-59, lỗi trong drawer, overlay en-US/vi-VN) với unit, test trình duyệt, E2E ba cấu hình và a11y; mục mới trong docs guides/data-model.md (vi và en), ảnh docs:shots; comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 041, D-234)`; cập nhật spec 006/016 ghi chú "(041: ...)" ở phần /fields và form field; cập nhật CLAUDE.md; đóng spec (Status, D-234.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau một lượt implement khi nghi còn phần chưa làm; lệnh so
code với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Lượt 1 không sửa code trong apps/api: thiếu số đo hay thiếu ca parity thì thêm task đo, không thêm task sửa API.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (mọi dòng là đề xuất của Claude ngày 2026-12-13, chưa câu nào được chốt):

| Câu hỏi                          | Đề xuất                                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Làm không                        | Chưa chọn                                                                                            |
| Field nào được đổi kiểu          | Field thường; không alias, khóa chính, quan hệ (m2o, file), hệ thống, generated                      |
| SQLite                           | Mở, hộp xác nhận nêu rõ dữ liệu không ép được vẫn nằm lại trong cột                                  |
| API là Directus                  | Ô Type khóa như hiện nay; xét lại sau khi parity lượt 1 có số đo                                     |
| Kiểu đích                        | Mọi kiểu của form tạo field thường; DB quyết định ép được hay không                                  |
| Lỗi 500 kèm câu SQL              | API giữ như Directus; web hiện lời báo dễ hiểu kèm thông báo của DB                                  |
| Field có unique hoặc index       | Theo số đo của lượt 1                                                                                |
| Sửa API                          | Không                                                                                                |
| Hộp xác nhận                     | Lời cảnh báo theo nhóm cặp kiểu, không đếm dòng bị ảnh hưởng; recipe Q-59 nếu design-system thiếu    |
| D-234                            | Chờ duyệt sau `/speckit.plan`                                                                        |

## Kết quả đo (2026-12-13)

Cách đo: hai API Backoffice dựng riêng từ `apps/api/dist` (build 2026-12-12 02:33, trước commit 61f21886; commit đó
không chạm nhánh alter của `fields.service.ts`), một trên SQLite, một trên Postgres 16 (`postgres:16-alpine`); mỗi field
có 2 dòng dữ liệu và 1 dòng null; request `PATCH /fields/<collection>/<field>` với body `{"type": "<kiểu mới>",
"schema": {}}`; đọc lại bằng `GET /fields` và `GET /items`. Script đo nằm ở scratchpad của session, không commit: lượt 1
viết lại thành test parity.

Body chỉ có `type`, không có `schema`: 200 ở cả hai DB, kiểu và dữ liệu không đổi (mọi cặp kiểu).

| Đổi kiểu                                  | Postgres 16                                | SQLite                                        |
| ----------------------------------------- | ------------------------------------------ | --------------------------------------------- |
| string → integer (`"12"`, `"003"`)        | 200, `12`, `3`                             | 200, `12`, `3`                                |
| string → integer (có `"abc"`)             | 500 kèm câu SQL, không đổi gì              | 200, `"abc"` vẫn nằm trong cột integer        |
| integer → string                          | 200, `"1"`, `"2"`                          | 200, `"1"`, `"2"`                             |
| integer → bigInteger                      | 200, đọc ra chuỗi `"1"`, `"2"`             | 200, `1`, `2`                                 |
| integer → float                           | 200, giữ giá trị                           | 200, giữ giá trị                              |
| integer → decimal(10,2)                   | 200, `"1.00"`, `"2.00"`                    | 200, kiểu đọc lại là `float`                  |
| float → integer (`1.5`, `2.7`)            | 200, làm tròn `2`, `3`                     | 200, `1.5`, `2.7` vẫn nằm trong cột integer   |
| decimal → integer (`12.34`, `7.50`)       | 200, làm tròn `12`, `8`                    | 200, `12.34`, `7.5` vẫn nằm trong cột integer |
| bigInteger → integer (`3000000000`)       | 400 "out of range", không đổi gì           | 200, `3000000000` vẫn nằm trong cột integer   |
| string → text                             | 200, giữ nguyên                            | 200, giữ nguyên                               |
| text → string (chuỗi 300 ký tự)           | 200, **cắt còn 255 ký tự, không báo lỗi**  | 200, giữ đủ 300 ký tự                         |
| string → date (có `"not a date"`)         | 500 kèm câu SQL, không đổi gì              | 200, đọc ra `"0NaN-NaN-NaN"`                  |
| string → dateTime                         | 200, giữ nguyên                            | 200, giữ nguyên                               |
| dateTime → timestamp                      | 200, giá trị hiểu là UTC (DB thử chạy UTC) | 200, kiểu đọc lại vẫn là `dateTime`           |
| timestamp → date                          | 200, mất phần giờ                          | 200, kiểu đọc lại vẫn là `timestamp`          |
| boolean → integer                         | 200, `1`, `0`                              | 200, `1`, `0`                                 |
| integer → boolean                         | 200, `true`, `false`                       | 200, đọc ra `1`, `0`                          |
| string → json (JSON hợp lệ)               | 200, thành object và array                 | 200, vẫn đọc ra chuỗi                         |
| string → json (có `"oops"`)               | 500 kèm câu SQL, không đổi gì              | 200, `"oops"` vẫn nằm trong cột               |
| string → uuid                             | 200, giữ nguyên                            | 200, kiểu đọc lại là `string` (`char(36)`)    |
| string → alias                            | 400 "Alias type cannot be changed"         | 400 "Alias type cannot be changed"            |

Trên cả hai DB: `meta` của field (interface, note) giữ nguyên sau mọi ca; đọc và thêm item mới vào collection sau khi đổi
vẫn trả 200.

Chưa đo: MySQL (lệnh `bootstrap` của Backoffice chỉ chạy trên Postgres và SQLite, cần DB do Directus khởi tạo), các
vendor còn lại, field là khóa ngoại, khóa chính, field có unique hoặc index, bảng lớn, Directus 11.17.4 với cùng request.

## Ghi chú đưa vào spec và plan 041 (đọc code ngày 2026-12-13)

- Ô Type: `AdvancedSchema.vue:383` có `:disabled="typeDisabled || isExisting"`; ô Key (`:360`) và ô Length (`:397`) cũng
  khóa theo `isExisting`. Bản gốc của Directus giống vậy (`field-detail-advanced-schema.vue:337`, `:357`, `:371`).
- Store đã xử lý việc đổi kiểu vì form tạo field dùng chung: `alterations/standard.ts` khi `field.type` đổi thì đặt lại
  `meta.special` và bỏ `meta.interface` nếu interface đang chọn không hỗ trợ kiểu mới.
- `save()` (`store/index.ts:226`) gửi `this.fieldUpdates` qua `fieldsStore.upsertField` (`:270`): chỉ các key đã đổi.
  [Inference] Người dùng chỉ đổi ô Type thì payload có thể không có key `schema`, khi đó API trả 200 mà không đổi gì;
  plan kiểm bằng unit test của store.
- API: `updateField` (`fields.service.ts:505`) từ chối alias ở `:540`; chỉ ALTER khi `hookAdjustedField.schema` có mặt
  (`:549`) và khác cột hiện có; ALTER chạy trong transaction.
- Probe "API là Backoffice" có sẵn trên trang này: `use-collection-indexes.ts` (030). Trang Data Model chỉ admin vào
  được, nên probe admin của 032 (`use-environment-sync.ts`) cũng dùng được.
- [Inference] Postgres thường ghi lại cả bảng và giữ khóa ACCESS EXCLUSIVE trong lúc `ALTER COLUMN TYPE`; chưa đo thời
  gian trên bảng lớn.
- [Unverified] Environment Sync (032) mang thay đổi kiểu cột sang môi trường khác qua `applyDiff`: chưa đọc, chưa đo.
- [Unverified] Preset có sort hoặc filter trên field vừa đổi kiểu còn chạy: chưa đo.
