# Implementation Plan: Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model

**Branch**: `041-field-type-change` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/041-field-type-change`) | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/041-field-type-change/spec.md`

## Summary

Ở Settings > Data Model, ô Type và ô Length của một field thường đã có mở ra cho admin khi API là Backoffice và database
là Postgres, MySQL hoặc SQLite. Ô Type chỉ liệt kê kiểu hiện tại và các kiểu đích của bảng cặp kiểu (ba nhóm theo
vendor). Trước khi lưu luôn có hộp xác nhận nêu kiểu cũ, kiểu mới, mất mát của cặp nhóm 3, mặc định cũ bị bỏ và index bị
bỏ hẳn. Database từ chối thì field giữ kiểu cũ, drawer vẫn mở và hiện lý do. Index của field tồn tại trở lại sau khi đổi.
API `/fields` không đổi; Directus app không đổi (D-234).

Cách làm (chi tiết ở [research.md](./research.md)): bảng cặp kiểu là một file JSON dùng chung cho test parity, web có
bảng TypeScript và một test so hai bảng (R1); một composable tính lý do khóa và danh sách kiểu đích, vendor lấy từ câu
trả lời của `GET /backoffice/sync` mà probe của 032 đã gọi (R2); payload đổi kiểu luôn có `type` và `schema`, vì API chỉ
ALTER khi request có `schema` (R3); mặc định cũ gửi thành `null`, vì API áp lại mặc định của cột cũ ở mỗi lần ALTER
(R4); interface và display không hợp kiểu mới gửi thành `null` (R5); index xử lý theo một trong ba nhánh do số đo lượt 1
quyết định, bằng các route có sẵn (R6); hộp xác nhận ở `FieldDetail.vue`, `save()` của store ném lỗi ra khi đang đổi
kiểu để drawer không đóng (R7); sau khi lưu kiểm kiểu đọc lại (R7, R8); phần giao diện chưa có recipe ghi thành Q-59
(R9); lượt 1 đo mười ba điểm M1–M13 trước khi làm giao diện (R10); parity `schema/field-type-change.test.ts` (R11); E2E,
unit, test trình duyệt (R12); tài liệu 033 (R13).

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict (cờ của `@directus/tsconfig`), Node.js 22 LTS, ESM, pnpm 10.27, Nx 23.

**Primary Dependencies**: không dependency mới. Web: Vue 3.5 (Composition API, `<script setup lang="ts">`), Vite, Pinia,
Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3 với theme `design-system/tokens/theme.css` (tên `brand-*`, `gray-*`,
`success-*`...; không hex thô, không palette ngoài theme), vue-i18n (chuỗi mới ở `lang/overlay`), `@directus/sdk` qua
`api/sdk.ts`; có sẵn `BoSelect`, `BoInput`, `BoDialog`, `BoNotice`, `BoButton`, `useEnvironmentSync`,
`useCollectionIndexes`, field detail store. API: không sửa code (NestJS 12, Knex 3.1 chỉ được đọc để hiểu hành vi).
Test: Vitest 3.2.4 (unit happy-dom, browser chromium + axe-core), Playwright 1.64.0, bộ parity.

**Storage**: không bảng, không cột, không migration, không key cache mới. Feature gọi `PATCH /fields` có sẵn, lệnh này
chạy `ALTER TABLE` trên bảng của collection người dùng trong database dùng chung với Directus. Không
[data-model.md](./data-model.md): không có thực thể lưu trữ mới; bảng cặp kiểu là dữ liệu tĩnh
([contracts/web.md](./contracts/web.md)).

**Testing**: parity `schema/field-type-change.test.ts` trên Postgres, SQLite, MySQL; unit web (bảng cặp kiểu,
composable, alteration, store, `FieldDetail`); test trình duyệt (hộp xác nhận, ô khóa, sáng và tối, axe, bàn phím); E2E
`settings-data-model-field-type.spec.ts` ở `proxy-api`, `proxy-directus`, `cors`
([contracts/tests.md](./contracts/tests.md)).

**Target Platform**: trình duyệt desktop và tablet (web); API và database như hiện có.

**Project Type**: FE (`apps/web`, `apps/web-e2e`) + test (`tests/parity`, `tests/fixtures`) + tài liệu. BE: chỉ test và
số đo.

**Performance Goals**: không request nhận biết mới (vendor lấy từ probe đã có). Một lần đổi kiểu: 1 PATCH, cộng tối đa
2 request cho mỗi index phải bỏ và tạo lại (con số chốt sau M1). Thời gian ALTER do database quyết định; lượt 1 đo một
lần trên bảng 10 triệu dòng để ghi vào tài liệu (M10), không thêm case benchmark. Không đổi đường đi nào của API nên
ngưỡng 10% so với Directus (X) không có gì để đo thêm.

**Constraints**: không sửa `directus/` (I); không DDL trên bảng `directus_*`, ALTER chỉ trên cột của collection người
dùng qua `/fields` như Directus (II); `/fields` giữ đường dẫn, request, câu trả lời, mã lỗi như Directus, kể cả 500 kèm
thông báo của database (III, FR-032); không state trong process (IV, VII); không biến env mới (VIII); comment viết "DR",
file port bị sửa ghi `Backoffice (spec 041, D-234)` (IX); coverage FE ≥ 60% (X); phần chưa có recipe ghi thành Q-59,
không tự chọn (XII); không sửa code API trừ khi số đo lượt 1 buộc phải sửa, khi đó dừng và báo chủ dự án (Input).

**Scale/Scope**: web: 1 thư mục mới `field-detail/type-change/` (bảng, composable, hộp xác nhận, test), 6 file sửa
(`AdvancedSchema.vue`, `FieldDetail.vue`, `store/index.ts`, `store/alterations/standard.ts`,
`composables/use-environment-sync.ts`, `components/BoSelect.vue`: prop `describedBy` cho trigger, component dùng chung
cả app; `store/types.ts` nếu cần), 33 chuỗi mới ở hai ngôn ngữ; 1 file JSON dùng chung; parity 1 suite mới;
E2E 1 spec mới; 2 file hướng dẫn sửa. Hai lượt: đo và parity, rồi web.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Check each principle in `.specify/memory/constitution.md` (v3.4.0). Mark PASS, or VIOLATION with a row in Complexity
Tracking.

- [x] I. PASS: không sửa `directus/`; file port bị sửa (`AdvancedSchema.vue`, `FieldDetail.vue`, `store/index.ts`,
  `store/alterations/standard.ts`) giữ dòng `Ported from`.
- [x] II. PASS: không DDL trên bảng `directus_*`, không bảng hay cột riêng của Backoffice, không migration. ALTER cột
  của collection người dùng đi qua `/fields` đúng như Directus làm; database vẫn dùng được với Directus 11.17.4 (FR-034,
  đo 2026-12-15 và parity).
- [x] III. PASS: không route mới, không đổi câu trả lời nào. Web chỉ gửi những request mà Directus app cũng gửi được
  (`PATCH /fields` có `type` và `schema`) và các route `/backoffice/` đã có của 030, 032.
- [x] IV. PASS: không đụng SECRET, JWT, phiên, key Redis.
- [x] V. PASS: không endpoint thêm hay đổi; vẫn có parity cho hành vi `/fields` mà feature dựa vào
  (`schema/field-type-change.test.ts`, FR-038): status, body kể cả lời báo lỗi và cấu trúc database, chạy lần lượt
  bằng `ddlScenario` của 006 (sửa sau `/speckit.analyze`: bản trước không so lời báo lỗi).
- [x] VI. PASS: không project Nx, provider hay controller mới; Vue 3 Composition API; store của bản port giữ cấu trúc.
- [x] VII. PASS: không cache trong process, không state mới; vendor đọc từ câu trả lời của API theo từng phiên app.
- [x] VIII. PASS: không biến env mới.
- [x] IX. PASS: comment "DR"; chuỗi giao diện và tài liệu không có chữ Directus (`check-brand`).
- [x] X. PASS: D-234 ghi ở spec, chủ dự án kiêm tech lead duyệt 2026-12-15; coverage FE ≥ 60%; không email.
- [x] XI. PASS: không SAML, websocket, AI; đổi tên field, khóa chính, field quan hệ ở ngoài phạm vi.
- [x] XII. PASS (Q-59 duyệt 2026-12-15, bốn câu theo đề xuất): đã đọc `design-system/README.md`, `qa/handoff-checklist.md`,
  `docs/component-specs.md` (quy ước hint `:20`, Select `:136`, Alert `:209`, Modal `:257`, Tooltip `:326`, Q-27
  `:1774`, Q-48 `:2092`), `docs/layout-patterns.md` (đề mục và phần Drawer `:391`). Bốn điểm chưa có recipe ghi thành
  câu hỏi mở Q-59 ở [contracts/web.md](./contracts/web.md), không tự chọn. [Unverified: các phần khác của
  `layout-patterns.md` chưa đọc lại ở lần này; lượt web đọc trước khi code.]

**Re-check sau Phase 1**: I–XII không đổi, không vi phạm. X và XII: chủ dự án duyệt D-234, Q-59 và bảng "Điểm chủ dự án
duyệt" bên dưới ngày 2026-12-15.

## Project Structure

### Documentation (this feature)

```text
specs/041-field-type-change/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (R1–R15, số đo lượt 1 ghi thêm ở cuối)
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output: web.md, tests.md (không api.md: không route mới)
├── checklists/          # requirements.md, data-safety.md, api-compat.md, a11y.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

Không có `data-model.md`: feature không thêm bảng, cột hay thực thể lưu trữ.

### Source Code (repository root)

```text
tests/fixtures/field-type-change/
└── pairs.json (mới)                                                # bảng cặp kiểu theo vendor (R1)
apps/web/src/
├── composables/use-environment-sync.ts (+ test)                    # giữ thêm vendor của câu trả lời (R2)
├── components/BoSelect.vue (+ .test.ts, .browser.test.ts)          # prop describedBy cho trigger (contracts/web.md)
├── modules/settings/routes/data-model/field-detail/
│   ├── type-change/ (mới)
│   │   ├── pairs.ts (+ pairs.test.ts)                              # bảng TS, targetsFor; test so với pairs.json
│   │   ├── use-type-change.ts (+ .test.ts)                         # lý do khóa, kiểu đích, lengthEditable (R2)
│   │   ├── payload.ts (+ .test.ts)                                 # typeChangePayload (R3, R4, R5)
│   │   ├── index-plan.ts (+ .test.ts)                              # index bỏ trước, tạo lại, bỏ hẳn (R6)
│   │   └── TypeChangeDialog.vue (+ .browser.test.ts)               # hộp xác nhận (Q-59)
│   ├── advanced/AdvancedSchema.vue (+ test)                        # ô Type, ô Length, dòng lý do khóa
│   ├── FieldDetail.vue (+ .test.ts, .browser.test.ts)                   # mở hộp, giữ drawer khi lỗi, lỗi trong drawer
│   └── store/
│       ├── index.ts (+ index.test.ts)                              # pendingTypeChange, save ném lỗi khi đổi kiểu
│       └── alterations/standard.ts (+ ../alterations.test.ts)      # field đã có: default null, interface/display null
├── lang/overlay/en-US.ts, vi-VN.ts                                 # chuỗi mới (contracts/web.md)
└── docs/content/guides/data-model.md, content/en/guides/data-model.md, content/images (+ en)   # mục mới, ảnh
apps/web-e2e/src/
├── settings-data-model-field-type.spec.ts (mới)                    # ba cấu hình
├── docs-shots/data-model.shots.ts                                  # ảnh hộp xác nhận
└── helpers/allowed-paths.ts                                        # kiểm, thêm nếu thiếu
tests/parity/src/
├── suite.ts                                                        # + schema/field-type-change.test.ts
├── ../accepted-differences.ts                                      # + mục `doc` của D-234
└── schema/field-type-change.test.ts (mới)                          # dùng ddlScenario của schema-management (006)
design-system/docs/component-specs.md                               # Q-59 (sau khi duyệt); mục Select: describedBy
docs/speckit/041-field-type-change.md, SPECKIT-GUIDE.md, CLAUDE.md  # trạng thái 041 (khi feature xong)
```

**Structure Decision**: không project Nx, lib, provider, controller hay route mới. Phần mới của web gom vào một thư mục
`type-change/` cạnh store của field detail; các file port chỉ nhận vài dòng gọi sang thư mục đó. Nhánh 2 và 3 của R6
(bỏ và tạo lại index) chỉ viết nếu số đo M1 cần; nhánh 1 thì `index-plan.ts` chỉ còn phần index bị bỏ hẳn.

**Agent context**: plan không thêm công nghệ; Spec Kit 1.5.0 không tự cập nhật `CLAUDE.md`. Dòng 041 của `CLAUDE.md`
viết khi feature xong, như các feature trước.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm.

## Điểm chủ dự án duyệt (cùng lượt duyệt D-234 và Q-59)

**Duyệt 2026-12-15** (chủ dự án kiêm tech lead và design owner): "Duyệt theo đề xuất" cho cả mười hai điểm, gồm D-234,
recipe Q-59 (bốn câu) và bảng chuỗi. Cột "Đề xuất của plan" là điều lượt implement làm. Các điểm 2, 7, 8, 9 còn điều
kiện dừng theo số đo lượt 1: số đo khác giả thuyết thì dừng và hỏi lại.

| # | Điểm | Đề xuất của plan | Phương án khác |
|---|------|------------------|----------------|
| 1 | Mã khác biệt | D-234 (giao diện, loại `doc`); một mục `doc` trong `accepted-differences.ts` như các feature trước, không mục `http` (sửa khi rà checklist: bản đầu ghi "không mục nào" là sai với quy ước) | Thêm D-234.1 nếu M1 buộc sửa API (dừng và hỏi trước) |
| 2 | **P-1**: web không phân biệt được MariaDB, MySQL 5.7 với MySQL 8 (API báo chung `mysql`), trong khi FR-004 ghi MariaDB là chưa đo (R2) | Lượt 1 đo 156 cặp trên `maria` và `mysql5` (M9); giống MySQL 8 thì dùng chung danh sách và sửa FR-004; khác thì dừng. **Kết quả 2026-12-15**: cùng nhóm ở mọi cặp (MariaDB khác mã lỗi ở `string`, `text` sang `float`; MySQL 5.7 cần `explicit_defaults_for_timestamp=1` cho Directus); chủ dự án chọn (a) (D3): dùng chung danh sách `mysql`, FR-004 bỏ MariaDB | Thêm phiên bản database vào một câu trả lời của API (sửa API); hoặc khóa toàn bộ vendor `mysql` |
| 3 | **P-2**: ô precision và scale của field `decimal`, `float` đã có hiện đã sửa được như Directus app, không hộp xác nhận (R14) | Giữ nguyên, ngoài phạm vi 041 | Cho hộp xác nhận của 041 gồm cả đổi precision và scale (mở rộng phạm vi) |
| 4 | Nguồn vendor (điểm chờ 3 của spec) | Câu trả lời của `GET /backoffice/sync`, giữ trong `useEnvironmentSync` (R2) | `GET /backoffice/status` (nặng, 040 không cho dùng làm probe) |
| 5 | Lần lưu lỗi khi đang đổi kiểu (R7) | Drawer mở, lỗi hiện trong drawer; lần lưu không đổi kiểu giữ hành vi cũ (đóng drawer, hộp lỗi chung) | Mọi lần lưu lỗi đều giữ drawer (đổi hành vi của form field ngoài 041) |
| 6 | Interface và display không hợp kiểu mới (R5) | Gửi `null` cùng options; field về interface mặc định của kiểu cho tới khi admin chọn | Bắt admin chọn interface mới trước khi lưu |
| 7 | Index (R6) | Theo số đo M1: giữ nguyên, hoặc web bỏ và tạo lại bằng route có sẵn; trigram trên kiểu không phải chuỗi bị bỏ hẳn sau khi xác nhận | Sửa API để tự tạo lại (D-234.1) |
| 8 | SQLite, đích `timestamp` (R5) | Web gửi `special: ['cast-timestamp']`; nếu M7 không đọc lại `timestamp` thì dừng | Bỏ `date` sang `timestamp` khỏi danh sách SQLite |
| 9 | Field NOT NULL (điểm chờ 5) và ô Length trên SQLite (điểm chờ 8) | Mở, nếu M4 và M5 đo thấy dữ liệu đúng; sai thì khóa trường hợp đó và báo | Khóa sẵn |
| 10 | Recipe Q-59 (contracts/web.md, bốn câu hỏi mở) | Theo cột đề xuất của từng câu | Chọn khác ở từng câu |
| 11 | Bảng chuỗi en-US, vi-VN (contracts/web.md) | 33 key tiền tố `type_change_` (35 sau D1, 2026-12-15: thêm hai câu `*_timezone`; lời `type_change_indexes_dropped` sửa theo D2) | Tên khác |
| 12 | Chia lượt (R15) | Hai lượt: đo và parity, rồi web; dừng giữa hai lượt nếu số đo khác giả thuyết | Một lượt |

## Sửa câu chữ spec khi `/speckit.plan` (2026-12-15)

- **FR-015** (R14): precision và scale của field `decimal`, `float` đã có hiện không khóa (như Directus app); 041 không
  đổi hành vi đó. Bản đầu ghi "vẫn khóa" là sai với code.
- **FR-016, FR-017** (R4, R5, R14): "như ở form tạo field" chỉ đúng cho special và interface; bỏ display và xóa giá trị
  mặc định là hành vi của 041 cho field đã có; form tạo field không đổi.

## Bổ sung khi rà checklist (2026-12-15, chủ dự án trả lời bốn câu)

Ba checklist `checklists/data-safety.md`, `api-compat.md`, `a11y.md` được rà theo yêu cầu của chủ dự án; spec,
contracts và research sửa trong cùng lần. Điểm làm đổi việc phải làm:

- Thêm ba phép đo M11 (đích `string`, giá trị dài hơn độ dài), M12 (chuỗi giữ nhiều thông tin hơn kiểu đích), M13 (lần
  lưu có cả đổi kiểu bị từ chối và thuộc tính khác); bảng "kết quả nào thì dừng" cho M1–M13 ở research R10. Cặp mà M11,
  M12 đo thấy mất dữ liệu không báo chuyển sang nhóm 3, không cần hỏi lại.
- Hộp xác nhận: cảnh báo cắt chuỗi khi đích là `string` với độ dài dưới 255 (FR-014); dòng interface hoặc display bị
  bỏ (FR-016).
- Không có câu trả lời (hết thời gian chờ, mất kết nối): drawer mở, báo chưa rõ kết quả, đọc lại field (FR-031).
- Field alias có dòng lý do (FR-002). Thông báo index chưa tạo lại ở lại tới khi admin đóng (FR-027).
- Field sắp xếp, field archive, field tên collection của m2a: không khóa, ghi vào tài liệu (FR-037).
- Parity: so thêm mã lỗi; ca ghi ở app kia; ca request như giao diện gửi; một ca GraphQL; dữ liệu mẫu nằm trong test.
- Một mục `doc` của D-234 trong `tests/parity/accepted-differences.ts`.

## Sửa sau `/speckit.analyze` (2026-12-15, chủ dự án: "Áp, IN2 theo A")

- Parity so toàn bộ câu trả lời kể cả lời báo lỗi và cấu trúc database, chạy lần lượt với cùng tên bằng `ddlScenario`
  của 006 (FR-038, R11, contracts/tests.md); bản trước không so lời báo lỗi, trái Nguyên tắc V.
- Luật dừng (phương án A): chỉ cặp M11, M12 mất dữ liệu không báo tự chuyển sang nhóm 3; mọi kết quả khác bảng ở cặp
  khác, kể cả khi lộ ra lúc viết parity, thì dừng (FR-009, R10).
- `components/BoSelect.vue` (prop `describedBy`) nằm trong phạm vi; `FieldDetail.browser.test.ts` mới cho lỗi trong
  drawer, lỗi "chưa rõ kết quả" và toast index chưa tạo lại (SC-008).
- Kiểm FR-035 khi đóng lượt bằng `git diff --cached --name-only -- apps/api directus` (file `apps/api/project.json` là
  thay đổi cục bộ của chủ dự án, không stage).
