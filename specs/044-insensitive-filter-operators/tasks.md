---

description: "Danh sách task cho feature 044: ba toán tử lọc không phân biệt hoa thường"
---

# Tasks: Ba toán tử lọc không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)

**Input**: Tài liệu thiết kế trong `/specs/044-insensitive-filter-operators/`

**Prerequisites**: `plan.md`, `spec.md` (D-250 đến D-250.5 duyệt 2026-12-30), `research.md` (R1–R14), `contracts/`
(`api.md`, `validation.md`, `web.md`, `tests.md`), `quickstart.md`. Không có `data-model.md`: không entity mới.

**Tests**: BẮT BUỘC (Nguyên tắc V, VI). Test viết trước, chạy đỏ, rồi mới viết code. Endpoint đổi: `/items` (`GET`,
`SEARCH`, `POST`, `PATCH`, export), `/permissions`, `/policies` (ghi lồng), `/graphql`, `/graphql/system`,
`/utils/import`, `/users/register`, `/flows/trigger` (bước Condition); mỗi endpoint có test đối chiếu.

**Organization**: Task nhóm theo user story, xếp theo hai lượt của `plan.md`.

- **Lượt 1 (API)**: Phase 1 đến Phase 7.
- **Lượt 2 (web và đóng feature)**: Phase 8 đến Phase 12.

US3 và US5 có phần API ở lượt 1 và phần web ở lượt 2, nên mỗi story có hai phase.

**Điều kiện bắt đầu**:

- CI của `main` xanh. Run 52562732490 đỏ vì `tests/parity/src/system/shares.test.ts` chập chờn. Bản sửa (`warnLinesAfter`,
  tám file trong `tests/parity/src/{system,graphql}`) là một commit riêng, đẩy lên cùng lúc với tài liệu này.
- Hai checklist `api-compat.md` (44/44), `ux.md` (28/28) đã đánh dấu ngày 2026-12-30: `/speckit.implement` đọc ô trống như một cổng.
- Bốn câu thiết kế ở `contracts/web.md` §5 đã trả lời ngày 2026-12-30, nên lượt 2 chỉ còn chờ CI của lượt 1 (T039).

## Quy ước

- Định dạng: `- [ ] T### [P?] [US?] Mô tả kèm đường dẫn file`. **[P]**: làm song song được. **[US#]**: user story.
- Viết tắt: `S/` = `specs/044-insensitive-filter-operators/`; `api/` = `apps/api/src/`; `aq/` =
  `apps/api/src/database/run-ast/lib/apply-query/`; `libu/` = `libs/utils/src/shared/`; `libv/` =
  `libs/validation/src/`; `web/` = `apps/web/src/`; `sf/` = `apps/web/src/interfaces/_system/system-filter/`; `fu/` =
  `apps/web/src/components/form/utils/`; `parity/` = `tests/parity/src/`; `e2e/` = `apps/web-e2e/src/`.
- **Code của Directus 12**: theo bảng ở `S/research.md` R14 (chép, sửa hay tự viết). Diff tải về thư mục tạm ngoài repo:
  `gh pr diff 28350 --repo directus/directus`. Chỗ chép ghi `Backoffice (spec 044, D-250): from DR 12 PR 28350`; chỗ sửa
  khác ghi `Backoffice (spec 044, D-250.x)`. Giữ dòng `Ported from DR:`. Không sửa file dưới `directus/`.
- **Dừng và báo chủ dự án** khi một số đo hay kết quả đối chiếu khác spec, hoặc phát sinh khác biệt mới với Directus. Không
  tự nới test, không tự thêm mã D.
- Checkout dùng chung với phiên khác: `git add` theo đường dẫn, không `git add -A`, không `stash`, `reset`, `checkout --`.
  Không stage `apps/api/project.json`, `apps/web/project.json`. Xem `git diff` của `CLAUDE.md`, `SPECKIT-GUIDE.md`,
  `docs/speckit/045-*.md`, `docs/speckit/046-*.md` trước khi stage: có thay đổi của phiên khác.
- Lệnh: `pnpm nx run api:test -- <file>`, `pnpm nx run web:test -- <file>`, `pnpm nx run-many -t test -p
  @backoffice/utils,@backoffice/validation`; parity: `unset DOCKER_DEFAULT_PLATFORM`, `pnpm nx run parity-tests:env-up
  --vendor=<vendor>`, `TEST_DB=<vendor> pnpm nx run parity-tests:parity -- <file>`; E2E: `E2E_CONFIG=<proxy-api |
  proxy-directus | cors> pnpm nx run web-e2e:e2e -- <file>`. Máy local chạy từng file.

---

# LƯỢT 1: API

## Phase 1: Setup (lượt 1)

**Purpose**: tài liệu ở `main`, và số đo còn lại có trước khi viết code.

- [X] T001 `git add specs/044-insensitive-filter-operators docs/speckit/044-insensitive-filter-operators.md` (chỉ hai
      đường dẫn này), commit `docs(044): spec, plan, tasks and checklists for case-insensitive filter operators`; push cùng
      bản sửa test parity khi `main` không có run đang chạy, rồi chờ run đó xanh trước khi viết code (chủ dự án,
      2026-12-30). Không ghi `[skip ci]`: run này kiểm bản sửa test.
- [X] T002 Đo Directus 11.17.4 trên env parity Postgres, MySQL và SQLite bằng script tạm (không commit): mọi dòng của bảng
      ở `S/research.md` R11; thêm bước Condition của flow có `_ieq` (flow webhook, đọc nhánh đã chạy), và một cột nhị phân
      tạo bằng SQL rồi lọc qua API. Ghi "Kết quả T002" theo vendor vào `S/research.md` R1, R11; cập nhật cột Directus của
      D-250, D-250.2, D-250.3, D-250.5 trong `S/spec.md` (bỏ nhãn [Inference] của phần đã đo) và ô [Inference] ở
      `S/contracts/api.md`, `S/contracts/validation.md`. Khác spec thì dừng.
- [X] T003 Đo thời gian trên bảng 10 triệu dòng: tắt env parity (cùng cổng), `pnpm nx run benchmark:env-up`, seed bằng
      `tests/benchmark/src/seed-items.ts`, rồi `explain analyze` cho `_ieq`, `_nieq`, `_nicontains` trên một cột chuỗi
      của `bench_articles`, không có và có index trigram như 030 tạo (GIN `gin_trgm_ops` trên `lower(cột)`); ghi phiên
      bản Postgres. Ghi "Kết quả T003" vào `S/research.md` R10. Trái với kết luận của R10 (index giúp `_ieq` từ Postgres
      14, không giúp hai toán tử kia) thì dừng. Cũng đo trên Postgres 13 (ảnh của bộ đối chiếu), và trên 14 hoặc 15 nếu
      tải được ảnh, để bỏ nhãn [Inference] của R10.

**Checkpoint**: `S/research.md` có số đo của ba vendor và của 10 triệu dòng; không còn điểm nào khác spec.

## Phase 2: Foundational (lượt 1)

**Purpose**: kiểu, danh sách toán tử, hàm so khớp và bảng ca mà mọi story dùng.

**⚠️ CRITICAL**: chưa xong Phase 2 thì không bắt đầu user story nào. Không commit riêng Phase 2: mở danh sách toán tử (T008)
mà chưa có T017 thì giá trị không phải chuỗi trả 500, và chưa có T010 thì blackbox đỏ.

### Tests (MANDATORY) ⚠️

- [X] T004 [P] Tạo `tests/fixtures/insensitive-rules/cases.json`: mỗi ca có `name`, `operator`, `rule`, `value`,
      `passes`; phủ mọi ô của bảng ở `S/contracts/validation.md` §1 với rule là chữ, chữ có dấu, chuỗi rỗng, số,
      boolean, null. Ca `value` không có trong payload ghi bằng khóa `absent: true`. Có ca rule `_nicontains` chứa `%`,
      `_`, `\`: so nguyên văn, khác bộ lọc trong DB.
- [X] T005 [P] Sửa `libu/get-filter-operators-for-type.test.ts`: `string`, `text`, `csv`, `binary` có `nicontains` ngay
      sau `icontains`, `ieq` và `nieq` ngay sau `neq`, có và không có `includeValidation`; mọi kiểu khác giữ danh sách cũ.
- [X] T006 [P] Tạo `libu/insensitive.test.ts`: chạy hết bảng ca T004 với `matchesInsensitive`; `filterText` với `Date` (chuỗi
      ISO), `5`, `1.0`, `true`, null, chuỗi.

### Implementation

- [X] T007 [P] Thêm ba toán tử vào `FilterOperator` và `FieldFilterOperator` của `libs/types/src/filter.ts`, và vào
      `FieldFilterOperator` của `libs/system-data/src/types.ts` (chép, R14).
- [X] T008 Sửa `libu/get-filter-operators-for-type.ts` (chép, R1). T005 xanh.
- [X] T009 Tạo `libu/insensitive.ts` theo `S/contracts/api.md` §2 (`INSENSITIVE_OPERATORS`, `InsensitiveOperator`,
      `filterText`, `matchesInsensitive`) và xuất ở `libu/index.ts`. T006 xanh.
- [X] T010 [P] Bỏ `ieq`, `nieq`, `nicontains` khỏi `filterOperatorList` của
      `parity/items/blackbox/tests/db/schema/string/index.ts` (dùng lại cho `text`, `csv`, `hash`): bộ blackbox lấy danh
      sách từ `@backoffice/utils` và chạy cùng ca với Directus 11.17.4, nơi ba toán tử trả 400; không bỏ thì nó ném
      `Unimplemented filter operator`. Ghi comment `Backoffice (spec 044, D-250)`.

**Checkpoint**: test của `@backoffice/utils` và `@backoffice/types` xanh.

## Phase 3: User Story 1 - Lọc item không cần gõ đúng hoa thường qua API (Priority: P1, lượt 1) 🎯 MVP

**Goal**: `/items`, `SEARCH`, export, aggregate, filter lồng qua quan hệ và đường dẫn json nhận ba toán tử, đúng trên ba
vendor.

**Independent Test**: `parity/items/insensitive-operators.test.ts` xanh trên Postgres, MySQL, SQLite.

### Tests for User Story 1 (MANDATORY) ⚠️

- [X] T011 [P] [US1] Thêm vào `aq/filter/operator.test.ts` (client SQLite và Postgres): SQL và binding của ba toán tử theo
      bảng "Câu lệnh" ở `S/contracts/api.md` §1; rule null, `5`, `true`, `Date`; `%`, `_`, `\`, dấu nháy, `;` chỉ nằm
      trong binding; field quan hệ dùng đúng alias; `json(meta, a.b, text)` và `[*]`. Ca cũ của `_icontains` không đổi.
- [X] T012 [P] [US1] Thêm vào `aq/filter/validate-operator.test.ts`: bốn kiểu chuỗi nhận; `integer`, `uuid`, `dateTime`,
      `boolean`, `json`, `hash`, `geometry`, `unknown` ném lỗi với câu cũ; field `conceal` ném câu của `conceal`.
- [X] T013 [US1] Tạo `parity/items/insensitive-operators.test.ts` theo mẫu `parity/items/field-compare.test.ts`,
      collection `parity_insensitive_<run>` với field `string`, `text`, `csv`, `integer`, `uuid`, `json`, và m2o tới một
      collection có khóa chuỗi. Dữ liệu có hoa thường, chữ có dấu, rỗng, null, `1`, `true`, `TRUE`, `5`, `5abc`. Ca: mọi
      dòng lọc của `S/contracts/api.md` §1; `SEARCH`; `?export=csv`; `/utils/export`; `meta.filter_count`; aggregate;
      `_and`, `_or`, `_some`, `_none`, `deep`; field quan hệ khóa chuỗi (nhận) và khóa số (400); kết quả riêng theo
      vendor cho `Đà Nẵng` (bảng "Theo vendor"); FR-003: mỗi item được tìm lại bằng chính giá trị của nó (SC-003).
      Request không dùng ba toán tử và toán tử lạ (`_foo`) so bằng `assertParity` (FR-014). Mọi request gửi
      `Cache-Control: no-store` (hai app dùng chung response cache). `/utils/export` nằm ngoài phạm vi mục D-250 nên so
      riêng từng app.
- [X] T014 [US1] Đưa file của T013 vào `REDUCED_FILES` và glob `items` của `FULL_FILES` trong `parity/suite.ts`, và vào các
      `expect` tương ứng của `parity/vendors.test.ts`.
- [X] T015 [P] [US1] Thêm vào `parity/items/json-path.test.ts`: ba toán tử trên đường dẫn kiểu chữ, có và không có `[*]`;
      đường dẫn kiểu số và boolean trả 400; vendor ngoài Postgres, SQLite trả 400.
- [X] T016 [US1] Thêm vào `tests/parity/accepted-differences.ts`: D-250 `http` (`GET` và `SEARCH
      /items/parity_insensitive_*`, khi Directus trả 400 `INVALID_QUERY`), D-250.1 `doc`.

### Implementation for User Story 1

- [X] T017 [US1] Sửa `applyWhere` trong `aq/filter/operator.ts` (R3, R4): `_ieq` null, `_nieq` null vào hai nhánh null có
      sẵn; ba toán tử dùng `LOWER` cả hai phía và `filterText`. Không đổi nhánh nào khác. T011 xanh.
- [X] T018 [US1] Thêm `_ieq`, `_nieq`, `_nicontains` vào danh sách `case` của `api/utils/validate-query.ts` và ca chuỗi
      rỗng, danh sách, object vào `api/utils/validate-query.test.ts` (FR-008).
- [X] T019 [US1] Chạy T013, T015 trên Postgres, rồi MySQL, rồi SQLite. Sửa code hoặc kỳ vọng theo số đo của T002; kết quả
      khác spec thì dừng.

**Checkpoint**: US1 dùng được độc lập qua REST trên ba vendor.

## Phase 4: User Story 3 - Những chỗ không nhận thì báo rõ, phần API (Priority: P1, lượt 1)

**Goal**: kiểu khác trả 400 như cũ; rule lọc item có ba toán tử bị từ chối ở `/permissions`; validation của permission và
quyền import, export được nhận.

**Independent Test**: các ca T020, T021, T022 xanh.

### Tests for User Story 3, phần API (MANDATORY) ⚠️

- [X] T020 [P] [US3] Thêm vào `api/services/permissions.service.test.ts`: `permissions` có ba toán tử (object, chuỗi JSON,
      lồng `_and`, `_or`, `_some`, qua quan hệ) ném `InvalidPayloadError` với câu ở `S/contracts/api.md` §3 ở `createOne`,
      `updateMany`, và không ghi gì; `validation` có ba toán tử được nhận; `updateMany` không gửi `permissions` trên dòng
      đã có `_ieq` được nhận.
- [X] T021 [P] [US3] Thêm vào `api/services/backoffice-permissions.service.test.ts`: `permissions`, `validation` có ba toán
      tử được nhận; path json và `$FIELD` vẫn bị từ chối.
- [X] T022 [US3] Thêm vào `parity/items/insensitive-operators.test.ts`: ba toán tử trên từng kiểu không nhận và trên
      field `conceal`; user không có quyền đọc field nhận cùng lỗi như `_eq`; user có điều kiện dòng chỉ thấy item của
      mình; `POST`, `PATCH /permissions`, ghi lồng qua `/policies`, và `create_permissions_item` của `/graphql/system`
      với rule lọc item bị từ chối ở Backoffice và được lưu ở Directus; sửa phần khác của một permission đã có `_ieq`
      trả 200. Công tắc tắt export của 024 và quyền export của 025 trả cùng lỗi với `_ieq` như với `_eq` (FR-012). Rule
      lọc item có `_ieq` do Directus lưu: ở Backoffice user của policy chỉ thấy item khớp, ở Directus nhận 400. Ghi lồng
      qua `/policies` và mutation GraphQL nằm ngoài endpoint của mục D-185 nên so riêng từng app.

### Implementation for User Story 3, phần API

- [X] T023 [US3] Thêm `assertNoInsensitiveRowFilter` vào `api/services/permissions.service.ts` và gọi ở `createOne`,
      `updateMany` của `PermissionsService` (R5). Không sửa `assertNoBackofficeFilter`. T020, T021 xanh.
- [X] T024 [US3] Thêm D-250.2 `doc` vào `tests/parity/accepted-differences.ts`; chạy T022 trên Postgres.

**Checkpoint**: US1 và phần API của US3 xanh.

## Phase 5: User Story 4 - Dùng ba toán tử trong GraphQL (Priority: P2, lượt 1)

**Goal**: hai kiểu input có ba field ở cả hai scope; phần còn lại của schema giữ nguyên.

**Independent Test**: khối "spec 044" của `parity/graphql/read.test.ts` và các test introspection, SDL có sẵn đều xanh.

### Tests for User Story 4 (MANDATORY) ⚠️

- [X] T025 [P] [US4] Thêm vào `api/services/graphql/schema/index.test.ts`: `string_filter_operators` có ba field `String`,
      `id_filter_operators` có ba field `ID`, ở items và system; các kiểu input lọc khác không đổi.
- [X] T026 [P] [US4] Thêm vào `parity/normalizers.test.ts`: introspection và SDL bỏ đúng ba field trong hai kiểu đó; field
      cùng tên ở kiểu khác còn nguyên; SDL không có kiểu Backoffice nào khác vẫn được xử lý.
- [X] T027 [US4] Thêm khối "spec 044 D-250.3" vào `parity/graphql/read.test.ts`: tập id bằng REST cho ba toán tử (field
      chuỗi, null, qua m2o, aggregate); khóa chuỗi; khóa uuid trả `INVALID_QUERY`, khóa số trả `GRAPHQL_VALIDATION`; biến không truyền; `<f>_json`
      với `text: { _ieq }`; `users(filter: { email: { _ieq } })` ở `/graphql/system`; Directus trả `GRAPHQL_VALIDATION`.

### Implementation for User Story 4

- [X] T028 [US4] Thêm ba field vào `id_filter_operators` và `string_filter_operators` trong
      `api/services/graphql/schema/read.ts` (chép, R6). T025 xanh.
- [X] T029 [US4] Sửa `withoutBackofficeIntrospection`, `withoutBackofficeSdl` (cả điều kiện thoát sớm) trong
      `parity/normalizers.ts` và điều kiện bỏ so ETag trong `parity/parity.ts` (R6). T026 xanh.
- [X] T030 [US4] Thêm D-250.3, D-250.4 `doc` vào `tests/parity/accepted-differences.ts`; chạy `parity/graphql/*.test.ts`
      trên Postgres.

**Checkpoint**: REST và GraphQL cho cùng kết quả (SC-006).

## Phase 6: User Story 5 - Validation và condition, phần API (Priority: P2, lượt 1)

**Goal**: bộ kiểm ngoài DB của API kiểm đúng ba toán tử ở validation, quyền import, bước Condition của flow và bộ lọc email
khi đăng ký.

**Independent Test**: bảng ca T004 chạy qua `validatePayload` của `@backoffice/utils`; ca validation của parity xanh.

### Tests for User Story 5, phần API (MANDATORY) ⚠️

- [X] T031 [P] [US5] Thêm vào `libu/generate-joi.test.ts`: bảng ca T004 qua `validatePayload`; mã lỗi `string.ieq`,
      `string.nieq`, `string.nicontains` và dữ liệu kèm; rule null cho lỗi như `_eq`, `_neq`; `requireAll`; lồng qua quan
      hệ, `_and`, `_or`. Mọi ca cũ giữ nguyên, không sửa.
- [X] T032 [P] [US5] Thêm vào `libv/utils/joi-to-error-extensions.test.ts` và `libv/errors/failed-validation.test.ts`: ba
      loại lỗi, dữ liệu kèm và ba câu ở `S/contracts/validation.md` §2; `_icontains` vẫn là `contains` với câu cũ.
- [X] T033 [P] [US5] Thêm vào `api/permissions/modules/backoffice-permissions/import-access.test.ts` và
      `api/operations/condition/index.test.ts`: rule `_ieq`, `_nieq`, `_nicontains` khớp và không khớp; bộ lọc email khi
      đăng ký có `_nicontains` trong `api/services/users.service.test.ts`.
- [X] T034 [US5] Thêm vào `parity/items/insensitive-operators.test.ts`: `POST`, `PATCH` item đúng và trái validation của
      field và của permission (Directus 200, Backoffice 400 với loại lỗi); bước Condition của flow ở từng app theo T002.
      Thêm vào `parity/permissions/backoffice-permissions.test.ts`: quyền import và export có rule `_ieq`, dòng trái
      rule làm cả file bị từ chối, export chỉ có dòng khớp. Thêm vào `parity/permissions/invite-register.test.ts`: `POST
      /users/register` khi bộ lọc email có `_ieq`, `_nicontains`: email đúng thì hai app như nhau; email trái thì
      Backoffice 403 và không tạo user, Directus nhận và tạo user (so riêng từng app, xóa user sau ca).

### Implementation for User Story 5, phần API

- [X] T035 [US5] Thêm nhánh ba toán tử vào `libu/generate-joi.ts` (tự viết, R7): rule null dùng nhánh `_eq`, `_neq`; còn
      lại `Joi.any().custom` gọi `matchesInsensitive`. Không đổi `getStringSchema` hay nhánh nào khác. T031 xanh.
- [X] T036 [US5] Thêm ba nhánh vào `libv/utils/joi-to-error-extensions.ts` (sau nhánh `contains`) và ba câu vào
      `libv/errors/failed-validation.ts` (sửa, R14). T032, T033 xanh.
- [X] T037 [US5] Thêm D-250.5 `http` (`POST` và `PATCH /items/parity_insensitive_*`, khi Backoffice trả
      `FAILED_VALIDATION`) vào `tests/parity/accepted-differences.ts`; chạy T034 trên Postgres, MySQL, SQLite.

**Checkpoint**: mọi hành vi API của spec đã có test xanh.

## Phase 7: Đóng lượt 1

- [X] T038 Đóng lượt 1:
      1. Unit của `api`, `@backoffice/utils`, `@backoffice/validation`, `parity-tests`; `lint`, `typecheck`, `build`;
         `pnpm check-port-headers`, `check-dr-comments`, `guard-directus`.
      2. Parity bộ `full` trên Postgres; bộ `reduced` trên MySQL, SQLite; `parity-blackbox` trên Postgres,
         chạy với cả hai app.
      3. `S/spec.md` (Status, số đo của D-250.x) và `tests/parity/accepted-differences.ts` nằm trong cùng commit với code.
      4. Commit `feat(api): case-insensitive filter operators _ieq, _nieq, _nicontains (spec 044, D-250)` thẳng `main` khi
         CI của commit trước xanh; theo dõi CI tới khi xanh.
      5. Chạy workflow `benchmark` với job `benchmark-items` (SC-009). Tệ hơn Directus quá 10% thì dừng và báo.
      6. `graphify update .`.

      Xong 2026-12-30: f50fb952, CI 52604282631 xanh ở lần chạy 2 (lần 1 đỏ `deploy-k8s`: pod Directus của cụm kind không
      sẵn sàng, chưa rõ nguyên nhân; và một E2E webkit do lỗi có sẵn của 041, sửa ở 932bb2d3); benchmark-items 52604743290:
      14 dòng đạt.

---

# LƯỢT 2: WEB VÀ ĐÓNG FEATURE

## Phase 8: Cổng lượt 2

- [X] T039 Cổng lượt 2: CI của lượt 1 xanh. Bốn câu ở `S/contracts/web.md` §5 đã được chủ thiết kế trả lời ngày
      2026-12-30; đọc lại mục đó và xác nhận không có câu trả lời nào đổi sau ngày đó. Có đổi thì sửa T041, T044, T046,
      T047, T061 trước khi làm.
      Chủ dự án cho bắt đầu lượt 2 trong lúc CI của lượt 1 còn chạy (2026-12-30); hai lượt vẫn là hai commit.
- [X] T040 Đo trên app Directus 11.17.4 (env parity Postgres): mở một bookmark có `_ieq`, và mở form item có condition dùng
      `_ieq` với giá trị khớp và không khớp. Ghi "Kết quả T040" vào `S/research.md` R11 và cột Directus của D-250.1,
      D-250.4, D-250.5 trong `S/spec.md`. Khác spec thì dừng.

## Phase 9: User Story 2 - Chọn ba toán tử trong mọi bộ lọc (Priority: P1, lượt 2)

**Goal**: field chuỗi có ba mục mới ở mọi bộ lọc, có nhãn hai ngôn ngữ, ô chữ, bookmark lưu và mở lại đúng.

**Independent Test**: bước 1, 2 của `e2e/content-filter-insensitive.spec.ts` xanh ở ba cấu hình.

### Tests for User Story 2 (MANDATORY) ⚠️

- [X] T041 [P] [US2] Thêm vào `sf/utils.test.ts`: `filterOperatorsForType` cho bốn kiểu chuỗi (vị trí theo phương án A ở
      `S/contracts/web.md` §5.3), kiểu khác giữ nguyên danh sách của gói npm, `includeValidation` còn `regex`,
      `excludeInsensitive` bỏ ba mục.
- [X] T042 [P] [US2] Thêm vào `sf/SystemFilter.test.ts` và `sf/SystemFilter.browser.test.ts`: danh sách của field chuỗi,
      đường dẫn json kiểu chữ, field số; dòng có sẵn ba toán tử hiện nhãn và không tự đổi; chọn mục mới bằng bàn phím;
      axe ở chế độ sáng và tối. Đổi toán tử của một dòng sang ba toán tử: giá trị theo bảng ở `S/contracts/web.md` §3.
- [X] T043 [P] [US2] Thêm vào `sf/InputGroup.test.ts`: ba toán tử dùng ô chữ, kể cả khi field có danh sách lựa chọn;
      không có nút so với field khác.
- [X] T044 [P] [US2] Thêm vào `web/lang/overlay.test.ts` và `web/lang/set-language.test.ts`: `operators.*` và
      `validationError.*` của ba toán tử có ở en-US và vi-VN; các khóa cũ cùng nhánh còn nguyên.
- [X] T045 [US2] Tạo `e2e/content-filter-insensitive.spec.ts` (bước 1, 2 ở `S/contracts/tests.md`): trang Content bằng chuột và
      bàn phím, bookmark lưu và mở lại; trang Users lọc email khác hoa thường. `proxy-directus` mong 400 và thông báo lỗi
      trên trang, rồi xóa được dòng lọc.

### Implementation for User Story 2

- [X] T046 [US2] Thêm sáu khóa vào `web/lang/overlay/en-US.ts`, `web/lang/overlay/vi-VN.ts` đúng câu chữ ở
      `S/contracts/web.md` §5.1, §5.2; thêm `withInsensitiveLabels` và gọi ở `web/lang/index.ts`,
      `web/lang/set-language.ts` (R9). T044 xanh.
- [X] T047 [US2] Thêm `filterOperatorsForType` vào `sf/utils.ts` và dùng trong `getCompareOptions` của `sf/Nodes.vue` (R2). T041
      xanh.
- [X] T048 [US2] Thêm ba toán tử vào danh sách ô chữ của `sf/InputGroup.vue` (chép, R14). T042, T043 xanh.
- [X] T049 [US2] Kiểm bằng tay hoặc test có sẵn mỗi chỗ ở bảng `S/contracts/web.md` §1 (Export, form preset, Files,
      Activity, panel Insights, tùy chọn interface quan hệ, bộ lọc email khi đăng ký): có ba mục, kết quả đúng. Chạy
      T045 ở `proxy-api`. Với panel Insights, tùy chọn interface và form preset: lưu, tải lại, mở lại thì field, toán tử
      và giá trị còn nguyên (FR-023).
      Kiểm bằng script Playwright tạm trên API SQLite: Files, Activity, Export, form preset, bộ lọc email khi đăng ký, tùy
      chọn của interface quan hệ, panel List của Insights; bốn chỗ sau lưu, tải lại, mở lại còn nguyên.

**Checkpoint**: người dùng lọc được ở mọi bộ lọc.

## Phase 10: User Story 3 - Những chỗ không nhận thì báo rõ, phần web (Priority: P1, lượt 2)

**Goal**: tab rule lọc item của quyền đọc, tạo, sửa, xóa không có ba mục; tab của quyền import, export có.

**Independent Test**: bước 4 của file E2E xanh.

### Tests for User Story 3, phần web (MANDATORY) ⚠️

- [X] T050 [P] [US3] Thêm vào `web/interfaces/_system/system-permissions/detail/PermissionsDetail.test.ts`: tab rule của `read`,
      `create`, `update`, `delete` không có ba mục; của `import`, `export` có; tab validation có.
- [X] T051 [P] [US3] Thêm vào `sf/SystemFilter.test.ts`: `excludeInsensitive` có tác dụng cả trong nhóm lồng nhau; dòng có sẵn
      `_ieq` hiện nhãn, danh sách không có mục nào được đánh dấu.
- [X] T052 [US3] Thêm bước 4 vào `e2e/content-filter-insensitive.spec.ts`.

### Implementation for User Story 3, phần web

- [X] T053 [US3] Thêm prop `excludeInsensitive` vào `sf/SystemFilter.vue` và `sf/Nodes.vue` (truyền xuống bản lồng nhau); bật
      trong `web/interfaces/_system/system-permissions/detail/PermissionsTab.vue` theo `permission.action`. T050, T051
      xanh.

## Phase 11: User Story 5 - Validation và condition, phần web (Priority: P2, lượt 2)

**Goal**: câu lỗi hiện ở đúng chỗ như validation tùy chỉnh hiện nay (bảng ở research R8), condition áp dụng đúng, và bộ kiểm
ở web cho cùng kết quả với API.

**Independent Test**: bảng ca T004 xanh ở web; bước 3 của file E2E xanh.

### Tests for User Story 5, phần web (MANDATORY) ⚠️

- [X] T054 [P] [US5] Tạo `web/utils/validate-payload.test.ts`: bảng ca T004, kể cả rule null của cả ba toán tử; `_and`,
      `_or`; lồng qua quan hệ; `requireAll`; điều kiện khác cho cùng kết quả với `validatePayload` của
      `@directus/utils`.
- [X] T055 [P] [US5] Thêm ca ba toán tử vào `fu/validate-item.test.ts`, `fu/apply-conditions.test.ts`,
      `fu/joi-to-error-extensions.test.ts`, `fu/format-validation-structure.test.ts` (kể cả luật trong nhóm "và", "hoặc").
- [X] T056 [US5] Thêm bước 3 vào `e2e/content-filter-insensitive.spec.ts`: đặt validation `_ieq` và condition `_ieq` ở
      Data Model; trang item lưu giá trị trái luật thì thông báo đầu form nêu tên field và câu lỗi; drawer item báo tại
      field trước khi gửi; field ẩn, hiện theo trạng thái; `proxy-directus` ghi hành vi của Directus (item được lưu).

### Implementation for User Story 5, phần web

- [X] T057 [US5] Tạo `web/utils/validate-payload.ts` (R8): `_ieq`, `_nieq` null đổi thành `_eq`, `_neq` null rồi giao
      cho gói npm, `_nicontains` null tự kiểm; chép `matchesInsensitive` từ `libu/insensitive.ts` và ghi nguồn. T054
      xanh.
- [X] T058 [US5] Đổi import `validatePayload` trong `fu/validate-item.ts`, `fu/apply-conditions.ts`; thêm ba nhánh vào
      `fu/joi-to-error-extensions.ts` và ba toán tử vào `fu/format-validation-structure.ts` (sửa, R14). T055 xanh.

**Checkpoint**: mọi story xong; file E2E xanh ở `proxy-api`.

## Phase 12: Polish và đóng lượt 2

- [X] T059 [P] Tài liệu trong app theo R13 và FR-024: mục mới ở `web/docs/content/guides/content.md`; một câu ở
      `data-model.md`, `roles-policies.md`, `import-export-permissions.md`; cùng nội dung ở
      `web/docs/content/en/guides/`. Tên mục khớp nhãn đã duyệt; số đo lấy từ T002, T003; không có chữ "Directus". Xem lại
      ảnh của ba trang lọc: ảnh nào có danh sách toán tử thì chụp lại bằng `docs:shots`. `content.test.ts` xanh.
- [X] T060 [P] Thêm đoạn "Ba toán tử lọc không phân biệt hoa thường (spec 044)" vào `deploy/README.md`, cạnh đoạn của 023: bộ
      lọc đã lưu, validation, condition, bước Condition, đăng ký và flow theo lịch khi Directus chạy cùng DB.
- [X] T061 [P] Thêm gạch đầu dòng đã duyệt vào recipe Q-7 của `design-system/docs/component-specs.md`.
- [X] T062 [P] Thêm mô tả file mới và D-250.x vào `tests/parity/README.md`, cạnh phần của 023 và 028.
- [X] T063 Rà spec và tài liệu cũ (BẮT BUỘC): tìm chỗ liệt kê toán tử lọc, bộ lọc và bộ kiểm validation trong `specs/`,
      `docs/speckit/`, `SPECKIT-GUIDE.md`, `deploy/README.md`, `design-system/docs/`, `apps/web/src/docs`. Thêm ghi chú
      "(044: ...)" ít nhất ở `specs/011-graphql-api/spec.md` FR-012, `specs/014-content-module/spec.md` (danh sách toán tử
      theo kiểu), `specs/023-json-path-filter/spec.md` FR-003, `specs/005-items/spec.md` (kiểm toán tử),
      `specs/025-policy-import-export/spec.md` (rule của quyền import, export); chỗ nào không cần thì ghi kết quả rà ở đây.
      Kết quả rà: thêm ghi chú ở 005 FR-004, 011 FR-012, 013 FR-018, 014 (bộ lọc), 016 US4 (drawer quyền), 023 FR-003, 025
      FR-016. Không cần sửa: 004 FR-063 và 009 (dùng bộ kiểm chung, không liệt kê toán tử), 028 (`$FIELD` chỉ ở sáu toán tử
      so sánh), 030 (chỉ nói tìm kiếm; trang hướng dẫn của 044 dẫn tới index).
- [X] T064 Cập nhật `CLAUDE.md` (Active Technologies, Recent Changes) và `SPECKIT-GUIDE.md` (dòng 044 ở mục 5, ghi chú ở mục
      6); chỉ stage phần của 044.
- [X] T065 Chạy `S/quickstart.md` §1, §2 bằng tay trên app thật; bấm giờ SC-001 bằng chuột và bằng bàn phím (dưới 30 giây).
      Ghi kết quả vào `S/research.md`.
      Chạy bằng Playwright trên app thật, không phải người bấm giờ: lọc email ở trang Users 3,4 giây kể cả đăng nhập; lọc bằng
      bàn phím ở trang Content 2,9 giây.
- [X] T066 Đóng lượt 2 và feature:
      1. Unit và browser test của `web`; `lint`, `typecheck`, `build`, `check-bundle`; ba lệnh kiểm của T038.
      2. `e2e/content-filter-insensitive.spec.ts` ở `proxy-api`, `cors`, `proxy-directus`; các file E2E của 023, 028, 016
         (permission, data model) ở `proxy-api`.
      3. `S/spec.md`: Status, số đo cuối, D-250.x; `S/checklists/requirements.md` không mục nào lùi.
      4. Commit `feat(web): case-insensitive filter operators in every filter, validation and conditions (spec 044)` thẳng
         `main` khi CI của commit trước xanh; theo dõi CI tới khi xanh.
      5. `graphify update .`.

      Xong 2026-12-30: 0a92b292. CI 52624994888 đỏ hai job không do 044: `security` (cảnh báo mới của `tar`, 41b69a3a) và
      ca R-17 của 007 ở parity Postgres (a0ac0bf2). CI 52635226523 trên a0ac0bf2 xanh cả 25 job, có `publish`.

---

## Dependencies & Execution Order

### Phase

```text
Phase 1 ─► Phase 2 ─► Phase 3 (US1) ─► Phase 4 (US3 API) ─┐
                          │                               ├─► Phase 7 (đóng lượt 1) ─► Phase 8 (cổng)
                          ├──────────► Phase 5 (US4) ─────┤
                          └──────────► Phase 6 (US5 API) ─┘
Phase 8 ─► Phase 9 (US2) ─► Phase 10 (US3 web) ─► Phase 12
      └──► Phase 11 (US5 web) ───────────────────► Phase 12
```

- T002 và T003 không chạy cùng lúc: hai env dùng cùng cổng.
- Phase 4, 5, 6 độc lập với nhau sau Phase 3, nhưng cùng sửa `tests/parity/accepted-differences.ts`; Phase 4 và 6 cùng sửa
  `parity/items/insensitive-operators.test.ts`. Làm lần lượt nếu chỉ có một người.
- Phase 11 cần nhãn của T046 cho câu lỗi của form.

### User story

| Story | Cần | Xong ở |
|-------|-----|--------|
| US1 (P1) | Phase 2 | lượt 1 |
| US3 (P1) | US1; phần web cần US2 (T047) | lượt 1 và lượt 2 |
| US4 (P2) | US1 | lượt 1 |
| US5 (P2) | Phase 2; phần web cần T046 | lượt 1 và lượt 2 |
| US2 (P1) | US1; US4 (panel Insights đọc qua GraphQL); câu trả lời của chủ thiết kế (xong 2026-12-30) | lượt 2 |

US2 là P1 nhưng nằm ở lượt 2, vì cần API của US1 và cổng T039.

### Parallel Opportunities

- Phase 2: T004, T005, T006, T007.
- Phase 3: T011, T012, T015. Phase 4: T020, T021. Phase 5: T025, T026. Phase 6: T031, T032, T033.
- Phase 9: T041 đến T044. Phase 10: T050, T051. Phase 11: T054, T055. Phase 12: T059 đến T062.

## Parallel Example: User Story 1

```text
Task T011: ca SQL và binding trong aq/filter/operator.test.ts
Task T012: ca kiểu field trong aq/filter/validate-operator.test.ts
Task T015: ca đường dẫn json trong parity/items/json-path.test.ts
```

## Implementation Strategy

### MVP

Phase 1, 2, 3: client gọi REST lọc được không phân biệt hoa thường trên ba vendor. Đây là điểm dừng để kiểm, chưa phải điểm
commit: lượt 1 chỉ commit khi US3 phần API xong, vì trước đó rule lọc item có ba toán tử vẫn lưu được và làm hỏng Directus.

### Tăng dần

1. Lượt 1: US1, US3 (API), US4, US5 (API). Client API dùng được mọi thứ; giao diện chưa đổi.
2. Lượt 2: US2, US3 (web), US5 (web), tài liệu. Giữa hai lượt, form chưa báo lỗi validation có ba toán tử nhưng API đã chặn.

## Độ phủ yêu cầu

| Yêu cầu | Task |
|---------|------|
| FR-001, FR-002, FR-004, FR-005, FR-006, FR-007 | T011, T013, T017 |
| FR-003 | T013, T017, T019 |
| FR-008 | T013, T018 |
| FR-009 | T005, T008, T012, T022 |
| FR-010 | T011, T015, T027, T042 |
| FR-011 | T013, T049 |
| FR-012 | T022 (quyền đọc, điều kiện dòng, công tắc 024, quyền export 025) |
| FR-013 | T038, T066 (không file migration, env hay `package.json` nào đổi) |
| FR-014 | T010, T013, T031, T038 |
| FR-015, FR-016 | T025 đến T030 |
| FR-017 | T020 đến T024 |
| FR-018, FR-018b | T004, T006, T031 đến T037 |
| FR-018a | T032, T034, T054 đến T058 |
| FR-018c | T042, T050, T056 |
| FR-019, FR-022 | T039, T041 đến T049 |
| FR-020, FR-021 | T042, T050, T051, T053 |
| FR-023 | T045, T049, T050, T056 |
| FR-024 | T059, T060 |
| FR-025 | T002, T003, T040 |
| FR-026 | các task Tests của mọi phase |
| FR-027 | bảng R14, T007, T008, T017, T028, T035, T036, T048, T058 |
| D-250 đến D-250.5 | T016, T024, T030, T037 |
| SC-001 | T065 |
| SC-002, SC-004, SC-005 | T019, T037, T038 |
| SC-003 | T013 |
| SC-006 | T027 |
| SC-007 | T020, T022 |
| SC-008 | T045 |
| SC-009 | T003, T038 |
| SC-010 | T004, T031, T034, T054 |

## Notes

- `[P]` là khác file và không phụ thuộc task chưa xong.
- Kiểm test chạy đỏ trước khi viết code.
- Không sửa test hiện có để cho qua, trừ danh sách kiểu ở T005, danh sách toán tử của blackbox ở T010 và danh sách file ở
  T014.

## Phase 13: Convergence

- [X] T067 Thêm vào `e2e/content-filter-insensitive.spec.ts` ca bookmark có tên: lọc bằng một trong ba toán tử, Create
      Bookmark, tải lại, mở bookmark từ cây ở sidebar thì field, toán tử, giá trị và danh sách item như lúc lưu; ở
      `proxy-directus` ghi 400 và lỗi trên trang. Hiện file chỉ kiểm preset của người dùng (`bookmark` null). Theo mẫu của
      `e2e/content-filter-bookmark.spec.ts`; theo FR-026, US2/AC4, SC-008 (partial)
- [X] T068 Chạy `parity/items/insensitive-operators.test.ts` và khối 044 của `parity/items/json-path.test.ts`,
      `parity/graphql/read.test.ts` trên MariaDB, MSSQL, Oracle, CockroachDB, Postgres 10 (từng file với
      `TEST_DB=<vendor>`, hoặc `nightly.yml` rồi đọc riêng các file này: lượt gần nhất là 2026-12-20, trước 044). Ghi kết
      quả từng vendor vào `S/research.md` R3; khác spec thì dừng và báo; theo SC-002, plan: Constitution Check V (partial)
- [X] T069 [P] Ghi comment nguồn `from DR 12 PR 28350` ở hai chỗ còn thiếu: ba toán tử trong danh sách ô chữ của
      `sf/InputGroup.vue` và ba nhánh của `fu/joi-to-error-extensions.ts`; theo plan: Constitution Check I, research R14
      (partial)

## Phase 14: Convergence

- [X] T070 Chạy khối 044 của `parity/permissions/backoffice-permissions.test.ts` trên CockroachDB (env parity trên máy, vì job
      nightly của DB này dừng ở bước dựng env) và ghi kết quả vào `S/research.md` R3; khác spec thì dừng và báo; theo plan:
      Constitution Check V, T068 (partial)
- [X] T071 Đo hai chỗ còn thiếu trên MSSQL: bước Condition của flow, và rule của quyền import, export có ba toán tử. Test ở đó
      dừng vì lỗi phía Directus (webhook trả 403, `POST /shares` trả 400), nên gửi request trực tiếp tới Backoffice như T068 đã
      làm với GraphQL trên Oracle. Ghi vào `S/research.md` R3; chỗ nào Backoffice cũng không chạy được thì ghi lý do; khác spec
      thì dừng và báo; theo plan: Constitution Check V, T068 (partial)
      Xong 2026-12-30: đúng spec ở cả hai chỗ. Lỗi 403 và 400 đến từ helper của test (id chữ thường, MSSQL lưu uuid chữ hoa),
      không phải từ Directus như câu trên ghi (R3). `seedFlow` trong `parity/flows/helpers.ts` đã sửa để trả về id đã lưu.
