# Contract: Test (FR-031, SC-001 đến SC-011)

## Unit API (`apps/api`, `libs`, Vitest)

| File | Ca |
|------|----|
| `database/backoffice-migrations/<version>-add-default-save-action.test.ts` (mới) | `version`, `name`; cột nullable, không mặc định; một dòng field đúng `interface`, `width`, ba lựa chọn, hai nhãn, `note` trống; chạy lại không đổi gì và giữ giá trị trong cột; cột có sẵn mà thiếu dòng field; hai dòng field trùng còn dòng đầu |
| `database/validate-migrations.test.ts` (sửa) | thêm version vào các danh sách |
| `utils/diff-kind.test.ts` (sửa) | cột mới không bị xóa bởi snapshot thiếu nó |
| `apps/web/scripts/sync-permissions-data.test.ts` (có sẵn, không sửa) | xanh sau khi sinh lại `app-permissions-data.json` ở lượt 1 |
| `libs/system-data/src/index.test.ts` (sửa) | danh sách field đọc được: field hệ thống, cộng ngoại lệ tường minh `bo_default_save_action` |

## Unit và component web (`apps/web/src`, Vitest)

| File | Ca |
|------|----|
| `modules/content/default-save-action.test.ts` (mới) | 12 ô của bảng ở data-model.md; giá trị lạ: chuỗi khác, chuỗi rỗng, số, `undefined`, `save-and-add-new` |
| `components/SaveOptions.test.ts` (sửa) | ca cũ "four options" giữ nguyên (không truyền gì); với từng `defaultAction`: đúng mục, đúng thứ tự; "Save and Quit" phát `save-and-quit` một lần; kết hợp với `disabledOptions` |
| `modules/content/routes/ItemRoute.test.ts` (sửa) | tên nút ở ca cũ là "Save and Quit", ca singleton vẫn "Save"; mỗi giá trị: request, trang mở ra, tên nút, tooltip (kèm phím khi có), các mục của menu, với item mới và item đã có; không có quyền tạo; singleton với cả ba giá trị; thiếu khóa và settings `null`; lưu lỗi thì ở lại và giữ thay đổi, với cả ba giá trị; item mới, câu trả lời 204 → danh sách, có lời báo (nút, menu, phím tắt); phím tắt như cũ với cả ba giá trị; đang lưu thì bấm nút, chọn mục menu hay nhấn phím tắt không gửi thêm request, cả khi `POST` bị giữ lại lẫn khi API đã trả lời mà trang chưa chuyển xong; sau khi lưu rồi tạo mới bằng cả ba cách: nút tắt, phím tắt không gửi gì, sửa một trường thì bật lại; mở `/+` theo cách thường: nút bật như cũ; nút đang tắt vẫn mang tên hành động; nút lưu của phiên bản không đổi; mở từ bookmark: về danh sách thì trở lại bookmark đó; khóa chính nhập tay: nút chỉ bật khi đã nhập khóa, lưu rồi ở lại mở đúng khóa đó; live preview đang mở: lưu rồi ở lại bằng nút chính thì phần xem trước nạp lại; phiên chia sẻ: store không nạp cài đặt, nút chạy như chưa chọn |
| `modules/settings/routes/project/ProjectRoute.test.ts` (sửa) | ô đứng sau field neo, đúng một lần, có ghi chú ở hai ngôn ngữ, ghi chú nằm trong `aria-describedby` của ô; chọn rồi lưu: body chỉ có khóa này; bỏ chọn: `null`; không có field thì trang như cũ |
| `lang/overlay.test.ts` (có sẵn) | khóa mới có ở hai ngôn ngữ |

## Trình duyệt (`*.browser.test.ts`, chromium)

`modules/content/default-save-action.browser.test.ts` (mới):

- mở menu bằng bàn phím, chọn "Save and Quit"; Esc trả focus về nút menu;
- lưu rồi ở lại bằng Enter: Tab kế tiếp không về đầu trang; lời báo nằm trong vùng `role="status"`;
- đổi cài đặt khi nút đang có focus: vẫn là nút đó, focus giữ nguyên;
- trang Project: chọn một giá trị rồi bỏ chọn, chỉ bằng bàn phím (SC-009);
- axe ở sáng và tối: trang item với từng giá trị và menu đang mở, trang Project với ô đang mở;
- 360 px, đầu trang có ba nút và có năm nút (thêm xem trước, lưu trữ): nút với tên dài nhất ở hai ngôn ngữ không làm trang cuộn ngang, cao ít nhất 40 px, chữ nhìn thấy trùng `aria-label`.

## Parity (`tests/parity`)

| File | Ca |
|------|----|
| `src/system/settings.test.ts` (sửa) | admin: đọc và ghi khóa này giống nhau ở hai app (ba giá trị, null, chuỗi lạ, chuỗi 300 ký tự). Người chỉ có app access: đọc được ở cả hai, cùng giá trị; ghi 403 ở cả hai. `GET /server/info` không có khóa |
| `src/schema-management/schema.test.ts` (có sẵn) | ca D-267 "a file from before the Backoffice migrations" tự kiểm cột mới |
| `src/bootstrap/{cross,cli}.test.ts` (sửa) | version, cột và dòng field chỉ có ở DB của Backoffice; danh sách field `bo_*` của snapshot |
| `src/deploy/backoffice-migrations.test.ts` (sửa) | version |
| `src/sync/diff.test.ts`, `src/sync/apply.test.ts` (sửa) | field là một dòng `changed` của nhóm Settings; áp dụng được |
| `accepted-differences.ts` | D-252, D-252.1, D-252.2, D-252.3, D-252.4: loại `doc` |

Chạy bằng `TEST_DB=<vendor>` khi có bộ lọc file. Vendor của CI: Postgres, MySQL, SQLite.

## E2E (`apps/web-e2e`, ba cấu hình `proxy-directus`, `proxy-api`, `cors`)

`src/content-item.spec.ts` (sửa), mỗi ca đặt giá trị rồi trả lại; `afterAll` trả lại giá trị ban đầu kể cả khi hỏng:

1. Chọn "Save and Stay" ở Settings > Project bằng giao diện, mở item trong cùng tab: tên nút, lưu bằng Enter trên nút Save, ở lại, item đã đổi khi đọc
   qua API; nhấn Tab thì focus vẫn ở sau nút, không về đầu trang (FR-029, cả ba trình duyệt).
2. "Save and Create New": lưu item mới hai lần liên tiếp bằng nút Save, mỗi lần form trống và có focus. Sau mỗi lần, bấm
   Save thêm một lần: nút đang tắt, số item đọc qua API đúng bằng số lần nhập (SC-011).
3. Menu có "Save and Quit"; chọn thì về danh sách.
4. Người không có quyền tạo và người chỉ có app access: đúng hành động. Đây là ca chứng minh FR-005.
5. Singleton: ở lại trang, tên "Save", không có menu.
6. API không trả khóa: bỏ khóa khỏi câu trả lời của `GET /settings` bằng `page.route`; nút lưu rồi về danh sách, console không có lỗi.
7. Người không đọc lại được item vừa tạo: về danh sách, có lời báo.
8. `POST` bị giữ chậm bằng `page.route`, nhấn Ctrl+S hai lần: một `POST` (D-252.4).

Ca 1 đến 8 chạy ở cả ba cấu hình, vì DB của `proxy-directus` có cột. Sau khi đổi giá trị qua API, test gọi `POST /utils/cache/clear` rồi mới
tải lại trang (R7).

`src/settings-project.spec.ts` (sửa): vị trí của ô, bỏ chọn, ở cả ba cấu hình.

`src/settings-cross-use.spec.ts` (sửa), chỉ `proxy-api`: Directus app hiện ô chọn, không có `$t:`, lưu được; nút Save ở trang item của
Directus app vẫn về danh sách (D-252.1).

Sửa tên nút ở các file nêu tại [research.md](../research.md) R12.

## Chạy lại, không sửa

`payload/items.spec.ts` (trừ tên nút), `content-versions.spec.ts`, `content-batch.spec.ts`, `content-layouts-bo.spec.ts`, `files-*`, `users-*`,
`settings-roles-policies.spec.ts`, `settings-presets-translations.spec.ts`, `responsive.spec.ts`, `check-bundle.mjs`.
