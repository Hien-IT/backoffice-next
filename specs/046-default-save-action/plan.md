# Implementation Plan: Hành động mặc định của nút Save ở trang item

**Branch**: `046-default-save-action` (trên `main`, không có branch riêng; script `.specify` cần
`SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action`) | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/046-default-save-action/spec.md`

## Summary

Settings > Project có thêm một ô chọn hành động mặc định khi lưu: quay về danh sách, ở lại, hoặc tạo mới. Nút Save ở trang item của
Content chạy hành động đó và mang tên của nó; menu cạnh nút bỏ mục trùng và có thêm "Save and Quit".

Cách làm:

- **API**: một migration thêm cột `directus_settings.bo_default_save_action` và dòng `directus_fields`, cùng hai danh sách phải khai
  thêm field: danh sách field người dùng thường đọc được, và danh sách cột không bị snapshot cũ xóa. Không service, controller hay route
  nào đổi.
- **Web**: một hàm thuần chọn hành động; `ItemRoute` dùng kết quả cho việc bấm nút, tên nút và menu. `SaveOptions` có thêm một mục và
  một prop có mặc định, nên sáu trang khác dùng nó không phải sửa.
- **Chống lưu trùng** (D-252.4, thêm khi checklist): đang lưu thì bỏ qua lệnh lưu khác; nút Save của form vừa mở lại sau khi lưu rồi tạo mới tắt
  tới khi có thay đổi. Đo: hiện nay nhấn Ctrl+S hai lần tạo hai item, bấm Save trên form trống tạo item rỗng.
- **Sửa kèm**: lưu rồi ở lại một item mới mà người dùng không đọc lại được thì về danh sách. Đo: hiện nay app mở
  `/content/<collection>/undefined`, "Page Not Found", dù item đã tạo.

### Các quyết định kỹ thuật

| # | Câu hỏi của khối lệnh | Quyết định | Chi tiết |
|---|------------------------|------------|----------|
| 1 | Migration | `<ngày viết>A-add-default-save-action`; string 255, null được, không mặc định; theo mẫu của 034. Đã đo bản nháp trên Postgres, MySQL, SQLite | R1, [data-model.md](./data-model.md) |
| 2 | Người thường đọc giá trị | Thêm vào `settings-fields.yaml` và sinh lại `app-permissions-data.json` của web. Đo: chưa thêm thì họ không thấy khóa | R3 |
| 3 | Snapshot cũ | Thêm vào `BACKOFFICE_COLUMNS`. Đo: chưa thêm thì diff xóa cột | R5 |
| 4 | Ghi chú hai ngôn ngữ | Nằm ở overlay của web, trang Project gắn vào field; `note` trong DB để trống | R2 |
| 5 | Web đọc giá trị khi nào | Từ store settings, không request mới. Response cache có thể giữ giá trị cũ tới `CACHE_TTL` | R7 |
| 6 | Thiếu khóa, API Directus | Theo giá trị; không có khóa thì như chưa chọn; không hỏi API là app nào | R8 |
| 7 | Hàm chọn hành động | `modules/content/default-save-action.ts`, 12 ô, có test; chỗ duy nhất đổi `save-and-create-new` sang `save-and-add-new` | R8, [contracts/web.md](./contracts/web.md) §1 |
| 8 | Ẩn mục đang là mặc định | Prop `defaultAction` của `SaveOptions`, mặc định `save-and-quit`; không dùng `disabledOptions` như tài liệu 046 đề xuất | R9 |
| 9 | Tên nút | Theo hành động thật sự; singleton giữ "Save"; tooltip kèm phím khi có | web.md §2 |
| 10 | Ô cài đặt | Trang Project đặt chỗ bằng bản sao của field, như 034, 035 | R2 |
| 11 | Environment Sync | Không sửa. Đo: field tự vào, so và áp dụng được | R6 |
| 12 | Chuỗi | Một khóa overlay mới; ba tên hành động có sẵn | web.md §5 |
| 13 | Chủ thiết kế | Năm câu Q-67: duyệt theo đề xuất 2026-12-30 | web.md §6 |
| 14 | Test | Unit, component, trình duyệt, parity, E2E ba cấu hình | [contracts/tests.md](./contracts/tests.md) |
| 15 | Tài liệu | Mục trong `guides/content.md` vi, en; ảnh chỉ thay khi khác | R14 |
| 16 | Lưu trùng, form trống | `ItemRoute` giữ một cờ từ lúc bắt đầu lưu tới khi trang chuyển xong, bốn hàm lưu thoát khi cờ bật; một cờ làm `isSavable` chỉ xét thay đổi sau khi lưu rồi tạo mới. Không sửa `use-item.ts` | R15, web.md §2 |
| 17 | Benchmark | Không thêm: một cột trong request có sẵn | R14 |

## Technical Context

**Language/Version**: TypeScript 5.9.3 strict, Node.js 22 LTS, ESM, pnpm 10.27, Nx 23, Vite.

**Primary Dependencies**: có sẵn, không thêm: NestJS 12, Knex 3.1; Vue 3.5, Pinia, Vue Router, Reka UI 2.8.2, Tailwind CSS 4.3,
vue-i18n 11.4.19, `@directus/sdk` 21.3.0.

**Storage**: một cột mới trên `directus_settings`, một dòng mới trong `directus_fields`, qua migration riêng của Backoffice.

**Testing**: Vitest 3.2.4 (unit, browser), parity trên Postgres, MySQL, SQLite, Playwright 1.64.0 ở ba cấu hình.

**Target Platform**: API trên Linux container; web trên Chrome, Edge, Firefox, Safari, từ 360 px, chuột và cảm ứng.

**Project Type**: BE (`apps/api`, `libs/system-data`), FE (`apps/web`), test (`tests/parity`, `apps/web-e2e`).

**Performance Goals**: mở trang item không gửi thêm request nào (SC-007).

**Constraints**: khi chưa chọn cài đặt, request và điều hướng của trang item giống hệt trước; sáu trang khác dùng `SaveOptions` không
đổi; Directus app dùng được DB sau migration.

**Scale/Scope**: khoảng 2 file mới và 4 file sửa ở API và libs, 1 file mới và 5 file sửa ở web, chưa kể test, tài liệu.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitution v3.6.1.

- [x] I. PASS: không file nào trong `directus/` đổi. File port giữ dòng `Ported from DR:`; chỗ sửa ghi `Backoffice (spec 046, D-252)`,
  chỗ lấy từ PR ghi thêm `from DR 12 PR 27993` (chủ dự án cho phép 2026-12-30).
- [x] II. PASS: chỉ thêm một cột `bo_*` trên `directus_settings` và dòng `directus_fields` của nó, bằng migration riêng, chỉ `up`, chỉ
  Knex, chạy lại được. Không chạm bảng hay cột gốc. Đo: Directus 11.17.4 đọc, hiện và ghi được field; không cần cấu hình mới. Ba trên
  bảy vendor đã đo.
- [x] III. PASS: không route, status, header hay lỗi nào đổi. `GET /settings` có thêm khóa ở cả hai app (D-252).
- [x] IV. PASS: không state trong process, không khóa hay kênh Redis mới.
- [x] V. PASS: đối chiếu `GET`, `PATCH /settings` với hai loại người dùng, bootstrap, snapshot, Sync.
- [x] VI. PASS: Knex; Vue 3 Composition API; route và luồng màn hình giữ nguyên; từ 360 px.
- [x] VII. PASS: migration chạy trong `bootstrap` dưới khóa có sẵn; `start` chỉ kiểm tra.
- [x] VIII. PASS: không biến môi trường mới.
- [x] IX. PASS: comment dùng "DR"; chuỗi mới không có chữ "Directus"; tài liệu qua `check-brand`.
- [x] X. PASS: D-252 đến D-252.4 ghi trong spec, chủ dự án duyệt 2026-12-30.
- [x] XI. PASS: không chạm mục ngoài phạm vi.
- [x] XII. PASS: đã đọc `design-system/README.md`, `docs/component-specs.md` (Q-8, ô chọn), `docs/layout-patterns.md`
  (D-243), `qa/handoff-checklist.md`. Năm câu Q-67 được chủ thiết kế duyệt ngày 2026-12-30.

**Kiểm lại sau Phase 1**: không đổi. Bốn chỗ sửa spec theo số đo (cuối research.md) đã áp vào spec cùng ngày. Kiểm lại sau
`/speckit.checklist` (thêm FR-011a, D-252.4): không đổi.

## Project Structure

### Documentation (this feature)

```text
specs/046-default-save-action/
├── spec.md
├── plan.md              # file này
├── research.md          # R1–R15, số đo ngày 2026-12-30
├── data-model.md        # cột, dòng directus_fields, bảng hành động
├── quickstart.md
├── contracts/
│   ├── migration.md     # migration, quyền đọc, snapshot, Sync
│   ├── web.md           # trang item, menu, trang Project, chuỗi, Q-67
│   └── tests.md
├── checklists/          # requirements, ux, a11y, data-safety, directus-compat
└── tasks.md             # /speckit.tasks tạo
```

### Source Code (repository root)

```text
apps/api/src/
├── database/backoffice-migrations/<version>-add-default-save-action.ts (mới, kèm test)   # R1
├── database/backoffice-migrations/index.ts
├── database/validate-migrations.test.ts
└── utils/diff-kind.ts, diff-kind.test.ts                                                  # R5
libs/system-data/src/
├── app-access-permissions/settings-fields.yaml                                            # R3
└── index.test.ts
apps/web/src/
├── permissions/app-permissions-data.json (sinh lại ở lượt 1)                             # R3
├── modules/content/default-save-action.ts (mới, kèm test)                                 # R8
├── modules/content/routes/ItemRoute.vue                                                   # nút, tên, FR-007a, FR-011, FR-011a
├── components/SaveOptions.vue                                                             # R9
├── modules/settings/routes/project/ProjectRoute.vue                                       # R2
├── lang/overlay/{en-US,vi-VN}.ts
└── docs/content/guides/content.md, docs/content/en/guides/content.md
apps/web-e2e/src/
├── content-item.spec.ts, settings-project.spec.ts, settings-cross-use.spec.ts
└── content-filter-insensitive.spec.ts, extensions-app.spec.ts, payload/items.spec.ts      # tên nút
tests/parity/
├── accepted-differences.ts, README.md
└── src/{system/settings,bootstrap/cross,bootstrap/cli,deploy/backoffice-migrations,sync/diff,sync/apply}.test.ts
deploy/README.md                                                                           # migration riêng, gỡ tay
design-system/docs/component-specs.md                                                      # Q-67
CLAUDE.md, SPECKIT-GUIDE.md, ghi chú "(046: ...)" ở specs/004, specs/014, specs/016 và Q-8
```

Không chạm: `use-item.ts`, `stores/settings.ts`, sáu trang khác dùng `SaveOptions`, `apps/api/src/sync/`, mọi service và controller,
nút lưu của phiên bản.

**Structure Decision**: không project Nx mới. Hàm chọn hành động nằm cạnh module Content vì chỉ trang item dùng nó.

## Hai lượt

| Lượt | Nội dung | Điều kiện bắt đầu | Kết thúc khi |
|------|----------|-------------------|--------------|
| 1. API | Migration, hai danh sách field, test của chúng; parity; năm mã D-252 đến D-252.4 trong `accepted-differences.ts`; `deploy/README.md` | D-252 đến D-252.4 được duyệt (xong 2026-12-30) | CI xanh, gồm parity ba vendor và profile `bootstrap`, `sync` |
| 2. Web và đóng feature | Hàm chọn hành động, `ItemRoute`, `SaveOptions`, trang Project, chuỗi; unit, trình duyệt, E2E; hướng dẫn và ảnh; Q-67 vào design-system; rà spec cũ; CLAUDE.md, SPECKIT-GUIDE.md | Lượt 1 xanh; Q-67 được duyệt (xong 2026-12-30) | E2E ba cấu hình và test tài liệu xanh; spec đóng |

## Rủi ro

| Rủi ro | Cách giữ |
|--------|----------|
| Giữa hai lượt, admin thấy ô cài đặt ở cuối trang Project mà nút Save chưa theo | Chủ dự án chấp nhận 2026-12-30; làm lượt 2 ngay khi CI của lượt 1 xanh |
| Quên thêm field vào danh sách người thường đọc được: chỉ admin thấy cài đặt chạy, không có lỗi | Parity đọc bằng người chỉ có app access; E2E ca 4 |
| Admin tải lại trang thấy giá trị cũ do response cache | Hành vi có sẵn của mọi cài đặt; ghi trong FR-015, hướng dẫn và quickstart |
| Test E2E khác hỏng vì tên nút đổi | Danh sách ở R12; chạy đủ ba cấu hình trước khi đóng |
| Test đổi cài đặt của cả dự án làm hỏng test sau nó | Trả lại giá trị trong `afterAll`; `workers: 1` |
| Bấm Save thêm một lần sau khi lưu rồi tạo mới tạo item rỗng; nhấn phím tắt hai lần tạo hai item | FR-011, FR-011a; E2E ca 2 và 8 đếm số item |
| Nút Save tắt ở form vừa mở lại làm người dùng tưởng hỏng | Form trống có focus ở ô đầu; sửa một trường là nút bật; ghi trong hướng dẫn |
| Người dùng bấm Save theo thói quen và bị đưa tới form tạo mới sau khi admin đổi | Tên nút nói đúng hành động; item luôn được lưu trước khi chuyển trang |

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Không có vi phạm. D-252 đến D-252.4 là khác biệt ghi trong spec theo Nguyên tắc X, chủ dự án duyệt 2026-12-30.
