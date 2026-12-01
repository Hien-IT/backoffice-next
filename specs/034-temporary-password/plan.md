# Implementation Plan: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

**Branch**: `034-temporary-password` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=034-temporary-password`) | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/034-temporary-password/spec.md`

## Summary

Người sửa được user gõ mật khẩu vào ô Password có sẵn, bật toggle "Bắt đổi mật khẩu khi đăng nhập" (cột mới
`directus_users.bo_password_change_required`) và Save. Lần kế tiếp user local đó vào app Backoffice (mật khẩu, OTP hay
passkey), router guard đưa sang trang `/change-password`; user đặt mật khẩu mới, cờ tắt, phiên đang dùng giữ nguyên.
Chỉ chặn ở app như Directus làm với `enforce_tfa`; API không chặn (chủ dự án 2026-12-01).

Cách làm (chi tiết ở [research.md](./research.md)): migration riêng `20261201A` thêm cột và dòng `directus_fields` theo
mẫu `20261026A` (R1); toggle đứng sau Password nhờ một bước sắp trong `UserItemRoute.vue` (R2); một controller mới với
hai route dưới `/backoffice/`: `GET users/me/password` vừa là probe vừa trả cờ (R3, **D-217.1 bỏ**), `POST
users/me/password` gọi lại `UsersService.updateOne` bằng accountability của người gọi nâng `admin: true` để dùng nguyên
luật policy, hash, activity và "giữ phiên đang dùng" có sẵn (R4); không đụng `AuthenticationService`, token, middleware
(R5); web: một ref trong user store, một nhánh guard trước nhánh TFA, một route, một trang theo `TfaSetupRoute` (R6);
parity `auth/temporary-password.test.ts` với D-217, D-217.2, D-217.3 loại `doc` (R7); E2E ba cấu hình (R8); mục mới ở
docs 033 và recipe Q-51 (R9); hai lượt (R10).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, Joi 18.3.1, argon2 0.44.0,
`@backoffice/errors`; web: Vue 3.5, Pinia, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3, `PublicView`, `BoInput`,
`BoButton`, `BoNotice`, `useSafeRedirect`; test: Vitest 3.2.4, supertest, knex-mock-client, Playwright 1.64.0, axe-core.

**Storage**: cột boolean nullable `bo_password_change_required` (mặc định false) trên `directus_users` và một dòng
`directus_fields`, qua migration riêng `20261201A` (up only, Knex, 7 vendor, chạy lại được), ghi `backoffice_migrations`;
không bảng mới, không Redis key mới, không vào response cache dùng chung ([data-model.md](./data-model.md)).

**Testing**: unit API (migration, controller supertest), unit + browser web (store, guard, trang, thứ tự field), parity
`auth/temporary-password.test.ts`, E2E `users-temporary-password.spec.ts` ở `proxy-api`, `proxy-directus`, `cors`
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`) + FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`) + docs.

**Performance Goals**: scenario benchmark hiện có không tệ hơn Directus quá 10 %; tính năng thêm một `GET` nhẹ (một
`select` theo khóa chính) mỗi lần app hydrate, không đo riêng (Assumptions của spec).

**Constraints**: không sửa `directus/` (I); chỉ cột `bo_*` + dòng `directus_fields`, migration riêng (II); endpoint có
sẵn giống Directus, route mới dưới `/backoffice/` ghi D-217 (III, X); `SECRET`/cookie/session như Directus, không state
trong process (IV, VII); parity cho route mới và cho việc ghi cờ qua `/users` (V); không biến env mới (VIII); comment
"DR", `Backoffice (spec 034, D-217)` ở file port bị sửa (IX); coverage BE ≥ 80 %, FE ≥ 60 % (X); trang ghép từ recipe
có sẵn, token theme, trạng thái và bàn phím đủ (XII); không mã lỗi mới.

**Scale/Scope**: API 1 migration + 1 controller mới (kèm test) + 2 file sửa (`backoffice-migrations/index.ts`,
`app.module.ts`); web 1 trang mới (kèm test) + 6 file sửa (`stores/user.ts`, `router/guard.ts`, `router/index.ts`,
`UserItemRoute.vue`, overlay ×2) + `test-utils/fetch.ts`; parity 1 file mới + 3 sửa; E2E 1 spec mới + 1 helper sửa; docs
4 file nội dung + API supplement; D-217, D-217.2, D-217.3.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; file port bị sửa (`guard.ts`, `router/index.ts`, `stores/user.ts`,
  `UserItemRoute.vue`) giữ dòng `Ported from`; `users.service.ts`, `authentication.service.ts` không đổi.
- [x] II. PASS: cột `bo_password_change_required` trên `directus_users` kèm dòng `directus_fields` qua migration riêng
  `20261201A` (up only, Knex, 7 vendor, `hasColumn`, chạy lại được), ghi `backoffice_migrations`, chạy bởi
  `bootstrap`/`init`, kiểm ở `start` (có sẵn); không bảng mới; password, session, activity ghi đúng dạng Directus qua
  `UsersService` có sẵn.
- [x] III. PASS với D-217 (hai route mới chỉ Backoffice, 404 ở Directus), D-217.2 (Directus app không đọc cờ, `doc`),
  D-217.3 (giao diện); mọi endpoint có sẵn không đổi (D-217.1 bỏ nhờ R3).
- [x] IV. PASS: không đụng token, cookie, `SECRET`; phiên dùng chung qua DB; không state trong process.
- [x] V. PASS: `auth/temporary-password.test.ts` cho hai route mới (Directus 404, Backoffice luồng đủ) và `parity()` cho
  việc đặt/đọc cờ qua `/users`, `/fields`, cùng "API không chặn".
- [x] VI. PASS: controller NestJS gọi provider `UsersService` có sẵn; handler ~20 dòng, không service mới (R4); Vue 3
  Composition API.
- [x] VII. PASS: không config FE mới; không kho dùng chung mới; migration dưới lock `backoffice-migrations` có sẵn; GET
  không vào cache dùng chung; SIGTERM không đổi.
- [x] VIII. PASS: không biến env mới.
- [x] IX. PASS: comment "DR"; chuỗi giao diện không có chữ Directus; docs qua `check-brand`.
- [x] X. PASS: tiếng Việt cho spec/plan, tiếng Anh cho code; coverage; không email (D-33); D-217.x trong spec, chủ dự án
  kiêm tech lead duyệt sau plan; benchmark không đổi.
- [x] XI. PASS: không SAML, websocket, AI; user LDAP/SSO ngoài phạm vi của cờ.
- [x] XII. PASS sau khi sửa ở analyze 2026-12-01: lúc viết plan mới dò từ khóa, chưa đọc đủ. Đã đọc toàn bộ
  `design-system/README.md` và `qa/handoff-checklist.md`; ở `component-specs.md` các mục Conventions, Focus-visible,
  Shared form classes, Tiers, Button, Input, Toggle, Alert; ở `layout-patterns.md` §6 (trang công khai), §7, yêu cầu
  a11y, §8 (Form grid). Chưa đọc: recipe của component mà 034 không dùng; trang ghép từ `PublicView`, `BoInput`, `BoButton`,
  `BoNotice`; không component, token hay mẫu bố cục mới; câu hỏi mở (vị trí toggle, câu chữ nhãn) ở "Cần xác nhận" của
  spec; thêm recipe Q-51.

**Re-check sau Phase 1**: không đổi; không vi phạm. D-217, D-217.2, D-217.3 và ba điểm ở bảng bên dưới: chủ dự án
duyệt 2026-12-01 ("Duyệt như đề xuất"; spec, mục "Duyệt 2026-12-01").

## Project Structure

### Documentation (this feature)

```text
specs/034-temporary-password/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R10)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: api.md, web.md, tests.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
apps/api/src/
├── database/backoffice-migrations/
│   ├── 20261201A-add-password-change-required.ts (+ .test.ts, mới)   # cột + dòng directus_fields (R1)
│   ├── index.ts                                                      # BACKOFFICE_MIGRATIONS + migration mới
│   └── *.test.ts có danh sách version                                # + 20261201A
├── controllers/
│   └── backoffice-users-password.controller.ts (+ .test.ts, mới)     # GET/POST backoffice/users/me/password (R3, R4)
└── app.module.ts                                                     # đăng ký controller
apps/web/src/
├── stores/user.ts (+ .test.ts)                                       # passwordChangeRequired, đọc trong hydrate (R6)
├── router/guard.ts (+ .test.ts)                                      # nhánh /change-password trước nhánh /tfa-setup
├── router/index.ts                                                   # route change-password (track: false)
├── routes/ChangePasswordRoute.vue (+ .test.ts, .browser.test.ts, mới) # PublicView, hai BoInput, BoNotice
├── modules/users/routes/UserItemRoute.vue (+ .test.ts)               # toggle ngay sau password (R2)
├── lang/overlay/en-US.ts, vi-VN.ts                                   # change_password* (contracts/web.md)
├── test-utils/fetch.ts                                               # KNOWN_REQUESTS + 2
└── docs/
    ├── content/guides/users.md, content/en/guides/users.md           # mục "Mật khẩu tạm" (R9)
    └── api/supplement/backoffice.yaml, supplement/en.json, generated # 2 operation mới (sync-docs-api.mjs)
apps/web-e2e/src/
├── users-temporary-password.spec.ts (mới)                            # ba cấu hình (R8)
└── helpers/allowed-paths.ts                                          # 2 request mới; spec perf thêm probe
tests/parity/
├── accepted-differences.ts                                           # D-217, D-217.2, D-217.3 (doc)
└── src/
    ├── suite.ts                                                      # + auth/temporary-password.test.ts
    ├── auth/temporary-password.test.ts (mới)                         # R7
    └── deploy/backoffice-migrations.test.ts, bootstrap/*             # danh sách migration; dòng directus_fields mới
design-system/docs/component-specs.md                                 # recipe Q-51
specs/012-backoffice-web-shell/spec.md, specs/015-files-users-modules/spec.md   # "(034: ...)"
tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md                   # 034, D-217
```

**Structure Decision**: không project Nx, lib hay service mới. Logic đổi mật khẩu nằm trong controller vì nó chỉ ghép
ba lời gọi có sẵn (đọc dòng user, `argon2.verify`, `UsersService.updateOne`); đưa vào `UsersService` là sửa code port
không cần thiết. Không composable probe riêng ở web: request đọc cờ trong user store đã là probe.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Ba điểm chủ dự án duyệt 2026-12-01 (cùng lượt duyệt D-217)

| # | Điểm | Chốt | Phương án bị bác |
|---|------|-----------|------------------|
| 1 | `POST` khi cờ đang tắt (R4) | 403: endpoint chỉ dùng được khi đang bị bắt đổi; hẹp hơn mặc định ban đầu của spec | Cho đổi cả khi cờ tắt: mọi user local có đường đổi mật khẩu không cần quyền, không cần mật khẩu cũ |
| 2 | Vị trí toggle (R2) | Ngay sau Password ở Backoffice (web sắp lại); cuối form ở Directus app | Để cuối form ở cả hai app (không code web), sửa FR-001 |
| 3 | Thứ tự với cài TFA (FR-010) | Đổi mật khẩu trước, rồi `/tfa-setup` (mặc định của spec, chưa hỏi ở clarify) | Đổi thứ tự hai nhánh trong guard |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-01)

- **D-217.1 bỏ** (R3): app đọc cờ qua `GET` dưới `/backoffice/` (thuộc D-217); không thêm cột vào quyền read tối thiểu.
  Bảng khác biệt, bảng hiện trạng #5, FR-012, FR-032 sửa theo. Mã D-217.2, D-217.3 giữ số.
- **Edge Cases, FR-023** (R4): yêu cầu đổi mật khẩu của 034 bị từ chối khi cờ không bật; "admin tắt cờ trong lúc user ở
  trang đổi" → lần lưu bị từ chối, app đọc lại trạng thái và rời trang.
- **US2 kịch bản 6, FR-015** (R6): lỗi policy và lỗi trùng mật khẩu hiện ở thông báo của form như form đặt lại mật khẩu;
  lỗi hai ô không khớp gắn với ô nhập lại.
- **FR-001, D-217.3** (R2): toggle ngay sau Password ở Backoffice; ở Directus app nằm cuối form.
- **US3 kịch bản 1** : user LDAP/SSO gửi yêu cầu đổi bị từ chối bằng "không được phép" (403), không phải lỗi dữ liệu.
- Bảng hiện trạng thêm #15 (form xếp field không hệ thống sau field hệ thống).

## Sửa sau `/speckit.checklist` (2026-12-01, checklists/security.md, checklists/api-compat.md)

- R4, data-model, contracts/api.md: "cờ bật" là giá trị thật sau khi ép kiểu (`true` hoặc `1`); so `=== true` luôn sai
  trên vendor trả `1`/`0` qua Knex (MySQL, SQLite, MSSQL, Oracle). User chưa có mật khẩu (hash null) bỏ bước so với mật
  khẩu hiện tại. Chuỗi rỗng → 400.
- R1, data-model: dòng `directus_fields` không có `note` (không dịch được theo ngôn ngữ; FR-001 chỉ còn nhãn).
- contracts/tests.md: thêm ca vendor lưu số, hash null, token không phiên; parity thêm ca static token còn dùng được và
  cookie phiên cũ bị từ chối sau khi đặt mật khẩu, cùng dòng nhắc các suite GraphQL/OAS/snapshot có sẵn phải xanh.
- spec: xem mục "Sửa khi `/speckit.checklist`" của spec (FR-001, FR-002, FR-012, FR-015, FR-022, FR-030, FR-032, Edge
  Cases, D-217.3, Assumptions với mục "Giới hạn đã chấp nhận").

## Sửa sau `/speckit.analyze` (2026-12-01, 19 phát hiện, chủ dự án: sửa tất cả)

- Constitution Check XII viết lại theo đúng những gì đã đọc; contracts/web.md thêm mục "Theo design-system"
  (`aria-invalid`, `required`, `role="alert"`, `aria-busy`, chế độ tối); contracts/tests.md kiểm axe ở cả hai chế độ.
- Bảng chuỗi của contracts/web.md: key lỗi "Passwords do not match" nằm trong nhóm lỗi validation, key cấp trên cùng
  `confirm_password` là nhãn "Confirm Password".
- tasks.md: T005 (f)–(j), T006 không điều kiện, T007, T009, T017, T018, T019, T023, T025, T028, T032, T038.
- spec: FR-024, FR-025, SC-001, SC-002, SC-007, US1.
