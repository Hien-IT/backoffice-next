# Contract: web của 037 (D-221.2)

## Vị trí và điều kiện hiện

- `UserTokens` đặt ngay sau `UserSessions` trong `modules/users/routes/UserItemRoute.vue` (ngoài card form,
  layout-patterns §8), với `v-if="isNew === false && item"`, props `userId`, `isCurrentUser`.
- Card hiện khi: (người xem là chính user hoặc `userStore.isAdmin`) và lượt `GET` đầu trả 200. 404 (API là Directus):
  ẩn, không báo lỗi. Người không phải admin ở trang của user khác: không gửi request nào.
- D-221.4 (chủ dự án 2026-12-05, lượt web): `useTokensSupport()` của `use-tokens.ts` đọc
  `GET /backoffice/users/me/tokens` một lần cho mỗi URL API trong phiên của app (như `usePasskeySupport`); 200 →
  `UserItemRoute` bỏ field `token` khỏi form (trang của mình, của người khác, user mới); 404 hay lỗi → field hiện như
  trước. Nhãn ô token nguồn của Environment Sync (`sync_source_token`) thành "Admin token of the source" / "Token admin
  của nguồn", câu mô tả `sync_copy` nói "API token của một admin ở nguồn".

## `composables/use-tokens.ts`

```ts
interface ApiToken { id: string; name: string; hint: string; expires: string | null; date_created: string; last_used: string | null }

useTokens(userId, isCurrentUser) → {
  tokens, loading, error, available,
  load(): Promise<void>,
  create(name: string, expires: string | null): Promise<ApiToken & { token: string }>,
  rename(id: string, name: string): Promise<void>,   // chỉ trang của mình
  remove(id: string): Promise<void>,
}
```

- Đường dẫn: `/backoffice/users/me/tokens` khi `isCurrentUser`, nếu không `/backoffice/users/<id>/tokens`.
- `rename`, `remove` nhận 403: tải lại danh sách rồi ném `TokenGoneError` (như `SessionGoneError` của 036).
- `create` trả giá trị token cho component; composable không giữ nó.

## Card (dùng lại nguyên Q-54 và Q-47, không component mới, không cặp màu mới)

- Card của Q-54: BoIcon `key`, `h3` "API token" (`tabindex="-1"`), mô tả một dòng, `data-testid="user-tokens"`.
- Nút đầu card: BoButton `sm` icon `add` "Tạo token" (trang của mình và trang user khác khi là admin). Ở 20 token: nút
  tắt, `aria-describedby` trỏ vào dòng giới hạn (cách của Q-47 ở 10 passkey).
- BoTable (`caption` sr-only), mọi token, không phân trang, thứ tự như API. Cột: Tên 250 px, Tạo lúc 130 px, Dùng lần
  cuối 130 px, Hết hạn 140 px (cùng bề rộng với Q-54). Ô Tên hai dòng như ô "Thiết bị" của Q-54: dòng 1 tên (`truncate`,
  `title` là tên đầy đủ) rồi BoChip `sm` "Đã hết hạn" khi quá hạn; dòng 2 `text-theme-xs` "…<hint>" bằng chữ đơn cách.
  Ngày tương đối, ngày đầy đủ ở `title`; "Chưa dùng" khi `last_used` rỗng; "Không hết hạn" khi `expires` rỗng.
- `item-append`: trang của mình: nút ghost vuông `more_vert` mở BoMenu "Đổi tên", "Xóa" (danger), tên truy cập "Thao
  tác với token: <tên>" (Q-47); trang user khác: nút ghost vuông `delete`, tên "Xóa token: <tên>".
- Trạng thái: đang tải (BoTable `loading`), rỗng (slot `empty`: icon `key`, một tiêu đề, một dòng gợi ý), lỗi (BoNotice
  danger với nút "Thử lại", key `sessions_retry` có sẵn hoặc key chung nếu lượt web tìm thấy).
- Hộp thoại đổi tên (một BoInput, `save`) và xóa (Hủy rồi nút danger, D-76; thân nêu tên token và câu "ứng dụng đang
  dùng token này sẽ bị từ chối"; trang user khác thêm một dòng nêu user): pattern Q-19 như Q-47. Lỗi API: BoNotice
  danger trong hộp thoại; token không còn (403): đóng, tải lại, toast thông tin. Focus về nút đã mở (D-197), dòng đã mất
  thì về nút đầu card, nút đó tắt thì về tiêu đề (`fallbackFocus`).

## Recipe Q-55 (design owner duyệt 2026-12-05; lượt web chép vào `component-specs.md`; Nguyên tắc XII)

Hai điểm design-system chưa có mẫu:

1. **Ô chọn hạn dùng** trong hộp thoại tạo (BoDialog, form với BoInput "Tên" autofocus, tối đa 255):
   - BoSelect "Hết hạn" với sáu lựa chọn: 7 ngày, 30 ngày, 90 ngày (chọn sẵn), 365 ngày, Ngày tự chọn, Không hết hạn.
   - Dưới ô chọn một dòng `text-theme-xs text-gray-500 dark:text-gray-400` nêu ngày hết hạn tính ra ("Hết hạn ngày
     05/03/2027") hoặc câu cảnh báo khi chọn "Không hết hạn" ("Token không hết hạn dùng được tới khi bị xóa.").
   - Chọn "Ngày tự chọn": hiện thêm `BoDatePicker` `type="date"` ngay dưới, có nhãn; ngày ở quá khứ hoặc để trống → lỗi
     gắn với ô (aria-describedby), nút Tạo không gửi.
   - Nút: Hủy, rồi BoButton primary "Tạo" (`loading` khi đang gửi), nút gửi ngoài form qua thuộc tính `form` (Q-47).
2. **Hộp thoại hiện giá trị một lần** (thay nội dung của hộp thoại tạo sau khi API trả lời):
   - BoDialog `persistent` (bấm ra ngoài không đóng; Esc và nút "Xong" đóng), tiêu đề "Đã tạo token".
   - BoNotice `warning`: "Hãy chép token này ngay. Bạn sẽ không xem lại được."
   - Một ô chỉ đọc (BoInput `readonly`, chữ đơn cách, `aria-label` "Token", chọn hết khi focus) và ngay cạnh một
     BoButton secondary icon `content_copy` "Chép" dùng `useClipboard` (toast "Đã chép token"); khi trình duyệt không
     cho chép (`isCopySupported` sai) nút không hiện, ô vẫn chọn được bằng tay.
   - Một nút primary "Xong". Đóng: giá trị bị xóa khỏi bộ nhớ của component; focus về nút "Tạo token" ở đầu card.
   - Trang user khác (admin): thêm một dòng `text-sm` "Token này chạy với quyền của <tên user>."

Phương án khác cho điểm 2 (không chọn ở bản nháp): hiện giá trị ngay trong card tới khi rời trang (cách của trường
Token có sẵn, Q-19 "Token field"); nhược: giá trị nằm trên màn hình lâu hơn và card phải có thêm một trạng thái.

A11y: bảng có `caption` sr-only; chip là chữ, không chỉ màu; mọi nút có tên; hộp thoại giữ focus bên trong; axe không có
vi phạm serious ở sáng và tối.

## Chuỗi mới (overlay `lang/overlay/en-US.ts`, `vi-VN.ts`)

Duyệt 2026-12-05; lượt web kiểm trùng key với file dịch gốc trước khi thêm, key trùng nghĩa thì dùng key có sẵn.
Lượt web dùng key có sẵn thay cho `api_token_name` (`name`), `api_token_copy` (`copy`) và cho các nút `done`, `cancel`,
`save`, `delete_label`; lỗi dùng `sessions_retry` có sẵn. 28 key `api_token*` còn lại thêm vào hai overlay.

| Key | en-US | vi-VN |
|---|---|---|
| `api_tokens` | API Tokens | API token |
| `api_tokens_description` | Named tokens for scripts and integrations. Each one acts as this user. | Token có tên cho script và tích hợp. Mỗi token chạy với quyền của user này. |
| `api_token_create` | Create Token | Tạo token |
| `api_token_name` | Name | Tên |
| `api_token_created_at` | Created | Tạo lúc |
| `api_token_last_used` | Last Used | Dùng lần cuối |
| `api_token_expires` | Expires | Hết hạn |
| `api_token_never_used` | Never used | Chưa dùng |
| `api_token_no_expiry` | No expiry | Không hết hạn |
| `api_token_expired` | Expired | Đã hết hạn |
| `api_token_expiry_days` | {count} days | {count} ngày |
| `api_token_expiry_custom` | Custom date | Ngày tự chọn |
| `api_token_expiry_date` | Expiry date | Ngày hết hạn |
| `api_token_expires_on` | Expires on {date} | Hết hạn ngày {date} |
| `api_token_no_expiry_hint` | A token without expiry works until it is deleted. | Token không hết hạn dùng được tới khi bị xóa. |
| `api_token_expiry_invalid` | Pick a date in the future. | Hãy chọn một ngày trong tương lai. |
| `api_token_created` | Token created | Đã tạo token |
| `api_token_copy_warning` | Copy this token now. You will not be able to see it again. | Hãy chép token này ngay. Bạn sẽ không xem lại được. |
| `api_token_copy` | Copy | Chép |
| `api_token_copied` | Token copied | Đã chép token |
| `api_token_acts_as` | This token acts as {name}. | Token này chạy với quyền của {name}. |
| `api_token_actions` | Token actions: {name} | Thao tác với token: {name} |
| `api_token_rename` | Rename token | Đổi tên token |
| `api_token_delete` | Delete token: {name} | Xóa token: {name} |
| `api_token_delete_title` | Delete this token? | Xóa token này? |
| `api_token_delete_text` | Anything still using "{name}" will be refused. | Ứng dụng còn dùng "{name}" sẽ bị từ chối. |
| `api_token_limit` | A user can have at most {count} tokens. | Mỗi user có tối đa {count} token. |
| `api_token_gone` | That token no longer exists. | Token đó không còn nữa. |
| `api_tokens_none` | No API tokens | Chưa có API token |
| `api_tokens_none_hint` | Create one for each script or integration. | Tạo cho mỗi script hoặc tích hợp một token riêng. |

## Docs 033

- `docs/content/guides/users.md` và `content/en/guides/users.md`: mục "API token" / "API tokens" sau mục "Phiên đăng
  nhập": tạo, chép giá trị một lần, cách gửi (header Bearer), đổi tên, xóa, admin tạo cho user khác, giới hạn (20
  token, token có đủ quyền của user, token có tên không tạo hay xóa token, "dùng lần cuối" chính xác tới một phút);
  một câu khuyên gửi token bằng header thay cho query (checklist security CHK008).
  Không chữ Directus. Ảnh: theo cách mục "Phiên đăng nhập" đã làm (lượt web kiểm mục đó có ảnh không; có thì chụp bằng
  `docs:shots` ở hai ngôn ngữ).
- `guides/environment-sync.md` (vi và en): một câu "token nguồn có thể là API token có tên của một admin, nên đặt hạn
  dùng".
- `docs/api/supplement/backoffice.yaml`, `supplement/en.json`: bảy operation (làm ở lượt 1 cùng controller).
