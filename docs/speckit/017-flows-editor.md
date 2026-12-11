# 017: Trình chỉnh sửa Flows

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-17 (e61eae1). Thư mục: `specs/017-flows-editor/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/017-flows-editor và đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Admin tạo và chỉnh sửa flow bằng giao diện kéo thả như Directus: chọn trigger, thêm operation, nối nhánh resolve và reject, cấu hình từng operation, bật tắt flow, xem log các lần chạy. Nút chạy flow thủ công hiện trên trang item hoặc danh sách item. Tham chiếu directus/app/src/modules/settings/routes/flows và directus/app/src/operations. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: flow tạo ở app mới mở và sửa được trên Directus, và ngược lại.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Tập trung: canvas kéo thả và a11y, staging khi lưu, log flow.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 017: /settings/flows, /settings/flows/:primaryKey(/:operationId) port từ directus/app/src/modules/settings/routes/flows (bảng tổng quan, drawer flow 5 trigger, canvas lưới 18 px với mũi tên SVG, staging + một PATCH /flows/:id khi lưu, drawer operation với 15 operation dạng registry tĩnh src/operations, log từ /revisions); BoWorkspace/BoWorkspaceTile dùng chung với 018; canvas chỉ dùng chuột như Directus (ngoại lệ a11y); E2E settings-flows-*, payload suite flows.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1, 2, 3; Lượt 2 = Phase 4, 5; Lượt 3 = Phase 6, 7; Lượt 4 = Phase 8, 9. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Lượt 1 (Phase 1, 2, 3). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Lượt 2 (Phase 4, 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Lượt 3 (Phase 6, 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/017-flows-editor khi chạy script .specify. Lượt 4 (Phase 8, 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 016 (đưa vào spec 017): mục "Flows" của sub-menu Settings và `/settings/flows(/*)` đang là khung của 012
(D-92 của 016); `/content/directus_flows` cũng trỏ về đó (D-72). Đã có sẵn ba interface `_system` mà màn flow dùng:
`system-manual-flow-select`, `system-collections`, `system-inline-fields` (port của Directus, 016).
