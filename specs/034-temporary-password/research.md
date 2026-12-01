# Research: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập (034)

Đọc code ngày 2026-12-01, chưa chạy thử. Mục ghi [Inference] là suy ra từ code và PHẢI có test xác nhận ở task; không
có mục [Unverified] cần thử trước khi viết code (không dependency mới).

## R1. Migration `20261201A`: cột và dòng field

- **Decision**: file `apps/api/src/database/backoffice-migrations/20261201A-add-password-change-required.ts`, theo đúng
  mẫu `20261026A`: `hasColumn('directus_users', 'bo_password_change_required')` → `alterTable` thêm
  `table.boolean(...).defaultTo(false)` trong try/catch (race không khóa), rồi dòng `directus_fields`
  (`collection: directus_users`, `special: cast-boolean`, `interface: boolean`, `width: half`, `translations`
  en-US "Require Password Change at Login" / vi-VN "Bắt đổi mật khẩu khi đăng nhập") nếu chưa có, cuối cùng xóa dòng
  trùng (giữ id nhỏ nhất). Dòng không `hidden`, không `readonly`. Đăng ký trong `index.ts`.
- **Rationale**: mẫu đã chạy trên 7 vendor (022, 029); dòng `directus_fields` để form user của cả hai app hiện toggle và
  Data Model không liệt kê cột là "Database Only".
- **Giá trị null**: cột nullable; trên vendor không điền mặc định cho dòng có sẵn khi thêm cột nullable (MSSQL không có
  `WITH VALUES`) user cũ có null. Mọi chỗ đọc coi null là tắt (FR-004) [Inference: kiểm trong test migration và test
  controller với giá trị null].
- **Alternatives**: bảng `backoffice_*` riêng (thêm join, toggle không hiện trên form: bác); cột thời hạn (ngoài phạm
  vi).

## R2. Vị trí toggle trên form user

- **Hiện trạng**: `BoForm` lấy field bằng `fieldsStore.getFieldsForCollection`, xếp field hệ thống (`meta.system`)
  trước, field từ `directus_fields` sau (`apps/web/src/stores/fields.ts:342`). Một dòng `directus_fields` trên
  `directus_users` vì vậy luôn nằm cuối form, sau nhóm Admin Options, dù `sort` là gì; Directus app cũng vậy.
- **Decision**: ở Backoffice, `UserItemRoute.vue` đã tự dựng danh sách `fieldsFiltered` cho `BoForm`
  (`UserItemRoute.vue:150`); thêm một bước chuyển `bo_password_change_required` tới ngay sau `password` (chỉ ở web, như
  D-182 của 022). Directus app hiện toggle ở cuối form. Ghi vào D-217.3.
- **Rationale**: đúng FR-001 (ngay sau ô Password) với vài dòng; không thêm field vào `users.yaml` (sẽ trùng với dòng
  DB và lệch `GET /fields` với Directus).
- **Cần kiểm ở task** [Inference]: `BoForm` giữ thứ tự của prop `fields` khi không truyền `collection`. Nếu `BoForm`
  xếp lại, quay lại hỏi chủ dự án trước khi để toggle ở cuối form (Admin Options) và sửa câu chữ FR-001.
- **Bố cục**: Email và Password đang chung một hàng (half + half); toggle half nằm đầu hàng kế tiếp, trước Avatar
  (full). Chủ dự án kiêm design owner duyệt 2026-12-01.

## R3. App đọc cờ của user thường bằng cách nào (FR-012)

- **Decision**: `GET /backoffice/users/me/password` trả `{ data: { change_required: boolean } }`. Request này vừa là
  probe (Directus 404 → app không chuyển trang, FR-011) vừa là chỗ đọc cờ. `change_required` = cờ bật **và**
  `provider = 'default'` (máy chủ quyết định, web không tự so provider). **D-217.1 bỏ.**
- **Rationale**: phương án "thêm cột vào quyền read tối thiểu của `directus_users`" trông là một dòng yaml nhưng kéo
  theo: `GET /users/me` của user thường lệch Directus; quyền tối thiểu cũng đi vào `GET /permissions/me` và schema
  GraphQL của user thường nên hai chỗ đó cũng lệch [Inference]; vẫn phải có một GET để nhận biết API là Directus. Một GET
  dưới `/backoffice/` làm cả hai việc, không lệch endpoint có sẵn nào, không thêm normalizer.
- **Chi phí**: thêm một request mỗi lần app hydrate (một `select` theo khóa chính). Response không vào cache dùng chung
  (`res.locals.cache = false`, như controller passkey): cache khóa theo user sẽ trả `true` cũ sau khi đổi.
- **Alternatives**: yaml (bác, lý do trên); claim trong token (web ở session mode không đọc được token, refresh làm mất
  claim; và 034 không đụng `AuthenticationService`); thêm vào `/policies/me/globals` (lệch endpoint Directus).

## R4. `POST /backoffice/users/me/password`

- **Decision**: controller mới `backoffice-users-password.controller.ts` (`@Controller('backoffice')`, hai route). POST:
  1. Không `req.accountability.user` (public, share) → `InvalidCredentialsError` (401), như `me()` của controller passkey.
  2. Body Joi `{ password: string, required }`, sai → `InvalidPayloadError` (400).
  3. Đọc `provider`, `password` (hash), `bo_password_change_required` của user bằng Knex (field `password` có special
     `conceal`, đọc qua ItemsService chỉ ra dấu sao).
  4. Cờ không bật hoặc `provider !== 'default'` → `ForbiddenError` (403). Endpoint **chỉ** dùng được khi đang bị bắt đổi.
     "Cờ bật" là giá trị thật sau khi ép kiểu (`true` hoặc `1`): Knex trả `1`/`0` trên MySQL, SQLite, MSSQL, Oracle (sửa
     khi checklist 2026-12-01).
  5. Có hash và `argon2.verify(hash, password)` đúng → `InvalidPayloadError` (400, mật khẩu mới trùng mật khẩu hiện
     tại). User chưa có mật khẩu (hash null): bỏ bước này (sửa khi checklist 2026-12-01).
  6. `usersService({ accountability: { ...req.accountability, admin: true }, schema }).updateOne(user, { password,
     bo_password_change_required: false })`; trả 204.
- **Rationale**:
  - Bước 6 dùng lại toàn bộ đường của `PATCH /users/me`: `checkPasswordPolicy` (`users.service.ts:95`, lỗi
    `FAILED_VALIDATION` như hiện nay), hash bằng special `hash`, một transaction cho cả hai field (FR-019), activity và
    revision do chính user (accountability giữ `user`, `ip`, `userAgent`), sự kiện `users.update` cho flow/extension, và
    `clearUserSessions(keys, this.accountability?.session)` (`users.service.ts:302`) giữ phiên đang dùng, xóa phiên khác
    (FR-020). Accountability sao chép với `admin: true` là mẫu có sẵn để bỏ kiểm quyền mà giữ người làm
    (`backoffice-permissions.controller.ts:47`, `users.service.ts:566`).
  - Không gọi với `accountability: null`: không có activity và `clearUserSessions` xóa luôn phiên đang dùng.
  - Bước 4 hẹp hơn mặc định ban đầu của spec ("admin tắt cờ giữa chừng thì lần lưu vẫn thành công"): nếu cho đổi khi cờ
    tắt, endpoint thành đường đổi mật khẩu không cần quyền và không cần mật khẩu cũ cho mọi user local. Giữ hẹp; web xử
    lý 403 bằng cách đọc lại cờ rồi rời trang. Chủ dự án duyệt 2026-12-01 (spec sửa Edge Cases, FR-023).
  - Bước 4 dùng 403 cho cả user không local (prompt plan ghi 400): một điều kiện, cùng mã với "không được phép".
- **Token không có session** (JSON mode, static token): `accountability.session` rỗng nên mọi phiên của user bị xóa, như
  `PATCH /users/me` hiện nay. App web dùng session mode nên không ảnh hưởng.
- **Không giới hạn số lần riêng**: user đã đăng nhập; rate limiter chung áp dụng như mọi route.
- **Cần kiểm ở task** [Inference]: revision của lần update không chứa mật khẩu dạng rõ (FR-022; hành vi của đường
  `PATCH /users/me` có sẵn); activity có `user` là người gọi.
- **Alternatives**: thêm method vào `UsersService` (sửa code port, không cần); service riêng (thừa cho ~20 dòng).

## R5. API không chặn (FR-028)

- **Decision**: không claim ở token, không middleware, không sửa `AuthenticationService`, `authenticate.ts`, GraphQL.
- **Hệ quả đã chấp nhận** (chủ dự án 2026-12-01, clarify câu 4): user có cờ bật gọi thẳng API vẫn chạy; user có quyền
  sửa `directus_users` trên chính mình tự tắt được cờ.

## R6. Web: store, guard, route, trang

- **Store** (`stores/user.ts`): `passwordChangeRequired = ref(false)`; trong `hydrate()` thêm vào `Promise.all` một
  `apiFetch('/backoffice/users/me/password')` (fetch thô như probe passkey, không qua `sdk.request` để 404/401 không
  thành lỗi), mọi lỗi hay mã khác 200 → `false`; `dehydrate()` đặt lại `false`. Không cần composable probe riêng.
- **Guard** (`router/guard.ts`), trong khối `currentUser && !('share' in currentUser)`, **trước** nhánh `/tfa-setup`
  (FR-010):
  - cờ bật và `to.path !== '/change-password'` → `/change-password` (kèm `?redirect=` khi `last_page !== to.fullPath`,
    như nhánh TFA);
  - cờ bật và đang ở `/change-password` → `return` (không rơi xuống nhánh TFA);
  - cờ tắt và `to.path === '/change-password'` → `last_page || '/login'` (FR-009).
- **Route**: `{ name: 'change-password', path: '/change-password', meta: { track: false } }` (không public, không ghi
  `last_page`). `/logout` đã là route public nên luôn tới được (FR-008).
- **Trang** `routes/ChangePasswordRoute.vue`: `PublicView`, tiêu đề, mô tả, hai `BoInput type="password"`
  (`autocomplete="new-password"`), `BoButton` submit, liên kết đăng xuất tới `/logout`; `useSafeRedirect` như
  `TfaSetupRoute.vue`. Thành công (204): `userStore.passwordChangeRequired = false`, rồi mở `redirect` an toàn hoặc
  `last_page` hoặc trang mặc định như `TfaSetupRoute`. 403: gọi lại `userStore.hydrate()` rồi điều hướng (cờ đã tắt ở
  nơi khác). Nhánh cài TFA chạy tự nhiên ở lần điều hướng kế tiếp.
- **Lỗi**: hai ô không khớp → lỗi gắn với ô nhập lại (chuỗi `confirm_password` kiểu lỗi đã có: "Passwords do not
  match"), không gửi request; lỗi API (`FAILED_VALIDATION` policy, `INVALID_PAYLOAD` trùng mật khẩu) hiện bằng `BoNotice`
  + `translateAPIError` như `reset-password/ResetForm.vue`. Spec sửa câu "lỗi dưới ô" cho khớp (xem plan).
- **Chuỗi**: overlay en-US/vi-VN: tiêu đề, mô tả, nhãn "mật khẩu mới", nút, lỗi trùng mật khẩu; dùng lại `password`,
  `confirm_password`, `sign_out` đã có.
- **Alternatives**: hộp thoại chặn trong app shell (app shell đã tải dữ liệu làm việc: trái FR-008); trang trong
  `PrivateView` (hiện sidebar).

## R7. Đối chiếu với Directus (parity)

- **Decision**: `tests/parity/src/auth/temporary-password.test.ts` trong `FULL_FILES` (và `REDUCED_FILES` nếu rẻ):
  - `appRequest` từng app: Directus 404 ở GET và POST; Backoffice GET `false` → admin bật cờ → GET `true` → POST đổi →
    GET `false`, phiên đang dùng còn, mật khẩu cũ bị từ chối.
  - `parity()`: admin `PATCH /users/:pk` với `password` + cờ; `GET /users/:pk?fields=bo_password_change_required`;
    `GET /fields/directus_users/bo_password_change_required`; user có cờ bật `GET /users/me` và một `GET /items/...`
    (API không chặn, FR-028).
  - Cờ Backoffice tắt thì Directus đọc thấy `false` (cùng DB).
- `accepted-differences.ts`: D-217, D-217.2, D-217.3 loại `doc` (route chỉ Backoffice kiểm từng app như D-207).
- Dump profile `bootstrap`: `dump.ts:45` đã bỏ mọi cột `bo_*` (D-180); dòng `directus_fields` mới nằm trong dữ liệu
  dump [Inference: kiểm cách 022/029 xử lý dòng `directus_fields` của họ trong `bootstrap/cross.test.ts` và làm theo].
- Danh sách version migration trong các test có sẵn (`20261028A…test.ts`, `deploy/backoffice-migrations.test.ts`) thêm
  `20261201A`.

## R8. E2E

- **Decision**: `apps/web-e2e/src/users-temporary-password.spec.ts`, ba cấu hình:
  - `proxy-api`: admin mở trang user test, gõ mật khẩu, bật toggle, Save; user đăng nhập → `/change-password`; mở
    `/content` → về lại; hai ô không khớp; mật khẩu trùng; đổi đúng → vào app; đăng xuất, mật khẩu cũ bị từ chối, mật
    khẩu mới vào thẳng; axe trên trang đổi.
  - `proxy-directus`: bật cờ qua API, user đăng nhập → vào app, không có `/change-password`.
  - `cors`: như `proxy-api` (trang ở origin khác; không phụ thuộc hostname như passkey).
- `helpers/allowed-paths.ts` thêm GET/POST `/backoffice/users/me/password`; web `test-utils/fetch.ts` `KNOWN_REQUESTS`
  thêm hai dòng. Test perf đếm request lúc tải app phải thêm request probe (bài học 029: users perf test liệt kê probe
  passkey).
- **Rủi ro** [Inference]: 404 của probe ở `proxy-directus` ra console như probe passkey; kiểm spec nào đang bắt console
  error.
- User test tạo mới trong spec và xóa ở cuối; không đổi mật khẩu admin dùng chung (bài học 032: bẫy đăng nhập E2E).

## R9. Tài liệu trong app (033) và design-system

- Hướng dẫn: mục mới trong `apps/web/src/docs/content/guides/users.md` và `content/en/guides/users.md` (đặt mật khẩu
  tạm, user thấy gì, giới hạn: gọi thẳng API không bị chặn). Không ảnh mới ở lượt đầu (ảnh chụp bằng `docs:shots` là
  việc tay, thêm sau nếu chủ dự án muốn). Không dùng chữ "Directus" (`check-brand`).
- API reference: `apps/web/src/docs/api/supplement/backoffice.yaml` thêm `/backoffice/users/me/password` (GET, POST, ai
  gọi được), `supplement/en.json` bản tiếng Anh, chạy lại `sync-docs-api.mjs` (số operation tăng 2).
- `design-system/docs/component-specs.md`: một recipe ngắn Q-51 "Change password page" trỏ về recipe trang cài TFA
  (Q-19) và `PublicView`; không component mới, không token mới.

## R10. Chia lượt

- Lượt 1 (API): migration + test, controller + test, đăng ký module, parity, `accepted-differences`, danh sách version,
  API supplement của docs.
- Lượt 2 (web): store, guard, route, trang, sắp field ở `UserItemRoute`, chuỗi, unit + browser test, E2E ba cấu hình,
  hướng dẫn docs, recipe Q-51, ghi chú "(034: ...)" ở spec 012/015, đóng spec.

## Điểm [Inference] phải có test trước khi đóng

| # | Điểm | Kiểm ở |
|---|------|--------|
| 1 | `BoForm` giữ thứ tự prop `fields` (R2) | unit `UserItemRoute` |
| 2 | Revision/activity không chứa mật khẩu rõ, `user` là người gọi (R4) | test controller + parity |
| 3 | Giá trị null của cờ coi như tắt trên mọi vendor (R1) | test migration, test controller |
| 4 | `/fields`, `/users` của admin giống nhau ở hai app (spec bảng hiện trạng #14) | parity |
| 5 | Dòng `directus_fields` mới trong dump `bootstrap` xử lý như 022/029 (R7) | parity `bootstrap` |
| 6 | 404 của probe không làm đỏ E2E `proxy-directus` (R8) | E2E |

### Kết quả lượt 1 (2026-12-01, local Postgres; MySQL, SQLite, `bootstrap` ở CI)

- #2 đúng: test controller (SQLite) thấy một activity `update` với `user` là người gọi và revision không chứa mật khẩu
  mới dạng rõ; parity Postgres thấy dòng `update` mới nhất của user do chính user ghi.
- #3 đúng trên SQLite: cờ null và `0` đọc là tắt, `1` là bật (test migration, test controller). MySQL chờ CI (bộ
  `reduced`).
- #4 đúng trên Postgres cho `GET /users/:pk?fields=bo_password_change_required` và
  `GET /fields/directus_users/bo_password_change_required` (parity, cùng `meta` với `interface: boolean`). Các suite có
  sẵn (OAS, GraphQL, schema snapshot, `/fields`): xem T017.
- #5: `bootstrap/dump.ts` đã bỏ mọi cột `bo_*` và dòng `directus_fields` của chúng (D-180) nên dòng mới được xử lý tự
  động; `bootstrap/cross.test.ts` thêm assert cột và dòng field chỉ có ở DB Backoffice khởi tạo. Chạy ở job CI.
- Giới hạn 5 của spec đo được ở cả hai app: sau khi người sửa user đặt mật khẩu, cookie phiên cũ bị 401, static token
  của user vẫn gọi được `GET /users/me`.
- Không dự tính trước: mọi ca của T005, T008, T012 xanh ngay ở lần chạy thứ hai; lần đầu đỏ một ca vì test lấy dòng
  activity mới nhất (là `login` của bước đăng nhập lại), sửa để lấy dòng `update`.

### Kết quả lượt 2 (2026-12-01, local: unit, browser, E2E ba cấu hình trên Postgres)

- #1 sai: `BoForm` không giữ thứ tự prop `fields`. `getFormFields` (bản port của DR) sắp theo `meta.group`, `meta.sort`
  rồi tách field hệ thống với field thường bằng một đường phân cách, nên đổi thứ tự mảng không có tác dụng. Cách làm
  (không sửa `BoForm`, vẫn đúng điều đã duyệt): trang user đưa cho `BoForm` một bản sao của toggle với `system: true`,
  `group` của Password và `sort` = sort của Password + 0.5. Thứ tự đo ở unit `UserItemRoute` và E2E `proxy-api`.
- #6 đúng: lỗi console của câu trả lời 4xx đã được bỏ qua (`NETWORK_ERROR` của `helpers/requests.ts`); E2E
  `proxy-directus` xanh với GET trạng thái nhận 404.
- Không dự tính trước: spec `users-tfa-token.spec.ts` tìm checkbox TFA bằng tên khớp `/...|Enabled/` rồi lấy cái đầu;
  toggle mới (interface `boolean`, nhãn phụ "Enabled") nay đứng trước field TFA nên spec bấm nhầm. Sửa locator chỉ tìm
  trong `[data-field="tfa_secret"]`.

### Kết quả CI (2026-12-01, run 46636904766 trên c2f3c330: 25 job xanh)

- #3 đúng trên MySQL và SQLite: `auth/temporary-password` xanh trong bộ `reduced` của hai vendor (cờ đọc ra `1`/`0`).
- #4 đúng: bộ `full` trên Postgres (GraphQL, OAS, `/fields`, `/users`, schema snapshot) và profile `sync` của 032 xanh,
  không thêm normalizer hay mã D (T017).
- #5 đúng sau một sửa test: run 46626219302 (lượt 1) đỏ ở `bootstrap/cli.test.ts`, vì test liệt kê các field `bo_*`
  trong `schema snapshot` của DB Backoffice chưa có `bo_password_change_required`; thêm field vào danh sách (c2f3c330),
  so sánh phần còn lại với Directus không đổi. `deploy-k8s` của run đó đỏ vì `isolated-vm` không tải được bản dựng sẵn
  lúc `pnpm install` (job khác cùng run tải được), run sau xanh.
- Không dự tính trước: axe báo `color-contrast` khi chụp lúc thông báo lỗi đang hiện dần; tắt transition trước khi quét
  như `users-passkey.spec.ts`.
- Ô bắt buộc không có dấu `*` nhìn thấy: `BoInput` không vẽ dấu này và form đăng nhập, đặt lại mật khẩu cũng không có;
  `required` nằm trên input (contracts/web.md, recipe Q-51 ghi theo).
