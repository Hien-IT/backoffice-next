# Contract: API của 037 (chỉ Backoffice, D-221, D-221.1)

Mọi route dưới `/backoffice/` (D-189.6). Directus trả 404 `ROUTE_NOT_FOUND` cho cả bảy. Các endpoint khác không đổi về
dạng câu trả lời; khác biệt duy nhất ngoài `/backoffice/` là D-221.1 (token có tên được nhận làm access token).

## Chung

- Người gọi: bất kỳ token nào của một user (cookie phiên, access token JSON, static token, token có tên), như
  `/users/me/tfa/*`.
- Không user (public, phiên share): 401 `INVALID_CREDENTIALS`.
- Người gọi xác thực bằng token có tên: hai `GET` chạy; `POST`, `PATCH`, `DELETE` trả 403 `FORBIDDEN` (clarify câu 1;
  research R4).
- Route `:pk` khi người gọi không có `admin_access`, khi `:pk` sai dạng uuid hoặc không phải user có thật: 403
  `FORBIDDEN`.
- Route `:pk` khi `:pk` là chính người gọi: chạy như route `me` tương ứng.
- `:id` sai dạng uuid, không tồn tại hoặc thuộc user khác với user đích: 403 `FORBIDDEN` (cùng câu trả lời).
- Mọi câu trả lời đặt `res.locals.cache = false` (không vào cache câu trả lời dùng chung).
- Không dòng activity, không revisions, không sự kiện flow/extension. Mỗi lần tạo, đổi tên, xóa ghi một dòng log `info`
  nêu user gọi, user đích và id của token; không kèm giá trị token hay băm.
- Không câu trả lời nào có `token_hash`. `token` chỉ có trong câu trả lời của `POST`.

## Token

```json
{
  "id": "0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21",
  "name": "Sao lưu hằng đêm",
  "hint": "x9Qa",
  "expires": "2027-03-05T16:59:59.000Z",
  "date_created": "2026-12-05T08:00:00.000Z",
  "last_used": null
}
```

`expires` rỗng = không hết hạn. `last_used` rỗng = chưa dùng. `hint` là 4 ký tự cuối của giá trị.

## `GET /backoffice/users/me/tokens`

Mọi token của người gọi, kể cả token đã hết hạn. Cũng là cách web nhận biết API là Backoffice.

- 200 `{ "data": Token[] }`, `date_created` giảm dần.

## `POST /backoffice/users/me/tokens`

Body: `{ "name": string, "expires": string | null }`.

- `name`: bắt buộc, `trim`, 1–255 ký tự.
- `expires`: bắt buộc; `null` hoặc thời điểm ISO 8601 ở tương lai.
- 200 `{ "data": Token & { "token": "bo_…" } }`, header `Cache-Control: no-store`. `token` dài 46 ký tự.
- 400 `INVALID_PAYLOAD`: body sai; hoặc user đã có 20 token (`reason`: `A user can have at most 20 API tokens`).
- 403: người gọi dùng token có tên.

## `PATCH /backoffice/users/me/tokens/:id`

Body: `{ "name": string }` (luật như trên). Chỉ đổi tên.

- 200 `{ "data": Token }`.
- 400 `INVALID_PAYLOAD`: body sai. 403: `:id` lạ hoặc người gọi dùng token có tên.

## `DELETE /backoffice/users/me/tokens/:id`

- 204. Token bị từ chối từ request kế tiếp.
- 403: `:id` lạ hoặc người gọi dùng token có tên.

## `GET /backoffice/users/:pk/tokens` (chỉ `admin_access`)

- 200 `{ "data": Token[] }` của user `:pk`.

## `POST /backoffice/users/:pk/tokens` (chỉ `admin_access`)

Như `POST` của `me`; token thuộc user `:pk` và chạy với quyền của user đó. Giá trị trả cho admin một lần.

## `DELETE /backoffice/users/:pk/tokens/:id` (chỉ `admin_access`)

Như `DELETE` của `me`, trên token của user `:pk`.

Không có `PATCH` cho `:pk` khác người gọi (admin không đổi tên token của user khác; FR-019).

## Token có tên làm access token (D-221.1)

Gửi như static token: header `Authorization: Bearer bo_…` hoặc query `access_token=bo_…`, trên mọi endpoint (REST,
GraphQL, TUS, assets). Gửi cả hai cách: 400 như hiện nay.

| Trường hợp | Backoffice | Directus cùng DB |
|------------|------------|------------------|
| Token còn hạn, user `active` | Chạy với user, role, cây role, `admin`, `app` của chủ token | 401 `INVALID_CREDENTIALS` |
| Hết hạn, đã xóa, user không `active`, user không còn | 401 `INVALID_CREDENTIALS`, cùng nội dung với token không tồn tại | 401 |
| Static token của Directus, JWT | Như trước 037 | Như trước |

Thứ tự tra: JWT, rồi `directus_users.token`, rồi (chỉ khi token bắt đầu bằng `bo_`) `backoffice_tokens`.

## Mẫu OpenAPI cho docs supplement (`apps/web/src/docs/api/supplement/backoffice.yaml`)

Bảy operation, schema `BackofficeApiToken` (sáu thuộc tính trên) và `BackofficeApiTokenCreated` (thêm `token`);
`x-access`: `authenticated` cho `me`, `admin` cho `:pk`; chuỗi tiếng Anh trong `supplement/en.json`; chạy
`sync-docs-api.mjs` trong cùng commit với controller.
