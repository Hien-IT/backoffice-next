# 044: Ba toán tử filter không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-29; specify đến analyze xong 2026-12-30, xong hai lượt 2026-12-30 (CI 52635226523), converge xong cùng ngày (T067 đến T071). Nguồn: rà Directus 12.0.0–12.8.0 ngày 2026-12-29, chủ dự án chọn làm
(đề xuất số 1 của lần rà đó). Nguồn tham khảo: Directus 12 PR 28350; được đọc và chép code
của PR này (chủ dự án 2026-12-30, thay quy định "không chép code" lúc soạn; cách làm ở mục "Dùng code của Directus 12"). Mọi điểm ngoài phạm vi ở dưới là đề xuất của Claude; năm câu ở bảng "Câu hỏi chủ
dự án" cần trả lời trước hoặc trong `/speckit.clarify`. Phần "Ghi chú" là đọc code của repo cùng ngày, chưa chạy thử.
Thư mục: `specs/044-insensitive-filter-operators/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi"
(chạm apply-query, permissions, GraphQL schema như 023 và 028). Đã kiểm với Spec Kit 1.5.0 (`specify version`,
2026-12-29) và mục 2.

[Inference] Không sửa constitution (3.6.0): Nguyên tắc III cho phép khác biệt API khi ghi theo Nguyên tắc X; không DDL,
không migration (Nguyên tắc II), không biến môi trường (Nguyên tắc VIII), không dependency mới. `/speckit.plan` kiểm lại
ở Constitution Check. Mã khác biệt: D-250 (D-246 là mã cuối trong repo ngày 2026-12-29; D-247, D-248, D-249 đã được một
session khác giữ cho các bản vá bảo mật chưa vào repo). Giao diện: không có recipe mới, chỉ thêm một gạch đầu dòng vào
recipe Q-7 (Search and advanced filter) như 028 đã làm; nhãn và thứ tự ba toán tử trong danh sách vẫn là câu hỏi mở cho
chủ thiết kế.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus; các chỗ dùng chung bị chạm gián tiếp):

- Directus 11.17.4 từ chối ba toán tử này ở field chuỗi. [Inference] Câu trả lời là 400 `INVALID_QUERY` với lý do
  `"string" field type does not contain the "_ieq" filter operator`, vì `validate-operator.ts` của Backoffice là bản port
  nguyên văn; lượt 1 đo trên Directus thật rồi ghi vào D-250, như T002 của 023 và 028.
- Bookmark, preset trong `directus_presets` dùng chung: bookmark có toán tử mới mở ở Directus app sẽ nhận lỗi của
  Directus (cùng tình huống với D-184.1 của 023 và D-203 của 028).
- Filter lưu ở chỗ khác mà Directus cũng đọc (tùy chọn của interface quan hệ trong `directus_fields`, panel của
  Insights, trigger của flow): bị ảnh hưởng nếu chủ dự án cho ba toán tử xuất hiện ở các chỗ đó (câu hỏi 4).
- Permission trong `directus_permissions` dùng chung: [Inference] một rule có `_ieq` làm mọi request đọc của policy đó
  ở Directus trả 400. Đây là lý do của câu hỏi 2.
- Validation của field và của permission: [Inference] `generateJoi` của Directus 11 bỏ qua toán tử nó không biết, nên
  Directus sẽ nhận giá trị mà Backoffice từ chối. Đây là lý do của câu hỏi 3.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 044, D-250)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; plan chốt danh sách sau khi đọc code): `libs/utils/src/shared/get-filter-operators-for-type.ts`,
`apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts`, `apps/api/src/utils/validate-query.ts`,
`apps/api/src/services/graphql/schema/read.ts`, `libs/types/src/filter.ts`, `libs/system-data/src/types.ts`; web
`apps/web/src/interfaces/_system/system-filter/{SystemFilter,Nodes,InputGroup}.vue`. Chỉ khi câu hỏi 3 chọn "có":
`libs/utils/src/shared/generate-joi.ts`, `libs/validation/src/utils/joi-to-error-extensions.ts`,
`libs/validation/src/errors/failed-validation.ts` và hai bản ở web
(`apps/web/src/components/form/utils/{joi-to-error-extensions,format-validation-structure}.ts`). Không chạm: ItemsService,
run-ast ngoài `filter/`, dialect helpers, schema cache, flows, extensions.

**Dùng code của Directus 12** (chủ dự án cho phép 2026-12-30, chỉ cho feature này; chủ dự án phụ trách giấy phép, không
thêm file hay dòng giấy phép vào repo):

1. Lấy diff về thư mục tạm, ngoài repo. Không sửa `directus/` (bản 11.17.4, chỉ đọc) và không merge hay cherry-pick:

   ```bash
   gh pr diff 28350 --repo directus/directus > "${TMPDIR:-/tmp}/directus-28350.diff"
   ```

2. Đối chiếu từng file của diff với file port trong danh sách ở trên. Chỉ chép phần của ba toán tử; không kéo theo thay đổi
   khác của Directus 12, dependency mới hay nâng phiên bản gói `@directus/*`.
3. Đổi import sang `@backoffice/*`, giữ dòng `Ported from DR:` ở đầu file. Chỗ chép ghi comment
   `Backoffice (spec 044, D-250): from DR 12 PR 28350`.
4. Spec thắng khi khác Directus 12. Phải kiểm riêng: chữ có dấu trên SQLite (FR-003: giá trị giống hệt luôn khớp `_ieq`),
   giá trị null và không phải chuỗi, chặn permission (D-250.2), filter đường dẫn json (FR-010).
5. Test của PR cũng chép được, nhưng không thay cho parity với Directus 11.17.4 trên Postgres, SQLite, MySQL.

**Câu hỏi chủ dự án** (trả lời trước `/speckit.specify` thì sửa câu tương ứng trong khối 1; chưa trả lời thì khối 2 hỏi):

| #   | Câu hỏi                                                                                             | Đề xuất của Claude                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Kiểu field nào có ba toán tử                                                                        | Nhóm chuỗi mà `_icontains` đang có: `string`, `text`, `csv`, `binary` (như Directus 12). Không: `uuid`, số, ngày, `json`, `hash`           |
| 2   | Permission (rule lọc item của policy) có được dùng ba toán tử không                                 | Không: API từ chối khi lưu ở `/permissions` và `/backoffice/permissions` như D-185, D-204, vì Directus trên cùng DB sẽ trả 400 với rule đó |
| 3   | Validation (của field, của permission) và condition của field có được dùng không                    | Không ở bản đầu: Directus bỏ qua rule đó khi ghi, và web kiểm validation bằng gói npm `@directus/utils` không biết ba toán tử              |
| 4   | Ba toán tử xuất hiện ở đâu trên giao diện                                                           | Bộ lọc của trang Content và drawer chọn item (đường `includeJsonPath` của 023); không ở preset form, panel, tùy chọn interface, flow       |
| 5   | GraphQL có trong cùng feature không                                                                 | Có: `string_filter_operators` và `id_filter_operators` (như Directus 12), normalizer parity bỏ ba field input mới                          |

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/044-insensitive-filter-operators và đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Feature 044: ba toán tử filter không phân biệt hoa thường _ieq (bằng), _nieq (khác), _nicontains (không chứa). Bối cảnh: filter của Directus 11.17.4 và Backoffice có cặp _contains, _ncontains, _icontains và các cặp _istarts_with, _nistarts_with, _iends_with, _niends_with, nhưng không có bằng, khác và không chứa ở dạng không phân biệt hoa thường; người dùng muốn lọc email, mã, tên mà không cần gõ đúng hoa thường. API hiện từ chối ba toán tử này với 400 INVALID_QUERY ("string" field type does not contain the "_ieq" filter operator). Directus 12 (PR 28350) đã mở ba toán tử này; Backoffice làm hành vi tương đương, được tham khảo và chép code của PR đó (mục "Dùng code của Directus 12" của tài liệu 044). Đọc trước docs/speckit/044-insensitive-filter-operators.md (bảng câu hỏi và phần Ghi chú). Mục tiêu: 1. /items (GET, SEARCH), export theo filter, aggregate và filter lồng qua quan hệ nhận _ieq, _nieq, _nicontains trên field kiểu chuỗi và trả đúng item ở mọi vendor; so sánh bỏ qua hoa thường của cả giá trị trong DB và giá trị gửi lên. 2. Kiểu field có ba toán tử: đề xuất là nhóm chuỗi đang có _icontains (string, text, csv, binary); kiểu khác vẫn 400 như hiện nay (chờ chủ dự án chốt, câu hỏi 1). 3. Giá trị null: _ieq null là "rỗng (null)", _nieq null là "không null", như _eq và _neq. Giá trị không phải chuỗi (số, boolean): spec ghi một hành vi rõ, không được trả 500 (đề xuất: so sánh như _eq, _neq). 4. GraphQL /graphql và /graphql/system có ba toán tử trong input lọc của field chuỗi và field id (câu hỏi 5). 5. Trang Content: danh sách toán tử của field chuỗi trong bộ lọc có thêm ba mục, có nhãn en-US và vi-VN, ô giá trị là ô nhập chữ; bookmark và preset lưu được. Nơi khác dùng bộ lọc (form preset, panel Insights, tùy chọn interface quan hệ, trigger của flow, export) có hiện ba mục hay không là câu hỏi 4. 6. Permission (rule lọc item) có ba toán tử: đề xuất API từ chối khi lưu với INVALID_PAYLOAD như D-185 và D-204 (câu hỏi 2). 7. Validation của field, validation của permission và condition của field: đề xuất không nhận ba toán tử ở bản đầu, danh sách toán tử ở các chỗ đó không đổi (câu hỏi 3). 8. Schema và dữ liệu không đổi; chạy song song với Directus. Giới hạn ghi rõ trong spec và trang hướng dẫn: so sánh bằng LOWER nên không dùng index B-tree thường, collection lớn sẽ quét bảng (index trigram của 030 chỉ giúp _icontains và _nicontains ở Postgres, plan đo); quy tắc hoa thường của ký tự ngoài ASCII (có dấu tiếng Việt) theo từng vendor, spec ghi theo số đo. Khác biệt với Directus ghi từ D-250, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được; mỗi mã có mục trong tests/parity/accepted-differences.ts): D-250 request có ba toán tử: Backoffice lọc, Directus 11 trả lỗi (đo ở lượt 1), loại http, chỉ cho collection của bài test; D-250.1 bookmark, preset có toán tử mới nằm ở directus_presets dùng chung, Directus app mở thì lỗi, loại doc; D-250.2 permission (và validation nếu câu hỏi 3 là không) có ba toán tử bị từ chối khi lưu, loại http; D-250.3 GraphQL có ba field input mới trong string_filter_operators và id_filter_operators, normalizer bỏ khi so introspection và SDL, loại doc; D-250.4 danh sách toán tử của bộ lọc ở app Backoffice khác Directus app, loại doc. Giao diện: nhãn và vị trí ba mục trong danh sách toán tử là câu hỏi mở cho chủ thiết kế (một gạch đầu dòng thêm vào recipe Q-7 của design-system/docs/component-specs.md), spec không tự chọn. Test: unit cho danh sách toán tử theo kiểu, SQL của ba toán tử (null, giá trị không phải chuỗi, ký tự đặc biệt của LIKE), chặn khi lưu permission; parity tests/parity/src/items theo mẫu field-compare.test.ts trên Postgres, SQLite, MySQL (cùng request gửi hai app, đo câu trả lời của Directus), khối GraphQL trong tests/parity/src/graphql/read.test.ts và normalizer; E2E apps/web-e2e ở ba cấu hình (proxy tới Directus: ghi kết quả của Directus); tài liệu trong app (033) ở hai ngôn ngữ. Ngoài phạm vi: toán tử không phân biệt dấu tiếng Việt; _iin, _nicontains cho mảng; index tự tạo cho LOWER(col); đổi collation của DB; sửa kiểu lỗi của _icontains trong validation (đang là contains, giữ như Directus 11); ba toán tử trong filter json path của 023 và $FIELD của 028 (clarify xác nhận).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Hỏi chủ dự án năm câu của bảng "Câu hỏi chủ dự án" ở docs/speckit/044-insensitive-filter-operators.md nếu spec chưa có câu trả lời, mỗi câu kèm đề xuất và hậu quả với Directus chạy trên cùng DB: 1. kiểu field nào có ba toán tử (đề xuất: string, text, csv, binary; uuid, số, ngày, json, hash không); 2. permission có được dùng không (đề xuất: API từ chối khi lưu như D-185, D-204, vì rule đó làm Directus trả 400 cho mọi request đọc của policy; phương án khác: cho phép và ghi rủi ro); 3. validation và condition có được dùng không (đề xuất: không ở bản đầu; phương án khác: thêm luật Joi ở API và ở web, chấp nhận Directus bỏ qua luật đó khi ghi); 4. ba toán tử hiện ở đâu trên giao diện (đề xuất: bộ lọc trang Content và drawer chọn item; phương án khác: mọi chỗ có bộ lọc); 5. GraphQL cùng feature (đề xuất: có). Hỏi thêm nếu còn lượt: field id trong GraphQL (id_filter_operators dùng cho khóa chính kiểu chuỗi và uuid) có nhận ba toán tử như Directus 12 không khi REST từ chối uuid; filter json path kiểu text của 023 có nhận không (đề xuất: không ở bản đầu). Mặc định không hỏi, ghi vào spec: tên toán tử đúng như Directus 12 (_ieq, _nieq, _nicontains); _ieq null và _nieq null như _eq và _neq; giá trị không phải chuỗi so như _eq, _neq; field có special conceal vẫn chỉ nhận các toán tử của hash; nhãn theo mẫu nhãn đang có của _icontains; không đổi câu trả lời của bất kỳ request nào không dùng ba toán tử. Ghi "Clarifications" vào spec; D-250.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-250+; chủ thiết kế duyệt gạch đầu dòng thêm vào Q-7 trước lượt web)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Được tham khảo và chép code của Directus 12 PR 28350 theo mục "Dùng code của Directus 12" ở docs/speckit/044-insensitive-filter-operators.md: đọc diff trước, research.md ghi từng file là chép, sửa hay tự viết. Phần chung BE và FE: mục 7 của SPECKIT-GUIDE.md. Feature 044 có cả BE và FE, không dependency mới, không migration, không DDL, không biến môi trường. Đọc trước: phần "Ghi chú" ở docs/speckit/044-insensitive-filter-operators.md; docs/speckit/028-field-compare-filter.md và specs/028-field-compare-filter (mẫu gần nhất: đo Directus, chặn permission, GraphQL, normalizer, E2E); libs/utils/src/shared/get-filter-operators-for-type.ts (:20 nhóm chuỗi chỉ có icontains); apps/api/src/database/run-ast/lib/apply-query/filter/validate-operator.ts (:11 chỗ trả 400) và filter/index.ts (:205, :211 chỗ gọi); filter/operator.ts (:227 _ieq, :231 _nieq, :247 _nicontains đã có SQL, gọi compareValue.toLowerCase() nên giá trị không phải chuỗi sẽ ném lỗi; hai chỗ xử lý null của _eq, _neq ở đầu applyOperator và applyOperatorToRaw); apps/api/src/utils/validate-query.ts (:102 danh sách case, nhánh default); apps/api/src/services/graphql/schema/read.ts (:67 id_filter_operators, :130 string_filter_operators) và utils/replace-funcs.ts; apps/api/src/services/permissions.service.ts (:204 hàm chặn của D-185, D-204) và service của /backoffice/permissions; libs/types/src/filter.ts (:60), libs/system-data/src/types.ts (:136); libs/utils/src/shared/generate-joi.ts (:13 luật contains, icontains, ncontains; :174) và libs/validation/src/utils/joi-to-error-extensions.ts, errors/failed-validation.ts (chỉ khi clarify cho validation dùng ba toán tử; một session khác đang sửa generate-joi.ts và joi-to-error-extensions.ts cho bản vá bảo mật, đọc lại hai file trên main trước khi sửa); web: apps/web/src/interfaces/_system/system-filter/Nodes.vue (:23, :360) và SystemFilter.vue (:10, :181) lấy getFilterOperatorsForType từ gói npm @directus/utils 13.4.1, không phải libs/utils, nên danh sách ở web cần một hàm bọc riêng; InputGroup.vue (:384 danh sách toán tử dùng ô nhập chữ); các prop includeJsonPath, includeFieldCompare (đường FieldList → SearchInput → SystemFilter → Nodes → InputGroup) làm mẫu nếu ba toán tử chỉ hiện ở Content; apps/web/src/lang/translations/en-US.json (operators.icontains ở :939, chưa có ieq, nieq, nicontains), lang/overlay/{en-US,vi-VN}.ts (chỉ khóa phẳng), lang/corrections/vi-VN.ts (:44 operators lồng nhau); apps/web/src/components/form/utils/validate-item.ts (:5) và apply-conditions.ts (:4) dùng validatePayload của gói npm; tests/parity/src/items/field-compare.test.ts, json-path.test.ts, tests/parity/src/graphql/read.test.ts, tests/parity/src/normalizers.ts (D-186, D-205 bỏ cả kiểu input và field *_json, *_field; 044 phải bỏ ba field bên trong hai kiểu input có sẵn), tests/parity/accepted-differences.ts (D-184, D-185, D-203 làm mẫu) và tests/parity/src/spec-differences.ts; apps/web-e2e/src/content-filter-field-compare.spec.ts; design-system/README.md, docs/component-specs.md (recipe Q-7), docs/layout-patterns.md, qa/handoff-checklist.md; apps/web/src/docs/content/guides/content.md, field-compare-filter.md và bản en; directus/packages/utils/shared/get-filter-operators-for-type.ts và directus/api/src/database/run-ast/lib/apply-query/filter (bản 11.17.4 để ghi khác biệt). Quyết định kỹ thuật cần ghi ở plan: 1. Danh sách toán tử theo kiểu: thêm vào get-filter-operators-for-type của libs/utils (dùng cho API) và chỗ nào ở web; nếu clarify chọn "không cho validation" thì includeValidation không được trả ba toán tử, ghi cách tách. 2. operator.ts: null, giá trị không phải chuỗi, ký tự % và _ của LIKE giữ như _icontains hiện có; không ghép chuỗi SQL. 3. Chặn permission: mở rộng hàm của D-185, D-204, áp cho cả permissions và validation của rule theo câu trả lời; thông báo lỗi. 4. GraphQL: ba field trong hai kiểu input; có cần rewrite trước sanitizeQuery không (đề xuất: không, tên trùng với REST); normalizer bỏ đúng ba field. 5. Web: nơi bật theo câu hỏi 4; nhãn (khóa overlay phẳng, cách nối với operators.<tên> mà Nodes.vue đang dùng); bookmark cũ không đổi. 6. Đo ở lượt 1 và ghi vào research.md: Directus 11.17.4 với ba toán tử ở REST, SEARCH, GraphQL và bookmark (mã lỗi, thông báo) trên Postgres, SQLite, MySQL; kết quả của LOWER với chữ có dấu tiếng Việt ở ba vendor; MySQL với collation không phân biệt hoa thường sẵn có (_eq đã khớp, ghi vào spec); thời gian của _ieq và _nicontains trên bảng seed 10 triệu dòng của benchmark items, có và không có index trigram của 030, để quyết định có thêm dòng benchmark hay chỉ ghi giới hạn. Kết quả khác spec thì dừng, báo chủ dự án. 7. Test: unit (danh sách theo kiểu, operator, validate-operator, chặn permission), parity items/insensitive-operators.test.ts với mục D-250 loại http chỉ cho collection parity_insensitive_*, khối GraphQL và normalizer, E2E content-filter-insensitive.spec.ts ở ba cấu hình. 8. Docs 033: mục trong guides/content.md (hoặc trang filter có sẵn) vi và en, chụp lại ảnh nếu ảnh có danh sách toán tử; chữ Directus không xuất hiện trong docs. 9. Câu hỏi mở cho chủ thiết kế: nhãn en-US và vi-VN của ba mục, vị trí trong danh sách (cạnh _icontains hay cuối nhóm), gạch đầu dòng thêm vào Q-7; plan liệt kê đề xuất, không tự chọn. Kết quả: research.md (số đo), contracts (REST, GraphQL, permission, web), quickstart.md; không có data-model mới.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. api-compat: D-250.x ghi đủ trong bảng FR-101 và có mục trong accepted-differences.ts; request không dùng ba toán tử vẫn giống Directus (kể cả thông báo 400 của toán tử lạ khác và của kiểu field không được phép); mỗi kiểu field có yêu cầu rõ là nhận hay từ chối; null và giá trị không phải chuỗi có yêu cầu, không trường hợp nào trả 500; giá trị chỉ vào SQL qua binding; permission và validation có ba toán tử có yêu cầu theo câu trả lời của chủ dự án; GraphQL introspection và SDL ngoài ba field mới vẫn giống; hành vi của Directus với bookmark và request là số đo, không phải suy đoán; giới hạn về index và về chữ có dấu có trong spec và trong trang hướng dẫn. ux: ba mục có nhãn ở hai ngôn ngữ, ô giá trị đúng loại, bookmark lưu và mở lại đúng, nơi không bật thì danh sách không đổi; không yêu cầu nào tự chọn giao diện thay cho chủ thiết kế.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Chia hai lượt: lượt 1 API (số đo của plan điểm 6 ghi vào research.md trước; danh sách toán tử theo kiểu, operator, validate-query, chặn permission theo clarify, GraphQL và normalizer; bảng D-250 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit) với unit và parity trên Postgres, SQLite, MySQL; lượt 2 web và đóng feature (danh sách toán tử ở nơi clarify đã chốt, nhãn en-US và vi-VN, gạch đầu dòng của Q-7 sau khi chủ thiết kế duyệt, E2E ba cấu hình, docs guides vi và en, rà spec và tài liệu cũ, CLAUDE.md, SPECKIT-GUIDE.md). Nếu lượt 1 đo ra kết quả khác spec (Directus không trả 400, vendor nào cho kết quả LOWER khác) thì dừng, báo chủ dự án. Mỗi lượt kết thúc bằng lint, typecheck, unit, parity hoặc E2E liên quan, rồi commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json), chạy graphify update . sau khi sửa code.
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Lượt 1: API (đo Directus và các vendor trước, ghi research.md; danh sách toán tử theo kiểu, operator với null và giá trị không phải chuỗi, validate-query, chặn permission theo clarify, GraphQL hai kiểu input, normalizer parity; bảng D-250 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit) với unit và parity trên Postgres, SQLite, MySQL. Được tham khảo và chép code của Directus 12 PR 28350 theo mục "Dùng code của Directus 12" ở docs/speckit/044-insensitive-filter-operators.md; chỗ spec khác Directus 12 thì theo spec. Comment theo Nguyên tắc IX ("DR"); mỗi chỗ sửa code port ghi `Backoffice (spec 044, D-250)`. Kết quả đo khác spec thì dừng và báo. Với bộ lọc file, parity chạy bằng TEST_DB=<vendor>. Commit thẳng main theo Conventional Commits khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json; chạy graphify update . sau khi sửa code.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Lượt 2: web và đóng feature, sau khi chủ thiết kế duyệt gạch đầu dòng của Q-7 (ba mục trong danh sách toán tử ở nơi clarify đã chốt, ô nhập chữ, nhãn overlay en-US và vi-VN, bookmark) với unit, test trình duyệt nếu danh sách đổi chiều cao hay thứ tự focus, E2E content-filter-insensitive.spec.ts ở ba cấu hình; mục trong guides vi và en, ảnh docs:shots nếu ảnh cũ có danh sách toán tử; rà spec và tài liệu cũ (ghi chú "(044: ...)" ở spec 005, 011, 014 chỗ liệt kê toán tử filter, design-system/docs/component-specs.md recipe Q-7, tests/parity/README.md); cập nhật CLAUDE.md (Active Technologies, Recent Changes) và SPECKIT-GUIDE.md (dòng 044 ở mục 5, ghi chú ở mục 6); đóng spec (Status, D-250.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau một lượt implement khi nghi còn phần chưa làm; lệnh so
code với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Không thêm task cho phần ngoài phạm vi (không phân biệt dấu, index cho LOWER, json path của 023, $FIELD của 028, và validation, condition nếu clarify chốt là không). Thiếu số đo của một vendor, thiếu mục accepted-differences cho một mã D, thiếu ca E2E ở một cấu hình hay thiếu bản en của trang hướng dẫn thì thêm task.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-29; các câu hỏi chốt ở `/speckit.clarify` ngày 2026-12-29 và 2026-12-30, chi tiết trong
`specs/044-insensitive-filter-operators/spec.md`; chỗ nào khác các khối lệnh ở trên thì theo spec):

| Câu hỏi                         | Trả lời                                                                                   | Trạng thái |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| Làm feature này                 | Có (đề xuất số 1 của lần rà Directus 12)                                                  | Chốt       |
| Tên toán tử                     | `_ieq`, `_nieq`, `_nicontains` như Directus 12                                            | Chốt       |
| Kiểu field (câu 1)              | `string`, `text`, `csv`, `binary`                                                         | Chốt       |
| Permission (câu 2)              | API từ chối khi lưu rule lọc item ở `/permissions`                                        | Chốt       |
| Validation, condition (câu 3)   | Có, cả validation của permission và rule của quyền import, export (khác đề xuất; D-250.5) | Chốt       |
| Nơi hiện trên giao diện (câu 4) | Mọi bộ lọc, trừ tab rule lọc item của permission (khác đề xuất)                           | Chốt       |
| GraphQL (câu 5)                 | Cùng feature, field chuỗi và field id                                                     | Chốt       |
| Chữ `true`, `false`             | Đổi về chữ rồi so (khác mặc định của khối 2)                                              | Chốt       |
| Đường dẫn json của 023          | Có, kiểu chữ (khác đề xuất)                                                               | Chốt       |
| Số lượt                         | Hai: API, rồi web và tài liệu                                                             | Chốt       |
| D-250+, gạch đầu dòng của Q-7   | Duyệt hết ngày 2026-12-30; nhãn, câu lỗi, vị trí: `contracts/web.md` §5                   | Chốt       |

## Ghi chú đưa vào spec và plan 044 (đọc code ngày 2026-12-29, chưa chạy thử)

- SQL của ba toán tử đã có: `apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts:227` (`_ieq`, `LOWER(??) = ?`),
  `:231` (`_nieq`, `LOWER(??) <> ?`), `:247` (`_nicontains`, `LOWER(??) NOT LIKE ?`). Cả ba gọi
  `compareValue.toLowerCase()`. [Inference] Giá trị không phải chuỗi sẽ ném `TypeError` (500) khi toán tử được mở.
- Chỗ từ chối: `filter/validate-operator.ts:11` so toán tử với `getFilterOperatorsForType(type)` rồi ném
  `InvalidQueryError`; gọi từ `filter/index.ts:205` và `:211`.
- `libs/utils/src/shared/get-filter-operators-for-type.ts:20`: nhóm `binary`, `string`, `text`, `csv` có `icontains`,
  không có `ieq`, `nieq`, `nicontains`. `uuid` (`:47`) chỉ có `eq`, `neq`, `null`, `nnull`, `in`, `nin`.
- `apps/api/src/utils/validate-query.ts:102`: danh sách `case` không có ba toán tử, nhưng nhánh `default` kiểm giá trị
  như kiểu nguyên thủy, nên request qua được bước này.
- GraphQL: `apps/api/src/services/graphql/schema/read.ts:67` (`id_filter_operators`) và `:130`
  (`string_filter_operators`) chỉ có `_icontains`.
- Một session khác đang sửa `generate-joi.ts` và `joi-to-error-extensions.ts` (bản vá bảo mật, chưa commit ngày
  2026-12-29): số dòng của hai file này ở dưới và trong khối plan là của bản đang sửa, plan đọc lại trên `main`.
- Validation: `libs/utils/src/shared/generate-joi.ts:13` định nghĩa luật `contains`, `icontains`, `ncontains`; chuỗi
  `if (operator === ...)` từ `:131` không có nhánh cho toán tử lạ. [Inference] Rule có `_ieq` không sinh luật nào, giá
  trị nào cũng qua, ở cả hai app.
- Web: `Nodes.vue:23` và `SystemFilter.vue:10` import `getFilterOperatorsForType` từ gói npm `@directus/utils` 13.4.1.
  Sửa `libs/utils` không đổi danh sách ở web. `validate-item.ts:5` và `apply-conditions.ts:4` dùng `validatePayload`
  của cùng gói npm. [Inference] Validation và condition có `_ieq` không được kiểm ở trình duyệt nếu web không có luật
  riêng.
- Nhãn: `apps/web/src/lang/translations/en-US.json:939` có `operators.icontains` ("Contains (insensitive)"); không có
  khóa `operators.ieq`, `operators.nieq`, `operators.nicontains`. Overlay chỉ nhận khóa phẳng (bài học 2026-12-12).
- Bộ lọc `SystemFilter` được dùng ở: trang Content (`SearchInput`), export, form preset, trang Users, chín panel của
  Insights, chín interface quan hệ và file, validation và condition của field, hai tab của permission.
- Directus 12 PR 28350 (đọc mô tả và diff ngày 2026-12-29): thêm ba toán tử cho nhóm chuỗi, cho
  `id_filter_operators` và `string_filter_operators` của GraphQL, thêm luật Joi với kiểu lỗi `ieq`, `nieq`,
  `nicontains`; `_ieq null` và `_nieq null` xử lý như `_eq`, `_neq`; giá trị không phải chuỗi so như `_eq`, `_neq`.
  [Unverified] PR ghi đã chạy e2e trên SQLite, Postgres, MySQL, Oracle và chưa chạy MariaDB, MSSQL, CockroachDB; đây là
  lời của tác giả PR, repo này chưa đo vendor nào.
- [Unverified] Directus 11.17.4 trả gì với ba toán tử ở GraphQL (lỗi validate của GraphQL vì field input không tồn
  tại) và khi mở bookmark; đo ở lượt 1.
- [Inference] `LOWER(col) = ?` không dùng index B-tree trên `col`; index trigram của 030 tạo trên `lower(col)` nên có
  thể giúp `LIKE`, chưa đo cho `NOT LIKE` và `=`.
