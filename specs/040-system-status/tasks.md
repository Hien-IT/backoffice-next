---

description: "Danh sách task cho feature 040: trang trạng thái hệ thống trong Settings"
---

# Tasks: Trang trạng thái hệ thống trong Settings

**Input**: Tài liệu thiết kế trong `/specs/040-system-status/`
**Prerequisites**: `plan.md`, `spec.md` (D-224, D-224.1, recipe Q-58 bảy câu theo đề xuất và 16 điểm của plan duyệt
2026-12-06; điểm 7 và 16 theo cách (a)). Dùng thêm `research.md` (R1–R15), `data-model.md`, `contracts/` (`api.md`,
`web.md`, `tests.md`), `quickstart.md`, `checklists/` (`security.md`, `api-compat.md`, `ux.md`).

**Điều kiện bắt đầu**: spec, plan, tasks của 040 đã commit lên `main` (T001). Làm trên `main`, không branch; script
`.specify` cần `SPECIFY_FEATURE=040-system-status`. Checkout dùng chung với các phiên khác: `git add` theo đường dẫn,
không `git add -A`/`.`, không `stash`, `reset`, `checkout --`; không stage `apps/api/project.json`,
`apps/web/project.json` (thay đổi của phiên khác); chỉ push khi `main` không có run CI đang chạy (push hủy run cũ).
Không sửa file dưới `directus/`. Máy local: chạy test từng file, `--maxWorkers=1`; Node 22
(`PATH="$HOME/.nvm/versions/node/v22.23.1/bin:$PATH"`); không dừng container của phiên khác; với `-- <file>` thì
`parity-tests:parity` cần `TEST_DB=<vendor>`.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI).

- Endpoint mới: `GET /backoffice/status` (D-224, `doc`; Directus 404). Đối chiếu: `parity/server/status.test.ts`.
  Hành vi có sẵn bị chạm (code port): `/server/health` qua `server.service.ts` (R4) và bộ quản lý flow qua `flows.ts`
  (R10): `parity/server/health.test.ts`, `info.test.ts`, `ping.test.ts`, `oas.test.ts` và bộ `graphql` xanh nguyên văn,
  không sửa. Blackbox và parity khác không đổi; E2E ba cấu hình.
- Mỗi file mới có unit test; test viết trước và chạy đỏ rồi mới viết code.
- Mọi khác biệt mới so với Directus phát sinh khi làm: dừng, ghi vào spec, hỏi chủ dự án (Nguyên tắc X).

**Organization**: Task nhóm theo user story, xếp theo hai lượt commit (plan, điểm duyệt 14): **Lượt 1 (API)** = Phase 1,
2, 3 (US1), 4 (US2), 5 (US3), 6 (US4), 7 (US5 + đóng lượt); **Lượt 2 (Web)** = Phase 8 (US1 web), 9 (US3 web), 10
(E2E), 11 (Polish + đóng lượt). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, parity/E2E liên
quan xanh, commit, push khi `main` rảnh, CI xanh, `graphify update .`).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`.
- **[P]**: làm song song được (khác file, không phụ thuộc task chưa xong). **[US#]**: user story của task.
- Viết tắt đường dẫn: `api/` = `apps/api/src/`; `web/` = `apps/web/src/`; `set/` = `apps/web/src/modules/settings/`;
  `e2e/` = `apps/web-e2e/src/`; `parity/` = `tests/parity/src/`; `cl/` = `specs/040-system-status/`.
- "Phần" của spec là "section" của plan, contracts và code (cùng một khái niệm).
- Comment trong `apps/*` viết Directus là "DR"; chỗ sửa trong file port ghi `// Backoffice (spec 040, <R#>): ...`.
- Chuỗi giao diện, tên trường của câu trả lời và docs không có chữ Directus (FR-006a, SC-013).
- Số request của web: `#260` = `GET /backoffice/status` (sau `#259` của 038).
- Mọi số dòng và tên hàm lấy từ lần đọc code 2026-12-06 (`cl/research.md`); đọc lại trước khi sửa.

---

## Phase 1: Setup (lượt 1)

**Purpose**: bảo đảm tài liệu của 040 đã ở `main` trước khi viết code.

- [X] T001 Kiểm `git status --short` và `git diff CLAUDE.md` (chỉ dòng "System status page (planned ...)" của 040): còn
      `specs/040-system-status/`, `docs/speckit/040-system-status.md` hoặc dòng đó của `CLAUDE.md` chưa commit thì
      `git add` đúng ba đường dẫn đó và commit `docs(040): spec, plan and tasks for the system status page [skip ci]`
      với trailer Co-Authored-By; push khi `main` không có run CI đang chạy.

---

## Phase 2: Foundational (ba chỗ đọc mới ở code có sẵn)

**Purpose**: phép thử của health gọi riêng được, index đang chờ của mọi collection, số flow đang nạp. Mọi section dùng
chúng.

**⚠️ CRITICAL**: xong phase này mới làm các story.

### Tests (MANDATORY) ⚠️

- [X] T002 [P] Thêm vào `api/services/server.service.test.ts` một `describe` gọi thẳng ba hàm export `testDatabase`,
      `testCache`, `testStorage` (R4): `testDatabase(checkID)` trả các khóa `<DB_CLIENT>:responseTime`,
      `<DB_CLIENT>:connectionsAvailable`, `<DB_CLIENT>:connectionsUsed`; `testCache` trả `{}` khi `CACHE_ENABLED` khác
      `true`, trả `cache:responseTime` khi bật; `testStorage` trả một khóa `storage:<location>:responseTime` mỗi
      location, `status: 'error'` khi `disk.write` ném lỗi. Các test có sẵn của `health()` giữ nguyên. Chạy đỏ.
- [X] T003 [P] Thêm ca `pending()` vào `api/services/backoffice-indexes.service.test.ts` (R7): trả dòng `creating` và
      `failed` của mọi collection, không trả dòng `ready`; dòng `creating` quá `STALE_MS` mà không có index hợp lệ đọc
      là `failed` (qua `view` có sẵn); người không phải admin bị từ chối như `list`. Chạy đỏ.
- [X] T004 [P] Thêm ca `loadedCount()` vào `api/flows.test.ts` (R10): 0 trước `initialize`; bằng số flow `active` sau
      khi nạp; khi `reloadQueue` còn việc thì chờ `onIdle()` rồi mới đếm; sau `unload` là 0. Chạy đỏ.

### Implementation

- [X] T005 Sửa `api/services/server.service.ts` (file port, R4, điểm duyệt 1): đưa type `HealthCheck` và ba hàm
      `testDatabase`, `testCache`, `testStorage` ra mức module và `export`; mỗi hàm nhận `checkID` làm tham số và đọc
      `useEnv()` bên trong; nội dung còn lại không đổi một dòng; `health()` gọi lại đúng ba hàm theo thứ tự cũ trong
      `Promise.all`. Comment `// Backoffice (spec 040, R4): moved to module level so the status page can time each
      probe on its own; /server/health unchanged`. T002 và mọi test có sẵn của file xanh.
- [X] T006 [P] Thêm `pending()` public vào `api/services/backoffice-indexes.service.ts` (R7): kiểm quyền như `list`, đọc
      các dòng `status` `creating` hoặc `failed` của mọi collection, đưa qua `view`, trả `{ creating: Row[], failed:
      Row[] }`. Không chép luật `STALE_MS`. T003 xanh.
- [X] T007 [P] Thêm `loadedCount()` public, chỉ đọc, vào `FlowManager` trong `api/flows.ts` (file port, R10):
      `if (this.reloadQueue.pending > 0) await this.reloadQueue.onIdle();` rồi trả `Object.keys(this.flows).length`.
      Comment `// Backoffice (spec 040, R10): ...`. T004 và các test có sẵn của file xanh.

**Checkpoint**: ba hàm đọc có sẵn; `/server/health` và việc chạy flow không đổi.

---

## Phase 3: User Story 1 - Admin nhìn một trang là biết hệ thống có ổn không, phần API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: `GET /backoffice/status` trả nhãn tổng, tên instance và chín section theo `cl/data-model.md`, mức theo
FR-015..FR-017.

**Independent Test**: `curl` với token admin trả 200 có đủ chín section và `status` tổng; parity
`server/status.test.ts` ca "admin" xanh.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T008 [P] [US1] Viết `api/status/status.test.ts` (nguồn được giả: knex mock, ba phép thử health, `checkMigrations`,
      `pending()`, `ExtensionsService.readAll`, `FlowManager.loadedCount`, `useRedis`; `cl/contracts/tests.md` "Unit
      API"): hệ thống khỏe → đủ chín section theo thứ tự FR-002, mỗi section có `status`, tổng `ok`, `instance` là
      `os.hostname()`; bảng ca mức độ SC-006 bằng `test.each` (đủ các dòng của `cl/contracts/tests.md`); mức tổng
      (error thắng warn, warn thắng ok); giới hạn danh sách (25 index lỗi → `items` 20, `failed` 25; tương tự
      `extensions.missing`, `missing_total`); `indexes.items[]` chỉ có `collection`, `name` (FR-010); phiên bản database
      theo vendor (`SHOW server_version`, `SELECT VERSION()`, `SELECT sqlite_version()`, mssql, vendor khác → `null`;
      câu lỗi → `version: null`, section không lỗi; chuỗi cắt 100 ký tự); `migrations` chỉ từ `boRequired`,
      `boCompleted`, `boMissing`, `boExtra` (FR-009); Redis không cấu hình → không gọi `useRedis`; `info` lỗi hoặc
      thiếu dòng `used_memory` → `memory_bytes: null`, mức không đổi; `flows.by_trigger` đếm theo `trigger`. Chạy đỏ.
- [X] T009 [P] [US1] Viết `api/controllers/backoffice-status.controller.test.ts` theo khuôn
      `backoffice-sync.controller.test.ts`: admin → 200 `{ data }` từ `readStatus` (giả); `res.locals.cache === false`
      và header `Cache-Control: no-cache`. Chạy đỏ.
- [X] T010 [US1] Viết `parity/server/status.test.ts` (`cl/contracts/tests.md` "Parity"), phần US1: Directus
      `GET /backoffice/status` với token admin → 404; Backoffice admin → 200, đủ chín section, `status` thuộc ba mức,
      `instance` không rỗng, `database.vendor` đúng vendor của lần chạy, `database.version` không rỗng,
      `migrations.applied === total` với `missing`, `unknown` rỗng; index lỗi (index unique trên dữ liệu trùng bằng
      `POST /backoffice/collections/:collection/indexes`, chờ `failed`) → `indexes.failed >= 1`, có đúng tên, không có
      khóa `error`, mức warn, xóa → ok; flow `manual` active → `flows.active` và `by_trigger.manual` tăng một, `loaded`
      bằng `active` sau khi chờ nạp lại; extension thiếu file (chèn một dòng `directus_extensions` có `folder` không
      tồn tại bằng `hostDb()`, khuôn `parity/extensions/list.test.ts:9`–`:23`, xóa ở `afterAll`) →
      `extensions.missing` có tên đó, mức warn; nếu cặp chính không liệt kê dòng đó thì chuyển ca sang profile
      `extensions` và ghi vào `cl/research.md`. Thêm `'status'` vào danh sách `src/server/*` của `REDUCED_FILES` trong
      `parity/suite.ts` (chạy cả MySQL và SQLite). Chạy đỏ.

### Implementation for User Story 1

- [X] T011 [US1] Viết `api/status/status.ts` (R2, R4–R11): `readStatus(context)` với context `{ knex, schema,
      accountability, extensionsService, indexesService }`; chín hàm section (`app`, `database`, `migrations`,
      `indexes`, `cache`, `redis`, `storage`, `extensions`, `flows`) gom bằng `Promise.allSettled`; ánh xạ kết quả
      health theo R4 (khóa theo `env['DB_CLIENT']`, ngưỡng và mức `warn` giữ của health; `CACHE_ENABLED` khác `true` →
      `enabled: false`, ok); bảng câu truy vấn phiên bản (R5); `checkMigrations` (R6); `pending()` (R7, chỉ lấy
      `collection`, `name`, tối đa 20); Redis `redisConfigAvailable`, `ping`, `info('memory')` (R8); extensions từ
      `readAll()` (R9: dòng gốc, `missing` là dòng có `schema === null`, tối đa 20); flows bằng một câu đếm
      `directus_flows` `status = 'active'` theo `trigger` và `getFlowManager().loadedCount()` (R10); `instance`,
      `version`, `node`, `uptime` (R11); mức tổng là mức nặng nhất. Section bị từ chối hoặc lỗi trả
      `{ status: 'error', error: 'ERROR' }` (bộ lọc mã ở T017). T008 xanh trừ các ca của US2, US3.
- [X] T012 [US1] Viết `api/controllers/backoffice-status.controller.ts` (R1): `@Controller('backoffice/status')`,
      `@Get()`; kiểm quyền theo `private service(req, res)` của `backoffice-sync.controller.ts:53`–`:60`
      (`InvalidCredentialsError` khi không có user, `ForbiddenError` khi không admin) trước khi gọi `readStatus`;
      `res.locals['cache'] = false`; trả qua `respond`. Đăng ký trong `controllers` của `api/app.module.ts` cạnh
      `BackofficeSyncController`. T009 xanh.
- [X] T013 [US1] Chạy `TEST_DB=postgres pnpm nx run parity-tests:parity -- server/status`: các ca US1 của T010 xanh.
      (Máy không có Docker: chạy ở CI, job parity postgres full của 47634356817 và 47650461549 xanh.)

**Checkpoint**: admin đọc được trạng thái qua API.

---

## Phase 4: User Story 2 - Trang không làm lộ bí mật và chỉ admin xem được, phần API (Priority: P1, lượt 1)

**Goal**: không giá trị bí mật nào trong câu trả lời và log; chỉ `admin_access`; không cache dùng chung (FR-018..FR-023).

**Independent Test**: unit quét bí mật và log xanh; parity ca quyền và bí mật xanh.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T014 [P] [US2] Thêm vào `api/status/status.test.ts`: lọc mã (R3): lỗi có `code` khớp `^[A-Za-z0-9_]{1,40}$` →
      `error` là mã đó; không có `code` hoặc không khớp → `ERROR`; `message` có host và user không xuất hiện ở đâu trong
      kết quả; `output` của phép thử health chỉ cho `code`. Quét bí mật (SC-003): env giả `SECRET`, `DB_PASSWORD`,
      `DB_HOST`, `DB_USER`, `DB_DATABASE`, `REDIS`, `REDIS_PASSWORD`, `STORAGE_S3_KEY`, `STORAGE_S3_SECRET`,
      `STORAGE_S3_BUCKET`, `STORAGE_S3_ENDPOINT`, `ADMIN_PASSWORD` và ba biến chứa đường dẫn tuyệt đối
      `STORAGE_LOCAL_ROOT`, `EXTENSIONS_PATH`, `DB_FILENAME` có giá trị dễ nhận; `JSON.stringify` của kết quả ở
      trạng thái khỏe và ở trạng thái mọi section lỗi không chứa giá trị nào. FR-006a: duyệt đệ quy mọi khóa, không
      khóa nào khớp `/directus/i`, không `releaseId`, `serviceId`. Log (FR-019a, logger giả): section lỗi có `message`
      chứa host → đúng một `warn` cho section đó, một chuỗi duy nhất gồm tên section và mã; không đối số là đối tượng
      lỗi, không chứa host, user, `stack`; section `warn`, `ok` không gọi logger. Index lỗi có `error` chứa host giả →
      không xuất hiện trong kết quả. Mật khẩu giả dựng từ các phần ghép (gitleaks). Chạy đỏ.
- [X] T015 [P] [US2] Thêm vào `api/controllers/backoffice-status.controller.test.ts`: không user (kể cả accountability
      của phiên share và public policy có `admin_access`) → 401 `INVALID_CREDENTIALS`; user không admin → 403
      `FORBIDDEN`; hai trường hợp đều không gọi `readStatus` (không phép thử nào chạy); static token và API token có tên
      của admin → 200 (accountability giả có `admin: true`). Chạy đỏ.
- [X] T016 [US2] Thêm vào `parity/server/status.test.ts`: user không admin → 403; không token → 401; token của phiên share
      → 401 (cách tạo share của `parity/system` 010); body không chứa giá trị nào của các biến bí mật trong env file của
      vendor đang chạy (gồm `STORAGE_LOCAL_ROOT`, `EXTENSIONS_PATH`, `DB_FILENAME` khi có), cũng không host, cổng, user,
      tên database của DB, Redis, storage. Không cache dùng chung (FR-022): gọi, tạo một flow `manual` active, gọi lại →
      `flows.active` tăng một (env parity bật `CACHE_ENABLED=true`, nên câu trả lời lấy từ cache sẽ không đổi), mọi câu
      trả lời có header `Cache-Control: no-cache`, xóa flow sau đó. Không ghi DB (FR-023, Nguyên tắc V): `snapshot` của
      `parity/db-snapshot.ts` trên `hostDb()` trước và sau hai lần gọi bằng JWT admin (không tạo phiên) → bằng nhau, như
      `parity/db-unchanged.test.ts`. Admin gọi bằng static token (user admin có `token`, khuôn `appUser` của
      `parity/auth/api-tokens.test.ts:54`) → 200; bằng API token có tên (037) → 200. Chạy đỏ.

### Implementation for User Story 2

- [X] T017 [US2] Sửa `api/status/status.ts`: hàm `errorCode(err)` theo R3 dùng cho mọi section và mọi phép thử (cả
      `output` của health); không chép `message`, `stack`; mỗi section `status: 'error'` ghi
      `useLogger().warn(\`[status] ${name} in ERROR state: ${code}\`)` (FR-019a), không truyền đối tượng lỗi. T014,
      T015, T016 xanh.

**Checkpoint**: câu trả lời và log sạch; chỉ admin gọi được.

---

## Phase 5: User Story 3 - Một phần hỏng không làm mất cả trang, phần API (Priority: P2, lượt 1)

**Goal**: mỗi section một giới hạn 5 giây riêng; một section treo không chặn các section khác (FR-024, FR-025, SC-005).

**Independent Test**: unit timer giả xanh.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T018 [US3] Thêm vào `api/status/status.test.ts` (`vi.useFakeTimers()`): một section treo → section đó
      `{ status: 'error', error: 'TIMEOUT' }`, tám section kia có dữ liệu, lần gọi xong khi timer tới 5000 ms (không
      cộng dồn); một section ném lỗi đồng bộ → chỉ section đó lỗi; storage một location lỗi, location kia vẫn có số;
      phép thử chậm quá ngưỡng của health → warn kèm `ms`. Chạy đỏ.

### Implementation for User Story 3

- [X] T019 [US3] Sửa `api/status/status.ts` (R12): hằng `SECTION_TIMEOUT_MS = 5000`; mỗi section chạy trong
      `Promise.race` với một timer (xóa timer khi section xong); hết giờ → `TIMEOUT` và một dòng log theo T017. Comment
      `// shortcut: the work under a timed-out section is not cancelled (Knex, ioredis, storage have no common abort);
      it ends on the driver's own timeout.` T018 xanh.

**Checkpoint**: trạng thái có kết quả trong 5 giây cộng phần xử lý dù một dịch vụ treo.

---

## Phase 6: User Story 4 - Nhiều replica: biết instance nào đã trả lời (Priority: P2, lượt 1)

**Goal**: mỗi câu trả lời mang tên của đúng replica đã trả lời (FR-026, FR-032, SC-007).

**Independent Test**: `deploy/status.test.ts` xanh trên ba replica.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T020 [US4] Viết `parity/deploy/status.test.ts` theo khuôn `parity/deploy/lockout.test.ts`: với mỗi
      `replicaUrl(i)` (`i` từ 1 tới `REPLICAS`) gọi `GET /backoffice/status` bằng `adminToken` → 200, `instance` bằng
      `docker inspect --format '{{.Config.Hostname}}'` của container replica đó (`containerName`), các `instance` khác
      nhau; qua `boLbUrl`, N lần gọi (N = 3 × `REPLICAS`) chỉ trả tên trong tập đó; `migrations.unknown` rỗng ở mọi
      replica. Chạy ở chế độ cạnh Directus và `DEPLOY_MODE=standalone` như các file deploy khác. (Implementation đã có ở
      T011: `instance = os.hostname()`.)

**Checkpoint**: tên instance đúng trên nhiều replica.

---

## Phase 7: User Story 5 - Chạy song song với Directus 11.17.4 (Priority: P2) + đóng lượt 1

**Goal**: Directus 404; `/server/health`, `/server/info`, `/server/ping`, OAS, GraphQL không đổi; D-224 trong bảng khác
biệt; docs API có route mới.

**Independent Test**: parity `server/*` và `accepted-differences.test.ts` xanh; `sync-docs-api.test.ts` xanh.

### Tests for User Story 5 (MANDATORY) ⚠️

- [X] T021 [P] [US5] Thêm D-224 và D-224.1 (loại `doc`, `feature: '040'`) vào `tests/parity/accepted-differences.ts`
      theo khuôn khối D-222 (`:865`); `pnpm --dir tests/parity exec vitest run src/accepted-differences.test.ts` xanh
      (bảng của `cl/spec.md` đọc được, mã khớp).
- [X] T022 [P] [US5] Thêm operation `GET /backoffice/status` vào `web/docs/api/supplement/backoffice.yaml` (mô tả, chỉ
      admin, 401/403, dạng `SystemStatus` của `cl/data-model.md`, không chữ Directus) và bản tiếng Anh vào
      `web/docs/api/supplement/en.json`; chạy `node apps/web/scripts/sync-docs-api.mjs` và
      `node apps/web/scripts/sync-docs-api.mjs --missing` (không còn mục thiếu); sửa số operation trong
      `apps/web/scripts/sync-docs-api.test.ts` nếu test có đếm. Cùng commit với route (bài học 036).

### Implementation for User Story 5

- [X] T023 [US5] Chạy không sửa: `TEST_DB=postgres pnpm nx run parity-tests:parity -- server/health server/info
      server/ping server/oas` và `-- graphql` (introspection, SDL không đổi: không field mới); đỏ thì sửa code của 040,
      không sửa test.
      (Chạy ở CI như T013, cùng các job parity mysql, sqlite3 reduced: xanh.)

### Đóng lượt 1

- [X] T024 Đóng lượt 1: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test`;
      `pnpm nx run web:test:unit -- sync-docs-api`; `TEST_DB=postgres pnpm nx run parity-tests:parity -- server/status
      server/health server/info server/ping server/oas`; bộ `reduced` trên MySQL và SQLite (`database.version` đọc được
      trên cả hai); MariaDB, MSSQL, Oracle, CockroachDB, Redshift không đo ở 040 (`nightly.yml` chạy tay; R5 ghi
      [Unverified]); deploy `status.test.ts` ở hai chế độ; `pnpm nx run api:build`. Ghi vào `cl/research.md` (mục "Kết
      quả đo ở lượt 1") kết quả của các điểm [Inference]/[Unverified]: phiên share nhận 401 (R1), câu phiên bản trên
      MySQL và SQLite (R5), ioredis khi Redis không tới được (R8), cặp chính liệt kê dòng extension thiếu thư mục (T010),
      hostname của container ở compose (R11). Cập nhật `cl/spec.md` Status ("lượt 1 ... commit ...") và
      `docs/speckit/040-system-status.md` (đoạn "Trạng thái"). `git add` theo đường dẫn (không hai file `project.json`);
      commit `feat(api): system status route for admins (spec 040, lượt 1)` với trailer Co-Authored-By; push khi `main`
      rảnh và CI của commit trước xanh; theo dõi CI (`quality`, `parity` Postgres/MySQL/SQLite, `bootstrap`, `deploy`,
      `e2e-web`) xanh, sửa đỏ. Không chạy benchmark (điểm duyệt 13). `graphify update .`.
      (Đóng 2026-12-06: lint, typecheck, test ở máy; parity ở CI 47634356817 xanh; Parity matrix 47635197749 xanh.)

**Checkpoint lượt 1**: API đầy đủ trên `main`, CI xanh; app web chưa có trang.

---

## Phase 8: User Story 1 - Trang Settings > System Status, phần web (Priority: P1, lượt 2)

**Goal**: dòng menu và trang chỉ đọc theo recipe Q-58 (duyệt 2026-12-06): nhãn tổng, chín card, Refresh, tên instance.

**Independent Test**: unit và browser `StatusRoute` xanh; tay: `cl/quickstart.md` mục 3.

**Điều kiện**: CI của lượt 1 xanh. Đọc trước `design-system/README.md`, `design-system/docs/component-specs.md` (Badge,
Card, Q-49), `design-system/docs/layout-patterns.md` §5, §8, §12, `design-system/qa/handoff-checklist.md`.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T025 [P] [US1] Thêm ca vào `set/components/SettingsNavigation.test.ts`: dòng `settings_status` (icon
      `monitor_heart`, tới `/settings/status`) ngay sau Environment Sync khi `useEnvironmentSync().available` là
      `true`; không có khi `false` (API Directus hoặc không admin). Thêm ca route `settings-status` (`path: 'status'`)
      vào `web/modules/settings.test.ts`. Chạy đỏ.
- [X] T026 [P] [US1] Viết `set/routes/status/StatusRoute.test.ts` (`cl/contracts/tests.md` "Unit web"): chờ `ready` rồi
      đúng một `GET /backoffice/status`; có dữ liệu → chữ `status_overall` và nhãn tổng, chín card đúng thứ tự FR-002,
      mỗi card có tiêu đề `h2` và nhãn bằng chữ (`status_ok`/`status_warn`/`status_error`), hàng phép thử có chữ của
      mức và thời gian, warn thêm `status_slow`; `status_instance_note` có `instance`; `status_read_at` có thời điểm;
      `memory_bytes` qua `format-filesize` kèm ghi chú `status_redis_memory_note`, `null` thì không có dòng; danh sách dài có `status_more`; index lỗi có
      `status_indexes_see_data_model`, không chuỗi lỗi nào; không chữ "Directus" trong DOM; bấm Refresh → một request
      mới; timer giả chạy 5 phút không có request nào (SC-011); `available` sai → `ContentNotFound`, không request
      `/backoffice/status`. Thêm request `#260` vào `KNOWN_REQUESTS` của `web/test-utils/fetch.ts`. Chạy đỏ.
- [X] T027 [P] [US1] Viết `set/routes/status/StatusRoute.browser.test.ts` (khuôn `set/routes/sync/SyncRoute.browser.test.ts`):
      dữ liệu có đủ ba mức; axe không có vi phạm serious trở lên ở sáng và tối; nhãn đọc được bằng tên truy cập (icon
      `aria-hidden`); Tab tới nút Refresh; Enter → sau khi tải xong tiêu điểm ở nút Refresh; vùng `role="status"` có
      trong DOM trước, trong và sau lúc tải; tên index và tên extension có ký tự HTML vẽ như chữ; ở 768 px lưới một cột.
      Chạy đỏ.

### Implementation for User Story 1

- [X] T028 [P] [US1] Chép recipe Q-58 vào `design-system/docs/component-specs.md` (mục mới "System status page (Q-58;
      spec 040, D-224.1, no Directus counterpart)", sau Q-57) theo `cl/contracts/web.md` và bảy câu trả lời đã duyệt.
- [X] T029 [P] [US1] Thêm 54 chuỗi của bảng ở `cl/contracts/web.md` vào `web/lang/overlay/en-US.ts` và
      `web/lang/overlay/vi-VN.ts`; tên trigger của flow và `refresh`, `retry`, `loading` dùng chuỗi có sẵn;
      `web/lang/keys.test.ts`, `overlay.test.ts` xanh; thêm kiểm không chuỗi `status_*` nào chứa "Directus" (SC-013).
- [X] T030 [US1] Sửa `set/components/SettingsNavigation.vue` (dòng sau Environment Sync, cùng điều kiện `syncAvailable`)
      và `web/modules/settings.ts` (route `settings-status` cạnh `settings-sync`, component lazy
      `set/routes/status/StatusRoute.vue`). T025 xanh.
- [X] T031 [US1] Viết `set/routes/status/StatusRoute.vue` theo recipe Q-58 và `cl/contracts/web.md` "Hành vi của trang":
      `useEnvironmentSync()`, `ContentNotFound module="settings"` khi `available` sai (khuôn
      `set/routes/sync/SyncRoute.vue:32`–`:34`, `:94`); `apiFetch('GET /backoffice/status')` khi mount và khi bấm
      Refresh, bỏ dữ liệu cũ khi bắt đầu tải; page header với `BoButton variant="secondary" icon="refresh"` có `loading`,
      `disabled`; vùng `role="status"` luôn có; lưới `grid gap-4 md:gap-6 xl:grid-cols-2`; card theo Card recipe, nhãn
      theo Badge Light có icon; số định dạng theo ngôn ngữ; mọi tên vẽ bằng nội suy chữ có `break-words`; tiêu điểm
      quay về nút Refresh sau khi tải. Không timer, không `use-auto-refresh`, không composable mới. Comment
      `// Backoffice (spec 040, D-224.1): ...`. T026, T027 xanh.

**Checkpoint**: admin mở trang và đọc được chín phần.

---

## Phase 9: User Story 3 - Một phần hỏng không làm mất cả trang, phần web (Priority: P2, lượt 2)

**Goal**: đang tải, lỗi tải kèm thử lại, lỗi tại chỗ của từng card (FR-005, US3 kịch bản 1–6).

**Independent Test**: unit `StatusRoute` ca lỗi xanh; tay: `cl/quickstart.md` mục 4.

### Tests for User Story 3 (MANDATORY) ⚠️

- [X] T032 [US3] Thêm vào `set/routes/status/StatusRoute.test.ts`: đang tải → chín card với tiêu đề thật và skeleton,
      lưới `aria-busy="true"`, nút Refresh `disabled`; section `error: 'TIMEOUT'` → chữ `status_error_timeout` tại card
      đó, mã khác → `status_error_code` với `{code}`, các card khác vẫn có số và trường vắng không vẽ dòng; lần gọi thất
      bại (mạng, 500, 404 của replica bản trước 040, 401, 403) → `BoNotice type="danger"` với `status_load_failed` và
      nút `retry`, không còn dữ liệu của lần trước; bấm `retry` → một request mới. Chạy đỏ.

### Implementation for User Story 3

- [X] T033 [US3] Sửa `set/routes/status/StatusRoute.vue`: skeleton theo `cl/contracts/web.md` "Đang tải"; notice lỗi tải
      (`translateAPIError`) và nút thử lại; dòng lỗi của card `text-sm text-error-700 dark:text-error-400`. T032 xanh.

**Checkpoint**: trang dùng được khi một phần hỏng hoặc lần gọi thất bại.

---

## Phase 10: E2E (lượt 2)

**Purpose**: FR-033, SC-004, SC-009, SC-010, SC-011 ở ba cấu hình.

- [X] T034 [P] Thêm request `#260` (`GET /backoffice/status`) vào `e2e/helpers/allowed-paths.ts`; thêm `'System Status'`
      vào bộ lọc dòng menu chỉ có ở Backoffice của `e2e/settings-parity-ui.spec.ts` (`:284`, cạnh Environment Sync và
      Password Policies) và cập nhật comment ở đó.
- [X] T035 [US1] Viết `e2e/settings-status.spec.ts` (`cl/contracts/tests.md` "E2E"; khuôn `e2e/settings-sync.spec.ts`):
      `proxy-api`: Settings có dòng "System Status"; mở các trang Settings khác không có request `/backoffice/status`;
      mở trang → nhãn tổng và chín card, mỗi card có nhãn bằng chữ; bấm Refresh → đúng một request mới và thời điểm đọc
      đổi; axe sạch ở sáng và tối (cách gọi axe của `e2e/users-sessions.spec.ts`). SC-001 (chỉ `proxy-api`, project
      `chromium-1280`): từ `page.goto('/admin/settings/status')` tới lúc chín nhãn trạng thái hiện, đo bằng
      `performance.now()` của trình duyệt, dưới 3000 ms; ghi số đo vào `cl/spec.md` khi đóng lượt. Đỏ do runner chậm
      thì dừng và hỏi chủ dự án trước khi nới mốc. `cors`: mở trang, đủ chín card.
      Locator theo role + tên.
- [X] T036 [US2] Thêm vào `e2e/settings-status.spec.ts`: user không admin (tạo trong test, dọn sau) mở thẳng
      `/admin/settings/status` → trang not-found của app, không request `/backoffice/status`, không dòng menu.
- [X] T037 [US5] Thêm vào `e2e/settings-status.spec.ts`: `proxy-directus`: không dòng menu; mở thẳng
      `/admin/settings/status` → trang not-found của Settings; không request `/backoffice/status`. Chạy
      `E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- --project chromium-1280 settings-status settings-parity-ui` và
      hai cấu hình còn lại cho `settings-status`.

---

## Phase 11: Polish + đóng lượt 2

- [X] T038 [P] Viết trang hướng dẫn `web/docs/content/guides/system-status.md` và
      `web/docs/content/en/guides/system-status.md` (FR-034, khuôn `environment-sync.md`): từng phần nghĩa là gì; mỗi
      mức nghĩa là gì và nên làm gì; số liệu là của một instance; trang không hiện bí mật; "phép thử ghi" ghi một file
      thử vào từng storage location và một khóa cache; lỗi của index xem ở Data Model; muốn xem lỗi đầy đủ của database,
      cache, storage thì gọi `/server/health` hoặc đọc log. Thêm mục `system-status` ở hai ngôn ngữ vào `web/docs/nav.ts`
      cạnh `environment-sync`. Không chữ Directus (`check-brand`).
- [X] T039 [P] Viết `e2e/docs-shots/system-status.shots.ts` (khuôn `environment-sync.shots.ts`), chạy
      `pnpm --filter @backoffice/web-e2e docs:shots` và với `DOCS_LANG=en` để có một ảnh mỗi ngôn ngữ trong
      `web/docs/content/images/` và `images/en/`; dẫn ảnh trong hai trang guide; `web/docs/content.test.ts` xanh. Sau khi
      chạy, kiểm ngôn ngữ của admin trở lại en-US (bài học 033).
- [X] T040 [P] Thêm ghi chú "(040: ...)" vào `specs/016-settings-module/spec.md` (dòng menu System Status),
      `specs/019-deployment-packaging/spec.md` (trạng thái của từng replica ở Settings), `specs/030-collection-indexes/spec.md`
      (index lỗi hiện ở System Status, lỗi xem ở Data Model); thêm `server/status.test.ts` và `deploy/status.test.ts` vào
      `tests/parity/README.md`; cập nhật dòng 040 của bảng (`SPECKIT-GUIDE.md:282` trở xuống) và đoạn trạng thái
      (`:306`) của `SPECKIT-GUIDE.md` (040 xong, D-224, D-224.1, recipe Q-58).
- [X] T041 Đóng lượt 2: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e` và `eslint apps/web-e2e`
      (`web-e2e` không có target lint/typecheck); `pnpm nx run web:test:unit`; `pnpm --dir apps/web exec vitest run
      --project browser --coverage.enabled=false StatusRoute SettingsNavigation`; `pnpm nx run web:build`; E2E của
      T035–T037 xanh ở ba cấu hình. Làm tay `cl/quickstart.md` mục 3–4 bằng chuột và bằng bàn phím, ghi thời gian vào
      `cl/spec.md` (SC-001: dưới 10 giây tới lúc đọc được nhãn tổng; không có test tự động cho mốc này). Đổi dòng 040 của
      `CLAUDE.md` từ "planned" sang "done" (Active Technologies, Recent Changes); cập nhật `cl/spec.md` Status,
      `docs/speckit/040-system-status.md`, đánh dấu task trong `cl/tasks.md`. `git add` theo đường dẫn; commit
      `feat(web): system status page in Settings (spec 040, lượt 2)` với trailer Co-Authored-By; push khi `main` rảnh và
      CI của commit trước xanh; theo dõi CI xanh, sửa đỏ. `graphify update .`.
      (Đóng 2026-12-06: E2E ba cấu hình xanh ở CI 47639662303 (chỉ `quality` đỏ vì một comment, sửa ở 26261335) và
      47650461549. SC-001: ca E2E đòi dưới 3 giây ở proxy-api chromium-1280 và xanh; số mili giây không in ra log nên không
      ghi được số. Chủ dự án xem trang ở máy và duyệt cùng ngày.)

**Checkpoint lượt 2**: feature đủ trên `main`, CI xanh.

---

## Bổ sung D-224.2: gom mọi instance (lượt 3 API, lượt 4 web)

**Input**: spec mục Clarifications "Bổ sung 2026-12-06" (FR-035..FR-043, kịch bản nghiệm thu 1–7, SC-014..SC-018),
plan mục "Bổ sung D-224.2" (điểm 17–29), research R16–R22, các mục "Bổ sung D-224.2" của `cl/contracts/*`,
`cl/data-model.md`, `cl/quickstart.md` mục 8. **[US6]** trong các task dưới đây là phần bổ sung (spec không có tiêu đề
User Story 6; kịch bản nghiệm thu nằm trong mục bổ sung).

**Điều kiện bắt đầu**: T041 xong (lượt 2 trên `main`, CI xanh). Chủ dự án duyệt plan điểm 17–29 và D-224.2 2026-12-06
("Duyệt như đề xuất"), gồm điểm 26: Q-58 bổ sung câu 8–13 phương án (a); lượt 4 dựng theo phương án đó.

## Phase 12: Gom mọi instance, phần API (lượt 3)

**Goal**: `GET /backoffice/status` trả `instances` của mọi instance Backoffice cùng namespace bus, mỗi instance chín
section hoặc "không trả lời", trong tối đa 6 giây.

**Independent Test**: deploy ba replica (`cl/quickstart.md` mục 8): mọi câu trả lời qua load balancer có đủ ba tên đã
trả lời; kill một replica → `answered: false`, rồi mất sau tối đa 40 giây.

### Tests (MANDATORY) ⚠️

- [X] T042 [P] [US6] Viết `api/status/registry.test.ts` (`cl/contracts/tests.md` "Bổ sung D-224.2"; Redis giả có
      `pipeline`, `smembers`, `srem`, `del`): ghi `SET … PX 30000` + `SADD` trong một pipeline; đọc trả mục còn hạn với
      `last_seen_ms = 30000 − PTTL`; `<id>` hết hạn bị `SREM`; dừng gọi `DEL` + `SREM`; tên khóa có namespace của bus
      (mặc định `directus:bus` và một `REDIS_BUS_NAMESPACE` riêng); lỗi Redis khi ghi không ném ra ngoài.
- [X] T043 [P] [US6] Viết `api/status/peers.test.ts` (hai instance trong một tiến trình trên `createBus({ type: 'local'
      })` của `@backoffice/memory`, danh sách giả, `vi.useFakeTimers()`): mọi instance trả lời → xong sớm, không chờ 6
      giây; một instance im lặng → `answered: false` kèm `last_seen_ms` sau 6 giây; câu trả lời muộn bị bỏ; câu hỏi sai
      dạng và câu hỏi của chính mình không được trả lời; một `id` được trả lời một lần; `getSchema` lỗi → không trả lời;
      danh sách hoặc `publish` lỗi → `peers_unreachable: true` và chỉ instance điều phối; không Redis → không đăng ký
      kênh, không timer; quét bí mật trên tin của kênh trả lời bằng bộ giá trị của test bí mật lượt 1 (`status.test.ts`).
- [X] T044 [US6] Thêm vào `api/status/status.test.ts`: `readClusterStatus` xếp theo `name` rồi `id`, đúng một
      `coordinator`, hợp của mục còn hạn và instance đã trả lời, `status` là mức nặng nhất (một `answered: false` →
      `error`, `peers_unreachable` → `error`), `instance` và `sections` là của instance điều phối; `readStatus` chạy với
      `accountability: null`. (Làm 2026-12-06 trong `peers.test.ts`: `readClusterStatus` ở `peers.ts`, xem T048.)
- [X] T045 [US6] Sửa `api/controllers/backoffice-status.controller.test.ts`: controller gọi `readClusterStatus`; người
      bị từ chối (401, 403) không làm phát câu hỏi nào (mock `peers`). Sửa `api/app.test.ts`: `startSchedules()` gọi
      `startStatusPeers()` (mock module `status/peers`).

### Implementation

- [X] T046 [US6] Viết `api/status/registry.ts` (R16): hằng `HEARTBEAT_MS = 10_000`, `ENTRY_TTL_MS = 30_000`; khóa
      `backoffice:status:<bus>:instance:<id>` và set `backoffice:status:<bus>:instances` với `<bus>` =
      `env.REDIS_BUS_NAMESPACE ?? 'directus:bus'` (cùng giá trị `use-bus.ts:27` dùng), `<id>` = `processId()`; hàm
      `writeEntry()`, `listEntries()` (`SMEMBERS`, pipeline `GET` + `PTTL`, `SREM` mục hết hạn), `removeEntry()`; dùng
      `useRedis()`. T042 xanh.
- [X] T047 [US6] Viết `api/status/peers.ts` (R17, R19): hằng `PEER_WAIT_MS = 6_000`; kênh `backoffice-status:ask`,
      `backoffice-status:answer` trên `useBus()`; `startStatusPeers()` (chỉ khi `redisConfigAvailable()`: `writeEntry`
      ngay, `setInterval(HEARTBEAT_MS).unref()`, đăng ký hai kênh, `onServerShutdown` dừng timer và `removeEntry`);
      trả lời câu hỏi đúng dạng (`id` khớp `^[A-Za-z0-9_-]{1,32}$`, `origin` khác `processId()`, `id` chưa gặp trong 100
      `id` gần nhất) bằng `readStatus({ knex: getDatabase(), schema: await getSchema(), accountability: null })`;
      `askPeers(id)` trả `{ answers, entries, unreachable }`, dừng khi mọi `<id>` khác của danh sách đã trả lời hoặc hết
      `PEER_WAIT_MS`. Comment "DR" nếu nhắc Directus. T043 xanh.
- [X] T048 [US6] Sửa `api/status/status.ts` (R18): `StatusContext.accountability` nhận `null`; thêm
      `readClusterStatus(context)` chạy `readStatus(context)` cùng `askPeers`, dựng `instances` theo
      `cl/data-model.md` "Bổ sung D-224.2" và `status` của cả cụm; không Redis → một phần tử. T044 xanh. (Làm 2026-12-06:
      `readClusterStatus` đặt ở `peers.ts` vì `peers.ts` đã import `status.ts`; `status.ts` export `worst`.)
- [X] T049 [US6] Sửa `api/controllers/backoffice-status.controller.ts` gọi `readClusterStatus` sau bước kiểm admin; sửa
      `api/app.ts` `startSchedules()` gọi `startStatusPeers()` sau `metricsSchedule()` (R19). T045 xanh.
- [X] T050 [P] [US6] Sửa operation `GET /backoffice/status` trong `web/docs/api/supplement/backoffice.yaml` và
      `supplement/en.json` (`instances`, `peers_unreachable`, `status` là của cả cụm; không chữ Directus), chạy
      `node apps/web/scripts/sync-docs-api.mjs`, `sync-docs-api.test.ts` xanh. Thêm D-224.2 (loại `doc`,
      `feature: '040'`) vào `tests/parity/accepted-differences.ts`.

### Parity và deploy

- [X] T051 [US6] Thêm vào `parity/server/status.test.ts` (`cl/contracts/tests.md` "Bổ sung D-224.2"): phần tử
      `coordinator: true` có tên bằng `instance` và chín section; mọi phần tử `answered: true`; `peers_unreachable:
      false`; quét bí mật trên toàn body; `hasProfile('multi')` (`parity/items/blackbox/common/config.ts:60`) → có tên
      của `backoffice-api-2`; `hasProfile('cache-config')` → không có node của profile đó. (Làm 2026-12-06: `multi` không
      có cặp nên `hasProfile('multi')` luôn sai; test dùng `BACKOFFICE_URL_2` của `global-setup.ts` và `profileUrls`; tên
      node lấy từ `instance` khi gọi thẳng node đó; ca "mọi phần tử `answered: true`" chờ tối đa 45 giây cho mục của node
      đã dừng ở file test trước.) Không so số phần tử. Chạy
      `TEST_DB=postgres pnpm nx run parity-tests:parity -- server/status` nếu máy có Docker, không thì để CI chạy.
- [X] T052 [US6] Thêm vào `parity/deploy/status.test.ts`: qua `boLbUrl`, `3 × REPLICAS` lần đọc, mỗi lần `instances` có
      đủ tên ba container (`docker inspect … .Config.Hostname`), cả ba `answered: true`; `docker('kill',
      containerName('backoffice-api', 3))` → lần đọc kế tiếp có replica đó `answered: false`, rồi chờ (tối đa 45 giây,
      hỏi lại mỗi 5 giây) tới lúc nó không còn trong `instances`; dựng lại bằng `compose('up', '-d', '--wait',
      'backoffice-api')`; `docker('kill', '-s', 'TERM', …)` một replica, chờ nó dừng, lần đọc kế tiếp không còn nó; dựng
      lại. Ca cũ của T020 giữ nguyên.

### Đóng lượt 3

- [X] T053 Đóng lượt 3: `pnpm nx run-many -t lint,typecheck -p api,parity-tests,web`; `pnpm nx run api:test`;
      `vitest run` của `docs/api` (`sync-docs-api.test.ts`) ở `apps/web`; parity T051 nếu có Docker (không thì ghi là
      chưa chạy ở máy). Cập nhật `cl/spec.md` dòng "Bổ sung 2026-12-06" (lượt 3 đã làm), đánh dấu task. `git add` theo
      đường dẫn; commit `feat(api): system status of every instance (spec 040, lượt 3)` với trailer Co-Authored-By;
      push khi `main` rảnh và CI của commit trước xanh; theo dõi CI (parity, deploy, deploy-k8s) xanh, sửa đỏ.
      `graphify update .`.
      (Đóng 2026-12-06: c6832980; CI 47645159258 đỏ ở `deploy` (replica dừng bằng SIGTERM còn trong danh sách: Redis dùng
      chung đóng trước các tác vụ lúc tắt), sửa ở 326cc9fb (đóng Redis sau các tác vụ), CI 47650461549 xanh cả parity,
      deploy, deploy-k8s.)

**Checkpoint lượt 3**: route gom mọi instance trên `main`, CI xanh; web lượt 2 vẫn chạy với câu trả lời mới.

## Phase 13: Gom mọi instance, phần web (lượt 4)

**Goal**: trang hiện bảng instance × chín section và chín card của instance được chọn.

**Independent Test**: E2E `settings-status.spec.ts` ở `proxy-api`; làm tay `cl/quickstart.md` mục 8 (bảng ba dòng,
chọn dòng không gọi API).

### Tests (MANDATORY) ⚠️

- [X] T054 [P] [US6] Thêm vào `set/routes/status/StatusRoute.test.ts` (`cl/contracts/tests.md` "Bổ sung D-224.2"):
      bảng theo `instances`; câu trả lời không có `instances` → một dòng; chọn mặc định theo câu 9 đã duyệt; chọn dòng
      khác đổi chín card và tiêu đề `status_details_of`, không gọi `apiFetch`; dòng `answered: false` có
      `status_no_answer`, `status_last_seen`, không có nút; `peers_unreachable` → `BoNotice`; sau Refresh giữ instance
      đang chọn nếu `id` còn và đã trả lời.
- [X] T055 [P] [US6] Thêm vào `set/routes/status/StatusRoute.browser.test.ts`: axe sáng và tối với ba dòng (ok, warn,
      không trả lời); Tab tới nút chọn của từng dòng, Enter đổi chi tiết, tiêu điểm ở lại nút; 768 px: bảng cuộn ngang
      trong khung, cột Instance dính.
- [X] T056 [P] [US6] Sửa `web/lang/overlay.test.ts`: 65 chuỗi `status_*` và `settings_status` ở mỗi overlay, không chuỗi
      nào khớp `/directus/i`.

### Implementation

- [X] T057 [P] [US6] Chép Q-58 bổ sung (câu 8–13 theo phương án đã duyệt) vào mục "System status page (Q-58; …)" của
      `design-system/docs/component-specs.md` trước khi code (Nguyên tắc XII).
- [X] T058 [P] [US6] Thêm 10 chuỗi và đổi `status_instance_note` theo bảng ở `cl/contracts/web.md` "Bổ sung D-224.2"
      trong `web/lang/overlay/en-US.ts`, `vi-VN.ts` (chỉ khối của 040; không chạy prettier cả file). T056 xanh.
- [X] T059 [US6] Sửa `set/routes/status/StatusRoute.vue` theo `cl/contracts/web.md` "Bổ sung D-224.2" và Q-58 bổ sung:
      dựng `instances` (hoặc một phần tử từ câu trả lời cũ), `selectedId` (chọn mặc định, giữ sau Refresh), bảng theo
      Table recipe (`caption` `sr-only`, `th scope`), dòng không trả lời, `BoNotice` khi `peers_unreachable`, hàng tổng
      thêm `status_instances_count`, chín card của instance được chọn dưới `h2` `status_details_of`. T054, T055 xanh.

### E2E, docs

- [X] T060 [US6] Sửa `e2e/settings-status.spec.ts`: bảng có ít nhất một dòng, mọi dòng đã trả lời, đúng một dòng
      `status_coordinator`; có hơn một dòng thì chọn dòng khác, tiêu đề `status_details_of` đổi, số request
      `/backoffice/status` không đổi; axe sáng và tối với bảng. Chạy local bằng cặp API/web của
      `cl/quickstart.md` như lượt 2 (`--project=chromium-1280`).
- [X] T061 [P] [US6] Sửa guide `web/docs/content/guides/system-status.md` và `content/en/guides/system-status.md` theo
      `cl/contracts/web.md` "Tài liệu trong app" của bổ sung (không chạy prettier trên Markdown của docs); chụp lại hai
      ảnh bằng `e2e/docs-shots/system-status.shots.ts` (vi, `DOCS_LANG=en`), sửa mask nếu bảng thêm tên instance;
      `content.test.ts` xanh.

### Đóng lượt 4

- [X] T062 Đóng lượt 4: `pnpm nx run-many -t lint,typecheck -p web`; `tsc -p apps/web-e2e`, `eslint apps/web-e2e`;
      `pnpm nx run web:test:unit`; browser test `StatusRoute`; `pnpm nx run web:build`; E2E T060 ở ba cấu hình trên CI.
      Ghi ghi chú "(040 bổ sung: …)" ở `specs/019-deployment-packaging/spec.md` (danh sách instance trên Redis, hai kênh
      bus) và `tests/parity/README.md`; cập nhật dòng 040 của `CLAUDE.md` (Active Technologies, Recent Changes),
      `SPECKIT-GUIDE.md`, `docs/speckit/040-system-status.md`, `cl/spec.md` Status; đánh dấu task. Commit
      `feat(web): system status table of every instance (spec 040, lượt 4)`; push khi `main` rảnh; CI xanh, sửa đỏ.
      `graphify update .`; cập nhật memory `project-040-system-status.md`.
      (Đóng 2026-12-07: lint, typecheck, unit, browser, build và E2E chromium-1280 ở máy; commit 97feb6f7, CI 47669821942
      đỏ ở e2e-web proxy-api 1/4 và 3/4 vì locator của test, sửa 0b10177a, CI 47676485771 xanh cả 24 job.)

**Checkpoint lượt 4**: bổ sung D-224.2 đủ trên `main`, CI xanh.

---

## Dependencies & Execution Order

### Phase

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 (lượt 1, một commit).
- Lượt 2 chỉ bắt đầu khi T024 xong và CI xanh: Phase 8 → Phase 9 → Phase 10 → Phase 11.
- Bổ sung D-224.2: lượt 3 (Phase 12) bắt đầu khi T041 xong và plan điểm 17–29 được duyệt; lượt 4 (Phase 13) khi
  T053 xong, CI xanh và điểm 26 (Q-58 bổ sung) được duyệt.

### User story

- US1 (P1): cần Phase 2. API (Phase 3) trước web (Phase 8).
- US2 (P1): cần US1 của API (`status.ts`, controller). Phần web của US2 là dòng menu ẩn (T025, T030) và E2E T036.
- US3 (P2): cần US1 và bộ lọc mã của US2 (dòng log khi quá giờ). Web (Phase 9) cần Phase 8.
- US4 (P2): cần US1 của API; chỉ có test deploy.
- US5 (P2): T021, T022 làm được ngay sau Phase 3; T023 sau Phase 5. Web (T037) cần Phase 8.

### Trong một story

- Test trước, chạy đỏ, rồi code.
- `api/status/status.test.ts` do T008, T014, T018 cùng sửa; `api/status/status.ts` do T011, T017, T019 cùng sửa;
  `api/controllers/backoffice-status.controller.test.ts` do T009, T015 cùng sửa; `parity/server/status.test.ts` do T010,
  T016 cùng sửa: làm tuần tự.
- T031 cần T028 (recipe Q-58 đã chép vào `component-specs.md`, Nguyên tắc XII), T029 (chuỗi) và T030 (route).
- Bổ sung: T046 trước T047 (peers dùng registry), T047 trước T048, T048 trước T049; `api/status/status.test.ts` do
  T044 sửa sau T008, T014, T018; `parity/server/status.test.ts` (T051) và `parity/deploy/status.test.ts` (T052) sau T049;
  T059 cần T057, T058; `StatusRoute.test.ts`, `StatusRoute.vue`, `settings-status.spec.ts` của lượt 4 sửa sau lượt 2.
- `set/routes/status/StatusRoute.test.ts` do T026, T032 cùng sửa; `set/routes/status/StatusRoute.vue` do T031, T033 cùng
  sửa; `e2e/settings-status.spec.ts` do T035, T036, T037 cùng sửa: làm tuần tự.

## Parallel Example

```text
# Phase 2, test viết song song (khác file):
T002 api/services/server.service.test.ts
T003 api/services/backoffice-indexes.service.test.ts
T004 api/flows.test.ts

# Phase 2, code song song sau T005:
T006 api/services/backoffice-indexes.service.ts | T007 api/flows.ts

# Phase 3, test viết song song:
T008 api/status/status.test.ts | T009 api/controllers/backoffice-status.controller.test.ts

# Phase 7, song song:
T021 tests/parity/accepted-differences.ts | T022 docs supplement

# Phase 8, song song:
T025 SettingsNavigation.test.ts, settings.test.ts | T026 StatusRoute.test.ts | T027 StatusRoute.browser.test.ts
T028 component-specs.md | T029 overlay en-US, vi-VN

# Phase 11, song song:
T038 guides | T039 docs-shots | T040 notes in specs 016, 019, 030 and tests/parity/README.md
```

## Implementation Strategy

### MVP (Phase 1–4)

Phase 1–3 cho admin đọc trạng thái qua `curl`; Phase 4 khóa chặt bí mật, log và quyền. Lượt 1 đủ (Phase 1–7) mới commit:
không đưa route lên `main` khi thiếu bộ lọc lỗi (US2), giới hạn thời gian (US3), bảng D-224 và docs API.

### Tăng dần

Lượt 1 (API, một commit, CI xanh) → lượt 2 (web, E2E, docs, một commit, CI xanh). Dừng và hỏi chủ dự án khi: xuất hiện
khác biệt mới với Directus; `/server/health` hoặc `/server/info` đổi kết quả sau T005; recipe Q-58 không dựng được bằng
component có sẵn; ca extension thiếu file không chạy được ở cặp chính lẫn profile `extensions`.

## Notes

- 41 task, 20 có [P]: US1: 14 (API 6 gồm một lần chạy parity, web 7, E2E 1); US2: 5 (API 4, E2E 1); US3: 4 (API 2, web
  2); US4: 1; US5: 4 (API 3, E2E 1); không nhãn: 13 (Phase 1: 1, Phase 2: 6, đóng lượt 1 T024: 1, E2E chung T034: 1,
  Polish + đóng lượt 2: 4).
- Độ phủ: mọi FR-001..FR-034 (gồm FR-006a, FR-014a, FR-019a) và SC-001..SC-013 có ít nhất một task; SC-001 đo tay ở
  T041.
- Chưa task nào chạy.
- `/speckit.analyze` 2026-12-06, chủ dự án "Sửa hết": T016 thêm phép so `snapshot` của DB (C1, Nguyên tắc V), thay phép
  thử cache bằng flow thêm vào giữa hai lần gọi (U1) và thêm static token (G4); T014, T016 thêm ba biến đường dẫn (G2);
  T026 thêm ghi chú bộ nhớ Redis (G3); T035 đo mốc 3 giây của SC-001 (G1); T040 thêm `SPECKIT-GUIDE.md` (I2); thứ tự
  T028, T029 trước T031 (O1); quy ước "phần = section" (I3).
- Bổ sung D-224.2 (2026-12-06): 21 task T042–T062, 9 có [P]; [US6]: 19 (API 11, web 8), không nhãn: 2 (đóng lượt 3 T053,
  đóng lượt 4 T062). Độ phủ: FR-035 (T042, T046), FR-036 (T043, T047), FR-037 và FR-038 (T044, T048), FR-039 (T043,
  T048), FR-040 (T043, T045, T047), FR-041 (T042, T047, T052), FR-042 (T054, T055, T057, T059), FR-043 (mọi task test);
  SC-014 và SC-015 (T052), SC-016 (T043), SC-017 (T043, T051), SC-018 (parity và blackbox của CI ở T053). Lượt 3
  T042–T053 làm 2026-12-06 (c6832980, 326cc9fb; CI 47650461549 xanh); parity T051 và deploy T052 chạy ở CI.
