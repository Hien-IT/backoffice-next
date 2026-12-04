# Contract: Web của 036 (D-220.1)

## Vị trí và điều kiện hiện

- `UserSessions.vue` đặt ngay sau `<UserPasskeys>` trong `modules/users/routes/UserItemRoute.vue`, ngoài card form
  (layout-patterns §8), chỉ với user có sẵn (`isNew === false`).
- Hiện khi: lượt `GET` đầu trả 200 **và** (trang của chính mình **hoặc** người xem là admin). Mọi provider.
- Lượt `GET` trả 404 (API là Directus): card ẩn, không thông báo. Lỗi khác: card hiện với trạng thái lỗi.
- Người không phải admin ở trang của user khác: không gửi request, không hiện card.

## `composables/use-sessions.ts`

```ts
interface Session {
	id: string;
	ip: string | null;
	user_agent: string | null;
	origin: string | null;
	expires: string;
	date_created: string | null;
	last_used: string | null;
	passkey: boolean;
	current: boolean;
}

useSessions(userId, isCurrentUser): {
	sessions: Ref<Session[]>;
	loading: Ref<boolean>;
	error: Ref<unknown>;
	available: Ref<boolean>;      // false tới khi GET đầu trả 200; false khi 404
	load(): Promise<void>;
	revoke(id: string): Promise<void>;        // 403 → load() lại rồi ném lỗi "phiên không còn"
	revokeOthers(): Promise<void>;            // trang mình: mọi phiên khác; trang user khác: mọi phiên
}
```

Đường dẫn: `/backoffice/users/me/sessions` khi `isCurrentUser`, ngược lại `/backoffice/users/<id>/sessions`.

## `utils/user-agent.ts`

`describeUserAgent(ua: string | null): { browser: string | null; os: string | null }`. Trình duyệt: Edge, Opera,
Chrome, Firefox, Safari (theo thứ tự kiểm đó, vì chuỗi của Edge và Opera chứa "Chrome", của Chrome chứa "Safari"). Hệ
điều hành: iOS, Android, Windows, macOS, Linux (iOS và Android trước, vì chuỗi của chúng chứa "Mac OS X" hoặc
"Linux"). Không nhận ra: `null`. Không dependency. Có bảng ca test.

## Recipe Q-54 (design owner duyệt 2026-12-05; lượt web chép vào `component-specs.md`; Nguyên tắc XII)

Dùng lại nguyên: Card và BoTable của Q-47 (Passkeys), hộp thoại xác nhận Q-19 (Hủy rồi nút danger, D-76), `BoChip` cỡ
`sm`, ngày tương đối với ngày đầy đủ ở `title` (như Q-47). Không component mới, không cặp màu mới.

Hai điểm mới so với Q-47, cần duyệt:

1. **Ô "Thiết bị" hai dòng** thay cho sáu cột riêng, để bảng vừa cột form 47.375rem:
   - Dòng 1 (`text-sm text-gray-800 dark:text-white/90`): "<trình duyệt> · <hệ điều hành>" hoặc "Không rõ"; `title` là
     chuỗi user agent đầy đủ; sau đó các `BoChip`: "Thiết bị này" (phiên đang dùng), "Passkey".
   - Dòng 2 (`text-theme-xs text-gray-500 dark:text-gray-400`): IP, rồi origin nếu có, cách nhau bằng " · ".
   - Các cột còn lại: "Đăng nhập lúc", "Dùng lần cuối", "Hết hạn" (mỗi cột 150 px); giá trị rỗng ghi "Không rõ".
   - `item-append`: nút ghost vuông icon `logout`, tên truy cập "Đăng xuất phiên: <thiết bị>"; không có ở dòng "Thiết
     bị này".
2. **Nút ở đầu card**: BoButton `sm` `secondary` icon `logout`: "Đăng xuất mọi phiên khác" ở trang của mình (tắt khi
   không có phiên nào khác), "Đăng xuất mọi phiên" ở trang của user khác (tắt khi danh sách rỗng).

Đầu card: BoIcon `devices`, `h3` "Phiên đăng nhập", mô tả một dòng. `data-testid="user-sessions"`. Trạng thái: đang tải
(BoTable `loading`), rỗng (slot `empty` với icon và một dòng chữ; chỉ gặp ở trang user khác), lỗi (BoNotice danger
trong thân card với nút thử lại).

Danh sách dài (spec Edge Cases, sửa khi `/speckit.analyze` 2026-12-05): hiện mọi phiên, không phân trang, không giới
hạn số dòng, thứ tự như API; BoTable cuộn ngang trong khung của nó, trang không cuộn ngang từ 768 px
(`qa/handoff-checklist.md`, Layout). Không thêm hình mới: đúng cách các bảng có sẵn đang làm.

Hộp thoại:

- Thu hồi một phiên: tiêu đề "Đăng xuất phiên này?", thân nêu thiết bị và IP; trang user khác thêm một dòng nói user đó
  sẽ phải đăng nhập lại trên thiết bị này.
- Mọi phiên khác / mọi phiên: tiêu đề tương ứng, thân nêu số phiên sẽ bị đăng xuất.
- Lỗi trong hộp thoại: BoNotice danger; "phiên không còn" đóng hộp thoại, tải lại danh sách và hiện notice thông tin.
- Focus trở về nút đã mở hộp thoại (D-197); khi dòng đã biến mất thì về nút ở đầu card.

A11y: bảng có `caption` sr-only; chip là chữ, không chỉ màu; mọi nút có tên; axe không có vi phạm serious ở sáng và tối.

## Chuỗi mới (overlay `lang/overlay/en-US.ts`, `vi-VN.ts`)

| Key | en-US | vi-VN |
|---|---|---|
| `sessions` | Sessions | Phiên đăng nhập |
| `sessions_description` | Devices currently signed in to this account. | Các thiết bị đang đăng nhập tài khoản này. |
| `session_device` | Device | Thiết bị |
| `session_signed_in` | Signed In | Đăng nhập lúc |
| `session_last_used` | Last Used | Dùng lần cuối |
| `session_expires` | Expires | Hết hạn |
| `session_this_device` | This device | Thiết bị này |
| `session_passkey` | Passkey | Passkey |
| `session_unknown` | Unknown | Không rõ |
| `session_revoke` | Sign out session | Đăng xuất phiên |
| `session_revoke_title` | Sign out this session? | Đăng xuất phiên này? |
| `session_revoke_admin_text` | This user will have to sign in again on that device. | User này sẽ phải đăng nhập lại trên thiết bị đó. |
| `sessions_revoke_others` | Sign out all other sessions | Đăng xuất mọi phiên khác |
| `sessions_revoke_others_text` | {count} other session(s) will be signed out. | {count} phiên khác sẽ bị đăng xuất. |
| `sessions_revoke_all` | Sign out all sessions | Đăng xuất mọi phiên |
| `sessions_revoke_all_text` | {count} session(s) of this user will be signed out. | {count} phiên của user này sẽ bị đăng xuất. |
| `session_gone` | That session no longer exists. | Phiên đó không còn nữa. |
| `sessions_none` | No active sessions | Không có phiên nào |

Lượt web kiểm trùng key với file dịch gốc trước khi thêm; key trùng nghĩa thì dùng key có sẵn.

Kết quả ở lượt 2 (2026-12-05): `session_unknown` không thêm, dùng key có sẵn `unknown` (en-US "Unknown", vi-VN "Không
xác định"); thêm `sessions_retry` (en-US "Try again", vi-VN "Thử lại") cho nút thử lại của trạng thái lỗi, vì bản dịch
gốc không có key chung nào cho nút này. Focus khi dòng đã biến mất hoặc nút đầu card bị tắt: prop mới `fallbackFocus`
của `BoDialog` (về nút đầu card, nút tắt thì về tiêu đề card).

## Docs 033

- `docs/content/guides/users.md` và `content/en/guides/users.md`: mục "Phiên đăng nhập" / "Sessions" (xem, thu hồi,
  admin, các giới hạn: "dùng lần cuối" theo lần gia hạn, phiên của ứng dụng khác hiện "Không rõ", token API không bị
  ảnh hưởng). Không chữ Directus.
- `docs/api/supplement/backoffice.yaml`: sáu operation, schema `BackofficeSessions`, `x-access` (`authenticated` cho
  `me`, `admin` cho `:pk`); `supplement/en.json`; chạy `sync-docs-api.mjs`.
