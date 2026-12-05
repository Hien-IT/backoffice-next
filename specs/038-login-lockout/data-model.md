# Data model: 038 Khóa tài khoản tạm thời

Migration riêng `<version>-add-login-lockout.ts` (version ở research R1), chỉ `up`, chạy lại được, mọi vendor.

## `backoffice_password_policies` (có từ 035), thêm hai cột

| Cột                | Kiểu      | Rỗng | Ý nghĩa                                                         |
|--------------------|-----------|------|-----------------------------------------------------------------|
| `lockout_attempts` | `integer` | có   | Số lần đăng nhập sai liên tiếp trước khi khóa; 1..100           |
| `lockout_minutes`  | `integer` | có   | Số phút khóa, cũng là thời hạn của bộ đếm; 1..1440              |

- Luật chỉ có hiệu lực khi cả hai > 0. Rỗng hoặc 0 = không đặt luật (như tám luật của 035).
- Ghi: đúng một trong hai > 0 (sau khi gộp với dòng đang lưu) → `FAILED_VALIDATION` ở ô còn thiếu; ngoài khoảng →
  `FAILED_VALIDATION` ở ô đó.
- Không dòng `directus_fields`, không `special`. Directus thấy hai cột của một bảng nó không quản lý.

## `directus_users`, thêm một cột

| Cột               | Kiểu        | Rỗng | Ý nghĩa                                                       |
|-------------------|-------------|------|---------------------------------------------------------------|
| `bo_locked_until` | `timestamp` | có   | Thời điểm hết khóa; rỗng hoặc đã qua = không bị khóa          |

- Dòng `directus_fields` trong cùng migration: `special: cast-timestamp` (cờ DR tự gắn cho field timestamp trên
  SQLite; thiếu nó cột đọc ra kiểu `dateTime`, giờ địa phương không múi giờ: đo ở lượt 1), `interface: datetime`, `readonly: true`, `hidden: true`, `width: half`,
  nhãn en-US "Locked Until", vi-VN "Khóa tới".
- Đọc: qua `/users/:id` theo quyền của `directus_users`. Ghi: chỉ code của 038 (khóa, mở khóa, đặt mật khẩu mới, đăng
  nhập thành công); payload của `PATCH /users` có cột này bị từ chối (`POST /users` không chặn) (research R6, duyệt 2026-12-05).
- Không thuộc state của Environment Sync. Directus không đọc cột này (D-222.1).

## Bộ đếm lần sai (không ở DB)

- Limiter `bo-lockout` trên store của `RATE_LIMITER_STORE`; key = id user; giá trị = số lần sai của chuỗi hiện tại;
  thời hạn = `lockout_minutes` của luật hiệu lực lúc lần sai đầu của chuỗi được ghi (research R2).
- Riêng với key `rlflx:<id>` của `auth_login_attempts`.

## Luật khóa hiệu lực của một user (tính, không lưu)

- Chỉ user `provider = default`.
- Tập dòng = password policy của mọi access policy của user (trực tiếp và qua cây role) + password policy mặc định của
  hệ thống (luôn tham gia, FR-004).
- Chỉ dòng có luật đủ hai giá trị tham gia. `attempts` = nhỏ nhất, `minutes` = lớn nhất. Không dòng nào → không có luật.

## Chuyển trạng thái

| Từ            | Sự kiện                                                       | Tới           | Ghi                                      |
|---------------|---------------------------------------------------------------|---------------|------------------------------------------|
| Không khóa    | Lần sai (mật khẩu, OTP sai, passkey không xác minh được)      | Không khóa    | bộ đếm + 1                               |
| Không khóa    | Lần sai làm bộ đếm ≥ `attempts`                               | Đang khóa     | `bo_locked_until = now + minutes`, xóa bộ đếm, log `warn` |
| Không khóa    | Đăng nhập thành công                                          | Không khóa    | xóa bộ đếm; `bo_locked_until` cũ → rỗng  |
| Không khóa    | Hết thời hạn bộ đếm                                           | Không khóa    | bộ đếm tự mất                            |
| Đang khóa     | Lần đăng nhập bất kỳ                                          | Đang khóa     | không ghi gì                             |
| Đang khóa     | Tới `bo_locked_until`                                         | Không khóa    | không ghi gì (giá trị cũ nằm lại)        |
| Đang khóa     | Admin mở khóa, hoặc đặt mật khẩu mới qua `UsersService`       | Không khóa    | `bo_locked_until = null`, xóa bộ đếm     |
| Bất kỳ        | Đổi hoặc gỡ luật                                              | Giữ nguyên    | không ghi gì (FR-006)                    |

`status` của user, phiên, static token, API token có tên và bộ đếm `auth_login_attempts` không đổi ở mọi dòng.
