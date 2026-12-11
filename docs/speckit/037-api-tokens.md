# 037: Nhiều API token có tên và hạn dùng cho mỗi user

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: chủ dự án chọn làm 2026-12-05 (đề xuất của Claude ngày 2026-12-04, mục 2 của danh sách). Đã chạy:
`/speckit.specify` 2026-12-05 (`specs/037-api-tokens/spec.md`, checklist `requirements.md`; spec thêm D-221.2 cho card
và D-221.3 cho bảng theo mẫu 036 và 029); `/speckit.clarify` 2026-12-05 (5 câu, cả năm theo đề xuất, xem dòng trên bảng
cuối mục); `/speckit.plan` 2026-12-05 (plan, research R1–R13, data-model, contracts, quickstart; recipe nháp Q-55;
mười bốn điểm duyệt ở cuối `plan.md`); `/speckit.checklist` 2026-12-05 (`checklists/security.md` 30/32,
`checklists/api-compat.md` 34/35 lúc viết; 32/32 và 35/35 sau lần duyệt và analyze); `/speckit.clarify` lần 2 2026-12-05 (3 câu: tối đa 20 token, "lần
dùng cuối" tới một phút, token hết hạn giữ tới khi xóa). Chủ dự án duyệt D-221..D-221.3, Q-55, bảng chuỗi và mười bốn điểm của plan
2026-12-05 ("Duyệt, chạy tasks"); `/speckit.tasks` 2026-12-05 (`tasks.md`, 61 task, hai lượt: lượt 1 API T001–T038,
lượt 2 web T039–T061); `/speckit.analyze` 2026-12-05 (15 phát hiện: 0 CRITICAL, 0 HIGH, 6 MEDIUM, 9 LOW; đã sửa
trong tasks, contracts, plan điểm 4 và câu chữ của spec, không đổi quyết định nào; danh sách ở spec mục "Sửa khi
`/speckit.analyze`"). `/speckit.implement` lượt 1 (API, T001–T038) 2026-12-05 (commit 444630ce; CI 47498066348 đỏ ở normalizer GraphQL và mốc giờ MySQL, sửa ở b1b65549, CI 47503098397 xanh); lượt 2 (web, T039–T062) 2026-12-05, thêm D-221.4 (chủ dự án yêu cầu khi xem giao diện: ẩn field Token tĩnh của trang user khi API là Backoffice); commit 60946985, CI 47508811002 đỏ ở test perf trang user (thiếu hai request token), sửa ở 8c60c6ec, CI 47514462246 xanh. `/speckit.implement` xong 2026-12-05; `benchmark-items` 47514545139: token có tên chậm hơn static token khoảng 4 %, hai dòng PATCH cao hơn Directus quá 10 % về CPU (không do 037 theo phân tích ở research mục "Benchmark"), chủ dự án "Đóng 037, PATCH để riêng"; spec Implemented. Các
khối lệnh soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử). Thư mục: `specs/037-api-tokens/`. Làm
trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (sửa `get-accountability-for-token.ts`,
chạy ở mọi request) chạy `/speckit.implement` ở effort xhigh. Không sửa constitution: bảng `backoffice_tokens` mới đi
qua migration riêng (Nguyên tắc II từ 3.2.0, như `backoffice_passkeys` của 029). Khác biệt API ghi theo Nguyên tắc X từ
D-221. Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 có một static token cho mỗi user (`directus_users.token`, lưu nguyên văn, không tên, không hạn). Static
  token vẫn đăng nhập được ở cả hai app; từ D-221.4 (2026-12-05) app Backoffice không hiện field Token khi API là
  Backoffice, Directus app không đổi.
- Token có tên chỉ Backoffice hiểu: gửi token đó tới Directus trên cùng DB nhận 401 `INVALID_CREDENTIALS` (ghi ở
  D-221.1). `backoffice_tokens` là bảng Directus không quản lý.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 037, D-221)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/utils/get-accountability-for-token.ts` (nhánh token không phải JWT: không tìm
thấy ở `directus_users.token` thì tra bảng mới), web `modules/users/routes/UserItemRoute.vue` (thêm card sau card
Sessions). Code mới: migration tạo `backoffice_tokens`, controller `backoffice-tokens.controller.ts` (cạnh
`backoffice-sessions.controller.ts`), web `modules/users/components/UserTokens.vue` và `composables/use-tokens.ts`.
Không chạm: auth drivers, JWT, phiên, permissions engine, GraphQL, `system-token`.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/037-api-tokens và đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Feature 037: nhiều API token có tên và hạn dùng cho mỗi user. Bối cảnh: Directus 11.17.4 cho mỗi user đúng một static token (directus_users.token, lưu nguyên văn trong DB, không tên, không hạn, đổi là mất token cũ); script, CI và Environment Sync (032, cần static token của admin) phải dùng chung một token không hết hạn. Đây là tính năng chỉ của Backoffice (như 029, 034, 035, 036). Mục tiêu: 1. User mở trang của mình (/users/:id) thấy card "API Tokens" sau card Sessions: mỗi token một dòng với tên, vài ký tự cuối để nhận ra, ngày tạo, lần dùng cuối, hạn hết. 2. User tạo token: nhập tên, chọn hạn (7, 30, 90, 365 ngày, ngày tự chọn, hoặc không hết hạn); giá trị token hiện đúng một lần trong hộp thoại có nút chép, sau đó không đọc lại được. 3. User đổi tên và xóa token của mình (hộp thoại xác nhận). 4. Token dùng như static token của Directus: header Authorization Bearer hoặc query access_token, trên REST và GraphQL; request chạy với đúng quyền của user đó (role, policies, admin, app). Token hết hạn, token đã xóa, token của user không active nhận 401 như token sai. 5. Admin mở trang của user khác thấy cùng card, tạo và xóa token của user đó; người không phải admin không xem hay sửa được token của người khác, kể cả khi có quyền update directus_users. 6. Giá trị token không lưu trong DB (chỉ lưu hash), không có trong câu trả lời nào sau lần tạo, không có trong log, activity, revisions. 7. Xóa user thì token của user đó mất. 8. Token có tên của admin dùng được làm token nguồn của Environment Sync (032). 9. Static token của Directus (field Token ở trang user) giữ nguyên. 10. Khi API là Directus (cấu hình proxy-directus của E2E) card không hiện. Dữ liệu: bảng mới backoffice_tokens qua migration riêng của Backoffice. API: route dưới /backoffice/ (GET, POST, PATCH tên, DELETE cho chính mình; GET, POST, DELETE cho admin với user khác), câu trả lời không vào response cache dùng chung. Khác biệt với Directus ghi từ D-221, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-221 các route /backoffice/users/me/tokens và /backoffice/users/:pk/tokens, Directus 404; D-221.1 token có tên được Backoffice nhận, Directus cùng DB trả 401. Parity: Directus 404 trên route mới; token có tên gọi /users/me ở Backoffice 200, ở Directus 401; static token của Directus chạy như cũ ở cả hai app; token hết hạn 401. E2E: users-tokens.spec.ts ở ba cấu hình (proxy-api: tạo, thấy giá trị một lần, gọi API bằng token, xóa, gọi lại 401; proxy-directus: card ẩn). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ, API supplement của docs có các route mới. Ngoài phạm vi: phạm vi quyền riêng cho từng token (scope, chỉ đọc, theo collection), giới hạn IP cho từng token, xoay vòng token tự động, token không gắn user (service account), thông báo trước khi token hết hạn, bỏ static token của Directus, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Hỏi nếu spec chưa rõ: tạo token có cần nhập lại mật khẩu không (đề xuất không: Directus cho đặt static token không cần mật khẩu; passkey của 029 thì cần); một request xác thực bằng token có tên có được tạo, đổi tên, xóa token khác không (đề xuất không, 403: token lộ không tự sinh thêm token; chỉ phiên đăng nhập và static token mới quản lý token); admin có được tạo token cho user khác không hay chỉ xóa (đề xuất được tạo: tài khoản dịch vụ do admin quản lý); số token tối đa mỗi user (đề xuất 20); có bắt buộc hạn không hay cho "không hết hạn" (đề xuất cho phép, mặc định của hộp thoại là 90 ngày); tạo và xóa token có ghi activity không (đề xuất không, như thu hồi phiên của 036); "lần dùng cuối" chính xác tới đâu (đề xuất: ghi nhiều nhất một lần mỗi phút cho mỗi token để không thêm một câu UPDATE vào mọi request); user có provider LDAP/SSO có tạo token được không (đề xuất có: static token của Directus cũng không phân biệt provider). Ghi "Clarifications" vào spec; D-221.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-221+)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/utils/get-accountability-for-token.ts (nhánh JWT ở :25, nhánh static token ở :44 tra directus_users.token với status active, không thấy thì InvalidCredentialsError), middleware gọi hàm này và chỗ đọc token từ header/query, apps/api/src/controllers/backoffice-sessions.controller.ts và backoffice-passkeys.controller.ts (mẫu route /backoffice/users/me/* và /backoffice/users/:pk/* chỉ admin, res.locals.cache = false), apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts (mẫu bảng không FK, system collection ẩn, xóa theo user D-207.2), apps/api/src/auth/sessions (sessionId = sha256), apps/api/src/sync/source.ts (:40 gửi Authorization Bearer tới nguồn), web: apps/web/src/modules/users/components/UserSessions.vue, UserPasskeys.vue, composables/use-sessions.ts, apps/web/src/interfaces/_system/system-token, apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en, apps/web/src/docs/api/supplement. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng (tên theo ngày viết) tạo backoffice_tokens: id uuid v4, user uuid có index, name string(255), token_hash string(64) unique (sha256 hex của token), hint string(8) (vài ký tự cuối), expires timestamp cho phép rỗng, date_created, last_used cho phép rỗng; không FK, system collection ẩn, 403 trên /items, ngoài crudSafeSystemCollections như backoffice_passkeys; dòng xóa cùng user và khi xóa user hàng loạt. 2. Dạng token: tiền tố cố định `bo_` + 32 byte ngẫu nhiên (crypto.randomBytes) mã base64url; chỉ lưu sha256 (token ngẫu nhiên đủ dài nên không cần argon2, tra bằng một câu WHERE token_hash = ?). 3. Xác thực: giữ nguyên thứ tự của DR (JWT, rồi directus_users.token); chỉ khi không thấy và token bắt đầu bằng `bo_` mới tra backoffice_tokens join directus_users (status active, expires rỗng hoặc > now), nên đường static token của DR không thêm câu query nào; kết quả dựng accountability y như nhánh static token (user, role, roles, admin, app); thêm một dấu trên accountability hoặc res.locals để route quản lý token biết người gọi dùng token có tên (clarify câu 2) mà không đổi kiểu Accountability dùng chung. 4. last_used: UPDATE có điều kiện (last_used rỗng hoặc cũ hơn ngưỡng của clarify), không chờ kết quả, lỗi chỉ ghi log. 5. Route: GET /backoffice/users/me/tokens (cũng là probe của web), POST (name, expires) trả giá trị token đúng một lần, PATCH /:id chỉ đổi name, DELETE /:id; GET, POST, DELETE dưới /backoffice/users/:pk/tokens chỉ admin_access (không admin → 403); id lạ hay của user khác → 403 như passkey và phiên; quá số tối đa → 400; mọi câu trả lời đặt res.locals.cache = false; không chạy cho share, public. Joi cho body. 6. Câu trả lời danh sách: id, name, hint, expires, date_created, last_used; không token, không token_hash. 7. Response cache dùng chung khóa theo user: request bằng token có tên dùng cùng khóa với phiên của user đó, như static token của DR; kiểm bằng parity rằng không cần guard mới. 8. Environment Sync: token có tên của admin ở nguồn chạy được (một ca trong parity profile sync hoặc unit của source.ts); state của sync không bao giờ chứa backoffice_tokens. 9. Web: use-tokens.ts (probe + list + create + rename + delete), UserTokens.vue trên recipe của card Sessions (BoTable, hộp thoại tạo với BoSelect hạn dùng, hộp thoại hiện token một lần có nút chép và cảnh báo, hộp thoại xóa, trạng thái loading/empty/lỗi, bàn phím), ẩn khi probe 404; đọc design-system trước, thiếu recipe thì ghi câu hỏi mở Q-55 chứ không tự chọn. 10. Parity tests/parity/src/auth/api-tokens.test.ts (Directus 404 theo D-221; token có tên: Backoffice 200 trên REST và GraphQL, Directus 401 theo D-221.1; static token của DR như cũ ở hai app; hết hạn, đã xóa, user suspended → 401; token không có trong body sau lần tạo, không có trong DB dưới dạng nguyên văn; không dòng activity; token có tên gọi route quản lý token → 403), dump profile bootstrap có bảng mới, normalizer bỏ backoffice_tokens như các bảng backoffice_* khác. 11. Benchmark: chạy benchmark-auth hoặc items với static token của DR trước và sau (không tệ hơn 10%), thêm một dòng Backoffice-only cho token có tên. 12. E2E apps/web-e2e/src/users-tokens.spec.ts ở ba cấu hình, allowed-paths thêm route mới. 13. Docs 033: mục mới trong guides/users.md (vi và en), ghi chú ở guide Environment Sync, route mới trong API supplement kèm en.json rồi sync-docs-api.mjs (bài học 036). Kết quả: research.md, data-model.md, contracts (OpenAPI của route /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. security: giá trị token chỉ ra đúng một lần, không vào DB nguyên văn, log, activity, revisions, response cache, state của Environment Sync; so hash không lộ thời gian; token hết hạn, đã xóa, của user không active đều 401 giống token sai; user thường không đọc hay xóa được token của người khác (403 giống nhau cho id lạ và id của người khác); token có tên không quản lý được token; route không chạy cho share, public; xóa user xóa token. api-compat: mọi endpoint ngoài /backoffice/ giống Directus, static token và JWT đi đúng đường cũ không thêm query, D-221.x ghi đủ trong bảng FR-101, Directus cùng DB không lỗi vì bảng mới, migration chạy lại được trên 7 vendor.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Chia hai lượt: lượt 1 API (migration + test chạy lại, tra token trong get-accountability-for-token + unit test, last_used, controller + unit test, xóa theo user, parity auth/api-tokens.test.ts, dump bootstrap, benchmark, bảng D-221); lượt 2 web (use-tokens, UserTokens.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Lượt 1: API (migration backoffice_tokens, tra token có tên sau static token của DR, last_used, controller /backoffice/users/me/tokens và /backoffice/users/:pk/tokens, xóa theo user, parity, bảng D-221). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 037, D-221)`. Route mới phải có mục trong apps/web/src/docs/api/supplement (backoffice.yaml + en.json) cùng commit. Chạy lint, unit API, parity auth và profile bootstrap trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/037-api-tokens khi chạy script .specify. Lượt 2: Web (use-tokens, card UserTokens sau card Sessions, hộp thoại hiện token một lần, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en) và ghi chú ở guide Environment Sync; cập nhật spec 003/015/032 ghi chú "(037: ...)"; đóng spec (Status, D-221.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất của Claude. Chủ dự án chốt ở clarify 2026-12-05, đúng như đề xuất: nhập lại mật khẩu, token có tên quản lý token
khác, admin tạo token cho user khác, hạn dùng, activity, user LDAP/SSO, số token tối đa, độ chính xác của "dùng lần cuối"
(hai dòng cuối ở clarify lần 2). Các dòng còn lại duyệt 2026-12-05 cùng plan:

| Câu hỏi                             | Đề xuất                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| Làm không                           | Có, chủ dự án chọn 2026-12-05; xong 2026-12-05, CI 47514462246                               |
| Phạm vi quyền riêng cho từng token  | Không ở 037: token chạy với đủ quyền của user                                                |
| Lưu token                           | Chỉ sha256, hiện giá trị một lần; tiền tố `bo_` để đường static token của Directus không đổi |
| Nhập lại mật khẩu khi tạo           | Không                                                                                        |
| Token có tên quản lý token khác     | Không, 403                                                                                   |
| Admin tạo token cho user khác       | Có                                                                                           |
| Số token tối đa mỗi user            | 20                                                                                           |
| Hạn dùng                            | Cho phép "không hết hạn"; mặc định của hộp thoại 90 ngày                                     |
| Activity khi tạo, xóa               | Không ghi                                                                                    |
| Độ chính xác của "dùng lần cuối"    | Ghi nhiều nhất một lần mỗi phút cho mỗi token                                                |
| User LDAP/SSO                       | Có tạo được                                                                                  |
| Token gửi tới Directus trên cùng DB | 401, ghi ở D-221.1                                                                           |

Ghi chú đưa vào spec và plan 037 (đọc code ngày 2026-12-05, chưa chạy thử):

- `get-accountability-for-token.ts`: token là JWT của Directus thì kiểm chữ ký (`:25`); không thì tra
  `directus_users.token = token` với `status = 'active'` (`:44`–`:51`), không thấy thì ném `InvalidCredentialsError`.
  Chỗ thêm nhánh token có tên là ngay trước lệnh ném đó.
- Environment Sync gửi token nguồn bằng `Authorization: Bearer` (`apps/api/src/sync/source.ts:40`). [Inference] Vì
  nguồn là Backoffice, token có tên chạy được mà không cần sửa `source.ts`; kiểm bằng test ở plan.
- Mẫu route, probe và card: `backoffice-sessions.controller.ts`, `use-sessions.ts`, `UserSessions.vue` (036),
  `backoffice-passkeys.controller.ts` (029). Mẫu bảng theo user không FK: migration `20261101A`.
- Số recipe design-system kế tiếp là Q-55 (Q-54 dùng ở 036, `design-system/docs/component-specs.md:2271`).
- [Unverified] Chỗ đọc token từ query `access_token` và từ cookie, và WebSocket (không có transport, D-17): chưa đọc,
  plan kiểm.
- [Unverified] Response cache dùng chung có phân biệt cách xác thực không: 029 ghi cache khóa theo user; plan kiểm rằng
  token có tên không cần guard riêng.
