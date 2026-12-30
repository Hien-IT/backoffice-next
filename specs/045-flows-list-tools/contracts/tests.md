# Contract: Test (FR-048, SC-001 đến SC-011)

## Unit và component (`apps/web/src`, Vitest)

| File | Ca |
|------|----|
| `utils/flow-name.test.ts` (mới) | năm dòng của bảng web.md §3; khóa có gạch dưới và dấu chấm; bản dịch có `@`, `\|`, `$` hiện nguyên và `{...}` bị bỏ; đổi ngôn ngữ thì computed đổi theo |
| `utils/fold.test.ts` (mới) | ca `fold` chuyển từ `docs/search.test.ts` |
| `utils/filter-items.test.ts` (mới) | bảng quy tắc R5: từng toán tử với null, chuỗi rỗng, chữ có dấu, `%`, `_`, `\`; số ở dạng chuỗi; ba kiểu ngày giờ; tám hàm ngày giờ theo UTC khi máy ở múi giờ khác; nhóm AND, OR lồng nhau; điều kiện chưa có giá trị bị bỏ qua, kể cả trong OR; uuid viết hoa; chữ `null`; toán tử lạ ném lỗi |
| cùng file | mọi toán tử `filterOperatorsForType` trả cho các kiểu của R6 đều có trong bảng |
| `modules/settings/routes/flows/search-flows.test.ts` (mới) | không phân biệt hoa thường, dấu, `đ`; nhiều từ ở hai cột khác nhau; mô tả null; từ khóa chỉ có khoảng trắng; ký tự `%`, `*`, `(` |
| `modules/settings/routes/flows/use-duplicate.test.ts` (mới) | `duplicateBody`: trường, thứ tự con trước cha, nối trỏ trong bản sao, `operation`, thao tác rời, flow rỗng, "Trigger Flow" tới flow khác và tới chính nó, cột lạ không được gửi, id là UUID v4; nối tới thao tác thiếu thì ném lỗi; `operation` trỏ tới thao tác mất thì null; câu trả lời thiếu thao tác thì không `POST` |
| cùng file | đúng hai request theo thứ tự; `GET` lỗi thì không `POST`; `POST` lỗi thì hộp lỗi và không gọi `onSuccess`; bấm hai lần chỉ một `POST`; tên được cắt khoảng trắng; hủy khi đang đọc thì không `POST` |
| `modules/settings/routes/flows/flows.test.ts` (sửa) | menu bốn mục; mục nhân bản bị tắt khi thiếu một trong hai quyền; tên điền sẵn với tên thường và `$t:`; nút tắt khi tên rỗng; lỗi giữ hộp thoại và tên; lời báo, kể cả khi gõ tên `$t:<khóa>` |
| cùng file | tìm kiếm và bộ lọc: đúng dòng, không request; hai trạng thái rỗng; nút xóa; bỏ chọn khi từ khóa, bộ lọc đổi; tắt flow đang chọn trong lúc lọc "đang bật" thì nút hàng loạt không tính dòng đó; sắp xếp theo tên hiển thị; mở lại trang thì trống |
| cùng file | drawer: gõ tên thường gửi body như trước; chọn khóa gửi `$t:<khóa>`; mở sửa flow `$t:` thấy khóa, focus không nằm ở nút khóa |
| `modules/settings/routes/flows/flow.test.ts`, `components/sidebar/FlowSidebarDetail.test.ts`, `composables/use-run-manual-flow.test.ts`, `interfaces/_system/system-manual-flow-select/*.test.ts`, `operations/registry.test.ts` (sửa) | tên `$t:` hiện bản dịch ở các hàng 2 đến 8 của FR-027 |
| `interfaces/_system/system-filter/{SystemFilter,InputGroup}.test.ts` (sửa) | `fieldFilter` áp dụng cả trong nhóm; `fieldChoices` cho ô chọn và toán tử mặc định `eq`; không truyền hai prop thì danh sách field và ô giá trị như trước |
| `lang/overlay.test.ts` (có sẵn) | khóa mới có ở hai ngôn ngữ |

## Trình duyệt (`*.browser.test.ts`, chromium)

`modules/settings/routes/flows/flows-tools.browser.test.ts` (mới):

- bàn phím: mở menu dòng, nhân bản, sửa tên, Enter; Esc trả focus về nút menu;
- bộ lọc: chọn Trigger, chọn một giá trị trong danh sách bằng bàn phím;
- axe ở sáng và tối cho bảng có từ khóa, "No Results", hộp thoại, bộ lọc đang mở, drawer với ô tên ở dạng chữ và dạng khóa;
- 200 flow: thời gian từ lúc gõ tới lúc bảng đổi (SC-005). Con số của trình duyệt chỉ ghi lại, không làm đỏ CI; ngưỡng 0,2 giây
  kiểm trên hàm lọc và tìm.

## E2E (`apps/web-e2e`, ba cấu hình `proxy-directus`, `proxy-api`, `cors`)

`src/settings-flows-overview.spec.ts` (sửa), thêm:

1. Nhân bản `bo_all_ops` (15 loại thao tác, hai loại nhánh), đọc hai flow qua API và so từng trường của FR-004, từng nối; flow
   gốc không đổi; bản sao tắt. Tên 260 ký tự: API từ chối, không còn flow hay thao tác nào mới.
2. Tìm kiếm không dấu, "No Results", xóa.
3. Bộ lọc: bảng ca `tests/fixtures/flow-filter/cases.json` (mỗi toán tử ít nhất một điều kiện, có và không có null; `expected`
   lấy từ API Backoffice trên Postgres, dùng chung với `filter-items.test.ts`). Ba ca đặt bằng giao diện và so các dòng trên
   bảng với `expected`, trong đó một ca `_ieq`. Mọi ca còn lại so `GET /flows?filter=` của API đang chạy với `expected`
   (SC-011). Chỉ xét các flow do bài test tạo. Ở `proxy-directus` bỏ phần gọi API của `_ieq`, `_nieq`, `_nicontains`: Directus
   11.17.4 trả 400 (D-250); ca `_ieq` trên bảng vẫn chạy.
4. Tên `$t:` với chuỗi dịch hai ngôn ngữ, ở danh sách, trang flow, nút flow tay và lời báo; đổi ngôn ngữ bằng nút của D-242 rồi
   trả lại `en-US` khi xong.
5. Ô tên trong drawer: chọn khóa, lưu, đọc lại `name` qua API.
8. Kịch bản thêm sau converge (SC-008): tên rỗng, Hủy và Esc, hủy khi đang đọc; tìm theo mô tả, sắp xếp khi có từ khóa, từ khóa
   cùng bộ lọc, số trên nút, rời trang rồi quay lại; bỏ chọn, chọn tất cả rồi tắt; sắp xếp, tìm và nhân bản theo tên đã dịch;
   tạo khóa mới từ ô tên.

`src/settings-flows-cross-use.spec.ts` (sửa), chỉ `proxy-api`:

6. Bản sao mở ở Directus app: đủ thao tác, vị trí. Bật rồi chạy bằng trigger tay; bản sao của một flow webhook trả 403 khi còn
   tắt và chạy được ở cả hai API sau khi bật.
7. Tên `$t:` ở Directus app: chuỗi gốc ở danh sách, tiêu đề, nút flow tay (D-251.1).

`src/responsive.spec.ts`: `/settings/flows` đã có trong danh sách; thêm trạng thái có từ khóa.

## Chạy lại, không sửa

`payload/flows.spec.ts`, `payload/flows-baselines.spec.ts`, `settings-parity-ui.spec.ts`,
`settings-flows-{editor,operations,logs,manual}.spec.ts`, các E2E dùng bộ lọc của Content (`content-filter-*.spec.ts`),
`check-bundle.mjs`.

## Không có

Test đối chiếu API mới, dòng benchmark, test deploy: feature không thêm hay sửa endpoint, SQL, image (Nguyên tắc V).
`tests/parity/accepted-differences.ts` có thêm ba mục loại `doc`: D-251, D-251.1, D-251.2.
