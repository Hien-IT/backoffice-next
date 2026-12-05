# Implementation Plan: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

**Branch**: `038-login-lockout` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=038-login-lockout`) | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/038-login-lockout/spec.md`

## Summary

Password policy của 035 có thêm hai luật: số lần đăng nhập sai liên tiếp trước khi khóa và số phút khóa. User local sai
đủ số lần thì mọi lần đăng nhập (mật khẩu, passkey) bị từ chối như sai mật khẩu cho tới khi hết thời gian, admin mở
khóa ở trang user, hoặc có người đặt mật khẩu mới cho user đó. `auth_login_attempts` của Directus giữ nguyên và chạy
song song. Directus trên cùng DB không biết khóa này (D-222..D-222.4).

Cách làm (chi tiết ở [research.md](./research.md)): một migration riêng thêm `lockout_attempts`, `lockout_minutes` vào
`backoffice_password_policies` và `bo_locked_until` vào `directus_users` kèm dòng `directus_fields` (R1); bộ đếm lần sai
ở một rate limiter riêng `bo-lockout` trên store của bộ đếm DR, thời hạn bằng số phút khóa, không ghi DB ở mỗi lần sai
(R2); luật hiệu lực tính từ dòng policy của 035, mặc định hệ thống luôn tham gia (R3); trong `login`, khóa kiểm trước
`consumeLoginAttempt` bằng cột đọc chung với câu select user, luật chỉ đọc ở nhánh sai, thành công thì xóa bộ đếm (R4);
nhánh khóa dùng cùng `stall` như sai mật khẩu, đăng nhập thành công không thêm câu query DB nào (R5); route
`POST /backoffice/users/:pk/unlock` chỉ cho admin, `UsersService.updateMany` xóa khóa khi có mật khẩu mới (R6); service
password policies nhận hai cột qua bảng `RANGES` có sẵn (R7); Environment Sync không code mới (R8); web: hai ô số ở
form password policy, `BoNotice` có nút Unlock ở trang user, nhận biết bằng probe của 035 (R9); parity
`auth/lockout.test.ts`, E2E `users-lockout.spec.ts`, docs 033 (R10).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, `rate-limiter-flexible` 7.2.0 (`consume`
với `customDuration`, `delete`), `@backoffice/errors`; web: Vue 3.5, `BoForm`, `BoNotice`, `BoButton`,
`usePasswordPolicies`; test: Vitest 3.2.4, supertest, knex-mock-client, Playwright 1.64.0, axe-core.

**Storage**: ba cột mới qua một migration riêng (up only, Knex, 7 vendor, chạy lại được), ghi `backoffice_migrations`;
một dòng `directus_fields`; một tiền tố key mới `bo-lockout` trên store của rate limiter (Redis hoặc bộ nhớ); không vào
response cache dùng chung ([data-model.md](./data-model.md)).

**Testing**: unit API (migration, `rules`, `lockout`, `authentication.service`, `passkey.service`, `users.service`,
controller, service password policies, `sync/state`), unit + browser web (`PasswordPolicyItemRoute`, `UserItemRoute`),
parity `auth/lockout.test.ts` + một ca `sync/diff.test.ts` + profile `bootstrap`, một ca deploy 3 replica, E2E
`users-lockout.spec.ts` ở `proxy-api`, `proxy-directus`, `cors` ([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`) + FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`) + docs.

**Performance Goals**: `benchmark-auth` không tệ hơn Directus quá 10 % (FR-029). Đăng nhập thành công: 0 câu query DB
thêm, 1 lệnh xóa key trên store đếm. Đăng nhập sai: 3–5 câu select đọc luật; có luật thì thêm 1 lệnh tăng; lần khóa
thêm 1 UPDATE [Inference, đo sau khi làm].

**Constraints**: không sửa `directus/` (I); chỉ cột trên `backoffice_*`, cột `bo_*` trên `directus_*` kèm
`directus_fields` trong cùng migration (II); route đăng nhập giữ đường dẫn và dạng trả lời, route mới dưới
`/backoffice/` (III, X); `auth_login_attempts`, phiên, token như Directus (IV); không state trong process ngoài store
đếm dùng chung (VII); không biến env mới (VIII); comment "DR", `Backoffice (spec 038, D-222)` ở file port bị sửa (IX);
coverage BE ≥ 80 %, FE ≥ 60 % (X); điểm chưa có recipe ghi thành Q-56, không tự chọn (XII); không mã lỗi mới.

**Scale/Scope**: API 1 migration + 1 module mới `auth/password-policy/lockout.ts` (kèm test) + file sửa (`rules.ts`,
`authentication.service.ts`, `passkey.service.ts`, `users.service.ts`, `backoffice-password-policies.service.ts`,
`backoffice-password-rules.controller.ts`, `backoffice-migrations/index.ts`); web 2 file route sửa, 6 chuỗi mới, 1
request mới; parity 1 suite mới; E2E 1 spec mới. Đề xuất hai lượt: API (kèm parity, docs supplement), rồi web (kèm
E2E, guide).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; file port bị sửa (`authentication.service.ts`, `users.service.ts`,
  `UserItemRoute.vue`) giữ dòng `Ported from`.
- [x] II. PASS: hai cột trên `backoffice_password_policies`, một cột `bo_*` trên `directus_users` kèm dòng
  `directus_fields` trong cùng migration riêng (up only, Knex, 7 vendor, `hasColumn`, chạy lại được), ghi
  `backoffice_migrations`; không khóa ngoại; Directus không cần file hay config mới.
- [x] III. PASS với D-222 (từ chối trong lúc khóa), D-222.1 (Directus không biết khóa), D-222.2 (route mở khóa, 404 ở
  Directus), D-222.3 (giao diện), D-222.4 (`PATCH /users` có `bo_locked_until`, thêm ở checklist); không luật và không khóa thì mọi câu trả lời giống Directus từng byte.
- [x] IV. PASS: không đụng JWT, cookie, `SECRET`, phiên; `consumeLoginAttempt` không sửa; bộ đếm khóa dùng key riêng,
  không đụng key `rlflx:<id>` dùng chung với Directus.
- [x] V. PASS: `auth/lockout.test.ts` (Backoffice từ chối, Directus cho qua, route mới 404 ở Directus);
  `login-attempts.test.ts` có sẵn xanh nguyên văn; `schema/overview`, `bootstrap` cập nhật theo cột mới.
- [x] VI. PASS: controller mỏng; logic ở module thuần `lockout.ts` cạnh `rules.ts`; không provider mới; Vue 3
  Composition API.
- [x] VII. PASS: bộ đếm ở store dùng chung của rate limiter (Redis khi có), trạng thái khóa ở DB, nên mọi replica thấy
  như nhau; không Redis thì mỗi replica đếm riêng như DR (giới hạn 4 của spec); migration dưới lock
  `backoffice-migrations`; client Redis của limiter mới đóng ở shutdown qua `createRateLimiter` có sẵn.
- [x] VIII. PASS: không biến env mới; limiter đọc `RATE_LIMITER_STORE` và `REDIS*` có sẵn.
- [x] IX. PASS: comment "DR"; chuỗi giao diện và docs không có chữ Directus (`check-brand`).
- [x] X. PASS: D-222..D-222.4 và các điểm ở bảng duyệt bên dưới chủ dự án kiêm tech lead duyệt 2026-12-05; benchmark-auth đo ở lượt API; không email.
- [x] XI. PASS: không SAML, websocket, AI; LDAP/SSO không bị khóa (ngoài phạm vi).
- [x] XII. PASS (Q-56 duyệt 2026-12-05): đã đọc `component-specs.md` (Alert, Q-53, Q-54), `layout-patterns.md` §8,
  `qa/handoff-checklist.md`. Hai ô số dùng nguyên recipe field của Q-53. Thông báo khóa có nút ở trang user chưa có
  recipe: ghi thành Q-56 với bốn câu hỏi mở ở [contracts/web.md](./contracts/web.md), không tự chọn; design owner duyệt
  2026-12-05 theo đề xuất. [Unverified: `design-system/README.md` chưa đọc lại ở lần này.]

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. X và XII duyệt 2026-12-05.

## Project Structure

### Documentation (this feature)

```text
specs/038-login-lockout/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R11)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: api.md, web.md, tests.md
├── checklists/          # requirements.md, security.md, api-compat.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
apps/api/src/
├── database/backoffice-migrations/
│   ├── <version>-add-login-lockout.ts (+ .test.ts, mới)            # ba cột + dòng directus_fields (R1)
│   ├── index.ts                                                    # BACKOFFICE_MIGRATIONS + migration mới
│   └── *.test.ts có danh sách version, ../validate-migrations.test.ts
├── auth/password-policy/
│   ├── rules.ts (+ .test.ts)                                       # tách đọc dòng policy, fetchLockoutRule (R3)
│   └── lockout.ts (+ .test.ts, mới)                                # limiter, isLocked, registerFailedLogin,
│                                                                   # clearLockout (R2, R4, R6)
├── services/authentication.service.ts (+ .test.ts)                 # cột trong select, kiểm khóa, đếm, xóa (R4)
├── services/passkey.service.ts (+ .test.ts)                        # kiểm khóa, đếm (R4)
├── services/users.service.ts (+ .test.ts)                          # xóa khóa khi có mật khẩu mới, chặn payload (R6)
├── services/backoffice-password-policies.service.ts (+ .test.ts)   # RANGES + luật chéo (R7)
└── controllers/backoffice-password-rules.controller.ts (+ .test.ts)   # POST users/:pk/unlock (R6)
apps/web/src/
├── modules/settings/routes/password-policies/PasswordPolicyItemRoute.vue (+ test)   # hai ô số
├── modules/users/routes/UserItemRoute.vue (+ .test.ts)             # notice khóa + Unlock (Q-56)
├── lang/overlay/en-US.ts, vi-VN.ts                                 # 6 chuỗi (contracts/web.md)
├── test-utils/fetch.ts                                             # request #259
└── docs/
    ├── content/guides/users.md, content/en/guides/users.md         # đoạn khóa tạm
    └── api/supplement/backoffice.yaml, supplement/en.json, generated   # 1 operation, 2 field (sync-docs-api.mjs)
apps/web-e2e/src/
├── users-lockout.spec.ts (mới)                                     # ba cấu hình
├── settings-password-policies.spec.ts                              # hai ô
└── helpers/allowed-paths.ts                                        # request #259
tests/parity/
├── accepted-differences.ts                                         # D-222..D-222.4 (doc)
└── src/
    ├── suite.ts                                                    # + auth/lockout.test.ts
    ├── auth/lockout.test.ts (mới)
    ├── sync/diff.test.ts                                           # một ca luật khóa
    ├── deploy/                                                     # một ca 3 replica
    └── bootstrap/cli.test.ts, bootstrap/cross.test.ts              # cột mới, version
design-system/docs/component-specs.md                               # Q-53 sửa, Q-56 (sau khi duyệt)
specs/003-auth-session/spec.md, specs/029-passkey-login/spec.md, specs/035-password-policies/spec.md   # "(038: ...)"
tests/parity/README.md, CLAUDE.md, docs/speckit/038-login-lockout.md   # 038, D-222
```

**Structure Decision**: không project Nx, lib, provider, controller hay composable mới. Logic khóa ở một module thuần
cạnh `rules.ts`; phần sửa code port ở API là vài dòng trong `login`, `finishLogin`, passkey và
`UsersService.updateMany`. Web dùng probe của 035, không probe mới.

**Agent context**: plan không thêm công nghệ mới nên không chạy `update-agent-context.sh`; dòng 038 của `CLAUDE.md`
viết khi feature xong, như các feature trước.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Điểm chủ dự án duyệt (cùng lượt duyệt D-222..D-222.3; D-222.4 duyệt sau checklist)

**Duyệt 2026-12-05** (chủ dự án kiêm tech lead và design owner): điểm 2 "Từ lần sai đầu"; rồi "duyệt" cho D-222..D-222.3 (D-222.4 duyệt cùng ngày sau `/speckit.checklist`, "Theo đề xuất"),
recipe Q-56, bảng chuỗi và mười ba điểm còn lại theo cột "Đề xuất của plan".

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 1 | Mã khác biệt | D-222, D-222.1, D-222.2, D-222.3, loại `doc` ở bộ đối chiếu; D-222.4 thêm và duyệt sau checklist 2026-12-05 | Thêm D-222.4 cho ba cột mới (plan coi cột `bo_*` đã thuộc D-180 như 034, 036) |
| 2 | Cửa sổ của bộ đếm (R2; **chốt 2026-12-05: theo đề xuất**) | Bộ đếm về 0 sau số phút khóa tính từ lần sai **đầu** của chuỗi (một lệnh nguyên tử của limiter) | Tính từ lần sai **cuối** như clarify: thêm một lệnh `set` không nguyên tử, hai lần sai cùng lúc có thể mất một lần đếm; hoặc cột đếm trên `directus_users` |
| 3 | Nơi giữ bộ đếm và trạng thái khóa (R1, R2) | Limiter riêng `bo-lockout` trên store của bộ đếm DR; `bo_locked_until` trên `directus_users`; thêm một kết nối Redis mỗi process | Cột đếm trên `directus_users`; bảng `backoffice_lockouts` |
| 4 | Thứ tự đọc luật (R4; khác quyết định 3 của Input) | Kiểm khóa bằng cột đã đọc, không đọc luật; luật chỉ đọc ở nhánh sai | Đọc luật ở mọi lần đăng nhập (3–5 câu query thêm) |
| 5 | Limiter lỗi ở nhánh sai (R4) | Log `error`, vẫn trả sai mật khẩu, lần đó không đếm | 503 như bộ đếm của DR |
| 6 | Ghi `bo_locked_until` qua `/users` (R6) | Từ chối 400 `INVALID_PAYLOAD` như `tfa_secret` | Để theo quyền của `directus_users` như cờ của 034 (người có quyền sửa field mở khóa được, trái FR-020) |
| 7 | Giá trị 0 (R7) | 0 = rỗng = không đặt luật, như tám luật của 035; khoảng hợp lệ khi đặt là 1–100 và 1–1440 | Từ chối 0 (viết thêm kiểm riêng) |
| 8 | Mã trả lời của unlock (R6) | 204; 403 cho `:pk` lạ và không phải admin; 401 không user; user không khóa vẫn 204 | 200 có body; 404 cho `:pk` lạ |
| 9 | Recipe Q-56 và sửa Q-53 (contracts/web.md) | Notice `warning` trên card form, nút `secondary` `sm` trong notice, chạy ngay không hỏi lại; hai ô số ở hàng cuối, sau Regex (chủ dự án đổi 2026-12-05); danh sách không thêm cột | Bốn câu hỏi mở ở contracts/web.md |
| 10 | Bảng chuỗi en-US, vi-VN (contracts/web.md) | 6 key | Tên khác |
| 11 | Sáu "giới hạn biết trước" ở Assumptions của spec | Chấp nhận | — |
| 12 | Notice không tự mất khi hết khóa (contracts/web.md) | Tính lúc tải trang, không đồng hồ | Đồng hồ ẩn notice đúng lúc |
| 13 | Ngưỡng test thời gian (R5) | Trung vị 50 lần mỗi nhánh lệch không quá 50 ms, bộ đầy đủ trên Postgres, như `stall.test.ts` (chủ dự án 2026-12-05 sau analyze; bản duyệt đầu: 5 lần, 100 ms) | Ngưỡng khác; chỉ unit test |
| 14 | Chia lượt | Hai lượt: API, rồi web | Một lượt |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-05)

- **FR-002** (R7): 0 và rỗng đều là không đặt luật; khoảng 1–100 và 1–1440 áp dụng khi đặt.
- **FR-010, Edge Cases, Clarifications, Assumptions** (R2): bộ đếm về 0 sau số phút khóa tính từ lần sai đầu của chuỗi
  (chủ dự án chốt 2026-12-05).
- **FR-031, Key Entities** (R1, R2): nơi lưu đã chọn (`bo_locked_until`, limiter `bo-lockout`); version của migration.
- **FR-027** (R9): nhận biết bằng `usePasswordPolicies().available`.
- **FR-034** (contracts/tests.md): thêm ca số lần khóa bằng và lớn hơn `auth_login_attempts`.
