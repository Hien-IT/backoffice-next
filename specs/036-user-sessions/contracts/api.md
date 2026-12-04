# Contract: API của 036 (chỉ Backoffice, D-220)

Mọi route dưới `/backoffice/` (D-189.6). Directus trả 404 `ROUTE_NOT_FOUND` cho cả sáu. Các endpoint khác không đổi.

## Chung

- Người gọi: bất kỳ token nào của một user (cookie phiên, access token JSON, static token), như `/users/me/tfa/*`.
- Không user (public, phiên share): 401 `INVALID_CREDENTIALS`.
- Route `:pk` khi người gọi không có `admin_access`: 403 `FORBIDDEN`.
- Route `:pk` khi `:pk` là chính người gọi: chạy theo luật của route `me` tương ứng (FR-020).
- Hai `GET` không vào cache câu trả lời dùng chung (`res.locals.cache = false`).
- Không dòng activity, không sự kiện flow/extension, không gọi nhà cung cấp đăng nhập.
- Không câu trả lời hay dòng log nào chứa `token` hoặc `next_token`.

## Session

```json
{
  "id": "9f2c…(64 ký tự hex)",
  "ip": "203.0.113.7",
  "user_agent": "Mozilla/5.0 …",
  "origin": "https://backoffice.example.com",
  "expires": "2026-12-06T08:00:00.000Z",
  "date_created": "2026-12-05T08:00:00.000Z",
  "last_used": "2026-12-05T09:30:00.000Z",
  "passkey": false,
  "current": true
}
```

`date_created` và `last_used` là `null` với phiên do Directus tạo, phiên Directus gia hạn kiểu cookie và phiên có từ
trước migration. `id` đổi sau mỗi lần phiên được gia hạn.

## `GET /backoffice/users/me/sessions`

Phiên còn hạn của người gọi (`share` rỗng, `next_token` rỗng). Cũng là cách web nhận biết API là Backoffice.

- 200 `{ "data": Session[] }`: phần tử `current` (nếu có) đứng đầu, rồi `expires` giảm dần.
- `current` là `true` với đúng dòng của phiên đang dùng (dòng cuối của chuỗi `next_token` bắt đầu từ phiên của người
  gọi); mọi phần tử `false` khi người gọi không gắn phiên.

## `DELETE /backoffice/users/me/sessions/:id`

- 204: xóa dòng có mã `:id` và mọi dòng cũ của cùng phiên còn trong grace period (mọi dòng tới được nó qua
  `next_token`, sau một hay nhiều lần gia hạn liền nhau).
- 400 `INVALID_PAYLOAD` khi `:id` là phiên đang dùng (dùng `POST /auth/logout`).
- 403 `FORBIDDEN` khi không dòng nào trong danh sách của người gọi có mã đó (mã lạ, mã của một dòng cũ sau gia hạn kể
  cả khi dòng đó còn trong grace period, mã của user khác, phiên đã hết hạn): cùng một câu trả lời, không xóa gì.

## `DELETE /backoffice/users/me/sessions`

- 204: xóa mọi phiên của người gọi trừ phiên đang dùng (mọi dòng của phiên đang dùng được giữ: dòng cuối của chuỗi và
  các dòng cũ trỏ tới nó, dù người gọi dùng cookie mới hay cookie cũ).
- Người gọi không gắn phiên: xóa mọi phiên của user đó (clarify câu 4).
- Không xóa phiên share.

## `GET /backoffice/users/:pk/sessions` (admin)

- 200 `{ "data": Session[] }`; mọi phần tử `current: false`.
- 403 `FORBIDDEN` khi user `:pk` không tồn tại.

## `DELETE /backoffice/users/:pk/sessions/:id` (admin)

- 204 (xóa cả chuỗi như route `me`); 403 khi không dòng nào trong danh sách của user `:pk` có mã đó.

## `DELETE /backoffice/users/:pk/sessions` (admin)

- 204: xóa mọi phiên của user `:pk` (`share` rỗng). Phiên của admin không đổi.

## Hệ quả với các endpoint có sẵn (không đổi code ngoài ba chỗ ghi cột)

- Cookie phiên của một phiên đã bị xóa: 401 ở request kế tiếp (`verifySessionJWT`), ở cả hai app.
- Refresh token của một phiên đã bị xóa: `POST /auth/refresh` 401 ở cả hai app.
- Access token JSON đã phát: còn dùng được tới hết `ACCESS_TOKEN_TTL` (giới hạn đã chấp nhận).
- Static token: không đổi.
- `POST /auth/login`, `POST /auth/refresh`, passkey login của Backoffice ghi thêm `bo_date_created`, `bo_last_used`;
  câu trả lời và cookie không đổi.

## Giới hạn đã biết

- Một lần gia hạn chạy đúng lúc thu hồi có thể thêm dòng mới sau câu `DELETE`; phiên đó còn sống tới lần thu hồi sau
  (research R4, đã chấp nhận).
