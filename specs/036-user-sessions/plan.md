# Implementation Plan: Quản lý phiên đăng nhập (xem và thu hồi phiên)

**Branch**: `036-user-sessions` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=036-user-sessions`) | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/036-user-sessions/spec.md`

## Summary

Trang user của Backoffice có thêm card "Phiên đăng nhập" sau card Passkeys: user thấy các phiên còn hạn của mình
(thiết bị, IP, origin, đăng nhập lúc nào, dùng lần cuối, hết hạn), thu hồi từng phiên khác hoặc mọi phiên khác; admin
xem và thu hồi phiên của user khác. Không ghi activity (clarify câu 2). Directus không có tính năng này (D-220).

Cách làm (chi tiết ở [research.md](./research.md)): migration riêng `20261205A` thêm `bo_date_created`,
`bo_last_used` trên `directus_sessions` và hai dòng `directus_fields` theo khuôn `20261101A` (R1); ba chỗ ghi dòng
phiên của `authentication.service.ts` ghi thêm hai cột, không thêm câu truy vấn nào (R2); mã của phiên là sha256 của
token tính lúc đọc, để phiên do Directus tạo cũng thu hồi được (R3); một module thuần `auth/sessions/sessions.ts` lo
danh sách, phiên đang dùng và xóa cả chuỗi dòng cũ của phiên trong grace period (R4); một controller mới với sáu route dưới
`/backoffice/`, mã lỗi theo controller passkey, hai `GET` không vào cache dùng chung (R5, R6); web: `use-sessions.ts`
(lượt `GET` đầu là probe), `UserSessions.vue` trên recipe Q-47, `utils/user-agent.ts` không dependency, recipe
Q-54 duyệt 2026-12-05 (R7); parity `auth/sessions.test.ts` với D-220, D-220.1 loại `doc` (R8); E2E ba cấu hình (R9); docs 033
(R10); hai lượt (R11).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, `node:crypto` (sha256),
`@backoffice/errors`; web: Vue 3.5, Pinia, Reka UI 2.8.2, Tailwind CSS 4.3, `BoTable`, `BoChip`, `BoDialog`,
`BoButton`, `BoIcon`, `BoNotice`, `formatDate`; test: Vitest 3.2.4, supertest, knex-mock-client, Playwright 1.64.0,
axe-core.

**Storage**: hai cột timestamp nullable `bo_date_created`, `bo_last_used` trên `directus_sessions` và hai dòng
`directus_fields`, qua migration riêng `20261205A` (up only, Knex, 7 vendor, chạy lại được), ghi
`backoffice_migrations`; không bảng mới, không Redis key mới, không vào response cache dùng chung
([data-model.md](./data-model.md)).

**Testing**: unit API (migration, ba chỗ ghi của `AuthenticationService`, module `sessions`, controller supertest),
unit + browser web (`user-agent`, `use-sessions`, `UserSessions`, `UserItemRoute`), parity `auth/sessions.test.ts` và
profile `bootstrap`, E2E `users-sessions.spec.ts` ở `proxy-api`, `proxy-directus`, `cors`
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`) + FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`) + docs.

**Performance Goals**: scenario benchmark hiện có không tệ hơn Directus quá 10 %. Đăng nhập và gia hạn ghi thêm hai
cột trong câu insert/update có sẵn, không thêm câu truy vấn; trang user thêm một `GET` (một `select` theo `user`).
Không đo riêng (Assumptions của spec). `benchmark-auth` chạy một lần sau lượt 1 (T027, analyze M4).

**Constraints**: không sửa `directus/` (I); chỉ cột `bo_*` + dòng `directus_fields`, migration riêng (II); endpoint có
sẵn giống Directus, route mới dưới `/backoffice/` ghi D-220 (III, X); `SECRET`/cookie/phiên như Directus, không state
trong process (IV, VII); parity cho route mới và cho login/refresh/logout khi hai cột có mặt (V); không biến env mới
(VIII); comment "DR", `Backoffice (spec 036, D-220)` ở file port bị sửa (IX); coverage BE ≥ 80 %, FE ≥ 60 % (X); card
theo recipe có sẵn, điểm chưa có recipe ghi thành Q-54, duyệt 2026-12-05 (XII); không mã lỗi mới.

**Scale/Scope**: API 1 migration + 1 module + 1 controller mới (kèm test) + 3 file sửa (`authentication.service.ts`,
`backoffice-migrations/index.ts`, `app.module.ts`) và các test có danh sách version; web 1 component + 1 composable +
1 util mới (kèm test) + file sửa (`UserItemRoute.vue`, overlay ×2, `test-utils/fetch.ts`); parity 1 file mới + sửa
(`suite.ts`, `accepted-differences.ts`, ba file `bootstrap`/`deploy`); E2E 1 spec mới + 1 helper sửa; docs 2 file nội
dung + API supplement; D-220, D-220.1.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; file port bị sửa (`authentication.service.ts`, `UserItemRoute.vue`) giữ dòng
  `Ported from`.
- [x] II. PASS: hai cột `bo_*` trên `directus_sessions` kèm dòng `directus_fields` qua migration riêng `20261205A` (up
  only, Knex, 7 vendor, `hasColumn`, chạy lại được), ghi `backoffice_migrations`, chạy bởi `bootstrap`/`init`, kiểm ở
  `start` (có sẵn); không bảng mới; dòng phiên vẫn đúng dạng Directus (các cột của Directus không đổi cách ghi), xóa
  dòng như Directus vẫn xóa.
- [x] III. PASS với D-220 (sáu route mới chỉ Backoffice, 404 ở Directus) và D-220.1 (giao diện); câu trả lời và cookie
  của login/refresh/logout không đổi.
- [x] IV. PASS: không đụng token, cookie, `SECRET`; phiên dùng chung qua DB: phiên thu hồi ở Backoffice hết hiệu lực ở
  Directus và ngược lại phiên của Directus hiện ở Backoffice.
- [x] V. PASS: `auth/sessions.test.ts` cho route mới (Directus 404, Backoffice luồng đủ) và `parity()` cho cookie,
  refresh token sau khi thu hồi; các suite `auth/login`, `auth/refresh`, `auth/logout`, `schema/overview` có sẵn phải
  xanh nguyên.
- [x] VI. PASS: controller NestJS mỏng (kiểm quyền, gọi hàm); logic ở module thuần `auth/sessions/sessions.ts` như
  `auth/password-policy/*` của 035, không provider mới; Vue 3 Composition API.
- [x] VII. PASS: không config FE mới; không kho dùng chung mới; không state trong process (không giãn nhịp ghi "dùng
  lần cuối"); migration dưới lock `backoffice-migrations` có sẵn; `GET` không vào cache dùng chung; SIGTERM không đổi.
- [x] VIII. PASS: không biến env mới; đọc `SESSION_REFRESH_GRACE_PERIOD` có sẵn qua code port, không đọc thêm.
- [x] IX. PASS: comment "DR"; chuỗi giao diện và docs không có chữ Directus (`check-brand`).
- [x] X. PASS: tiếng Việt cho spec/plan, tiếng Anh cho code; coverage; không email; D-220, D-220.1 trong spec, chờ chủ
  dự án kiêm tech lead duyệt; benchmark không đổi [Inference].
- [x] XI. PASS: không SAML, websocket, AI.
- [x] XII. PASS (Q-54 duyệt 2026-12-05): đã đọc `design-system/README.md`, `docs/component-specs.md` (Q-47 Passkeys,
  Chip, hộp thoại), `docs/layout-patterns.md` §8 (Form card D-150: khối ngoài form đứng ngoài card form, cột
  47.375rem) và `qa/handoff-checklist.md`. Card dùng token, component và cặp màu có sẵn. Hai điểm Q-47 không có (ô
  "Thiết bị" hai dòng, nút ở đầu card) ghi thành recipe nháp Q-54 trong [contracts/web.md](./contracts/web.md),
  không tự chọn: lượt web không bắt đầu trước khi design owner duyệt Q-54.

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. Q-54 duyệt 2026-12-05.

## Project Structure

### Documentation (this feature)

```text
specs/036-user-sessions/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R11)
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
│   ├── 20261205A-add-session-dates.ts (+ .test.ts, mới)            # hai cột + hai dòng directus_fields (R1)
│   ├── index.ts                                                    # BACKOFFICE_MIGRATIONS + migration mới
│   └── *.test.ts có danh sách version, ../validate-migrations.test.ts   # + 20261205A
├── services/authentication.service.ts (+ .test.ts)                 # ba chỗ ghi + một dòng select (R2)
├── auth/sessions/sessions.ts (+ .test.ts, mới)                     # mã, danh sách, current, xóa (R3, R4, R6)
├── controllers/backoffice-sessions.controller.ts (+ .test.ts, mới) # sáu route (R5)
└── app.module.ts                                                   # đăng ký controller
apps/web/src/
├── composables/use-sessions.ts (+ .test.ts, mới)                   # list, revoke, probe bằng GET đầu (R7)
├── utils/user-agent.ts (+ .test.ts, mới)                           # trình duyệt + hệ điều hành
├── modules/users/components/UserSessions.vue (+ .browser.test.ts, mới)   # card (Q-47 + Q-54)
├── modules/users/routes/UserItemRoute.vue (+ .test.ts)             # card sau UserPasskeys
├── lang/overlay/en-US.ts, vi-VN.ts                                 # sessions*, session_* (contracts/web.md)
├── test-utils/fetch.ts                                             # KNOWN_REQUESTS + 6
└── docs/
    ├── content/guides/users.md, content/en/guides/users.md         # mục "Phiên đăng nhập" (R10)
    └── api/supplement/backoffice.yaml, supplement/en.json, generated   # 6 operation mới (sync-docs-api.mjs)
apps/web-e2e/src/
├── users-sessions.spec.ts (mới)                                    # ba cấu hình (R9)
└── helpers/allowed-paths.ts                                        # 6 request mới
tests/parity/
├── accepted-differences.ts                                         # D-220, D-220.1 (doc)
└── src/
    ├── suite.ts                                                    # + auth/sessions.test.ts
    ├── auth/sessions.test.ts (mới)                                 # R8
    └── bootstrap/cli.test.ts, bootstrap/cross.test.ts, deploy/backoffice-migrations.test.ts   # field bo_*, version
design-system/docs/component-specs.md                               # recipe Q-54 (sau khi duyệt)
specs/003-auth-session/spec.md, specs/015-files-users-modules/spec.md   # "(036: ...)"
tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md                 # 036, D-220
```

**Structure Decision**: không project Nx, lib hay provider mới. Logic đọc và xóa phiên ở một module thuần nhận `knex`
(khoảng 80 dòng), controller chỉ kiểm quyền; không đưa vào `AuthenticationService` hay `UsersService` để giữ phần sửa
code port ở mức ba chỗ ghi cột. Không composable probe riêng ở web: lượt `GET` danh sách là probe.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Điểm chủ dự án duyệt (cùng lượt duyệt D-220, D-220.1)

**Duyệt 2026-12-05** (chủ dự án kiêm tech lead và design owner, "Duyệt, chạy tasks"): D-220, D-220.1, recipe Q-54 và
cả bảy điểm dưới đây theo cột "Đề xuất của plan".

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 1 | Độ chính xác của "dùng lần cuối" (R2) | Chỉ cập nhật khi đăng nhập và khi gia hạn. Với `SESSION_COOKIE_TTL` mặc định `1d`, một tab mở liên tục cập nhật khoảng một lần mỗi ngày; tải lại trang thì cập nhật ngay [Inference] | Ghi ở mỗi request có cookie phiên: thêm một lần ghi DB cho mỗi request, hoặc giãn nhịp bằng state trong process (Nguyên tắc VII) |
| 2 | Mã lỗi khi mã phiên không có (R5) | 403 `FORBIDDEN`, như passkey và quy ước của Directus cho item không có hoặc không được phép | 404 như bản nháp trong guide |
| 3 | Mã của phiên (R3) | sha256 của token, đổi sau mỗi lần gia hạn; phiên do Directus tạo cũng thu hồi được | Cột `bo_id` cố định: phiên của Directus không có mã, cần thêm đường dự phòng |
| 4 | Recipe nháp Q-54 (R7, contracts/web.md) | Ô "Thiết bị" hai dòng (tên + nhãn, bên dưới IP · origin), ba cột thời điểm, nút "Đăng xuất mọi phiên khác" ở đầu card | Sáu cột riêng (tràn cột form 47.375rem ở 1280 px) |
| 5 | Cách hiện thiết bị (mặc định của spec, chưa hỏi ở clarify) | Tên trình duyệt và hệ điều hành rút từ user agent bằng hàm nhỏ, chuỗi đầy đủ ở `title` | Hiện nguyên chuỗi user agent |
| 6 | User LDAP/SSO (mặc định của spec, chưa hỏi ở clarify) | Thu hồi không gọi nhà cung cấp; hàm `logout` của provider hiện rỗng | Không có phương án khả thi khác với code hiện tại |
| 7 | Sáu "giới hạn đã chấp nhận" ở Assumptions của spec | Chấp nhận | — |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-05)

- **FR-015, US4 kịch bản 2** (R5): "cùng một câu trả lời" là 403 `FORBIDDEN`; guide ghi 404 ở bản nháp.
- **FR-035** (R1): tên cột `bo_date_created`, `bo_last_used`; migration `20261205A`.
- **US3 kịch bản 7** (R5): admin đọc phiên của user không tồn tại nhận 403.
- **FR-020** (R5): route của user khác gọi với chính id của người gọi chạy theo luật "phiên của mình".
- **Edge Cases** (R5): dòng [Inference] về sự kiện flow/extension thay bằng kết quả đọc code: đăng xuất hiện nay không
  phát sự kiện, 036 cũng không.
- **Assumptions** (R2): "dùng lần cuối" với cấu hình mặc định có thể trễ tới khoảng một ngày khi tab mở liên tục.
- **Cần xác nhận** (R7): số recipe là Q-54 (Q-53 đã dùng ở 035).
