# 014: Module Content

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-16 (bốn lượt, 91025bb). Thư mục: `specs/014-content-module/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/014-content-module và đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Người dùng duyệt và chỉnh sửa dữ liệu trong module Content giống Directus: danh sách collection theo nhóm và folder, xem item với các layout table, cards, calendar, kanban và map (nguồn tile bản đồ cấu hình được như Directus: Mapbox key hoặc tile server riêng), tìm kiếm, lọc, sắp xếp, chọn cột, lưu bookmark và preset, xuất và nhập dữ liệu, thao tác hàng loạt. Trang chi tiết item có form theo cấu hình field, điều kiện ẩn hiện field, validation, lưu và lưu tiếp, xóa, archive, sidebar revisions, comments, versions và chia sẻ. Hỗ trợ collection singleton. Chỉ hiện những gì user có quyền. Danh sách phải mượt với collection khoảng 10 triệu bản ghi (phân trang và đếm phía server). Tham chiếu directus/app/src/modules/content và layouts. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: các luồng chính của module Content trên Directus làm được tương tự trên app mới.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Tập trung: collection 10 triệu dòng, preset và bookmark dùng chung, layout chưa có mẫu, cách chia lượt.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 014: route /content, /content/:collection, /content/:collection/:primaryKey(/preview); cây collection trong sub-menu; preset và bookmark dùng chung (port use-preset); năm layout (tabular, cards, calendar trên @fullcalendar/* 6.1.19, kanban, map) sau wrapper use-layout; search + system-filter; trang item trên BoForm với use-item, versions, sidebar chi tiết, live preview (@directus/vue-split-panel 0.8.9); @json2csv/plainjs 7.0.6 + file-saver 2.0.5; E2E content-*.spec.ts ba cấu hình, bộ so payload với Directus app, benchmark web hằng tuần trên seed 10 triệu dòng.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 5; Lượt 2 = Phase 6; Lượt 3 = Phase 7; Lượt 4 = Phase 8 đến 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Lượt 1 (Phase 1 đến 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Lượt 2 (Phase 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Lượt 3 (Phase 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/014-content-module khi chạy script .specify. Lượt 4 (Phase 8 đến 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 013 (đưa vào spec 014): 013 chỉ làm component (form, interface, display, drawer), không có màn hình. 014
nhận: màn item `/content/:collection/:primaryKey` dùng `BoForm`, lưu item, hỏi `unsaved_changes` (FR-084 của 013); E2E
ba cấu hình và so payload ghi với Directus app trên bộ mẫu `apps/web/fixtures/interfaces` (dùng lại script seed); drawer
chọn item theo layout của preset và bộ lọc nâng cao (D-58); màn revisions, versions và chế độ so sánh (D-55); nội dung
module Content (D-40); sự kiện "flow đã chạy" của `header` để nạp lại item.
