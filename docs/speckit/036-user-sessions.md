# 036: Quản lý phiên đăng nhập (xem và thu hồi phiên)

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: `/speckit.specify` chạy 2026-12-05 (5 user story, FR-001..FR-034, SC-001..SC-009, D-220..D-220.2 chờ duyệt,
checklist requirements đạt, không marker NEEDS CLARIFICATION; chưa commit); `/speckit.clarify` chạy 2026-12-05 (5 câu:
chủ dự án chọn hiện cả thời điểm đăng nhập lẫn lần dùng cuối bằng hai cột `bo_*` mới, khác đề xuất; không ghi activity
khi thu hồi, khác đề xuất, D-220.2 bỏ; ba câu còn lại theo đề xuất: phiên đang dùng không thu hồi ở card, token không
gắn phiên xóa mọi phiên, chỉ admin và thấy IP; spec thêm FR-035..FR-038, SC-010, SC-011; hai mặc định chưa hỏi: cách
hiện thiết bị, không gọi logout của provider); `/speckit.plan` chạy 2026-12-05 (research R1..R11, data-model, contracts
api/web/tests, quickstart; cột `bo_date_created`, `bo_last_used`, migration `20261205A`; mã phiên là sha256 của token;
mã phiên lạ trả 403 như passkey; recipe nháp Q-54; bảy điểm ở cuối plan.md; chưa commit); chủ dự án duyệt 2026-12-05
("Duyệt, chạy tasks"): D-220, D-220.1, recipe Q-54 và bảy điểm của plan; `/speckit.tasks` chạy 2026-12-05 (52 task, hai
lượt: lượt 1 API T001–T027, lượt 2 web T028–T052); `/speckit.analyze` chạy 2026-12-05 (11 phát hiện: 2 HIGH về chuỗi
dòng phiên khi gia hạn liên tiếp, thu hồi xóa cả chuỗi và mã của dòng cũ trả 403, "mọi phiên khác" giữ cả chuỗi của
phiên đang dùng; 4 MEDIUM: ca cache dùng chung, policy cho user test E2E, danh sách dài, chạy `benchmark-auth` một lần
sau lượt 1; 5 LOW; chủ dự án "Sửa cả 11 mục", đã sửa; commit 70790b9d). `/speckit.implement` xong 2026-12-05 (hai lượt trên `main`, 6cd775fc API, f53cc419 web, sửa sau CI a7bf2dd1: docs API của sáu route, DOMPurify 3.5.1, nạp image của kind trên ubuntu-26.04; CI 47409647046 và 47423677862 xanh, mỗi run chạy lại một job flake; `benchmark-auth` 47423579531 không tệ hơn Directus quá 10%; spec Implemented). Soạn 2026-12-04 từ danh sách đề xuất feature của
Claude; chủ dự án chọn làm 2026-12-05 ("Chạy specify"); bảng cuối mục ghi câu nào đã chốt, câu nào còn là đề xuất. Code
đọc ngày 2026-12-04 ở phần "Ghi chú", chưa chạy thử. Thư mục: `specs/036-user-sessions/`. Làm trên: `main`, không tạo
branch. Model: mục 8, cột "feature còn lại"; lượt 1 (chạm bảng `directus_sessions` dùng chung với Directus) chạy
`/speckit.implement` ở effort xhigh. Không sửa constitution: hai cột `bo_*` mới trên `directus_sessions` (thời điểm đăng
nhập, lần dùng cuối; clarify câu 1) đi qua migration riêng `20261205A` với dòng `directus_fields` của từng cột (Nguyên
tắc II từ 3.2.0, như `bo_passkey` của 029). Khác biệt API ghi theo Nguyên tắc X từ D-220 (D-219, D-219.1 đã dùng
2026-12-02). Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 không có danh sách phiên: không route nào đọc `directus_sessions` cho người dùng, `/items/directus_*`
  bị chặn, Directus app không có màn nào. Đây là tính năng chỉ của Backoffice (như 029, 034).
- Bảng `directus_sessions` dùng chung: phiên bị thu hồi ở Backoffice cũng hết hiệu lực ở Directus (cookie session và
  refresh token của dòng đó), và phiên đăng nhập ở domain Directus cũng hiện trong danh sách của Backoffice.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.
- Directus thấy thêm hai cột `bo_*` trên `directus_sessions` và hai dòng `directus_fields` (ẩn, chỉ đọc, như
  `bo_passkey`). Directus ghi dòng phiên không có hai cột đó, nên phiên tạo ở Directus và phiên Directus gia hạn kiểu
  cookie có giá trị rỗng (app hiện "Không rõ").

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 036, D-220)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web `modules/users/routes/UserItemRoute.vue` (thêm card sau card Passkeys). Code mới:
controller `backoffice-sessions.controller.ts` (cạnh `backoffice-passkeys.controller.ts`), web
`modules/users/components/UserSessions.vue` và `composables/use-sessions.ts`, migration riêng cho hai cột. Vì clarify
câu 1 chọn hai cột thời điểm, API phải sửa ba chỗ ghi dòng session của `authentication.service.ts` (login `:339`,
refresh kiểu stateless `:483`, `updateStatefulSession` `:545`). Không chạm: auth drivers, `verify-session-jwt.ts`,
token, logout, middleware, permissions engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/036-user-sessions và đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Feature 036: quản lý phiên đăng nhập. Bối cảnh: Directus 11.17.4 lưu mỗi lần đăng nhập thành một dòng directus_sessions (token, user, expires, ip, user_agent, origin, share, next_token; Backoffice thêm bo_passkey ở 029) nhưng không có route hay màn nào cho người dùng xem hoặc thu hồi phiên; cách duy nhất là đổi mật khẩu (xóa mọi phiên khác) hoặc đăng xuất từng thiết bị. Đây là tính năng chỉ của Backoffice (như 029, 034, 035). Mục tiêu: 1. User mở trang của mình (/users/:id) thấy card "Sessions" sau card Passkeys: mỗi phiên còn hạn một dòng với thiết bị (từ user_agent), IP, origin, hạn hết, nhãn "Thiết bị này" cho phiên đang dùng và nhãn "Passkey" cho phiên bo_passkey. 2. User thu hồi một phiên khác (hộp thoại xác nhận) và có nút "Đăng xuất mọi phiên khác"; phiên đang dùng không thu hồi ở đây (dùng Sign Out). 3. Admin mở trang của user khác thấy cùng card, thu hồi từng phiên hoặc mọi phiên của user đó. Người không phải admin không xem hay thu hồi được phiên của người khác, kể cả khi có quyền update directus_users. 4. Thiết bị bị thu hồi: request kế tiếp nhận 401 như khi phiên hết hạn, app đưa về trang login như hiện nay (012: chỉ nhận ra khi refresh thất bại). 5. Áp dụng cho mọi provider (default, LDAP, SSO): phiên nào cũng là một dòng directus_sessions. Phiên của share (share khác null) không thuộc danh sách. 6. Token của phiên không bao giờ có trong câu trả lời, log hay activity; mỗi phiên có một mã không bí mật để gọi thu hồi. 7. Trong thời gian SESSION_REFRESH_GRACE_PERIOD một phiên có hai dòng (dòng cũ có next_token): danh sách chỉ hiện một, thu hồi thì cả hai dòng mất. 8. Khi API là Directus (cấu hình proxy-directus của E2E) card không hiện. Giới hạn ghi rõ trong spec: access token kiểu JSON đã cấp vẫn dùng được tới khi hết ACCESS_TOKEN_TTL (như đăng xuất và đổi mật khẩu của Directus); static token không phải phiên và không bị ảnh hưởng. Dữ liệu: đọc và xóa dòng directus_sessions có sẵn; có thêm cột hay không là quyết định của plan. API: route dưới /backoffice/ (GET, DELETE một phiên, DELETE mọi phiên khác cho chính mình; GET, DELETE một phiên, DELETE mọi phiên cho admin với user khác), câu trả lời không vào response cache dùng chung. Khác biệt với Directus ghi từ D-220, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-220 các route /backoffice/users/me/sessions và /backoffice/users/:pk/sessions, Directus 404. Parity: Directus 404 trên route mới; phiên thu hồi ở Backoffice thì Directus cùng DB trả 401 cho cookie và refresh token của phiên đó; phiên tạo ở Directus hiện trong danh sách của Backoffice. E2E: users-sessions.spec.ts ở ba cấu hình (proxy-api: hai browser context cùng đăng nhập, context một thấy hai dòng, thu hồi dòng kia, context hai bị đưa về login ở lần điều hướng kế; proxy-directus: card ẩn). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ, API supplement của docs có các route mới. Ngoài phạm vi: thời điểm đăng nhập và lần dùng cuối của phiên (bảng không lưu), vị trí địa lý theo IP, thông báo khi có đăng nhập mới, giới hạn số phiên cùng lúc, thu hồi access token JSON trước hạn, thu hồi static token, thu hồi phiên của share, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Hỏi nếu spec chưa rõ: có cần thời điểm đăng nhập và lần dùng cuối không (đề xuất không ở 036: bảng không lưu, cần cột bo_* mới và sửa ba chỗ ghi dòng session của code port); thu hồi phiên có ghi activity không (đề xuất có: một dòng action logout trên directus_users, item = chủ phiên, user = người thu hồi, như logout của DR); người gọi bằng access token JSON hay static token (không có phiên hiện tại) thì "đăng xuất mọi phiên khác" làm gì (đề xuất: xóa mọi phiên của user, không dòng nào mang nhãn thiết bị này); phiên đang dùng có thu hồi được ở card không (đề xuất không, 400: dùng Sign Out để cookie cũng được xóa); thiết bị hiện thế nào (đề xuất: tên trình duyệt và hệ điều hành rút từ user_agent bằng một hàm nhỏ không dependency, chuỗi đầy đủ ở title); admin có thấy IP của user khác không (đề xuất có: admin đã đọc được IP ở directus_activity); thu hồi phiên của user LDAP/SSO có gọi logout của provider không (đề xuất không: chỉ xóa dòng, như đổi mật khẩu của DR). Ghi "Clarifications" vào spec; D-220.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-220+)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/authentication.service.ts (login ghi dòng session ở :339, refresh kiểu stateless đổi token tại chỗ ở :483, updateStatefulSession từ :545 tạo dòng mới và đặt next_token + hạn ngắn cho dòng cũ, logout ở :605 ghi activity rồi xóa dòng), apps/api/src/utils/verify-session-jwt.ts (chỉ token có claim session mới kiểm dòng), apps/api/src/services/users.service.ts (clearUserSessions ở :110, excludeSession = this.accountability?.session), apps/api/src/controllers/backoffice-passkeys.controller.ts (mẫu route /backoffice/users/me/* và /backoffice/users/:pk/* chỉ admin, noCache ở :64 đặt res.locals.cache = false), apps/api/src/middleware/passkey-session-cache-guard.ts (response cache khóa theo user, không theo phiên), libs/system-data/src/fields/sessions.yaml, web: apps/web/src/modules/users/components/UserPasskeys.vue và composables/use-passkeys.ts, use-passkey-support.ts (probe một lần, 404 = tắt), apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en, apps/web/src/docs/api/supplement. Đã chốt ở clarify 2026-12-05: hiện thời điểm đăng nhập và lần dùng cuối bằng hai cột bo_* mới; thu hồi không ghi activity; phiên đang dùng không thu hồi ở card; người gọi không gắn phiên thì "mọi phiên khác" xóa hết; chỉ admin_access xem và thu hồi phiên của user khác, thấy IP. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng 20261205A thêm hai cột timestamp cho phép rỗng trên directus_sessions (thời điểm đăng nhập, lần dùng cuối: bo_date_created, bo_last_used) và dòng directus_fields của từng cột (ẩn, chỉ đọc, như bo_passkey ở 20261101A); hasColumn + try/catch cho race; thêm hai field vào danh sách bo_* của tests/parity bootstrap/cli.test.ts (bài học 034). Sửa ba chỗ ghi dòng session: login đặt cả hai cột; refresh kiểu stateless cập nhật lần dùng cuối; updateStatefulSession chép thời điểm đăng nhập sang dòng mới và đặt lần dùng cuối (đọc thêm hai cột trong câu select của refresh như session_bo_passkey). Dòng share không cần giá trị. Phiên do DR tạo hay DR gia hạn kiểu cookie có giá trị rỗng: kiểm bằng parity. 1b. Mã của phiên: token là khóa chính và là bí mật. Phương án A: mã = sha256 của token tính lúc đọc, thu hồi bằng cách đọc các dòng của user rồi so mã; mã đổi sau mỗi lần refresh nên mã cũ trả 403 và web tải lại danh sách. Phương án B: thêm một cột bo_* mã cố định trong cùng migration, giữ qua refresh. Chọn cái ít code hơn và ghi lý do. 2. Dòng thuộc danh sách: user = chủ phiên, share null, expires >= now, next_token null; thu hồi xóa dòng đó và mọi dòng có next_token = token của nó (dòng cũ còn sống tới hết grace period). Kiểm bằng test có hai lần refresh liền nhau. 3. Phiên hiện tại: accountability.session (đọc chỗ đặt giá trị này trước khi dùng); người gọi không có session thì không dòng nào là current. 4. Route: GET /backoffice/users/me/sessions (cũng là probe của web), DELETE /backoffice/users/me/sessions/:id (phiên hiện tại → 400, mã lạ hay của user khác → 403 như passkey, cùng một câu trả lời để không lộ), DELETE /backoffice/users/me/sessions (mọi phiên khác), GET và hai DELETE tương ứng dưới /backoffice/users/:pk/sessions chỉ admin (không admin → 403). Cần user đăng nhập, không share, không public. Mọi câu trả lời đặt res.locals.cache = false. 5. Câu trả lời: id, ip, user_agent, origin, expires, thời điểm đăng nhập, lần dùng cuối, passkey, current; không token, không next_token. 6. Không ghi activity khi thu hồi (clarify câu 2): xóa dòng trực tiếp như clearUserSessions, không gọi AuthenticationService.logout. 7. Web: use-sessions.ts (probe + list + revoke), UserSessions.vue trên recipe của card Passkeys (BoTable, hộp thoại xác nhận, nút đăng xuất mọi phiên khác, trạng thái loading/empty/lỗi, bàn phím), ẩn khi probe 404; đọc design-system trước, nếu thiếu recipe thì ghi câu hỏi mở Q-54 chứ không tự chọn. 8. Parity tests/parity/src/auth/sessions.test.ts (Directus 404 theo D-220; thu hồi ở Backoffice thì cookie và refresh token đó nhận 401 ở cả hai app; phiên của Directus hiện trong danh sách với hai thời điểm rỗng; phiên của Backoffice có thời điểm đăng nhập giữ nguyên và lần dùng cuối đổi sau refresh ở cả hai kiểu; DR login và refresh chạy khi hai cột có mặt; không dòng activity mới sau thu hồi; phiên share không hiện; mã của user khác 403; token không có trong body), dump profile bootstrap có hai cột, đếm dòng trong DB của host khi chờ ghi (bài học 009). 9. E2E apps/web-e2e/src/users-sessions.spec.ts ở ba cấu hình, allowed-paths thêm route mới. 10. Docs 033: mục mới trong guides/users.md (vi và en), route mới trong API supplement kèm en.json, ảnh bằng docs:shots nếu cần. Kết quả: research.md, data-model.md, contracts (OpenAPI của route /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. security: token và next_token không ra body, log, activity; mã phiên không suy ngược ra token; user thường không đọc hay thu hồi được phiên của người khác (kể cả đoán mã), 403 giống nhau cho mã lạ và mã của người khác; route không chạy cho share, public; phiên share không lộ; thu hồi xong thì dòng cũ trong grace period cũng mất; câu trả lời không vào response cache dùng chung; admin thu hồi phiên của chính mình ở trang user của mình theo luật "me". api-compat: mọi endpoint ngoài /backoffice/ giống Directus, D-220.x ghi đủ trong bảng FR-101, Directus cùng DB vẫn login/refresh/logout như cũ sau khi Backoffice xóa dòng và khi hai cột bo_* có mặt, migration chạy lại được trên 7 vendor, hai dòng directus_fields hiện đúng ở cả hai app, thu hồi không ghi activity.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Chia hai lượt: lượt 1 API (migration hai cột + test chạy lại, ba chỗ ghi dòng session + unit test, controller sáu route + unit test, mã phiên theo plan, parity auth/sessions.test.ts, dump bootstrap và danh sách bo_* của bootstrap/cli.test.ts, bảng D-220); lượt 2 web (use-sessions, UserSessions.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Lượt 1: API (migration hai cột bo_* trên directus_sessions, ba chỗ ghi dòng session, controller /backoffice/users/me/sessions và /backoffice/users/:pk/sessions, mã phiên, không ghi activity khi thu hồi, parity, bảng D-220). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 036, D-220)`. Chạy lint, unit API, parity auth (login, refresh, logout, sessions) và profile bootstrap trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/036-user-sessions khi chạy script .specify. Lượt 2: Web (use-sessions, card UserSessions sau card Passkeys, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en) và API supplement; cập nhật spec 003/015 ghi chú "(036: ...)" ở phần session và trang user; đóng spec (Status, D-220.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (clarify 2026-12-05; các dòng "Đề xuất" và "Plan" duyệt 2026-12-05 sau `/speckit.plan`):

| Câu hỏi                                                | Chốt hoặc đề xuất                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Làm không                                              | Chốt 2026-12-05: làm, spec 036 `user-sessions`, chỉ Backoffice                                                       |
| Thời điểm đăng nhập, lần dùng cuối (clarify câu 1)     | Chốt: hiện cả hai, hai cột `bo_*` mới trên `directus_sessions`; rỗng với phiên của Directus                          |
| Activity (clarify câu 2)                               | Chốt: không ghi, kể cả khi admin thu hồi phiên của người khác; D-220.2 bỏ                                            |
| Phiên đang dùng (clarify câu 3)                        | Chốt: không thu hồi ở card, yêu cầu gửi thẳng bị từ chối, dùng Sign Out                                              |
| Người gọi không có phiên (clarify câu 4)               | Chốt: không dòng nào là "thiết bị này"; "mọi phiên khác" xóa hết                                                     |
| Ai xem và thu hồi phiên của người khác (clarify câu 5) | Chốt: chỉ `admin_access`, thấy đủ thiết bị, IP, origin                                                               |
| Mã của phiên (plan R3)                                 | Plan chọn: sha256 của token tính lúc đọc, không thêm cột mã; duyệt 2026-12-05                                        |
| Cách hiện thiết bị                                     | Đề xuất (chưa hỏi): tên trình duyệt và hệ điều hành rút từ user agent, không dependency                              |
| User LDAP/SSO                                          | Đề xuất (chưa hỏi): có danh sách và thu hồi; không gọi logout của provider (hiện là hàm rỗng)                        |
| Access token JSON đã cấp                               | Đề xuất: chấp nhận giới hạn, còn dùng được tới hết `ACCESS_TOKEN_TTL` (mặc định 15 phút), như Directus               |
| API là Directus                                        | Đề xuất: probe `GET /backoffice/users/me/sessions`; 404 thì ẩn card                                                  |
| Mã lỗi cho mã phiên lạ (plan R5)                       | Đề xuất của plan: 403 như passkey (bản nháp ghi 404); duyệt 2026-12-05                                               |
| Độ chính xác của "dùng lần cuối" (plan R2)             | Đề xuất của plan: chỉ đổi khi đăng nhập và gia hạn, tab mở liên tục có thể trễ tới khoảng một ngày; duyệt 2026-12-05 |
| Recipe Q-54 (plan R7)                                  | Nháp ở `contracts/web.md`; duyệt 2026-12-05                                                                          |
| D-220, D-220.1                                         | Duyệt 2026-12-05                                                                                                     |

Ghi chú đưa vào spec và plan 036 (đọc code ngày 2026-12-04, chưa chạy thử):

- `directus_sessions`: field `token`, `user`, `expires`, `ip`, `user_agent`, `origin`, `share`, `next_token`
  (`libs/system-data/src/fields/sessions.yaml`); `bo_passkey` thêm ở 029. Không có cột thời điểm tạo hay lần dùng cuối.
  `token` (chuỗi 64) là khóa chính (`directus/api/src/database/seeds/12-sessions.yaml`).
- Login ghi dòng ở `authentication.service.ts:339` rồi xóa mọi dòng hết hạn (`:350`).
- Refresh kiểu stateless (refresh token) đổi `token` và `expires` của chính dòng đó (`:483`); refresh kiểu session gọi
  `updateStatefulSession` (từ `:545`): dòng cũ nhận `next_token` và hạn `SESSION_REFRESH_GRACE_PERIOD` (mặc định `10s`,
  `libs/env/src/constants/defaults.ts:64`), dòng mới được thêm với token mới. Vì vậy mã tính từ token đổi sau mỗi lần
  refresh, và một phiên có hai dòng trong grace period.
- `verifySessionJWT` (`apps/api/src/utils/verify-session-jwt.ts`) kiểm dòng theo `token`, `user`, `share` và
  `expires >= now`; nó chỉ chạy cho token có claim `session`. [Inference] Access token kiểu JSON không có claim này nên
  còn hiệu lực tới hết `ACCESS_TOKEN_TTL` (`15m`, `defaults.ts:52`) sau khi dòng bị xóa; kiểm ở plan bằng parity.
- `logout` (`authentication.service.ts:605`) gọi `provider.logout`, ghi activity `Action.LOGOUT` trên `directus_users`
  rồi xóa dòng. `provider.logout` chỉ có một định nghĩa rỗng ở `apps/api/src/auth/auth.ts:66`, không driver nào ghi đè
  (grep 2026-12-05).
- `UsersService.clearUserSessions` (`users.service.ts:110`) xóa mọi dòng của user, trừ `excludeSession` nếu có: mẫu cho
  "đăng xuất mọi phiên khác".
- `backoffice-passkeys.controller.ts:64`: `res.locals['cache'] = false` để câu trả lời không vào response cache dùng
  chung. Cache này khóa theo user chứ không theo phiên (bài học 029), nên trường `current` sai nếu bị cache.
- TTL mặc định: `REFRESH_TOKEN_TTL` `7d` (`defaults.ts:55`), `SESSION_COOKIE_TTL` `1d` (`:60`).
- Web: card Passkeys ở `apps/web/src/modules/users/components/UserPasskeys.vue`, composable
  `apps/web/src/composables/use-passkeys.ts`, probe `use-passkey-support.ts`.
- Số recipe design-system kế tiếp là Q-54 (Q-53 dùng ở 035, `design-system/docs/component-specs.md:2246`).
- [Unverified] Cấu hình E2E `cors` trỏ vào API nào và card hiện hay ẩn ở đó: chưa đọc, plan quyết định.
