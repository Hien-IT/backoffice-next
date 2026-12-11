# 034: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: `/speckit.specify` chạy 2026-12-01 (4 user story, FR-001..FR-034, SC-001..SC-008, D-217..D-217.3 chờ duyệt,
checklist requirements đạt, không marker NEEDS CLARIFICATION); `/speckit.clarify` chạy 2026-12-01 (5 câu, chủ dự án
chọn cả năm đề xuất: ô Password + toggle, passkey cũng bị đưa sang trang đổi, không hỏi mật khẩu hiện tại, cờ theo quyền
`directus_users`, cờ giữ nguyên khi đổi mật khẩu bằng đường khác; thứ tự với cài TFA chưa hỏi, giữ mặc định);
`/speckit.plan` chạy 2026-12-01 (research R1–R10, data-model, contracts api/web/tests, quickstart; D-217.1 bỏ: app đọc
cờ qua `GET /backoffice/users/me/password`, cũng là probe; `POST` cùng đường dẫn gọi lại `UsersService.updateOne` với
accountability của người gọi nâng `admin: true`); chủ dự án duyệt 2026-12-01 ("Duyệt như đề xuất"): D-217, D-217.2,
D-217.3 và ba điểm của plan (`POST` 403 khi cờ tắt, toggle ngay sau Password nhờ web sắp lại, đổi mật khẩu trước cài
TFA); `/speckit.checklist` chạy 2026-12-01 (security 25 mục, api-compat 21 mục, 18 phát hiện đã sửa: "cờ bật" là giá
trị thật sau khi ép kiểu vì Knex trả 1/0 trên MySQL, SQLite, MSSQL, Oracle; user chưa có mật khẩu; static token và
access token JSON không bị thu hồi; không đọc được trạng thái thì cho qua; dòng field không có ghi chú; mục "Giới hạn
đã chấp nhận" trong Assumptions; bốn điểm phát sinh chủ dự án xác nhận 2026-12-01: toggle không ghi chú, token không
bị thu hồi, không đọc được trạng thái thì cho qua, hook nhận dữ liệu cập nhật); `/speckit.tasks` chạy 2026-12-01 (38
task, hai lượt: lượt 1 API T001–T018, lượt 2 web T019–T038); `/speckit.analyze` chạy 2026-12-01 (1 CRITICAL, 2 HIGH, 6 MEDIUM, 10 LOW; chủ
dự án chọn sửa tất cả: Constitution Check XII viết lại sau khi đọc design-system, ca kiểm quyền sửa cờ, file parity luôn
trong bộ rút gọn, SC-007 đo trên ba vendor của CI); `/speckit.implement` lượt 1 (API) chạy 2026-12-01: migration,
controller hai route, parity `auth/temporary-password` 15 ca xanh trên Postgres local, unit API xanh (commit 0d1b2262);
lượt 2 (web) chạy 2026-12-01: store, guard, `/change-password`, toggle sau Password (bản sao field `system` vì `BoForm`
tự sắp theo `sort`), E2E ba cấu hình xanh ở local, hướng dẫn vi/en, recipe Q-51 (commit a7deb0a8); CI 46636904766 xanh (25 job; c2f3c330 sửa test snapshot `bootstrap`). Soạn 2026-12-01 từ câu hỏi của chủ dự án ("admin set temporary password cho user, khi user đăng
nhập thì vào trang đổi mật khẩu"); chủ dự án chốt 2026-12-01: chỉ chặn ở app như Directus làm với `enforce_tfa`, API
không chặn (làm trước, chặn ở API để sau nếu cần); các câu còn lại ở bảng cuối mục là đề xuất, chưa duyệt; code đọc ngày
2026-12-01 ở phần "Ghi chú" (bảng cuối mục đã cập nhật theo clarify). Thư mục: `specs/034-temporary-password/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn
lại"; lượt 1 (chạm luồng đổi mật khẩu và xóa session của `UsersService`) chạy `/speckit.implement` ở effort xhigh. Không
sửa constitution: cột `bo_password_change_required` trên `directus_users` và dòng `directus_fields` của nó đi qua
migration riêng (Nguyên tắc II từ 3.2.0, như `bo_show_*` của 022), khác biệt API ghi theo Nguyên tắc X từ D-217 (D-216 đã
dùng 2026-11-18). Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 không có "bắt đổi mật khẩu". Gần nhất là `enforce_tfa` của policy, và Directus chỉ chặn ở app: API
  Directus không có middleware đọc `enforce_tfa`, chỉ ghi vào token và trả ở `/policies/me/globals`; app chuyển trang sang
  `/tfa-setup` ở router guard (Backoffice port ở `apps/web/src/router/guard.ts`).
- Directus thấy thêm cột `bo_password_change_required` trên `directus_users` và dòng `directus_fields` của nó, nên trang
  user của Directus app cũng hiện toggle; bật ở đó vẫn có hiệu lực ở Backoffice.
- Directus app không đọc cờ: user đăng nhập ở domain Directus bằng mật khẩu tạm vẫn vào bình thường và cờ vẫn còn tới lần
  đăng nhập Backoffice kế tiếp (giới hạn, ghi D-217.x loại `doc`).
- Endpoint đổi mật khẩu của chính mình chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 034, D-217)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web `stores/user.ts` (đọc trạng thái trong hydrate), `modules/users/routes/UserItemRoute.vue` (toggle ngay sau
Password), `router/guard.ts` (nhánh mới trước nhánh `/tfa-setup`),
`router/index.ts` (route `/change-password`). Code mới: migration `20261201A`, controller `/backoffice/users/me/password`
(file mới cạnh `backoffice-passkeys.controller.ts`), `routes/ChangePasswordRoute.vue` (không composable probe riêng, không sửa quyền read tối thiểu: plan R3). Không chạm (chỉ
chặn ở app, chốt 2026-12-01): auth drivers, `AuthenticationService`, token, refresh/logout, middleware, permissions
engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/034-temporary-password và đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Feature 034: admin đặt mật khẩu tạm cho user, user phải đổi mật khẩu ở lần đăng nhập Backoffice kế tiếp. Bối cảnh: Directus 11.17.4 không có tính năng này; gần nhất là enforce_tfa của policy, Directus chỉ chặn ở app (router guard đưa sang /tfa-setup), API không chặn; đây là tính năng chỉ của Backoffice (như 022, 029). Mục tiêu: 1. Admin mở trang user (/users/:id), gõ mật khẩu mới vào ô Password có sẵn và bật toggle "Bắt đổi mật khẩu khi đăng nhập" (field mới của directus_users, hiện ngay cạnh ô Password), bấm Save; mật khẩu theo password policy của Settings (auth_password_policy) như mọi lần đặt mật khẩu; mọi session đang mở của user bị kết thúc như khi admin đổi mật khẩu hiện nay. Không gửi email (D-33): admin tự trao mật khẩu tạm cho user. 2. User đăng nhập vào app Backoffice (mật khẩu, sau bước OTP nếu có TFA; cả passkey của 029 nếu chốt ở clarify) → app chuyển thẳng sang trang /change-password, không vào được trang nào khác của app, chỉ đổi mật khẩu hoặc đăng xuất; trang này dùng bố cục trang login như /tfa-setup. 3. Trang đổi mật khẩu: mật khẩu mới + nhập lại; phải theo password policy, phải khác mật khẩu hiện tại; lỗi policy hiện dưới ô như form khác. Đổi xong: cờ tắt, session đang dùng giữ nguyên, các session khác của user bị kết thúc, activity ghi như một lần cập nhật user, app mở trang redirect hoặc last_page. 4. User thường không cần quyền update directus_users để đổi mật khẩu ở trang này (quyền tối thiểu app access không có update directus_users). 5. Chỉ user provider = default; cờ bật trên user LDAP/SSO thì không có tác dụng (app không chuyển trang, endpoint từ chối). 6. Khi API là Directus (cấu hình proxy-directus của E2E) app không chuyển trang (Directus không có endpoint đổi). Dữ liệu: cột boolean bo_password_change_required trên directus_users (mặc định false) và dòng directus_fields của nó qua migration riêng của Backoffice (Nguyên tắc II: bo_* trên directus_*, chỉ up, chạy trên 7 vendor, chạy lại được). Khác biệt với Directus ghi từ D-217, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-217 endpoint đổi mật khẩu của chính mình dưới /backoffice/, Directus 404; D-217.1 user thường đọc được cột mới ở GET /users/me nếu plan chọn thêm nó vào quyền read tối thiểu; D-217.2 (doc) Directus app không đọc cờ. Parity: Directus 404 trên endpoint mới, PATCH /users/:pk với cờ và mật khẩu giống nhau ở hai app cùng DB, dump bảng ở profile bootstrap có cột mới. E2E: users-temporary-password.spec.ts ở ba cấu hình (proxy-api: admin bật cờ, user đăng nhập bị đưa sang trang đổi, không mở được /content, đổi xong vào app; proxy-directus: không chuyển trang; cors). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ. Ngoài phạm vi: mật khẩu tạm hết hạn theo thời gian, gửi mật khẩu qua email, lịch sử mật khẩu (không dùng lại N mật khẩu cũ), bắt đổi mật khẩu định kỳ, chặn trên Directus app, chặn ở API Backoffice (chủ dự án chốt 2026-12-01: chỉ chặn ở app như Directus làm với enforce_tfa; user gọi thẳng API bằng mật khẩu tạm vẫn được tới khi đổi, ghi rõ trong spec là giới hạn đã chấp nhận).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Bỏ qua được: chặn ở đâu đã chốt 2026-12-01 (chỉ app như enforce_tfa của DR, API không chặn). Hỏi nếu spec chưa rõ: đăng nhập bằng passkey khi cờ bật có bị đưa sang trang đổi không (đề xuất có, cờ áp dụng mọi phiên của user local); trang đổi có hỏi mật khẩu hiện tại không (đề xuất không: user vừa đăng nhập, phiên passkey không biết mật khẩu tạm); admin đặt bằng toggle trên form user hay nút + hộp thoại riêng có sinh mật khẩu ngẫu nhiên (đề xuất toggle, không endpoint admin); admin đặt mật khẩu thường sau đó (toggle tắt) thì cờ thế nào (đề xuất theo đúng giá trị toggle khi Save); cờ và enforce_tfa cùng bật thì trang nào trước (đề xuất đổi mật khẩu trước rồi /tfa-setup); user tự bật cờ cho mình được không (đề xuất không: quyền tối thiểu không có update directus_users, admin thì được). Ghi "Clarifications" vào spec; D-217.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-217+)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/users.service.ts (checkPasswordPolicy, updateMany: đổi password thì xóa session của user trừ this.accountability?.session), apps/api/src/controllers/users.controller.ts (PATCH /users/me chạy service với accountability của user nên cần quyền update; /users/:pk/tfa/disable dùng accountability null), apps/api/src/controllers/backoffice-passkeys.controller.ts (mẫu controller /backoffice/users/me/*), apps/api/src/database/backoffice-migrations/20261026A-add-collection-ui-toggles.ts (mẫu cột bo_* boolean + dòng directus_fields cast-boolean, translations en/vi, chạy lại được), libs/system-data/src/fields/users.yaml (field password, chỗ đặt toggle), libs/system-data/src/app-access-permissions/app-access-permissions.yaml (read directus_users chỉ một danh sách field, không có update), web: apps/web/src/router/guard.ts (nhánh /tfa-setup), apps/web/src/routes/TfaSetupRoute.vue (bố cục), apps/web/src/stores/user.ts (hydrate đọc /users/me fields * và role.id), apps/web/src/composables/use-passkey-support.ts (probe một lần, 404 = tắt), apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en. Quyết định kỹ thuật cần ghi ở plan: 1. Migration 20261201A: cột directus_users.bo_password_change_required boolean default false + dòng directus_fields (special cast-boolean, interface boolean, width half, sort ngay sau password, translations en-US/vi-VN, note); hasColumn + try/catch cho race như 20261026A. 2. Cách app đọc cờ của user thường: thêm cột vào danh sách read directus_users của quyền tối thiểu (một dòng yaml, D-217.1 http ở GET /users/me) hay GET /backoffice/users/me/password trả { change_required } (không lệch Directus, thêm một request khi tải app); chọn cái ít code hơn và ghi lý do. 3. POST /backoffice/users/me/password body { password }: cần user đăng nhập (không share), provider default (khác → 400), kiểm password policy, kiểm khác mật khẩu hiện tại (argon2 verify với hash đang lưu), ghi password và cờ false trong một lần update có activity, giữ session hiện tại và xóa session khác (không gọi service với accountability null vì sẽ xóa luôn session đang dùng), trả 204. 4. Web: probe như use-passkey-support (404 → không chuyển trang), nhánh guard trước nhánh /tfa-setup (cờ bật + provider default + probe ok → /change-password?redirect=...), route /change-password, ChangePasswordRoute.vue (hai ô BoInput type password, lỗi policy, nút đăng xuất), xong thì hydrate lại user store rồi mở redirect hoặc last_page; chuỗi en-US/vi-VN ở overlay. 5. API không chặn (chốt 2026-12-01): không claim ở token, không middleware, không sửa AuthenticationService; mọi request của user có cờ bật vẫn chạy như thường. 6. Parity: tests/parity/src/auth/temporary-password.test.ts (Directus 404 trên endpoint mới, PATCH /users/:pk với password + cờ giống nhau ở hai app, GET /users/me theo D-217.1, user có cờ bật vẫn gọi được /items ở cả hai app), D-217 trong bảng FR-101, dump profile bootstrap. 7. E2E apps/web-e2e/src/users-temporary-password.spec.ts ở ba cấu hình. 8. Docs 033: mục mới trong guides/users.md (vi và en), ảnh chụp bằng docs:shots nếu cần. Kết quả: research.md, data-model.md (cột và dòng directus_fields), contracts (OpenAPI của endpoint /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. security: password policy ở cả hai đường đặt mật khẩu, mật khẩu mới khác mật khẩu hiện tại, admin đặt mật khẩu kết thúc mọi session của user, đổi xong giữ session hiện tại và xóa session khác, user thường không tự bật hay tắt cờ qua /users, user LDAP/SSO không bị kẹt ở trang đổi, endpoint không chạy cho share hay user chưa đăng nhập, mật khẩu không ra log hay activity. api-compat: mọi endpoint ngoài /backoffice/ giống Directus trừ D-217.x, D-217.x ghi đủ trong bảng FR-101, migration chạy lại được trên 7 vendor, dòng directus_fields hiện đúng ở cả hai app.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Chia hai lượt: lượt 1 API (migration 20261201A + test chạy lại, cách đọc cờ theo plan, POST /backoffice/users/me/password + unit test, parity temporary-password.test.ts, dump bootstrap, bảng D-217); lượt 2 web (probe, guard, route và ChangePasswordRoute.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Lượt 1: API (migration, cách đọc cờ, endpoint /backoffice/users/me/password, parity, bảng D-217; API không chặn request của user có cờ bật). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 034, D-217)`. Chạy lint, unit API, parity auth và temporary-password trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/034-temporary-password khi chạy script .specify. Lượt 2: Web (probe, nhánh guard trước /tfa-setup, route /change-password, ChangePasswordRoute.vue, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en); cập nhật spec 012/015 ghi chú "(034: ...)" ở luồng login và trang user; đóng spec (Status, D-217.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-01):

| Câu hỏi                             | Chốt                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Làm không, tên                      | Spec 034 `temporary-password`, chỉ Backoffice, cột `bo_password_change_required`, không sửa constitution |
| Chặn ở đâu                          | Chỉ app như `enforce_tfa` của Directus, API không chặn; chặn ở API để sau nếu cần                        |
| Admin đặt thế nào (clarify câu 1)   | Ô Password có sẵn + toggle trên form user, một lần Save; không endpoint admin, không hộp thoại, không sinh mật khẩu ngẫu nhiên; cờ theo giá trị toggle lúc Save |
| Passkey khi cờ bật (clarify câu 2)  | Vẫn đưa sang trang đổi; cờ áp dụng mọi phiên của user local                                              |
| Mật khẩu hiện tại (clarify câu 3)   | Không hỏi; máy chủ vẫn kiểm mật khẩu mới khác mật khẩu hiện tại                                          |
| Quyền sửa cờ (clarify câu 4)        | Theo quyền `directus_users` như mọi field, không luật riêng, không sửa code port                         |
| Đổi bằng đường khác (clarify câu 5) | Cờ giữ nguyên; chỉ trang đổi của 034 và người sửa được user tắt cờ                                       |
| Hết hạn mật khẩu tạm                | Ngoài phạm vi                                                                                            |
| User LDAP/SSO                       | Không áp dụng: app không chuyển trang khi provider khác default, endpoint từ chối                        |
| Cờ và `enforce_tfa` cùng bật (duyệt sau plan) | Đổi mật khẩu trước, sau đó `/tfa-setup`                                                        |
| Domain Directus (D-217.2)           | Chấp nhận giới hạn: Directus app không đọc cờ (D-217.2 `doc`)                                            |
| API là Directus                     | Probe endpoint; 404 thì không chuyển trang                                                               |
| Cách app đọc cờ (plan R3)           | `GET /backoffice/users/me/password` trả cờ và là probe; không thêm cột vào quyền read tối thiểu, D-217.1 bỏ |
| `POST` khi cờ tắt (plan R4)          | 403: đường đổi của 034 chỉ dùng được khi đang bị bắt đổi                                               |
| Vị trí toggle (plan R2)             | Ngay sau Password ở Backoffice (web sắp lại); cuối form ở Directus app                                   |

Ghi chú đưa vào spec và plan 034 (đọc code ngày 2026-12-01, chưa chạy thử):

- Directus: `enforce_tfa` chỉ có ở token khi login (`directus/api/src/services/authentication.ts:237`–`:247`), ở
  `/policies/me/globals` (`fetch-accountability-policy-globals.ts:17`–`:23`) và claim của openid/oauth2
  (`openid.ts:585`, `oauth2.ts:489`); không middleware nào chặn request theo nó.
- Backoffice web: nhánh `/tfa-setup` ở `apps/web/src/router/guard.ts:83`–`:100` là mẫu cho nhánh mới; bố cục ở
  `apps/web/src/routes/TfaSetupRoute.vue`.
- Token: `authentication.service.ts:283`–`:307` thêm `enforce_tfa` lúc login; `refresh()` dựng lại payload ở `:471` mà
  không thêm. 034 không dùng tới (chỉ chặn ở app); nếu sau này chặn thêm ở API theo claim thì cờ sẽ mất sau lần
  refresh đầu nếu không sửa `refresh()`.
- `PATCH /users/me` (`users.controller.ts:175`) chạy `UsersService` với accountability của user nên cần quyền update
  `directus_users`; quyền tối thiểu app access (`app-access-permissions.yaml:108`) chỉ có read `directus_users` với danh
  sách field cố định, không có update. Vì vậy user thường không tự đổi mật khẩu qua `/users/me` được nếu policy không cấp:
  cần endpoint riêng.
- Danh sách read đó không có cột mới, nên `GET /users/me?fields=*` của user thường sẽ không trả cờ; store web đọc
  `['*', 'role.id']` (`apps/web/src/stores/user.ts:70`). Đây là lý do có quyết định 2 ở plan.
- `UsersService.updateMany`: đổi password chạy `checkPasswordPolicy` (`users.service.ts:95`, theo `auth_password_policy`,
  gọi ở `:254`) và xóa mọi session của user trừ `this.accountability?.session` (`:302`). Admin đặt mật khẩu qua
  `PATCH /users/:pk` đã kết thúc session của user sẵn. Endpoint đổi mật khẩu của mình nếu gọi service với
  `accountability: null` (như `/users/:pk/tfa/disable`, `users.controller.ts:447`) sẽ xóa luôn session đang dùng, user bị
  đăng xuất ngay sau khi đổi.
- Mẫu migration: `20261026A-add-collection-ui-toggles.ts` (cột boolean + dòng `directus_fields` `cast-boolean`,
  `interface: boolean`, translations en/vi, chạy lại được). Field password ở `libs/system-data/src/fields/users.yaml:23`
  (width half).
- Probe: `apps/web/src/composables/use-passkey-support.ts` (một lần mỗi API URL, lỗi hay 404 = tắt).
- Docs 033: `apps/web/src/docs/content/guides/users.md` và bản `en/` (mỗi feature sau 033 cập nhật trang docs của nó).
- [Inference] Cùng DB nên `/fields` và `/users` của admin giống nhau ở hai app; khác biệt chỉ ở `GET /users/me` của user
  thường nếu chọn thêm cột vào quyền read tối thiểu. Kiểm ở plan bằng parity trước khi ghi D-217.1.
