# Contract: Tests (035)

## Unit API (`apps/api`, Vitest)

| File | Ca |
|------|-----|
| `database/backoffice-migrations/20261202A-create-password-policies.test.ts` | tạo hai bảng, hai cột, hai dòng field; chạy lại không đổi gì; bảng/cột có sẵn được giữ; dòng field trùng còn một; `version`/`name` |
| `database/backoffice-migrations/*.test.ts` có danh sách version | thêm `20261202A` |
| `auth/password-policy/rules.test.ts` | `mergeRules`: một dòng; hai dòng khác nhau từng luật (max, OR, min > 0, max, mọi regex); giá trị 0 và null là tắt; boolean `1`/`0`. `fetchPasswordRules`: policy gán trực tiếp; qua role; qua role cha; chỉ mặc định; access policy thắng mặc định; access policy có `ip_access` vẫn tính; policy công khai không tính; user LDAP → null; id trỏ tới dòng không tồn tại → bỏ qua; DB không có bảng → null; target tạo mới với `role` và `policies` |
| `auth/password-policy/check.test.ts` | `violations`: từng luật đạt và không đạt; chữ có dấu (`Ă`, `ờ`) tính hoa/thường; emoji đếm một ký tự; ký tự đặc biệt; regex có và không có `/`; regex hỏng → không sinh vi phạm (FR-060); hai regex cùng sai → một `password_regex`; nhiều vi phạm trả đủ. Bảng ca dùng chung với web |
| `auth/password-policy/history.test.ts` | `recordPasswords`: chèn khi chưa có dòng, khi hash khác dòng mới nhất, không chèn khi bằng, không chèn khi hash null; cắt còn 10 sau 15 lần; nhiều user một lần. `reusedPassword`: trùng trong N, ngoài N, dừng ở lần khớp đầu. `lastRecorded` |
| `services/users.service.test.ts` (thêm) | `createOne`, `createMany`, `updateMany` với policy: mảng lỗi đủ phần tử qua `preMutationError`, không ghi gì; regex Settings sai → đúng lỗi cũ, không kiểm tiếp; đạt → ghi và có dòng lịch sử; một mật khẩu nhiều key, một key không đạt → từ chối cả; `role` đổi trong payload dùng role mới; user LDAP không kiểm; `resetPassword`, `acceptInvite`, `registerUser` đi qua kiểm; `deleteMany` xóa lịch sử; mật khẩu không có trong lỗi |
| `services/backoffice-password-policies.service.test.ts` | tạo/sửa/đọc; `id` là UUID v4; boolean ra `true`/`false`; lỗi từng field; trùng tên (cả khi khác khoảng trắng đầu cuối); regex hỏng; xóa đặt null ở settings và mọi access policy trong cùng transaction; activity ghi |
| `controllers/backoffice-password-policies.controller.test.ts` | 401/403 cho không đăng nhập, share, không admin; CRUD admin; `cache === false` |
| `controllers/backoffice-users-password.controller.test.ts` (thêm) | GET: `expired` false khi không luật, không mật khẩu, chưa có dòng (và chèn dòng đầu), còn hạn; true khi quá hạn; hash đổi bên ngoài → chèn dòng, `expired` false; lỗi ghi nhận không làm hỏng câu trả lời; LDAP luôn false. POST: 204 khi hết hạn và cờ tắt; 403 khi cả hai tắt; vi phạm luật → mảng lỗi; sau 204 `expired` false, cờ tắt |
| `controllers/backoffice-password-rules.controller.test.ts` (hoặc cùng file controller) | chính mình 200; admin 200; người có quyền update user đó 200; người khác 403; user không tồn tại 403; `rules` null khi không luật / LDAP; `patterns` có regex Settings ở đầu |
| `sync/groups.test.ts`, `sync/diff.test.ts`, `sync/apply.test.ts`, `sync/state.test.ts` (thêm) | loại `password_policy` trong danh sách; tạo/sửa/xóa; access policy và Settings phụ thuộc password policy khi đích chưa có; thứ tự ghi trước `policy`; boolean ép kiểu; `backoffice_password_history` không có trong state |

Test có sẵn của `users.service`, `authentication.service`, `sync/*` phải xanh nguyên khi không có password policy.

## Unit web (`apps/web`, Vitest `unit` + `browser`)

| File | Ca |
|------|-----|
| `utils/password-rules.test.ts` | cùng bảng ca với `check.test.ts` của API |
| `components/PasswordRules.test.ts`, `.browser.test.ts` | `rules` null không vẽ; từng dòng hiện đúng theo luật; tick khi gõ; lịch sử "kiểm khi lưu"; chữ `sr-only`; axe sáng và tối |
| `composables/use-password-policies.test.ts`, `use-password-rules.test.ts` | 200 / 403 / 404 / lỗi mạng; một lần mỗi API URL; `refresh` |
| `modules/settings/routes/password-policies/*.test.ts`, `.browser.test.ts` | danh sách, rỗng, lỗi; form theo thứ tự mockup; lỗi máy chủ vào đúng ô; hộp thoại xóa liệt kê nơi dùng; not-found khi không có 035; axe |
| `modules/settings/routes/project/ProjectRoute.test.ts`, `policies/policies.test.ts` (thêm) | ô chọn đứng sau field mốc, `choices` đúng, `allowNone`; bị bỏ khi `available` false |
| `interfaces/input-hash/input-hash.test.ts` (thêm) | checklist chỉ ở `directus_users.password` của user có sẵn; đọc luật ở lần focus đầu; field hash khác không đổi |
| `routes/ChangePasswordRoute.test.ts` (thêm) | checklist; mô tả hết hạn; danh sách lỗi theo luật |
| `stores/user.test.ts` (thêm) | `passwordExpired` |
| `components/form/*` (thêm) | lỗi `type: password_*` dịch bằng `password_rule_*` |
| `lang/overlay.test.ts` (có sẵn) | key mới có ở cả hai overlay |

## Parity (`tests/parity/src/auth/password-policies.test.ts`)

Trong `FULL_FILES` và `REDUCED_FILES`; Postgres, MySQL, SQLite của CI.

| # | Cách | Kiểm |
|---|------|------|
| 1 | `appRequest` Directus | `/backoffice/password-policies`, `/backoffice/users/:pk/password-rules` → 404 |
| 2 | `parity()` | chưa có password policy: `POST /users`, `PATCH /users/:pk` với `password` đạt / không đạt regex Settings giống nhau |
| 3 | `parity()` | `GET /fields/directus_settings/bo_password_policy`, `GET /fields/directus_policies/bo_password_policy`, `PATCH /settings`, `PATCH /policies/:pk` với cột mới giống nhau |
| 4 | `appRequest` từng app | có policy: mật khẩu yếu → Backoffice 400 với đúng danh sách `type`; Directus 2xx (D-218.1). Mật khẩu đạt → cả hai 2xx |
| 5 | `appRequest` Backoffice | gộp: hai access policy; qua role cha; chỉ mặc định; access policy thắng mặc định; access policy có `ip_access` |
| 6 | `appRequest` Backoffice | lịch sử: dùng lại trong N → `password_history`; ngoài N → được; 15 lần đổi → 10 dòng (đếm bằng Knex của harness); admin đặt cho user khác cũng bị kiểm |
| 7 | `appRequest` + Knex | lùi `date_created` → `GET` `expired: true`, `change_required: true`; `POST` đổi → `expired: false` |
| 8 | `appRequest` hai app | đổi mật khẩu ở **Directus** → `GET` ở Backoffice: thêm một dòng lịch sử, `expired: false` (FR-037) |
| 9 | `appRequest` Backoffice | `/items/backoffice_password_policies`, `/items/backoffice_password_history` → 403; GraphQL không có hai bảng |
| 10 | `appRequest` Backoffice | xóa policy đang gán → hai cột về null (đọc lại qua `/settings`, `/policies`) |
| 11 | `appRequest` Backoffice | reset qua token, nhận lời mời, đăng ký với mật khẩu yếu → 400 theo luật |
| 12 | suite có sẵn | GraphQL introspection/SDL, OAS, `schema snapshot`, `/collections`, `/fields` xanh nguyên sau khi normalizer thêm hai tên bảng |
| 13 | log | thời gian một lần đổi mật khẩu với lịch sử đủ 10 (SC-010) |

Profile `sync` (`tests/parity/src/sync/diff.test.ts`, `apply.test.ts`): password policy tạo/sửa/xóa qua đồng bộ; access
policy trỏ tới password policy đích chưa có → kéo theo; Settings cũng vậy; state không chứa lịch sử.

`accepted-differences.ts`: D-218..D-218.5 loại `doc`. Danh sách cứng: `bootstrap/cli.test.ts` (`bo_password_policy`),
`bootstrap/cross.test.ts` (version và hai bảng), `deploy/backoffice-migrations.test.ts`, `normalizers.ts` (regex GraphQL).

## E2E (`apps/web-e2e/src`)

| Spec | `proxy-api` | `proxy-directus` | `cors` |
|------|-------------|------------------|--------|
| `settings-password-policies.spec.ts` | tạo theo mockup; lỗi đúng ô (tên trùng, History 11); sửa; chọn mặc định ở Project; gán ở access policy (sau Enforce TFA); xóa policy đang dùng; axe | không mục menu, trang not-found, không ô chọn | luồng chính |
| `users-password-policy.spec.ts` | checklist tick khi gõ ở trang user; mật khẩu yếu → lỗi dưới ô; đạt → lưu; dùng lại → lỗi lịch sử; `/change-password` có checklist; hết hạn bằng `page.route` → trang đổi với lời giải thích hết hạn | không checklist | luồng chính |
| `login-passkey.spec.ts` (029, chromium, thêm 2026-12-02) | hết hạn thật (lùi `date_created` của lịch sử trong DB của profile `web` quá Expiry Days) → đăng nhập passkey vào `/change-password` với lời giải thích hết hạn; đổi mật khẩu → vào app, tải lại vẫn ở trong (US4 kịch bản 9, FR-031) | không nút passkey | không nút passkey |

Kèm: `helpers/allowed-paths.ts`, `test-utils/fetch.ts`; spec perf của Settings thêm request của `usePasswordPolicies`.
Mọi user, role, policy test tạo trong spec và xóa ở `afterAll`.

## Docs (033)

`docs/content.test.ts`, `sync-docs-api.test.ts`, `check-brand` xanh với mục mới ở `guides/users.md` (vi, en) và các
operation mới của API supplement.

## Bổ sung khi checklist 2026-12-02

| Nơi | Ca thêm |
|-----|---------|
| `auth/password-policy/rules.test.ts` | `min_age_days` gộp lấy lớn nhất; `provider` trong payload quyết định (đổi sang `default` thì kiểm, đổi khỏi `default` thì không); `status` không ảnh hưởng |
| `auth/password-policy/check.test.ts` | regex hỏng → bỏ qua luật đó, có log `warn` không chứa mật khẩu, các luật khác vẫn ra lỗi |
| `auth/password-policy/status.test.ts` | `tooYoung` đúng theo dòng khớp hash hiện tại; hash chưa ghi nhận → false |
| `services/users.service.test.ts` | `password_min_age`: user tự đổi bị chặn; người khác đặt hộ không; reset và invite không, kể cả khi request mang phiên của chính user đó; đang bị bắt đổi (cờ, hết hạn) không; `password: null` không kiểm, không ghi lịch sử; import file vào `directus_users` với mật khẩu yếu bị từ chối |
| `services/backoffice-password-policies.service.test.ts` | `min_age_days` ngoài khoảng; không nhỏ hơn `expiry_days` (cả khi chỉ sửa một trong hai) |
| unit mới cho dấu che | `ItemsService('backoffice_password_history')` với admin trả dấu che cho `password`; export ra file và thao tác đọc item của flow trên bảng này không chứa hash; ghi lịch sử không sinh activity hay revision |
| `sync/*` | `min_age_days` đi theo dòng password policy |
| parity `auth/password-policies.test.ts` | Min Age: tự đổi lần hai trong ngày 400 `password_min_age`, admin đặt hộ 2xx; flow đặt mật khẩu yếu bị từ chối; `/utils/export/backoffice_password_history` của admin không chứa hash |
| web `PasswordRules`, trang item | dòng thông tin Min Age; ô `min_age_days` trong form, lỗi dưới ô |
| E2E `settings-password-policies.spec.ts` | ô Min Age Days đứng sau Expiry Days; Min Age không nhỏ hơn Expiry báo lỗi dưới ô |
| `accepted-differences.ts` | thêm D-218.5 (`doc`) |

## Bổ sung khi analyze 2026-12-02

Tên file theo tasks.md: `auth/password-policy/status.test.ts` (trạng thái: cờ, hết hạn, tuổi tối thiểu),
`auth/password-policy/conceal.test.ts` (dấu che), bảng ca chung `tests/fixtures/password-rules/cases.json`.

| Nơi | Ca thêm hoặc sửa |
|-----|------------------|
| `auth/password-policy/history.test.ts` | `recordPasswords` chỉ ghi cho user `provider = default`; với `previous`: chèn hash cũ (nếu chưa ghi nhận) rồi hash mới; `reusedPassword` tính hash hiện tại là mật khẩu gần nhất dù chưa có dòng, và không ghi gì |
| `auth/password-policy/check.test.ts` | sau một lần `assertPasswordRules` ném lỗi, số dòng của `backoffice_password_history` không đổi (FR-019) |
| `services/users.service.test.ts` | lần lưu bị từ chối không ghi gì kể cả lịch sử; user không local được đặt mật khẩu không có dòng lịch sử; gán password policy không bật cờ của 034 và không làm mật khẩu đang có bị từ chối khi đăng nhập (FR-036); Min Age: user vừa được admin đặt mật khẩu tự đổi → bị chặn; lùi mốc → đổi được; tự đổi lần nữa → bị chặn |
| `controllers/backoffice-users-password.controller.test.ts` | phiên passkey (`directus_sessions.bo_passkey`) của user hết hạn vẫn nhận `change_required: true` (FR-031); hash bị sửa thẳng bằng Knex như lệnh `users passwd` làm → `GET` ghi nhận một dòng và `expired` false (FR-022) |
| parity `auth/password-policies.test.ts` | D-218.1 thêm ba đường: `PATCH /users` với `keys`, `POST /utils/import/directus_users`, flow có thao tác cập nhật `directus_users` (Backoffice từ chối, Directus nhận); Min Age theo ba bước ở dòng trên, dùng Knex để lùi mốc; ca #13 kiểm thời gian dưới 5 giây (SC-010) |
| `sync/diff.test.ts`, parity `sync/diff.test.ts` | lý do `sync_duplicate_name` |
| web | chuỗi `sync_duplicate_name`; trang danh sách: blank state, dòng mở bằng Enter và Space; trang item: nút lưu và xóa ở page header; toast sau khi lưu, xóa |
| kiểm tay (quickstart mục 7) | hai field uuid ở Directus app: vị trí cuối form, nhãn theo ngôn ngữ, Data Model không ghi "Database Only" (FR-049); kết quả ghi vào research |

## Bổ sung 2026-12-24 (chủ dự án: mọi ô của form có ghi chú, FR-039)

| Nơi | Ca thêm |
|-----|---------|
| `modules/settings/routes/password-policies/PasswordPolicyItemRoute.test.ts` | cả mười hai ô có `note`: key có trong overlay, chữ hiện dưới ô, `aria-describedby` của ô chứa id của ghi chú; bỏ câu kiểm cũ "`lockout_attempts` không có note" |
| `modules/settings/routes/password-policies/PasswordPolicyItemRoute.browser.test.ts` (ca lỗi của máy chủ) | ô đang có lỗi vẫn hiện ghi chú, `aria-describedby` chứa cả ghi chú và lỗi; axe sáng và tối của ca này và của ca trang sửa chạy trên form có ghi chú |
| E2E `settings-password-policies.spec.ts` (ca tạo theo mockup) | ghi chú của Min Length và của Temporary Lockout After Failed Logins hiện dưới ô |
