# Contract: web của 042 (lượt 3, sau khi design owner duyệt Q-60)

Nguồn: [research.md](../research.md) R15, R17. Phần "Hành vi" là yêu cầu của spec và không phụ thuộc layout. Phần
"Recipe Q-60" là phần design owner duyệt (Nguyên tắc XII, FR-064): design-system chưa có mẫu cho form có danh sách form
con lặp lại và cho bảng xem trước kết quả. Design owner duyệt ngày 2026-12-19, sau lượt 2: cả 15 câu theo cột "Đề xuất"
(câu 13 đã chốt trước ở điểm 23 của plan), và bảng chuỗi như bảng.

## Hành vi (không phụ thuộc layout)

### Probe, menu, route

- `composables/use-custom-apis.ts`: một lần `GET /backoffice/custom-apis` cho mỗi API URL.

  | Câu trả lời | Trạng thái | Giao diện |
  |-------------|------------|-----------|
  | 200 | có | dòng menu, danh sách, form |
  | 503 | có, database không hỗ trợ | dòng menu; trang chỉ hiện lý do (FR-004), không danh sách, không nút tạo |
  | 404 (cờ tắt, API là Directus), 403 (không phải admin), lỗi khác | không | không dòng menu; mở thẳng URL thấy trang not-found của Settings |

- Route: `settings-custom-apis` (`/settings/custom-apis`), `settings-custom-apis-item` (`/settings/custom-apis/+` và
  `/:primaryKey`), như 035.
- Dòng menu Settings chỉ hiện khi probe "có" (FR-002, FR-067).

### Danh sách

- Cột: tên, method, path (hiện kèm tiền tố `/api`), trạng thái. Sắp theo path. Bấm dòng mở form.
- Trạng thái rỗng, đang tải, lỗi tải như danh sách của 035.

### Form

- Ô: tên; method (GET, POST, PATCH; đổi method đổi phần thân form giữa "câu SQL" và "các bước"); path; trạng thái;
  danh sách tham số; câu SQL (GET) hoặc danh sách bước (POST, PATCH, 1 tới 10, đổi thứ tự được); access policy được gọi
  (chọn nhiều, tên policy từ `GET /policies`); số dòng trả về (-1 = không giới hạn); timeout (giây; -1 = không có timeout).
  Ô policy bỏ id không có trong `GET /policies` khi nạp; lần lưu sau ghi danh sách sạch (chốt 2026-12-19, điểm 22 của plan).
- Tham số: tên, vị trí, kiểu, là mảng, số phần tử tối đa, bắt buộc, mặc định, nhỏ nhất, lớn nhất, độ dài tối đa. Ô
  không áp dụng cho kiểu đang chọn thì ẩn (vị trí `body` chỉ có ở POST, PATCH; kiểu `json` chỉ ở `body`).
- Script (POST, PATCH; đổi 2026-12-21, thay cho danh sách bước): cùng ô soạn SQL với nhãn "SQL Statements" và chú thích
  cách viết; nhiều câu cách nhau bằng `;`.
- Gợi ý dưới ô SQL (GET và script, đổi 2026-12-21): node-sql-parser theo vendor của probe 032 (gói tải khi cần), 400 ms
  sau lần gõ cuối; lỗi cú pháp (dòng, cột, chữ gần chỗ sai) hoặc các bảng, cột không có trong schema của store fields
  (alias, CTE, bảng ở schema khác không bị báo). Màu warning, `aria-live="polite"`, gắn vào ô bằng `aria-describedby`;
  không chặn lưu.
- Lưu: `POST` hoặc `PATCH`; lỗi `FAILED_VALIDATION` của máy chủ gắn vào đúng ô theo `field` (`params.0.name`,
  `sql`; lỗi của câu n trong script có `path: [n]` và đọc "Statement n: ...") bằng `aria-describedby` và `aria-invalid`,
  cộng một notice tổng ở đầu form; `RECORD_NOT_UNIQUE` gắn vào ô path. Kiểm SQL ở client chỉ là gợi ý ở trên.
- Rời trang khi có thay đổi chưa lưu: hỏi trước (`useEditsGuard`). `meta+s` lưu.
- Xóa: hộp thoại xác nhận (FR-007); xong về danh sách, toast.
- Ghi chú cố định trên form (FR-049, G-1, G-6): SQL chạy thẳng trên database, bỏ qua quyền theo field; việc chặn bảng
  nhạy cảm là chốt chống sơ suất.

### Khung chạy thử (chỉ khi method là GET)

- Mỗi tham số đã khai báo có một ô nhập giá trị; nút "Chạy thử" gửi `POST /backoffice/custom-apis/test` với câu và tham
  số **đang soạn** (chưa lưu) và timeout của form.
- Kết quả: bảng tối đa 20 dòng (cột theo khóa của dòng đầu), JSON thô, thời gian chạy; không dòng nào thì hiện câu
  "không có dòng".
- Lỗi của database (câu trả lời 400 của route chạy thử, chốt 2026-12-19, điểm 7 của plan; không có thời gian chạy): notice lỗi với mã và
  thông báo của database trong một vùng cuộn có nhãn (như Q-59). Lỗi kiểm khi
  lưu (400): gắn vào ô như lúc lưu.
- POST, PATCH: không có khung và không có nút (FR-028).
- Kết quả không được lưu: rời trang là mất.

### A11y (FR-065, SC-014)

- Mọi ô có nhãn; ô SQL (`InputCode`) nhận nhãn và lỗi qua `provide(FORM_FIELD_A11Y)` của trang.
- Mỗi tham số và mỗi bước là một nhóm (`role="group"`) có tên gồm số thứ tự và tên của nó ("Tham số 2: year", "Bước 1:
  order"), để các ô lặp lại (Tên, Kiểu, Câu SQL) phân biệt được dòng.
- Thêm, xóa tham số và bước, đổi thứ tự bước làm được bằng bàn phím (tham số không có thứ tự). Sau khi thêm, focus vào
  ô đầu của dòng mới; sau khi xóa, focus về dòng kế, không còn dòng nào thì về nút thêm; sau khi đổi thứ tự, focus ở
  lại dòng vừa dời.
- Thứ tự focus theo thứ tự đọc, ở mọi phương án của Q-60.
- Kết quả chạy thử được báo cho trình đọc màn hình (`aria-live="polite"`: số dòng và thời gian, hoặc lỗi); focus không
  dời sau khi chạy thử. Bảng kết quả nằm trong một vùng cuộn ngang tới được bằng bàn phím và có nhãn, như vùng lỗi của
  Q-59.
- Lưu lỗi: focus tới notice tổng ở đầu form; lỗi không thuộc ô nào (mất mạng, 500) hiện ở notice đó.
- Thoát ô SQL bằng bàn phím: `Esc` rồi `Tab`, áp cho mọi chỗ dùng `input-code` (Q-60 câu 14). Phóng to 200 %: không thêm
  yêu cầu riêng, mức hẹp nhất được kiểm là 768 px (câu 15).
- axe không có vi phạm mức serious ở sáng và tối; kiểm 768, 1024, 1280 px.

## Recipe Q-60 (design owner duyệt 2026-12-19)

Phần cố định, dùng recipe có sẵn: trang trong khung Settings (layout-patterns §5, §8, §12); danh sách là BoTable "Table,
simple" với trạng thái rỗng Q-26; page header của form có nút lưu `check` và nút xóa `delete` (Q-8); hộp thoại xóa theo
Q-53; toast D-172; ô SQL trong EditorFrame; lỗi của database theo vùng cuộn của Q-59.

Câu hỏi và lựa chọn: design owner chọn cột "Đề xuất" ở cả 15 câu (2026-12-19).

| # | Câu hỏi | Đề xuất | Phương án khác |
|---|---------|---------|----------------|
| 1 | Form chia phần thế nào | Bốn Card xếp dọc (D-150): "Endpoint" (tên, method, path, trạng thái, số dòng, timeout), "Tham số", "Câu SQL" hoặc "Các bước", "Quyền gọi"; khung chạy thử là Card thứ năm, chỉ khi GET | BoTabs (Chung, Tham số, SQL, Quyền); hoặc hai cột từ `xl` (form bên trái, chạy thử bên phải) |
| 2 | Độ rộng trang form | `max-w-5xl` của khung Settings như Q-53 | rộng hơn cho ô SQL và bảng kết quả |
| 3 | Một tham số hiện thế nào | Mỗi tham số là một khối có viền trong Card: hàng một tên, vị trí, kiểu; hàng hai các ô theo kiểu; nút xóa ở góc | Bảng một dòng mỗi tham số, sửa trong hộp thoại (như `list` + popup D-226) |
| 4 | Một bước hiện thế nào (thay bằng một ô script từ 2026-12-21) | `BoSortableList`, mỗi dòng mở rộng được: tên, ô SQL, khoảng số dòng, cột xuất ra; tay kéo và menu Move up/down có sẵn | Mỗi bước là một Card riêng, đổi thứ tự bằng hai nút mũi tên |
| 5 | Ô SQL cao bao nhiêu | Chiều cao tối thiểu của `input-code` (D-195), kéo dọc được | Cao cố định 12 dòng |
| 6 | Method hiện bằng gì trong danh sách | BoChip chữ `GET`/`POST`/`PATCH`, một màu trung tính | Ba màu theo method (cần cặp màu AA mới) |
| 7 | Trạng thái trong danh sách | Badge success "Đang bật", gray "Đang tắt" | BoSwitch bật tắt ngay trong danh sách |
| 8 | Kết quả chạy thử: bảng và JSON; giá trị đặc biệt trong bảng | BoTabs hai tab "Bảng" và "JSON" trong Card; dòng trạng thái "n dòng · m ms" phía trên. Trong bảng: null hiện chữ `NULL` kiểu chữ phụ (đủ tương phản AA), chuỗi rỗng để trống, object và mảng hiện JSON một dòng cắt bớt. Hai cột trùng tên trong câu `select` chỉ còn một cột [Inference: mỗi dòng là object theo tên cột] | Bảng trên, JSON thu gọn bên dưới; null để trống |
| 9 | Ô chọn nhóm của trang sync có 11 nhóm | Giữ lưới `lg:grid-cols-5`, hàng cuối một ô | Đổi `lg:grid-cols-4` (ba hàng 4-4-3) |
| 10 | Icon của dòng menu và vị trí | `api`, cuối nhóm chứa Flows | icon `webhook` hoặc `terminal`; nhóm khác |
| 11 | Ghi chú cố định về SQL thô (FR-049) | BoNotice `warning` đầu Card SQL | Một dòng chú thích nhỏ dưới ô SQL |
| 12 | Trang khi database không hỗ trợ (503) | Trạng thái rỗng Q-26 với icon `block` và câu lý do, không nút | BoNotice `warning` trên trang trống |
| 13 | Đổi method khi form đã có dữ liệu (chốt 2026-12-19, điểm 23 của plan: theo cột đề xuất) | Giữ câu SQL và các bước trong phiên sửa, chỉ gửi phần của method đang chọn; tham số `body` còn lại khi đổi về GET thì báo lỗi ở ô; focus ở lại ô method | Hỏi xác nhận rồi xóa phần không thuộc method mới |
| 14 | Thoát ô SQL bằng bàn phím | [Inference, đọc `InputCode.vue:270`: `extraKeys` không có mục cho Tab, nên Tab thụt lề theo mặc định của CodeMirror 5 và focus không rời ô; chưa đo; component-specs chưa có recipe] `Esc` rồi `Tab` rời ô, kèm một dòng chú thích dưới ô; áp cho mọi chỗ dùng `input-code` | Chỉ làm ở trang này; hoặc để Tab rời ô và bỏ thụt lề bằng Tab |
| 15 | Phóng to 200 % và reflow | `qa/handoff-checklist.md` không có dòng nào về phóng to (grep 2026-12-19): không thêm yêu cầu riêng cho 042; mức hẹp nhất được kiểm là 768 px | Thêm một lần kiểm 200 % ở 1280 px cho form này |

Không component mới và không cặp màu mới theo các đề xuất trên [Inference: cần xác nhận khi dựng; cặp màu nào thiếu thì
hỏi lại design owner].

## Chuỗi (overlay `en-US.ts`, `vi-VN.ts`; khóa phẳng)

Duyệt như bảng cùng Q-60 (2026-12-19). Lượt web được thêm khóa cho nhãn phụ nếu thiếu, theo cùng tiền tố.

| Khóa | en-US | vi-VN |
|------|-------|-------|
| `settings_custom_apis` | Custom APIs | API tùy chỉnh |
| `custom_api_create` | Create Custom API | Tạo API tùy chỉnh |
| `custom_api_none` | No custom APIs yet | Chưa có API tùy chỉnh nào |
| `custom_api_unsupported` | Custom APIs are not available on this database. | API tùy chỉnh không dùng được trên database này. |
| `custom_api_name` | Name | Tên |
| `custom_api_method` | Method | Method |
| `custom_api_path` | Path | Path |
| `custom_api_path_note` | Called at /api followed by this path. Use :name for a path parameter. | Được gọi ở /api kèm path này. Dùng :name cho tham số trong path. |
| `custom_api_status` | Status | Trạng thái |
| `custom_api_status_active` | Enabled | Đang bật |
| `custom_api_status_inactive` | Disabled | Đang tắt |
| `custom_api_row_limit` | Rows Returned | Số dòng trả về |
| `custom_api_row_limit_note` | -1 returns every row. | -1 trả về mọi dòng. |
| `custom_api_timeout` | Statement Timeout (Seconds) | Timeout mỗi câu lệnh (giây) |
| `custom_api_params` | Parameters | Tham số |
| `custom_api_param_add` | Add Parameter | Thêm tham số |
| `custom_api_param_remove` | Remove parameter: {name} | Xóa tham số: {name} |
| `custom_api_param_in` | Location | Vị trí |
| `custom_api_param_type` | Type | Kiểu |
| `custom_api_param_array` | List of Values | Danh sách giá trị |
| `custom_api_param_max_items` | Maximum Items | Số phần tử tối đa |
| `custom_api_param_required` | Required | Bắt buộc |
| `custom_api_param_default` | Default Value | Giá trị mặc định |
| `custom_api_param_min` | Minimum | Nhỏ nhất |
| `custom_api_param_max` | Maximum | Lớn nhất |
| `custom_api_param_max_length` | Maximum Length | Độ dài tối đa |
| `custom_api_sql` | SQL Statement | Câu SQL |
| `custom_api_sql_note` | One select statement. Values go in as :name. | Một câu select. Giá trị đi vào dưới dạng :name. |
| `custom_api_raw_sql_warning` | SQL runs directly on the database. It skips field permissions, validation, flows, activity and revisions. Blocking of sensitive tables is a guard against mistakes, not a security boundary. | SQL chạy thẳng trên database, bỏ qua quyền theo field, validation, flow, activity và revision. Việc chặn bảng nhạy cảm là chốt chống sơ suất, không phải ranh giới bảo mật. |
| `custom_api_statements` | SQL Statements | Các câu lệnh SQL |
| `custom_api_statements_note` | One to 10 insert, update or select statements, separated by ;. … | Từ 1 tới 10 câu insert, update hoặc select, cách nhau bằng ;. … |
| `custom_api_sql_syntax` | Possible syntax error at line {line}, column {column}, near "{found}". | Có thể sai cú pháp ở dòng {line}, cột {column}, gần "{found}". |
| `custom_api_sql_syntax_end` | Possible syntax error at line {line}, column {column}: the statement ends too early. | Có thể sai cú pháp ở dòng {line}, cột {column}: câu lệnh kết thúc quá sớm. |
| `custom_api_sql_unknown_names` | Not found in the schema: {names}. The database decides when the statement runs. | Không thấy trong schema: {names}. Database quyết định khi câu chạy. |
| `custom_api_statement_error` | Statement {n}: {error} | Câu {n}: {error} |
| `custom_api_policies` | Access Policies Allowed to Call | Access policy được gọi |
| `custom_api_policies_note` | Admins can always call. With no policy, only admins can. | Admin luôn gọi được. Không chọn policy nào thì chỉ admin gọi được. |
| `custom_api_test` | Test Run | Chạy thử |
| `custom_api_test_run` | Run | Chạy |
| `custom_api_test_note` | Runs the statement as written, read-only, without saving. Shows up to 20 rows. | Chạy câu đang soạn ở chế độ chỉ đọc, không lưu. Hiện tối đa 20 dòng. |
| `custom_api_test_result` | {rows} rows · {ms} ms | {rows} dòng · {ms} ms |
| `custom_api_test_no_rows` | The statement returned no rows. | Câu lệnh không trả dòng nào. |
| `custom_api_test_table` | Table | Bảng |
| `custom_api_test_json` | JSON | JSON |
| `custom_api_test_error` | The database rejected the statement | Database từ chối câu lệnh |
| `custom_api_delete_confirm` | Delete this custom API? Its path will answer 404. | Xóa API tùy chỉnh này? Path của nó sẽ trả 404. |
| `custom_api_error_path_format` | Use lowercase letters, numbers, hyphens, slashes and :name segments. | Chỉ dùng chữ thường, số, gạch ngang, gạch chéo và đoạn :name. |
| `custom_api_error_path_params` | Each :name segment needs one path parameter with the same name, and the other way round. | Mỗi đoạn :name cần đúng một tham số vị trí path cùng tên, và ngược lại. |
| `custom_api_error_path_shape` | Another custom API with this method already uses a path of the same shape. | Một API tùy chỉnh khác cùng method đã dùng path cùng hình dạng. |
| `custom_api_error_name_format` | Use lowercase letters, numbers and underscores, starting with a letter. | Chỉ dùng chữ thường, số và gạch dưới, bắt đầu bằng chữ. |
| `custom_api_error_name_reserved` | This name is reserved. | Tên này được dành riêng. |
| `custom_api_error_name_duplicate` | This name is already used. | Tên này đã được dùng. |
| `custom_api_error_param_rule` | These options do not fit together for this parameter. | Các lựa chọn này không đi cùng nhau cho tham số này. |
| `custom_api_error_statements_count` | Write 1 to 10 statements, separated by ;. | Viết từ 1 tới 10 câu lệnh, cách nhau bằng ;. |
| `custom_api_error_sql_required` | Enter a SQL statement. | Nhập một câu SQL. |
| `custom_api_error_sql_multiple` | Only one statement is allowed. | Chỉ được một câu lệnh. |
| `custom_api_error_sql_kind` | This kind of statement is not allowed here. | Loại câu lệnh này không dùng được ở đây. |
| `custom_api_error_sql_forbidden` | "{invalid}" is not allowed. | Không được dùng "{invalid}". |
| `custom_api_error_sql_placeholder` | Write values as :name. Write a literal question mark as \\?. | Viết giá trị dưới dạng :name. Dấu hỏi chữ viết là \\?. |
| `custom_api_error_sql_unknown_name` | :{invalid} is not a declared parameter, a reserved value or a column an earlier statement returns. | :{invalid} không phải tham số đã khai báo, giá trị dành riêng hay cột mà một câu trước trả về. |
| `custom_api_error_sql_cast_name` | A parameter name right after :: changes the statement. Rename the parameter. | Tên tham số đứng ngay sau :: làm đổi nghĩa câu lệnh. Đổi tên tham số. |
| `custom_api_error_sql_secret_table` | This table holds only secrets and cannot be used. | Bảng này chỉ chứa bí mật và không dùng được. |
| `custom_api_error_sql_secret_column` | Name the columns you need. * and the secret columns of this table are not allowed. | Nêu rõ các cột cần lấy. Không được dùng * và cột bí mật của bảng này. |
| `custom_api_error_row_limit` | Enter a positive whole number, or -1. | Nhập số nguyên dương, hoặc -1. |
| `custom_api_error_timeout` | Enter a positive whole number of seconds, or -1 for no timeout. | Nhập số giây nguyên dương, hoặc -1 để không có timeout. |
| `custom_api_param_group` | Parameter {n}: {name} | Tham số {n}: {name} |
| `custom_api_step_group` | Step {n}: {name} | Bước {n}: {name} |
| `custom_api_test_results_region` | Test run results | Kết quả chạy thử |
| `sync_group_endpoints` | Custom APIs | API tùy chỉnh |
| `sync_kind_endpoint` | Custom API | API tùy chỉnh |
| `sync_vendor_mismatch` | Custom APIs can only be synced between databases of the same type. | API tùy chỉnh chỉ sync được giữa hai database cùng loại. |

Mười chín khóa `custom_api_error_*` ứng với mười chín `type` của data-model; câu của `sql_forbidden`, `sql_placeholder`,
`sql_secret_column` theo các luật đã chốt 2026-12-19 (điểm 8 và 10 của plan). `type` mà web chưa biết: hiện câu chung của lỗi
kiểm dữ liệu kèm `type` [Unverified: khóa nào đang dùng cho câu chung đó; lượt web đọc].

## File (dự kiến)

```text
apps/web/src/composables/use-custom-apis.ts (+ .test.ts)
apps/web/src/modules/settings.ts                                   # hai route
apps/web/src/modules/settings/components/SettingsNavigation.vue    # dòng menu sau probe
apps/web/src/modules/settings/routes/custom-apis/
├── CustomApisRoute.vue (+ .test.ts, .browser.test.ts)
├── CustomApiItemRoute.vue (+ .test.ts, .browser.test.ts)
└── components/ParamList.vue, StepList.vue, TestRunPanel.vue (+ test)
apps/web/src/modules/settings/routes/sync/types.ts                 # GROUP_KEYS + endpoints
apps/web/src/stores/collections.ts, routes/data-model/CollectionsRoute.vue   # ẩn backoffice_endpoints
apps/web/src/lang/overlay/en-US.ts, vi-VN.ts
apps/web/src/test-utils/fetch.ts                                   # KNOWN_REQUESTS
```
