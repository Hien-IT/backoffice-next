# 015: Module Files và Users

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-16 (bốn lượt). Thư mục: `specs/015-files-users-modules/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/015-files-users-modules và đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Module Files: thư viện file theo thư mục, tải lên (kéo thả, nhiều file, từ URL), xem trước, sửa metadata, chỉnh sửa ảnh (cắt, xoay), di chuyển và xóa, lọc và tìm kiếm. Module Users: danh sách user theo role, tạo user, mời user (không gửi email), sửa hồ sơ, đổi role và policy, khóa user, tạo static token, bật tắt TFA. Luồng và quyền giống Directus. Tham chiếu directus/app/src/modules/files và users. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: các luồng chính của hai module chạy giống Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Tập trung: TUS, chỉnh ảnh, interface _system của màn user, mời user không gửi email.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 015: route /files (thư viện theo folder, cây folder trong sub-menu, folder card, upload, TUS qua tus-js-client 4.3.1, màn file) và /users (danh bạ theo trạng thái và role, mời không gửi email, màn user với sáu interface _system); ImageEditor dùng chung trên cropperjs 1.6.2; E2E files-*/users-* ba cấu hình, payload suite files/users, so pixel ảnh đã sửa.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5; Lượt 3 = Phase 6, 7; Lượt 4 = Phase 8 đến 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Lượt 2 (Phase 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Lượt 3 (Phase 6, 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/015-files-users-modules khi chạy script .specify. Lượt 4 (Phase 8 đến 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 013 (đưa vào spec 015): làm interface `_system` của `directus_users` (`system-language`, `system-theme`,
`system-theme-overrides`, `system-mfa-setup`, `system-token`, `system-input-password`, D-57) và trình chỉnh ảnh
(`image-editor.vue`, `PATCH /files/:id` multipart) dùng chung cho màn file và nút chỉnh ảnh của interface `file-image`
(D-59).

Ghi chú từ 014 (đưa vào spec 015): `/content/directus_users` và `/content/directus_files` (và item của chúng) đang
chuyển hướng sang `/users`, `/files` là khung module của 012 (D-72, `checkForSystem` trong
`apps/web/src/modules/content.ts`, bảng `accessibleSystemCollections` của `utils/get-item-route.ts`); 015 thay khung
bằng màn thật, giữ route. Danh sách file và user dùng lại phần đã có của 014: năm layout (`src/layouts`, `use-layout`),
`SearchInput` + `system-filter`, preset/bookmark (`use-preset`), panel chi tiết (`components/sidebar/*`: layout,
xuất/nhập, revisions, comments, shares), `DrawerCollection` theo layout của preset, `DrawerBatch`, recipe nháp Q-2 đến
Q-12 của `component-specs.md` và §8–§10 của `layout-patterns.md` (chờ design owner duyệt ở 014). `CardsHeader` bỏ
`extraSelection` và `Cards` bỏ slot `prepend` (chỉ module Files dùng): 015 thêm lại. Interface `_system` còn lại của 015
như ghi chú 013 (D-57).
