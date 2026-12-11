# 026: Backoffice chạy cạnh Directus chỉ ở domain riêng

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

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
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/026-separate-domain-only và đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Bỏ hẳn chế độ "chung domain" của spec 019 (FR-050: một domain, /admin → FE Backoffice, các path khác → pool gồm Directus + replica BE). Khi Backoffice chạy song song với Directus (chung DB, Redis, storage), hai bản PHẢI ở hai domain riêng: Directus giữ domain, /admin, Ingress, Deployment của nó và không vào pool API; Backoffice (FE + BE nhiều replica) ở domain riêng, pool API chỉ gồm replica BE, chỉ đặt riêng PUBLIC_URL (FR-071), kiểm tra cookie domain khi cài (FR-076). Chế độ domain riêng (US9, FR-070..FR-076) trở thành chế độ duy nhất khi có Directus; chế độ standalone (021, không Directus) giữ nguyên. Thay đổi compose mặc định, lb conf, Helm (mode shared, Ingress, label apiPool, checks, kind test), bộ test tests/parity/src/deploy, CI deploy/deploy-k8s, benchmark, deploy/README; các route bo_pool của 020 (D-137 /extensions/sources) và 025 (D-189.7 /permissions/me, /backoffice/) không còn cần khi Directus không ở trong pool. Ghi rõ FR nào của 019 bị thay (FR-045 Ingress chung một domain, FR-050, Q1, câu cuối FR-070, SC liên quan) và thêm dòng "revised by 026" vào 019.
```

**2. `/speckit.clarify`** (đã chạy 2026-10-28)

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Bỏ qua được: các câu đã chốt với chủ dự án ngày 2026-10-28 (bảng quyết định của 026 trong SPECKIT-GUIDE.md, Clarifications Q1, Q2 của spec). Tập trung vào các Assumptions: cổng compose dev (Directus 8090 có /admin của Directus, Backoffice 8091 như chế độ domain riêng đã test, hay Backoffice 8090 như standalone); giữ tên value Helm mode: shared (nghĩa "chạy cạnh Directus") hay đổi tên; values-separate-domain.yaml gộp vào values.yaml hay giữ làm ví dụ; helm upgrade release chung domain cũ: chỉ dừng và báo, hay có bước tự gỡ nhãn pool; US1 của 019 (thay image một service Directus) còn nằm trong phạm vi hỗ trợ không.
```

**3. `/speckit.plan`** (đã chạy 2026-10-28; không khác biệt D-xxx mới, không cần duyệt)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Node 22, pnpm 10, Nx monorepo. Feature 026 không đổi code API, web, image; không thêm dependency. Compose: deploy/compose/docker-compose.yml (lb cổng 8090 với lb/shared-domain.conf: api_pool có directus:8055 và backoffice-api, bo_pool cho /extensions/sources/, /permissions/me, /backoffice/) gộp docker-compose.separate-domain.yml (PUBLIC_URL của backoffice-api và backoffice-web, lb 8091:8081, lb/separate-domain.conf: 8080 → directus, 8081 → /admin FE, còn lại pool chỉ backoffice-api) vào mặc định; xóa docker-compose.separate-domain.yml và lb/shared-domain.conf; kiểm .env.example, .env.deploy-test, docker-compose.standalone.yml, docker-compose.shared-extensions.yml, init-env.sh. Helm deploy/helm/backoffice: values.yaml (mode: shared giữ tên, apiPool bỏ, domain.publicUrl và ingress.host bắt buộc ở mode shared, extraPaths bỏ ví dụ SAML), templates api-service.yaml (selector theo nhãn của release thay backoffice.io/api-pool), api-deployment.yaml (bỏ nhãn pool), api-only-service.yaml (xóa), ingress.yaml (bỏ ba path tới -api-only, một host Backoffice), _checks.tpl (thiếu domain thì dừng; FR-076 cookie domain mọi lần ở mode shared; FR-053 giữ), _helpers.tpl (backoffice.pool), NOTES.txt, values-separate-domain.yaml (xóa, Q5); ci/deps.yaml (không có nhãn pool, Directus ở host cms.test, chỉ kiểm), ci/kind-test.sh (bỏ patch nhãn pool cho Directus ở :50 và kiểm Service bo-api-only ở :57-63; api() ở :15 gọi Backoffice qua Host cms.test → host Backoffice, Directus vẫn qua cms.test; apiPool.name ở :129, :142; kiểm Directus không đổi, pod Directus mang nhãn cũ không nhận request), ci/test-template.sh (bỏ kiểm nhãn pool :40, api-only Service :55, lượt separate :58-61; kiểm :86). Test tests/parity/src/deploy: instances.ts (SEPARATE, lbUrl, boLbUrl, composeArgs), separate-domain.test.ts, compose.test.ts, smoke, sessions, schema, flows-schedule, shutdown và tus (tải qua lb domain Backoffice), extensions, backoffice-permissions, backoffice-migrations, image-swap; kiểm standalone, web-image, instances.test, global-setup. CI .github/workflows/ci.yml job deploy (bỏ lượt DEPLOY_MODE: separate-domain, còn mặc định và standalone), deploy-k8s; benchmark.yml không dùng deploy/compose (không đổi). Tài liệu: deploy/README.md (bảng cổng ở Máy dev :82; Extensions :162-163 route /extensions/sources; Domain riêng :193-207 thành bố cục mặc định; Kubernetes: bảng value apiPool :248, đoạn "Đưa Directus vào pool" :265-267 thay bằng mục chuyển từ chung domain sang domain riêng, đoạn 023/024 :270-278 về request rơi vào Directus, SAML :294-303; Chạy độc lập :324, :362; Quyền import, export :439-440 route D-189.7; Thay image :27 theo Q7; kiểm Tắt máy an toàn); FR-015: research.md quét đủ mọi bảng "Khác biệt so với Directus" (D-xx), Edge Cases, Clarifications, Assumptions của specs/001..025 cùng comment và nhánh code xử lý "API là Directus" (apps/api, apps/web, libs), xác nhận và bổ sung bảng "Rà soát chỗ lệch luồng Directus vì chung domain" của spec (lượt đầu: chỉ định tuyến lb/Ingress của 020 FR-047, 025 FR-031/D-189.7 cần gỡ; sửa chữ ở 020 FR-040, 021 FR-083, 023 D-184, 024 D-188, 025 D-189.1, FR-034, US5; giữ 003, 004–010 E2E qua reverse proxy, 012 FR-071, 014 D-39, 024 D-188.4, 025 D-189.2); dòng "Gỡ" chạm apps/api hoặc apps/web cần chủ dự án duyệt trước; ghi chú "(026: ...)" tại chỗ ở specs/020, 021, 023, 024, 025 theo bảng (FR-014); CLAUDE.md (dòng 019, 020, 025 nhắc separate-domain override, route lb/Ingress).
```

**4. `/speckit.checklist`** (đã chạy 2026-10-28: `checklists/deploy.md`, 32 mục, 20 phát hiện sửa vào spec; CHK021 thu hẹp phần CI của US3)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. deploy: không còn cấu hình nào đưa Directus vào pool hay domain của Backoffice, Directus không đổi Deployment/Service/Ingress, chỉ PUBLIC_URL đặt riêng, kiểm tra cookie domain và env đa instance chạy khi cài và nâng cấp, standalone không đổi, route của 020/025 vẫn do BE trả, bộ test deploy và kind phủ US1–US3, tài liệu chuyển đổi đủ bước
```

**5. `/speckit.tasks`** (đã chạy 2026-10-28; prompt thực tế thêm: đổi tên `lb/shared.conf`, override standalone đặt lại `PUBLIC_URL`, `accepted-differences.ts`, ghi chú ở spec 003, 004, 014)

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Chia hai lượt: lượt 1 compose (gộp override domain riêng vào mặc định, xóa shared-domain.conf), bộ test tests/parity/src/deploy, job CI deploy; lượt 2 Helm (values, templates, checks, NOTES), ci/kind-test.sh, ci/test-template.sh, job deploy-k8s, tài liệu (deploy/README.md có mục chuyển đổi, ghi chú "(026: ...)" tại chỗ ở spec 020, 021, 023, 024, 025 theo bảng rà soát FR-015, CLAUDE.md, SPECKIT-GUIDE.md). Mỗi lượt kết thúc bằng task "đóng lượt" (lint, test, deploy test, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Lượt 1: compose mặc định domain riêng, bộ test deploy, job CI deploy. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/026-separate-domain-only khi chạy script .specify. Lượt 2: Helm chart, kind test, job deploy-k8s, tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa, xem CI.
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
