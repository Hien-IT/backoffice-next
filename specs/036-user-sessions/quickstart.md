# Quickstart: kiểm 036 bằng tay

Cần: API Backoffice đã chạy migration `20261205A`, web trỏ vào API đó, một admin và một user thường.

## Chạy test

Lệnh theo quickstart của 034 và 035.

```bash
pnpm nx run api:test -- sessions 20261205A authentication.service
```

```bash
pnpm nx run web:test:unit -- use-sessions user-agent UserItemRoute
```

```bash
pnpm --dir apps/web exec vitest run --project browser --coverage.enabled=false UserSessions
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- auth/sessions
```

```bash
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 users-sessions
```

## Kịch bản tay

1. **Danh sách** (SC-001): đăng nhập user ở hai trình duyệt. Ở trình duyệt một mở Users → trang của mình. Card "Phiên
   đăng nhập" nằm sau card Passkeys, có hai dòng; dòng của trình duyệt đang dùng có nhãn "Thiết bị này" và không có
   nút.
2. **Thu hồi một phiên**: bấm nút đăng xuất ở dòng kia, xác nhận. Dòng biến mất. Ở trình duyệt hai bấm sang trang
   khác: về trang đăng nhập. Tổng thời gian từ lúc mở trang dưới 30 giây.
3. **Mọi phiên khác**: đăng nhập lại ở trình duyệt hai, ở trình duyệt một bấm "Đăng xuất mọi phiên khác". Trình duyệt
   một vẫn dùng được.
4. **Dùng lần cuối**: tải lại trang ở trình duyệt một, mở lại card: "Dùng lần cuối" là vừa xong, "Đăng nhập lúc" không
   đổi.
5. **Admin** (SC-009): admin mở trang của user, bấm "Đăng xuất mọi phiên". User bị đưa về đăng nhập ở mọi trình duyệt;
   admin vẫn đăng nhập. Activity của user không có dòng mới.
6. **Không phải admin**: user thường mở trang của user khác: không có card.
7. **Bàn phím**: lặp lại bước 2 chỉ bằng Tab, Enter, Esc; focus trở về nút hợp lý sau khi hộp thoại đóng.
8. **Chạy cạnh Directus**: đăng nhập cùng user ở app Directus (domain Directus). Ở Backoffice dòng đó hiện với "Đăng
   nhập lúc" và "Dùng lần cuối" là "Không rõ". Thu hồi nó: app Directus về trang đăng nhập ở request kế tiếp.
9. **API là Directus**: mở web trỏ vào API Directus: trang user không có card, không lỗi.
10. **Token API**: tạo static token cho user, thu hồi mọi phiên: static token vẫn gọi được `/users/me`.

## Gỡ tay (không có `down`)

Xóa hai cột `bo_date_created`, `bo_last_used` của `directus_sessions`, hai dòng `directus_fields` tương ứng và dòng
`20261205A` trong `backoffice_migrations`.
