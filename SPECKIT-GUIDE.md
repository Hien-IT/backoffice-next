# Hướng dẫn Spec Kit: clone Directus sang Nx (NestJS + Vue)

Tài liệu này hướng dẫn dùng Spec Kit để xây app mới dựa trên code mẫu Directus 11.17.4 trong `directus/`. Mỗi phần có
prompt sẵn để dán vào Claude Code (mở ở thư mục `backoffice-next/`).

---

## Mục lục

Thêm mục mới (ví dụ spec 030) thì thêm một dòng ở đây, anchor là tiêu đề viết thường, bỏ dấu câu, khoảng trắng thành `-`.

- [1. Các quyết định đã chốt](#1-các-quyết-định-đã-chốt)
- [2. Quy trình Spec Kit cho mỗi feature](#2-quy-trình-spec-kit-cho-mỗi-feature)
- [3. Chuẩn bị trước khi chạy Spec Kit (đã làm sẵn)](#3-chuẩn-bị-trước-khi-chạy-spec-kit-đã-làm-sẵn)
- [4. Bước 1: Constitution](#4-bước-1-constitution)
  - [Sửa constitution theo feature](#sửa-constitution-theo-feature)
- [5. Lộ trình feature](#5-lộ-trình-feature)
- [6. Lệnh Spec Kit cho từng feature](#6-lệnh-spec-kit-cho-từng-feature)
  - [001: Nền tảng workspace và kết nối hệ thống](#001-nền-tảng-workspace-và-kết-nối-hệ-thống)
  - [002: Schema overview và cache dùng chung](#002-schema-overview-và-cache-dùng-chung)
  - [003: Xác thực và phiên đăng nhập](#003-xác-thực-và-phiên-đăng-nhập)
  - [004: Phân quyền](#004-phân-quyền)
  - [005: CRUD items, response cache, export, event](#005-crud-items-response-cache-export-event)
  - [006: Quản lý data model](#006-quản-lý-data-model)
  - [007: Files, folders, assets](#007-files-folders-assets)
  - [008: Activity, revisions, versions, comments](#008-activity-revisions-versions-comments)
  - [009: Flows và tự động hóa](#009-flows-và-tự-động-hóa)
  - [010: Collection hệ thống còn lại](#010-collection-hệ-thống-còn-lại)
  - [011: GraphQL](#011-graphql)
  - [012: Khung app web và đăng nhập](#012-khung-app-web-và-đăng-nhập)
  - [013: Bộ interfaces và displays](#013-bộ-interfaces-và-displays)
  - [014: Module Content](#014-module-content)
  - [015: Module Files và Users](#015-module-files-và-users)
  - [016: Module Settings](#016-module-settings)
  - [017: Trình chỉnh sửa Flows](#017-trình-chỉnh-sửa-flows)
  - [018: Insights, Activity, Notifications](#018-insights-activity-notifications)
  - [019: Đóng gói và triển khai đa instance](#019-đóng-gói-và-triển-khai-đa-instance)
  - [020: Extensions](#020-extensions)
  - [021: Chạy độc lập: khởi tạo DB, migration và CLI](#021-chạy-độc-lập-khởi-tạo-db-migration-và-cli)
  - [022: Ẩn hiện ô tìm kiếm, Import, Export theo collection, migration riêng](#022-ẩn-hiện-ô-tìm-kiếm-import-export-theo-collection-migration-riêng)
  - [023: Filter theo path trong field json](#023-filter-theo-path-trong-field-json)
  - [024: API chặn tìm kiếm, Import, Export theo cài đặt collection](#024-api-chặn-tìm-kiếm-import-export-theo-cài-đặt-collection)
  - [025: Quyền Import, Export theo policy, bỏ Share khỏi giao diện](#025-quyền-import-export-theo-policy-bỏ-share-khỏi-giao-diện)
  - [026: Backoffice chạy cạnh Directus chỉ ở domain riêng](#026-backoffice-chạy-cạnh-directus-chỉ-ở-domain-riêng)
  - [027: Khóa chính uuid tự sinh dùng UUID v7](#027-khóa-chính-uuid-tự-sinh-dùng-uuid-v7)
  - [028: Filter so sánh hai field của cùng collection](#028-filter-so-sánh-hai-field-của-cùng-collection)
  - [029: Đăng nhập bằng Passkey (WebAuthn)](#029-đăng-nhập-bằng-passkey-webauthn)
  - [030: Index ghép, index trigram và tạo index không khóa bảng](#030-index-ghép-index-trigram-và-tạo-index-không-khóa-bảng)
  - [031: Cài extension bằng gói `.tgz` tải lên](#031-cài-extension-bằng-gói-tgz-tải-lên)
  - [032: Đồng bộ cấu hình từ môi trường khác (kéo qua URL và token)](#032-đồng-bộ-cấu-hình-từ-môi-trường-khác-kéo-qua-url-và-token)
  - [033: Trang tài liệu (docs) trong app Backoffice](#033-trang-tài-liệu-docs-trong-app-backoffice)
  - [034: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập](#034-mật-khẩu-tạm-do-admin-đặt-bắt-đổi-mật-khẩu-khi-đăng-nhập)
  - [035: Password policy chi tiết theo hệ thống và theo access policy](#035-password-policy-chi-tiết-theo-hệ-thống-và-theo-access-policy)
  - [036: Quản lý phiên đăng nhập (xem và thu hồi phiên)](#036-quản-lý-phiên-đăng-nhập-xem-và-thu-hồi-phiên)
  - [037: Nhiều API token có tên và hạn dùng cho mỗi user](#037-nhiều-api-token-có-tên-và-hạn-dùng-cho-mỗi-user)
  - [038: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai](#038-khóa-tài-khoản-tạm-thời-sau-nhiều-lần-đăng-nhập-sai)
  - [039: Import, Export XLSX](#039-import-export-xlsx)
  - [040: Trang trạng thái hệ thống trong Settings](#040-trang-trạng-thái-hệ-thống-trong-settings)
- [7. Phần chung của `/speckit.plan`](#7-phần-chung-của-speckitplan)
- [8. Chọn model cho từng bước](#8-chọn-model-cho-từng-bước)
- [9. Mẹo khi chạy](#9-mẹo-khi-chạy)
- [10. Rủi ro cần lưu ý](#10-rủi-ro-cần-lưu-ý)
- [11. Hoãn tới khi xong mọi spec](#11-hoãn-tới-khi-xong-mọi-spec)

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
| Thiết bị           | **Desktop và tablet** (từ 768px), Chrome, Edge, Firefox, Safari bản mới.                                                                                                                                                                                                                                                                                       |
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

**Ba nguyên tắc khi viết spec:**

1. **Mỗi spec một feature vừa phải.** Đừng gộp cả Directus vào một spec. Lộ trình ở mục 5 đã chia sẵn.
2. **Spec mô tả hành vi, plan mô tả công nghệ.** Ví dụ trong spec viết "người dùng lọc item theo `_eq`, `_in`... giống
   Directus". Trong plan mới viết "port `api/src/database/run-ast/lib/apply-query` sang NestJS".
3. **Luôn chỉ ra file tham chiếu trong `directus/`.** Claude sẽ đọc code gốc để giữ đúng luồng.

Từ feature 033, feature nào đổi màn hình, endpoint hay biến môi trường thì cập nhật luôn trang tài liệu của mình
(`apps/web/src/docs`: trang hướng dẫn, phần bổ sung API, `configuration/variables.ts`) và chụp lại ảnh bằng `docs:shots`.

---

## 3. Chuẩn bị trước khi chạy Spec Kit (đã làm sẵn)

1. **Git ở thư mục gốc**, nhánh `main`. Spec Kit tạo một branch cho mỗi feature (`001-...`, `002-...`). `directus/` được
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
- Được copy code từ directus/ sang apps/ và libs/. File copy hoặc port phải ghi đường dẫn file gốc ở comment đầu file.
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
- FE hỗ trợ desktop và tablet (màn hình từ 768px) trên Chrome, Edge, Firefox, Safari bản mới.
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
- Được đổi: tên hiển thị, tiêu đề trang, logo, favicon, chuỗi dịch i18n, email template, tên mặc định khi project_name trống (ví dụ nhãn issuer TFA), header X-Powered-By, tiêu đề tài liệu OpenAPI, log message, tên package nội bộ (@directus/* copy sang thành @backoffice/*), tên class, biến, comment trong code mới, key localStorage của FE.
- Giữ nguyên vì ảnh hưởng luồng hoặc tương thích: tên bảng và cột directus_*, tên collection hệ thống trong API (directus_users...), JWT issuer 'directus', tên cookie mặc định (directus_refresh_token, directus_session_token), namespace Redis mặc định (directus:bus, directus:lock, system-cache), giá trị mặc định METRICS_NAME_PREFIX 'directus_' (để dashboard giám sát dùng chung cho cả hai app), tên biến môi trường, tên event, mã lỗi, tên type GraphQL, thư viện bên thứ ba (@directus/sdk), dữ liệu trong DB (không sửa project_name hay settings đang dùng chung).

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
mục 6.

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
| 032 | Đồng bộ cấu hình từ môi trường khác (kéo qua URL và token, so sánh và chọn dòng); chỉ Backoffice               | 006, 009, 010, 016, 025, 030, 031 | BE, FE |
| 033 | Trang tài liệu trong app (`/admin/docs`: hướng dẫn có ảnh, API reference, Configuration); chỉ Backoffice       | 001, 012, 014–032 | FE |
| 034 | Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập (cột bo_password_change_required); chỉ Backoffice   | 003, 012, 015, 022, 029, 033 | BE, FE |
| 035 | Password policy chi tiết (độ mạnh, hết hạn, lịch sử) theo hệ thống và theo access policy; chỉ Backoffice       | 003, 004, 012, 015, 016, 022, 025, 032, 033, 034 | BE, FE |
| 036 | Quản lý phiên đăng nhập: xem và thu hồi phiên của mình, admin thu hồi phiên của user khác; chỉ Backoffice (xong 2026-12-05, CI 47423677862) | 003, 012, 015, 029, 033, 034 | BE, FE |
| 037 | Nhiều API token có tên và hạn dùng cho mỗi user (bảng backoffice_tokens); chỉ Backoffice (đề xuất 2026-12-04, chưa chọn làm) | 003, 012, 015, 029, 032, 033, 036 | BE, FE |
| 038 | Khóa tài khoản tạm thời sau N lần đăng nhập sai, tự mở sau X phút (luật của password policy); chỉ Backoffice (đề xuất 2026-12-04, chưa chọn làm) | 003, 029, 033, 034, 035 | BE, FE |
| 039 | Import, Export XLSX (định dạng mới của /items, /utils/import, /utils/export và quyền 025); chỉ Backoffice (đề xuất 2026-12-04, chưa chọn làm) | 005, 010, 014, 024, 025, 033 | BE, FE |
| 040 | Trang trạng thái hệ thống trong Settings (migration, index job, cache, Redis, storage, extension); chỉ Backoffice (đề xuất 2026-12-04, chưa chọn làm) | 001, 016, 020, 021, 022, 030, 032, 033 | BE, FE |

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
  branch: `create-new-feature.sh` chạy `git checkout -b`, sẽ đổi branch của các session dùng chung checkout. Mỗi khối
  lệnh đã có sẵn câu đặt `SPECIFY_FEATURE` (`.specify/scripts/bash/common.sh`).
- **Feature đã xong**: khối `/speckit.specify` là prompt đã chạy (thêm câu `SPECIFY_FEATURE` từ 012). Các khối còn lại
  soạn lại từ kết quả trong `specs/<feature>/` (tasks.md, checklists/) và CLAUDE.md, để tham khảo hoặc chạy lại; không
  phải nguyên văn lệnh đã chạy.
- **Feature 037–040** là đề xuất của Claude ngày 2026-12-04, chủ dự án chưa chọn làm. Số feature, mã D (037 = D-221,
  038 = D-222, 039 = D-223, 040 = D-224) và số recipe Q giữ theo thứ tự đề xuất. Làm theo thứ tự khác thì đổi số thư
  mục, `SPECIFY_FEATURE`, mã D và số Q trong các khối lệnh theo thứ tự chạy `/speckit.specify` (mã D kế tiếp hiện là
  D-221, recipe kế tiếp Q-55, ngày của migration là ngày viết). Mọi dòng ở bảng cuối từng mục là đề xuất, chưa câu nào
  được chốt.

### 001: Nền tảng workspace và kết nối hệ thống

Trạng thái: Đã xong. Thư mục: `specs/001-platform-foundation/`. Làm trên: branch `001-platform-foundation` do Spec Kit tạo. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Nền tảng cho app mới clone Directus 11.17.4. Cần có monorepo chứa app API, app web và các thư viện dùng chung. API đọc toàn bộ biến môi trường của Directus với cùng tên, cùng giá trị mặc định, cùng tiền tố ép kiểu (string:, number:, regex:, array:, json:, boolean:), hậu tố _FILE và CONFIG_PATH (file .env, .json, .yaml, .js), biến chưa hỗ trợ thì chỉ cảnh báo (tham chiếu directus/packages/env). Một file .env đang chạy được cho Directus phải chạy được ngay cho API mới. kết nối được tới mọi loại DB mà Directus hỗ trợ (Postgres, MySQL/MariaDB, SQLite, MSSQL, Oracle, CockroachDB) và tới Redis. Khi khởi động, API đọc bảng directus_migrations và so với danh sách migration của Directus 11.17.4. Nếu thiếu hoặc thừa migration, API dừng và báo rõ migration nào lệch. API không bao giờ tạo hay sửa bảng directus_*. Có các endpoint /server/ping, /server/health, /server/info, /server/specs/oas trả về giống Directus. Lỗi trả về đúng format errors[] và mã lỗi của Directus (tham chiếu packages/errors). Log JSON giống Directus (LOG_LEVEL, LOG_STYLE, có request id) và endpoint /metrics Prometheus theo METRICS_*. Có bộ test đối chiếu: cùng request gửi tới Directus thật và app mới, rồi so sánh kết quả. Có pipeline GitHub Actions chạy lint, typecheck, unit test kèm ngưỡng coverage, test đối chiếu (Postgres đủ, MySQL và SQLite rút gọn), quét bảo mật và benchmark so với Directus. Tên hiển thị, log, header X-Powered-By và package nội bộ dùng tên Backoffice. Tiêu chí chấp nhận: chạy app mới bằng đúng file .env của Directus, cạnh Directus trên cùng DB và Redis; các endpoint /server/* trả về giống nhau, ngoại trừ các khác biệt do đổi thương hiệu đã liệt kê; DB không bị thay đổi.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: biến môi trường chưa hỗ trợ, kiểm tra directus_migrations lúc khởi động, khác biệt do đổi thương hiệu ở /server/*.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 001: tạo Nx workspace (Nx 23, TypeScript 5.9.3 theo strict flags của @directus/tsconfig 4.0.0, ESM); apps/api là NestJS 12 (Express 5) + Knex 3.1, ioredis, pino, prom-client; port directus/packages/env, errors, schema, storage thành @backoffice/*; endpoint /server/*; test Vitest 3.2.4, Playwright, benchmark autocannon; DB dùng chung chỉ đọc.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist parity-safety-config: kiểm yêu cầu đối chiếu, an toàn khi chạy chung DB, cấu hình env
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 001-platform-foundation vào main.
```

### 002: Schema overview và cache dùng chung

Trạng thái: Đã xong. Thư mục: `specs/002-schema-overview-cache/`. Làm trên: branch `002-schema-overview-cache` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify API cần dựng được bức tranh schema (collections, fields, relations, kiểu dữ liệu, khóa chính, alias field) từ DB và các bảng directus_collections, directus_fields, directus_relations, giống hệt SchemaOverview của Directus (tham chiếu directus/api/src/utils/get-schema.ts và packages/schema). Schema được cache trong Redis với cùng cache key và namespace như Directus. Khi Directus hoặc app mới đổi schema, instance còn lại nhận tín hiệu qua cùng kênh bus của Directus và xóa cache. Hỗ trợ CACHE_SCHEMA, CACHE_NAMESPACE, CACHE_STORE và các biến cache khác giống Directus. Tiêu chí chấp nhận: thêm field ở Directus thì app mới thấy field đó ngay mà không cần khởi động lại, và ngược lại.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: cache key, namespace và kênh bus dùng chung với Directus; khi nào cache bị xóa ở cả hai app.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 002: port @directus/memory thành @backoffice/memory (bus Redis, kv, cache nhiều tầng; lru-cache 11.2.2, @sesamecare-oss/redlock 1.4.0); cache SchemaOverview trong process, dùng chung lock và bus Redis với Directus; tham chiếu directus/api/src/utils/get-schema.ts, packages/schema, packages/memory.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist requirements: kiểm yêu cầu cache schema dùng chung
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 002-schema-overview-cache vào main.
```

### 003: Xác thực và phiên đăng nhập

Trạng thái: Đã xong. Thư mục: `specs/003-auth-session/`. Làm trên: branch `003-auth-session` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Người dùng đăng nhập vào app mới bằng email và mật khẩu đã có trong directus_users, nhận access token và refresh token giống hệt Directus (cùng SECRET, cùng payload JWT, cùng TTL ACCESS_TOKEN_TTL và REFRESH_TOKEN_TTL). Hỗ trợ ba chế độ json, cookie, session như Directus, với cùng tên cookie. Session lưu trong directus_sessions. Token cấp ở Directus dùng được ở app mới và ngược lại. Hỗ trợ: /auth/login, /auth/refresh, /auth/logout, /auth/password/request, /auth/password/reset, static token của user, xác thực hai lớp (TFA, /users/me/tfa/*), kiểm tra trạng thái user (active, suspended, invited), giới hạn đăng nhập sai (LOGIN_STALL_TIME, rate limiter dùng chung Redis). Đăng nhập SSO chỉ hỗ trợ OpenID Connect (Azure AD/Entra ID, Keycloak...) theo các biến AUTH_* giống Directus. Provider cấu hình driver ldap, oauth2 hoặc saml thì bị bỏ qua và ghi cảnh báo khi khởi động. /auth/password/request trả về giống Directus nhưng không gửi email, chỉ ghi log. Tham chiếu directus/api/src/auth, services/authentication.ts, controllers/auth.ts. Tiêu chí chấp nhận: bộ test blackbox auth của Directus chạy qua trên app mới, và token dùng chéo được giữa hai bên.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: token dùng chéo, chế độ json/cookie/session, TFA, rate limiter dùng chung Redis, provider SSO chưa hỗ trợ.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 003: jsonwebtoken 9.0.3, argon2 0.44.0, otplib 12.0.1, openid-client 5.7.1, ldapts 8.1.3, joi, flat 6.0.1 cùng bản Directus; port @directus/validation thành @backoffice/validation; ghi directus_sessions, activity, revisions; dùng chung SECRET, session và bộ đếm đăng nhập sai trên Redis với Directus.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist auth-review: kiểm yêu cầu token dùng chéo, cookie, TFA, rate limiter
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 003-auth-session vào main.
```

### 004: Phân quyền

Trạng thái: Đã xong. Thư mục: `specs/004-permissions/`. Làm trên: branch `004-permissions` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify App mới áp dụng đúng mô hình phân quyền của Directus 11: users, roles (có cây role lồng nhau), policies, access (gán policy cho role hoặc user), permissions theo collection và action (create, read, update, delete, share) với filter điều kiện, danh sách field, validation, preset, cùng các cờ admin_access, app_access, ip_access, enforce_tfa. Accountability của mỗi request được tính giống Directus, kể cả biến động $CURRENT_USER, $CURRENT_ROLE, $CURRENT_ROLES, $CURRENT_POLICIES, $NOW. Cung cấp các endpoint /users, /roles, /policies, /access, /permissions (gồm /permissions/me và /policies/me/globals), CRUD giống Directus. /users/invite tạo user trạng thái invited giống Directus nhưng không gửi email, chỉ ghi log. Kết quả phân quyền được cache dùng chung Redis với Directus. Tham chiếu directus/api/src/permissions và các service users, roles, policies, access, permissions. Tiêu chí chấp nhận: với cùng user và dữ liệu, mọi request đọc và ghi bị chặn hoặc cho phép giống hệt Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: accountability, biến động $CURRENT_*, cache quyền dùng chung, mời user không gửi email.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 004: port đầy đủ engine đọc ghi (get-ast-from-query, run-ast, ItemsService, PayloadService, MetaService, dialect helper) và các module permissions; snappy 7.3.3 nén giá trị cache, ip-matching 2.1.2; dùng chung namespace cache quyền và xóa data cache; E2E Directus app qua nginx reverse proxy với Playwright 1.64.0.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist permissions-review: kiểm yêu cầu accountability, quyền đọc ghi, cache quyền
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Xếp task theo 2 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5 đến 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Lượt 1 (Phase 1 đến 4). Test đối chiếu xanh, commit và push trên branch, CI xanh trước lượt sau.
```

Lượt 2:

```text
/speckit.implement Lượt 2 (Phase 5 đến 11). Test đối chiếu xanh, commit và push trên branch, CI xanh trước lượt sau.
```

### 005: CRUD items, response cache, export, event

Trạng thái: Đã xong. Thư mục: `specs/005-items/`. Làm trên: branch `005-items` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

Engine đọc và ghi (`ItemsService`, `PayloadService`, `MetaService`, `get-ast-from-query`, `run-ast`, `apply-query`,
dialect helper) và kiểm query đã port đủ ở feature 004. Feature này chỉ thêm phần còn lại.

**1. `/speckit.specify`**

```text
/speckit.specify Người dùng thao tác dữ liệu của mọi collection qua /items/:collection giống hệt Directus: đọc danh sách, đọc theo id, tạo, sửa, xóa từng cái hoặc hàng loạt, SEARCH, collection singleton. Engine đọc ghi (ItemsService, PayloadService, MetaService, run-ast, apply-query) và kiểm query đã port ở feature 004, nên feature này dùng lại, không port lại. Thêm: cache response khi CACHE_ENABLED=true (CACHE_TTL, CACHE_AUTO_PURGE, CACHE_STATUS_HEADER, Cache-Control, dùng chung key với Directus, gỡ D-11), xuất file qua query export (json, csv, xml, yaml, gỡ D-12), phát cùng tên event như Directus (items.create, items.update... và event của năm collection hệ thống, gỡ D-29 phần filter và action cho flow), và đẩy sự kiện lên kênh bus websocket.event của Directus (cùng format như directus/api/src/websocket/controllers/hooks.ts, gỡ D-30). Tham chiếu directus/api/src/controllers/items.ts, middleware/respond.ts, middleware/cache.ts, utils/get-cache-key.ts, services/import-export, emitter.ts. Tiêu chí chấp nhận: bộ blackbox test items, query và relational của Directus chạy qua trên app mới với Postgres, MySQL và SQLite.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: cache response dùng chung key với Directus, tên event, bus websocket.event, export.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 005: /items trên engine của 004; cache response dùng chung với Directus (key object-hash có version 11.17.4, Keyv data cache); export bằng json2csv 5.0.7, js2xmlparser 5.0.0, js-yaml; Emitter thật (eventemitter2 6.4.9) và cầu nối bus websocket.event theo WEBSOCKETS_*; port bộ blackbox items/query/relational vào tests/parity/src/items/blackbox.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist items-review: kiểm yêu cầu /items, cache response, export, event
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 005-items vào main.
```

### 006: Quản lý data model

Trạng thái: Đã xong. Thư mục: `specs/006-schema-management/`. Làm trên: branch `006-schema-management` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Admin tạo, sửa, xóa collection, field và relation qua /collections, /fields, /relations giống hệt Directus. App mới tạo và sửa bảng, cột thật trong DB (đúng kiểu dữ liệu từng loại DB), đồng thời ghi metadata vào directus_collections, directus_fields, directus_relations, giống cách Directus làm. Hỗ trợ collection folder, alias field (o2m, m2m, m2a, presentation, group), field geometry, translations, archive và sort field. Hỗ trợ /schema/snapshot, /schema/diff, /schema/apply cùng format với Directus. Sau mỗi thay đổi, cache schema được xóa trên cả hai app. Tham chiếu directus/api/src/services/collections.ts, fields.ts, relations.ts, schema.ts, database/helpers. Tiêu chí chấp nhận: data model tạo ở app mới mở được và dùng bình thường trên Directus, và ngược lại.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: DDL từng vendor, schema snapshot/diff/apply, xóa cache schema ở cả hai app.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 006: port CollectionsService, FieldsService, RelationsService, SchemaService và các util snapshot; DDL thật qua dialect helper của 001/004; deep-diff 1.0.2, busboy 1.6.0, zod 4.1.12 cùng bản Directus; so DDL tuần tự trên DB dùng chung; blackbox collections/fields/schema/timezone với các profile schema-cache, schema-cache-nomsg, tz-asia, tz-america.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist schema-review: kiểm yêu cầu DDL từng vendor, snapshot/diff/apply
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 006-schema-management vào main.
```

### 007: Files, folders, assets

Trạng thái: Đã xong. Thư mục: `specs/007-files-assets/`. Làm trên: branch `007-files-assets` do Spec Kit tạo. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Người dùng tải file lên, quản lý file và thư mục qua /files, /folders, và lấy file qua /assets/:id giống hệt Directus. Hỗ trợ upload multipart, upload resumable qua TUS, import từ URL, metadata ảnh (EXIF, IPTC, kích thước), và các storage location cấu hình bằng STORAGE_* giống Directus. Chỉ hỗ trợ driver local và s3 (gồm dịch vụ tương thích S3 như MinIO). Nếu cấu hình driver khác (gcs, azure, cloudinary, supabase) thì dừng khi khởi động và báo rõ location nào không hỗ trợ. Asset hỗ trợ transform (width, height, fit, quality, format, withoutEnlargement, key preset, transforms) với cùng cách đặt tên file phát sinh như Directus, để hai app dùng chung file đã sinh. Áp dụng ASSETS_* (giới hạn transform, cache-control) và phân quyền file giống Directus. Tham chiếu directus/api/src/services/files.ts, assets.ts, tus, packages/storage*. Tiêu chí chấp nhận: file tải lên ở app này xem và tải được ở app kia, và URL asset có transform trả về ảnh giống nhau.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: driver storage chưa hỗ trợ, tên file asset sinh ra, TUS nhiều instance, ASSETS_*.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 007: port FilesService, FoldersService, AssetsService, tus/*, request/* (IMPORT_IP_DENY_LIST), synchronization; @tus/server 2.3.0, sharp 0.34.5, object-hash 3.0.0 để tên và byte của asset sinh ra giống Directus; chỉ storage local và s3 (D-16); env đối chiếu thêm volume uploads, files-fixtures, profile assets-limit, assets-stress; service backoffice ghim linux/amd64.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist files-review: kiểm yêu cầu storage, asset transform, TUS
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 007-files-assets vào main.
```

### 008: Activity, revisions, versions, comments

Trạng thái: Đã xong. Thư mục: `specs/008-activity-revisions-versions/`. Làm trên: branch `008-activity-revisions-versions` do Spec Kit tạo. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify App mới ghi và cung cấp lịch sử thay đổi giống hệt Directus: /activity (ai làm gì, lúc nào, IP, user agent), /revisions (dữ liệu trước và sau, delta), khôi phục item về một revision, /versions (content versioning: tạo bản nháp, so sánh, promote về bản chính), /comments trên item. Áp dụng cấu hình ACTIVITY và REVISIONS giống Directus. Tham chiếu directus/api/src/services/activity.ts, revisions.ts, versions.ts, comments.ts. Tiêu chí chấp nhận: lịch sử do app mới ghi hiển thị đúng trong Directus, và version tạo ở bên này promote được ở bên kia.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: ACTIVITY/REVISIONS, promote version, mention trong comment không gửi email, retention.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 008: port ActivityService, RevisionsService, VersionsService, CommentsService, NotificationsService; mention ghi directus_notifications, không gửi email (D-33); job retention (RETENTION_*, lock dùng chung schedule--data-retention); object-hash 3.0.0 cho hash của version; suite tests/parity/src/history, profile retention.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist history-review: kiểm yêu cầu activity, revisions, versions, comments
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 008-activity-revisions-versions vào main.
```

### 009: Flows và tự động hóa

Trạng thái: Đã xong. Thư mục: `specs/009-flows-automation/`. Làm trên: branch `009-flows-automation` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify App mới chạy flows giống hệt Directus. Flow và operation lưu trong directus_flows và directus_operations. Hỗ trợ các trigger: event (hook action và filter trên items và các collection hệ thống, cùng tên event như Directus), schedule (cron), webhook (/flows/trigger/:id, GET/POST, đồng bộ hoặc bất đồng bộ), manual (nút bấm trên item) và another flow. Hỗ trợ mọi operation có sẵn: condition, exec, item-create/read/update/delete, json-web-token, log, mail, notification, request, sleep, transform, trigger flow, throw error. Operation exec (Run Script) chạy JavaScript trong sandbox isolated-vm với giới hạn FLOWS_RUN_SCRIPT_MAX_MEMORY và FLOWS_RUN_SCRIPT_TIMEOUT giống Directus. Operation mail không gửi email, chỉ ghi log và trả kết quả thành công như khi gửi xong. Hỗ trợ dữ liệu $trigger, $last, $accountability, $env và nhánh resolve/reject. Flow theo lịch dùng lock trên Redis, nên khi cả Directus và app mới cùng chạy thì mỗi lượt chỉ một bên thực thi. Khi flow thay đổi ở app này, app kia nạp lại flow qua bus. Log chạy flow ghi vào activity và revisions giống Directus. Tham chiếu directus/api/src/flows.ts, operations, services/flows.ts, operations.ts. Tiêu chí chấp nhận: cùng một flow cho kết quả giống nhau ở hai app, và flow theo lịch không bị chạy hai lần.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: lock flow theo lịch, operation mail không gửi, sandbox Run Script, nạp lại flow qua bus.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 009: port flows.ts (FlowManager: event filter/action, schedule qua SynchronizedClock trên Redis, webhook /flows/trigger/:id, manual, operation) và 15 operation có sẵn (exec trong isolated-vm 5.0.3 với FLOWS_RUN_SCRIPT_*, mail chỉ ghi log D-34); FlowsService/OperationsService nạp lại qua kênh bus flows; micromustache 8.0.3, p-queue 8.1.0; suite tests/parity/src/flows, profile flows-schedule.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist flows: kiểm yêu cầu trigger, operation, lock theo lịch
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 009-flows-automation vào main.
```

### 010: Collection hệ thống còn lại

Trạng thái: Đã xong. Thư mục: `specs/010-system-collections/`. Làm trên: branch `010-system-collections` do Spec Kit tạo. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify App mới cung cấp các endpoint hệ thống còn lại giống hệt Directus: /settings (cài đặt dự án, theme, branding), /presets (preset và bookmark của layout), /notifications (lưu và hiển thị trong app, không gửi email), /shares (chia sẻ item bằng link, mật khẩu, thời hạn, số lần xem, đăng nhập bằng share), /translations (chuỗi dịch tùy chỉnh), /dashboards và /panels (insights), /extensions (chỉ trả danh sách rỗng hoặc tối thiểu, vì chưa hỗ trợ extension), /utils (hash/generate, hash/verify, random/string, sort, revert, cache/clear, import, export với CSV, JSON, XML, YAML), Không gửi email: mọi chỗ Directus gửi mail thì bỏ qua bước gửi và ghi log cảnh báo, phần còn lại của luồng chạy như cũ. Tham chiếu các service tương ứng trong directus/api/src/services. Tiêu chí chấp nhận: blackbox test của các endpoint này chạy qua trên app mới.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: /server/setup, đăng nhập bằng share, /extensions khi chưa hỗ trợ extension, import/export của /utils.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 010: SettingsService, POST /server/setup, /presets, /notifications, /translations, /dashboards, /panels, /shares (invite chỉ ghi log, D-36), /extensions (đọc, registry qua client port với ky 1.14.0, cài gỡ trả 503 D-37), UtilsService, ImportService (papaparse 5.5.3, stream-json 1.9.1, async 3.2.6, bộ đếm import trên Redis), ExportService; suite tests/parity/src/system, profile setup, fake registry.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist system: kiểm yêu cầu các collection hệ thống còn lại
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 010-system-collections vào main.
```

### 011: GraphQL

Trạng thái: Đã xong. Thư mục: `specs/011-graphql-api/`. Làm trên: branch `011-graphql-api` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify App mới cung cấp /graphql (dữ liệu người dùng) và /graphql/system (dữ liệu hệ thống), có schema sinh động từ data model và phân quyền của từng user, giống hệt Directus: query, mutation, aggregate, quan hệ lồng nhau, filter, đặt tên type và field giống nhau. Không làm subscription. Tham chiếu directus/api/src/services/graphql. Tiêu chí chấp nhận: introspection schema của app mới khớp với Directus cho cùng user, và các blackbox test GraphQL chạy qua.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: tên type và field, introspection theo user, subscription, cache schema GraphQL.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 011: port services/graphql (schema theo user bằng graphql-compose 9.1.0 + graphql 16.12.0, resolver trên engine 004/005 và service 003–010, giữ type Subscription không có transport D-17), middleware parseGraphQL, /server/specs/graphql; cache schema LRU trong process (mnemonist 0.40.3) xóa qua bus schemaChanged; async-mutex 0.5.0; suite tests/parity/src/graphql so introspection và SDL nguyên văn, profile graphql-nointro.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist api-compat: kiểm yêu cầu tương thích GraphQL (thêm operations, testing nếu cần)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 011-graphql-api vào main.
```

### 012: Khung app web và đăng nhập

Trạng thái: Đã xong. Thư mục: `specs/012-backoffice-web-shell/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/012-backoffice-web-shell và đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Xây app web quản trị mới mang tên Backoffice thay cho Directus app, giữ nguyên luồng sử dụng. Mọi chữ Directus mà người dùng thấy (tiêu đề, logo, favicon, trang đăng nhập, chuỗi dịch, tên mặc định khi project_name trống) đổi thành Backoffice. Nếu settings trong DB đã có tên dự án, logo hoặc màu riêng thì dùng các giá trị đó, giống Directus. Người dùng đăng nhập bằng email và mật khẩu, TFA, LDAP hoặc SSO (OpenID Connect, OAuth2), rồi được giữ phiên bằng refresh token. Đăng xuất, quên mật khẩu, nhận lời mời (giữ màn hình như Directus; vì hệ thống không gửi email nên hiện thêm hướng dẫn liên hệ admin), cập nhật hồ sơ, theme sáng/tối, ngôn ngữ vi-VN và en-US (dùng chuỗi dịch của Directus). Bố cục gồm thanh module bên trái, thanh điều hướng, vùng nội dung và sidebar bên phải như Directus. Các route giống Directus (/admin/content, /admin/files, /admin/users, /admin/insights, /admin/activity, /admin/settings). App chỉ gọi API theo đúng chuẩn Directus, nên chạy được với cả Directus thật lẫn API mới chỉ bằng cách đổi URL. Hỗ trợ desktop và tablet từ 768px trên Chrome, Edge, Firefox, Safari bản mới. Phần nhìn (màu, chữ, khoảng cách, bo góc, component) theo bộ design-system/ của dự án; màu, logo trong settings áp lên trên design-system như Directus (project_color tô nền logo, trang đăng nhập, trang share, favicon; theme sáng/tối tùy chỉnh trong settings đè màu tương ứng); những chỗ design-system chưa chốt (màu primary, font, màu trạng thái, theme tối) ghi thành câu hỏi mở. Tham chiếu directus/app/src (router, auth, stores, views) và design-system/. Tiêu chí chấp nhận: đăng nhập vào Directus thật và vào API mới đều chạy, điều hướng giữa các module giống Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Tập trung: màn chưa có mẫu trong design-system, branding từ settings, luồng cần email, ba cấu hình chạy (Directus, API mới, khác site).
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 012: apps/web là khung app (đăng nhập local/TFA/LDAP/SSO, chế độ session qua @directus/sdk 21.3.0 là client duy nhất; khung TailAdmin gồm sidebar, header, page header, panel chi tiết, sáu module giữ chỗ), branding từ settings trên theme design-system, chuỗi en-US/vi-VN sinh từ directus/app/src/lang bằng script commit sẵn; Reka UI 2.8.2, Tailwind CSS 4.3, @vueuse/core 14.0.0, @unhead/vue 1.11.20, qrcode 1.5.4, marked 16.4.1, dompurify; Playwright apps/web-e2e ba cấu hình (proxy tới Directus, proxy tới API mới, CORS khác site), profile web.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Xếp task theo 5 lượt commit: Đợt A = Phase 1, 2; Đợt B = Phase 3, 4, 5; Đợt C = Phase 6, 7, 8; Đợt D = Phase 9, 10; Phase 11 = Phase 11 (khung TailAdmin). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Đợt A:

```text
/speckit.implement Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Đợt A (Phase 1, 2). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt B:

```text
/speckit.implement Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Đợt B (Phase 3, 4, 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt C:

```text
/speckit.implement Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Đợt C (Phase 6, 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt D:

```text
/speckit.implement Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Đợt D (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Phase 11:

```text
/speckit.implement Đặt SPECIFY_FEATURE=012-backoffice-web-shell khi chạy script .specify. Phase 11 (Phase 11 (khung TailAdmin)). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú: prompt trên là bản gốc. Sau Phase 11 của 012, bố cục khung và phần nhìn theo design-system TailAdmin (D-47,
D-52 trong spec 012), không còn giống Directus app.

### 013: Bộ interfaces và displays

Trạng thái: Đã xong. Thư mục: `specs/013-interfaces-displays/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/013-interfaces-displays và đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. App web cần bộ interface (ô nhập dữ liệu) và display (cách hiển thị giá trị) tương đương Directus, để form và bảng hiển thị đúng theo cấu hình field trong directus_fields (interface, options, display, display_options). Interfaces: input, textarea, code, rich text HTML, markdown, block editor, hash, boolean, datetime, slider, select (dropdown, radio, checkbox, multi, icon, color, tree), tags, file, image, files, map, list (repeater), quan hệ m2o, o2m, m2m, m2a, tree view, translations, nhóm field (accordion, detail, raw, tabs), presentation (divider, header, links, notice), autocomplete từ API. Displays tương ứng. Đọc đúng options đã lưu bởi Directus, để field cấu hình ở Directus hiển thị đúng ở app mới. Tham chiếu directus/app/src/interfaces và displays. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: mọi interface và display có sẵn trong Directus đều có bản tương ứng, và đọc được cấu hình hiện có.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Tập trung: interface và display chưa có mẫu trong design-system, thư viện phải ghim theo Directus, options đã lưu.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 013: 40 interface + 18 display + system-raw-editor port từ directus/app/src/{interfaces,displays} (cùng id, type, khóa option), BoForm (port v-form), RenderDisplay/RenderTemplate, drawer item/collection/batch/files, BoUpload; thư viện ghim theo Directus 11.17.4 (tinymce 6.8.6, @editorjs/editorjs 2.31.2, codemirror 5.65.18, maplibre-gl, @mapbox/mapbox-gl-draw 1.5.1...); Vitest project unit (happy-dom) và browser (@vitest/browser, chromium, axe-core); bộ mẫu apps/web/fixtures/interfaces seed qua Directus REST.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Xếp task theo 4 lượt commit: Đợt A = Phase 1, 2, 3, 4, 8; Đợt B = Phase 5, 6; Đợt C = Phase 7, 9; Đợt D = Phase 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Đợt A:

```text
/speckit.implement Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Đợt A (Phase 1, 2, 3, 4, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt B:

```text
/speckit.implement Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Đợt B (Phase 5, 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt C:

```text
/speckit.implement Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Đợt C (Phase 7, 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Đợt D:

```text
/speckit.implement Đặt SPECIFY_FEATURE=013-interfaces-displays khi chạy script .specify. Đợt D (Phase 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

### 014: Module Content

Trạng thái: Đã xong 2026-10-16 (bốn lượt, 91025bb). Thư mục: `specs/014-content-module/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/014-content-module và đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Người dùng duyệt và chỉnh sửa dữ liệu trong module Content giống Directus: danh sách collection theo nhóm và folder, xem item với các layout table, cards, calendar, kanban và map (nguồn tile bản đồ cấu hình được như Directus: Mapbox key hoặc tile server riêng), tìm kiếm, lọc, sắp xếp, chọn cột, lưu bookmark và preset, xuất và nhập dữ liệu, thao tác hàng loạt. Trang chi tiết item có form theo cấu hình field, điều kiện ẩn hiện field, validation, lưu và lưu tiếp, xóa, archive, sidebar revisions, comments, versions và chia sẻ. Hỗ trợ collection singleton. Chỉ hiện những gì user có quyền. Danh sách phải mượt với collection khoảng 10 triệu bản ghi (phân trang và đếm phía server). Tham chiếu directus/app/src/modules/content và layouts. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: các luồng chính của module Content trên Directus làm được tương tự trên app mới.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Tập trung: collection 10 triệu dòng, preset và bookmark dùng chung, layout chưa có mẫu, cách chia lượt.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 014: route /content, /content/:collection, /content/:collection/:primaryKey(/preview); cây collection trong sub-menu; preset và bookmark dùng chung (port use-preset); năm layout (tabular, cards, calendar trên @fullcalendar/* 6.1.19, kanban, map) sau wrapper use-layout; search + system-filter; trang item trên BoForm với use-item, versions, sidebar chi tiết, live preview (@directus/vue-split-panel 0.8.9); @json2csv/plainjs 7.0.6 + file-saver 2.0.5; E2E content-*.spec.ts ba cấu hình, bộ so payload với Directus app, benchmark web hằng tuần trên seed 10 triệu dòng.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 5; Lượt 2 = Phase 6; Lượt 3 = Phase 7; Lượt 4 = Phase 8 đến 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Lượt 1 (Phase 1 đến 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Lượt 2 (Phase 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Lượt 3 (Phase 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=014-content-module khi chạy script .specify. Lượt 4 (Phase 8 đến 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 013 (đưa vào spec 014): 013 chỉ làm component (form, interface, display, drawer), không có màn hình. 014
nhận: màn item `/content/:collection/:primaryKey` dùng `BoForm`, lưu item, hỏi `unsaved_changes` (FR-084 của 013); E2E
ba cấu hình và so payload ghi với Directus app trên bộ mẫu `apps/web/fixtures/interfaces` (dùng lại script seed); drawer
chọn item theo layout của preset và bộ lọc nâng cao (D-58); màn revisions, versions và chế độ so sánh (D-55); nội dung
module Content (D-40); sự kiện "flow đã chạy" của `header` để nạp lại item.

### 015: Module Files và Users

Trạng thái: Đã xong 2026-10-16 (bốn lượt). Thư mục: `specs/015-files-users-modules/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/015-files-users-modules và đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Module Files: thư viện file theo thư mục, tải lên (kéo thả, nhiều file, từ URL), xem trước, sửa metadata, chỉnh sửa ảnh (cắt, xoay), di chuyển và xóa, lọc và tìm kiếm. Module Users: danh sách user theo role, tạo user, mời user (không gửi email), sửa hồ sơ, đổi role và policy, khóa user, tạo static token, bật tắt TFA. Luồng và quyền giống Directus. Tham chiếu directus/app/src/modules/files và users. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: các luồng chính của hai module chạy giống Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Tập trung: TUS, chỉnh ảnh, interface _system của màn user, mời user không gửi email.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 015: route /files (thư viện theo folder, cây folder trong sub-menu, folder card, upload, TUS qua tus-js-client 4.3.1, màn file) và /users (danh bạ theo trạng thái và role, mời không gửi email, màn user với sáu interface _system); ImageEditor dùng chung trên cropperjs 1.6.2; E2E files-*/users-* ba cấu hình, payload suite files/users, so pixel ảnh đã sửa.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5; Lượt 3 = Phase 6, 7; Lượt 4 = Phase 8 đến 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Lượt 2 (Phase 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Lượt 3 (Phase 6, 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=015-files-users-modules khi chạy script .specify. Lượt 4 (Phase 8 đến 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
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

### 016: Module Settings

Trạng thái: Đã xong 2026-10-17 (năm lượt, 953c64b). Thư mục: `specs/016-settings-module/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/016-settings-module và đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Module Settings cho admin, giống Directus: data model (tạo và sửa collection, field, relation, sắp xếp và nhóm field, cấu hình interface và display, điều kiện, validation), roles và policies (gán quyền theo collection, action, field, điều kiện lọc), cài đặt dự án (tên, logo, màu, theme, ngôn ngữ, bản đồ, giới hạn file), presets và bookmarks, translations, thông tin hệ thống. Tham chiếu directus/app/src/modules/settings. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: data model và quyền tạo trên app mới dùng được ngay trên Directus.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Tập trung: drawer field, ma trận quyền, màn chưa có mẫu, các link từ Content và Users.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 016: /settings/{data-model,roles,policies,project,appearance,presets,translations} port từ directus/app/src/modules/settings (store field-detail + 10 alteration, ma trận system-permissions, ExtensionOptions), 18 interface _system còn lại, helper ghi trên store collections/fields/relations, dữ liệu quyền tĩnh đồng bộ từ Directus (web:sync-permissions-data); E2E settings-* ba cấu hình, bộ dùng chéo trên Directus app.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Xếp task theo 5 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5; Lượt 3 = Phase 6; Lượt 4 = Phase 7, 8; Lượt 5 = Phase 9, 10. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Lượt 2 (Phase 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Lượt 3 (Phase 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Lượt 4 (Phase 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 5:

```text
/speckit.implement Đặt SPECIFY_FEATURE=016-settings-module khi chạy script .specify. Lượt 5 (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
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

### 017: Trình chỉnh sửa Flows

Trạng thái: Đã xong 2026-10-17 (e61eae1). Thư mục: `specs/017-flows-editor/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/017-flows-editor và đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Admin tạo và chỉnh sửa flow bằng giao diện kéo thả như Directus: chọn trigger, thêm operation, nối nhánh resolve và reject, cấu hình từng operation, bật tắt flow, xem log các lần chạy. Nút chạy flow thủ công hiện trên trang item hoặc danh sách item. Tham chiếu directus/app/src/modules/settings/routes/flows và directus/app/src/operations. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: flow tạo ở app mới mở và sửa được trên Directus, và ngược lại.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Tập trung: canvas kéo thả và a11y, staging khi lưu, log flow.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 017: /settings/flows, /settings/flows/:primaryKey(/:operationId) port từ directus/app/src/modules/settings/routes/flows (bảng tổng quan, drawer flow 5 trigger, canvas lưới 18 px với mũi tên SVG, staging + một PATCH /flows/:id khi lưu, drawer operation với 15 operation dạng registry tĩnh src/operations, log từ /revisions); BoWorkspace/BoWorkspaceTile dùng chung với 018; canvas chỉ dùng chuột như Directus (ngoại lệ a11y); E2E settings-flows-*, payload suite flows.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1, 2, 3; Lượt 2 = Phase 4, 5; Lượt 3 = Phase 6, 7; Lượt 4 = Phase 8, 9. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Lượt 1 (Phase 1, 2, 3). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Lượt 2 (Phase 4, 5). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Lượt 3 (Phase 6, 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=017-flows-editor khi chạy script .specify. Lượt 4 (Phase 8, 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 016 (đưa vào spec 017): mục "Flows" của sub-menu Settings và `/settings/flows(/*)` đang là khung của 012
(D-92 của 016); `/content/directus_flows` cũng trỏ về đó (D-72). Đã có sẵn ba interface `_system` mà màn flow dùng:
`system-manual-flow-select`, `system-collections`, `system-inline-fields` (port của Directus, 016).

### 018: Insights, Activity, Notifications

Trạng thái: Đã xong 2026-10-18 (12b7246). Thư mục: `specs/018-insights-activity-notifications/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/018-insights-activity-notifications và đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Module Insights: tạo dashboard, thêm và sắp xếp panel (metric, metric list, meter, time series, line chart, bar chart, pie chart, list, label, variable, relational variable), lọc theo biến dashboard. Module Activity: xem nhật ký hoạt động, lọc theo user, collection, hành động. Notifications: chuông thông báo, đánh dấu đã đọc, mở item liên quan. Luồng giống Directus. Tham chiếu directus/app/src/modules/insights, activity, directus/app/src/panels. Giao diện theo design-system/ (TailAdmin: theme, component-specs, layout-patterns; dùng khung app của 012); màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: dashboard tạo ở Directus hiển thị đúng trên app mới.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Tập trung: panel biểu đồ, biến dashboard, notifications, kéo thả và đổi cỡ tile.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 018: /insights, /insights/:primaryKey(/:panelKey), /activity(/:primaryKey) port từ directus/app/src/modules/{insights,activity} và stores/insights.ts; 11 panel dạng registry tĩnh src/panels (apexcharts 4.7.0, màu mặc định từ token D-108, bảng sr-only cho biểu đồ); dữ liệu panel qua một POST /graphql gộp; biến dashboard; danh sách activity trên layout wrapper của 014; chuông + drawer thông báo; E2E insights-*/activity/notifications, payload suite, fixture bo_insights.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature FE (design-system, a11y, ba cấu hình)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5, 6; Lượt 3 = Phase 7, 8, 9; Lượt 4 = Phase 10, 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Lượt 2 (Phase 5, 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Lượt 3 (Phase 7, 8, 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=018-insights-activity-notifications khi chạy script .specify. Lượt 4 (Phase 10, 11). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Ghi chú từ 014 (đưa vào spec 018): `/content/directus_dashboards` và `/content/directus_activity` chuyển hướng sang
`/insights`, `/activity` (khung của 012, D-72); 018 thay khung bằng màn thật, giữ route.

Ghi chú từ 015 (đưa vào spec 018): drawer thông báo chưa có danh sách upload TUS dở (D-90); khi 018 làm drawer thông báo
thì thêm danh sách này như Directus (`tusResumableUploadsChanged`), `utils/upload-file.ts` đã giữ việc tiếp tục upload
dở khi chọn lại cùng file.

Ghi chú từ 017 (đưa vào spec 018): `BoWorkspace` và `BoWorkspaceTile` (`src/components/workspace`, port của
`v-workspace`, `v-workspace-tile`) đã có cho canvas flows: kéo bám lưới 18 px, menu tile, `data-pos-x/y`; chưa có resize
và zoom mà dashboard Insights cần. `/content/directus_operations` không chuyển hướng, giống Directus (`get-route.ts`
không có dòng đó).

Ghi chú từ 016 (đưa vào spec 018): thông báo dạng snackbar của Directus vẫn là notice tại chỗ và hộp lỗi (D-66 của 013);
`settingsStore.updateSettings` và các màn Settings dùng `notify`/`showUnexpectedError`. Khi 018 làm Notifications thì
xét lại cách hiển thị này.

### 019: Đóng gói và triển khai đa instance

Trạng thái: Đã xong 2026-10-20 (56/56 task, CI 39371162920). Thư mục: `specs/019-deployment-packaging/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/019-deployment-packaging và đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Đóng gói app mới để triển khai: FE chạy 1 container, BE chạy nhiều container sau load balancer, cùng DB và Redis với Directus. FE: image nginx phục vụ file tĩnh ở /admin, đọc URL API và cấu hình từ biến môi trường lúc container khởi động, fallback về index.html cho route của SPA. BE: image chạy được với số replica tùy ý, không cần sticky session, có readiness và liveness probe qua /server/health, tắt máy an toàn khi nhận SIGTERM (ngừng nhận request, chạy nốt request đang dở, đóng kết nối DB và Redis). Định tuyến chung một domain: /admin/* vào FE, các path còn lại vào BE. Cung cấp docker-compose cho máy dev (Directus 11.17.4, BE 2 replica, FE, Postgres, Redis, MinIO làm S3) và manifest Kubernetes hoặc Helm chart cho môi trường thật (Deployment, Service, Ingress, HPA cho BE, dùng lại nguyên ConfigMap và Secret đang cấp cho Directus, không khai báo lại biến). Thay một instance Directus bằng BE mới chỉ cần đổi image, giữ nguyên toàn bộ biến môi trường. Tiêu chí chấp nhận: với BE 3 replica cộng 1 Directus, các bài test sau đều đạt: đăng nhập rồi gọi API lần lượt vào từng replica; sửa schema ở một replica thì replica khác thấy ngay; flow theo lịch chỉ chạy một lần mỗi lượt; upload TUS nhiều chunk qua các replica khác nhau vẫn thành công; tắt một replica khi đang tải không làm lỗi request.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Tập trung: uid container, CSP, lb có Directus trong pool, Helm dùng lại ConfigMap/Secret của Directus.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Node 22, pnpm 10, Nx monorepo. Feature 019 không đổi code API: image build bằng @nx-tools/nx-container 7.3.0 (target container, linux/amd64); image API chạy node uid 1000 dưới tini; image web nginx-unprivileged uid/gid 1001 phục vụ /admin (index no-cache, file immutable, CSP từ CONTENT_SECURITY_POLICY_* lúc start); deploy/compose (Directus 11.17.4, BE replica theo BACKOFFICE_REPLICAS, FE, Postgres, Redis, MinIO, lb nginx unprivileged có Directus trong pool; override separate-domain); deploy/helm/backoffice (Deployment/Service/Ingress/HPA, envFrom ConfigMap/Secret của Directus, label pool backoffice.io/api-pool, readiness /server/health, liveness /server/ping, preStop sleep, kiểm tra lúc install); suite tests/parity/src/deploy và job CI deploy, deploy-k8s (kind).
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. requirements: kiểm yêu cầu image, compose, Helm, acceptance nhiều replica
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5 đến 8; Lượt 3 = Phase 9, 10; Lượt 4 = Phase 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Lượt 2 (Phase 5 đến 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Lượt 3 (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE=019-deployment-packaging khi chạy script .specify. Lượt 4 (Phase 11). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

### 020: Extensions

Trạng thái: Đã xong 2026-10-22 (100/100 task, CI 39736093957). Thư mục: `specs/020-extensions/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/020-extensions và đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Hỗ trợ extension của Directus 11.17.4 trên API mới và app web mới: extension đã build cho Directus chạy được mà không cần build lại. Gỡ D-37, phần extensions của D-45, phần Extensions/Marketplace của D-93. Loại trong phạm vi: interface, display, layout, module, panel, hook, endpoint, operation, bundle; ngoài phạm vi: theme. API: port directus/api/src/extensions (manager, get-extensions, sync, installation, sandbox, wrap-embeds); nạp hook (filter, action, init, schedule, embed), endpoint, operation với cùng context như Directus (services, database, getSchema, env, logger, emitter...); env EXTENSIONS_PATH, EXTENSIONS_LOCATION, EXTENSIONS_MUST_LOAD, EXTENSIONS_AUTO_RELOAD, EXTENSIONS_SANDBOX_MEMORY, EXTENSIONS_SANDBOX_TIMEOUT; extension sandboxed chạy trong isolated-vm; /extensions trả schema thật, PATCH bật tắt, cài gỡ từ registry (bỏ 503), GraphQL extensions và update_extensions_item theo cùng hành vi. Nhiều instance (compose N replica, k8s nhiều pod, HPA): mọi node trong pool, cả Directus lẫn Backoffice, nạp cùng một bộ extension; bắt buộc EXTENSIONS_LOCATION khi chạy nhiều replica và Helm kiểm tra lúc install; reload qua kênh bus chung extensions.reload (cùng payload partialSync, origin); hook schedule dùng cùng tên lock <tên>:<index> với Directus; pod chỉ ready sau khi sync và nạp xong. Web, tương thích hoàn toàn: nạp /extensions/sources/index.js, đăng ký lúc chạy vào registry interface, display, layout, module, panel, operation; shim toàn bộ 77 component toàn cục v-* (directus/app/src/components/register.ts), PrivateView, PublicView, SharedView, 7 directive toàn cục, inject useStores, useApi (AxiosInstance), useSdk, useExtensions, shared deps vue, vue-router, vue-i18n, pinia, @directus/extensions-sdk, biến CSS --theme--* ánh xạ sang token. Shim theo design-system/ (TailAdmin): bọc Bo* khi đã có, giữ đủ props, slot, emit của v-*; component chưa có thì viết mới trên Reka UI và token theme, đủ trạng thái và bàn phím theo docs/component-specs.md. Màn Settings > Extensions và Marketplace theo design-system; màn chưa có mẫu thì ghi câu hỏi mở. Tiêu chí chấp nhận: cùng một bộ extension mẫu (mỗi loại một cái) chạy giống nhau trên Directus và app mới; hook bắn cùng event, endpoint trả cùng response, flow có operation tùy biến cho cùng kết quả; props, slot, emit của từng v-* shim khớp Directus; với BE 3 replica cộng 1 Directus (compose và kind): cài ở một node thì mọi node thấy, gỡ thì mọi node trả 404, hook schedule chạy một lần mỗi lượt, scale lên thì pod mới có extension trước khi ready.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Tập trung: shim v-*, shared dep của bundle, nhiều instance, marketplace, sandbox.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 020: port directus/api/src/extensions (manager, get-extensions, dòng settings, sync từ EXTENSIONS_LOCATION có lock theo máy, cài từ registry qua tar 7.5.19, sandbox isolated-vm, app bundle bằng rollup 4.59.0/rolldown với shared dep dạng bare specifier); 8 init event; endpoint trên app Express 4.21.2 (alias express4) gắn vào Nest Express 5; web: import map trong index.html cho vue, vue-router, vue-i18n, pinia 2.3.1, @directus/extensions-sdk; registry lúc chạy; apps/web/src/directus-shim (77 v-*, 3 view, 7 directive, 4 inject, useApi trên axios 1.15.0); 173 biến --theme--*; Settings > Extensions và Marketplace; fixtures tests/fixtures/extensions, profile extensions.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. release-gate: kiểm yêu cầu trước khi đóng feature (shim, nhiều instance, marketplace)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 6, trừ T096; Lượt 2 = Phase 7 đến 9; Lượt 3 = Phase 10 đến 12 và T096. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Lượt 1 (Phase 1 đến 6, trừ T096). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Lượt 2 (Phase 7 đến 9). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=020-extensions khi chạy script .specify. Lượt 3 (Phase 10 đến 12 và T096). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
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

### 021: Chạy độc lập: khởi tạo DB, migration và CLI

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
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/021-standalone-init-cli và đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Backoffice chạy độc lập: tự khởi tạo DB, chạy migration và có CLI giống Directus 11.17.4. Khởi động: image API chạy bootstrap rồi start giống directus/Dockerfile, không hỏi gì. DB trống: chờ DB 5 lần x 5 giây, chạy 15 seed yaml, migrate latest, createAdmin từ ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_TOKEN, ghi PROJECT_NAME, setOwner khi PROJECT_OWNER là email (không gửi report, D-38). DB đã cài: chỉ migrate latest. Không có lock, giống Directus. Vendor: Backoffice tự khởi tạo và migrate với Postgres và SQLite; vendor khác thì DB do Directus khởi tạo và migrate, Backoffice chỉ kiểm tra directus_migrations như hiện nay (ghi thành khác biệt). CLI cho apps/api, port directus/api/src/cli với cùng lệnh, option, log và exit code: start, init, bootstrap [--skipAdminInit], database install, database migrate:latest|up|down, users create|passwd, roles create, cache clear [--system|--data], count <collection>, schema snapshot|apply, security key:generate|secret:generate. Lệnh init chỉ hiện các vendor Backoffice hỗ trợ khởi tạo (Postgres, SQLite) và không chạy npm install driver vì driver đã có trong image (ghi thành khác biệt); dùng DB khác thì khởi tạo bằng Directus. Migration: port nguyên văn directus/api/src/database/migrations/run.ts và 101 file của 11.17.4, cùng custom migration trong MIGRATIONS_PATH; ghim 11.17.4. Tương thích: DB do Backoffice bootstrap thì Directus 11.17.4 khởi động, đăng nhập và migrate được, và ngược lại; validate-migrations.ts vẫn đạt. Deploy chế độ độc lập: compose có service chạy bootstrap một lần rồi mới start các replica API, không có Directus; Helm có Job hook pre-install/pre-upgrade tạo pod riêng chạy bootstrap một lần, Deployment chỉ tạo sau khi Job xong và pod API chỉ chạy start, ConfigMap/Secret mà Job cần phải có trước Job, không cần ConfigMap, Secret hay PVC của Directus; chế độ chạy chung của 019 giữ nguyên. Ngoài phạm vi khi chạy độc lập: gửi email, WebSocket, SAML, storage ngoài Local/S3 và các mục XI khác; liệt kê trong "Khác biệt so với Directus". Test đối chiếu trên Postgres và SQLite: bootstrap DB trống bằng Directus và bằng Backoffice rồi so sánh schema, các hàng hệ thống (bỏ qua uuid, thời gian, hash) và directus_migrations; chạy migrate latest/up/down với bộ custom migration mẫu ở cả hai app; so sánh output và exit code của từng lệnh CLI; acceptance deploy độc lập trên compose và kind (install, rồi upgrade có custom migration mới).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Tập trung: vendor ngoài Postgres/SQLite, chạy bootstrap nhiều replica, Helm Job, output và exit code của CLI.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 021: port directus/api/src/cli (commander 14.0.2, inquirer 12.11.0, chalk 5.6.2, liquidjs 10.27.2); apps/api/cli.js; image CMD node cli.js bootstrap && exec node cli.js start dưới tini; 15 seed yaml + seeds/run.ts; 101 migration 11.17.4 port nguyên văn + migrations/run.ts (port.test.ts kiểm); bootstrap, install, migrate chỉ Postgres và SQLite (D-145); compose override docker-compose.standalone.yml, Helm mode: standalone với Job pre-install/pre-upgrade; profile bootstrap.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. pre-tasks: kiểm yêu cầu trước khi chia task (bootstrap, migrate, CLI, deploy độc lập)
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 6; Lượt 2 = Phase 7, 8; Lượt 3 = Phase 9 đến 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Lượt 1 (Phase 1 đến 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Lượt 2 (Phase 7, 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=021-standalone-init-cli khi chạy script .specify. Lượt 3 (Phase 9 đến 11). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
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

### 022: Ẩn hiện ô tìm kiếm, Import, Export theo collection, migration riêng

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
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/022-collection-ui-toggles và đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Ẩn hiện ô tìm kiếm, Import, Export theo từng collection trong module Content của Backoffice, kèm bộ migration riêng của Backoffice. Dữ liệu: thêm ba cột vào directus_collections: bo_show_search, bo_show_import, bo_show_export, boolean, mặc định true, cho phép null; null hoặc chưa có cột thì hiểu là hiện (như hiện nay). Admin sửa ba cài đặt trong form collection của Settings > Data Model; nhãn en-US, vi-VN lấy từ ba dòng directus_fields (interface boolean, width half), nên Backoffice và Directus app cùng hiện ba toggle. Cài đặt áp dụng cho mọi người dùng, kể cả admin. Ô tìm kiếm: khi bo_show_search tắt, trang /content/:collection chỉ ẩn ô nhập từ khóa, giữ nút bộ lọc (cùng popover, cùng badge số bộ lọc); không gửi từ khóa lấy từ preset, bookmark hay URL; preset giữ nguyên; bộ lọc vẫn áp dụng. Import, Export: khi bo_show_import tắt, mục Import/Export của detail panel không có phần import (chọn file, chạy nền, nút Import); khi bo_show_export tắt, không có nút Export và link tải CSV của trang hiện tại; cả hai tắt thì không có mục. Chỉ là giao diện: API search, export, /utils/import, /utils/export không đổi, quyền vẫn do permission. Phạm vi: chỉ trang collection của Content; DrawerCollection, module khác và Directus app không đổi. Migration riêng: thư mục riêng apps/api/src/database/backoffice-migrations (không chung 101 migration port từ Directus), trạng thái trong bảng hệ thống backoffice_migrations cùng dạng directus_migrations; không ghi directus_migrations. bootstrap tạo bảng nếu chưa có rồi chạy migration riêng còn thiếu, trên mọi vendor, sau khi migration Directus đã đủ, dưới lock dùng chung (Redis khi có cấu hình) để nhiều replica khởi động cùng lúc chỉ một process chạy; migration Directus chưa đủ thì không chạy. Mỗi migration chỉ có up, chỉ dùng knex, chạy được trên 7 vendor, chạy lại được; không có down, không có lệnh CLI riêng. Lúc start, migration riêng thiếu hoặc lạ thì dừng và báo rõ. Backoffice coi backoffice_migrations là collection hệ thống như directus_migrations (danh sách collection hệ thống của API, ẩn, không truy cập qua /items, nhóm hệ thống ở Data Model, không vào snapshot). Migration đầu tiên 20261026A thêm ba cột và ba dòng directus_fields. Chạy song song: Directus 11.17.4 trên cùng DB không cần file, biến môi trường hay cấu hình mới; khởi động, đăng nhập, đọc ghi collection, snapshot/diff/apply, migrate:latest|up|down như trước; GET /collections và GET /fields/directus_collections của hai app giống nhau trừ backoffice_migrations (Directus trả meta null); Directus thấy ba cột (ba toggle không có tác dụng ở Content của Directus app) và bảng backoffice_migrations trong danh sách bảng chưa quản lý. Ghi thành khác biệt D-179 (giao diện Content), D-180 (migration riêng), D-181 (backoffice_migrations là collection hệ thống). Test: unit cho ẩn hiện và bộ chạy migration; E2E Content ba cấu hình với admin và user thường; profile bootstrap chạy migration, chạy lại, ba replica cùng lúc, so dump với Directus bỏ qua backoffice_migrations, cột bo_* và dòng directus_fields của chúng; bộ đối chiếu, blackbox collections/fields/schema trên DB đã migrate; vendor khác chạy hằng đêm.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Bỏ qua được: 10 câu đã chốt với chủ dự án ngày 2026-10-26.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 022 có cả BE và FE. BE: bộ chạy migration riêng là file mới apps/api/src/database/backoffice-migrations/index.ts (danh sách import tĩnh, không readdir) và run.ts (chỉ latest trên backoffice_migrations, tạo bảng nếu chưa có, chạy trong useLock().usingLock('backoffice-migrations', ...) của apps/api/src/lock (redlock khi có Redis, local khi không), đọc lại bảng sau khi lấy lock, flushCaches(true) sau khi chạy như run.ts của Directus); không sửa migrations/run.ts và 101 file port (port.test.ts giữ nguyên); không thêm lệnh CLI. Nối vào cli/commands/bootstrap/index.ts (cuối nhánh Postgres/SQLite, và nhánh vendor D-145 khi migrationsValid), database/validate-migrations.ts (kiểm tra thêm backoffice_migrations: thiếu hoặc lạ thì dừng). backoffice_migrations là collection hệ thống: thêm vào libs/system-data/src/collections/collections.yaml (hidden) và sửa isSystemCollection của libs/system-data (đang chỉ nhận tiền tố directus_) và của apps/web/src/stores/collections.ts. Migration 20261026A: hasColumn trước khi thêm cột, kiểm tra dòng directus_fields trước khi insert. FE: prop showSearch cho components/SearchInput.vue (giống showFilter: ẩn nút search, input, nút xóa; pill w-11; activate không mở khi tắt); prop showImport, showExport cho components/sidebar/ExportSidebarDetail.vue (phần import đang ở v-if="createAllowed", phần export gồm nút Export và link CSV); modules/content/routes/CollectionRoute.vue đọc meta.bo_show_search, meta.bo_show_import, meta.bo_show_export (!== false), activeSearch thay search cho layout wrapper và ExportSidebarDetail, v-if="showImport || showExport" cho ExportSidebarDetail. Test: dump của profile bootstrap (tests/parity/src/bootstrap) và cli.test.ts bỏ qua phần của Backoffice; bộ đối chiếu collections bỏ qua backoffice_migrations; test migration chạy trên SQLite in-memory.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. requirements: kiểm yêu cầu migration riêng và ba toggle
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Xếp task theo 3 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5, 6; Lượt 3 = Phase 7. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Lượt 2 (Phase 5, 6). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=022-collection-ui-toggles khi chạy script .specify. Lượt 3 (Phase 7). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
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

### 023: Filter theo path trong field json

Trạng thái: đã xong 2026-10-27. Ba lượt trên `main` (`7412cb45`..`9033b7d7`), 57/58 task, CI 40404290750 và 40423967360 xanh, benchmark-items 40423999222 và benchmark-web 40415449804 xanh; D-184..D-187 đã duyệt (C1: form path + kiểu ghép từ recipe Q-7, Input, Select). T055 (nightly MariaDB, MSSQL, Oracle, CockroachDB, postgres10) chưa chạy: chủ dự án quyết định. Kết quả từng lượt ở `research.md` "Kết quả lượt 1/2/3". Thư mục: `specs/023-json-path-filter/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/023-json-path-filter và đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Feature 023: filter theo path trong field json (json-path-filter). Bối cảnh: field kiểu json (cột json hoặc jsonb) hiện chỉ filter được _null/_nnull. API trả 400 "Invalid filter key" cho key json(field, path) trong filter; FieldList có mục "functions.json" nhưng gửi json(field) không có path nên cũng 400. Directus 11.17.4 giống vậy. Ví dụ: field transaction_data = {"Amount": 6000, "ApprovalCode": "940172", "Currency": "VND", "GatewayCode": "00", "GatewayID": "7051273", "RefCode": "0fb07794-..."}; người dùng cần lọc item có Amount = 6000. Mục tiêu: lọc item theo giá trị tại một path trong field json; field vẫn là json, schema và dữ liệu không đổi, chạy song song với Directus. Phạm vi: REST /items và mọi chỗ dùng chung query (export theo filter hiện tại) nhận key json(field, path), path cùng cú pháp với json() của fields: Amount, a.b, items[0].sku; thêm [*] nghĩa là khớp khi một phần tử bất kỳ của mảng khớp (VD items[*].sku). Người dùng chọn kiểu giá trị tại path: Text, Number, Boolean; toán tử theo kiểu (Text như string, Number như integer/float, Boolean như boolean). Dòng không có path hoặc giá trị khác kiểu thì không khớp, không làm lỗi cả query. Kiểu nằm trong query để bookmark giữ được. Field json ở collection hiện tại và qua quan hệ m2o. GraphQL /graphql có filter tương đương. Vendor: Postgres (cột json và jsonb) và SQLite; MySQL/MariaDB, MSSQL, Oracle, CockroachDB trả 400 với thông báo rõ. Quyền: kiểm quyền đọc trên field gốc như filter thường; path chỉ đi qua binding, không ghép chuỗi SQL. UI: filter của trang Content (sidebar filter, bookmark/preset) và DrawerCollection: khi chọn hàm json của field json thì gõ path và chọn kiểu; nhãn functions.json có en-US và vi-VN. Mọi chỗ khác dùng filter (permission/policy, flow, insights, validation của field) không hiện hàm json; API từ chối json path trong filter của permission. Khác biệt với Directus, chủ dự án đã chấp nhận ngày 2026-10-27, ghi từ D-184: 1. Bookmark/preset có json path lưu vào directus_presets dùng chung; Directus app mở bookmark đó bị lỗi 400: chấp nhận. 2. Chỉ dùng trong filter của Content và drawer chọn item. 3. Với request có json path, Directus trả 400 còn Backoffice trả 200; parity suite ghi nhận khác biệt này, mọi request khác vẫn phải giống Directus, kể cả GraphQL introspection/SDL. 4. Chỉ cần API Backoffice hỗ trợ: ở chế độ shared-domain (compose api_pool, Helm Service -api) pool có cả Directus nên request có json path rơi vào Directus sẽ nhận 400; không thêm định tuyến ở lb. Ngoài phạm vi: tự tạo index; search trong json; aggregate/groupBy theo path; MySQL, MSSQL, Oracle, CockroachDB.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Tập trung vào: cú pháp mang kiểu giá trị trong query (VD json(field, path, number) hay cách khác) dùng chung cho REST, GraphQL và bookmark; ngữ nghĩa [*] với _neq, _nin, _null (một phần tử khớp hay mọi phần tử); Text có phân biệt hoa thường không; Number có khớp chuỗi số "6000" không; API có chặn json path trong filter của flow condition và validation của field không; input GraphQL mới ảnh hưởng introspection parity thế nào.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 023 có cả BE và FE, không thêm dependency. API: parse-filter-key.ts, get-filter-type.ts, filter/operator.ts (key.split('.') hỏng với path có dấu chấm), filter/index.ts (m2o qua getColumnPath), helpers/fn/json và dialects postgres.ts (json và jsonb, ->> và ép kiểu an toàn theo json_typeof/jsonb_typeof, json_array_elements cho [*]) và sqlite.ts (json_extract, json_type, json_each cho [*]); dialect khác ném InvalidQueryError; permissions extract-fields-from-query.ts kiểm quyền trên field gốc; filter input của GraphQL và normalizer parity cho introspection/SDL. Web: FieldList.vue gõ path và chọn kiểu khi chọn hàm json, chỉ bật bằng prop; filter của Content và DrawerCollection bật prop đó; nhãn functions.json en-US/vi-VN ngoài script sync. Test: unit API cho Postgres và SQLite, parity tests/parity/src/items ghi khác biệt D-184+, blackbox json-fields giữ nguyên, E2E filter Content trong ba cấu hình, benchmark 10 triệu dòng có và không có expression index. Ghi D-184+ vào spec và migration-guide.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. api-compat: kiểm khác biệt D-184+ có ghi đủ, request không có json path vẫn giống Directus, quyền trên field gốc, path chỉ qua binding, Postgres và SQLite
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Chia ba lượt như 020–022: lượt 1 API REST (Postgres, SQLite, m2o, [*], quyền, chặn json path trong permission) với unit và parity; lượt 2 Web (FieldList, Content, DrawerCollection, nhãn) với E2E; lượt 3 GraphQL, parity introspection, benchmark, tài liệu. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Lượt 1: API REST (Postgres, SQLite, m2o, [*], quyền, chặn json path trong permission) với unit và parity. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Lượt 2: Web (FieldList, Content, DrawerCollection, nhãn) với E2E. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=023-json-path-filter khi chạy script .specify. Lượt 3: GraphQL, parity introspection, benchmark, tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của owner (2026-10-27):

| Câu hỏi                          | Chốt                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Kiểu field                       | Giữ `json`, không đổi schema hay dữ liệu                                          |
| DB vendor                        | Postgres và SQLite; vendor khác trả 400                                           |
| Kiểu giá trị tại path            | Người dùng chọn trong UI: Text, Number, Boolean                                   |
| Nhập path                        | Gõ tay, cùng cú pháp với `json(field, path)` của `fields`                         |
| Phạm vi thêm                     | Field json qua m2o, phần tử bất kỳ của mảng `[*]`, GraphQL, DrawerCollection      |
| Bookmark mở trên Directus app    | Lỗi 400, chấp nhận                                                                |
| Chỗ dùng filter json             | Chỉ filter của Content (và drawer chọn item)                                      |
| Khác biệt parity                 | Đồng ý ghi thành khác biệt D-184+                                                 |
| Định tuyến lb chế độ shared-domain | Không thêm; API Backoffice hỗ trợ là đủ, request rơi vào Directus nhận 400      |

Không sửa constitution: Nguyên tắc III cho phép khác biệt API khi đã ghi theo Nguyên tắc X (ghi trong spec, nêu lý do,
tech lead duyệt).

Ghi chú đưa vào spec và plan 023 (đọc code ngày 2026-10-27; SQL thử bằng test tạm với Knex `pg`, chưa chạy trên DB
thật):

- Field `json` trên Postgres tạo cột `json`, không phải `jsonb` (`table.json()` ở
  `apps/api/src/services/fields.service.ts:955`); cột `jsonb` tạo tay vẫn đọc là field `json`
  (`apps/api/src/schema/get-local-type.ts:73`).
- Filter `json(metadata, color)` trả 400 `Invalid filter key`: `parseFilterKey` lấy tên field là `"metadata, color"`
  (`apps/api/src/utils/parse-filter-key.ts`, giống hệt Directus). Field json chỉ có toán tử `null`, `nnull`
  (`getFilterOperatorsForType`).
- Sort theo `json()` đã chạy: `order by "products"."metadata"::json->$1 desc` (`::jsonb` với cột jsonb). `fields=json(...)`
  có blackbox `json-fields`.
- UI: `FieldList.vue` hiện mục `functions.json` vì `getFunctionsForType('json')` = `['count', 'json']`, gửi `json(field)`
  không có path, API trả 400 `requires json(field, path) format`
  (`apps/api/src/database/helpers/fn/json/parse-function.ts:48`). Directus app giống vậy (`VFieldListItem.vue:45`); en-US
  của Directus thiếu `functions.json`. `getOutputTypeForFunction('json')` = `undefined` nên UI hiện danh sách toán tử mặc
  định.
- `apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts:35` tách key bằng `split('.')`, hỏng với path có dấu
  chấm.
- Kiểu `json` của Postgres không có toán tử `=`: so sánh phải dùng `->>` rồi ép kiểu; Number cần ép an toàn theo
  `json_typeof`/`jsonb_typeof` để một dòng không phải số không làm lỗi cả query.
- Hàm `json()` đã có cho postgres (cả cockroachdb, redshift), mysql, sqlite, mssql, oracle
  (`apps/api/src/database/helpers/fn/dialects/*.ts`).
- Lb: `deploy/compose/lb/shared-domain.conf` có `directus:8055` và `backoffice-api` trong `api_pool`; Helm Service `-api`
  chọn pod theo label pool dùng chung. Chế độ separate-domain chỉ có Backoffice.
- Hiệu năng [Inference]: `->>` không dùng index thường; expression index (VD `((transaction_data->>'Amount'))`) tạo tay.

### 024: API chặn tìm kiếm, Import, Export theo cài đặt collection

Trạng thái: đã xong 2026-10-27. Hai lượt trên `main` (`48b6f82f`..`10556348`), 44/44 task, CI 40534561817 xanh,
benchmark-items 40534659010, benchmark-graphql 40534690242 và benchmark-web 40541712241 xanh; D-188..D-188.4 đã duyệt.
Kết quả từng lượt ở `research.md` "Kết quả lượt 1", "Kết quả benchmark".
Mở rộng 022: tắt `bo_show_search`, `bo_show_import`, `bo_show_export` thì API Backoffice cũng chặn,
không chỉ ẩn giao diện. Sửa FR-008 ("chỉ là giao diện") và FR-009 (DrawerCollection) của 022. Thư mục:
`specs/024-collection-toggles-api/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

Không có bước 0: không sửa constitution. Nguyên tắc III cho phép khác biệt API khi đã ghi theo Nguyên tắc X (ghi trong
spec, nêu lý do, tech lead duyệt), như 023. Không thêm cột, không thêm migration: dùng ba cột của migration 20261026A.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/024-collection-toggles-api và đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Feature 024: mở rộng 022, API Backoffice chặn tìm kiếm, import, export theo ba cài đặt của collection. Bối cảnh: 022 thêm bo_show_search, bo_show_import, bo_show_export vào directus_collections (migration 20261026A) nhưng chỉ ẩn giao diện trang Content; FR-008 của 022 giữ API như Directus nên người dùng có quyền vẫn gọi thẳng API được. Mục tiêu: tắt cài đặt nào thì API Backoffice chặn phần đó trên collection đó; spec này sửa FR-008 và FR-009 của 022. Chặn: bo_show_search tắt thì chặn tham số search của GET và SEARCH /items/:collection (kể cả search trong body của SEARCH và khi có aggregate, groupBy) và đối số search của query items, aggregated trên /graphql; bo_show_export tắt thì chặn ?export= (mọi định dạng) trên /items/:collection và /items/:collection/:pk, và POST /utils/export/:collection; bo_show_import tắt thì chặn POST /utils/import/:collection. Lỗi: 403 FORBIDDEN như ForbiddenError hiện có (REST trả {errors}, GraphQL trả lỗi trong errors, schema GraphQL không đổi). Áp dụng cho mọi người dùng, kể cả admin, share và public. null hoặc chưa có cột thì hiểu là bật (FR-007 của 022). Giữ nhãn ba toggle; spec ghi rõ tắt toggle là ẩn giao diện và chặn API. Chỉ chặn ở lớp HTTP (controller REST, resolver GraphQL): flow, extension và service nội bộ (ItemsService, ImportService, ExportService) không bị chặn, file port giữ nguyên văn. Collection hệ thống không đổi. Web: DrawerCollection theo bo_show_search như trang Content (ẩn ô nhập từ khóa, giữ nút bộ lọc, không gửi từ khóa lấy từ preset), sửa FR-009 của 022. Chạy song song: không sửa directus/; Directus 11.17.4 cùng DB không đổi hành vi. Khác biệt với Directus, chủ dự án đã chấp nhận ngày 2026-10-27, ghi từ D-188: 1. Request bị chặn: Directus trả 200, Backoffice trả 403; mọi request khác vẫn phải giống Directus, kể cả GraphQL introspection/SDL. 2. Ở chế độ shared-domain (compose api_pool, Helm Service -api) pool có cả Directus nên request rơi vào Directus không bị chặn: chấp nhận như 023, không thêm định tuyến ở lb; chặn đủ ở standalone và separate-domain. 3. Directus app ở cấu hình proxy tới API mới: tìm kiếm, import, export của collection đã tắt nhận 403. 4. DrawerCollection theo cài đặt tìm kiếm. Response cache dùng chung với Directus không được trả response đã cache cho request bị chặn. Test: unit API cho từng route; parity items, utils, graphql ghi khác biệt D-188, request khi toggle bật vẫn giống Directus; E2E Content và DrawerCollection ba cấu hình với admin và user thường; đảo bước API của apps/web-e2e/src/content-collection-toggles.spec.ts (đang chờ 200 theo FR-008 của 022).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Bỏ qua được: 8 câu đã chốt với chủ dự án ngày 2026-10-27 (7 câu trước specify, FR-017 khi specify); search rỗng, GraphQL nhiều field, bookmark trong drawer, câu thông báo 403 đã ghi ở Edge Cases, FR-006. Tập trung vào: thời điểm cài đặt có tác dụng trên mọi replica khi Directus app đổi (FR-013); share và public có quyền đọc collection tắt cài đặt; mutation GraphQL có đối số search.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 024 có cả BE và FE, không thêm dependency, không thêm migration. API: một hàm dùng chung đọc ba cài đặt của collection từ cache hệ thống dùng chung, xóa theo schemaChanged (FR-013; SchemaOverview không có ba cột này, directus/api/src/utils/get-schema.ts:129-131, nên không thêm vào SchemaOverview đang chia sẻ với Directus qua Redis mà đọc riêng, ví dụ cache key riêng trong systemCache hoặc đọc directus_collections qua CollectionsService meta); mutation GraphQL có search từ chối trước khi ghi; kiểm tra chạy trước checkCacheMiddleware (apps/api/src/app-pipeline.ts:167, response cache dùng chung với Directus) hoặc research chứng minh cache không trả response cho request bị chặn; điểm chặn: items.controller.ts (SEARCH, GET :collection, GET :collection/:pk với export), middleware/respond.ts (export), utils.controller.ts (import/:collection, export/:collection), resolver GraphQL cho đối số search (services/graphql/schema/read.ts:673, :702, :799) không đổi schema. Không sửa ItemsService, ImportService, ExportService. Web: DrawerCollection.vue (apps/web/src/components/drawers/DrawerCollection.vue:204) truyền show-search cho SearchInput theo meta.bo_show_search !== false và dùng activeSearch như CollectionRoute.vue; kiểm tra DrawerCollection của directus-shim; list-o2m và list-m2m (ListO2M.vue:68, :163; ListM2M.vue; use-relation-multiple.ts:407, :486) ẩn ô search của enableSearchFilter khi collection liên quan tắt bo_show_search. Test: unit controller và resolver; parity tests/parity/src/items, utils, graphql với entry http D-188 như D-184; E2E đảo bước API của content-collection-toggles.spec.ts, thêm bước DrawerCollection. Ghi D-188+ vào spec và migration-guide; ghi chú "sửa bởi 024" ở FR-008, FR-009 của spec 022.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. api-compat: kiểm khác biệt D-188+ có ghi đủ, request khi toggle bật vẫn giống Directus, mọi đường vào search/import/export đều chặn, response cache không lọt, flow và extension không bị chặn
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Chia hai lượt: lượt 1 API (REST, GraphQL, response cache, unit, parity D-188); lượt 2 Web (DrawerCollection, list-o2m, list-m2m), E2E ba cấu hình, tài liệu (spec 022, migration-guide, CLAUDE.md). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Lượt 1: API (REST, GraphQL, response cache) với unit và parity D-188. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=024-collection-toggles-api khi chạy script .specify. Lượt 2: Web (DrawerCollection), E2E ba cấu hình, tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của owner (2026-10-27):

| Câu hỏi                            | Chốt                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| Định tuyến lb chế độ shared-domain | Không thêm, như 023; request rơi vào Directus không bị chặn, ghi giới hạn vào spec        |
| DrawerCollection                   | Theo `bo_show_search` như trang Content (sửa FR-009 của 022)                              |
| Admin                              | Bị chặn như mọi người (như FR-006 của 022)                                                |
| Mã lỗi                             | 403 `FORBIDDEN`                                                                           |
| Lớp chặn                           | Chỉ HTTP (controller REST, resolver GraphQL); flow, extension, service nội bộ không chặn  |
| GraphQL                            | Chặn đối số `search` trên `/graphql`, schema không đổi                                    |
| Nhãn ba toggle                     | Giữ nguyên, không thêm migration                                                          |
| Đường tìm kiếm khác (specify)      | Chặn mọi đường: `GET :id`, `PATCH`/`DELETE` theo query, `deep._search`, GraphQL quan hệ, body query của `/utils/export` (FR-017) |
| Mutation GraphQL có `search` (clarify) | Từ chối trước khi ghi, không tạo/sửa item (FR-017)                                     |
| `list-o2m`, `list-m2m` "Search Filter" (clarify) | Ẩn ô nhập từ khóa theo cài đặt của collection liên quan, giữ bộ lọc (FR-014)  |
| Đọc ba cài đặt ở API (clarify)     | Từ cache hệ thống dùng chung, xóa theo `schemaChanged`; sửa SQL thì xóa cache (FR-013)   |

Ghi chú đưa vào spec và plan 024 (đọc code ngày 2026-10-27, chưa chạy thử):

- FR-008 của 022 có test E2E chờ 200: `apps/web-e2e/src/content-collection-toggles.spec.ts:143-157` (`?search=`,
  `?export=csv` trên `bo_content`). Lượt 1 làm đỏ bước này nếu E2E chạy với API mới; đảo trong cùng lượt hoặc tách bước
  API sang lượt 1.
- Điểm vào: `apps/api/src/controllers/items.controller.ts:77-88` (SEARCH, GET dùng chung `readHandler`),
  `apps/api/src/middleware/respond.ts:78` (export json, csv, csv_utf8, xml, yaml, chạy cho mọi route gọi `respond`),
  `apps/api/src/controllers/utils.controller.ts:121` (import) và `:169` (export), đối số `search` của GraphQL ở
  `apps/api/src/services/graphql/schema/read.ts:673`, `:702`, `:799`.
- `checkCacheMiddleware` chạy ở `apps/api/src/app-pipeline.ts:167`, trước mọi route, cho GET và `/graphql`. Key cache
  giống Directus (005), nên [Inference] response `?search=` mà Directus đã cache có thể được trả trước khi tới controller.
- SchemaOverview chỉ đọc 5 cột của `directus_collections` (`directus/api/src/utils/get-schema.ts:129-131`), nên API chưa
  có sẵn `bo_show_*` trong `req.schema`.
- Lb: `deploy/compose/lb/shared-domain.conf:12` có `directus:8055` trong `api_pool`.
- DrawerCollection: `apps/web/src/components/drawers/DrawerCollection.vue:60` lấy `search` từ `usePreset`, `:204` dùng
  `SearchInput` chưa có `show-search`.
- D-188 chưa dùng ở `specs/`, `tests/parity/src/`, `CLAUDE.md` (kiểm 2026-10-27).

### 025: Quyền Import, Export theo policy, bỏ Share khỏi giao diện

Trạng thái: đã xong 2026-10-28. Ba lượt trên `main`: API `e5e60405`, web `b26cf4eb`, lb/Ingress `c3306b34`, sửa theo CI
`624d6ef9`, `0413f03c`, `7bbe1b95`, `ba4620e2`; 79/79 task; CI 40589749926 (web, E2E ba cấu hình, deploy, deploy-k8s
xanh; parity multi chập chờn do test, phiên 021 sửa `109b39e8`); benchmark-items 40580246665 và benchmark-web
40580286006 xanh. Sửa khi implement: FR-011 cộng dồn Use custom của nhiều policy (bộ lọc `_or`, field, định dạng hợp,
vẫn trong quyền read); `backoffice_permissions` bỏ khỏi Data Model như `backoffice_migrations`; M-1 (độ tương phản ô
mờ) chờ chủ design. Trước đó: đã chạy `/speckit.specify`, `/speckit.clarify` và `/speckit.plan` 2026-10-28 (`specs/025-policy-import-export/`:
spec FR-001..FR-034, D-189..D-189.7, checklist requirements đạt; 2 câu chốt khi specify: GraphQL `permissions_me` có
`import`, `export`; web theo luật Directus khi API là Directus; 5 câu chốt khi clarify: import có dòng vi phạm thì từ
chối cả file; export xin field ngoài giới hạn như read của Directus; `options` bản đầu chỉ có định dạng; public và share
cùng quy tắc; "Download Page as CSV" theo quyền export, không áp Use custom; plan: research R1–R14, data-model,
contracts api/web/tests, quickstart; D-189..D-189.7, path `/backoffice/permissions` và R1–R10 duyệt 2026-10-28, chủ dự
án kiêm tech lead; `/speckit.tasks` 2026-10-28: 79 task, ba lượt: API T001–T045, Web T046–T070, deploy và tài liệu
T071–T079; `/speckit.analyze` 2026-10-28: 0 CRITICAL, 3 HIGH, 6 MEDIUM đã áp: `SEARCH` có `export` trong body kiểm ở
controller, import vào collection hệ thống chỉ admin như Directus, sửa E2E hiện có lên lượt 1; còn 4 mục LOW;
`/speckit.checklist` api-compat 2026-10-28: 37 mục, 12 phát hiện đã sửa: kiểm export của `SEARCH` ở `validate-batch.ts`
cho mọi route, FR-035 mới (request khác giống Directus), D-189.1 thêm export có Use custom và Directus app ở proxy-api). Soạn 2026-10-28 từ các quyết định của owner (bảng cuối mục). Import và export thành hai action
cùng cấp create, read, update, delete trong ma trận quyền của policy, lưu ở bảng riêng `backoffice_permissions`;
Backoffice bỏ share khỏi giao diện (cột share của ma trận, mục Shares ở trang item, trang `/shared/:id`). Thư mục:
`specs/025-policy-import-export/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

Không có bước 0: không sửa constitution. Nguyên tắc II (3.2.0) cho phép migration riêng tạo bảng `backoffice_*`. Nguyên
tắc III và VI cho phép khác biệt API và giao diện khi đã ghi theo Nguyên tắc X (ghi trong spec, nêu lý do, tech lead
duyệt), như 023, 024 và D-130.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/025-policy-import-export và đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Feature 025: quyền import và export theo policy, hai action mới cùng cấp create, read, update, delete; Backoffice bỏ share khỏi giao diện. Bối cảnh: Directus 11.17.4 có 5 action (create, read, update, delete, share); export chỉ cần read, import cần create và update; 022 và 024 có toggle bo_show_import, bo_show_export theo collection, áp cho mọi người kể cả admin. Mục tiêu: admin cấp hoặc không cấp import, export cho từng policy trên từng collection, như các action khác. Lưu trữ: bảng hệ thống mới backoffice_permissions tạo bằng migration riêng của Backoffice (Nguyên tắc II 3.2.0, runner backoffice_migrations của 022), cùng dạng cột với directus_permissions (policy, collection, action, permissions, validation, presets, fields) và thêm options (json) cho cấu hình riêng của từng action; không có khóa ngoại tới directus_policies; action là chuỗi, để sau này thêm action khác mà không đổi schema; danh sách action và cấu hình của chúng khai báo ở một chỗ trong code. Không ghi action import, export vào directus_permissions: Directus 11.17.4 dựng sẵn 5 action rồi đọc infos[collection][action].access, nên action lạ làm GET /permissions/me trả 500 với người không phải admin (directus/api/src/permissions/modules/fetch-accountability-collection-access/fetch-accountability-collection-access.ts:50, đọc code, chưa chạy). Không seed dữ liệu: sau khi cài, người không phải admin không có import, export cho tới khi admin phân quyền lại. Phạm vi: mọi collection, kể cả collection hệ thống (Users, Files, Presets, Translations, export và import dashboard ở Insights); admin luôn có import, export; import cần import + create + update (giữ kiểm tra hiện có của ImportService); nhiều policy thì một policy cho phép là được, như Directus. Use custom cho import và export: bộ lọc dòng (export: dòng được xuất, AND với bộ lọc của read; import: dòng được ghi), giới hạn field (export: giao với field của read; import: cột được có trong file), định dạng file (export: csv, csv_utf8, json, xml, yaml; import: csv, json). Chặn ở ba điểm của 024: ?export= (guard trước response cache), POST /utils/export/:collection, POST /utils/import/:collection; lỗi 403 FORBIDDEN như 024. Thứ tự: toggle 024 tắt thì chặn mọi người; toggle bật thì xét quyền theo policy. GET /permissions/me thêm import và export cho mỗi collection, cùng dạng các action khác; web lấy quyền import, export từ đây và ghép với toggle 024. Ghi quyền qua endpoint riêng của Backoffice; ai sửa được directus_permissions thì sửa được; có activity và revisions; xóa policy hoặc collection qua Backoffice thì xóa dòng liên quan; dòng mồ côi (policy hoặc collection bị xóa qua Directus) bỏ qua khi đọc; nhân bản policy chép cả quyền import, export. Web, ma trận quyền của policy: 6 cột create, read, update, delete, import, export; bỏ cột share (không đổi PERMISSION_ACTIONS của libs/constants, không đụng dòng share đã có, nút All access và No access của hàng không xóa dòng share); vẫn hiện hàng directus_shares; nút All access và No access của hàng gồm cả import, export; ô import, export của collection tắt toggle 024 hiện mờ có ghi chú, vẫn lưu được; drawer Use custom của import, export có bộ lọc dòng, field, định dạng. Bỏ share khỏi giao diện: bỏ mục Shares ở trang item và route /shared/:id, không làm trang thay thế (link cũ rơi vào trang not found); API /shares và đăng nhập bằng share giữ như Directus. Chạy song song: không sửa directus/; Directus 11.17.4 cùng DB không đổi hành vi; Directus thấy backoffice_permissions là bảng chưa quản lý, như backoffice_migrations (D-181). Khác biệt với Directus, chủ dự án đã chấp nhận ngày 2026-10-28, ghi từ D-189: 1. GET /permissions/me có thêm import, export. 2. Import, export bị từ chối theo policy: Directus trả 200, Backoffice trả 403. 3. Response cache dùng chung: /permissions/me vẫn đọc và ghi cache như Directus; khi chạy cùng Directus, chấp nhận Backoffice có thể trả bản Directus đã cache (không có import, export) và ngược lại. 4. Ở shared-domain, request import, export rơi vào Directus không bị chặn, như 023 và 024. 5. Lb và Ingress đưa /permissions/me và endpoint ghi quyền mới về Backoffice, như /extensions/sources/ của 020. 6. Giao diện không còn share. 7. GET /collections khác Directus ở backoffice_permissions. Test: unit API (migration, service, ba điểm chặn, Use custom, /permissions/me); parity ghi khác biệt D-189+, mọi request khác vẫn giống Directus; E2E ba cấu hình cho ma trận quyền, import và export ở Content, Users, Files, Insights, phần share đã bỏ; deploy test cho định tuyến lb.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Bỏ qua được: các câu đã chốt với chủ dự án ngày 2026-10-28 (bảng quyết định của 025 trong SPECKIT-GUIDE.md, Clarifications của spec, gồm GraphQL permissions_me và luật Directus khi API là Directus). Tập trung vào các Assumptions: một dòng trong file import không thỏa bộ lọc dòng thì từ chối cả file (như lỗi validation hiện có, import chạy trong transaction) hay bỏ dòng đó; export yêu cầu field ngoài giới hạn thì trả 403 như read của Directus hay bỏ field; ngoài định dạng file, bản đầu có cấu hình nào khác (ví dụ số dòng tối đa); share và public có import, export không.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 025 có BE, FE và deploy, không thêm dependency. Migration: migration riêng thứ hai trong apps/api/src/database/backoffice-migrations (thêm vào BACKOFFICE_MIGRATIONS ở index.ts:15; chạy lại được và an toàn khi nhiều process cùng chạy như 20261026A) tạo backoffice_permissions, kiểu cột chạy được trên 7 vendor (policy cùng kiểu directus_permissions.policy, không khóa ngoại). backoffice_permissions là collection hệ thống của Backoffice như backoffice_migrations (libs/system-data/src/collections/collections.yaml:129, isSystemCollection; apps/api/src/services/graphql/schema/index.ts:50 nếu không đưa vào GraphQL). Service kế thừa ItemsService như PermissionsService (clearSystemCache khi ghi, xóa response cache theo CACHE_AUTO_PURGE như Directus, activity và revisions); endpoint riêng: plan đề xuất path (nên có một tiền tố chung cho endpoint riêng của Backoffice), chủ dự án duyệt theo D-code. Kiểm tra quyền: một hàm trong apps/api/src/permissions/modules/ dùng fetchPolicies, đọc dòng backoffice_permissions của các policy (có cache, xóa theo schemaChanged), gọi ở middleware/collection-toggles-guard.ts (?export=, trước checkCacheMiddleware), controllers/utils.controller.ts:127 (import) và :177 (export), sau assertToggle của 024; áp bộ lọc dòng và field vào query export (AND với read) và vào import (kiểm từng dòng; giữ kiểm tra create, update ở services/import-export.service.ts:228, :240); kiểm định dạng (import-export.service.ts:253 cho mime import, :840-888 cho định dạng export). /permissions/me: thêm import, export trong fetch-accountability-collection-access.ts của Backoffice (admin full), không đổi PERMISSION_ACTIONS ở libs/constants/src/permissions.ts:2, response cache giữ nguyên. Xóa collection (services/collections.service.ts:711 đang xóa directus_permissions) và xóa policy qua Backoffice thì xóa dòng backoffice_permissions. Web: app-permissions.ts:12 (editablePermissionActions) bỏ share, thêm import, export; PermissionsRow.vue:51 và SystemPermissions.vue (getPermission :79, setFullAccess, setNoAccess :147-186) đọc và ghi hai nguồn (o2m permissions của policy và backoffice_permissions), lưu backoffice_permissions sau khi lưu policy; PermissionsDetail.vue:64 thêm tab cho import, export (bộ lọc dòng, field, định dạng); routes/policies/use-duplicate.ts:32 chép thêm; use-collection-permissions.ts thêm importAllowed, exportAllowed từ /permissions/me; ExportSidebarDetail.vue:532 và các chỗ dùng (CollectionRoute.vue:141, UsersCollectionRoute.vue:344, FilesCollectionRoute.vue:610, PresetsCollectionRoute.vue:221, TranslationsCollectionRoute.vue:218, InsightsOverviewRoute.vue:126 và :294) ghép quyền với toggle 024; bỏ SharesSidebarDetail ở ItemRoute.vue:819 và route shared ở router/index.ts:91. Chuỗi en-US, vi-VN dùng khóa import, export sẵn có, thiếu thì thêm vào overlay. Deploy: deploy/compose/lb/shared-domain.conf (api_pool có Directus ở :12) thêm location cho /permissions/me và endpoint mới về bo_pool như /extensions/sources/ ở :52; Helm deploy/helm/backoffice/templates/ingress.yaml thêm path như /extensions/sources ở :32; deploy test tests/parity/src/deploy. Parity: tests/parity/src/normalizers.ts lọc bảng backoffice_* theo tiền tố (sửa chỗ lọc theo tên backoffice_migrations ở :122); /permissions/me ghi D-189 cho khóa import, export; tests/parity/src/permissions (matrix-harness.ts, matrix.ts). E2E: settings-permissions.spec.ts, settings-roles-policies.spec.ts (6 cột, Use custom, nhân bản policy), content-share.spec.ts và payload/comments-shares.spec.ts (bỏ phần giao diện share), import và export theo policy ở Content, Users, Files, Insights. Ghi D-189+ vào spec và migration-guide.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. api-compat: khác biệt D-189+ có ghi đủ, Directus 11.17.4 cùng DB không đổi hành vi, mọi đường vào import, export đều kiểm quyền theo policy, Use custom không cho nhiều hơn read, create, update, migration chạy lại được trên 7 vendor, mọi request khác vẫn giống Directus
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Chia ba lượt: lượt 1 API (migration, service và endpoint ghi quyền, ba điểm chặn, Use custom, /permissions/me, xóa collection và policy, unit, parity D-189+); lượt 2 Web (ma trận 6 cột, drawer Use custom, lưu và nhân bản policy, import và export ở các module, bỏ Shares và /shared/:id), E2E ba cấu hình; lượt 3 deploy (lb, Ingress, deploy test) và tài liệu (migration-guide, CLAUDE.md, SPECKIT-GUIDE.md). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Lượt 1: API (migration backoffice_permissions, service và endpoint ghi quyền, ba điểm chặn, Use custom, /permissions/me) với unit và parity D-189+. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Lượt 2: Web (ma trận 6 cột, Use custom, import và export ở các module, bỏ Shares và /shared/:id), E2E ba cấu hình. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=025-policy-import-export khi chạy script .specify. Lượt 3: deploy (lb, Ingress, deploy test) và tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của owner (2026-10-28):

| Câu hỏi                              | Chốt                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Nơi lưu quyền import, export         | Bảng riêng `backoffice_permissions`, không ghi vào `directus_permissions`                              |
| Dạng bảng                            | Như `directus_permissions` và thêm `options`; `action` là chuỗi, thêm action sau không đổi schema      |
| Khóa ngoại tới `directus_policies`   | Không có; dòng mồ côi bỏ qua khi đọc                                                                   |
| Dữ liệu có sẵn                       | Không seed; admin phân quyền lại                                                                       |
| Collection hệ thống                  | Áp dụng (Users, Files, Presets, Translations, Insights)                                                |
| Admin                                | Luôn có import, export; toggle 024 vẫn chặn                                                            |
| Quyền cần cho import                 | `import` + `create` + `update`                                                                         |
| Nhiều policy                         | Một policy cho phép là được                                                                            |
| Use custom                           | Có: bộ lọc dòng, giới hạn field, định dạng file                                                        |
| Điểm chặn                            | `?export=`, `/utils/export`, `/utils/import`                                                           |
| Thứ tự với toggle 024                | Toggle tắt thì chặn mọi người; toggle bật thì xét policy                                               |
| Web lấy quyền                        | Từ `GET /permissions/me` (thêm khóa `import`, `export`)                                                |
| Response cache của `/permissions/me` | Giữ đọc và ghi; chấp nhận lệch với Directus khi chạy chung                                             |
| Ghi quyền                            | Endpoint riêng của Backoffice; quyền sửa như `directus_permissions`; có activity, revisions            |
| Cột share trong ma trận              | Bỏ; không đụng dòng `share` cũ; All/No access không xóa dòng `share`                                   |
| Hàng `directus_shares` trong ma trận | Vẫn hiện                                                                                               |
| Ô import, export khi toggle 024 tắt  | Hiện mờ có ghi chú, vẫn lưu được                                                                       |
| Shares ở trang item và `/shared/:id` | Bỏ cả hai, không làm trang thay thế                                                                    |
| API `/shares`, đăng nhập bằng share  | Giữ như Directus                                                                                       |
| Lb, Ingress                          | `/permissions/me` và endpoint mới về Backoffice; request import, export rơi vào Directus không bị chặn |

Chốt khi `/speckit.specify` (2026-10-28): GraphQL `permissions_me` có `import`, `export` như REST; web theo luật Directus
và ẩn hai cột khi API là Directus. Chốt khi `/speckit.clarify` (2026-10-28): file import có dòng vi phạm bộ lọc hay cột
ngoài giới hạn thì từ chối cả file (FR-016); export xin rõ field ngoài giới hạn thì 403, `*` chỉ lấy field được phép
(FR-015); `options` bản đầu chỉ có định dạng file (FR-017); public và share cùng quy tắc với mọi policy (FR-011);
"Download Page as CSV" hiện theo quyền export, tạo file ở trình duyệt từ dữ liệu đã đọc, không áp Use custom (FR-028).

Ghi chú đưa vào spec và plan 025 (đọc code ngày 2026-10-28, chưa chạy thử):

- Directus không chịu action lạ trong `directus_permissions`:
  `directus/api/src/permissions/modules/fetch-accountability-collection-access/fetch-accountability-collection-access.ts:40-50`
  dựng sẵn 5 action rồi đọc `.access` của action đang duyệt. [Inference] Dòng `import` làm `GET /permissions/me` và
  `permissions_me` của `/graphql/system` trả 500 với người không phải admin.
- Snapshot của Directus bỏ bảng chưa quản lý (`directus/api/src/utils/get-snapshot.ts:27`, `excludeUntracked`), nên
  `schema apply` không xóa `backoffice_permissions`. Nếu ai đó "configure" bảng này trong Directus thì bảng vào
  snapshot.
- Khóa cache giống Directus (`apps/api/src/utils/get-cache-key.ts`: version, user, path, query). Mặc định
  `CACHE_AUTO_PURGE=false`, request có Referer từ `PUBLIC_URL/admin` bỏ bước đọc cache nhưng vẫn ghi
  (`apps/api/src/utils/should-skip-cache.ts`, `apps/api/src/middleware/respond.ts:36-45`).
- `ItemsService` xóa response cache khi ghi nếu `CACHE_AUTO_PURGE=true` (`apps/api/src/utils/should-clear-cache.ts`).
- Lb: `deploy/compose/lb/shared-domain.conf:12` có `directus:8055` trong `api_pool`, `:52` đưa `/extensions/sources/` về
  `bo_pool`; `standalone.conf` không có Directus trong pool.
- Link chia sẻ có dạng `<origin>/admin/shared/<id>` (`apps/web/src/components/sidebar/SharesSidebarDetail.vue:91`);
  `/admin/` của shared-domain đi tới Backoffice web (`shared-domain.conf:48`); route bắt mọi path là
  `apps/web/src/router/index.ts:101`.
- Định dạng: import nhận `application/json`, `text/csv`, `application/vnd.ms-excel`
  (`apps/api/src/services/import-export.service.ts:253`); export có json, xml, csv, csv_utf8, yaml (`:840-888`).
- `specs/025-*` chưa có; D-189 chưa dùng ở `specs/`, `tests/parity/src/`, `CLAUDE.md` (kiểm 2026-10-28).

### 026: Backoffice chạy cạnh Directus chỉ ở domain riêng

Trạng thái: Done 2026-10-28 (lượt 1 `4d92fa84`, CI 40649899202; lượt 2 `711912e7` + `9c51d772`, CI 40658073965; US3 kịch bản 2, 3 chưa kiểm tay vì không có môi trường chung domain). Đã chạy `/speckit.specify` 2026-10-28 (`specs/026-separate-domain-only/`: spec FR-001..FR-015,
SC-001..SC-007, US1 compose, US2 Helm, US3 chuyển từ chung domain; checklist requirements đạt; 2 câu chốt: Q1 user SAML
chỉ dùng Directus app ở domain Directus, Q2 sửa constitution) và bước 0 (constitution 3.3.0, 2026-10-28); spec 019 có
ghi chú "revised by 026"; `/speckit.clarify` 2026-10-28: 5 câu chốt Q3–Q7 (bảng cuối mục); thêm FR-015 rà soát chỗ lệch luồng Directus vì
chung domain ở spec 001–025 và code (2026-10-28); `/speckit.plan` 2026-10-28: plan.md, research.md (R1–R10, bảng FR-015 đủ: không
code nào trong apps/* lệch vì chung domain), data-model.md, contracts/{compose,helm-values,tests}.md, quickstart.md; không
Complexity Tracking; `/speckit.checklist` deploy 2026-10-28 (32 mục). `/speckit.tasks` 2026-10-28: tasks.md 29 task, hai lượt (T016, T029 đóng lượt). Còn: `/speckit.analyze`,
`/speckit.implement`. Bỏ chế độ chung domain của 019 (Directus và replica BE chung pool sau một lb): khi chạy cạnh
Directus, Backoffice chỉ ở domain riêng (US9 của 019 thành bố cục duy nhất); standalone (021) giữ nguyên. Chỉ đổi đóng
gói triển khai, không đổi code API và web, không thêm dependency. Thư mục: `specs/026-separate-domain-only/`. Làm trên:
`main`, không tạo branch. Model: mục 8, cột "feature còn lại".

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác). Bước 0 chạy trước
`/speckit.plan`.

**0. `/speckit.constitution`**

Feature 026 trái với Nguyên tắc VII ("BE ... sau load balancer, cùng với các instance Directus") và VIII ("không cần
khai báo lại"; 019 chỉ có ngoại lệ T079 cho `PUBLIC_URL` ở chế độ domain riêng). Đã chạy ngày 2026-10-28 sau
`/speckit.specify` (Clarifications Q2: A): constitution 3.3.0, theo yêu cầu của chủ dự án (kiêm tech lead).

```text
/speckit.constitution MINOR 3.2.0 → 3.3.0 (spec 026, chủ dự án duyệt 2026-10-28, Q2: A). Nguyên tắc VII: khi Backoffice chạy cạnh Directus (chung DB, Redis, storage), Backoffice PHẢI ở domain riêng: Directus giữ domain, /admin, Ingress, Deployment của nó và không vào pool API của Backoffice; pool API của Backoffice chỉ gồm replica BE; FE và BE của Backoffice chung domain của Backoffice (/admin/* vào FE, path khác vào BE); bỏ ý "BE sau load balancer cùng với các instance Directus" theo nghĩa chung pool, giữ ý ngang hàng trên cùng DB và Redis. Nguyên tắc VIII: PUBLIC_URL là biến duy nhất bản Backoffice đặt riêng khi chạy cạnh Directus (ngoại lệ T079 của 019 thành quy tắc); mọi biến khác dùng nguyên .env/ConfigMap/Secret của Directus. Nguyên tắc IV: lý do "request có thể đi vào bất kỳ instance nào" sửa cho đúng: hai app dùng chung trạng thái trên DB/Redis, token dùng được ở app kia, cookie theo domain.
```

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/026-separate-domain-only và đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Bỏ hẳn chế độ "chung domain" của spec 019 (FR-050: một domain, /admin → FE Backoffice, các path khác → pool gồm Directus + replica BE). Khi Backoffice chạy song song với Directus (chung DB, Redis, storage), hai bản PHẢI ở hai domain riêng: Directus giữ domain, /admin, Ingress, Deployment của nó và không vào pool API; Backoffice (FE + BE nhiều replica) ở domain riêng, pool API chỉ gồm replica BE, chỉ đặt riêng PUBLIC_URL (FR-071), kiểm tra cookie domain khi cài (FR-076). Chế độ domain riêng (US9, FR-070..FR-076) trở thành chế độ duy nhất khi có Directus; chế độ standalone (021, không Directus) giữ nguyên. Thay đổi compose mặc định, lb conf, Helm (mode shared, Ingress, label apiPool, checks, kind test), bộ test tests/parity/src/deploy, CI deploy/deploy-k8s, benchmark, deploy/README; các route bo_pool của 020 (D-137 /extensions/sources) và 025 (D-189.7 /permissions/me, /backoffice/) không còn cần khi Directus không ở trong pool. Ghi rõ FR nào của 019 bị thay (FR-045 Ingress chung một domain, FR-050, Q1, câu cuối FR-070, SC liên quan) và thêm dòng "revised by 026" vào 019.
```

**2. `/speckit.clarify`** (đã chạy 2026-10-28)

```text
/speckit.clarify Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Bỏ qua được: các câu đã chốt với chủ dự án ngày 2026-10-28 (bảng quyết định của 026 trong SPECKIT-GUIDE.md, Clarifications Q1, Q2 của spec). Tập trung vào các Assumptions: cổng compose dev (Directus 8090 có /admin của Directus, Backoffice 8091 như chế độ domain riêng đã test, hay Backoffice 8090 như standalone); giữ tên value Helm mode: shared (nghĩa "chạy cạnh Directus") hay đổi tên; values-separate-domain.yaml gộp vào values.yaml hay giữ làm ví dụ; helm upgrade release chung domain cũ: chỉ dừng và báo, hay có bước tự gỡ nhãn pool; US1 của 019 (thay image một service Directus) còn nằm trong phạm vi hỗ trợ không.
```

**3. `/speckit.plan`** (đã chạy 2026-10-28; không khác biệt D-xxx mới, không cần duyệt)

```text
/speckit.plan Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Node 22, pnpm 10, Nx monorepo. Feature 026 không đổi code API, web, image; không thêm dependency. Compose: deploy/compose/docker-compose.yml (lb cổng 8090 với lb/shared-domain.conf: api_pool có directus:8055 và backoffice-api, bo_pool cho /extensions/sources/, /permissions/me, /backoffice/) gộp docker-compose.separate-domain.yml (PUBLIC_URL của backoffice-api và backoffice-web, lb 8091:8081, lb/separate-domain.conf: 8080 → directus, 8081 → /admin FE, còn lại pool chỉ backoffice-api) vào mặc định; xóa docker-compose.separate-domain.yml và lb/shared-domain.conf; kiểm .env.example, .env.deploy-test, docker-compose.standalone.yml, docker-compose.shared-extensions.yml, init-env.sh. Helm deploy/helm/backoffice: values.yaml (mode: shared giữ tên, apiPool bỏ, domain.publicUrl và ingress.host bắt buộc ở mode shared, extraPaths bỏ ví dụ SAML), templates api-service.yaml (selector theo nhãn của release thay backoffice.io/api-pool), api-deployment.yaml (bỏ nhãn pool), api-only-service.yaml (xóa), ingress.yaml (bỏ ba path tới -api-only, một host Backoffice), _checks.tpl (thiếu domain thì dừng; FR-076 cookie domain mọi lần ở mode shared; FR-053 giữ), _helpers.tpl (backoffice.pool), NOTES.txt, values-separate-domain.yaml (xóa, Q5); ci/deps.yaml (không có nhãn pool, Directus ở host cms.test, chỉ kiểm), ci/kind-test.sh (bỏ patch nhãn pool cho Directus ở :50 và kiểm Service bo-api-only ở :57-63; api() ở :15 gọi Backoffice qua Host cms.test → host Backoffice, Directus vẫn qua cms.test; apiPool.name ở :129, :142; kiểm Directus không đổi, pod Directus mang nhãn cũ không nhận request), ci/test-template.sh (bỏ kiểm nhãn pool :40, api-only Service :55, lượt separate :58-61; kiểm :86). Test tests/parity/src/deploy: instances.ts (SEPARATE, lbUrl, boLbUrl, composeArgs), separate-domain.test.ts, compose.test.ts, smoke, sessions, schema, flows-schedule, shutdown và tus (tải qua lb domain Backoffice), extensions, backoffice-permissions, backoffice-migrations, image-swap; kiểm standalone, web-image, instances.test, global-setup. CI .github/workflows/ci.yml job deploy (bỏ lượt DEPLOY_MODE: separate-domain, còn mặc định và standalone), deploy-k8s; benchmark.yml không dùng deploy/compose (không đổi). Tài liệu: deploy/README.md (bảng cổng ở Máy dev :82; Extensions :162-163 route /extensions/sources; Domain riêng :193-207 thành bố cục mặc định; Kubernetes: bảng value apiPool :248, đoạn "Đưa Directus vào pool" :265-267 thay bằng mục chuyển từ chung domain sang domain riêng, đoạn 023/024 :270-278 về request rơi vào Directus, SAML :294-303; Chạy độc lập :324, :362; Quyền import, export :439-440 route D-189.7; Thay image :27 theo Q7; kiểm Tắt máy an toàn); FR-015: research.md quét đủ mọi bảng "Khác biệt so với Directus" (D-xx), Edge Cases, Clarifications, Assumptions của specs/001..025 cùng comment và nhánh code xử lý "API là Directus" (apps/api, apps/web, libs), xác nhận và bổ sung bảng "Rà soát chỗ lệch luồng Directus vì chung domain" của spec (lượt đầu: chỉ định tuyến lb/Ingress của 020 FR-047, 025 FR-031/D-189.7 cần gỡ; sửa chữ ở 020 FR-040, 021 FR-083, 023 D-184, 024 D-188, 025 D-189.1, FR-034, US5; giữ 003, 004–010 E2E qua reverse proxy, 012 FR-071, 014 D-39, 024 D-188.4, 025 D-189.2); dòng "Gỡ" chạm apps/api hoặc apps/web cần chủ dự án duyệt trước; ghi chú "(026: ...)" tại chỗ ở specs/020, 021, 023, 024, 025 theo bảng (FR-014); CLAUDE.md (dòng 019, 020, 025 nhắc separate-domain override, route lb/Ingress).
```

**4. `/speckit.checklist`** (đã chạy 2026-10-28: `checklists/deploy.md`, 32 mục, 20 phát hiện sửa vào spec; CHK021 thu hẹp phần CI của US3)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. deploy: không còn cấu hình nào đưa Directus vào pool hay domain của Backoffice, Directus không đổi Deployment/Service/Ingress, chỉ PUBLIC_URL đặt riêng, kiểm tra cookie domain và env đa instance chạy khi cài và nâng cấp, standalone không đổi, route của 020/025 vẫn do BE trả, bộ test deploy và kind phủ US1–US3, tài liệu chuyển đổi đủ bước
```

**5. `/speckit.tasks`** (đã chạy 2026-10-28; prompt thực tế thêm: đổi tên `lb/shared.conf`, override standalone đặt lại `PUBLIC_URL`, `accepted-differences.ts`, ghi chú ở spec 003, 004, 014)

```text
/speckit.tasks Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Chia hai lượt: lượt 1 compose (gộp override domain riêng vào mặc định, xóa shared-domain.conf), bộ test tests/parity/src/deploy, job CI deploy; lượt 2 Helm (values, templates, checks, NOTES), ci/kind-test.sh, ci/test-template.sh, job deploy-k8s, tài liệu (deploy/README.md có mục chuyển đổi, ghi chú "(026: ...)" tại chỗ ở spec 020, 021, 023, 024, 025 theo bảng rà soát FR-015, CLAUDE.md, SPECKIT-GUIDE.md). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, test, deploy test, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Lượt 1: compose mặc định domain riêng, bộ test deploy, job CI deploy. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=026-separate-domain-only khi chạy script .specify. Lượt 2: Helm chart, kind test, job deploy-k8s, tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa, xem CI.
```

Quyết định của owner (2026-10-28):

| Câu hỏi                          | Chốt                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Chế độ chung domain của 019      | Bỏ hẳn, không giữ làm tùy chọn                                                    |
| Sửa 019 hay viết spec mới        | Spec mới 026; 019 có ghi chú "revised by 026"                                     |
| Bố cục khi chạy cạnh Directus    | Hai domain; pool API của Backoffice chỉ gồm replica BE; Directus không vào pool   |
| Biến đặt riêng cho Backoffice    | Chỉ `PUBLIC_URL`; kiểm tra cookie domain (FR-076) khi cài, nâng cấp               |
| User SAML (Q1)                   | Chỉ dùng Directus app ở domain Directus                                           |
| Constitution (Q2)                | Sửa lên 3.3.0: VII, VIII, lý do của IV                                            |
| Standalone (021)                 | Giữ nguyên                                                                        |
| Route riêng của 020 và 025       | Bỏ khỏi lb và Ingress (D-189.7 gỡ, ghi chú D-137 bỏ); BE vẫn trả các path đó     |
| Rà soát spec trước (FR-015)      | Bảng chỗ lệch luồng Directus vì chung domain: gỡ, sửa chữ, hoặc giữ kèm lý do     |

Chốt khi `/speckit.clarify` (2026-10-28): Q3 compose dev giữ Directus `8090` qua lb (Directus app ở `/admin`),
Backoffice `8091`, Directus gọi thẳng `8095`, env chung giữ `PUBLIC_URL=http://localhost:8090` (FR-005); Q4 giữ tên
`mode: shared`, ghi rõ nghĩa "chạy cạnh Directus" (FR-006); Q5 xóa `values-separate-domain.yaml`, domain bắt buộc trong
`values.yaml` (FR-006); Q6 `helm upgrade` release cũ chỉ dừng và báo khi thiếu domain, chart không sửa Deployment
Directus, tài liệu có bước tay gỡ nhãn pool (FR-006, FR-013); Q7 giữ US1 của 019 như hợp đồng của image, service đổi
image phục vụ domain Backoffice với `PUBLIC_URL` riêng (FR-013).

Ghi chú đưa vào spec và plan 026 (đọc file ngày 2026-10-28, chưa chạy thử):

- `deploy/compose/lb/shared-domain.conf:10-14`: `api_pool` có `directus:8055` và `backoffice-api`; `bo_pool` cho
  `/extensions/sources/`, `/permissions/me`, `/backoffice/`.
- `deploy/compose/lb/separate-domain.conf`: cổng 8080 → `directus:8055`; cổng 8081 → `/admin` tới FE, còn lại pool chỉ
  `backoffice-api`. Override map 8091:8081, `PUBLIC_URL` `http://localhost:8091` cho `backoffice-api`, `backoffice-web`.
- Helm: `api-service.yaml:12` và `api-deployment.yaml:25` dùng nhãn `backoffice.io/api-pool`; `ingress.yaml:35,41,45`
  đưa ba path tới Service `-api-only`; `values-separate-domain.yaml:9-10` đặt `apiPool.name: backoffice-separate` để
  không pod Directus nào khớp; `values.yaml:81` có ví dụ SAML trong `extraPaths`.
- `ci/kind-test.sh:50` gắn nhãn pool cho Deployment Directus; `:129`, `:142` đặt `apiPool.name`.
- CI `.github/workflows/ci.yml` job `deploy`: ba lượt `parity-tests:deploy` (mặc định, `separate-domain`, `standalone`).
- `.github/workflows/benchmark.yml` không dùng `deploy/compose` (chữ "shared" trong file là "shared runner").
- Backoffice không có SAML (D-24 của 003: route `404`, không có trong `GET /auth`).

### 027: Khóa chính uuid tự sinh dùng UUID v7

Trạng thái: Done 2026-10-29. Đã chạy `/speckit.specify` 2026-10-29 (`specs/027-uuid-v7-primary-keys/`: spec US1–US4,
FR-001..FR-012, SC-001..SC-007, D-192; checklist requirements đạt) và `/speckit.clarify` 2026-10-29 (2 câu chốt, bảng
cuối mục) và bước 0 (constitution 3.4.0, 2026-10-29) và `/speckit.plan` 2026-10-29 (research R1–R11, đo thứ tự sắp trên
Postgres 16 và SQLite, data-model, contracts/{api,tests}.md, quickstart; không Complexity Tracking) và
`/speckit.checklist` api-compat 2026-10-29 (26 mục, 6 phát hiện đã sửa vào spec; CHK019 client ngoài kiểm id bằng mẫu
phiên bản 1–5); D-192 và rủi ro CHK019 duyệt 2026-10-29; `/speckit.tasks` 2026-10-29 (tasks.md 18 task, một lượt, T015
đóng lượt, T018 nightly do chủ dự án quyết); `/speckit.analyze` 2026-10-29 (0 CRITICAL, 4 MEDIUM, 5 LOW, đã sửa hết vào
spec, tasks, contracts, checklist). `/speckit.implement` 2026-10-29 (một lượt, `667314ad` + `dc027198`; local xanh trên
Postgres, SQLite, MySQL 8; CI 40753571299 xanh cho 027, benchmark-items 40762272466 xanh; T018 bỏ qua theo chủ dự án).
Khi tạo item mà field có `special: uuid` không có giá trị, API Backoffice sinh UUID v7 (RFC 9562, có mốc thời gian, sắp
theo thứ tự tạo) thay cho v4 của Directus, chỉ ở collection do người dùng tạo. Chỉ BE, một chỗ sinh id, không thêm
dependency (`uuid` 11.1.0 đã có trong `apps/api`), không migration. Thư mục: `specs/027-uuid-v7-primary-keys/`. Làm
trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**0. `/speckit.constitution`** (chạy sau `/speckit.clarify`, trước `/speckit.plan`; đã chạy 2026-10-29: 3.4.0)

Nguyên tắc II ghi "Dữ liệu app mới ghi ra (... uuid ...) PHẢI có định dạng giống hệt Directus". UUID v7 cùng dạng chuỗi
36 ký tự nhưng khác ký tự version, nên chủ dự án chọn sửa câu này (2026-10-29) thay vì chỉ ghi khác biệt D-192 theo
Nguyên tắc X. Khối dưới viết theo phạm vi đã chốt: chỉ collection do người dùng tạo.

```text
/speckit.constitution MINOR 3.3.0 → 3.4.0 (spec 027, chủ dự án duyệt 2026-10-29). Nguyên tắc II, ý "Dữ liệu app mới ghi ra (users, sessions, activity, revisions, files, hash mật khẩu argon2, uuid, ngày giờ, JSON) PHẢI có định dạng giống hệt Directus": thêm ngoại lệ: field có special uuid của collection người dùng, khi API Backoffice tự sinh giá trị, là UUID v7 (RFC 9562), cùng dạng chuỗi 36 ký tự 8-4-4-4-12 nên Directus 11.17.4 đọc ghi được; collection hệ thống (directus_*, backoffice_*) giữ UUID v4 như Directus, kể cả field người dùng thêm vào đó; id do client gửi giữ nguyên.
```

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/027-uuid-v7-primary-keys và đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. Feature 027: khóa chính uuid do API Backoffice tự sinh dùng UUID v7 thay cho v4. Bối cảnh: khi tạo collection với khóa chính "Generated UUID" (NewCollection.vue gửi type uuid, meta.special ["uuid"]; cột DB không có default), DB không tự sinh id; API sinh id lúc tạo item bằng transformer uuid của PayloadService (port của directus/api/src/services/payload.ts), hiện là randomUUID() của node:crypto = v4; id client gửi sẵn được giữ nguyên. Lý do (chủ dự án 2026-10-29): chuẩn bị cho phân trang dạng con trỏ (cursor, keyset) ở feature sau: UUID v7 tăng theo thời gian tạo, nên sắp theo id ra thứ tự tạo và id cuối trang dùng làm con trỏ được (WHERE id > <id cuối trang> ORDER BY id). 027 chỉ đổi cách sinh id, không làm phân trang con trỏ. Giới hạn spec phải ghi cho feature phân trang sau: id v4 đã có và id do Directus sinh không theo thời gian; trong một process id tăng dần (gói uuid giữ bộ đếm trong cùng mili giây), nhưng giữa nhiều replica chỉ theo thứ tự mili giây của đồng hồ từng máy; thứ tự sắp của cột uuid khác nhau theo vendor (plan kiểm). Mục tiêu: mọi item tạo qua API Backoffice (REST, GraphQL, import, flow, extension, vì tất cả đi qua ItemsService và PayloadService) mà field special uuid không có giá trị nhận UUID v7. Không đổi: id đã có, id client gửi, item tạo qua Directus 11.17.4 cùng DB (vẫn v4, nên một bảng có lẫn v4 và v7), default ở DB (gen_random_uuid()), dạng chuỗi trong request/response. Không thêm migration, không thêm dependency. Phạm vi đã chốt (chủ dự án 2026-10-29): chỉ field có special uuid không có giá trị của collection do người dùng tạo, gồm cả field không phải khóa chính; collection hệ thống (directus_*, backoffice_*) giữ v4 như Directus, kể cả field special uuid người dùng thêm vào collection hệ thống. Vì collection hệ thống giữ v4 nên POST /users/invite không bị ảnh hưởng: Joi của nó chỉ nhận role uuidv4 (directus/api/src/controllers/users.ts:287, apps/api/src/controllers/users.controller.ts:29; đã thử: id v7 trả lỗi "must be a valid GUID"). Luôn bật, không thêm biến môi trường (chủ dự án 2026-10-29). Khác biệt với Directus ghi từ D-192, chủ dự án duyệt theo Nguyên tắc X; Nguyên tắc II sửa ở bước 0 (constitution 3.4.0, chủ dự án chốt 2026-10-29), chạy trước plan. Test: unit transformer (v7 cho collection người dùng, v4 cho collection hệ thống, giữ id client gửi), test đối chiếu tạo item vẫn giống Directus trừ ký tự version của id, rà mọi validator UUID có ghim version.
```

**2. `/speckit.clarify`** (đã chạy 2026-10-29)

```text
/speckit.clarify Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. Bỏ qua được: phạm vi đã chốt 2026-10-29 (chỉ field special uuid không có giá trị của collection do người dùng tạo, gồm field không phải khóa chính; collection hệ thống directus_*, backoffice_* giữ v4, kể cả field người dùng thêm vào đó; luôn bật, không thêm biến môi trường). Constitution sửa ở bước 0 sau clarify, không hỏi lại; phân trang con trỏ ngoài phạm vi 027. Tập trung vào: mục "Cần xác nhận" của spec (id v7 chứa thời điểm tạo tới mili giây, collection không có field ngày tạo nay lộ thời điểm tạo: chấp nhận hay không); item tạo lồng nhau (o2m, m2m, a2o) trong một request: collection người dùng nhận v7, item lồng thuộc collection hệ thống (directus_files qua field file) nhận v4; junction của m2m tới collection hệ thống là collection người dùng nên nhận v7.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-192; đã chạy 2026-10-29: D-192 ghi ở spec, `CLAUDE.md`,
`accepted-differences.ts`, không ghi vào `migration-guide.md` vì file đó chỉ có quyết định giao diện, research R9; không
chạy `update-agent-context.sh` vì script bỏ các dòng "Recent Changes" từ dòng thứ 3 của `CLAUDE.md`)

```text
/speckit.plan Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 027 chỉ có BE, không thêm dependency (dùng v7() của uuid 11.1.0 đã có trong apps/api/package.json, catalog pnpm-workspace.yaml), không migration. Sửa transformer uuid ở apps/api/src/services/payload.service.ts:86; context của transformer (type Transformers, :36) chưa có collection, nên chọn cách đưa collection vào (thêm vào context ở processField :350, hoặc chọn generator trong processField), ghi comment khác biệt với DR ngay chỗ sửa (Nguyên tắc IX). Nhận biết collection hệ thống như code hiện có (tìm helper đang dùng cho directus_* và backoffice_*, không tự viết danh sách mới); collection người dùng = không phải collection hệ thống. Rà: các chỗ khác gọi randomUUID (migration port nguyên văn, metrics: giữ nguyên); Joi ghim version (users.controller.ts:29: giữ như Directus, role là collection hệ thống nên vẫn v4); test ghim v4 (cli security.test.ts:21, init/index.test.ts:34, tests/parity/src/bootstrap/cli.test.ts:170: là key, secret của CLI, không đổi); test đối chiếu tests/parity/src/items: id được che hay so nguyên văn, có cần entry khác biệt D-192 không. Kiểm thứ tự sắp ORDER BY id của cột uuid trên từng vendor (Postgres uuid, MySQL và SQLite char(36), MSSQL uniqueidentifier, Oracle, CockroachDB) với id v7 và ghi kết quả vào research.md làm giới hạn cho feature phân trang con trỏ. Benchmark: create items của benchmark-items với v7() so với randomUUID(). Ghi D-192 vào spec, design-system/docs/migration-guide.md, CLAUDE.md.
```

**4. `/speckit.checklist`** (tùy chọn; đã chạy 2026-10-29: `checklists/api-compat.md`)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. api-compat: khác biệt D-192 ghi đủ, request và response ngoài ký tự version vẫn giống Directus, DB do hai app cùng ghi vẫn đọc được ở cả hai bên, không validator nào trong luồng của Backoffice hay Directus từ chối id v7 được sinh ra, id client gửi giữ nguyên
```

**5. `/speckit.tasks`** (đã chạy 2026-10-29)

```text
/speckit.tasks Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. Một lượt: transformer uuid, unit test, test đối chiếu, chạy benchmark-items hiện có (research R8), tài liệu (spec, CLAUDE.md, tests/parity/README.md, SPECKIT-GUIDE.md; không migration-guide, research R9), task riêng chạy nightly.yml cho vendor khác do chủ dự án quyết định. Kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`** (đã chạy 2026-10-29)

```text
/speckit.analyze Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify.
```

**7. `/speckit.implement`** (đã chạy 2026-10-29)

```text
/speckit.implement Đặt SPECIFY_FEATURE=027-uuid-v7-primary-keys khi chạy script .specify. Một lượt. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của chủ dự án (2026-10-29):

| Câu hỏi                                       | Chốt                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| Phạm vi collection                            | Chỉ collection do người dùng tạo; `directus_*`, `backoffice_*` giữ v4                |
| Field special uuid không phải PK              | Theo cùng quy tắc: mọi field special uuid không có giá trị của collection người dùng |
| Field người dùng thêm vào collection hệ thống | Giữ v4                                                                               |
| Bật thế nào                                   | Luôn bật, không thêm biến môi trường                                                 |
| Constitution                                  | Sửa Nguyên tắc II ở bước 0 (MINOR 3.3.0 → 3.4.0)                                     |
| Lý do                                         | Chuẩn bị phân trang dạng con trỏ ở feature sau; 027 không làm phân trang             |
| Id v7 lộ thời điểm tạo (clarify)              | Chấp nhận, không thêm cảnh báo riêng ngoài spec                                      |
| Item tạo lồng (clarify)                       | Theo collection của chính item: junction nhận v7, file và user tạo lồng nhận v4      |
| D-192 (sau checklist)                         | Duyệt, kèm rủi ro client ngoài kiểm id bằng mẫu phiên bản 1–5 (CHK019)               |

Ghi chú đưa vào spec và plan 027 (đọc code ngày 2026-10-29):

- Chỗ sinh id duy nhất cho item: `apps/api/src/services/payload.service.ts:86-91` (`randomUUID()` khi action `create` và
  chưa có giá trị). Web không sinh khóa chính: các id tạm như `_${nanoid()}` của Insights bị thay bằng id của API.
- Validator không kiểm version: `apps/api/src/utils/is-valid-uuid.ts` (và bản Directus), `validate-keys.ts:22`,
  `UUID_REGEX` của `constants.ts:140` dùng trong `router-options.ts`.
- Validator có ghim v4: `apps/api/src/controllers/users.controller.ts:29` (bản port của
  `directus/api/src/controllers/users.ts:287`), `role` của invite. Đã thử với Joi của `apps/api`: id v4 qua, id v7 lỗi.
- Collection hệ thống có `special: uuid` trong `directus/packages/system-data/src/fields/*.yaml`: access, comments,
  dashboards, extensions, files, flows, folders, operations, policies, deployment\*, và các bảng khác.
- `ALLOWED_DB_DEFAULT_FUNCTIONS` (`constants.ts:106`) chỉ có `gen_random_uuid()`; Postgres 18 có `uuidv7()` nhưng ngoài
  phạm vi.
- D-192 chưa dùng ở `specs/`, `CLAUDE.md`, `design-system/docs/` (kiểm 2026-10-29).

### 028: Filter so sánh hai field của cùng collection

Trạng thái: Đã xong 2026-11-01 (specify, clarify 5 câu, plan R1–R12, checklist api-compat 26 mục, tasks 41 task, analyze 6 phát hiện đã sửa; docs 668f98d6; D-203..D-206 duyệt 2026-11-01). Ba lượt trên `main`: lượt 1 API REST a4ad7a21 + vá 3d9da1fc, 4181375d; lượt 2 web 9e626fb6; lượt 3 GraphQL + tài liệu d8ab586b, 590600b8; CI 41275601412 xanh, benchmark-items 41275639129 xanh. Directus đo ở T002: số 400, chuỗi 200 so chuỗi, timestamp/boolean/uuid 500 ở Postgres, 200 ở SQLite, MySQL 500/200/200. Vendor nightly (T040) chạy sau khi đóng theo yêu cầu chủ dự án. Soạn 2026-11-01 từ câu hỏi của chủ dự án ("thêm filter field a eq field b ở trang Content");
sáu câu chốt ở bảng cuối mục, code đọc ngày 2026-11-01 ở phần "Ghi chú". Thư mục: `specs/028-field-compare-filter/`.
Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi" (chạm apply-query, permissions, GraphQL schema như
023). Không sửa constitution (Nguyên tắc III cho phép khác biệt API khi ghi theo Nguyên tắc X), không thêm dependency,
không migration, không DDL.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus; ba chỗ dùng chung bị chạm gián tiếp):

- Bookmark/preset trong `directus_presets` chứa `$FIELD(b)`: Directus app mở bookmark đó so field với chuỗi nguyên văn
  `'$FIELD(b)'`. [Unverified] cột text ra 0 dòng, cột số/ngày trên Postgres lỗi ép kiểu; đo ở lượt 1 rồi ghi D-203 như
  D-184.1 (023 dự đoán 400, đo ra 403).
- Permission trong `directus_permissions` dùng chung: API Backoffice từ chối `$FIELD` khi lưu permission/validation (như
  D-185), nên Directus không bao giờ chạy filter đó.
- Response cache dùng chung: key là object-hash của path, query, user (`apps/api/src/utils/get-cache-key.ts`); từ 026
  request chỉ tới domain Backoffice nên Directus không đọc entry có `$FIELD`. [Inference]

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 028, D-203)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; danh sách đầy đủ kèm số dòng ở phần "Ghi chú"): `filter/operator.ts` (đã sửa ở 023),
`flatten-filter.ts` hoặc `extract-paths-from-query.ts` (port nguyên văn, lần đầu sửa), `permissions.service.ts` (hàm
chặn của D-185), GraphQL `schema/read.ts` + `utils/replace-funcs.ts` (đã sửa ở 023), web `system-filter/*` (port của
`directus/app/src/interfaces/_system/system-filter`, đã sửa ở 013 và 023). Không chạm: ItemsService, run-ast ngoài
operator.ts, dialect helpers (so sánh cột với cột là SQL chuẩn, mọi vendor), `parse-filter.ts` của `libs/utils`,
validate-query.ts, schema cache, flows, extensions, export (đi qua cùng filter), guard 024/025.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/028-field-compare-filter và đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Feature 028: filter so sánh hai field của cùng collection (field-compare-filter). Bối cảnh: filter của Directus 11.17.4 và Backoffice chỉ so field với giá trị cố định hoặc biến động ($NOW, $CURRENT_USER, $CURRENT_ROLE, $CURRENT_ROLES, $CURRENT_POLICIES); không có cách lọc item mà một field so với field khác của cùng item, ví dụ total > paid_amount (số với số) hay date_updated > date_published (ngày với ngày). Use case cụ thể chưa chốt (chủ dự án 2026-11-01), spec lấy hai ví dụ đó làm kịch bản chính và dữ liệu mẫu. Mục tiêu: trên trang Content người dùng thêm một dòng lọc "field a <toán tử> field b", API /items nhận cùng filter đó và trả đúng item, bookmark/preset giữ được; schema và dữ liệu không đổi, chạy song song với Directus. Cú pháp trong query: giá trị động $FIELD(<tên field>) ở vế phải, cùng dạng với $NOW: filter[total][_gt]=$FIELD(paid_amount), JSON {"total": {"_gt": "$FIELD(paid_amount)"}}; bookmark lưu nguyên chuỗi đó vào directus_presets. Phạm vi đã chốt (chủ dự án 2026-11-01): hai field cùng collection, không qua quan hệ (field m2o dùng cột khóa ngoại của nó, ví dụ user_created = assignee; clarify xác nhận); 6 toán tử so sánh _eq, _neq, _gt, _gte, _lt, _lte; không toán tử chuỗi (_contains, _starts_with...), không _in, _between; hai field phải cùng nhóm kiểu: số với số (integer, bigInteger, float, decimal), ngày giờ với ngày giờ (date, dateTime, timestamp), chuỗi với chuỗi (string, text), boolean với boolean, uuid với uuid; khác nhóm thì API trả 400 với thông báo rõ và UI chỉ liệt kê field cùng nhóm; mọi vendor (chỉ dùng so sánh cột với cột của SQL, không hàm riêng dialect); null ở một trong hai field thì không khớp như SQL (clarify chốt _neq với null). REST /items, SEARCH, export theo filter và GraphQL /graphql có filter tương đương, làm cùng feature. Quyền: kiểm quyền đọc trên cả field a và field b như hai filter key; field b không có quyền đọc thì lỗi như filter trên field không có quyền, không lộ giá trị. Chỉ dùng ở filter của trang Content (/content/<collection>: sidebar filter, bookmark); không ở DrawerCollection, permission/policy, flow, insights, validation và conditions của field; API từ chối $FIELD trong filter và validation của permission khi lưu như D-185. UI: trong ô giá trị của dòng lọc có nút chọn field (menu các field cùng nhóm kiểu của collection), chip hiện tên field b thay cho chuỗi $FIELD(...); gõ tay $FIELD(b) vẫn nhận; nhãn en-US và vi-VN. Khác biệt với Directus ghi từ D-203, chủ dự án duyệt theo Nguyên tắc X (không sửa constitution, không dependency, không migration, không DDL): 1. Bookmark/preset có $FIELD lưu vào directus_presets dùng chung; Directus app mở bookmark đó so field với chuỗi nguyên văn "$FIELD(b)" (0 dòng hoặc lỗi tùy kiểu cột, đo ở lượt 1 và ghi vào spec): chấp nhận. 2. Chỉ dùng trong filter của Content. 3. Request có $FIELD: Backoffice trả 200 đúng item, Directus trả kết quả khác; parity suite ghi khác biệt này, mọi request khác vẫn giống Directus, kể cả GraphQL introspection/SDL (input mới bị normalizer bỏ như D-186). 4. Chuỗi nguyên văn "$FIELD(...)" không còn lọc được như giá trị thường, giống $NOW ở Directus. Ngoài phạm vi: field qua quan hệ ($FIELD(author.age)), so với field của item khác, biểu thức (a + b), toán tử chuỗi, aggregate, index tự tạo (so hai cột không dùng index, ghi rủi ro quét bảng ở spec).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Bỏ qua được: phạm vi đã chốt 2026-11-01 (cùng collection, 6 toán tử so sánh, cùng nhóm kiểu với 400 ở API và UI chỉ liệt kê field cùng nhóm, chỉ trang Content, GraphQL cùng feature). Tập trung vào: nhóm kiểu chính xác (integer với float, date với timestamp, string với text, uuid với m2o tới users; time, hash, json, geometry, alias bị loại); null ở một vế với _neq (SQL không khớp; có đổi thành khớp không); so chuỗi phân biệt hoa thường theo collation từng vendor (chấp nhận khác vendor hay ép LOWER); field b không có quyền đọc trả 403 hay coi như không có; GraphQL: $FIELD trong _eq String chỉ chạy với field string, số/ngày/boolean cần input riêng như <f>_json hay toán tử _eq_field, và cách normalizer bỏ khỏi introspection; dòng lọc hiện gì khi field b bị xóa hay đổi tên (bookmark cũ); chip và menu chọn field dùng tên hiển thị hay key.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-203+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 028 có cả BE và FE, không thêm dependency, không migration, không DDL. API: apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts applyWhere (:139, đã sửa ở 023): nhận chuỗi $FIELD(x) trước compareValue = cast(compareValue) (:195, castToNumber ném 400 Invalid numeric value), vế phải là getColumn(knex, table, x, false, schema, { originalCollectionName }) như vế trái (:115) thay cho binding, chỉ 6 toán tử; kiểm field x tồn tại trong collection và cùng nhóm kiểu theo SchemaOverview (InvalidQueryError 400), chọn chỗ đặt (applyOperator hay validate-query.ts) và ghi comment khác biệt (Nguyên tắc IX). Quyền: apps/api/src/permissions/modules/process-ast/utils/flatten-filter.ts (:5, port nguyên văn, chỉ lấy key) hoặc extract-paths-from-query.ts (:26) thêm field x vào readOnlyPaths để kiểm quyền đọc như filter key; apps/api/src/services/permissions.service.ts assertNoJsonPathFilter (:204) mở rộng chặn $FIELD. libs/utils/src/shared/parse-filter.ts parseDynamicVariable (:142) để nguyên: chuỗi $FIELD đi qua nguyên vẹn; web dùng @directus/utils 13.4.1 (5 prefix cố định, directus/packages/utils/shared/is-dynamic-variable.ts) nên nhận biết $FIELD bằng kiểm riêng ở web. GraphQL: apps/api/src/services/graphql/schema/read.ts (_eq của string_filter_operators là GraphQLString :125; number/date/boolean là Float/Date/Boolean nên chuỗi $FIELD không vào được): thêm input theo mẫu <f>_json của 023 (:438 json_path_filter_operators, :529) hoặc toán tử _eq_field.._lte_field: String trong từng *_filter_operators, rewrite sang dạng REST trong apps/api/src/services/graphql/utils/replace-funcs.ts (:13 replaceJsonPaths, gọi từ schema/parse-query.ts:25) trước sanitizeQuery, normalizer parity bỏ input mới khỏi introspection/SDL như D-186. Web (port của directus/app/src/interfaces/_system/system-filter): apps/web/src/interfaces/_system/system-filter/InputComponent.vue isValueValid (:114) dùng isDynamicVariable của @directus/utils nên $FIELD bị từ chối ở field số/uuid (pattern :67): cho qua; InputGroup.vue thêm nút chọn field cạnh nút biến {{ }} (:265) mở BoMenu các field cùng nhóm kiểu; Nodes.vue chip hiện tên field b (theo rawFieldNames) như nhãn json path (:164); prop bật riêng includeFieldCompare theo đường includeJsonPath (FieldList → SearchInput → SystemFilter → Nodes → InputGroup), chỉ apps/web/src/modules/content/routes/CollectionRoute.vue (:426) bật, DrawerCollection.vue (:216) không; chuỗi overlay field_compare* ở apps/web/src/lang/overlay/{en-US,vi-VN}.ts. Test: unit operator.ts (6 toán tử, cast, null, khác nhóm kiểu 400, field không tồn tại, field có quyền hạn chế) và flatten-filter; parity tests/parity/src/items/field-compare.test.ts theo mẫu json-path.test.ts (cùng request và bookmark gửi cả hai app, đo hành vi Directus, khác biệt D-203 ghi vào bảng "Khác biệt so với Directus" của spec vì tests/parity/src/spec-differences.ts đọc bảng đó), permission bị từ chối, GraphQL src/graphql/read.test.ts; E2E apps/web-e2e/src/content-filter-field-compare.spec.ts trong ba cấu hình theo mẫu content-filter-json-path.spec.ts (ở proxy tới Directus ghi kết quả Directus); không thêm case benchmark (so hai cột không dùng index, ghi rủi ro ở spec). Ghi D-203+ vào spec, CLAUDE.md, tests/parity/README.md; design-system/docs/migration-guide.md chỉ cho quyết định giao diện (nút chọn field, chip), research R9 của 027.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. api-compat: khác biệt D-203+ ghi đủ, request không có $FIELD vẫn giống Directus (kể cả giá trị chuỗi bắt đầu bằng $ khác), quyền đọc trên cả hai field, field b chỉ vào SQL qua getColumn (không ghép chuỗi), 400 khi khác nhóm kiểu hay field không tồn tại, permission có $FIELD bị từ chối, GraphQL introspection/SDL ngoài input mới vẫn giống
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Chia ba lượt như 023: lượt 1 API REST (operator, quyền đọc field b, 400 khác nhóm kiểu, chặn $FIELD trong permission, đo hành vi Directus với cùng request và bookmark để ghi D-203) với unit và parity; lượt 2 Web (prop includeFieldCompare, nút chọn field, chip, InputComponent, nhãn) với E2E ba cấu hình; lượt 3 GraphQL (input, replace-funcs, normalizer, parity introspection) và tài liệu (spec, CLAUDE.md, tests/parity/README.md, SPECKIT-GUIDE.md). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Lượt 1: API REST (operator, quyền đọc field b, 400 khác nhóm kiểu, chặn $FIELD trong permission, đo hành vi Directus để ghi D-203) với unit và parity. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Lượt 2: Web (prop includeFieldCompare, nút chọn field, chip, InputComponent, nhãn) với E2E ba cấu hình. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=028-field-compare-filter khi chạy script .specify. Lượt 3: GraphQL (input, replace-funcs, normalizer, parity introspection) và tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của chủ dự án (2026-11-01):

| Câu hỏi                      | Chốt                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| Use case                     | Chưa chốt; spec lấy số với số (`total > paid_amount`) và ngày với ngày (`date_updated > date_published`) |
| Phạm vi                      | Hai field cùng collection, không qua quan hệ                                                           |
| Toán tử                      | 6: `_eq`, `_neq`, `_gt`, `_gte`, `_lt`, `_lte`                                                         |
| Hai field khác nhóm kiểu     | Cả hai lớp: API trả 400, UI chỉ liệt kê field cùng nhóm                                                |
| Chỗ dùng                     | Chỉ filter của trang Content; DrawerCollection, permission/policy, flow, insights, validation không    |
| GraphQL                      | Cùng feature, lượt 3                                                                                   |
| Cú pháp (mặc định, chưa hỏi) | `$FIELD(<field>)` ở vế phải, cùng dạng `$NOW`; không làm toán tử mới kiểu `_eq_field` ở REST           |
| UI (mặc định, chưa hỏi)      | Nút chọn field trong ô giá trị, chip hiện tên field; gõ tay `$FIELD(b)` vẫn nhận                       |
| Khác biệt parity             | Ghi từ D-203 như D-184.1, đo hành vi Directus ở lượt 1                                                 |

Ghi chú đưa vào spec và plan 028 (đọc code ngày 2026-11-01, chưa chạy thử):

- Engine: `applyWhere` (`operator.ts:139`) giữ chuỗi toán tử của DR; `compareValue = cast(compareValue)` (`:195`) ép
  theo kiểu field a, `castToNumber('$FIELD(b)')` ném 400 Invalid numeric value nên phải nhận biết `$FIELD` trước đó. Vế trái đã qua
  `getColumn` với alias bảng (`:115`); vế phải dùng lại hàm đó nên field b không ghép chuỗi SQL.
- Validate: `validateFilterPrimitive` (`apps/api/src/utils/validate-query.ts:133`) nhận chuỗi, nên `$FIELD(b)` qua được
  ở cả hai app; `parseDynamicVariable` (`libs/utils/src/shared/parse-filter.ts:142`) không có nhánh `$FIELD`, chuỗi đi
  qua nguyên vẹn, không cần sửa.
- Quyền: `flattenFilter` (`flatten-filter.ts:5`) chỉ lấy key, không lấy giá trị; không sửa thì user không có quyền đọc
  field b vẫn dò được giá trị b qua `a = $FIELD(b)`. `assertNoJsonPathFilter` (`permissions.service.ts:204`) là chỗ chặn
  permission của D-185, mở rộng cho `$FIELD`.
- Không dùng toán tử mới (`_eq_field`) ở REST. [Inference, đọc code port chưa chạy] Directus cho chuỗi qua
  `validateFilter` (nhánh `default`) rồi `applyOperator` không có nhánh cho toán tử lạ nên không thêm điều kiện nào:
  bookmark dùng chung mở trên Directus app hiện toàn bộ dòng, tệ hơn 403 của 023. Dạng giá trị `{ _eq: { _field: 'b' } }`
  bị Directus trả 400 (`validateFilterPrimitive`) nhưng không vào được GraphQL và ô nhập của web.
- GraphQL: `string_filter_operators` có `_eq: GraphQLString` (`read.ts:125`); `number_filter_operators` (`:251`),
  `date_filter_operators` (`:208`), `boolean_filter_operators` (`:190`) là Float/Date/Boolean. 023 thêm
  `json_path_filter_operators` (`:438`) và `<f>_json` (`:529`), rewrite ở `replace-funcs.ts:13`, gọi từ
  `parse-query.ts:25`.
- Web: `InputComponent.vue:9` import `isDynamicVariable` từ `@directus/utils`
  (`directus/packages/utils/shared/is-dynamic-variable.ts`: 5 prefix cố định); `:67` pattern số/uuid; `:114` cho qua
  biến động và `{{ }}`. `InputGroup.vue:265` nút biến `{{ }}` (chỗ đặt nút chọn field). `CollectionRoute.vue:426` và
  `DrawerCollection.vue:216` bật `include-json-path`; 028 chỉ bật ở CollectionRoute.
- Directus với `$FIELD`: [Unverified] so với chuỗi nguyên văn; cột text ra 0 dòng, cột số/ngày trên Postgres lỗi ép
  kiểu. Đo ở lượt 1 như T002 của 023.
- `tests/parity/src/spec-differences.ts` đọc bảng "Khác biệt so với Directus" của spec (FR-101) để lấy mã D: spec 028
  phải có bảng đó với D-203 (D-200..D-202 đã dùng ở spec 014 và layout-patterns).
- Hiệu năng [Inference]: so hai cột không dùng index B-tree, 10 triệu dòng quét bảng; 028 không làm index.

---

### 029: Đăng nhập bằng Passkey (WebAuthn)

Trạng thái: `/speckit.specify`, `/speckit.clarify` (4 câu) và `/speckit.plan` (research R1–R12, data-model, contracts
api/web/tests, quickstart) và `/speckit.checklist` (security 25 mục, api-compat 19 mục, 23 phát hiện đã sửa) chạy
2026-11-01; chủ dự án duyệt 2026-11-01: D-207..D-207.5, hai dependency, replica `backoffice-api-passkey` của profile `web`
(R10), xóa passkey không kết thúc session, Directus app vẫn bắt cài TFA với session passkey, icon và thời gian relative,
và phương án E cho màn hình bắt cài TFA (cột `bo_passkey` trên `directus_sessions`, API trả `enforce_tfa: false` cho
phiên passkey, D-207.5, research R13) thay cho dấu trong trình duyệt; `/speckit.tasks` chạy 2026-11-01 (53 task, hai
lượt: lượt 1 API T001–T029, lượt 2 web T030–T053); `/speckit.analyze` chạy 2026-11-01 (0 CRITICAL, 4 HIGH, 6 MEDIUM
đã sửa: user không active không đếm attempt, bỏ chặn static token, D-207.5 là `doc`, T029 chạy `benchmark-auth`);
`/speckit.implement` hai lượt chạy 2026-11-01 (lượt 1 c07f5318, lượt 2 cf5e7ece), push 2026-11-01, CI 41320560927 xanh,
benchmark-auth 41325629474 xanh, T029 và T053 đóng; chủ dự án giữ `/tfa-setup` chỉ có OTP (không chọn passkey thay OTP); E2E lượt 2 phát hiện response cache theo user trả lẫn `enforce_tfa` giữa phiên
passkey và phiên mật khẩu, sửa bằng `passkeySessionCacheGuard`. Soạn 2026-11-01 từ câu hỏi của chủ dự án ("nếu thêm đăng nhập bằng Passkey cho Backoffice được không");
sáu câu chốt ở bảng cuối mục, code đọc ngày 2026-11-01 ở phần "Ghi chú". Thư mục: `specs/029-passkey-login/`.
Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; riêng lượt 1 (chạm
`AuthenticationService.login` của 003) chạy `/speckit.implement` ở effort xhigh. Không sửa constitution: bảng
`backoffice_passkeys` đi qua migration riêng (Nguyên tắc II từ 3.2.0), khác biệt API ghi theo Nguyên tắc X. Thêm hai
dependency MIT (chủ dự án duyệt 2026-11-01): `@simplewebauthn/server` 14.0.3 (API, Node >= 20) và
`@simplewebauthn/browser` 14.0.0 (web). Không DDL ngoài migration riêng, không biến môi trường mới (RP ID và origin lấy
từ `PUBLIC_URL`).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 không có passkey (không có WebAuthn trong `directus/api/src`, `directus/app/src`). Chỉ app Backoffice
  đăng nhập được bằng passkey; trên Directus app user đó vẫn dùng mật khẩu (+ OTP).
- Session do passkey tạo là một dòng `directus_sessions` và cookie giống login local (cùng `SECRET`, cùng
  `SESSION_COOKIE_*`), nên Directus app ở cùng domain cookie đọc được session đó như mọi session khác.
- Directus chỉ thấy thêm bảng `backoffice_passkeys` (bảng chưa quản lý trong Data Model, như `backoffice_permissions`);
  normalizer parity đã bỏ `backoffice_*` ở `/collections`, OAS, GraphQL (022, 025).
- `GET /auth` (danh sách provider) không đổi: passkey không phải provider, user vẫn `provider = default`.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 029, D-207)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `services/authentication.service.ts` (tách phần tạo session của `login`, xem Ghi chú),
`controllers/users.controller.ts` hoặc `UsersService.deleteMany` (xóa passkey theo user, như 025 xóa
`backoffice_permissions` theo policy), `libs/system-data/src/collections/collections.yaml` (`backoffice_passkeys` là
collection hệ thống ẩn), web `routes/login/LoginForm.vue`, `modules/users/routes/UserItemRoute.vue`. Không chạm: auth
drivers (local, ldap, oauth2, openid), `TFAService`, refresh/logout, permissions, flows, extensions, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/029-passkey-login và đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Feature 029: đăng nhập app Backoffice bằng passkey (WebAuthn, FIDO2) cho user local. Bối cảnh: Directus 11.17.4 và Backoffice chỉ có đăng nhập mật khẩu (+ OTP), LDAP, OAuth2, OpenID; Directus không có passkey, nên đây là tính năng chỉ của Backoffice (như 022, 025, 027), Directus app vẫn đăng nhập bằng mật khẩu. Mục tiêu: user đăng ký một hoặc nhiều passkey trên trang user của chính mình, rồi trên trang login bấm "Đăng nhập bằng Passkey", trình duyệt hỏi passkey (Touch ID, Windows Hello, khóa FIDO, iCloud Keychain, Google Password Manager), không cần gõ email, mật khẩu hay OTP; session tạo ra giống hệt login local (cùng cookie, cùng dòng directus_sessions, cùng activity login, cùng sự kiện auth.login) nên mọi phần còn lại của app và Directus app cùng DB dùng được session đó. Phạm vi đã chốt (chủ dự án 2026-11-01): 1. Passkey thay cả mật khẩu lẫn OTP: user có TFA bật hay role bắt buộc TFA (enforce_tfa) vẫn vào được bằng passkey mà không bị hỏi OTP và không bị đưa tới màn hình bắt cài TFA; passkey là hai yếu tố (thiết bị + sinh trắc/PIN). 2. Chỉ user provider = default (local) và status = active được đăng ký và đăng nhập bằng passkey; user LDAP/SSO không thấy phần passkey và API từ chối; passkey cho họ do IdP lo, không thuộc Backoffice. 3. Đăng nhập passkey thất bại (credential không biết, chữ ký sai, counter lùi) đếm vào auth_login_attempts của user tương ứng như mật khẩu sai, cùng giới hạn, cùng khóa tài khoản (suspended), cùng thời gian chờ chống dò (LOGIN_STALL_TIME), cùng thông báo lỗi chung không lộ user có tồn tại hay không; credential không gắn với user nào thì lỗi chung và không đếm. 4. Quản lý passkey: trên trang user của chính mình có phần "Passkeys" liệt kê passkey (tên do user đặt, ngày tạo, lần dùng cuối), thêm passkey (xác nhận lại mật khẩu hiện tại trước khi đăng ký, như bật TFA), đổi tên, xóa; admin mở trang user khác thấy danh sách và xóa được từng passkey của người đó mà không cần mật khẩu (giống admin tắt TFA của user khác), không thêm hộ; user thường không xem được passkey của người khác. 5. Không có đăng ký passkey trên màn hình login, invite, setup hay reset mật khẩu; user phải đăng nhập bằng mật khẩu lần đầu rồi mới thêm passkey. 6. Xóa user thì passkey của user đó bị xóa (Backoffice); Directus xóa user thì dòng passkey mồ côi bị bỏ qua khi đọc và không đăng nhập được. Dữ liệu: bảng hệ thống mới backoffice_passkeys qua migration riêng của Backoffice (Nguyên tắc II: chỉ bảng tiền tố backoffice_, chỉ up, chạy trên 7 vendor, chạy lại được; không FK tới directus_users như 025 không FK tới directus_policies); mỗi dòng: id (uuid v4 như collection hệ thống, 027), user, credential id, public key, bộ đếm chữ ký, transports, tên thiết bị, ngày tạo, lần dùng cuối, có phải discoverable; collection hệ thống ẩn (403 trên /items, không có trong GraphQL, ngoài Data Model) như backoffice_permissions. Đăng nhập passkey dùng discoverable credential (resident key) để không cần gõ email; passkey đăng ký phải là discoverable và yêu cầu xác minh người dùng (user verification required). Trang login: nút passkey chỉ hiện khi trình duyệt hỗ trợ WebAuthn; không hỗ trợ thì form login như cũ; hủy hộp thoại của trình duyệt thì quay về form, không báo lỗi đỏ; lỗi xác minh thì thông báo chung như sai mật khẩu. Gắn với domain: passkey gắn với hostname của PUBLIC_URL (RP ID); đổi domain là passkey đã đăng ký không dùng được nữa (ghi vào spec và deploy/README); cần HTTPS trừ localhost. Cấu hình cross-site của profile web (trang web ở origin khác API) là câu hỏi mở cho clarify: origin nào được chấp nhận khi xác minh. Đăng ký và xác minh dùng challenge một lần, sống ngắn, không dùng lại được, dùng chung giữa các replica (nhiều instance, Nguyên tắc VII). Khác biệt với Directus ghi từ D-207, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-207 Backoffice có endpoint passkey dưới tiền tố /backoffice/ (D-189.6), Directus trả 404; D-207.1 GET /collections, OAS, introspection khác ở backoffice_passkeys (đã có normalizer backoffice_*); D-207.2 xóa user ở Backoffice xóa thêm dòng backoffice_passkeys; D-207.3 user bị role bắt buộc TFA đăng nhập bằng passkey không bị bắt cài TFA. Parity: suite tests/parity/src/auth/passkey.test.ts (Directus 404 trên các endpoint mới, mọi request login/refresh/logout khác vẫn giống Directus, session passkey refresh được ở cả hai app cùng DB), dump bảng ở profile bootstrap có backoffice_passkeys. E2E: chỉ chromium, giả lập authenticator qua CDP (WebAuthn.enable, addVirtualAuthenticator với resident key và user verification), firefox/webkit bỏ qua spec passkey; ba cấu hình proxy-directus (nút passkey ẩn hoặc báo không hỗ trợ vì API là Directus), proxy-api, cors. Chuỗi en-US và vi-VN mới ở overlay. Ngoài phạm vi: passkey cho user LDAP/SSO, đăng ký từ màn hình login hay invite, passkey thay cho OTP khi đăng nhập bằng mật khẩu (passkey làm yếu tố thứ hai), bắt buộc passkey theo policy, đồng bộ hay nhập xuất passkey, đăng nhập passkey trên Directus app, static token, conditional UI (autofill) ở ô email.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Bỏ qua được: phạm vi đã chốt 2026-11-01 (thay mật khẩu lẫn OTP, chỉ user local active, đếm auth_login_attempts, admin xóa được, không đăng ký từ login/invite, xóa user xóa passkey). Hỏi nếu spec chưa rõ: origin chấp nhận ở cấu hình cross-site (trang web ở origin khác PUBLIC_URL: lấy theo Origin của request nếu nằm trong CORS_ORIGIN, hay chỉ PUBLIC_URL); user có TFA bật đăng nhập bằng passkey thì token có enforce_tfa không (D-207.3 nói không); đổi tên passkey có cần mật khẩu không (đề xuất không, chỉ thêm mới cần); số passkey tối đa mỗi user (đề xuất 10); counter lùi (replay) thì chỉ từ chối hay vô hiệu passkey đó (đề xuất từ chối và đếm attempt, không tự xóa); activity login và sự kiện auth.login ghi provider gì (đề xuất "default" và payload có passkey: true để flow phân biệt); user bị suspended do dò passkey có mở lại giống dò mật khẩu không (đề xuất giống hệt). Ghi "Clarifications" vào spec; D-207.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-207+ và hai dependency)

```text
/speckit.plan Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/authentication.service.ts (login: getUserID → kiểm status/provider → rate limiter auth_login_attempts → provider.login → OTP → tạo token, dòng directus_sessions, activity, last_access, auth.login; refresh; logout), apps/api/src/auth/drivers/local.ts, apps/api/src/controllers/auth.controller.ts (cookie session mode, response của POST /auth/login), apps/api/src/controllers/users.controller.ts (/users/me/tfa/*, /users/:pk/tfa/disable: mẫu cho endpoint của mình và của admin), apps/api/src/services/backoffice-permissions.service.ts và controller /backoffice/permissions (D-189.6, mẫu service của bảng backoffice_*), apps/api/src/database/backoffice-migrations/20261028A-create-backoffice-permissions.ts (mẫu migration riêng, hasTable + try/catch), libs/system-data/src/collections/collections.yaml (collection hệ thống ẩn), apps/api/src/lock/lib/use-lock.ts (createKv của @backoffice/memory: Redis khi có, local khi không; dùng cho challenge một lần với TTL), apps/api/src/auth/drivers/openid.ts (PUBLIC_URL làm gốc URL), web: apps/web/src/routes/login/LoginForm.vue và composable login của store auth, apps/web/src/composables/use-tfa-setup.ts (requestTFASetup với mật khẩu, adminDisableTFA), apps/web/src/interfaces/_system/system-mfa-setup/SystemMfaSetup.vue (hộp thoại xác nhận mật khẩu, nhánh admin), apps/web/src/modules/users/routes/UserItemRoute.vue (chỗ đặt card Passkeys, cách 022 D-182 thêm card chỉ ở web không có dòng directus_fields), apps/web-e2e/src/login.spec.ts, users-tfa-token.spec.ts, perf.spec.ts (newCDPSession). Quyết định kỹ thuật cần ghi ở plan: 1. Tách phần sau provider.login của AuthenticationService.login thành một hàm tạo session dùng chung (rate limiter, OTP bỏ qua, token, directus_sessions, activity, last_access, auth.login, stall) để login passkey gọi với user đã xác minh, không gọi getUserID/provider.login; login mật khẩu không đổi hành vi (test 003 và parity auth phải xanh nguyên). 2. Endpoint: POST /backoffice/auth/passkey/login/options (public, trả challenge + rpId, không lộ danh sách credential vì discoverable), POST /backoffice/auth/passkey/login (public, body là assertion + mode session/json như /auth/login, set cookie như local), POST /backoffice/users/me/passkeys/options (cần session, body password, trả challenge đăng ký), POST /backoffice/users/me/passkeys (lưu), GET /backoffice/users/me/passkeys, PATCH/DELETE /backoffice/users/me/passkeys/:id, GET/DELETE /backoffice/users/:pk/passkeys(/:id) cho admin; mọi endpoint ngoài /backoffice/ không đổi. 3. Challenge trong kv của @backoffice/memory (namespace riêng, TTL 5 phút, xóa khi dùng), khóa theo challenge id ngẫu nhiên trả cho client, không theo session. 4. RP ID = hostname của PUBLIC_URL; expectedOrigin theo kết quả clarify (PUBLIC_URL, hoặc Origin trong CORS_ORIGIN). 5. Lưu public key và credential id dạng base64url trong cột text, transports JSON, counter integer; đọc bằng Knex trực tiếp hay ItemsService với accountability admin (như BackofficePermissionsService) tùy cái nào ít code hơn; không FK. 6. Xóa user: xóa passkey trong UsersService.deleteMany/deleteOne theo mẫu 025 cascade. 7. Web: nút passkey trong LoginForm.vue (hiện khi window.PublicKeyCredential có và API không phải Directus: kiểm bằng request options trả 404 → ẩn), @simplewebauthn/browser cho startAuthentication/startRegistration, card "Passkeys" trong UserItemRoute.vue theo mẫu card D-150 với BoTable hoặc danh sách, hộp thoại BoDialog cho mật khẩu và tên; en-US/vi-VN ở overlay. 8. Parity: tests/parity/src/auth/passkey.test.ts với vitest + @simplewebauthn/server tự ký (hoặc fixture assertion), D-207 http; dump profile bootstrap. 9. E2E chromium CDP virtual authenticator (protocol internal, ctap2, hasResidentKey, hasUserVerification, isUserVerified) trong spec users-passkey.spec.ts và login-passkey.spec.ts, grep bỏ qua ở firefox/webkit như cách 015 bỏ qua theo project. 10. Rủi ro ghi ở plan: thư viện @simplewebauthn ESM thuần, kiểm chạy trong bundle API và trong vitest; cookie SameSite và origin ở cors; đồng hồ replica không ảnh hưởng (challenge trong Redis). Kết quả: research.md R1–R?, data-model.md (backoffice_passkeys), contracts (OpenAPI của các endpoint /backoffice/), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. security: challenge một lần và hết hạn, user verification bắt buộc, counter không lùi, rate limit và stall giống mật khẩu, không lộ user tồn tại, admin không thêm hộ, đăng ký cần mật khẩu, origin/RP ID đúng, xóa user xóa passkey, 403 cho user LDAP/SSO và cho /items/backoffice_passkeys. api-compat: mọi endpoint ngoài /backoffice/ giống Directus, session passkey refresh/logout được ở cả hai app, D-207.x ghi đủ trong bảng FR-101, normalizer backoffice_* đủ cho bảng mới, migration chạy lại được trên 7 vendor.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Chia hai lượt: lượt 1 API (migration backoffice_passkeys + test chạy lại, collection hệ thống ẩn, tách hàm tạo session, service + controller /backoffice/auth/passkey và /backoffice/users/*/passkeys, rate limit, challenge kv, xóa theo user, unit test, parity passkey.test.ts, dump bootstrap, deploy/README mục RP ID); lượt 2 web (nút login, card Passkeys, hộp thoại mật khẩu và tên, admin xóa, strings, E2E chromium CDP ba cấu hình, a11y). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Lượt 1: API (migration, collection hệ thống, tách tạo session, endpoint /backoffice/auth/passkey và /backoffice/users/*/passkeys, rate limit, challenge kv, xóa theo user, parity, README). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 029, D-207)`. Chạy lint, unit API, parity auth và passkey trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=029-passkey-login khi chạy script .specify. Lượt 2: Web (nút passkey ở LoginForm.vue, card Passkeys ở UserItemRoute.vue, hộp thoại mật khẩu/tên, admin xóa, overlay en-US/vi-VN) với E2E chromium CDP ở ba cấu hình và a11y; cập nhật spec 012/015 ghi chú "(029: ...)" ở login và trang user; đóng spec (Status, D-207.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-11-01):

| Câu hỏi                           | Chốt                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Làm không, tên                    | Có; spec 029 `passkey-login`, chỉ Backoffice, bảng `backoffice_passkeys`, không sửa constitution              |
| Dependency                        | Duyệt `@simplewebauthn/server` 14.0.3 và `@simplewebauthn/browser` 14.0.0 (MIT)                               |
| Passkey thay gì                   | Cả mật khẩu lẫn OTP; user có TFA hay role `enforce_tfa` vào bằng passkey không bị hỏi OTP                     |
| User nào                          | Chỉ `provider = default`, `status = active`; LDAP/SSO để IdP tự lo, Backoffice không làm                      |
| Rate limit                        | Thất bại đếm vào `auth_login_attempts`, dùng lại limiter và stall của login                                   |
| Quản lý                           | Trang user của mình: xem, thêm (cần mật khẩu), đổi tên, xóa; admin xóa được passkey của user khác như tắt TFA |
| Discoverable (mặc định, chưa hỏi) | Bắt buộc resident key + user verification, login không cần gõ email                                           |
| RP ID/origin (clarify câu 1)       | Chỉ `PUBLIC_URL`; cross-site không có passkey, app web ẩn nút và card khi hostname của trang khác RP ID       |
| Counter lùi (clarify câu 2)        | Từ chối + đếm attempt, passkey giữ nguyên; chỉ kiểm khi bộ đếm đã lưu > 0                                     |
| `auth.login` (clarify câu 3)       | `provider = default`, `payload.passkey = true`                                                                |
| Bắt cài TFA (phương án E)          | Cột `bo_passkey` trên `directus_sessions`; API trả `enforce_tfa: false` cho phiên passkey (D-207.5); web không đổi |
| Xóa passkey và session             | Không kết thúc session đang mở; thu hồi bằng đổi mật khẩu hoặc trạng thái user                                |
| Directus app + session passkey     | Vẫn bắt cài TFA (API Directus không đọc `bo_passkey`): chấp nhận                                              |
| Quản lý (clarify câu 4)            | Tối đa 10; chỉ thêm mới cần mật khẩu, đổi tên và xóa chỉ xác nhận                                             |

Ghi chú đưa vào spec và plan 029 (đọc code ngày 2026-11-01, chưa chạy thử):

- `AuthenticationService.login` (`apps/api/src/services/authentication.service.ts:59`) chạy `provider.getUserID` → đọc
  user → `status !== 'active' || provider !== providerName` → InvalidCredentials (`:131`) → limiter
  `auth_login_attempts` (`:143`–`:194`, suspend khi hết lượt) → `provider.login` (kiểm argon2 ở `local.ts:36`) → OTP
  (`:207`–`:223`) → token, `enforce_tfa` khi role bắt buộc và chưa có `tfa_secret` (`:239`–`:255`) → dòng
  `directus_sessions` (`:288`), activity LOGIN (`:300`), `last_access`, `auth.login` success, reset limiter, stall.
  Passkey phải vào sau bước `provider.login` với user đã xác minh; tách hàm là chỗ sửa duy nhất của file.
- Admin tắt TFA của user khác: `POST /users/:pk/tfa/disable` (`users.controller.ts:419`), web `use-tfa-setup.ts:123`;
  mẫu cho "admin xóa passkey của user khác".
- Bật TFA cần mật khẩu hiện tại (`requestTFASetup` trong `use-tfa-setup.ts`, hộp thoại trong `SystemMfaSetup.vue`); dùng
  lại kiểu hộp thoại đó cho "thêm passkey".
- `system-mfa-setup` gắn vào field `tfa_secret` của `libs/system-data/src/fields/users.yaml:94`; passkey không có field
  trong `directus_users`, nên card Passkeys thêm ở web như D-182 (không thêm dòng `directus_fields`,
  `GET /fields/directus_users` không đổi).
- Kv: `createKv` của `@backoffice/memory` (`apps/api/src/lock/lib/use-lock.ts:21`, Redis khi cấu hình, `local` khi
  không); challenge đặt ở đó để nhiều replica dùng chung.
- `PUBLIC_URL` đã là gốc URL của OpenID (`openid.ts:485`, `:515`, `:584`); RP ID lấy hostname của nó, không thêm biến.
- Migration riêng mẫu `20261028A` (`hasTable` rồi `createTable` trong try/catch cho race không khóa); collection hệ
  thống ẩn khai báo ở `collections.yaml:129`–`:134` (`backoffice_migrations`, `backoffice_permissions`).
- E2E: `apps/web-e2e/src/perf.spec.ts:13` đã dùng `context.newCDPSession(page)`; CDP `WebAuthn.addVirtualAuthenticator`
  chỉ có ở chromium (và msedge), nên spec passkey grep theo project như 015. Cấu hình `cors` chạy ở origin
  `localhost:8181` tới API `127.0.0.1:8163` (`playwright.config.ts:5`): WebAuthn lấy origin của trang web, không phải
  của API, nên câu hỏi origin ở clarify.
- Parity: `tests/parity/src/spec-differences.ts` đọc bảng "Khác biệt so với Directus" của spec (FR-101) để lấy mã D;
  spec 029 phải có bảng đó với D-207 (D-203..D-206 đã dùng ở spec 028).
- [Unverified] `@simplewebauthn/server` 14 chạy trong bundle API (ESM, Node 22) và trong vitest; `npm view` ngày
  2026-11-01: server 14.0.3 (engines node >= 20, MIT), browser 14.0.0 (MIT). Thử ở R1 của plan trước khi viết code.
- [Inference] Nhiều passkey cùng user và chọn tài khoản ở hộp thoại trình duyệt đều do discoverable credential lo; API
  chỉ cần tra credential id → user; không cần endpoint "tìm user theo email" nên không lộ user tồn tại.

---

### 030: Index ghép, index trigram và tạo index không khóa bảng

Trạng thái: soạn 2026-11-03 từ câu hỏi của chủ dự án ("backoffice có thể tạo index như
`CREATE UNIQUE INDEX ... ON passenger_auth_identities (provider, provider_subject)` không"); `/speckit.specify` chạy
2026-11-03 (spec.md: US1–US5, FR-001..FR-025 + FR-101, D-210..D-210.4 chờ duyệt, checklists/requirements.md đạt, không
marker clarify; 9 điểm chốt theo đề xuất của bảng dưới); `/speckit.clarify` chạy 2026-11-03 (5 câu: tạo index là
job nền với 202 và trạng thái `creating`/`ready`/`failed` (khác đề xuất "chờ"), activity như `backoffice_permissions`,
danh sách field kéo thả BoSortableList (khác đề xuất BoSelect), MySQL `text`/`json`/`geometry` 400, hộp thoại xóa field
nêu index sẽ gỡ); `/speckit.plan` chạy 2026-11-03 (research R1–R14 với thử thật trên Postgres 13.16 và MySQL 8.4.13:
`pg_trgm` trusted, GIN trên `lower(col)` được dùng từ 3 ký tự, MySQL và Knex SQLite giữ index thiếu cột khi xóa cột;
data-model, contracts api/web/tests, quickstart; 7 sửa câu chữ spec: unique `name` thay khóa Redis, SIGTERM đánh dấu
`failed` trước khi pool đóng, `pg_trgm` lỗi → `failed`, 409 → 400, card cuối trang sau BoForm, `missing: null` MSSQL/Oracle,
D-210..D-210.3 `doc`); chủ dự án duyệt D-210..D-210.4, hai điểm Complexity Tracking và card cuối trang 2026-11-03; `/speckit.tasks` chạy
2026-11-03 (74 task, hai lượt: lượt 1 API T001–T050, lượt 2 web T051–T074); `/speckit.implement` hai lượt chạy
2026-11-03 trong cùng phiên (chủ dự án chọn "làm ở đây" cho lượt 2 trong lúc chờ parity): local unit API/web, parity
`schema/indexes` xanh trên Postgres, SQLite, MySQL, E2E `proxy-api` chromium; bài học: `formatError` GraphQL của Directus
gộp mảng lỗi (giữ, GraphQL trả field đầu), `?search=` OR mọi cột chuỗi nên cần trigram cho từng cột, MySQL/Knex SQLite
giữ index thiếu cột khi xóa cột (catalog so cột), hook SIGTERM trước `database.destroy()`, env `web` phải `env-up` lại
sau khi sửa web; `main` đỏ sẵn từ c42f4173 (D-209: mock `getCache` thiếu `localSchemaCache`, unit items.controller
timeout, parity/e2e đỏ, sửa trong phiên này: deadlock SQLite + phương án C mở rộng giữ field quan hệ, hệ thống, status, sort);
đóng 2026-11-04 (CI 41664812576, 41676339727 xanh; benchmark-items 3 lần: trigram không nhanh hơn `?search=` ở 10M dòng, chữ
hướng dẫn đổi sang "contains"); `/speckit.analyze` chạy
2026-11-03 (0 CRITICAL, 1 HIGH: quy tắc 1 giờ phải kiểm `pg_stat_progress_create_index` vì index đang build CONCURRENTLY cũng
INVALID; 4 MEDIUM: FR-016 gồm SQLite, assert activity, case import, 400 khi xóa collection đang creating; đã sửa cùng 4 LOW).
Thư mục: `specs/030-collection-indexes/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".
Không sửa constitution: bảng `backoffice_indexes` đi qua migration riêng (Nguyên tắc II từ 3.2.0), khác biệt API ghi
theo Nguyên tắc X từ D-210 (D-209 đã dùng ở spec 005). Không dependency mới, không biến môi trường mới. Vendor: Postgres,
SQLite, MySQL (ba vendor của ma trận `parity` trong CI); index trigram chỉ Postgres; vendor khác trả 400 như 023 (D-145).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Vì sao cần** (đọc code 2026-11-03): Backoffice và Directus 11.17.4 chỉ tạo index trên một cột qua
`schema.is_unique` / `schema.is_indexed` của field (`apps/api/src/services/fields.service.ts:1001`), tên cố định
`<collection>_<field>_unique|index`; snapshot, `/schema/apply` và form Data Model không có chỗ cho index hai cột hay
index kiểu khác. Tìm kiếm `?search=` của cả hai app là `LOWER(col) LIKE '%x%'` trên mọi cột chuỗi
(`apps/api/src/database/run-ast/lib/apply-query/search.ts:80`), nên B-tree không giúp; trên Postgres chỉ index GIN
trigram trên biểu thức `lower(col)` (`pg_trgm`, `gin_trgm_ops`) mới dùng được cho câu này.

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus không biết các index này; nó vẫn đọc, ghi, xóa field và collection như cũ. Khi Directus xóa một cột nằm
  trong index ghép thì DB tự xử lý (Postgres bỏ index; MySQL bỏ cột khỏi index, giữ phần còn lại; SQLite dựng lại bảng
  qua Knex) và dòng `backoffice_indexes` thành mồ côi: Backoffice phải chịu được (xem câu hỏi 4).
- `/fields` của hai app vẫn trả `is_unique: false`, `is_indexed: false` cho các cột trong index ghép, vì introspection
  chỉ nhận ràng buộc một cột; đây là chỗ khác biệt phải ghi (D-210.1).
- Directus chỉ thấy thêm bảng `backoffice_indexes` (bảng chưa quản lý trong Data Model, như `backoffice_passkeys`);
  normalizer parity đã bỏ `backoffice_*` ở `/collections`, `/fields`, OAS, GraphQL (022, 025).
- Lỗi trùng unique ghép: Postgres trả 23505 với `detail` "Key (a, b)=(..) already exists" và extractor hiện lấy cả
  chuỗi "a, b" làm một field (`apps/api/src/database/errors/dialects/postgres.ts:40`); MySQL extractor suy field từ tên
  index nên tên `t_a_b_unique` sẽ ra field "a_b". Spec phải nói API trả `RECORD_NOT_UNIQUE` với đủ các field.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 030, D-210)` theo Nguyên tắc IX, giữ dòng
`Ported from`): `database/helpers/schema/types.ts` (`CreateIndexOptions`, chữ ký `createIndex`),
`database/helpers/schema/dialects/{postgres,mysql,sqlite}.ts` (nhiều cột, kiểu trigram, tên),
`database/errors/dialects/{postgres,mysql}.ts` (nhiều field), `services/fields.service.ts` và
`services/collections.service.ts` (xóa index và dòng `backoffice_indexes` trước khi xóa cột hay bảng),
`libs/system-data/src/collections/collections.yaml` (collection hệ thống ẩn), web
`modules/settings/routes/data-model/FieldsRoute.vue` (card Indexes). Không chạm: snapshot/diff/apply, `/fields` DDL một
cột, search SQL, GraphQL, flows, extensions, Directus app.

**Câu hỏi cần chủ dự án chốt trước `/speckit.specify`** (đề xuất lười nhất ở cột Chốt; sửa prompt bên dưới theo câu trả lời):

| # | Câu hỏi | Đề xuất |
| - | ------- | ------- |
| 1 | Lưu định nghĩa ở đâu | Bảng `backoffice_indexes` (migration 20261103A): trigram và biểu thức `lower()` không đọc lại sạch từ catalog; chỉ liệt kê index do Backoffice tạo, index tạo tay không hiện |
| 2 | Tên index | Tự sinh bằng `generateIndexName` hiện có: `<collection>_<f1>_<f2>_unique|index`, trigram `<collection>_<f>_trgm`; đã cắt độ dài theo dialect; không nhận tên tùy ý (ví dụ `_uq` của chủ dự án không giữ được) |
| 3 | Vào snapshot/`schema/apply` không | Không (ngoài phạm vi); sync schema giữa môi trường không mang index; ghi vào Assumptions |
| 4 | Dòng mồ côi (Directus xóa cột/bảng, hoặc xóa index tay) | `GET` đối chiếu catalog và trả thêm `missing: true`, nút xóa chỉ xóa dòng; không tự tạo lại |
| 5 | `pg_trgm` chưa cài | API chạy `CREATE EXTENSION IF NOT EXISTS pg_trgm` trước index trigram đầu tiên; thất bại (không quyền) thì 400 với thông báo nêu lệnh để DBA chạy. [Unverified] Từ Postgres 13 `pg_trgm` là trusted extension nên chủ DB không cần superuser; kiểm ở research |
| 6 | Trigram trên nhiều cột | Không: một index trigram = một cột chuỗi (`text`, `string`); nhiều cột thì tạo nhiều index |
| 7 | Concurrently | Mặc định bật: Postgres `CREATE INDEX CONCURRENTLY`, MySQL `ALGORITHM=INPLACE LOCK=NONE` rồi fallback khóa bảng như helper hiện có, SQLite luôn khóa; tắt bằng `?concurrentIndexCreation=false` như `/fields` (`fields.controller.ts:50`) |
| 8 | Ai được tạo | Chỉ admin, như DDL của `/fields` và `/collections` |
| 9 | Web biết vendor cách nào | `GET` trả `meta: { trigram: boolean, concurrent: boolean }`; card ẩn lựa chọn trigram khi `false` |

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/030-collection-indexes và đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Feature 030: admin tạo và xóa index của một collection người dùng trong Backoffice: index B-tree ghép nhiều cột (unique hoặc không) trên Postgres, SQLite, MySQL; index trigram GIN cho tìm kiếm trên Postgres; tạo không khóa bảng khi vendor cho phép. Bối cảnh: Directus 11.17.4 và Backoffice chỉ tạo index trên một cột qua schema.is_unique / schema.is_indexed của field, không có index nhiều cột, không có index kiểu khác, không có chỗ nào trong snapshot hay Data Model cho việc này; tìm kiếm ?search= của hai app là LOWER(col) LIKE '%x%' trên mọi cột chuỗi nên B-tree không giúp, chỉ index GIN trigram trên lower(col) (pg_trgm) của Postgres mới dùng được. Đây là tính năng chỉ của Backoffice (như 022, 025, 029): Directus không thấy, không sửa, không bị ảnh hưởng. Phạm vi đã chốt (chủ dự án 2026-11-03): 1. Hai loại index: btree (một hoặc nhiều field, tùy chọn unique) và trigram (đúng một field kiểu string hoặc text, index GIN trên lower(field) với gin_trgm_ops, chỉ Postgres; vendor khác trả 400 INVALID_PAYLOAD nêu rõ chỉ Postgres). 2. Field phải là cột thật của collection (không alias, không o2m/m2m/m2a/presentation), tối đa 8 field một index, không trùng field; không index trên collection hệ thống directus_* và backoffice_*. 3. Tên index tự sinh theo quy tắc hiện có của Backoffice (<collection>_<field1>_<field2>_unique hoặc _index, trigram <collection>_<field>_trgm), cắt theo giới hạn tên của vendor; không nhận tên tùy ý; hai index cùng tập field, cùng loại, cùng unique trong một collection là trùng → 400. 4. Định nghĩa lưu ở bảng hệ thống mới backoffice_indexes qua migration riêng của Backoffice (Nguyên tắc II: chỉ bảng tiền tố backoffice_, chỉ up, chạy trên 7 vendor, chạy lại được, không FK): id uuid v4 (collection hệ thống, 027), collection, name, fields (JSON mảng tên field theo thứ tự), type (btree|trigram), unique (boolean), date_created; collection hệ thống ẩn (403 trên /items, ngoài GraphQL, ngoài Data Model) như backoffice_passkeys. Chỉ index do Backoffice tạo mới được liệt kê; index tạo tay ngoài hệ thống không hiện. 5. Tạo index không khóa bảng theo mặc định: Postgres CREATE INDEX CONCURRENTLY (ngoài transaction), MySQL ALGORITHM=INPLACE LOCK=NONE và tự quay về tạo thường khi vendor từ chối (như helper createIndex hiện có), SQLite luôn tạo thường; tắt bằng ?concurrentIndexCreation=false như POST /fields. Tạo concurrently thất bại giữa chừng trên Postgres để lại index INVALID: API xóa index đó rồi mới trả lỗi. 6. pg_trgm: trước index trigram đầu tiên API chạy CREATE EXTENSION IF NOT EXISTS pg_trgm; không có quyền thì 400 với thông báo nêu lệnh để DBA chạy, không tạo gì. 7. Xóa index: Backoffice drop index rồi xóa dòng. Xóa field ở Backoffice: mọi index có field đó bị drop và xóa dòng trước khi xóa cột (trên mọi vendor, để MySQL không giữ lại index thiếu cột); xóa collection ở Backoffice xóa cả dòng. Directus xóa field hay collection, hoặc DBA xóa index tay: dòng backoffice_indexes thành mồ côi, GET đối chiếu catalog của vendor và trả missing: true cho dòng đó, xóa dòng được, không tự tạo lại. 8. Chỉ admin được tạo và xóa (như DDL của /fields); user khác 403. 9. Lỗi trùng trên unique ghép trả RECORD_NOT_UNIQUE với từng field của index (hiện Postgres gộp "a, b" thành một field, MySQL suy sai từ tên index): sửa extractor của hai dialect, lỗi unique một cột không đổi. 10. Web: trang collection trong Settings > Data Model có card "Indexes" ngay sau card "Content: Search, Import, Export" (D-182): bảng tên / fields / loại / unique / trạng thái (missing), nút thêm mở hộp thoại chọn fields (chỉ cột thật, giữ thứ tự chọn), loại (trigram chỉ hiện khi API báo vendor hỗ trợ), unique, công tắc "không khóa bảng" bật sẵn khi API báo hỗ trợ; nút xóa với xác nhận; card ẩn khi API là Directus (probe như passkey: GET trả 404). Chuỗi en-US, vi-VN ở overlay. Ngoài phạm vi: index vào snapshot, diff và schema/apply; đổi tên index; index biểu thức tùy ý, partial index (WHERE), hash, BRIN, INCLUDE, thứ tự DESC/NULLS; trigram trên MySQL/SQLite (không có); đổi câu SQL của ?search=; index trên collection hệ thống; MSSQL, Oracle, CockroachDB, MariaDB (400 hoặc chưa đo, ghi Assumptions); tự gợi ý index. Khác biệt với Directus ghi từ D-210, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-210 Backoffice có endpoint GET/POST/DELETE /backoffice/collections/:collection/indexes dưới tiền tố /backoffice/ (D-189.6), Directus trả 404; D-210.1 cột trong index ghép vẫn is_unique: false, is_indexed: false ở /fields của cả hai app (giữ như Directus, không đổi introspection); D-210.2 GET /collections, OAS, introspection khác ở backoffice_indexes (đã có normalizer backoffice_*); D-210.3 xóa field hay collection ở Backoffice xóa thêm index và dòng backoffice_indexes; D-210.4 RECORD_NOT_UNIQUE của unique ghép liệt kê từng field. Parity: suite tests/parity/src/schema/indexes.test.ts (Directus 404 trên endpoint mới; mọi request /fields, /collections, /items, ?search= khác vẫn giống Directus; sau khi tạo index ghép thì đọc, ghi, lỗi trùng ở hai app cùng DB giống nhau trừ D-210.4) chạy trên Postgres, SQLite, MySQL; trigram chỉ chạy trên Postgres; dump bảng ở profile bootstrap có backoffice_indexes. E2E: settings-data-model-indexes.spec.ts ba cấu hình (proxy-directus: card ẩn; proxy-api và cors: tạo index ghép unique, tạo bản ghi trùng thấy lỗi, xóa index), a11y axe như 016. Benchmark: thêm một dòng ?search= trên seed 10M dòng có và không có index trigram, đo Backoffice-only như 023 đo json path; số đo ghi vào spec, không phải success criteria.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Bỏ qua được: 9 điểm đã chốt 2026-11-03 (bảng backoffice_indexes, tên tự sinh, ngoài snapshot, dòng mồ côi missing: true, pg_trgm tự cài hoặc 400, trigram một cột, concurrently mặc định, admin only, meta vendor). Hỏi nếu spec chưa rõ: POST đang tạo concurrently trên Postgres mất lâu thì request chờ hay trả 202 (đề xuất chờ, như POST /fields hiện nay, timeout của lb ghi ở deploy/README); hai request tạo cùng index trên hai replica cùng lúc (đề xuất khóa Redis useLock theo collection như backoffice-migrations, request sau 400 trùng); unique ghép mà dữ liệu đang trùng (đề xuất 400 với mã lỗi của vendor chuyển thành RECORD_NOT_UNIQUE, không tạo gì); field kiểu json/geometry/text trên MySQL trong index btree (đề xuất 400 cho json, geometry, text không có prefix: MySQL cần độ dài prefix, Backoffice không hỗ trợ); schema cache sau khi tạo index (đề xuất không emit schemaChanged vì SchemaOverview không chứa index); trường fields trong card chọn bằng BoSelect nhiều giá trị hay danh sách kéo thả để sắp thứ tự (đề xuất BoSelect nhiều giá trị, thứ tự chọn là thứ tự cột, hiện chip). Ghi "Clarifications" vào spec; D-210.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-210+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/database/helpers/schema/types.ts (CreateIndexOptions, createIndex(collection, field, options)), apps/api/src/database/helpers/schema/dialects/postgres.ts (generateIndexName với giới hạn 63 ký tự, createIndex CONCURRENTLY dòng 68), mysql.ts (ALGORITHM=INPLACE LOCK=NONE và fallback, dòng 108), sqlite.ts (createIndex dòng 216), apps/api/src/database/migrations/20251028A-add-retention-indexes.ts (cách gọi createIndex với attemptConcurrentIndex ngoài transaction), apps/api/src/controllers/fields.controller.ts (concurrentIndexCreation dòng 50, kiểm admin), apps/api/src/services/fields.service.ts (deleteField: chỗ chèn drop index trước dropColumn; is_unique/is_indexed dòng 1001), apps/api/src/services/collections.service.ts (deleteOne), apps/api/src/database/errors/dialects/postgres.ts (uniqueViolation dòng 37–45: tách detail "Key (a, b)=(...)" thành nhiều field) và mysql.ts (suy field từ tên index), apps/api/src/database/run-ast/lib/apply-query/search.ts (LOWER(col) LIKE: biểu thức của index trigram phải là lower(col) đúng như câu này), apps/api/src/services/backoffice-permissions.service.ts và controller /backoffice/permissions (D-189.6, mẫu service bảng backoffice_*), apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts (mẫu migration riêng, hasTable + try/catch), libs/system-data/src/collections/collections.yaml (collection hệ thống ẩn), apps/api/src/lock/lib/use-lock.ts (khóa Redis cho tạo index trên nhiều replica), web: apps/web/src/modules/settings/routes/data-model/FieldsRoute.vue (card D-182, chỗ đặt card Indexes), apps/web/src/modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue (unique/indexed một cột, không đổi), apps/web/src/composables/use-passkey-support.ts (mẫu probe 404 để ẩn card khi API là Directus), apps/web-e2e/src/settings-data-model*.spec.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Mở rộng CreateIndexOptions thêm type: 'btree' | 'trigram' và createIndex nhận field: string | string[]; mọi caller cũ truyền một chuỗi và không đổi hành vi (test 006 và parity schema phải xanh nguyên); generateIndexName nhận mảng field nối bằng "_". 2. SQL trigram Postgres: CREATE INDEX [CONCURRENTLY] <name> ON <table> USING gin (lower(<col>) gin_trgm_ops); kiểm bằng EXPLAIN trong parity rằng ?search= dùng index (Bitmap Index Scan) trên bảng đủ lớn hoặc với enable_seqlock off. 3. Liệt kê và đối chiếu catalog: Postgres pg_indexes (indexname theo tablename), SQLite PRAGMA index_list, MySQL information_schema.statistics; chỉ kiểm tồn tại theo tên, không parse định nghĩa. 4. Endpoint: GET /backoffice/collections/:collection/indexes (admin; data: dòng backoffice_indexes của collection + missing; meta: { trigram, concurrent } theo vendor), POST (body { fields, type, unique }, ?concurrentIndexCreation), DELETE /:name; service BackofficeIndexesService extends ItemsService trên backoffice_indexes với accountability admin như BackofficePermissionsService; DDL qua helpers.schema, không qua transaction khi concurrently. 5. Khóa useLock().usingLock(`backoffice-indexes:${collection}`) quanh kiểm trùng + DDL + insert. 6. Cascade: FieldsService.deleteField và CollectionsService.deleteOne gọi service xóa index theo field/collection trước DDL của chúng (theo mẫu 025 xóa backoffice_permissions theo policy). 7. Extractor: Postgres tách mọi tên trong ngoặc đầu của detail bằng ", "; MySQL tra tên index trong backoffice_indexes trước khi suy từ tên (hoặc chấp nhận field = tên index khi không tra được, ghi ở D-210.4). 8. Web: card "Indexes" trong FieldsRoute.vue theo mẫu card D-150/D-182, BoTable, BoDialog thêm với BoSelect nhiều giá trị cho fields (lọc field có schema và không alias), BoSelect loại, BoToggle unique và "không khóa bảng"; strings overlay en-US/vi-VN; card ẩn khi GET trả 404. 9. Parity tests/parity/src/schema/indexes.test.ts với mục http D-210 (Directus 404), kiểm /fields hai app giống nhau sau khi tạo index (D-210.1), lỗi trùng hai app (D-210.4 http), dump profile bootstrap; trigram chỉ khi TEST_DB=postgres. 10. Rủi ro ghi ở plan: CREATE INDEX CONCURRENTLY không chạy được trong transaction và trong cùng kết nối đang mở transaction (Knex pool: dùng knex.raw ngoài trx như migration 20251028A); index INVALID sau lỗi phải drop; MySQL không có index trên cột text/json không prefix; SQLite ALTER qua Knex dựng lại bảng và có thể bỏ index (kiểm ở research, nếu mất thì Backoffice tạo lại sau DDL của field trên SQLite); giới hạn tên 63 (Postgres) / 64 (MySQL) ký tự khi nối nhiều field. Kết quả: research.md R1–R?, data-model.md (backoffice_indexes), contracts (OpenAPI của /backoffice/collections/:collection/indexes), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. api-compat: mọi endpoint ngoài /backoffice/ giống Directus, /fields không đổi sau khi tạo index (D-210.1), D-210.x ghi đủ trong bảng FR-101, normalizer backoffice_* đủ cho bảng mới, migration chạy lại được trên 7 vendor, caller cũ của createIndex không đổi. security: chỉ admin, tên collection và field đi qua ?? của Knex (không nối chuỗi), không index trên directus_*/backoffice_*, 403 cho /items/backoffice_indexes. data-safety: xóa field drop index trước trên mọi vendor, index INVALID được dọn, dòng mồ côi không gây lỗi khi đọc collection, tạo concurrently không khóa ghi (đo trong deploy suite 3 replica: ghi item trong lúc tạo index trên bảng seed).
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Chia hai lượt: lượt 1 API (migration backoffice_indexes + test chạy lại, collection hệ thống ẩn, mở rộng createIndex/generateIndexName ba dialect, service + controller /backoffice/collections/:collection/indexes, khóa Redis, cascade ở fields/collections service, extractor Postgres/MySQL, unit test, parity indexes.test.ts trên ba vendor, dump bootstrap, deploy/README mục pg_trgm và timeout); lượt 2 web (card Indexes, hộp thoại thêm, xóa, probe 404, strings, E2E ba cấu hình, a11y, dòng benchmark ?search=). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Lượt 1: API (migration, collection hệ thống, createIndex nhiều cột và trigram ở ba dialect, endpoint /backoffice/collections/:collection/indexes, khóa, cascade, extractor, parity trên postgres/sqlite/mysql với TEST_DB=<vendor>, README). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 030, D-210)`. Chạy lint, unit API, parity schema và indexes trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=030-collection-indexes khi chạy script .specify. Lượt 2: Web (card Indexes ở FieldsRoute.vue, hộp thoại thêm/xóa, probe 404, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; dòng benchmark ?search= có/không trigram; cập nhật spec 006/016 ghi chú "(030: ...)" ở index một cột và trang collection; đóng spec (Status, D-210.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Ghi chú đưa vào spec và plan 030 (đọc code ngày 2026-11-03, chưa chạy thử):

- Helper index đã có sẵn theo dialect: `createIndex(collection, field, { unique, attemptConcurrentIndex })`
  (`types.ts:24`, Postgres `postgres.ts:60`–`:78`, MySQL `mysql.ts:100`–`:120`, SQLite `sqlite.ts:216`); hai
  migration `20251028A`, `20260113A` gọi với `attemptConcurrentIndex: true`. Spec 030 chỉ mở rộng chữ ký, không viết
  helper mới.
- `generateIndexName('unique' | 'index', collection, field)` của Postgres (`postgres.ts:9`) cắt tên theo giới hạn;
  tên của 030 đi qua hàm này với mảng field.
- `?search=` là `LOWER(??) LIKE ?` với `%x%` (`search.ts:80`) cho `string`/`text`; index trigram phải trên `lower(col)`
  (index trên `col` thường không được dùng vì biểu thức khác). [Inference] `LIKE '%x%'` dùng được GIN trigram khi
  chuỗi tìm từ 3 ký tự; ngắn hơn Postgres quét bảng; ghi ở Assumptions.
- `fields.service.ts:1001`–`:1016`: unique/index một cột dùng `column.unique`/`column.index` với tên từ
  `generateIndexName`; 030 không đổi đoạn này (D-210.1 giữ `is_unique`/`is_indexed` như Directus).
- Extractor Postgres (`errors/dialects/postgres.ts:37`–`:45`) lấy nhóm ngoặc đầu của `detail` làm `field`; với unique
  ghép ra `"provider, provider_subject"`. Sửa thành tách bằng `, ` và trả `RecordNotUniqueError` cho từng field (hoặc
  một lỗi với mảng field, tùy mẫu lỗi hiện có; plan chọn).
- Migration riêng mẫu `20261101A` (`hasTable` rồi `createTable` trong try/catch); collection hệ thống ẩn khai báo ở
  `collections.yaml` cạnh `backoffice_passkeys`.
- [Unverified] MySQL khi `DROP COLUMN` cột nằm trong index nhiều cột thì bỏ cột khỏi index và giữ index còn lại; SQLite
  `DROP COLUMN` qua Knex dựng lại bảng. Vì vậy cascade của mục 7 drop index trước trên mọi vendor; kiểm ở research.
- [Unverified] `CREATE EXTENSION pg_trgm` không cần superuser từ Postgres 13 (trusted extension) khi user là chủ DB;
  trên DB managed (RDS, Cloud SQL) thường cho phép. Kiểm ở research; thất bại thì 400 với lệnh cho DBA.
- Parity chạy trên ba vendor của ma trận `parity` (postgres, sqlite, mysql); với `--` lọc file cần `TEST_DB=<vendor>`
  (bài học 027). Benchmark `?search=` đo Backoffice-only như 023 vì Directus không có index này.

### 031: Cài extension bằng gói `.tgz` tải lên

Trạng thái: soạn 2026-11-04 từ câu hỏi của chủ dự án ("backoffice có import extension bằng file tar hoặc zip được
không"); `/speckit.specify` chạy 2026-11-04 (spec.md: US1–US5, FR-001..FR-026 + FR-101, D-212..D-212.3 chờ duyệt,
checklists/requirements.md đạt, không marker clarify; thư mục tạo tay, không chạy `create-new-feature.sh`);
`/speckit.clarify` chạy 2026-11-04 (3 câu: `host` không khớp không kiểm lúc tải lên, chỉ log cảnh báo (hai app không kiểm
`host` ở registry/local); trùng tên chỉ chặn ở đường tải lên, registry/local như hôm nay; `FILES_MAX_UPLOAD_SIZE` không
đặt = không giới hạn như `/files`, README khuyên đặt); `/speckit.plan` chạy 2026-11-04 (research R1–R9 đọc code, chưa
chạy thử: tách `installFromStream` dùng chung với registry, map `upload` thứ tư ở manager, khóa `extensions-settings` có
sẵn, probe `GET /backoffice/extensions/upload`, fixture `.tgz` đã commit nên thêm `parity-upload-endpoint` có `name`
riêng; 7 sửa câu chữ spec: 409 → 400 `INVALID_PAYLOAD`, `EXTENSIONS_LIMIT`, FR-010/019 probe, FR-013 khóa, FR-016
Remove, FR-022 fixture; data-model không bảng mới, contracts api/web/tests, quickstart); chờ chủ dự án duyệt
D-212..D-212.3 và một điểm Complexity Tracking (kiểu `source` của `libs/types` và `generateExtensionsEntrypoint` nhận
`upload`); `/speckit.checklist` chạy 2026-11-04 (api-compat 13, security 13, data-safety 11 mục; 14 phát hiện sửa cùng
lượt: FR-001 chỉ REST, FR-002 kiểm trước khi chép, FR-004 cấp cao, FR-006 chỉ gói có phần API phải sandbox (gói chỉ app
được nhận), FR-007 lỗi tạo dòng, FR-021 uninstall ngoại lệ, D-212.2 thêm `/extensions/:pk` và app bundle, edge cases
gzip bomb / `package.json` chép cuối / gỡ trong lúc sync, Assumptions rate limiter và rác `TEMP_PATH`); `/speckit.tasks` chạy 2026-11-04 (56 task, hai lượt: lượt 1 API
T001–T035, lượt 2 web T036–T056; MVP = Phase 1–3 + 5 + 7); `/speckit.analyze` chạy 2026-11-04 (0 CRITICAL, 1 HIGH:
không task nào tải bundle hay gói chỉ app → fixture `parity-upload-bundle`; 4 MEDIUM: parity đua hai replica, parity
bật/tắt, cảnh báo `host` cho mọi gói và so major bằng chuỗi vì `apps/api` không có `semver`; 7 LOW; đã sửa vào tasks,
contracts/tests, plan, research, spec); chủ dự án duyệt D-212..D-212.3, điểm Complexity Tracking và mọi sửa câu chữ
2026-11-04; `/speckit.implement` hai lượt 2026-11-04 (lượt 1 API 6636043a, CI 41805541284; lượt 2 web e84430d0; sửa d7294346, CI 41819106012 xanh; spec đóng 2026-11-04): parity đỏ lộ ra
response cache dùng chung với Directus (Backoffice trả body `schema: null` của Directus cho `GET /extensions`) → thêm
`uploaded-extensions-cache-guard`; bundle không có tùy chọn sandbox nên fixture bundle chỉ app; Busboy cắt file ở
`fileSize` mà không báo lỗi → hủy stream với 413; `instanceUrls()` của deploy gồm Directus. 8 điểm chốt theo đề xuất của
bảng dưới (chủ dự án 2026-11-04);
điểm 3 (chỗ lưu gói) đổi từ `.registry/<id>` sang `.upload/<id>` sau khi đọc mã nguồn Directus (xem "Ảnh hưởng tới
Directus").
Thư mục: `specs/031-extension-upload/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".
Không sửa constitution: không bảng mới, không migration (dùng dòng `directus_extensions` có sẵn, chỉ thêm giá trị
`source`), khác biệt API và giao diện ghi theo Nguyên tắc X từ D-212. Không dependency mới (`tar` 7.5.19 đã có, không
nhận `.zip`), không biến môi trường mới (`FILES_MAX_UPLOAD_SIZE`, `MARKETPLACE_TRUST`, `EXTENSIONS_PATH`,
`EXTENSIONS_LOCATION` có sẵn).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Vì sao cần** (đọc code 2026-11-04): Backoffice và Directus 11.17.4 chỉ cài extension từ registry:
`POST /extensions/registry/install` nhận `extension` và `version` (`apps/api/src/controllers/extensions.controller.ts:162`),
`InstallationManager.install` tải tarball npm của version đó từ `MARKETPLACE_REGISTRY`, giải nén thư mục `package/`,
kiểm `package.json` bằng `ExtensionManifest`, chép vào `EXTENSIONS_PATH/.registry/<version>` hoặc `EXTENSIONS_LOCATION`
(`apps/api/src/extensions/lib/installation/manager.ts:39`–`:90`) và ghi dòng `directus_extensions` với
`source: 'registry'` (`apps/api/src/services/extensions.service.ts:95`). Ngoài ra chỉ còn cách chép thư mục tay vào
`EXTENSIONS_PATH` (source `local`). Không có endpoint hay nút nào nhận file; Settings > Extensions và Marketplace không
có chỗ tải lên. Phần giải nén, kiểm manifest và chép đích của luồng registry dùng lại được nguyên cho một stream `.tgz`
đến từ multipart, nên chỉ nhận đúng định dạng `npm pack` (thư mục `package/` có `package.json`).

**Ảnh hưởng tới Directus** (đọc mã nguồn Directus 11.17.4 trong `directus/`, chưa chạy thử; plan có task đo thật trên
profile `extensions` với Directus cùng DB và cùng `EXTENSIONS_LOCATION`):

- Thư mục: Directus quét `EXTENSIONS_PATH` bỏ qua thư mục bắt đầu bằng `.` (`listFolders(root, { ignoreHidden: true })`
  trong `directus/packages/extensions/src/node/utils/get-extensions.ts`) và quét riêng `EXTENSIONS_PATH/.registry`
  (`directus/api/src/extensions/lib/get-extensions.ts:11`). Gói tải lên **không được** nằm trong `.registry`: Directus
  sẽ coi nó là extension registry chưa có dòng, gọi marketplace `list({ search: name })` rồi tự thêm dòng
  `source: 'registry'`, `enabled: true` (`get-extensions-settings.ts:160`–`:168`, `:78`–`:86`) và chạy nó; kết quả là
  hai dòng cho một gói và nút Reinstall ở Directus gọi registry với id không tồn tại. Vì vậy chốt lưu ở
  `EXTENSIONS_PATH/.upload/<id>`: thư mục ẩn, Directus không quét; Backoffice đồng bộ từ `EXTENSIONS_LOCATION` và báo
  reload qua bus với `partialSync: '.upload/<id>'` như `.registry` (`apps/api/src/extensions/manager.ts:255`–`:262`,
  `lib/sync/sync.ts:58`).
- Dòng `directus_extensions` với `source: 'upload'`: `getExtensionsSettings` của Directus chỉ lọc `local`, `registry`,
  `module` và chỉ xóa dòng entry của bundle đã mất (`get-extensions-settings.ts:35`–`:37`, `:47`–`:53`), nên dòng được
  giữ nguyên; `GET /extensions` của Directus trả nó với `schema: null` (`directus/api/src/services/extensions.ts:161`,
  `getExtension` trả `undefined` cho source lạ, `manager.ts:169`); app Directus xếp vào nhóm "Missing" với chip cảnh
  báo, Uninstall khóa vì `source !== 'registry'`, không có Reinstall (`ExtensionItem.vue:36`,
  `extension-item-options.vue:25`); Directus không chạy nó (`registerApiExtensions` chỉ duyệt ba map, `manager.ts:677`).
  Đây là D-212.1: ở app Directus gói tải lên hiện là "Missing", Directus không hỏng; chấp nhận, loại `doc`.
- Bundle tải lên: dòng entry có `source: 'upload'`, `bundle: <id>`; `readAll` của Directus bỏ entry khi bundle cha có
  `schema: null` (`:166`–`:173`), nên chỉ dòng cha hiện trong Missing.
- Sandbox: khi cài từ registry, `MARKETPLACE_TRUST=sandbox` chỉ được chuyển cho registry qua URL tải
  (`apps/api/src/extensions/registry/modules/download/download.ts:70`; registry từ chối gói không sandbox). Với gói tải
  lên API phải tự đọc `directus:extension.sandbox.enabled` của `package.json` và từ chối khi `MARKETPLACE_TRUST=sandbox`
  mà gói không bật sandbox. Gói bật sandbox chạy trong isolated-vm như hiện nay, không đổi.
- Nhiều replica: như registry, gói được chép vào `EXTENSIONS_LOCATION` khi có cấu hình và mọi replica nạp qua bus; không
  có `EXTENSIONS_LOCATION` thì chỉ replica nhận upload có gói (ghi Assumptions, giống registry hiện nay).

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 031, D-212)` theo Nguyên tắc IX, giữ dòng
`Ported from`): `extensions/lib/get-extensions.ts` (thêm map `upload` đọc `.upload`), `extensions/manager.ts` (map
`uploadExtensions`, `getExtension`, getter `extensions`, `registerApiExtensions`, `install`/`uninstall` theo source,
`updateWatchedExtensions` bỏ `.upload` như `.registry`), `extensions/lib/get-extensions-settings.ts` (vòng lặp cho
`upload`, không gọi marketplace), `extensions/lib/installation/manager.ts` (tách phần sau khi có stream tar thành hàm
dùng chung, thư mục đích theo source), `extensions/lib/endpoint-app.ts` (app bundle gồm app extensions của `upload`),
`services/extensions.service.ts` (`installUpload`, `uninstall` nhận `upload`, `reinstall` từ chối), controller mới dưới
`/backoffice/extensions/upload` (multipart Busboy với `fileSize` từ `FILES_MAX_UPLOAD_SIZE` như
`controllers/files.controller.ts:42`), web `modules/settings/routes/extensions/ExtensionsRoute.vue` (nút Upload + dialog
chọn file), `components/ExtensionItemOptions.vue` (Uninstall mở cho `upload`, không Reinstall), `ExtensionItem.vue`
(chip nguồn "Uploaded"). Không chạm: Marketplace, `/extensions/registry/*`, sandbox runtime, Directus app.

**Câu hỏi đã chốt với chủ dự án 2026-11-04** (cột Chốt là câu trả lời; prompt bên dưới viết theo đó):

| # | Câu hỏi | Chốt |
| - | ------- | ---- |
| 1 | Định dạng nhận | Chỉ `.tgz`/`.tar.gz` của `npm pack` (thư mục `package/` có `package.json`); `.zip` cần thư viện mới, không nhận; gói sai cấu trúc hay thiếu khóa `directus:extension` → 400 `INVALID_PAYLOAD` |
| 2 | Lưu ở đâu, `source` gì | `source: 'upload'` (Directus chỉ có `local`, `registry`, `module`); file ở `EXTENSIONS_PATH/.upload/<id>` hoặc `EXTENSIONS_LOCATION` (đổi từ `.registry` sau khi đọc code Directus, xem trên); id uuid v4 như dòng registry |
| 3 | Directus cùng DB thấy `source` lạ | Đã đọc code: dòng giữ nguyên, hiện "Missing" ở app Directus, Directus không chạy, không lỗi (D-212.1); plan có task đo thật trước khi duyệt |
| 4 | Sandbox | Cùng luật registry: gói khai báo sandbox chạy trong sandbox; `MARKETPLACE_TRUST=sandbox` thì gói không sandbox bị 400 với thông báo nêu biến |
| 5 | Ai được tải lên | Chỉ admin, như install từ registry; user khác 403 |
| 6 | Kích thước tối đa | `FILES_MAX_UPLOAD_SIZE` có sẵn; vượt → 413 như `/files` |
| 7 | Giao diện | Settings > Extensions có nút "Upload" mở dialog chọn file (`.tgz`), hiện lỗi của API, danh sách tải lại sau khi cài; Marketplace không đổi; ẩn khi API là Directus |
| 8 | Trùng tên | Từ chối khi đã có extension cùng `name` (mọi source), phải gỡ trước; không ghi đè, không nâng cấp tại chỗ (plan 2026-11-04: 400 `INVALID_PAYLOAD`, không mã 409) |

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/031-extension-upload và đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Feature 031: admin cài extension bằng cách tải lên một gói .tgz (kết quả của npm pack) trong Backoffice, thay vì chỉ cài từ Marketplace registry hoặc chép thư mục tay vào EXTENSIONS_PATH. Bối cảnh: Directus 11.17.4 và Backoffice chỉ cài extension từ registry (POST /extensions/registry/install nhận id và version, tải tarball npm từ MARKETPLACE_REGISTRY, giải nén thư mục package/, kiểm package.json, chép vào EXTENSIONS_PATH/.registry/<version> hoặc EXTENSIONS_LOCATION, ghi dòng directus_extensions với source registry) hoặc đọc thư mục có sẵn trong EXTENSIONS_PATH (source local). Không có endpoint hay nút nào nhận file. Đây là tính năng chỉ của Backoffice (như 022, 025, 029, 030): Directus không có endpoint này, không chạy gói tải lên. Phạm vi đã chốt (chủ dự án 2026-11-04): 1. Chỉ nhận gói .tgz hoặc .tar.gz đúng cấu trúc npm pack (thư mục package/ có package.json với khóa directus:extension hợp lệ theo manifest hiện có); gói khác định dạng, thiếu manifest, manifest sai → 400 INVALID_PAYLOAD với lý do rõ, không để lại file hay dòng DB; không nhận .zip. 2. Chỉ admin; endpoint multipart POST /backoffice/extensions/upload dưới tiền tố /backoffice/ (D-189.6; Directus trả 404); user khác 403. 3. Gói được lưu ở EXTENSIONS_PATH/.upload/<id> (id uuid v4) hoặc chép vào EXTENSIONS_LOCATION khi có cấu hình, nạp lại trên mọi replica qua bus như gói registry; dòng directus_extensions có source mới upload (Directus chỉ có local, registry, module), bundle tải lên ghi thêm dòng entry như registry; reinstall không áp dụng cho source này (400), uninstall xóa file và dòng như registry; không ghi đè gói đã cài: trùng name với một extension đã có ở bất kỳ source nào → 409, phải gỡ trước. 4. Cùng luật sandbox với registry: gói khai báo sandbox chạy trong sandbox; khi MARKETPLACE_TRUST=sandbox thì gói không bật sandbox bị 400 nêu rõ biến. 5. Kích thước tối đa theo FILES_MAX_UPLOAD_SIZE như /files (413), không thêm biến môi trường. 6. Web: Settings > Extensions có nút Upload mở dialog chọn một file .tgz, hiện lỗi của API tại chỗ, danh sách tải lại sau khi cài; extension tải lên hiện chip nguồn riêng, có Uninstall, không có Reinstall hay Marketplace; Marketplace không đổi; nút ẩn khi API là Directus. 7. Nhiều replica: gói vào EXTENSIONS_LOCATION khi có cấu hình và mọi replica nạp qua bus; không có EXTENSIONS_LOCATION thì chỉ replica nhận upload có gói (ghi Assumptions, giống registry). Ngoài phạm vi: .zip, nâng cấp tại chỗ cùng name, tải lên từ URL, Marketplace riêng, ký hay kiểm chữ ký gói, thay đổi sandbox runtime, Directus app. Khác biệt với Directus ghi từ D-212, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-212 endpoint POST /backoffice/extensions/upload (Directus 404); D-212.1 dòng directus_extensions với source upload: Directus cùng DB giữ dòng, GET /extensions của Directus trả schema null và app Directus xếp vào nhóm Missing, Directus không chạy gói (đọc mã nguồn 2026-11-04, plan đo thật trước khi duyệt); D-212.2 GET /extensions của Backoffice trả gói tải lên với schema đầy đủ (khác Directus ở cùng dòng); D-212.3 DELETE /extensions/registry/uninstall/:pk của Backoffice nhận cả source upload (Directus chỉ registry). Parity: suite tests/parity/src/extensions/upload.test.ts trên profile extensions (Directus 404 ở endpoint mới; tải lên một gói fixture đóng từ tests/fixtures/extensions bằng npm pack, endpoint hoặc hook của gói chạy trên Backoffice, GET /extensions hai app khác như D-212.1/D-212.2, uninstall sạch file và dòng; gói hỏng, gói trùng name, gói không sandbox khi MARKETPLACE_TRUST=sandbox bị từ chối không để lại gì; user thường 403; mọi request /extensions khác vẫn giống Directus). E2E: settings-extensions-upload.spec.ts ba cấu hình (proxy-directus: nút ẩn; proxy-api và cors: tải gói fixture lên, thấy trong danh sách với chip nguồn, gỡ), a11y axe như 016. Deploy: tests/parity/src/deploy thêm một case tải gói lên qua lb với 3 replica và gọi endpoint của gói tới khi cả ba replica trả lời. Tiêu chí chấp nhận: admin tải một gói .tgz hợp lệ lên và extension hoạt động trên mọi replica có EXTENSIONS_LOCATION; gói sai bị từ chối với lỗi rõ và không để lại file hay dòng DB; Directus trên cùng DB vẫn chạy bình thường và không chạy gói đó.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Bỏ qua được: 8 điểm đã chốt 2026-11-04 (chỉ .tgz, source upload ở .upload/<id>, Directus hiện Missing, sandbox như registry, admin only, FILES_MAX_UPLOAD_SIZE, nút Upload ở Settings > Extensions ẩn khi API là Directus, trùng name 409). Hỏi nếu spec chưa rõ: gói có host không khớp phiên bản Backoffice (đề xuất từ chối 400 như registry kiểm host, nêu host yêu cầu); gói là bundle có phần app (đề xuất nhận, app bundle dựng lại như registry, entry ghi dòng con); hai admin tải cùng lúc trên hai replica (đề xuất khóa Redis useLock extensions-upload quanh kiểm trùng name + chép + ghi dòng, request sau 409); file tải lên dở hoặc giải nén lỗi (đề xuất dọn thư mục tạm, không có dòng DB); tên hiển thị khi name trong package.json khác tên file (đề xuất lấy name của package.json, bỏ tên file); giới hạn số gói tải lên (đề xuất không giới hạn, mỗi gói ≤ FILES_MAX_UPLOAD_SIZE); activity (đề xuất ghi activity create/delete trên directus_extensions như install registry hiện nay, không thêm). Ghi "Clarifications" vào spec; D-212.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-212+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/extensions/lib/installation/manager.ts (install: tải tar, giải nén package/, ExtensionManifest, chép vào EXTENSIONS_LOCATION hoặc thư mục local; phần sau khi có stream dùng lại cho upload), apps/api/src/extensions/manager.ts (ba map local/registry/module, getExtension dòng 181, install/uninstall với partialSync dòng 255–280, registerApiExtensions dòng 740, updateWatchedExtensions bỏ .registry dòng 596), apps/api/src/extensions/lib/get-extensions.ts (resolveFsExtensions cho .registry; thêm .upload), apps/api/src/extensions/lib/get-extensions-settings.ts (vòng lặp theo source; upload không gọi marketplace), apps/api/src/extensions/lib/sync/sync.ts (getSyncPaths với partialSync), apps/api/src/extensions/lib/endpoint-app.ts (app bundle theo source), apps/api/src/services/extensions.service.ts (install dòng 89 ghi dòng source registry; reinstall/uninstall kiểm source dòng 117, 136), apps/api/src/controllers/extensions.controller.ts (kiểm admin, mẫu 204), apps/api/src/controllers/files.controller.ts dòng 42 (Busboy với fileSize FILES_MAX_UPLOAD_SIZE, một file), apps/api/src/controllers/backoffice-*.controller.ts (tiền tố /backoffice/, D-189.6), apps/api/src/extensions/registry/modules/download/download.ts dòng 70 (requireSandbox chỉ là tham số URL registry: upload phải kiểm manifest), libs/extensions/src/shared/schemas (ExtensionManifest, khóa sandbox.enabled), directus/api/src/extensions/lib/get-extensions-settings.ts và directus/api/src/services/extensions.ts (hành vi Directus với source lạ, cho task đo D-212.1), tests/fixtures/extensions (fixtures-build.test.ts, parity-endpoint-demo, parity-endpoint-sandbox, parity-bundle-tools: nguồn gói .tgz cho test), tests/parity/src/extensions/install.test.ts và helpers.ts (mẫu test cài và gọi endpoint của gói), web: apps/web/src/modules/settings/routes/extensions/ExtensionsRoute.vue, components/ExtensionItem.vue (chip nguồn dòng 137), components/ExtensionItemOptions.vue (uninstallLocked dòng 25), apps/web/src/components/files/BoUpload.vue (chọn file; 015 dùng cho /files), apps/web/src/composables/use-passkey-support.ts (mẫu probe để ẩn nút khi API là Directus), apps/web-e2e/src/settings-extensions*.spec.ts. Quyết định kỹ thuật cần ghi ở plan: 1. InstallationManager tách installFromStream(tarStream, { source, id }) dùng cho cả registry (source registry, thư mục .registry/<versionId>) và upload (source upload, thư mục .upload/<uuid>); kiểm ExtensionManifest, trùng name (so với extensions của manager mọi source), sandbox theo MARKETPLACE_TRUST trước khi chép; lỗi thì xóa thư mục tạm. 2. Manager thêm map uploadExtensions đọc từ .upload, getExtension/extensions/registerApiExtensions/endpoint-app gồm source upload; getExtensionsSettings tạo dòng cho upload khi thiếu (không gọi marketplace) như local. 3. Endpoint POST /backoffice/extensions/upload: Busboy một file, fileSize từ FILES_MAX_UPLOAD_SIZE (413 khi vượt), stream thẳng vào installFromStream không ghi đĩa trung gian ngoài thư mục tạm hiện có; trả 200 với dòng directus_extensions mới (id); khóa useLock().usingLock('extensions-upload') quanh kiểm trùng + chép + ghi dòng. 4. ExtensionsService.installUpload ghi dòng source upload (và entry bundle), uninstall nhận registry và upload, reinstall từ chối upload với 400. 5. Web: nút Upload ở header của ExtensionsRoute.vue mở BoDialog với BoUpload (accept .tgz,.tar.gz, một file), gọi endpoint qua sdk, lỗi hiện BoNotice trong dialog, xong thì đóng và tải lại danh sách; chip nguồn "Uploaded" ở ExtensionItem; ExtensionItemOptions mở Uninstall cho upload, giấu Reinstall; nút ẩn khi probe 404 (GET /backoffice/extensions/upload trả 405/204 ở Backoffice, 404 ở Directus; plan chọn cách probe rẻ nhất, có thể dùng lại tín hiệu "API là Directus" sẵn có của card Indexes). 6. Fixture: fixtures-build đóng thêm .tgz bằng npm pack của parity-endpoint-demo, parity-endpoint-sandbox, parity-bundle-tools vào thư mục build (không commit .tgz); parity và E2E đọc từ đó. 7. Parity upload.test.ts với mục http D-212 (Directus 404), D-212.1/D-212.2 so GET /extensions hai app sau khi cài (Backoffice có schema, Directus schema null), task đo thật: Directus cùng DB cùng EXTENSIONS_LOCATION sau khi Backoffice tải gói lên: GET /extensions, log khởi động, không có dòng registry mới. 8. Rủi ro ghi ở plan: Directus quét .registry nên gói tải lên tuyệt đối không nằm đó; thư mục ẩn .upload phải được sync từ EXTENSIONS_LOCATION và được bỏ khỏi watcher như .registry; app bundle phải dựng lại sau upload/uninstall; gói tải lên là mã tùy ý chạy trong tiến trình API khi không sandbox (ghi rõ ở quickstart và deploy/README: chỉ admin tin cậy, MARKETPLACE_TRUST=sandbox để ép sandbox). Kết quả: research.md R1–R?, data-model.md (giá trị source upload, không bảng mới), contracts (OpenAPI của /backoffice/extensions/upload), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. api-compat: mọi endpoint ngoài /backoffice/ giống Directus trừ D-212.2/D-212.3 trên dòng source upload, /extensions/registry/* không đổi, D-212.x ghi đủ trong bảng FR-101, Directus cùng DB không tạo dòng mới và không chạy gói. security: chỉ admin, tên thư mục đích là uuid do API sinh (không lấy từ tên file hay package.json), giải nén tar chặn đường dẫn ra ngoài thư mục tạm (tar 7 strip/absolute), kiểm manifest trước khi chép, MARKETPLACE_TRUST=sandbox ép sandbox, giới hạn FILES_MAX_UPLOAD_SIZE, lỗi không để lại file. data-safety: trùng name không ghi đè, uninstall xóa đúng thư mục .upload/<id> và các dòng của gói, replica khác không giữ gói đã gỡ sau sync, lỗi giữa chừng không để dòng mồ côi.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Chia hai lượt: lượt 1 API (installFromStream dùng chung, map upload ở manager/get-extensions/get-extensions-settings/endpoint-app/sync/watcher, service installUpload + uninstall/reinstall theo source, controller /backoffice/extensions/upload với Busboy và khóa, kiểm sandbox theo MARKETPLACE_TRUST, fixtures-build đóng .tgz, unit test, parity upload.test.ts trên profile extensions kèm task đo Directus D-212.1, deploy case 3 replica, deploy/README mục cảnh báo mã tùy ý); lượt 2 web (nút Upload + dialog, chip nguồn, menu uninstall, probe ẩn khi API là Directus, overlay en-US/vi-VN, E2E ba cấu hình, a11y). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Lượt 1: API (installFromStream, source upload ở manager và các lib, endpoint /backoffice/extensions/upload, kiểm sandbox, fixtures .tgz, parity extensions/upload.test.ts trên profile extensions, deploy case, README). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 031, D-212)`. Chạy lint, unit API, parity extensions trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=031-extension-upload khi chạy script .specify. Lượt 2: Web (nút Upload và dialog ở ExtensionsRoute.vue, chip nguồn, menu, probe, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; cập nhật spec 020 ghi chú "(031: ...)" ở phần cài extension; đóng spec (Status, D-212.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Ghi chú đưa vào spec và plan 031 (đọc code ngày 2026-11-04, chưa chạy thử):

- Luồng cài từ registry (`installation/manager.ts:39`–`:90`): sau khi có stream tar, phần còn lại (ghi `bin.tar.tgz` vào
  thư mục tạm, `extract` của `tar`, đọc `package/package.json`, `ExtensionManifest.parseAsync`, chép lên
  `EXTENSIONS_LOCATION` hoặc thư mục local) không phụ thuộc registry; 031 tách thành hàm nhận stream và source.
- `MARKETPLACE_TRUST=sandbox` chỉ đổi URL tải của registry (`download.ts:70`); không có kiểm tra manifest phía Backoffice.
  Upload phải tự kiểm `directus:extension.sandbox.enabled` (fixture `parity-endpoint-sandbox/package.json` là mẫu gói bật
  sandbox).
- `getExtension(source, folder)` của cả hai app trả `undefined` cho source lạ, `readAll` ghép thành `schema: null`
  (`apps/api/src/services/extensions.service.ts:171`, Directus `:161`); app Directus có sẵn nhóm "Missing" cho trường hợp
  này (`extensions.vue:29`, `types.ts:5`), nên D-212.1 không cần sửa gì ở Directus.
- Directus `getExtensionsSettings` không xóa dòng có source lạ (chỉ xóa entry của bundle, `:47`–`:53`); nếu sau này
  Directus đổi điều này thì gói tải lên mất dòng khi Directus khởi động → ghi ở Assumptions, kiểm lại khi nâng Directus.
- `listFolders(root, { ignoreHidden: true })` bỏ thư mục bắt đầu bằng `.` ở cả hai app (`libs/utils/src/node/list-folders.ts:19`),
  nên `.upload` không bị quét như local; Backoffice phải đọc nó tường minh như `.registry`
  (`apps/api/src/extensions/lib/get-extensions.ts:11`).
- Multipart một file với giới hạn: `files.controller.ts:42`–`:46` (`Busboy({ limits: { fileSize } })`); `utils.controller.ts:159`
  là mẫu import không giới hạn, không dùng.
- Parity profile `extensions` đã có fake registry với `/download` và fixtures dựng bằng `@directus/extensions-sdk` 17.1.4
  (`tests/fixtures/extensions/fixtures-build.test.ts`); `.tgz` của 031 đóng từ cùng thư mục bằng `npm pack`, không commit.
- Bài học 020 còn đúng: endpoint extension chạy trên app Express 4 gắn vào Nest; gói tải lên dùng cùng router, không có
  đường mount riêng.

### 032: Đồng bộ cấu hình từ môi trường khác (kéo qua URL và token)

Trạng thái: soạn 2026-11-14 từ câu hỏi của chủ dự án ("backoffice có nhiều môi trường stg, uat, prod, muốn đồng bộ
setting, flow, collection giữa các môi trường"; "có UI nhập URL và token của môi trường khác, có UI chọn những gì cần
đồng bộ"); `/speckit.specify` chạy 2026-11-14 (spec.md: US1–US6, FR-001..FR-040 + FR-101, SC-001..SC-008, D-214 và
D-214.1 chờ duyệt, Q-49 mở cho bố cục màn hình so sánh, checklists/requirements.md đạt, không marker clarify; thư mục
tạo tay, không chạy `create-new-feature.sh`; 5 mặc định "(chờ duyệt)" ở FR-001, FR-024, FR-026, FR-027, FR-028; 5 câu
chờ `/speckit.clarify` ghi ở Assumptions của spec); `/speckit.clarify` chạy 2026-11-14 (5 câu, cả 5 theo đề xuất: so
khớp theo id và role, policy admin ở đích không tick xóa được; field settings trỏ tới file không có ở đích thì không
tick được, không đặt null; field mã hóa hoặc che không so, không ghi, `mapbox_key` so như field khác; khóa tự nhiên cho
permission, preset, translation, extension, index; không chặn theo vendor, chỉ đo Postgres; D-214, D-214.1 không đổi);
`/speckit.plan` chạy 2026-11-14 (research R1–R14 đọc code, ba lượt đọc bằng agent, chưa chạy thử: nguồn phục vụ hai GET
chỉ đọc `/backoffice/sync` và `/backoffice/sync/state`, đích chạy cùng hàm `readState()` nên không đọc qua các endpoint
REST có sẵn như prompt plan ghi; `applyDiff` nhận transaction ngoài nên trên Postgres cấu trúc và dòng chung một
transaction; cache, reload flow, reload extension chạy trước commit trong các service nên phải chạy lại sau commit; flow
ghi bằng `ItemsService` trực tiếp; index tạo và xóa sau commit; khóa Redis `backoffice-sync-apply` cộng cờ trong
process; profile parity `sync` với hai node đích trên DB `backoffice_sync`, route test ba vendor; 10 sửa câu chữ spec:
D-214 thêm "đọc trạng thái", FR-024 người tạo do đích tự ghi, FR-025, FR-021 hệ quả xóa role/policy/folder, FR-007,
FR-034, FR-026, 3 edge case; data-model không bảng mới, contracts api/web/tests, quickstart; `CLAUDE.md` thêm một dòng
Active Technologies); chưa có code. 12 điểm đã chốt 2026-11-14 (bảng dưới). Chủ dự án duyệt 2026-11-14 sau plan ("duyệt
như đề xuất"): D-214, D-214.1, Q-49 theo bố cục đề xuất ở contracts/web.md, 5 mặc định, 3 điểm Complexity Tracking của
plan và 10 sửa câu chữ spec. `/speckit.checklist` chạy 2026-11-14 (api-compat 12, security 14, data-safety 14 mục,
CHK001–CHK040; 19 phát hiện sửa cùng lượt vào spec, data-model, contracts: lớn nhất là xóa kèm (xóa collection xóa luôn
permission, preset, index của nó; xóa policy xóa permission; xóa role xóa liên kết, preset) mâu thuẫn với "dòng không
tick không đổi" → trường `cascade` tick xóa kèm và liệt kê trong hộp xác nhận, máy chủ kiểm lại; so hash phải làm sau
khi giữ khóa; FR-004 thêm 30 giây, 100 MB, URL có mật khẩu, `IMPORT_IP_DENY_LIST` sau phân giải tên, không theo mọi
chuyển hướng, lỗi không chép trả lời của nguồn; FR-003 URL và token chỉ trong thân request; mô hình tin cậy ở
Assumptions; FR-037 chỉ REST; FR-029 Directus dùng chung Redis; operation và panel theo flow, dashboard; lỗi ở bước sau
commit; ba edge case); chủ dự án xem lại cùng ngày: bốn sửa có lựa chọn theo đề xuất (xóa kèm tự tick và khóa, không
theo mọi chuyển hướng, hằng số 30 giây/100 MB, lỗi sau commit trả 200 kèm cảnh báo), mười lăm sửa còn lại không phản
đối. `/speckit.tasks` chạy 2026-11-14 (69 task, ba lượt: lượt 1 API chỉ đọc T001–T027 (Setup gồm T001 kiểm các mục
[Reported] và [Unverified] của research, profile parity `sync`, route giả ở `registry`), lượt 2 API áp dụng T028–T043,
lượt 3 web T044–T069; 35 task [P]; MVP = Phase 1–4: so sánh không ghi, mọi đường từ chối, Directus 404);
`/speckit.analyze` chạy 2026-11-14 (0 CRITICAL, 2 HIGH, 4 MEDIUM, 5 LOW; 41/41 FR có task, 2 một phần; chủ dự án "sửa
tất cả", sửa cùng ngày: E1 node đích của profile `sync` dựng từ anchor `x-app` của cặp chính (profile `bootstrap` đặt
`MIGRATIONS_PATH` riêng và không có `extensions.env`, nên danh sách migration có thể lệch và FR-005 sẽ từ chối mọi
lượt), C1 thêm T040a `directus-cross.test.ts` (Directus cùng DB đọc, sửa dòng do đồng bộ ghi, cache xóa), I1 FR-026
chờ khóa rồi lỗi hoặc chạy và bị kiểm so sánh cũ, E2/E3/U1 thêm ca test và ghi ngưỡng coverage có sẵn của target
`test`, năm LOW; 70 task). Tài liệu commit `99e69f06`. `/speckit.implement` ba lượt 2026-11-14 ("đến khi xong"): lượt 1 API chỉ đọc `268381f9`,
lượt 2 API áp dụng `6371148b`, lượt 3 web `4866bc05`, đẩy cùng lúc sau khi CI của `99e69f06` xong. Local: unit API 399
file xanh, unit web xanh, parity `sync/*` 6 file 26 test xanh trên Postgres (gồm hoàn tác DDL cùng dòng khi lỗi, Directus
cùng DB, chặn tự khóa admin); E2E và browser test chỉ chạy ở CI (máy không có trình duyệt Playwright). Bài học:
`IMPORT_IP_DENY_LIST` mục `0.0.0.0` chặn mọi interface của máy (node không gọi được tên của chính nó); node đích của
profile `sync` phải dựng từ anchor `x-app` của cặp chính, không từ profile `bootstrap`; tạo index làm `is_indexed` của
field lệch trong snapshot, nên phụ thuộc chỉ tính dòng đích còn thiếu; `GET /extensions/:id` không có (đọc danh sách);
chuỗi hiển thị không được chứa chữ Directus (`check-brand`). CI: 4866bc05 đỏ (browser test xóa `body` khi component còn
mount; E2E proxy-directus; `settings-parity-ui` so menu), sửa `fe0fd556`, rồi `237dd5d9` (ca proxy-directus phải chờ
đăng nhập xong, `toHaveURL(CONTENT_URL)`, trước khi mở trang Settings; CI 43521582809 đỏ vì hết giờ trên runner chậm),
rồi `c005b150` (300 s cho `bootstrap/partial.test.ts` của 021) với CI 43534892284 xanh (`schema/indexes.test.ts` của 030
lệch thứ tự `/fields` ở Directus trên MySQL một lần, xanh khi chạy lại). **Trạng thái: Done 2026-11-14.**
Thư mục: `specs/032-environment-sync/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "Feature còn lại".
Dự kiến không sửa constitution: không bảng mới, không cột mới, không migration (tính năng không lưu gì), khác biệt API
và giao diện ghi theo Nguyên tắc X từ D-214 (D-213 đã dùng 2026-11-12). Dự kiến không dependency mới (gọi nguồn bằng
`getAxios()` có sẵn) và không biến môi trường mới; plan xác nhận cả hai.

Bổ sung 2026-12-02 (chủ dự án, D-214.2, không chạy lại các lệnh speckit): nguồn của `diff`/`apply` là file xuất
(`file` = câu trả lời của `GET /backoffice/sync/state`) cho đích không gọi được tới nguồn; màn hình xuất riêng
`/settings/sync/export` (chủ dự án chọn màn hình riêng, không mục menu); FR-041..FR-045, research R15, task T070–T084
(T083 CI và T084 ảnh hướng dẫn còn mở).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Cách dùng mục này:** chạy 7 lệnh dưới theo thứ tự, mỗi lệnh một lượt, chép nguyên khối `text`. Sau `/speckit.clarify`
trả lời tối đa 5 câu. Sau `/speckit.plan` chủ dự án duyệt D-214+ và câu hỏi design-system rồi mới chạy
`/speckit.tasks`. Sau mỗi lệnh, cập nhật dòng "Trạng thái" ở trên như các feature trước.

**Vì sao cần** (đọc code 2026-11-14): cách duy nhất để chuyển cấu hình giữa hai môi trường là `GET /schema/snapshot`,
`POST /schema/diff`, `POST /schema/apply` (`apps/api/src/controllers/schema.controller.ts:98`, `:106`, `:122`) và CLI
`schema snapshot`, `schema apply` (`apps/api/src/cli/index.ts:106`, `:114`). Snapshot chỉ gồm `collections`, `fields`,
`systemFields`, `relations` của collection người dùng (`apps/api/src/utils/get-snapshot.ts`). Flow, role, policy,
permission, settings, translation, preset, dashboard, folder, trạng thái extension, `backoffice_permissions` và
`backoffice_indexes` không nằm trong đó. Web chỉ có nút tải snapshot ở Data Model
(`apps/web/src/modules/settings/routes/data-model/components/SnapshotSidebarDetail.vue`), không có màn hình diff hay
apply. Không endpoint nào của Backoffice gọi sang một môi trường khác.

**Ảnh hưởng tới Directus** (suy từ thiết kế, chưa chạy thử; plan xác nhận):

- Endpoint mới dưới `/backoffice/sync`: Directus trả 404 (D-214), như các endpoint `/backoffice/` khác.
- Không bảng, cột hay kiểu dòng mới. Mọi thay đổi ghi qua service có sẵn vào bảng có sẵn, nên Directus trên cùng DB
  (chế độ shared) thấy các dòng như khi admin sửa tay; thay đổi schema báo `schemaChanged` qua bus như `/schema/apply`.
- Nguồn phải là Backoffice: `GET /server/info` chỉ báo phiên bản Directus 11.17.4
  (`apps/api/src/services/server.service.ts:121`), không báo phiên bản Backoffice hay migration. Điểm chốt 9 (lệch
  phiên bản thì từ chối) cần một endpoint thông tin ở nguồn; Directus thuần trả 404 ở đó nên bị từ chối.
- Nhóm Extensions chỉ đổi `enabled` của dòng `directus_extensions`, như `PATCH /extensions/:pk` hiện nay.

**Điểm đã chốt với chủ dự án 2026-11-14** (cột Chốt là câu trả lời; prompt bên dưới viết theo đó):

| #   | Câu hỏi                   | Chốt                                                                                                                                                                                     |
| --- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Chiều đồng bộ             | Chỉ kéo (pull): admin đứng ở môi trường đích, nhập URL và token của nguồn; không có chiều đẩy                                                                                            |
| 2   | Lưu trữ                   | Không lưu gì: không URL, không token, không danh sách môi trường, không lịch sử                                                                                                          |
| 3   | Mức chọn                  | Theo nhóm hoặc theo từng dòng                                                                                                                                                            |
| 4   | Xóa                       | Dòng chỉ có ở đích được tick để xóa                                                                                                                                                      |
| 5   | Trang so sánh hai bên     | Có; gộp chung một màn hình với bước tick dòng                                                                                                                                            |
| 6   | Nhóm                      | Data model, Flows, Roles/Policies/Permissions (gồm quyền import/export của Backoffice), Settings, Translations, Presets, Dashboards, Indexes, Folders (chỉ cây thư mục), Extensions (chỉ bật/tắt, không chép file) |
| 7   | Presets                   | Chỉ preset global (không gắn user, không gắn role)                                                                                                                                       |
| 8   | `status` của flow kéo về  | Giữ như nguồn (flow đang bật chạy ngay ở đích)                                                                                                                                           |
| 9   | Lệch phiên bản, migration | Từ chối so sánh và áp dụng                                                                                                                                                               |
| 10  | Lỗi giữa chừng            | Hoàn tác toàn bộ phần dòng dữ liệu                                                                                                                                                       |
| 11  | Xác thực nguồn            | Chỉ static token của user admin ở nguồn                                                                                                                                                  |
| 12  | Loại DB                   | stg, uat, prod đều là Postgres                                                                                                                                                           |

**Mặc định đã nêu, chủ dự án chưa phản đối, chưa duyệt rõ** (đưa vào spec dạng chờ duyệt): chỉ admin dùng được; tham
chiếu tới user không có ở đích đặt null; hộp xác nhận liệt kê bảng, cột, dòng sẽ bị xóa; Directus trả 404; bố cục màn
hình so sánh là câu hỏi mở design-system (Nguyên tắc XII, số Q kế tiếp; `docs`, `design-system`, `specs` đang tới
Q-48).

**Câu còn mở** (phát hiện khi đọc code 2026-11-14; hỏi ở `/speckit.clarify`):

1. Các môi trường dựng từ cùng một bản DB hay bootstrap riêng? Bootstrap riêng thì id của role và policy Administrator
   khác nhau, so khớp theo id sẽ coi chúng là hai dòng khác nhau.
2. Field settings trỏ tới file (`project_logo`, `public_foreground`, `public_background`, `public_favicon`,
   `libs/system-data/src/fields/settings.yaml:631`–`:647`) khi file không có ở đích: đặt null sẽ xóa logo của đích.
3. Field settings có giá trị mã hóa hoặc che: `ai_openai_api_key` có special `encrypt` (cùng file dòng 762; các
   `ai_*_api_key` khác chưa đọc); so và ghi giá trị đó là sai. `mapbox_key` (dòng 494) là chuỗi thường.
4. Khóa so khớp cho dòng không có uuid chung: `directus_permissions`, `directus_presets`, `directus_settings` có khóa
   tự tăng (seed `08-permissions.yaml`, `09-presets.yaml`, `13-settings.yaml`).
5. Vendor khác Postgres: cho chạy mà không đo, hay chặn?

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/032-environment-sync và đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Feature 032: admin kéo cấu hình từ một môi trường Backoffice khác vào môi trường đang đứng (ví dụ đứng ở uat kéo từ stg, đứng ở prod kéo từ uat) qua một trang trong Settings: nhập URL và static token admin của môi trường nguồn, xem bảng so sánh hai bên, tick theo nhóm hoặc từng dòng, xác nhận và áp dụng. Bối cảnh: Backoffice và Directus 11.17.4 chỉ có /schema/snapshot, /schema/diff, /schema/apply và CLI schema snapshot, schema apply, phủ collection, field, relation của collection người dùng; flow, role, policy, permission, settings, translation, preset, dashboard, folder, trạng thái extension, quyền import/export và index của Backoffice không có cách chuyển giữa môi trường ngoài gọi REST tay; web chỉ có nút tải snapshot ở Data Model. Đây là tính năng chỉ của Backoffice (như 022, 025, 029, 030, 031): Directus không có endpoint và trang này. Phạm vi đã chốt (chủ dự án 2026-11-14): 1. Chỉ kéo (pull): admin đứng ở môi trường đích; không có chiều đẩy. 2. Không lưu gì: URL, token, danh sách môi trường, lịch sử đồng bộ đều không lưu ở DB, file, log hay trình duyệt (tải lại trang là nhập lại). 3. Xác thực nguồn chỉ bằng static token của một user admin ở nguồn. 4. Nhóm đồng bộ: Data model (collection, field, relation), Flows (kèm operations), Roles, Policies, Permissions (kèm liên kết role với policy và quyền import/export của Backoffice), Settings (so và chọn theo từng field), Translations, Presets (chỉ preset global: không gắn user, không gắn role), Dashboards (kèm panels), Indexes (định nghĩa index của 030), Folders (chỉ cây thư mục, không chép file), Extensions (chỉ trạng thái bật/tắt của extension có ở cả hai bên; extension chỉ có ở một bên hiện để biết, không tick được; không chép file extension). 5. Một màn hình vừa so sánh vừa chọn: mỗi dòng có trạng thái giống nhau, khác nhau, chỉ có ở nguồn, chỉ có ở đích; lọc theo trạng thái; mở một dòng thấy giá trị nguồn cạnh giá trị đích theo từng field; tick từng dòng hoặc tick cả nhóm. 6. Áp dụng: dòng chỉ có ở nguồn được tạo, dòng khác nhau được sửa theo nguồn, dòng chỉ có ở đích được tick để xóa (mặc định không tick); trước khi chạy có hộp xác nhận liệt kê rõ collection, field và dòng sẽ bị xóa. 7. Flow kéo về giữ status như nguồn (flow đang bật chạy ngay ở đích; hộp xác nhận nêu điều này). 8. Phiên bản Backoffice hoặc danh sách migration (Directus và Backoffice) của hai bên khác nhau: từ chối so sánh và áp dụng, nêu hai phiên bản. 9. Lỗi khi áp dụng: hoàn tác toàn bộ phần dòng dữ liệu và báo dòng lỗi; thay đổi cấu trúc bảng đã chạy (nếu không hoàn tác được) nêu rõ trong kết quả. 10. Kết quả so sánh chỉ dùng được khi hai bên chưa đổi: nguồn hoặc đích đổi sau lúc so sánh thì áp dụng bị từ chối và yêu cầu so sánh lại. 11. Phụ thuộc: chọn một dòng cần dòng khác (flow cần operations, permission cần policy và collection, panel cần dashboard, liên kết role với policy cần cả hai, field cần collection) thì dòng cần được tick kèm hoặc bị chặn với lý do. 12. Ba môi trường của chủ dự án đều là Postgres. Mặc định chờ duyệt ở spec (đã nêu với chủ dự án 2026-11-14, chưa phản đối): chỉ admin dùng được (user khác 403); tham chiếu tới user không có ở đích (user_created và tương tự) đặt null; không cho thao tác làm mất admin cuối cùng hoặc quyền của chính admin đang thao tác; hai admin không áp dụng cùng lúc (người sau nhận lỗi rõ); mỗi dòng ghi vào đích để lại activity và revision như sửa tay, không có bản ghi riêng cho lần đồng bộ. Ngoài phạm vi: chiều đẩy; lưu môi trường hay lịch sử; users, nội dung file, item của collection người dùng, activity, revisions, sessions, notifications, comments, shares; preset theo role hay user; liên kết user với policy; cài hay gỡ extension; file gói cấu hình và lệnh CLI; chạy theo lịch; nguồn là Directus thuần; đăng nhập nguồn bằng email và mật khẩu. Giao diện: bố cục màn hình so sánh nhiều bước chưa có mẫu trong design-system, ghi thành câu hỏi mở theo Nguyên tắc XII (số Q kế tiếp), không tự chọn; mục menu và trang ẩn khi API là Directus. Khác biệt với Directus ghi từ D-214, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-214 các endpoint dưới /backoffice/sync (Directus 404); D-214.1 trang Settings mới chỉ có ở app Backoffice. Parity: suite mới tests/parity/src/sync với hai Backoffice trên hai DB (nguồn và đích): Directus 404 ở endpoint mới; so sánh đúng bốn trạng thái cho từng nhóm; áp dụng tạo, sửa, xóa đúng dòng đã chọn và không chạm dòng không chọn; lệch phiên bản bị từ chối; token sai, URL không tới được, URL bị chặn theo IMPORT_IP_DENY_LIST trả lỗi rõ; lỗi giữa chừng không để lại dòng nào; so sánh cũ bị từ chối; user thường 403; token và URL không xuất hiện trong log, activity hay thông báo lỗi; mọi endpoint khác vẫn giống Directus. E2E: settings-sync.spec.ts ba cấu hình (proxy-directus: không có mục menu; proxy-api và cors: kết nối, so sánh, tick một flow và một collection, áp dụng, thấy chúng ở đích; tick xóa có hộp xác nhận), a11y axe như 016. Tiêu chí chấp nhận: admin ở môi trường đích kéo được một flow, một collection, một policy kèm permission và một field settings từ nguồn mà không sửa tay; không dòng nào không được tick bị đổi; URL và token không còn ở đâu sau khi rời trang.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Bỏ qua được: 12 điểm đã chốt 2026-11-14 (chỉ pull, không lưu gì, static token, 10 nhóm, một màn hình so sánh và chọn, tick xóa, flow giữ status, lệch phiên bản từ chối, hoàn tác phần dòng, so sánh cũ bị từ chối, phụ thuộc, Postgres). Hỏi nếu spec chưa rõ: 1. Các môi trường được dựng từ cùng một bản DB (id role và policy Administrator giống nhau) hay bootstrap riêng (id khác nhau): đề xuất so khớp theo id; role và policy có admin_access không được tick xóa, chỉ hiện để biết. 2. Field settings trỏ tới file (project_logo, public_foreground, public_background, public_favicon) khi file không có ở đích: đề xuất không cho tick và nêu lý do, không đặt null (đặt null sẽ xóa logo của đích); storage_default_folder và public_registration_role chỉ tick được khi folder hoặc role đó có ở đích hoặc được tick kèm. 3. Field settings có giá trị mã hóa hoặc che (ai_*_api_key có special encrypt): đề xuất không so và không ghi; mapbox_key là chuỗi thường, so như field khác. 4. Khóa so khớp cho dòng không có uuid chung: đề xuất permission theo (policy, collection, action), preset global theo (collection, bookmark), translation theo (language, key), extension theo tên gói (và tên entry trong bundle), index theo name; các bảng còn lại theo id. 5. Vendor khác Postgres: đề xuất không thêm chặn theo vendor ngoài kiểm tra có sẵn của snapshot (khác vendor thì nhóm Data model bị từ chối), chỉ đo trên Postgres và ghi "chưa đo" cho vendor khác. Ghi "Clarifications" vào spec; D-214.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-214+ và câu hỏi design-system)

```text
/speckit.plan Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/schema.service.ts (apply dòng 37, diff dòng 51), apps/api/src/utils/get-snapshot.ts, get-snapshot-diff.ts (dòng 7), apply-diff.ts (applyDiff dòng 38, transaction dòng 57), validate-snapshot.ts (kiểm phiên bản và vendor, dòng 67), validate-diff.ts (dòng 73), get-versioned-hash.ts, apps/api/src/controllers/schema.controller.ts (dòng 98–129), apps/api/src/request/index.ts (getAxios dòng 8) cùng is-denied-ip.ts và agent-with-ip-validation.ts (chặn IP theo IMPORT_IP_DENY_LIST), các service ghi đích: flows.service.ts, operations.service.ts, roles.service.ts, policies.service.ts, permissions.service.ts, access.service.ts, backoffice-permissions.service.ts, settings.service.ts, translations.service.ts, presets.service.ts, dashboards.service.ts, panels.service.ts, folders.service.ts, extensions.service.ts, backoffice-indexes.service.ts (đều trong apps/api/src/services), apps/api/src/permissions/modules/validate-remaining-admin (chặn mất admin cuối), apps/api/src/controllers/backoffice-indexes.controller.ts dòng 31 và backoffice-extensions.controller.ts (tiền tố /backoffice/, kiểm admin, endpoint GET làm probe), apps/api/src/services/server.service.ts dòng 121 (version chỉ là Directus 11.17.4), apps/api/src/version.ts (BACKOFFICE_VERSION), apps/api/src/database/backoffice-migrations/index.ts và run.ts (danh sách migration Backoffice), apps/api/src/lock/lib/use-lock.ts, libs/system-data/src/fields/settings.yaml (field trỏ file dòng 631–647, storage_default_folder dòng 206, public_registration_role dòng 152, mapbox_key dòng 494, ai_*_api_key dòng 762–907) và apps/api/src/services/payload.service.ts dòng 123 (conceal), web: apps/web/src/modules/settings/components/SettingsNavigation.vue (dòng 19–34), apps/web/src/modules/settings/routes/extensions (mẫu trang Settings chỉ của Backoffice), apps/web/src/composables/use-extension-upload.ts (mẫu probe ẩn khi API là Directus), apps/web/src/components/comparison (ComparisonModal.vue, use-comparison.ts: so sánh hai phiên bản của 014), apps/web/src/components/BoCheckbox.vue và BoCheckboxTree.vue (trạng thái indeterminate), design-system/docs/layout-patterns.md và component-specs.md, tests: tests/parity docker-compose profile bootstrap (postgres-bootstrap, backoffice-api-bootstrap: mẫu một Backoffice trên DB riêng), apps/web-e2e (ba cấu hình; replica backoffice-api-passkey của 029 là mẫu thêm một instance cho E2E). Quyết định kỹ thuật cần ghi ở plan: 1. Ba endpoint chỉ admin dưới /backoffice/sync: GET /backoffice/sync trả thông tin của chính instance (BACKOFFICE_VERSION, phiên bản Directus tương thích, vendor, danh sách migration Directus và Backoffice đã chạy) và là probe của web (Directus 404); POST /backoffice/sync/diff nhận { url, token, groups? } trả { hash, rows }; POST /backoffice/sync/apply nhận { url, token, hash, selected }. Nguồn chỉ cần GET /backoffice/sync và các endpoint REST đã có (GET /schema/snapshot, /flows, /operations, /roles, /policies, /permissions, /access, /settings, /translations, /presets, /dashboards, /panels, /folders, /extensions, /backoffice/permissions, /backoffice/collections/:collection/indexes). 2. Gọi nguồn bằng getAxios(): chỉ http và https, không theo redirect sang host khác, có timeout và giới hạn kích thước body; token chỉ nằm ở header Authorization gửi tới nguồn; URL và token không vào log (kiểm cấu hình pino-http với body), activity, revision, thông báo lỗi hay response cache; dữ liệu nhận từ nguồn là dữ liệu không tin cậy: kiểm hình dạng và chỉ nhận bảng, cột có trong registry nhóm. 3. Registry tĩnh các nhóm (khóa nhóm, cách đọc nguồn, service ghi đích, khóa so khớp, cột bỏ qua như id tự tăng, date_created, user_created và field bị che, phụ thuộc, thứ tự áp dụng); một kiểu dòng chung: group, key, label, state (same, changed, source_only, target_only), changes [{ path, source, target }], depends, selectable và lý do khi không tick được. 4. hash tính bằng getVersionedHash trên dữ liệu nguồn đã đọc và trạng thái đích của các nhóm được so; apply đọc lại hai bên, tính lại, khác thì từ chối (không lưu gì giữa hai request). 5. Data model: snapshot nguồn qua GET /schema/snapshot, getSnapshotDiff, lọc mảng diff theo dòng được chọn, applyDiff; validateSnapshot không force. 6. Áp dụng dưới useLock().usingLock('backoffice-sync'); thứ tự: schema → folders → roles → policies → access → permissions → backoffice_permissions → settings → translations → presets → flows (flow, operations hai lượt cho resolve/reject, rồi flow.operation) → dashboards → panels → extensions → indexes; phần dòng trong một transaction, ghi qua service với accountability của admin đang gọi để có activity, revision, xóa cache và reload flow; lỗi thì rollback và trả dòng lỗi. Plan đo trên Postgres: applyDiff có transaction riêng, DDL của Postgres nằm được trong transaction, vậy schema và dòng gộp vào một transaction được hay không; index của 030 tạo bằng job không đồng bộ nên chạy sau commit và báo "đang tạo". 7. Phụ thuộc và bảo vệ: tự tick kèm hoặc chặn theo registry; dùng validate-remaining-admin có sẵn; không xóa role, policy mà admin đang gọi dựa vào. 8. Web: route /settings/sync và một mục trong SettingsNavigation, ẩn khi probe 404; URL và token chỉ ở biến của component (không localStorage, không sessionStorage, không store bền); một trang: form kết nối → bảng so sánh theo nhóm thu gọn được (checkbox nhóm có trạng thái indeterminate, lọc theo trạng thái, mở dòng thấy hai cột nguồn và đích) → hộp xác nhận (liệt kê collection, field, dòng bị xóa; flow sẽ bật) → kết quả; overlay en-US/vi-VN; xét dùng lại components/comparison cho chi tiết dòng. 9. Môi trường test: parity profile mới sync (một Postgres riêng và một Backoffice standalone làm đích, nguồn là Backoffice của cặp chính); E2E thêm một instance nguồn cho proxy-api và cors. 10. Rủi ro ghi ở plan: token admin của nguồn đi qua trình duyệt và API đích; SSRF qua URL do admin nhập; nguồn trả dữ liệu độc hại; xóa collection hoặc field làm mất dữ liệu; flow đang bật chạy ngay ở đích; id role và policy Administrator khác nhau giữa các môi trường bootstrap riêng; field settings bị che hoặc trỏ tới file; xóa role làm user mất role, xóa folder đẩy file lên cấp trên (đọc RolesService, FoldersService để ghi đúng vào hộp xác nhận). Kết quả: research.md R1–R?, data-model.md (không bảng mới; registry nhóm, kiểu dòng, khóa so khớp từng nhóm), contracts api/web/tests, quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. api-compat: mọi endpoint ngoài /backoffice/sync giống Directus, D-214.x ghi đủ trong bảng FR-101, không bảng, cột hay migration mới, dòng ghi vào đích giống dòng do service hiện có ghi (Directus trên cùng DB đọc được). security: chỉ admin ở cả ba endpoint; token và URL không vào log, activity, revision, lỗi, cache, localStorage; URL chỉ http/https, chặn IP theo IMPORT_IP_DENY_LIST, không theo redirect sang host khác, có timeout và giới hạn kích thước; dữ liệu từ nguồn được kiểm hình dạng và chỉ ghi bảng, cột trong registry; field bị che không được so hay ghi; không tự khóa admin. data-safety: dòng không tick không đổi; xóa mặc định không tick và có hộp xác nhận liệt kê; so sánh cũ bị từ chối; lỗi giữa chừng không để lại dòng nào; hai admin không áp dụng cùng lúc; phụ thuộc thiếu bị chặn trước khi ghi; lệch phiên bản hoặc migration bị từ chối trước khi đọc dữ liệu.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Chia ba lượt: lượt 1 API chỉ đọc (GET /backoffice/sync, gọi nguồn qua getAxios với các kiểm tra an toàn, registry nhóm, POST /backoffice/sync/diff với bốn trạng thái và hash, kiểm lệch phiên bản, unit test, parity profile sync với các case so sánh, 404 ở Directus, 403, token sai, URL bị chặn, token không vào log); lượt 2 API áp dụng (POST /backoffice/sync/apply: khóa, thứ tự nhóm, transaction và rollback, phụ thuộc, bảo vệ admin, xóa, Data model qua applyDiff, index sau commit, parity các case áp dụng, so sánh cũ, lỗi giữa chừng); lượt 3 web (route /settings/sync, mục menu và probe, form kết nối, bảng so sánh và chọn, hộp xác nhận, kết quả, overlay en-US/vi-VN, E2E ba cấu hình, a11y). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Lượt 1: API chỉ đọc (GET /backoffice/sync, gọi nguồn, registry nhóm, POST /backoffice/sync/diff, kiểm phiên bản, parity profile sync). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 032, D-214)`. Chạy lint, unit API, parity sync trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Lượt 2: API áp dụng (POST /backoffice/sync/apply: khóa, thứ tự, transaction, phụ thuộc, bảo vệ admin, xóa, Data model, index) với parity các case áp dụng và rollback. Chạy lint, unit API, parity sync; commit thẳng main khi CI xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=032-environment-sync khi chạy script .specify. Lượt 3: Web (route /settings/sync, mục menu, probe, form kết nối, bảng so sánh và chọn, hộp xác nhận, kết quả, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; cập nhật CLAUDE.md (Active Technologies, Recent Changes), deploy/README nếu có ghi chú vận hành; đóng spec (Status, D-214.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Ghi chú đưa vào spec và plan 032 (đọc code ngày 2026-11-14, chưa chạy thử):

- Snapshot giữ nguyên `meta` của collection (`apps/api/src/utils/sanitize-schema.ts:22`), nên ba cột `bo_show_*` của 022
  dự kiến đi theo nhóm Data model; plan chạy thử để xác nhận.
- `validateSnapshot` từ chối snapshot khác phiên bản Directus hoặc khác vendor trừ khi `force`
  (`apps/api/src/utils/validate-snapshot.ts:67`–`:89`); 032 không dùng `force`.
- `applyDiff` chạy trong `transaction(database, ...)` riêng (`apps/api/src/utils/apply-diff.ts:57`).
- Gọi HTTP ra ngoài có sẵn `getAxios()` (`apps/api/src/request/index.ts:8`) với kiểm IP; mặc định `IMPORT_IP_DENY_LIST`
  là `0.0.0.0`, `169.254.169.254` (`libs/env/src/constants/defaults.ts:134`), nên địa chỉ mạng nội bộ vẫn gọi được.
- `/server/info` chỉ trả `version` = Directus 11.17.4 cho user đã đăng nhập (`server.service.ts:121`);
  `BACKOFFICE_VERSION` ở `apps/api/src/version.ts:3`; migration Backoffice hiện có 4 file trong
  `apps/api/src/database/backoffice-migrations`.
- Kiểm admin của endpoint `/backoffice/`: `if (!req.accountability.admin) throw new ForbiddenError()`
  (`backoffice-indexes.controller.ts:31`).
- `FLOWS_ENV_ALLOW_LIST` đã chạy (`apps/api/src/flows.ts:81`): flow nên dùng `{{$env.X}}` cho URL và token riêng từng
  môi trường để cùng một flow chạy đúng ở mọi nơi; ghi vào quickstart.
- Web: menu Settings là mảng tĩnh ở `SettingsNavigation.vue:19`–`:34`; `components/comparison` có `ComparisonModal.vue`
  và `use-comparison.ts` của 014 (chưa kiểm dùng lại được cho dòng bất kỳ hay không).
- Hướng đã bàn và không chọn: file gói cấu hình commit vào git cùng CLI `config snapshot`, `config apply` cho CI. Chủ dự
  án chọn UI kéo trực tiếp; nếu sau này cần CI thì registry nhóm và diff của 032 dùng lại được.

### 033: Trang tài liệu (docs) trong app Backoffice

Trạng thái: soạn 2026-11-17 từ yêu cầu của chủ dự án ("làm 1 trang docs cho backoffice giống directus
https://directus.com/docs/api/files#list-files, https://directus.com/docs/configuration/general, chức năng và hình ảnh
của backoffice, trang docs là 1 path của backoffice"). 9 điểm A–I ở bảng dưới chủ dự án chốt 2026-11-17 ("Chốt theo đề
xuất"); prompt viết theo đó. `/speckit.specify` chạy 2026-11-17 (spec.md: US1–US6, FR-001..FR-055 + FR-101,
SC-001..SC-011, D-215 chờ duyệt, Q-50 mở cho bố cục khu tài liệu, checklists/requirements.md đạt, không marker clarify;
thư mục tạo tay, không chạy `create-new-feature.sh`; 5 câu chờ `/speckit.clarify` ghi ở Assumptions của spec; gộp trang
"Environment Sync" trùng ở hai danh sách của prompt nên có 17 trang hướng dẫn: 9 module, 8 tính năng riêng; hai mục
[Inference] chờ plan xác nhận); `/speckit.clarify` chạy 2026-11-17 (5 câu; ba câu theo đề xuất: phần bổ sung API riêng
cho docs, ảnh chụp tay rồi commit, đủ 17 trang hướng dẫn; hai câu khác đề xuất: không trang nào nhắc tên Directus kể cả
trang vận hành nên không có D-215.1 và check-brand quét mọi nội dung docs (FR-047, SC-011); khối code tô màu bằng một
thư viện mới (FR-010a), là dependency mới duy nhất, plan đề xuất thư viện và chủ dự án duyệt); `/speckit.plan` chạy
2026-11-17 (research R1–R15 đọc code, chưa chạy thử: khu tài liệu là module ẩn thứ bảy `docs` nên dùng lại đăng ký
route, tiêu đề sidebar, slot `navigation` và drawer dưới `xl`, guard không sửa; `libs/specs/index.js` đọc bằng
`node:fs` và `dist/` không nằm trong git nên phần API là file JSON sinh ra và commit, mỗi resource một file, từ
`openapi.json` (67 path, 133 operation, 23 tag) cộng file bổ sung OpenAPI trong `apps/web`; mặc định của biến sinh từ
`DEFAULTS` bằng script, mô tả viết tay; đề xuất `highlight.js` 11.12.0 (BSD-3-Clause) sau khi so với prismjs 1.30.0 và
shiki 4.6.0; `check-brand` quét thêm `.md`, `.yaml`, mô tả tĩnh có đúng một từ bị cấm ở một giá trị ví dụ; project
Playwright `docs-shots` chạy tay; một test trong môi trường parity kiểm ví dụ GraphQL với schema của API; lệnh mới ở
`scripts` của `package.json` vì `apps/web/project.json` đang bị session khác sửa; 7 mục [Unverified] có lượt kiểm; 8
sửa câu chữ spec; data-model không bảng, contracts web/tests, quickstart; `CLAUDE.md` thêm một dòng Active
Technologies). Chủ dự án duyệt 2026-11-17 sau plan ("Duyệt như đề xuất"): D-215, Q-50 phương án A
(thân bài `text-base`, chủ dự án chọn riêng; khối code nền tối ở cả hai giao diện; mục menu "Tài liệu", icon
`menu_book`), `highlight.js` 11.12.0, ba điểm Complexity Tracking, 8 sửa câu chữ spec. `/speckit.checklist` chạy
2026-11-17 (content 14, design-system 11, security 10, a11y 10 mục, CHK001–CHK045; 26 phát hiện sửa cùng lượt vào
spec và contracts: lớn nhất là FR-018a phạm vi tối thiểu của mỗi trang hướng dẫn; FR-021 và SC-004 mâu thuẫn với
danh sách loại trừ endpoint không được phục vụ; FR-038 mâu thuẫn với mô tả endpoint tiếng Anh; màu cú pháp không
được dùng thang `brand-*` vì thang này sinh từ màu dự án (từ khóa đổi sang `warning-300`); FR-037 che token, mã QR,
URL và token của trang đồng bộ khi chụp; FR-046 bốn nguồn HTML qua bộ lọc; FR-048a không nới CSP; FR-027 ghi ai gọi
được endpoint riêng; FR-041 bề rộng nhỏ nhất 768 px; FR-043 `prefers-reduced-motion`; cổng handoff-checklist và bảng
tương phản của migration-guide). Chủ dự án duyệt 26 sửa cùng ngày ("Duyệt, chạy tasks"), gồm đổi màu từ
khóa của bố cục Q-50 (CHK018); giấy phép của phần mô tả trong mô tả API tĩnh (CHK010) còn [Unverified], là task đầu
lượt 2. `/speckit.tasks` chạy 2026-11-17 (95 task, ba lượt: lượt 1 khung và Cấu hình T001–T048 (Setup gồm T001 kiểm
ba mục [Unverified] của research, T002 cài và audit `highlight.js`, T003 recipe Q-50 trước khi code giao diện), lượt 2
API reference T049–T065, lượt 3 hướng dẫn và ảnh T066–T095 (17 trang, mỗi trang một task [P] gồm kịch bản chụp và
markdown); 51 task [P]; MVP = Phase 1–3: khu tài liệu mở từ menu người dùng, có khung và trang mở đầu; hai điểm
dừng hỏi chủ dự án: T049 gói mô tả API của Directus ghi giấy phép BUSL-1.1 (đọc `directus/packages/specs/package.json`
khi viết tasks), T070 máy local chưa có trình duyệt Playwright); `/speckit.analyze` chạy 2026-11-17 (0 CRITICAL, 2
HIGH, 9 MEDIUM, 11 LOW; 57/58 FR có task; chủ dự án "Sửa tất cả", sửa cùng ngày: U1 chủ dự án quyết định hiện nguyên
văn phần mô tả lấy từ mô tả API tĩnh nên T049 không còn là điểm dừng; I1 không ghi đè khóa dịch có sẵn ở overlay
(`overlay.test.ts` cấm), dùng khóa mới `docs_*`; C1 ca E2E kiểm CSP; C2 kiểm lọc HTML cho mô tả API, mô tả biến và
kết quả tô màu; C3 SC-002 kiểm bằng đường đi không quá 4 lần bấm; C4 breadcrumb và câu dẫn; C5 T044 là bằng chứng
của SC-007; I2 FR-044 tham chiếu SC-007; I3 trường `access` trong data-model; U2 script tự build gói mô tả, web
không thêm dependency workspace; U3 ảnh trang đồng bộ dùng nguồn của profile `sync`; mười một LOW gồm typecheck ở
cổng đóng lượt và T005a cài trình duyệt ở Phase 1; 96 task). Tài liệu commit `2c332f62`. `/speckit.implement` lượt 1
2026-11-17 (khung và Cấu hình, T001–T047): module ẩn `docs`, mục "Tài liệu" ở menu người dùng, `DocsRoute` và 7
component, renderer markdown trên `Marked` riêng, `highlight.js` 11.12.0, script `sync-docs-config`, 10 trang biến môi
trường, trang mở đầu, recipe Q-50 trong design-system. Local: unit web 503 file 4.666 test xanh (coverage 91,94 %),
browser test 9 test xanh, E2E `docs.spec.ts` 12 ca xanh với Vite dev và API SQLite cục bộ; main bundle 280,5 → 280,7 KB
nén, chunk `DocsRoute` 18,0 KB. Bài học: `SUPPORTED_VARIABLES` chỉ phục vụ cảnh báo biến không hỗ trợ nên thiếu 20 biến
API đọc (`TUS_*`, `RETENTION_*`, `PRESSURE_LIMITER_*`...), script lấy thêm từ `DEFAULTS` (212 mục); axe đòi link trong
đoạn văn luôn gạch chân (`link-in-text-block`); cuộn mượt tới anchor ngay sau khi tải trang bị cắt, phải nhảy tức
thời; `page.goto` tới URL chỉ khác hash không nạp lại trang; email `.test` bị Joi từ chối khi bootstrap; nội dung nạp
bằng `import()` cần `vi.waitFor`, `flushPromises` không đủ. Lượt 1 lên `main` `6f6b067b`. `/speckit.implement` lượt 2
2026-11-17 (API reference, T049–T064): script `sync-docs-api` gộp mô tả tĩnh và phần bổ sung OpenAPI (`x-crud` cho 7
resource còn thiếu và `/backoffice/permissions`, 4 route quan hệ, 26 route `/backoffice/*` có ghi ai gọi được) thành
31 file JSON commit vào repo, 210 operation; `DocsApiResource` và `DocsEndpoint` (card, chip method, bảng tham số,
tab REST/GraphQL, trả lời mẫu); test parity `docs/graphql-examples.test.ts` (suite full). Đối chiếu 133 operation với
controller: 6 operation của mô tả tĩnh sai so với API (`/auth/oauth*` 404, `/relations/{id}` gọi theo collection và
field, `/extensions/{bundle}/{name}` 404), loại có lý do. Local: 170 ví dụ GraphQL hợp lệ với SDL của API SQLite cục
bộ, unit web 4.715 test xanh, browser test 11 và E2E 15 ca xanh; main bundle 280,9 KB nén. Bài học: YAML dạng `{...}`
cắt giá trị có dấu phẩy thành khóa mới (đặt mô tả trong nháy đơn); `/items/{collection}` cũng kết thúc bằng tham số,
chỉ `/{id}` mới là một item; card hai cột cần trang API dùng hết bề rộng cột bài viết; input GraphQL của collection
không có trường tên. Lượt 2 lên `main` `44749941`. `/speckit.implement` lượt 3 2026-11-17 (hướng dẫn và ảnh,
T066–T095): 17 trang hướng dẫn (9 module, 8 tính năng riêng) với 24 ảnh PNG (2,0 MB), dữ liệu mẫu do
`docs-shots/seed.ts` tạo một lần, `content.test.ts` kiểm link, anchor, ảnh; `docs:shots` so mỗi ảnh bằng
`toHaveScreenshot` (`updateSnapshots: 'changed'`) nên chạy lại cho 0 ảnh đổi (SC-010). Bài học: `page.screenshot` cho
ảnh khác từng byte do khử răng cưa; script đổi ngôn ngữ admin phải trả lại giá trị gốc, lượt chạy bị dừng có thể để
lại `vi-VN`; `isVisible({ timeout })` của Playwright không chờ. Lượt 3 lên `main` `23232112` (+ `a5c4222c`, `ec0e8b61`
sửa hai test E2E cũ); CI xanh 44112716532. Feature 033 đóng.
Sửa đổi 2026-11-18 (chủ dự án): thêm bản tiếng Anh, chọn theo ngôn ngữ của app (vi-VN → tiếng Việt, còn lại → tiếng
Anh), dịch toàn bộ (hướng dẫn, menu, biến cấu hình, phần bổ sung API qua `supplement/en.json`), 24 ảnh tiếng Anh chụp
bằng `DOCS_LANG=en`; spec 033 Phase 10 (T096–T103): `00db302a`, CI xanh 44158240153. Cùng ngày trang Cấu hình hiện
từng biến của mỗi nhóm (`DB_*`, `RATE_LIMITER_*`...) với mặc định lấy từ API: `cf23ebf0`, CI xanh 44183639114.
Thư mục: `specs/033-docs-page/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "Feature còn lại".
Dự kiến không sửa constitution: không bảng, không cột, không migration, không endpoint mới. Khác biệt giao diện ghi theo
Nguyên tắc X từ D-215 (D-214.1 là số cuối đã dùng). Bố cục trang docs là câu hỏi design-system kế tiếp, Q-50 (`docs`,
`design-system`, `specs` đang tới Q-49). Một dependency mới: thư viện tô màu cú pháp (clarify 2026-11-17); plan đề xuất,
chủ dự án duyệt.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Cách dùng mục này:** chạy 7 lệnh dưới theo thứ tự, mỗi lệnh một lượt, chép nguyên khối `text`. Sau `/speckit.clarify` trả lời tối đa 5 câu. Sau `/speckit.plan`
chủ dự án duyệt D-215+ và Q-50 rồi mới chạy `/speckit.tasks`. Sau mỗi lệnh, cập nhật dòng "Trạng thái" ở trên như các
feature trước.

**Vì sao cần** (đọc code 2026-11-17): app không có trang tài liệu nào. Router chỉ có các trang công khai và
`private-404` (`apps/web/src/router/index.ts:92`), sáu module tĩnh (`apps/web/src/modules/index.ts`), menu người dùng chỉ
có Profile và Sign out (`apps/web/src/layout/UserMenu.vue:36`). Tài liệu của Backoffice hiện nằm trong `specs/`,
`CLAUDE.md`, `deploy/README` và file này, viết cho người phát triển. Người dùng và người vận hành phải đọc docs của
Directus, vốn mô tả bản Directus mới nhất và không có các tính năng riêng 022–032.

**Docs của Directus** (xem bằng trình duyệt 2026-11-17, ba trang: `/docs/api/files`, `/docs/configuration/general`,
`/docs/guides/files/upload`):

- Khung: thanh trên có tab (Docs, API, Tutorials) và ô tìm kiếm; cột trái là menu theo nhóm; giữa là breadcrumb, tiêu
  đề, câu dẫn; cột phải là "On this page". Cuối trang có link trang trước và trang sau.
- API: menu trái 34 resource. Đầu trang là mô tả và danh sách endpoint (method + path). Mỗi endpoint có tên, mô tả,
  Query Parameters hoặc Request Body (tên, kiểu, mô tả), Responses theo mã (200, 401) với "Show properties". Cột phải
  dính theo cuộn: ví dụ theo tab SDK / REST / GraphQL và Response Example.
- Configuration: 20 trang theo nhóm biến; mỗi trang là các bảng Variable / Description / Default Value, xen ghi chú.
- Guide: văn xuôi theo bước, ảnh chụp Data Studio, ô cảnh báo, tab code.
- Docs online đã có Environment Sync và toán tử `_json` của Directus, tức là không phải bản 11.17.4. Nội dung của
  Backoffice lấy từ repo, không chép từ trang web. [Unverified] Giấy phép của nội dung docs Directus chưa được kiểm.

**Nguồn có sẵn trong repo** (đọc code 2026-11-17):

- OAS tĩnh: `libs/specs/src/openapi.yaml` (title đã là Backoffice, dòng 4) với 23 thư mục `paths` (activity, assets,
  auth, collections, comments, extensions, fields, files, flows, folders, items, operations, permissions, presets,
  relations, revisions, roles, schema, server, settings, users, utils, versions); `swagger-cli bundle` ghi ra
  `dist/openapi.json`. Không có thư mục riêng cho policies, access, dashboards, panels, notifications, translations,
  shares và không có path `/backoffice/*` nào.
- `GET /server/specs/oas` (`apps/api/src/controllers/server.controller.ts:23`) dùng chính `spec` đó
  (`apps/api/src/services/specifications.service.ts:4`, `:56`) cộng collection của user. Sửa `libs/specs` thì trả lời
  của endpoint này đổi theo và lệch Directus.
- Endpoint chỉ của Backoffice: `/backoffice/auth/passkey*`, `/backoffice/users/me/passkeys*`,
  `/backoffice/collections/:collection/indexes`, `/backoffice/extensions/upload`, `/backoffice/permissions`,
  `/backoffice/sync*` (năm file `apps/api/src/controllers/backoffice-*.controller.ts`).
- Biến môi trường: `SUPPORTED_VARIABLES` là danh sách RegExp, không có mô tả hay mặc định
  (`apps/api/src/config/supported-variables.ts:5`, ví dụ `LOGGER_.+`, `DB_.+`); `NOT_APPLICABLE_VARIABLES` rỗng (dòng
  224). Mặc định nằm ở `libs/env/src/constants/defaults.ts`, tên biến của Directus ở
  `libs/env/src/constants/directus-variables.ts`. Trang Configuration vì vậy cần một file dữ liệu viết tay (nhóm, tên,
  mô tả); test đối chiếu tên với `SUPPORTED_VARIABLES` và mặc định với `defaults.ts`.
- Markdown: `md()` (`apps/web/src/utils/markdown.ts:30`) chạy `marked` rồi DOMPurify. `apps/web/package.json` không có
  thư viện tô màu code (highlight.js, shiki, prism); CodeMirror 5 đã có cho `input-code`.
- Ảnh: `page.screenshot` đã dùng ở `apps/web-e2e/src/branding.spec.ts:69`. `apps/web/public` chỉ có `config.json` và
  `favicon.ico`, nên ảnh đi qua asset của Vite. Máy local không có trình duyệt Playwright (ghi ở 032).

**Ràng buộc phát hiện khi đọc code** (đưa vào spec và plan):

- `check-brand` cấm chữ Directus trong chuỗi người dùng thấy (FR-030, FR-082 của 012) nhưng chỉ quét
  `vue|ts|css|html|svg|json` (`apps/web/scripts/check-brand.mjs:32`), không quét `.md`. Nội dung docs viết bằng markdown
  sẽ lọt qua. Trang vận hành (Configuration, chạy cạnh Directus) lại cần nhắc tên Directus. Đây là câu hỏi cho chủ dự án.
- `check-bundle` giới hạn main bundle 350 KB gzip, không tính chunk lazy (`apps/web/scripts/check-bundle.mjs:1`). Route
  docs, OAS và nội dung phải là chunk lazy.
- File của web là file tĩnh công khai dưới `/admin/` (`apps/web/nginx.conf:45`). Route có chặn đăng nhập thì nội dung
  docs vẫn tải được bằng URL của chunk. Docs không được chứa bí mật; "cần đăng nhập" chỉ là ẩn lối vào.
- [Inference] `libs/specs/index.js` đọc `dist/openapi.json` bằng `node:fs` (graphify xếp vào nhóm `node:fs`, chưa mở
  file), nên web không import `@backoffice/specs` trực tiếp được; plan chọn import file JSON hoặc sinh một file gọn lúc
  build.

**Ảnh hưởng tới Directus** (suy từ thiết kế, plan xác nhận): không. Không endpoint, bảng, cột, biến môi trường mới;
`/server/specs/oas` không đổi nếu phần bổ sung OAS nằm ngoài `spec` của `libs/specs`. Directus app không có trang này.

**Điểm đã chốt với chủ dự án 2026-11-17** (cột Chốt là câu trả lời, prompt bên dưới viết theo đó; cột Phương án khác
là hướng không chọn):

| #   | Câu hỏi              | Chốt                                                                                                                          | Phương án khác                                                        |
| --- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| A   | Trang nằm ở đâu      | Route `/admin/docs/...` trong `apps/web` (chunk lazy), dùng `marked` + DOMPurify đã có                                        | Site tĩnh VitePress do nginx phục vụ: thêm dependency, lệch design-system |
| B   | Ai xem được          | User đã đăng nhập; chưa đăng nhập thì qua trang login rồi quay lại. Nội dung không bí mật (file tĩnh tải được)                | Công khai như Directus                                                |
| C   | Nguồn API reference  | OAS tĩnh của `libs/specs` cộng một file bổ sung chỉ dùng cho docs (resource còn thiếu và `/backoffice/*`)                     | Gọi `/server/specs/oas` lúc chạy: có collection của user, khác nhau theo quyền |
| D   | Ngôn ngữ nội dung    | vi-VN ở v1; chuỗi của khung trang theo overlay en-US/vi-VN                                                                    | Hai ngôn ngữ ngay từ đầu (gấp đôi nội dung)                           |
| E   | Ảnh                  | Script Playwright chụp trên fixture (chromium 1280, light), ảnh commit vào repo, chạy lại khi giao diện đổi                   | Chụp tay                                                              |
| F   | Lối vào              | Một mục "Tài liệu" trong menu người dùng                                                                                      | Một module trong sidebar                                              |
| G   | Ví dụ code           | REST (curl) và GraphQL                                                                                                        | Thêm tab SDK như Directus                                             |
| H   | Khi API là Directus  | Trang vẫn mở (nội dung tĩnh, không probe)                                                                                     | Ẩn như các trang chỉ của Backoffice                                   |
| I   | Không làm ở v1       | Tìm kiếm toàn văn, Ask AI, nút gọi thử API, nhiều phiên bản docs, docs cho collection của user, Copy page, "Was this helpful" | –                                                                     |

**Câu hỏi ở `/speckit.clarify`** (trả lời 2026-11-17: câu 1 không nhắc ở trang nào, không có D-215.1; câu 2, 3, 4
theo đề xuất; câu 5 tô màu bằng thư viện mới):

1. Docs có được nhắc tên Directus không? Đề xuất: trang hướng dẫn người dùng không nhắc; trang vận hành (Configuration,
   chạy cạnh Directus, migration) được nhắc, ghi thành D mới; `check-brand` quét thêm `.md` của phần hướng dẫn.
2. Resource không có trong OAS tĩnh (policies, access, dashboards, panels, notifications, translations, shares) và
   `/backoffice/*`: viết file OAS bổ sung chỉ cho docs (đề xuất), hay thêm vào `libs/specs` (làm `/server/specs/oas`
   lệch Directus, cần D)?
3. Ảnh chụp ở đâu: script chạy tay ở máy có trình duyệt Playwright rồi commit (đề xuất; CI chỉ kiểm file ảnh được tham
   chiếu có tồn tại), hay một job CI chụp và xuất artifact?
4. Phạm vi hướng dẫn ở v1: mỗi module một trang và mỗi tính năng riêng 022–032 một trang (đề xuất), hay ít hơn?
5. Khối code: `<pre>` thường không tô màu (đề xuất, không dependency), hay CodeMirror 5 chỉ đọc?

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/033-docs-page và đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Feature 033: trang tài liệu (docs) của Backoffice nằm ngay trong web app tại /admin/docs/..., bố cục theo docs của Directus (tham chiếu https://directus.com/docs/api/files#list-files, https://directus.com/docs/configuration/general, https://directus.com/docs/guides/files/upload): menu trái theo nhóm, nội dung ở giữa có breadcrumb, tiêu đề, câu dẫn, mục lục "Trên trang này" bên phải, mỗi tiêu đề có anchor chia sẻ được bằng URL, link trang trước và trang sau. Bối cảnh: app không có trang tài liệu; tài liệu hiện chỉ có trong specs/, CLAUDE.md, deploy/README, viết cho người phát triển; docs của Directus mô tả bản mới nhất và không có các tính năng riêng của Backoffice (022–032). Đây là tính năng chỉ của Backoffice (như 022, 025, 029, 030, 031, 032): Directus app không có trang này. Phạm vi đã chốt (chủ dự án 2026-11-17): 1. Ba phần nội dung. (a) Hướng dẫn sử dụng: mỗi module một trang (Content, Files, Users, Insights, Activity và Notifications, Settings gồm Data Model, Roles và Policies, Flows, Extensions, Environment Sync) và mỗi tính năng riêng của Backoffice một trang (ẩn hiện tìm kiếm/import/export theo collection, filter theo path json, quyền import/export theo policy, filter so sánh hai field, passkey, index, tải extension lên, đồng bộ môi trường), viết theo bước, kèm ảnh chụp màn hình Backoffice có alt. (b) API reference, mỗi resource một trang: mô tả, danh sách endpoint (method + path), từng endpoint có query parameters hoặc request body (tên, kiểu, mô tả), responses theo mã trạng thái, ví dụ REST (curl) và GraphQL, response mẫu; gồm cả các endpoint /backoffice/*. (c) Configuration: biến môi trường theo nhóm, bảng Tên / Mô tả / Mặc định, chỉ liệt kê biến Backoffice đọc và dùng. 2. Nguồn: API reference lấy từ OAS tĩnh trong repo (libs/specs) cộng một phần bổ sung chỉ dùng cho docs (resource OAS còn thiếu và /backoffice/*); không gọi /server/specs/oas lúc chạy nên mọi người thấy cùng nội dung và /server/specs/oas không đổi; Configuration lấy từ một danh sách viết tay được test đối chiếu với danh sách biến và mặc định của API; hướng dẫn là file markdown trong repo. 3. Quyền xem: user đã đăng nhập; người chưa đăng nhập mở link docs thì qua trang đăng nhập rồi quay lại đúng trang và anchor; nội dung docs không chứa bí mật (file của web là file tĩnh công khai). 4. Lối vào: một mục "Tài liệu" trong menu người dùng; link sâu tới từng trang và từng tiêu đề. 5. Ngôn ngữ: nội dung vi-VN ở v1; chuỗi của khung trang theo ngôn ngữ của user (en-US, vi-VN). 6. Ảnh: chụp bằng script trên dữ liệu fixture, commit vào repo, chạy lại được khi giao diện đổi; mỗi ảnh có alt. 7. Khi API là Directus: trang vẫn mở vì nội dung tĩnh. 8. Giao diện theo design-system (token, dark mode, bàn phím, responsive: dưới xl menu trái thành drawer, mục lục phải ẩn); bố cục docs ba cột, khối endpoint, bảng biến và ô ghi chú chưa có mẫu trong design-system: ghi thành câu hỏi mở theo Nguyên tắc XII (Q-50), không tự chọn. 9. Hiệu năng: trang docs không làm main bundle của app lớn thêm (nội dung tải khi mở trang). Ngoài phạm vi v1: tìm kiếm toàn văn, Ask AI, nút gọi thử API, tab SDK, nhiều phiên bản docs, docs cho collection của user, sửa docs trong app, Copy page, phản hồi "Was this helpful". Nội dung tự viết, không chép văn bản từ directus.com; mô tả endpoint lấy từ OAS đã có trong repo. Khác biệt với Directus ghi từ D-215, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-215 trang /admin/docs và mục menu "Tài liệu" chỉ có ở app Backoffice. Câu hỏi mở ghi ở spec: docs có nhắc tên Directus không (FR-030, FR-082 của 012 cấm chữ Directus trong chuỗi người dùng thấy; trang vận hành cần nhắc). Kiểm thử: unit cho phần sinh nội dung (mọi path của OAS có mục, mọi biến trong trang Configuration khớp danh sách của API, mặc định khớp), kiểm link nội bộ, anchor và ảnh được tham chiếu đều tồn tại, a11y axe, E2E docs.spec.ts ba cấu hình (mở từ menu người dùng, đi qua menu trái, mở link có anchor, người chưa đăng nhập được đưa về đúng trang sau khi đăng nhập). Không có suite parity mới vì API không đổi. Tiêu chí chấp nhận: người dùng mở docs từ menu trong hai lần bấm; mỗi module và mỗi tính năng riêng có một trang hướng dẫn với ít nhất một ảnh; mỗi endpoint của OAS và mỗi endpoint /backoffice/* có mục; mỗi biến môi trường Backoffice dùng có một dòng; không link, anchor hay ảnh nào gãy.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Bỏ qua được: các điểm chủ dự án đã chốt (route trong app, quyền xem, nguồn OAS tĩnh, ngôn ngữ, lối vào, ví dụ REST và GraphQL, danh sách không làm ở v1). Hỏi nếu spec chưa rõ: 1. Docs có nhắc tên Directus không: đề xuất trang hướng dẫn người dùng không nhắc, trang vận hành (Configuration, chạy cạnh Directus, migration) được nhắc và ghi thành D-215.1; check-brand quét thêm markdown của phần hướng dẫn. 2. Resource không có trong OAS tĩnh (policies, access, dashboards, panels, notifications, translations, shares) và /backoffice/*: đề xuất file OAS bổ sung chỉ cho docs, không sửa spec của libs/specs để /server/specs/oas vẫn giống Directus. 3. Ảnh chụp ở đâu: đề xuất script Playwright chạy tay trên máy có trình duyệt (proxy-api, chromium 1280, light, vi-VN), ảnh commit; CI chỉ kiểm ảnh được tham chiếu có tồn tại, không chụp lại. 4. Phạm vi hướng dẫn v1: đề xuất mỗi module một trang và mỗi tính năng riêng 022–032 một trang. 5. Khối code: đề xuất pre thường không tô màu (không dependency mới), có nút chép. Ghi "Clarifications" vào spec; D-215.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-215+ và Q-50)

```text
/speckit.plan Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Phần chung FE như mục 7. Đọc trước: apps/web/src/router/index.ts (route công khai, private-404 dòng 92, createWebHistory('/admin/') dòng 99) và router/guard (chuyển về login rồi quay lại), apps/web/src/modules/index.ts và modules/types.ts (sáu module tĩnh; docs là route riêng hay module), apps/web/src/layout (PrivateView.vue, AppSidebar.vue, PageHeader.vue, UserMenu.vue dòng 36), apps/web/src/utils/markdown.ts (md() dòng 30), apps/web/src/components (BoTabs, BoNotice, BoTable, BoMenu), apps/web/src/lang/overlay, apps/web/scripts/check-brand.mjs (đuôi file quét dòng 32, PATH_EXCEPTIONS) và check-bundle.mjs (350 KB, chunk lazy không tính), apps/web/vite.config (glob import, asset), apps/web/nginx.conf (location /admin/ dòng 45, cache), libs/specs (src/openapi.yaml, src/paths 23 thư mục, package.json build swagger-cli, index.js), apps/api/src/services/specifications.service.ts (dùng spec dòng 4, 56), apps/api/src/controllers/backoffice-*.controller.ts (năm file: route và payload của endpoint riêng), apps/api/src/config/supported-variables.ts (RegExp, dòng 5 và 224), libs/env/src/constants/defaults.ts và directus-variables.ts, apps/web-e2e/playwright.config.ts (projects dòng 30) và src/branding.spec.ts dòng 69 (page.screenshot), apps/web/fixtures, design-system/docs/layout-patterns.md và component-specs.md, design-system/qa/handoff-checklist.md. Quyết định kỹ thuật cần ghi ở plan: 1. Route /docs/:path(.*)* trong apps/web, component và nội dung là chunk lazy; cấu trúc thư mục nội dung (ví dụ apps/web/src/docs/guides/*.md, api/, configuration/) và cách nạp (import.meta.glob với ?raw, tải theo trang); menu trái sinh từ một file mục lục; mục lục phải sinh từ tiêu đề của trang; anchor ổn định (slug không dấu). 2. Markdown qua md() có sẵn; nêu rõ cú pháp mở rộng nào cần (ô ghi chú, tab code, bảng) và làm bằng renderer của marked hay component Vue; khối code tô màu bằng một thư viện mới (clarify câu 5, FR-010a): so sánh hai hoặc ba thư viện theo giấy phép, dung lượng nén, ngôn ngữ cần (shell, GraphQL, JSON), tô lúc build hay lúc chạy, kết quả audit, rồi đề xuất một để chủ dự án duyệt; màu theo token cho sáng và tối, đạt AA; thư viện nằm trong chunk lazy của docs; ngoài thư viện đó không thêm dependency; ảnh trong markdown đi qua asset của Vite. 3. API reference: web không import @backoffice/specs nếu index.js dùng node:fs; chọn import dist/openapi.json hoặc script build sinh một file gọn theo resource (mỗi resource một chunk); file OAS bổ sung chỉ cho docs đặt ở đâu để /server/specs/oas không đổi; component trang resource: danh sách endpoint, tham số, responses thu gọn được, ví dụ curl và GraphQL sinh từ OAS hay viết tay. 4. Configuration: file dữ liệu viết tay (nhóm, tên, mô tả, ghi chú); test đối chiếu tên với SUPPORTED_VARIABLES (RegExp) và mặc định với defaults.ts; nêu cách đưa hai danh sách đó vào test của web mà web không phụ thuộc apps/api lúc chạy. 5. Ảnh: script Playwright riêng (không nằm trong lượt E2E thường), dữ liệu fixture nào, kích thước, theme, ngôn ngữ, che dữ liệu động (ngày giờ, id) để ảnh ổn định; nơi lưu ảnh và giới hạn dung lượng repo. 6. Quyền xem: route private như các module; guard có sẵn giữ đường dẫn và hash sau đăng nhập hay cần sửa. 7. check-brand: quét mọi nội dung docs (markdown, phần bổ sung OAS, dữ liệu Configuration), không ngoại lệ (clarify câu 1, FR-047); kiểm mô tả trong libs/specs không có từ Directus đứng riêng; nêu cách viết ghi chú vận hành mà không gọi tên. 8. Bố cục: đề xuất recipe Q-50 (ba cột trong PrivateView hay layout riêng không sidebar module; drawer dưới xl; mục lục dính; khối endpoint hai cột) để chủ dự án duyệt. 9. a11y: landmark nav cho menu và mục lục, aria-current, bảng có caption, khối code cuộn bằng bàn phím, tab code theo BoTabs. 10. Rủi ro ghi ở plan: nội dung docs cũ đi so với code (test nào bắt được: OAS, biến môi trường, link, ảnh; phần văn xuôi không có test); ảnh nặng làm repo và image web lớn; file tĩnh công khai dù route cần đăng nhập; chữ Directus trong docs; OAS tĩnh thiếu resource. Kết quả: research.md R1–R?, data-model.md (không bảng; cấu trúc mục lục, kiểu trang, kiểu dòng biến), contracts web/tests, quickstart.md (cách thêm một trang, cách chụp lại ảnh).
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. content: mỗi module và mỗi tính năng riêng 022–032 có trang; mỗi endpoint OAS và /backoffice/* có mục; mỗi biến Backoffice dùng có dòng với mặc định đúng; không chép văn bản directus.com; không trang nào nhắc tên Directus (FR-047); mỗi ảnh có alt và nguồn chụp lại được. design-system: mọi màu, cỡ chữ, bóng từ token; dark mode; dưới xl; Q-50 được duyệt trước khi code; không chọn ngầm phần design-system chưa có. security: nội dung không chứa token, mật khẩu, URL nội bộ, dữ liệu thật trong ảnh; markdown chỉ qua md() (DOMPurify); không endpoint mới; /server/specs/oas không đổi. a11y: bàn phím qua menu, mục lục, tab code; axe sạch; tiêu đề đúng cấp.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Chia ba lượt: lượt 1 khung và Configuration (route /docs lazy, mục "Tài liệu" ở menu người dùng, layout theo recipe Q-50, nạp markdown, menu trái, mục lục, anchor, trước/sau, overlay en-US/vi-VN, trang Configuration với file dữ liệu và test đối chiếu biến, check-brand, check-bundle, unit, a11y, E2E mở trang ba cấu hình); lượt 2 API reference (nguồn OAS cho web, file bổ sung cho resource thiếu và /backoffice/*, component trang resource, ví dụ curl và GraphQL, test mọi path có mục); lượt 3 hướng dẫn và ảnh (script chụp Playwright, trang cho từng module và từng tính năng riêng, test link, anchor, ảnh, E2E đủ ca, CLAUDE.md, đóng spec). Mỗi lượt kết thúc bằng lint, unit web và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Lượt 1: khung trang docs và Configuration (route lazy, mục menu, layout Q-50, markdown, menu trái, mục lục, anchor, overlay, file dữ liệu biến môi trường và test đối chiếu). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 033, D-215)`. Chạy lint (gồm check-brand), unit web, check-bundle trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Lượt 2: API reference (nguồn OAS cho web, file bổ sung, trang resource, ví dụ curl và GraphQL, test mọi path của OAS và mọi endpoint /backoffice/* có mục). Chạy lint, unit web, check-bundle; kiểm GET /server/specs/oas không đổi (parity server); commit thẳng main khi CI xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=033-docs-page khi chạy script .specify. Lượt 3: hướng dẫn và ảnh (script chụp, trang từng module và từng tính năng riêng 022–032, test link, anchor, ảnh; E2E docs.spec.ts ba cấu hình, a11y); cập nhật CLAUDE.md (Active Technologies, Recent Changes) và design-system/docs (recipe Q-50); đóng spec (Status, D-215.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Ghi chú đưa vào spec và plan 033 (đọc code và xem docs Directus ngày 2026-11-17, chưa chạy thử):

- Ảnh phải chụp trên máy có trình duyệt Playwright; máy local hiện không có. Lượt 3 cần cài trình duyệt ở máy hoặc một
  job CI chụp và xuất artifact.
- Văn xuôi của hướng dẫn không có test nào bắt được khi code đổi. Mỗi feature sau 033 thêm một việc: cập nhật trang
  docs của nó (ghi vào mục 2 của file này khi 033 xong).
- Nội dung hướng dẫn lấy từ `specs/<feature>/spec.md` (User Stories) và `quickstart.md` của từng feature, viết lại cho
  người dùng; không chép chi tiết kỹ thuật nội bộ.
- Hướng đã cân nhắc và không chọn: site VitePress riêng (thêm dependency và một bản build thứ hai trong image web);
  API phục vụ docs (thêm endpoint, lệch Directus); sinh docs từ `/server/specs/oas` lúc chạy (mỗi user thấy khác nhau,
  không có `/backoffice/*`).

---

### 034: Mật khẩu tạm do admin đặt, bắt đổi mật khẩu khi đăng nhập

Trạng thái: `/speckit.specify` chạy 2026-12-01 (4 user story, FR-001..FR-034, SC-001..SC-008, D-217..D-217.3 chờ duyệt,
checklist requirements đạt, không marker NEEDS CLARIFICATION); `/speckit.clarify` chạy 2026-12-01 (5 câu, chủ dự án
chọn cả năm đề xuất: ô Password + toggle, passkey cũng bị đưa sang trang đổi, không hỏi mật khẩu hiện tại, cờ theo quyền
`directus_users`, cờ giữ nguyên khi đổi mật khẩu bằng đường khác; thứ tự với cài TFA chưa hỏi, giữ mặc định);
`/speckit.plan` chạy 2026-12-01 (research R1–R10, data-model, contracts api/web/tests, quickstart; D-217.1 bỏ: app đọc
cờ qua `GET /backoffice/users/me/password`, cũng là probe; `POST` cùng đường dẫn gọi lại `UsersService.updateOne` với
accountability của người gọi nâng `admin: true`); chủ dự án duyệt 2026-12-01 ("Duyệt như đề xuất"): D-217, D-217.2,
D-217.3 và ba điểm của plan (`POST` 403 khi cờ tắt, toggle ngay sau Password nhờ web sắp lại, đổi mật khẩu trước cài
TFA); `/speckit.checklist` chạy 2026-12-01 (security 25 mục, api-compat 21 mục, 18 phát hiện đã sửa: "cờ bật" là giá
trị thật sau khi ép kiểu vì Knex trả 1/0 trên MySQL, SQLite, MSSQL, Oracle; user chưa có mật khẩu; static token và
access token JSON không bị thu hồi; không đọc được trạng thái thì cho qua; dòng field không có ghi chú; mục "Giới hạn
đã chấp nhận" trong Assumptions; bốn điểm phát sinh chủ dự án xác nhận 2026-12-01: toggle không ghi chú, token không
bị thu hồi, không đọc được trạng thái thì cho qua, hook nhận dữ liệu cập nhật); `/speckit.tasks` chạy 2026-12-01 (38
task, hai lượt: lượt 1 API T001–T018, lượt 2 web T019–T038); `/speckit.analyze` chạy 2026-12-01 (1 CRITICAL, 2 HIGH, 6 MEDIUM, 10 LOW; chủ
dự án chọn sửa tất cả: Constitution Check XII viết lại sau khi đọc design-system, ca kiểm quyền sửa cờ, file parity luôn
trong bộ rút gọn, SC-007 đo trên ba vendor của CI); `/speckit.implement` lượt 1 (API) chạy 2026-12-01: migration,
controller hai route, parity `auth/temporary-password` 15 ca xanh trên Postgres local, unit API xanh (commit 0d1b2262);
lượt 2 (web) chạy 2026-12-01: store, guard, `/change-password`, toggle sau Password (bản sao field `system` vì `BoForm`
tự sắp theo `sort`), E2E ba cấu hình xanh ở local, hướng dẫn vi/en, recipe Q-51 (commit a7deb0a8); CI 46636904766 xanh (25 job; c2f3c330 sửa test snapshot `bootstrap`). Soạn 2026-12-01 từ câu hỏi của chủ dự án ("admin set temporary password cho user, khi user đăng
nhập thì vào trang đổi mật khẩu"); chủ dự án chốt 2026-12-01: chỉ chặn ở app như Directus làm với `enforce_tfa`, API
không chặn (làm trước, chặn ở API để sau nếu cần); các câu còn lại ở bảng cuối mục là đề xuất, chưa duyệt; code đọc ngày
2026-12-01 ở phần "Ghi chú" (bảng cuối mục đã cập nhật theo clarify). Thư mục: `specs/034-temporary-password/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn
lại"; lượt 1 (chạm luồng đổi mật khẩu và xóa session của `UsersService`) chạy `/speckit.implement` ở effort xhigh. Không
sửa constitution: cột `bo_password_change_required` trên `directus_users` và dòng `directus_fields` của nó đi qua
migration riêng (Nguyên tắc II từ 3.2.0, như `bo_show_*` của 022), khác biệt API ghi theo Nguyên tắc X từ D-217 (D-216 đã
dùng 2026-11-18). Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 không có "bắt đổi mật khẩu". Gần nhất là `enforce_tfa` của policy, và Directus chỉ chặn ở app: API
  Directus không có middleware đọc `enforce_tfa`, chỉ ghi vào token và trả ở `/policies/me/globals`; app chuyển trang sang
  `/tfa-setup` ở router guard (Backoffice port ở `apps/web/src/router/guard.ts`).
- Directus thấy thêm cột `bo_password_change_required` trên `directus_users` và dòng `directus_fields` của nó, nên trang
  user của Directus app cũng hiện toggle; bật ở đó vẫn có hiệu lực ở Backoffice.
- Directus app không đọc cờ: user đăng nhập ở domain Directus bằng mật khẩu tạm vẫn vào bình thường và cờ vẫn còn tới lần
  đăng nhập Backoffice kế tiếp (giới hạn, ghi D-217.x loại `doc`).
- Endpoint đổi mật khẩu của chính mình chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 034, D-217)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web `stores/user.ts` (đọc trạng thái trong hydrate), `modules/users/routes/UserItemRoute.vue` (toggle ngay sau
Password), `router/guard.ts` (nhánh mới trước nhánh `/tfa-setup`),
`router/index.ts` (route `/change-password`). Code mới: migration `20261201A`, controller `/backoffice/users/me/password`
(file mới cạnh `backoffice-passkeys.controller.ts`), `routes/ChangePasswordRoute.vue` (không composable probe riêng, không sửa quyền read tối thiểu: plan R3). Không chạm (chỉ
chặn ở app, chốt 2026-12-01): auth drivers, `AuthenticationService`, token, refresh/logout, middleware, permissions
engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/034-temporary-password và đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Feature 034: admin đặt mật khẩu tạm cho user, user phải đổi mật khẩu ở lần đăng nhập Backoffice kế tiếp. Bối cảnh: Directus 11.17.4 không có tính năng này; gần nhất là enforce_tfa của policy, Directus chỉ chặn ở app (router guard đưa sang /tfa-setup), API không chặn; đây là tính năng chỉ của Backoffice (như 022, 029). Mục tiêu: 1. Admin mở trang user (/users/:id), gõ mật khẩu mới vào ô Password có sẵn và bật toggle "Bắt đổi mật khẩu khi đăng nhập" (field mới của directus_users, hiện ngay cạnh ô Password), bấm Save; mật khẩu theo password policy của Settings (auth_password_policy) như mọi lần đặt mật khẩu; mọi session đang mở của user bị kết thúc như khi admin đổi mật khẩu hiện nay. Không gửi email (D-33): admin tự trao mật khẩu tạm cho user. 2. User đăng nhập vào app Backoffice (mật khẩu, sau bước OTP nếu có TFA; cả passkey của 029 nếu chốt ở clarify) → app chuyển thẳng sang trang /change-password, không vào được trang nào khác của app, chỉ đổi mật khẩu hoặc đăng xuất; trang này dùng bố cục trang login như /tfa-setup. 3. Trang đổi mật khẩu: mật khẩu mới + nhập lại; phải theo password policy, phải khác mật khẩu hiện tại; lỗi policy hiện dưới ô như form khác. Đổi xong: cờ tắt, session đang dùng giữ nguyên, các session khác của user bị kết thúc, activity ghi như một lần cập nhật user, app mở trang redirect hoặc last_page. 4. User thường không cần quyền update directus_users để đổi mật khẩu ở trang này (quyền tối thiểu app access không có update directus_users). 5. Chỉ user provider = default; cờ bật trên user LDAP/SSO thì không có tác dụng (app không chuyển trang, endpoint từ chối). 6. Khi API là Directus (cấu hình proxy-directus của E2E) app không chuyển trang (Directus không có endpoint đổi). Dữ liệu: cột boolean bo_password_change_required trên directus_users (mặc định false) và dòng directus_fields của nó qua migration riêng của Backoffice (Nguyên tắc II: bo_* trên directus_*, chỉ up, chạy trên 7 vendor, chạy lại được). Khác biệt với Directus ghi từ D-217, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-217 endpoint đổi mật khẩu của chính mình dưới /backoffice/, Directus 404; D-217.1 user thường đọc được cột mới ở GET /users/me nếu plan chọn thêm nó vào quyền read tối thiểu; D-217.2 (doc) Directus app không đọc cờ. Parity: Directus 404 trên endpoint mới, PATCH /users/:pk với cờ và mật khẩu giống nhau ở hai app cùng DB, dump bảng ở profile bootstrap có cột mới. E2E: users-temporary-password.spec.ts ở ba cấu hình (proxy-api: admin bật cờ, user đăng nhập bị đưa sang trang đổi, không mở được /content, đổi xong vào app; proxy-directus: không chuyển trang; cors). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ. Ngoài phạm vi: mật khẩu tạm hết hạn theo thời gian, gửi mật khẩu qua email, lịch sử mật khẩu (không dùng lại N mật khẩu cũ), bắt đổi mật khẩu định kỳ, chặn trên Directus app, chặn ở API Backoffice (chủ dự án chốt 2026-12-01: chỉ chặn ở app như Directus làm với enforce_tfa; user gọi thẳng API bằng mật khẩu tạm vẫn được tới khi đổi, ghi rõ trong spec là giới hạn đã chấp nhận).
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Bỏ qua được: chặn ở đâu đã chốt 2026-12-01 (chỉ app như enforce_tfa của DR, API không chặn). Hỏi nếu spec chưa rõ: đăng nhập bằng passkey khi cờ bật có bị đưa sang trang đổi không (đề xuất có, cờ áp dụng mọi phiên của user local); trang đổi có hỏi mật khẩu hiện tại không (đề xuất không: user vừa đăng nhập, phiên passkey không biết mật khẩu tạm); admin đặt bằng toggle trên form user hay nút + hộp thoại riêng có sinh mật khẩu ngẫu nhiên (đề xuất toggle, không endpoint admin); admin đặt mật khẩu thường sau đó (toggle tắt) thì cờ thế nào (đề xuất theo đúng giá trị toggle khi Save); cờ và enforce_tfa cùng bật thì trang nào trước (đề xuất đổi mật khẩu trước rồi /tfa-setup); user tự bật cờ cho mình được không (đề xuất không: quyền tối thiểu không có update directus_users, admin thì được). Ghi "Clarifications" vào spec; D-217.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-217+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/users.service.ts (checkPasswordPolicy, updateMany: đổi password thì xóa session của user trừ this.accountability?.session), apps/api/src/controllers/users.controller.ts (PATCH /users/me chạy service với accountability của user nên cần quyền update; /users/:pk/tfa/disable dùng accountability null), apps/api/src/controllers/backoffice-passkeys.controller.ts (mẫu controller /backoffice/users/me/*), apps/api/src/database/backoffice-migrations/20261026A-add-collection-ui-toggles.ts (mẫu cột bo_* boolean + dòng directus_fields cast-boolean, translations en/vi, chạy lại được), libs/system-data/src/fields/users.yaml (field password, chỗ đặt toggle), libs/system-data/src/app-access-permissions/app-access-permissions.yaml (read directus_users chỉ một danh sách field, không có update), web: apps/web/src/router/guard.ts (nhánh /tfa-setup), apps/web/src/routes/TfaSetupRoute.vue (bố cục), apps/web/src/stores/user.ts (hydrate đọc /users/me fields * và role.id), apps/web/src/composables/use-passkey-support.ts (probe một lần, 404 = tắt), apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en. Quyết định kỹ thuật cần ghi ở plan: 1. Migration 20261201A: cột directus_users.bo_password_change_required boolean default false + dòng directus_fields (special cast-boolean, interface boolean, width half, sort ngay sau password, translations en-US/vi-VN, note); hasColumn + try/catch cho race như 20261026A. 2. Cách app đọc cờ của user thường: thêm cột vào danh sách read directus_users của quyền tối thiểu (một dòng yaml, D-217.1 http ở GET /users/me) hay GET /backoffice/users/me/password trả { change_required } (không lệch Directus, thêm một request khi tải app); chọn cái ít code hơn và ghi lý do. 3. POST /backoffice/users/me/password body { password }: cần user đăng nhập (không share), provider default (khác → 400), kiểm password policy, kiểm khác mật khẩu hiện tại (argon2 verify với hash đang lưu), ghi password và cờ false trong một lần update có activity, giữ session hiện tại và xóa session khác (không gọi service với accountability null vì sẽ xóa luôn session đang dùng), trả 204. 4. Web: probe như use-passkey-support (404 → không chuyển trang), nhánh guard trước nhánh /tfa-setup (cờ bật + provider default + probe ok → /change-password?redirect=...), route /change-password, ChangePasswordRoute.vue (hai ô BoInput type password, lỗi policy, nút đăng xuất), xong thì hydrate lại user store rồi mở redirect hoặc last_page; chuỗi en-US/vi-VN ở overlay. 5. API không chặn (chốt 2026-12-01): không claim ở token, không middleware, không sửa AuthenticationService; mọi request của user có cờ bật vẫn chạy như thường. 6. Parity: tests/parity/src/auth/temporary-password.test.ts (Directus 404 trên endpoint mới, PATCH /users/:pk với password + cờ giống nhau ở hai app, GET /users/me theo D-217.1, user có cờ bật vẫn gọi được /items ở cả hai app), D-217 trong bảng FR-101, dump profile bootstrap. 7. E2E apps/web-e2e/src/users-temporary-password.spec.ts ở ba cấu hình. 8. Docs 033: mục mới trong guides/users.md (vi và en), ảnh chụp bằng docs:shots nếu cần. Kết quả: research.md, data-model.md (cột và dòng directus_fields), contracts (OpenAPI của endpoint /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. security: password policy ở cả hai đường đặt mật khẩu, mật khẩu mới khác mật khẩu hiện tại, admin đặt mật khẩu kết thúc mọi session của user, đổi xong giữ session hiện tại và xóa session khác, user thường không tự bật hay tắt cờ qua /users, user LDAP/SSO không bị kẹt ở trang đổi, endpoint không chạy cho share hay user chưa đăng nhập, mật khẩu không ra log hay activity. api-compat: mọi endpoint ngoài /backoffice/ giống Directus trừ D-217.x, D-217.x ghi đủ trong bảng FR-101, migration chạy lại được trên 7 vendor, dòng directus_fields hiện đúng ở cả hai app.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Chia hai lượt: lượt 1 API (migration 20261201A + test chạy lại, cách đọc cờ theo plan, POST /backoffice/users/me/password + unit test, parity temporary-password.test.ts, dump bootstrap, bảng D-217); lượt 2 web (probe, guard, route và ChangePasswordRoute.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Lượt 1: API (migration, cách đọc cờ, endpoint /backoffice/users/me/password, parity, bảng D-217; API không chặn request của user có cờ bật). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 034, D-217)`. Chạy lint, unit API, parity auth và temporary-password trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=034-temporary-password khi chạy script .specify. Lượt 2: Web (probe, nhánh guard trước /tfa-setup, route /change-password, ChangePasswordRoute.vue, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en); cập nhật spec 012/015 ghi chú "(034: ...)" ở luồng login và trang user; đóng spec (Status, D-217.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-01):

| Câu hỏi                             | Chốt                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Làm không, tên                      | Spec 034 `temporary-password`, chỉ Backoffice, cột `bo_password_change_required`, không sửa constitution |
| Chặn ở đâu                          | Chỉ app như `enforce_tfa` của Directus, API không chặn; chặn ở API để sau nếu cần                        |
| Admin đặt thế nào (clarify câu 1)   | Ô Password có sẵn + toggle trên form user, một lần Save; không endpoint admin, không hộp thoại, không sinh mật khẩu ngẫu nhiên; cờ theo giá trị toggle lúc Save |
| Passkey khi cờ bật (clarify câu 2)  | Vẫn đưa sang trang đổi; cờ áp dụng mọi phiên của user local                                              |
| Mật khẩu hiện tại (clarify câu 3)   | Không hỏi; máy chủ vẫn kiểm mật khẩu mới khác mật khẩu hiện tại                                          |
| Quyền sửa cờ (clarify câu 4)        | Theo quyền `directus_users` như mọi field, không luật riêng, không sửa code port                         |
| Đổi bằng đường khác (clarify câu 5) | Cờ giữ nguyên; chỉ trang đổi của 034 và người sửa được user tắt cờ                                       |
| Hết hạn mật khẩu tạm                | Ngoài phạm vi                                                                                            |
| User LDAP/SSO                       | Không áp dụng: app không chuyển trang khi provider khác default, endpoint từ chối                        |
| Cờ và `enforce_tfa` cùng bật (duyệt sau plan) | Đổi mật khẩu trước, sau đó `/tfa-setup`                                                        |
| Domain Directus (D-217.2)           | Chấp nhận giới hạn: Directus app không đọc cờ (D-217.2 `doc`)                                            |
| API là Directus                     | Probe endpoint; 404 thì không chuyển trang                                                               |
| Cách app đọc cờ (plan R3)           | `GET /backoffice/users/me/password` trả cờ và là probe; không thêm cột vào quyền read tối thiểu, D-217.1 bỏ |
| `POST` khi cờ tắt (plan R4)          | 403: đường đổi của 034 chỉ dùng được khi đang bị bắt đổi                                               |
| Vị trí toggle (plan R2)             | Ngay sau Password ở Backoffice (web sắp lại); cuối form ở Directus app                                   |

Ghi chú đưa vào spec và plan 034 (đọc code ngày 2026-12-01, chưa chạy thử):

- Directus: `enforce_tfa` chỉ có ở token khi login (`directus/api/src/services/authentication.ts:237`–`:247`), ở
  `/policies/me/globals` (`fetch-accountability-policy-globals.ts:17`–`:23`) và claim của openid/oauth2
  (`openid.ts:585`, `oauth2.ts:489`); không middleware nào chặn request theo nó.
- Backoffice web: nhánh `/tfa-setup` ở `apps/web/src/router/guard.ts:83`–`:100` là mẫu cho nhánh mới; bố cục ở
  `apps/web/src/routes/TfaSetupRoute.vue`.
- Token: `authentication.service.ts:283`–`:307` thêm `enforce_tfa` lúc login; `refresh()` dựng lại payload ở `:471` mà
  không thêm. 034 không dùng tới (chỉ chặn ở app); nếu sau này chặn thêm ở API theo claim thì cờ sẽ mất sau lần
  refresh đầu nếu không sửa `refresh()`.
- `PATCH /users/me` (`users.controller.ts:175`) chạy `UsersService` với accountability của user nên cần quyền update
  `directus_users`; quyền tối thiểu app access (`app-access-permissions.yaml:108`) chỉ có read `directus_users` với danh
  sách field cố định, không có update. Vì vậy user thường không tự đổi mật khẩu qua `/users/me` được nếu policy không cấp:
  cần endpoint riêng.
- Danh sách read đó không có cột mới, nên `GET /users/me?fields=*` của user thường sẽ không trả cờ; store web đọc
  `['*', 'role.id']` (`apps/web/src/stores/user.ts:70`). Đây là lý do có quyết định 2 ở plan.
- `UsersService.updateMany`: đổi password chạy `checkPasswordPolicy` (`users.service.ts:95`, theo `auth_password_policy`,
  gọi ở `:254`) và xóa mọi session của user trừ `this.accountability?.session` (`:302`). Admin đặt mật khẩu qua
  `PATCH /users/:pk` đã kết thúc session của user sẵn. Endpoint đổi mật khẩu của mình nếu gọi service với
  `accountability: null` (như `/users/:pk/tfa/disable`, `users.controller.ts:447`) sẽ xóa luôn session đang dùng, user bị
  đăng xuất ngay sau khi đổi.
- Mẫu migration: `20261026A-add-collection-ui-toggles.ts` (cột boolean + dòng `directus_fields` `cast-boolean`,
  `interface: boolean`, translations en/vi, chạy lại được). Field password ở `libs/system-data/src/fields/users.yaml:23`
  (width half).
- Probe: `apps/web/src/composables/use-passkey-support.ts` (một lần mỗi API URL, lỗi hay 404 = tắt).
- Docs 033: `apps/web/src/docs/content/guides/users.md` và bản `en/` (mỗi feature sau 033 cập nhật trang docs của nó).
- [Inference] Cùng DB nên `/fields` và `/users` của admin giống nhau ở hai app; khác biệt chỉ ở `GET /users/me` của user
  thường nếu chọn thêm cột vào quyền read tối thiểu. Kiểm ở plan bằng parity trước khi ghi D-217.1.

### 035: Password policy chi tiết theo hệ thống và theo access policy

Trạng thái: `/speckit.specify` chạy 2026-12-02 (6 user story, FR-001..FR-054 (FR-055, FR-056 thêm khi clarify), SC-001..SC-013, D-218..D-218.4 chờ
duyệt, checklist requirements đạt; hai marker NEEDS CLARIFICATION chủ dự án trả lời ngay: CLI `users passwd` giữ như
Directus, admin đặt mật khẩu cho user khác có kiểm trùng lịch sử); `/speckit.clarify` chạy 2026-12-02 (5 câu, chủ dự
án chọn cả năm đề xuất: lịch sử ghi cho mọi user local và giữ 10 tính cả mật khẩu hiện tại, access policy có giới hạn IP
vẫn được gộp, hạn của user chưa có lịch sử tính từ lần ghi nhận đầu, Environment Sync kéo password policy và hai chỗ
gán (FR-055, FR-056 mới), phiên passkey cũng bị đưa sang trang đổi khi hết hạn; chưa hỏi, giữ mặc định và duyệt cùng
plan: định nghĩa ký tự đặc biệt và chữ hoa/thường, gán hoặc rút ngắn Expiry Days làm mật khẩu quá hạn ngay);
`/speckit.plan` chạy 2026-12-02 (research R1–R12, data-model, contracts api/web/tests, quickstart; luật hiệu lực tính
bằng Knex theo user đích vì `fetchPolicies` luôn lọc IP, không cache; ba lời gọi mới trong `UsersService`, lỗi là mảng
`FAILED_VALIDATION` với `type` `password_*`; lịch sử là bản sao chuỗi hash, 10 lần `argon2.verify` đo 272 ms trên máy
dev; route mới `GET /backoffice/users/:pk/password-rules`; đồng bộ 032 thêm loại dòng `password_policy` của nhóm
`access`; checklist vẽ trong interface `input-hash`; ba lượt thay cho hai; Constitution Check XII ghi "chưa đủ, có
điều kiện": chưa đọc hết `component-specs.md` và `layout-patterns.md`). Chủ dự án duyệt 2026-12-02 ("Duyệt như đề xuất"): D-218..D-218.4 và
15 điểm của `plan.md` (gồm recipe Q-52 và bảng chuỗi); giới hạn 4, 5 và icon mục menu xác nhận khi checklist;
`/speckit.checklist` chạy 2026-12-02 (security 41 mục, api-compat 26 mục, 23 phát hiện đã sửa; chủ dự án chốt cùng
ngày ba điểm đổi thiết kế: cột hash của lịch sử được đánh dấu che bằng field hệ thống `special: conceal`, regex đang
lưu mà không dựng được thì bỏ qua riêng luật đó, thêm luật Min Age Days (FR-057 đến FR-059: chỉ khi user tự đổi và
không đang bị bắt đổi); thêm D-218.5 cho hai bảng `backoffice_*`, FR-060, giới hạn 9 đến 11, research R13);
`/speckit.tasks` chạy 2026-12-02 (81 task, ba lượt: lượt 1 API lõi T001–T041, lượt 2 đồng bộ 032 và docs API T042–T051,
lượt 3 web T052–T081; 37 task [P]; 14 điểm [Inference] đều có task kiểm; bốn điểm dừng để hỏi chủ dự án: T002 dấu che,
T040 suite có sẵn đỏ, T052 recipe mâu thuẫn, T063 ô chọn); `/speckit.analyze` chạy 2026-12-02 (39 phát hiện: 1
CRITICAL, 6 HIGH, 22 MEDIUM, 10 LOW; chủ dự án chọn sửa tất cả: đọc nốt design-system nên Constitution Check XII đạt;
kiểm mật khẩu chỉ đọc và lịch sử ghi sau khi lưu; Min Age Days tính từ dòng khớp hash hiện tại, bất kể ai đặt; thêm
ca parity cho `PATCH /users` hàng loạt, import, flow; `sync_duplicate_name` duyệt; câu chữ cũ; research R14). `/speckit.implement` xong 2026-12-02 (ba lượt trên
`main`, fc534901, 1d60160a, b0a21800, sửa sau CI tới d5603c1a; CI 46771386223 xanh; spec Implemented). Soạn 2026-12-02 từ yêu cầu của chủ dự án (mở rộng "Auth Password Policy" của Settings
thành policy chi tiết theo mockup: Name, Min Length, Require Uppercase/Lowercase/Number/Special, Expiry Days, Password
History Count, Regex; áp cho cả hệ thống hoặc theo access policy như `enforce_tfa`); chủ dự án trả lời 7 câu và thêm giới
hạn lịch sử 10 cùng ngày (bảng cuối mục); các điểm ghi "đề xuất" chưa duyệt. Thư mục: `specs/035-password-policies/`.
Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (chạm `UsersService` và luồng đặt mật
khẩu) chạy `/speckit.implement` ở effort xhigh. Khác biệt API ghi theo Nguyên tắc X từ D-218; recipe design-system mới
từ Q-52. Không dependency mới, không biến môi trường mới (đề xuất). [Inference] Không sửa constitution: bảng
`backoffice_*`, cột `bo_*` và dòng `directus_fields` của chúng đi qua migration riêng (Nguyên tắc II từ 3.2.0); kiểm lại
ở Constitution Check của plan.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 chỉ có một regex `directus_settings.auth_password_policy`. Regex này giữ nguyên và Backoffice vẫn kiểm
  (chốt 2026-12-02: kiểm cả hai).
- Directus app trên DB chung không đọc password policy mới: đặt mật khẩu ở domain Directus chỉ qua regex cũ, không ghi
  lịch sử, không tính hết hạn. Backoffice phát hiện lần đổi đó bằng so hash khi user mở app Backoffice (chốt
  2026-12-02); độ mạnh và trùng lịch sử của lần đổi đó không kiểm được (D-218.x loại `doc`).
- Directus thấy thêm cột `bo_*` trên `directus_settings`, `directus_policies` và dòng `directus_fields` của chúng, nên
  form Settings và form policy của Directus app cũng hiện ô chọn; giá trị đặt ở đó vẫn có hiệu lực ở Backoffice.
- Route mới chỉ có dưới `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus sẽ bị sửa** (đề xuất; mỗi chỗ ghi comment `Backoffice (spec 035, D-218)` theo Nguyên tắc IX):
`apps/api/src/services/users.service.ts` (`checkPasswordPolicy` và bốn chỗ gọi), `apps/api/src/services/policies.service.ts`
và `settings` (xóa policy thì gỡ gán), web `modules/settings/routes/policies`, `modules/settings/routes/project`,
`modules/users/routes/UserItemRoute.vue`, `routes/ChangePasswordRoute.vue`, `router/guard.ts`. Sửa code của 034:
`backoffice-users-password.controller.ts` (`GET` trả thêm luật và trạng thái hết hạn, `POST` cũng chạy khi hết hạn).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/035-password-policies và đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Feature 035: password policy chi tiết cho Backoffice. Bối cảnh: Directus 11.17.4 chỉ có một regex directus_settings.auth_password_policy (None/Weak/Strong/Custom), kiểm ở UsersService.checkPasswordPolicy; đây là tính năng chỉ của Backoffice (như 022, 029, 034). Mục tiêu: 1. Admin tạo, sửa, xóa nhiều password policy có tên trong Settings. Mỗi policy gồm: Name (bắt buộc, duy nhất), Min Length, Require Uppercase, Require Lowercase, Require Number, Require Special, Expiry Days, Password History Count (0 đến 10), Regex (tùy chọn). Số để trống hoặc 0 = tắt luật đó. 2. Gán: Settings chọn một policy mặc định cho toàn hệ thống; mỗi access policy (directus_policies) chọn được một password policy, ô chọn đặt cạnh Enforce TFA. Chỉ áp cho user local (provider = default). 3. Luật hiệu lực của một user: nếu có access policy (gán trực tiếp hoặc qua role) có password policy thì gộp các policy đó theo từng luật, lấy giá trị chặt nhất (min length lớn nhất, require = OR, expiry ngắn nhất, history lớn nhất, mọi regex đều phải khớp); policy mặc định chỉ dùng khi không access policy nào của user có password policy. 4. Kiểm ở mọi chỗ Backoffice đặt mật khẩu: tạo user, sửa user (một hay nhiều), reset mật khẩu, nhận lời mời, POST /backoffice/users/me/password của 034; luật tính theo user được đặt mật khẩu, không theo người gọi. Regex auth_password_policy của Directus giữ nguyên và vẫn được kiểm; password policy là lớp kiểm thêm. API trả một lỗi cho mỗi luật vi phạm; app hiện bằng en-US và vi-VN. 5. Lịch sử: mật khẩu mới không được trùng N mật khẩu gần nhất của user (N = Password History Count, tối đa 10; form và API từ chối giá trị lớn hơn 10). Mỗi user lưu tối đa 10 bản ghi lịch sử, bản cũ nhất bị xóa khi ghi bản thứ 11; chỉ lưu hash, không ai đọc được qua API; xóa user thì xóa lịch sử. 6. Hết hạn: quá Expiry Days kể từ lần đổi gần nhất thì app Backoffice đưa user sang trang /change-password của 034 cho tới khi đổi; API không chặn (như D-217.2, giới hạn đã chấp nhận). 7. Mật khẩu đang có: không kiểm lại, không bắt đổi khi policy được gán hoặc siết; luật áp từ lần đặt mật khẩu kế tiếp. 8. Mật khẩu đổi không qua API Backoffice (Directus app trên DB chung, CLI): khi user mở app Backoffice, nếu hash hiện tại khác bản ghi lịch sử mới nhất thì ghi nhận và tính lại hạn từ lúc đó; độ mạnh và trùng lịch sử của lần đổi đó không kiểm được. 9. Xóa một password policy đang được gán: xóa và gỡ gán ở Settings và mọi access policy; hộp thoại xóa nói rõ nơi đang dùng. 10. Web: trang quản lý password policy trong Settings (danh sách + form theo mockup của chủ dự án); ô chọn policy mặc định ở Settings > Project cạnh Auth Password Policy; ô chọn trên form access policy; dưới ô mật khẩu ở trang user và ở /change-password có checklist các luật đang áp cho user đó, tick từng luật khi gõ (luật độ mạnh kiểm ở trình duyệt, lịch sử do API kiểm khi gửi); checklist cần recipe mới trong design-system (Nguyên tắc XII: không tự chọn, ghi câu hỏi mở từ Q-52). Khi API là Directus thì ẩn trang quản lý, các ô chọn và checklist. Dữ liệu: bảng và cột mới là của Backoffice (backoffice_*, bo_* kèm dòng directus_fields) qua migration riêng (Nguyên tắc II: chỉ up, chạy trên 7 vendor, chạy lại được); route mới dưới /backoffice/ (Directus 404). Khác biệt với Directus ghi từ D-218, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): route /backoffice/ mới; lỗi đặt mật khẩu ở /users khi vi phạm password policy (Directus 200/204); Directus app không đọc policy (doc). Parity: Directus 404 trên route mới, đặt mật khẩu qua /users giống nhau ở hai app khi không có password policy nào, dump bảng ở profile bootstrap có bảng và cột mới. E2E ở ba cấu hình. Trang hướng dẫn của docs (033) có mục mới ở hai ngôn ngữ. [NEEDS CLARIFICATION] CLI `users passwd` giữ như Directus (ghi thẳng hash, bỏ qua mọi policy) hay kiểm policy. [NEEDS CLARIFICATION] Admin đặt mật khẩu cho user khác có kiểm trùng lịch sử của user đó không. Ngoài phạm vi: khóa tài khoản sau N lần sai (đã có auth_login_attempts), idle timeout, user LDAP/SSO, chặn ở API khi hết hạn, chặn trên Directus app, gửi email báo sắp hết hạn.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Bỏ qua được (chốt 2026-12-02): cách gộp, chặn hết hạn chỉ ở app, kiểm cả regex DR, không kiểm lại mật khẩu đang có, xóa thì gỡ gán, phát hiện đổi bên ngoài bằng hash, checklist tick khi gõ, lịch sử tối đa 10, CLI users passwd giữ như DR, admin đặt mật khẩu cho user khác có kiểm trùng lịch sử. Hỏi (sáu mặc định "chờ clarify" ở Assumptions của spec): 1. 10 bản ghi lịch sử có tính mật khẩu hiện tại không, và có ghi lịch sử cho mọi user local dù Count của policy nhỏ hơn hoặc không có policy không (đề xuất: tính cả hiện tại, luôn ghi và giữ 10 để tăng Count có hiệu lực ngay). 2. Access policy có giới hạn IP (ip_access) có được tính khi gộp luật không (đề xuất có: luật mật khẩu không phụ thuộc IP của request). 3. User chưa có bản ghi lịch sử nào thì hạn tính từ đâu (đề xuất: từ lần đầu app Backoffice ghi nhận hash, không hết hạn ngay). 4. Environment Sync của 032 có kéo password policy và phần gán không (đề xuất có, thuộc nhóm access và settings; lịch sử không bao giờ đi theo). 5. Phiên passkey của 029 có bị đưa sang trang đổi khi hết hạn không (đề xuất có, như cờ của 034). Nếu còn lượt: Require Special là ký tự nào (đề xuất mọi ký tự không phải chữ, số, khoảng trắng); chữ hoa/thường có tính chữ có dấu không (đề xuất có, theo Unicode); gán hoặc rút ngắn Expiry Days làm mật khẩu đang dùng quá hạn ngay có chấp nhận không (giới hạn 6 ở Assumptions). Ghi "Clarifications" vào spec; D-218.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-218+ và recipe Q-52)

```text
/speckit.plan Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/users.service.ts (checkPasswordPolicy và bốn chỗ gọi: createOne, createMany, updateMany, resetPassword), apps/api/src/controllers/backoffice-users-password.controller.ts (GET/POST của 034), apps/api/src/permissions/lib/fetch-policies.ts và permissions/modules/fetch-accountability-policy-globals (cách enforce_tfa gộp theo policy của user), apps/api/src/services/policies.service.ts, apps/api/src/cli/commands/users/passwd.ts, apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts (mẫu bảng backoffice_* ẩn, không FK, xóa theo user) và 20261201A-add-password-change-required.ts (mẫu cột bo_* + dòng directus_fields), apps/api/src/services/backoffice-sync.service.ts (nhóm access và settings của 032), libs/system-data/src/fields/settings.yaml (auth_password_policy) và policies.yaml (enforce_tfa), web: apps/web/src/modules/settings/routes/{policies,project,presets}, apps/web/src/routes/ChangePasswordRoute.vue, apps/web/src/router/guard.ts, apps/web/src/stores/user.ts, apps/web/src/modules/users/routes/UserItemRoute.vue, design-system/docs/component-specs.md (recipe Q-49, Q-51). Quyết định kỹ thuật cần ghi ở plan: 1. Migration (tên theo ngày làm, ví dụ 20261202A): bảng backoffice_password_policies (id uuid v4, name unique, min_length, require_uppercase, require_lowercase, require_number, require_special, expiry_days, history_count, regex, date_created) và backoffice_password_history (id, user, password hash, date_created; index theo user), cột bo_password_policy trên directus_settings và directus_policies kèm dòng directus_fields; hai bảng là system collection ẩn của Backoffice, 403 trên /items, thêm vào danh sách bo_* của tests/parity bootstrap/cli.test.ts. 2. Hàm tính luật hiệu lực của một user (policy trực tiếp + qua cây role, gộp chặt nhất, rơi về mặc định), có cache hay không và xóa cache khi nào. 3. checkPasswordPolicy nhận user đích: kiểm regex DR như cũ rồi kiểm luật Backoffice; định dạng lỗi theo từng luật (FailedValidationError như DR hay mã riêng) và cách web dịch. 4. Lịch sử: ghi ở đâu trong luồng đặt mật khẩu để cùng transaction; kiểm trùng bằng argon2 verify với tối đa 10 hash (đo thời gian, ghi vào research); cắt còn 10 bản ghi; regex của policy do admin viết: kiểm hợp lệ khi lưu, cùng mức rủi ro ReDoS với regex DR. 5. Hết hạn: GET /backoffice/users/me/password trả thêm luật hiệu lực và trạng thái hết hạn, cũng là nơi so hash để phát hiện đổi bên ngoài; POST của 034 hiện 403 khi cờ tắt, phải chạy được khi hết hạn; guard web dùng chung nhánh /change-password. 6. Route admin /backoffice/password-policies (CRUD qua ItemsService như BackofficePermissionsService của 025 hay controller riêng); xóa thì gỡ gán trong cùng transaction. 7. Web: trang Settings mới (danh sách + form, probe 404 thì ẩn như use-environment-sync), ô chọn ở Project và ở form policy, component checklist dùng chung cho UserItemRoute và ChangePasswordRoute, recipe Q-52. 8. 032 (clarify câu 4): thêm password policy vào TABLE_KINDS/readState/diff/apply của apps/api/src/sync (nhóm access hay nhóm riêng, khóa ghép dòng theo id hay theo name, policy được gán là phụ thuộc), lịch sử không bao giờ vào state. 9. Parity tests/parity/src/auth/password-policies.test.ts, bảng D-218 theo FR-101, dump profile bootstrap, normalizer bỏ backoffice_*. 10. E2E apps/web-e2e/src/settings-password-policies.spec.ts và users-password-policy.spec.ts ở ba cấu hình. 11. Docs 033: trang hướng dẫn mới hoặc mục mới trong guides/users.md (vi và en), supplement API cho route /backoffice/ mới. Kết quả: research.md, data-model.md, contracts (api, web, tests), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. security: luật tính theo user được đặt mật khẩu ở mọi đường (create, update một và nhiều, reset, invite, POST /backoffice/users/me/password); hash lịch sử không đọc được qua /items, GraphQL, export, sync hay log; lịch sử xóa theo user; user thường không tự gán hay gỡ password policy; user không đọc được luật của user khác; regex sai không làm hỏng mọi lần đặt mật khẩu; user LDAP/SSO không bị kẹt ở trang đổi; hết hạn không khóa admin cuối cùng khỏi app; API không chặn khi hết hạn được ghi là giới hạn. api-compat: không có password policy nào thì mọi endpoint giống Directus; D-218.x ghi đủ trong bảng FR-101; migration chạy lại được trên 7 vendor; dòng directus_fields hiện đúng ở cả hai app; Directus chạy bình thường trên DB có bảng và cột mới.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Chia ba lượt theo research R12: lượt 1 API lõi (migration 20261202A + test chạy lại, đăng ký hai collection hệ thống và field hệ thống có dấu che cho cột hash của lịch sử (task đầu: kiểm cách gắn theo research R13, không gắn được thì dừng và báo), auth/password-policy/{rules,check,history}.ts kể cả Min Age Days và regex hỏng + unit test với bảng ca dùng chung, ba lời gọi trong UsersService và ghi/xóa lịch sử, service + controller /backoffice/password-policies, GET /backoffice/users/:pk/password-rules, GET/POST /backoffice/users/me/password mở rộng, parity auth/password-policies.test.ts, danh sách cứng của bootstrap/deploy/normalizer, accepted-differences D-218..D-218.4); lượt 2 đồng bộ 032 (loại dòng password_policy, phụ thuộc từ access policy và Settings, booleans, unit sync/*, parity profile sync, chuỗi sync_kind_password_policy) + API supplement của docs; lượt 3 web (đọc các mục design-system còn thiếu trước, composable, trang Settings, hai ô chọn, checklist + recipe Q-52 sau khi design owner duyệt, lỗi theo luật, hết hạn, strings en-US/vi-VN, unit + browser, E2E ba cấu hình, a11y, docs vi và en). Mỗi điểm [Inference] ở bảng cuối research.md có một task kiểm. Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Lượt 1: API lõi (migration, luật hiệu lực, kiểm khi đặt mật khẩu, lịch sử, hết hạn ở GET/POST /backoffice/users/me/password, route /backoffice/password-policies và /backoffice/users/:pk/password-rules, parity, bảng D-218; API không chặn request của user hết hạn). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 035, D-218)`. Chạy lint, unit API, parity auth và password-policies trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Lượt 2: đồng bộ 032 (loại dòng password_policy của nhóm access trong apps/api/src/sync, phụ thuộc từ access policy và Settings, ép kiểu boolean, lịch sử không bao giờ vào state) với unit sync/* và parity profile sync; API supplement của docs (backoffice.yaml, en.json, sync-docs-api.mjs). Comment theo Nguyên tắc IX. Commit thẳng main khi CI của commit trước xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE=035-password-policies khi chạy script .specify. Lượt 3: Web (đọc trước các mục Input, Select, Table, Modal, Card của component-specs.md và §8, §12 của layout-patterns.md; trang Settings password policy, ô chọn ở Project và form policy, checklist ở trang user và /change-password, guard hết hạn, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs vi và en; cập nhật spec 015/016/034 ghi chú "(035: ...)"; đóng spec (Status, D-218.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-02):

| Câu hỏi                        | Chốt                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Phạm vi gán                    | Policy có tên; một mặc định ở Settings, một trên mỗi access policy như `enforce_tfa`; chỉ user local    |
| Gộp nhiều policy               | Chặt nhất theo từng luật giữa các access policy của user; mặc định chỉ dùng khi không cái nào gán       |
| Hết hạn chặn ở đâu             | Chỉ app Backoffice, qua `/change-password` của 034; API không chặn                                      |
| Regex `auth_password_policy`   | Giữ nguyên, kiểm cả hai                                                                                 |
| Mật khẩu đang có               | Chỉ kiểm ở lần đặt kế tiếp; không bắt đổi khi gán hay siết policy                                       |
| Xóa policy đang được gán       | Xóa và gỡ gán                                                                                           |
| Đổi không qua API Backoffice   | Phát hiện bằng so hash khi user mở app; ghi lịch sử và tính lại hạn từ lúc đó                           |
| Hiển thị luật ở ô mật khẩu     | Checklist tick khi gõ                                                                                   |
| Giới hạn lịch sử               | Password History Count tối đa 10; mỗi user lưu không quá 10 bản ghi                                     |
| CLI `users passwd`             | Giữ như Directus, không kiểm policy; lần đổi được phát hiện bằng so hash                                |
| Admin đặt cho user khác        | Có kiểm trùng lịch sử của user đó                                                                       |
| Ghi lịch sử (clarify câu 1)    | Mọi user local, giữ 10 bản ghi gần nhất, tính cả mật khẩu hiện tại                                      |
| Policy có giới hạn IP (câu 2)  | Vẫn được gộp; luật không phụ thuộc IP của request                                                       |
| Mốc tính hạn (câu 3)           | Từ lần đầu Backoffice ghi nhận mật khẩu hiện tại; không ai hết hạn ngay                                 |
| Environment Sync 032 (câu 4)   | Kéo password policy và hai chỗ gán; policy được gán là phụ thuộc; lịch sử không bao giờ đi theo         |
| Phiên passkey khi hết hạn (câu 5) | Vẫn bị đưa sang trang đổi, như cờ của 034                                                            |
| Hash lịch sử (checklist)       | Đánh dấu che như `directus_users.password`; extension của admin và bảng được Directus quản lý là giới hạn |
| Regex đang lưu bị hỏng (checklist) | Bỏ qua riêng luật đó, ghi log                                                                       |
| Đổi liên tiếp để quay lại mật khẩu cũ (checklist) | Thêm Min Age Days: chỉ khi user tự đổi và không đang bị bắt đổi                      |

Ghi chú đưa vào spec và plan 035 (đọc code ngày 2026-12-02, chưa chạy thử):

- `checkPasswordPolicy` (`apps/api/src/services/users.service.ts:95`) chỉ nhận danh sách mật khẩu, không biết user đích;
  gọi ở `:175`, `:207`, `:255`, `:549`. Luật theo user thì hàm phải nhận thêm user (hoặc role/policies của payload khi
  tạo mới).
- CLI `apps/api/src/cli/commands/users/passwd.ts` ghi hash thẳng bằng knex, không gọi `checkPasswordPolicy`.
- `enforce_tfa`: field ở `libs/system-data/src/fields/policies.yaml:56`; API gộp ở
  `permissions/modules/fetch-accountability-policy-globals`; web đọc ở `apps/web/src/router/guard.ts:99`.
- `auth_password_policy`: `libs/system-data/src/fields/settings.yaml:113` (select-dropdown, `allowOther`).
- Migration riêng hiện có: `20261026A`, `20261028A`, `20261101A`, `20261103A`, `20261201A`.
- `POST /backoffice/users/me/password` của 034 trả 403 khi cờ tắt (`backoffice-users-password.controller.ts:63`); hết
  hạn cần đường đổi này nên điều kiện phải mở rộng.
- [Inference] Kiểm trùng lịch sử là một lần argon2 verify cho mỗi hash cũ, tối đa 10 lần mỗi lần đặt mật khẩu; chưa đo.
- 032: `readState` (`apps/api/src/sync/state.ts:40`–`:49`, `:91`–`:104`) đọc dòng Settings và dòng access policy với
  mọi cột có trong schema, nên hai cột gán tự đi theo sync; password policy là bảng mới nên phải thêm vào
  `TABLE_KINDS`/diff/apply (clarify câu 4). [Inference] chưa đọc `columnsOf`, phần diff và apply; kiểm ở plan.
- Field `bo_*` mới trên `directus_*` phải thêm vào danh sách của `tests/parity` `bootstrap/cli.test.ts` (bài học 034).

### 036: Quản lý phiên đăng nhập (xem và thu hồi phiên)

Trạng thái: `/speckit.specify` chạy 2026-12-05 (5 user story, FR-001..FR-034, SC-001..SC-009, D-220..D-220.2 chờ duyệt,
checklist requirements đạt, không marker NEEDS CLARIFICATION; chưa commit); `/speckit.clarify` chạy 2026-12-05 (5 câu:
chủ dự án chọn hiện cả thời điểm đăng nhập lẫn lần dùng cuối bằng hai cột `bo_*` mới, khác đề xuất; không ghi activity
khi thu hồi, khác đề xuất, D-220.2 bỏ; ba câu còn lại theo đề xuất: phiên đang dùng không thu hồi ở card, token không
gắn phiên xóa mọi phiên, chỉ admin và thấy IP; spec thêm FR-035..FR-038, SC-010, SC-011; hai mặc định chưa hỏi: cách
hiện thiết bị, không gọi logout của provider); `/speckit.plan` chạy 2026-12-05 (research R1..R11, data-model, contracts
api/web/tests, quickstart; cột `bo_date_created`, `bo_last_used`, migration `20261205A`; mã phiên là sha256 của token;
mã phiên lạ trả 403 như passkey; recipe nháp Q-54; bảy điểm ở cuối plan.md; chưa commit); chủ dự án duyệt 2026-12-05
("Duyệt, chạy tasks"): D-220, D-220.1, recipe Q-54 và bảy điểm của plan; `/speckit.tasks` chạy 2026-12-05 (52 task, hai
lượt: lượt 1 API T001–T027, lượt 2 web T028–T052); `/speckit.analyze` chạy 2026-12-05 (11 phát hiện: 2 HIGH về chuỗi
dòng phiên khi gia hạn liên tiếp, thu hồi xóa cả chuỗi và mã của dòng cũ trả 403, "mọi phiên khác" giữ cả chuỗi của
phiên đang dùng; 4 MEDIUM: ca cache dùng chung, policy cho user test E2E, danh sách dài, chạy `benchmark-auth` một lần
sau lượt 1; 5 LOW; chủ dự án "Sửa cả 11 mục", đã sửa; commit 70790b9d). `/speckit.implement` xong 2026-12-05 (hai lượt trên `main`, 6cd775fc API, f53cc419 web, sửa sau CI a7bf2dd1: docs API của sáu route, DOMPurify 3.5.1, nạp image của kind trên ubuntu-26.04; CI 47409647046 và 47423677862 xanh, mỗi run chạy lại một job flake; `benchmark-auth` 47423579531 không tệ hơn Directus quá 10%; spec Implemented). Soạn 2026-12-04 từ danh sách đề xuất feature của
Claude; chủ dự án chọn làm 2026-12-05 ("Chạy specify"); bảng cuối mục ghi câu nào đã chốt, câu nào còn là đề xuất. Code
đọc ngày 2026-12-04 ở phần "Ghi chú", chưa chạy thử. Thư mục: `specs/036-user-sessions/`. Làm trên: `main`, không tạo
branch. Model: mục 8, cột "feature còn lại"; lượt 1 (chạm bảng `directus_sessions` dùng chung với Directus) chạy
`/speckit.implement` ở effort xhigh. Không sửa constitution: hai cột `bo_*` mới trên `directus_sessions` (thời điểm đăng
nhập, lần dùng cuối; clarify câu 1) đi qua migration riêng `20261205A` với dòng `directus_fields` của từng cột (Nguyên
tắc II từ 3.2.0, như `bo_passkey` của 029). Khác biệt API ghi theo Nguyên tắc X từ D-220 (D-219, D-219.1 đã dùng
2026-12-02). Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 không có danh sách phiên: không route nào đọc `directus_sessions` cho người dùng, `/items/directus_*`
  bị chặn, Directus app không có màn nào. Đây là tính năng chỉ của Backoffice (như 029, 034).
- Bảng `directus_sessions` dùng chung: phiên bị thu hồi ở Backoffice cũng hết hiệu lực ở Directus (cookie session và
  refresh token của dòng đó), và phiên đăng nhập ở domain Directus cũng hiện trong danh sách của Backoffice.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.
- Directus thấy thêm hai cột `bo_*` trên `directus_sessions` và hai dòng `directus_fields` (ẩn, chỉ đọc, như
  `bo_passkey`). Directus ghi dòng phiên không có hai cột đó, nên phiên tạo ở Directus và phiên Directus gia hạn kiểu
  cookie có giá trị rỗng (app hiện "Không rõ").

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 036, D-220)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): web `modules/users/routes/UserItemRoute.vue` (thêm card sau card Passkeys). Code mới:
controller `backoffice-sessions.controller.ts` (cạnh `backoffice-passkeys.controller.ts`), web
`modules/users/components/UserSessions.vue` và `composables/use-sessions.ts`, migration riêng cho hai cột. Vì clarify
câu 1 chọn hai cột thời điểm, API phải sửa ba chỗ ghi dòng session của `authentication.service.ts` (login `:339`,
refresh kiểu stateless `:483`, `updateStatefulSession` `:545`). Không chạm: auth drivers, `verify-session-jwt.ts`,
token, logout, middleware, permissions engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/036-user-sessions và đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Feature 036: quản lý phiên đăng nhập. Bối cảnh: Directus 11.17.4 lưu mỗi lần đăng nhập thành một dòng directus_sessions (token, user, expires, ip, user_agent, origin, share, next_token; Backoffice thêm bo_passkey ở 029) nhưng không có route hay màn nào cho người dùng xem hoặc thu hồi phiên; cách duy nhất là đổi mật khẩu (xóa mọi phiên khác) hoặc đăng xuất từng thiết bị. Đây là tính năng chỉ của Backoffice (như 029, 034, 035). Mục tiêu: 1. User mở trang của mình (/users/:id) thấy card "Sessions" sau card Passkeys: mỗi phiên còn hạn một dòng với thiết bị (từ user_agent), IP, origin, hạn hết, nhãn "Thiết bị này" cho phiên đang dùng và nhãn "Passkey" cho phiên bo_passkey. 2. User thu hồi một phiên khác (hộp thoại xác nhận) và có nút "Đăng xuất mọi phiên khác"; phiên đang dùng không thu hồi ở đây (dùng Sign Out). 3. Admin mở trang của user khác thấy cùng card, thu hồi từng phiên hoặc mọi phiên của user đó. Người không phải admin không xem hay thu hồi được phiên của người khác, kể cả khi có quyền update directus_users. 4. Thiết bị bị thu hồi: request kế tiếp nhận 401 như khi phiên hết hạn, app đưa về trang login như hiện nay (012: chỉ nhận ra khi refresh thất bại). 5. Áp dụng cho mọi provider (default, LDAP, SSO): phiên nào cũng là một dòng directus_sessions. Phiên của share (share khác null) không thuộc danh sách. 6. Token của phiên không bao giờ có trong câu trả lời, log hay activity; mỗi phiên có một mã không bí mật để gọi thu hồi. 7. Trong thời gian SESSION_REFRESH_GRACE_PERIOD một phiên có hai dòng (dòng cũ có next_token): danh sách chỉ hiện một, thu hồi thì cả hai dòng mất. 8. Khi API là Directus (cấu hình proxy-directus của E2E) card không hiện. Giới hạn ghi rõ trong spec: access token kiểu JSON đã cấp vẫn dùng được tới khi hết ACCESS_TOKEN_TTL (như đăng xuất và đổi mật khẩu của Directus); static token không phải phiên và không bị ảnh hưởng. Dữ liệu: đọc và xóa dòng directus_sessions có sẵn; có thêm cột hay không là quyết định của plan. API: route dưới /backoffice/ (GET, DELETE một phiên, DELETE mọi phiên khác cho chính mình; GET, DELETE một phiên, DELETE mọi phiên cho admin với user khác), câu trả lời không vào response cache dùng chung. Khác biệt với Directus ghi từ D-220, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-220 các route /backoffice/users/me/sessions và /backoffice/users/:pk/sessions, Directus 404. Parity: Directus 404 trên route mới; phiên thu hồi ở Backoffice thì Directus cùng DB trả 401 cho cookie và refresh token của phiên đó; phiên tạo ở Directus hiện trong danh sách của Backoffice. E2E: users-sessions.spec.ts ở ba cấu hình (proxy-api: hai browser context cùng đăng nhập, context một thấy hai dòng, thu hồi dòng kia, context hai bị đưa về login ở lần điều hướng kế; proxy-directus: card ẩn). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ, API supplement của docs có các route mới. Ngoài phạm vi: thời điểm đăng nhập và lần dùng cuối của phiên (bảng không lưu), vị trí địa lý theo IP, thông báo khi có đăng nhập mới, giới hạn số phiên cùng lúc, thu hồi access token JSON trước hạn, thu hồi static token, thu hồi phiên của share, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Hỏi nếu spec chưa rõ: có cần thời điểm đăng nhập và lần dùng cuối không (đề xuất không ở 036: bảng không lưu, cần cột bo_* mới và sửa ba chỗ ghi dòng session của code port); thu hồi phiên có ghi activity không (đề xuất có: một dòng action logout trên directus_users, item = chủ phiên, user = người thu hồi, như logout của DR); người gọi bằng access token JSON hay static token (không có phiên hiện tại) thì "đăng xuất mọi phiên khác" làm gì (đề xuất: xóa mọi phiên của user, không dòng nào mang nhãn thiết bị này); phiên đang dùng có thu hồi được ở card không (đề xuất không, 400: dùng Sign Out để cookie cũng được xóa); thiết bị hiện thế nào (đề xuất: tên trình duyệt và hệ điều hành rút từ user_agent bằng một hàm nhỏ không dependency, chuỗi đầy đủ ở title); admin có thấy IP của user khác không (đề xuất có: admin đã đọc được IP ở directus_activity); thu hồi phiên của user LDAP/SSO có gọi logout của provider không (đề xuất không: chỉ xóa dòng, như đổi mật khẩu của DR). Ghi "Clarifications" vào spec; D-220.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-220+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/authentication.service.ts (login ghi dòng session ở :339, refresh kiểu stateless đổi token tại chỗ ở :483, updateStatefulSession từ :545 tạo dòng mới và đặt next_token + hạn ngắn cho dòng cũ, logout ở :605 ghi activity rồi xóa dòng), apps/api/src/utils/verify-session-jwt.ts (chỉ token có claim session mới kiểm dòng), apps/api/src/services/users.service.ts (clearUserSessions ở :110, excludeSession = this.accountability?.session), apps/api/src/controllers/backoffice-passkeys.controller.ts (mẫu route /backoffice/users/me/* và /backoffice/users/:pk/* chỉ admin, noCache ở :64 đặt res.locals.cache = false), apps/api/src/middleware/passkey-session-cache-guard.ts (response cache khóa theo user, không theo phiên), libs/system-data/src/fields/sessions.yaml, web: apps/web/src/modules/users/components/UserPasskeys.vue và composables/use-passkeys.ts, use-passkey-support.ts (probe một lần, 404 = tắt), apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en, apps/web/src/docs/api/supplement. Đã chốt ở clarify 2026-12-05: hiện thời điểm đăng nhập và lần dùng cuối bằng hai cột bo_* mới; thu hồi không ghi activity; phiên đang dùng không thu hồi ở card; người gọi không gắn phiên thì "mọi phiên khác" xóa hết; chỉ admin_access xem và thu hồi phiên của user khác, thấy IP. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng 20261205A thêm hai cột timestamp cho phép rỗng trên directus_sessions (thời điểm đăng nhập, lần dùng cuối: bo_date_created, bo_last_used) và dòng directus_fields của từng cột (ẩn, chỉ đọc, như bo_passkey ở 20261101A); hasColumn + try/catch cho race; thêm hai field vào danh sách bo_* của tests/parity bootstrap/cli.test.ts (bài học 034). Sửa ba chỗ ghi dòng session: login đặt cả hai cột; refresh kiểu stateless cập nhật lần dùng cuối; updateStatefulSession chép thời điểm đăng nhập sang dòng mới và đặt lần dùng cuối (đọc thêm hai cột trong câu select của refresh như session_bo_passkey). Dòng share không cần giá trị. Phiên do DR tạo hay DR gia hạn kiểu cookie có giá trị rỗng: kiểm bằng parity. 1b. Mã của phiên: token là khóa chính và là bí mật. Phương án A: mã = sha256 của token tính lúc đọc, thu hồi bằng cách đọc các dòng của user rồi so mã; mã đổi sau mỗi lần refresh nên mã cũ trả 403 và web tải lại danh sách. Phương án B: thêm một cột bo_* mã cố định trong cùng migration, giữ qua refresh. Chọn cái ít code hơn và ghi lý do. 2. Dòng thuộc danh sách: user = chủ phiên, share null, expires >= now, next_token null; thu hồi xóa dòng đó và mọi dòng có next_token = token của nó (dòng cũ còn sống tới hết grace period). Kiểm bằng test có hai lần refresh liền nhau. 3. Phiên hiện tại: accountability.session (đọc chỗ đặt giá trị này trước khi dùng); người gọi không có session thì không dòng nào là current. 4. Route: GET /backoffice/users/me/sessions (cũng là probe của web), DELETE /backoffice/users/me/sessions/:id (phiên hiện tại → 400, mã lạ hay của user khác → 403 như passkey, cùng một câu trả lời để không lộ), DELETE /backoffice/users/me/sessions (mọi phiên khác), GET và hai DELETE tương ứng dưới /backoffice/users/:pk/sessions chỉ admin (không admin → 403). Cần user đăng nhập, không share, không public. Mọi câu trả lời đặt res.locals.cache = false. 5. Câu trả lời: id, ip, user_agent, origin, expires, thời điểm đăng nhập, lần dùng cuối, passkey, current; không token, không next_token. 6. Không ghi activity khi thu hồi (clarify câu 2): xóa dòng trực tiếp như clearUserSessions, không gọi AuthenticationService.logout. 7. Web: use-sessions.ts (probe + list + revoke), UserSessions.vue trên recipe của card Passkeys (BoTable, hộp thoại xác nhận, nút đăng xuất mọi phiên khác, trạng thái loading/empty/lỗi, bàn phím), ẩn khi probe 404; đọc design-system trước, nếu thiếu recipe thì ghi câu hỏi mở Q-54 chứ không tự chọn. 8. Parity tests/parity/src/auth/sessions.test.ts (Directus 404 theo D-220; thu hồi ở Backoffice thì cookie và refresh token đó nhận 401 ở cả hai app; phiên của Directus hiện trong danh sách với hai thời điểm rỗng; phiên của Backoffice có thời điểm đăng nhập giữ nguyên và lần dùng cuối đổi sau refresh ở cả hai kiểu; DR login và refresh chạy khi hai cột có mặt; không dòng activity mới sau thu hồi; phiên share không hiện; mã của user khác 403; token không có trong body), dump profile bootstrap có hai cột, đếm dòng trong DB của host khi chờ ghi (bài học 009). 9. E2E apps/web-e2e/src/users-sessions.spec.ts ở ba cấu hình, allowed-paths thêm route mới. 10. Docs 033: mục mới trong guides/users.md (vi và en), route mới trong API supplement kèm en.json, ảnh bằng docs:shots nếu cần. Kết quả: research.md, data-model.md, contracts (OpenAPI của route /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. security: token và next_token không ra body, log, activity; mã phiên không suy ngược ra token; user thường không đọc hay thu hồi được phiên của người khác (kể cả đoán mã), 403 giống nhau cho mã lạ và mã của người khác; route không chạy cho share, public; phiên share không lộ; thu hồi xong thì dòng cũ trong grace period cũng mất; câu trả lời không vào response cache dùng chung; admin thu hồi phiên của chính mình ở trang user của mình theo luật "me". api-compat: mọi endpoint ngoài /backoffice/ giống Directus, D-220.x ghi đủ trong bảng FR-101, Directus cùng DB vẫn login/refresh/logout như cũ sau khi Backoffice xóa dòng và khi hai cột bo_* có mặt, migration chạy lại được trên 7 vendor, hai dòng directus_fields hiện đúng ở cả hai app, thu hồi không ghi activity.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Chia hai lượt: lượt 1 API (migration hai cột + test chạy lại, ba chỗ ghi dòng session + unit test, controller sáu route + unit test, mã phiên theo plan, parity auth/sessions.test.ts, dump bootstrap và danh sách bo_* của bootstrap/cli.test.ts, bảng D-220); lượt 2 web (use-sessions, UserSessions.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Lượt 1: API (migration hai cột bo_* trên directus_sessions, ba chỗ ghi dòng session, controller /backoffice/users/me/sessions và /backoffice/users/:pk/sessions, mã phiên, không ghi activity khi thu hồi, parity, bảng D-220). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 036, D-220)`. Chạy lint, unit API, parity auth (login, refresh, logout, sessions) và profile bootstrap trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=036-user-sessions khi chạy script .specify. Lượt 2: Web (use-sessions, card UserSessions sau card Passkeys, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en) và API supplement; cập nhật spec 003/015 ghi chú "(036: ...)" ở phần session và trang user; đóng spec (Status, D-220.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (clarify 2026-12-05; các dòng "Đề xuất" và "Plan" duyệt 2026-12-05 sau `/speckit.plan`):

| Câu hỏi                                                | Chốt hoặc đề xuất                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Làm không                                              | Chốt 2026-12-05: làm, spec 036 `user-sessions`, chỉ Backoffice                                                       |
| Thời điểm đăng nhập, lần dùng cuối (clarify câu 1)     | Chốt: hiện cả hai, hai cột `bo_*` mới trên `directus_sessions`; rỗng với phiên của Directus                          |
| Activity (clarify câu 2)                               | Chốt: không ghi, kể cả khi admin thu hồi phiên của người khác; D-220.2 bỏ                                            |
| Phiên đang dùng (clarify câu 3)                        | Chốt: không thu hồi ở card, yêu cầu gửi thẳng bị từ chối, dùng Sign Out                                              |
| Người gọi không có phiên (clarify câu 4)               | Chốt: không dòng nào là "thiết bị này"; "mọi phiên khác" xóa hết                                                     |
| Ai xem và thu hồi phiên của người khác (clarify câu 5) | Chốt: chỉ `admin_access`, thấy đủ thiết bị, IP, origin                                                               |
| Mã của phiên (plan R3)                                 | Plan chọn: sha256 của token tính lúc đọc, không thêm cột mã; duyệt 2026-12-05                                        |
| Cách hiện thiết bị                                     | Đề xuất (chưa hỏi): tên trình duyệt và hệ điều hành rút từ user agent, không dependency                              |
| User LDAP/SSO                                          | Đề xuất (chưa hỏi): có danh sách và thu hồi; không gọi logout của provider (hiện là hàm rỗng)                        |
| Access token JSON đã cấp                               | Đề xuất: chấp nhận giới hạn, còn dùng được tới hết `ACCESS_TOKEN_TTL` (mặc định 15 phút), như Directus               |
| API là Directus                                        | Đề xuất: probe `GET /backoffice/users/me/sessions`; 404 thì ẩn card                                                  |
| Mã lỗi cho mã phiên lạ (plan R5)                       | Đề xuất của plan: 403 như passkey (bản nháp ghi 404); duyệt 2026-12-05                                               |
| Độ chính xác của "dùng lần cuối" (plan R2)             | Đề xuất của plan: chỉ đổi khi đăng nhập và gia hạn, tab mở liên tục có thể trễ tới khoảng một ngày; duyệt 2026-12-05 |
| Recipe Q-54 (plan R7)                                  | Nháp ở `contracts/web.md`; duyệt 2026-12-05                                                                          |
| D-220, D-220.1                                         | Duyệt 2026-12-05                                                                                                     |

Ghi chú đưa vào spec và plan 036 (đọc code ngày 2026-12-04, chưa chạy thử):

- `directus_sessions`: field `token`, `user`, `expires`, `ip`, `user_agent`, `origin`, `share`, `next_token`
  (`libs/system-data/src/fields/sessions.yaml`); `bo_passkey` thêm ở 029. Không có cột thời điểm tạo hay lần dùng cuối.
  `token` (chuỗi 64) là khóa chính (`directus/api/src/database/seeds/12-sessions.yaml`).
- Login ghi dòng ở `authentication.service.ts:339` rồi xóa mọi dòng hết hạn (`:350`).
- Refresh kiểu stateless (refresh token) đổi `token` và `expires` của chính dòng đó (`:483`); refresh kiểu session gọi
  `updateStatefulSession` (từ `:545`): dòng cũ nhận `next_token` và hạn `SESSION_REFRESH_GRACE_PERIOD` (mặc định `10s`,
  `libs/env/src/constants/defaults.ts:64`), dòng mới được thêm với token mới. Vì vậy mã tính từ token đổi sau mỗi lần
  refresh, và một phiên có hai dòng trong grace period.
- `verifySessionJWT` (`apps/api/src/utils/verify-session-jwt.ts`) kiểm dòng theo `token`, `user`, `share` và
  `expires >= now`; nó chỉ chạy cho token có claim `session`. [Inference] Access token kiểu JSON không có claim này nên
  còn hiệu lực tới hết `ACCESS_TOKEN_TTL` (`15m`, `defaults.ts:52`) sau khi dòng bị xóa; kiểm ở plan bằng parity.
- `logout` (`authentication.service.ts:605`) gọi `provider.logout`, ghi activity `Action.LOGOUT` trên `directus_users`
  rồi xóa dòng. `provider.logout` chỉ có một định nghĩa rỗng ở `apps/api/src/auth/auth.ts:66`, không driver nào ghi đè
  (grep 2026-12-05).
- `UsersService.clearUserSessions` (`users.service.ts:110`) xóa mọi dòng của user, trừ `excludeSession` nếu có: mẫu cho
  "đăng xuất mọi phiên khác".
- `backoffice-passkeys.controller.ts:64`: `res.locals['cache'] = false` để câu trả lời không vào response cache dùng
  chung. Cache này khóa theo user chứ không theo phiên (bài học 029), nên trường `current` sai nếu bị cache.
- TTL mặc định: `REFRESH_TOKEN_TTL` `7d` (`defaults.ts:55`), `SESSION_COOKIE_TTL` `1d` (`:60`).
- Web: card Passkeys ở `apps/web/src/modules/users/components/UserPasskeys.vue`, composable
  `apps/web/src/composables/use-passkeys.ts`, probe `use-passkey-support.ts`.
- Số recipe design-system kế tiếp là Q-54 (Q-53 dùng ở 035, `design-system/docs/component-specs.md:2246`).
- [Unverified] Cấu hình E2E `cors` trỏ vào API nào và card hiện hay ẩn ở đó: chưa đọc, plan quyết định.

### 037: Nhiều API token có tên và hạn dùng cho mỗi user

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 2 của danh sách), chủ dự án chưa chọn làm; chưa chạy bước nào. Mục
này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng cuối mục là đề xuất. Thư
mục: `specs/037-api-tokens/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (sửa
`get-accountability-for-token.ts`, chạy ở mọi request) chạy `/speckit.implement` ở effort xhigh. Không sửa constitution:
bảng `backoffice_tokens` mới đi qua migration riêng (Nguyên tắc II từ 3.2.0, như `backoffice_passkeys` của 029). Khác
biệt API ghi theo Nguyên tắc X từ D-221. Không dependency mới, không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 có một static token cho mỗi user (`directus_users.token`, lưu nguyên văn, không tên, không hạn). Field
  đó và interface `system-token` giữ nguyên ở cả hai app.
- Token có tên chỉ Backoffice hiểu: gửi token đó tới Directus trên cùng DB nhận 401 `INVALID_CREDENTIALS` (ghi ở
  D-221.1). `backoffice_tokens` là bảng Directus không quản lý.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 037, D-221)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/utils/get-accountability-for-token.ts` (nhánh token không phải JWT: không tìm
thấy ở `directus_users.token` thì tra bảng mới), web `modules/users/routes/UserItemRoute.vue` (thêm card sau card
Sessions). Code mới: migration tạo `backoffice_tokens`, controller `backoffice-tokens.controller.ts` (cạnh
`backoffice-sessions.controller.ts`), web `modules/users/components/UserTokens.vue` và `composables/use-tokens.ts`.
Không chạm: auth drivers, JWT, phiên, permissions engine, GraphQL, `system-token`.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/037-api-tokens và đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Feature 037: nhiều API token có tên và hạn dùng cho mỗi user. Bối cảnh: Directus 11.17.4 cho mỗi user đúng một static token (directus_users.token, lưu nguyên văn trong DB, không tên, không hạn, đổi là mất token cũ); script, CI và Environment Sync (032, cần static token của admin) phải dùng chung một token không hết hạn. Đây là tính năng chỉ của Backoffice (như 029, 034, 035, 036). Mục tiêu: 1. User mở trang của mình (/users/:id) thấy card "API Tokens" sau card Sessions: mỗi token một dòng với tên, vài ký tự cuối để nhận ra, ngày tạo, lần dùng cuối, hạn hết. 2. User tạo token: nhập tên, chọn hạn (7, 30, 90, 365 ngày, ngày tự chọn, hoặc không hết hạn); giá trị token hiện đúng một lần trong hộp thoại có nút chép, sau đó không đọc lại được. 3. User đổi tên và xóa token của mình (hộp thoại xác nhận). 4. Token dùng như static token của Directus: header Authorization Bearer hoặc query access_token, trên REST và GraphQL; request chạy với đúng quyền của user đó (role, policies, admin, app). Token hết hạn, token đã xóa, token của user không active nhận 401 như token sai. 5. Admin mở trang của user khác thấy cùng card, tạo và xóa token của user đó; người không phải admin không xem hay sửa được token của người khác, kể cả khi có quyền update directus_users. 6. Giá trị token không lưu trong DB (chỉ lưu hash), không có trong câu trả lời nào sau lần tạo, không có trong log, activity, revisions. 7. Xóa user thì token của user đó mất. 8. Token có tên của admin dùng được làm token nguồn của Environment Sync (032). 9. Static token của Directus (field Token ở trang user) giữ nguyên. 10. Khi API là Directus (cấu hình proxy-directus của E2E) card không hiện. Dữ liệu: bảng mới backoffice_tokens qua migration riêng của Backoffice. API: route dưới /backoffice/ (GET, POST, PATCH tên, DELETE cho chính mình; GET, POST, DELETE cho admin với user khác), câu trả lời không vào response cache dùng chung. Khác biệt với Directus ghi từ D-221, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-221 các route /backoffice/users/me/tokens và /backoffice/users/:pk/tokens, Directus 404; D-221.1 token có tên được Backoffice nhận, Directus cùng DB trả 401. Parity: Directus 404 trên route mới; token có tên gọi /users/me ở Backoffice 200, ở Directus 401; static token của Directus chạy như cũ ở cả hai app; token hết hạn 401. E2E: users-tokens.spec.ts ở ba cấu hình (proxy-api: tạo, thấy giá trị một lần, gọi API bằng token, xóa, gọi lại 401; proxy-directus: card ẩn). Chuỗi en-US và vi-VN mới ở overlay; trang hướng dẫn Users của docs (033) có mục mới ở hai ngôn ngữ, API supplement của docs có các route mới. Ngoài phạm vi: phạm vi quyền riêng cho từng token (scope, chỉ đọc, theo collection), giới hạn IP cho từng token, xoay vòng token tự động, token không gắn user (service account), thông báo trước khi token hết hạn, bỏ static token của Directus, màn tương ứng trên Directus app.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Hỏi nếu spec chưa rõ: tạo token có cần nhập lại mật khẩu không (đề xuất không: Directus cho đặt static token không cần mật khẩu; passkey của 029 thì cần); một request xác thực bằng token có tên có được tạo, đổi tên, xóa token khác không (đề xuất không, 403: token lộ không tự sinh thêm token; chỉ phiên đăng nhập và static token mới quản lý token); admin có được tạo token cho user khác không hay chỉ xóa (đề xuất được tạo: tài khoản dịch vụ do admin quản lý); số token tối đa mỗi user (đề xuất 20); có bắt buộc hạn không hay cho "không hết hạn" (đề xuất cho phép, mặc định của hộp thoại là 90 ngày); tạo và xóa token có ghi activity không (đề xuất không, như thu hồi phiên của 036); "lần dùng cuối" chính xác tới đâu (đề xuất: ghi nhiều nhất một lần mỗi phút cho mỗi token để không thêm một câu UPDATE vào mọi request); user có provider LDAP/SSO có tạo token được không (đề xuất có: static token của Directus cũng không phân biệt provider). Ghi "Clarifications" vào spec; D-221.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-221+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/utils/get-accountability-for-token.ts (nhánh JWT ở :25, nhánh static token ở :44 tra directus_users.token với status active, không thấy thì InvalidCredentialsError), middleware gọi hàm này và chỗ đọc token từ header/query, apps/api/src/controllers/backoffice-sessions.controller.ts và backoffice-passkeys.controller.ts (mẫu route /backoffice/users/me/* và /backoffice/users/:pk/* chỉ admin, res.locals.cache = false), apps/api/src/database/backoffice-migrations/20261101A-create-backoffice-passkeys.ts (mẫu bảng không FK, system collection ẩn, xóa theo user D-207.2), apps/api/src/auth/sessions (sessionId = sha256), apps/api/src/sync/source.ts (:40 gửi Authorization Bearer tới nguồn), web: apps/web/src/modules/users/components/UserSessions.vue, UserPasskeys.vue, composables/use-sessions.ts, apps/web/src/interfaces/_system/system-token, apps/web/src/modules/users/routes/UserItemRoute.vue, apps/web/src/docs/content/guides/users.md và bản en, apps/web/src/docs/api/supplement. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng (tên theo ngày viết) tạo backoffice_tokens: id uuid v4, user uuid có index, name string(255), token_hash string(64) unique (sha256 hex của token), hint string(8) (vài ký tự cuối), expires timestamp cho phép rỗng, date_created, last_used cho phép rỗng; không FK, system collection ẩn, 403 trên /items, ngoài crudSafeSystemCollections như backoffice_passkeys; dòng xóa cùng user và khi xóa user hàng loạt. 2. Dạng token: tiền tố cố định `bo_` + 32 byte ngẫu nhiên (crypto.randomBytes) mã base64url; chỉ lưu sha256 (token ngẫu nhiên đủ dài nên không cần argon2, tra bằng một câu WHERE token_hash = ?). 3. Xác thực: giữ nguyên thứ tự của DR (JWT, rồi directus_users.token); chỉ khi không thấy và token bắt đầu bằng `bo_` mới tra backoffice_tokens join directus_users (status active, expires rỗng hoặc > now), nên đường static token của DR không thêm câu query nào; kết quả dựng accountability y như nhánh static token (user, role, roles, admin, app); thêm một dấu trên accountability hoặc res.locals để route quản lý token biết người gọi dùng token có tên (clarify câu 2) mà không đổi kiểu Accountability dùng chung. 4. last_used: UPDATE có điều kiện (last_used rỗng hoặc cũ hơn ngưỡng của clarify), không chờ kết quả, lỗi chỉ ghi log. 5. Route: GET /backoffice/users/me/tokens (cũng là probe của web), POST (name, expires) trả giá trị token đúng một lần, PATCH /:id chỉ đổi name, DELETE /:id; GET, POST, DELETE dưới /backoffice/users/:pk/tokens chỉ admin_access (không admin → 403); id lạ hay của user khác → 403 như passkey và phiên; quá số tối đa → 400; mọi câu trả lời đặt res.locals.cache = false; không chạy cho share, public. Joi cho body. 6. Câu trả lời danh sách: id, name, hint, expires, date_created, last_used; không token, không token_hash. 7. Response cache dùng chung khóa theo user: request bằng token có tên dùng cùng khóa với phiên của user đó, như static token của DR; kiểm bằng parity rằng không cần guard mới. 8. Environment Sync: token có tên của admin ở nguồn chạy được (một ca trong parity profile sync hoặc unit của source.ts); state của sync không bao giờ chứa backoffice_tokens. 9. Web: use-tokens.ts (probe + list + create + rename + delete), UserTokens.vue trên recipe của card Sessions (BoTable, hộp thoại tạo với BoSelect hạn dùng, hộp thoại hiện token một lần có nút chép và cảnh báo, hộp thoại xóa, trạng thái loading/empty/lỗi, bàn phím), ẩn khi probe 404; đọc design-system trước, thiếu recipe thì ghi câu hỏi mở Q-55 chứ không tự chọn. 10. Parity tests/parity/src/auth/api-tokens.test.ts (Directus 404 theo D-221; token có tên: Backoffice 200 trên REST và GraphQL, Directus 401 theo D-221.1; static token của DR như cũ ở hai app; hết hạn, đã xóa, user suspended → 401; token không có trong body sau lần tạo, không có trong DB dưới dạng nguyên văn; không dòng activity; token có tên gọi route quản lý token → 403), dump profile bootstrap có bảng mới, normalizer bỏ backoffice_tokens như các bảng backoffice_* khác. 11. Benchmark: chạy benchmark-auth hoặc items với static token của DR trước và sau (không tệ hơn 10%), thêm một dòng Backoffice-only cho token có tên. 12. E2E apps/web-e2e/src/users-tokens.spec.ts ở ba cấu hình, allowed-paths thêm route mới. 13. Docs 033: mục mới trong guides/users.md (vi và en), ghi chú ở guide Environment Sync, route mới trong API supplement kèm en.json rồi sync-docs-api.mjs (bài học 036). Kết quả: research.md, data-model.md, contracts (OpenAPI của route /backoffice/ và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. security: giá trị token chỉ ra đúng một lần, không vào DB nguyên văn, log, activity, revisions, response cache, state của Environment Sync; so hash không lộ thời gian; token hết hạn, đã xóa, của user không active đều 401 giống token sai; user thường không đọc hay xóa được token của người khác (403 giống nhau cho id lạ và id của người khác); token có tên không quản lý được token; route không chạy cho share, public; xóa user xóa token. api-compat: mọi endpoint ngoài /backoffice/ giống Directus, static token và JWT đi đúng đường cũ không thêm query, D-221.x ghi đủ trong bảng FR-101, Directus cùng DB không lỗi vì bảng mới, migration chạy lại được trên 7 vendor.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Chia hai lượt: lượt 1 API (migration + test chạy lại, tra token trong get-accountability-for-token + unit test, last_used, controller + unit test, xóa theo user, parity auth/api-tokens.test.ts, dump bootstrap, benchmark, bảng D-221); lượt 2 web (use-tokens, UserTokens.vue, strings, E2E ba cấu hình, a11y, docs guides/users.md vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Lượt 1: API (migration backoffice_tokens, tra token có tên sau static token của DR, last_used, controller /backoffice/users/me/tokens và /backoffice/users/:pk/tokens, xóa theo user, parity, bảng D-221). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 037, D-221)`. Route mới phải có mục trong apps/web/src/docs/api/supplement (backoffice.yaml + en.json) cùng commit. Chạy lint, unit API, parity auth và profile bootstrap trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=037-api-tokens khi chạy script .specify. Lượt 2: Web (use-tokens, card UserTokens sau card Sessions, hộp thoại hiện token một lần, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; mục mới trong docs guides/users.md (vi và en) và ghi chú ở guide Environment Sync; cập nhật spec 003/015/032 ghi chú "(037: ...)"; đóng spec (Status, D-221.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                             | Đề xuất                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| Làm không                           | Chưa chọn                                                                                    |
| Phạm vi quyền riêng cho từng token  | Không ở 037: token chạy với đủ quyền của user                                                |
| Lưu token                           | Chỉ sha256, hiện giá trị một lần; tiền tố `bo_` để đường static token của Directus không đổi |
| Nhập lại mật khẩu khi tạo           | Không                                                                                        |
| Token có tên quản lý token khác     | Không, 403                                                                                   |
| Admin tạo token cho user khác       | Có                                                                                           |
| Số token tối đa mỗi user            | 20                                                                                           |
| Hạn dùng                            | Cho phép "không hết hạn"; mặc định của hộp thoại 90 ngày                                     |
| Activity khi tạo, xóa               | Không ghi                                                                                    |
| Độ chính xác của "dùng lần cuối"    | Ghi nhiều nhất một lần mỗi phút cho mỗi token                                                |
| User LDAP/SSO                       | Có tạo được                                                                                  |
| Token gửi tới Directus trên cùng DB | 401, ghi ở D-221.1                                                                           |

Ghi chú đưa vào spec và plan 037 (đọc code ngày 2026-12-05, chưa chạy thử):

- `get-accountability-for-token.ts`: token là JWT của Directus thì kiểm chữ ký (`:25`); không thì tra
  `directus_users.token = token` với `status = 'active'` (`:44`–`:51`), không thấy thì ném `InvalidCredentialsError`.
  Chỗ thêm nhánh token có tên là ngay trước lệnh ném đó.
- Environment Sync gửi token nguồn bằng `Authorization: Bearer` (`apps/api/src/sync/source.ts:40`). [Inference] Vì
  nguồn là Backoffice, token có tên chạy được mà không cần sửa `source.ts`; kiểm bằng test ở plan.
- Mẫu route, probe và card: `backoffice-sessions.controller.ts`, `use-sessions.ts`, `UserSessions.vue` (036),
  `backoffice-passkeys.controller.ts` (029). Mẫu bảng theo user không FK: migration `20261101A`.
- Số recipe design-system kế tiếp là Q-55 (Q-54 dùng ở 036, `design-system/docs/component-specs.md:2271`).
- [Unverified] Chỗ đọc token từ query `access_token` và từ cookie, và WebSocket (không có transport, D-17): chưa đọc,
  plan kiểm.
- [Unverified] Response cache dùng chung có phân biệt cách xác thực không: 029 ghi cache khóa theo user; plan kiểm rằng
  token có tên không cần guard riêng.

### 038: Khóa tài khoản tạm thời sau nhiều lần đăng nhập sai

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 3 của danh sách), chủ dự án chưa chọn làm; chưa chạy bước nào. Mục
này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng cuối mục là đề xuất. Thư
mục: `specs/038-login-lockout/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại"; lượt 1 (sửa
luồng login của `authentication.service.ts`) chạy `/speckit.implement` ở effort xhigh. Không sửa constitution: hai cột
mới trên `backoffice_password_policies` và một cột `bo_*` trên `directus_users` (kèm dòng `directus_fields`) đi qua
migration riêng (Nguyên tắc II từ 3.2.0). Khác biệt API ghi theo Nguyên tắc X từ D-222. Không dependency mới, không
biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 chỉ có `auth_login_attempts` (Settings): đủ số lần sai thì user chuyển `status = suspended` cho tới
  khi admin mở lại. Luật đó giữ nguyên ở cả hai app; bộ đếm của nó dùng chung qua Redis.
- Khóa tạm thời chỉ Backoffice biết: trong lúc bị khóa, đăng nhập ở domain Directus trên cùng DB vẫn chạy (ghi ở
  D-222.1). Directus thấy thêm một cột `bo_*` trên `directus_users` và dòng `directus_fields` của nó (ẩn, chỉ đọc).
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 038, D-222)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/services/authentication.service.ts` (`login` trước `consumeLoginAttempt`, chỗ
`provider.login` thất bại, `finishLogin` khi thành công), `passkey.service.ts` (cùng luật). Code của 035 mở rộng:
`auth/password-policy/rules.ts` (hai luật mới, cách gộp "nghiêm nhất"), form Settings > Password Policies. Code mới:
migration, `auth/password-policy/lockout.ts`, route mở khóa, thông báo và nút mở khóa ở trang user. Không chạm: auth
drivers, token, phiên đang có, permissions engine, GraphQL.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/038-login-lockout và đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Feature 038: khóa tài khoản tạm thời sau nhiều lần đăng nhập sai. Bối cảnh: Directus 11.17.4 chỉ có setting auth_login_attempts: đủ số lần sai thì user bị suspended vĩnh viễn, admin phải mở tay; không có khóa tự mở sau một thời gian. Backoffice đã có password policy có tên (035) gán mặc định cho hệ thống và cho từng access policy. Đây là tính năng chỉ của Backoffice, mở rộng 035. Mục tiêu: 1. Password policy có thêm hai luật: số lần đăng nhập sai liên tiếp trước khi khóa và số phút khóa; để trống là không khóa. 2. Luật hiệu lực của một user tính như 035: nghiêm nhất trong các access policy của user (số lần nhỏ nhất, số phút lớn nhất), mặc định hệ thống chỉ dùng khi không policy nào có. 3. User local (provider default) sai mật khẩu đủ số lần thì bị khóa trong số phút đó: mọi lần đăng nhập trong lúc khóa bị từ chối, kể cả đúng mật khẩu và kể cả bằng passkey (029); hết thời gian thì tự đăng nhập lại được, không cần ai mở. 4. Đăng nhập đúng trước khi đủ số lần thì bộ đếm về 0. 5. Câu trả lời khi bị khóa giống hệt khi sai mật khẩu (mã, nội dung, thời gian trả lời) để không lộ tài khoản có tồn tại hay đang bị khóa. 6. Admin thấy ở trang user rằng tài khoản đang bị khóa tới lúc nào và có nút mở khóa ngay. 7. Phiên đang đăng nhập của user không bị ảnh hưởng: khóa chỉ chặn đăng nhập mới. 8. auth_login_attempts của Directus giữ nguyên và chạy song song: đủ số lần của nó thì user vẫn bị suspended như cũ. 9. Luật mới đi theo password policy trong Environment Sync (032). 10. Khi API là Directus, hai luật mới và thông báo khóa không hiện. Dữ liệu: cột mới trên backoffice_password_policies và trạng thái khóa của user, qua migration riêng. API: không route mới ngoài route mở khóa dưới /backoffice/; các route đăng nhập giữ đường dẫn và dạng câu trả lời. Khác biệt với Directus ghi từ D-222, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-222 đăng nhập bị từ chối trong lúc khóa ở Backoffice dù đúng mật khẩu; D-222.1 Directus trên cùng DB không biết khóa này nên vẫn cho đăng nhập; D-222.2 route mở khóa, Directus 404. Parity: không có luật khóa thì login, sai mật khẩu, suspended theo auth_login_attempts giống Directus từng byte như hiện nay; có luật thì Backoffice từ chối, Directus cho qua. E2E: users-lockout.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; guide Users của docs (033, mục password policy) có đoạn mới ở hai ngôn ngữ. Ngoài phạm vi: khóa theo IP, CAPTCHA, email báo cho user hay admin, khóa user LDAP/SSO (provider tự lo), khóa tăng dần theo số lần bị khóa, áp dụng khóa ở Directus app, đổi hành vi của auth_login_attempts.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Hỏi nếu spec chưa rõ: câu trả lời khi bị khóa giống sai mật khẩu hay báo "tài khoản bị khóa tới ..." (đề xuất giống sai mật khẩu, như Directus làm với user suspended; người dùng thật hỏi admin); lần đăng nhập trong lúc khóa có kéo dài thời gian khóa không (đề xuất không) và có tính vào auth_login_attempts không (đề xuất không: kiểm khóa trước bộ đếm của DR, nếu không kẻ tấn công biến khóa tạm thành suspended vĩnh viễn nhanh hơn); bộ đếm lần sai có tự về 0 sau một khoảng thời gian không có lần sai nào không (đề xuất có: bằng số phút khóa); ai được mở khóa (đề xuất chỉ admin_access; hoặc ai sửa được user như cờ của 034); admin đặt mật khẩu mới cho user có xóa khóa không (đề xuất có); OTP sai có tính là lần sai không (đề xuất có: Directus cũng tính vào auth_login_attempts vì bộ đếm chỉ về 0 khi đăng nhập xong); khóa có ghi activity không (đề xuất không, chỉ một dòng log warn không chứa email); có áp dụng cho user LDAP không (đề xuất không: chỉ provider default như mọi luật của 035). Ghi "Clarifications" vào spec; D-222.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-222+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/authentication.service.ts (login: user không active hoặc sai provider → InvalidCredentialsError sau stall ở :137, consumeLoginAttempt ở :144 và :169 dùng createRateLimiter('RATE_LIMITER', { duration: 0 }) khóa theo user.id, đủ điểm thì update status suspended + activity rồi set bộ đếm về 0 ở :221, provider.login ở :147, finishLogin đặt bộ đếm về 0 khi thành công ở :373), apps/api/src/services/passkey.service.ts (:372 gọi consumeLoginAttempt), apps/api/src/rate-limiter.ts, apps/api/src/auth/password-policy/rules.ts, check.ts, status.ts (cách tính luật hiệu lực của 035), apps/api/src/database/backoffice-migrations/20261202A-create-password-policies.ts và 20261201A-add-password-change-required.ts (mẫu cột bo_* trên directus_users kèm directus_fields), apps/api/src/controllers/backoffice-password-policies.controller.ts, apps/api/src/sync/groups.ts (kind password_policy), tests/fixtures/password-rules/cases.json, web: modules/settings/routes/password-policies, modules/users/routes/UserItemRoute.vue, tests/parity/src/auth/login-attempts.test.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Migration riêng (tên theo ngày viết): hai cột integer cho phép rỗng trên backoffice_password_policies (lockout_attempts, lockout_minutes; chỉ có hiệu lực khi cả hai có giá trị > 0) và cột timestamp cho phép rỗng bo_locked_until trên directus_users kèm dòng directus_fields (ẩn, chỉ đọc); hasColumn + try/catch cho race; thêm bo_locked_until vào danh sách bo_* của tests/parity bootstrap/cli.test.ts (bài học 034). 2. Bộ đếm lần sai: rate limiter riêng với keyPrefix của Backoffice trên cùng store với bộ đếm của DR (Redis khi có, bộ nhớ khi không; ở bộ nhớ mỗi replica đếm riêng, như DR), duration = số phút khóa để tự về 0; không ghi directus_users ở mỗi lần sai. So với phương án cột đếm trên directus_users, chọn cái ít code hơn và ghi lý do. 3. Thứ tự trong login: sau khi kiểm status và provider, đọc luật hiệu lực (chỉ provider default); nếu bo_locked_until > now thì stall rồi ném InvalidCredentialsError, không gọi consumeLoginAttempt, không gọi provider.login; provider.login thất bại thì tăng bộ đếm, đủ số lần thì đặt bo_locked_until = now + số phút và đặt bộ đếm về 0; finishLogin thành công thì đặt bộ đếm về 0 và xóa bo_locked_until. Passkey đi cùng luật. emitStatus('fail') giữ nguyên để flow auth.login vẫn chạy. 4. Thời gian trả lời: nhánh bị khóa dùng cùng stall(STALL_TIME) như nhánh sai mật khẩu; test đo hai nhánh không lệch quá ngưỡng. 5. Không có luật khóa (mặc định) thì không thêm câu query nào ngoài việc đọc luật hiệu lực; đo benchmark-auth, không tệ hơn Directus quá 10%; nếu việc đọc luật tốn hơn thì cache luật như 035 đã làm hoặc đọc chung với câu select user. 6. Route POST /backoffice/users/:pk/unlock (quyền theo clarify; xóa bo_locked_until và bộ đếm; res.locals.cache = false); đặt mật khẩu mới qua UsersService xóa khóa theo clarify. Trạng thái khóa cho trang user: trường bo_locked_until đọc qua /users/:id theo quyền của directus_users, không cần route đọc riêng. 7. Luật mới trong API của 035: backoffice-password-policies nhận và trả hai cột (Joi: số nguyên 1..100 lần, 1..1440 phút, phải đi cùng nhau), GET /backoffice/users/:pk/password-rules không đổi (luật khóa không phải luật của mật khẩu). 8. Environment Sync: hai cột mới đi theo kind password_policy (columnsOf đọc theo schema nên tự có; kiểm hash và diff bằng test); bo_locked_until không thuộc state. 9. Web: hai BoInput số trong form Password Policies (cùng nhóm, lỗi khi chỉ điền một), BoNotice warning "bị khóa tới ..." và nút Unlock ở trang user khi bo_locked_until > now, form login không đổi; ẩn khi API là Directus (probe của 035); đọc design-system trước, thiếu recipe thì ghi câu hỏi mở chứ không tự chọn. 10. Parity tests/parity/src/auth/lockout.test.ts (không luật: login-attempts.test.ts hiện có vẫn xanh nguyên văn; có luật: N lần sai rồi đúng mật khẩu → Backoffice 401 theo D-222, Directus 200 theo D-222.1; hết thời gian (rút ngắn bằng cách sửa bo_locked_until trong DB của host) → 200; mở khóa → 200; passkey bị chặn; auth_login_attempts vẫn suspended đúng số lần khi cả hai cùng bật; phiên đang có vẫn refresh được), dump profile bootstrap có ba cột. 11. E2E apps/web-e2e/src/users-lockout.spec.ts ở ba cấu hình; settings-password-policies thêm hai field. 12. Docs 033: guides/users.md mục password policy (vi và en), route unlock trong API supplement kèm en.json. Kết quả: research.md, data-model.md, contracts, quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. security: câu trả lời và thời gian trả lời khi bị khóa giống sai mật khẩu, không lộ user tồn tại; không khóa được tài khoản không tồn tại; lần thử trong lúc khóa không kéo dài khóa và không đẩy user tới suspended; passkey và OTP theo cùng luật; mở khóa chỉ đúng quyền; nhiều replica không cho quá số lần khi có Redis; log không chứa email hay mật khẩu. api-compat: không luật khóa thì mọi câu trả lời login giống Directus, auth_login_attempts không đổi, D-222.x ghi đủ trong bảng FR-101, Directus cùng DB login/refresh như cũ khi cột bo_locked_until có mặt, migration chạy lại được trên 7 vendor, dòng directus_fields hiện đúng ở cả hai app.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Chia hai lượt: lượt 1 API (migration ba cột + test chạy lại, luật hiệu lực trong rules.ts + ca mới trong cases.json, lockout.ts + unit test, ba chỗ trong login và passkey, route unlock, API password-policies nhận hai cột, sync, parity auth/lockout.test.ts, dump bootstrap và danh sách bo_*, benchmark-auth, bảng D-222); lượt 2 web (form Password Policies, thông báo và nút Unlock ở trang user, strings, E2E ba cấu hình, a11y, docs vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Lượt 1: API (migration, luật khóa trong password policy, bộ đếm và bo_locked_until trong login và passkey, route unlock, sync, parity, bảng D-222). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 038, D-222)`. Route mới phải có mục trong apps/web/src/docs/api/supplement cùng commit. Chạy lint, unit API, parity auth (login, login-attempts, passkey, lockout) và profile bootstrap trước khi commit; chạy benchmark-auth sau khi CI xanh; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=038-login-lockout khi chạy script .specify. Lượt 2: Web (hai field ở form Password Policies, thông báo khóa và nút Unlock ở trang user, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs guides vi và en; cập nhật spec 003/029/035 ghi chú "(038: ...)"; đóng spec (Status, D-222.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                               | Đề xuất                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| Làm không                             | Chưa chọn                                                                             |
| Luật nằm ở đâu                        | Hai cột mới của password policy (035), gộp theo "nghiêm nhất"                         |
| Áp dụng cho ai                        | User local (provider default), cả mật khẩu lẫn passkey                                |
| Câu trả lời khi bị khóa               | Giống sai mật khẩu, không báo đang bị khóa                                            |
| Lần thử trong lúc khóa                | Không kéo dài khóa, không tính vào `auth_login_attempts`                              |
| Bộ đếm tự về 0                        | Sau số phút khóa không có lần sai nào                                                 |
| Nơi giữ trạng thái                    | Bộ đếm ở rate limiter (Redis hoặc bộ nhớ); thời điểm hết khóa ở cột `bo_locked_until` |
| Ai mở khóa                            | Chỉ `admin_access`                                                                    |
| Đặt mật khẩu mới                      | Xóa khóa                                                                              |
| Activity khi khóa                     | Không ghi, chỉ log warn                                                               |
| Phiên đang có                         | Không bị ảnh hưởng                                                                    |
| Đăng nhập ở Directus trong lúc khóa   | Vẫn chạy, ghi ở D-222.1                                                               |

Ghi chú đưa vào spec và plan 038 (đọc code ngày 2026-12-05, chưa chạy thử):

- `consumeLoginAttempt` (`authentication.service.ts:169`): đọc `auth_login_attempts` từ settings; có giá trị thì
  `loginAttemptsLimiter.consume(user.id)`; hết điểm thì update `status = 'suspended'`, ghi activity rồi đặt bộ đếm về 0
  (`:221`). Bộ đếm tạo bằng `createRateLimiter('RATE_LIMITER', { duration: 0 })` (`:38`), tức không tự hết hạn.
- Bộ đếm về 0 khi đăng nhập xong (`finishLogin`, `:373`). [Inference] OTP sai xảy ra sau `consumeLoginAttempt` và
  trước chỗ đặt về 0, nên cũng để lại một điểm; kiểm ở plan.
- User không `active` nhận `InvalidCredentialsError` sau `stall` (`:137`–`:141`): mẫu cho câu trả lời khi bị khóa.
- Passkey gọi cùng hàm (`passkey.service.ts:372`).
- Cột của `backoffice_password_policies` hiện có: `min_length`, `require_uppercase`, `require_lowercase`,
  `require_number`, `require_special`, `expiry_days`, `min_age_days`, `history_count`, `regex` (migration `20261202A`).
- [Unverified] Cách `rules.ts` gộp luật và có cache luật hiệu lực hay không: chưa đọc lại ở lần soạn này, plan đọc.
- [Unverified] Environment Sync có tự mang cột mới của `backoffice_password_policies` không (`columnsOf` trong
  `sync/state.ts` đọc cột theo schema): plan kiểm bằng test.

### 039: Import, Export XLSX

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 4 của danh sách), chủ dự án chưa chọn làm; chưa chạy bước nào. Mục
này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng cuối mục là đề xuất. Thư
mục: `specs/039-xlsx-import-export/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại". Không
sửa constitution, không DDL, không migration. Khác biệt API ghi theo Nguyên tắc X từ D-223. **Cần dependency mới** (thư
viện đọc, ghi `.xlsx`): plan so sánh license và GHSA, chủ dự án duyệt trước khi cài; không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 export `csv`, `csv_utf8`, `json`, `xml`, `yaml` và import `csv`, `json`. Các định dạng đó giữ nguyên
  từng byte ở Backoffice.
- `xlsx` chỉ Backoffice hiểu. [Inference] Directus từ chối `?export=xlsx` (danh sách giá trị hợp lệ của query) và file
  `.xlsx` ở `/utils/import` (kiểu file không hỗ trợ); đo mã lỗi thật ở parity rồi ghi vào D-223.
- Không bảng, không cột mới. Quyền import, export theo policy (025) có thêm một định dạng trong `options.formats` của
  `backoffice_permissions`, bảng mà Directus không đọc.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 039, D-223)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/services/import-export.service.ts` (kiểu file của import, bảng kiểu file và
`transform` của export), `apps/api/src/utils/validate-query.ts` (giá trị `export`), `apps/api/src/middleware/respond.ts`
(export trả thẳng), `libs/types/src/import-export.ts`, `libs/types/src/query.ts`, web
`components/sidebar/ExportSidebarDetail.vue` (danh sách định dạng, `accept` của ô chọn file). Code của 025 mở rộng:
`libs/constants/src/backoffice-permissions.ts`. Không chạm: `libs/specs` (`/server/specs/oas` giữ giống Directus),
GraphQL, flows.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/039-xlsx-import-export và đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Feature 039: import và export file Excel (.xlsx). Bối cảnh: Directus 11.17.4 export csv, csv_utf8, json, xml, yaml và import csv, json; người dùng nghiệp vụ làm việc bằng Excel phải đổi qua CSV, dễ hỏng số có số 0 đầu, ngày tháng và tiếng Việt có dấu. Backoffice đã có công tắc import, export theo collection (022, 024) và quyền import, export theo policy với danh sách định dạng (025). Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Phần Export của trang Content có thêm định dạng XLSX ở cả hai cách: tải về ngay và xuất vào thư viện file. 2. File xuất có một sheet, dòng đầu là tên field như file CSV của cùng truy vấn (cùng field, cùng thứ tự, cùng cách trải field quan hệ), mỗi item một dòng; filter, search, sort, limit, fields áp dụng như các định dạng khác. 3. Kiểu ô: số là số, boolean là boolean, chuỗi là chuỗi; giá trị json, mảng, object ghi thành chuỗi JSON; null là ô trống. Chuỗi bắt đầu bằng =, +, -, @ vẫn là ô kiểu chuỗi, mở bằng Excel không chạy thành công thức. 4. Phần Import nhận file .xlsx: sheet đầu tiên, dòng đầu là tên field, mỗi dòng sau là một item; tạo mới hoặc cập nhật theo khóa chính như import CSV; lỗi báo như import CSV. Ô công thức lấy giá trị đã lưu trong file, không tính lại. 5. File xuất ra import lại được vào cùng collection mà không đổi dữ liệu (số, chuỗi có số 0 đầu, tiếng Việt, ngày giờ, boolean, json). 6. Quyền: xlsx là một định dạng trong quyền import và quyền export của 025 (policy chọn "mọi định dạng" thì có luôn xlsx, policy liệt kê định dạng thì admin phải tick thêm); công tắc theo collection của 022/024 chặn như các định dạng khác; phần Formats của ma trận quyền hiện thêm XLSX. 7. Vượt giới hạn của Excel (1.048.576 dòng, 16.384 cột, 32.767 ký tự một ô) thì export báo lỗi rõ ràng, không cắt bớt âm thầm. 8. File .xlsx hỏng, file .xls kiểu cũ, file có mật khẩu, file nén phình quá mức bị từ chối bằng lỗi rõ ràng, không làm treo hay hết bộ nhớ. 9. Các định dạng hiện có không đổi. 10. Khi API là Directus, lựa chọn XLSX không hiện. API: giá trị mới xlsx cho ?export= trên /items và SEARCH, cho format của POST /utils/export, và kiểu file mới ở POST /utils/import; không route mới. Khác biệt với Directus ghi từ D-223, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-223 export=xlsx và import .xlsx chạy ở Backoffice, Directus từ chối (mã đo ở parity). Parity: các định dạng cũ giống Directus từng byte như hiện nay; xlsx ở Backoffice 200, ở Directus bị từ chối. E2E: content-export-xlsx.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; guide Content và Import/Export permissions của docs (033) có mục mới ở hai ngôn ngữ. Ngoài phạm vi: nhiều sheet, định dạng ô (màu, độ rộng, định dạng số), công thức, ảnh, file .xls và .ods, chọn sheet khi import, ánh xạ cột bằng giao diện, export quan hệ thành sheet riêng, xlsx trong GraphQL và flows.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Hỏi nếu spec chưa rõ: field date, dateTime, timestamp ghi thành ô ngày của Excel hay chuỗi ISO (đề xuất chuỗi ISO như CSV: không lệch múi giờ, import lại đúng; Excel không tự nhận là ngày); khi import, ô ngày thật của Excel (người dùng tự gõ) đổi thành gì (đề xuất chuỗi ISO theo UTC, không giờ nếu ô chỉ có ngày); ô số trong cột của field kiểu string (mã có số 0 đầu) khi import (đề xuất lấy đúng giá trị ô: người dùng phải để cột dạng Text; file do Backoffice xuất đã là chuỗi); tên sheet (đề xuất tên collection, cắt còn 31 ký tự, bỏ ký tự Excel cấm); vượt giới hạn Excel thì lỗi hay tách nhiều sheet (đề xuất lỗi); giới hạn file import (đề xuất dùng giới hạn upload hiện có cộng một giới hạn kích thước sau giải nén do plan đặt); policy đang để "mọi định dạng" có tự được xlsx không (đề xuất có, ghi rõ trong ghi chú phát hành). Ghi "Clarifications" vào spec; D-223.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-223+ và dependency mới)

```text
/speckit.plan Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/import-export.service.ts (import: kiểm mimetype ở :273 nhận application/json, text/csv, application/vnd.ms-excel (trình duyệt Windows gửi kiểu này cho .csv, không phải xlsx), importJSON ở :361, importCSV ở :476 với rowGuard của 025; exportToFile ở :678, bảng kiểu file ở :693, vòng đọc theo lô ở :752, transform ở :855), apps/api/src/middleware/respond.ts (:39–:45 export không vào response cache, :113 nhánh csv_utf8), apps/api/src/utils/validate-query.ts:40, apps/api/src/middleware/collection-toggles-guard và phần quyền export/import của 025 (forFormat, applyExportAccess, rowGuard), libs/constants/src/backoffice-permissions.ts (:4 BACKOFFICE_EXPORT_FORMATS, :6 BACKOFFICE_IMPORT_FORMATS), libs/types/src/import-export.ts và query.ts, web: apps/web/src/components/sidebar/ExportSidebarDetail.vue (:179 danh sách định dạng, :436 đuôi file, :604 accept=".csv,.json"), interfaces/_system/system-permissions/detail/FormatsTab.vue và app-permissions.ts, composables/use-permissions/collection/use-collection-permissions.ts (importAllowed/exportAllowed, luật khi API là Directus). Quyết định kỹ thuật cần ghi ở plan: 1. Thư viện: lập bảng so sánh ít nhất ba phương án với license, ngày phát hành bản mới nhất, kết quả `pnpm audit --prod` sau khi thêm thử, có đọc/ghi kiểu stream không, kích thước: (a) exceljs, (b) một cặp thư viện nhỏ chỉ đọc và chỉ ghi, (c) tự ghi bằng archiver (đã là dependency) + XML và chỉ thêm thư viện đọc. Gói `xlsx` trên npm chỉ đưa vào bảng nếu bản trên npm không còn GHSA mở. Không chọn bản có GHSA high chưa vá; ghi phương án chọn và lý do, chờ chủ dự án duyệt. 2. Export: transform nhận 'xlsx' và trả Buffer hoặc stream; đường tải về ngay (respond.ts) đặt Content-Type application/vnd.openxmlformats-officedocument.spreadsheetml.sheet và tên file .xlsx; đường xuất vào thư viện ghi theo lô như CSV mà không giữ cả file trong bộ nhớ nếu thư viện cho phép; header và thứ tự cột dùng chung hàm với CSV; kiểu ô theo spec; mọi chuỗi ghi là ô chuỗi (không bao giờ là công thức); kiểm giới hạn dòng, cột, độ dài ô trước hoặc trong lúc ghi. 3. Import: nhận mimetype xlsx (và đuôi .xlsx khi trình duyệt gửi application/octet-stream: quyết định ở plan), đọc sheet đầu theo stream, dòng đầu là key, đưa từng dòng vào đúng hàng đợi và rowGuard của importCSV (cùng MAX_IMPORT_ERRORS, IMPORT_MAX_CONCURRENCY, bộ đếm Redis); chuyển ô ngày, ô công thức (giá trị đã lưu), ô rich text (chuỗi thuần), ô lỗi (#N/A → null) theo spec; giới hạn kích thước sau giải nén và số dòng, từ chối file mã hóa. 4. Hằng số và kiểu: thêm 'xlsx' vào BACKOFFICE_EXPORT_FORMATS, BACKOFFICE_IMPORT_FORMATS, Joi của validate-query, kiểu ExportFormat; /permissions/me và permissions_me trả formats có xlsx; libs/specs không đổi (OAS giống Directus), mô tả xlsx chỉ ở docs supplement. 5. Response cache: export không vào cache (respond.ts), giữ nguyên; kiểm ?export=xlsx không ghi khóa nào vào cache dùng chung với Directus. 6. Web: thêm XLSX vào danh sách định dạng và accept của ExportSidebarDetail, tải về dạng blob, FormatsTab lấy danh sách từ hằng số; ẩn XLSX khi API là Directus bằng dấu hiệu đã có của 025 (/permissions/me không có khóa import/export); "Download Page as CSV" giữ nguyên. Không recipe mới; nếu cần thì ghi câu hỏi mở. 7. Parity tests/parity/src/items/export-xlsx.test.ts và system/import-xlsx.test.ts (các định dạng cũ: test hiện có vẫn xanh nguyên văn; xlsx: Backoffice 200, Directus theo D-223 với mã đo được; đọc file trả về bằng chính thư viện đã chọn và so với câu trả lời JSON của cùng truy vấn; vòng export → import không đổi dữ liệu; chuỗi "=1+1" là ô chuỗi; quyền 025: policy không có xlsx → 403, toggle 024 tắt → 403; file hỏng, .xls, quá giới hạn → lỗi theo spec), chạy trên Postgres, SQLite, MySQL. 8. Benchmark: export 100.000 dòng xlsx so với csv ở Backoffice (thời gian, bộ nhớ đỉnh), không so với Directus. 9. E2E apps/web-e2e/src/content-export-xlsx.spec.ts ở ba cấu hình (proxy-directus: không có lựa chọn XLSX). 10. Docs 033: guides content.md và import-export-permissions.md (vi và en), mô tả giá trị xlsx trong API supplement kèm en.json. Kết quả: research.md (bảng so sánh thư viện), data-model.md (ánh xạ kiểu field ↔ kiểu ô), contracts, quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. security: không ô nào ghi thành công thức; import không tính công thức, không đọc liên kết ngoài, không giải nén quá giới hạn (zip bomb), từ chối file mã hóa; quyền export/import theo policy và công tắc theo collection chặn xlsx như định dạng khác, field không được đọc không có trong file, dòng ngoài filter của quyền import bị từ chối; dependency mới không có GHSA high mở, license được phép. api-compat: csv, csv_utf8, json, xml, yaml giống Directus từng byte, D-223 ghi đủ trong bảng FR-101 với mã đo thật, /server/specs/oas không đổi, không khóa cache mới dùng chung với Directus.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Chia hai lượt: lượt 1 API (dependency đã duyệt, hằng số và kiểu, export xlsx ở transform + respond + exportToFile với unit test kiểu ô và giới hạn, import xlsx với unit test file mẫu trong tests/fixtures, quyền 025 và toggle 024, parity items/export-xlsx và system/import-xlsx trên ba vendor, benchmark, bảng D-223); lượt 2 web (ExportSidebarDetail, FormatsTab, strings, E2E ba cấu hình, a11y, docs vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan, pnpm audit và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Lượt 1: API (thư viện đã duyệt thêm vào catalog, sửa lockfile chỉ ở các dòng của gói mới nếu pnpm install đổi peer typescript, export và import xlsx, hằng số định dạng, quyền, parity, benchmark, bảng D-223). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 039, D-223)`. Chạy lint, unit API, parity items và system, pnpm audit --prod trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=039-xlsx-import-export khi chạy script .specify. Lượt 2: Web (XLSX trong ExportSidebarDetail và FormatsTab, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs guides vi và en, API supplement; cập nhật spec 005/010/014/025 ghi chú "(039: ...)"; cập nhật CLAUDE.md (dependency mới); đóng spec (Status, D-223.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                          | Đề xuất                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| Làm không                        | Chưa chọn                                                                               |
| Thư viện                         | Plan lập bảng so sánh (license, GHSA, stream); chủ dự án duyệt, không chọn trước ở đây  |
| Phạm vi                          | Một sheet, dòng đầu là tên field, không định dạng ô                                     |
| Ngày giờ khi export              | Chuỗi ISO như CSV                                                                       |
| Chuỗi bắt đầu bằng `=`, `+`, `-`, `@` | Ô kiểu chuỗi, không bao giờ là công thức                                           |
| Ô công thức khi import           | Lấy giá trị đã lưu trong file, không tính lại                                           |
| Vượt giới hạn của Excel          | Lỗi, không cắt bớt, không tách sheet                                                    |
| Policy "mọi định dạng" của 025   | Có luôn xlsx                                                                            |
| `libs/specs` (OAS)               | Không đổi; mô tả xlsx chỉ ở docs                                                        |
| Khi API là Directus              | Ẩn lựa chọn XLSX                                                                        |
| `.xls`, `.ods`, nhiều sheet      | Ngoài phạm vi                                                                           |

Ghi chú đưa vào spec và plan 039 (đọc code ngày 2026-12-05, chưa chạy thử):

- Định dạng export hiện có ở năm chỗ: `libs/constants/src/backoffice-permissions.ts:4`, `utils/validate-query.ts:40`
  (Joi), `services/import-export.service.ts:693` (kiểu file) và `:855` (`transform`), web
  `ExportSidebarDetail.vue:179`; thêm `libs/types/src/import-export.ts`, `libs/types/src/query.ts`.
- Import chỉ nhận `application/json`, `text/csv`, `application/vnd.ms-excel` (`import-export.service.ts:273`), còn lại
  ném `UnsupportedMediaTypeError`. `application/vnd.ms-excel` ở đây là file CSV, không phải Excel.
- Export không vào response cache dùng chung: `respond.ts:39`–`:45` loại mọi request có `sanitizedQuery.export`.
- `archiver` đã là dependency của `apps/api` (zip của `/assets`), nên phương án tự ghi `.xlsx` không cần thư viện ghi.
- [Unverified] Tình trạng GHSA và license hôm nay của các thư viện xlsx (exceljs, gói `xlsx` trên npm, các thư viện
  nhỏ): chưa tra; plan chạy `pnpm audit` trên bản thử rồi mới đề xuất.
- [Unverified] Trình duyệt gửi mimetype nào cho `.xlsx` trên Windows, macOS, Linux: plan đo bằng E2E ba trình duyệt.
- [Unverified] `libs/specs/src/parameters/export.yaml` có danh sách định dạng; đề xuất không sửa để `/server/specs/oas`
  giống Directus, plan xác nhận test parity của OAS.

### 040: Trang trạng thái hệ thống trong Settings

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 5 của danh sách, ý tưởng từ bản fork Scalabus), chủ dự án chưa chọn
làm; chưa chạy bước nào. Mục này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng
cuối mục là đề xuất. Thư mục: `specs/040-system-status/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature
còn lại". Không sửa constitution, không DDL, không migration, không dependency mới, không biến môi trường mới. Khác biệt
API ghi theo Nguyên tắc X từ D-224.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 có `GET /server/health` (admin thấy chi tiết DB, cache, rate limiter, storage, email) và
  `GET /server/info`, không có màn nào trong app. Hai route đó giữ nguyên ở Backoffice (parity hiện có).
- Trang mới chỉ đọc, không ghi gì vào DB, Redis hay storage dùng chung ngoài các file thử mà `/server/health` vốn đã
  ghi.
- Endpoint mới chỉ có ở `/backoffice/` (D-189.6), Directus 404.

**Code port từ Directus bị sửa**: không có (đề xuất: gọi lại `ServerService.health()` chứ không sửa nó); web
`modules/settings/components/SettingsNavigation.vue` (thêm một dòng menu sau probe). Code mới: controller
`backoffice-status.controller.ts`, service gom dữ liệu, web `modules/settings/routes/status/StatusRoute.vue` và
`composables/use-system-status.ts`. Không chạm: `/server/*`, extension manager, index jobs, runner migration (chỉ đọc
trạng thái của chúng).

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/040-system-status và đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Feature 040: trang trạng thái hệ thống trong Settings. Bối cảnh: Directus 11.17.4 chỉ có GET /server/health và /server/info dạng JSON, không có màn nào; Backoffice thêm migration riêng (022), job tạo index (030), extension tải lên (031), nhiều replica (019) nhưng admin muốn biết "hệ thống có ổn không" phải đọc log hoặc gọi API bằng tay. Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Admin mở Settings > System Status thấy một trang chỉ đọc gồm các phần: (a) Ứng dụng: phiên bản Backoffice, phiên bản Directus tương thích, phiên bản Node, thời gian đã chạy và tên của instance trả lời; (b) Database: loại, phiên bản, thời gian trả lời, số kết nối đang dùng và còn trống; (c) Migration: số migration của Directus đã chạy trên tổng số bản này biết, migration riêng của Backoffice đã chạy trên tổng số, liệt kê tên cái còn thiếu hoặc cái DB có mà bản này không biết; (d) Index: các index của 030 đang tạo hoặc lỗi kèm thông báo lỗi; (e) Cache: bật hay tắt, loại store, TTL, kết quả ghi đọc thử; (f) Redis: có cấu hình không, thời gian ping; (g) Storage: từng location với kết quả ghi đọc thử; (h) Extensions: số extension đã cài, đang bật, và extension có trong DB nhưng thiếu file. 2. Mỗi phần có nhãn trạng thái ok, cảnh báo, lỗi; đầu trang có một nhãn tổng là mức nặng nhất. 3. Nút Refresh tải lại; trang không tự gọi lại. 4. Trang không hiện giá trị bí mật nào: không biến môi trường, không chuỗi kết nối, không host, user, mật khẩu của DB, Redis, storage, không SECRET, không token. 5. Chỉ admin (admin_access) xem được; người khác không thấy dòng menu và gọi API bị từ chối. 6. Với nhiều replica, trang hiện trạng thái của instance đã trả lời request và ghi rõ tên instance đó. 7. Một phần lỗi hoặc chậm không làm hỏng cả trang: phần đó hiện lỗi, các phần khác vẫn hiện. 8. Khi API là Directus, dòng menu không hiện. API: một route GET dưới /backoffice/ chỉ admin, không vào response cache dùng chung; /server/health và /server/info không đổi. Khác biệt với Directus ghi từ D-224, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-224 route /backoffice/status, Directus 404. Parity: Directus 404; /server/health và /server/info giống Directus như hiện nay. E2E: settings-status.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; docs (033) có trang hướng dẫn mới ở hai ngôn ngữ và route mới trong API supplement. Ngoài phạm vi: nút hành động (xóa cache, chạy lại index, chạy migration, bật tắt extension), gom trạng thái của mọi replica vào một trang, biểu đồ theo thời gian, metric (đã có /metrics), cảnh báo qua email hay thông báo, xem log, xem biến môi trường, trạng thái của Directus chạy cạnh.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Hỏi nếu spec chưa rõ: nhiều replica thì hiện một instance trả lời hay gom mọi instance qua bus (đề xuất một instance kèm tên, gom để sau: cần request/response trên bus và xử lý instance không trả lời); có nút hành động nào không (đề xuất không ở 040, chỉ đọc); phần Database có hiện tên database và host không (đề xuất không: chỉ loại và phiên bản); có hiện số khóa cache và dung lượng Redis không (đề xuất không: đếm khóa trên Redis dùng chung với Directus là thao tác nặng); có hiện flows và lịch chạy không (đề xuất chỉ số flow đang active, không hiện lịch); người không phải admin nhưng có quyền Settings có xem được không (đề xuất không, chỉ admin_access); trang có tự refresh không (đề xuất không, chỉ nút Refresh: mỗi lần gọi là một lần ghi đọc thử storage và cache). Ghi "Clarifications" vào spec; D-224.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-224+)

```text
/speckit.plan Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/server.service.ts (health từ :126 gom testDatabase, testCache, testRateLimiter, testRateLimiterGlobal, testStorage, testEmail ở :158–:163; serverInfo ở :36), apps/api/src/controllers/server.controller.ts, apps/api/src/services/backoffice-sync.service.ts (info ở :152: phiên bản, vendor, danh sách migration đã chạy; checkMigrations của database/validate-migrations), apps/api/src/database/backoffice-migrations/run.ts và index.ts (danh sách tĩnh, bảng backoffice_migrations), apps/api/src/database/migrations/run.ts, apps/api/src/services/backoffice-indexes.service.ts (status creating, ready, failed; dòng creating cũ hơn 1 giờ đọc là failed), apps/api/src/extensions/manager.ts (các map theo source, extension Missing có schema null), apps/api/src/cache.ts, apps/api/src/bus và lock (Redis có hay không), apps/api/src/controllers/backoffice-sync.controller.ts (mẫu route chỉ admin kiêm probe), web: apps/web/src/modules/settings/routes/sync/SyncRoute.vue, composables/use-environment-sync.ts, modules/settings/components/SettingsNavigation.vue, apps/web-e2e/src/settings-parity-ui.spec.ts (phải bỏ dòng menu chỉ có ở Backoffice, bài học 035), apps/web/src/docs/nav.ts. Quyết định kỹ thuật cần ghi ở plan: 1. Route GET /backoffice/status chỉ admin_access (không admin → 403; share, public → 403), res.locals.cache = false, kiêm probe của web (Directus 404). 2. Dạng câu trả lời: { data: { status, instance, sections: { app, database, migrations, indexes, cache, redis, storage, extensions } } }, mỗi section có status ok|warn|error và các trường riêng; ghi đủ trong contracts. 3. Mỗi section chạy độc lập bằng Promise.allSettled với timeout riêng (đề xuất 5 giây); section lỗi trả status error và một thông báo đã lọc (không stack, không chuỗi kết nối: lỗi của driver DB và Redis có thể chứa host và user, nên chỉ trả mã lỗi hoặc câu cố định). 4. Dùng lại, không chép: database, cache, storage lấy từ ServerService.health() rồi ánh xạ sang section (bỏ serviceId = PUBLIC_URL nếu clarify không cho hiện; email và rate limiter: plan quyết định có hiện không); migrations lấy từ code của /backoffice/sync info cộng danh sách tĩnh của hai runner để tính cái thiếu và cái lạ; indexes đọc backoffice_indexes với luật "creating quá 1 giờ" của 030; extensions đọc từ extension manager. 5. Luật mức độ: migration thiếu → error (app vốn không start khi thiếu, nên trường hợp thật là replica cũ trong lúc rolling update: ghi rõ); migration lạ (DB mới hơn bản đang chạy) → warn; index failed → warn; index creating → ok kèm số lượng; cache hoặc storage thử lỗi → error; Redis không cấu hình → ok với ghi chú "một instance"; extension thiếu file → warn. 6. Không trả giá trị nào của env: test duyệt toàn bộ body và khẳng định không chứa giá trị của SECRET, DB_PASSWORD, DB_HOST, DB_USER, REDIS (chuỗi và từng phần), STORAGE_*_SECRET, STORAGE_*_KEY, ADMIN_PASSWORD của môi trường test. 7. instance: tên máy (os.hostname) hoặc tên pod; plan kiểm rằng tên pod không phải thông tin nhạy cảm với admin. 8. Tải: route ghi đọc thử storage và cache như /server/health, nên không tự refresh; không rate limit riêng (chỉ admin). 9. Web: use-system-status.ts (probe một lần, 404 = ẩn menu), StatusRoute.vue ở /settings/status: nhãn tổng, mỗi section một Card với Badge trạng thái (success, warning, error của theme) và danh sách mô tả, nút Refresh, trạng thái loading (skeleton), lỗi tải (BoNotice + Retry), phần lỗi hiện tại chỗ; dòng menu "System Status" trong SettingsNavigation; đọc design-system trước (layout-patterns, component-specs), thiếu recipe thì ghi câu hỏi mở Q kế tiếp chứ không tự chọn; màu trạng thái luôn đi kèm chữ. 10. Parity tests/parity/src/server/status.test.ts (Directus 404 theo D-224; admin 200 với đủ tám section; không admin 403; body không chứa bí mật; /server/health và /server/info: test hiện có vẫn xanh), thêm ca index failed và extension thiếu file bằng fixture có sẵn của 030 và 031; deploy test trên 3 replica: mỗi replica trả tên instance của nó. 11. E2E apps/web-e2e/src/settings-status.spec.ts ở ba cấu hình (proxy-directus: không có dòng menu), allowed-paths thêm route mới, settings-parity-ui.spec.ts bỏ dòng mới. 12. Docs 033: trang guide mới system-status.md (vi và en) thêm vào nav.ts của hai ngôn ngữ, ảnh bằng docs:shots, route mới trong API supplement kèm en.json rồi sync-docs-api.mjs. Kết quả: research.md, data-model.md (dạng câu trả lời), contracts (OpenAPI và luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. security: không giá trị env, chuỗi kết nối, host, user, token, đường dẫn tuyệt đối hay stack trace nào trong body và log của route; thông báo lỗi của driver được lọc; chỉ admin_access; không chạy cho share, public; không vào response cache dùng chung; route không ghi gì ngoài file thử của health. api-compat: /server/health, /server/info, /server/ping không đổi, D-224 ghi đủ trong bảng FR-101, Directus cùng DB không bị ảnh hưởng (không khóa Redis mới, không bảng mới). ux: mỗi trạng thái có chữ đi kèm màu, một section lỗi không che các section khác, bàn phím và screen reader đọc được nhãn trạng thái.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Chia hai lượt: lượt 1 API (service gom tám section + unit test từng section và ca section lỗi hoặc quá giờ, lọc thông báo lỗi, test không lộ bí mật, controller + unit test, parity server/status.test.ts, deploy test trên 3 replica, API supplement của docs, bảng D-224); lượt 2 web (use-system-status, StatusRoute.vue, dòng menu, strings, E2E ba cấu hình, settings-parity-ui, a11y, trang guide vi và en, ảnh docs:shots). Mỗi lượt kết thúc bằng lint, unit, parity liên quan và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Lượt 1: API (GET /backoffice/status chỉ admin, tám section dùng lại ServerService.health, info của sync, backoffice_indexes và extension manager, lọc lỗi, test không lộ bí mật, parity, deploy test, bảng D-224). Comment theo Nguyên tắc IX ("DR"). Route mới phải có mục trong apps/web/src/docs/api/supplement (backoffice.yaml + en.json) cùng commit. Chạy lint, unit API, parity server và deploy liên quan trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE=040-system-status khi chạy script .specify. Lượt 2: Web (use-system-status, trang /settings/status, dòng menu sau probe, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; trang guide system-status vi và en với ảnh docs:shots; cập nhật spec 016/019/030 ghi chú "(040: ...)"; đóng spec (Status, D-224.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                    | Đề xuất                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Làm không                  | Chưa chọn                                                                                |
| Các phần của trang         | Ứng dụng, Database, Migration, Index, Cache, Redis, Storage, Extensions                  |
| Nút hành động              | Không ở 040: trang chỉ đọc                                                               |
| Nhiều replica              | Hiện instance đã trả lời kèm tên; gom mọi instance để sau                                |
| Ai xem được                | Chỉ `admin_access`                                                                       |
| Thông tin nhạy cảm         | Không env, không host, user, chuỗi kết nối; chỉ loại và phiên bản                        |
| Số khóa cache, dung lượng Redis | Không hiện                                                                          |
| Tự refresh                 | Không, chỉ nút Refresh                                                                   |
| `/server/health`           | Giữ nguyên, trang mới gọi lại service của nó                                             |
| Khi API là Directus        | Probe `GET /backoffice/status`; 404 thì ẩn dòng menu                                     |

Ghi chú đưa vào spec và plan 040 (đọc code ngày 2026-12-05, chưa chạy thử):

- `ServerService.health()` (`apps/api/src/services/server.service.ts:126`) gom `testDatabase`, `testCache`,
  `testRateLimiter`, `testRateLimiterGlobal`, `testStorage`, `testEmail` (`:158`–`:163`) theo dạng health check của
  IETF; `releaseId` là phiên bản Directus tương thích, `serviceId` là `PUBLIC_URL`.
- `/backoffice/sync` đã trả thông tin instance (phiên bản Backoffice, phiên bản Directus, vendor, migration đã chạy):
  `backoffice-sync.service.ts:152` (`info`), dùng `checkMigrations` của `database/validate-migrations`.
- Index của 030 có `status` `creating`, `ready`, `failed` và cột `error` trong `backoffice_indexes`; dòng `creating` cũ
  hơn 1 giờ mà không có index hợp lệ đọc là `failed` (CLAUDE.md, mục 030).
- Trang Settings chỉ có ở Backoffice đi sau một probe: `use-environment-sync.ts` và `SettingsNavigation.vue` (032).
- [Unverified] Extension manager có giữ danh sách extension nạp lỗi không: `manager.ts` chỉ thấy ghi log khi nạp lỗi
  (`:1167`–`:1174`, `EXTENSION_MUST_LOAD`); nếu không giữ thì phần Extensions chỉ hiện số đã cài, đang bật và dòng
  thiếu file (`schema: null`), không sửa manager.
- [Unverified] App có start được khi thiếu migration không (022 ghi "checked at start"): plan đọc lại để đặt đúng mức
  cho phần Migration.
- [Unverified] Thông báo lỗi của Knex và ioredis có chứa host, user hay không: plan thử bằng một kết nối sai rồi mới
  quyết định cách lọc.

---

## 7. Phần chung của `/speckit.plan`

Phần chung dưới đây đã chép vào khối `/speckit.plan` của từng feature ở mục 6. Sửa ở đây thì chép lại vào mục 6.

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
- **Mỗi feature làm xong** thì chạy test đối chiếu, rồi merge branch trước khi sang feature sau.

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
