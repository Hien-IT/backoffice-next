# Research: Password policy chi tiết theo hệ thống và theo access policy (035)

Đọc code ngày 2026-12-02, chưa chạy thử (trừ phép đo ở R4). Mục ghi [Inference] là suy ra từ code và PHẢI có test xác
nhận ở task. Không dependency mới.

## R1. Migration `20261202A`: hai bảng, hai cột, hai dòng field

- **Decision**: một file `apps/api/src/database/backoffice-migrations/20261202A-create-password-policies.ts` (tên theo
  ngày làm lượt 1), theo mẫu `20261101A` (bảng + cột + dòng field trong một migration):
  - `backoffice_password_policies` và `backoffice_password_history` như [data-model.md](./data-model.md): `hasTable` →
    `createTable` trong try/catch, lỗi bị nuốt nếu bảng đã có (race không khóa).
  - `directus_settings.bo_password_policy`, `directus_policies.bo_password_policy`: `hasColumn` → `alterTable` thêm
    `table.uuid(...)` nullable, cùng mẫu try/catch.
  - Hai dòng `directus_fields` (`interface: input`, `width: half`, translations là chuỗi JSON như `20261201A`), chèn nếu
    chưa có, rồi xóa dòng trùng giữ id nhỏ nhất.
  - Đăng ký trong `index.ts` (`BACKOFFICE_MIGRATIONS`).
- **Bảng là collection hệ thống ẩn**: thêm hai tên vào `libs/system-data/src/collections/collections.yaml` (`hidden:
  true`) như `backoffice_passkeys` (`:136`–`:145`); `isSystemCollection` trả true nên `/items/<bảng>` 403
  (`items.controller.ts:41`). Các danh sách phải thêm hai tên (theo các chỗ của `backoffice_passkeys`):
  `apps/web/src/stores/collections.ts:36` (`COLLECTIONS_DENY_LIST`),
  `apps/web/src/modules/settings/routes/data-model/CollectionsRoute.vue:90`, `:98`,
  `apps/api/src/services/graphql/schema/index.ts:52`–`:54` (`SYSTEM_DENY_LIST`).
- **Không cột ngày ở bảng policy**: prompt plan đề xuất `date_created`; bỏ vì không chỗ nào đọc và nó làm hai môi trường
  lệch nhau khi so ở đồng bộ 032 (phải thêm vào `ignore`). Danh sách sắp theo `name`.
- **`id` của lịch sử là `increments`**: thứ tự ghi là thứ tự `id`, không phụ thuộc độ phân giải của timestamp giữa các
  vendor; `directus_activity` đã dùng `increments` trên 7 vendor.
- **`regex` là `text`**: regex "strong" của Settings đã dài 80 ký tự; không so sánh, không index trên cột này.
- **Dòng field `interface: input`, không ẩn**: Directus app hiện ô uuid ở cuối form Settings và form access policy
  (D-218.3), giá trị gõ ở đó có hiệu lực. Không tạo `directus_relations`: bảng đích là bảng chưa quản lý ở Directus, một
  relation tới nó làm Directus app lỗi khi dựng form [Inference: không thử; không làm nên không cần thử].
- **Alternatives**: hai migration (bảng rồi cột) - thêm một version mà không lợi gì; lưu luật dạng JSON trong
  `directus_settings`/`directus_policies` - không có policy đặt tên dùng lại được (trái mockup); FK tới
  `directus_users`/bảng policy - các bảng `backoffice_*` trước không có FK, xóa làm ở service.

## R2. Luật hiệu lực của một user

- **Hiện trạng**: `fetchPolicies` (`apps/api/src/permissions/lib/fetch-policies.ts:12`) tính cho người gọi, có cache theo
  `{roles, user, ip}` và luôn lọc theo IP: policy có `ip_access` bị bỏ khi `ip` null
  (`permissions/utils/filter-policies-by-ip.ts:14`–`:16`). Không có tùy chọn bỏ lọc.
- **Decision**: không dùng `fetchPolicies`. Module mới `apps/api/src/auth/password-policy/rules.ts`:
  - `fetchPasswordRules(target, { knex, schema })` với `target = { user?: string; role?: string | null; policies?:
    string[]; provider?: string | null }`.
  - User có sẵn: đọc `role`, `provider` của user; `fetchRolesTree(role, { knex })`
    (`permissions/lib/fetch-roles-tree.ts:8`) cho role và các role cha; một câu Knex: `directus_access` join
    `directus_policies` với `access.user = <user>` hoặc `access.role in (<roles>)`, lấy `bo_password_policy` khác null;
    rồi đọc các dòng `backoffice_password_policies` theo id.
  - Không dòng nào → đọc `directus_settings.bo_password_policy` và dòng nó trỏ tới.
  - Gộp bằng hàm thuần `mergeRules(rows)` ([data-model.md](./data-model.md)); `patterns` thêm regex
    `auth_password_policy` của Settings ở đầu khi kết quả khác null.
  - `provider` khác `default` → null (FR-011).
- **Không cache**: hàm chỉ chạy khi đặt mật khẩu và ở hai `GET` của app (một lần mỗi lần tải app, một lần khi mở ô mật
  khẩu); 3–4 câu `select` theo khóa. Không cache thì không có việc xóa cache khi sửa policy, gán, đổi role, và không có
  state giữa các replica (Nguyên tắc VII).
- **Khi DB chưa có bảng** (DB test của unit, DB Directus chưa chạy migration riêng): kiểm bằng SchemaOverview
  (`'backoffice_password_policies' in schema.collections` và field `bo_password_policy`), không tốn câu SQL; thiếu thì
  trả null, như 024 coi thiếu cột là "hiện".
- **Tạo user**: chưa có dòng user; `target.role` = `data.role` nếu là chuỗi, `target.policies` = các `policies[].policy`
  là chuỗi. Role hay access policy tạo lồng trong cùng payload không có id → không tính (giới hạn, xem plan).
- **Sửa user**: `data.role` có trong payload (chuỗi hoặc null) thì dùng thay role đang lưu. Thay đổi `policies` lồng
  trong cùng payload không tính: phải diễn giải cú pháp `create/update/delete` của o2m trước khi ghi; luật mới áp từ lần
  đặt kế tiếp. Spec đang ghi "luật tính theo role và access policy sau lần lưu đó" → sửa câu chữ (plan, điểm 4).
- **Alternatives**: gọi `fetchPolicies` với IP giả - không có giá trị IP nào qua được mọi `ip_access`; thêm tham số bỏ
  lọc vào `fetchPolicies` - sửa code port và khóa cache dùng chung với Directus; cache riêng - thêm việc xóa cache ở năm
  chỗ ghi.

## R3. Kiểm khi đặt mật khẩu

- **Hiện trạng**: `checkPasswordPolicy(passwords)` (`users.service.ts:95`) chỉ nhận mật khẩu; gọi ở `createOne` `:175`,
  `createMany` `:207`, `updateMany` `:255`, `resetPassword` `:549`. `resetPassword` (`:570`) và `acceptInvite` (`:408`)
  rồi gọi `updateOne` → `updateMany`, nên mật khẩu của hai đường này đi qua `updateMany` một lần nữa. `registerUser`
  gọi `createOne` với `role: publicRegistrationRole` [Inference: đọc dòng `:450`, chưa đọc cả hàm]. Lỗi được gán vào
  `opts.preMutationError` và `ItemsService` ném trước khi ghi (`items.service.ts:190`, `:790`, `:1119`).
- **Decision**: giữ nguyên `checkPasswordPolicy` (bản port). Thêm một lời gọi ngay sau nó ở **ba** chỗ (`createOne`,
  `createMany`, `updateMany`), trong cùng khối `try`, mỗi chỗ có comment `Backoffice (spec 035, D-218.1)`:
  `await assertPasswordRules(targets, { knex: this.knex, schema: this.schema })` với `targets` là danh sách
  `{ password, user? , role?, policies?, provider? }`. `resetPassword` không sửa: mật khẩu của nó được kiểm ở `updateMany`
  lồng bên trong.
  - `createMany` đang gom `passwords` mất liên hệ với payload: lời gọi mới duyệt `data` để giữ `role`/`policies` của
    từng payload.
  - `updateMany`: một target cho mỗi key.
- **Thứ tự**: regex của Settings sai → ném đúng lỗi hiện nay, không kiểm tiếp (phản hồi giống Directus). Qua được thì
  kiểm luật Backoffice và gom **mọi** vi phạm.
- **Định dạng lỗi**: mảng `FailedValidationError`, mỗi luật một phần tử, `field: 'password'`, `path: []`, `type` mới
  (`password_min_length`, `password_uppercase`, `password_lowercase`, `password_number`, `password_special`,
  `password_regex`, `password_history`, `password_min_age` (thêm khi checklist)), `valid` là giá trị yêu cầu khi có ([contracts/api.md](./contracts/api.md)).
  - `error-handler.ts:28` nhận mảng lỗi và trả từng phần tử trong `errors[]` (đã dùng cho lỗi unique nhiều field của
    030). `preMutationError` có kiểu một lỗi (`libs/types/src/items.ts:95`): mở kiểu thành
    `BackofficeError | BackofficeError[]` (một dòng, comment 035).
  - `FailedValidationErrorExtensions.type` (`libs/validation/src/errors/failed-validation.ts:20`) là hợp các operator:
    thêm tám giá trị mới vào hợp (một dòng, comment 035). `messageConstructor` cho giá trị lạ trả câu chung "Validation
    failed for field "password"." nên không phải sửa.
  - Không đưa mật khẩu vào `invalid` (FR-020). Lỗi regex của Settings hiện nay đi qua
    `joiValidationErrorItemToErrorExtensions` với `context.value` là mật khẩu; 035 không đổi hành vi đó của Directus.
- **Vì sao `FAILED_VALIDATION` mà không mã lỗi mới**: cùng mã, cùng status 400, cùng `field` với lỗi mật khẩu hiện nay,
  nên form của app (lỗi theo field) và client đang xử lý lỗi policy không cần nhánh mới; chỉ thêm `type`.
- **Kiểm từng luật** (hàm thuần `violations(password, rules)`, dùng chung ý với checklist của web):
  - độ dài: `[...password].length` (đếm code point);
  - chữ hoa `\p{Lu}`, chữ thường `\p{Ll}`, số `\p{Nd}`, đặc biệt `[^\p{L}\p{N}\s]` (cờ `u`);
  - regex: `new RegExp(pattern)` sau khi bỏ `/` bao quanh, như `checkPasswordPolicy`; regex hỏng (sửa thẳng DB, đồng bộ lỗi) thì bỏ qua riêng luật đó và ghi một dòng log `warn`, không ném 500
    (đổi khi checklist 2026-12-02, R13; bản đầu ghi "coi như vi phạm").
- **GraphQL**: trả lỗi đầu tiên của mảng, như mọi lỗi nhiều phần tử hiện nay (bài học 030); ghi ở contracts.
- **Alternatives**: sửa chữ ký `checkPasswordPolicy` (sửa sâu hơn vào code port và bốn chỗ gọi); mã lỗi riêng (form
  phải thêm nhánh); một lỗi gom nhiều luật trong `extensions` (trái FR-019 "một lỗi cho mỗi luật").

## R4. Lịch sử mật khẩu

- **Decision**: module `apps/api/src/auth/password-policy/history.ts`, ba hàm Knex:
  - `recordPasswords(users, ctx)`: với mỗi user, đọc hash hiện tại; khác null và khác dòng mới nhất → chèn
    `{ user, password: <hash>, date_created: new Date() }`; rồi cắt còn 10 (`select id … order by id desc limit 1 offset
    9` → `delete … where id < đó`).
  - `reusedPassword(user, password, count, ctx)`: lấy `count` dòng mới nhất, `argon2.verify(hash, password)` **lần
    lượt**, dừng ở lần khớp đầu.
  - `lastRecorded(user, ctx)`: `date_created` của dòng mới nhất (cho R5).
- **Chỗ gọi** (sửa khi analyze 2026-12-02, R14: bản đầu ghi nhận trước khi kiểm):
  - trong `assertPasswordRules`: chỉ **đọc**; nếu `history_count > 0` thì `reusedPassword` (mật khẩu hiện tại luôn tính
    là gần nhất);
  - trong `UsersService` sau khi `super.createOne`/`itemsService.createMany`/`super.updateMany` trả về và payload có
    `password`: `recordPasswords(keys, { previous })` với hash đọc ngay trước khi ghi; lịch sử ghi cho mọi user local dù
    có policy hay không (clarify câu 1);
  - `GET /backoffice/users/me/password` (R5).
- **Cùng transaction hay không**: `recordPasswords` dùng `this.knex` của service, nên khi người gọi truyền transaction
  thì nằm trong transaction đó; khi không thì chạy ngay sau lần ghi đã commit. Không cần chặt hơn: nếu bước ghi sau bị
  lỡ (tiến trình chết giữa chừng), lần "ghi nhận" kế tiếp (trước lần đặt sau, hoặc lần tải app) thấy hash khác dòng mới
  nhất và chèn bù. Cùng một cơ chế phục vụ FR-028, FR-037 và trường hợp lỡ.
- **So bằng chuỗi hash**: hash argon2 có salt, đặt lại cùng một mật khẩu cũng ra chuỗi khác, nên "hash hiện tại khác
  dòng mới nhất" đúng bằng "mật khẩu đã được đặt lại".
- **Đo** (2026-12-02, máy dev Apple arm64, Node 24.18, tùy chọn mặc định `m=65536,t=3,p=4` như `generate-hash.ts` khi
  không có `HASH_*`): băm 27.6 ms/lần; 10 lần `verify` lần lượt 272 ms; 10 lần song song 184 ms. [Unverified] trên
  container Linux amd64 và với `HASH_*` nặng hơn sẽ chậm hơn; SC-010 (dưới 5 giây) còn xa. Chạy lần lượt để mỗi lúc chỉ
  một phép băm 64 MiB.
- **Sửa nhiều user một lần** (một mật khẩu, K key, luật có history N): tối đa K×N lần `verify` lần lượt. K=100, N=10 ≈
  30 giây theo số đo trên. Chấp nhận: thao tác hiếm, do admin; không thêm giới hạn. Ghi ở plan cho chủ dự án.
- **Hai request cùng ghi nhận một user** (hai tab cùng tải app sau khi mật khẩu đổi bên ngoài): có thể chèn hai dòng
  cùng hash. Vô hại cho kiểm trùng và cho hạn; chiếm một trong 10 chỗ. Không thêm unique index hay khóa.
- **Mốc thời gian**: `date_created` ghi bằng `new Date()` của tiến trình (giờ máy chủ) và đọc lại qua cùng driver
  [Inference: khứ hồi qua driver giữ đúng thời điểm trên Postgres, MySQL, SQLite; kiểm ở test trên ba vendor của CI].
- **Regex do admin viết**: kiểm dựng được khi lưu (R6). Rủi ro regex chạy chậm ngang với `auth_password_policy` hiện
  nay (cũng do admin viết, chạy trên mật khẩu người dùng gửi); không thêm biện pháp.
- **Alternatives**: băm lại mật khẩu để lưu lịch sử (thừa một phép băm, và không còn so được bằng chuỗi); bảng lịch sử
  chỉ cho user có policy (clarify câu 1 chốt ghi cho mọi user); `verify` song song (đỉnh bộ nhớ 10×64 MiB mỗi request).

## R5. Hết hạn và hai route của 034

- **Hiện trạng**: `backoffice-users-password.controller.ts`: `caller()` đọc `provider`, `password`,
  `bo_password_change_required`; `GET` trả `{ change_required }` (`:51`); `POST` ném 403 khi `!required` (`:63`), so
  với mật khẩu hiện tại (`:67`), rồi `usersService(...).updateOne(user, { password, bo_password_change_required: false })`.
- **Decision**: sửa `caller()`:
  1. như cũ: cờ và `provider`;
  2. user local có mật khẩu: `recordPasswords([user])` (ghi nhận, FR-037) trong try/catch - lỗi ghi thì log `warn` và
     đi tiếp;
  3. `rules = fetchPasswordRules({ user })`; `expired` = `rules?.expiry_days` và `lastRecorded(user)` + số ngày đó <
     bây giờ;
  4. `required` = (cờ bật hoặc `expired`) và user local.
  - `GET` trả `{ change_required: required, expired }`. Web của 034 chỉ đọc `change_required` nên guard không đổi.
  - `POST` không đổi dòng nào ngoài việc `required` có nghĩa mới: dùng được khi hết hạn (FR-032). `updateOne` chạy
    `assertPasswordRules` (R3) và `recordPasswords` (R4), nên sau 204 dòng mới nhất là mật khẩu mới và `expired` là
    false; cờ tắt như cũ.
- **`GET` có ghi**: một dòng vào bảng riêng, chỉ khi hash khác dòng mới nhất (lần tải app đầu của user cũ, hoặc sau khi
  đổi ở Directus app). Lần tải app bình thường là 4–5 câu `select`. Không vào cache dùng chung (như 034).
- **User đổi ở Directus app rồi không mở app Backoffice**: không ai ghi nhận; hạn vẫn tính từ dòng cũ cho tới lần mở
  app, lúc đó bước 2 chèn dòng mới với thời điểm ghi nhận (không phải thời điểm đổi thật) và `expired` thành false.
  Đúng clarify ("hạn tính từ lúc ghi nhận").
- **Alternatives**: cột `bo_password_changed_at` trên `directus_users` (Directus app không cập nhật nó khi đổi mật
  khẩu → báo hết hạn sai, đúng điều FR-037 muốn tránh); tính `expired` trong `/policies/me/globals` (lệch endpoint
  Directus); claim trong token (034 R3 đã bác).

## R6. Route quản lý password policy

- **Decision**: `BackofficePasswordPoliciesService extends ItemsService` trên `backoffice_password_policies`, theo mẫu
  `backoffice-permissions.service.ts:29`–`:39` (accountability sao chép với `admin: true`, schema là bản sao có thêm
  special), và controller `backoffice-password-policies.controller.ts` (`@Controller('backoffice/password-policies')`,
  `GET`, `POST`, `GET :pk`, `PATCH :pk`, `DELETE :pk`), đăng ký ở `app.module.ts` và `providers.ts`.
  - **Chỉ admin**: guard ở controller như `backoffice-passkeys.controller.ts:58`–`:62`
    (`if (!req.accountability?.admin) throw new ForbiddenError()`). Không theo quyền collection như 025: bảng không có
    collection nào để cấp quyền.
  - **Special trên bản sao schema** (bảng không có dòng `directus_fields`): `id` → `uuid` (service sinh UUID v4 vì là
    collection hệ thống, 027), bốn cột boolean → `cast-boolean` (đọc ra `true`/`false` trên vendor trả `1`/`0`).
  - **Kiểm khi ghi** trong `createOne` và `updateMany` (Joi): `name` trim, bắt buộc; số nguyên trong khoảng (kể cả
    `min_age_days` 0–365); `min_age_days` nhỏ hơn `expiry_days` khi cả hai bật (R13); `regex` dựng được; lỗi là `FailedValidationError` theo field. Trùng tên: `select` trước rồi ném `RecordNotUniqueError`
    (không dựa vào cách từng vendor báo lỗi unique; index unique của DB là chốt cuối).
  - **Xóa** (`deleteMany`): trong một transaction, `update directus_settings set bo_password_policy = null where … in
    (keys)`, cùng câu cho `directus_policies`, rồi `super.deleteMany`. Chưa có mẫu "xóa thì đặt null một cột `bo_*`";
    gần nhất là `users.service.ts:330`–`:332` (đặt null cột Directus bằng Knex trước khi xóa).
  - Activity do `ItemsService` ghi (FR-006) [Inference: bảng `backoffice_permissions` của 025 đi cùng đường; kiểm ở
    test].
- **Không route "nơi đang dùng"**: hộp thoại xóa đọc bằng `GET /policies?filter[bo_password_policy][_eq]=…` và giá trị
  Settings đã có trong store.
- **Không xóa nhiều dòng một lần, không GraphQL**: bảng nằm trong `SYSTEM_DENY_LIST`.
- **Alternatives**: controller Knex thuần như passkey (mất activity, lọc, sắp xếp có sẵn); theo quyền
  `directus_policies` như 025 (spec FR-005 chốt chỉ admin).

## R7. Web

Số dòng theo báo cáo đọc code ngày 2026-12-02.

- **Nhận biết API có 035**: không composable probe chung. Ba chỗ tự ẩn theo câu trả lời của chính request mình cần:
  - trang quản lý và hai ô chọn: composable `usePasswordPolicies()` theo mẫu `use-environment-sync.ts` (một lần mỗi API
    URL): `GET /backoffice/password-policies?fields=id,name&limit=-1`; `ok` → `available = true` và giữ danh sách cho hai
    ô chọn; 404 (Directus) hay 403 → `available = false`;
  - checklist: `GET /backoffice/users/:pk/password-rules` khác 200 → không hiện;
  - hết hạn: `GET /backoffice/users/me/password` của 034 (đã là probe).
- **Trang quản lý**: chưa có trang Settings nào dựng trên endpoint `/backoffice/*`; gần nhất là
  `PoliciesCollectionRoute.vue` (BoTable) và `PresetItemRoute.vue:332` (BoForm với danh sách field tự khai).
  - `routes/password-policies/PasswordPoliciesRoute.vue`: BoTable (cột Name, Min Length, Expiry Days, History), nút tạo,
    bấm dòng mở trang item; trạng thái rỗng và đang tải.
  - `routes/password-policies/PasswordPolicyItemRoute.vue`: `BoForm card` với mười field tự khai theo thứ tự mockup
    và Min Age Days (`input` cho Name và Regex, `input` kiểu integer có nút tăng giảm cho bốn ô số, `boolean` cho bốn ô Require - nhãn phụ
    "Enabled" là của interface `boolean`), lưu bằng `POST`/`PATCH /backoffice/password-policies`, lỗi `FAILED_VALIDATION`
    và `RECORD_NOT_UNIQUE` đưa vào `validationErrors` của BoForm (hiện dưới đúng ô); nút xóa mở BoDialog liệt kê nơi
    đang dùng (R6) rồi `DELETE`.
  - Route `settings-password-policies` và `…/:primaryKey` trong `modules/settings.ts` (đăng ký luôn như `settings-sync`
    `:211`–`:216`); trang hiện `ContentNotFound` khi `available` là false (`SyncRoute.vue:93`).
  - Mục menu trong `SettingsNavigation.vue` nhóm hai, sau Access Policies, chỉ khi `available` (`:24` là mẫu).
- **Hai ô chọn**: field `bo_password_policy` đến từ `directus_fields` (interface `input`). Một helper
  `withPasswordPolicyField(fields, after, choices, available)`:
  - `available` false → bỏ field khỏi danh sách (FR-043);
  - ngược lại thay bằng bản sao: `meta.interface: 'select-dropdown'`, `meta.options: { choices, allowNone: true }`,
    `system: true`, `group` và `sort` = của field `after` + 0.5 (cách của 034, `UserItemRoute.vue:169`–`:186`; `BoForm`
    sắp theo `meta.sort`, `get-form-fields.ts:19`).
  - `ProjectRoute.vue`: trong computed `fields` (`:40`–`:50`), `after = 'auth_password_policy'`.
  - `PolicyItemRoute.vue`: hiện chỉ truyền `collection` (`:189`–`:197`); thêm prop `fields` lấy từ
    `useCollection('directus_policies')` qua helper, `after = 'enforce_tfa'`.
  - [Inference] `select-dropdown` nhận `choices` từ `meta.options` (`FormFieldInterface.vue:65`); chưa có ví dụ ghi đè
    `meta.options` của field có sẵn, chỉ có field tự khai (`PresetItemRoute.vue:383`). Kiểm ở unit.
- **Checklist** (`components/PasswordRules.vue`, mới; recipe Q-52 duyệt 2026-12-02): props `rules`, `password`; một
  `<ul>` mỗi luật một dòng: icon + chữ + trạng thái cho trình đọc màn hình (`sr-only`), `id` để ô mật khẩu trỏ tới bằng
  `aria-describedby`. Đề xuất theo lớp có sẵn của "Shared form classes": dòng đạt = lớp "Success message" + icon
  `check_circle`; dòng chưa đạt = lớp "Hint" + icon `radio_button_unchecked`; luật lịch sử = lớp "Hint" + icon
  `schedule` + "kiểm khi lưu"; luật hết hạn = dòng chữ thường. Không cặp màu mới.
  - Hàm kiểm ở trình duyệt `utils/password-rules.ts` lặp lại hàm thuần của API (R3): web không dùng lib workspace của
    API (như 017 chép danh sách mã lỗi). Hai bên dùng chung một bảng ca kiểm trong unit test để không lệch.
  - **Trang user**: `BoForm` và `FormField` không có slot theo field (`BoForm.vue:506`, `FormField.vue`). Interface
    `input-hash` nhận `collection`, `field`, `primary-key` (`FormFieldInterface.vue:63`–`:87`): `InputHash.vue` vẽ
    `PasswordRules` dưới ô khi `collection === 'directus_users'`, `field === 'password'` và `primaryKey` là user có sẵn;
    luật đọc bằng `usePasswordRules(userId)` ở lần focus đầu tiên của ô (không thêm request lúc tải trang user, nên
    test perf đếm request không đổi). File port bị sửa, ghi comment 035.
  - **Trang đổi mật khẩu**: `PasswordRules` giữa hai `BoInput` (`ChangePasswordRoute.vue:97`–`:114`), luật đọc lúc
    mount theo id của user đang đăng nhập.
- **Lỗi từ máy chủ**:
  - Trang user và tạo user: `useItem.saveErrorHandler` (`composables/use-item/index.ts:434`–`:452`) đã duyệt `errors[]`
    và đưa lỗi validation vào `validationErrors`; `FormField.vue:85`–`:93` và `use-validation-error-details.ts:80`–`:82`
    dịch bằng `validationError.<type>`. Thêm một nhánh ở hai chỗ đó: `type` bắt đầu bằng `password_` → chuỗi
    `password_rule_*` của overlay (overlay là object phẳng và không được trùng key gốc; không thêm vào nhóm
    `validationError` của bản dịch sinh tự động).
  - `ChangePasswordRoute.vue:33`–`:39`, `reset-password/ResetForm.vue:23`–`:25`, `AcceptInviteRoute.vue:32`–`:34` chỉ
    đọc `errors[0]`: một helper `passwordRuleErrors(error): string[]`; có phần tử thì `BoNotice danger` hiện danh sách
    (lớp danh sách của recipe "ValidationErrors notice"), không thì như cũ.
- **Hết hạn**: `stores/user.ts` `readPasswordChangeRequired()` (`:19`–`:28`) đọc thêm `expired`; ref mới
  `passwordExpired`. Guard không đổi (`guard.ts:85`–`:95`). `ChangePasswordRoute.vue:96`: `passwordExpired` → chuỗi
  `change_password_expired_description`, ngược lại chuỗi của 034.
- **Chuỗi** (overlay en-US và vi-VN, hai file `apps/web/src/lang/overlay/*.ts`; `overlay.test.ts` kiểm hai bên đủ key):
  xem bảng ở [contracts/web.md](./contracts/web.md).
- **Alternatives**: checklist là một card riêng dưới form user (không "dưới ô mật khẩu"); slot theo field trong `BoForm`
  (sửa hai file port lõi cho một chỗ dùng); ô chọn là interface quan hệ `select-dropdown-m2o` (cần relation và quyền
  `/items` trên bảng ẩn).

## R8. Đồng bộ môi trường (032, clarify câu 4)

- **Hiện trạng** (`apps/api/src/sync/`):
  - `TABLE_KINDS` (`groups.ts:30`–`:99`): mỗi loại dòng có `{ group, kind, table, key, ignore, filter?, nested? }`;
    `backoffice_permissions` là loại `bo_permission` của nhóm `access` (`:50`–`:56`). `WRITE_ORDER` (`:102`–`:113`).
  - `columnsOf` (`state.ts:21`–`:27`) lấy mọi cột trừ alias và special `encrypt`/`conceal`/`hash`: cột
    `bo_password_policy` của `directus_policies` và `directus_settings` tự vào state, diff và hash.
  - Phụ thuộc dựng trong `link()` (`diff.ts:403`–`:545`), switch theo `kind` (`:420`–`:446`); hiện không có `case
    'policy'`. Phụ thuộc của Settings dựng trong `diffSettings` (`:254`–`:262`) và chỉ biết ba bảng đích qua
    `targetRefs` (`diff.ts:15`, `backoffice-sync.service.ts:298`–`:327`).
  - Ghi qua bảng `kind → service` cứng (`apply.ts:86`–`:104`); không có đường chung theo tên bảng.
- **Decision**:
  - Loại dòng mới `password_policy`, nhóm `access`, bảng `backoffice_password_policies`, `key: ['id']`, `ignore: []`;
    đứng **trước** `policy` trong `WRITE_ORDER` (tạo trước khi access policy trỏ tới, xóa sau).
  - Ghép theo `id`: hai cột gán lưu id, nên id phải giống nhau giữa hai môi trường để tham chiếu còn đúng (như role và
    policy). Hai dòng trùng `name` khác `id` ở hai phía: lần ghi bị service từ chối vì trùng tên; diff đánh dấu dòng
    không tick được với lý do mới `sync_duplicate_name` [đề xuất: kiểm ở diff bằng danh sách tên phía đích].
  - Phụ thuộc: thêm `case 'policy'` trong `link()`: `bo_password_policy` khác rỗng →
    `depends.push(rowId('access', 'password_policy', id))`; trong `diffSettings`, key `bo_password_policy` khác rỗng →
    cùng phụ thuộc, kèm `?` khi đích chưa có dòng (mở `targetRefs` thêm `passwordPolicies`).
  - Xóa `password_policy` ở đích: service của R6 tự gỡ gán; không cần danh sách cascade. Các dòng access policy và
    Settings liên quan vốn đã là `changed` (nguồn không còn gán).
  - `apply.ts` `services()`: `password_policy: new BackofficePasswordPoliciesService(...)`.
  - Các chỗ liệt kê loại dòng phải thêm: `types.ts:41` (`SyncState.access.password_policies`), `state.ts:91`–`:99`,
    `source.ts:111`–`:139` (Joi `stateSchema`), `:166`–`:191` (`filterState`), `diff.ts:302`–`:329` (`tableState`),
    `:351`–`:363` (`labels`: nhãn là `name`), unit test `sync/groups.test.ts:6`–`:18`.
  - Web: không thêm nhóm (`GROUP_KEYS` giữ nguyên), chỉ thêm chuỗi `sync_kind_password_policy` ở hai overlay
    (`en-US.ts:196`–`:220`, `vi-VN.ts:191`–`:215`).
  - Lịch sử mật khẩu: không có loại dòng nào cho nó, nên không bao giờ vào state (FR-056); test khẳng định.
- **Boolean khác vendor** [Inference]: `readTable` đọc bằng `ItemsService` thường với schema không có special cho bảng
  `backoffice_*`, nên bốn cột boolean ra `1`/`0` trên MySQL/SQLite và `true`/`false` trên Postgres; đồng bộ giữa hai
  vendor khác nhau (032 cho phép với nhóm khác `schema`) sẽ luôn báo `changed`. Thêm trường tùy chọn `booleans` vào
  `TableKind` và ép kiểu trong `readKind`. Cột `unique` của loại `index` có thể đang có cùng hiện tượng; không sửa ở
  035, báo chủ dự án.
- **Nhóm `access` hay nhóm riêng**: nhóm `access`. Nhóm riêng phải sửa `GROUP_KEYS` ở API, web và ba file test parity,
  và cho phép chọn access policy mà không chọn password policy nó cần.
- **Alternatives**: ghép theo `name` (id hai phía khác nhau → phải dịch id trong hai cột gán khi ghi, không loại dòng
  nào hiện có làm vậy); không đồng bộ (clarify câu 4 chốt có).

## R9. Đối chiếu với Directus (parity)

- **Decision**: `tests/parity/src/auth/password-policies.test.ts` trong `FULL_FILES` và `REDUCED_FILES` (boolean `1`/`0`
  và timestamp trên MySQL, SQLite):
  - `appRequest` từng app: Directus 404 ở `/backoffice/password-policies`, `/backoffice/users/:pk/password-rules`.
  - `parity()` khi chưa có password policy: `POST /users`, `PATCH /users/:pk` với `password` đạt và không đạt regex
    Settings; kết quả giống nhau (FR-050).
  - `appRequest`: tạo policy ở Backoffice, gán cho một access policy; cùng một mật khẩu yếu: Backoffice 400 với đúng
    danh sách `type`, Directus 2xx (D-218.1); mật khẩu đạt: cả hai 2xx.
  - Gộp: hai access policy, qua role cha, chỉ mặc định, access policy thắng mặc định (SC-004).
  - Lịch sử: N lần đổi, dùng lại bị 400 `password_history`; sau 15 lần đổi đếm 10 dòng bằng Knex của harness.
  - Hết hạn: lùi `date_created` của dòng mới nhất bằng Knex → `GET` trả `expired: true`; đổi ở **Directus** rồi `GET` ở
    Backoffice → `expired: false`, thêm một dòng (FR-037).
  - `parity()`: `GET /fields/directus_settings/bo_password_policy`, `GET /fields/directus_policies/bo_password_policy`,
    `PATCH /settings`, `PATCH /policies/:pk` với cột mới giống nhau ở hai app.
  - `/items/backoffice_password_policies`, `/items/backoffice_password_history`: Backoffice 403.
- `accepted-differences.ts`: D-218, D-218.1, D-218.2, D-218.3, D-218.4 loại `doc` (mẫu `D-217` `:739`–`:745`). D-218.1
  đo bằng `appRequest` từng app, không cần entry `http`: không suite có sẵn nào đặt mật khẩu khi có password policy.
  Spec đang ghi D-218.1 là `http` → sửa thành `doc` (plan).
- Normalizer: `/collections`, `/fields`, OAS bỏ theo tiền tố `backoffice_` (đã có, `normalizers.ts:36`–`:77`); GraphQL
  dùng regex liệt kê tên (`:117`, `:284`, `:287`) → thêm `password_policies`, `password_history`.
- Danh sách cứng phải thêm: `bootstrap/cli.test.ts:204` (`bo_password_policy`), `bootstrap/cross.test.ts:252`–`:260`
  (`BO_VERSIONS`) và `:273`–`:278` (hai bảng), `deploy/backoffice-migrations.test.ts:29`–`:36`.
- Profile `sync`: `sync/diff.test.ts`, `sync/apply.test.ts` thêm ca password policy (tạo, sửa, xóa, phụ thuộc từ access
  policy và từ Settings, lịch sử không có trong state).

## R10. E2E

- **Decision**: hai spec, ba cấu hình (`helpers/config.ts`; bỏ qua theo `e2eConfig !== 'proxy-directus'` như
  `users-temporary-password.spec.ts:15`):
  - `settings-password-policies.spec.ts` - `proxy-api`: tạo policy theo mockup, tên trùng, History 11 và Min Age không nhỏ hơn Expiry báo lỗi đúng ô,
    sửa, chọn làm mặc định ở Project, gán ở form access policy (ô đứng sau Enforce TFA), xóa policy đang dùng (hộp thoại
    nêu nơi dùng, hai ô về "không chọn"), axe sáng/tối. `proxy-directus`: không mục menu, trang là not-found, không ô
    chọn. `cors`: luồng chính.
  - `users-password-policy.spec.ts` - `proxy-api`: user test thuộc role có password policy; trang user: gõ mật khẩu,
    checklist tick dần; Save mật khẩu yếu → lỗi dưới ô; mật khẩu đạt → lưu; dùng lại mật khẩu cũ → lỗi lịch sử; trang đổi
    mật khẩu (cờ 034) có checklist. `proxy-directus`: không checklist. `cors`: luồng chính.
- **Hết hạn ở E2E** [Inference]: harness E2E chỉ có `AdminApi` qua HTTP (`helpers/api.ts`), không có đường lùi
  `date_created` trong DB. Ca "hết hạn thật" đo ở parity (Knex). E2E kiểm phần app bằng `page.route` trả
  `{ change_required: true, expired: true }` cho `GET /backoffice/users/me/password`: bị đưa sang trang đổi và thấy lời
  giải thích hết hạn.
- `helpers/allowed-paths.ts` và web `test-utils/fetch.ts` (`KNOWN_REQUESTS`) thêm các request mới; spec perf đếm
  request lúc tải Settings thêm request của `usePasswordPolicies` (bài học 029, 034).
- User và policy test tạo trong spec bằng `Fixtures` (`helpers/fixtures.ts:45`, `:119`), xóa ở `afterAll`.

## R11. Tài liệu trong app (033) và design-system

- Hướng dẫn: mục mới "Password policy" trong `apps/web/src/docs/content/guides/users.md` và
  `content/en/guides/users.md` (tạo policy, gán, checklist, hết hạn, giới hạn: gọi thẳng API không bị chặn khi hết
  hạn). Không trang guide mới: `content.test.ts` bắt mỗi guide có ảnh, mà ảnh chụp bằng `docs:shots` là việc tay; thêm
  trang riêng sau nếu chủ dự án muốn. Không dùng chữ "Directus" (`check-brand.mjs`).
- API reference: `apps/web/src/docs/api/supplement/backoffice.yaml` thêm `/backoffice/password-policies` (5 operation),
  `/backoffice/users/{id}/password-rules` (1), sửa mô tả hai operation của `/backoffice/users/me/password`
  (`:200`–`:239`); `supplement/en.json`; chạy `sync-docs-api.mjs` (`--missing` phải rỗng).
- `design-system/docs/component-specs.md`: Q-52 "Password rules checklist", Q-53 "Password policies pages" (danh sách +
  form, trỏ về recipe có sẵn); sửa Q-51 (lời giải thích hết hạn, checklist).

## R12. Chia lượt

- Lượt 1 (API lõi): migration + đăng ký collection hệ thống và field hệ thống có dấu che, `rules.ts`, `check.ts`,
  `history.ts`, `status.ts` (kể cả Min Age Days và regex hỏng), ba chỗ gọi trong `UsersService`,
  xóa lịch sử khi xóa user, service + controller password policy, route `password-rules`, hai route của 034, unit test,
  parity `auth/password-policies`, danh sách cứng (bootstrap, deploy, normalizer), `accepted-differences`.
- Lượt 2 (đồng bộ 032 + docs API): loại dòng `password_policy`, phụ thuộc, `booleans`, unit `sync/*`, parity profile
  `sync`, chuỗi `sync_kind_password_policy`, API supplement.
- Lượt 3 (web): composable, trang quản lý, hai ô chọn, checklist, lỗi theo luật, hết hạn, chuỗi, unit + browser, E2E
  ba cấu hình, hướng dẫn docs, recipe Q-52/Q-53, ghi chú "(035: ...)" ở spec 015/016/032/034, đóng spec.
- Prompt plan ghi hai lượt; đồng bộ 032 chạm tám file của `apps/api/src/sync` và profile parity riêng nên tách thành
  lượt riêng. Gộp lượt 1 và 2 được nếu chủ dự án muốn.

## Điểm [Inference] phải có test trước khi đóng

| # | Điểm | Kiểm ở |
|---|------|--------|
| 1 | `registerUser` đi qua `createOne` nên được kiểm (R3) | unit `users.service` + parity |
| 2 | Mảng lỗi qua `preMutationError` ra `errors[]` đủ phần tử ở REST; GraphQL trả phần tử đầu (R3) | unit + parity |
| 3 | `recordPasswords` sau `super.updateMany` thấy hash mới khi service chạy trong transaction của người gọi (R4) | unit với SQLite |
| 4 | `date_created` khứ hồi đúng thời điểm trên Postgres, MySQL, SQLite (R4) | parity `reduced` |
| 5 | Activity của tạo/sửa/xóa password policy được ghi (R6) | unit service |
| 6 | Ghi đè `meta.options.choices` của field có sẵn cho `select-dropdown` (R7) | unit `ProjectRoute`, `PolicyItemRoute` |
| 7 | `InputHash` nhận đúng `collection`, `field`, `primaryKey` trên trang user và không vẽ checklist ở field hash khác (R7) | unit + browser |
| 8 | Boolean `1`/`0` làm đồng bộ khác vendor báo `changed`; `booleans` sửa được (R8) | unit `sync/state` |
| 9 | Directus app hiện hai field uuid ở cuối form và không lỗi (R1) | E2E `proxy-directus` trên Directus app nếu có suite cross-use, không thì kiểm tay ở quickstart |
| 10 | Harness E2E không có đường sửa DB (R10) | đọc `helpers/` khi làm lượt 3 |
| 11 | 10 lần `verify` trên runner Linux amd64 của CI (R4) | log thời gian trong parity |

## R13. Sửa khi `/speckit.checklist` (2026-12-02)

- **Dấu che cho hash lịch sử** (FR-026, chủ dự án chốt): khai field hệ thống cho `backoffice_password_history.password`
  trong `libs/system-data/src/fields/` (file yaml mới, đăng ký ở `fields/index.ts`) với `special: conceal`, `hidden:
  true`. `getSystemFieldRowsWithAuthProviders()` ghép danh sách này vào schema (`get-database-schema.ts:127`, `:197`),
  nên `ItemsService` nào đọc bảng cũng qua bước che của `payload.service.ts:123`. Bản sao schema như 025 (`withCasts`)
  không đủ: nó chỉ có tác dụng trong service của riêng mình, không phủ export hay flow.
  - Các đường đọc đã xét [Inference: đọc code, chưa chạy]: `POST /utils/export/:collection` không chặn collection hệ
    thống với admin (`utils.controller.ts:186`); thao tác đọc item của flow dùng thẳng `ItemsService`
    (`operations/item-read/index.ts:34`); import chặn collection hệ thống với người không phải admin
    (`import-export.service.ts:245`).
  - [Inference] Chưa có bảng `backoffice_*` nào có file field hệ thống (025 chọn bản sao schema). Kiểm ở task đầu của
    lượt 1: `/fields` của hai app (normalizer bỏ tiền tố `backoffice_`), dump của profile `bootstrap`, và schema dùng
    chung không làm Directus lỗi. Không gắn được thì báo chủ dự án trước khi đổi cách.
  - Đã cân nhắc mã hóa bằng `SECRET` (`utils/encrypt.ts` có sẵn): thêm một cột và một lần scrypt cho mỗi phép so, mà
    không chặn được admin cài extension đọc `SECRET`. Bác.
- **Regex hỏng** (FR-060): `violations` bỏ qua pattern mà `new RegExp` ném lỗi, log `warn` kèm chuỗi regex (luật đã gộp
  không giữ id policy; sửa khi analyze 2026-12-02). R3 sửa theo.
- **Min Age Days** (FR-057 đến FR-059):
  - cột `min_age_days` của bảng policy; `mergeRules` lấy lớn nhất; service từ chối khi không nhỏ hơn `expiry_days`
    (so trên giá trị sau khi sửa);
  - `assertPasswordRules` nhận thêm `caller` (id user của `this.accountability`). Với target có `user === caller`:
    tính `change_required` của user đó bằng cùng hàm với controller của 034 (R5); nếu false và `too_young` thì thêm lỗi
    `password_min_age`.
  - **Reset và invite phải được miễn**: cả hai gọi `updateOne` trên một `UsersService` mới. `acceptInvite` tạo service
    không accountability (`users.service.ts:403`–`:408`) nên `caller` rỗng. `resetPassword` giữ accountability của
    request rồi nâng `admin: true` (`:561`–`:568`), nên nếu request mang phiên của chính user đó thì `caller` trùng
    target. Cách làm: `resetPassword` truyền thêm một cờ qua `opts` (ví dụ `opts.bypassPasswordMinAge`) mà `updateMany`
    chuyển cho `assertPasswordRules` [Inference: `MutationOptions` là kiểu port, thêm một field tùy chọn; kiểm bằng ca
    "reset khi đang đăng nhập bằng chính user đó"].
  - Mốc: xem R14 (sửa khi analyze 2026-12-02; câu cũ có hai cách đọc).
- **`preMutationError` là mảng** (api-compat CHK006): `ItemsService` ném giá trị này trước khi ghi
  (`items.service.ts:190`, `:790`, `:1119`), sau các sự kiện lọc; extension tự gán một lỗi vẫn hợp lệ vì kiểu mới là
  hợp của kiểu cũ [Inference: test có sẵn của `items.service` phải xanh nguyên].
- **`date_created` có mặc định** (api-compat CHK015): `table.timestamp('date_created').notNullable().defaultTo(knex.fn.now())`.
- **Hai dòng log mới** (regex hỏng, lỗi ghi nhận ở `GET`): không chứa mật khẩu hay hash.
- **D-218.5** và giới hạn 9, 10, 11: xem spec.

Điểm [Inference] thêm vào bảng trên:

| # | Điểm | Kiểm ở |
|---|------|--------|
| 12 | Field hệ thống với `special: conceal` cho bảng `backoffice_*` che được hash ở export, flow, `/items` nội bộ (R13) | unit dấu che + parity |
| 13 | Reset khi đang đăng nhập bằng chính user đó không bị Min Age chặn (R13) | unit `users.service` |
| 14 | Import file vào `directus_users` đi qua `UsersService` nên bị kiểm (FR-017) | unit `users.service` hoặc parity |

## R14. Sửa khi `/speckit.analyze` (2026-12-02)

- **Kiểm chỉ đọc, ghi sau khi lưu** (FR-019, FR-028; analyze I5): `assertPasswordRules` không gọi `recordPasswords`.
  `reusedPassword(user, password, count, ctx)` đọc hash hiện tại của `directus_users` và các dòng lịch sử, xếp hash hiện
  tại đầu (bỏ dòng lịch sử trùng chuỗi với nó), lấy `count` phần tử đầu rồi `argon2.verify` lần lượt. Trong
  `UsersService.updateMany`, khi payload có `password`: đọc hash hiện tại của các key **trước** `super.updateMany`
  (`previous`), rồi sau khi ghi thành công gọi `recordPasswords(keys, { previous })`: với mỗi user local, chèn hash cũ nếu
  nó khác null và chưa là dòng mới nhất, rồi hash mới, rồi cắt còn 10. `createOne`, `createMany` không có `previous`.
  Lần lưu bị từ chối vì thế không ghi gì.
- **Chỉ user local** (FR-025; analyze U1): `recordPasswords` đọc `provider` cùng hash và bỏ qua user khác `default`.
- **Mốc của Min Age Days** (FR-057; analyze I1, I2): `tooYoung` = có `min_age_days` và dòng mới nhất **khớp chuỗi hash
  hiện tại** và chưa đủ số ngày. Dòng mới nhất là hash khác (đổi ở Directus app, `users passwd`) hoặc không có dòng:
  tuổi không rõ, không chặn. Mốc không phân biệt ai đặt: user vừa được admin đặt mật khẩu (không bật cờ của 034) phải chờ
  đủ số ngày mới tự đổi được; admin bật cờ thì user được miễn (FR-058). `GET /backoffice/users/me/password` vẫn ghi nhận
  trước khi tính hết hạn (R5), nên sau lần tải app đầu tiên mốc là lúc ghi nhận (giới hạn 11).
- **Hai regex cùng sai** (analyze A2): một lỗi `password_regex`; mỗi `type` tối đa một lỗi cho một mật khẩu.
- **Log của regex hỏng** (analyze U2): kèm chuỗi regex, không kèm id policy (luật đã gộp chỉ giữ chuỗi; regex không bí
  mật, FR-016).
- **`sync_duplicate_name`** (analyze U3): chủ dự án duyệt 2026-12-02; thêm vào contracts/api.md và bảng chuỗi.
- **Benchmark** (analyze C3, constitution X): T041 chạy scenario `auth` của `benchmark.yml` như 029 rồi so với lần chạy
  gần nhất trên `main`; p95 hay throughput tệ hơn 10 % thì dừng và báo.
- **Vendor** (analyze C2): bốn vendor không đo ở 035, ghi ở Constitution Check II của plan.
- **Design-system** (analyze C1): đọc nốt khi analyze; danh sách ở Constitution Check XII của plan và contracts/web.md.

### Kết quả lượt 1 (2026-12-02, local: unit API 408 file xanh, typecheck, lint; parity chờ CI)

- **T002 (#12) sai**: field hệ thống `special: conceal` cho một bảng `backoffice_*` vào được schema
  (`get-database-schema.ts:127`, `:197`), nhưng làm SchemaOverview do Backoffice dựng khác bản Directus dựng; parity
  `schema/overview.test.ts` bắt hai bản bằng nhau, và schema được chia sẻ qua Redis nên việc che sẽ tùy app nào dựng
  cache. Dừng và hỏi; chủ dự án chốt **A2**: `ItemsService` của bảng lịch sử dùng bản sao schema không có cột hash
  (`withoutHashColumn`). Unit `backoffice-password-policies.service.test.ts` đo: đọc `*` không có cột, hỏi/filter/
  group/aggregate trên hash lỗi, đối tượng schema dùng chung vẫn còn cột.
- **[Inference] mới, đã đọc code**: thao tác `item-create`/`item-update` của flow dùng `ItemsService` trực tiếp
  (`operations/item-update/index.ts:38`), không qua `UsersService`, nên cả regex của Settings (ở Directus) lẫn password
  policy đều không kiểm ở đó. Spec sửa FR-017, D-218.1, thêm giới hạn 12; ca parity flow bỏ.
- **[Inference] mới**: admin Directus đọc được bảng lịch sử qua `/items` của Directus mà không cần đưa vào quản lý
  (Directus dựng schema từ mọi bảng có khóa chính). Giới hạn 10 sửa câu.
- **#1** đúng (unit): `registerUser` đi qua `createOne`; parity thêm ca reset bằng token và nhận lời mời.
- **#3** đúng trên SQLite: lịch sử ghi sau `super.updateMany` thấy hash mới.
- **#5** đúng: activity `create`, `update`, `delete` của `backoffice_password_policies` (unit service).
- **#13** đúng (unit check + controller): reset có `bypassPasswordMinAge`.
- **#14** chưa đo ở unit; parity có ca `POST /utils/import/directus_users`.
- Một lỗi thật bắt được nhờ test: `pick` của `mergeRules` dùng `reduce(Math.max)` nên nhận cả chỉ số và mảng, ra `NaN`.
- Chưa đo (chờ CI): #2 (GraphQL trả lỗi đầu), #4 (mốc thời gian khứ hồi trên Postgres, MySQL), #11 (thời gian trên runner).

### Kết quả lượt 2 (2026-12-02, local: unit sync 120 xanh, unit web 509 file xanh, lint, typecheck; profile `sync` chờ CI)

- **#8** đúng (unit `sync/state.test.ts`): DB trả `1`/`0` cho bốn boolean, state ra `true`/`false` sau `booleans` của
  `TableKind`, nên nguồn Postgres (`true`) và đích SQLite (`1`) so khớp được; khác vendor thật chỉ đo ở CI.
- Parity profile `sync` là file riêng `tests/parity/src/sync/password-policies.test.ts` (glob `src/sync/**` của suite),
  không sửa `diff.test.ts`/`apply.test.ts` để các ca cũ không đổi kết quả.
- Docs API: `/backoffice/password-policies` (5 operation) và `/backoffice/users/{id}/password-rules` vào supplement và
  bản tiếng Anh; `sync-docs-api.test.ts` bắt mọi route `/backoffice/` có tài liệu, nên lượt 1 và lượt 2 push cùng nhau.

### Kết quả lượt 3 (2026-12-02)

- **#10** sai: `apps/web-e2e/src/helpers/db-rows.ts` có `hostDb()` (knex tới Postgres của máy chủ, cổng 6100); phần lớn
  dùng để đọc, nhưng `requests.spec.ts` dùng nó để ghi (`last_page: null`). 035 vẫn không sửa DB trong E2E: lùi
  `date_created` của lịch sử gắn spec với một vendor và với cách so hash khi mở app; hết hạn thật đo ở parity
  (`auth/password-policies.test.ts`), E2E giả câu trả lời `GET /backoffice/users/me/password` bằng `page.route` như
  T075 đã ghi.
- **#6** đúng (unit `ProjectRoute.test.ts`, `policies.test.ts`): `select-dropdown` nhận `choices` từ `meta.options` ghi
  đè của field có sẵn; giá trị không có trong `choices` hiện thành chữ thô, nên thêm `withoutStalePolicy`.
- **#7** đúng (unit `input-hash.test.ts`): `InputHash` nhận `collection`, `field`, `primaryKey`; checklist chỉ ở
  `directus_users.password` của user có sẵn, không request lúc mount, field hash khác và trang tạo user không đổi.
- **#9** chưa đo: chưa có suite cross-use mở Settings và form access policy trên Directus app; để kiểm tay theo
  quickstart mục 7.
- Parity trên CI 46736448835 (commit 1d60160a): `auth/password-policies.test.ts` 22 ca và `sync/password-policies.test.ts`
  2 ca xanh trên Postgres `full`; ba job đỏ chỉ do test của 034 so khít câu trả lời cũ (sửa ở ff051dd9).
- CI 46771386223 (commit d5603c1a) xanh toàn bộ: parity ba vendor, bootstrap, deploy, E2E ba cấu hình (hai spec mới
  và các spec có sẵn chạm cùng màn hình). Lỗi đã sửa trên đường: test của 034 so khít câu trả lời cũ, gitleaks đọc một
  mật khẩu mẫu trong test là khóa, nút tạo là link, drawer dưới `xl`, dòng menu chỉ có ở Backoffice trong
  `settings-parity-ui.spec.ts`, lỗi theo luật nằm ở notice đầu form (không có `collection`, như Directus app).
- Helper mới: `AdminApi.createPasswordPolicy`, `deletePasswordPolicy`, `assignPasswordPolicy`, tùy chọn
  `passwordPolicy` của `Fixtures.role`.
