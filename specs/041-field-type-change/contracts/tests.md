# Contract: test của 041

Không route mới nên không có contract API. File này ghi test nào chứng minh yêu cầu nào. Các ca phụ thuộc số đo lượt 1
(research R10) được đánh dấu "sau M<n>"; nội dung mong đợi điền theo số đo lượt 1 ngày 2026-12-15 (research "Kết quả
đo lượt 1") và câu trả lời D1–D3 của chủ dự án cùng ngày.

## Số đo lượt 1 (không phải test tự động)

Mười ba phép đo M1–M13 ở research R10, kèm bảng kết quả nào thì dừng. Kết quả ghi vào cuối `research.md`. Điều kiện
dừng chung: kết quả làm đổi hành vi người dùng thấy so với spec, hoặc R6 không có nhánh nào làm được từ web.

## Parity: `tests/parity/src/schema/field-type-change.test.ts` (FR-032, FR-034, FR-038; SC-002, SC-004, SC-007)

Chạy trên Postgres, SQLite, MySQL (`getDbsToTest`), collection tạo riêng mỗi lần chạy, đăng ký ở `suite.ts`. Danh sách
cặp đọc từ `tests/fixtures/field-type-change/pairs.json` theo vendor đang chạy (`TEST_DB`: `postgres`, `sqlite3` →
`sqlite`, `mysql`). Vendor chưa đo (MSSQL, Oracle, CockroachDB) bỏ qua cả file, như FR-004 khóa ô Type ở đó, và MariaDB, MySQL 5.7
theo D3 (2026-12-31; trước đó nightly vẫn chạy file này trên các vendor đó và đỏ).

Cách chạy (sửa sau `/speckit.analyze` 2026-12-15, Nguyên tắc V): mỗi ca so hai app dùng `ddlScenario` của
`tests/parity/src/schema-management/ddl-scenario.ts` (006): `setup` dựng collection, field và dữ liệu mẫu qua Directus;
các bước (`PATCH /fields`, `GET /fields`, `GET /items`) chạy ở Directus rồi ở Backoffice với cùng tên trên database
dùng chung; so toàn bộ câu trả lời, kể cả lời báo lỗi (chỉ chuẩn hóa tên bảng tạm như 006), và cấu trúc database để
lại. Hai ca đổi ở app này rồi đọc ở app kia chạy riêng, theo khuôn `schema-management/cross-use.test.ts`. Ca đỏ vì
kết quả khác bảng hoặc vì hai app trả lời khác: không sửa giá trị mong đợi cho khớp, áp bảng dừng của research R10.

| Ca | Request | Mong đợi |
|----|---------|----------|
| Mỗi cặp, dữ liệu ép được | Cùng `PATCH /fields/:c/:f` có `type` và `schema` ở hai app, lần lượt trên cùng field (`ddlScenario`) | Mã trả lời giống nhau và là 200; `/fields` đọc lại kiểu đích ở cả hai; `/items` đọc lại dữ liệu giống nhau giữa hai app |
| Cặp nhóm 2, một dòng không ép được (Postgres, MySQL) | Như trên | Toàn bộ câu trả lời giống nhau, kể cả lời báo lỗi (chỉ chuẩn hóa tên bảng tạm), không 2xx; kiểu và dữ liệu đọc lại bằng trước khi gọi, ở cả hai app |
| Cặp nhóm 3 (Postgres, MySQL) | Như trên, dữ liệu mẫu có giá trị sẽ mất | Giống nhau giữa hai app; Postgres 200 và dữ liệu đã đổi theo `loss`; MySQL từ chối ở `text`, `json` → `string` có chuỗi dài, `integer`, `bigInteger`, `string`, `text` → `float` có số lớn hơn cột `float(10,5)` và `string` → `time` có múi giờ (đo 2026-12-15), kiểu cũ giữ nguyên; nguồn `string`, `text` có giá trị không đổi được thì bị từ chối như nhóm 2 |
| SQLite, mỗi cặp của danh sách SQLite | Như trên | 200; dữ liệu đọc lại đúng kiểu đích, giống nhau giữa hai app |
| Thiếu `schema` | `PATCH` chỉ có `type` | Giống nhau giữa hai app; 200 và kiểu đọc lại là kiểu cũ (đo bằng test này, Postgres 2026-12-15) |
| Alias | `PATCH` đổi field thường sang `alias` và field alias sang `string` | Giống nhau giữa hai app; field thường sang `alias`: 400; field alias sang `string`: 500 ở cả hai app (lỗi trong code của API vì field alias không có `schema`; đo 2026-12-15, bản trước ghi 400 là giả thuyết). Giao diện không gửi hai request này (ô Type của field alias khóa) |
| Đổi ở Backoffice, đọc và ghi ở Directus | `PATCH` ở Backoffice; `GET /fields`, `GET /items`, rồi `POST /items` một giá trị của kiểu mới ở Directus | Directus trả kiểu mới và dữ liệu theo kiểu mới ngay sau đó; item mới đọc lại giống nhau ở hai app |
| Đổi ở Directus, đọc và ghi ở Backoffice | Như dòng trên, đổi vai hai app | Như dòng trên |
| Request như giao diện gửi | `PATCH` có `type`, `schema` (`default_value: null`), `meta.interface: null`, `meta.display: null`, `meta.special` theo kiểu mới | Giống nhau giữa hai app; 200; đọc lại không còn interface, display, mặc định |
| GraphQL sau khi đổi (một cặp: `string` sang `integer`) | Query item ở `/graphql` của hai app | Giống nhau; giá trị là số |
| Mặc định (sau M3) | `PATCH` có `default_value: null` trên field có mặc định không hợp kiểu mới; cùng `PATCH` không có `default_value` | Giống nhau giữa hai app; có `null`: 200, mặc định đọc lại là `null`; không có (Postgres, MySQL): không 2xx, kiểu và mặc định giữ |
| NOT NULL (sau M4) | `PATCH` đổi kiểu field NOT NULL (một cặp nhóm 1, 2, 3) | Giống nhau; 200; `is_nullable` đọc lại vẫn `false`, dữ liệu đúng |
| Độ dài (sau M5) | `PATCH` tăng, giảm `max_length`; giảm khi có chuỗi dài hơn | Giống nhau; độ dài đọc lại là độ dài mới; giảm khi có chuỗi dài hơn: Postgres 200 và chuỗi bị cắt, MySQL 400 (lời báo `contains null values`), dữ liệu giữ, SQLite 200 và chuỗi giữ nguyên |
| Đích `string`, giá trị dài hơn độ dài (sau M11) | `json` dài hơn 255 ký tự sang `string`; `integer` sang `string` độ dài 3 | Giống nhau; Postgres 200 và chuỗi bị cắt; MySQL 400 (`is too long`), dữ liệu giữ; SQLite 200, dữ liệu giữ; `json` → `string` là nhóm 3 `truncate` trong `pairs.json` |
| Chuỗi giữ nhiều thông tin hơn kiểu đích (sau M12) | `"1.123456789"` sang `decimal`, `float`; `"2024-05-06 12:34:56"` sang `date`, `time`; chuỗi có múi giờ sang `dateTime` | Giống nhau; 200; dữ liệu theo bảng M12 của research (làm tròn, mất độ chính xác, mất phần giờ hoặc ngày, múi giờ bỏ hoặc đổi); mười cặp `string`, `text` là nhóm 3 trong `pairs.json` |
| Unique, index thường (sau M1) | `PATCH` đổi kiểu field có `is_unique`, `is_indexed` | Giống nhau; ALTER chạy thì `is_unique`, `is_indexed` đọc lại vẫn `true` (ba vendor); đích `json` (Postgres), `text` hoặc `json` (MySQL): không 2xx, kiểu giữ; `PATCH` riêng bỏ index trước rồi đổi kiểu: 200 |
| Index của 030 (sau M1, chỉ Backoffice) | Đổi kiểu field nằm trong index ghép; trên Postgres thêm index trigram | Nhánh 1 của R6: sau khi đổi kiểu, `GET` route 030 trả index ghép `ready`, cùng tên, không `missing`; trigram: sau chuỗi request của web (`DELETE` trigram rồi `PATCH` đổi sang kiểu không phải chuỗi) không còn trigram, index ghép vẫn `ready` |

- Giá trị `uuid` do test đặt sẵn, không để app tự sinh (D-192).
- Thêm một mục loại `doc` cho D-234 (feature `041`) vào `tests/parity/accepted-differences.ts`, như D-206, D-220.1,
  D-224.1; `accepted-differences.test.ts` kiểm mã có trong bảng của spec. Không mục `http`: API không khác. (Bản đầu ghi
  "không thêm mục" là sai với quy ước; sửa khi rà checklist.)
- Dữ liệu mẫu của mỗi kiểu nguồn nằm trong file test (script đo ngày 2026-12-15 ở scratchpad, không commit): null, 0,
  số âm, số ở biên (2147483647, 3000000000), số có phần thập phân, chuỗi rỗng, chuỗi 300 ký tự, chuỗi không phải số,
  ngày giờ có phần giờ, json dài hơn 255 ký tự.
- "Dữ liệu đúng" (FR-011) và "an toàn" (nhóm 1) trong test: mọi giá trị mẫu đọc lại qua `/items` mang cùng thông tin
  với giá trị gốc, có thể khác cách viết (ví dụ `boolean` sang `string` ra `"true"` trên Postgres và `"1"` trên MySQL,
  đo 2026-12-15). [Inference: bộ dữ liệu mẫu của lần đo 2026-12-15 không được ghi lại; định nghĩa và bộ mẫu ở đây là
  của test, chủ dự án chưa duyệt riêng.]
- Cặp không có trong `pairs.json` không được test ở đây (đã đo một lần ngày 2026-12-15; giao diện không gửi chúng).

## Unit web (Vitest, project `unit`)

| File | Kiểm |
|------|------|
| `type-change/pairs.test.ts` | Bảng TS bằng `pairs.json` (FR-012); mỗi vendor: không cặp nào của FR-010; SQLite không có nhóm 2, 3 (FR-011); mọi cặp nhóm 3 có `loss`, nhóm 1 và 2 không có; `float` → `decimal` có ở `postgres`, `mysql`, không có ở `sqlite` |
| `type-change/use-type-change.test.ts` | Từng giá trị của `lock` theo đúng thứ tự (FR-001..FR-005), kể cả `alias`; vendor `null` → `api`; field người dùng thêm vào `directus_users` → `system`; `targets` theo vendor; `lengthEditable` với `no_target`; field mới không bị `lock` (FR-006) |
| `type-change/payload.test.ts` | Payload luôn có `type` và `schema` (R3); `max_length`, precision và scale mặc định; `default_value: null`; không khóa thừa |
| `type-change/index-plan.test.ts` | Trigram bị bỏ hẳn khi đích không phải `string`, `text`; index ghép được tạo lại; thứ tự các bước; phần còn lại theo nhánh của R6 (sau M1) |
| `store/alterations.test.ts` | Field đã có đổi kiểu: special, interface và display `null` khi không hợp, mặc định `null` (FR-016, FR-017); chọn lại kiểu gốc trả về giá trị gốc (FR-018); field mới: snapshot hiện có không đổi (FR-006) |
| `store/index.test.ts` | `pendingTypeChange` cho đổi kiểu, đổi độ dài, cả hai, không đổi; `loss: 'truncate'` khi đích là `string` với độ dài dưới 255 (FR-014); `metaDropped`; không có câu trả lời → `type_change_unknown`, không báo thành công (FR-031); `save()` gửi payload đúng; PATCH lỗi thì ném ra khi đang đổi kiểu và không ném khi lưu thường; kiểu đọc lại khác → `type_change_not_applied` (FR-028); tạo lại index lỗi không đổi lại kiểu (FR-027) |
| `FieldDetail.test.ts` | Bấm lưu khi có `pendingTypeChange` mở hộp, chưa request nào (FR-019); Hủy không gửi gì; xác nhận gửi đúng thứ tự request; lỗi 400 và 500 giữ drawer, hiện lỗi, giữ lựa chọn (FR-029); lưu không đổi kiểu không có hộp (FR-023); đang lưu thì nút khóa (FR-031); thông báo index lỗi có `persist` (FR-027) |
| `composables/use-environment-sync.test.ts` | `vendor` từ câu trả lời; `null` khi 404; `available` không đổi cho 032, 040 |
| `AdvancedSchema` (test hiện có hoặc mới) | Danh sách ô Type của field đã có (kiểu gốc trước, chỉ kiểu đích); ô khóa có dòng lý do và `aria-describedby`; ô Length; ô Key khóa (FR-007) |
| `lang` | Mỗi khóa `type_change_*` có ở en-US và vi-VN (FR-036); `check-brand` |

## Test trình duyệt (Vitest, project `browser`, chromium, axe-core)

`type-change/TypeChangeDialog.browser.test.ts`, ô khóa trong `AdvancedSchema`, và `FieldDetail.browser.test.ts` cho lỗi
trong drawer, lỗi "chưa rõ kết quả" và toast index chưa tạo lại (thêm sau `/speckit.analyze`):

- Hộp của một cặp nhóm 1, nhóm 2, nhóm 3, đổi độ dài, có mặc định bị bỏ, có index bị bỏ: nội dung đúng mục
  (FR-019, FR-020, FR-026); nhóm 1 và 2 không có khối cảnh báo mất dữ liệu (SC-005).
- Bàn phím: mở hộp focus ở Hủy; Tab đi trong hộp; Esc đóng và focus về nút lưu; Enter ở nút danger xác nhận.
- axe, sáng và tối, cho hộp, cho ô khóa kèm lý do, cho lỗi trong drawer (SC-008). Chờ animation xong trước khi quét
  (bài học 2026-12-11).
- Tên index dài và thông báo database dài không tràn hộp hay drawer, kể cả ở cửa sổ rộng 375 px; khối thông báo của
  database cuộn được bằng bàn phím.
- Thêm vào các trạng thái quét axe: danh sách của ô Type đang mở, hộp có dòng interface hoặc display bị bỏ, lỗi "chưa
  rõ kết quả", toast index chưa tạo lại.

## E2E: `apps/web-e2e/src/settings-data-model-field-type.spec.ts` (FR-039)

Ba cấu hình, collection tạo riêng mỗi lần chạy qua API, xóa sau khi chạy.

| Ca | Cấu hình | Mong đợi |
|----|----------|----------|
| `string` → `integer`, dữ liệu ép được | `proxy-api`, `cors` | Ô Type chỉ có kiểu gốc và kiểu đích; hộp xác nhận hiện; sau khi lưu trang Content hiện số, không tải lại trang (FR-030) |
| `string` → `integer`, có dòng `"abc"` | `proxy-api`, `cors` | Lỗi trong drawer, drawer mở, ô Type còn lựa chọn; danh sách field vẫn `string` (FR-029) |
| `decimal` → `integer` | `proxy-api`, `cors` | Hộp có câu làm tròn; sau khi lưu 1.5 thành 2 |
| Field có unique và nằm trong index ghép, `integer` → `bigInteger` | `proxy-api`, `cors` | Sau khi lưu thẻ Indexes có index ghép sẵn sàng; thêm dòng trùng bị từ chối (FR-025) |
| Giảm rồi tăng độ dài của `string` | `proxy-api`, `cors` | Hộp nêu độ dài cũ, mới; giảm có cảnh báo cắt chuỗi, tăng không có (FR-014) |
| Hủy ở hộp xác nhận | `proxy-api` | Không request `PATCH /fields` |
| Khóa chính, field m2o, field alias, field `csv` | `proxy-api` | Ô Type (hoặc ô Alias) khóa, có dòng lý do |
| Field thường đã có | `proxy-directus` | Ô Type và ô Length khóa như hiện nay; không dòng lý do mới ngoài `type_change_locked_api`; mở field từ trang collection chỉ gửi request như trước 041, cộng tối đa một `GET /backoffice/sync` ở 768 px và không có ở 1280 px; mở field thứ hai không hỏi lại (FR-003, SC-009) |

- Danh sách request được phép (`helpers/allowed-paths.ts`, `test-utils/fetch.ts`): kiểm khi code; 041 không gọi đường dẫn
  mới [Inference: `GET /backoffice/sync`, `/fields`, route của 030 đã có trong danh sách].
- Database của E2E là Postgres [Unverified: theo cấu hình hiện có của profile `web`; kiểm khi viết spec E2E].

## Tài liệu (033)

- `content.test.ts` hiện có: liên kết, anchor, ảnh của mục mới ở hai ngôn ngữ.
- `check-brand`: không chữ Directus trong hai file hướng dẫn.
- Ảnh: `pnpm --filter @backoffice/web-e2e docs:shots` (tay, không chạy ở CI), hai ngôn ngữ.

## Không test tự động

- M10 (bảng 10 triệu dòng): đo một lần, ghi số vào `research.md` và tài liệu.
- Vendor ngoài Postgres, SQLite, MySQL: giao diện khóa; unit test kiểm việc khóa. M9 đo `maria`, `mysql5` một lần
  (cùng nhóm với MySQL 8; D3, chủ dự án chọn (a) 2026-12-15): test đối chiếu không chạy MariaDB, MySQL 5.7.
- Hai admin đổi cùng một field cùng lúc: không test; hành vi theo database (Edge Cases của spec).
- SC-001 (dưới 1 phút): đo tay khi đóng lượt web (quickstart).
