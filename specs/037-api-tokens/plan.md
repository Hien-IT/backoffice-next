# Implementation Plan: Nhiều API token có tên và hạn dùng cho mỗi user

**Branch**: `037-api-tokens` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=037-api-tokens`) | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/037-api-tokens/spec.md`

## Summary

Trang user của Backoffice có thêm card "API token" sau card Sessions: user tạo nhiều token có tên và hạn dùng, thấy giá
trị đúng một lần, đổi tên và xóa từng token; admin xem, tạo, xóa token của user khác. Token dùng như static token của
Directus (header Bearer, query `access_token`; REST và GraphQL) với đủ quyền của user. Directus không có tính năng này
và không nhận token có tên (D-221, D-221.1).

Cách làm (chi tiết ở [research.md](./research.md)): migration riêng tạo `backoffice_tokens` theo khuôn `20261101A`
(R1); giá trị `bo_` + 32 byte ngẫu nhiên base64url, DB chỉ lưu sha256 và 4 ký tự cuối (R2); ba dòng thêm vào
`get-accountability-for-token.ts` ngay trước lệnh ném lỗi của nhánh static token, nên JWT và static token hợp lệ không
đi qua code mới (R3); không thêm dấu vào `Accountability`: route ghi tự tra `req.token` (R4); `last_used` ghi nhiều
nhất một lần mỗi 60 giây dựa trên giá trị vừa đọc, không state trong process (R5); một module thuần
`auth/tokens/tokens.ts` và một controller bảy route dưới `/backoffice/`, mã lỗi như 029 và 036 (R6); không guard cache
mới (R7); Environment Sync không sửa (R8); xóa theo user ở `UsersService.deleteMany` (R9); web: `use-tokens.ts`,
`UserTokens.vue` trên recipe Q-54 và Q-47, hai điểm chưa có mẫu ghi thành recipe nháp Q-55 chờ duyệt (R10); parity
`auth/api-tokens.test.ts`, bốn mã `doc`, benchmark-items trước và sau (R11); E2E ba cấu hình và docs 033 (R12); hai
lượt (R13).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, `node:crypto` (`randomBytes`, `randomUUID`,
sha256), Joi, `@backoffice/errors`; web: Vue 3.5, Pinia, Reka UI 2.8.2, Tailwind CSS 4.3, `BoTable`, `BoDialog`,
`BoInput`, `BoSelect`, `BoDatePicker`, `BoMenu`, `BoChip`, `BoButton`, `BoIcon`, `BoNotice`, `useClipboard`,
`formatDate`; test: Vitest 3.2.4, supertest, knex-mock-client, Playwright 1.64.0, axe-core.

**Storage**: một bảng mới `backoffice_tokens` qua migration riêng (up only, Knex, 7 vendor, chạy lại được), ghi
`backoffice_migrations`; không khóa ngoại, không dòng `directus_fields`; không Redis key mới; không vào response cache
dùng chung ([data-model.md](./data-model.md)).

**Testing**: unit API (migration, module `tokens`, `get-accountability-for-token`, controller supertest,
`users.service`), unit + browser web (`use-tokens`, `UserTokens`, `UserItemRoute`), parity `auth/api-tokens.test.ts`,
một ca `sync/diff.test.ts`, profile `bootstrap`, E2E `users-tokens.spec.ts` ở `proxy-api`, `proxy-directus`, `cors`
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`) + FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`, `tests/benchmark`) + docs.

**Performance Goals**: scenario benchmark hiện có không tệ hơn Directus quá 10 %. JWT và static token hợp lệ: không
thêm câu query nào. Token có tên: hai câu `select` trên index unique (một trượt, một trúng) và nhiều nhất một câu
`UPDATE` mỗi phút cho mỗi token. `benchmark-items` (đã dùng static token) chạy trước và sau lượt 1; thêm một dòng chỉ
Backoffice cho token có tên.

**Constraints**: không sửa `directus/` (I); chỉ bảng `backoffice_*`, migration riêng (II); endpoint có sẵn giống
Directus, route mới dưới `/backoffice/`, token có tên ghi D-221.1 (III, X); `SECRET`, cookie, phiên, static token như
Directus, không state trong process (IV, VII); parity cho route mới và cho static token ở hai app (V); không biến env
mới (VIII); comment "DR", `Backoffice (spec 037, D-221)` ở file port bị sửa (IX); coverage BE ≥ 80 %, FE ≥ 60 % (X);
card theo recipe có sẵn, điểm chưa có recipe ghi thành Q-55 chờ duyệt (XII); không mã lỗi mới.

**Scale/Scope**: API 1 migration + 1 module + 1 controller mới (kèm test) + file sửa
(`utils/get-accountability-for-token.ts`, `services/users.service.ts`, `backoffice-migrations/index.ts`,
`app.module.ts`, `services/graphql/schema/index.ts`, `libs/system-data` collections) và các test có danh sách version;
web 1 component + 1 composable mới (kèm test) + file sửa (`UserItemRoute.vue`, `stores/collections.ts`, overlay ×2,
`test-utils/fetch.ts`); parity 1 file mới + sửa (`suite.ts`, `accepted-differences.ts`, `sync/diff.test.ts`, ba file
`bootstrap`/`deploy`); benchmark 1 dòng; E2E 1 spec mới + 1 helper sửa; docs 4 file nội dung + API supplement;
D-221..D-221.3.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; file port bị sửa (`get-accountability-for-token.ts`, `users.service.ts`,
  `UserItemRoute.vue`) giữ dòng `Ported from`.
- [x] II. PASS: một bảng `backoffice_*` qua migration riêng (up only, Knex, 7 vendor, `hasTable`, chạy lại được), ghi
  `backoffice_migrations`, chạy bởi `bootstrap`/`init`, kiểm ở `start` (có sẵn); không cột mới trên bảng `directus_*`;
  không khóa ngoại tới bảng của Directus.
- [x] III. PASS với D-221 (bảy route mới chỉ Backoffice, 404 ở Directus), D-221.1 (token có tên được nhận), D-221.2
  (giao diện), D-221.3 (bảng là system collection ẩn); mọi câu trả lời khác không đổi.
- [x] IV. PASS: không đụng JWT, cookie, `SECRET`, phiên; static token của Directus đi đúng đường cũ ở cả hai app; token
  có tên là dữ liệu trong DB dùng chung nên mọi replica Backoffice nhận như nhau.
- [x] V. PASS: `auth/api-tokens.test.ts` cho route mới (Directus 404), token có tên ở từng app, và `parity()` cho static
  token trước và sau; các suite `auth/*`, `schema/overview`, `bootstrap` có sẵn phải xanh nguyên.
- [x] VI. PASS: controller NestJS mỏng (kiểm quyền, gọi hàm); logic ở module thuần `auth/tokens/tokens.ts` như
  `auth/sessions/sessions.ts` của 036, không provider mới; Vue 3 Composition API.
- [x] VII. PASS: không config FE mới; không kho dùng chung mới; không state trong process (`last_used` giãn nhịp bằng
  giá trị trong DB, R5); migration dưới lock `backoffice-migrations` có sẵn; câu trả lời không vào cache dùng chung;
  SIGTERM không đổi (câu UPDATE không chờ là một câu đơn, mất cũng không sao).
- [x] VIII. PASS: không biến env mới (giới hạn 20 token và ngưỡng 60 giây là hằng số trong code).
- [x] IX. PASS: comment "DR"; chuỗi giao diện và docs không có chữ Directus (`check-brand`); tiền tố token là `bo_`.
- [x] X. PASS: tiếng Việt cho spec/plan, tiếng Anh cho code; coverage; không email; D-221..D-221.3 trong spec, chờ chủ
  dự án kiêm tech lead duyệt; benchmark đo ở lượt 1.
- [x] XI. PASS: không SAML, websocket, AI.
- [x] XII. PASS có điều kiện: đã đọc `design-system/docs/component-specs.md` (Q-47 Passkeys, Q-54 Sessions, Q-19 Token
  field và hộp thoại). Card, bảng, menu dòng, hộp thoại đổi tên và xóa dùng nguyên recipe có sẵn. Hai điểm chưa có mẫu
  (ô chọn hạn dùng có "ngày tự chọn", hộp thoại hiện giá trị một lần) ghi thành recipe nháp Q-55 trong
  [contracts/web.md](./contracts/web.md), không tự chọn: lượt web không bắt đầu trước khi design owner duyệt Q-55.
  [Unverified: chưa đọc lại `design-system/README.md`, `docs/layout-patterns.md` §8 và `qa/handoff-checklist.md` ở lần
  này; vị trí card theo đúng chỗ 036 đã đặt; lượt web đọc trước khi code.]

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. Q-55 chờ duyệt.

## Project Structure

### Documentation (this feature)

```text
specs/037-api-tokens/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R13)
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
│   ├── <version>-create-backoffice-tokens.ts (+ .test.ts, mới)     # bảng (R1); 20261205B nếu viết 2026-12-05
│   ├── index.ts                                                    # BACKOFFICE_MIGRATIONS + migration mới
│   └── *.test.ts có danh sách version, ../validate-migrations.test.ts
├── auth/tokens/tokens.ts (+ .test.ts, mới)                         # create, list, rename, remove, findTokenUser,
│                                                                   # isNamedToken, deleteTokensOfUsers (R2–R6)
├── utils/get-accountability-for-token.ts (+ .test.ts)              # ba dòng trước lệnh ném lỗi (R3)
├── controllers/backoffice-tokens.controller.ts (+ .test.ts, mới)   # bảy route (R6)
├── services/users.service.ts (+ .test.ts)                          # xóa token cùng user (R9)
├── services/graphql/schema/index.ts                                # loại backoffice_tokens khỏi GraphQL
└── app.module.ts                                                   # đăng ký controller
libs/system-data/src/collections/collections.yaml (+ index.test.ts) # system collection ẩn
apps/web/src/
├── composables/use-tokens.ts (+ .test.ts, mới)                     # list, create, rename, remove, probe (R10)
├── modules/users/components/UserTokens.vue (+ .browser.test.ts, mới)   # card (Q-54, Q-47, Q-55)
├── modules/users/routes/UserItemRoute.vue (+ .test.ts)             # card sau UserSessions
├── stores/collections.ts (+ .test.ts)                              # ẩn backoffice_tokens ở Data Model
├── lang/overlay/en-US.ts, vi-VN.ts                                 # api_token* (contracts/web.md)
├── test-utils/fetch.ts                                             # KNOWN_REQUESTS + 7
└── docs/
    ├── content/guides/users.md, content/en/guides/users.md         # mục "API token"
    ├── content/guides/environment-sync.md, content/en/guides/environment-sync.md   # một câu về token nguồn
    └── api/supplement/backoffice.yaml, supplement/en.json, generated   # 7 operation (sync-docs-api.mjs)
apps/web-e2e/src/
├── users-tokens.spec.ts (mới)                                      # ba cấu hình (R12)
└── helpers/allowed-paths.ts                                        # 7 request mới (id 252–258)
tests/parity/
├── accepted-differences.ts                                         # D-221..D-221.3 (doc)
└── src/
    ├── suite.ts                                                    # + auth/api-tokens.test.ts
    ├── auth/api-tokens.test.ts (mới)                               # R11
    ├── sync/diff.test.ts                                           # một ca token nguồn có tên (R8)
    └── bootstrap/cli.test.ts, bootstrap/cross.test.ts, deploy/backoffice-migrations.test.ts   # bảng, version
tests/benchmark/src/items.ts                                        # một dòng chỉ Backoffice (R11)
design-system/docs/component-specs.md                               # recipe Q-55 (sau khi duyệt)
specs/003-auth-session/spec.md, specs/015-files-users-modules/spec.md, specs/032-environment-sync/spec.md   # "(037: ...)"
tests/parity/README.md, CLAUDE.md, docs/speckit/037-api-tokens.md   # 037, D-221
```

**Structure Decision**: không project Nx, lib hay provider mới. Mọi logic của token ở một module thuần nhận `knex`,
controller chỉ kiểm quyền; phần sửa code port ở API là ba dòng trong hàm xác thực và một lệnh xóa trong
`UsersService.deleteMany`. Không composable probe riêng ở web: lượt `GET` danh sách là probe (như 036).

**Agent context**: plan không thêm công nghệ mới nên không chạy `update-agent-context.sh`; dòng 037 của `CLAUDE.md`
viết khi feature xong, như các feature trước.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Điểm chờ chủ dự án duyệt (cùng lượt duyệt D-221..D-221.3)

Điểm 5, 6, 9 chủ dự án chốt ở `/speckit.clarify` lần 2 (2026-12-05), đúng như cột "Đề xuất của plan". Mười một điểm
còn lại chưa được duyệt. Cột "Đề xuất của plan" là điều `/speckit.tasks` sẽ theo nếu được duyệt nguyên.

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 1 | Bốn mã khác biệt | D-221 (route), D-221.1 (token có tên được nhận, Directus 401), D-221.2 (card), D-221.3 (bảng là system collection ẩn); cả bốn loại `doc` ở bộ đối chiếu | Gộp D-221.2, D-221.3 vào D-221 (guide chỉ nêu hai mã) |
| 2 | Dạng token và cách lưu (R2) | `bo_` + 43 ký tự base64url (46 ký tự); DB lưu sha256 và 4 ký tự cuối | argon2 (chậm ở mỗi request); lưu nguyên văn (trái FR-022) |
| 3 | Thứ tự tra (R3) | Giữ thứ tự của DR: JWT, static token, rồi mới token có tên. Request bằng token có tên tốn thêm một lượt tra trượt trên `directus_users.token` | Thấy tiền tố `bo_` thì tra bảng mới trước: token có tên nhanh hơn một câu, nhưng đổi thứ tự của DR |
| 4 | Nhận biết người gọi dùng token có tên (R4) | Không thêm dấu vào `Accountability`; bốn route ghi tra `req.token` trong bảng (một câu query, chỉ ở route ghi) | Thuộc tính mới trên `Accountability` hoặc `res.locals` (gợi ý của guide): sửa thêm file port và kiểu dùng chung |
| 5 | "Dùng lần cuối" (R5; **chốt clarify lần 2 câu 2**) | Ghi nhiều nhất một lần mỗi 60 giây cho mỗi token, dựa trên giá trị vừa đọc; không chờ kết quả | Ghi ở mọi request; hoặc ngưỡng khác (5 phút, 1 giờ) |
| 6 | Số tối đa (R6; **20 và tính token hết hạn: chốt clarify lần 2 câu 1, 3**; còn chờ duyệt: tạo đồng thời có thể vượt một) | 20 token mỗi user, tính cả token hết hạn; quá thì 400; hai lần tạo đồng thời có thể vượt một token | Số khác; không tính token hết hạn; khóa để không bao giờ vượt |
| 7 | Mã lỗi (R6) | 403 cho `:id` lạ, `:pk` lạ, không phải admin, token có tên ở route ghi; 400 cho body sai và quá giới hạn; 401 khi không có user | 404 cho id lạ |
| 8 | Admin và token của user khác | Xem, tạo, xóa; không đổi tên | Cho admin đổi tên |
| 9 | Token hết hạn (**chốt clarify lần 2 câu 3**) | Còn trong danh sách với nhãn "Đã hết hạn" tới khi xóa; không dọn tự động | Tự xóa sau N ngày |
| 10 | Tên và ngày tự chọn | Tên không cần duy nhất; ngày tự chọn hết hạn lúc 23:59:59 của ngày đó theo giờ trình duyệt; không trần | Tên duy nhất theo user; hết hạn đầu ngày |
| 11 | Recipe nháp Q-55 (contracts/web.md) | Ô chọn hạn dùng (BoSelect sáu lựa chọn + `BoDatePicker` khi "Ngày tự chọn"); hộp thoại `persistent` hiện giá trị một lần với ô chỉ đọc, nút Chép, cảnh báo, nút Xong | Hiện giá trị ngay trong card tới khi rời trang (như trường Token có sẵn) |
| 12 | Bảng chuỗi en-US, vi-VN (contracts/web.md) | 30 key `api_token*`; tên card "API Tokens" / "API token" | Tên khác |
| 13 | Sáu "giới hạn biết trước" ở Assumptions của spec | Chấp nhận | — |
| 14 | Benchmark (R11) | `benchmark-items` trước và sau lượt 1 cho static token; thêm một dòng chỉ Backoffice cho token có tên | Thêm scenario riêng vào `benchmark-auth` |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-05)

- **FR-025, US3 kịch bản 7, US4 kịch bản 6** (R6): "cùng một câu trả lời" là 403 `FORBIDDEN`.
- **FR-009, Assumptions** (R2): "vài ký tự cuối" là 4 ký tự.
- **FR-033** (R1): version của migration theo ngày viết (`20261205B` nếu viết 2026-12-05).
- **FR-024** (R4): cách nhận biết token có tên; static token trùng tiền tố vẫn là static token.
- **FR-017** (R5): ngưỡng 60 giây tính trên giá trị trong DB, không state trong process.
- **Edge Cases** (R6): hai lần tạo đồng thời có thể vượt giới hạn một token, chấp nhận.
- **FR-037, bảng khác biệt** (R11): bốn mã loại `doc`.
- **FR-040** (R11): đo bằng `benchmark-items`.
