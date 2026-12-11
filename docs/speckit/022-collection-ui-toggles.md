# 022: Ẩn hiện ô tìm kiếm, Import, Export theo collection, migration riêng

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đã xong. Ba lượt trên `main` (`a948e3f0`..`173403ae`), 46/46 task, CI 40308977164 xanh, parity-matrix 40320127600 và benchmark-web 40320123598 xanh; D-179..D-182 đã duyệt (D-182: tiêu đề card ba toggle chỉ ở web). Chủ dự án 2026-10-26: MySQL tạm bỏ khỏi CI rồi bật lại cùng ngày. Kết quả từng lượt ở `research.md` "Kết quả lượt 1/2/3". Thư mục: `specs/022-collection-ui-toggles/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác). Bước 0 chạy
trước `/speckit.plan`.

**0. `/speckit.constitution`**

Feature 022 trái với Nguyên tắc II ("KHÔNG ĐƯỢC thêm bảng, cột hay migration hệ thống riêng của Backoffice") và VII ("bootstrap không có lock, như Directus"). Chạy prompt sau trước `/speckit.plan` của 022, rồi cho tech lead duyệt. Đã chạy ngày 2026-10-26: constitution 3.2.0, theo yêu cầu của chủ dự án (kiêm tech lead).

```text
/speckit.constitution Sửa constitution 3.1.0 thành 3.2.0 (MINOR: thêm ngoại lệ vào Nguyên tắc II và VII) cho feature 022: Backoffice có migration riêng để thêm cấu hình mà Directus không có, bắt đầu bằng ba cột ẩn hiện ô tìm kiếm, Import, Export trên directus_collections. Lý do: chủ dự án cần nhiều migration riêng về sau và không muốn đụng vào Directus đang chạy chung DB.

II. Dùng chung database với Directus (thêm các ý sau, giữ nguyên các ý còn lại)
- Backoffice được có bộ migration riêng. Trạng thái ghi trong bảng hệ thống backoffice_migrations (version, name, timestamp, cùng dạng directus_migrations); Backoffice coi bảng này là collection hệ thống như directus_migrations. Backoffice không ghi, không xóa dòng nào trong directus_migrations; Directus không cần file, biến môi trường hay cấu hình mới.
- Migration riêng chỉ được: tạo bảng tiền tố backoffice_; thêm cột tiền tố bo_ vào bảng directus_*; thêm dòng directus_fields của các cột đó. Không được sửa, xóa bảng hay cột gốc của Directus.
- Mỗi migration riêng chỉ có up, chỉ dùng knex, chạy được trên 7 vendor, chạy lại được trên DB đã có thay đổi của nó. Không có down và không có lệnh CLI riêng; rollback làm tay trên DB.
- bootstrap chạy migration riêng còn thiếu trên mọi vendor, sau khi migration Directus đã đủ (sửa D-145 của 021: Backoffice vẫn chỉ cài và migrate Directus trên Postgres, SQLite). Lúc start, migration riêng thiếu hoặc lạ thì dừng và báo rõ, như migration Directus.
- DB do Backoffice tạo vẫn dùng được với Directus 11.17.4 và ngược lại; Directus chỉ thấy thêm cột bo_* và bảng backoffice_* (bảng chưa quản lý trong Data Model). GET /collections của hai app khác nhau ở các bảng backoffice_* (ghi thành khác biệt).

VII. Triển khai đa instance
- Thêm ngoại lệ cho "bootstrap không có lock, như Directus": migration riêng của Backoffice chạy dưới lock dùng chung (Redis khi có cấu hình Redis), mỗi lúc một process; migration Directus trong bootstrap vẫn không có lock.

Giữ nguyên V (test đối chiếu so dump DB, bỏ qua bảng backoffice_*, cột bo_* và dòng directus_fields của chúng).

Cập nhật Sync Impact Report, .specify/templates/plan-template.md (dòng II, VII) và SPECKIT-GUIDE.md (prompt nguồn mục II, VII).
```

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/022-collection-ui-toggles và đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Ẩn hiện ô tìm kiếm, Import, Export theo từng collection trong module Content của Backoffice, kèm bộ migration riêng của Backoffice. Dữ liệu: thêm ba cột vào directus_collections: bo_show_search, bo_show_import, bo_show_export, boolean, mặc định true, cho phép null; null hoặc chưa có cột thì hiểu là hiện (như hiện nay). Admin sửa ba cài đặt trong form collection của Settings > Data Model; nhãn en-US, vi-VN lấy từ ba dòng directus_fields (interface boolean, width half), nên Backoffice và Directus app cùng hiện ba toggle. Cài đặt áp dụng cho mọi người dùng, kể cả admin. Ô tìm kiếm: khi bo_show_search tắt, trang /content/:collection chỉ ẩn ô nhập từ khóa, giữ nút bộ lọc (cùng popover, cùng badge số bộ lọc); không gửi từ khóa lấy từ preset, bookmark hay URL; preset giữ nguyên; bộ lọc vẫn áp dụng. Import, Export: khi bo_show_import tắt, mục Import/Export của detail panel không có phần import (chọn file, chạy nền, nút Import); khi bo_show_export tắt, không có nút Export và link tải CSV của trang hiện tại; cả hai tắt thì không có mục. Chỉ là giao diện: API search, export, /utils/import, /utils/export không đổi, quyền vẫn do permission. Phạm vi: chỉ trang collection của Content; DrawerCollection, module khác và Directus app không đổi. Migration riêng: thư mục riêng apps/api/src/database/backoffice-migrations (không chung 101 migration port từ Directus), trạng thái trong bảng hệ thống backoffice_migrations cùng dạng directus_migrations; không ghi directus_migrations. bootstrap tạo bảng nếu chưa có rồi chạy migration riêng còn thiếu, trên mọi vendor, sau khi migration Directus đã đủ, dưới lock dùng chung (Redis khi có cấu hình) để nhiều replica khởi động cùng lúc chỉ một process chạy; migration Directus chưa đủ thì không chạy. Mỗi migration chỉ có up, chỉ dùng knex, chạy được trên 7 vendor, chạy lại được; không có down, không có lệnh CLI riêng. Lúc start, migration riêng thiếu hoặc lạ thì dừng và báo rõ. Backoffice coi backoffice_migrations là collection hệ thống như directus_migrations (danh sách collection hệ thống của API, ẩn, không truy cập qua /items, nhóm hệ thống ở Data Model, không vào snapshot). Migration đầu tiên 20261026A thêm ba cột và ba dòng directus_fields. Chạy song song: Directus 11.17.4 trên cùng DB không cần file, biến môi trường hay cấu hình mới; khởi động, đăng nhập, đọc ghi collection, snapshot/diff/apply, migrate:latest|up|down như trước; GET /collections và GET /fields/directus_collections của hai app giống nhau trừ backoffice_migrations (Directus trả meta null); Directus thấy ba cột (ba toggle không có tác dụng ở Content của Directus app) và bảng backoffice_migrations trong danh sách bảng chưa quản lý. Ghi thành khác biệt D-179 (giao diện Content), D-180 (migration riêng), D-181 (backoffice_migrations là collection hệ thống). Test: unit cho ẩn hiện và bộ chạy migration; E2E Content ba cấu hình với admin và user thường; profile bootstrap chạy migration, chạy lại, ba replica cùng lúc, so dump với Directus bỏ qua backoffice_migrations, cột bo_* và dòng directus_fields của chúng; bộ đối chiếu, blackbox collections/fields/schema trên DB đã migrate; vendor khác chạy hằng đêm.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Bỏ qua được: 10 câu đã chốt với chủ dự án ngày 2026-10-26.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 022 có cả BE và FE. BE: bộ chạy migration riêng là file mới apps/api/src/database/backoffice-migrations/index.ts (danh sách import tĩnh, không readdir) và run.ts (chỉ latest trên backoffice_migrations, tạo bảng nếu chưa có, chạy trong useLock().usingLock('backoffice-migrations', ...) của apps/api/src/lock (redlock khi có Redis, local khi không), đọc lại bảng sau khi lấy lock, flushCaches(true) sau khi chạy như run.ts của Directus); không sửa migrations/run.ts và 101 file port (port.test.ts giữ nguyên); không thêm lệnh CLI. Nối vào cli/commands/bootstrap/index.ts (cuối nhánh Postgres/SQLite, và nhánh vendor D-145 khi migrationsValid), database/validate-migrations.ts (kiểm tra thêm backoffice_migrations: thiếu hoặc lạ thì dừng). backoffice_migrations là collection hệ thống: thêm vào libs/system-data/src/collections/collections.yaml (hidden) và sửa isSystemCollection của libs/system-data (đang chỉ nhận tiền tố directus_) và của apps/web/src/stores/collections.ts. Migration 20261026A: hasColumn trước khi thêm cột, kiểm tra dòng directus_fields trước khi insert. FE: prop showSearch cho components/SearchInput.vue (giống showFilter: ẩn nút search, input, nút xóa; pill w-11; activate không mở khi tắt); prop showImport, showExport cho components/sidebar/ExportSidebarDetail.vue (phần import đang ở v-if="createAllowed", phần export gồm nút Export và link CSV); modules/content/routes/CollectionRoute.vue đọc meta.bo_show_search, meta.bo_show_import, meta.bo_show_export (!== false), activeSearch thay search cho layout wrapper và ExportSidebarDetail, v-if="showImport || showExport" cho ExportSidebarDetail. Test: dump của profile bootstrap (tests/parity/src/bootstrap) và cli.test.ts bỏ qua phần của Backoffice; bộ đối chiếu collections bỏ qua backoffice_migrations; test migration chạy trên SQLite in-memory.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. requirements: kiểm yêu cầu migration riêng và ba toggle
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5, 6; Lượt 3 = Phase 7. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Lượt 2 (Phase 5, 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/022-collection-ui-toggles khi chạy script .specify. Lượt 3 (Phase 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Quyết định của owner (2026-10-26):

| Câu hỏi                              | Chốt                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Tạo cột bằng cách nào                | Migration riêng của Backoffice (không tạo qua API fields)                                |
| Bảng theo dõi migration              | `backoffice_migrations` riêng: nhiều migration về sau, không đụng Directus cũ            |
| Tắt ô tìm kiếm thì ẩn gì             | Chỉ ô nhập từ khóa, giữ nút bộ lọc                                                       |
| Admin có bị ẩn không                 | Có, ẩn với mọi người                                                                     |
| Import và Export                     | Hai cài đặt riêng: `bo_show_import`, `bo_show_export`                                    |
| Tắt Export thì link CSV của trang    | Ẩn theo                                                                                  |
| DrawerCollection                     | Không theo cài đặt, chỉ trang Content                                                    |
| Nhiều replica khởi động cùng lúc     | Lock qua Redis                                                                           |
| Lệnh CLI cho migration riêng         | Không có, chỉ chạy trong `bootstrap`; không có down                                      |
| `backoffice_migrations` ở Data Model | Backoffice coi là bảng hệ thống như `directus_*` (D-181); Directus vẫn thấy chưa quản lý |

Ghi chú đưa vào spec và plan 022 (đọc code ngày 2026-10-26, chưa chạy thử):

- Directus nạp schema chỉ đọc 5 cột của `directus_collections` (`directus/api/src/utils/get-schema.ts:129-131`), nên cột
  thêm không ảnh hưởng schema cache. `GET /collections` đọc bảng qua ItemsService không giới hạn field
  (`services/collections.ts:319-329`), nên `meta` có ba khóa mới; quyền app-access đọc với `fields: ['*']`.
- Lý do không ghi `directus_migrations`: `migrate:down` của Directus báo `Couldn't find migration` khi dòng chạy cuối
  không có file (`database/migrations/run.ts:97-106`); `migrate:up` một bước có thể bỏ qua migration Directus có version
  nhỏ hơn (`run.ts:61-72`).
- Bảng không có dòng `directus_collections`: API trả về với `meta: null` (`services/collections.ts:382-391`), Data Model
  của Directus app liệt kê (`app/src/modules/settings/routes/data-model/collections/collections.vue:108`), snapshot bỏ
  qua (`utils/get-snapshot.ts:71-74`). Backoffice coi `backoffice_migrations` là collection hệ thống (D-181), nên
  `GET /collections` của hai app khác nhau ở dòng này.
- Lock: `useLock()` (`apps/api/src/lock/lib/use-lock.ts`) có `usingLock`; bản Redis dùng redlock thử 100 lần cách 50 ms
  (`libs/memory/src/kv/lib/redis.ts:72-74`), nên replica chờ quá khoảng 5 giây sẽ lỗi và container khởi động lại
  [Inference].
- `isSystemCollection` của `libs/system-data` và `apps/web/src/stores/collections.ts` hiện chỉ nhận tiền tố `directus_`.
- Image Backoffice chạy `node cli.js bootstrap && exec node cli.js start` (`apps/api/Dockerfile:75`); nhánh vendor ngoài
  Postgres, SQLite của `bootstrap` thoát sớm (`apps/api/src/cli/commands/bootstrap/index.ts:29-42`).
- `SearchInput.vue` đã có prop `showFilter`; `CollectionRoute.vue` dùng `SearchInput` (khoảng dòng 409) và
  `ExportSidebarDetail` (khoảng dòng 552, phần import trong `v-if="createAllowed"`, phần export gồm nút Export và link
  CSV).
- Chia lượt khi `/speckit.tasks`: (1) BE: bộ chạy migration có lock, migration 20261026A, bootstrap, kiểm tra lúc start,
  `backoffice_migrations` là collection hệ thống, test SQLite, cập nhật profile `bootstrap`; (2) FE: `SearchInput`,
  `ExportSidebarDetail`, `CollectionRoute`, `isSystemCollection` của web, unit và E2E Content; (3) đối chiếu
  collections/fields/schema trên DB đã migrate, vendor khác hằng đêm.
