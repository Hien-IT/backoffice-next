# Contract: Web (035)

Mọi phần dưới đây chỉ có khi API là Backoffice có 035 (FR-043). Cách nhận biết ở từng phần; không biến cấu hình FE mới.

## Route và menu

| Route | Trang | Khi API không có 035 |
|-------|-------|----------------------|
| `/settings/password-policies` | `PasswordPoliciesRoute.vue`: danh sách | `ContentNotFound` của Settings |
| `/settings/password-policies/+` | `PasswordPolicyItemRoute.vue`: tạo | như trên |
| `/settings/password-policies/:primaryKey` | `PasswordPolicyItemRoute.vue`: sửa, xóa | như trên |

Mục menu "Password Policies" (icon `password`) ở nhóm hai của Settings, sau Access Policies; chỉ hiện khi
`usePasswordPolicies().available`.

## `usePasswordPolicies()` (`composables/use-password-policies.ts`)

Theo mẫu `use-environment-sync.ts`: một lần mỗi API URL.

| Câu trả lời của `GET /backoffice/password-policies?fields=id,name&limit=-1` | `available` | `items` |
|---|---|---|
| 200 | `true` | `[{ id, name }]`, dùng cho hai ô chọn |
| 404 (Directus), 403 (không phải admin), lỗi mạng | `false` | `[]` |

`refresh()` đọc lại sau khi trang quản lý tạo, sửa, xóa.

## Trang danh sách

- BoTable: Name, Min Length, Expiry Days, Password History Count; giá trị tắt (null, 0) hiện `ValueNull`. Sắp theo Name.
- Nút tạo ở page header; bấm một dòng mở trang sửa.
- Trạng thái: đang tải, rỗng (lời mời tạo policy đầu tiên), lỗi tải (`BoNotice danger`).

## Trang tạo và sửa

`BoForm card`, field tự khai, thứ tự theo mockup của chủ dự án:

| Field | Interface | Ghi chú |
|-------|-----------|---------|
| `name` | `input`, bắt buộc | |
| `min_length` | `input` số nguyên, `min: 0`, `max: 128` | nút tăng giảm của ô số |
| `require_uppercase`, `require_lowercase`, `require_number`, `require_special` | `boolean` | nhãn phụ "Enabled" có sẵn của interface |
| `expiry_days` | `input` số nguyên, `min: 0`, `max: 3650` | |
| `min_age_days` | `input` số nguyên, `min: 0`, `max: 365` | thêm khi checklist 2026-12-02; lỗi của máy chủ khi không nhỏ hơn Expiry Days hiện dưới ô này |
| `history_count` | `input` số nguyên, `min: 0`, `max: 10` | |
| `regex` | `input`, font monospace | |

- Ghi chú (chủ dự án 2026-12-24): mỗi ô có `meta.note` là một chuỗi overlay, hiện dưới ô và nằm trong `aria-describedby`
  của ô. Key là key của nhãn thêm `_note` (hai hàm `number`, `toggle` tự thêm); riêng `name` dùng
  `password_policy_name_note`, `lockout_minutes` (038) dùng `password_lockout_note`. Bảng chuỗi ở mục Chuỗi.
- Save ở page header như các trang item của Settings; `POST` khi tạo, `PATCH` khi sửa; xong về danh sách và
  `refresh()`.
- Lỗi `FAILED_VALIDATION`/`RECORD_NOT_UNIQUE` của máy chủ vào `validationErrors` của BoForm: hiện dưới đúng ô và trong
  notice đầu form. Lỗi khác: notice chung.
- Rời trang khi còn sửa dở: hộp thoại xác nhận như các trang item khác.
- Xóa (chỉ ở trang sửa): BoDialog xác nhận. Trước khi mở, đọc nơi đang dùng:
  `GET /policies?filter[bo_password_policy][_eq]=<id>&fields=id,name` và giá trị `bo_password_policy` của settings
  store. Hộp thoại liệt kê "Mặc định của hệ thống" và tên từng access policy, hoặc câu "chưa được gán ở đâu". Xác nhận
  → `DELETE`, về danh sách, `refresh()`, nạp lại settings store.

## Theo recipe có sẵn (đọc khi analyze 2026-12-02)

- Hai trang nằm trong wrapper `max-w-5xl` của các trang Settings (layout-patterns §5, §8).
- Danh sách: `BoTable` với dòng bấm được (dòng là `tr` có `tabindex`, Enter và Space mở; recipe "Table, simple");
  rỗng dùng blank state của 014 (icon, tiêu đề `no_password_policies`, nút chính tạo) như danh sách Presets và
  Translations (Q-26); đang tải `aria-busy`.
- Page header: danh sách có nút chính `add` (`create_password_policy`); trang item có nút chính dạng icon `check`
  (`aria-label` `save`) và nút phụ dạng icon `delete` với hover danger (Q-8).
- Trang item: `BoForm card` (Form card, D-150); nhãn theo Field label row; lỗi theo recipe "Validation text" và
  ValidationErrors notice ở đầu form.
- Hộp thoại xóa: BoDialog, Cancel rồi nút danger Delete (D-76), focus về nút mở (D-197); lỗi API trong BoNotice danger
  bên trong hộp thoại (mẫu Q-47, Q-48).
- Thông báo lưu, xóa thành công là toast của `NoticeStack` (D-172).
- Mục menu: dòng `menu-dropdown-item` ở nhóm hai của sub-menu Settings (layout-patterns §12), `aria-current="page"`
  theo tiền tố route.
- Checklist: icon trạng thái theo recipe Input ("State icon": `text-success-600 dark:text-success-400`,
  `aria-hidden`), chữ theo "Hint" và "Success message"; `id` của checklist nằm trong `aria-describedby` của ô, cùng chỗ
  với note và lỗi của field (Form grid).

## Hai ô chọn

Helper `withPasswordPolicyField(fields, after, choices, available)`:

| | Settings > Project | Form access policy |
|---|---|---|
| File | `ProjectRoute.vue` (computed `fields`) | `PolicyItemRoute.vue` (thêm prop `fields` cho `BoForm`) |
| `after` | `auth_password_policy` | `enforce_tfa` |
| Interface ở Backoffice | `select-dropdown`, `choices` = `items` (`text: name`, `value: id`), `allowNone` | như bên |
| Vị trí | ngay sau `after` (bản sao field với `system: true`, `sort` + 0.5) | như bên |
| `available` false | field bị bỏ khỏi form | như bên |

Giá trị đang lưu trỏ tới policy không còn: ô hiện trống (không chọn).

Form access policy ngoài trang của nó (popup `DrawerItem` mở từ field Policies của role hoặc user; bổ sung 2026-12-16)
dùng cùng luật qua `composables/system-form.ts` (`systemFormFields`, `systemFormValues`); form user trong popup và
`DrawerBatch` cũng qua đó (`modules/users/user-form-fields.ts`: D-168, D-221.4, vị trí toggle của 034). Chọn trong popup
chỉ được ghi khi lưu trang chứa nó.

Settings > Project (chủ dự án 2026-12-02, D-219): khi `available` true, `auth_password_policy` bị bỏ khỏi form sau khi
đặt ô mặc định (neo vẫn là nó, nên ô mặc định đứng đúng chỗ của nó, trước Auth Login Attempts); khi `available` false
ô đó vẫn hiện như Directus app. Từ D-219.1 API Backoffice không kiểm regex đó nữa (chỉ Directus kiểm).

## Checklist `PasswordRules.vue`

Props: `rules` (kết quả của `GET /backoffice/users/:pk/password-rules`, hoặc null), `password` (chuỗi đang gõ), `id`.
`rules` null → không vẽ gì (FR-041).

| Dòng | Hiện khi | Trạng thái |
|------|----------|------------|
| Ít nhất {n} ký tự | `min_length` | đạt / chưa đạt, tính khi gõ |
| Có chữ hoa, chữ thường, chữ số, ký tự đặc biệt | từng `require_*` | đạt / chưa đạt |
| Đúng mẫu do quản trị viên đặt | mỗi phần tử của `patterns` | đạt / chưa đạt; regex không dựng được ở trình duyệt → "kiểm khi lưu" |
| Không trùng {n} mật khẩu gần nhất | `history_count` | luôn "kiểm khi lưu" |
| Mật khẩu hết hạn sau {n} ngày | `expiry_days` | thông tin, không có trạng thái |
| Chỉ tự đổi lại được sau {n} ngày | `min_age_days` | thông tin, không có trạng thái |

- Ô mật khẩu rỗng: mọi dòng ở trạng thái chưa đạt, không màu lỗi.
- Hàm kiểm `utils/password-rules.ts` cùng luật với API ([api.md](./api.md): đếm code point, `\p{Lu}`, `\p{Ll}`,
  `\p{Nd}`, `[^\p{L}\p{N}\s]`). Máy chủ là bên quyết định; lệch thì lỗi của máy chủ hiện sau khi lưu.

**Nơi hiện**

| Nơi | Cách | Luật đọc lúc |
|-----|------|--------------|
| Trang user (của mình, hoặc user khác mà người xem sửa được) | trong `InputHash.vue`, dưới ô, khi `collection === 'directus_users'`, `field === 'password'`, `primaryKey` là user có sẵn | lần focus đầu tiên của ô |
| `/change-password` | giữa hai `BoInput` | khi trang mở |
| Tạo user, đặt lại qua liên kết, nhận lời mời | không có checklist (Assumptions của spec) | |

`usePasswordRules(userId)` (`composables/use-password-rules.ts`): `apiFetch` thô; khác 200 → null.

## Lỗi theo luật từ máy chủ

| Nơi | Hiện |
|-----|------|
| Trang user, tạo user (BoForm) | đủ danh sách trong notice đầu form, chuỗi `password_rule_*`, và ô Password có `aria-invalid` với lỗi đầu tiên dưới ô (owner 2026-12-02: lỗi của máy chủ không có `collection`, như lỗi regex của Settings ở Directus app, nên `UserItemRoute` gán `directus_users` cho lỗi `password_*` bằng `withPasswordRuleCollection` trước khi đưa vào BoForm; API giữ nguyên, lỗi regex của DR vẫn chỉ ở notice) |
| `/change-password`, đặt lại qua liên kết, nhận lời mời | `BoNotice danger` với danh sách mỗi luật một dòng; không có lỗi theo luật thì như hiện nay |

Lỗi regex của Settings (`type: regex`) hiện như hiện nay; từ D-219.1 chỉ còn đến từ API Directus (Backoffice không kiểm regex đó).

## Hết hạn

- `stores/user.ts`: `passwordExpired` (boolean) đọc cùng `passwordChangeRequired` từ `GET
  /backoffice/users/me/password`; mọi câu trả lời khác 200 → cả hai `false`.
- Guard không đổi: `change_required` đã gồm hết hạn.
- `/change-password`: đoạn mô tả là `change_password_expired_description` khi `passwordExpired`, ngược lại chuỗi của
  034. Sau 204 đặt cả hai ref về `false`.

## Chuỗi (overlay en-US / vi-VN)

Duyệt 2026-12-02 cùng Q-52. Ba chuỗi thêm sau lượt duyệt đó, theo cùng mẫu câu: `password_min_age_days`,
`password_rule_min_age`, `sync_duplicate_name`. Mười một chuỗi `*_note` ở cuối bảng là ghi chú dưới các ô của form (chủ dự
án 2026-12-24); chuỗi thứ mười hai, `password_lockout_note`, ở bảng của 038.

| Key | en-US | vi-VN |
|-----|-------|-------|
| `settings_password_policies` | Password Policies | Password policy |
| `password_policy` | Password Policy | Password policy |
| `default_password_policy` | Default Password Policy | Password policy mặc định |
| `create_password_policy` | Create Password Policy | Tạo password policy |
| `no_password_policies` | No password policies yet | Chưa có password policy nào |
| `password_policy_delete_confirm` | Delete this password policy? | Xóa password policy này? |
| `password_policy_in_use` | It is assigned to: | Đang được gán ở: |
| `password_policy_not_in_use` | It is not assigned anywhere. | Chưa được gán ở đâu. |
| `password_policy_system_default` | System default | Mặc định của hệ thống |
| `password_min_length`, `password_require_uppercase`, `password_require_lowercase`, `password_require_number`, `password_require_special`, `password_expiry_days`, `password_history_count`, `password_regex` | Min Length, Require Uppercase, Require Lowercase, Require Number, Require Special, Expiry Days, Password History Count, Regex | Độ dài tối thiểu, Bắt buộc chữ hoa, Bắt buộc chữ thường, Bắt buộc chữ số, Bắt buộc ký tự đặc biệt, Số ngày hết hạn, Số mật khẩu cũ không dùng lại, Regex |
| `password_rules` | Password requirements | Yêu cầu mật khẩu |
| `password_rule_min_length` | At least {valid} characters | Ít nhất {valid} ký tự |
| `password_rule_uppercase` | An uppercase letter | Có chữ hoa |
| `password_rule_lowercase` | A lowercase letter | Có chữ thường |
| `password_rule_number` | A number | Có chữ số |
| `password_rule_special` | A special character | Có ký tự đặc biệt |
| `password_rule_regex` | Matches the pattern set by the administrator | Đúng mẫu do quản trị viên đặt |
| `password_rule_history` | Not one of your last {valid} passwords | Không trùng {valid} mật khẩu gần nhất |
| `password_rule_expiry` | Expires after {valid} days | Hết hạn sau {valid} ngày |
| `password_min_age_days` | Min Age Days | Số ngày tối thiểu giữa hai lần đổi |
| `password_rule_min_age` | You can change your password again {valid} days after the last change | Chỉ tự đổi lại được sau {valid} ngày kể từ lần đổi gần nhất |
| `password_rule_met`, `password_rule_unmet`, `password_rule_on_save` | Met, Not met yet, Checked when you save | Đạt, Chưa đạt, Kiểm khi lưu |
| `change_password_expired_description` | Your password has expired. Set a new one to continue. | Mật khẩu của bạn đã hết hạn. Hãy đặt mật khẩu mới để tiếp tục. |
| `sync_kind_password_policy` | Password policy | Password policy |
| `sync_duplicate_name` | A password policy with this name already exists here | Ở đây đã có password policy trùng tên |
| `password_policy_name_note` | The name you pick in Default Password Policy and in access policies; it must be unique. When several policies apply to a user, the strictest value of each rule counts. | Tên để chọn ở ô Password policy mặc định và trong chính sách truy cập; không được trùng. Khi nhiều policy cùng áp cho một người dùng, luật chặt nhất của từng mục được dùng. |
| `password_min_length_note` | The fewest characters a password may have, 1 to 128. Empty or 0 turns this rule off. | Số ký tự ít nhất của mật khẩu, từ 1 đến 128. Để trống hoặc 0 là tắt luật này. |
| `password_require_uppercase_note` | At least one uppercase letter; accented letters count too. | Có ít nhất một chữ hoa, tính cả chữ có dấu. |
| `password_require_lowercase_note` | At least one lowercase letter; accented letters count too. | Có ít nhất một chữ thường, tính cả chữ có dấu. |
| `password_require_number_note` | At least one digit, such as 7. | Có ít nhất một chữ số, ví dụ 7. |
| `password_require_special_note` | At least one character that is not a letter, a number or a space, such as ! or #. | Có ít nhất một ký tự không phải chữ, số hay khoảng trắng, ví dụ ! hoặc #. |
| `password_expiry_days_note` | Days after the last change, 1 to 3650, when the app asks the user for a new password; API calls are not blocked. Empty or 0 turns this rule off. | Số ngày kể từ lần đổi gần nhất, từ 1 đến 3650, sau đó ứng dụng yêu cầu người dùng đặt mật khẩu mới; lời gọi API không bị chặn. Để trống hoặc 0 là tắt luật này. |
| `password_min_age_days_note` | Days users wait before they change their own password again, 1 to 365 and less than Expiry Days; a reset link or a required change does not wait. Empty or 0 turns this rule off. | Số ngày người dùng phải chờ trước khi tự đổi mật khẩu lần nữa, từ 1 đến 365 và nhỏ hơn Số ngày hết hạn; đặt lại qua liên kết hoặc bị bắt đổi thì không phải chờ. Để trống hoặc 0 là tắt luật này. |
| `password_history_count_note` | How many of the latest passwords cannot be used again, 1 to 10, the current one included. Empty or 0 turns this rule off. | Số mật khẩu gần nhất không được dùng lại, từ 1 đến 10, tính cả mật khẩu hiện tại. Để trống hoặc 0 là tắt luật này. |
| `password_regex_note` | A JavaScript regular expression without flags that the password must match; the slashes around it are optional. A match anywhere is enough unless you use ^ and $; empty turns this rule off. | Biểu thức chính quy JavaScript, không có cờ, mà mật khẩu phải khớp; có hay không có dấu / ở hai đầu đều được. Khớp ở bất kỳ đoạn nào là đạt, trừ khi dùng ^ và $; để trống là tắt luật này. |
| `password_lockout_attempts_note` | Failed logins in a row, 1 to 100, counted within the lockout duration. A wrong password, a wrong one-time code and a failed passkey all count. | Số lần đăng nhập sai liên tiếp, từ 1 đến 100, đếm trong khoảng Số phút khóa tạm. Sai mật khẩu, sai mã OTP và passkey không hợp lệ đều tính. |

## Theo design-system

- Đã đọc (plan và analyze 2026-12-02): `README.md` và `qa/handoff-checklist.md` toàn bộ; `component-specs.md` dòng 10–325
  (Conventions, Focus-visible, Shared form classes, Tiers và mọi recipe Tier 1) và các recipe Tier 3: Table simple,
  ValueNull, Field label row, ValidationErrors notice, Q-2, Q-8, Q-19, Q-25, Q-26, Q-47, Q-48, Q-49, Q-51, Acceptance
  criteria; `layout-patterns.md` §5, §6, yêu cầu a11y của §7, §8 (Form grid, Form card), §12. **Chưa đọc**: recipe Tier 3
  của component mà 035 không dùng (radio, picker, editor, map, layout Content, Files, Flows, Insights, Extensions, Docs);
  `layout-patterns.md` §1–§4 (khung app), Drawer của §8, §9–§11, §13–§15; bảng contrast của `migration-guide.md` (đọc ở
  T052 trước khi viết component).
- Không màu, token hay cặp màu mới: checklist dùng lớp "Hint" và "Success message" của Shared form classes; trạng thái
  không chỉ bằng màu (icon khác hình + chữ `sr-only`).
- Trạng thái phải có: mặc định, focus-visible, disabled, invalid, loading, empty; chế độ sáng và tối.
- Nhãn và lỗi nối với ô (`for`, `aria-describedby`, `aria-invalid`); ô mật khẩu trỏ `aria-describedby` tới checklist.
  Checklist không là live region (tránh đọc lại mỗi phím); trạng thái từng dòng nằm trong chữ `sr-only`.
- Hộp thoại xóa: giữ focus, Esc đóng, focus về nút mở.
- Câu hỏi mở: không còn. Q-52 và bảng chuỗi duyệt 2026-12-02 cùng plan; icon mục menu `password` xác nhận 2026-12-02
  khi checklist. Hai chuỗi của Min Age Days thêm sau lượt duyệt đó, theo cùng mẫu câu.
