# Hướng dẫn Spec Kit: clone Directus sang Nx (NestJS + Vue)

Tài liệu này hướng dẫn dùng Spec Kit để xây app mới dựa trên code mẫu Directus 11.17.4 trong `directus/`. Mỗi phần có
prompt sẵn để dán vào Claude Code (mở ở thư mục `backoffice-next/`).

---

## Mục lục

Thêm mục mới thì thêm một dòng ở đây, anchor là tiêu đề viết thường, bỏ dấu câu, khoảng trắng thành `-`. Spec mới
không thêm ở đây: mỗi spec một file trong `docs/speckit/`, liệt kê ở mục 6.

- [1. Các quyết định đã chốt](#1-các-quyết-định-đã-chốt)
- [2. Quy trình Spec Kit cho mỗi feature](#2-quy-trình-spec-kit-cho-mỗi-feature)
- [3. Chuẩn bị trước khi chạy Spec Kit (đã làm sẵn)](#3-chuẩn-bị-trước-khi-chạy-spec-kit-đã-làm-sẵn)
- [4. Bước 1: Constitution](#4-bước-1-constitution)
  - [Sửa constitution theo feature](#sửa-constitution-theo-feature)
- [5. Lộ trình feature](#5-lộ-trình-feature)
- [6. Lệnh Spec Kit cho từng feature](#6-lệnh-spec-kit-cho-từng-feature)
- [7. Phần chung của `/speckit.plan`](#7-phần-chung-của-speckitplan)
- [8. Chọn model cho từng bước](#8-chọn-model-cho-từng-bước)
- [9. Mẹo khi chạy](#9-mẹo-khi-chạy)
- [10. Rủi ro cần lưu ý](#10-rủi-ro-cần-lưu-ý)
- [11. Hoãn tới khi xong mọi spec](#11-hoãn-tới-khi-xong-mọi-spec)
- [12. Nâng cấp Spec Kit](#12-nâng-cấp-spec-kit)

---

## 1. Các quyết định đã chốt

| Chủ đề             | Quyết định                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code mẫu           | `directus/` (Directus 11.17.4, api 35.2.0, app 15.10.0). **Chỉ đọc, không sửa.** Được copy code sang app mới.                                                                                                                                                                                                                                                  |
| Cấu trúc           | Nx monorepo tại `backoffice-next/`: `apps/api` (NestJS), `apps/web` (Vue 3), `libs/*` dùng chung.                                                                                                                                                                                                                                                              |
| Database           | Dùng **chung DB** với Directus. Hỗ trợ mọi DB Directus hỗ trợ (Postgres, MySQL/MariaDB, SQLite, MSSQL, Oracle, CockroachDB) qua **Knex**.                                                                                                                                                                                                                      |
| Migration          | Directus chạy migration cho bảng `directus_*`. **Feature 021** (constitution 3.0.0): Backoffice cũng tự khởi tạo DB và migrate như Directus với Postgres, SQLite. App mới kiểm tra phiên bản migration khi khởi động. **Feature 022** (constitution 3.2.0): Backoffice có migration riêng trong bảng `backoffice_migrations`, không ghi `directus_migrations`. Mỗi cột `bo_*` mới trên bảng `directus_*` phải có dòng `directus_fields` thêm trong cùng migration (ẩn, chỉ đọc nếu user không được sửa), nếu không Data Model của hai app hiện cột là "Database Only" (chủ dự án 2026-11-01; mẫu: 20261026A, 20261101A). |
| API                | REST **giống hệt** Directus: path, query, response, mã lỗi. `@directus/sdk` dùng được.                                                                                                                                                                                                                                                                         |
| Auth               | **Token dùng chéo**: chung `SECRET`, chung bảng `directus_sessions`, chung static token.                                                                                                                                                                                                                                                                       |
| Cache              | **Chung Redis**: cùng format cache key và kênh bus, sửa ở app này thì app kia xóa cache ngay.                                                                                                                                                                                                                                                                  |
| Flows              | Flow theo lịch: **lock qua Redis**, mỗi lượt chỉ một app chạy. Flow theo sự kiện: app nào nhận request thì app đó chạy.                                                                                                                                                                                                                                        |
| FE                 | **Viết mới** bằng Vue 3 + **Reka UI** (cùng thư viện Directus app dùng), giữ nguyên luồng màn hình của Directus. Phần nhìn và bố cục khung theo **`design-system/`** (dựa trên TailAdmin, theme `brand-*`/`gray-*`, constitution XII từ 2.0.0).                                                                                                                |
| Extensions         | **Feature 020**: extension đã build cho Directus chạy trên API và app mới (mọi loại trừ `theme`), marketplace, sandbox, nhiều instance (constitution 2.1.0).                                                                                                                                                                                                   |
| Biến môi trường    | **Kế thừa toàn bộ** biến của Directus: cùng tên, cùng mặc định, cùng cách ép kiểu. Dùng lại nguyên file `.env`, ConfigMap, Secret của Directus khi deploy.                                                                                                                                                                                                     |
| Ngôn ngữ           | spec, plan, tasks viết **tiếng Việt**. Tên biến, comment, commit message viết **tiếng Anh**.                                                                                                                                                                                                                                                                   |
| Runtime            | **Node 22 + pnpm 10**, giống Directus.                                                                                                                                                                                                                                                                                                                         |
| CI                 | **GitHub Actions**. Coverage tối thiểu **80% BE, 60% FE**.                                                                                                                                                                                                                                                                                                     |
| DB chính           | **PostgreSQL**: chạy đủ test ở mọi PR. MySQL, SQLite chạy bộ rút gọn. MSSQL, Oracle, CockroachDB chạy hằng đêm.                                                                                                                                                                                                                                                |
| Hiệu năng          | p95 latency và throughput **không tệ hơn Directus quá 10%**.                                                                                                                                                                                                                                                                                                   |
| Ngôn ngữ giao diện | **vi-VN và en-US**.                                                                                                                                                                                                                                                                                                                                            |
| Giám sát           | **Log JSON** giống Directus và **metrics Prometheus** (`/metrics`).                                                                                                                                                                                                                                                                                            |
| SSO                | **OpenID Connect, OAuth2, LDAP** (từ constitution 1.3.0). SAML chưa làm.                                                                                                                                                                                                                                                                                       |
| Storage            | **S3/MinIO** và **Local**. Azure, GCS, Cloudinary, Supabase chưa làm.                                                                                                                                                                                                                                                                                          |
| Email              | **Không gửi email.** Luồng cần email vẫn chạy như Directus, phần gửi mail bị bỏ qua và ghi log cảnh báo.                                                                                                                                                                                                                                                       |
| Flow Run Script    | **Có**, chạy trong sandbox isolated-vm giống Directus.                                                                                                                                                                                                                                                                                                         |
| Layouts            | Table, Cards, Calendar, Kanban, Map: đủ cả 5.                                                                                                                                                                                                                                                                                                                  |
| Quy mô             | **Lớn**: 200–2.000 user đồng thời, collection lớn nhất khoảng 10 triệu bản ghi.                                                                                                                                                                                                                                                                                |
| Thiết bị           | **Desktop, tablet, điện thoại** (từ 360px), Chrome, Edge, Firefox, Safari bản mới.                                                                                                                                                                                                                                                                                     |
| Thương hiệu        | Chữ "Directus" trong app mới đổi thành **"Backoffice"**, trừ những chỗ ảnh hưởng luồng hoặc tương thích (bảng `directus_*`, JWT issuer, cookie, namespace Redis, tên biến môi trường...).                                                                                                                                                                      |
| Phạm vi            | Lõi dữ liệu, Files & assets, Flows & tự động hóa, Insights/dashboards, GraphQL, Translations, Versions, Shares. **Không làm Realtime WebSocket.**                                                                                                                                                                                                              |

---

## 2. Quy trình Spec Kit cho mỗi feature

```
/speckit.constitution   (chạy 1 lần cho cả dự án)
        │
        ▼  lặp lại cho từng feature, theo thứ tự ở mục 5
/speckit.specify  →  /speckit.clarify  →  /speckit.plan  →  /speckit.checklist
        →  /speckit.tasks  →  /speckit.analyze  →  /speckit.implement
        →  (/speckit.converge  →  /speckit.implement, khi còn phần chưa làm)
```

| Lệnh                 | Làm gì                                        | Ghi chú                                                               |
| -------------------- | --------------------------------------------- | --------------------------------------------------------------------- |
| `/speckit.specify`   | Viết spec: **làm gì và vì sao**               | Không ghi tech stack ở đây. Mô tả hành vi, luồng, tiêu chí chấp nhận. |
| `/speckit.clarify`   | Claude hỏi tối đa 5 câu để làm rõ spec        | Nên chạy với feature lớn.                                             |
| `/speckit.plan`      | Viết plan kỹ thuật: **làm thế nào**           | Đây là chỗ ghi NestJS, Knex, Reka UI, file Directus cần tham chiếu.   |
| `/speckit.checklist` | Tạo checklist kiểm tra chất lượng yêu cầu     | Tùy chọn.                                                             |
| `/speckit.tasks`     | Chia plan thành task có thứ tự                |                                                                       |
| `/speckit.analyze`   | Kiểm tra spec, plan, tasks có khớp nhau không | Chạy trước khi implement.                                             |
| `/speckit.implement` | Code theo tasks                               |                                                                       |
| `/speckit.converge`  | So code với spec, plan, tasks; thêm task còn thiếu vào `tasks.md` | Tùy chọn, từ Spec Kit 1.5.0. Chạy xong thì chạy lại `/speckit.implement`. |

**Cách chạy lệnh (Spec Kit 1.5.0, từ 2026-12-12; nâng cấp xem mục 12):**

- Gõ lệnh dạng `/speckit.<tên>` như trước. Lệnh nằm ở `.claude/commands/` (integration `generic`), không phải skill
  `/speckit-<tên>` như mặc định của Spec Kit cho Claude.
- **Mỗi prompt đặt thư mục feature:** "Đặt `SPECIFY_FEATURE_DIRECTORY=specs/<NNN-tên>` khi chạy script .specify." Các
  khối lệnh ở `docs/speckit/` đã có câu này. Script không đọc tên branch nữa. Thiếu biến này thì script đọc
  `.specify/feature.json`, file mà `/speckit.specify` ghi và session khác dùng chung checkout có thể vừa ghi đè; không có
  file thì script báo `Feature directory not found`. `SPECIFY_FEATURE=<NNN-tên>` cũ không còn tác dụng.
- `/speckit.specify` tự tạo `specs/<NNN-tên>/` (số kế tiếp, vì `feature_numbering` là `sequential`) và không tạo branch.
  Muốn đúng số và tên thì ghi sẵn `SPECIFY_FEATURE_DIRECTORY` trong prompt.
- **Hook tự chạy:** extension `backoffice` gắn thêm các bước riêng của dự án vào lệnh lõi. Không cần gõ các lệnh này.
  Khi tới hook, lệnh in khối `## Extension Hooks` với dòng `EXECUTE_COMMAND: speckit.backoffice.<tên>` rồi chạy nó. Nếu
  model in khối đó mà không chạy, gõ tay `/speckit.backoffice.<tên>`.

  | Hook                 | Lệnh                                     | Làm gì                                                                          |
  | -------------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
  | `after_specify`      | `speckit.backoffice.handoff-specify`     | Đề xuất bước kế tiếp sau spec.                                                  |
  | `after_plan`         | `speckit.backoffice.handoff-plan`        | Đề xuất bước kế tiếp sau plan.                                                  |
  | `before_tasks`       | `speckit.backoffice.tests-rule`          | Test là bắt buộc (thay luật "Tests are OPTIONAL" của lõi).                     |
  | `after_tasks`        | `speckit.backoffice.handoff-tasks`       | Đề xuất bước kế tiếp sau tasks.                                                 |
  | `before_analyze`     | `speckit.backoffice.analyze-checklists`  | Thêm bước rà các file trong `checklists/` vào báo cáo analyze.                  |
  | `after_constitution` | `speckit.backoffice.sync-templates`      | Cập nhật template ở `.specify/templates/overrides/` theo constitution mới.      |

- `/speckit.plan` không tự cập nhật `CLAUDE.md` nữa: plan thêm công nghệ thì sửa tay mục "Active Technologies".
  `/speckit.taskstoissues` đã bỏ.
- Lệnh riêng `/speckit.build`, `/speckit.quick`, `/speckit.status` vẫn gõ như cũ.

**Ba nguyên tắc khi viết spec:**

1. **Mỗi spec một feature vừa phải.** Đừng gộp cả Directus vào một spec. Lộ trình ở mục 5 đã chia sẵn.
2. **Spec mô tả hành vi, plan mô tả công nghệ.** Ví dụ trong spec viết "người dùng lọc item theo `_eq`, `_in`... giống
   Directus". Trong plan mới viết "port `api/src/database/run-ast/lib/apply-query` sang NestJS".
3. **Luôn chỉ ra file tham chiếu trong `directus/`.** Claude sẽ đọc code gốc để giữ đúng luồng.

Từ feature 033, feature nào đổi màn hình, endpoint hay biến môi trường thì cập nhật luôn trang tài liệu của mình
(`apps/web/src/docs`: trang hướng dẫn, phần bổ sung API, `configuration/variables.ts`) và chụp lại ảnh bằng `docs:shots`.

Từ feature 037 (chủ dự án, 2026-12-05), feature nào cũng rà lại spec và tài liệu cũ trước khi đóng: tìm trong `specs/`,
`docs/speckit/`, file này, `deploy/README.md`, `tests/parity/README.md`, `design-system/docs/` và `apps/web/src/docs`
các route, field, màn hình, biến môi trường và mã D mà feature đổi. Câu nào không còn đúng thì thêm ghi chú
"(<số feature>: ...)" ngay cạnh, như 026 đã làm; không viết lại spec cũ. Không có gì phải ghi thì ghi kết quả rà vào
task. `.specify/templates/overrides/tasks-template.md` có sẵn task này ở phase cuối, nên `/speckit.tasks` tự đưa vào
`tasks.md`.

---

## 3. Chuẩn bị trước khi chạy Spec Kit (đã làm sẵn)

1. **Git ở thư mục gốc**, nhánh `main`. Spec Kit bản cũ tạo một branch cho mỗi feature (`001-...`, `002-...`); từ 012
   làm thẳng trên `main`, và Spec Kit 1.5.0 không tạo branch nữa (mục 6). `directus/` được
   đưa vào repo để Claude tìm kiếm được trong code mẫu. File bị `.gitignore` sẽ không hiện khi tìm kiếm.
2. **Chưa tạo Nx workspace.** Việc tạo workspace bằng `create-nx-workspace` nằm trong feature `001`, để Spec Kit ghi lại
   đầy đủ.
3. **Directus 11.17.4 tham chiếu** ở `dev/directus-reference/`, gồm Postgres (PostGIS), Redis và MinIO (S3), tắt
   WebSocket giống phạm vi app mới. App mới sẽ trỏ vào cùng DB, Redis và storage này.

   | Dịch vụ  | Địa chỉ                                                      |
   | -------- | ------------------------------------------------------------ |
   | Directus | http://localhost:8055                                        |
   | Postgres | localhost:5432                                               |
   | Redis    | localhost:6379                                               |
   | MinIO    | http://localhost:9000 (API), http://localhost:9001 (console) |

   Tài khoản admin, mật khẩu DB, `SECRET` và key MinIO nằm trong `dev/directus-reference/.env`. File này sinh ngẫu nhiên
   và không đưa vào git.

   ```bash
   cd dev/directus-reference
   docker compose up -d --wait   # bật
   docker compose down           # tắt, giữ dữ liệu
   docker compose down -v        # tắt và xóa toàn bộ dữ liệu
   ```

   Môi trường triển khai đầy đủ (Directus + BE nhiều replica + FE sau load balancer) là `deploy/compose` của feature
   019, xem `deploy/README.md`; `dev/directus-reference` giữ cho test đối chiếu.

---

## 4. Bước 1: Constitution

Constitution là bộ nguyên tắc bắt buộc. Mọi spec, plan, tasks đều được đối chiếu với nó. Dán prompt sau:

```text
/speckit.constitution Dự án xây lại Directus 11.17.4 thành app mới tách FE/BE, dùng code mẫu trong thư mục directus/. Các nguyên tắc bắt buộc:

I. Directus là nguồn tham chiếu, chỉ đọc
- Tuyệt đối không sửa, xóa, hay tạo file trong thư mục directus/.
- Được copy code từ directus/ sang apps/ và libs/. File copy hoặc port phải ghi đường dẫn file gốc ở comment đầu file, dạng `Ported from DR: api/src/...` ("DR" là Directus).
- Hành vi chuẩn là hành vi của Directus 11.17.4 (api 35.2.0, app 15.10.0). Khi spec không nói rõ, làm giống Directus.

II. Dùng chung database với Directus
- Backoffice chạy được cùng Directus trên một DB hoặc một mình, không cần Directus.
- Được khởi tạo DB và chạy migration giống Directus 11.17.4: CLI bootstrap, database install, database migrate:latest|up|down. Seed và 101 migration hệ thống là bản port nguyên văn từ directus/api/src/database/{seeds,migrations}, ghim ở 11.17.4, cùng custom migration trong MIGRATIONS_PATH. Chỉ Postgres và SQLite; vendor khác thì DB do Directus khởi tạo và migrate.
- Không thêm bảng, cột hay migration hệ thống riêng của Backoffice. Ngoài seed và migration port từ Directus, không tạo, sửa, xóa bảng hệ thống directus_* hay cột gốc của chúng. DB do Backoffice tạo phải dùng được với Directus 11.17.4 và ngược lại. Được, như Directus: thêm, sửa, xóa cột người dùng trong collection hệ thống qua API fields; tạo, xóa index trên cột hệ thống qua schema.is_indexed.
- Khi khởi động (sau bootstrap), app mới đối chiếu bảng directus_migrations với danh sách migration của 11.17.4. Lệch thì dừng và báo lỗi rõ ràng.
- Dữ liệu app mới ghi ra (users, sessions, activity, revisions, files, hash mật khẩu argon2, uuid, ngày giờ, JSON) phải có định dạng giống hệt Directus, để hai bên đọc ghi lẫn nhau được. Ngoại lệ: field có special uuid của collection người dùng, khi API Backoffice tự sinh giá trị, là UUID v7; collection hệ thống giữ UUID v4, kể cả field người dùng thêm vào đó; giá trị client gửi giữ nguyên (constitution 3.4.0, feature 027).
- Được tạo và sửa bảng dữ liệu người dùng qua API collections/fields/relations, giống Directus.

III. API giống hệt Directus
- REST API giữ nguyên path, query (fields, filter, search, sort, limit, offset, page, meta, aggregate, groupBy, deep, alias, export), response {data, meta}, lỗi {errors:[{message, extensions:{code}}]}, HTTP status, header và tên cookie.
- @directus/sdk và mọi client đang gọi Directus phải trỏ sang app mới được mà không cần sửa.
- GraphQL (/graphql, /graphql/system) cũng phải tương thích, trừ subscription.

IV. Chạy song song an toàn
- Dùng chung SECRET và cách ký JWT. Token cấp bởi app này dùng được ở app kia.
- Dùng chung Redis: cùng namespace, cache key, kênh bus, rate limiter. Thay đổi schema hay permission ở app nào thì cache ở app kia cũng bị xóa.
- Flow theo lịch dùng lock trên Redis, mỗi lượt chỉ một instance chạy. Flow theo sự kiện chạy ở instance nhận request.
- Không giả định là instance duy nhất. Không giữ state quan trọng trong bộ nhớ của một process.
- Đọc cùng tên biến môi trường như Directus (DB_*, SECRET, REDIS*, CACHE_*, STORAGE_*, PUBLIC_URL...).

V. Kiểm thử đối chiếu là bắt buộc
- Mỗi endpoint phải có test chạy với cả Directus thật và app mới, rồi so sánh status, body và tác động lên DB.
- Tái sử dụng bộ test trong directus/tests/blackbox (copy sang, cấu hình URL để chạy với cả hai app).
- Không coi feature là xong khi còn khác biệt chưa được ghi lại và chấp nhận trong spec.
- PostgreSQL là DB chính: mọi PR chạy đủ test đối chiếu trên Postgres. MySQL và SQLite chạy bộ test rút gọn ở mọi PR. MSSQL, Oracle, CockroachDB chạy đủ test hằng đêm.

VI. Kiến trúc
- Node 22 và pnpm 10 (giống Directus). Nx monorepo: apps/api (NestJS), apps/web (Vue 3 + Reka UI + Pinia + Vue Router), libs dùng chung (types, filter, validation, utils).
- BE: mỗi service của Directus tương ứng một provider NestJS. Controller mỏng, logic nằm trong service. Truy cập DB bằng Knex, không dùng ORM.
- FE: viết mới bằng Composition API, giữ nguyên luồng màn hình, route và hành vi của Directus app. Được copy logic hoặc composable từ directus/app khi cần.
- FE hỗ trợ desktop, tablet và điện thoại (màn hình từ 360px) trên Chrome, Edge, Firefox, Safari bản mới.
  Kéo tile ở canvas Flows, ở lưới Insights và kéo khung cắt ảnh được chỉ chạy bằng chuột (từ 3.6.0).
- FE hỗ trợ hai ngôn ngữ giao diện vi-VN và en-US, copy từ directus/app/src/lang. Kiến trúc i18n vẫn cho phép thêm ngôn ngữ sau.
- TypeScript strict, ESLint, Prettier. Mỗi thay đổi có test.

VII. Triển khai đa instance
- FE build ra file tĩnh, chạy trong một container nginx. URL API và cấu hình được đọc lúc chạy (runtime config), không ghi cứng lúc build, để một image dùng cho mọi môi trường.
- BE chạy được nhiều container cùng lúc sau load balancer, ngang hàng với các instance Directus trên cùng DB và Redis. Không cần sticky session.
- Khi chạy nhiều instance, Redis là bắt buộc cho cache, bus, rate limiter, lock flow theo lịch và lock upload TUS. Không dùng cache hay lock trong bộ nhớ process làm nguồn dữ liệu duy nhất. Cache trong process chỉ được phép khi được dựng lại từ DB hoặc Redis và bị xóa qua bus Redis trên mọi instance, như Directus.
- File và ảnh đã transform lưu trên storage dùng chung (S3, GCS, Azure hoặc volume dùng chung). Không dùng storage local riêng từng container.
- Khi chạy nhiều instance, extension nạp từ storage dùng chung (EXTENSIONS_LOCATION) hoặc đóng sẵn vào mọi image; cài, gỡ, bật tắt reload mọi instance (cả Directus) qua bus Redis như Directus.
- Khởi động nhiều replica cùng lúc phải an toàn: chỉ đọc và kiểm tra migration, không ghi gì vào bảng hệ thống khi khởi động (ngoại lệ: dòng `directus_extensions` cho extension mới thấy lần đầu, như Directus, có khóa Redis, constitution 2.2.0; lệnh bootstrap, constitution 3.0.0: image chạy bootstrap rồi start như Directus; chế độ chung thì mỗi replica như một container Directus; chế độ độc lập nhiều replica thì bootstrap chạy một lần trong Helm Job pre-install/pre-upgrade hoặc service chạy một lần của compose; không có lock như Directus).
- Có /server/health cho readiness và liveness probe. Khi nhận SIGTERM, ngừng nhận request mới, chạy nốt request đang dở, đóng kết nối DB và Redis rồi mới thoát.
- Khi chạy cạnh Directus, Backoffice ở domain riêng: Directus giữ domain, /admin, Ingress, Deployment của nó và không vào pool API của Backoffice; pool API của Backoffice chỉ gồm replica BE (constitution 3.3.0, feature 026).
- FE và BE của Backoffice nên đặt chung domain của Backoffice: /admin/* vào FE, các path API còn lại vào BE, giống bố cục của Directus.

VIII. Kế thừa toàn bộ biến môi trường của Directus
- BE đọc toàn bộ biến môi trường Directus 11.17.4 hỗ trợ (danh sách và giá trị mặc định trong directus/packages/env/src/constants/defaults.ts và directus-variables.ts), kể cả biến động như DB_*, STORAGE_<LOCATION>_*, AUTH_<PROVIDER>_*, EMAIL_*, CACHE_*, REDIS_*.
- Giữ nguyên tên biến, giá trị mặc định và cách đọc: tiền tố ép kiểu (string:, number:, regex:, array:, json:, boolean:), hậu tố _FILE để đọc secret từ file, CONFIG_PATH với file .env, .json, .yaml, .js.
- Không đổi tên biến khi đổi thương hiệu, không tạo biến mới thay thế biến đã có. Biến chỉ app mới cần thì dùng tiền tố BACKOFFICE_ và phải có giá trị mặc định an toàn.
- Biến Directus mà app mới chưa hỗ trợ: ghi cảnh báo khi khởi động, không dừng app.
- Khi deploy, cùng một file .env, ConfigMap, Secret đang dùng cho Directus phải chạy được ngay cho BE mới mà không cần khai báo lại. FE nhận cấu hình lúc chạy từ chính các biến này (ví dụ PUBLIC_URL). Ngoại lệ duy nhất khi chạy cạnh Directus: bản Backoffice đặt riêng PUBLIC_URL theo domain của nó (constitution 3.3.0).

IX. Đổi thương hiệu Directus thành Backoffice
- Trong app mới, chữ "Directus" mà người dùng hoặc lập trình viên nhìn thấy được đổi thành "Backoffice", miễn là không ảnh hưởng luồng hoạt động hay khả năng chạy song song.
- Được đổi: tên hiển thị, tiêu đề trang, logo, favicon, chuỗi dịch i18n, email template, tên mặc định khi project_name trống (ví dụ nhãn issuer TFA), header X-Powered-By, tiêu đề tài liệu OpenAPI, log message, tên package nội bộ (@directus/* copy sang thành @backoffice/*), tên class, biến, comment trong code mới, key localStorage của FE, giá trị mặc định METRICS_NAME_PREFIX ('backoffice_') và METRICS_HEALTH_CHECK_PREFIX ('backoffice-metric-') (constitution 3.5.0; muốn dashboard giám sát dùng chung với Directus thì đặt METRICS_NAME_PREFIX=directus_).
- Giữ nguyên vì ảnh hưởng luồng hoặc tương thích: tên bảng và cột directus_*, tên collection hệ thống trong API (directus_users...), JWT issuer 'directus', tên cookie mặc định (directus_refresh_token, directus_session_token), namespace Redis mặc định (directus:bus, directus:lock, system-cache), tên biến môi trường, tên event, mã lỗi, tên type GraphQL, thư viện bên thứ ba (@directus/sdk), dữ liệu trong DB (không sửa project_name hay settings đang dùng chung).

- Khi không chắc một chỗ đổi tên có ảnh hưởng luồng hay không: giữ nguyên và ghi vào danh sách cần xác nhận.
- Test đối chiếu được bỏ qua các khác biệt do đổi thương hiệu, nhưng phải liệt kê rõ trong danh sách khác biệt được chấp nhận.

X. Chất lượng, quy trình và vận hành
- Ngôn ngữ: spec.md, plan.md, tasks.md và tài liệu viết tiếng Việt. Tên biến, comment, commit message và PR viết tiếng Anh. Commit theo Conventional Commits.
- CI trên GitHub Actions. Mỗi PR phải pass: lint, typecheck, unit test, test đối chiếu với Directus, E2E (với FE), build Docker image.
- Coverage tối thiểu: 80% cho apps/api và libs BE, 60% cho apps/web. Dưới ngưỡng thì không merge.
- Bảo mật trong CI: quét dependency (pnpm audit, Dependabot), quét secret (gitleaks), phân tích mã (CodeQL). Không commit secret.
- Hiệu năng: với cùng request và dữ liệu, p95 latency và throughput của BE mới không tệ hơn Directus quá 10%. Đo bằng benchmark tự động (autocannon, giống directus/tests/blackbox) cho các endpoint chính: items, auth, files, assets.
- Quy mô thiết kế: tới 2.000 user đồng thời, collection lớn nhất khoảng 10 triệu bản ghi. Benchmark và test hiệu năng dùng dữ liệu ở quy mô này.
- Giám sát: log JSON bằng pino, cùng biến LOG_LEVEL, LOG_STYLE như Directus, mỗi request có request id. Endpoint /metrics định dạng Prometheus, cùng biến METRICS_* và cùng tên metric như Directus.
- Không gửi email: mọi chỗ Directus gửi mail (quên mật khẩu, mời user, operation Send Email, email thông báo) vẫn chạy đúng luồng và trả về như Directus, chỉ bỏ qua bước gửi và ghi log cảnh báo.
- Mọi khác biệt so với Directus phải ghi trong spec, nêu lý do, và được tech lead duyệt trong PR.

XII. Giao diện theo design-system
- design-system/ (dựa trên TailAdmin, MIT) là nguồn chuẩn phần nhìn và bố cục khung của apps/web. Luồng màn hình, route và hành vi vẫn theo Directus app (VI).
- Spec, plan và component FE phải đọc trước design-system/README.md, docs/component-specs.md, docs/layout-patterns.md, qa/handoff-checklist.md.
- Màu, font, cỡ chữ, shadow chỉ lấy từ theme design-system/tokens/theme.css với tên của TailAdmin (brand-*, gray-*, success-*, warning-*, error-*...). Không dùng mã hex thô, không dùng màu palette Tailwind ngoài theme này.
- apps/web dùng Tailwind 4: chép theme bằng @theme, chế độ tối theo class dark trên html.
- Component theo quy ước của docs/component-specs.md: Reka UI, script setup TS, modelValue/update:modelValue, đủ state, dùng được bằng bàn phím, label và lỗi liên kết với control.
- Theme design-system là giá trị mặc định. Branding trong settings áp lên trên như Directus: project_color cho nền logo, trang public (đăng nhập), trang share, favicon và meta theme-color (không đổi màu primary của app); theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ.
- design-system/components/*.vue chỉ là ví dụ. Kiểm tra export Reka UI theo bản đã cài. Code TailAdmin chỉ để tham khảo; chép đoạn nào thì giữ thông báo MIT.
- Màu dùng công thức đạt WCAG AA trong docs/component-specs.md (bảng tương phản ở docs/migration-guide.md). Màn hay thành phần design-system chưa có mẫu (ví dụ màn CMS riêng) phải ghi thành câu hỏi mở trong spec, không tự chọn.

XI. Ngoài phạm vi giai đoạn này
- SSO bằng SAML (làm OpenID Connect, OAuth2, LDAP). Storage Azure, GCS, Cloudinary, Supabase (chỉ làm Local và S3/tương thích S3). Gửi email.
- Realtime WebSocket: /websocket, GraphQL subscription, collaborative editing, system logs realtime. /server/info trả websocket: false, giống Directus khi WEBSOCKETS_ENABLED=false. App web ẩn các tính năng này như Directus app.
- Extension loại theme, AI/MCP, module deployment của Directus (deploy lên Vercel, Netlify...), visual editing, telemetry. Các loại extension khác làm ở feature 020.

Quy trình sửa constitution: mọi thay đổi phải ghi lý do, tăng phiên bản theo semver và cập nhật lại các template liên quan.
```

### Sửa constitution theo feature

Feature 021 (2.2.0 → 3.0.0), 022 (3.1.0 → 3.2.0), 026 (3.2.0 → 3.3.0) và 027 (3.3.0 → 3.4.0) đã sửa constitution. Prompt sửa nằm ở bước 0 của feature đó trong
mục 6. Bản 3.5.0 (2026-12-21) do chủ dự án sửa ngoài feature: mặc định của `METRICS_NAME_PREFIX` và
`METRICS_HEALTH_CHECK_PREFIX` được đổi (Nguyên tắc IX, D-238 của 001). Bản 3.6.0 (2026-12-24) cũng vậy: màn hình nhỏ nhất
là 360px thay cho 768px (Nguyên tắc VI, D-243 của 012). Bản 3.6.1 (2026-12-29): dòng ghi nguồn ở đầu file port là
`Ported from DR: <đường dẫn>` thay cho `Ported from directus/<đường dẫn>` (Nguyên tắc I).

---

## 5. Lộ trình feature

Làm theo thứ tự. Mỗi dòng là một lần `/speckit.specify`.

| #   | Feature                                                                                                         | Phụ thuộc | Mảng   |
| --- | --------------------------------------------------------------------------------------------------------------- | --------- | ------ |
| 001 | Nền tảng workspace và kết nối hệ thống                                                                          | –         | BE     |
| 002 | Schema overview và cache dùng chung                                                                             | 001       | BE     |
| 003 | Xác thực và phiên đăng nhập                                                                                     | 002       | BE     |
| 004 | Phân quyền (roles, policies, permissions, users)                                                                | 003       | BE     |
| 005 | CRUD items, response cache, export, event (engine đã port ở 004)                                                | 004       | BE     |
| 006 | Quản lý data model (collections, fields, relations, schema)                                                     | 005       | BE     |
| 007 | Files, folders, assets                                                                                          | 005       | BE     |
| 008 | Activity, revisions, versions, comments                                                                         | 005       | BE     |
| 009 | Flows và tự động hóa                                                                                            | 005, 008  | BE     |
| 010 | Collection hệ thống còn lại (settings, presets, notifications, shares, translations, dashboards, panels, utils) | 005       | BE     |
| 011 | GraphQL                                                                                                         | 005–010   | BE     |
| 012 | Khung app web và đăng nhập                                                                                      | 003       | FE     |
| 013 | Bộ interfaces và displays                                                                                       | 012       | FE     |
| 014 | Module Content                                                                                                  | 013       | FE     |
| 015 | Module Files và Users                                                                                           | 013       | FE     |
| 016 | Module Settings: data model, quyền, cài đặt                                                                     | 013       | FE     |
| 017 | Trình chỉnh sửa Flows                                                                                           | 016       | FE     |
| 018 | Insights, Activity, Notifications                                                                               | 013       | FE     |
| 019 | Đóng gói và triển khai đa instance (Docker, K8s)                                                                | 001, 012  | DevOps |
| 020 | Extensions (API, app, marketplace, sandbox, nhiều instance)                                                     | 009–019   | BE, FE |
| 021 | Chạy độc lập: khởi tạo DB, migration và CLI giống Directus                                                      | 001–019   | BE     |
| 022 | Ẩn hiện ô tìm kiếm, Import, Export theo collection, migration riêng của Backoffice                              | 014, 021  | BE, FE |
| 023 | Filter theo path trong field json (Content, /items, /graphql)                                                   | 005, 011, 014 | BE, FE |
| 024 | API chặn tìm kiếm, Import, Export theo cài đặt collection (mở rộng 022)                                         | 022       | BE, FE |
| 025 | Quyền Import, Export theo policy (bảng backoffice_permissions), bỏ Share khỏi giao diện                         | 016, 024  | BE, FE |
| 026 | Backoffice chạy cạnh Directus chỉ ở domain riêng (bỏ chế độ chung domain của 019)                               | 019, 020, 025 | Deploy |
| 027 | Khóa chính uuid tự sinh dùng UUID v7 thay cho v4                                                                | 005, 021  | BE     |
| 028 | Filter so sánh hai field của cùng collection ($FIELD(b) ở vế phải; Content, /items, /graphql)                  | 005, 011, 014, 023 | BE, FE |
| 029 | Đăng nhập bằng Passkey (WebAuthn) cho user local; bảng backoffice_passkeys; chỉ Backoffice                      | 003, 012, 015, 022 | BE, FE |
| 030 | Index ghép, index trigram và tạo index không khóa bảng (bảng backoffice_indexes); chỉ Backoffice               | 006, 016, 022 | BE, FE |
| 031 | Cài extension bằng gói .tgz tải lên (source upload, thư mục .upload); chỉ Backoffice                           | 020, 025  | BE, FE |
| 032 | Đồng bộ cấu hình từ môi trường khác (kéo qua URL và token, so sánh và chọn dòng); chỉ Backoffice (bổ sung 2026-12-25, D-214.3, recipe Q-65: chọn collection khi xuất nhóm Data model, ba lượt T085–T111 trong `specs/032-environment-sync/tasks.md` Phase 14) | 006, 009, 010, 016, 025, 030, 031 | BE, FE |
| 033 | Trang tài liệu trong app (`/admin/docs`: hướng dẫn có ảnh, API reference, Configuration); chỉ Backoffice       | 001, 012, 014–032 | FE |
| 034 | Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập (cột bo_password_change_required); chỉ Backoffice (xong 2026-12-01, CI 46636904766) | 003, 012, 015, 022, 029, 033 | BE, FE |
| 035 | Password policy chi tiết (độ mạnh, hết hạn, lịch sử) theo hệ thống và theo access policy; chỉ Backoffice (xong 2026-12-02, CI 46771386223) | 003, 004, 012, 015, 016, 022, 025, 032, 033, 034 | BE, FE |
| 036 | Quản lý phiên đăng nhập: xem và thu hồi phiên của mình, admin thu hồi phiên của user khác; chỉ Backoffice (xong 2026-12-05, CI 47423677862) | 003, 012, 015, 029, 033, 034 | BE, FE |
| 037 | Nhiều API token có tên và hạn dùng cho mỗi user (bảng backoffice_tokens); chỉ Backoffice (xong 2026-12-05, CI 47514462246) | 003, 012, 015, 029, 032, 033, 036 | BE, FE |
| 038 | Khóa tài khoản tạm thời sau N lần đăng nhập sai, tự mở sau X phút (luật của password policy); chỉ Backoffice (xong 2026-12-06, CI 47562549346) | 003, 029, 033, 034, 035 | BE, FE |
| 039 | Import, Export XLSX (định dạng mới của /items, /utils/import, /utils/export và quyền 025); chỉ Backoffice (đề xuất 2026-12-04, chưa chọn làm) | 005, 010, 014, 024, 025, 033 | BE, FE |
| 040 | Trang trạng thái hệ thống trong Settings (migration, index job, cache, Redis, storage, extension, flow); chỉ Backoffice (xong 2026-12-06: D-224, D-224.1, recipe Q-58; bổ sung D-224.2 gom mọi instance, lượt 3 và 4 xong cùng ngày) | 001, 016, 020, 021, 022, 030, 032, 033 | BE, FE |
| 041 | Đổi kiểu dữ liệu và độ dài của field đã có trên giao diện Data Model (danh sách cặp kiểu theo vendor, tự tạo lại index); chỉ Backoffice (lượt 1 parity và lượt 2 web xong 2026-12-15, CI 49481380837; còn ảnh docs:shots, kiểm tay, converge) | 006, 016, 030, 032, 033 | FE |
| 042 | Custom API: endpoint do admin định nghĩa bằng SQL có tham số (GET, POST, PATCH dưới `/api`, nhiều bước trong một transaction, bảng backoffice_endpoints, có trong Environment Sync); chỉ Backoffice (ba lượt implement 2026-12-19: be70b264 API đọc, 4ed1b4c6 API ghi và sync, lượt 3 web và docs; recipe Q-60) | 003, 004, 016, 020, 021, 022, 032, 033, 037 | BE, FE |
| 043 | Ba layout riêng của Backoffice cho Content: Tree, Timeline, Spreadsheet (không đổi API, DB; preset dùng chung với Directus); chỉ Backoffice (ba lượt viết xong: Tree 2026-12-23, Timeline và Spreadsheet 2026-12-24) | 013, 014, 018, 020, 022, 025, 030, 033 | FE |
| 044 | Ba toán tử filter không phân biệt hoa thường `_ieq`, `_nieq`, `_nicontains` (/items, /graphql, mọi bộ lọc của app, validation và condition; không DDL); theo Directus 12 (xong 2026-12-30, CI 52635226523; D-250..D-250.5) | 004, 005, 011, 014, 023, 028, 033 | BE, FE |
| 045 | Danh sách Flows: nhân bản flow, ô tìm kiếm và bộ lọc, tên flow dịch được bằng `$t:` (chỉ web, không DDL, không đổi API); theo Directus 12 (xong hai lượt 2026-12-30, CI 52784138904; D-251..D-251.2, recipe Q-66) | 017, 033 | FE |
| 046 | Hành động mặc định của nút Save ở trang item (cột `directus_settings.bo_default_save_action`, migration riêng của Backoffice); theo Directus 12 (xong hai lượt 2026-12-31, CI 52824369423, 52834750611; chủ dự án chốt 2026-12-29: cài đặt cho cả dự án; D-252..D-252.4, recipe Q-67) | 014, 016, 021, 022, 032, 033 | BE, FE |

**Mẹo:** API mới giống hệt Directus, nên FE (012–018) có thể bắt đầu ngay, trỏ vào Directus thật. Khi BE xong thì đổi
URL sang NestJS. Hai mảng chạy song song được.

---

## 6. Lệnh Spec Kit cho từng feature

Mỗi feature có đủ lệnh theo thứ tự ở mục 2. Dán từng khối vào Claude Code theo số bước, mỗi bước chạy xong mới sang bước
sau. Model và effort của từng bước xem mục 8 (cột ghi ở dòng "Trạng thái" của feature).

- **Bước 0** chỉ có ở feature phải sửa constitution (021, 022, 026, 027).
- **`/speckit.plan`** đã gồm phần chung ở mục 7 và phần riêng của feature. Sửa phần chung thì sửa ở mục 7 rồi chép lại
  vào các khối plan.
- **Feature 001–011** làm trên branch do Spec Kit tạo, xong thì merge vào `main`. **Từ 012** làm trên `main`, không tạo
  branch: `create-new-feature.sh` chạy `git checkout -b`, sẽ đổi branch của các session dùng chung checkout. Từ Spec Kit
  1.5.0 (2026-12-12, mục 12) script không tạo branch nữa và tìm thư mục feature bằng `SPECIFY_FEATURE_DIRECTORY`, nếu
  không có thì đọc `.specify/feature.json` (riêng mỗi checkout, không commit, các session dùng chung checkout ghi đè
  nhau). Mỗi khối lệnh đã có sẵn câu đặt `SPECIFY_FEATURE_DIRECTORY=specs/<NNN-tên>` (trước 2026-12-12 là
  `SPECIFY_FEATURE=<NNN-tên>`, script 1.5.0 không nhận).
- **Feature đã xong**: khối `/speckit.specify` là prompt đã chạy (thêm câu `SPECIFY_FEATURE` từ 012, đổi thành
  `SPECIFY_FEATURE_DIRECTORY` ngày 2026-12-12). Các khối còn lại
  soạn lại từ kết quả trong `specs/<feature>/` (tasks.md, checklists/) và CLAUDE.md, để tham khảo hoặc chạy lại; không
  phải nguyên văn lệnh đã chạy.
- **Feature 037–040** là đề xuất của Claude ngày 2026-12-04; 037 được chọn làm và xong ngày 2026-12-05 (D-221..D-221.4,
  recipe Q-55), 038 xong ngày 2026-12-06 (D-222..D-222.4, recipe Q-56), 040 xong ngày 2026-12-06 (D-224, D-224.1,
  recipe Q-58; bổ sung D-224.2 gom mọi instance xong cùng ngày), 039 chủ dự án chưa chọn làm. Số feature, mã D (038 = D-222, 039 = D-223, 040 = D-224) và số recipe Q giữ
  theo thứ tự đề xuất. Làm theo thứ tự khác thì đổi số thư mục, `SPECIFY_FEATURE_DIRECTORY`, mã D và số Q trong các khối lệnh theo
  thứ tự chạy `/speckit.specify` (mã D kế tiếp hiện là D-225, recipe kế tiếp Q-59; D-223 và Q-57 là lời báo Suspended, chủ dự án 2026-12-06; ngày của migration là ngày viết).
  Mọi dòng ở bảng cuối mục 039 là đề xuất, chưa câu nào được chốt.
- **Feature 041** soạn ngày 2026-12-15 từ trao đổi với chủ dự án (bản 041 soạn ngày 2026-12-13 đã bỏ, không dùng lại):
  danh sách cặp kiểu, SQLite, vendor chưa đo, index, lỗi của API và ô Length đã chốt cùng ngày; số đo 156 cặp kiểu trên
  Postgres, MySQL 8, SQLite nằm trong file của feature. Mã D-234, recipe Q-59 (D-233 và Q-58 là số cuối đã dùng trong
  repo ngày 2026-12-15). Hai lượt implement xong cùng ngày; mã D kế tiếp là D-237 (D-235: dấu field bắt buộc,
  D-236: công tắc import file từ URL, chủ dự án 2026-12-16), recipe kế tiếp Q-60.
- **Feature 042** soạn ngày 2026-12-19 từ trao đổi với chủ dự án cùng ngày (bảng quyết định cuối file của feature);
  ba lượt implement xong cùng ngày (lượt 3: web, docs, recipe Q-60 do design owner duyệt). Số đo cùng ngày chỉ có trên SQLite, Postgres và MySQL đo ở lượt 1. Mã D-237, recipe Q-60 (D-236 và
  Q-59 là số cuối đã dùng trong repo ngày 2026-12-19); sau 042 mã D kế tiếp là D-238, recipe kế tiếp Q-61.
- **Feature 043** soạn ngày 2026-12-23 từ trao đổi với chủ dự án cùng ngày: chốt hai điểm (layout nội bộ của Backoffice,
  cả ba layout trong một feature), các điểm khác là đề xuất ở bảng cuối file của feature; chưa có số đo. Mã D-239, recipe
  Q-61, Q-62, Q-63 (D-238 và Q-60 là số cuối đã dùng trong repo ngày 2026-12-23); đã kiểm với Spec Kit 1.5.0. Ba lượt viết xong 2026-12-24; số đo ở `research.md`;
  D-240 (hỏi trước khi đóng tab, spec 014, chủ dự án 2026-12-24) dùng ngay sau đó, D-241 (ghim cột ở bảng, spec 014,
  chủ dự án 2026-12-24) và D-242 (nút đổi ngôn ngữ, spec 012, chủ dự án 2026-12-24) cũng vậy; D-243 và recipe Q-64 (điện thoại và máy tính
  bảng, spec 012, chủ dự án 2026-12-24) dùng tiếp theo, rồi D-244 (layout map vừa dữ liệu, spec 014, 2026-12-24),
  D-245 (biến Insights tách theo dashboard, spec 018, chủ dự án 2026-12-24) và D-246 (claim `enforce_tfa` theo mọi
  policy của user, spec 003, chủ dự án 2026-12-29); mã D kế tiếp là D-247, recipe kế tiếp Q-66.
- **Feature 044–046** soạn ngày 2026-12-29 từ lần rà Directus 12.0.0–12.8.0 cùng ngày: chủ dự án chọn ba trong năm đề
  xuất (số 1, 4, 5) và tự chạy lệnh; 044 xong hai lượt 2026-12-30 (CI 52635226523), 045 xong hai lượt cùng ngày (thêm bộ lọc đầy đủ so với bản soạn), 046 xong hai lượt 2026-12-31 (CI 52834750611). Ba feature độc lập (API filter và web; chỉ web; migration và
  web), làm theo thứ tự nào cũng được. Hành vi đọc từ PR của Directus 12 (28350; 28206 và 27472; 27993), được
  tham khảo và chép code của các PR đó (chủ dự án 2026-12-30, mục "Dùng code của Directus 12" trong từng file). Mã D: 044 = D-250, 045 = D-251, 046 = D-252 (D-246 là mã cuối
  trong repo ngày 2026-12-29; D-247, D-248, D-249 do một session khác giữ cho các bản vá bảo mật chưa vào repo). Recipe:
  044 thêm một gạch đầu dòng vào Q-7, 045 = Q-66, 046 = Q-67 (Q-65 là số cuối trong repo). Sau ba feature mã D kế tiếp
  là D-274 (D-253 là các bản vá web cùng ngày, D-254 đến D-269 là nhóm vá thứ hai của Directus 12, D-270 đến D-273 là các bản vá filter
  và file, chủ dự án 2026-12-29), recipe kế tiếp Q-68; trước khi chạy `/speckit.specify` kiểm lại mã cuối trong repo, nếu repo đã dùng tới các
  mã này thì đổi mã D và số Q trong các khối lệnh. Câu hỏi chủ dự án cần trả lời nằm ở bảng "Câu hỏi chủ dự án" của từng
  file; riêng 046, chủ dự án chốt ngày 2026-12-29 nơi lưu cài đặt: cả dự án (`directus_settings.bo_default_save_action`,
  sửa ở Settings > Project), không theo collection hay user. Đã kiểm với Spec Kit 1.5.0.

Mỗi feature có một file riêng trong `docs/speckit/` (tách khỏi file này ngày 2026-12-05, nội dung giữ nguyên). Feature mới
thêm file `docs/speckit/<số>-<tên thư mục spec>.md` và một dòng ở danh sách dưới.

- [001: Nền tảng workspace và kết nối hệ thống](docs/speckit/001-platform-foundation.md)
- [002: Schema overview và cache dùng chung](docs/speckit/002-schema-overview-cache.md)
- [003: Xác thực và phiên đăng nhập](docs/speckit/003-auth-session.md)
- [004: Phân quyền](docs/speckit/004-permissions.md)
- [005: CRUD items, response cache, export, event](docs/speckit/005-items.md)
- [006: Quản lý data model](docs/speckit/006-schema-management.md)
- [007: Files, folders, assets](docs/speckit/007-files-assets.md)
- [008: Activity, revisions, versions, comments](docs/speckit/008-activity-revisions-versions.md)
- [009: Flows và tự động hóa](docs/speckit/009-flows-automation.md)
- [010: Collection hệ thống còn lại](docs/speckit/010-system-collections.md)
- [011: GraphQL](docs/speckit/011-graphql-api.md)
- [012: Khung app web và đăng nhập](docs/speckit/012-backoffice-web-shell.md)
- [013: Bộ interfaces và displays](docs/speckit/013-interfaces-displays.md)
- [014: Module Content](docs/speckit/014-content-module.md)
- [015: Module Files và Users](docs/speckit/015-files-users-modules.md)
- [016: Module Settings](docs/speckit/016-settings-module.md)
- [017: Trình chỉnh sửa Flows](docs/speckit/017-flows-editor.md)
- [018: Insights, Activity, Notifications](docs/speckit/018-insights-activity-notifications.md)
- [019: Đóng gói và triển khai đa instance](docs/speckit/019-deployment-packaging.md)
- [020: Extensions](docs/speckit/020-extensions.md)
- [021: Chạy độc lập: khởi tạo DB, migration và CLI](docs/speckit/021-standalone-init-cli.md)
- [022: Ẩn hiện ô tìm kiếm, Import, Export theo collection, migration riêng](docs/speckit/022-collection-ui-toggles.md)
- [023: Filter theo path trong field json](docs/speckit/023-json-path-filter.md)
- [024: API chặn tìm kiếm, Import, Export theo cài đặt collection](docs/speckit/024-collection-toggles-api.md)
- [025: Quyền Import, Export theo policy, bỏ Share khỏi giao diện](docs/speckit/025-policy-import-export.md)
- [026: Backoffice chạy cạnh Directus chỉ ở domain riêng](docs/speckit/026-separate-domain-only.md)
- [027: Khóa chính uuid tự sinh dùng UUID v7](docs/speckit/027-uuid-v7-primary-keys.md)
- [028: Filter so sánh hai field của cùng collection](docs/speckit/028-field-compare-filter.md)
- [029: Đăng nhập bằng Passkey (WebAuthn)](docs/speckit/029-passkey-login.md)
- [030: Index ghép, index trigram và tạo index không khóa bảng](docs/speckit/030-collection-indexes.md)
- [031: Cài extension bằng gói `.tgz` tải lên](docs/speckit/031-extension-upload.md)
- [032: Đồng bộ cấu hình từ môi trường khác (kéo qua URL và token)](docs/speckit/032-environment-sync.md)
- [033: Trang tài liệu (docs) trong app Backoffice](docs/speckit/033-docs-page.md)
- [034: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập](docs/speckit/034-temporary-password.md)
- [035: Password policy chi tiết theo hệ thống và theo access policy](docs/speckit/035-password-policies.md)
- [036: Quản lý phiên đăng nhập (xem và thu hồi phiên)](docs/speckit/036-user-sessions.md)
- [037: Nhiều API token có tên và hạn dùng cho mỗi user](docs/speckit/037-api-tokens.md)
- [038: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai](docs/speckit/038-login-lockout.md)
- [039: Import, Export XLSX](docs/speckit/039-xlsx-import-export.md)
- [040: Trang trạng thái hệ thống trong Settings](docs/speckit/040-system-status.md)
- [041: Đổi kiểu dữ liệu của field đã có trên giao diện Data Model](docs/speckit/041-field-type-change.md)
- [042: Custom API (endpoint do admin định nghĩa bằng SQL có tham số)](docs/speckit/042-custom-api.md)
- [043: Ba layout riêng của Backoffice cho Content (Tree, Timeline, Spreadsheet)](docs/speckit/043-content-layouts.md)
- [044: Ba toán tử filter không phân biệt hoa thường (`_ieq`, `_nieq`, `_nicontains`)](docs/speckit/044-insensitive-filter-operators.md)
- [045: Danh sách Flows: nhân bản flow, ô tìm kiếm, tên flow dịch được (`$t:`)](docs/speckit/045-flows-list-tools.md)
- [046: Hành động mặc định của nút Save ở trang item](docs/speckit/046-default-save-action.md)

---

## 7. Phần chung của `/speckit.plan`

Phần chung dưới đây đã chép vào khối `/speckit.plan` của từng feature (các file `docs/speckit/` ở mục 6). Sửa ở đây thì
chép lại vào các file đó.

**BE (001–011):**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. <thêm phần riêng của feature>
```

**FE (012–018):**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. <thêm phần riêng của feature>
```

---

## 8. Chọn model cho từng bước

Đổi model trong Claude Code bằng `/model opus`, `/model sonnet`, `/model haiku`. Đổi mức suy nghĩ bằng `/effort`.

**Các model dùng trong dự án** (giá API theo 1 triệu token, tham khảo để so sánh chi phí):

| Model          | Đặc điểm                                                                          | Context | Giá vào / ra |
| -------------- | --------------------------------------------------------------------------------- | ------- | ------------ |
| **Opus 5.5**   | Mạnh nhất trong các model dùng được, model mặc định. Tăng `/effort` khi việc khó. | 1M      | $4 / $20     |
| **Sonnet 5.5** | Nhanh, đủ tốt cho code thường ngày.                                               | 1M      | $2 / $10     |
| **Haiku 4.5**  | Rẻ và nhanh nhất, cho việc đơn giản.                                              | 200K    | $1 / $5      |

Fable 5.1 không dùng được với tài khoản hiện tại. Thay vào đó, dùng Opus 5.5 với effort cao (`xhigh` hoặc `max`) cho các
bước khó.

**Nguyên tắc:** lỗi ở bước đầu (spec, plan) lan sang mọi bước sau, nên đầu tư effort cao ở đầu quy trình. Bước làm theo
khuôn có sẵn thì dùng model rẻ hơn.

**Feature lõi** là những feature khó giữ tương thích với Directus nhất: **002, 003, 004, 005, 006, 009, 011** (BE) và
**013, 014** (FE), **020**, **023** và **028** (cả hai).

| Bước                    | Feature lõi                                                                                                                                | Feature còn lại                                                                | Lý do                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `/speckit.constitution` | Opus 5.5, effort high                                                                                                                      | –                                                                              | Chạy một lần. Prompt đã viết sẵn chi tiết, chỉ cần soạn lại cho đúng template. |
| `/speckit.specify`      | Opus 5.5, effort high                                                                                                                      | Opus 5.5, effort high                                                          | Phải đọc code tham chiếu trong `directus/` để viết đúng hành vi.               |
| `/speckit.clarify`      | **Opus 5.5, effort xhigh**                                                                                                                 | Opus 5.5, effort high                                                          | Tìm chỗ mơ hồ cần suy luận sâu về luồng của Directus.                          |
| `/speckit.plan`         | **Opus 5.5, effort max**                                                                                                                   | Opus 5.5, effort xhigh                                                         | Bước quan trọng nhất: quyết định cách port, giữ tương thích DB, cache, token.  |
| `/speckit.checklist`    | Sonnet 5.5                                                                                                                                 | Sonnet 5.5                                                                     | Làm theo khuôn có sẵn.                                                         |
| `/speckit.tasks`        | Opus 5.5, effort high                                                                                                                      | Sonnet 5.5                                                                     | Feature lõi có nhiều phụ thuộc, cần sắp thứ tự cẩn thận.                       |
| `/speckit.analyze`      | **Opus 5.5, effort xhigh**                                                                                                                 | Opus 5.5, effort high                                                          | Bắt chỗ spec, plan, tasks không khớp nhau trước khi code.                      |
| `/speckit.implement`    | **Opus 5.5, effort xhigh**. Tăng lên max cho phần port logic phức tạp (apply-query, run-ast, payload, permissions, flows, GraphQL schema). | Opus 5.5, effort high. Sonnet 5.5 cho component FE, boilerplate, test lặp lại. | Đọc nhiều code gốc và phải giữ hành vi giống hệt.                              |
| `/speckit.converge`     | Opus 5.5, effort high                                                                                                                      | Opus 5.5, effort high                                                          | Đọc code và so với spec, plan để tìm phần chưa làm.                            |
| Sửa lỗi test đối chiếu  | Opus 5.5, effort xhigh, tăng lên max nếu sửa 2 lần chưa được                                                                               | Opus 5.5, effort high                                                          | So khác biệt với Directus cần đọc kỹ cả hai bên.                               |
| `/speckit.status`       | Haiku 4.5                                                                                                                                  | Haiku 4.5                                                                      | Chỉ đọc trạng thái.                                                            |

**Khi Opus 5.5 effort max vẫn chưa làm tốt** (thường gặp ở 005 và 009):

- Tách feature thành các phần nhỏ hơn. Ví dụ 009 tách thành "trigger và engine" và "các operation" (004 đã port engine
  đọc ghi trong hai lượt).
- Trong prompt, chỉ thẳng file Directus cần đọc, thay vì để model tự tìm.
- Cho model chạy test đối chiếu sau mỗi task thay vì cuối feature, để lỗi được phát hiện sớm.

**Lưu ý:**

- **Không dùng `/speckit.quick` cho dự án này.** Lệnh này gộp nhiều bước, nên bỏ qua các điểm kiểm tra mà feature cần
  giữ tương thích phải có.
- **Không dùng Haiku 4.5 cho bước nào phải đọc code Directus.** Context 200K không đủ cho các module lớn.
- **Đổi model giữa các bước thì nên mở session mới,** hoặc ít nhất chạy `/clear`, để model mới đọc lại spec và plan từ
  file thay vì dựa vào hội thoại cũ.
- Effort càng cao thì mỗi lượt càng lâu và tốn token hơn. Dùng `max` cho các ô in đậm, không đặt mặc định cho mọi việc.

---

## 9. Mẹo khi chạy

- **Chạy `/speckit.clarify` cho feature 003, 004, 005, 009.** Đây là những phần dễ hiểu sai nhất.
- **Feature FE (013–018) dùng lại design-system đã chốt** (TailAdmin, constitution XII từ 2.0.0): theme
  `brand-*`/`gray-*`, công thức component trong `design-system/docs/component-specs.md`, khung app trong
  `docs/layout-patterns.md` (sidebar, header, page header, panel chi tiết đã dựng ở 012). Chạy `/speckit.clarify` khi
  màn hình cần dựng chưa có mẫu trong design-system (bảng dữ liệu lớn, form theo metadata, trình kéo thả flow...).
- **Chạy `/speckit.analyze` trước `/speckit.implement`** để bắt lỗi spec, plan, tasks không khớp nhau.
- **Feature lớn (004, 013, 014) nên chia lượt** nếu tasks.md quá dài (trên khoảng 60 task), như 004 chia hai lượt
  implement, mỗi lượt commit và đối chiếu xanh.
- **Theo dõi tiến độ:** `/speckit.status` cho biết feature hiện tại đang ở bước nào.
- **Mỗi feature làm xong** thì chạy test đối chiếu, rồi commit thẳng `main` và chờ CI xanh trước khi sang feature sau
  (001–011 làm trên branch thì merge branch).
- **Nghi implement bỏ sót** (task đánh dấu xong mà code chưa có) thì chạy `/speckit.converge` rồi `/speckit.implement`.

---

## 10. Rủi ro cần lưu ý

| Rủi ro                 | Ghi chú                                                                                                                                                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                        |
| Lệch phiên bản         | Khi nâng Directus lên bản mới, app mới phải cập nhật theo, vì DB dùng chung. Khóa Directus ở 11.17.4 cho đến khi app mới hỗ trợ bản tiếp theo.                                                                                                     |
| Cache và bus           | Sai một cache key hay tên kênh là hai app hiển thị dữ liệu cũ. Feature 002 phải test kỹ hai chiều.                                                                                                                                                 |
| Realtime trên Directus | App mới không có WebSocket. Nếu Directus vẫn bật `WEBSOCKETS_ENABLED=true`, người dùng Directus app vẫn có collaborative editing, nhưng không thấy người đang sửa cùng item bằng app mới. Muốn hai bên giống nhau thì tắt WebSocket trên Directus. |
| Storage local          | Nếu một môi trường vẫn để `STORAGE_LOCAL_*` trỏ vào ổ riêng của container, file tải lên ở replica này sẽ không thấy ở replica khác. Kiểm tra cấu hình storage trước khi tăng số replica.                                                           |
| Khối lượng             | Có khoảng 737 file TS ở BE và 551 file Vue ở FE. Ước lượng theo từng feature sau bước `/speckit.tasks`.                                                                                                                                            |
| Design-system          | TailAdmin bản miễn phí không có màn CMS; các màn (layout table/cards/calendar/kanban/map, form theo metadata, flow editor, dashboard) phải tự thiết kế trên theme và ghi vào `design-system/docs/` trước khi code để các feature sau dùng lại.     |

## 11. Hoãn tới khi xong mọi spec

Owner quyết định 2026-10-16 (chuyển qua phiên 014): không làm trong các lượt của 015 hay feature nào, chỉ làm sau khi
mọi spec (đến 019) đã xong.

- **p95 benchmark API chậm hơn Directus 11.17.4**: điều tra rồi sửa trong `apps/api`, hoặc ghi thành khác biệt được tech
  lead duyệt. Số đo của run 38752626188 (2026-10-15) so với run hằng tuần 39167500790 (2026-10-18, commit 12b7246):

  | Job                 | Request                                          | 2026-10-15 Bo / Directus | 2026-10-18 Bo / Directus | Kết quả 2026-10-18       |
  | ------------------- | ------------------------------------------------ | ------------------------ | ------------------------ | ------------------------ |
  | `benchmark`         | GET /server/specs/oas                            | 279.6 / 249.3 ms         | 211.3 / 251.4 ms         | đạt                      |
  | `benchmark-system`  | GET presets-list, user, 50 kết nối               | 639.5 / 559.1 ms         | 873.0 / 722.9 ms         | đỏ (fail, ok, fail)      |
  | `benchmark-history` | POST version-save, admin, 10 kết nối             | 206.0 / 174.0 ms         | 63.2 / 64.1 ms           | đạt                      |
  | `benchmark-files`   | POST files-upload, admin, 50 kết nối             | 472.3 / 346.9 ms         | 376.1 / 384.8 ms         | đạt                      |
  | `benchmark-schema`  | GET /fields, admin, cached                       | 792.1 / 788.0 ms (đạt)   | 790.0 / 704.5 ms         | đỏ (fail, fail)          |
  | `benchmark-web`     | files: next page (web → Directus / Directus app) | 112 / 108 ms (đạt)       | 107 / 81 ms              | đỏ (web → API 88 ms đạt) |

  Điều tra 2026-10-19 (env benchmark ở máy local, hai app chạy kiểu amd64 giả lập, cùng tải):
  - presets-list ở tốc độ cố định: Bo 861 ms, Directus 813 ms (6 %, đạt). Ở tải tối đa, Bo nhanh hơn: trung bình 822 ms
    so với 849 ms, p99 999 ms so với 1433 ms, 59,5 so với 57,6 req/s.
  - `/fields` admin cached ở 67 req/s (80 % của Directus): p97.5 của Bo 566–567 ms, của Directus 586–626 ms.
  - Profile `--cpu-prof` của hai container dưới cùng tải presets-list: cùng lượng CPU (33,3 s so với 33,6 s, GC 2,08 s
    so với 2,19 s). Các hàm nóng giống nhau: `cloneDeep` schema ở mỗi request (`CACHE_SCHEMA_FREEZE_ENABLED=false` như
    Directus), nén JSON khi `respond` ghi cache response, `removeTemporaryFields`. Không có điểm nóng riêng của Bo.
  - [Inference] Chênh lệch trên runner GitHub là do biến động của runner, không phải code; trên CI, req/s của Bo luôn
    cao hơn Directus. Chưa có số đo CI nào sau lần điều tra này.
  - `benchmark-web`: với 11 lần chạy, p95 là lần chậm nhất, nên một lần giật làm đỏ một bước khoảng 100 ms (mốc Directus
    app là 108 ms lần trước, 81 ms lần này). `web-files-users.ts` giờ đo lại bước bị đỏ và lấy đa số 2/3, như
    `confirmed()` của benchmark API. Run 39286312657 vẫn đỏ ở "files: next page", lần này ở web → API (134 / 119 ms, cả
    hai lần đo), với cùng request. Owner chọn (2026-10-20): một bước chỉ tính là chậm khi vượt cả 10 % lẫn 25 ms
    (`WEB_FLOOR_MS`, `webSlower()` của `compare.ts`, dùng cho `web-content.ts` và `web-files-users.ts`).
  - Chạy lại 2026-10-19: presets-list đạt (Bo 635,9 / Directus 682,5 ms, run 39286285717).
  - Chạy lại `benchmark-web` 2026-10-20 trên 7fb8faf: đạt (run 39417286435). "files: next page" 126 / 112 ms (web →
    Directus / web → API) so với Directus app 113 ms. Điều tra ở máy cùng ngày (10 000 file, CPU chậm 2–4 lần): tổng
    thời gian hai bên ngang nhau; Bo gửi request sớm hơn rồi render 25 card sau, Directus làm phần lớn việc trước khi
    gửi; profile JS gần bằng nhau, không có điểm nóng riêng của Bo. Không sửa code.

  Chạy lại một job: `gh workflow run benchmark.yml -f job=<job>`.

- **Parity GraphQL chập chờn**: đã sửa ở e23595c (2026-10-18). `schema.test.ts` (profile `graphql-nointro`): hai app
  nhận cùng truy vấn một lúc và đọc cache của nhau (`x-cache-status` HIT so với MISS); `capture()` giờ gửi
  `Cache-Control: no-store` cho POST /graphql. `system.test.ts` trên MySQL: `INFORMATION_SCHEMA.COLUMNS` không có ORDER
  BY (như Directus), nên `fields_in_collection` được so theo tên field. Các run 39107695073 và 39112828931 xanh.

---

## 12. Nâng cấp Spec Kit

Từ 2026-12-12 repo dùng Spec Kit 1.5.0 (`specify-cli`, cài bằng `uv tool`), integration `generic` với thư mục lệnh
`.claude/commands/`, nên tên lệnh vẫn là `/speckit.*`. Nguyên tắc: không sửa tay file lõi, mọi phần riêng của dự án nằm ở
chỗ Spec Kit chừa ra, nâng cấp bằng lệnh của Spec Kit.

**File lõi** (CLI quản lý, ghi hash trong `.specify/integrations/*.manifest.json`, không sửa tay):
`.claude/commands/speckit.{analyze,checklist,clarify,constitution,converge,implement,plan,specify,tasks}.md`,
`.specify/scripts/bash/*`, `.specify/templates/*.md`, `.specify/integration.json`, `.specify/init-options.json`,
`.specify/memory/.constitution-template.json`, `.specify/workflows/`, `.specify/.gitignore`.

**Phần của dự án:**

- `.specify/memory/constitution.md`.
- `.specify/templates/overrides/{spec,plan,tasks}-template.md`: thay hẳn template lõi cùng tên (Constitution Check,
  "Khác biệt so với Directus", test bắt buộc, task rà spec cũ). Sửa template thì sửa ở đây.
- Extension `backoffice`: nguồn ở `.specify/extensions-src/backoffice/`, bản cài ở `.specify/extensions/backoffice/`,
  `.specify/extensions.yml` và `.claude/commands/speckit.backoffice.*.md` (CLI sinh). Lệnh lõi gọi nó qua hook:
  `after_specify`, `after_plan`, `after_tasks` hiện bảng chọn bước tiếp (Proactive Handoff); `before_tasks` đặt luật test
  bắt buộc; `before_analyze` thêm bước rà checklist; `after_constitution` nhắc sửa các file overrides. Sửa nguồn rồi cài
  lại: `specify extension add --dev .specify/extensions-src/backoffice --force`, rồi
  `specify integration upgrade generic` (`add --dev` tạo symlink trong `.claude/commands/`, upgrade đổi lại thành file thường).
- Lệnh riêng `speckit.build.md`, `speckit.quick.md`, `speckit.status.md`: CLI không đụng tới.

Bỏ khi lên 1.5.0: `update-agent-context.sh` và `agent-file-template.md` (CLAUDE.md cập nhật tay), `/speckit.taskstoissues`
(cần thì cài extension `github`). Không dùng preset: có preset thì `resolve-template.sh` cần PyYAML trong `python3` của
máy (đo 2026-12-12 trên macOS, không có sẵn).

**Nâng cấp lần sau** (đọc changelog trước: `gh release list -R github/spec-kit`, `gh release view <tag> -R github/spec-kit`):

1. `specify self upgrade`, rồi `specify version`.
2. `specify integration upgrade generic`. Nếu lệnh dừng vì file lõi bị sửa, chuyển chỗ sửa đó vào overrides hoặc extension
   `backoffice` rồi mới chạy lại với `--force`. Không chạy `specify init --here --force` trong repo.
3. `specify integration status`: phải báo `Modified managed files: 0` và `Missing managed files: 0`.
4. `git diff -- .specify/templates/*.md`: chép thay đổi cần giữ của template lõi sang `.specify/templates/overrides/`.
5. Nếu lệnh lõi đổi tên hay bỏ hook mà `extension.yml` dùng, sửa nguồn extension và cài lại.
6. Chạy thử: `SPECIFY_FEATURE_DIRECTORY=specs/<NNN-tên> .specify/scripts/bash/check-prerequisites.sh --json --paths-only`
   và `.specify/scripts/bash/resolve-template.sh plan-template` (phải ra bản overrides).
