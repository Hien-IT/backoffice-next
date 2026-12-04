# Contract: Kiểm thử của 036

## Unit API (Vitest, `apps/api`)

`database/backoffice-migrations/20261205A-add-session-dates.test.ts`:

- Thêm hai cột khi chưa có; chạy lại không lỗi, không dòng field trùng.
- Hai tiến trình chạy cùng lúc (lỗi "cột đã có" ở tiến trình sau) không làm migration hỏng.
- Hai dòng `directus_fields` đúng `interface`, `readonly`, `hidden`, `translations`.
- Các test có danh sách version (`validate-migrations.test.ts` và các test migration khác) thêm `20261205A`.

`services/authentication.service.test.ts` (thêm ca, không sửa ca cũ):

- Đăng nhập: insert có `bo_date_created` và `bo_last_used` cùng một thời điểm.
- Gia hạn kiểu refresh token: update có `bo_last_used`, không có `bo_date_created`.
- Gia hạn kiểu cookie: dòng mới có `bo_date_created` của dòng cũ và `bo_last_used` mới; dòng cũ có
  `bo_date_created` rỗng thì dòng mới cũng rỗng.
- Phiên passkey vẫn giữ `bo_passkey` (ca 029 xanh nguyên).

`auth/sessions/sessions.test.ts` (module thuần):

- Mã = sha256 hex của token; hai token khác nhau cho hai mã khác nhau.
- Danh sách bỏ dòng hết hạn, dòng share, dòng có `next_token`.
- `current`: dòng cuối của chuỗi `next_token` bắt đầu từ `session` (chuỗi một, hai và ba dòng); không `session` →
  không dòng nào.
- Thu hồi chỉ khớp mã của dòng không có `next_token`; xóa dòng đó và mọi dòng tới được nó qua `next_token` (chuỗi hai
  và ba dòng); không đụng dòng của user khác, dòng share.
- Mã lạ, mã của một dòng cũ còn trong grace period → 403, không xóa gì; mã của phiên đang dùng → 400.
- "Mọi phiên khác" giữ cả chuỗi của phiên đang dùng, khi `session` là dòng cuối lẫn khi là dòng cũ; không `session` →
  xóa hết.
- Chuẩn hóa thời điểm: `Date`, số mili giây, chuỗi số, chuỗi ngày, `null`.
- `passkey` đúng với `true`, `1`, `0`, `null`.

`controllers/backoffice-sessions.controller.test.ts` (supertest):

- Không user → 401; phiên share → 401; không admin ở `:pk` → 403; admin ở `:pk` của chính mình chạy luật `me`.
- `GET` đặt `res.locals.cache = false`; body không có `token`, `next_token`.
- Admin đọc user không tồn tại → 403.
- Không lời gọi nào tới `ActivityService` hay `emitter`.

## Unit và browser web (Vitest, `apps/web`)

- `utils/user-agent.test.ts`: bảng ca (Chrome/Edge/Opera/Firefox/Safari × Windows/macOS/Linux/Android/iOS, chuỗi rỗng,
  curl, chuỗi lạ).
- `composables/use-sessions.test.ts`: đường dẫn `me` và `:pk`; 404 → `available` false, không lỗi; lỗi khác → `error`;
  `revoke` nhận 403 → tải lại.
- `modules/users/components/UserSessions.browser.test.ts`: hiện đủ cột; chip "Thiết bị này" và "Passkey"; giá trị rỗng
  ghi "Không rõ"; dòng đang dùng không có nút; hộp thoại xác nhận và hủy; nút đầu card tắt khi không có phiên khác;
  trang user khác: nhãn nút "mọi phiên", không chip "Thiết bị này"; không admin ở trang user khác: không request; bàn
  phím tới được mọi nút, focus về đúng chỗ; axe sáng và tối.
- `modules/users/routes/UserItemRoute.test.ts`: card đứng sau card Passkeys; không có ở trang tạo user.
- `test-utils/fetch.ts`: `KNOWN_REQUESTS` thêm sáu request.

## Parity (`tests/parity/src/auth/sessions.test.ts`, trong bộ rút gọn của `suite.ts`)

Ca từng app (D-220, D-220.1 loại `doc`):

1. Directus trả 404 cho cả sáu route.
2. Backoffice: user đăng nhập hai lần (chế độ `session` và `json`) → danh sách hai dòng, đúng một `current`, body
   không có token của dòng nào. Đọc danh sách bằng phiên này rồi ngay sau đó bằng phiên kia (môi trường parity bật
   `CACHE_ENABLED`): mỗi bên thấy `current` ở đúng dòng của mình (FR-022, US4 kịch bản 8).
3. `date_created` có giá trị sau đăng nhập ở Backoffice; sau `POST /auth/refresh` (cả hai chế độ) `date_created`
   không đổi và `last_used` không sớm hơn lần gia hạn; mã của phiên đổi.
4. Gia hạn liền nhau ở chế độ `session` trong grace period: (a) hai lần cùng cookie cũ (hai dòng), (b) gia hạn rồi gia
   hạn tiếp bằng cookie mới (ba dòng A → B → C). Danh sách vẫn một dòng cho phiên đó; thu hồi nó xóa mọi dòng của
   chuỗi (đếm trong DB của host) và cookie A, B, C đều nhận 401; thu hồi bằng mã đọc trước lần gia hạn → 403, phiên
   còn nguyên. Gọi "mọi phiên khác" bằng cookie mới ngay sau một lần gia hạn: cookie cũ của chính phiên đó vẫn dùng
   được tới hết grace period.
5. Phiên đăng nhập ở Directus hiện trong danh sách của Backoffice với `date_created` và `last_used` rỗng, và thu hồi
   được. Phiên chế độ `json` của Backoffice được Directus gia hạn (`POST /auth/refresh`): `date_created` còn,
   `last_used` không đổi.
6. Phiên share không có trong danh sách của ai; "mọi phiên" không xóa nó.
7. User A gọi thu hồi bằng mã của phiên thuộc user B → 403, giống mã ngẫu nhiên; phiên của B còn.
8. Thu hồi phiên đang dùng → 400.
9. Người gọi bằng static token: không `current`; "mọi phiên khác" xóa hết phiên của user, static token còn dùng được.
10. Không admin gọi route `:pk` → 403; admin đọc, thu hồi một, thu hồi mọi phiên của user khác; phiên của admin còn.
11. Sau mọi lần thu hồi: số dòng `directus_activity` của user không tăng.

Ca cả hai app (`parity()`, phải giống nhau):

12. Sau khi Backoffice thu hồi một phiên chế độ `session`: cookie phiên đó nhận 401 ở cả hai app.
13. Sau khi Backoffice thu hồi một phiên chế độ `json`: `POST /auth/refresh` với refresh token đó nhận 401 ở cả hai
    app; access token đã phát còn dùng được tới hết hạn ở cả hai app.
14. Với hai cột có mặt: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` của hai app cho cùng câu trả lời
    như trước (các suite `auth/login`, `auth/refresh`, `auth/logout` có sẵn xanh nguyên).

Đọc và chờ thay đổi của bảng phiên bằng DB của host, không qua API có cache.

Profile `bootstrap`: dump có hai cột và hai dòng field; `bootstrap/cli.test.ts` thêm `bo_date_created`,
`bo_last_used`; `bootstrap/cross.test.ts` và `deploy/backoffice-migrations.test.ts` thêm `20261205A`. Các suite
`schema/overview`, `/fields`, GraphQL introspection/SDL, OAS có sẵn phải xanh nguyên.

## E2E (`apps/web-e2e/src/users-sessions.spec.ts`)

`helpers/allowed-paths.ts` thêm sáu request.

- `proxy-api`:
  1. Một user đăng nhập ở hai browser context; context một mở trang của mình: hai dòng, một chip "Thiết bị này", dòng
     đó không có nút.
  2. Thu hồi dòng kia, xác nhận: còn một dòng; context hai điều hướng thì về trang đăng nhập.
  3. Đăng nhập lại ở context hai, context một bấm "Đăng xuất mọi phiên khác": context hai lại về trang đăng nhập,
     context một vẫn dùng được.
  4. Admin mở trang của user đó: thấy phiên, bấm "Đăng xuất mọi phiên"; user bị đưa về đăng nhập; admin vẫn dùng được.
  5. User thường có quyền đọc và sửa `directus_users` (policy tạo trong `beforeAll`) mở trang của user khác: trang mở
     được, không có card, không request tới route `:pk`.
  6. Chỉ bàn phím: mở và xác nhận hộp thoại; axe ở card và hộp thoại, sáng và tối.
- `proxy-directus`: card không hiện; lượt `GET` nhận 404; không lỗi trên trang.
- `cors`: viết sau khi đọc `helpers/config.ts` (research R9).

## Kiểm tay (quickstart)

SC-001, SC-009 (thời gian thao tác), và "dùng lần cuối" sau khi tải lại trang.
