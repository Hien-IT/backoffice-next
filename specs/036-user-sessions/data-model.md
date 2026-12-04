# Data Model: Quản lý phiên đăng nhập (036)

Không bảng mới. Hai cột `bo_*` mới trên `directus_sessions`, hai dòng mới trong `directus_fields`. Không Redis key mới.

## `directus_sessions` (có sẵn, dùng chung với Directus)

| Cột | Kiểu | Nguồn | 036 dùng thế nào |
|---|---|---|---|
| `token` | string(64), khóa chính | Directus | Bí mật. Không bao giờ trả ra. Mã của phiên = sha256(token) hex, tính lúc đọc (R3) |
| `user` | uuid, rỗng với phiên share | Directus | Lọc theo chủ phiên |
| `expires` | timestamp | Directus | Chỉ lấy dòng `>= now`; trả ra |
| `ip` | string | Directus | Trả ra |
| `user_agent` | text | Directus | Trả ra; web rút tên trình duyệt và hệ điều hành |
| `origin` | string | Directus | Trả ra |
| `share` | uuid, rỗng với phiên user | Directus | Chỉ lấy dòng rỗng |
| `next_token` | string(64), rỗng | Directus | Dòng có giá trị là dòng cũ trong grace period: không hiện, mã của nó không thu hồi được (403), bị xóa cùng cả chuỗi của phiên (R4) |
| `bo_passkey` | boolean, rỗng | 029 | Trả ra thành `passkey` |
| **`bo_date_created`** | timestamp, rỗng | **036, migration `20261205A`** | Thời điểm đăng nhập. Ghi lúc đăng nhập, chép sang dòng mới khi gia hạn kiểu cookie |
| **`bo_last_used`** | timestamp, rỗng | **036, migration `20261205A`** | Lần đăng nhập hoặc gia hạn gần nhất tại Backoffice |

Luật ghi hai cột mới (FR-036–FR-038):

| Sự kiện | `bo_date_created` | `bo_last_used` |
|---|---|---|
| Đăng nhập ở Backoffice (mật khẩu, OTP, passkey, LDAP, SSO) | now | now |
| Gia hạn kiểu refresh token ở Backoffice (cùng dòng, token đổi) | giữ nguyên | now |
| Gia hạn kiểu cookie ở Backoffice (dòng mới) | chép từ dòng cũ | now |
| Phiên share | rỗng | rỗng |
| Directus đăng nhập, hoặc gia hạn kiểu cookie | rỗng | rỗng |
| Directus gia hạn kiểu refresh token một dòng của Backoffice | giữ nguyên | không đổi (cũ) |
| Dòng có từ trước migration | rỗng | rỗng |

Không khóa ngoại mới, không index mới (danh sách lọc theo `user`; mỗi user có ít dòng). Không `down`.

## `directus_fields` (có sẵn): hai dòng mới

| `collection` | `field` | `interface` | `special` | `readonly` | `hidden` | `width` | `translations` |
|---|---|---|---|---|---|---|---|
| `directus_sessions` | `bo_date_created` | `datetime` | rỗng | true | true | `half` | en-US "Signed In", vi-VN "Đăng nhập lúc" (cùng nhãn cột của card) |
| `directus_sessions` | `bo_last_used` | `datetime` | rỗng | true | true | `half` | en-US "Last Used", vi-VN "Dùng lần cuối" |

Migration chạy lại được: chỉ thêm cột và dòng khi chưa có; xóa dòng field trùng nếu hai tiến trình cùng chèn (khuôn
`20261101A`).

## Session (đối tượng trả ra, không lưu)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `id` | string, 64 ký tự hex | sha256 của token; đổi sau mỗi lần gia hạn; chỉ dòng không có `next_token` mới có mã thu hồi được |
| `ip` | string hoặc null | |
| `user_agent` | string hoặc null | |
| `origin` | string hoặc null | |
| `expires` | chuỗi ISO | |
| `date_created` | chuỗi ISO hoặc null | từ `bo_date_created` |
| `last_used` | chuỗi ISO hoặc null | từ `bo_last_used` |
| `passkey` | boolean | từ `bo_passkey` (`1`/`0` trên MySQL, SQLite) |
| `current` | boolean | đúng với nhiều nhất một phần tử; luôn sai khi người gọi không gắn phiên hoặc khi admin đọc phiên của user khác |

Thứ tự: phần tử `current` trước, rồi `expires` giảm dần.

## Vòng đời

```text
đăng nhập ──▶ dòng A (bo_date_created = t0, bo_last_used = t0)
gia hạn kiểu cookie ──▶ A.next_token = B, A.expires = now + grace
                        dòng B (bo_date_created = t0, bo_last_used = t1)     danh sách: chỉ B
gia hạn tiếp bằng B ──▶ B.next_token = C, dòng C               danh sách: chỉ C (chuỗi A → B → C)
thu hồi C ──▶ xóa C, B, A (dòng nào còn lại vẫn dùng được tới hết grace)
thu hồi bằng mã của B ──▶ 403 (mã cũ, FR-015), không xóa gì
hết hạn ──▶ dòng bị dọn ở lần đăng nhập hoặc gia hạn kế tiếp (có sẵn)
```

## Không đổi

`directus_users`, `directus_activity` (thu hồi không ghi, clarify câu 2), `backoffice_*`, cache câu trả lời dùng chung
(hai `GET` không vào cache), Environment Sync 032 (phiên không phải cấu hình; hai dòng field có ở mọi môi trường nhờ
migration).
