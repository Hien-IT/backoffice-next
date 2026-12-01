# Implementation Plan: Password policy chi tiết theo hệ thống và theo access policy

**Branch**: `035-password-policies` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=035-password-policies`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/035-password-policies/spec.md`

## Summary

Admin tạo các password policy có tên (độ dài, loại ký tự, số ngày hết hạn, số ngày tối thiểu giữa hai lần tự đổi, số
mật khẩu cũ không dùng lại, regex), chọn
một cái làm mặc định ở Settings và gán cho từng access policy. Mỗi lần Backoffice đặt mật khẩu cho một user local, mật
khẩu phải đạt luật hiệu lực của user đó (gộp chặt nhất giữa các access policy của user; mặc định khi không cái nào gán)
và regex `auth_password_policy` có sẵn. Mật khẩu quá hạn thì app đưa user sang trang `/change-password` của 034; API
không chặn. Trang user và trang đổi mật khẩu có checklist luật tick khi gõ.

Cách làm (chi tiết ở [research.md](./research.md)): một migration riêng `20261202A` tạo hai bảng `backoffice_*`, hai cột
`bo_password_policy` và hai dòng `directus_fields` (R1); luật hiệu lực tính bằng một câu Knex theo user đích, không lọc
IP, không cache (R2); ba lời gọi mới trong `UsersService` ngay sau `checkPasswordPolicy`, lỗi là mảng
`FAILED_VALIDATION` với `type` mới (R3); lịch sử là bản sao chuỗi hash, "ghi nhận" bằng so hash ở ba thời điểm, kiểm
trùng bằng `argon2.verify` lần lượt; việc kiểm chỉ đọc, lịch sử ghi sau khi lưu thành công (R4, R14); cột hash che bằng
field hệ thống `special: conceal`, regex hỏng thì bỏ qua, luật Min Age Days (R13); hai route của 034 tính thêm `expired` (R5); service `ItemsService` + controller
admin cho password policy (R6); web: trang quản lý, hai ô chọn bằng cách sửa bản sao field, checklist trong `InputHash`
và trang đổi mật khẩu (R7); đồng bộ 032 thêm loại dòng `password_policy` của nhóm `access` (R8); parity, E2E, docs (R9
đến R11); ba lượt (R12).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, Joi 18.3.1, argon2 0.44.0,
`@backoffice/errors`, `@backoffice/validation`; web: Vue 3.5, Pinia, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3,
`BoForm`, `BoTable`, `BoDialog`, `BoNotice`, interface `select-dropdown`, `input`, `boolean`, `input-hash`; test: Vitest
3.2.4, supertest, Playwright 1.64.0, axe-core.

**Storage**: bảng `backoffice_password_policies`, `backoffice_password_history`; cột uuid nullable
`bo_password_policy` trên `directus_settings` và `directus_policies` kèm hai dòng `directus_fields`; qua migration riêng
`20261202A` (up only, Knex, 7 vendor, chạy lại được), ghi `backoffice_migrations`. Không Redis key mới, không cache mới,
không vào response cache dùng chung ([data-model.md](./data-model.md)).

**Testing**: unit API (migration, luật, kiểm, lịch sử, service, ba controller, sync), unit + browser web, parity
`auth/password-policies.test.ts` và profile `sync`, E2E hai spec ở `proxy-api`, `proxy-directus`, `cors`
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`, `libs/system-data`, `libs/types`, `libs/validation`) + FE (`apps/web`,
`apps/web-e2e`) + test (`tests/parity`) + docs.

**Performance Goals**: scenario benchmark hiện có không tệ hơn Directus quá 10 %. Đặt mật khẩu thêm 3–4 câu `select`
và tối đa 10 lần `argon2.verify` khi có luật lịch sử (đo trên máy dev: 272 ms cho 10 lần, R4; SC-010 dưới 5 giây).
`GET /backoffice/users/me/password` mỗi lần tải app thêm 4–5 câu `select`. Không benchmark riêng.

**Constraints**: không sửa `directus/` (I); chỉ bảng `backoffice_*`, cột `bo_*` + dòng `directus_fields`, migration
riêng; hash lịch sử là đúng chuỗi argon2 của Directus (II); endpoint có sẵn giữ dạng, khác biệt ghi D-218.x (III, X);
không token, cookie, `SECRET` mới (IV); không state trong process, không cache (VII); không biến env mới (VIII); comment
"DR", `Backoffice (spec 035, D-218…)` ở file port bị sửa (IX); coverage BE ≥ 80 %, FE ≥ 60 % (X); giao diện theo
design-system, recipe mới Q-52 duyệt 2026-12-02 (XII).

**Scale/Scope**: API 1 migration, 4 file module mới (`auth/password-policy/{rules,check,history,status}.ts`), 1 service
+ 2 controller mới, sửa `users.service.ts`, `backoffice-users-password.controller.ts`, `app.module.ts`, `providers.ts`,
GraphQL deny list, 8 file `sync/`, `libs/system-data` (hai yaml), `libs/types` và `libs/validation` (mỗi cái một dòng
kiểu); web 2 trang, 1 component, 2 composable, 2 util, 1 helper field, sửa khoảng 12 file; parity 1 file mới + khoảng
8 sửa; E2E 2 spec; docs; D-218..D-218.5.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Đối chiếu `.specify/memory/constitution.md` (v3.4.0). Lúc plan chỉ nguyên tắc II được đọc nguyên văn; khi analyze
2026-12-02 đã đọc nguyên văn I–XII và mục "Quy trình phát triển và cổng kiểm tra", các dòng dưới sửa theo.

- [x] I. PASS: không sửa `directus/`. File port bị sửa giữ dòng `Ported from` và có comment 035: `users.service.ts`,
  `libs/types/src/items.ts`, `libs/validation/src/errors/failed-validation.ts`, web `InputHash.vue`, `FormField.vue`,
  `use-validation-error-details.ts`, `ProjectRoute.vue`, `PolicyItemRoute.vue`, `stores/user.ts`, `ResetForm.vue`,
  `AcceptInviteRoute.vue`. `checkPasswordPolicy`, `passwd.ts` không đổi.
- [x] II. PASS: hai bảng tiền tố `backoffice_`, hai cột tiền tố `bo_` trên bảng `directus_*` kèm dòng `directus_fields`,
  một migration riêng chỉ `up`, chỉ Knex, chạy lại được; không FK tới bảng Directus; không sửa bảng hay cột gốc.
  `directus_users.password` vẫn do `UsersService` ghi như Directus; lịch sử lưu đúng chuỗi đó. `id` của password policy
  là UUID v4 (collection hệ thống). `GET /collections` của hai app khác nhau ở hai bảng mới (D-218.5, normalizer).
  "Chạy được trên 7 vendor": đo trên Postgres, MySQL, SQLite của CI; MSSQL, Oracle, CockroachDB, MariaDB không đo ở
  035 (như 034: `nightly.yml` tắt lịch, chỉ chạy tay khi chủ dự án yêu cầu); migration chỉ dùng Knex schema builder.
- [x] III. PASS với D-218 (route mới và route 034 mở rộng, 404 ở Directus), D-218.1 (đặt mật khẩu vi phạm bị từ chối;
  giống hệt Directus khi không có password policy và khi regex Settings sai), D-218.2 đến D-218.5 (`doc`).
- [x] IV. PASS: không đụng token, cookie, `SECRET`, `AuthenticationService`; phiên dùng chung qua DB.
- [x] V. PASS: `auth/password-policies.test.ts` đo cả phần giống (không có policy) và phần khác (D-218.1) trên ba vendor
  của CI; profile `sync` cho R8; danh sách cứng của `bootstrap` và `deploy` cập nhật.
- [x] VI. PASS: controller NestJS + service kế thừa `ItemsService`; module hàm thuần cho luật; Vue 3 Composition API.
- [x] VII. PASS: không config FE mới, không cache, không khóa mới; migration dưới lock `backoffice-migrations` có sẵn;
  hai replica cùng ghi nhận một user chỉ sinh dòng trùng vô hại (R4).
- [x] VIII. PASS: không biến env mới; `HASH_*` có sẵn quyết định chi phí `verify`.
- [x] IX. PASS: comment "DR"; chuỗi giao diện và docs không có chữ Directus (`check-brand`).
- [x] X. PASS: tiếng Việt cho spec/plan, tiếng Anh cho code, comment và commit message (commit ghi "wave N"); coverage;
  không email; D-218..D-218.5 trong spec, chủ dự án kiêm tech lead duyệt 2026-12-02. Hiệu năng: mọi lần ghi mật khẩu
  thêm vài câu `select` và một lần chèn lịch sử; T041 chạy benchmark `auth` như 029 và dừng nếu tệ hơn 10 %.
- [x] XI. PASS: không SAML, websocket, AI; user LDAP/SSO ngoài phạm vi.
- [x] XII. PASS sau khi đọc nốt ở analyze 2026-12-02 (lúc plan ghi "chưa đủ"): `README.md` và `qa/handoff-checklist.md`
  toàn bộ; `component-specs.md` dòng 10–325 (Conventions, Focus-visible, Shared form classes, Tiers, mọi recipe Tier 1)
  và các recipe Tier 3 Table simple, ValueNull, Field label row, ValidationErrors notice, Q-2, Q-8, Q-19, Q-25, Q-26,
  Q-47, Q-48, Q-49, Q-51, Acceptance criteria; `layout-patterns.md` §5, §6, yêu cầu a11y của §7, §8 Form grid và Form
  card, §12. Chưa đọc: recipe Tier 3 của component 035 không dùng và các phần khung app 035 không đổi (§1–§4, Drawer,
  §9–§11, §13–§15), như 034. Trang ghép từ recipe có sẵn (contracts/web.md, mục "Theo recipe có sẵn"); mẫu mới duy nhất
  là checklist (Q-52, duyệt 2026-12-02); không token hay màu mới. T052 đọc bảng contrast của `migration-guide.md` và
  đọc lại nguyên văn các recipe ngay trước khi viết component. Kết quả T052 (lượt 3): không recipe nào mâu thuẫn với
  contracts/web.md; mọi cặp màu của checklist có trong bảng, trừ chữ `success-400` trên nền card tối `white/0.03`
  (8.63:1, đạt), thêm một dòng vào bảng; icon dòng đạt theo màu chữ của dòng (`success-700`), không theo
  `success-600` của "State icon" (axe báo thiếu contrast ở chế độ sáng khi icon là chữ của font icon).

**Re-check sau Phase 1** (và sau analyze 2026-12-02): không vi phạm. D-218..D-218.5 và 15 điểm ở bảng dưới: chủ dự án
duyệt 2026-12-02.

## Project Structure

### Documentation (this feature)

```text
specs/035-password-policies/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R14)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: api.md, web.md, tests.md
├── checklists/requirements.md, security.md, api-compat.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
libs/
├── system-data/src/collections/collections.yaml                      # + 2 bảng, hidden (R1)
├── types/src/items.ts                                                # preMutationError: lỗi hoặc mảng lỗi (R3)
├── system-data/src/fields/backoffice-password-history.yaml, index.ts # field hệ thống có dấu che (R13)
└── validation/src/errors/failed-validation.ts                        # + 8 type password_* (R3)
apps/api/src/
├── database/backoffice-migrations/
│   ├── 20261202A-create-password-policies.ts (+ .test.ts, mới)       # R1
│   └── index.ts, *.test.ts có danh sách version                      # + 20261202A
├── auth/password-policy/ (mới)
│   ├── rules.ts (+ .test.ts)                                         # fetchPasswordRules, mergeRules (R2)
│   ├── check.ts (+ .test.ts)                                         # violations, assertPasswordRules (R3)
│   ├── history.ts (+ .test.ts)                                       # recordPasswords, reusedPassword, lastRecorded (R4, R14)
│   ├── status.ts (+ .test.ts)                                        # passwordStatus: cờ, hết hạn, tuổi tối thiểu (R5, R13)
│   └── conceal.test.ts                                               # dấu che của cột hash (R13)
├── services/
│   ├── users.service.ts (+ .test.ts)                                 # 3 lời gọi kiểm, ghi lịch sử, xóa lịch sử (R3, R4)
│   └── backoffice-password-policies.service.ts (+ .test.ts, mới)     # R6
├── controllers/
│   ├── backoffice-password-policies.controller.ts (+ .test.ts, mới)  # CRUD admin (R6)
│   ├── backoffice-password-rules.controller.ts (+ .test.ts, mới)     # GET users/:pk/password-rules (R2)
│   └── backoffice-users-password.controller.ts (+ .test.ts)          # expired, ghi nhận (R5)
├── services/graphql/schema/index.ts                                  # SYSTEM_DENY_LIST + 2
├── sync/{groups,state,types,source,diff,apply}.ts (+ test)           # loại password_policy, phụ thuộc, booleans (R8)
├── services/backoffice-sync.service.ts                               # targetRefs.passwordPolicies (R8)
└── app.module.ts, providers.ts                                       # đăng ký
apps/web/src/
├── composables/use-password-policies.ts, use-password-rules.ts (+ test, mới)
├── utils/password-rules.ts, password-rule-errors.ts (+ test, mới)
├── components/PasswordRules.vue (+ test, browser test, mới)          # Q-52
├── modules/settings.ts, settings/components/SettingsNavigation.vue   # route, mục menu
├── modules/settings/routes/password-policies/ (mới)                  # PasswordPoliciesRoute, PasswordPolicyItemRoute, field.ts
├── modules/settings/routes/project/ProjectRoute.vue (+ test)         # ô chọn mặc định
├── modules/settings/routes/policies/PolicyItemRoute.vue (+ test)     # ô chọn sau enforce_tfa
├── interfaces/input-hash/InputHash.vue (+ test)                      # checklist ở directus_users.password
├── components/form/FormField.vue, composables/use-validation-error-details.ts # chuỗi cho type password_*
├── routes/ChangePasswordRoute.vue (+ test), reset-password/ResetForm.vue, AcceptInviteRoute.vue
├── stores/user.ts (+ test)                                           # passwordExpired
├── stores/collections.ts, data-model/CollectionsRoute.vue            # deny list + 2 bảng
├── lang/overlay/en-US.ts, vi-VN.ts                                   # chuỗi (contracts/web.md)
├── test-utils/fetch.ts                                               # KNOWN_REQUESTS
└── docs/content/guides/users.md, content/en/guides/users.md, api/supplement/*, generated
apps/web-e2e/src/
├── settings-password-policies.spec.ts, users-password-policy.spec.ts (mới)
└── helpers/allowed-paths.ts
tests/parity/
├── fixtures/password-rules/cases.json (mới, ở tests/)                # bảng ca dùng chung API và web
├── accepted-differences.ts                                           # D-218..D-218.5 (doc)
└── src/
    ├── suite.ts, auth/password-policies.test.ts (mới)
    ├── sync/diff.test.ts, sync/apply.test.ts
    ├── normalizers.ts                                                # regex GraphQL + 2 tên bảng
    └── bootstrap/cli.test.ts, bootstrap/cross.test.ts, deploy/backoffice-migrations.test.ts
design-system/docs/component-specs.md                                 # Q-52, Q-53, sửa Q-51
specs/015, 016, 032, 034 spec.md                                      # "(035: ...)"
tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md
```

**Structure Decision**: không project Nx hay lib mới. Logic luật nằm trong `apps/api/src/auth/password-policy/` (cạnh
`auth/passkey/`) dưới dạng hàm nhận `{ knex, schema }`, để `UsersService` (code port) chỉ thêm ba lời gọi và hai
controller dùng lại. Không service NestJS riêng cho luật: không có state, không có phụ thuộc cần tiêm. Web lặp lại hàm
kiểm thuần (không import lib của API), giữ đồng bộ bằng một bảng ca kiểm chung.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Điểm | Vì sao cần | Phương án đơn giản hơn bị bác |
|------|------------|-------------------------------|
| (bỏ khi analyze 2026-12-02) XII chưa đủ ở bước plan | Đã đọc nốt; XII đạt | |

## 15 điểm chủ dự án duyệt 2026-12-02 (cùng lượt duyệt D-218, "Duyệt như đề xuất")

Cột "Đề xuất" là điều đã chốt.

| # | Điểm | Đề xuất | Phương án khác |
|---|------|---------|----------------|
| 1 | D-218..D-218.4 (D-218.5 thêm và duyệt khi checklist) | Như bảng của spec; D-218.1 đổi loại `http` → `doc` (đo từng app, R9) | Entry `http` cho `/users` |
| 2 | Định dạng lỗi (R3) | Mảng `FAILED_VALIDATION`, `field: password`, `type` mới `password_*` (bảy lúc duyệt, tám từ checklist với `password_min_age`); mở hai kiểu trong `libs/types`, `libs/validation` | Mã lỗi riêng |
| 3 | Thứ tự kiểm (R3) | Regex Settings sai → trả đúng lỗi của Directus và dừng; qua được mới gom mọi vi phạm của password policy | Gom cả hai trong một phản hồi |
| 4 | Role và access policy đổi cùng lần lưu (R2) | Role mới trong payload được tính; access policy gán trực tiếp đổi trong cùng payload, và role/policy tạo lồng khi tạo user, chưa tính ở lần đó | Diễn giải cú pháp lồng trước khi ghi |
| 5 | `GET /backoffice/users/me/password` có ghi (R5) | Ghi một dòng lịch sử khi hash khác dòng mới nhất; lỗi ghi thì bỏ qua | Ghi nhận ở lúc đăng nhập (phải sửa `AuthenticationService`) |
| 6 | Route mới `GET /backoffice/users/:pk/password-rules` (R2) | Chính mình, admin, hoặc người có quyền update user đó; trả cả regex của Settings trong `patterns` | Trả luật trong `GET users/me/password` (không dùng được cho trang của user khác) |
| 7 | Checklist ở trang user (R7) | Vẽ trong interface `input-hash` khi field là `directus_users.password`; luật đọc ở lần focus đầu | Card riêng dưới form |
| 8 | Recipe Q-52 và chuỗi ([contracts/web.md](./contracts/web.md)) | Lớp "Hint"/"Success message" có sẵn, icon khác hình, chữ `sr-only`; nhãn tiếng Việt giữ "Password policy" | Design owner sửa |
| 9 | Ba lượt (R12) | API lõi; đồng bộ 032 + docs API; web | Hai lượt (gộp 1 và 2) |
| 10 | Sửa nhiều user một lần với luật lịch sử (R4) | Không giới hạn; K user × N hash kiểm lần lượt (100 × 10 ≈ 30 giây theo số đo) | Giới hạn số user mỗi lần khi payload có mật khẩu |
| 11 | Hai request cùng ghi nhận (R4) | Chấp nhận dòng trùng, không unique index | Unique `(user, password)` |
| 12 | Bảng policy không có cột ngày (R1) | Bỏ `date_created` | Giữ và thêm vào `ignore` của đồng bộ |
| 13 | Hướng dẫn trong app (R11) | Mục mới trong `guides/users.md`, không ảnh mới | Trang guide riêng có ảnh chụp bằng `docs:shots` |
| 14 | Hai mặc định chưa hỏi ở clarify | Require Special = không phải chữ, số, khoảng trắng; hoa/thường theo Unicode; gán hoặc rút ngắn Expiry Days có thể làm mật khẩu quá hạn ngay | |
| 15 | Ngoài 035, chỉ báo (R8) | Cột boolean `unique` của loại `index` ở đồng bộ 032 có thể luôn báo `changed` giữa hai vendor khác nhau; không sửa ở 035 | Sửa cùng lúc bằng trường `booleans` |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-02)

- **Edge Cases** (R2): "Đổi role/access policy và mật khẩu trong cùng một lần lưu" → role mới trong payload được tính;
  access policy gán trực tiếp đổi trong cùng payload chưa tính ở lần đó. "Tạo user mới" thêm: role hay access policy tạo
  lồng trong cùng payload không tính.
- **D-218.1** (R9): loại `doc`, đo bằng test từng app. Thêm câu: regex Settings sai thì phản hồi giống Directus.
- **FR-019** (R3): một lỗi cho mỗi luật vi phạm của password policy; khi regex `auth_password_policy` đã sai thì phản
  hồi là lỗi hiện nay và không kiểm tiếp; GraphQL trả lỗi đầu tiên.
- **FR-016** (R2): tên route đọc luật; `patterns` gồm cả regex của Settings.
- **FR-040, bảng "Cần xác nhận"** (R7): checklist ở trang user nằm trong ô Password và đọc luật ở lần focus đầu.
- **Bảng hiện trạng** #2, #10, #11, #12 cập nhật theo code đã đọc; thêm #15 (không có slot theo field trong `BoForm`),
  #16 (`fetchPolicies` luôn lọc IP), #17 (lỗi nhiều phần tử qua `error-handler`).
- **Assumptions**: SC-010 có số đo ban đầu; thêm giới hạn 7 (sửa nhiều user một lần với luật lịch sử chậm theo số
  user), giới hạn 8 (hai request cùng ghi nhận có thể sinh dòng trùng).

## Sửa sau `/speckit.checklist` (2026-12-02, checklists/security.md 41 mục, checklists/api-compat.md 26 mục)

23 phát hiện (15 bảo mật, 8 tương thích), đã sửa cùng ngày. Ba điểm đổi thiết kế, chủ dự án chốt 2026-12-02:

| Điểm | Trước | Sau |
|------|-------|-----|
| Cột hash của lịch sử | không dấu che (đọc được qua export ra file, flow đọc item) | field hệ thống `special: conceal` trong `libs/system-data` (R13); extension của admin và bảng được Directus đưa vào quản lý là giới hạn 10 |
| Regex đang lưu mà không dựng được | coi như vi phạm `password_regex` | bỏ qua riêng luật đó, log `warn` (FR-060) |
| Đổi liên tiếp để quay lại mật khẩu cũ | không xét | luật mới Min Age Days: cột `min_age_days`, lỗi `password_min_age`, chỉ khi user tự đổi và không đang bị bắt đổi (FR-057 đến FR-059) |

Sửa khác:

- spec: FR-011, FR-016, FR-017, FR-026, FR-030, FR-049, Edge Cases, D-218.5, giới hạn 9–11, SC-014 (xem mục "Sửa khi
  `/speckit.checklist`" của spec).
- data-model: `min_age_days`; `date_created` có mặc định `now` (MySQL 5.7); mục "Dấu che" và "Tuổi tối thiểu".
- contracts/api.md: mục "Bổ sung khi checklist"; tên mutation GraphQL không còn viết theo trí nhớ; `provider` sau lần
  lưu.
- contracts/web.md: ô và dòng checklist của Min Age Days, hai chuỗi mới; không còn câu hỏi mở.
- contracts/tests.md: mục "Bổ sung khi checklist".
- research: R13 và ba điểm [Inference] mới (#12 đến #14).

Thêm vào cấu trúc file: `libs/system-data/src/fields/backoffice-password-history.yaml` (mới) và
`libs/system-data/src/fields/index.ts`; `libs/types/src/items.ts` thêm một field tùy chọn của `MutationOptions` cho
reset (R13).

Xác nhận cùng ngày: giới hạn 4, 5, 9, 10; D-218.5; icon mục menu `password`. Giới hạn 11 (Min Age Days tính từ lần ghi
nhận gần nhất) là hệ quả của cách tính đã chốt, chưa hỏi riêng.

## Sửa sau `/speckit.analyze` (2026-12-02, 39 phát hiện, chủ dự án: sửa tất cả)

| Mức | Phát hiện | Sửa |
|-----|-----------|-----|
| CRITICAL | XII: plan chưa đọc đủ design-system | Đọc nốt (xem Constitution Check XII); contracts/web.md thêm mục "Theo recipe có sẵn"; T052 đổi thành đọc bảng contrast và đọc lại trước khi viết |
| HIGH | Bước ghi nhận chạy trước khi kiểm, nên lần lưu bị từ chối vẫn ghi lịch sử; mốc Min Age có hai cách đọc | Kiểm chỉ đọc (mật khẩu hiện tại luôn là mật khẩu gần nhất); lịch sử ghi sau khi lưu thành công; Min Age tính từ dòng khớp hash hiện tại, bất kể ai đặt (R14, FR-019, FR-028, FR-057) |
| HIGH | Test ghi "tự đổi lần hai mới bị chặn" trái luật | quickstart, tests, T027, T029 theo luật mới; edge case admin đặt hộ không bật cờ của 034 |
| HIGH | contracts/tests.md còn "regex hỏng → `password_regex`" | Sửa |
| HIGH | D-218 ghi route của 034 trả luật | Sửa |
| HIGH | Thiếu ca parity cho `PATCH /users` hàng loạt, import, flow | Thêm vào T024 |
| MEDIUM, LOW | Câu chữ và số liệu cũ (R1–R12, bảy `type`, chín field, D-218..D-218.4), lịch sử cho user không local, phạm vi đọc bảng, hai request 404 ở Directus, `sync_duplicate_name` (chủ dự án duyệt), FR-022, FR-036, phiên passkey, ngưỡng SC-010, vendor, benchmark, commit tiếng Anh, thứ tự task, đường dẫn file | Sửa ở spec, plan, research (R14), contracts, tasks, checklists |

Không thêm task mới: các ca thêm vào task có sẵn (81 task).
