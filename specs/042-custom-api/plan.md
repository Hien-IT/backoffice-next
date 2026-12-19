# Implementation Plan: Custom API (endpoint do admin định nghĩa bằng SQL có tham số)

**Branch**: `042-custom-api` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/042-custom-api`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/042-custom-api/spec.md`

**Trạng thái của plan**: soạn từ việc đọc code ngày 2026-12-19; **chưa dòng code nào được viết, chưa test nào chạy**.
Mọi hành vi trên Postgres và MySQL là [Unverified] tới khi lượt 1 đo (bảng M-1..M-17 ở [research.md](./research.md)).
Chủ dự án đã duyệt 23 điểm ở cuối file này (2026-12-19). Sáu khác biệt D-237..D-237.5 cũng đã được duyệt cùng ngày. Recipe Q-60 được design owner duyệt cùng ngày sau lượt 2 (`contracts/web.md`).

## Summary

Admin định nghĩa endpoint HTTP ngay trong Settings: method (GET, POST, PATCH), path dưới `/api`, tham số có kiểu, và
câu SQL có tham số đặt tên (GET: một câu `select` chỉ đọc; POST, PATCH: 1 tới 10 bước trong một transaction). Người đã
đăng nhập gọi được khi là admin hoặc có một access policy nằm trong danh sách của endpoint. Tính năng chỉ có ở
Backoffice và tắt mặc định (`BACKOFFICE_CUSTOM_API_ENABLED`).

Cách làm (chi tiết ở [research.md](./research.md)): một Backoffice migration tạo `backoffice_endpoints` (R1); cờ trong
`libs/env`, khi tắt hai controller gọi `next()` nên mọi thứ như trước 042 (R2); route quản lý
`/backoffice/custom-apis` với controller mỏng và một service kế thừa `ItemsService`, mọi kiểm khi lưu nằm trong service
(R3); một controller cho `/api/*`, đăng ký trước router của extension (R4); định nghĩa giữ trong cache của tiến trình,
xóa qua kênh bus mới (R5); so khớp path, kiểm tham số bằng Joi, kiểm khi lưu và danh sách chặn là bốn module thuần
(R6–R8, R9b); bộ chạy là module thuần nhận `knex`: GET trong transaction chỉ đọc do database thực thi, câu bọc để giới
hạn số dòng, timeout và hủy theo vendor (R9); quyền gọi bằng `fetchPolicies` có sẵn (R10); xóa policy gỡ id trong cùng
transaction (R11); guard giữ hai nhóm route ngoài response cache dùng chung (R12); lệnh ghi là vòng lặp các bước, mã
lỗi mới (ba mã `CUSTOM_API_STEP_*`, R13); nhóm `endpoints` của Environment Sync (R14); web: probe, hai route Settings,
form từ component có sẵn, layout là câu hỏi mở Q-60 (R15); parity trên ba vendor, deploy 3 replica, E2E ba cấu hình
(R16); docs 033 (R17); không case benchmark (R18); ba lượt (R19).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12 (Express 5), Knex 3.1.0, pg 8.16.3, mysql2 3.22.6,
sqlite3 5.1.7, Joi, pino, `@backoffice/errors`, `@backoffice/env`, `@backoffice/system-data`, `@backoffice/memory`
(bus); web: Vue 3.5, Pinia, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3, `@directus/sdk`, CodeMirror 5.65.18 (mode
`sql`), `BoInput`, `BoSelect`, `BoSwitch`, `BoMultiSelect`, `BoSortableList`, `BoTable`, `BoTabs`, `BoNotice`,
`BoDialog`, `InputCode`; test: Vitest 3.2.4, supertest, Playwright 1.64.0, axe-core.

**Storage**: một bảng mới `backoffice_endpoints` qua Backoffice migration (up only, Knex, 7 vendor, chạy lại được);
không khóa ngoại, không dòng `directus_fields`, không cột `bo_*`; không Redis key mới, một kênh bus mới
`backoffice-custom-api`; không vào response cache dùng chung ([data-model.md](./data-model.md)).

**Testing**: unit API (migration, bốn module thuần, bộ chạy, quyền gọi, cache định nghĩa, hai controller, guard,
`policies.service`, sync), unit và trình duyệt web, parity `tests/parity/src/custom-api/` trên Postgres, SQLite, MySQL
và một ca ở profile `sync`, deploy 3 replica, E2E `settings-custom-api.spec.ts` ở ba cấu hình
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop và tablet từ 768 px (web).

**Project Type**: BE (`apps/api`, `libs/env`, `libs/system-data`) + FE (`apps/web`, `apps/web-e2e`) + test
(`tests/parity`) + deploy (README) + docs.

**Performance Goals**: với cờ tắt, các route hiện có không thêm việc gì. Với cờ bật, mỗi request của route khác thêm
một lần so tiền tố path (guard R12). Một lần gọi `/api/*`: so khớp trong bộ nhớ, `fetchPolicies` đã cache, rồi câu SQL
của admin. Không case benchmark mới (R18); các workflow benchmark hiện có chạy như cũ và không được tệ hơn Directus quá
10 %.

**Constraints**: không sửa `directus/` (I); chỉ bảng `backoffice_*`, migration riêng (II); route hiện có giống
Directus, route mới ghi D-237, `/api` ngoài tiền tố `/backoffice/` ghi D-237.1 (III, X); không state chỉ nằm trong một
tiến trình, cache dựng lại được từ DB và xóa qua bus (IV, VII); parity cho route mới ở cả hai app (V); controller mỏng,
logic trong service và module thuần (VI); biến mới có tiền tố `BACKOFFICE_`, mặc định an toàn (VIII); comment "DR",
chỗ sửa code port ghi `Backoffice (spec 042, D-237)` (IX); coverage BE ≥ 80 %, FE ≥ 60 % (X); layout theo design-system,
điểm chưa có recipe là Q-60 (XII). Giá trị của người gọi chỉ đi vào SQL dưới dạng bind (FR-015). Thông báo của database
không rời máy chủ trừ ở chạy thử cho admin (FR-051).

**Scale/Scope**: API 1 migration, 1 thư mục `custom-api/` (7 file kèm test), 2 controller, 1 service, 1 guard mới; file
sửa: `app.module.ts`, `providers.ts`, `app.ts` (subscribe bus), `app-pipeline.ts`, `policies.service.ts`, `sync/*` (7
file), `services/graphql/schema/index.ts`, `backoffice-migrations/index.ts`, `libs/env` (2 file), `libs/system-data` (1
file). Web 1 composable, 2 trang, 3 component mới; file sửa: `modules/settings.ts`, `SettingsNavigation.vue`,
`stores/collections.ts`, `CollectionsRoute.vue`, `routes/sync/types.ts`, overlay ×2. Parity 9 file mới và 5 file sửa;
deploy 1 test; E2E 1 spec mới và 2 file sửa; docs 2 guide, supplement, 2 file biến, ảnh. D-237..D-237.5.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Đối chiếu với `.specify/memory/constitution.md` (v3.4.0; đọc lại Nguyên tắc II–X và phần đầu XII ngày 2026-12-19).

- [x] I. PASS: không sửa `directus/`. File port bị sửa (`libs/env/src/constants/defaults.ts`,
  `services/policies.service.ts`, `app-pipeline.ts`, `services/graphql/schema/index.ts`, `SettingsNavigation.vue`,
  `stores/collections.ts`) giữ dòng `Ported from`.
- [x] II. PASS: một bảng `backoffice_*` qua migration riêng (up only, Knex, 7 vendor, chạy lại được), ghi
  `backoffice_migrations`; không cột mới trên bảng `directus_*`; không khóa ngoại. Bảng được tạo trên cả vendor mà tính
  năng không chạy (migration phải chạy được trên 7 vendor). Khác biệt ở `GET /collections` ghi D-237.2. SQL của admin
  có thể ghi vào bảng `directus_*`: đó là dữ liệu do admin ghi, không phải thay đổi schema hệ thống của Backoffice;
  định dạng dữ liệu do người viết SQL tự lo (G-1).
- [x] III. PASS với D-237 (route mới, Directus 404), D-237.1 (`/api` ngoài `/backoffice/`), D-237.5 (mã lỗi mới chỉ ở
  route mới). Dạng `{ data }` và `{ errors: [{ message, extensions: { code } }] }` giữ nguyên. Mọi route hiện có không
  đổi.
- [x] IV. PASS: không đụng JWT, cookie, `SECRET`. Định nghĩa nằm trong DB dùng chung; cache của tiến trình chỉ là bản
  dựng lại được. Kênh bus mới dùng cùng namespace; [Inference] Directus không nghe kênh đó nên không bị ảnh hưởng.
  Lệnh ghi commit thì xóa response cache dùng chung theo đúng luật của `/items`.
- [x] V. PASS: `custom-api/routes.test.ts` gọi mọi route mới ở Directus thật và ở Backoffice; phần còn lại của suite
  đo Backoffice trên ba vendor; các suite `schema/overview`, `bootstrap`, `sync` có sẵn phải xanh nguyên.
- [x] VI. PASS: hai controller mỏng; logic ở một service (provider) và các module thuần; Knex, không ORM. FE:
  Composition API. Màn hình không có ở Directus app: ghi trong D-237.
- [x] VII. PASS: không config FE mới (web biết qua probe); cache trong tiến trình dựng lại từ DB và bị xóa qua bus trên
  mọi instance, đúng điều kiện của nguyên tắc; migration dưới lock có sẵn; không ghi gì lúc khởi động; SIGTERM: request
  đang chạy vẫn chạy nốt như các route khác [Inference, không code riêng].
- [x] VIII. PASS: một biến mới `BACKOFFICE_CUSTOM_API_ENABLED`, mặc định `false` (D-237.3); file `.env` của Directus
  chạy nguyên.
- [x] IX. PASS: comment "DR"; chuỗi giao diện và docs không có chữ Directus (`check-brand`); mã lỗi mới có tiền tố
  `CUSTOM_API_`, không đụng mã của Directus.
- [x] X. PASS: tiếng Việt cho spec, plan; tiếng Anh cho code; coverage; log pino; không email. Sáu mã
  D-237..D-237.5 có trong spec, tech lead duyệt ngày 2026-12-19. Không case benchmark mới, lý do ở R18.
- [x] XI. PASS: không SAML, websocket, AI.
- [ ] XII. **CHỜ**: đã đọc `component-specs.md` (Q-53, danh sách recipe tới Q-59) và mục lục `layout-patterns.md`.
  Design-system chưa có mẫu cho danh sách form con lặp lại và bảng xem trước kết quả; ghi thành recipe nháp Q-60 với 15
  câu hỏi mở trong [contracts/web.md](./contracts/web.md), plan không tự chọn. Lượt 3 (web) chỉ bắt đầu sau khi design
  owner duyệt Q-60. [Unverified: chưa đọc lại `design-system/README.md` và `qa/handoff-checklist.md` ở lần này; lượt web
  đọc trước khi code.] Lượt 3 (2026-12-19): PASS. Design owner duyệt Q-60 (cả 15 câu theo đề xuất); recipe nằm ở mục
  "Custom APIs pages (Q-60)" của `component-specs.md`, câu 14 ở mục EditorFrame; README và handoff-checklist đã đọc.

**Re-check sau Phase 1**: I–XI không đổi, không vi phạm. XII vẫn chờ Q-60; đây là cổng của lượt 3, không chặn lượt 1 và
lượt 2 (chỉ API).

## Project Structure

### Documentation (this feature)

```text
specs/042-custom-api/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R19, số đo M-1..M-17)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: api.md, sync.md, web.md, tests.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
apps/api/src/
├── database/backoffice-migrations/
│   ├── <version>-create-backoffice-endpoints.ts (+ .test.ts, mới)   # R1; 20261219A nếu viết 2026-12-19
│   └── index.ts, *.test.ts có danh sách version
├── custom-api/                                                      # mới, module thuần (+ .test.ts mỗi file)
│   ├── enabled.ts          # isCustomApiEnabled, isSupportedVendor (R2)
│   ├── path.ts             # dạng path, hình dạng, so khớp (R6)
│   ├── params.ts           # schema Joi từ danh sách tham số (R7)
│   ├── checks.ts           # kiểm khi lưu (R8)
│   ├── blocklist.ts        # bảng và cột bí mật (R9b)
│   ├── runner.ts           # runRead, runTest, runWrite theo vendor; lỗi đã lọc; ba mã CUSTOM_API_STEP_* (R9, R13)
│   └── definitions.ts      # cache định nghĩa, kênh bus, canCall (R5, R10)
├── controllers/
│   ├── backoffice-custom-apis.controller.ts (+ .test.ts, mới)       # sáu route quản lý (R3)
│   └── custom-api.controller.ts (+ .test.ts, mới)                   # /api/* (R4)
├── services/
│   ├── backoffice-endpoints.service.ts (+ .test.ts, mới)            # ItemsService + validate (R3)
│   ├── policies.service.ts (+ .test.ts)                             # gỡ id khi xóa policy (R11)
│   └── graphql/schema/index.ts                                      # loại bảng khỏi GraphQL
├── middleware/custom-api-cache-guard.ts (+ .test.ts, mới)           # R12
├── sync/types.ts, groups.ts, state.ts, apply.ts, source.ts, diff.ts (+ test)   # nhóm endpoints (R14)
├── services/backoffice-sync.service.ts (+ .test.ts)                 # vendor, targetRefs
├── app-pipeline.ts                                                  # gắn guard
├── app.ts                                                           # subscribe kênh bus
└── app.module.ts, providers.ts                                      # controller, service, useCollection
libs/env/src/constants/defaults.ts, type-map.ts (+ test)             # biến mới (R2)
libs/system-data/src/collections/collections.yaml (+ index.test.ts)  # system collection ẩn
apps/web/src/                                                        # contracts/web.md, mục "File"
apps/web/src/docs/
├── content/guides/custom-apis.md, content/en/guides/custom-apis.md (mới), nav.ts, content.test.ts
├── api/supplement/backoffice.yaml, supplement/en.json, generated/   # sync-docs-api.mjs
├── configuration/variables.ts, variables.en.ts, supported.generated.json
└── content/images/, content/images/en/                              # docs:shots
apps/web-e2e/src/
├── settings-custom-api.spec.ts (mới)
└── settings-parity-ui.spec.ts, helpers/allowed-paths.ts
tests/parity/
├── env/<9 vendor>.env                                               # cờ bật; profile-assets-limit.env không đặt
├── accepted-differences.ts, src/normalizers.ts (+ test), src/suite.ts, src/bootstrap/cross.test.ts
└── src/custom-api/*.test.ts (7 file, mới), src/sync/endpoints.test.ts (mới), src/deploy/custom-api.test.ts (mới)
deploy/README.md, deploy/compose/.env.example                        # biến mới, mục migration kèm SQL gỡ tay
design-system/docs/component-specs.md                                # recipe Q-60 (sau khi duyệt)
specs/025-…/spec.md, specs/032-…/spec.md, specs/020-…/spec.md        # ghi chú "(042: ...)"
tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md                  # 042, D-237 (khi feature xong)
```

**Structure Decision**: không project Nx hay lib mới. Một thư mục `apps/api/src/custom-api/` giữ mọi logic không cần
HTTP (test được bằng Knex trên SQLite), hai controller chỉ kiểm cờ, người gọi và gọi vào đó; phần lưu định nghĩa là một
service kế thừa `ItemsService` để Environment Sync ghi qua cùng đường. Không sửa `ItemsService`, permission engine,
GraphQL resolver, flows, `libs/specs`.

**Agent context**: plan không thêm công nghệ mới nên không chạy `update-agent-context.sh`; dòng 042 của `CLAUDE.md` viết
khi feature xong, như các feature trước.

## Ba lượt

| Lượt | Nội dung | Cổng |
|------|----------|------|
| 1. Đo và API đọc | Số đo M-1..M-12, M-17 ghi vào research.md **trước** code phụ thuộc; M-13..M-15 ngay sau khi có hai controller (cần route chạy được); migration; cờ; route quản lý và service; kiểm khi lưu, danh sách chặn; `/api/*` cho GET (chỉ đọc, giới hạn, timeout, quyền, mã lỗi); chạy thử; cache định nghĩa qua bus; guard; parity `routes`, `definitions`, `read`, `access`, `cache`; bảng D-237; mục supplement của docs cho route mới (bài học 036); mục migration của README deploy | Số đo khác spec → dừng, báo chủ dự án trước lượt 2 |
| 2. API ghi và sync | POST, PATCH nhiều bước, khoảng số dòng, giá trị giữa các bước, ba mã `CUSTOM_API_STEP_*`, log, xóa cache; xóa policy gỡ id; nhóm `endpoints` ở API (M-16); parity `write`, `policy-delete`, `sync/endpoints`; deploy 3 replica | — |
| 3. Web và docs | Probe, menu, danh sách, form, khung chạy thử; nhóm mới ở trang sync; overlay; unit, trình duyệt, E2E; guide vi và en, Configuration, ảnh; biến mới ở README deploy; rà spec và tài liệu cũ | Design owner duyệt Q-60 trước khi bắt đầu |

Mỗi lượt kết thúc bằng lint, unit, parity liên quan; commit thẳng `main` khi CI của commit trước xanh; không stage
`apps/api/project.json`, `apps/web/project.json`.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm. Q-60 (XII) được duyệt 2026-12-19.

## Điểm chủ dự án duyệt (đã duyệt 2026-12-19, cùng D-237..D-237.5; Q-60 duyệt cùng ngày sau lượt 2)

Cả 23 điểm đã được chủ dự án trả lời ngày 2026-12-19; cột "Quyết định" ghi câu trả lời, **đậm** là chỗ khác đề xuất của
plan. Điểm 1–4 là các "điểm chờ" còn lại của spec; điểm 5–15 phát sinh khi đọc code cho plan. Điểm 16–23
thêm ngày 2026-12-19 từ lần đánh giá bốn checklist (`checklists/*.md`, bảng "Kết quả đánh giá").

| # | Điểm | Đề xuất của plan | Phương án khác | Quyết định |
|---|------|------------------|----------------|---|
| 1 | Timeout "không giới hạn" (điểm chờ 3) | Không; chỉ số giây nguyên dương, không trần | Cho 0 hoặc -1 là không giới hạn | **Có, bằng `-1`**; `0` bị từ chối |
| 2 | Định nghĩa bị sửa khi request đang chạy (điểm chờ 7) | Request dùng định nghĩa lúc nó bắt đầu (R5) | — | Theo đề xuất |
| 3 | Dạng giá trị kiểu `date` (điểm chờ 14) | Chuỗi ISO 8601 (ngày hoặc ngày giờ), kiểm dạng rồi bind nguyên chuỗi (R7) | Đổi sang kiểu ngày của driver | Theo đề xuất |
| 4 | Bước có cột xuất ra không trả dòng (điểm chờ 15), và cột khai báo không có trong kết quả | 400 `CUSTOM_API_STEP_REJECTED` với `reason` `no_row`, `missing_column` (R13) | Mã riêng cho từng trường hợp | **Mã riêng từng trường hợp**: `CUSTOM_API_STEP_REJECTED`, `CUSTOM_API_STEP_NO_ROW`, `CUSTOM_API_STEP_MISSING_COLUMN` (tên hai mã sau do plan đặt) |
| 5 | **Xung đột FR-050 và FR-051**: lỗi unique, khóa ngoại "như các route khác" mang tên collection và field | Giữ mã và status (`RECORD_NOT_UNIQUE`, `INVALID_FOREIGN_KEY`, 400), bỏ collection, field, value khỏi câu trả lời của `/api/*` (R13) | Trả y như `/items` (trái SC-006) | Theo đề xuất |
| 6 | Tên tham số `query` trùng key query chung của API (`filter`, `limit`, `sort`, …) | Từ chối khi lưu (R7, M-15) | Cho phép; người gọi tự tránh giá trị mà middleware chung không nhận | **Cho phép** |
| 7 | Chạy thử gặp lỗi của database | 200 với `data.error` chứa mã và thông báo (contracts/api.md) | 400 với thông báo trong `errors` | **400 với thông báo trong `errors`** |
| 8 | Dấu `?` trong SQL của admin | Từ chối khi lưu trừ khi viết `\?` (R8, M-11) | Cho phép và để database báo lỗi lúc chạy | Theo đề xuất |
| 9 | Sync khi hai bên khác loại database (FR-060) | Từ chối cả request có nhóm `endpoints`, như nhóm `schema` hôm nay (R14) | Giữ nhóm trong kết quả, mọi dòng không chọn được kèm lý do | **Giữ nhóm, khóa dòng** (đã chốt ở phiên thiết kế; hỏi lại sau khi đối chiếu phiên đó) |
| 10 | Từ bị cấm khi lưu | Danh sách ở R8; `select count(*) from directus_users` bị chặn vì có `*` (R9b) | Danh sách ngắn hơn; `*` chỉ tính khi đứng sau `select` | Theo đề xuất |
| 11 | Mảng trong câu SQL | Admin viết `in (:ids)` trên cả ba vendor; máy chủ tách thành nhiều bind (R7). Mặc định 100 phần tử, chỉ query và body, mảng rỗng 400 (đề xuất của FR-013a) | Admin viết theo từng vendor | Theo đề xuất |
| 12 | MariaDB, MySQL 5.7, Postgres 10 | Tính là MySQL, Postgres (cùng tên vendor trong code); không đo ở CI thường, chỉ `nightly.yml` | Chặn bằng kiểm phiên bản database | Theo đề xuất |
| 13 | Biến mới ở compose và Helm (điểm 15 của khối plan) | Chỉ ghi ở `deploy/README.md` và `.env.example`: compose và Helm không có danh sách biến `BACKOFFICE_*` nào, biến đi theo file env và ConfigMap của Directus (R16) | Thêm khóa riêng vào `values.yaml` | Theo đề xuất |
| 14 | Activity, revision khi tạo, sửa, xóa **định nghĩa** | Theo hành vi của các service `backoffice_*` có sẵn; đo ở M-17 rồi sửa Assumptions của spec cho khớp | Tắt hẳn activity cho bảng này | Theo đề xuất |
| 15 | Phiên share gọi `/api/*` (đề xuất của FR-038), SC-010 "dưới 5 giây" | 403 cho mọi path; giữ 5 giây | 401 như route quản lý | **401 cho phiên share** (bảng của phiên thiết kế; hỏi lại sau khi đối chiếu); **SC-010 dưới 1 giây** |
| 16 | Bước của POST, PATCH bắt đầu bằng `with` (R8 để ngỏ; security CHK029) | Tính là `select`: không có khoảng số dòng, và cấm từ `insert`, `update` trong bước đó như ở GET | Xếp loại theo từ khóa đầu tiên sau các CTE và áp khoảng số dòng | Theo đề xuất |
| 17 | Giá trị ở path và query trong log request chung của API (security CHK046, CHK047) | FR-052 đã ghi "path của định nghĩa" (sửa 2026-12-19); FR-053 chỉ nói về dòng log của Custom API; thêm một Giới hạn: giá trị ở URL có thể nằm trong log request chung và log của proxy. [Unverified] lượt 1 đọc cấu hình log | Che query string của `/api/*` trong log request chung | Theo đề xuất (G-9) |
| 18 | Cờ tắt mà có extension endpoint tên `api` (api-compat CHK005): FR-002 nói 404, SC-015 nói không khác trước 042 | Theo SC-015 (R2): extension trả lời như trước; FR-002 thêm ngoại lệ | Luôn 404 khi cờ tắt; SC-015 ghi ngoại lệ | Theo đề xuất |
| 19 | Lượt nào chờ duyệt D-237..D-237.5 (api-compat CHK013) | Lượt 1 chỉ bắt đầu sau khi tech lead duyệt | Chỉ chặn việc thêm mục vào `accepted-differences.ts` | Theo đề xuất |
| 20 | Khoảng trễ giữa các replica khi tắt endpoint hoặc gỡ policy; thông điệp bus bị mất (multi-instance CHK006) | Thêm Giới hạn G-8; không thêm đọc lại theo chu kỳ (như flows và `collection-toggles`) | Đọc lại định nghĩa mỗi 60 giây làm lưới an toàn | **Đọc lại mỗi 60 giây** (G-8) |
| 21 | Hai admin lưu cùng lúc hai path cùng hình dạng (multi-instance CHK015; R6) | Chấp nhận: bộ so khớp vẫn chọn một cách xác định | Thêm cột hình dạng có unique theo `(method, hình dạng)` | **Thêm cột `path_shape` có unique** |
| 22 | Id policy mồ côi (policy bị xóa ở Directus) trong sync và trong form (multi-instance CHK025) | Trạng thái của sync bỏ id không có trong `directus_policies` của nguồn; form bỏ id lạ khi nạp | Giữ nguyên: dòng không chọn được kèm lý do, form hiện id thô | Theo đề xuất |
| 23 | Đổi method trên form: dữ liệu đã nhập và focus (a11y CHK013; thành câu 13 của Q-60) | Giữ câu SQL và các bước trong phiên sửa, chỉ gửi phần của method đang chọn; tham số `body` còn lại khi về GET thì báo lỗi ở ô | Hỏi xác nhận rồi xóa phần không thuộc method mới | Theo đề xuất |

Recipe Q-60 (15 câu; câu 13 tới 15 thêm 2026-12-19 sau checklist a11y) và bảng chuỗi: [contracts/web.md](./contracts/web.md).

## Sửa spec khi `/speckit.plan` (2026-12-19)

- Bảng "Khác biệt so với Directus": thêm dòng **D-237.5** (mã lỗi `CUSTOM_API_STEP_REJECTED`, loại `doc`; sau điểm 4 là ba mã; duyệt 2026-12-19),
  theo FR-033 ("tên mã do plan chốt; nếu là mã chỉ Backoffice có thì thêm một dòng D-237.x").
- FR-033: ghi tên mã.

Sau khi chủ dự án duyệt 23 điểm (2026-12-19), spec đã sửa theo: FR-002, FR-011, FR-013a, FR-022, FR-033, FR-035, FR-038,
FR-042, FR-045, FR-050, FR-053, FR-060, FR-063, G-3, G-8, G-9, SC-010, D-237.5, Edge Cases, Assumptions, và mục
Clarifications "duyệt 23 điểm của plan". FR-070 về `cors` **chưa sửa**: chờ số đo.
