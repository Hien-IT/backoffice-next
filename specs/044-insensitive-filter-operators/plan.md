# Implementation Plan: Ba toán tử lọc không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)

**Branch**: `044-insensitive-filter-operators` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/044-insensitive-filter-operators`) | **Date**: 2026-12-30 | **Spec**:
[spec.md](./spec.md)

**Input**: Feature specification from `/specs/044-insensitive-filter-operators/spec.md`

## Summary

API Backoffice nhận ba toán tử `_ieq`, `_nieq`, `_nicontains` trên field `string`, `text`, `csv`, `binary` và đường dẫn
json kiểu chữ, ở REST và GraphQL. Validation, condition và quyền import, export cũng dùng được. Rule lọc item ở
`/permissions` bị từ chối khi lưu. Mọi bộ lọc trên giao diện có ba mục mới, trừ tab rule lọc item đó. Schema, dữ liệu,
dependency và biến môi trường không đổi.

Cách làm:

- **API**: mở danh sách toán tử theo kiểu, và viết lại phần so sánh trong `operator.ts` để đổi hoa thường cả hai phía ở
  DB. Code có sẵn (cũng là cách của Directus 12) làm `Đà Nẵng` không khớp chính nó trên SQLite.
- **Rule kiểm ngoài DB**: một hàm thuần `matchesInsensitive`, dùng trong bộ kiểm Joi của API và chép sang web, chung một
  bảng ca.
- **Web**: một hàm bọc danh sách toán tử của gói npm, gọi ở một chỗ (`Nodes.vue`).
- **Directus 12 PR 28350**: chép phần danh sách, kiểu, GraphQL; sửa hoặc tự viết phần còn lại (research R14).

### Chín quyết định kỹ thuật

| # | Câu hỏi của khối lệnh | Quyết định | Chi tiết |
|---|------------------------|------------|----------|
| 1 | Danh sách toán tử theo kiểu đặt ở đâu | API: `get-filter-operators-for-type.ts` của `libs/utils`. Web: hàm bọc trong `system-filter/utils.ts`. `includeValidation` cũng trả ba toán tử | R1, R2 |
| 2 | `operator.ts` | null như `_eq`, `_neq`; số, boolean, thời điểm đổi về chữ; `%`, `_` như `_icontains`; `LOWER` cả hai phía; chỉ dùng binding | R3, R4 |
| 3 | Chặn permission | Hàm riêng, chỉ xét rule lọc item ở `/permissions`; không mở rộng hàm của D-185, D-204 | R5 |
| 4 | GraphQL | Ba field trong hai kiểu input; không cần bước đổi tên; normalizer bỏ đúng ba field trong hai kiểu đó | R6 |
| 5 | Web | Bật ở mọi bộ lọc, có prop tắt cho một tab; nhãn là khóa overlay phẳng, nối vào `operators.<tên>` khi nạp ngôn ngữ; bookmark cũ không đổi | R2, R9 |
| 6 | Số đo | Đã đo Directus trên SQLite, `LOWER` trên ba vendor, index trên Postgres 13 và 16. Còn lại cho lượt 1: Postgres và MySQL qua bộ đối chiếu, bước Condition của flow, 10 triệu dòng. Lượt 2: bookmark và condition trên app Directus | R10, R11 |
| 7 | Test | Unit, parity ba vendor, GraphQL, normalizer, E2E ba cấu hình, bảng ca chung | [contracts/tests.md](./contracts/tests.md) |
| 8 | Tài liệu | Một mục trong `content.md` và một câu ở ba trang khác, vi và en; không ảnh mới | R13 |
| 9 | Câu hỏi cho chủ thiết kế | Nhãn, câu lỗi, vị trí, gạch đầu dòng của Q-7: duyệt 2026-12-30, đều theo đề xuất | [contracts/web.md](./contracts/web.md) §5 |

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict, Node.js 22 LTS, ESM, pnpm 10.27, Nx 23; swc cho `apps/api`, Vite cho
`apps/web`.

**Primary Dependencies**: có sẵn, không thêm. API: NestJS 12, Knex 3.1, joi 18.3.1, graphql 16.12.0, graphql-compose
9.1.0. Web: Vue 3.5, Reka UI 2.8.2, Tailwind CSS 4.3, vue-i18n 11.4.19, `@directus/utils` 13.4.1.

**Storage**: DB dùng chung với Directus. Không bảng, cột, index, migration. Rule và filter nằm trong JSON sẵn có của
`directus_presets`, `directus_fields`, `directus_permissions`, `backoffice_permissions`, `directus_panels`.

**Testing**: Vitest 3.2.4 (unit, browser), bộ đối chiếu với Directus 11.17.4 (Postgres đủ bộ, MySQL và SQLite rút gọn),
Playwright 1.64.0 ở ba cấu hình.

**Target Platform**: container Linux `amd64` cho API; Chrome, Edge, Firefox, Safari cho web, từ 360px.

**Project Type**: BE (`apps/api`, `libs`), FE (`apps/web`), test (`tests/parity`, `apps/web-e2e`).

**Performance Goals**: benchmark hiện có không tệ hơn Directus quá 10% (SC-009). Ba toán tử không có ngưỡng riêng.

**Constraints**: request không dùng ba toán tử giữ nguyên câu trả lời (FR-014). Không giá trị nào vào câu lệnh ngoài
binding (FR-007). Lượt 1 đo khác spec thì dừng và báo.

**Scale/Scope**: khoảng 9 file code ở API và libs (1 mới), 13 ở web (1 mới, chưa kể chuỗi), 1 file parity mới, 1 file
E2E mới, 1 bảng ca. Bảng lớn nhất 10 triệu dòng.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitution v3.6.1.

- [x] I. PASS: không file nào trong `directus/` đổi. File port giữ dòng `Ported from DR:`; chỗ sửa ghi `Backoffice (spec
  044, D-250)`, chỗ chép từ Directus 12 ghi thêm `from DR 12 PR 28350`. Nguyên tắc I chỉ nói tới thư mục `directus/`
  (11.17.4); chép code Directus 12 là quyết định riêng của chủ dự án ngày 2026-12-30 (FR-027).
- [x] II. PASS: không DDL, migration, bảng hay cột. Dạng dữ liệu của preset, field, permission không đổi; DB vẫn dùng
  được với Directus 11.17.4.
- [x] III. PASS với D-250 đến D-250.5 ghi trong spec, chủ dự án duyệt 2026-12-30. Request không dùng ba toán tử giống
  Directus.
- [x] IV. PASS: không state trong process, không khóa hay kênh bus mới. Flow theo lịch có ba toán tử có thể lỗi khi
  Directus nhận lượt chạy: đã ghi trong spec.
- [x] V. PASS: `items/insensitive-operators.test.ts` trên Postgres, MySQL, SQLite; khối GraphQL; vendor khác chạy bổ
  sung.
- [x] VI. PASS: không service hay thư viện Nx mới; Knex; Vue 3 Composition API.
- [x] VII. PASS: không ảnh hưởng khởi động; nhiều replica như nhau.
- [x] VIII. PASS: không biến môi trường mới.
- [x] IX. PASS: chuỗi mới không có chữ "Directus"; comment dùng "DR".
- [x] X. PASS: coverage qua unit test mới; hiệu năng của request cũ không đổi; khác biệt ghi trong spec.
- [x] XI. PASS: không chạm mục ngoài phạm vi.
- [x] XII. PASS: không component, màu hay kích thước mới. Đã đọc `docs/component-specs.md` (recipe Q-7),
  `docs/layout-patterns.md`, `qa/handoff-checklist.md`. Nhãn, câu lỗi, vị trí và gạch đầu dòng của Q-7 được
  chủ thiết kế duyệt ngày 2026-12-30.

**Kiểm lại sau Phase 1**: không đổi. Các chỗ sửa spec ở cuối research.md đã áp vào spec cùng ngày.

## Project Structure

### Documentation (this feature)

```text
specs/044-insensitive-filter-operators/
├── spec.md
├── plan.md              # file này
├── research.md          # R1–R14, số đo ngày 2026-12-30
├── quickstart.md
├── contracts/
│   ├── api.md           # REST, GraphQL, permission
│   ├── validation.md    # rule kiểm ngoài DB
│   ├── web.md           # danh sách toán tử, nhãn, câu hỏi cho chủ thiết kế
│   └── tests.md
├── checklists/          # requirements.md, api-compat.md, ux.md
└── tasks.md             # /speckit.tasks tạo
```

Không có `data-model.md`: không entity, bảng hay cột mới.

### Source Code (repository root)

```text
libs/
├── types/src/filter.ts                                       # ba toán tử trong FilterOperator, FieldFilterOperator
├── system-data/src/types.ts                                  # như trên
├── utils/src/shared/
│   ├── get-filter-operators-for-type.ts                      # R1
│   ├── insensitive.ts (mới)                                  # filterText, matchesInsensitive (R4, R7)
│   ├── index.ts                                              # export
│   └── generate-joi.ts                                       # nhánh ba toán tử (R7)
└── validation/src/
    ├── utils/joi-to-error-extensions.ts                      # ba loại lỗi
    └── errors/failed-validation.ts                           # ba câu
apps/api/src/
├── database/run-ast/lib/apply-query/filter/operator.ts       # R3, R4
├── utils/validate-query.ts                                   # ba dòng case
├── services/permissions.service.ts                           # assertNoInsensitiveRowFilter (R5)
└── services/graphql/schema/read.ts                           # hai kiểu input (R6)
apps/web/src/
├── utils/validate-payload.ts (mới)                           # R8
├── components/form/utils/{validate-item,apply-conditions,joi-to-error-extensions,format-validation-structure}.ts
├── interfaces/_system/system-filter/{utils.ts,Nodes.vue,SystemFilter.vue,InputGroup.vue}
├── interfaces/_system/system-permissions/detail/PermissionsTab.vue
├── lang/{index.ts,set-language.ts}, lang/overlay/{en-US,vi-VN}.ts          # R9
└── docs/content/{guides,en/guides}/{content,data-model,roles-policies,import-export-permissions}.md
tests/
├── fixtures/insensitive-rules/cases.json (mới)               # bảng ca chung cho libs/utils và apps/web
└── parity/
    ├── accepted-differences.ts                               # D-250..D-250.5
    └── src/{suite.ts,vendors.test.ts,normalizers.ts,parity.ts}
        src/items/{insensitive-operators.test.ts (mới),json-path.test.ts}
        src/graphql/read.test.ts
        src/permissions/{invite-register,backoffice-permissions}.test.ts
        src/items/blackbox/tests/db/schema/string/index.ts   # danh sách toán tử của Directus 11 (R12)
apps/web-e2e/src/content-filter-insensitive.spec.ts (mới)
design-system/docs/component-specs.md                         # gạch đầu dòng của Q-7, sau khi duyệt
deploy/README.md, tests/parity/README.md, CLAUDE.md, SPECKIT-GUIDE.md
```

**Structure Decision**: không project Nx mới. Quy tắc so khớp ngoài DB nằm ở `libs/utils` và được chép sang `apps/web`,
vì web không dùng `@backoffice/*` (như `utils/field-compare.ts` của 028, `utils/password-rules.ts` của 035); bảng ca
chung giữ hai bản không lệch.

## Hai lượt

| Lượt | Nội dung | Điều kiện bắt đầu | Kết thúc khi |
|------|----------|-------------------|--------------|
| 1. API | Đo phần còn lại (R10, R11); `libs`; `operator.ts`, `validate-query.ts`; chặn permission; GraphQL; bộ kiểm ngoài DB ở API và bảng ca; normalizer; `accepted-differences.ts` | D-250 đến D-250.5 được duyệt (xong 2026-12-30) | unit và parity xanh trên Postgres, MySQL, SQLite; CI xanh |
| 2. Web và đóng feature | Đo trên app Directus (R11); bộ kiểm ở web, danh sách toán tử, prop tắt, nhãn, Q-7, E2E ba cấu hình, tài liệu, `deploy/README.md`, CLAUDE.md, SPECKIT-GUIDE.md | Lượt 1 xanh; câu trả lời của chủ thiết kế (xong 2026-12-30) | E2E và `docs` test xanh; spec đóng |

Phạm vi rộng hơn tài liệu 044 vì clarify thêm validation và mọi bộ lọc, nhưng vẫn vừa hai lượt: bộ kiểm ngoài DB là một
hàm và một nhánh, danh sách toán tử ở web chỉ có một chỗ gọi.

## Rủi ro

| Rủi ro | Cách giữ |
|--------|----------|
| Bộ kiểm chung `generate-joi.ts` được dùng ở validation, quyền import, flow, đăng ký; sửa sai là hỏng nhiều chỗ | Chỉ thêm nhánh cho ba toán tử; test cũ không đổi; parity validation hiện có |
| Hai bản quy tắc so khớp (API, web) lệch nhau | Bảng ca chung, kể cả rule null |
| Bộ blackbox đỏ vì lấy danh sách toán tử từ `libs/utils` | Bỏ ba toán tử khỏi danh sách của blackbox trong cùng commit |
| Chép code Directus 12 kéo theo thay đổi của toán tử có sẵn | Bảng R14 nêu phần không chép; parity của request cũ (SC-005) |
| Lọc chậm trên bảng lớn | Ghi ở trang hướng dẫn cùng số đo; index tìm kiếm của 030 giúp `_ieq` từ Postgres 14 |
| Bộ lọc lưu ở panel, interface, preset lỗi ở Directus app | D-250.1, chủ dự án đã chấp nhận; ghi ở `deploy/README.md` |

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm. D-250 đến D-250.5 là khác biệt ghi trong spec theo Nguyên tắc X, chủ dự án duyệt 2026-12-30.
