# Triển khai Backoffice

Tài liệu vận hành của feature 019 (`specs/019-deployment-packaging/`). Backoffice gồm hai image:

| Image                     | Nội dung                                              | Cổng | User                                |
| ------------------------- | ----------------------------------------------------- | ---- | ----------------------------------- |
| `hiennd23/backoffice-api` | API (BE), thay được image `directus/directus:11.17.4` | 8055 | `node` (1000:1000), PID 1 là `tini` |
| `hiennd23/backoffice-web` | App quản trị ở `/admin` (FE, nginx)                   | 8080 | `backoffice` (1001:1001)            |

Build tại máy (linux/amd64, qua `@nx-tools/nx-container`):

```bash
pnpm nx run deploy:container # cả hai image (project deploy, target container)
pnpm nx run api:container    # chỉ API
pnpm nx run web:container    # chỉ web
```

Image được gắn tag `hiennd23/backoffice-<app>:local` (compose của parity dùng) và `:latest`; lệnh không tự push lên
Docker Hub. Muốn push thì đăng nhập (`docker login`) rồi đặt `INPUT_API_PUSH=true` / `INPUT_WEB_PUSH=true` cho lệnh trên
(D-134).

Mục lục: [Thay image Directus bằng Backoffice](#thay-image-directus-bằng-backoffice) ·
[Cập nhật lên image 2026-12-29](#cập-nhật-lên-image-2026-12-29-d-254d-272) ·
[CSP của app quản trị](#csp-của-app-quản-trị) · [Máy dev](#máy-dev-deploycompose) ·
[Env Directus bắt buộc](#env-directus-bắt-buộc-khi-chạy-nhiều-instance) · [Tắt máy an toàn](#tắt-máy-an-toàn) ·
[Chạy cạnh Directus: hai domain](#chạy-cạnh-directus-hai-domain) · [Kubernetes](#kubernetes-deployhelmbackoffice) ·
[Chuyển từ chung domain](#chuyển-từ-chung-domain-sang-domain-riêng) · [Chạy độc lập](#chạy-độc-lập-không-directus) ·
[Lệnh CLI](#lệnh-cli)

## Thay image Directus bằng Backoffice

Trong một service Directus đang chạy (compose hoặc Deployment Kubernetes), chỉ đổi `image:` thành
`hiennd23/backoffice-api:<tag>`. Env, cổng 8055 và probe giữ nguyên; image Backoffice dùng cùng uid/gid 1000, cùng cách
đọc env, `.env`, `CONFIG_PATH`, hậu tố `_FILE`. Thư mục làm việc là `/backoffice` (D-174, owner 2026-10-24), không phải
`/directus`: volume mount của service phải dời theo (`/directus/uploads` → `/backoffice/uploads`, `/directus/database` →
`/backoffice/database`, `/directus/extensions` → `/backoffice/extensions`, `/directus/migrations` →
`/backoffice/migrations`), vì đường dẫn tương đối của env (`STORAGE_LOCAL_ROOT=./uploads`, `EXTENSIONS_PATH`,
`MIGRATIONS_PATH`) tính từ `/backoffice`. Đường dẫn tuyệt đối trong env (ví dụ `DB_FILENAME=/directus/database/x.db`)
thì mount đúng đường đó. Storage S3/MinIO không cần dời gì.

Service đã đổi image là một bản Backoffice: nó phục vụ domain Backoffice (mục "Chạy cạnh Directus: hai domain") với
`PUBLIC_URL` riêng của domain đó, không nằm trong pool của domain Directus (spec 026, Q7).

Giới hạn (FR-024):

- Image Backoffice chạy `node cli.js bootstrap` rồi `node cli.js start` như image Directus (021): DB Postgres hoặc
  SQLite trống thì tự cài (seed, 101 migration, admin từ `ADMIN_*`), DB đã cài thì chạy migration còn thiếu.
  MySQL/MariaDB, MSSQL, Oracle, CockroachDB: DB do image Directus cài và migrate, Backoffice bỏ qua bước này (D-145).
  Gặp migration lạ (không thuộc Directus 11.17.4 và không có trong `MIGRATIONS_PATH`) thì `start` dừng và báo version
  nào lệch.
- Đổi image nâng DB lên schema của Directus 11.17.4: mọi node Directus còn chạy trên DB đó phải là 11.17.4.
- Bỏ mọi ghi đè `command`/`args` gọi CLI Directus (ví dụ `npx directus bootstrap && pm2-runtime ...`): CMD của image đã
  làm việc đó. Trên Kubernetes, ghi đè `command` còn bỏ qua `tini` (ENTRYPOINT của image).
- Extension đã build cho Directus 11.17.4 chạy trên Backoffice, trừ loại `theme` (spec 020): xem mục
  [Extensions](#extensions-spec-020).
- `SERVE_APP=true` chỉ gây một dòng cảnh báo: app quản trị chạy ở image web. Các biến `PM2_*` không có tác dụng (không
  phải biến của Directus, chỉ PM2 trong image Directus đọc): muốn thêm tiến trình thì tăng số replica.

## Cập nhật lên image 2026-12-29 (D-254..D-272)

Image build từ commit `5b231227` (2026-12-29) hoặc mới hơn siết một số luật của API. Đợt này không có migration hay biến
môi trường mới, và Directus chạy cạnh không phải đổi gì. Trước khi cập nhật, xem các điểm sau, vì flow, tích hợp hoặc
quyền đang dùng có thể chạy khác:

- **Flow chạy tay** (`/flows/trigger/<id>`) trả `403` khi người gọi chưa đăng nhập (D-256). Trang công khai đang gọi
  flow chạy tay thì đổi trigger sang webhook.
- **Bước `item-update`, `item-delete`** không có khóa và không có `query` thì không làm gì (D-263). Flow cần sửa hoặc
  xóa mọi item thì đặt `query` là `{ "limit": -1 }`.
- **Bước ghi dữ liệu trên collection hệ thống** theo luật của API (D-264). Ví dụ flow tạo user với mật khẩu không đạt
  password policy hoặc email không hợp lệ thì đi theo nhánh lỗi.
- **Quyền và filter có `_some`, `_none`** với từ hai điều kiện áp đủ mọi điều kiện (D-270). User có thể thấy và sửa được
  ít item hơn trước: kiểm lại các policy dùng hai toán tử này.
- **`GET /settings`**: user không phải admin chỉ đọc được các field app cần, hỏi field khác trả `403` (D-262). Tích hợp
  cần field khác thì thêm quyền Read trên `directus_settings`. Policy có app access tạo trước bản này vẫn giữ dòng đọc
  mọi field của `directus_settings`; sửa hoặc xóa dòng đó nếu không muốn.
- **`/utils/hash/generate`, `/utils/hash/verify`** cần đăng nhập (D-254).
- **GraphQL**: số field sau khi mở hết các fragment tối đa bằng `GRAPHQL_QUERY_TOKEN_LIMIT`; đăng nhập và các mutation
  mở cho người chưa đăng nhập mỗi tên một lần trong một request (D-255). Vượt thì trả `400`.
- **`/assets`**: ảnh kết quả có quá `ASSETS_TRANSFORM_IMAGE_MAX_DIMENSION` bình phương điểm ảnh trả `400` (D-259). Ảnh
  của file có tên tự đặt trên storage được tạo lại dưới tên mới (D-272); ảnh tên cũ ở lại tới khi file được xóa, đổi tên
  hoặc thay nội dung. Xóa file đó qua Directus để lại ảnh do Backoffice tạo, chỉ tốn chỗ.

Các thay đổi nhỏ hơn: bảng "Khác biệt so với Directus" trong `specs/*/spec.md`, tìm theo mã D.

## CSP của app quản trị

Container web gửi đúng header `Content-Security-Policy` mà Directus 11.17.4 gửi cho `/admin`, sinh lúc khởi động từ các
biến `CONTENT_SECURITY_POLICY_DIRECTIVES__*` và `CONTENT_SECURITY_POLICY_USE_DEFAULTS` của env chung
(`apps/web/docker/csp.awk`). Quy tắc giống Directus:

- Giá trị danh sách (`array:a,b` hoặc `a,b`) gộp **theo vị trí** với danh sách của Directus: muốn thêm một nguồn vào
  `img-src` phải liệt kê lại cả năm nguồn của Directus rồi mới tới nguồn mới.
- Giá trị `false` làm Directus không khởi động; container web bỏ biến đó và ghi cảnh báo.
- Các biến `CONTENT_SECURITY_POLICY_*` khác (`REPORT_ONLY`...) bị bỏ qua, có cảnh báo.

App ở origin khác API (không phải bố cục cạnh Directus, nơi FE và BE cùng domain Backoffice): thêm origin của API vào
`connect-src`, `img-src`, `media-src`, ví dụ
`CONTENT_SECURITY_POLICY_DIRECTIVES__CONNECT_SRC=array:'self',https://*,wss://*,https://api.example.com`.

Live preview (khung xem trang ở trang item) mở một site khác trong iframe: thêm site đó vào `frame-src`, ví dụ
`CONTENT_SECURITY_POLICY_DIRECTIVES__FRAME_SRC=https://preview.example.com`. Directus cũng cần đúng biến này.

## Máy dev (`deploy/compose`)

Chỉ cần Docker. Directus 11.17.4, BE (mặc định 2 replica), FE, Postgres, Redis, MinIO (S3) và một load balancer nginx
non-root với hai domain (cổng): Directus ở 8090, Backoffice ở 8091 (spec 026). Mọi service dùng chung một file `.env`
(Directus và BE đọc nguyên file này, chỉ khác image); hai service Backoffice chỉ đặt riêng `PUBLIC_URL`.

```bash
cd deploy/compose
./init-env.sh
docker compose up -d --wait
```

| Cổng trên máy | Dịch vụ                                                                              |
| ------------- | ------------------------------------------------------------------------------------ |
| 8090          | domain Directus qua load balancer: mọi path tới Directus (Directus app ở `/admin`)   |
| 8091          | domain Backoffice qua load balancer: `/admin` vào FE, còn lại chỉ vào các replica BE |
| 8095          | Directus gọi thẳng                                                                   |
| ngẫu nhiên    | mỗi replica BE: `docker compose port --index <i> backoffice-api 8055`                |

- Số replica: `BACKOFFICE_REPLICAS=3 docker compose up -d --wait`. Tag image: `BACKOFFICE_TAG=local` (mặc định
  `latest`).
- Log: `docker compose logs -f backoffice-api`; log truy cập của `lb` có cột upstream (`$upstream_addr`).
- Tắt: `docker compose down`; xóa cả dữ liệu: `docker compose down -v`.
- Test chấp nhận (BE 3 replica + 1 Directus): `pnpm nx run parity-tests:deploy`.

## Env Directus bắt buộc khi chạy nhiều instance

Áp cho cấu hình chung (`.env`, ConfigMap, Secret) mà mọi instance Directus và Backoffice cùng đọc (bảng của spec 019,
kiểm trong source Directus 11.17.4). Chart dừng cài khi thiếu một biến "Bắt buộc" (FR-053); BE vẫn khởi động với cấu
hình thiếu (cảnh báo một instance của 001 chưa có `SYNCHRONIZATION_STORE`).

**Bắt buộc** (thiếu thì hệ thống nhiều instance chạy sai):

| Biến                                                                                                      | Giá trị cần                                                | Mặc định Directus                                | Thiếu thì sao                                                                                                                   | Nguồn                                                                                                        |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `DB_CLIENT` + `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USER`, `DB_PASSWORD` (hoặc `DB_CONNECTION_STRING`) | cùng một DB thật cho mọi instance                          | image đặt `sqlite3` với file trong container     | mỗi container một DB riêng                                                                                                      | `apps/api/Dockerfile`, `directus/Dockerfile`                                                                 |
| `SECRET`                                                                                                  | một chuỗi cố định, giống nhau ở mọi instance               | không có; mỗi process tự sinh ngẫu nhiên         | token do instance này cấp bị instance kia từ chối                                                                               | `directus/api/src/utils/get-secret.ts:13-18`                                                                 |
| `REDIS` (hoặc `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`...)                                            | trỏ cùng một Redis                                         | không có                                         | bus xóa cache schema/quyền và lock chỉ chạy trong từng process                                                                  | `directus/api/src/bus/lib/use-bus.ts:18`, `lock/lib/use-lock.ts:17`, `redis/utils/redis-config-available.ts` |
| `REDIS_ENABLED` (nếu có đặt)                                                                              | `true`                                                     | không có                                         | có đặt mà khác `true` thì Redis bị tắt dù có `REDIS`                                                                            | như trên                                                                                                     |
| `CACHE_STORE`                                                                                             | `redis`                                                    | `memory`                                         | cache hệ thống và lock cache riêng từng instance (kể cả khi `CACHE_ENABLED=false`)                                              | `directus/api/src/cache.ts:62-84`                                                                            |
| `RATE_LIMITER_STORE`                                                                                      | `redis`                                                    | `memory`                                         | bộ đếm lần đăng nhập (ngưỡng là setting `auth_login_attempts`) đếm riêng từng instance (kể cả khi `RATE_LIMITER_ENABLED=false`) | `directus/api/src/services/authentication.ts:34,137-149`                                                     |
| `SYNCHRONIZATION_STORE`                                                                                   | `redis`                                                    | không có (dùng bộ nhớ process)                   | flow theo lịch, job dọn TUS, retention chạy trên mọi instance                                                                   | `directus/api/src/synchronization.ts:20`                                                                     |
| `STORAGE_LOCATIONS` + `STORAGE_<LOCATION>_DRIVER` và khóa của driver                                      | `s3` (hoặc `local` trên volume `ReadWriteMany` dùng chung) | `local`                                          | mỗi container thấy file khác nhau                                                                                               | Nguyên tắc VII                                                                                               |
| `EXTENSIONS_LOCATION` (spec 020)                                                                          | một location của `STORAGE_LOCATIONS` (vd `s3`)             | không có (đọc `EXTENSIONS_PATH` trong container) | mỗi node nạp bộ extension riêng; cài ở một node, node khác không thấy                                                           | `directus/api/src/extensions/lib/sync/sync.ts`                                                               |

**Bắt buộc theo tình huống**:

| Biến                                                                   | Khi nào                                                                                                               | Giá trị cần                                                                                                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_URL`                                                           | dùng SSO, share, link mời; chạy cạnh Directus                                                                         | URL thật của domain (mặc định `/`); cạnh Directus: bản Backoffice đặt riêng URL domain của nó (spec 026 FR-003)                           |
| `TUS_ENABLED`                                                          | muốn upload TUS (mặc định `false`)                                                                                    | `true`; cần thêm `REDIS` và storage dùng chung                                                                                            |
| `REFRESH_TOKEN_COOKIE_DOMAIN`, `SESSION_COOKIE_DOMAIN`                 | chạy cạnh Directus (hai domain)                                                                                       | không đặt, hoặc domain cha phủ cả hai domain (FR-076)                                                                                     |
| `AUTH_<PROVIDER>_REDIRECT_ALLOW_LIST`, `AUTH_ALLOWED_PUBLIC_URLS`      | SSO khi chạy cạnh Directus                                                                                            | thêm URL của domain Backoffice                                                                                                            |
| `AWS_REQUEST_CHECKSUM_CALCULATION`, `AWS_RESPONSE_CHECKSUM_VALIDATION` | storage S3 không phải AWS/MinIO (vd Ceph RGW) từ chối checksum trailer: chunk TUS trả 500 `XAmzContentSHA256Mismatch` | `WHEN_REQUIRED` (mặc định `WHEN_SUPPORTED` của `@aws-sdk/client-s3` 3.928.0 gửi `UploadPart` stream dạng `aws-chunked` + `x-amz-trailer`) |

**Khuyến nghị**:

| Biến                                | Giá trị                                                     | Lý do                                                                                              |
| ----------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `WEBSOCKETS_ENABLED`                | `false` (mặc định)                                          | Backoffice không có `/websocket` (Nguyên tắc XI); bật ở Directus chỉ có tác dụng ở domain Directus |
| `CACHE_ENABLED`, `CACHE_AUTO_PURGE` | tùy; compose đặt `true`                                     | response cache dùng chung qua `CACHE_STORE=redis`                                                  |
| `SERVER_SHUTDOWN_TIMEOUT`           | lớn hơn request dài nhất cần giữ khi tắt (mặc định 1000 ms) | FR-033, edge case request dài                                                                      |
| `IP_TRUST_PROXY`                    | giữ mặc định `true`                                         | đứng sau load balancer (FR-051)                                                                    |

Tự kiểm khi không dùng Helm:

```bash
# compose
grep -E '^(REDIS|CACHE_STORE|RATE_LIMITER_STORE|SYNCHRONIZATION_STORE|SECRET|DB_CLIENT|STORAGE_|EXTENSIONS_LOCATION)' .env
# Kubernetes
kubectl get configmap <tên> -o yaml | grep -E 'REDIS|_STORE|DB_CLIENT|STORAGE_|EXTENSIONS_LOCATION'
kubectl get secret <tên> -o jsonpath='{.data.SECRET}' | base64 -d | wc -c
```

## Import file từ URL (D-236)

Từ 2026-12-16 Backoffice tắt import file từ URL theo mặc định: app ẩn mục nhập từ URL, `POST /files/import` và GraphQL
`import_file` trả `403`. Muốn dùng lại như trước thì đặt ở env của Backoffice rồi khởi động lại:

```
BACKOFFICE_FILES_IMPORT_URL_ENABLED=true
```

Khi bật, máy chủ tự gọi tới địa chỉ người dùng nhập: đặt thêm `IMPORT_IP_DENY_LIST` để chặn các dải mạng nội bộ (mặc định
chỉ chặn địa chỉ của chính máy và `169.254.169.254`). Directus chạy cạnh không đọc biến này nên vẫn import được từ URL.
Extension phía server gọi thẳng `FilesService.importOne` không bị chặn.

## Tên metric (D-238)

Từ 2026-12-21 metric của Backoffice có tiền tố `backoffice_` (ví dụ `backoffice_db_pg_connection_errors`), Directus là
`directus_`; key và file kiểm tra khi sinh metric là `backoffice-metric-<uuid>`, `backoffice-metric-file`. Dashboard
hoặc cảnh báo Prometheus đang truy vấn `directus_*` sẽ không thấy các instance Backoffice nữa. Muốn giữ tên cũ thì đặt
ở env của Backoffice:

```
METRICS_NAME_PREFIX=directus_
```

## Custom API (spec 042)

Endpoint do admin định nghĩa bằng câu SQL (`/api/*`, quản lý ở `/backoffice/custom-apis`) tắt theo mặc định. Bật ở env của
mọi replica Backoffice rồi khởi động lại:

```
BACKOFFICE_CUSTOM_API_ENABLED=true
```

Chỉ chạy trên Postgres, MySQL, SQLite; database khác trả `503` ở route quản lý. Khi bật, admin đọc và ghi thẳng database
qua câu SQL, bỏ qua permission engine, flow, activity, revision; ở môi trường `MARKETPLACE_TRUST=sandbox` đây là mức quyền
mới cho admin. Extension endpoint tên `api` không gọi được khi cờ bật. Timeout của endpoint dài hơn timeout của load
balancer (`proxy_read_timeout 300s` ở `deploy/compose/lb`) thì người gọi mất kết nối trước. Directus chạy cạnh không đọc
biến này và trả 404 cho các route đó.

**Role database.** Ở production, `DB_USER` nên là một role Postgres không phải superuser nhưng là chủ của database. Câu SQL
của endpoint chạy bằng role này, nên với superuser nó đọc được file của máy database (`pg_read_file`) và catalog của
server; danh sách tên bị từ chối khi lưu chỉ là chốt chống sơ suất. `deploy/compose` là cấu hình cho máy dev: `DB_USER` ở
đó là `POSTGRES_USER`, tức superuser. Tạo role và database trước lần chạy đầu, bằng tài khoản quản trị:

```sql
CREATE ROLE backoffice LOGIN PASSWORD '<mật khẩu>';
CREATE DATABASE backoffice OWNER backoffice;
```

Đo trên Postgres 16: role này bị từ chối `pg_read_file` và `SET ROLE` sang superuser, và vẫn tự tạo được `pg_trgm` (index
của collection). PostGIS (field geometry) thì superuser phải chạy `CREATE EXTENSION postgis;` một lần trong database đó.
Database đang chạy bằng superuser thì phải đổi chủ của database, schema và mọi bảng, sequence sang role mới trước khi đổi
`DB_USER`; Directus dùng chung `DB_USER` nên đổi cùng lúc.

## Extensions (spec 020)

Backoffice nạp cùng extension đã build cho Directus 11.17.4 (trừ `theme`): hook, endpoint, operation chạy trong API mới,
interface, display, layout, module, panel trong app web mới.

- **Nhiều replica**: mọi node, Directus lẫn Backoffice, đặt cùng `EXTENSIONS_PATH` (mặc định `./extensions`) và cùng
  `EXTENSIONS_LOCATION` (vd `s3`, prefix `extensions/` trong bucket). Mỗi node sync từ storage lúc khởi động (pod chỉ
  ready sau khi sync và nạp xong) và khi có thông báo trên kênh bus `extensions.reload`. Chart dừng cài và nâng cấp khi
  nhiều replica (hoặc HPA) mà `EXTENSIONS_LOCATION` rỗng, trừ khi `extensions.inImage=true`.
- **Một máy, không MinIO cho extension**:
  `docker compose -f docker-compose.yml -f docker-compose.shared-extensions.yml up -d --wait` gắn chung volume
  `extensions` vào `/directus/extensions` của Directus và `/backoffice/extensions` của mọi replica Backoffice, để
  `EXTENSIONS_LOCATION` rỗng (không node nào sync, cài/gỡ ghi thẳng vào volume, nạp lại qua bus). Không dùng cho nhiều
  máy hay Kubernetes.
- **Cài**: Settings > Marketplace của app web mới hoặc của Directus app (cùng bảng `directus_extensions`, cùng storage);
  cài ở một node thì node khác thấy trong vài giây.
- **Nguồn `module`**: khai báo gói extension trong `dependencies` của `apps/api/package.json`, build lại image API.
- **Đóng sẵn vào image**: image dẫn xuất chép extension vào `/backoffice/extensions`, đặt `extensions.inImage=true`,
  không dùng marketplace (bản cài sẽ không tới các pod khác).
- **Nâng cấp từ 019**: đặt `EXTENSIONS_LOCATION` trong ConfigMap/`.env` dùng chung (hoặc `extensions.inImage=true`)
  trước `helm upgrade`; compose: thêm `EXTENSIONS_LOCATION=s3` vào `.env`.
- **Chunk app extension**: `/extensions/sources/*` ở domain Backoffice do BE trả (chunk giữ bare specifier cho import
  map, D-137), ở domain Directus do Directus trả; không cần route riêng (spec 026).
- **Extension làm crash**: tắt nó rồi khởi động lại các node:
  `UPDATE directus_extensions SET enabled = false WHERE folder = '<thư mục>';` (hoặc xóa thư mục trên storage), rồi
  `kubectl rollout restart deployment/<release>-api` / `docker compose up -d --force-recreate backoffice-api directus`.
- **Node lệch bộ extension** (một node lỡ thông báo reload, R-65): `PATCH` bật tắt một extension bất kỳ (mọi node sync
  lại) hoặc rollout restart.
- Không bật `EXTENSIONS_AUTO_RELOAD` khi chạy nhiều instance (theo dõi thư mục cục bộ, không qua storage chung); mỗi
  container một process (khóa sync theo máy).

### Tải extension lên (spec 031)

Admin cài một extension bằng file `.tgz` do `npm pack` tạo (Settings > Extensions > Upload extension, hoặc
`POST /backoffice/extensions/upload` dạng multipart). Directus không có đường này (404).

- **Mã tùy ý**: gói không bật sandbox chạy trong tiến trình API với quyền của tiến trình. Chỉ admin tải được; chỉ tải
  gói tin cậy. `MARKETPLACE_TRUST=sandbox` (mặc định) từ chối mọi gói có phần API (hook, endpoint, operation, bundle có
  entry API) không bật sandbox; gói chỉ có phần app (interface, display, layout, module, panel) vẫn được nhận. Bundle
  không có tùy chọn sandbox, nên bundle có entry API chỉ cài được khi `MARKETPLACE_TRUST=all`.
- **Kích thước**: `FILES_MAX_UPLOAD_SIZE` giới hạn file tải lên (413 khi vượt); không đặt là không giới hạn. Không có
  giới hạn sau khi giải nén: gói nhỏ có thể nở ra lớn trong `TEMP_PATH`.
- **Nhiều replica**: gói được chép vào `<EXTENSIONS_PATH>/.upload/<id>/` của `EXTENSIONS_LOCATION` rồi mọi replica sync
  qua kênh `extensions.reload`; không có `EXTENSIONS_LOCATION` thì chỉ replica nhận request có gói.
- **Cạnh Directus**: `.upload` là thư mục ẩn, Directus không quét; dòng `directus_extensions` có `source = 'upload'`,
  Directus liệt kê nó ở nhóm Missing và không chạy gói.
- **Trùng tên, nâng cấp**: gói cùng `name` với một extension đã cài bị từ chối (400); đổi phiên bản = gỡ rồi tải lên.
  `host` khác major của Directus 11 chỉ ghi một dòng cảnh báo khi nạp.
- **Gỡ tay**: xóa `<EXTENSIONS_PATH>/.upload/<id>/` trên storage (và `<TEMP_PATH>/extensions/.upload/<id>/` của từng
  replica nếu có `EXTENSIONS_LOCATION`), xóa dòng `directus_extensions` có `id` đó và các dòng `bundle = <id>`, rồi khởi
  động lại hoặc chờ lần reload.

### Đồng bộ cấu hình giữa các môi trường (spec 032)

Settings > Đồng bộ môi trường (và `POST /backoffice/sync/diff`, `/apply`) kéo cấu hình của một Backoffice khác vào
Backoffice đang đứng: data model, flow, role, policy, permission (gồm quyền import/export), settings, bản dịch, preset
global, dashboard, index, thư mục, trạng thái bật/tắt extension. Chỉ admin; chỉ chiều kéo; không lưu URL, token hay lịch
sử. Cần biết khi vận hành:

- Hai môi trường phải chạy **cùng phiên bản Backoffice** và cùng danh sách migration (kể cả migration riêng trong
  `MIGRATIONS_PATH`); lệch thì bị từ chối trước khi đọc dữ liệu.
- Máy chủ đích gọi tới URL nguồn qua mạng. `IMPORT_IP_DENY_LIST` (mặc định `0.0.0.0,169.254.169.254`) áp cho URL này;
  mục `0.0.0.0` chặn mọi địa chỉ của chính máy (một Backoffice không kéo được từ chính nó qua `localhost`). Không theo
  chuyển hướng; mỗi lần gọi chờ tối đa 30 giây và nhận tối đa 100 MB.
- Token admin của nguồn đi qua trình duyệt và máy chủ đích ở mỗi lượt: dùng một static token riêng cho việc này, đổi khi
  không cần nữa; dùng URL `https` (http chỉ trong mạng nội bộ tin cậy). Token và URL không vào log, activity hay revision.
- Flow giữ `status` của nguồn: flow đang bật chạy ngay ở đích. Đặt URL, khóa riêng từng môi trường trong biến môi trường
  có trong `FLOWS_ENV_ALLOW_LIST` và dùng `{{$env.TEN_BIEN}}` trong flow, để cùng một flow chạy đúng ở mọi nơi.
- Xóa role làm user của role đó bị đình chỉ và mất role; xóa collection là mất dữ liệu; role và policy có quyền admin ở
  đích không xóa được qua đồng bộ.
- Một lượt áp dụng chạy trong một transaction (trên Postgres gồm cả thay đổi cấu trúc bảng); lỗi thì hoàn tác hết. Index
  được tạo và xóa sau cùng, ngoài phần hoàn tác. Mỗi lúc một lượt trên một môi trường (khóa Redis
  `backoffice-sync-apply`); lượt thứ hai chờ khoảng 5 giây rồi nhận lỗi.
- Bảng bị đổi cấu trúc bị khóa tới khi lượt áp dụng commit: nên áp dụng thay đổi data model lớn ngoài giờ cao điểm.

## Tắt máy an toàn

Khi nhận SIGTERM, BE theo trình tự của 001: `/server/health` chuyển `error`, ngừng nhận kết nối mới, chờ request dở tối
đa `SERVER_SHUTDOWN_TIMEOUT` (mặc định 1000 ms), đóng DB, Redis và job theo lịch, rồi thoát mã 143 (`tini` là PID 1 nên
mã này về tới Docker và Kubernetes).

Khoảng trễ để load balancer gỡ replica ra trước khi nó ngừng nhận nằm ở cấu hình triển khai, không phải env:

- Kubernetes: `preStop` `sleep` (chart: `api.shutdownDelaySeconds`, mặc định 10) và `terminationGracePeriodSeconds` (mặc
  định 30).
- Compose: `lb` không giữ keepalive tới upstream, chuyển request chưa gửi được sang replica khác
  (`proxy_next_upstream error timeout http_503`; với 503 chỉ request idempotent như mặc định nginx, cho replica vừa bật
  lại còn đang "nguội" bị pressure limiter từ chối), cắt nhanh kết nối tới IP của replica đã dừng
  (`proxy_connect_timeout 1s`), không loại server sau lỗi (`max_fails=0`) và chọn lại một lần khi chính nginx sinh
  502/504 (`error_page ... @retry`, lúc DNS chưa kịp bỏ IP của replica đã dừng); `stop_grace_period: 30s`. Vì có
  `@retry`, `lb` đệm body của request (mặc định của nginx, từ 2026-12-25): body được ghi tạm ra đĩa của `lb` rồi mới
  chuyển tới replica. Khi không đệm, lần gửi lại chỉ mang phần body nginx đã đọc và replica chờ phần còn lại tới hết
  `proxy_read_timeout` (một chunk TUS sau khi replica dừng, CI 51759052343).

Thời hạn tắt máy phải lớn hơn khoảng trễ + `SERVER_SHUTDOWN_TIMEOUT` + thời gian đóng kết nối. Request dài hơn
`SERVER_SHUTDOWN_TIMEOUT` (export lớn, chunk TUS chậm) bị cắt khi tắt replica, giống Directus: tăng biến này trong cấu
hình chung nếu cần. Client TUS tiếp tục được từ offset ở instance khác.

## Chạy cạnh Directus: hai domain

Khi Backoffice chạy cạnh Directus (chung DB, Redis, storage, cùng `.env`/ConfigMap/Secret), Backoffice ở domain riêng
(ví dụ `backoffice.example.com`); Directus giữ domain, `/admin`, Deployment, Service, Ingress của nó và không bao giờ
nằm trong pool API của Backoffice (spec 026, Nguyên tắc VII 3.3.0). Đây là bố cục duy nhất khi có Directus; chế độ chung
domain của 019 đã bỏ (bản cài cũ: mục "Chuyển từ chung domain sang domain riêng"). Thay đổi ở bản này hiện ngay ở bản
kia.

Bản Backoffice chỉ đặt riêng **một** biến: `PUBLIC_URL` = URL của domain Backoffice (Nguyên tắc VIII 3.3.0). Directus
dùng `PUBLIC_URL` cho `Location` của TUS, link share và mời, callback SSO, `<base href>` của app; giữ giá trị của
Directus thì các URL này trỏ sai domain. Vì hai app khác `PUBLIC_URL`, link trong thông báo mention, link mời,
`Location` TUS và callback SSO mang domain của app nhận request; cả hai domain đều hợp lệ.

- Compose: `docker compose up -d --wait` (mặc định; Directus ở 8090, Backoffice ở 8091, mục "Máy dev"). Trên
  `localhost`, cookie không tách theo cổng nên hai bản dùng chung cookie khi dev (vô hại: cùng `SECRET`).
- Kubernetes: `ingress.host` và `domain.publicUrl` bắt buộc (mục "Kubernetes"); thiếu thì chart dừng.

**Cookie domain.** `REFRESH_TOKEN_COOKIE_DOMAIN`, `SESSION_COOKIE_DOMAIN` không bị đặt riêng. Nếu cấu hình chung có đặt
mà giá trị không phủ host Backoffice (ví dụ `cms.example.com` với host `backoffice.example.com`), trình duyệt bỏ cookie
đăng nhập của Backoffice. Chart dừng cài và báo; sửa env Directus: bỏ biến, hoặc đặt domain cha phủ cả hai (ví dụ
`example.com`). Tự kiểm khi không dùng Helm:

```bash
kubectl get configmap,secret <tên> -o yaml | grep COOKIE_DOMAIN
```

**SSO.** IdP phải có callback của domain Backoffice; thêm URL domain Backoffice vào
`AUTH_<PROVIDER>_REDIRECT_ALLOW_LIST` (và `AUTH_ALLOWED_PUBLIC_URLS` nếu dùng) trong cấu hình chung: thêm giá trị vào
biến đã có, không thêm biến mới.

**Phiên.** Phiên đăng nhập không chia sẻ giữa hai domain (cookie theo host); cả hai phiên cùng nằm trong
`directus_sessions` và cùng hợp lệ.

**Cache.** Khóa response cache của Directus không chứa host, nên `/server/specs/oas` (URL theo host) đã cache ở domain
này có thể được trả ở domain kia, giống hai bản Directus khác domain dùng chung Redis.

## Passkey (spec 029)

User local (`provider = default`) đăng nhập app Backoffice bằng passkey (WebAuthn): Touch ID, Windows Hello, khóa FIDO,
trình quản lý mật khẩu. Không có biến môi trường mới.

- **`PUBLIC_URL` quyết định domain của passkey.** RP ID là hostname của `PUBLIC_URL` (không cổng, không đường dẫn), và
  chỉ origin của `PUBLIC_URL` được nhận. `PUBLIC_URL` tương đối (`/`, mặc định) hoặc host là địa chỉ IP thì passkey tắt:
  mọi route passkey trả 404, app web không hiện nút, log khởi động có dòng `Passkey login is disabled: ...`.
- **Đổi domain là đăng ký lại.** Passkey đã đăng ký gắn với hostname cũ; đổi `PUBLIC_URL` sang domain khác thì không
  đăng nhập được bằng chúng nữa (dòng cũ vẫn nằm trong `backoffice_passkeys`, user hoặc admin xóa). Báo người dùng trước.
- **HTTPS.** Trình duyệt chỉ cho WebAuthn trên HTTPS, trừ `localhost`.
- **App web ở hostname khác API** (chế độ CORS): passkey không dùng được ở đó (trình duyệt chỉ cho RP ID là hostname của
  trang); bố cục chuẩn (026) đặt app web và API cùng domain.
- **Nhiều replica:** challenge (5 phút, một lần) nằm trong Redis (`backoffice:passkey:*`) nên lấy ở replica này, xác minh
  ở replica kia được. Không có Redis thì challenge nằm trong bộ nhớ từng process: chỉ dùng được với một instance.
- **Directus chạy cạnh:** phiên do passkey tạo là phiên thường trong `directus_sessions` (cột `bo_passkey = true`);
  Directus app dùng cùng phiên vẫn bắt cài TFA với role bắt buộc TFA (app Backoffice thì không, D-207.3, D-207.5).

## Kubernetes (`deploy/helm/backoffice`)

Chart tạo Deployment, Service cho BE và FE, Ingress trên domain Backoffice, HPA cho BE. Chart không khai báo biến
Directus nào: pod đọc nguyên ConfigMap và Secret mà Deployment Directus đang dùng (`envFrom`; FE chỉ đọc ConfigMap).

```bash
helm install backoffice deploy/helm/backoffice \
  --set directus.configMap=directus-config \
  --set directus.secret=directus-secret \
  --set ingress.host=backoffice.example.com \
  --set domain.publicUrl=https://backoffice.example.com
```

Không dùng Helm: `helm template ... > manifests.yaml` rồi `kubectl apply -f manifests.yaml` (khi đó không có bước kiểm
cấu hình của chart: tự kiểm theo mục "Ràng buộc khi chạy nhiều instance").

| Value                                                               | Mặc định                    | Ý nghĩa                                                                                        |
| ------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| `directus.configMap`, `directus.secret`                             | (bắt buộc)                  | ConfigMap, Secret của Directus                                                                 |
| `api.autoscaling.*`                                                 | bật, 2–10 replica, CPU 70 % | HPA `autoscaling/v2` (cần metrics-server)                                                      |
| `api.shutdownDelaySeconds`, `api.terminationGracePeriodSeconds`     | 10, 30                      | `preStop` và thời hạn tắt máy                                                                  |
| `uploads.existingClaim`                                             | rỗng                        | PVC `ReadWriteMany` có sẵn cho storage `local`, mount ở `/backoffice/uploads`                  |
| `ingress.host`, `.className`, `.tls`, `.annotations`, `.extraPaths` |                             | Ingress trên domain Backoffice; `extraPaths` tới Service khác trong namespace (không Directus) |
| `domain.publicUrl`                                                  | (bắt buộc ở `shared`)       | `PUBLIC_URL` của domain Backoffice, biến duy nhất đặt riêng (spec 026)                         |
| `mode`                                                              | `shared`                    | `shared` = cạnh Directus ở domain riêng, hay `standalone` (mục "Chạy độc lập")                 |
| `migrations.configMap`                                              | rỗng                        | ConfigMap custom migration, mount ở `/backoffice/migrations`                                   |
| `bootstrap.backoffLimit`, `.activeDeadlineSeconds`, `.resources`    | 3, 600, `api.resources`     | Job `bootstrap` của chế độ `standalone`                                                        |

Probe: readiness `/server/health`, liveness và startup `/server/ping` (DB hoặc Redis mất thì pod ra khỏi traffic, không
bị khởi động lại hàng loạt). Pod chạy non-root (BE 1000, FE 1001), không leo quyền, bỏ mọi capability.

**Kiểm cấu hình khi cài.** Khi `helm install`/`upgrade`, chart đọc ConfigMap và Secret của Directus và dừng nếu cấu hình
chỉ an toàn cho một instance (thiếu Redis, `CACHE_STORE`/`RATE_LIMITER_STORE`/`SYNCHRONIZATION_STORE` khác `redis`,
thiếu `SECRET`, SQLite, storage driver `local` không có PVC dùng chung), hoặc khi cookie domain không phủ host
Backoffice (`ingress.host`, hoặc host của `domain.publicUrl` khi tắt Ingress; mọi lần cài, nâng cấp `shared`). Thông báo
nêu biến, giá trị và giá trị cần đặt trong env Directus. `helm template` và `--dry-run=client` không đọc được cụm nên bỏ
qua bước này. Riêng `domain.publicUrl` rỗng ở `mode: shared` thì dừng ở mọi đường, kể cả `helm template` (spec 026).

**Bản cài chung domain của 019.** Nâng cấp theo mục "Chuyển từ chung domain sang domain riêng"; chart không còn nhãn
pool và không sửa Deployment Directus.

**Lọc theo path trong field json (spec 023).** Chỉ API Backoffice nhận key `json(field, path[, type])` trong filter
(Postgres, SQLite; vendor khác 400). Gọi thẳng domain Directus với key này thì Directus 11.17.4 trả 403 `FORBIDDEN`
(D-184); ở domain Backoffice mọi request tới BE (spec 026). Bookmark có json path lưu trong `directus_presets` dùng
chung; Directus app mở bookmark đó cũng nhận 403 (D-184.1).

**Ba toán tử lọc không phân biệt hoa thường (spec 044).** Chỉ Backoffice có `_ieq`, `_nieq`, `_nicontains`. Khi Directus
11.17.4 chạy cùng DB:

- Bộ lọc đã lưu (bookmark, preset, panel Insights, tùy chọn của interface) có một trong ba toán tử: Directus app gửi bộ
  lọc đó và nhận 400 (D-250, D-250.1). Muốn dùng ở cả hai app thì chọn toán tử khác.
- Validation của field và của permission, condition của field, bước Condition của flow và bộ lọc email khi đăng ký:
  Backoffice kiểm đúng, Directus bỏ qua ba toán tử (D-250.5). Giá trị trái luật vẫn ghi được qua Directus, bước Condition
  luôn đi nhánh đúng, đăng ký qua Directus nhận mọi email. Luật cần có hiệu lực ở cả hai app thì không dùng ba toán tử.
- Flow theo lịch: mỗi lượt chỉ một trong hai app chạy. Flow có bước đọc item dùng ba toán tử sẽ lỗi khi Directus nhận lượt
  đó, và bước Condition có ba toán tử cho kết quả khác nhau tùy app nhận lượt.
- Rule lọc item của permission: Backoffice từ chối khi lưu (D-250.2), vì Directus trả 400 cho mọi request đọc của policy
  có rule như vậy.

**Cài đặt tìm kiếm, Import, Export của collection chặn cả API (spec 024).** Tắt `bo_show_search`, `bo_show_import` hay
`bo_show_export` (Settings > Data Model, card "Content: Search, Import, Export") thì API Backoffice trả 403 `FORBIDDEN`
(câu của lỗi quyền collection) cho tìm kiếm, import, export trên collection đó, với mọi người gọi kể cả admin (D-188).
Directus 11.17.4 không đọc ba cài đặt này: gọi thẳng domain Directus vẫn được trả lời; ở domain Backoffice mọi request
tới BE nên bị chặn đủ (spec 026). Lưu cài đặt ở app nào cũng có tác dụng ngay trên mọi replica Backoffice (bus
`schemaChanged`); sửa thẳng bằng SQL thì gọi `POST /utils/cache/clear` (hoặc `node cli.js cache clear`).

**Ingress annotation.** Chart không đặt annotation riêng của controller. Upload lớn cần bỏ giới hạn body và không đệm
body; request dài cần timeout đọc đủ lâu (FR-051):

- ingress-nginx: `nginx.ingress.kubernetes.io/proxy-body-size: "0"`,
  `nginx.ingress.kubernetes.io/proxy-request-buffering: "off"`, `nginx.ingress.kubernetes.io/proxy-read-timeout: "300"`.
- Controller khác (Traefik...): đặt giới hạn body, đệm body và timeout đọc tương đương theo tài liệu của controller.
- Keep-alive tới pod: API (như Directus) đóng kết nối rảnh sau 5 s (`keepAliveTimeout` mặc định của Node). Controller
  giữ kết nối rảnh lâu hơn có thể hiếm khi trả 502 khi dùng lại đúng kết nối pod đang đóng; đặt idle timeout phía
  controller dưới 5 s: Traefik `--serverstransport.forwardingtimeouts.idleconntimeout=4s` (CI kind dùng giá trị này),
  ingress-nginx `upstream-keepalive-timeout: "4"` trong ConfigMap của controller.

**SAML.** Backoffice không có SAML (D-24 của 003). User SAML chỉ dùng Directus app ở domain Directus; cookie của domain
đó không gửi tới domain Backoffice nên họ không dùng được Backoffice app (spec 026, Q1). `ingress.extraPaths` chỉ dành
cho Service khác trong namespace, không trỏ Directus từ domain Backoffice. Giới hạn đang mở (2026-10-28): response cache
chung lưu `GET /auth` với khóa không có host, Backoffice lọc `saml`, nên trong tối đa `CACHE_TTL` trang đăng nhập
Directus có thể thiếu nút SAML (và trang Backoffice có thể hiện nút SAML 404); tạm thời `POST /utils/cache/clear` hoặc
`CACHE_TTL` ngắn; cách sửa đang chờ chủ dự án (spec 026, edge case "User SAML").

## Chuyển từ chung domain sang domain riêng

Cho bản cài theo chế độ chung domain của 019 (Directus trong pool qua nhãn `backoffice.io/api-pool`, Ingress của chart
giữ domain Directus). `helm upgrade` với values cũ (không `domain.publicUrl`) dừng trước khi đổi tài nguyên và báo value
cần đặt. Các bước, theo thứ tự:

1. DNS: trỏ domain Backoffice (B) về Ingress controller.
2. Env Directus (ConfigMap/Secret): `REFRESH_TOKEN_COOKIE_DOMAIN`, `SESSION_COOKIE_DOMAIN` bỏ hoặc đặt domain cha phủ cả
   hai (mục "Cookie domain"); SSO: thêm URL của B vào `AUTH_<PROVIDER>_REDIRECT_ALLOW_LIST` (và
   `AUTH_ALLOWED_PUBLIC_URLS`) và callback ở IdP.
3. `helm upgrade` với `ingress.host=<B>` và `domain.publicUrl=https://<B>`: Ingress của chart rời domain Directus (D),
   Service `<release>-api-only` và các path riêng bị xóa, Service `<release>-api` chỉ còn chọn pod BE; các replica BE
   khởi động lại cuốn chiếu vì pod template bỏ nhãn pool ([Inference] theo `maxUnavailable: 0` của 019 FR-033 không mất
   request; chưa đo khi nâng cấp từ 019).
4. Ngay sau đó thêm host D vào Ingress của Directus (giữa bước 3 và 4 domain D không có Ingress; không để hai Ingress
   cùng host).
5. Kiểm: `D/admin` là Directus app, `B/admin` là Backoffice app; `kubectl get endpoints <release>-api` chỉ có IP pod BE.
6. User đăng nhập lại ở B (cookie theo host; phiên cũ vẫn hợp lệ ở D). User SAML không còn dùng được Backoffice app (mục
   "SAML").
7. Lùi lại khi cần: `helm rollback <release> <revision cũ>` rồi trả host D về Ingress cũ của chart (gỡ khỏi Ingress của
   Directus).
8. Sau cùng, khi chắc không lùi: gỡ nhãn `backoffice.io/api-pool` (và `preStop` sleep nếu đã thêm) khỏi pod template của
   Deployment Directus. Để lại cũng vô hại: không Service nào chọn nhãn đó nữa.

Compose: `docker-compose.separate-domain.yml` và `lb/shared-domain.conf` không còn; `docker-compose.yml` mặc định đã là
bố cục hai domain.

## Chạy độc lập (không Directus)

Từ 021, Backoffice tự cài DB và chạy migration như Directus 11.17.4, nên chạy được một mình. DB vẫn dùng được với
Directus 11.17.4 (từ 022 có thêm migration riêng của Backoffice, xem mục dưới). Chỉ Postgres và SQLite (D-145); vendor
khác cần image Directus để cài và migrate. Chạy `bootstrap` ở **một** nơi (service một lần của compose, Job của Helm);
các replica chỉ `start`.

Không có khi chạy một mình (ngoài phạm vi, Nguyên tắc XI): gửi email (log thay vì gửi), WebSocket và realtime, SAML,
storage ngoài Local/S3, AI/MCP, deployment module, visual editing, telemetry.

**Compose** (Docker Compose ≥ 2.24.4, file override dùng `!override`):

```bash
cd deploy/compose
./init-env.sh
BACKOFFICE_REPLICAS=3 docker compose -f docker-compose.yml -f docker-compose.standalone.yml up -d --wait
```

- Thứ tự: Postgres, Redis, MinIO healthy → service `bootstrap` (`node cli.js bootstrap`, cùng `.env`) thoát mã 0 → các
  replica `backoffice-api` (`node cli.js start`), FE → lb (cổng 8090, pool chỉ có replica Backoffice). Không có
  cổng 8095. Admin: `ADMIN_EMAIL`/`ADMIN_PASSWORD` của `.env`, tạo lúc bootstrap DB trống.
- Custom migration: chép file `.js` vào volume `migrations` rồi `up` lại; mỗi lần `up -d` chạy lại `bootstrap`, áp file
  mới đúng một lần:

  ```bash
  docker compose -f docker-compose.yml -f docker-compose.standalone.yml cp 20990101A-my-change.js bootstrap:/backoffice/migrations/
  docker compose -f docker-compose.yml -f docker-compose.standalone.yml up -d --wait
  ```

  Compose không khởi động lại replica đang chạy: chúng tiếp tục phục vụ, cache bị xóa sau migration. Muốn khởi động lại:
  `up -d --wait --no-deps --force-recreate backoffice-api`.

- Scale: `up -d --wait --no-deps --scale backoffice-api=<n> backoffice-api` (thiếu `--no-deps` thì `bootstrap` chạy lại,
  vô hại nhưng thừa).
- `bootstrap` lỗi (DB không tới được sau 5 lần × 5 giây, migration ném lỗi): `up --wait` thoát mã khác 0 với
  `service "bootstrap" didn't complete successfully`; replica đang chạy giữ nguyên. Xem
  `docker compose ... logs bootstrap`.
- SQLite: mount volume cho `/backoffice/database` (và `DB_FILENAME` trong đó), nếu không DB mất khi container bị xóa.

**Kubernetes** (`mode: standalone`):

```bash
kubectl create configmap migrations --from-file=migrations/   # tùy chọn: custom migration
helm install backoffice deploy/helm/backoffice \
  --set mode=standalone \
  --set directus.configMap=backoffice-config \
  --set directus.secret=backoffice-secret \
  --set migrations.configMap=migrations \
  --set ingress.host=backoffice.example.com
```

- ConfigMap và Secret env (cùng biến như Directus) phải có trước `helm install`; thiếu thì chart dừng và nêu tên.
- Job `<release>-bootstrap` (hook `pre-install,pre-upgrade`) chạy `node cli.js bootstrap` một lần, Helm chờ nó xong rồi
  mới tạo hoặc cập nhật Deployment; pod chỉ chạy `start`. Job lỗi: `helm install` lỗi (release `failed`, không có
  Deployment), `helm upgrade` lỗi (release và pod đang chạy giữ nguyên); log: `kubectl logs job/<release>-bootstrap`.
- Đổi ConfigMap migration thì chạy `helm upgrade` ngay: pod mới (HPA) thấy file chưa chạy sẽ dừng ở `start` (migration
  lệch). `MIGRATIONS_PATH` để trống hoặc `./migrations` (chart kiểm).
- Không cần ConfigMap, Secret hay PVC của Directus; không `domain.publicUrl` (`PUBLIC_URL` nằm trong ConfigMap của
  Backoffice).

**Chế độ chung** (`mode: shared` = cạnh Directus ở domain riêng, compose mặc định): replica Backoffice chạy CMD của
image (`bootstrap` rồi `start`) như container Directus. DB phải do Directus bootstrap trước (019); N replica (và các
container Directus) có thể cùng áp một custom migration mới, như N container Directus: thêm custom migration khi chỉ một
instance đang chạy, hoặc dùng chế độ độc lập.

**Phục hồi khi lỗi** (như Directus, FR-015):

- DB cài dở (bootstrap dừng giữa seed hay migration hệ thống): `bootstrap` lần sau thấy `directus_collections` và chỉ
  chạy migration, có thể lỗi tiếp. Xóa và tạo lại DB (DB mới), hoặc khôi phục bản sao lưu, rồi chạy lại.
- Migration hệ thống lỗi giữa chừng trên DB đang dùng: khôi phục bản sao lưu trước khi đổi image; không sửa tay
  `directus_migrations`.
- Custom migration lỗi: các migration trước nó đã áp (mỗi file một hàng `directus_migrations`); sửa hoặc bỏ file lỗi rồi
  chạy lại `bootstrap` (compose `up -d`, Helm `upgrade`).
- Helm `install` lỗi: sửa nguyên nhân (DB, env, migration), `helm uninstall`, rồi `helm install` lại.
- `database migrate:down` với migration hệ thống làm DB không còn khớp Directus 11.17.4 (`start` dừng); chỉ dùng cho
  custom migration.
- `init` ghi đè `.env` có sẵn trong thư mục đang chạy.

## Migration riêng của Backoffice (spec 022)

Backoffice có migration riêng (constitution 3.2.0), ghi trong bảng `backoffice_migrations`, không bao giờ trong
`directus_migrations`. Migration đầu tiên `20261026A` thêm `bo_show_search`, `bo_show_import`, `bo_show_export`
(boolean, mặc định `true`) vào `directus_collections` và ba dòng `directus_fields` để form collection có nhãn
en-US/vi-VN.

- **Không cần làm gì:** `bootstrap` (CMD của image, Job Helm, service `bootstrap` của compose) chạy migration Directus
  (Postgres, SQLite) rồi migration riêng còn thiếu, trên **mọi** vendor. Vendor khác Postgres và SQLite: chỉ chạy khi DB
  đã được Directus migrate đủ; nếu chưa, `start` dừng với `Missing migrations` của Directus như trước.
- **Nhiều replica cùng lúc:** chạy dưới khóa Redis `backoffice-migrations` (namespace `REDIS_LOCK_NAMESPACE`); không có
  Redis hoặc khác namespace thì mỗi bước vẫn chịu được việc process khác làm trước (bảng, cột, dòng đã có không lỗi;
  dòng `directus_fields` trùng bị xóa, giữ dòng đầu).
- **`start` thiếu migration riêng:** dừng với `Backoffice migrations do not match.` và
  `Missing Backoffice migrations (not run yet): …`; chạy `node cli.js bootstrap` (hoặc khởi động lại container). Dòng lạ
  (DB của bản Backoffice mới hơn) cũng dừng: dùng image mới hơn.
- **Không có lệnh CLI riêng, không có down.** Gỡ tay khi cần (Postgres):

  ```sql
  ALTER TABLE directus_collections DROP COLUMN bo_show_search, DROP COLUMN bo_show_import, DROP COLUMN bo_show_export;
  DELETE FROM directus_fields WHERE collection = 'directus_collections' AND field IN ('bo_show_search', 'bo_show_import', 'bo_show_export');
  DELETE FROM backoffice_migrations WHERE version = '20261026A';
  ```

  rồi `node cli.js cache clear --system`. Bản Backoffice có migration này sẽ chạy lại nó ở `bootstrap` sau.

- **Directus chạy chung:** không cần file, biến môi trường hay cấu hình mới; `migrate:latest|up|down` của Directus không
  đổi. Directus app thấy ba cài đặt trong form collection (không có tác dụng ở Content của Directus app) và bảng
  `backoffice_migrations` trong nhóm bảng chưa quản lý (admin). Backoffice coi bảng này là collection hệ thống (ẩn, 403
  ở `/items`, không có trong GraphQL và OAS: D-181). Muốn Directus app cũng không thấy bảng: thêm
  `backoffice_migrations` vào `DB_EXCLUDE_TABLES` của **cả hai** app, giữ hai bảng mặc định
  (`spatial_ref_sys,sysdiagrams,backoffice_migrations`; tùy chọn).
- **Không áp file snapshot cũ bằng Directus:** file `schema snapshot` lấy trước khi có một cột `bo_*` của
  `directus_collections` thiếu cột đó, và Directus 11.17.4 (`schema apply`, `POST /schema/apply`) đọc sự khác nhau này
  thành "xóa collection": các collection có trong file bị xóa cùng dữ liệu; các cột `bo_*` khác mà file không có cũng bị
  xóa, và Backoffice không đăng nhập được nữa. Backoffice chỉ sửa thuộc tính và giữ các cột `bo_*` (D-267, spec 006).
  Lấy lại snapshot sau khi `bootstrap` chạy, hoặc áp file cũ bằng Backoffice.
- **Nâng Directus lên bản sau 11.17.4:** trước khi ghim bản mới,
  `grep -rn "bo_\|backoffice_" directus/api/src/database/migrations` phải rỗng (tên cột hay bảng trùng sẽ làm migration
  của một bên lỗi).

### Quyền import, export theo policy (spec 025)

Migration `20261028A` tạo bảng `backoffice_permissions` (`policy`, `collection`, `action`, `permissions`, `validation`,
`presets`, `fields`, `options`; index `(policy, collection, action)`, không khóa ngoại). Bảng giữ hai action `import` và
`export` của mỗi policy trên mỗi collection; admin sửa ở Settings > Access Policies (cột Import, Export) hoặc qua
`/backoffice/permissions`.

- **Không seed:** sau khi cài, người không phải admin không import, export được ở API Backoffice cho tới khi admin cấp
  lại cho từng policy (admin luôn được). Import vào collection hệ thống vẫn chỉ admin, như Directus.
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  DROP TABLE backoffice_permissions;
  DELETE FROM backoffice_migrations WHERE version = '20261028A';
  ```

- **Migration hỏng giữa chừng** (bảng có, index thiếu): `bootstrap` thấy bảng thì bỏ qua bước tạo; tạo index tay:
  `CREATE INDEX backoffice_permissions_policy_collection_action_index ON backoffice_permissions (policy, collection, action);`
  rồi ghi dòng `20261028A` vào `backoffice_migrations` nếu chưa có (hoặc gỡ tay như trên và chạy lại `bootstrap`).
- **Directus chạy cạnh** (khác biệt chủ dự án đã duyệt): Directus không kiểm `import`, `export`, nên request import,
  export gọi thẳng domain Directus vẫn trả 200 (D-189.1); ở domain Backoffice mọi request tới BE (spec 026). Response
  cache của `/permissions/me` dùng chung khóa: Backoffice có thể trả bản Directus đã cache (không có `import`, `export`;
  app web khi đó theo luật Directus) và ngược lại (D-189.2). Directus app đặt sau proxy tới API Backoffice nhận 403 khi
  import, export cho tới khi admin cấp quyền. Activity của Directus app hiện các dòng ghi vào `backoffice_permissions`
  (collection Directus chưa quản lý).

### Passkey (spec 029)

Migration `20261101A` tạo bảng `backoffice_passkeys` (một credential WebAuthn mỗi dòng: `user`, `credential_id` duy nhất,
`public_key`, `counter`, `transports`, `name`, `device_type`, `backed_up`, `discoverable`, `date_created`, `last_used`;
không khóa ngoại) và thêm cột boolean `bo_passkey` (null được) vào `directus_sessions`
cùng dòng `directus_fields` của nó (ẩn, chỉ đọc).

- **Xóa user ở Backoffice** xóa luôn passkey của user; xóa ở Directus để lại dòng mồ côi, không đăng nhập được, xóa tay
  khi cần (`DELETE FROM backoffice_passkeys WHERE "user" NOT IN (SELECT id FROM directus_users);`).
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  DROP TABLE backoffice_passkeys;
  ALTER TABLE directus_sessions DROP COLUMN bo_passkey;
  DELETE FROM directus_fields WHERE collection = 'directus_sessions' AND field = 'bo_passkey';
  DELETE FROM backoffice_migrations WHERE version = '20261101A';
  ```

### Index của collection (spec 030)

Migration `20261103A` tạo bảng `backoffice_indexes`: một dòng cho mỗi index Backoffice tạo trên collection người dùng
(`collection`, `name` duy nhất, `fields`, `type` btree|trigram, `unique`, `status` creating|ready|failed, `error`,
`date_created`; không khóa ngoại). Index thật nằm trên bảng của collection: Directus tôn trọng nó như mọi ràng buộc.

- **Tạo** qua Settings > Data Model > collection > card "Indexes" hoặc `POST /backoffice/collections/<c>/indexes`
  (`{ "fields": [...], "type": "btree" | "trigram", "unique": true }`): API trả 202, replica nhận request tạo index
  trong tiến trình (mặc định không khóa bảng: Postgres `CONCURRENTLY`, MySQL `ALGORITHM=INPLACE LOCK=NONE` rồi tự rơi
  về cách thường; SQLite luôn khóa; tắt bằng `?concurrentIndexCreation=false`). Theo dõi bằng `GET` cùng đường.
- **Trigram** (chỉ Postgres): tăng tốc filter `_icontains` trên một cột (`LOWER(col) LIKE '%x%'`, từ 3 ký tự). Với
  `?search=` thì không chắc: câu nối OR mọi cột chuỗi và sắp theo khóa chính với `LIMIT`, nên ở bảng lớn (đo 10M dòng,
  benchmark-items 41664889475) planner vẫn quét theo khóa chính dù có index cho mọi cột; ở bảng vừa (2M dòng) có dùng
  index. Index cần phần mở rộng `pg_trgm`; Backoffice chạy
  `CREATE EXTENSION IF NOT EXISTS pg_trgm` trước index trigram đầu tiên (Postgres ≥ 13: chủ DB đủ quyền). Không có
  quyền thì dòng thành `failed` với lời nhắc; DBA chạy `CREATE EXTENSION pg_trgm;` một lần rồi tạo lại.
- **SIGTERM** trong lúc tạo: dòng thành `failed` "Server shutdown" (Postgres để lại index INVALID, xóa dòng dọn nó).
  Replica chết không SIGTERM: dòng `creating` quá 1 giờ mà không có build đang chạy được liệt kê là `failed`.
- **Kiểu `text`** chỉ vào được btree trên Postgres và SQLite; MySQL, MariaDB, MSSQL, Oracle trả 400.
- **Xóa field** ở Backoffice gỡ các index có field đó trước khi xóa cột (MySQL và SQLite giữ index trên cột còn lại nếu
  không). Xóa cột bằng Directus app: dòng hiện "missing", xóa dòng được. Nên xóa field có index từ Backoffice.
  MSSQL không cho bỏ cột đang có index: Directus trả 500 cho field đó.
- Mỗi job giữ một kết nối của pool DB (`DB_POOL__MAX`, mặc định 10) trong lúc tạo.
- Index này **không** nằm trong snapshot/`schema/apply`: sync schema giữa môi trường không mang nó theo.
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  DROP INDEX <name>;            -- cho từng dòng của backoffice_indexes (MySQL: ALTER TABLE <t> DROP INDEX <name>)
  DROP TABLE backoffice_indexes;
  DELETE FROM backoffice_migrations WHERE version = '20261103A';
  ```

### Mật khẩu tạm (spec 034)

Migration `20261201A` thêm cột boolean `bo_password_change_required` (mặc định false, null là tắt) vào `directus_users`
cùng dòng `directus_fields` của nó (toggle "Bắt đổi mật khẩu khi đăng nhập", hiện ở form user của cả hai app). Người sửa
được user đặt mật khẩu và bật toggle; app Backoffice đưa user local có cờ sang `/admin/change-password` cho tới khi đổi
(`POST /backoffice/users/me/password`). Chỉ app Backoffice chặn: API của cả hai app và Directus app vẫn phục vụ user có
cờ (D-217.2).

- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  ALTER TABLE directus_users DROP COLUMN bo_password_change_required;
  DELETE FROM directus_fields WHERE collection = 'directus_users' AND field = 'bo_password_change_required';
  DELETE FROM backoffice_migrations WHERE version = '20261201A';
  ```

### Password policy (spec 035)

Migration `20261202A` tạo bảng `backoffice_password_policies` (một bộ luật mỗi dòng: `name` duy nhất, độ dài tối thiểu,
chữ hoa, chữ thường, số, ký tự đặc biệt, số ngày hết hạn, số ngày tối thiểu giữa hai lần đổi, số mật khẩu cũ không được
dùng lại, regex), bảng `backoffice_password_history` (bản sao hash argon2 của mật khẩu cũ, tối đa 10 dòng mỗi user local,
cột hash không trả qua API) và cột uuid `bo_password_policy` trên `directus_settings` (policy mặc định của hệ thống) và
`directus_policies` (policy theo access policy) cùng hai dòng `directus_fields`. Cả hai bảng không khóa ngoại, là system
collection ẩn ở Backoffice và bảng không quản lý ở Directus; Directus không đọc các luật này (D-218..D-218.5). Admin quản
lý policy ở Settings > Password Policies (`/backoffice/password-policies`).

- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  ALTER TABLE directus_settings DROP COLUMN bo_password_policy;
  ALTER TABLE directus_policies DROP COLUMN bo_password_policy;
  DELETE FROM directus_fields WHERE field = 'bo_password_policy'
    AND collection IN ('directus_settings', 'directus_policies');
  DROP TABLE backoffice_password_history;
  DROP TABLE backoffice_password_policies;
  DELETE FROM backoffice_migrations WHERE version = '20261202A';
  ```

### Phiên đăng nhập (spec 036)

Migration `20261205A` thêm hai cột timestamp cho phép rỗng `bo_date_created` (lúc đăng nhập) và `bo_last_used` (lần đăng
nhập hay gia hạn cuối) vào `directus_sessions` cùng hai dòng `directus_fields` (ẩn, chỉ đọc). Đăng nhập và gia hạn ở
Backoffice ghi hai cột; dòng do Directus ghi để rỗng. User xem và thu hồi phiên của mình, admin của user khác, qua
`/backoffice/users/me/sessions` và `/backoffice/users/:pk/sessions` (D-220, Directus 404); thu hồi chỉ xóa dòng phiên,
không ghi activity.

- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  ALTER TABLE directus_sessions DROP COLUMN bo_date_created, DROP COLUMN bo_last_used;
  DELETE FROM directus_fields WHERE collection = 'directus_sessions' AND field IN ('bo_date_created', 'bo_last_used');
  DELETE FROM backoffice_migrations WHERE version = '20261205A';
  ```

### API token có tên (spec 037)

Migration `20261205B` tạo bảng `backoffice_tokens` (không khóa ngoại, không dòng `directus_fields`, system collection ẩn ở
Backoffice, bảng Directus không quản lý). Mỗi dòng là một token có tên của một user: chỉ lưu sha256 của giá trị và 4 ký
tự cuối, không lưu giá trị. User tạo, đổi tên, xóa token của mình, admin tạo và xóa token của user khác, qua
`/backoffice/users/me/tokens` và `/backoffice/users/:pk/tokens` (D-221, Directus 404). Backoffice nhận token có tên (tiền
tố `bo_`) như static token, sau JWT và static token của Directus; Directus trả 401 cho nó (D-221.1). Trong lúc nâng cấp
cuốn chiếu, replica chưa có 037 cũng trả 401 cho token có tên. Xóa user ở Backoffice xóa token của user đó; xóa ở
Directus để lại dòng không còn xác thực được.

- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  DROP TABLE backoffice_tokens;
  DELETE FROM backoffice_migrations WHERE version = '20261205B';
  ```

### Khóa tạm thời sau nhiều lần đăng nhập sai (spec 038)

Migration `20261205C` thêm hai cột số nguyên cho phép rỗng `lockout_attempts`, `lockout_minutes` vào
`backoffice_password_policies` và cột timestamp cho phép rỗng `bo_locked_until` vào `directus_users` cùng dòng
`directus_fields` của nó (ẩn, chỉ đọc). Luật có hiệu lực khi cả hai cột lớn hơn 0; user local sai mật khẩu, sai OTP hay
passkey đủ số lần thì Backoffice ghi `bo_locked_until` và từ chối mọi lần đăng nhập tới lúc đó bằng câu trả lời sai mật
khẩu (D-222). Directus trên cùng DB không đọc cột này nên vẫn cho đăng nhập (D-222.1). Admin mở khóa bằng
`POST /backoffice/users/:pk/unlock` (D-222.2, Directus 404); đặt mật khẩu mới qua Backoffice cũng xóa khóa.

- **Bộ đếm lần sai** nằm ở store của rate limiter (`RATE_LIMITER_STORE`), key `bo-lockout:<user id>`, bên cạnh bộ đếm
  `auth_login_attempts` của Directus. Với Redis, mọi replica đếm chung. Với `memory`, mỗi replica đếm riêng (như bộ đếm
  của Directus): user bị khóa muộn hơn số lần đã đặt khi các lần sai rơi vào nhiều replica.
- **Nâng cấp cuốn chiếu**: replica chưa có 038 không đếm và không chặn user đang khóa.
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  ALTER TABLE backoffice_password_policies DROP COLUMN lockout_attempts, DROP COLUMN lockout_minutes;
  ALTER TABLE directus_users DROP COLUMN bo_locked_until;
  DELETE FROM directus_fields WHERE collection = 'directus_users' AND field = 'bo_locked_until';
  DELETE FROM backoffice_migrations WHERE version = '20261205C';
  ```

### Custom API (spec 042)

Migration `20261219A` tạo bảng `backoffice_endpoints` (không khóa ngoại, không dòng `directus_fields`, system collection ẩn
ở Backoffice, bảng Directus không quản lý; unique `(method, path)` và `(method, path_shape)`). Mỗi dòng là một endpoint do
admin định nghĩa bằng câu SQL. Bảng được tạo dù cờ `BACKOFFICE_CUSTOM_API_ENABLED` bật hay tắt; định nghĩa còn nguyên khi
tắt cờ và được phục vụ lại khi bật (D-237.2, D-237.3).

- **Nâng cấp cuốn chiếu**: replica chưa có 042 trả 404 cho `/api/*` và `/backoffice/custom-apis` như khi cờ tắt.
- **Pool riêng** (2026-12-21, Postgres và MySQL): các câu SQL của Custom API chạy trên pool riêng của mỗi replica, tối đa
  `BACKOFFICE_CUSTOM_API_DB_POOL_MAX` connection (mặc định 5), mở khi có lời gọi đầu tiên và đóng khi rảnh. Số
  connection tối đa tới database là số replica × (`DB_POOL__MAX` + số này): tính lại so với `max_connections` của
  database trước khi bật cờ. Pool đầy thì lời gọi Custom API chờ; quá hạn chờ connection của Knex thì trả 500
  `database_code: TIMEOUT`.
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`:

  ```sql
  DROP TABLE backoffice_endpoints;
  DELETE FROM backoffice_migrations WHERE version = '20261219A';
  ```

### Hành động mặc định của nút Save (spec 046)

Migration `20261231A` thêm cột chuỗi cho phép rỗng `bo_default_save_action` vào `directus_settings` và một dòng
`directus_fields` (ô chọn, nhãn en-US/vi-VN). Rỗng là chưa chọn: nút Save lưu rồi quay về danh sách như trước (D-252).

- **Directus chạy chung** thấy cài đặt này như một field thường ở cuối form Project Settings; lưu được nhưng nút Save của
  Directus app không theo (D-252.1). Không cần cấu hình mới.
- **Hiệu lực**: người đang mở app thấy giá trị mới sau khi tải lại trang. Khi `CACHE_ENABLED=true` và
  `CACHE_AUTO_PURGE=false`, admin tải lại trang có thể còn thấy giá trị cũ tới hết `CACHE_TTL`, như mọi cài đặt dự án.
- **Gỡ tay** (Postgres), rồi `node cli.js cache clear --system`. Muốn trở lại hành vi cũ mà không gỡ thì chỉ cần bỏ chọn:

  ```sql
  ALTER TABLE directus_settings DROP COLUMN bo_default_save_action;
  DELETE FROM directus_fields WHERE collection = 'directus_settings' AND field = 'bo_default_save_action';
  DELETE FROM backoffice_migrations WHERE version = '20261231A';
  ```

## Lệnh CLI

Image Backoffice có CLI của Directus 11.17.4 (021): cùng lệnh, option, log và mã thoát, tên chương trình `backoffice`
(D-147). Chạy `node cli.js <lệnh>` trong thư mục `/backoffice` của image (D-174), trên cùng env với API (cùng DB, Redis,
storage):

| Việc                                | Lệnh                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Tạo hoặc nâng schema hệ thống       | `node cli.js bootstrap [--skipAdminInit]`, `node cli.js database install`                                                          |
| Migration                           | `node cli.js database migrate:latest`, `migrate:up`, `migrate:down` (gồm custom migration ở `MIGRATIONS_PATH`)                     |
| Tạo user, đổi mật khẩu              | `node cli.js users create --email <e> --password <p> --role <id>`                                                                  |
|                                     | `node cli.js users passwd --email <e> --password <p>`                                                                              |
| Tạo role                            | `node cli.js roles create --role <tên> [--admin] [--app]`                                                                          |
| Xóa cache (dùng chung với Directus) | `node cli.js cache clear` (`--system` hoặc `--data` để xóa một phần; chỉ khi `CACHE_STORE=redis`)                                  |
| Đếm item                            | `node cli.js count <collection>`                                                                                                   |
| Sinh `KEY`, `SECRET`                | `node cli.js security key:generate`, `node cli.js security secret:generate`                                                        |
| Schema snapshot, apply              | `node cli.js schema snapshot [file] [--format json\|yaml] [-y]`, `node cli.js schema apply <file> [-d] [-y] [--ignoreRules <...>]` |
| Tạo project mới (hỏi đáp)           | `node cli.js init` (chỉ PostgreSQL và SQLite, không cài driver: D-146)                                                             |

Vendor khác Postgres và SQLite: `bootstrap`, `database install`, `database migrate:*` dùng image Directus `11.17.4`
(D-145); các lệnh còn lại chạy được bằng image Backoffice.

`init`: như Directus 11.17.4, migration `20251014A` đọc schema qua DB của env (`DB_*`), không phải DB vừa nhập. Chạy
`init` ở nơi `DB_*` trỏ tới DB đã cài hoặc chính DB sắp tạo (ví dụ `DB_CLIENT=sqlite3 DB_FILENAME=<cùng file>`); env trỏ
tới DB trống thì cả hai app báo `no such table: directus_collections` và hỏi lại.

Máy dev (`deploy/compose`), qua service đang chạy:

```bash
docker compose -p bo-deploy exec backoffice-api node cli.js users passwd --email admin@example.com --password '<mật khẩu mới>'
```

Kubernetes, qua Deployment đang chạy (đổi tên theo cụm):

```bash
kubectl exec deploy/backoffice-api -- node cli.js cache clear
```

Khi không có pod nào chạy, dùng một Pod hoặc Job tạm bằng image Backoffice với cùng `envFrom` và
`args: ["node", "cli.js", ...]` (giữ ENTRYPOINT `tini`).
