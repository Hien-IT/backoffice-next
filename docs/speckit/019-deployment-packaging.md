# 019: Đóng gói và triển khai đa instance

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong 2026-10-20 (56/56 task, CI 39371162920). Thư mục: `specs/019-deployment-packaging/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/019-deployment-packaging và đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Đóng gói app mới để triển khai: FE chạy 1 container, BE chạy nhiều container sau load balancer, cùng DB và Redis với Directus. FE: image nginx phục vụ file tĩnh ở /admin, đọc URL API và cấu hình từ biến môi trường lúc container khởi động, fallback về index.html cho route của SPA. BE: image chạy được với số replica tùy ý, không cần sticky session, có readiness và liveness probe qua /server/health, tắt máy an toàn khi nhận SIGTERM (ngừng nhận request, chạy nốt request đang dở, đóng kết nối DB và Redis). Định tuyến chung một domain: /admin/* vào FE, các path còn lại vào BE. Cung cấp docker-compose cho máy dev (Directus 11.17.4, BE 2 replica, FE, Postgres, Redis, MinIO làm S3) và manifest Kubernetes hoặc Helm chart cho môi trường thật (Deployment, Service, Ingress, HPA cho BE, dùng lại nguyên ConfigMap và Secret đang cấp cho Directus, không khai báo lại biến). Thay một instance Directus bằng BE mới chỉ cần đổi image, giữ nguyên toàn bộ biến môi trường. Tiêu chí chấp nhận: với BE 3 replica cộng 1 Directus, các bài test sau đều đạt: đăng nhập rồi gọi API lần lượt vào từng replica; sửa schema ở một replica thì replica khác thấy ngay; flow theo lịch chỉ chạy một lần mỗi lượt; upload TUS nhiều chunk qua các replica khác nhau vẫn thành công; tắt một replica khi đang tải không làm lỗi request.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Tập trung: uid container, CSP, lb có Directus trong pool, Helm dùng lại ConfigMap/Secret của Directus.
```

**3. `/speckit.plan`**

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Node 22, pnpm 10, Nx monorepo. Feature 019 không đổi code API: image build bằng @nx-tools/nx-container 7.3.0 (target container, linux/amd64); image API chạy node uid 1000 dưới tini; image web nginx-unprivileged uid/gid 1001 phục vụ /admin (index no-cache, file immutable, CSP từ CONTENT_SECURITY_POLICY_* lúc start); deploy/compose (Directus 11.17.4, BE replica theo BACKOFFICE_REPLICAS, FE, Postgres, Redis, MinIO, lb nginx unprivileged có Directus trong pool; override separate-domain); deploy/helm/backoffice (Deployment/Service/Ingress/HPA, envFrom ConfigMap/Secret của Directus, label pool backoffice.io/api-pool, readiness /server/health, liveness /server/ping, preStop sleep, kiểm tra lúc install); suite tests/parity/src/deploy và job CI deploy, deploy-k8s (kind).
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. requirements: kiểm yêu cầu image, compose, Helm, acceptance nhiều replica
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Xếp task theo 4 lượt commit: Lượt 1 = Phase 1 đến 4; Lượt 2 = Phase 5 đến 8; Lượt 3 = Phase 9, 10; Lượt 4 = Phase 11. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E hiện có + mới xanh, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Lượt 1 (Phase 1 đến 4). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Lượt 2 (Phase 5 đến 8). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Lượt 3 (Phase 9, 10). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```

Lượt 4:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/019-deployment-packaging khi chạy script .specify. Lượt 4 (Phase 11). Test xanh, graphify update ., commit lên main theo Conventional Commits, xem CI.
```
