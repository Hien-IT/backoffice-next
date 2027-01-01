# Contract: Web (Settings > trang đồng bộ, D-214.1)

Thành phần theo `design-system/docs/component-specs.md` (Button, Input, Checkbox, Table, Modal, Notice, Tabs). Bố cục
dưới đây là **câu trả lời cho Q-49**, design owner duyệt 2026-11-14 (FR-033): `layout-patterns.md` không có mẫu trang
nhiều bước hay bảng so sánh (research R12). Recipe Q-49 được ghi vào `component-specs.md` ngay trước
`## Acceptance criteria` ở lượt web.

## Route, menu, probe

- Route `settings-sync`, path `/settings/sync`, khai trong `apps/web/src/modules/settings.ts` trước `settings-not-found`.
- `composables/use-environment-sync.ts`: probe `GET /backoffice/sync` một lần cho mỗi URL API (mẫu
  `use-extension-upload.ts`); 200 → `available = true`; mọi trả lời khác (404 ở Directus) → `false`. (041: cùng câu
  trả lời cho thêm `vendor`, mở ô Type và ô Length của field có sẵn trong Data Model; không thêm request.)
- `SettingsNavigation.vue`: thêm link `{ icon: 'sync_alt', name: t('settings_sync'), to: '/settings/sync' }` chỉ khi
  `available`. Vị trí đề xuất: cuối nhóm 1, sau Flows (design owner duyệt 2026-11-14).
- `available === false`: route hiện trang not-found của Settings như một đường dẫn lạ.

## Trạng thái của trang

Một composable `use-sync.ts` giữ mọi thứ trong `ref` của trang: `url`, `token`, `groups`, `rows`, `hash`, `selected`
(Set của `SyncRow.id`), `phase`. Không Pinia, không `localStorage`, không `sessionStorage`. `onBeforeUnmount` xóa `url`
và `token`. Tải lại trang là form trống (FR-003).

| `phase` | Hiện | Chuyển sang |
|---|---|---|
| `idle` | form kết nối | `comparing` khi bấm So sánh |
| `comparing` | form khóa, `aria-busy`, vòng tiến trình | `compared` hoặc `idle` kèm lỗi |
| `compared` | form (sửa được), bảng so sánh, nút Áp dụng | `applying` sau hộp xác nhận; `comparing` khi so sánh lại |
| `applying` | bảng khóa, `aria-busy` | `done` hoặc `compared` kèm lỗi |
| `done` | kết quả, nút "So sánh lại" | `comparing` |

## Form kết nối

| Ô | Thành phần | Ghi chú |
|---|---|---|
| URL nguồn | `BoInput type="url"`, nhãn `$t('sync_source_url')`, bắt buộc | kiểm phía trình duyệt: bắt đầu bằng `http://` hoặc `https://` |
| Token | `BoInput type="password"`, `autocomplete="off"`, nhãn `$t('sync_source_token')`, bắt buộc | không bao giờ hiện lại; trình duyệt vẫn có thể đề nghị lưu (R12) |
| Nhóm | danh sách `BoCheckbox`, mặc định tick cả mười | FR-008 |
| So sánh | `BoButton` primary | disabled khi thiếu ô hoặc đang chạy |

Lỗi của API hiện bằng `BoNotice type="danger"` dưới form, lấy `errors[0].extensions.reason`, dịch theo bảng chuỗi; lỗi
lệch phiên bản hiện thêm hai phiên bản.

## Bảng so sánh và chọn

> Thay bởi mục "Bổ sung 2026-12-24: làm lại phần so sánh" ở cuối file: bảng theo nhóm và hộp thoại chi tiết không còn.
> Luật tick (nhóm, phụ thuộc, xóa kèm) giữ nguyên.

- Thanh lọc trạng thái: `BoTabs` với "Tất cả", "Khác nhau", "Chỉ ở nguồn", "Chỉ ở đích", mỗi tab kèm số dòng. Mặc định
  "Khác nhau + chỉ ở một bên" (ẩn dòng `same`).
- Mỗi nhóm là một `BoDetail` (thu gọn được), tiêu đề: tên nhóm và số dòng theo trạng thái. Trong đó là `BoTable` với
  `showSelect: 'none'` và các cột: ô tick (tự vẽ qua slot `item.select`), nhãn, loại, trạng thái (chip có chữ, không
  chỉ màu), lý do không tick được.
- Ô tick ở header của nhóm (slot `header.select`): `BoCheckbox` với `indeterminate` khi chỉ một phần dòng tạo/sửa được
  tick; tick nó chọn mọi dòng `changed` và `source_only` có `selectable`; không bao giờ chọn dòng `target_only`
  (FR-016, FR-018).
- Dòng `selectable: false`: ô tick disabled, cột lý do hiện `$t(reason)`.
- Tick một dòng tự tick các dòng trong `depends` chưa `same`; bỏ tick một dòng bỏ tick các dòng phụ thuộc vào nó.
  Dòng phụ thuộc không tick được thì dòng này cũng bị chặn, kèm lý do nêu tên dòng thiếu.
- Tick xóa một dòng tự tick xóa các dòng trong `cascade`; các dòng đó hiện ô tick bị khóa kèm chú thích
  `$t('sync_deleted_with', { name })` cho tới khi bỏ tick dòng gốc (checklist 2026-11-14, CHK029).
- Bấm vào nhãn của dòng (nút) mở chi tiết.

## Chi tiết dòng (`SyncRowDetail.vue`)

> Thay bởi mục "Bổ sung 2026-12-24" ở cuối file: `SyncRowDetail.vue` đã xóa, chi tiết mở ngay dưới dòng.

`BoDialog` tiêu đề là nhãn dòng. Dòng `changed`: bảng ba cột "Field", "Nguồn", "Đích", mỗi `changes[]` một hàng; giá trị
object hiện JSON thụt lề trong `<pre>`. Dòng `source_only` hoặc `target_only`: một cột giá trị và ghi rõ bên kia không
có. Không dùng `ComparisonModal` (gắn với item và phiên bản).

## Áp dụng

- Nút `BoButton` primary "Áp dụng (n)" ở slot `#actions` của `PrivateView`; disabled khi `n = 0`.
- Hộp xác nhận (`SyncConfirmDialog.vue`, `BoDialog`): số dòng tạo, sửa, xóa theo nhóm; danh sách tên collection, field và
  dòng sẽ bị xóa, gồm dòng xóa kèm dưới tên dòng gốc; với collection: số item sẽ mất; với role: số user sẽ bị đình chỉ và mất role; với policy: số
  permission xóa theo; với folder: số file về gốc; danh sách flow sẽ bật ngay; câu "thao tác xóa không hoàn tác được".
  Nút xác nhận là `variant="danger"` khi có dòng xóa, primary khi không. Hủy không gửi gì (FR-021).
- Gửi `POST /backoffice/sync/apply` với `url`, `token`, `hash`, `groups`, `selected`.
- Lỗi "comparison is out of date": `BoNotice` kèm nút "So sánh lại".
- Thành công: `phase = 'done'`, hiện `SyncResult.vue`: số đã tạo, sửa, xóa theo nhóm; tên thứ đã xóa; bảng index đang
  tạo hoặc lỗi; `BoNotice type="warning"` cho mỗi mục `warnings` (bước sau khi ghi bị lỗi); `notify` một dòng. Các store bị ảnh hưởng (collections, fields, relations, permissions, settings,
  flows) được tải lại như sau khi sửa tay.

## Bàn phím và a11y (FR-035)

Mọi ô, tab, nút, ô tick, nút mở chi tiết nằm trong thứ tự tab; bảng có `caption`; trạng thái dòng có chữ; lỗi form gắn
`aria-describedby`; hộp thoại trả focus về nút đã mở; vùng kết quả là `role="status"`. Browser test chạy axe trên bốn
`phase` chính.

## Chuỗi (overlay `en-US.ts`, `vi-VN.ts`, khối `// Spec 032 (D-214)`)

`settings_sync`, `sync_source_url`, `sync_source_token`, `sync_groups`, `sync_compare`, `sync_compare_again`,
`sync_apply`, `sync_apply_count`, `sync_state_same`, `sync_state_changed`, `sync_state_source_only`,
`sync_state_target_only`, `sync_group_<GroupKey>` (10), `sync_kind_<kind>`, `sync_confirm_title`, `sync_confirm_delete`,
`sync_confirm_irreversible`, `sync_confirm_flows_active`, `sync_impact_items`, `sync_impact_users`,
`sync_impact_permissions`, `sync_impact_files`, `sync_result_title`, `sync_result_indexes`, `sync_field`, `sync_source`,
`sync_target`, `sync_missing_other_side`, các lý do `sync_duplicate_key`, `sync_extension_missing`, `sync_file_missing`,
`sync_value_hidden`, `sync_admin_protected`, `sync_needs_row`, `sync_deleted_with`, `sync_post_commit_warning`, và một chuỗi cho mỗi `reason` của API. Tên trang đề xuất:
"Environment Sync" / "Đồng bộ môi trường" (design owner duyệt 2026-11-14).

## File

```text
apps/web/src/
├── composables/use-environment-sync.ts (+ .test.ts)          # probe
├── modules/settings.ts                                        # route settings-sync
├── modules/settings/components/SettingsNavigation.vue (+ .test.ts)   # link có điều kiện
├── modules/settings/routes/sync/
│   ├── SyncRoute.vue (+ .test.ts, .browser.test.ts)          # PrivateView, các phase
│   ├── use-sync.ts (+ .test.ts)                               # trạng thái, tick kèm, gọi API
│   └── components/SyncConnectForm.vue, SyncGroup.vue, SyncRowDetail.vue, SyncConfirmDialog.vue, SyncResult.vue
├── lang/overlay/en-US.ts, vi-VN.ts
└── test-utils/fetch.ts                                        # KNOWN_REQUESTS cho bốn route
```

## Bổ sung 2026-12-02: nguồn là file xuất (D-214.2)

- Hành động ở header của trang đồng bộ: `BoButton variant="secondary" icon="download"` `sync_export` với
  `to="/settings/sync/export"` (một link), luôn hiện, đứng trước nút Áp dụng.
- Màn hình xuất (chủ dự án chọn 2026-12-02): route `settings-sync-export`, path `/settings/sync/export`,
  `SyncExportRoute.vue`; `PrivateView` tên `sync_export`, icon `download`, breadcrumb Settings / Environment Sync, menu
  con của Settings (mục Environment Sync sáng); probe như trang đồng bộ (Directus: trang not-found). Thân `max-w-6xl`:
  câu `sync_export_copy`, `SyncGroupPicker` nhãn `sync_export_groups` (mười `BoCheckbox`, mặc định tick hết; cùng thành
  phần với "Groups to compare" của form kết nối), `BoNotice type="warning"` `sync_export_warning`, lỗi bằng `BoNotice
  type="danger"`, nút primary `download` `sync_export_download` (`loading`; disabled khi không tick nhóm nào). Bấm:
  `GET /backoffice/sync/state?groups=<các nhóm>` → `saveResponse()` lưu `environment-<YYYYMMDDHHmm>.json`.
- Form kết nối, trên cùng: `BoRadio` nhãn `sync_source`, hai lựa chọn `sync_source_by_url` (mặc định) và
  `sync_source_by_file`. Với URL: hai ô như trước. Với file: `BoButton variant="secondary" icon="folder_open"`
  `sync_file_browse` mở ô `<input type="file" accept=".json">` ẩn (mẫu hộp tải extension của 031); cạnh nút là tên file đã
  chọn, hoặc gợi ý `sync_file_hint`. Nút So sánh disabled khi chưa có file.
- `use-sync.ts`: `mode` (`'url' | 'file'`), `file` (`shallowRef` `{ name, content }`), `pickFile()` (đọc và
  `JSON.parse`; lỗi → `sync_error_file`; đặt `groups` theo các nhóm có trong file). `compare()` và `apply()` gửi `{ file }` với
  `Content-Type: application/vnd.backoffice.sync+json` khi `mode` là `file`. `onBeforeUnmount` xóa cả `file`.
- Chuỗi mới: `sync_source_by_url`, `sync_source_by_file`, `sync_file_browse`, `sync_file_hint`, `sync_export`,
  `sync_export_copy`, `sync_export_groups`, `sync_export_download`, `sync_export_warning`, `sync_error_file`, `sync_error_file_group`; `sync_copy` nêu thêm file.

## Bổ sung 2026-12-24: làm lại phần so sánh (chủ dự án, không đổi API)

Lý do, đo trên trang thật với dữ liệu mẫu (13 dòng khác nhau): form chiếm khoảng 470 px trên 800 px sau khi so sánh; 5
trên 11 nhóm là bảng rỗng; cột tên rộng 130 px cạnh một cột trống 439 px; mỗi dòng phải mở một hộp thoại; field của data model nằm
ngang hàng với collection; chip trạng thái mất màu (lớp xám của `BoChip` thắng lớp màu truyền vào). Recipe Q-49 sửa cùng
ngày.

- **Dòng nguồn**: sau một lượt so sánh thành công, `SyncConnectForm` nhường chỗ cho một dòng
  (`data-testid="sync-source-summary"`): tên file hoặc URL (`sync-source-name`), `sync_source_info`, nút
  `sync_change_source` mở lại form với giá trị cũ. Focus chuyển sang nút đó sau khi so sánh, và vào ô đầu của form
  khi bấm nút. `phase` không đổi.
- **Danh sách**: `BoTabs` như trước; trong nội dung tab là ô tìm `sync_search` (`use-sync.ts` `search`, lọc theo
  `label`, cùng với bộ lọc trạng thái trong `visible()`), rồi mỗi nhóm có dòng là một thẻ (`SyncGroup.vue`), cuối cùng
  một dòng `sync_groups_no_rows` nêu tên các nhóm không có dòng nào với bộ lọc.
- **Thẻ nhóm**: ô tick của nhóm (luật FR-016, FR-018 như trước), nút thu gọn có `aria-expanded` chứa tên nhóm (`h2`) và
  `sync_group_summary` (số khác biệt, số đã tick).
- **Dòng** (`SyncRowItem.vue`): ô tick, tên là nút `aria-expanded` / `aria-controls` mở chi tiết ngay dưới dòng, loại,
  tên các thuộc tính đổi (ba cái đầu, rồi `+n`), trạng thái bằng chữ trên nền màu (span theo recipe Badge "light", không
  dùng `BoChip`). Lý do không tick được và `sync_deleted_with` là dòng thứ hai dưới tên. Dòng có đúng một thay đổi mà hai
  giá trị đều ngắn (dưới 41 ký tự, không phải object) hiện luôn "giá trị ở đây (gạch) → giá trị nguồn" và không có nút.
- **Data model là cây theo collection**: collection được tạo hoặc bị xóa là một dòng đậm kèm
  `sync_creates_with_fields` hoặc `sync_deletes_here` và số item mất (`impact.items`); collection khác là một dòng đầu
  (ô tick cho các dòng tạo và sửa bên dưới, icon, key) với các dòng con: `sync_collection_settings` cho chính collection,
  rồi field và relation theo key của field. Mỗi dòng con vẫn là một `SyncRow` riêng: tick cài đặt collection không lấy
  field theo.
- **Chi tiết dưới dòng** (`SyncChanges.vue`, thay `SyncRowDetail.vue`): bảng "Thuộc tính", `sync_here_now`,
  `sync_after_apply`. Tên thuộc tính lấy từ fields store theo collection của loại dòng (`changes.ts` `propertyLabel`:
  `meta.<x>` của collection, field, relation; field của `directus_settings`; operation và panel theo tên thay cho id; vài
  thuộc tính cột của field theo chuỗi của Data Model), không có thì giữ đường dẫn; đường dẫn luôn nằm ở `title`. Hai giá
  trị đều là object thì hiện một diff theo dòng (`diffJson` của `diff`, đã có trong app) với dấu `-` / `+`. Dòng chỉ ở
  một bên: câu `sync_only_source_note` hoặc `sync_only_target_note` và bảng "Thuộc tính", "Giá trị" bỏ giá trị rỗng.
- **Giới hạn đã biết**: thay đổi trong mảng của data model vẫn theo chỉ số (`Options · choices[2]`), vì câu trả lời của
  `diff` chỉ có phần tử đổi; muốn hiện cả mảng hai bên phải đổi API.
- **A11y**: bảng chi tiết có `caption`; dấu `-` / `+`, thẻ `del` và chữ trạng thái mang nghĩa, không chỉ màu; không
  còn hộp thoại nào ngoài hộp xác nhận.
- **Chuỗi mới**: `sync_property`, `sync_here_now`, `sync_after_apply`, `sync_only_source_note`,
  `sync_only_target_note`, `sync_collection_settings`, `sync_fields`, `sync_creates_with_fields`, `sync_deletes_here`,
  `sync_group_summary`, `sync_change_source`, `sync_search`, `sync_groups_no_rows`. Không còn dùng: `sync_counts`,
  `sync_select`, `sync_note`, `sync_no_rows`, `sync_field`, `sync_target`, `sync_missing_other_side` (xóa khỏi hai
  overlay).
- **File**: thêm `changes.ts` (+ `.test.ts`), `components/SyncRowItem.vue`, `components/SyncChanges.vue`; xóa
  `components/SyncRowDetail.vue`.
- **Test**: `changes.test.ts`, `SyncRoute.test.ts` (dòng nguồn, thay đổi ngắn trên dòng), `SyncRoute.browser.test.ts`
  (axe với một dòng mở), E2E `settings-sync.spec.ts` (dòng nguồn, mở một dòng, "Change source" trước khi chọn file khác).

## Bổ sung 2026-12-25 (duyệt 2026-12-25, code xong 2026-12-25): chọn collection khi xuất nhóm Data model

Spec: FR-046, FR-051, FR-052; task T101–T111 (`tasks.md` Phase 14, lượt 3). Bố cục dưới đây là câu trả lời cho recipe
**Q-65**, design owner duyệt 2026-12-25; recipe được ghi vào `component-specs.md` ở T103. Chỉ dùng thành phần có sẵn.

- **Trang xuất** (`SyncExportRoute.vue`), ngay dưới `SyncGroupPicker`, chỉ hiện khi nhóm Data model được tick: `BoRadio`
  nhãn "Collection của Data model" với hai lựa chọn "Mọi collection" (mặc định) và "Chỉ các collection đã chọn".
- Với lựa chọn thứ hai, một khối có viền (`rounded-xl border border-gray-200`, cao tối đa khoảng 20rem, cuộn dọc bằng
  `custom-scrollbar`): hàng đầu dính gồm `BoInput type="search"` lọc theo tên và dòng "Đã chọn n / m"; dưới đó mỗi
  collection một `BoCheckbox` (icon của collection, key ở `font-mono text-xs`), theo thứ tự cây của Data Model, thư mục
  thụt lề như ở đó. Collection hệ thống có field tự thêm đứng cuối, kèm chữ "field tự thêm"; chủ dự án 2026-12-25:
  chỉ khi nó có field có dòng `directus_fields` riêng, không phải field hệ thống và tên không bắt đầu bằng `bo_`
  (sửa 2027-01-01: field `$thumbnail` mà app tự thêm cho `directus_files` cũng không tính). Ô
  tìm không khớp gì thì hiện `no_results`. Khi dựng: hàng đầu nằm ngoài vùng cuộn (nên luôn đứng yên) thay cho `sticky`.
- Sửa 2026-12-29: sau dòng "Đã chọn n / m" có nút ghost `sm` `deselect_all` (chuỗi có sẵn), disabled khi chưa tick gì;
  trong thông báo dưới khối, mỗi tên viết theo `sync_export_related_by` ("counters (liên kết với tickets)"); ô tick của
  một thư mục tick hoặc bỏ tick mọi collection bên trong.
- Dưới khối: khi có collection liên quan chưa chọn (FR-051), một `BoNotice type="info"` nêu tên chúng và nút secondary
  `sm` "Thêm n collection". Danh sách liên quan tính ở trình duyệt từ relations store: `related_collection` của relation
  thuộc collection đã chọn, `collection` của relation trỏ tới collection đã chọn (phía một-nhiều, collection nối), và
  `meta.group`.
- Nút Xuất disabled khi chọn "Chỉ các collection đã chọn" mà chưa tick collection nào. Bấm: thêm
  `&collections=<tên,...>` vào `GET /backoffice/sync/state`. Tên dài quá 6 000 ký tự trong query: nút Xuất disabled
  kèm `BoNotice` danger `sync_export_collections_too_many`.
- **Form kết nối** (`use-sync.ts` `pickFile`): nhóm Data model được tick khi file có `schema` hoặc `schema_partial`.
- **Trang đồng bộ**: khi câu trả lời của `diff` có `schema_scope`, thẻ Data model hiện một dòng dưới header của thẻ
  (`text-theme-xs text-gray-500`): "Chỉ so n collection có trong file: a, b, c" (quá 10 tên thì "và n collection
  khác", đủ tên ở `title`). Khi bộ lọc không còn dòng nào của Data model, dòng "không có dòng" cuối trang vẫn nêu nhóm
  như các nhóm khác, và dòng phạm vi đứng ngay sau nó (thêm khi dựng, ngoài bố cục đã duyệt: nhóm Data model không có
  dòng "giống nhau", nên một file không khác gì đích sẽ không có thẻ để ghi phạm vi).
- **Dòng bị chặn** (FR-050, chủ dự án 2026-12-25): dòng có `missing` ghi ở dòng thứ hai `sync_needs_missing` với loại
  (chữ thường, từ `sync_kind_<loại>`) và khóa của từng thứ còn thiếu, ví dụ "Cần collection customers mà môi trường
  này chưa có"; dòng bị chặn khác giữ `sync_needs_row`.
- Bàn phím và a11y: radio, ô tìm, từng ô tick và nút thêm nằm trong thứ tự tab; khối cuộn có `role="group"` và nhãn;
  số đã chọn là `aria-live="polite"`.
- Chuỗi mới (overlay vi/en; "collection" giữ tiếng Anh): `sync_export_collections`, `sync_export_collections_all`,
  `sync_export_collections_some`, `sync_export_collections_search`, `sync_export_collections_count`,
  `sync_export_collections_custom_fields`, `sync_export_related`, `sync_export_related_add`, `sync_schema_scope`,
  `sync_schema_scope_more`; thêm ở lượt 3: `sync_export_collections_too_many`, `sync_needs_missing`;
  thêm 2026-12-29: `sync_export_related_by`.
- File: `SyncExportRoute.vue`, thành phần mới `components/SyncCollectionPicker.vue` (+ test), `use-sync.ts`,
  `SyncGroup.vue` (dòng phạm vi, prop `note`), `SyncRoute.vue`, `SyncRowItem.vue` (`missing`), `types.ts`
  (`schema_scope`, `missing`).
- Tài liệu: guide `environment-sync.md` vi/en (mục "Khi đích không gọi được tới nguồn") và ảnh `environment-sync-2`.

