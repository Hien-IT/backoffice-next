# Research: Danh sách Flows: nhân bản, tìm kiếm và bộ lọc, tên dịch được (045)

Đọc code và đo thử ngày 2026-12-30, chưa viết code của feature. Phép đo dùng container tạm (đã xóa): `postgres:16-alpine`,
`directus/directus:11.17.4` và API Backoffice (`hiennd23/backoffice-api:local`, dựng ngày 2026-12-30) trên cùng một DB và
Redis. "Đo" là đã chạy; câu không có nhãn đó là đọc code. Đường dẫn tính từ `apps/web/src/` khi không ghi khác.

| # | Câu hỏi | Mục |
|---|---------|-----|
| 1 | Cách nhân bản, tất cả hoặc không gì cả | R1, R2 |
| 2 | Trường được sao chép | R2 |
| 3 | Quyền | R3 |
| 4 | Tìm kiếm | R4 |
| 5 | Bộ lọc chạy trên trang | R5, R6 |
| 6 | Dịch tên | R7 |
| 7 | Ô tên trong drawer | R8 |
| 8 | Chọn dòng, trạng thái rỗng, sắp xếp | R9 |
| 9 | Directus app và chạy song song | R10 |
| 10 | Test nào bị ảnh hưởng | R11 |
| 11 | Chép gì từ Directus 12 | R12 |
| 12 | Tài liệu, chuỗi | R13 |

## R1. Nhân bản bằng một request

**Decision**: một `POST /flows` có cả thao tác, sau một request đọc.

- `operations: { create: [...], update: [], delete: [] }`, mỗi thao tác mang `id` mới do trang sinh (UUID v4).
- Thứ tự trong `create`: thao tác con trước, thao tác cha sau. Khi ghi thao tác cha, thao tác mà nó trỏ tới đã có.
- `resolve`, `reject` là id mới của thao tác đích; `operation` của flow là id mới của thao tác đầu.
- `status: 'inactive'` có ngay trong request này.

**Số đo** (cả Directus 11.17.4 và Backoffice, flow có chuỗi resolve, nhánh reject và một thao tác rời):

| Phép thử | Directus | Backoffice |
|----------|----------|------------|
| Con trước, cha sau | 200; 12/12 thao tác, mọi trường và nối giống gốc, flow gốc không đổi | như Directus |
| Cha trước, con sau | 400 `Invalid foreign key ... "resolve"`; 0 flow, 0 thao tác còn lại | như Directus |
| Một thao tác thiếu `key` | 400 `FAILED_VALIDATION`; 0 flow, 0 thao tác còn lại | như Directus |
| Flow 50 thao tác, 5 lần | 272–285 ms | 100–248 ms |
| Flow 200 thao tác, 5 lần | 1037–1085 ms | 509–985 ms |
| Tên 260 ký tự | 400 `VALUE_TOO_LONG` | như Directus |

**Rationale**: API chạy cả request trong một transaction, nên "tất cả hoặc không gì cả" (FR-009) do DB bảo đảm, không cần
bước dọn. Số request không phụ thuộc số thao tác.

**Alternatives considered**: bốn request như Directus 12 (tạo flow, tạo thao tác, nối lại, xóa flow khi lỗi). Bị loại: khi
request xóa cũng lỗi thì còn flow dở, và phải viết thêm phần dọn. Gửi cây lồng như `use-flow-editor.ts` cũng bị loại: thao
tác con lồng trong `resolve` cần id của flow, mà flow chưa có.

**UUID**: `crypto.randomUUID` không có ở trang HTTP ngoài localhost, và `apps/web` không có gói `uuid`. Dùng
`crypto.getRandomValues` trong một hàm ngắn đặt ngay trong `use-duplicate.ts`; không thêm dependency.

## R2. Đọc lại flow gốc và trường được sao chép

**Decision**: khi người dùng xác nhận, gửi `GET /flows/<id>` với `fields: ['*', 'operations.*']` và
`deep: { operations: { _limit: -1 } }`. Body của `POST` dựng từ câu trả lời, bằng danh sách trường cố định:

- Flow: `icon`, `color`, `description`, `accountability`, `trigger`, `options`.
- Thao tác: `name`, `key`, `type`, `position_x`, `position_y`, `options`.
- Nối: `operation` của flow, `resolve` và `reject` của thao tác, đổi sang id mới.

**Số đo**: không có `_limit` thì cả hai API chỉ trả **100 thao tác** của flow có 150 thao tác; với `_limit: -1` trả đủ 150.
Flow không tồn tại: 403 ở cả hai API.

**Hàng rào**: nếu một `resolve` hay `reject` trỏ tới thao tác không có trong câu trả lời thì danh sách đã bị cắt (ví dụ
`QUERY_LIMIT_MAX` nhỏ), vì DB có khóa ngoại cho hai cột này. Khi đó báo lỗi và không ghi gì. `operation` của flow không có
khóa ngoại nên có thể trỏ tới thao tác đã mất; trường hợp đó ghi null.

**Rationale**: danh sách trường cố định là cách duy nhất không mang theo cột admin thêm (FR-004), id, ngày và người tạo.
Giá trị lấy từ API nên chuỗi `$t:` trong tùy chọn không bị dịch.

**Ghi nhận ngoài phạm vi**: store flows (`stores/flows.ts`) đọc `operations.*` không có `_limit`, như Directus, nên trang
sửa flow cũng chỉ thấy 100 thao tác đầu của một flow lớn hơn. [Inference] `FlowManager.load` ở API (`apps/api/src/flows.ts:204`)
đọc cùng cách nên cũng chỉ chạy 100 thao tác đó. Feature này không sửa cả hai.

## R3. Quyền

**Decision**: mục menu bị tắt khi `createAllowed` của `directus_flows` hoặc của `directus_operations` khác `true`, lấy từ
`useCollectionPermissions` như `updateAllowed` của mục bật, tắt. Module Settings chỉ mở cho admin (`modules/settings.ts:299`)
nên chỉ unit test chạm tới nhánh này.

## R4. Tìm kiếm

**Decision**: một hàm thuần trong `modules/settings/routes/flows/search-flows.ts`: tách từ khóa theo khoảng trắng, mọi từ phải
có trong `fold(tên hiển thị + xuống dòng + mô tả)`.

`fold` hiện nằm ở `docs/search.ts`, file này kéo theo bộ đọc Markdown. Chuyển `fold` sang `utils/fold.ts`; `docs/search.ts` và
`DocsNavigation.vue` lấy từ đó. Hành vi của ô tìm trang tài liệu không đổi.

**Alternatives considered**: đưa từ khóa vào bộ lọc dưới dạng `_icontains`. Bị loại vì bộ lọc không bỏ dấu (clarify câu 4).

## R5. Bộ lọc chạy trên trang: hàm kiểm riêng

**Decision**: hàm thuần `filterItems(items, filter, typeOf)` trong `utils/filter-items.ts` (cùng tên với file của Directus 12,
nội dung tự viết, khoảng 60 dòng): một bảng toán tử dương, dạng phủ định suy ra từ dạng dương. Không dùng `validatePayload`.

**Số đo 1**, so ba cách trên cùng 10 flow (số flow khớp):

| Điều kiện | API, Postgres | Hàm riêng | `validatePayload` (cách của Directus 12) |
|-----------|---------------|-----------|------------------------------------------|
| mô tả trống (`_empty`) | 4 | 4 | 1 |
| mô tả không trống (`_nempty`) | 6 | 6 | 9 |
| mô tả khác `x` (`_neq`) | 7 | 7 | 10 |
| mô tả không thuộc `[x]` (`_nin`) | 7 | 7 | 10 |
| icon khác `bolt` (`_neq`) | 0 | 0 | 6 |

**Số đo 2**, hàm thử của R5 so với API Backoffice trên Postgres: 3.480 điều kiện (mọi toán tử của mọi kiểu ở R6, hàm ngày
giờ, nhóm lồng nhau; giá trị null, rỗng, chữ có dấu, `%`, `_`, `\`, xuống dòng), chạy ở hai múi giờ của trình duyệt
(Asia/Ho_Chi_Minh, America/New_York): 3.438 giống, 40 điều kiện API trả 500, 2 khác. Hai chỗ khác là `id` viết hoa; hàm thật
đổi uuid về chữ thường trước khi so.

**Tốc độ** (Node, 200 flow, 4 điều kiện lồng nhau): 0,27 ms; `validatePayload` 13,2 ms.

**Quy tắc phải giữ để giống API**:

| Điểm | Quy tắc |
|------|---------|
| null | Mọi so sánh với null là không khớp, kể cả dạng phủ định. Chỉ `_null` và `_empty` khớp null |
| `_contains`, `_starts_with`, `_ends_with` và các dạng của chúng | Mẫu `LIKE`: `%` là đoạn bất kỳ, `_` là một ký tự, `\` là ký tự thoát |
| Số | So theo số, kể cả khi API trả chuỗi (`decimal`, `bigInteger`) |
| `timestamp` | So theo thời điểm. `date`, `dateTime`, `time` so theo chuỗi |
| Hàm `year` ... `second` | Tính theo UTC; `week` là tuần ISO. Hàm của `@directus/utils` tính `day`, `weekday`, `week` theo giờ máy nên lệch |
| Giá trị động `$NOW(...)` | `parseFilter` của `@directus/utils`, tắt phần ép kiểu |

**Chỗ cố ý khác API** (ghi vào FR-022):

| Điều kiện | API (đo) | Trang Flows |
|-----------|----------|-------------|
| Chưa có giá trị: `null`, danh sách rỗng, `_between` thiếu một đầu | `_contains` null tìm chữ "null"; `_icontains`, `_istarts_with` null trả 500; danh sách rỗng trả 400 | Bỏ qua điều kiện đó cho tới khi có giá trị |
| Gõ chữ `null` | Đọc là không có giá trị | Là chữ "null" |
| `_empty`, `_nempty`, `_contains`, `_ncontains` trên ngày giờ | 500 (`timestamp`) | `_empty` là null; `_contains` tìm trên chuỗi giá trị |

Trang Content gửi điều kiện chưa có giá trị tới API nên bảng trống hoặc báo lỗi trong lúc người dùng còn đang gõ. Ở trang
Flows bảng giữ nguyên tới khi điều kiện đủ.

## R6. Field và danh sách giá trị trong bộ lọc

**Decision**: hai prop tùy chọn, mặc định không có, nên bộ lọc ở nơi khác không đổi (FR-023):

| Prop | Đi qua | Tác dụng |
|------|--------|----------|
| `fieldFilter` | `SearchInput` → `SystemFilter` → `Nodes`, kể cả `Nodes` trong nhóm → `FieldList` (đã có prop này) | Field nào được chọn; field quan hệ bị loại ở đây |
| `fieldChoices` | `SearchInput` → `SystemFilter` → `Nodes`, kể cả trong nhóm → `InputGroup` | Danh sách giá trị của một field khi field không khai báo |

`Nodes` trong nhóm hiện không nhận `includeRelations` và `relationalFieldSelectable` từ `Nodes` ngoài (lỗi có sẵn của Directus
11, Directus 12 đã sửa). Feature này không cần hai prop đó, nên để nguyên: sửa sẽ đổi bộ lọc ở nơi khác (FR-023).

**Field được chọn** ở trang Flows: field không có quan hệ, kiểu `string`, `text`, `integer`, `bigInteger`, `float`, `decimal`,
`boolean`, `date`, `dateTime`, `time`, `timestamp`, `uuid`. Với DB chuẩn là: id, name, icon, color, description, status,
trigger, accountability, date_created. Cột admin thêm thuộc các kiểu này cũng có, vì store nạp `*`. Không có `options` (json):
`count(options)` trả 500 ở cả hai API (đo), và tùy chọn của trigger không phải một giá trị đơn. Field nhóm (alias) bị loại nên
cột admin thêm nằm trong nhóm cũng không hiện; đây là giới hạn đã ghi ở FR-021.

**Danh sách giá trị**: status (`active`, `inactive`), trigger (tên từ `getTriggers()`), accountability (`all`, `activity`), với
tên mà drawer của flow dùng. "Không theo dõi" là null nên lọc bằng "trống". Có danh sách thì toán tử mặc định là "bằng" và ô
giá trị là ô chọn, như field có `choices` hiện nay.

**Alternatives considered**: gắn `choices` vào field trong store fields. Bị loại vì đổi bộ lọc của mọi nơi chạm tới
`directus_flows` (FR-023).

## R7. Dịch tên

**Decision**: hàm `flowName(name)` trong `utils/flow-name.ts`, gọi `translateString` có sẵn (bỏ `$t:` ở đầu, phần còn lại là
khóa), rồi trả lại chuỗi gốc khi kết quả rỗng. Dùng ở:

| Chỗ của FR-027 | Cách |
|----------------|------|
| 1. Danh sách Flows | Một computed đổi `name` của từng dòng; mọi chỗ trong trang đọc dòng đó |
| 2, 3, 4. Trang flow, "Copy To", drawer thao tác | Gọi hàm tại chỗ hiện tên |
| 5, 6. Nút flow tay, lời báo | Đổi `name` trong `manualFlows` của `use-run-manual-flow.ts`; `currentFlow` lấy từ đó nên lời báo theo |
| 7, 8. Hai ô chọn flow | Gọi hàm khi dựng danh sách |

`i18n.global.t` là reactive nên đổi ngôn ngữ (D-242) và nạp lại chuỗi dịch đều cập nhật mà không tải lại trang.

Không dùng `translate(chuỗi)`: biểu thức `\$t:[a-zA-Z0-9.-]*` không nhận `_`, trong khi ô khóa dịch tạo khóa bằng `snakeCase`.

**Rà lại sau khi sửa (T022, 2026-12-30)**: tìm `.name` của flow, `useFlowsStore`, `manualFlows` trong `apps/web/src`. Đủ tám hàng
của FR-027, không thêm nơi nào. `FlowSidebarDetail.vue` in tên từ `manualFlows` nên không phải sửa; test của nó giả lập
composable, ca tên dịch nằm ở `use-run-manual-flow.test.ts` và E2E. Trang Environment Sync, Activity, store flows và shim cho
extension giữ chuỗi đang lưu (FR-031).

**Khóa không có bản dịch**: hàm trả tên khóa, và `lang/index.ts` ghi một cảnh báo `[i18n] missing key:`. E2E coi cảnh báo đó là
lỗi, nên ca này chỉ có ở unit test.

## R8. Ô tên trong drawer

**Decision**: component nhỏ `components/FlowNameInput.vue` (trong thư mục flows) cấp nhãn qua `FORM_FIELD_A11Y` rồi vẽ
`InputTranslatedString` có sẵn, như `SqlEditor.vue` của 042. Không sửa `InputTranslatedString`.

- Ô nhập giữ tên trợ năng "Name", nên các test tìm ô theo tên vẫn chạy.
- Khi tên là khóa dịch, `InputTranslatedString` hiện một nút mà bấm hay nhấn Enter là xóa khóa, và không nhận `autofocus`.
  Giữ nguyên như vậy. Đo trên app thật: mở drawer để tạo thì focus ở
  khung drawer, để sửa thì ở tab đầu tiên, trước và sau khi đổi ô tên như nhau; nút khóa không nhận focus lúc mở (FR-033).
- Bấm vào nhãn "Name" khi tên là khóa dịch không được làm mất tên: nhãn chỉ trỏ tới ô (`for`) khi ô là ô chữ.
- Chữ của nút khóa trong `InputTranslatedString` là brand-500 trên brand-50, 4,34:1, dưới AA. File đó nằm ngoài phạm vi, nên
  `FlowNameInput` tô đậm hơn (brand-600) chỉ ở drawer này; các nơi khác dùng ô đó vẫn 4,34:1.
  Từ 2026-12-31 (chủ dự án) `InputTranslatedString` tự dùng brand-600 (5,83:1), nên `FlowNameInput` không còn tô riêng.
- Xóa hết chữ thì giá trị là `null` thay cho chuỗi rỗng; hai điều kiện khóa nút và khóa tab đã nhận cả hai.
- Mở drawer có thêm `GET /translations` (danh sách khóa), đường đã có trong danh sách cho phép (#25). Mở trang Flows vẫn không
  gửi request.

## R9. Chọn dòng, trạng thái rỗng, sắp xếp

- Từ khóa hoặc bộ lọc đổi: xóa hết lựa chọn.
- Dữ liệu đổi trong lúc lọc (tắt một flow khi đang lọc "đang bật"): bỏ khỏi lựa chọn những dòng không còn hiện.
- Nút hàng loạt tính trên các dòng vừa được chọn vừa đang hiện, không tính trên store.
- Hai trạng thái rỗng: store không có flow thì "No Flows"; có flow mà không dòng nào khớp thì "No Results".
- Sắp xếp: giữ `sortBy`, thay `name` bằng tên hiển thị.

## R10. Directus app 11.17.4 (đo)

| Chỗ | Hiện gì với tên `$t:approve_order` (đã có bản dịch) |
|-----|------------------------------------------------------|
| Danh sách Flows | `$t:approve_order` |
| Tiêu đề trang flow | `$t:approve_order` |
| Nút flow tay ở trang item | `$t:approve_order` |
| Lời báo sau khi chạy | `Flow "$t:approve_order" triggered successfully` |

Không có lỗi trang; flow chạy bình thường.

Flow nhân bản từ Backoffice, mở và chạy ở cả hai app:

| Phép thử | Directus | Backoffice |
|----------|----------|------------|
| Webhook của bản sao khi còn tắt | 403 | 403 |
| Webhook của bản sao sau khi bật | 204 | 204 |
| Trigger tay của bản sao sau khi bật | 204 | 204 |
| Canvas ở Directus app | đủ 7 thao tác, đúng vị trí | |

## R11. Test có sẵn bị ảnh hưởng

| File | Ảnh hưởng | Cách xử lý |
|------|-----------|------------|
| `modules/settings/routes/flows/flows.test.ts` | Menu dòng có bốn mục; ô tên là component mới | Cập nhật danh sách mục; tìm ô theo tên trợ năng |
| `test-utils/fetch.ts`, `apps/web-e2e/src/helpers/allowed-paths.ts` | `GET /flows/<id>` chưa có trong danh sách cho phép | Thêm một hàng, số kế tiếp #267 |
| `apps/web-e2e/src/settings-flows-*.spec.ts` | Tìm ô bằng `textbox` tên "Name" | Không đổi |
| `apps/web-e2e/src/payload/flows*.spec.ts` | So body ghi khi tạo, sửa, bật, tắt, xóa | Không đổi: body giữ nguyên (FR-033, FR-040) |
| `apps/web-e2e/src/settings-parity-ui.spec.ts` | So dòng, tiêu đề, trạng thái của chín nút có tên | Không đổi: không so mục menu hay ô tìm |
| `apps/web-e2e/src/responsive.spec.ts` | `/settings/flows` đã có trong danh sách; đầu trang rộng thêm | Chạy lại ở 360 px |
| `interfaces/_system/system-filter/*.test.ts` | Thêm prop tùy chọn | Không đổi; thêm ca mới |
| `docs/search.test.ts`, `modules/docs/components/DocsNavigation.test.ts` | `fold` đổi chỗ | Sửa dòng import |

Không có test đối chiếu API, deploy hay benchmark mới: không endpoint, câu lệnh SQL hay image nào đổi (Nguyên tắc V áp dụng
cho endpoint thêm hoặc sửa). Phần so với API của bộ lọc nằm ở E2E `proxy-api`.

## R12. Phần dùng của Directus 12

Đọc diff của PR 28206 và PR 27472 (tải về thư mục tạm, ngoài repo).

| File của Directus 12 | Cách dùng |
|----------------------|-----------|
| `flows/use-duplicate.ts` | Sửa: giữ dạng composable, danh sách trường, quy tắc inactive. Thay bốn request bằng R1; thêm đọc lại (R2) |
| `flows/overview.vue` | Sửa: phần `duplicateAllowed`, đổi tên từng dòng, `isFilterableField`, hai trạng thái rỗng, bỏ chọn khi đổi từ khóa hoặc bộ lọc. Không lấy: nhớ từ khóa, thư mục, xuất nhập, xóa nhiều |
| `utils/filter-items.ts` | Tự viết (R5); chỉ giữ tên file và tên hàm |
| `search-input.vue`, `system-filter.vue`, `Nodes.vue` | Chép phần truyền `fieldFilter`, kể cả vào nhóm lồng; không lấy `relationalFieldSelectable`; `fieldChoices` tự viết |
| `use-flows.ts`, `system-manual-flow-select.vue`, `flow.vue`, `operations/trigger/index.ts` (PR 27472) | Sửa: cùng chỗ, gọi `flowName` |
| `flow-drawer.vue` (PR 27472) | Sửa: qua `FlowNameInput.vue` để có nhãn |
| Test của hai PR | Không chép; các ca tương ứng có trong contracts/tests.md |

Chỗ chép ghi `Backoffice (spec 045, D-251): from DR 12 PR <số>`, chỗ khác ghi `Backoffice (spec 045, D-251)`.

## R13. Chuỗi và tài liệu

- Khóa có sẵn dùng lại: `duplicate`, `search_flow`, `flow_name`, `no_results`, `no_results_copy`, `clear_filters`, `cancel`.
  `search_flow` chưa có bản vi-VN: thêm vào `lang/supplement/vi-VN.ts`.
- Khóa mới (overlay, cả hai ngôn ngữ): `duplicate_flow`, `duplicate_flow_note`, `duplicate_flow_success`, `flows_shown`. Bảng
  chữ ở [contracts/web.md](./contracts/web.md) §6.
- Tài liệu: ba mục mới trong `docs/content/guides/flows.md` và bản `en`; một ảnh mới `flows-2` (danh sách với ô tìm và bộ lọc).
  `flows-1` là canvas, không đổi.

## Kết quả đo khác spec, đã sửa vào spec cùng ngày

1. Edge case "điều kiện chưa điền giá trị: xử lý như ở trang Content, không làm bảng trống" tự mâu thuẫn: ở trang Content các
   điều kiện đó làm bảng trống hoặc báo lỗi. Sửa thành bỏ qua điều kiện chưa có giá trị.
2. FR-022 thêm ba chỗ cố ý khác API (R5).
3. FR-021 nêu kiểu của field; `options` không có trong bộ lọc.
4. FR-012 thêm yêu cầu đọc đủ mọi thao tác, vì API cắt ở 100.
5. FR-009 và edge case mất kết nối: không còn trường hợp flow dở; chỉ còn trường hợp bản sao đã tạo xong mà app không nhận được
   câu trả lời.
6. D-251.1 ghi số đo ở R10.

## Mốc trước khi sửa (T002, 2026-12-30, 7869f794)

- Unit của `flows/`, `sf/`, `docs/`, `utils/`, `lang/`, `operations/` và các file sẽ sửa: 107 file, 1.282 test, đều xanh.
- `check-bundle`: chunk vào 290,0 KB (giới hạn 350); canvas flow 12,6 KB (60); danh sách operation 3,6 KB (25).
- Mở drawer (app thật, chromium, 1280 px): tạo flow thì focus ở khung drawer (`role="dialog"`), sửa flow thì ở tab đầu tiên.

## Kết quả lượt 2 (2026-12-30)

**Bộ lọc (R5)**: hàm thật `utils/filter-items.ts` so với API Backoffice trên Postgres, 3.462 điều kiện API trả lời (mọi toán tử của
mọi kiểu ở R6, `$NOW` trên `timestamp`, `date`, `dateTime`, hàm ngày giờ, nhóm lồng nhau), ở hai múi giờ của trình duyệt: 0 khác.
Bảng ca giữ lại 259 điều kiện (`tests/fixtures/flow-filter/cases.json`); Directus 11.17.4 cho cùng kết quả, trừ ba toán tử của
044 (400).

**Tốc độ (SC-005)**: 200 flow, chromium, từ lúc gõ tới lúc bảng đổi: 14 ms.

**Kiểm trên app thật (T053, quickstart §2)**: bản dev với API Backoffice trên SQLite, chromium, ở 1280 px và 360 px (cảm ứng, nền
tối), bằng script bấm như người dùng: tám bước đều đúng, không có lỗi trang. SC-001: flow 10 thao tác, từ lúc mở menu dòng tới lúc
thấy dòng mới: 188 ms (1280 px) và 134 ms (360 px); đây là thời gian của app, chưa tính thời gian người dùng đọc và bấm.

**Test có sẵn không ổn định trên máy này**: `content-filter-field-compare.spec.ts` "the field picker with the keyboard only" (028)
đỏ xen kẽ trên bản build production với API chạy giả lập amd64: 5/6 lần ở `4b1a4a6d` (chưa có bộ lọc của lượt 2), 3/6 lần ở bản
này; xanh trên API SQLite chạy trực tiếp (12/12 lần). Không do 045; chưa tìm nguyên nhân.

## Phase 11: sau `/speckit.converge` (2026-12-31)

**Đọc đủ thao tác (T055)**. Đo ở hai API trên Postgres với `QUERY_LIMIT_MAX=5`, `GET /flows/<id>` có `deep.operations._limit=-1`:

| Flow có | Directus 11.17.4: đọc được, `operations_count` | Backoffice |
|---------|-----------------------------------------------|------------|
| 8 thao tác | 5, `"8"` | 5, `"8"` |
| 5 thao tác | 5, `"5"` | 5, `"5"` |
| 0 thao tác | 0, `"0"` | 0, `"0"` |

`_limit: -1` thành giá trị của `QUERY_LIMIT_MAX`, còn `count(operations)` là tổng thật. **Quyết định**: thêm `count(operations)` vào
request đọc và so với số thao tác nhận được; khác nhau thì báo lỗi, không ghi. Không so `flow.operation` với danh sách: nó có thể trỏ
tới thao tác đã mất mà câu trả lời vẫn đủ.

**Hủy khi đang nhân bản (T056)**. Kiểm lại hộp thoại sau khi đọc xong, trước khi ghi. Khi `POST` đã gửi thì không rút lại được, nên bản
sao vẫn được tạo và trang báo tên nó.

**E2E (T057, T058)**: `settings-flows-overview.spec.ts` 18 test xanh ở máy với API Backoffice (1280 và 768 px) và API Directus (1280
px); `settings-flows-cross-use.spec.ts` 7/7. CI 52812431734 xanh: cả 18 test ở ba cấu hình (`proxy-api`, `proxy-directus`, `cors`),
trên Chromium. Firefox và WebKit không chạy file này: `playwright.config.ts` chỉ cho Chromium chạy các spec `settings-*` ngoài nhóm
chính (016), nên phần của 045 chưa được kiểm trên hai trình duyệt đó. Từ 2026-12-31 (chủ dự án) file này chạy trên cả ba trình duyệt ở
`proxy-api` và `proxy-directus`; `cors` vẫn chỉ có Chromium như mọi spec. CI 52834750611 (b8d7d272) xanh: 18 test ở mỗi trình duyệt,
768 và 1280 px, không test nào của file phải chạy lại.
