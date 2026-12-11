# 016: Module Settings

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-17 (năm lượt, 953c64b). Thư mục: `specs/016-settings-module/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/016-settings-module và đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Module Settings cho admin, giống Directus: data model (tạo và sửa collection, field, relation, sắp xếp và nhóm field, cấu hình interface và display, điều kiện, validation), roles và policies (gán quyền theo collection, action, field, điều kiện lọc), cài đặt dự án (tên, logo, màu, theme, ngôn ngữ, bản đồ, giới hạn file), presets và bookmarks, translations, thông tin hệ thống. Tham chiếu directus/app/src/modules/settings. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: data model và quyền tạo trên app mới dùng được ngay trên Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Tập trung: drawer field, ma trận quyền, màn chưa có mẫu, các link từ Content và Users.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 016: /settings/{data-model,roles,policies,project,appearance,presets,translations} port từ directus/app/src/modules/settings (store field-detail + 10 alteration, ma trận system-permissions, ExtensionOptions), 18 interface _system còn lại, helper ghi trên store collections/fields/relations, dữ liệu quyền tĩnh đồng bộ từ Directus (web:sync-permissions-data); E2E settings-* ba cấu hình, bộ dùng chéo trên Directus app.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Xếp task theo 5 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5; Lượt 3 = Phase 6; Lượt 4 = Phase 7, 8; Lượt 5 = Phase 9, 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Lượt 2 (Phase 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Lượt 3 (Phase 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Lượt 4 (Phase 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 5:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/016-settings-module khi chạy script .specify. Lượt 5 (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 013 (đưa vào spec 016): làm form options của interface và display (`options` trong `index.ts` của 013 giữ sẵn
dữ liệu; `list` và `map` có options dạng component, D-56) và các interface `_system` còn lại (D-57, trừ
`system-mcp-prompts-collection-validation` vì AI, D-41).

Ghi chú từ 014 (đưa vào spec 016): các link của Content đang trỏ khung Settings của 012 (D-71) và phải mở được màn thật
với đúng route: menu bookmark role/global ở cây collection mở `/settings/presets/:id` (`NavigationBookmark.vue`), nút
"tạo collection" (admin, chưa có collection) mở `/settings/data-model/+` (`ContentNavigation.vue`, `NoCollections.vue`),
menu chuột phải "sửa collection" mở `/settings/data-model/:collection`. Chuyển hướng D-72 của 016: `directus_settings` →
`/settings/project`, `directus_collections` → `/settings/data-model`, `directus_roles` → `/settings/roles`,
`directus_presets` → `/settings/presets`, `directus_translations` → `/settings/translations`, `directus_flows` →
`/settings/flows` (`utils/get-item-route.ts`). Interface `_system` còn lại (D-57) trừ hai cái 014 đã làm
(`system-filter`, `system-input-translated-string`, D-73); màn presets của Settings dùng lại `system-filter`, layout
options và `BookmarkAdd` của 014.

Ghi chú từ 015 (đưa vào spec 016): menu "sửa role" của cây role ở module Users (admin, chuột phải và nút dòng) trỏ
`/settings/roles/:id` (D-85, `modules/users/components/UsersNavigation.vue`), phải mở màn role thật. Sáu interface
`_system` của màn user đã có (`system-language`, `system-input-password`, `system-token`, `system-mfa-setup`,
`system-theme`, `system-theme-overrides`); 016 làm phần còn lại của D-57. Màn cài đặt dự án dùng lại `system-theme` và
`system-theme-overrides` (dữ liệu theme tĩnh `apps/web/src/theme/theme-presets.json`, sinh bằng `web:sync-themes`).
