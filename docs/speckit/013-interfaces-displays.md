# 013: Bộ interfaces và displays

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong. Thư mục: `specs/013-interfaces-displays/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/013-interfaces-displays và đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. App web cần bộ interface (ô nhập dữ liệu) và display (cách hiển thị giá trị) tương đương Directus, để form và bảng hiển thị đúng theo cấu hình field trong directus_fields (interface, options, display, display_options). Interfaces: input, textarea, code, rich text HTML, markdown, block editor, hash, boolean, datetime, slider, select (dropdown, radio, checkbox, multi, icon, color, tree), tags, file, image, files, map, list (repeater), quan hệ m2o, o2m, m2m, m2a, tree view, translations, nhóm field (accordion, detail, raw, tabs), presentation (divider, header, links, notice), autocomplete từ API. Displays tương ứng. Đọc đúng options đã lưu bởi Directus, để field cấu hình ở Directus hiển thị đúng ở app mới. Tham chiếu directus/app/src/interfaces và displays. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: mọi interface và display có sẵn trong Directus đều có bản tương ứng, và đọc được cấu hình hiện có.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Tập trung: interface và display chưa có mẫu trong design-system, thư viện phải ghim theo Directus, options đã lưu.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 013: 40 interface + 18 display + system-raw-editor port từ directus/app/src/{interfaces,displays} (cùng id, type, khóa option), BoForm (port v-form), RenderDisplay/RenderTemplate, drawer item/collection/batch/files, BoUpload; thư viện ghim theo Directus 11.17.4 (tinymce 6.8.6, @editorjs/editorjs 2.31.2, codemirror 5.65.18, maplibre-gl, @mapbox/mapbox-gl-draw 1.5.1...); Vitest project unit (happy-dom) và browser (@vitest/browser, chromium, axe-core); bộ mẫu apps/web/fixtures/interfaces seed qua Directus REST.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Xếp task theo 4 lượt commit: Đợt A = Phase 1, 2, 3, 4, 8; Đợt B = Phase 5, 6; Đợt C = Phase 7, 9; Đợt D = Phase 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Đợt A:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Đợt A (Phase 1, 2, 3, 4, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt B:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Đợt B (Phase 5, 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt C:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Đợt C (Phase 7, 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt D:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/013-interfaces-displays khi chạy script .specify. Đợt D (Phase 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```
