# 012: Khung app web và đăng nhập

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong. Thư mục: `specs/012-backoffice-web-shell/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/012-backoffice-web-shell và đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Xây app web quản trị mới mang tên Backoffice thay cho Directus app, giữ nguyên luồng sử dụng. Mọi chữ Directus mà người dùng thấy (tiêu đề, logo, favicon, trang đăng nhập, chuỗi dịch, tên mặc định khi project_name trống) đổi thành Backoffice. Nếu settings trong DB đã có tên dự án, logo hoặc màu riêng thì dùng các giá trị đó, giống Directus. Người dùng đăng nhập bằng email và mật khẩu, TFA, LDAP hoặc SSO (OpenID Connect, OAuth2), rồi được giữ phiên bằng refresh token. Đăng xuất, quên mật khẩu, nhận lời mời (giữ màn hình như Directus; vì hệ thống không gửi email nên hiện thêm hướng dẫn liên hệ admin), cập nhật hồ sơ, theme sáng/tối, ngôn ngữ vi-VN và en-US (dùng chuỗi dịch của Directus). Bố cục gồm thanh module bên trái, thanh điều hướng, vùng nội dung và sidebar bên phải như Directus. Các route giống Directus (/admin/content, /admin/files, /admin/users, /admin/insights, /admin/activity, /admin/settings). App chỉ gọi API theo đúng chuẩn Directus, nên chạy được với cả Directus thật lẫn API mới chỉ bằng cách đổi URL. Hỗ trợ desktop và tablet từ 768px trên Chrome, Edge, Firefox, Safari bản mới. Phần nhìn (màu, chữ, khoảng cách, bo góc, component) theo bộ design-system/ của dự án; màu, logo trong settings áp lên trên design-system như Directus (project_color tô nền logo, trang đăng nhập, trang share, favicon; theme sáng/tối tùy chỉnh trong settings đè màu tương ứng); những chỗ design-system chưa chốt (màu primary, font, màu trạng thái, theme tối) ghi thành câu hỏi mở. Tham chiếu directus/app/src (router, auth, stores, views) và design-system/. Tiêu chí chấp nhận: đăng nhập vào Directus thật và vào API mới đều chạy, điều hướng giữa các module giống Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Tập trung: màn chưa có mẫu trong design-system, branding từ settings, luồng cần email, ba cấu hình chạy (Directus, API mới, khác site).
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 012: apps/web là khung app (đăng nhập local/TFA/LDAP/SSO, chế độ session qua @directus/sdk 21.3.0 là client duy nhất; khung TailAdmin gồm sidebar, header, page header, panel chi tiết, sáu module giữ chỗ), branding từ settings trên theme design-system, chuỗi en-US/vi-VN sinh từ directus/app/src/lang bằng script commit sẵn; Reka UI 2.8.2, Tailwind CSS 4.3, @vueuse/core 14.0.0, @unhead/vue 1.11.20, qrcode 1.5.4, marked 16.4.1, dompurify; Playwright apps/web-e2e ba cấu hình (proxy tới Directus, proxy tới API mới, CORS khác site), profile web.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Xếp task theo 5 lượt commit: Đợt A = Phase 1, 2; Đợt B = Phase 3, 4, 5; Đợt C = Phase 6, 7, 8; Đợt D = Phase 9, 10; Phase 11 = Phase 11 (khung TailAdmin). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Đợt A:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Đợt A (Phase 1, 2). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt B:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Đợt B (Phase 3, 4, 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt C:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Đợt C (Phase 6, 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt D:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Đợt D (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Phase 11:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/012-backoffice-web-shell khi chạy script .specify. Phase 11 (Phase 11 (khung TailAdmin)). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú: prompt trên là bản gốc. Sau Phase 11 của 012, bố cục khung và phần nhìn theo design-system TailAdmin (D-47,
D-52 trong spec 012), không còn giống Directus app.
