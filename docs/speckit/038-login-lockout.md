# 038: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 3 của danh sách), bước 1, 2, 3 (specify, clarify hai phiên 10 câu, plan) chạy 2026-12-05; chủ dự án duyệt D-222..D-222.3 và 14 điểm của plan cùng ngày (bộ đếm tính từ lần sai đầu); bước 4 (checklist security, api-compat) chạy cùng ngày, thêm D-222.4; bước 5 (tasks, hai lượt) cùng ngày; bước 6 (analyze) cùng ngày, chủ dự án "Sửa hết": tasks.md 48 task, test thời gian 50 lần / 50 ms; bước 7 (implement) lượt 1 (API, T001–T036) 2026-12-05; lượt 2 (web, T037–T048) 2026-12-06, SC-004 đo bằng tay (chuột 7,2 s, bàn phím 10,2 s); xong 2026-12-06 (8d21aef4, a4692f17; CI 47544822489, 47562549346; benchmark-auth 47554781197 đạt). Mục
này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng cuối mục là đề xuất. Thư
mục: `specs/038-login-lockout/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (sửa
luồng login của `authentication.service.ts`) chạy `/speckit.implement` ở effort xhigh. Không sửa constitution: hai cột
mới trên `backoffice_password_policies` và một cột `bo_*` trên `directus_users` (kèm dòng `directus_fields`) đi qua
migration riêng (Nguyên tắc II từ 3.2.0). Khác biệt API ghi theo Nguyên tắc X từ D-222. Không dependency mới, không
biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 chỉ có `auth_login_attempts` (Settings): đủ số lần sai thì user chuyển `status = suspended` cho tới
  khi admin mở lại. Luật đó giữ nguyên ở cả hai app; bộ đếm của nó dùng chung qua Redis.
- Khóa tạm thời chỉ Backoffice biết: trong lúc bị khóa, đăng nhập ở domain Directus trên cùng DB vẫn chạy (ghi ở
  D-222.1). Directus thấy thêm một cột `bo_*` trên `directus_users` và dòng `directus_fields` của nó (ẩn, chỉ đọc).
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 038, D-222)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/services/authentication.service.ts` (`login` trước `consumeLoginAttempt`, chỗ
`provider.login` thất bại, `finishLogin` khi thành công), `passkey.service.ts` (cùng luật). Code của 035 mở rộng:
`auth/password-policy/rules.ts` (hai luật mới, cách gộp "nghiêm nhất"), form Settings > Password Policies. Code mới:
migration, `auth/password-policy/lockout.ts`, route mở khóa, thông báo và nút mở khóa ở trang user. Không chạm: auth
drivers, token, phiên đang có, permissions engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/038-login-lockout và đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Feature 038: khóa tài khoản tạm thời sau nhiều lần đăng nhập sai. Bối cảnh: Directus 11.17.4 chỉ có setting auth_login_attempts: đủ số lần sai thì user bị suspended vĩnh viễn, admin phải mở tay; không có khóa tự mở sau một thời gian. Backoffice đã có password policy có tên (035) gán mặc định cho hệ thống và cho từng access policy. Đây là tính năng chỉ của Backoffice, mở rộng 035. Mục tiêu: 1. Password policy có thêm hai luật: số lần đăng nhập sai liên tiếp trước khi khóa và số phút khóa; để trống là không khóa. 2. Luật hiệu lực của một user tính như 035: nghiêm nhất trong các access policy của user (số lần nhỏ nhất, số phút lớn nhất), mặc định hệ thống chỉ dùng khi không policy nào có. 3. User local (provider default) sai mật khẩu đủ số lần thì bị khóa trong số phút đó: mọi lần đăng nhập trong lúc khóa bị từ chối, kể cả đúng mật khẩu và kể cả bằng passkey (029); hết thời gian thì tự đăng nhập lại được, không cần ai mở. 4. Đăng nhập đúng trước khi đủ số lần thì bộ đếm về 0. 5. Câu trả lời khi bị khóa giống hệt khi sai mật khẩu (mã, nội dung, thời gian trả lời) để không lộ tài khoản có tồn tại hay đang bị khóa. 6. Admin thấy ở trang user rằng tài khoản đang bị khóa tới lúc nào và có nút mở khóa ngay. 7. Phiên đang đăng nhập của user không bị ảnh hưởng: khóa chỉ chặn đăng nhập mới. 8. auth_login_attempts của Directus giữ nguyên và chạy song song: đủ số lần của nó thì user vẫn bị suspended như cũ. 9. Luật mới đi theo password policy trong Environment Sync (032). 10. Khi API là Directus, hai luật mới và thông báo khóa không hiện. Dữ liệu: cột mới trên backoffice_password_policies và trạng thái khóa của user, qua migration riêng. API: không route mới ngoài route mở khóa dưới /backoffice/; các route đăng nhập giữ đường dẫn và dạng câu trả lời. Khác biệt với Directus ghi từ D-222, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-222 đăng nhập bị từ chối trong lúc khóa ở Backoffice dù đúng mật khẩu; D-222.1 Directus trên cùng DB không biết khóa này nên vẫn cho đăng nhập; D-222.2 route mở khóa, Directus 404. Parity: không có luật khóa thì login, sai mật khẩu, suspended theo auth_login_attempts giống Directus từng byte như hiện nay; có luật thì Backoffice từ chối, Directus cho qua. E2E: users-lockout.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; guide Users của docs (033, mục password policy) có đoạn mới ở hai ngôn ngữ. Ngoài phạm vi: khóa theo IP, CAPTCHA, email báo cho user hay admin, khóa user LDAP/SSO (provider tự lo), khóa tăng dần theo số lần bị khóa, áp dụng khóa ở Directus app, đổi hành vi của auth_login_attempts.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Hỏi nếu spec chưa rõ: câu trả lời khi bị khóa giống sai mật khẩu hay báo "tài khoản bị khóa tới ..." (đề xuất giống sai mật khẩu, như Directus làm với user suspended; người dùng thật hỏi admin); lần đăng nhập trong lúc khóa có kéo dài thời gian khóa không (đề xuất không) và có tính vào auth_login_attempts không (đề xuất không: kiểm khóa trước bộ đếm của DR, nếu không kẻ tấn công biến khóa tạm thành suspended vĩnh viễn nhanh hơn); bộ đếm lần sai có tự về 0 sau một khoảng thời gian không có lần sai nào không (đề xuất có: bằng số phút khóa); ai được mở khóa (đề xuất chỉ admin_access; hoặc ai sửa được user như cờ của 034); admin đặt mật khẩu mới cho user có xóa khóa không (đề xuất có); OTP sai có tính là lần sai không (đề xuất có: Directus cũng tính vào auth_login_attempts vì bộ đếm chỉ về 0 khi đăng nhập xong); khóa có ghi activity không (đề xuất không, chỉ một dòng log warn không chứa email); có áp dụng cho user LDAP không (đề xuất không: chỉ provider default như mọi luật của 035); trong lúc bị khóa, phiên đang có (036), static token và token có tên của 037 có còn gọi API được không (đề xuất có: khóa tạm chỉ chặn đăng nhập, không đổi status; suspended của Directus thì cả hai loại token đều 401). Ghi "Clarifications" vào spec; D-222.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-222+)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/authentication.service.ts (login: user không active hoặc sai provider → InvalidCredentialsError sau stall ở :137, consumeLoginAttempt ở :144 và :169 dùng createRateLimiter('RATE_LIMITER', { duration: 0 }) khóa theo user.id, đủ điểm thì update status suspended + activity rồi set bộ đếm về 0 ở :221, provider.login ở :147, finishLogin đặt bộ đếm về 0 khi thành công ở :373), apps/api/src/services/passkey.service.ts (:372 gọi consumeLoginAttempt), apps/api/src/rate-limiter.ts, apps/api/src/auth/password-policy/rules.ts, check.ts, status.ts (cách tính luật hiệu lực của 035), apps/api/src/database/backoffice-migrations/20261202A-create-password-policies.ts và 20261201A-add-password-change-required.ts (mẫu cột bo_* trên directus_users kèm directus_fields), apps/api/src/controllers/backoffice-password-policies.controller.ts, apps/api/src/sync/groups.ts (kind password_policy), tests/fixtures/password-rules/cases.json, web: modules/settings/routes/password-policies, modules/users/routes/UserItemRoute.vue, tests/parity/src/auth/login-attempts.test.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng (tên theo ngày viết): hai cột integer cho phép rỗng trên backoffice_password_policies (lockout_attempts, lockout_minutes; chỉ có hiệu lực khi cả hai có giá trị > 0) và cột timestamp cho phép rỗng bo_locked_until trên directus_users kèm dòng directus_fields (ẩn, chỉ đọc); hasColumn + try/catch cho race; thêm bo_locked_until vào danh sách bo_* của tests/parity bootstrap/cli.test.ts (bài học 034). 2. Bộ đếm lần sai: rate limiter riêng với keyPrefix của Backoffice trên cùng store với bộ đếm của DR (Redis khi có, bộ nhớ khi không; ở bộ nhớ mỗi replica đếm riêng, như DR), duration = số phút khóa để tự về 0; không ghi directus_users ở mỗi lần sai. So với phương án cột đếm trên directus_users, chọn cái ít code hơn và ghi lý do. 3. Thứ tự trong login: sau khi kiểm status và provider, đọc luật hiệu lực (chỉ provider default); nếu bo_locked_until > now thì stall rồi ném InvalidCredentialsError, không gọi consumeLoginAttempt, không gọi provider.login; provider.login thất bại thì tăng bộ đếm, đủ số lần thì đặt bo_locked_until = now + số phút và đặt bộ đếm về 0; finishLogin thành công thì đặt bộ đếm về 0 và xóa bo_locked_until. Passkey đi cùng luật. emitStatus('fail') giữ nguyên để flow auth.login vẫn chạy. 4. Thời gian trả lời: nhánh bị khóa dùng cùng stall(STALL_TIME) như nhánh sai mật khẩu; test đo hai nhánh không lệch quá ngưỡng. 5. Không có luật khóa (mặc định) thì không thêm câu query nào ngoài việc đọc luật hiệu lực; đo benchmark-auth, không tệ hơn Directus quá 10%; nếu việc đọc luật tốn hơn thì cache luật như 035 đã làm hoặc đọc chung với câu select user. 6. Route POST /backoffice/users/:pk/unlock (quyền theo clarify; xóa bo_locked_until và bộ đếm; res.locals.cache = false); đặt mật khẩu mới qua UsersService xóa khóa theo clarify. Trạng thái khóa cho trang user: trường bo_locked_until đọc qua /users/:id theo quyền của directus_users, không cần route đọc riêng. 7. Luật mới trong API của 035: backoffice-password-policies nhận và trả hai cột (Joi: số nguyên 1..100 lần, 1..1440 phút, phải đi cùng nhau), GET /backoffice/users/:pk/password-rules không đổi (luật khóa không phải luật của mật khẩu). 8. Environment Sync: hai cột mới đi theo kind password_policy (columnsOf đọc theo schema nên tự có; kiểm hash và diff bằng test); bo_locked_until không thuộc state. 9. Web: hai BoInput số trong form Password Policies (cùng nhóm, lỗi khi chỉ điền một), BoNotice warning "bị khóa tới ..." và nút Unlock ở trang user khi bo_locked_until > now, form login không đổi; ẩn khi API là Directus (probe của 035); đọc design-system trước, thiếu recipe thì ghi câu hỏi mở chứ không tự chọn. 10. Parity tests/parity/src/auth/lockout.test.ts (không luật: login-attempts.test.ts hiện có vẫn xanh nguyên văn; có luật: N lần sai rồi đúng mật khẩu → Backoffice 401 theo D-222, Directus 200 theo D-222.1; hết thời gian (rút ngắn bằng cách sửa bo_locked_until trong DB của host) → 200; mở khóa → 200; passkey bị chặn; auth_login_attempts vẫn suspended đúng số lần khi cả hai cùng bật; phiên đang có vẫn refresh được), dump profile bootstrap có ba cột. 11. E2E apps/web-e2e/src/users-lockout.spec.ts ở ba cấu hình; settings-password-policies thêm hai field. 12. Docs 033: guides/users.md mục password policy (vi và en), route unlock trong API supplement kèm en.json. 13. Theo clarify 2026-12-05 (hai phiên, spec mục Clarifications; chỗ nào của khối này khác spec thì spec đúng): password policy mặc định của hệ thống luôn tham gia gộp luật khóa (FR-004; tám luật mật khẩu của 035 giữ cách tính cũ, nên rules.ts cần đọc dòng mặc định riêng cho luật khóa); chỉ admin_access mở khóa và thấy thông báo; đặt mật khẩu mới qua UsersService xóa khóa và bộ đếm; sai OTP và passkey thất bại tính, thiếu OTP không tính và không reset; đổi hoặc gỡ luật không đổi khóa đang có; không activity; Joi 1..100 lần, 1..1440 phút; token không bị chặn. Kết quả: research.md, data-model.md, contracts, quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. security: câu trả lời và thời gian trả lời khi bị khóa giống sai mật khẩu, không lộ user tồn tại; không khóa được tài khoản không tồn tại; lần thử trong lúc khóa không kéo dài khóa và không đẩy user tới suspended; passkey và OTP theo cùng luật; mở khóa chỉ đúng quyền; nhiều replica không cho quá số lần khi có Redis; log không chứa email hay mật khẩu. api-compat: không luật khóa thì mọi câu trả lời login giống Directus, auth_login_attempts không đổi, D-222.x ghi đủ trong bảng FR-101, Directus cùng DB login/refresh như cũ khi cột bo_locked_until có mặt, migration chạy lại được trên 7 vendor, dòng directus_fields hiện đúng ở cả hai app.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Chia hai lượt: lượt 1 API (migration ba cột + test chạy lại, luật hiệu lực trong rules.ts + ca mới trong cases.json, lockout.ts + unit test, ba chỗ trong login và passkey, route unlock, API password-policies nhận hai cột, sync, parity auth/lockout.test.ts, dump bootstrap và danh sách bo_*, benchmark-auth, bảng D-222); lượt 2 web (form Password Policies, thông báo và nút Unlock ở trang user, strings, E2E ba cấu hình, a11y, docs vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Lượt 1: API (migration, luật khóa trong password policy, bộ đếm và bo_locked_until trong login và passkey, route unlock, sync, parity, bảng D-222). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 038, D-222)`. Route mới phải có mục trong apps/web/src/docs/api/supplement cùng commit. Chạy lint, unit API, parity auth (login, login-attempts, passkey, lockout) và profile bootstrap trước khi commit; chạy benchmark-auth sau khi CI xanh; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/038-login-lockout khi chạy script .specify. Lượt 2: Web (hai field ở form Password Policies, thông báo khóa và nút Unlock ở trang user, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs guides vi và en; cập nhật spec 003/029/035 ghi chú "(038: ...)"; đóng spec (Status, D-222.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                               | Đề xuất                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| Làm không                             | Chưa chọn                                                                             |
| Luật nằm ở đâu                        | Hai cột mới của password policy (035), gộp theo "nghiêm nhất"                         |
| Áp dụng cho ai                        | User local (provider default), cả mật khẩu lẫn passkey                                |
| Câu trả lời khi bị khóa               | Giống sai mật khẩu, không báo đang bị khóa                                            |
| Lần thử trong lúc khóa                | Không kéo dài khóa, không tính vào `auth_login_attempts`                              |
| Bộ đếm tự về 0                        | Sau số phút khóa tính từ lần sai đầu của chuỗi (chốt 2026-12-05 sau plan)             |
| Nơi giữ trạng thái                    | Bộ đếm ở rate limiter (Redis hoặc bộ nhớ); thời điểm hết khóa ở cột `bo_locked_until` |
| Ai mở khóa                            | Chỉ `admin_access`                                                                    |
| Đặt mật khẩu mới                      | Xóa khóa                                                                              |
| Activity khi khóa                     | Không ghi, chỉ log warn                                                               |
| Phiên đang có                         | Không bị ảnh hưởng                                                                    |
| Đăng nhập ở Directus trong lúc khóa   | Vẫn chạy, ghi ở D-222.1                                                               |

Ghi chú đưa vào spec và plan 038 (đọc code ngày 2026-12-05, chưa chạy thử):

- `consumeLoginAttempt` (`authentication.service.ts:169`): đọc `auth_login_attempts` từ settings; có giá trị thì
  `loginAttemptsLimiter.consume(user.id)`; hết điểm thì update `status = 'suspended'`, ghi activity rồi đặt bộ đếm về 0
  (`:221`). Bộ đếm tạo bằng `createRateLimiter('RATE_LIMITER', { duration: 0 })` (`:38`), tức không tự hết hạn.
- Bộ đếm về 0 khi đăng nhập xong (`finishLogin`, `:373`). [Inference] OTP sai xảy ra sau `consumeLoginAttempt` và
  trước chỗ đặt về 0, nên cũng để lại một điểm; kiểm ở plan.
- User không `active` nhận `InvalidCredentialsError` sau `stall` (`:137`–`:141`): mẫu cho câu trả lời khi bị khóa.
- Passkey gọi cùng hàm (`passkey.service.ts:372`).
- Token có tên của 037 (`get-accountability-for-token.ts`, sau nhánh static token) chỉ nhận user `status = active` và
  token chưa hết hạn: user suspended thì 401, cột khóa tạm của 038 thì nhánh này không đọc. Phiên đang có (036) cũng
  không bị kết thúc khi khóa. Nếu clarify chọn chặn cả token thì sửa nhánh này và nhánh static token, ghi D-222.x.
- Cột của `backoffice_password_policies` hiện có: `min_length`, `require_uppercase`, `require_lowercase`,
  `require_number`, `require_special`, `expiry_days`, `min_age_days`, `history_count`, `regex` (migration `20261202A`).
- [Unverified] Cách `rules.ts` gộp luật và có cache luật hiệu lực hay không: chưa đọc lại ở lần soạn này, plan đọc.
- [Unverified] Environment Sync có tự mang cột mới của `backoffice_password_policies` không (`columnsOf` trong
  `sync/state.ts` đọc cột theo schema): plan kiểm bằng test.
