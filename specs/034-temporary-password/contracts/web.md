# Contract: Web (034)

Đọc trước: `design-system/README.md`, `docs/component-specs.md` (recipe trang cài TFA Q-19, Button, Input, Notice),
`docs/layout-patterns.md` (bố cục public), `qa/handoff-checklist.md`. Không component mới, không token mới.

## Request của app

| # | Khi nào | Request | Xử lý |
|---|---------|---------|-------|
| 1 | mỗi lần `userStore.hydrate()` | `GET /backoffice/users/me/password` (fetch thô, song song với `/users/me`) | 200 → `passwordChangeRequired = data.change_required`; mã khác hoặc lỗi mạng → `false`, không báo lỗi |
| 2 | gửi form đổi mật khẩu | `POST /backoffice/users/me/password` `{ password }` | 204 → rời trang; 400 → hiện lỗi; 403 → hydrate lại rồi rời trang |

Thêm hai request này vào `KNOWN_REQUESTS` (`apps/web/src/test-utils/fetch.ts`) và `helpers/allowed-paths.ts` của E2E.

## Store `stores/user.ts`

- `passwordChangeRequired: Ref<boolean>` (mặc định `false`), đặt trong `hydrate()`, về `false` trong `dehydrate()`.
- API là Directus: request 1 trả 404 → `false` → app không bao giờ chuyển trang (FR-011).

## Guard `router/guard.ts`

Trong khối đã đăng nhập và không phải share, trước nhánh `/tfa-setup`:

| Cờ | Đích | Kết quả |
|----|------|---------|
| bật | khác `/change-password` | `/change-password`, kèm `?redirect=<đích>` khi đích khác `last_page` |
| bật | `/change-password` | cho qua, không xét nhánh TFA |
| tắt | `/change-password` | `last_page` hoặc `/login` |
| tắt | khác | như hiện nay (nhánh TFA) |

Route `/logout` là public nên luôn tới được.

## Route

```ts
{ name: 'change-password', path: '/change-password', component: () => import('../routes/ChangePasswordRoute.vue'), meta: { track: false } }
```

## Trang `routes/ChangePasswordRoute.vue`

Bố cục `PublicView` như `TfaSetupRoute.vue`.

| Phần | Component | Ghi chú |
|------|-----------|---------|
| Tiêu đề | heading của `PublicView` | "Change Password" / "Đổi mật khẩu"; cũng là `<title>` qua `useHead` |
| Mô tả | đoạn văn | vì sao phải đổi |
| Mật khẩu mới | `BoInput type="password"` | `autocomplete="new-password"`, focus khi mở, có nhãn |
| Nhập lại | `BoInput type="password"` | `autocomplete="new-password"`; lỗi không khớp gắn với ô này (`aria-describedby`, trạng thái invalid) |
| Lỗi API | `BoNotice type="danger"` | `translateAPIError`, như `reset-password/ResetForm.vue` |
| Lưu | `BoButton type="submit"` | `loading` khi đang gửi; vô hiệu khi ô trống |
| Đăng xuất | liên kết tới `/logout` | chuỗi `sign_out` có sẵn |

Hành vi:

- Hai ô không khớp: báo lỗi ở ô nhập lại, không gửi request (FR-014).
- 204: `passwordChangeRequired = false`; mở `redirect` nếu `useSafeRedirect` nhận, không thì `last_page`, không thì trang
  mặc định như `TfaSetupRoute`. Lần điều hướng này đi qua guard nên user chưa cài TFA bắt buộc sẽ tới `/tfa-setup`
  (FR-010).
- 400 `FAILED_VALIDATION` / `INVALID_PAYLOAD`: hiện ở `BoNotice`, giữ nguyên hai ô, cờ vẫn bật.
- 403: cờ đã tắt ở nơi khác → `userStore.hydrate()` rồi điều hướng như 204.
- 401: xử lý chung của app (về `/login`).
- Bàn phím: Tab qua hai ô, nút, liên kết; Enter gửi form. Không vi phạm axe mức serious trở lên (FR-024).

## Form user `modules/users/routes/UserItemRoute.vue`

- Toggle là field `bo_password_change_required` (interface `boolean` có sẵn, nhãn và ghi chú từ dòng `directus_fields`).
- `fieldsFiltered` đưa cho `BoForm` một bản sao của field này với `system: true`, `group` và `sort` (+0.5) của
  `password`, vì `BoForm` tự sắp theo `sort` và tách field hệ thống (research, kết quả lượt 2 #1); Directus app hiện ở
  cuối form. Không đổi gì
  khác: lưu, quyền, trạng thái readonly theo `BoForm` như mọi field.

## Chuỗi (overlay `lang/overlay/en-US.ts`, `vi-VN.ts`)

| Key | en-US | vi-VN |
|-----|-------|-------|
| `change_password` | Change Password | Đổi mật khẩu |
| `change_password_description` | Your administrator asked you to set a new password before you continue. | Quản trị viên yêu cầu bạn đặt mật khẩu mới trước khi tiếp tục. |
| `new_password` | New Password | Mật khẩu mới |
| `confirm_new_password` | Confirm New Password | Nhập lại mật khẩu mới |
| `password_same_as_current` | The new password must be different from the current one. | Mật khẩu mới phải khác mật khẩu hiện tại. |
| `passwords_do_not_match` | Passwords do not match | Hai mật khẩu không khớp |
| `password_policy_not_met` | The password does not meet the password policy. | Mật khẩu không theo chính sách mật khẩu. |

Đã làm (T024): bảy key trên ở overlay; nút lưu dùng `save`, liên kết đăng xuất `sign_out`, dải chân trang `authenticated`
(key có sẵn). Không dùng `validationError.confirm_password`: overlay chỉ gộp nông và bản vi-VN không có key đó.

Key có sẵn trong `lang/translations/en-US.json` (dò ngày 2026-12-01): `confirm_password` cấp trên cùng là nhãn "Confirm
Password" (dùng lại được cho ô nhập lại nếu không cần chữ "mới"; khi đó bỏ `confirm_new_password`); lỗi "Passwords do not
match" là key `confirm_password` **lồng trong nhóm lỗi validation** (dòng 276), không phải key cấp trên cùng; `sign_out`,
`password` có sẵn. Tên key chốt ở task T024 sau khi dò trùng.

## Theo design-system (đọc khi analyze 2026-12-01)

- Bố cục: trang công khai của Backoffice là một card giữa trang trên nền toàn trang (`layout-patterns.md` §6);
  `PublicView` đã làm việc này, mọi chữ nằm trong card.
- Ô nhập (`component-specs.md` Conventions, Input): mỗi ô có `<label for>` nhìn thấy; hai ô đều bắt buộc (`required`
  trên input; không dấu `*` nhìn thấy, như form đăng nhập và đặt lại mật khẩu: `BoInput` không vẽ dấu này); ô lỗi có `aria-invalid="true"` và thông báo lỗi nối bằng `aria-describedby`; nút hiện mật khẩu
  của ô password theo recipe có sẵn của `BoInput`.
- Nút (Button): đang gửi = `disabled` + `aria-busy="true"` + spinner, giữ nhãn; `type="submit"`.
- Thông báo lỗi API (Alert): biến thể error, `role="alert"` vì lỗi do thao tác gây ra; trạng thái không truyền đạt chỉ
  bằng màu (có chữ và icon).
- Dùng state có sẵn của `BoInput`, `BoButton`, `BoNotice`; không chép class recipe vào trang; không hex, không màu ngoài
  theme; mọi class có `dark:` tương ứng qua component.
- Kiểm theo `qa/handoff-checklist.md`: chế độ sáng và tối, bàn phím, không cặp màu mới ngoài bảng contrast.
- Toggle trên form user: interface `boolean` có sẵn trong lưới `BoForm` (`layout-patterns.md` §8); `half` đứng sau
  `half-right` (Password) nên nằm cột trái của hàng kế tiếp, trước Avatar.

## Tài liệu trong app (033)

- `docs/content/guides/users.md` và `docs/content/en/guides/users.md`: mục "Mật khẩu tạm" / "Temporary password".
- `docs/api/supplement/backoffice.yaml` + `supplement/en.json`: hai operation mới; chạy lại `sync-docs-api.mjs`.
