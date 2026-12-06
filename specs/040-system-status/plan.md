# Implementation Plan: Trang trạng thái hệ thống trong Settings

**Branch**: `040-system-status` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE=040-system-status`) | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/040-system-status/spec.md`

## Summary

Admin mở Settings > System Status và thấy một trang chỉ đọc: nhãn tổng và chín phần (Ứng dụng, Database, Migration,
Index, Cache, Redis, Storage, Extensions, Flows), mỗi phần có mức ổn, cảnh báo hoặc lỗi; nút Refresh đọc lại, trang
không tự đọc lại. Số liệu là của instance đã trả lời. Trang và câu trả lời không có giá trị bí mật và không có phần nào
về Directus. Directus không có tính năng này (D-224).

Cách làm (chi tiết ở [research.md](./research.md)): một route `GET /backoffice/status` chỉ admin theo khuôn của
`backoffice-sync.controller` (R1); một module thuần `status/status.ts` đọc chín section cùng lúc, mỗi section một giới
hạn 5 giây (R2, R12); lỗi chỉ trả mã, vì phép đo cho thấy thông báo của driver có host và cổng (R3); ba phép thử
database, cache, storage của `/server/health` được đưa ra mức module để gọi riêng từng cái, hành vi của
`/server/health` không đổi (R4); phiên bản database đọc bằng một câu truy vấn theo vendor, lỗi thì để trống (R5);
migration chỉ lấy phần Backoffice của `checkMigrations` (R6); index qua một hàm `pending()` mới của service 030, dùng
lại luật "creating quá 1 giờ" (R7); Redis ping và `used_memory` (R8); extensions từ `ExtensionsService.readAll` (R9);
flows từ một câu đếm theo trigger và một hàm chỉ đọc `loadedCount()` thêm vào `FlowManager` (R10). Web: dòng menu theo
probe của 032, route `settings-status`, `StatusRoute.vue`, recipe nháp Q-58 (R13). Parity `server/status.test.ts`,
deploy trên ba replica, E2E ba cấu hình, docs 033 (R14). Hai lượt (R15).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Có sẵn: NestJS 12, Knex 3.1, ioredis, `node:os`, `@backoffice/errors`,
`@backoffice/env`; web: Vue 3.5, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3, `BoButton`, `BoNotice`, `BoIcon`,
`ContentNotFound`, `apiFetch`, `useEnvironmentSync`, `utils/format-filesize.ts`; test: Vitest 3.2.4, supertest,
knex-mock-client, Playwright 1.64.0, axe-core.

**Storage**: không DDL, không migration, không bảng hay cột mới, không khóa Redis mới. Chỉ đọc `backoffice_migrations`,
`backoffice_indexes`, `directus_extensions`, `directus_flows`; ghi duy nhất là file thử và khóa cache thử mà phép thử
của `/server/health` vốn ghi ([data-model.md](./data-model.md)).

**Testing**: unit API (module trạng thái với bảng ca mức độ, quá giờ, lọc lỗi, quét bí mật, FR-006a; controller
supertest; `server.service`, `flows`, `backoffice-indexes.service`), unit + browser web (`StatusRoute`,
`SettingsNavigation`, route), parity `server/status.test.ts`, deploy `status.test.ts` trên ba replica, E2E
`settings-status.spec.ts` ở `proxy-api`, `proxy-directus`, `cors` ([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: Linux `amd64` container (API); trình duyệt desktop/tablet (web).

**Project Type**: BE (`apps/api`) + FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`) + docs.

**Performance Goals**: route chỉ admin, chỉ chạy khi mở trang hoặc bấm Refresh; không nằm trên đường nào của scenario
benchmark hiện có, nên không đo riêng và không chạy benchmark cho 040 [Inference: không scenario nào gọi
`/backoffice/status`]. Một lần gọi: một lần kiểm kết nối, một câu đọc phiên bản, ba câu `select` nhỏ, một lần ghi cache,
một file thử mỗi storage location, hai lệnh Redis. Thời gian trả lời tối đa 5 giây cộng phần xử lý (FR-025).

**Constraints**: không sửa `directus/` (I); không DDL (II); endpoint có sẵn giống Directus, route mới dưới
`/backoffice/` ghi D-224 (III, X); không state mới trong process, không lock, không cache dùng chung (IV, VII); parity
cho route mới và `/server/health`, `/server/info` xanh nguyên (V); không biến env mới: giới hạn 5 giây là hằng số (VIII);
comment "DR", chuỗi và câu trả lời không có chữ Directus (IX, FR-006a); coverage BE ≥ 80 %, FE ≥ 60 % (X); trang theo
recipe có sẵn, phần chưa có ghi thành Q-58 (duyệt 2026-12-06, XII); không mã lỗi HTTP mới.

**Scale/Scope**: API 1 module + 1 controller mới (kèm test) + 4 file sửa (`server.service.ts`, `flows.ts`,
`backoffice-indexes.service.ts`, `app.module.ts`); web 1 route component mới (kèm test) + file sửa
(`SettingsNavigation.vue`, `modules/settings.ts`, overlay ×2, `test-utils/fetch.ts`); parity 1 file mới + sửa
(`suite.ts`, `accepted-differences.ts`); deploy 1 file mới; E2E 1 spec mới + 2 file sửa; docs 2 trang guide + `nav.ts` +
2 ảnh + API supplement; `component-specs.md` (Q-58 sau khi duyệt); D-224, D-224.1.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; hai file port bị sửa (`server.service.ts`, `flows.ts`) giữ dòng `Ported from` và
  có comment `Backoffice (spec 040)` ở chỗ sửa.
- [x] II. PASS: không DDL, không migration, không ghi vào bảng nào; file thử và khóa cache thử là của phép thử health có
  sẵn.
- [x] III. PASS với D-224 (route mới chỉ Backoffice, 404 ở Directus) và D-224.1 (giao diện); `/server/health`,
  `/server/info`, `/server/ping` không đổi câu trả lời (ba phép thử chỉ đổi chỗ đứng trong file, điểm duyệt 1).
- [x] IV. PASS: không đụng token, cookie, `SECRET`, phiên; Directus trên cùng DB, Redis, storage không thấy gì mới.
- [x] V. PASS: `server/status.test.ts` cho route mới (Directus 404, Backoffice đủ chín section, quyền, bí mật);
  `server/health.test.ts`, `server/info.test.ts` có sẵn phải xanh nguyên văn.
- [x] VI. PASS: controller NestJS mỏng; logic ở module thuần `status/status.ts` như `auth/sessions/sessions.ts` của 036,
  không provider mới; Vue 3 Composition API. Câu "mỗi service của Directus tương ứng một provider" không áp dụng vì
  Directus không có service trạng thái; "logic nằm trong service" hiểu là logic không nằm trong controller, như 036 đã
  duyệt (analyze 2026-12-06, D1).
- [x] VII. PASS: không state trong process; trang nói rõ số liệu là của một instance, không giả là của cả cụm; không
  lock; route không vào cache dùng chung; không timer nền; SIGTERM không đổi.
- [x] VIII. PASS: không biến env mới; đọc các biến có sẵn (`CACHE_*`, `STORAGE_LOCATIONS`, `*_HEALTHCHECK_THRESHOLD`)
  qua code port.
- [x] IX. PASS: comment "DR"; chuỗi giao diện, câu trả lời và docs không có chữ Directus (`check-brand`, test FR-006a).
- [x] X. PASS: tiếng Việt cho spec/plan, tiếng Anh cho code; coverage; D-224, D-224.1 trong spec, chủ dự án kiêm
  tech lead duyệt 2026-12-06; benchmark không đổi [Inference].
- [x] XI. PASS: không SAML, websocket, AI.
- [x] XII. PASS: đã đọc `docs/component-specs.md` (Badge, Card, Q-49), `docs/layout-patterns.md` §5, §12
  và các đề mục của `qa/handoff-checklist.md`; [Unverified] chưa đọc lại `design-system/README.md` ở lần này. Trang dùng
  token, component và cặp màu có sẵn. Bố cục trang chưa có recipe: ghi thành recipe Q-58 với bảy câu hỏi trong
  [contracts/web.md](./contracts/web.md), không tự chọn; design owner duyệt 2026-12-06 theo phương án đề xuất của cả
  bảy câu; lượt web chép recipe vào `component-specs.md` trước khi code.

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. Q-58 duyệt 2026-12-06 (bảy câu theo đề xuất).

## Project Structure

### Documentation (this feature)

```text
specs/040-system-status/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R15)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: api.md, web.md, tests.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
apps/api/src/
├── status/status.ts (+ .test.ts, mới)                               # chín section, timeout, lọc lỗi (R2–R12)
├── controllers/backoffice-status.controller.ts (+ .test.ts, mới)    # GET /backoffice/status (R1)
├── services/server.service.ts (+ .test.ts)                          # ba phép thử ra mức module (R4)
├── services/backoffice-indexes.service.ts (+ .test.ts)              # pending() (R7)
├── flows.ts (+ .test.ts)                                            # loadedCount() (R10)
└── app.module.ts                                                    # đăng ký controller
apps/web/src/
├── modules/settings/routes/status/StatusRoute.vue (+ .test.ts, .browser.test.ts, mới)   # trang (R13, Q-58)
├── modules/settings/components/SettingsNavigation.vue (+ .test.ts)  # dòng menu theo probe của 032
├── modules/settings.ts (+ .test.ts)                                 # route settings-status
├── lang/overlay/en-US.ts, vi-VN.ts                                  # settings_status, status_* (contracts/web.md)
├── test-utils/fetch.ts                                              # KNOWN_REQUESTS + 1
└── docs/
    ├── content/guides/system-status.md, content/en/guides/system-status.md   # guide mới
    ├── content/images/, content/images/en/                          # một ảnh mỗi ngôn ngữ (docs:shots)
    ├── nav.ts                                                       # mục system-status ở hai ngôn ngữ
    └── api/supplement/backoffice.yaml, supplement/en.json, generated   # 1 operation mới (sync-docs-api.mjs)
apps/web-e2e/src/
├── settings-status.spec.ts (mới)                                    # ba cấu hình
├── settings-parity-ui.spec.ts                                       # bỏ dòng "System Status" khỏi phép so
├── helpers/allowed-paths.ts                                         # + GET /backoffice/status
└── docs-shots/                                                      # ảnh của trang guide
tests/parity/
├── accepted-differences.ts                                          # D-224, D-224.1 (doc)
└── src/
    ├── suite.ts                                                     # + src/server/status.test.ts
    ├── server/status.test.ts (mới)
    └── deploy/status.test.ts (mới)
design-system/docs/component-specs.md                                # recipe Q-58 (sau khi duyệt)
specs/016-settings-module/spec.md, specs/019-deployment-packaging/spec.md, specs/030-collection-indexes/spec.md   # "(040: ...)"
tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md                  # 040, D-224
```

**Structure Decision**: không project Nx, lib hay provider mới. Chín section ở một module thuần nhận context; controller
chỉ kiểm quyền. Không composable mới ở web: nhận biết dùng `useEnvironmentSync` có sẵn, trạng thái của trang nằm trong
`StatusRoute.vue`.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Điểm chủ dự án duyệt (cùng D-224, D-224.1; duyệt hết 2026-12-06)

Điểm 7 và 16 chốt 2026-12-06 sau `/speckit.checklist` (cách (a) cả hai). Chủ dự án duyệt các điểm còn lại cùng ngày theo
cột "Đề xuất của plan" ("Duyệt, chạy tasks"); tasks theo cột đó.

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 1 | Dùng lại phép thử của health (R4) | Đưa `testDatabase`, `testCache`, `testStorage` ra mức module của `server.service.ts` (file port; nội dung hàm không đổi, `/server/health` không đổi) để gọi riêng từng cái với giới hạn riêng | Gọi `health()` một lần cho cả ba section: không sửa file port, nhưng một storage treo làm Database và Cache cùng báo "quá thời gian" |
| 2 | Thông báo lỗi của section (R3) | Chỉ trả mã (`TIMEOUT`, `ERROR`, hoặc `code` của lỗi khi khớp mẫu); không trả `message` | Trả `message` đã xóa host bằng regex: không chứng minh được là đủ |
| 3 | Phiên bản database (R5) | Câu truy vấn theo vendor; chỉ Postgres, MySQL, SQLite được kiểm ở CI; vendor khác lỗi thì để trống | Chỉ hiện phiên bản cho ba vendor của CI |
| 4 | Số flow đang nạp (R10) | Thêm `loadedCount()` vào `FlowManager` (file port), chờ hàng đợi nạp lại của instance như hai hàm public có sẵn; lệch trong chốc lát sau khi sửa flow vẫn có thể hiện là cảnh báo | Bỏ qua lệch trong N giây đầu: thêm state và một con số phải chọn |
| 5 | Instance đang tắt (`SERVER_ONLINE === false`) | Không hiện ở 040 | Thêm vào section Ứng dụng với mức lỗi |
| 6 | Giới hạn danh sách (R7, R9) | Tối đa 20 index lỗi và 20 extension thiếu file trong câu trả lời, kèm tổng | Không giới hạn |
| 7 | Thông báo lỗi của index (R7; checklist security CHK010) | **Chốt 2026-12-06, cách (a)**: chỉ collection và tên index; trang chỉ chỗ xem lỗi ở Data Model; thông báo lỗi đã lưu không có trong câu trả lời (FR-010) | — |
| 8 | Spec điểm 10 | Không hiện hai phép thử rate limiter và phép thử email | Thêm section thứ mười |
| 9 | Spec điểm 12 | Chưa đăng nhập và phiên share 401, không phải admin 403, như `/backoffice/sync` | 403 cho mọi trường hợp |
| 10 | Spec điểm 13 | Giới hạn 5 giây mỗi section, hằng số trong code | Số khác; biến môi trường mới (trái Nguyên tắc VIII nếu không cần) |
| 11 | Recipe nháp Q-58 (contracts/web.md) | Bảy câu hỏi theo phương án đứng trước (câu 6, 7 thêm ở checklist ux: chữ "Trạng thái chung" trước nhãn tổng, chữ "Chậm hơn ngưỡng" cạnh thời gian): dòng menu sau Environment Sync, lưới hai cột từ `xl`, skeleton trong card, Badge Light có icon, icon `monitor_heart` | Như ghi ở từng câu hỏi |
| 12 | Bảng chuỗi (contracts/web.md) | 54 chuỗi en-US / vi-VN như bảng | Sửa từng chuỗi |
| 13 | Benchmark | Không chạy benchmark cho 040 | Chạy `benchmark-items` một lần sau lượt 1 |
| 14 | Hai lượt (R15) | Lượt 1 API, lượt 2 web sau khi Q-58 được duyệt | Một lượt |
| 15 | Bốn "giới hạn biết trước" còn lại ở Assumptions của spec (1, 2, 3, 6) | Chấp nhận | — |
| 16 | Log khi một section lỗi (R3; checklist security CHK012) | **Chốt 2026-12-06, cách (a)**: một dòng `warn` gồm tên section và mã đã lọc; không `message`, không `stack`, không đối tượng lỗi (FR-019a) | — |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-06)

- **Edge Cases** (R13): dòng "mở thẳng địa chỉ của trang ... [plan đọc và ghi]" thay bằng kết quả: trang not-found của
  Settings khi API là Directus (không gọi API), trang not-found của app khi không phải admin [Inference từ hiện trạng
  16, E2E xác nhận].
- **Hiện trạng 19** (R10): bỏ [Inference]: `unload` đặt lại map (`flows.ts:402`).
- **Kết luận của bảng hiện trạng** (R3): điểm [Unverified] về thông báo lỗi của driver thay bằng kết quả đo.
- **US2 kịch bản 4** (R1): chưa đăng nhập và phiên share nhận 401, không phải admin nhận 403.
- **Status**: thêm "plan 2026-12-06, chờ duyệt".

## Bổ sung D-224.2: gom mọi instance (plan 2026-12-06, chủ dự án duyệt điểm 17–29 theo đề xuất cùng ngày)

Spec: mục Clarifications "Bổ sung 2026-12-06" (FR-035..FR-043, SC-014..SC-018). Research R16–R22. Contracts: mục
"Bổ sung D-224.2" ở [api.md](./contracts/api.md), [web.md](./contracts/web.md), [tests.md](./contracts/tests.md); data
model và quickstart mục 8.

### Summary

Mỗi instance có Redis ghi một mục có hạn của mình lên Redis (một khóa `PX 30000` mỗi instance và một set các `<id>`,
ghi mỗi 10 giây, R16) và đăng ký hai kênh bus `backoffice-status:ask` / `:answer` (R17). Khi admin đọc trạng thái,
instance nhận request đọc danh sách, gửi câu hỏi, đọc chính nó như lượt 1 và gom câu trả lời trong tối đa 6 giây, xong
sớm khi mọi instance của danh sách đã trả lời. Câu trả lời giữ ba khóa của lượt 1 và thêm `instances`,
`peers_unreachable` (R18). Web lượt 4 thêm bảng instance × chín section và chọn instance để xem chín card (Q-58 bổ sung
câu 8–13, R20).

### Technical Context (phần đổi)

- **Primary Dependencies**: không dependency mới. Thêm dùng: `useBus()`, `useRedis()`, `redisConfigAvailable()`,
  `processId()` (`@backoffice/utils/node`), `getSchema()`, `nanoid` (đã dùng ở `status.ts`).
- **Storage**: không DDL, không migration, không bảng hay cột. Redis thêm một khóa có hạn mỗi instance và một set
  (`backoffice:status:<bus>:…`); bus thêm hai kênh. Không lock.
- **Performance**: mỗi instance hai lệnh Redis mỗi 10 giây (một pipeline). Một lần đọc: một `SMEMBERS`, một pipeline
  `GET` + `PTTL` theo số instance, hai tin bus mỗi instance, và chín section trên mỗi instance (N file thử storage, N
  khóa cache thử). Thời gian trả lời tối đa 6 giây cộng phần xử lý; khỏe thì bằng instance chậm nhất. Không benchmark
  [Inference: không scenario nào gọi route này; heartbeat là hai lệnh mỗi 10 giây].
- **Constraints**: không biến env mới: 10 giây, 30 giây, 6 giây là hằng số (VIII); tên khóa và kênh bắt đầu bằng
  `backoffice`, Directus không đăng ký kênh nào như vậy (II, IV); không sửa file port.
- **Scale/Scope**: API 2 module mới (`status/registry.ts`, `status/peers.ts`, kèm test) + sửa `status.ts`, controller,
  `app.ts` (kèm test); parity 1 file sửa + `accepted-differences.ts`; deploy 1 file sửa; docs supplement; web
  `StatusRoute.vue` (kèm hai test), overlay ×2, `overlay.test.ts`; E2E 1 spec sửa; guide vi/en và 2 ảnh;
  `component-specs.md` (Q-58 bổ sung); D-224.2.

### Constitution Check (bổ sung)

- [x] I. PASS: không sửa `directus/`, không sửa file port trong bổ sung này.
- [x] II. PASS: không DDL; khóa Redis và kênh bus mới có tên riêng của Backoffice, Directus không đọc, không ghi.
- [x] III. PASS với D-224.2 (route của D-224 có thêm `instances`; Directus vẫn 404).
- [x] IV. PASS: Directus trên cùng Redis không đăng ký kênh `backoffice-status:*`, không đọc khóa `backoffice:status:*`
  [Inference, R17]; parity và blackbox của Directus phải xanh nguyên văn (SC-018).
- [x] V. PASS: parity `server/status.test.ts` thêm ca; deploy ba replica thêm ca kill và dừng êm.
- [x] VI. PASS: logic ở module thuần (`status/*`), controller mỏng; không provider mới.
- [x] VII. PASS: danh sách instance ở Redis (state chung); timer heartbeat và map câu hỏi đang chờ là state tạm, dừng
  cùng shutdown task; không lock; route vẫn không vào cache dùng chung. Câu "trang nói rõ số liệu là của một instance"
  của lượt 1 thay bằng FR-035..FR-043.
- [x] VIII. PASS: không biến env mới.
- [x] IX. PASS: comment "DR"; khóa của câu trả lời và chuỗi mới không có chữ Directus. Tên khóa Redis có namespace của bus
  (mặc định `directus:bus`): giá trị cấu hình, không phải chuỗi giao diện.
- [x] X. PASS: tiếng Việt cho spec/plan; D-224.2 duyệt 2026-12-06 cùng plan; benchmark không đổi [Inference].
- [x] XI. PASS.
- [x] XII. PASS: Q-58 bổ sung (câu 8–13) duyệt 2026-12-06, phương án (a) cả sáu câu (điểm 26); ghép từ Table recipe,
  Badge recipe, Q-58 lượt 2; lượt 4 chép vào `component-specs.md` trước khi code.

### Source Code (bổ sung)

```text
apps/api/src/
├── status/registry.ts (+ .test.ts, mới)          # mục của danh sách instance (R16)
├── status/peers.ts (+ .test.ts, mới)             # hai kênh bus, trả lời, gom câu trả lời (R17)
├── status/status.ts (+ .test.ts)                 # accountability null, export worst (readClusterStatus ở peers.ts, R18)
├── controllers/backoffice-status.controller.ts (+ .test.ts)
└── app.ts (+ app.test.ts)                        # startSchedules() gọi startStatusPeers() (R19)
apps/web/src/
├── modules/settings/routes/status/StatusRoute.vue (+ .test.ts, .browser.test.ts)   # bảng instance (R20)
├── lang/overlay/en-US.ts, vi-VN.ts (+ overlay.test.ts)                              # 10 chuỗi mới, 1 chuỗi đổi
└── docs/content/guides/system-status.md, en/…, images, api/supplement               # guide, ảnh, supplement
apps/web-e2e/src/settings-status.spec.ts, docs-shots/system-status.shots.ts
tests/parity/accepted-differences.ts, src/server/status.test.ts, src/deploy/status.test.ts
design-system/docs/component-specs.md                                                 # Q-58 bổ sung
```

### Điểm chủ dự án duyệt (bổ sung D-224.2)

Chủ dự án duyệt cả mười ba điểm 2026-12-06 theo cột "Đề xuất của plan" ("Duyệt như đề xuất"); tasks T042–T062 theo
cột đó.

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 17 | Cách giữ danh sách (R16) | Một khóa `PX 30000` mỗi instance + một set các `<id>`; đọc bằng `SMEMBERS` + `GET`/`PTTL`; "thấy lần cuối" theo đồng hồ của Redis | Hash có mốc thời gian (so đồng hồ hai máy); `SCAN` theo tiền tố (quét Redis dùng chung) |
| 18 | Ba con số (R16, R17) | Ghi mục mỗi 10 giây, mục hết hạn sau 30 giây, chờ câu trả lời tối đa 6 giây; hằng số, không biến env | Số khác; biến env (trái VIII nếu không cần) |
| 19 | Phạm vi của danh sách (R16) | Theo `REDIS_BUS_NAMESPACE`: đúng các instance nhận được câu hỏi; cụm khác namespace không thấy nhau | Một danh sách chung cho cả Redis |
| 20 | Dạng câu trả lời (R18) | Giữ `status` (giờ là của cả cụm), `instance`, `sections` (instance điều phối), thêm `instances`, `peers_unreachable`; web lượt 2 vẫn đọc được | Dạng mới thay hẳn (web cũ trong lúc nâng cấp cuốn chiếu hỏng) |
| 21 | Context khi trả lời qua bus (R17) | `accountability: null` (quyền hệ thống) để đọc index và extension như admin thấy | Dựng một accountability admin giả |
| 22 | Xong sớm (R17) | Dừng chờ khi mọi `<id>` của danh sách đã trả lời | Luôn chờ đủ 6 giây (trang chậm 6 giây mỗi lần) |
| 23 | Instance lỗi trước khi đọc (R17) | Không trả lời; trang ghi "không trả lời" | Gửi một câu trả lời chỉ có section lỗi |
| 24 | Dừng êm (R19) | Xóa mục trong một shutdown task, sau task của bus; một lần đọc đúng lúc đó có thể thấy "không trả lời" | Đổi thứ tự task của bus (đụng `use-bus.ts`, file port) |
| 25 | Lỗi Redis khi ghi mục (R16) | Bỏ qua, không log mỗi 10 giây | Log `warn` một lần cho mỗi đợt lỗi |
| 26 | Q-58 bổ sung (contracts/web.md câu 8–13) | (a) ở cả sáu câu: bảng 11 cột cuộn ngang dưới `xl`, chọn mặc định instance nặng nhất, dòng theo tên, vẫn hiện bảng khi một instance, tên là nút `aria-pressed`, dòng không trả lời gộp chín ô | (b) ở từng câu |
| 27 | Chuỗi (contracts/web.md) | 10 chuỗi mới, `status_instance_note` đổi nội dung, tổng 65 | Sửa từng chuỗi |
| 28 | Lượt (R22) | Lượt 2 push trước; lượt 3 API; lượt 4 web sau khi duyệt điểm 26 | Gộp lượt 3 và 4 |
| 29 | Benchmark | Không chạy | `benchmark-items` một lần sau lượt 3 |
