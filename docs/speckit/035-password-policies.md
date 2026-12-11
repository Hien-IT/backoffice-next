# 035: Password policy chi tiết theo hệ thống và theo access policy

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: `/speckit.specify` chạy 2026-12-02 (6 user story, FR-001..FR-054 (FR-055, FR-056 thêm khi clarify), SC-001..SC-013, D-218..D-218.4 chờ
duyệt, checklist requirements đạt; hai marker NEEDS CLARIFICATION chủ dự án trả lời ngay: CLI `users passwd` giữ như
Directus, admin đặt mật khẩu cho user khác có kiểm trùng lịch sử); `/speckit.clarify` chạy 2026-12-02 (5 câu, chủ dự
án chọn cả năm đề xuất: lịch sử ghi cho mọi user local và giữ 10 tính cả mật khẩu hiện tại, access policy có giới hạn IP
vẫn được gộp, hạn của user chưa có lịch sử tính từ lần ghi nhận đầu, Environment Sync kéo password policy và hai chỗ
gán (FR-055, FR-056 mới), phiên passkey cũng bị đưa sang trang đổi khi hết hạn; chưa hỏi, giữ mặc định và duyệt cùng
plan: định nghĩa ký tự đặc biệt và chữ hoa/thường, gán hoặc rút ngắn Expiry Days làm mật khẩu quá hạn ngay);
`/speckit.plan` chạy 2026-12-02 (research R1–R12, data-model, contracts api/web/tests, quickstart; luật hiệu lực tính
bằng Knex theo user đích vì `fetchPolicies` luôn lọc IP, không cache; ba lời gọi mới trong `UsersService`, lỗi là mảng
`FAILED_VALIDATION` với `type` `password_*`; lịch sử là bản sao chuỗi hash, 10 lần `argon2.verify` đo 272 ms trên máy
dev; route mới `GET /backoffice/users/:pk/password-rules`; đồng bộ 032 thêm loại dòng `password_policy` của nhóm
`access`; checklist vẽ trong interface `input-hash`; ba lượt thay cho hai; Constitution Check XII ghi "chưa đủ, có
điều kiện": chưa đọc hết `component-specs.md` và `layout-patterns.md`). Chủ dự án duyệt 2026-12-02 ("Duyệt như đề xuất"): D-218..D-218.4 và
15 điểm của `plan.md` (gồm recipe Q-52 và bảng chuỗi); giới hạn 4, 5 và icon mục menu xác nhận khi checklist;
`/speckit.checklist` chạy 2026-12-02 (security 41 mục, api-compat 26 mục, 23 phát hiện đã sửa; chủ dự án chốt cùng
ngày ba điểm đổi thiết kế: cột hash của lịch sử được đánh dấu che bằng field hệ thống `special: conceal`, regex đang
lưu mà không dựng được thì bỏ qua riêng luật đó, thêm luật Min Age Days (FR-057 đến FR-059: chỉ khi user tự đổi và
không đang bị bắt đổi); thêm D-218.5 cho hai bảng `backoffice_*`, FR-060, giới hạn 9 đến 11, research R13);
`/speckit.tasks` chạy 2026-12-02 (81 task, ba lượt: lượt 1 API lõi T001–T041, lượt 2 đồng bộ 032 và docs API T042–T051,
lượt 3 web T052–T081; 37 task [P]; 14 điểm [Inference] đều có task kiểm; bốn điểm dừng để hỏi chủ dự án: T002 dấu che,
T040 suite có sẵn đỏ, T052 recipe mâu thuẫn, T063 ô chọn); `/speckit.analyze` chạy 2026-12-02 (39 phát hiện: 1
CRITICAL, 6 HIGH, 22 MEDIUM, 10 LOW; chủ dự án chọn sửa tất cả: đọc nốt design-system nên Constitution Check XII đạt;
kiểm mật khẩu chỉ đọc và lịch sử ghi sau khi lưu; Min Age Days tính từ dòng khớp hash hiện tại, bất kể ai đặt; thêm
ca parity cho `PATCH /users` hàng loạt, import, flow; `sync_duplicate_name` duyệt; câu chữ cũ; research R14). `/speckit.implement` xong 2026-12-02 (ba lượt trên
`main`, fc534901, 1d60160a, b0a21800, sửa sau CI tới d5603c1a; CI 46771386223 xanh; spec Implemented). Soạn 2026-12-02 từ yêu cầu của chủ dự án (mở rộng "Auth Password Policy" của Settings
thành policy chi tiết theo mockup: Name, Min Length, Require Uppercase/Lowercase/Number/Special, Expiry Days, Password
History Count, Regex; áp cho cả hệ thống hoặc theo access policy như `enforce_tfa`); chủ dự án trả lời 7 câu và thêm giới
hạn lịch sử 10 cùng ngày (bảng cuối mục); các điểm ghi "đề xuất" chưa duyệt. Thư mục: `specs/035-password-policies/`.
Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (chạm `UsersService` và luồng đặt mật
khẩu) chạy `/speckit.implement` ở effort xhigh. Khác biệt API ghi theo Nguyên tắc X từ D-218; recipe design-system mới
từ Q-52. Không dependency mới, không biến môi trường mới (đề xuất). [Inference] Không sửa constitution: bảng
`backoffice_*`, cột `bo_*` và dòng `directus_fields` của chúng đi qua migration riêng (Nguyên tắc II từ 3.2.0); kiểm lại
ở Constitution Check của plan.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 chỉ có một regex `directus_settings.auth_password_policy`. Regex này giữ nguyên và Backoffice vẫn kiểm
  (chốt 2026-12-02: kiểm cả hai).
- Directus app trên DB chung không đọc password policy mới: đặt mật khẩu ở domain Directus chỉ qua regex cũ, không ghi
  lịch sử, không tính hết hạn. Backoffice phát hiện lần đổi đó bằng so hash khi user mở app Backoffice (chốt
  2026-12-02); độ mạnh và trùng lịch sử của lần đổi đó không kiểm được (D-218.x loại `doc`).
- Directus thấy thêm cột `bo_*` trên `directus_settings`, `directus_policies` và dòng `directus_fields` của chúng, nên
  form Settings và form policy của Directus app cũng hiện ô chọn; giá trị đặt ở đó vẫn có hiệu lực ở Backoffice.
- Route mới chỉ có dưới `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus sẽ bị sửa** (đề xuất; mỗi chỗ ghi comment `Backoffice (spec 035, D-218)` theo Nguyên tắc IX):
`apps/api/src/services/users.service.ts` (`checkPasswordPolicy` và bốn chỗ gọi), `apps/api/src/services/policies.service.ts`
và `settings` (xóa policy thì gỡ gán), web `modules/settings/routes/policies`, `modules/settings/routes/project`,
`modules/users/routes/UserItemRoute.vue`, `routes/ChangePasswordRoute.vue`, `router/guard.ts`. Sửa code của 034:
`backoffice-users-password.controller.ts` (`GET` trả thêm luật và trạng thái hết hạn, `POST` cũng chạy khi hết hạn).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/035-password-policies và đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Feature 035: password policy chi tiết cho Backoffice. Bối cảnh: Directus 11.17.4 chỉ có một regex directus_settings.auth_password_policy (None/Weak/Strong/Custom), kiểm ở UsersService.checkPasswordPolicy; đây là tính năng chỉ của Backoffice (như 022, 029, 034). Mục tiêu: 1. Admin tạo, sửa, xóa nhiều password policy có tên trong Settings. Mỗi policy gồm: Name (bắt buộc, duy nhất), Min Length, Require Uppercase, Require Lowercase, Require Number, Require Special, Expiry Days, Password History Count (0 đến 10), Regex (tùy chọn). Số để trống hoặc 0 = tắt luật đó. 2. Gán: Settings chọn một policy mặc định cho toàn hệ thống; mỗi access policy (directus_policies) chọn được một password policy, ô chọn đặt cạnh Enforce TFA. Chỉ áp cho user local (provider = default). 3. Luật hiệu lực của một user: nếu có access policy (gán trực tiếp hoặc qua role) có password policy thì gộp các policy đó theo từng luật, lấy giá trị chặt nhất (min length lớn nhất, require = OR, expiry ngắn nhất, history lớn nhất, mọi regex đều phải khớp); policy mặc định chỉ dùng khi không access policy nào của user có password policy. 4. Kiểm ở mọi chỗ Backoffice đặt mật khẩu: tạo user, sửa user (một hay nhiều), reset mật khẩu, nhận lời mời, POST /backoffice/users/me/password của 034; luật tính theo user được đặt mật khẩu, không theo người gọi. Regex auth_password_policy của Directus giữ nguyên và vẫn được kiểm; password policy là lớp kiểm thêm. API trả một lỗi cho mỗi luật vi phạm; app hiện bằng en-US và vi-VN. 5. Lịch sử: mật khẩu mới không được trùng N mật khẩu gần nhất của user (N = Password History Count, tối đa 10; form và API từ chối giá trị lớn hơn 10). Mỗi user lưu tối đa 10 bản ghi lịch sử, bản cũ nhất bị xóa khi ghi bản thứ 11; chỉ lưu hash, không ai đọc được qua API; xóa user thì xóa lịch sử. 6. Hết hạn: quá Expiry Days kể từ lần đổi gần nhất thì app Backoffice đưa user sang trang /change-password của 034 cho tới khi đổi; API không chặn (như D-217.2, giới hạn đã chấp nhận). 7. Mật khẩu đang có: không kiểm lại, không bắt đổi khi policy được gán hoặc siết; luật áp từ lần đặt mật khẩu kế tiếp. 8. Mật khẩu đổi không qua API Backoffice (Directus app trên DB chung, CLI): khi user mở app Backoffice, nếu hash hiện tại khác bản ghi lịch sử mới nhất thì ghi nhận và tính lại hạn từ lúc đó; độ mạnh và trùng lịch sử của lần đổi đó không kiểm được. 9. Xóa một password policy đang được gán: xóa và gỡ gán ở Settings và mọi access policy; hộp thoại xóa nói rõ nơi đang dùng. 10. Web: trang quản lý password policy trong Settings (danh sách + form theo mockup của chủ dự án); ô chọn policy mặc định ở Settings > Project cạnh Auth Password Policy; ô chọn trên form access policy; dưới ô mật khẩu ở trang user và ở /change-password có checklist các luật đang áp cho user đó, tick từng luật khi gõ (luật độ mạnh kiểm ở trình duyệt, lịch sử do API kiểm khi gửi); checklist cần recipe mới trong design-system (Nguyên tắc XII: không tự chọn, ghi câu hỏi mở từ Q-52). Khi API là Directus thì ẩn trang quản lý, các ô chọn và checklist. Dữ liệu: bảng và cột mới là của Backoffice (backoffice_*, bo_* kèm dòng directus_fields) qua migration riêng (Nguyên tắc II: chỉ up, chạy trên 7 vendor, chạy lại được); route mới dưới /backoffice/ (Directus 404). Khác biệt với Directus ghi từ D-218, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): route /backoffice/ mới; lỗi đặt mật khẩu ở /users khi vi phạm password policy (Directus 200/204); Directus app không đọc policy (doc). Parity: Directus 404 trên route mới, đặt mật khẩu qua /users giống nhau ở hai app khi không có password policy nào, dump bảng ở profile bootstrap có bảng và cột mới. E2E ở ba cấu hình. Trang hướng dẫn của docs (033) có mục mới ở hai ngôn ngữ. [NEEDS CLARIFICATION] CLI `users passwd` giữ như Directus (ghi thẳng hash, bỏ qua mọi policy) hay kiểm policy. [NEEDS CLARIFICATION] Admin đặt mật khẩu cho user khác có kiểm trùng lịch sử của user đó không. Ngoài phạm vi: khóa tài khoản sau N lần sai (đã có auth_login_attempts), idle timeout, user LDAP/SSO, chặn ở API khi hết hạn, chặn trên Directus app, gửi email báo sắp hết hạn.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Bỏ qua được (chốt 2026-12-02): cách gộp, chặn hết hạn chỉ ở app, kiểm cả regex DR, không kiểm lại mật khẩu đang có, xóa thì gỡ gán, phát hiện đổi bên ngoài bằng hash, checklist tick khi gõ, lịch sử tối đa 10, CLI users passwd giữ như DR, admin đặt mật khẩu cho user khác có kiểm trùng lịch sử. Hỏi (sáu mặc định "chờ clarify" ở Assumptions của spec): 1. 10 bản ghi lịch sử có tính mật khẩu hiện tại không, và có ghi lịch sử cho mọi user local dù Count của policy nhỏ hơn hoặc không có policy không (đề xuất: tính cả hiện tại, luôn ghi và giữ 10 để tăng Count có hiệu lực ngay). 2. Access policy có giới hạn IP (ip_access) có được tính khi gộp luật không (đề xuất có: luật mật khẩu không phụ thuộc IP của request). 3. User chưa có bản ghi lịch sử nào thì hạn tính từ đâu (đề xuất: từ lần đầu app Backoffice ghi nhận hash, không hết hạn ngay). 4. Environment Sync của 032 có kéo password policy và phần gán không (đề xuất có, thuộc nhóm access và settings; lịch sử không bao giờ đi theo). 5. Phiên passkey của 029 có bị đưa sang trang đổi khi hết hạn không (đề xuất có, như cờ của 034). Nếu còn lượt: Require Special là ký tự nào (đề xuất mọi ký tự không phải chữ, số, khoảng trắng); chữ hoa/thường có tính chữ có dấu không (đề xuất có, theo Unicode); gán hoặc rút ngắn Expiry Days làm mật khẩu đang dùng quá hạn ngay có chấp nhận không (giới hạn 6 ở Assumptions). Ghi "Clarifications" vào spec; D-218.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-218+ và recipe Q-52)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/users.service.ts (checkPasswordPolicy và bốn chỗ gọi: createOne, createMany, updateMany, resetPassword), apps/api/src/controllers/backoffice-users-password.controller.ts (GET/POST của 034), apps/api/src/permissions/lib/fetch-policies.ts và permissions/modules/fetch-accountability-policy-globals (cách enforce_tfa gộp theo policy của user), apps/api/src/services/policies.service.ts, apps/api/src/cli/commands/users/passwd.ts, apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts (mẫu bảng backoffice_* ẩn, không FK, xóa theo user) và 20261201A-add-password-change-required.ts (mẫu cột bo_* + dòng directus_fields), apps/api/src/services/backoffice-sync.service.ts (nhóm access và settings của 032), libs/system-data/src/fields/settings.yaml (auth_password_policy) và policies.yaml (enforce_tfa), web: apps/web/src/modules/settings/routes/{policies,project,presets}, apps/web/src/routes/ChangePasswordRoute.vue, apps/web/src/router/guard.ts, apps/web/src/stores/user.ts, apps/web/src/modules/users/routes/UserItemRoute.vue, design-system/docs/component-specs.md (recipe Q-49, Q-51). Quyết định kỹ thuật cần ghi ở plan: 1. Migration (tên theo ngày làm, ví dụ 20261202A): bảng backoffice_password_policies (id uuid v4, name unique, min_length, require_uppercase, require_lowercase, require_number, require_special, expiry_days, history_count, regex, date_created) và backoffice_password_history (id, user, password hash, date_created; index theo user), cột bo_password_policy trên directus_settings và directus_policies kèm dòng directus_fields; hai bảng là system collection ẩn của Backoffice, 403 trên /items, thêm vào danh sách bo_* của tests/parity bootstrap/cli.test.ts. 2. Hàm tính luật hiệu lực của một user (policy trực tiếp + qua cây role, gộp chặt nhất, rơi về mặc định), có cache hay không và xóa cache khi nào. 3. checkPasswordPolicy nhận user đích: kiểm regex DR như cũ rồi kiểm luật Backoffice; định dạng lỗi theo từng luật (FailedValidationError như DR hay mã riêng) và cách web dịch. 4. Lịch sử: ghi ở đâu trong luồng đặt mật khẩu để cùng transaction; kiểm trùng bằng argon2 verify với tối đa 10 hash (đo thời gian, ghi vào research); cắt còn 10 bản ghi; regex của policy do admin viết: kiểm hợp lệ khi lưu, cùng mức rủi ro ReDoS với regex DR. 5. Hết hạn: GET /backoffice/users/me/password trả thêm luật hiệu lực và trạng thái hết hạn, cũng là nơi so hash để phát hiện đổi bên ngoài; POST của 034 hiện 403 khi cờ tắt, phải chạy được khi hết hạn; guard web dùng chung nhánh /change-password. 6. Route admin /backoffice/password-policies (CRUD qua ItemsService như BackofficePermissionsService của 025 hay controller riêng); xóa thì gỡ gán trong cùng transaction. 7. Web: trang Settings mới (danh sách + form, probe 404 thì ẩn như use-environment-sync), ô chọn ở Project và ở form policy, component checklist dùng chung cho UserItemRoute và ChangePasswordRoute, recipe Q-52. 8. 032 (clarify câu 4): thêm password policy vào TABLE_KINDS/readState/diff/apply của apps/api/src/sync (nhóm access hay nhóm riêng, khóa ghép dòng theo id hay theo name, policy được gán là phụ thuộc), lịch sử không bao giờ vào state. 9. Parity tests/parity/src/auth/password-policies.test.ts, bảng D-218 theo FR-101, dump profile bootstrap, normalizer bỏ backoffice_*. 10. E2E apps/web-e2e/src/settings-password-policies.spec.ts và users-password-policy.spec.ts ở ba cấu hình. 11. Docs 033: trang hướng dẫn mới hoặc mục mới trong guides/users.md (vi và en), supplement API cho route /backoffice/ mới. Kết quả: research.md, data-model.md, contracts (api, web, tests), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. security: luật tính theo user được đặt mật khẩu ở mọi đường (create, update một và nhiều, reset, invite, POST /backoffice/users/me/password); hash lịch sử không đọc được qua /items, GraphQL, export, sync hay log; lịch sử xóa theo user; user thường không tự gán hay gỡ password policy; user không đọc được luật của user khác; regex sai không làm hỏng mọi lần đặt mật khẩu; user LDAP/SSO không bị kẹt ở trang đổi; hết hạn không khóa admin cuối cùng khỏi app; API không chặn khi hết hạn được ghi là giới hạn. api-compat: không có password policy nào thì mọi endpoint giống Directus; D-218.x ghi đủ trong bảng FR-101; migration chạy lại được trên 7 vendor; dòng directus_fields hiện đúng ở cả hai app; Directus chạy bình thường trên DB có bảng và cột mới.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Chia ba lượt theo research R12: lượt 1 API lõi (migration 20261202A + test chạy lại, đăng ký hai collection hệ thống và field hệ thống có dấu che cho cột hash của lịch sử (task đầu: kiểm cách gắn theo research R13, không gắn được thì dừng và báo), auth/password-policy/{rules,check,history}.ts kể cả Min Age Days và regex hỏng + unit test với bảng ca dùng chung, ba lời gọi trong UsersService và ghi/xóa lịch sử, service + controller /backoffice/password-policies, GET /backoffice/users/:pk/password-rules, GET/POST /backoffice/users/me/password mở rộng, parity auth/password-policies.test.ts, danh sách cứng của bootstrap/deploy/normalizer, accepted-differences D-218..D-218.4); lượt 2 đồng bộ 032 (loại dòng password_policy, phụ thuộc từ access policy và Settings, booleans, unit sync/*, parity profile sync, chuỗi sync_kind_password_policy) + API supplement của docs; lượt 3 web (đọc các mục design-system còn thiếu trước, composable, trang Settings, hai ô chọn, checklist + recipe Q-52 sau khi design owner duyệt, lỗi theo luật, hết hạn, strings en-US/vi-VN, unit + browser, E2E ba cấu hình, a11y, docs vi và en). Mỗi điểm [Inference] ở bảng cuối research.md có một task kiểm. Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Lượt 1: API lõi (migration, luật hiệu lực, kiểm khi đặt mật khẩu, lịch sử, hết hạn ở GET/POST /backoffice/users/me/password, route /backoffice/password-policies và /backoffice/users/:pk/password-rules, parity, bảng D-218; API không chặn request của user hết hạn). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 035, D-218)`. Chạy lint, unit API, parity auth và password-policies trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Lượt 2: đồng bộ 032 (loại dòng password_policy của nhóm access trong apps/api/src/sync, phụ thuộc từ access policy và Settings, ép kiểu boolean, lịch sử không bao giờ vào state) với unit sync/* và parity profile sync; API supplement của docs (backoffice.yaml, en.json, sync-docs-api.mjs). Comment theo Nguyên tắc IX. Commit thẳng main khi CI của commit trước xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/035-password-policies khi chạy script .specify. Lượt 3: Web (đọc trước các mục Input, Select, Table, Modal, Card của component-specs.md và §8, §12 của layout-patterns.md; trang Settings password policy, ô chọn ở Project và form policy, checklist ở trang user và /change-password, guard hết hạn, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs vi và en; cập nhật spec 015/016/034 ghi chú "(035: ...)"; đóng spec (Status, D-218.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-02):

| Câu hỏi                        | Chốt                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Phạm vi gán                    | Policy có tên; một mặc định ở Settings, một trên mỗi access policy như `enforce_tfa`; chỉ user local    |
| Gộp nhiều policy               | Chặt nhất theo từng luật giữa các access policy của user; mặc định chỉ dùng khi không cái nào gán       |
| Hết hạn chặn ở đâu             | Chỉ app Backoffice, qua `/change-password` của 034; API không chặn                                      |
| Regex `auth_password_policy`   | Giữ nguyên, kiểm cả hai                                                                                 |
| Mật khẩu đang có               | Chỉ kiểm ở lần đặt kế tiếp; không bắt đổi khi gán hay siết policy                                       |
| Xóa policy đang được gán       | Xóa và gỡ gán                                                                                           |
| Đổi không qua API Backoffice   | Phát hiện bằng so hash khi user mở app; ghi lịch sử và tính lại hạn từ lúc đó                           |
| Hiển thị luật ở ô mật khẩu     | Checklist tick khi gõ                                                                                   |
| Giới hạn lịch sử               | Password History Count tối đa 10; mỗi user lưu không quá 10 bản ghi                                     |
| CLI `users passwd`             | Giữ như Directus, không kiểm policy; lần đổi được phát hiện bằng so hash                                |
| Admin đặt cho user khác        | Có kiểm trùng lịch sử của user đó                                                                       |
| Ghi lịch sử (clarify câu 1)    | Mọi user local, giữ 10 bản ghi gần nhất, tính cả mật khẩu hiện tại                                      |
| Policy có giới hạn IP (câu 2)  | Vẫn được gộp; luật không phụ thuộc IP của request                                                       |
| Mốc tính hạn (câu 3)           | Từ lần đầu Backoffice ghi nhận mật khẩu hiện tại; không ai hết hạn ngay                                 |
| Environment Sync 032 (câu 4)   | Kéo password policy và hai chỗ gán; policy được gán là phụ thuộc; lịch sử không bao giờ đi theo         |
| Phiên passkey khi hết hạn (câu 5) | Vẫn bị đưa sang trang đổi, như cờ của 034                                                            |
| Hash lịch sử (checklist)       | Đánh dấu che như `directus_users.password`; extension của admin và bảng được Directus quản lý là giới hạn |
| Regex đang lưu bị hỏng (checklist) | Bỏ qua riêng luật đó, ghi log                                                                       |
| Đổi liên tiếp để quay lại mật khẩu cũ (checklist) | Thêm Min Age Days: chỉ khi user tự đổi và không đang bị bắt đổi                      |

Ghi chú đưa vào spec và plan 035 (đọc code ngày 2026-12-02, chưa chạy thử):

- `checkPasswordPolicy` (`apps/api/src/services/users.service.ts:95`) chỉ nhận danh sách mật khẩu, không biết user đích;
  gọi ở `:175`, `:207`, `:255`, `:549`. Luật theo user thì hàm phải nhận thêm user (hoặc role/policies của payload khi
  tạo mới).
- CLI `apps/api/src/cli/commands/users/passwd.ts` ghi hash thẳng bằng knex, không gọi `checkPasswordPolicy`.
- `enforce_tfa`: field ở `libs/system-data/src/fields/policies.yaml:56`; API gộp ở
  `permissions/modules/fetch-accountability-policy-globals`; web đọc ở `apps/web/src/router/guard.ts:99`.
- `auth_password_policy`: `libs/system-data/src/fields/settings.yaml:113` (select-dropdown, `allowOther`).
- Migration riêng hiện có: `20261026A`, `20261028A`, `20261101A`, `20261103A`, `20261201A`.
- `POST /backoffice/users/me/password` của 034 trả 403 khi cờ tắt (`backoffice-users-password.controller.ts:63`); hết
  hạn cần đường đổi này nên điều kiện phải mở rộng.
- [Inference] Kiểm trùng lịch sử là một lần argon2 verify cho mỗi hash cũ, tối đa 10 lần mỗi lần đặt mật khẩu; chưa đo.
- 032: `readState` (`apps/api/src/sync/state.ts:40`–`:49`, `:91`–`:104`) đọc dòng Settings và dòng access policy với
  mọi cột có trong schema, nên hai cột gán tự đi theo sync; password policy là bảng mới nên phải thêm vào
  `TABLE_KINDS`/diff/apply (clarify câu 4). [Inference] chưa đọc `columnsOf`, phần diff và apply; kiểm ở plan.
- Field `bo_*` mới trên `directus_*` phải thêm vào danh sách của `tests/parity` `bootstrap/cli.test.ts` (bài học 034).
