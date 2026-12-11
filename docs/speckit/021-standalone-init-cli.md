# 021: Chạy độc lập: khởi tạo DB, migration và CLI

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-22 (ba lượt trên `main`). Thư mục: `specs/021-standalone-init-cli/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**0. `/speckit.constitution`**

Feature 021 trái với Nguyên tắc II ("Không chạy migration hệ thống. Chỉ Directus được migrate.") và VII ("KHÔNG ghi gì vào bảng hệ thống khi khởi động"). Chạy prompt sau trước `/speckit.specify` của 021, rồi cho tech lead duyệt. Đã chạy ngày 2026-10-22: constitution 3.0.0, prompt nguồn mục II, VII ở trên đã sửa theo; tech lead (chủ dự án) duyệt 2026-10-22.

```text
/speckit.constitution Sửa constitution 2.2.0 thành 3.0.0 (MAJOR: định nghĩa lại Nguyên tắc II) cho feature 021: Backoffice chạy độc lập, tự khởi tạo DB và chạy migration giống Directus 11.17.4. Lý do: <lý do nghiệp vụ>.

II. Dùng chung database với Directus
- Backoffice chạy được cùng Directus trên một DB (như hiện nay) hoặc một mình, không cần Directus.
- Được khởi tạo DB và chạy migration giống Directus 11.17.4: CLI bootstrap, database install, database migrate:latest|up|down. Seed và 101 migration hệ thống là bản port nguyên văn từ directus/api/src/database/{seeds,migrations}, ghim ở 11.17.4, cùng custom migration trong MIGRATIONS_PATH.
- Backoffice tự khởi tạo và migrate với Postgres và SQLite. Vendor khác: DB do Directus khởi tạo và migrate, Backoffice chỉ kiểm tra directus_migrations.
- Không thêm bảng, cột hay migration hệ thống riêng của Backoffice. DB do Backoffice tạo phải dùng được với Directus 11.17.4 và ngược lại.
- Giữ nguyên: kiểm tra directus_migrations lúc khởi động (sau bootstrap), định dạng dữ liệu giống hệt Directus, cột người dùng trong collection hệ thống qua API fields.

VII. Triển khai đa instance
- Thêm ngoại lệ thứ hai cho câu "KHÔNG ghi gì vào bảng hệ thống khi khởi động": lệnh bootstrap. Image API mặc định chạy bootstrap rồi start như Dockerfile của Directus; ở chế độ chạy chung mỗi replica khởi động như một container Directus. Ở chế độ độc lập với nhiều replica, bootstrap chạy một lần trong Helm Job pre-install/pre-upgrade hoặc service chạy một lần của compose; các replica chỉ chạy start. Bootstrap không có lock, như Directus.

Giữ nguyên V (Directus vẫn là mốc test đối chiếu) và XI (khi chạy độc lập, các tính năng ngoài phạm vi như gửi email, WebSocket, SAML, storage ngoài Local/S3 không có).

Cập nhật Sync Impact Report, .specify/templates/plan-template.md (dòng II, VII) và SPECKIT-GUIDE.md (prompt nguồn mục II, VII).
```

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/021-standalone-init-cli và đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Backoffice chạy độc lập: tự khởi tạo DB, chạy migration và có CLI giống Directus 11.17.4. Khởi động: image API chạy bootstrap rồi start giống directus/Dockerfile, không hỏi gì. DB trống: chờ DB 5 lần x 5 giây, chạy 15 seed yaml, migrate latest, createAdmin từ ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_TOKEN, ghi PROJECT_NAME, setOwner khi PROJECT_OWNER là email (không gửi report, D-38). DB đã cài: chỉ migrate latest. Không có lock, giống Directus. Vendor: Backoffice tự khởi tạo và migrate với Postgres và SQLite; vendor khác thì DB do Directus khởi tạo và migrate, Backoffice chỉ kiểm tra directus_migrations như hiện nay (ghi thành khác biệt). CLI cho apps/api, port directus/api/src/cli với cùng lệnh, option, log và exit code: start, init, bootstrap [--skipAdminInit], database install, database migrate:latest|up|down, users create|passwd, roles create, cache clear [--system|--data], count <collection>, schema snapshot|apply, security key:generate|secret:generate. Lệnh init chỉ hiện các vendor Backoffice hỗ trợ khởi tạo (Postgres, SQLite) và không chạy npm install driver vì driver đã có trong image (ghi thành khác biệt); dùng DB khác thì khởi tạo bằng Directus. Migration: port nguyên văn directus/api/src/database/migrations/run.ts và 101 file của 11.17.4, cùng custom migration trong MIGRATIONS_PATH; ghim 11.17.4. Tương thích: DB do Backoffice bootstrap thì Directus 11.17.4 khởi động, đăng nhập và migrate được, và ngược lại; validate-migrations.ts vẫn đạt. Deploy chế độ độc lập: compose có service chạy bootstrap một lần rồi mới start các replica API, không có Directus; Helm có Job hook pre-install/pre-upgrade tạo pod riêng chạy bootstrap một lần, Deployment chỉ tạo sau khi Job xong và pod API chỉ chạy start, ConfigMap/Secret mà Job cần phải có trước Job, không cần ConfigMap, Secret hay PVC của Directus; chế độ chạy chung của 019 giữ nguyên. Ngoài phạm vi khi chạy độc lập: gửi email, WebSocket, SAML, storage ngoài Local/S3 và các mục XI khác; liệt kê trong "Khác biệt so với Directus". Test đối chiếu trên Postgres và SQLite: bootstrap DB trống bằng Directus và bằng Backoffice rồi so sánh schema, các hàng hệ thống (bỏ qua uuid, thời gian, hash) và directus_migrations; chạy migrate latest/up/down với bộ custom migration mẫu ở cả hai app; so sánh output và exit code của từng lệnh CLI; acceptance deploy độc lập trên compose và kind (install, rồi upgrade có custom migration mới).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Tập trung: vendor ngoài Postgres/SQLite, chạy bootstrap nhiều replica, Helm Job, output và exit code của CLI.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 021: port directus/api/src/cli (commander 14.0.2, inquirer 12.11.0, chalk 5.6.2, liquidjs 10.27.2); apps/api/cli.js; image CMD node cli.js bootstrap && exec node cli.js start dưới tini; 15 seed yaml + seeds/run.ts; 101 migration 11.17.4 port nguyên văn + migrations/run.ts (port.test.ts kiểm); bootstrap, install, migrate chỉ Postgres và SQLite (D-145); compose override docker-compose.standalone.yml, Helm mode: standalone với Job pre-install/pre-upgrade; profile bootstrap.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. pre-tasks: kiểm yêu cầu trước khi chia task (bootstrap, migrate, CLI, deploy độc lập)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 6; Lượt 2 = Phase 7, 8; Lượt 3 = Phase 9 đến 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Lượt 1 (Phase 1 đến 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Lượt 2 (Phase 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/021-standalone-init-cli khi chạy script .specify. Lượt 3 (Phase 9 đến 11). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Quyết định của owner (2026-10-22): chạy độc lập nhưng DB vẫn dùng được với Directus 11.17.4; port toàn bộ CLI của
Directus; bootstrap không có lock như Directus; Postgres và SQLite do Backoffice khởi tạo, vendor khác do Directus; Helm
dùng Job chạy bootstrap một lần trước khi deploy (không dùng init container); các mục XI vẫn ngoài phạm vi; ghim
11.17.4.

Ghi chú đưa vào spec và plan 021:

- Directus khởi động bằng `node cli.js bootstrap && pm2-runtime start ecosystem.config.cjs` (`directus/Dockerfile`).
  Image Backoffice hiện chỉ chạy `node dist/main.js` (`apps/api/Dockerfile`), và `apps/api` chưa có CLI.
- `bootstrap` (`directus/api/src/cli/commands/bootstrap/index.ts`) không hỏi gì. `init` (`cli/commands/init/index.ts`)
  mới hỏi: vendor, thông tin kết nối, email và mật khẩu admin; rồi chạy `npm install <driver>` và ghi `.env`.
- Đã có sẵn: `apps/api/src/utils/create-admin.ts`, `setOwner` không gửi report (D-38),
  `apps/api/src/database/validate-migrations.ts`, danh sách `migrations/directus-11.17.4.ts`, biến `MIGRATIONS_PATH`.
- Directus `migrate` đọc `MIGRATIONS_PATH` (`run.ts`), còn kiểm tra lúc khởi động đọc `<EXTENSIONS_PATH>/migrations`
  (`database/index.ts`). `migrate:down` báo `Couldn't find migration` nếu migration chạy gần nhất không có file.
- Helm hook `pre-install` chạy trước mọi resource của chart: ConfigMap/Secret mà Job cần phải là hook có weight nhỏ hơn,
  hoặc được tạo sẵn ngoài chart. Init container chạy riêng trong từng pod nên N pod vẫn bootstrap song song; vì vậy
  owner chọn Job.
- Plan phải kiểm tra: 101 migration dùng helper Directus nào mà Backoffice chưa port; `schema snapshot|apply` dùng lại
  SchemaService của 006 được không.
- Chia lượt khi `/speckit.tasks`: (1) bootstrap, database install, migrate; (2) các lệnh CLI còn lại; (3) deploy độc
  lập.
