# Contract: web của 038

Đã đọc 2026-12-05: `design-system/docs/component-specs.md` (Alert `:201`, Q-53, Q-54), `docs/layout-patterns.md` §8
(form grid, note và lỗi của field), `qa/handoff-checklist.md`. [Unverified: chưa đọc lại `design-system/README.md` ở lần
này; lượt web đọc trước khi code.] Không component mới, không cặp màu mới, không dependency mới.

## Nhận biết API (FR-027)

- Dùng `usePasswordPolicies().available` (`composables/use-password-policies.ts`): `true` chỉ khi API là Backoffice và
  người xem có `admin_access`. Không request nhận biết mới. Directus (404) hoặc không phải admin (403) → hai ô luật và
  thông báo khóa không hiện, không báo lỗi.

## Form password policy (`PasswordPolicyItemRoute.vue`, sửa recipe Q-53)

- Thêm hai field số nguyên vào danh sách field của form, bằng hàm `number(...)` có sẵn (`:82–92`):
  `number('lockout_attempts', 'password_lockout_attempts', 100)`, `number('lockout_minutes', 'password_lockout_minutes', 1440)`.
- Vị trí (chủ dự án đổi 2026-12-05 sau khi xem màn hình; trước đó duyệt "trước Regex"): hàng cuối của form, sau Regex;
  Regex giữ chỗ cạnh Password History Count như ở 035. Hai ô nửa chiều rộng trên một hàng (`half-left`, `half-right`);
  lời giải thích `password_lockout_note` là `note` của ô thứ hai. Từ 2026-12-24 (chủ dự án: mọi ô của form có ghi chú,
  035 FR-039) ô thứ nhất cũng có `note`, `password_lockout_attempts_note`.
- Lỗi của API (`FAILED_VALIDATION`) hiện dưới ô và ở notice đầu form theo đường có sẵn của trang (`:145`). Không kiểm
  thêm ở client.
- Bảng danh sách password policy: không thêm cột (duyệt 2026-12-05).

## Trang user (`UserItemRoute.vue`): thông báo khóa, recipe Q-56 (duyệt 2026-12-05)

- Điều kiện hiện: `available` của mục trên, user không phải bản ghi mới, `item.bo_locked_until` > thời điểm tải trang.
  Trang đã đọc `fields: ['*', ...]` (`:86`) nên không request mới.
- Thành phần: `BoNotice type="warning"` (role `status` có sẵn của component), chữ `user_locked_until` với `{date}` định
  dạng bằng hàm ngày giờ đang dùng ở trang (ngôn ngữ và múi giờ của người xem), rồi
  `BoButton variant="secondary" size="sm" class="ms-3"` `unlock` bên trong notice, theo tiền lệ thông báo lỗi có nút
  của Q-54 (`UserSessions.vue:172`).
- Bấm nút: `POST /backoffice/users/:pk/unlock`; nút `loading` trong lúc chạy; 204 → bỏ `bo_locked_until` ở bản ghi đang
  giữ (notice biến mất, không tải lại trang), toast `user_unlocked` (D-172), focus về tiêu đề trang; lỗi → toast lỗi
  với `translateAPIError`, notice giữ nguyên.
- Không đồng hồ đếm: notice còn hiện sau khi hết khóa cho tới lần tải lại; bấm Unlock lúc đó vẫn 204.
- **Bốn câu hỏi của Q-56, design owner duyệt 2026-12-05 theo phương án đề xuất**:
  1. Vị trí: trên card form (đề xuất) hay sau ba card Passkeys / Sessions / API Tokens?
  2. Loại notice: `warning` (đề xuất) hay `info`?
  3. Bấm Unlock chạy ngay (đề xuất: việc không phá hủy, làm lại được) hay hỏi lại bằng BoDialog? (Chủ dự án đổi
     2026-12-06 sau khi xem UI: hỏi lại bằng BoDialog, Cancel đứng trước; nút Activate của D-223 cũng vậy.)
  4. Nút nằm trong notice sau chữ (tiền lệ Q-54, đề xuất) hay ở cuối hàng bên phải?

## Không đổi

- Form đăng nhập, trang `/change-password`, danh sách user (không cột, không bộ lọc "đang khóa"), checklist luật mật
  khẩu (Q-52), Settings > Project.
- Field `bo_locked_until` có `hidden` nên BoForm không vẽ.

## Chuỗi overlay (en-US / vi-VN, duyệt 2026-12-05; chủ dự án đổi 2026-12-06: ghi rõ "khóa tạm", khác trạng thái Suspended)

| Key                         | en-US                                                                                   | vi-VN                                                                                   |
|-----------------------------|-----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| `password_lockout_attempts` | Temporary Lockout After Failed Logins | Số lần đăng nhập sai trước khi khóa tạm |
| `password_lockout_minutes` | Temporary Lockout Duration (Minutes) | Số phút khóa tạm |
| `password_lockout_note` | 1 to 1440 minutes. Leave both empty to set no temporary lockout in this policy. The temporary lockout of the default policy still applies. When the time is up the account opens again by itself, unlike Suspended. | Từ 1 đến 1440 phút. Để trống cả hai nếu policy này không đặt khóa tạm. Khóa tạm của policy mặc định vẫn áp dụng. Hết thời gian, tài khoản tự mở lại, khác trạng thái Tạm ngưng. |
| `password_lockout_attempts_note` (2026-12-24) | Xem bảng chuỗi của `specs/035-password-policies/contracts/web.md` | như bên |
| `user_locked_until` | This account is temporarily locked after failed logins until {date}. Unlike Suspended, this lock ends by itself. | Tài khoản này bị khóa tạm do đăng nhập sai nhiều lần, tới {date}. Khác trạng thái Tạm ngưng, khóa này tự hết. |
| `unlock`                    | Unlock                                                                                  | Mở khóa                                                                                 |
| `user_unlocked` | Temporary lock removed | Đã gỡ khóa tạm |
| `user_suspended_notice` (D-223) | This account is suspended: the user cannot sign in until it is activated. | Tài khoản này đang Tạm ngưng: người dùng không đăng nhập được cho tới khi được kích hoạt lại. |
| `user_activate` (D-223) | Activate | Kích hoạt |
| `user_activated` (D-223) | Account activated | Đã kích hoạt tài khoản |
| `user_unlock_confirm` (2026-12-06) | Unlock this account? | Mở khóa tạm tài khoản này? |
| `user_unlock_confirm_copy` (2026-12-06) | The user can sign in again right away. More failed logins lock the account again. | Người dùng đăng nhập lại được ngay. Đăng nhập sai tiếp thì tài khoản bị khóa tạm lại. |
| `user_activate_confirm` (D-223) | Activate this account? | Kích hoạt tài khoản này? |
| `user_activate_confirm_copy` (D-223) | The status changes from Suspended to Active and the user can sign in again. | Trạng thái đổi từ Tạm ngưng sang Kích hoạt và người dùng đăng nhập lại được. |

Key `unlock` chưa có ở overlay (grep 2026-12-05); kiểm trùng với chuỗi sinh từ Directus khi làm.

## Request mới của web

| # | Method | Path                              | Nơi gọi           |
|---|--------|-----------------------------------|-------------------|
| 259 | POST | `/backoffice/users/:pk/unlock`    | nút Unlock        |

Thêm vào `apps/web/src/test-utils/fetch.ts` và `apps/web-e2e/src/helpers/allowed-paths.ts` (id cuối hiện là 258).

## Docs trong app (033)

- `apps/web/src/docs/content/guides/users.md` và bản `en/`: mục password policy thêm đoạn khóa tạm (user bị khóa thấy
  thông báo sai mật khẩu; admin mở khóa ở trang user; khác gì với Auth Login Attempts; nên đặt số lần khóa nhỏ hơn Auth
  Login Attempts; luật khóa của policy mặc định áp dụng cho mọi user local). Không dùng chữ Directus (`check-brand`).
- `apps/web/src/docs/api/supplement/backoffice.yaml` + `en.json`: `/backoffice/users/{user}/unlock`, ai được gọi; hai
  field mới ở schema password policy; chạy `sync-docs-api.mjs` (số operation 210 → 211; test đếm số sửa theo).
- Ảnh chụp: không thêm (đề xuất); ảnh form password policy hiện có lệch hai ô → chụp lại bằng `docs:shots` nếu trang đó
  có ảnh (kiểm khi làm).
