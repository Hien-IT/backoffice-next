# Contract: test của 037

## Unit API (Vitest, `apps/api`)

- **Migration** (`<version>-create-backoffice-tokens.test.ts`, SQLite trong bộ nhớ như test của `20261101A`): tạo bảng
  với đúng cột, index `user`, unique `token_hash`; chạy lại không lỗi; bảng đã có thì không đổi. Các test có danh sách
  version (`backoffice-migrations/*.test.ts`, `validate-migrations.test.ts`) thêm version mới.
- **Module `auth/tokens/tokens.ts`**:
  - `create`: giá trị bắt đầu bằng `bo_`, dài 46; dòng lưu sha256 và 4 ký tự cuối, không lưu giá trị; 20 dòng thì ném
    `InvalidPayloadError`.
  - `list`: chỉ dòng của user, `date_created` giảm dần, không có `token_hash`.
  - `rename`, `remove`: id của user khác, id lạ, id sai dạng → `ForbiddenError`.
  - `findTokenUser`: token không có tiền tố → `undefined` và không câu query nào; còn hạn + user `active` → user và
    role (cũng vậy với user có `provider` khác `default`); hết hạn, user `suspended`, user không còn → `undefined`; `last_used` rỗng hoặc cũ hơn 60 giây → một câu
    UPDATE; mới hơn 60 giây → không câu UPDATE; UPDATE lỗi → vẫn trả user, có dòng `warn` không kèm token.
  - `isNamedToken`: tiền tố + có trong bảng → `true`; tiền tố nhưng không có trong bảng (static token trùng tiền tố) →
    `false`; không tiền tố → `false` không query.
- **`get-accountability-for-token.test.ts`**: static token hợp lệ → không gọi `findTokenUser` (đếm câu query như trước
  037); JWT → không gọi; token `bo_` hợp lệ → accountability có `user`, `role`, `roles`, `admin`, `app` như nhánh
  static; token `bo_` sai → `InvalidCredentialsError`.
- **Controller** (supertest như `backoffice-sessions.controller.test.ts`): bảy route; 401 không user; 403 `:pk` không
  admin, `:pk` lạ, `:id` lạ; 403 ở năm route ghi khi `req.token` là token có tên, 200 ở hai `GET`; 400 body sai (thiếu
  `name`, `name` rỗng, `expires` quá khứ, thiếu `expires`; `PATCH` có thêm `expires` hoặc `token`);
  `res.locals.cache` là `false`; POST có `Cache-Control:
  no-store`; câu trả lời `GET` và `PATCH` không có `token`, `token_hash`; mỗi lần tạo, đổi tên, xóa có một dòng log `info`
  không chứa giá trị token hay băm.
- **`users.service.test.ts`**: `deleteMany` xóa dòng `backoffice_tokens` của các user bị xóa.
- **`sync/groups`**: không group nào có `table: 'backoffice_tokens'`.
- **`libs/system-data` `collections/index.test.ts`**: `backoffice_tokens` là system collection ẩn.

## Unit và browser web (Vitest, `apps/web`)

- `use-tokens.test.ts`: đường dẫn `me` và `:pk`; 404 → `available` sai, không lỗi; lỗi khác → `error`; `create` trả
  token; 403 ở `rename`/`remove` → tải lại + `TokenGoneError`.
- `UserTokens.browser.test.ts`: danh sách (hint, "Chưa dùng", "Không hết hạn", chip "Đã hết hạn"); tạo với từng lựa
  chọn hạn dùng (kiểm `expires` gửi đi; ngày tự chọn quá khứ → lỗi, không gửi); hộp thoại giá trị: hiện một lần, nút
  chép gọi clipboard, đóng rồi giá trị không còn trong DOM; đổi tên; xóa; trang user khác: không có "Đổi tên", có dòng
  "chạy với quyền của"; nút tạo tắt ở 20 token; trạng thái đang tải, rỗng, lỗi; chỉ bàn phím; axe sáng và tối.
- `UserItemRoute.test.ts`: card đứng sau card Sessions; không hiện khi tạo user mới.
- `stores/collections.test.ts`, `CollectionsRoute.test.ts`: `backoffice_tokens` không có trong danh sách Data Model.

## Parity (`tests/parity/src/auth/api-tokens.test.ts`, trong bộ rút gọn của `suite.ts`)

Kiểm từng app (mã `doc`), như `auth/sessions.test.ts`.

1. Bảy route ở Directus: 404 (D-221).
2. Tạo token ở Backoffice bằng static token của admin: 200, có `token` 46 ký tự bắt đầu bằng `bo_`.
3. Token đó gọi `GET /users/me`: Backoffice 200 đúng user; Directus 401 `INVALID_CREDENTIALS` (D-221.1). Cùng kết quả
   với query `access_token`.
4. Token đó gọi GraphQL `users_me` ở `/graphql/system` và một query items ở `/graphql`: Backoffice 200; Directus 401.
5. Static token của một user: `GET /users/me` giống nhau ở hai app (`parity()`), trước và sau khi user đó có token có
   tên.
6. Token do một user thường tự tạo (policy không có quyền sửa `directus_users`; FR-008): `GET /items/<collection>` trả đúng các dòng policy của user cho phép (như static token của
   user đó).
7. Token hết hạn (tạo với `expires` vài giây sau rồi chờ, hoặc sửa `expires` trong DB), token đã xóa, token của user
   `suspended`: 401 ở Backoffice, cùng body với token không tồn tại; kích hoạt lại user → 200.
8. `GET` danh sách sau lần tạo: không có `token`, `token_hash`. Đọc bảng trong DB: không cột nào chứa giá trị;
   `token_hash` là sha256 hex của giá trị.
9. Sau tạo, đổi tên, xóa: số dòng `directus_activity` và `directus_revisions` không đổi.
10. Người gọi bằng token có tên: `GET` danh sách 200; `POST`, `PATCH`, `DELETE` 403. Người gọi bằng static token: cả
    bốn chạy.
11. User thường có policy đọc và sửa `directus_users`: route `:pk` của user khác 403. Admin: `GET`, `POST`, `DELETE`
    chạy; token admin tạo cho user khác gọi `/users/me` trả user kia.
12. `:id` của user khác và `:id` không tồn tại: cùng 403.
13. Tạo token thứ 21: 400.
14. Xóa user ở Backoffice: bảng không còn dòng của user đó; token của user đó 401.
15. `/items/backoffice_tokens`: 403 ở Backoffice; GraphQL system không có kiểu `backoffice_tokens`.
16. Cặp bật cache: `GET /items/<collection>` hai lần bằng token có tên → cùng câu trả lời với static token của user đó
    (research R7).
17. `last_used`: rỗng sau khi tạo; có giá trị sau một request; không đổi sau request thứ hai ngay sau đó.
18. User có `provider: 'ldap'` tự tạo token và gọi `/users/me` bằng token đó: 200 (FR-007).
19. Token có tên gửi ở cả header lẫn query `access_token`: cùng câu trả lời từ chối ở hai app (`parity()`, luật có
    sẵn).

Ngoài 19 ca (analyze 2026-12-05): ca xóa kiểm token còn lại và static token của user vẫn 200; #11 thêm admin tạo
token cho user `suspended` và chủ token đọc danh sách ngay sau khi admin tạo.

Chỗ khác:

- `tests/parity/src/sync/diff.test.ts`: một ca so sánh với token nguồn là token có tên của admin nguồn (FR-035).
- `tests/parity/src/bootstrap/cli.test.ts`, `cross.test.ts`, `deploy/backoffice-migrations.test.ts`: bảng và version
  mới; Directus trên DB của Backoffice khởi động như trước.
- `tests/parity/accepted-differences.ts`: D-221, D-221.1, D-221.2, D-221.3 loại `doc`.

## Benchmark

- `benchmark-items` (đã dùng static token) trước và sau lượt 1: không dòng nào tệ hơn Directus quá 10 % (FR-040).
- Một dòng chỉ Backoffice "GET /items (named token)" trong `tests/benchmark/src/items.ts`.

## E2E (`apps/web-e2e/src/users-tokens.spec.ts`)

- `proxy-api`: mở trang của mình; tạo token (tên, 30 ngày); thấy giá trị, bấm chép, bấm Xong; giá trị không còn trên
  trang, dòng mới có hint; gọi `GET /users/me` bằng token → 200; đổi tên; xóa; gọi lại → 401. Admin mở trang user khác:
  thấy card, tạo token, token gọi `/users/me` trả user kia, xóa. User thường có policy đọc/sửa `directus_users` mở
  trang user khác: không có card. axe sáng và tối.
- `proxy-directus`: card không hiện; chỉ một request nhận biết, nhận 404.
- `cors`: như `proxy-api`, bản rút gọn (tạo, thấy giá trị, xóa).
- `helpers/allowed-paths.ts`: bảy request mới (id 252–258).

## Kiểm tay (quickstart)

SC-001 (dưới 30 giây, chuột và bàn phím), xem card và bốn hộp thoại ở 768/1024/1280 px, sáng và tối.
