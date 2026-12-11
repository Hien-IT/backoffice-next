# 020: Extensions

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-22 (100/100 task, CI 39736093957). Thư mục: `specs/020-extensions/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/020-extensions và đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Hỗ trợ extension của Directus 11.17.4 trên API mới và app web mới: extension đã build cho Directus chạy được mà không cần build lại. Gỡ D-37, phần extensions của D-45, phần Extensions/Marketplace của D-93. Loại trong phạm vi: interface, display, layout, module, panel, hook, endpoint, operation, bundle; ngoài phạm vi: theme. API: port directus/api/src/extensions (manager, get-extensions, sync, installation, sandbox, wrap-embeds); nạp hook (filter, action, init, schedule, embed), endpoint, operation với cùng context như Directus (services, database, getSchema, env, logger, emitter...); env EXTENSIONS_PATH, EXTENSIONS_LOCATION, EXTENSIONS_MUST_LOAD, EXTENSIONS_AUTO_RELOAD, EXTENSIONS_SANDBOX_MEMORY, EXTENSIONS_SANDBOX_TIMEOUT; extension sandboxed chạy trong isolated-vm; /extensions trả schema thật, PATCH bật tắt, cài gỡ từ registry (bỏ 503), GraphQL extensions và update_extensions_item theo cùng hành vi. Nhiều instance (compose N replica, k8s nhiều pod, HPA): mọi node trong pool, cả Directus lẫn Backoffice, nạp cùng một bộ extension; bắt buộc EXTENSIONS_LOCATION khi chạy nhiều replica và Helm kiểm tra lúc install; reload qua kênh bus chung extensions.reload (cùng payload partialSync, origin); hook schedule dùng cùng tên lock <tên>:<index> với Directus; pod chỉ ready sau khi sync và nạp xong. Web, tương thích hoàn toàn: nạp /extensions/sources/index.js, đăng ký lúc chạy vào registry interface, display, layout, module, panel, operation; shim toàn bộ 77 component toàn cục v-* (directus/app/src/components/register.ts), PrivateView, PublicView, SharedView, 7 directive toàn cục, inject useStores, useApi (AxiosInstance), useSdk, useExtensions, shared deps vue, vue-router, vue-i18n, pinia, @directus/extensions-sdk, biến CSS --theme--* ánh xạ sang token. Shim theo design-system/ (TailAdmin): bọc Bo* khi đã có, giữ đủ props, slot, emit của v-*; component chưa có thì viết mới trên Reka UI và token theme, đủ trạng thái và bàn phím theo docs/component-specs.md. Màn Settings > Extensions và Marketplace theo design-system; màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: cùng một bộ extension mẫu (mỗi loại một cái) chạy giống nhau trên Directus và app mới; hook bắn cùng event, endpoint trả cùng response, flow có operation tùy biến cho cùng kết quả; props, slot, emit của từng v-* shim khớp Directus; với BE 3 replica cộng 1 Directus (compose và kind): cài ở một node thì mọi node thấy, gỡ thì mọi node trả 404, hook schedule chạy một lần mỗi lượt, scale lên thì pod mới có extension trước khi ready.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Tập trung: shim v-*, shared dep của bundle, nhiều instance, marketplace, sandbox.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 020: port directus/api/src/extensions (manager, get-extensions, dòng settings, sync từ EXTENSIONS_LOCATION có lock theo máy, cài từ registry qua tar 7.5.19, sandbox isolated-vm, app bundle bằng rollup 4.59.0/rolldown với shared dep dạng bare specifier); 8 init event; endpoint trên app Express 4.21.2 (alias express4) gắn vào Nest Express 5; web: import map trong index.html cho vue, vue-router, vue-i18n, pinia 2.3.1, @directus/extensions-sdk; registry lúc chạy; apps/web/src/directus-shim (77 v-*, 3 view, 7 directive, 4 inject, useApi trên axios 1.15.0); 173 biến --theme--*; Settings > Extensions và Marketplace; fixtures tests/fixtures/extensions, profile extensions.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature (shim, nhiều instance, marketplace)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 6, trừ T096; Lượt 2 = Phase 7 đến 9; Lượt 3 = Phase 10 đến 12 và T096. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Lượt 1 (Phase 1 đến 6, trừ T096). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Lượt 2 (Phase 7 đến 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/020-extensions khi chạy script .specify. Lượt 3 (Phase 10 đến 12 và T096). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Quyết định của owner (2026-10-21): tương thích hoàn toàn với extension app của Directus (phương án A: shim toàn bộ
`v-*`), bỏ loại theme, bật marketplace, bật sandbox, shim theo giao diện TailAdmin (không chép CSS của Directus).

Số đo trước khi viết spec (2026-10-21, đếm bằng regex, chỉ là xấp xỉ):

| Phần extension app dùng                           | Hiện trạng apps/web                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 77 component `v-*`                                | 31 có cặp `Bo*` nhưng thiếu khoảng 160 props (nặng nhất `v-select`, `v-button`, `v-input`, `v-menu`, `v-chip`, `v-checkbox`, `v-table`); khoảng 11 đã port với tên khác (`RenderDisplay`, `RenderTemplate`, các drawer, `FieldList`...); khoảng 35 chưa có (`VList*`, `VCard*`, `VTab*`, `VSkeletonLoader`, `VTemplateInput`, `VEmojiPicker`, `Transition*`...) |
| `PrivateView`, `PublicView`, `SharedView`         | Không có component toàn cục; khung là TailAdmin (D-127, D-128)                                                                                                                                                                                                                                                                                                  |
| 7 directive (`tooltip`, `md`, `click-outside`...) | Không có directive toàn cục                                                                                                                                                                                                                                                                                                                                     |
| `useStores`, `useApi`, `useSdk`, `useExtensions`  | 14 store có đủ; `useApi` trả AxiosInstance nhưng apps/web không có axios (012 chỉ dùng `@directus/sdk`, cần owner duyệt); chưa có `useExtensions`                                                                                                                                                                                                               |
| Biến CSS `--theme--*`                             | Directus styles dùng 39 biến (chưa đếm biến sinh lúc chạy), apps/web có 3                                                                                                                                                                                                                                                                                       |
| Registry interface, display, panel, operation     | Tĩnh (013, 017, 018); cần thêm đường đăng ký lúc chạy                                                                                                                                                                                                                                                                                                           |

Ghi chú đưa vào spec và plan 020:

- Extension API phải chạy ở API mới: pool `api_pool` trong `deploy/compose/lb/shared-domain.conf` có cả Directus và
  Backoffice, và `bo_pool` của chế độ separate-domain chỉ có Backoffice. Nạp ở một phía thì hook, endpoint, operation
  lúc chạy lúc không.
- Nhiều instance: Directus đồng bộ extension từ storage `EXTENSIONS_LOCATION` về đĩa local lúc khởi động
  (`lib/sync/sync.ts`), cài gỡ thì ghi lên storage rồi publish `extensions.reload` (`manager.ts`). Không có
  `EXTENSIONS_LOCATION` thì cài từ marketplace chỉ vào một pod.
- Kết quả plan (2026-10-21, `specs/020-extensions/research.md`): machine-id trong container = sha256(hostname) nên mỗi
  pod tự sync (không có pod đọc đĩa trống), nhưng khóa không có TTL: app mới xóa khóa cũ của máy mình lúc khởi động;
  `directus_extensions` không unique nên N node khởi động cùng lúc chèn trùng: khóa Redis `extensions-settings` (R-58).
  Express 5 cho endpoint và `init` với danh sách D-139 (owner chọn B). Shared dep của bundle qua **import map** trong
  `index.html` (owner chọn D ở plan; C/D-140 của clarify bị bỏ vì manifest hỏng ở domain riêng và cross-site); `pinia`
  ghim 2.3.1. Directus 11.17.4 không có chọn phiên bản, nhãn sandbox, hộp xác nhận ở Extensions/Marketplace (spec đã
  sửa). 173 biến `--theme--*` (không phải 45). Kiểm kê 77 shim: 13 cùng hợp đồng, 30 mở rộng `Bo*`, 34 viết mới.
- Ba lượt lên `main` (clarify): API + nhiều instance (+ Settings > Extensions chỉ đọc, bật tắt) → web shim + nạp bundle
  - module → marketplace cài gỡ.
