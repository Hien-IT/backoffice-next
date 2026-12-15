# 041: Đổi kiểu dữ liệu của field đã có trên giao diện Data Model

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-15 từ trao đổi với chủ dự án cùng ngày. Đã chạy cùng ngày: specify, clarify, plan, checklist,
tasks, implement lượt 1 (số đo M1–M13 trong `research.md`, chủ dự án chọn (a) cho D1–D3, test parity
`tests/parity/src/schema/field-type-change.test.ts` xanh ở Postgres, SQLite, MySQL, commit `test(parity): field type
change on /fields for the three vendors`), implement lượt 2 (web: bảng cặp kiểu `type-change/pairs.ts`, ô Type và ô
Length mở theo `useTypeChange`, hộp xác nhận Q-59, lỗi trong drawer, tạo lại index, overlay en-US/vi-VN, docs
`guides/data-model.md` hai ngôn ngữ, E2E `settings-data-model-field-type.spec.ts`; commit `feat(web): change the type
and length of an existing field in Data Model (spec 041, lượt 2)`, CI 49481380837 xanh trừ job `security` đã đỏ từ
run lượt 1). Sau lượt 2 còn chờ chủ dự án: ảnh `docs:shots`
(T059), kiểm tay `quickstart.md` (T062), duyệt hai sửa lời (`type_change_index_failed`, câu nhóm 2 cho cặp nhóm 3 từ
chuỗi), rồi `/speckit.converge`. Bản 041 soạn ngày 2026-12-13 đã bị
chủ dự án bỏ (commit 133a0710) và không dùng lại: file này viết mới từ các câu trả lời ngày 2026-12-15 (bảng "Quyết định
của chủ dự án" cuối file) và từ số đo cùng ngày (phần "Kết quả đo"). Phần "Ghi chú" là đọc code cùng ngày. Thư mục:
`specs/041-field-type-change/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại". Không sửa
constitution: màn hình khác Directus app ghi là khác biệt theo Nguyên tắc X từ D-234 (D-233 là mã cuối đã dùng). Không
dependency mới, không migration, không biến môi trường mới. Recipe design-system kế tiếp là Q-59 (Q-58 dùng ở 040).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus app khóa ô Type và ô Length của field đã có
  (`directus/app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-schema.vue:357`,
  `:371`). Backoffice mở hai ô này: khác biệt màn hình D-234.
- API không đổi câu trả lời: `PATCH /fields/:collection/:field` đã nhận `type` mới (port của
  `FieldsService.updateField`). Đo 2026-12-15: Directus 11.17.4 và Backoffice trả lời giống nhau ở cả 156 cặp kiểu trên
  Postgres, MySQL 8, SQLite.
- DB dùng chung: cột bị đổi kiểu ở Backoffice thì Directus đọc kiểu mới qua schema cache dùng chung. [Inference] Từ cách
  006 xóa cache sau `updateField`; lượt 1 kiểm bằng parity (đổi ở một app, đọc ở app kia).
- Khi API là Directus, ô Type và ô Length của field đã có vẫn khóa (chủ dự án 2026-12-15).

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 041, D-234)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web
`apps/web/src/modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue` (điều kiện khóa ô Type và ô
Length, danh sách kiểu đích), store `field-detail/store/index.ts` (payload có `schema` khi kiểu hoặc độ dài đổi, hộp xác
nhận trước khi lưu, tạo lại index sau khi lưu). Không chạm: các alteration (`store/alterations/*.ts` là bản port nguyên
văn), relations, permissions, GraphQL. `apps/api`: không sửa, trừ khi lượt 1 đo thấy việc tạo lại index không làm được từ
web (khi đó dừng, báo chủ dự án trước khi sửa).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/041-field-type-change và đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Feature 041: đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model. Bối cảnh: ở Settings > Data Model, ô Type và ô Length của field đã tồn tại bị khóa, giống Directus app; muốn đổi phải gọi API bằng tay. API PATCH /fields/:collection/:field đã nhận type mới và đổi kiểu cột. Số đo ngày 2026-12-15 ở docs/speckit/041-field-type-change.md (phần "Kết quả đo", 156 cặp kiểu trên Postgres, MySQL 8, SQLite, cả Directus 11.17.4 và Backoffice): hai app trả lời giống nhau; trên Postgres và MySQL khi DB từ chối thì kiểu và dữ liệu cũ giữ nguyên; dữ liệu không ép được trả 500 kèm thông báo thô của DB, số vượt khoảng hoặc chuỗi quá dài trả 400; SQLite không bao giờ từ chối và để lại dữ liệu sai kiểu. Mục tiêu: 1. Admin mở field thường đã có trong Data Model, chọn kiểu khác ở ô Type của tab Schema và lưu; cột đổi kiểu, dữ liệu cũ được DB ép sang kiểu mới. 2. Ô Type của field đã có chỉ liệt kê kiểu hiện tại và các kiểu đích được phép của kiểu đó (chủ dự án chốt 2026-12-15). Trên Postgres và MySQL, ba nhóm: nhóm 1 (an toàn): string sang text; integer sang bigInteger; integer, bigInteger, float, decimal, boolean, uuid, json, date, time, dateTime, timestamp sang string hoặc text; date sang dateTime hoặc timestamp; boolean sang integer. Nhóm 2 (DB từ chối khi có dòng không hợp, không mất dữ liệu): string hoặc text sang integer, bigInteger, float, decimal, boolean, date, time, dateTime, timestamp, json; bigInteger sang integer; integer hoặc bigInteger sang decimal. Nhóm 3 (đổi được nhưng mất dữ liệu mà DB không báo): float hoặc decimal sang integer hoặc bigInteger (làm tròn); decimal sang float, integer hoặc bigInteger sang float (mất độ chính xác); text sang string (Postgres cắt theo độ dài tối đa); dateTime hoặc timestamp sang date hoặc time (mất phần giờ hoặc phần ngày); dateTime sang timestamp và ngược lại (giá trị hiểu theo múi giờ của kết nối DB). Mọi cặp khác không có trong danh sách, kể cả string hoặc text sang uuid, integer sang boolean, boolean sang bigInteger, float, decimal, các cặp giữa số và ngày giờ, và mọi cặp có csv, hash, geometry. 3. Trên SQLite chỉ có các cặp đã đo là dữ liệu đúng: string sang text; integer sang bigInteger; integer, bigInteger, float, decimal, boolean, uuid, json sang string hoặc text; date sang dateTime hoặc timestamp; boolean sang integer. 4. Trên vendor chưa đo (MariaDB, MSSQL, Oracle, CockroachDB và vendor khác) và khi API là Directus, ô Type và ô Length của field đã có vẫn khóa như hiện nay, kèm lý do đọc được. 5. Field vẫn khóa ô Type: alias (o2m, m2m, m2a, translations, presentation, group), khóa chính, field tự tăng, field quan hệ (m2o, file: có relation trỏ từ field này), field hệ thống của collection directus_*, cột generated. Mỗi lý do khóa đọc được bằng bàn phím và screen reader. 6. Field string đã có sửa được ô Length (tăng hoặc giảm); giảm độ dài là thay đổi có rủi ro cắt chuỗi và được cảnh báo như nhóm 3. 7. Field đang có unique, index thường hoặc index của 030 (index ghép, trigram) vẫn đổi kiểu được; sau khi đổi kiểu xong, các index đó tồn tại trở lại mà admin không phải tạo tay (chủ dự án 2026-12-15: "cho đổi kiểu, sau khi đổi xong tự tạo lại index"). Index không thể tồn tại trên kiểu mới (ví dụ trigram trên cột không còn là chuỗi) được nêu tên trong hộp xác nhận là sẽ bị bỏ. 8. Khi kiểu đổi, interface, display và special không còn hợp kiểu mới bị bỏ như ở form tạo field; người dùng chọn lại trước khi lưu. Các ô phụ của Schema (độ dài, precision, scale, giá trị mặc định) theo kiểu mới như ở form tạo field. 9. Trước khi lưu luôn có hộp xác nhận nêu kiểu cũ, kiểu mới (hoặc độ dài cũ, độ dài mới) và việc bảng bị sửa cấu trúc khi đang có dữ liệu; với nhóm 3 và khi giảm độ dài, hộp nêu đúng mất mát của cặp đó (làm tròn, mất độ chính xác, cắt chuỗi, mất phần giờ hoặc phần ngày, múi giờ); nút xác nhận là hành động nguy hiểm. 10. Khi DB từ chối (dữ liệu không ép được, số vượt khoảng, chuỗi quá dài), form báo lỗi dễ hiểu kèm thông báo của DB, field giữ kiểu cũ, drawer vẫn mở để sửa; API giữ câu trả lời như Directus (500 hoặc 400), không sửa. 11. Lưu thành công thì danh sách field, trang Content và các form dùng field đó hiện theo kiểu mới mà không phải tải lại trang. 12. Không có quyền admin thì không vào được Data Model như hiện nay; không thêm quyền mới. Giới hạn ghi rõ trong spec: việc ép dữ liệu do DB quyết định, Backoffice không kiểm trước từng dòng; bảng lớn có thể bị khóa trong lúc đổi kiểu; danh sách cặp là danh sách đã đo, vendor khác chỉ mở khi có số đo. API: không route mới, không đổi câu trả lời của /fields. Khác biệt với Directus ghi từ D-234, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-234 ô Type và ô Length của field thường đã có sửa được ở Backoffice app theo danh sách cặp kiểu (Directus app khóa), loại doc. Parity: cùng một PATCH đổi kiểu trả lời giống nhau ở Directus và Backoffice trên Postgres, SQLite, MySQL cho mọi cặp trong danh sách (ca ép được, ca không ép được, ca thiếu schema, ca alias); sau khi một app đổi kiểu, app kia đọc /fields và /items thấy kiểu mới. E2E: settings-data-model-field-type.spec.ts ở ba cấu hình (proxy-api: đổi string sang integer với dữ liệu ép được, thấy hộp xác nhận, lưu, trang Content hiện số; ca dữ liệu không ép được thấy lỗi và kiểu cũ còn nguyên; ca nhóm 3 thấy câu cảnh báo của cặp; ca field có index thấy index còn sau khi đổi; đổi độ dài; proxy-directus: ô Type và ô Length khóa). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Data Model của docs (033) có mục mới ở hai ngôn ngữ với bảng cặp kiểu và rủi ro. Ngoài phạm vi: đổi tên field (key), đổi kiểu khóa chính, đổi kiểu field quan hệ, kiểm trước từng dòng dữ liệu (dry run), tự sao lưu cột cũ, hoàn tác, đổi kiểu hàng loạt nhiều field, đổi kiểu không khóa bảng, đổi precision và scale của field decimal hoặc float đã có, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Đã chốt với chủ dự án ngày 2026-12-15, không hỏi lại: danh sách cặp kiểu ba nhóm trên Postgres và MySQL; SQLite chỉ các cặp đo sạch; khóa khi API là Directus; khóa trên vendor chưa đo; API giữ lỗi 500 và 400 như Directus; field có index vẫn đổi được và index được tạo lại; mở ô Length của field string. Hỏi nếu spec chưa rõ: index không thể tồn tại trên kiểu mới thì làm gì (đề xuất: hộp xác nhận nêu tên index sẽ bị bỏ, người dùng xác nhận rồi mới đổi; phương án khác: không cho đổi kiểu cho tới khi người dùng tự xóa index đó); tạo lại index thất bại sau khi kiểu đã đổi (ví dụ unique bị trùng sau khi làm tròn) thì báo thế nào (đề xuất: kiểu mới giữ nguyên, form báo index nào chưa tạo lại được kèm lý do, index của 030 hiện trạng thái failed trong thẻ Indexes; phương án khác: đổi lại kiểu cũ); web biết vendor từ đâu (đề xuất: câu trả lời của GET /backoffice/sync đã có vendor và đã là probe admin của 032, không thêm route; phương án khác: GET /backoffice/status); giá trị mặc định của field không hợp kiểu mới (đề xuất: ô Default Value bị xóa khi kiểu đổi như ở form tạo field, người dùng nhập lại; lượt 1 đo xem API làm gì khi mặc định cũ còn nằm trong payload); field NOT NULL có được đổi kiểu không (đề xuất: có, theo số đo lượt 1). Mặc định không hỏi, ghi vào spec: hộp xác nhận dùng lời cảnh báo theo cặp kiểu, không đếm dòng bị ảnh hưởng; không ghi activity riêng ngoài revision mà /fields đã ghi; precision và scale của kiểu đích decimal hoặc float lấy mặc định của form tạo field và sửa được trước khi lưu. Ghi "Clarifications" vào spec; D-234.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-234+ và recipe Q-59)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Phần chung FE như mục 7; phần BE chỉ có test và số đo, không sửa code API trừ khi số đo lượt 1 buộc phải sửa (khi đó dừng và báo chủ dự án). Đọc trước: apps/web/src/modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue (isExisting ở :121, isAlias :155, isPrimaryKey :159, isGenerated :163; ô Key khóa ở :360, ô Type khóa bởi `typeDisabled || isExisting` ở :383, ô Length khóa bởi `isExisting || type !== 'string'` ở :397), field-detail/store/index.ts (fieldUpdates ở :53; save ở :226 gửi this.fieldUpdates qua fieldsStore.upsertField ở :270: chỉ phần đã đổi), field-detail/store/alterations/standard.ts (khi field.type đổi: setSpecialForType ở :16 và bỏ interface không hợp kiểu ở :23) và alterations/global.ts, apps/web/src/utils/get-special-for-type.ts, apps/web/src/stores/fields.ts (upsertField ở :187, cập nhật store sau khi lưu), apps/web/src/composables/use-collection-indexes.ts (probe và danh sách index của 030 trên cùng trang) và use-environment-sync.ts (probe admin của 032: hiện chỉ giữ `.ok`, câu trả lời có vendor theo apps/api/src/sync/types.ts:25), apps/api/src/services/fields.service.ts (updateField từ :505; alias bị từ chối ở :541; chỉ ALTER khi body có schema ở :550 và schema khác cột hiện có; addColumnToTable từ :915: string lấy max_length của payload rồi của cột cũ, float và decimal lấy numeric_precision và numeric_scale của payload rồi của cột cũ, unique và index chỉ thêm khi cột cũ chưa có), node_modules knex lib/dialects/postgres/schema/pg-tablecompiler.js:135 (`alter column ... type ... using`), directus/app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-schema.vue:357 và :371 (bản gốc khóa ô), specs/030-collection-indexes (route /backoffice/collections/:collection/indexes, hộp xóa field liệt kê index bị bỏ), design-system/docs/component-specs.md (hộp xác nhận hành động nguy hiểm, BoSelect disabled kèm lý do, BoNotice trong drawer), apps/web/src/docs/content/guides/data-model.md và bản en, phần "Kết quả đo" ở docs/speckit/041-field-type-change.md. Quyết định kỹ thuật cần ghi ở plan: 1. Bảng cặp kiểu là một dữ liệu tĩnh ở web (kiểu nguồn, vendor → danh sách kiểu đích kèm nhóm và khóa chuỗi cảnh báo), đúng danh sách của spec; ô Type của field đã có lấy danh sách từ bảng này, form tạo field không đổi. 2. Điều kiện mở ô Type và ô Length: field đã có, localType standard, có schema (không alias), không khóa chính, không tự tăng, không generated, không thuộc collection hệ thống, không có relation trỏ từ field này, API là Backoffice và vendor thuộc danh sách đã đo; ghi cách lấy vendor (đề xuất GET /backoffice/sync, giữ thêm vendor trong composable có sẵn, không thêm route). 3. Payload: khi field.type hoặc max_length nằm trong fieldUpdates thì luôn gửi key schema; string gửi max_length, decimal và float gửi numeric_precision và numeric_scale (nếu thiếu, API lấy precision của cột cũ: integer là 32 và 0); đo xem schema cũ còn lại trong payload có làm ALTER sai không. 4. Index: lượt 1 đo trên ba vendor điều gì xảy ra với unique, index thường, index ghép và trigram của 030 khi cột đổi kiểu (còn nguyên, bị bỏ, hay làm ALTER thất bại); từ số đo chọn cách bảo đảm index tồn tại trở lại: nếu DB tự giữ thì không làm gì, nếu DB bỏ thì web tạo lại bằng route có sẵn (PATCH /fields với is_unique, is_indexed; POST /backoffice/collections/:collection/indexes), nếu index chặn ALTER thì web bỏ index trước rồi tạo lại sau; cách nào cũng ghi rõ thứ tự gọi, điều gì xảy ra khi một bước giữa chừng thất bại, và index nào được nêu trong hộp xác nhận là sẽ bị bỏ hẳn. Nếu không cách nào làm được từ web thì dừng, báo chủ dự án trước khi đề xuất sửa API. 5. Hộp xác nhận: luôn hiện khi kiểu hoặc độ dài của field đã có thay đổi; nội dung theo nhóm của cặp kiểu và danh sách index; nếu design-system thiếu recipe thì ghi câu hỏi mở Q-59 chứ không tự chọn. 6. Lỗi: 400 và 500 của PATCH hiện trong drawer với lời báo dễ hiểu kèm thông báo của DB, kiểu cũ trong store giữ nguyên, không đóng drawer; lời báo không dùng chữ Directus và không in câu SQL thô làm tiêu đề. 7. Sau khi lưu: fieldsStore cập nhật, các trang đang mở đọc kiểu mới; kiểm preset của collection có sort hoặc filter trên field đó còn chạy không (bài học D-227: preset sort theo field đã xóa trả 403). 8. Lượt 1 đo và ghi vào research.md: index và unique như điểm 4; field có giá trị mặc định, field NOT NULL; giảm và tăng max_length của string trên ba vendor; dateTime và timestamp khi kết nối DB không ở UTC; Environment Sync (032) mang thay đổi kiểu sang môi trường khác; thời gian khóa bảng trên seed 10 triệu dòng của benchmark (một lần, không thêm case benchmark). 9. Parity tests/parity/src/schema/field-type-change.test.ts trên ba vendor: cùng request ở hai app cho mọi cặp trong bảng, so status, kiểu đọc lại từ /fields, dữ liệu đọc lại từ /items; đổi ở một app rồi đọc ở app kia; ca thiếu schema; ca alias. Test đọc danh sách cặp từ cùng một nguồn với web hoặc có test so hai danh sách. 10. E2E apps/web-e2e/src/settings-data-model-field-type.spec.ts ở ba cấu hình, collection tạo riêng mỗi lần chạy. 11. Unit: bảng cặp kiểu (mỗi vendor), AdvancedSchema (các điều kiện khóa, danh sách kiểu đích), store (payload có schema, hộp xác nhận chặn save, thứ tự tạo lại index); test trình duyệt cho hộp xác nhận (a11y, bàn phím, sáng và tối). 12. Docs 033: mục mới trong guides/data-model.md (vi và en) với bảng cặp kiểu và rủi ro, ảnh bằng docs:shots. Kết quả: research.md (số đo), contracts (luồng web, không OpenAPI mới), quickstart.md; không data-model.md mới vì không bảng, không cột.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. data-safety: mỗi cặp nhóm 3 và việc giảm độ dài đều có lời cảnh báo riêng trong hộp xác nhận; yêu cầu nêu rõ điều gì xảy ra khi DB từ chối, khi tạo lại index thất bại và index nào bị bỏ hẳn; khóa chính, field tự tăng, field quan hệ, field hệ thống, alias, generated, vendor chưa đo đều có yêu cầu khóa và lý do; danh sách cặp của SQLite chỉ gồm cặp đã đo sạch; không yêu cầu nào hứa điều chưa đo. api-compat: /fields giống Directus ở mọi ca của parity, D-234.x ghi đủ trong bảng FR-101, Directus cùng DB đọc đúng kiểu mới sau khi Backoffice đổi, khi API là Directus ô Type và ô Length khóa. a11y: hộp xác nhận và lý do khóa ô dùng được bằng bàn phím, có nhãn, đạt AA ở sáng và tối.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Chia hai lượt: lượt 1 đo và parity (script đo index, unique, giá trị mặc định, NOT NULL, max_length, múi giờ, Environment Sync, bảng lớn ghi vào research.md; parity schema/field-type-change.test.ts trên Postgres, SQLite, MySQL cho mọi cặp của bảng; bảng D-234; không sửa code API); lượt 2 web (bảng cặp kiểu theo vendor, điều kiện khóa ô Type và ô Length, payload có schema, tạo lại index theo cách plan đã chọn, hộp xác nhận theo Q-59, lỗi trong drawer, strings en-US/vi-VN, unit và test trình duyệt, E2E ba cấu hình, docs guides/data-model.md vi và en, ảnh docs:shots). Nếu lượt 1 đo ra kết quả khác spec (một cặp trong danh sách không còn đúng, index không tạo lại được từ web, Directus trả lời khác) thì dừng, báo chủ dự án trước lượt 2. Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Lượt 1: đo và parity (đo index, unique, giá trị mặc định, NOT NULL, max_length, múi giờ, Environment Sync, bảng lớn; ghi số vào research.md; parity schema/field-type-change.test.ts trên ba vendor; bảng D-234). Không sửa code trong apps/api. Kết quả khác spec thì dừng và báo. Chạy lint và parity schema trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change khi chạy script .specify. Lượt 2: Web (bảng cặp kiểu theo vendor, mở ô Type và ô Length theo điều kiện của plan, payload có schema, tạo lại index, hộp xác nhận Q-59, lỗi trong drawer, overlay en-US/vi-VN) với unit, test trình duyệt, E2E ba cấu hình và a11y; mục mới trong docs guides/data-model.md (vi và en), ảnh docs:shots; comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 041, D-234)`; cập nhật spec 006, 016, 030 ghi chú "(041: ...)" ở phần /fields, form field và index; cập nhật CLAUDE.md; đóng spec (Status, D-234.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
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

Quyết định của chủ dự án (2026-12-15):

| Câu hỏi                             | Trả lời                                                                                              | Trạng thái |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------- |
| Làm không                           | Có, theo luồng Spec Kit đầy đủ                                                                       | Chốt       |
| Cặp kiểu trên Postgres và MySQL     | Ba nhóm ở khối `/speckit.specify` (mục tiêu 2); mọi cặp khác không mở                                | Chốt       |
| SQLite                              | Chỉ các cặp đo sạch (mục tiêu 3)                                                                     | Chốt       |
| API là Directus                     | Ô Type và ô Length khóa như hiện nay                                                                 | Chốt       |
| Vendor chưa đo                      | Khóa; mở thêm khi có số đo                                                                           | Chốt       |
| Field có unique hoặc index          | Cho đổi kiểu; sau khi đổi xong tự tạo lại index                                                      | Chốt       |
| Lỗi 500 kèm câu SQL                 | API giữ như Directus; web hiện lời báo dễ hiểu kèm thông báo của DB                                  | Chốt       |
| Ô Length của field string đã có     | Mở                                                                                                   | Chốt       |
| Index không tồn tại được ở kiểu mới | Hộp xác nhận nêu tên index sẽ bị bỏ                                                                  | Đề xuất    |
| Tạo lại index thất bại              | Giữ kiểu mới, báo index chưa tạo lại được kèm lý do                                                  | Đề xuất    |
| Web lấy vendor từ đâu               | `GET /backoffice/sync` (probe của 032), không thêm route                                             | Đề xuất    |
| Sửa API                             | Không; nếu lượt 1 cho thấy phải sửa thì dừng và hỏi                                                  | Đề xuất    |
| D-234, recipe Q-59                  | Chờ duyệt sau `/speckit.plan`                                                                        | Chờ        |

## Kết quả đo (2026-12-15)

Cách đo: môi trường parity (`pnpm nx run parity-tests:env-up --vendor=<vendor>`, image API `hiennd23/backoffice-api:local`
build 2026-12-13, Directus 11.17.4) trên Postgres 13 (`postgis/postgis:13-3.4-alpine`), MySQL 8 (`mysql:8`, `sql_mode`
mặc định) và SQLite. Với mỗi kiểu nguồn trong 13 kiểu (string, text, integer, bigInteger, float, decimal, boolean, date,
time, dateTime, timestamp, uuid, json) tạo một collection, mỗi kiểu đích ba cột; request
`PATCH /fields/<collection>/<field>` với body `{"type": "<kiểu mới>", "schema": {...}, "meta": {"special": ...}}`
(`schema` là `{max_length: 255}` cho string, `{numeric_precision: 10, numeric_scale: 5}` cho decimal và float, `{}` cho
kiểu khác; `special` như `get-special-for-type.ts` của web); đọc lại bằng `GET /fields` và `GET /items`. Ba lần thử cho mỗi
cặp, dừng ở lần đầu trả 200: (a) mọi loại giá trị của kiểu nguồn, (b) chỉ giá trị hợp với kiểu đích, (c) cột chỉ có
null. Chạy cùng script ở Directus (cổng 8155) và Backoffice (cổng 8156). Script nằm ở scratchpad của session, không
commit: lượt 1 viết lại thành test parity.

Ký hiệu: `OK` = lần (a) trả 200; `FIT` = (a) bị từ chối, (b) trả 200; `EMPTY` = chỉ cột toàn null đổi được; `NO` =
không lần nào đổi được. Hàng là kiểu nguồn, cột là kiểu đích.

Postgres 13:

```text
from\to     string  text  integer  bigInteger  float  decimal  boolean  date  time  dateTime  timestamp  uuid  json
string      -       OK    FIT      FIT         FIT    FIT      FIT      FIT   FIT   FIT       FIT        FIT   FIT
text        OK      -     FIT      FIT         FIT    FIT      FIT      FIT   FIT   FIT       FIT        FIT   FIT
integer     OK      OK    -        OK          OK     FIT      OK       NO    NO    NO        NO         NO    NO
bigInteger  OK      OK    FIT      -           OK     FIT      NO       NO    NO    NO        NO         NO    NO
float       OK      OK    OK       OK          -      OK       NO       NO    NO    NO        NO         NO    NO
decimal     OK      OK    OK       OK          OK     -        NO       NO    NO    NO        NO         NO    NO
boolean     OK      OK    OK       NO          NO     NO       -        NO    NO    NO        NO         NO    NO
date        OK      OK    NO       NO          NO     NO       NO       -     NO    OK        OK         NO    NO
time        OK      OK    NO       NO          NO     NO       NO       NO    -     NO        NO         NO    NO
dateTime    OK      OK    NO       NO          NO     NO       NO       OK    OK    -         OK         NO    NO
timestamp   OK      OK    NO       NO          NO     NO       NO       OK    OK    OK        -          NO    NO
uuid        OK      OK    NO       NO          NO     NO       NO       NO    NO    NO        NO         -     NO
json        OK      OK    NO       NO          NO     NO       NO       NO    NO    NO        NO         NO    -
```

MySQL 8:

```text
from\to     string  text  integer  bigInteger  float  decimal  boolean  date   time   dateTime  timestamp  uuid  json
string      -       OK    FIT      FIT         FIT    FIT      FIT      FIT    FIT    FIT       FIT        OK    FIT
text        FIT     -     FIT      FIT         FIT    FIT      FIT      FIT    FIT    FIT       FIT        FIT   FIT
integer     OK      OK    -        OK          FIT    FIT      FIT      EMPTY  FIT    EMPTY     EMPTY      OK    OK
bigInteger  OK      OK    FIT      -           FIT    FIT      FIT      EMPTY  FIT    EMPTY     EMPTY      OK    OK
float       OK      OK    OK       OK          -      OK       FIT      EMPTY  OK     EMPTY     EMPTY      OK    OK
decimal     OK      OK    OK       OK          OK     -        FIT      EMPTY  OK     EMPTY     EMPTY      OK    OK
boolean     OK      OK    OK       OK          OK     OK       -        EMPTY  OK     EMPTY     EMPTY      OK    OK
date        OK      OK    OK       OK          EMPTY  EMPTY    EMPTY    -      OK     OK        OK         OK    EMPTY
time        OK      OK    OK       OK          EMPTY  EMPTY    EMPTY    OK     -      OK        OK         OK    EMPTY
dateTime    OK      OK    EMPTY    OK          EMPTY  EMPTY    EMPTY    OK     OK     -         OK         OK    EMPTY
timestamp   OK      OK    EMPTY    OK          EMPTY  EMPTY    EMPTY    OK     OK     OK        -          OK    EMPTY
uuid        OK      OK    NO       NO          NO     NO       NO       NO     NO     NO        NO         -     NO
json        OK      OK    EMPTY    EMPTY       EMPTY  EMPTY    EMPTY    EMPTY  EMPTY  EMPTY     EMPTY      OK    -
```

SQLite: cả 156 cặp là `OK` (API luôn trả 200).

Điều đo được:

- Directus và Backoffice trả lời giống nhau ở cả 156 cặp trên ba vendor (status, kiểu đọc lại, dữ liệu đọc lại); chỗ
  lệch duy nhất là giá trị uuid tự sinh của cột nguồn uuid (v7 ở Backoffice, v4 ở Directus, D-192).
- Postgres và MySQL: ở mọi lần bị từ chối, kiểu đọc lại và dữ liệu đọc lại giống trước khi gọi.
- Lỗi: dữ liệu không ép được là 500, `message` là thông báo của DB (Postgres kèm câu `alter table ... using ...`); số
  vượt khoảng là 400 "Numeric value ... is out of range"; MySQL chuỗi quá dài là 400 "Value ... is too long".
- Postgres, `OK` nhưng giá trị đổi: `text → string` cắt chuỗi 300 ký tự còn 255; `float → integer` 1.5 → 2, 2.7 → 3,
  1234.5 → 1234; `decimal → integer` 12345.67891 → 12346; `decimal → float` 12345.67891 → 12345.679;
  `integer → float` 2147483647 → 2147483600; `integer → boolean` mọi số khác 0 thành `true`;
  `dateTime → date` và `→ time` mất phần còn lại; `dateTime → timestamp` giữ giờ và hiểu là UTC (kết nối thử chạy UTC);
  `boolean → string` ra `"true"`, `"false"`; `timestamp → string` ra `"2024-05-06 05:34:56+00"`.
- MySQL khác Postgres: `text → string` từ chối chuỗi dài (400) thay vì cắt; `integer → float` (float(10,5)) từ chối số
  lớn; `boolean → string` ra `"1"`, `"0"`; `float → string` ra `"1.50000"`; `json → string` thêm dấu cách
  (`{"a": 1}`); cột uuid là `char(36)` nên nhận mọi chuỗi ngắn (`integer → uuid` ra `"42"`); nhận các cặp vô nghĩa:
  `date → integer` ra 20240506, `time → date` ra ngày hôm nay, số `→ time` hiểu là giây, `dateTime → bigInteger` ra
  20240506123456.
- SQLite: `string → integer` để `"abc"` nguyên trong cột; `string → date` ra `"0NaN-NaN-NaN"`;
  `date`, `dateTime`, `timestamp` `→ string` ra số mili giây (`"1714953600000"`); `float → integer` giữ 1.5;
  kiểu đích `decimal` đọc lại là `float`, kiểu đích `timestamp` đọc lại là `dateTime`; `boolean → string` ra `"1"`,
  `"0"`. Các cặp đo thấy dữ liệu đúng: `string → text`, `integer → bigInteger`, số, boolean, uuid, json `→ string` và
  `text`, `date → dateTime` và `timestamp`, `boolean → integer`.

Chưa đo: field có unique, index thường, index của 030; field có giá trị mặc định; field NOT NULL; đổi `max_length`;
kết nối DB không ở UTC; bảng lớn; body thiếu `numeric_precision`/`numeric_scale`; body không có key `schema`; các vendor
còn lại; Environment Sync mang thay đổi kiểu sang môi trường khác.

## Ghi chú đưa vào spec và plan 041 (đọc code ngày 2026-12-15)

- Ô Type: `AdvancedSchema.vue:383` có `:disabled="typeDisabled || isExisting"`; ô Key (`:360`) và ô Length (`:397`) cũng
  khóa theo `isExisting`. Bản gốc của Directus giống vậy (`field-detail-advanced-schema.vue:337`, `:357`, `:371`).
- Store đã xử lý việc đổi kiểu vì form tạo field dùng chung: `alterations/standard.ts` khi `field.type` đổi thì đặt lại
  `meta.special` (`getSpecialForType`) và bỏ `meta.interface` nếu interface đang chọn không hỗ trợ kiểu mới.
- `save()` (`store/index.ts:226`) gửi `this.fieldUpdates` qua `fieldsStore.upsertField` (`:270`): chỉ các key đã đổi.
  [Inference] Người dùng chỉ đổi ô Type thì payload có thể không có key `schema`, khi đó API không đổi cột
  (`fields.service.ts:550` chỉ ALTER khi `schema` có mặt); plan kiểm bằng unit test của store và lượt 1 đo ca này.
- API: `updateField` (`fields.service.ts:505`) từ chối alias ở `:541`; chỉ ALTER khi `hookAdjustedField.schema` có mặt
  (`:550`) và khác cột hiện có; ALTER chạy trong transaction. `addColumnToTable` (`:915`): float và decimal lấy
  `numeric_precision`, `numeric_scale` của payload, thiếu thì lấy của cột cũ. [Inference] `integer → decimal` thiếu hai
  giá trị này sẽ ra precision của cột integer; chưa đo.
- Knex trên Postgres sinh `alter column ... type ... using (...)` (`pg-tablecompiler.js:135`).
- Vendor: câu trả lời của `GET /backoffice/sync` có `vendor` (`apps/api/src/sync/types.ts:25`); web đã gọi route này
  làm probe (`use-environment-sync.ts`) nhưng chỉ giữ `.ok`. Trang Data Model chỉ admin vào được.
- [Inference] Postgres thường ghi lại cả bảng và giữ khóa ACCESS EXCLUSIVE trong lúc `ALTER COLUMN TYPE`; chưa đo thời
  gian trên bảng lớn.
- [Inference] Postgres tự dựng lại index của cột khi đổi kiểu, và một index biểu thức `lower(col)` (trigram của 030) có
  thể làm ALTER thất bại khi cột không còn là chuỗi; chưa đo, lượt 1 đo trên ba vendor.
- [Unverified] Preset có sort hoặc filter trên field vừa đổi kiểu còn chạy: chưa đo.
