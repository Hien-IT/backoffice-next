# Contract: Tests (034)

## Unit API (`apps/api`, Vitest)

| File | Ca |
|------|-----|
| `database/backoffice-migrations/20261201A-add-password-change-required.test.ts` | thêm cột và dòng field; chạy lại không đổi gì; cột có sẵn (schema apply tạo) được giữ; hai dòng field trùng còn một; `version`/`name` |
| `database/backoffice-migrations/*.test.ts` có danh sách version | thêm `20261201A` |
| `controllers/backoffice-users-password.controller.test.ts` | GET: 401 không user, 401 share, `false` mặc định, `false` khi null, `true` khi cờ bật + local, `false` khi cờ bật + LDAP, `res.locals.cache === false`. POST: 401, 400 thiếu password, 403 cờ tắt, 403 không local, 400 trùng mật khẩu hiện tại, 400 policy (`FAILED_VALIDATION`), 204 → hash đổi, cờ `false`, phiên đang dùng còn, phiên khác mất, activity `update` do user, revision không có mật khẩu rõ; user không có quyền update `directus_users` vẫn 204; cờ đọc ra là `1`/`0` (vendor lưu số) xử lý như `true`/`false`; user chưa có mật khẩu (hash null) đổi được; chuỗi rỗng 400; token JSON (không phiên) → mọi phiên bị xóa |

Test có sẵn của `users.service`, `authentication.service` không đổi và phải xanh nguyên.

## Unit web (`apps/web`, Vitest `unit` + `browser`)

| File | Ca |
|------|-----|
| `stores/user.test.ts` | hydrate đặt cờ từ 200; 404, 401, lỗi mạng → `false`; dehydrate về `false` |
| `router/guard.test.ts` | bốn dòng của bảng guard ([web.md](./web.md)); cờ bật + TFA bắt buộc → `/change-password` trước; phiên share không chuyển |
| `routes/ChangePasswordRoute.test.ts` | không khớp → lỗi, không request; 204 → rời trang theo `redirect`/`last_page`; 400 → notice; 403 → hydrate lại và rời trang |
| `routes/ChangePasswordRoute.browser.test.ts` | axe không vi phạm serious ở chế độ sáng và tối; thứ tự Tab; nhãn và lỗi gắn với ô; `aria-invalid`, `required`, `role="alert"`, `aria-busy` |
| `modules/users/routes/UserItemRoute.test.ts` | field `bo_password_change_required` đứng ngay sau `password` |
| overlay test có sẵn | key mới có ở cả en-US và vi-VN |

## Parity (`tests/parity/src/auth/temporary-password.test.ts`)

Trong `FULL_FILES` và `REDUCED_FILES` (MySQL, SQLite trả cờ `1`/`0`); chạy trên Postgres, MySQL, SQLite của CI; vendor khác
không đo ở 034 (nightly chạy tay).

| # | Cách | Kiểm |
|---|------|------|
| 1 | `appRequest` từng app | Directus: GET và POST `/backoffice/users/me/password` → 404 |
| 2 | `parity()` | admin `PATCH /users/:pk` `{ password, bo_password_change_required: true }` giống nhau |
| 3 | `parity()` | `GET /users/:pk?fields=bo_password_change_required`, `GET /fields/directus_users/bo_password_change_required` giống nhau |
| 4 | `parity()` | user có cờ bật: `GET /users/me`, `GET /items/<collection test>` giống nhau, 200 (API không chặn) |
| 5 | `appRequest` Backoffice | GET `true` → POST mật khẩu trùng 400 → POST đúng 204 → GET `false`; token đang dùng còn gọi được; đăng nhập mật khẩu cũ 401 ở cả hai app |
| 6 | `appRequest` Directus | sau bước 5 Directus đọc cờ `false` (cùng DB) |
| 7 | `appRequest` Backoffice | user LDAP giả (provider khác `default`) có cờ bật: GET `false`, POST 403 |
| 8 | `parity()` | sau khi admin đặt mật khẩu cho user: static token của user còn gọi được, cookie phiên cũ bị từ chối, ở cả hai app |
| 9 | suite có sẵn | GraphQL introspection/SDL, OAS, `schema snapshot`, profile `sync` (032) xanh nguyên với cột và dòng field mới |
| 10 | `parity()` | user quyền tối thiểu `PATCH /users/me` và `PATCH /users/<user khác>` kèm cờ → 403 ở hai app, cờ không đổi (FR-005) |
| 11 | `parity()` | user có quyền sửa `password` của chính mình `PATCH /users/me` `{ password }` → cờ vẫn bật ở hai app (FR-026) |
| 12 | `parity()` | chỉ bật cờ: phiên của user còn dùng được; activity `update` của lần admin đặt có ở hai app; `meta` của field khác null |

`accepted-differences.ts`: D-217, D-217.2, D-217.3 loại `doc`. Profile `bootstrap`: dump bỏ cột `bo_*` có sẵn; dòng
`directus_fields` mới xử lý như dòng của 022/029; danh sách migration trong `deploy/backoffice-migrations.test.ts` thêm
`20261201A`.

## E2E (`apps/web-e2e/src/users-temporary-password.spec.ts`)

User test tạo trong spec, xóa ở `afterAll`; không đụng mật khẩu admin dùng chung.

| Cấu hình | Ca |
|----------|-----|
| `proxy-api` | admin gõ mật khẩu + bật toggle + Save (toggle đứng sau Password); user đăng nhập → `/change-password`; mở `/content` → về lại; không khớp → lỗi; trùng mật khẩu → notice; đổi đúng → vào app; đăng xuất → mật khẩu cũ sai, mật khẩu mới vào thẳng; axe trên trang đổi; đăng xuất từ trang đổi |
| `proxy-directus` | bật cờ qua API; user đăng nhập → vào app, không tới `/change-password`; yêu cầu đọc trạng thái nhận 404 không làm đỏ test |
| `cors` | luồng chính của `proxy-api` |

Kèm: `helpers/allowed-paths.ts` hai request mới; spec perf đếm request lúc tải app thêm request probe.

## Docs (033)

- `content.test.ts` (liên kết, anchor) xanh với mục mới ở hai ngôn ngữ; `check-brand` không thấy chữ "Directus".
- `sync-docs-api.mjs --missing` không báo thiếu bản tiếng Anh; số operation tăng 2.

## Không có

- Không benchmark mới (tính năng không nằm trong scenario; thêm một GET nhẹ mỗi lần tải app).
- Không ca deploy 3 replica riêng: không state trong process, không kho dùng chung mới.
