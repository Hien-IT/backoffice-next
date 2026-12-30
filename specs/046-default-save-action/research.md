# Research: Hành động mặc định của nút Save ở trang item (046)

Đọc code và đo thử ngày 2026-12-30, chưa viết code của feature. Phép đo dùng container tạm (đã xóa): `postgres:16-alpine`,
`mysql:8`, `redis:7-alpine`, `directus/directus:11.17.4`, API Backoffice (`hiennd23/backoffice-api:local`, dựng ngày
2026-12-30) và web Backoffice (`hiennd23/backoffice-web:latest`, dựng ngày 2026-12-29). Directus và Backoffice dùng chung một
DB Postgres và một Redis. Cột và dòng `directus_fields` được thêm bằng **bản nháp** của migration (R1); chưa có bản thật.

"Đo" là đã chạy; câu không có nhãn đó là đọc code. Đường dẫn tính từ `apps/web/src/` khi không ghi khác.

| # | Câu hỏi | Mục |
|---|---------|-----|
| 1 | Migration và dòng `directus_fields` | R1 |
| 2 | Ghi chú hai ngôn ngữ, vị trí ô cài đặt | R2 |
| 3 | Ai đọc, ai ghi được | R3 |
| 4 | Directus app với field mới | R4 |
| 5 | Snapshot schema cũ | R5 |
| 6 | Environment Sync | R6 |
| 7 | Khi nào app thấy giá trị mới | R7 |
| 8 | Hàm chọn hành động, tên nút | R8 |
| 9 | Menu dùng chung với sáu trang khác | R9 |
| 10 | Lưu rồi ở lại mà không đọc lại được | R10 |
| 11 | 360 px, bàn phím | R11 |
| 12 | Test bị ảnh hưởng | R12 |
| 13 | Chép gì từ Directus 12 | R13 |
| 14 | Tài liệu, benchmark | R14 |
| 15 | Lưu trùng, form trống sau khi lưu | R15 |

## R1. Migration và dòng `directus_fields`

**Decision**: một migration `<yyyymmdd>A-add-default-save-action.ts` theo mẫu `20261201A` của 034: kiểm `hasColumn`, thêm cột
`string` (255) cho phép null không có mặc định, thêm dòng `directus_fields` khi chưa có, xóa dòng trùng giữ id nhỏ nhất. Ngày
trong tên là ngày viết và phải sau `20261219A`. Chi tiết dòng field: [data-model.md](./data-model.md).

**Số đo** (bản nháp, mỗi DB chạy ba lần liên tiếp và một lần hai kết nối chạy cùng lúc):

| DB | Cột tạo ra | Chạy lại | Hai kết nối cùng lúc |
|----|-----------|----------|----------------------|
| Postgres 16 | `character varying(255)`, null, không mặc định | không lỗi, một dòng field | cả hai không lỗi, một dòng field |
| MySQL 8 (Directus dựng DB) | `varchar(255)`, null, không mặc định | như trên | như trên |
| SQLite | `varchar(255)`, null, không mặc định | như trên | không đo (một kết nối) |

MSSQL (2026-12-31, phiên của feature 044 chạy cả bộ parity với image có migration này): container khởi động không lỗi migration,
`system/settings` 18/18. Ba vendor còn lại (MariaDB, Oracle, CockroachDB) chưa đo; mẫu này đã chạy trên chúng ở các migration `bo_*` trước
[Inference].

**Rationale**: null giữ được nghĩa "chưa chọn" (FR-001) và cho admin xóa lựa chọn. Directus 12 dùng cột không null với mặc định
`save-and-quit`; cách đó không phân biệt được chưa chọn và chọn về danh sách.

**Alternatives considered**: ràng buộc CHECK hay kiểm ở API cho ba giá trị: bị loại (FR-019). Đo: cả hai API nhận chuỗi
`nonsense`, từ chối chuỗi 300 ký tự với `VALUE_TOO_LONG`. App coi giá trị lạ như chưa chọn.

## R2. Ghi chú hai ngôn ngữ và vị trí ô cài đặt

**Decision**: dòng `directus_fields` có nhãn en-US, vi-VN và để trống `note`. Trang Project của Backoffice đặt ghi chú từ chuỗi
của app (khóa overlay mới) và đặt ô vào vị trí đã duyệt ở Q-67, bằng cách đưa cho `BoForm` một bản sao của field với
`system: true`, `sort` của field neo + 0,5 và `note`.

**Rationale**: `note` chỉ có một chuỗi. Ghi khóa `$t:...` vào đó thì Directus app hiện nguyên khóa vì nó không có bản dịch
(FR-018). `BoForm` xếp field không phải hệ thống xuống cuối sau một vạch ngăn, nên không làm gì thì ô nằm ở cuối trang: đo, ô hiện
trong một thẻ riêng dưới "Image Editor". Cách đặt chỗ này đã dùng ở 034 (`modules/users/user-form-fields.ts`) và 035
(`routes/password-policies/field.ts`).

Tên ba lựa chọn dùng khóa có sẵn `$t:save_and_quit`, `$t:save_and_stay`, `$t:save_and_create_new`. Đo: cả hai app dịch đúng. Bản
tiếng Việt của Directus app thiếu `save_and_quit` nên lựa chọn đó hiện tiếng Anh ở đó.

**Alternatives considered**: ghi chú tiếng Anh cố định trong `note`: bị loại vì người dùng tiếng Việt của Backoffice thấy tiếng
Anh nếu trang quên đặt lại. Không đặt chỗ, để ô ở cuối form: không tốn code; chủ thiết kế chọn đặt sau Default Language (Q-67 câu 3).

## R3. Ai đọc, ai ghi được

**Decision**: thêm `bo_default_save_action` vào `libs/system-data/src/app-access-permissions/settings-fields.yaml`.

**Số đo** (`GET /settings`, cột đang có giá trị):

| Người gọi | Directus 11.17.4 | Backoffice hiện nay |
|-----------|------------------|---------------------|
| Admin | có khóa, đúng giá trị | có khóa, đúng giá trị |
| Người chỉ có app access | có khóa, đúng giá trị | **không có khóa**; hỏi riêng field này: 403 |
| Người chỉ có app access, `PATCH` | 403 | 403 |

`GET /server/info` không có khóa này ở cả hai app.

**Hệ quả**: `libs/system-data/src/index.test.ts` kiểm mọi field trong danh sách đều là field hệ thống. Field `bo_*` không phải, nên
test này thêm một danh sách ngoại lệ tường minh chỉ có field này.

**Dữ liệu quyền của web** (thêm khi analyze): `apps/web/scripts/sync-permissions-data.mjs` đọc cùng file YAML để sinh
`apps/web/src/permissions/app-permissions-data.json`, và test của nó so file đã commit với bản sinh lại. Vì vậy lượt 1 phải sinh lại file JSON trong cùng
commit, dù đó là file của `apps/web`.

**Rationale**: thiếu bước này thì admin thấy cài đặt chạy, còn người nhập liệu thì không, và không có lỗi nào báo.

## R4. Directus app với field mới (FR-023a)

**Số đo** ở Project Settings của Directus app 11.17.4:

- Field nằm cuối form, sau vạch ngăn, cạnh `bo_password_policy`, nửa hàng, nhãn "Default Save Action".
- Là ô chọn thật với "Deselect" và ba lựa chọn đã dịch. Không có khóa `$t:` nào hiện thô.
- Chọn "Save and Stay" rồi lưu: `PATCH /settings` với body `{"bo_default_save_action":"save-and-stay"}`, 200. Không có lỗi trang.
- Sau đó nút Save ở trang item của Directus app vẫn đưa về danh sách.

D-252.1 ghi theo số đo này.

## R5. Snapshot schema cũ (FR-020)

**Decision**: thêm `bo_default_save_action` vào `BACKOFFICE_COLUMNS.directus_settings` ở `apps/api/src/utils/diff-kind.ts`.

**Số đo** (`POST /schema/diff` ở Backoffice với snapshot đã bỏ field): bỏ `bo_default_save_action` thì diff có một dòng **xóa cột**;
bỏ `bo_password_policy` (đã có trong danh sách) thì trả 204, không có gì để làm. Ca parity có sẵn "D-267: a file from before the
Backoffice migrations deletes their columns at Directus only" tự đỏ khi thiếu.

## R6. Environment Sync (FR-021, FR-023d)

**Decision**: không sửa gì.

**Số đo**: `GET /backoffice/sync/state?groups=settings` có field với đúng giá trị. So với một file có giá trị khác: đúng một dòng
`settings/field:bo_default_save_action`, trạng thái `changed`, chọn được. Áp dụng dòng đó: 200, giá trị đổi.

## R7. Khi nào app thấy giá trị mới (FR-014, FR-015)

**Decision**: đọc `useSettingsStore().settings`, không thêm request. Giá trị là `computed`, nên tab vừa lưu có ngay.

**Số đo**: tải trang gửi đúng một `GET /settings`; mở một item trong tab gửi không request nào tới `/settings`.

**Phát hiện, spec chưa có**: khi response cache bật (`CACHE_ENABLED=true`) và `CACHE_AUTO_PURGE` tắt như mặc định, ghi settings
không xóa cache. Đo ở cả hai app: ngay sau `PATCH` thành công, `GET /settings` của admin vẫn trả giá trị cũ. Vì vậy người tải lại
trang có thể thấy giá trị cũ, lâu nhất bằng `CACHE_TTL` (mặc định 5 phút). Tab vừa lưu không bị vì dùng câu trả lời của `PATCH`,
cho tới khi tải lại. Người chỉ có app access ở API Backoffice không bị, vì `settings-cache-guard` bỏ qua cache cho họ.

Đây là hành vi có sẵn của mọi cài đặt dự án, giống Directus. Feature không đổi; FR-015 ghi rõ. E2E phải xóa cache sau khi đổi cài
đặt rồi mới tải lại trang (`POST /utils/cache/clear`, như các spec khác đang làm).

**Alternatives considered**: bỏ qua cache cho mọi `GET /settings`: bị loại, đổi hành vi chung với Directus và ngoài phạm vi.

## R8. Hàm chọn hành động và tên nút (FR-008, FR-009)

**Decision**: file mới `modules/content/default-save-action.ts`, một hàm thuần trả một trong `save-and-quit`, `save-and-stay`,
`save-and-add-new` từ (giá trị cài đặt, singleton, quyền tạo). Hàm là chỗ duy nhất đổi `save-and-create-new` của cài đặt sang
`save-and-add-new` của menu. `ItemRoute` dùng kết quả cho cả ba việc: hàm chạy khi bấm, tên nút, mục bị ẩn trong menu.

- Singleton luôn trả `save-and-quit`: hàm `saveAndQuit` hiện nay không chuyển trang khi là singleton, nên hành vi giữ nguyên với
  mọi giá trị. Tên nút của singleton là `save`.
- Quyền tạo là `createAllowed` mà `disabledOptions` đang dùng.
- Phím tắt gọi thẳng `saveAndStay`, `saveAndAddNew` như trước.

**Rationale**: Directus 12 đặt phần này trong `item.vue`, không có test. Tách ra thì kiểm được 12 ô của bảng FR-008 mà không cần
dựng trang.

## R9. Menu dùng chung với sáu trang khác (FR-012, FR-024)

**Decision**: `SaveOptions` có thêm mục và sự kiện `save-and-quit`, và prop mới `defaultAction`, mặc định `'save-and-quit'`. Menu ẩn
mục trùng `defaultAction`. Sáu trang kia không truyền gì nên có đúng bốn mục như cũ và không phải sửa.

**Alternatives considered**: ẩn bằng `disabledOptions` như Directus 12 và như tài liệu 046 đề xuất. Bị loại: sáu trang kia phải sửa
để thêm `save-and-quit` vào danh sách ẩn; quên một trang thì có mục bấm không chạy gì. [Unverified] Diff của PR 27993 thêm mục vào
menu chung mà chỉ sửa `item.vue`, nên các trang khác của Directus 12 có thể đang như vậy; chưa chạy bản đó.

## R10. Lưu rồi ở lại mà không đọc lại được (FR-007a)

**Decision**: trong `saveAndStay`, khi đang tạo item mới và câu trả lời không có khóa chính thì đi tới trang danh sách. Lời báo
"Item Created" vẫn hiện vì `useItem.save` đã báo trước đó. Vì cả nút chính, menu và phím tắt đều gọi hàm này nên sửa một chỗ là đủ.

**Số đo** (người dùng chỉ đọc được bài `published`):

| Ca | API | App hiện nay |
|----|-----|--------------|
| Tạo bài `draft`, lưu rồi ở lại | `POST` 204, không có nội dung (cả hai API) | mở `/content/articles/undefined`, "Page Not Found", cùng lời báo "Item Created" |
| Đổi bài đã có sang `draft`, lưu rồi ở lại | `PATCH` 204, rồi `GET` 403 | ở lại địa chỉ cũ, "Page Not Found" |

Ca thứ hai giữ nguyên theo câu trả lời ở clarify.

## R11. 360 px và bàn phím

**Số đo** ở 360 px với API thật. Dưới 640 px, page header hiện `aria-label` của nút Save thành chữ (D-243), nên đổi tên nút là đổi chữ
nhìn thấy:

| Số nút ở đầu trang | Save | Save and Create New | Lưu và Tiếp Tục Sửa Đổi |
|--------------------|------|---------------------|--------------------------|
| Xóa, Save, menu | một dòng, nút rộng 240 px | một dòng, 240 px | một dòng, 240 px |
| thêm hai nút (xem trước, lưu trữ) | một dòng, 144 px | hai dòng chữ, 144 px | hai dòng chữ, 144 px |

Mọi trường hợp: nút cao 40 px, không cuộn ngang trang, các nút cùng một hàng. Không cần CSS mới.

**Bàn phím** (FR-029): sau khi lưu rồi ở lại, nút Save bị tắt vì hết thay đổi. Đo ở chromium với một nút tự tắt khi bấm: Tab kế tiếp
tới phần tử ngay sau nút, không về đầu trang. Firefox và WebKit chưa đo; E2E ca 1 kiểm ở cả ba trình duyệt.

## R12. Test bị ảnh hưởng

**Vì có thêm migration và cột** (tìm `20261219A` và `bo_password_policy`):

- `apps/api/src/database/validate-migrations.test.ts`: các danh sách version.
- `tests/parity/src/bootstrap/cross.test.ts`: `BO_VERSIONS`, cột và dòng field.
- `tests/parity/src/bootstrap/cli.test.ts`: danh sách field `bo_*` của snapshot.
- `tests/parity/src/deploy/backoffice-migrations.test.ts`: danh sách version.
- `apps/api/src/utils/diff-kind.test.ts`, `libs/system-data/src/index.test.ts` (R3, R5).
- Năm test của migration cũ giữ vị trí của mình tính từ cuối danh sách hoặc giữ cả danh sách (`20261101A`, `20261103A`, `20261205B`,
  `20261205C`, `20261219A`; tìm thấy khi làm lượt 1). Nay tính từ đầu danh sách, nên migration sau không làm chúng đỏ nữa; cả danh sách
  chỉ còn ở `validate-migrations.test.ts`.

**Vì tên nút đổi từ "Save" sang "Save and Quit"** ở trang item của Content khi chưa chọn cài đặt:

| File | Chỗ |
|------|-----|
| `modules/content/routes/ItemRoute.test.ts` | `button('Save')` ở dòng 66, 71, 73. Dòng 132 là singleton: giữ "Save" |
| `apps/web-e2e/src/content-item.spec.ts` | hàm `save` ở dòng 45; ca singleton (dòng 184) vẫn cần "Save" |
| `apps/web-e2e/src/content-filter-insensitive.spec.ts` | dòng 324, 336 |
| `apps/web-e2e/src/extensions-app.spec.ts` | dòng 100 |
| `apps/web-e2e/src/payload/items.spec.ts` | dòng 74, phần Backoffice; phần Directus app tìm theo icon nên không đổi |
| `apps/web-e2e/src/helpers/content.ts` | `openItem` chờ nút tên "Save": mọi spec mở trang item đều dùng (tìm thấy khi làm lượt 2) |

Các chỗ khác tìm "Save" là drawer, hộp thoại, trang Settings, Files, Users, Insights: không đổi. Danh sách lấy bằng tìm chuỗi; lượt 2
chạy cả ba cấu hình E2E để bắt chỗ còn sót.

**Cài đặt là của cả dự án**: `playwright.config.ts` có `workers: 1`, nên các file chạy lần lượt trong một job. Test đổi cài đặt trả
lại giá trị cũ trong `afterAll`.

## R13. Chép gì từ Directus 12 (PR 27993)

| File của PR | Dùng | Ghi chú |
|-------------|------|---------|
| `app/src/modules/content/routes/item.vue` | sửa | Lấy điều kiện lùi về và tên `defaultSaveAction`; đặt trong file riêng (R8), thêm tên nút |
| `app/src/views/private/components/save-options.vue` | sửa | Lấy mục và sự kiện `save-and-quit`; ẩn bằng prop riêng (R9) |
| `packages/system-data/src/fields/settings.yaml` | sửa | Lấy ba lựa chọn, placeholder, nửa hàng, vị trí sau Default Language (Q-67 câu 3); ghi vào dòng `directus_fields` và trang Project |
| `app/src/lang/translations/en-US.yaml` | chép | Câu ghi chú tiếng Anh; tiếng Việt tự viết |
| `api/src/database/migrations/20260727A-…` | không | Cột riêng, cho phép null (R1) |
| `packages/types/src/settings.ts` | không | `Settings` của store có sẵn `[field: string]: unknown`; hàm nhận `unknown` |

PR không có test.

## R14. Tài liệu và benchmark

**Tài liệu (033)**: không có trang hướng dẫn nào cho Settings > Project, nên cài đặt nằm ở `guides/content.md` (vi, en), dưới "Tạo, sửa,
xóa bản ghi". Bước 3 của mục đó mô tả nút lưu và mũi tên cạnh nó: sửa theo. Thêm bảng phím tắt lưu của trang item (chọn khi checklist),
vì phím của hành động mặc định chỉ còn ở tooltip. Ảnh `content-2` có nút Save; theo Q-67 câu 1 (icon giữ
nguyên) thì ảnh không đổi, `docs:shots` chạy lại để xác nhận.

**Benchmark**: không thêm. Không route mới, không query mới; `GET /settings` có thêm một cột.

## R15. Lưu trùng và form trống (FR-011, FR-011a, D-252.4)

**Số đo** (thêm khi checklist, cùng loại container, DB và cache riêng; collection không có trường bắt buộc, không có giá trị mặc định):

| Ca | Kết quả hiện nay |
|----|------------------|
| Mở form tạo mới, chưa nhập gì | nút Save bật |
| Lưu rồi tạo mới, rồi bấm Save trên form trống | thêm một `POST` với body `{}`; item mới có `title` rỗng |
| Nhấn Ctrl+S hai lần cách nhau 0,2 giây khi `POST` mất 0,8 giây | hai `POST` cùng body, hai item |
| Bấm đúp nút Save trong cùng điều kiện | một `POST`: nút tự tắt khi đang lưu |

**Nguyên nhân**: `isSavable` coi item mới là lưu được khi có giá trị mặc định, và danh sách giá trị mặc định tính cả cột có mặc định là null, nên
gần như collection nào cũng lưu được ngay. Hàm lưu không kiểm có lần lưu nào đang chạy.

**Khoảng sau khi API trả lời** (thêm khi analyze, đọc code, chưa đo): `save()` tắt `saving` ngay khi có câu trả lời, trước khi trang chuyển xong. Lúc đó
`edits` đã trống và item mới vẫn "lưu được", nên nút bật lại trong chốc lát; khoảng này dài hơn khi trang đích phải tải chunk. Vì vậy cờ chặn phải do
`ItemRoute` giữ tới khi chuyển trang xong, không dùng thẳng `saving`.

**Decision**: hai chỗ sửa nhỏ trong `ItemRoute.vue` ([contracts/web.md](./contracts/web.md) §2). Form tạo mới mở theo cách thường vẫn lưu được ngay, vì có
người dùng cách đó để tạo item chỉ gồm giá trị mặc định.

**Alternatives considered**: chặn trong `use-item.ts`: bị loại, file này dùng chung với file, user, role, policy, translation, là các trang phải giữ nguyên
(FR-024). Tắt nút ở mọi form tạo mới chưa sửa: chủ dự án không chọn.

## Chỗ sửa spec theo số đo

1. FR-015, câu clarify về lúc có hiệu lực: thêm giới hạn của response cache (R7).
2. D-252, D-252.1: thay [Inference] bằng số đo (R3, R4).
3. Bảng hiện trạng dòng 10, 11 và FR-023: ghi đã đo (R6, R10).
4. FR-018: ghi chú nằm ở app web (R2).

## Mốc

**Trước khi sửa** (T002, 2026-12-30, commit `b94a0e18`):

- Unit của `modules/content/`, `components/SaveOptions.test.ts`, `modules/settings/routes/project/`: 10 file, 133 test, đều xanh.
- `check-bundle.mjs`: entry và 6 import tĩnh 290,2 KB gzip (giới hạn 350); drawer field 8,9; ma trận quyền 10,6; dữ liệu quyền 1,0; tree 5,3;
  timeline 4,9; spreadsheet 6,8.
- Chunk trong `dist/assets` (byte, chưa nén): trang item 50 154, `SaveOptions` 2 125, `ProjectRoute` 6 491.

**Sau khi sửa** (lượt 2, 2026-12-31):

- Unit của cả web: 553 file, 5.986 test, đều xanh. Test trình duyệt của `default-save-action` và `keyboard`: 24 ca xanh.
- `check-bundle.mjs`: mọi chunk trong giới hạn; chunk trang item 51 096 byte (+942), `SaveOptions` 2 292 (+167), `ProjectRoute` 6 783 (+292).
- Axe tìm ra một lỗi có trước feature: chữ phím tắt trong menu lưu ở nền tối dùng `gray-500` trên `gray-800`, không đạt AA. Sửa thành
  `dark:text-gray-400` (FR-029).
- E2E trên một bộ container tạm (Postgres, Redis, Directus 11.17.4, API có migration 20261231A), chromium: `content-item`, `settings-project` ở API
  Directus 25/25; tám ca của 046 ở API Backoffice, 1280 px và 768 px; D-252.1 ở Directus app; `content-filter-insensitive`,
  `extensions-app`, `payload/items` với tên nút mới. Hồi quy (T046.2) 81/82 ca; ca còn lại, `payload/comments-shares`
  "comment with a mention", đỏ ở bước bấm menu trong Directus app, trước phần của Backoffice, và xanh ở CI 52795418462. Cấu hình `cors` (API ở site khác, cùng hai spec): 25/25.
  Firefox, WebKit và
  `payload/comments-shares` xanh ở CI 52834750611.
- Quickstart §2 (trình duyệt điều khiển bằng script, 1280 px và 360 px): SC-001: 10 item liên tiếp, 0 lần mở menu, 0 phím tắt, 1,2 giây.
  SC-005: từ lúc mở Settings > Project tới khi lưu xong 1,4 giây ở 1280 px, 0,9 giây ở 360 px. Trang không cuộn ngang ở 360 px.
