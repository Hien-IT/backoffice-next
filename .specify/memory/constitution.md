<!--
Sync Impact Report (3.6.1, 2026-12-29)
- Version change: 3.6.0 → 3.6.1
- Modified principles: I. Directus là nguồn tham chiếu, chỉ đọc: dòng ghi nguồn ở đầu file port đổi từ
  `Ported from directus/<đường dẫn>` sang `Ported from DR: <đường dẫn>`, "DR" là Directus như Nguyên tắc IX. Nghĩa vụ
  ghi đường dẫn file gốc giữ nguyên.
- Added sections: không. Removed sections: không.
- PATCH: đổi cách viết, không đổi quy định.
- Lý do: chủ dự án (kiêm tech lead) chọn ngày 2026-12-29.
- Templates: ✅ `.specify/templates/overrides/plan-template.md` (số phiên bản); spec, tasks, checklist template không
  nhắc mục này. ✅ `tools/check-port-headers.mjs` và các test đọc dòng này.
- Follow-up: spec, plan, tasks đã viết giữ cách ghi cũ.

Sync Impact Report (3.6.0, 2026-12-24)
- Version change: 3.5.0 → 3.6.0
- Modified principles: VI. Kiến trúc: "FE hỗ trợ desktop và tablet (màn hình từ 768px)" thành "FE hỗ trợ desktop, tablet
  và điện thoại (màn hình từ 360px)", kèm ba thao tác kéo chỉ cần chạy bằng chuột.
- Added sections: không. Removed sections: không.
- MINOR theo yêu cầu của chủ dự án: mở rộng phạm vi hỗ trợ, không bỏ quy định nào.
- Lý do: chủ dự án (kiêm tech lead và design owner) chốt ngày 2026-12-24 khi tối ưu giao diện cho điện thoại và máy tính
  bảng.
- Templates: ✅ SPECKIT-GUIDE.md (bảng quyết định, prompt constitution, mục "Sửa constitution theo feature"); ✅ số phiên
  bản ở `.specify/templates/overrides/plan-template.md`; spec, tasks, checklist template không nhắc mục này.
- Follow-up: spec 012 D-243, recipe Q-64 (`design-system/docs/layout-patterns.md`). Plan các feature 001–043 giữ
  Constitution Check theo phiên bản lúc viết.

Sync Impact Report (3.5.0, 2026-12-21)
- Version change: 3.4.0 → 3.5.0
- Modified principles: IX. Đổi thương hiệu Directus thành Backoffice: giá trị mặc định `METRICS_NAME_PREFIX` ra khỏi
  danh sách "PHẢI giữ nguyên" và vào danh sách "ĐƯỢC đổi", cùng `METRICS_HEALTH_CHECK_PREFIX`: mặc định
  `backoffice_` và `backoffice-metric-` (Directus `directus_`, `directus-metric-`).
- Added sections: không. Removed sections: không.
- MINOR theo yêu cầu của chủ dự án: nới một quy định giữ nguyên; tên biến môi trường không đổi, cấu hình đang dùng vẫn
  chạy (Nguyên tắc VIII). Muốn dashboard giám sát dùng chung tên metric với Directus thì đặt
  `METRICS_NAME_PREFIX=directus_`.
- Lý do: chủ dự án (kiêm tech lead) chốt ngày 2026-12-21: tên metric và key, file kiểm tra của Backoffice mang tên
  Backoffice.
- Templates: ✅ SPECKIT-GUIDE.md (Nguyên tắc IX trong prompt constitution, mục "Sửa constitution theo feature");
  plan, spec, tasks, checklist template không nhắc mục này. ✅ 2026-12-23: số phiên bản ở dòng đầu Constitution Check
  của `.specify/templates/overrides/plan-template.md` đổi 3.4.0 → 3.5.0 (lúc đó chưa đổi; cổng IX của template không
  nêu metric nên giữ nguyên).
- Follow-up: spec 001 D-238 (`specs/001-platform-foundation/spec.md`, `contracts/observability.md`). Plan các feature
  001–042 giữ Constitution Check theo phiên bản lúc viết.

Sync Impact Report (3.4.0, 2026-10-29)
- Version change: 3.3.0 → 3.4.0
- Modified principles: II. Dùng chung database với Directus: ý "Dữ liệu app mới ghi ra (... uuid ...) PHẢI có định
  dạng giống hệt Directus" thêm ngoại lệ: field có special `uuid` của collection người dùng, khi API Backoffice tự sinh
  giá trị, là UUID v7 (RFC 9562), cùng dạng chuỗi 36 ký tự 8-4-4-4-12; collection hệ thống (`directus_*`,
  `backoffice_*`) giữ UUID v4 như Directus, kể cả field người dùng thêm vào đó; giá trị client gửi giữ nguyên. Thêm
  một câu vào lý do của II.
- Added sections: không. Removed sections: không.
- MINOR theo yêu cầu của chủ dự án: thêm một ngoại lệ có phạm vi rõ cho quy tắc định dạng dữ liệu; mọi quy định khác
  của II giữ nguyên. Dữ liệu do Backoffice 3.3.0 ghi vẫn hợp lệ theo 3.4.0.
- Lý do: chủ dự án (kiêm tech lead) chốt ngày 2026-10-29 khi viết spec 027: id tăng theo thời gian tạo để chuẩn bị
  phân trang dạng con trỏ ở feature sau. Collection hệ thống giữ v4 vì `POST /users/invite` của cả hai app chỉ nhận
  role là UUID v4.
- Templates: ✅ .specify/templates/plan-template.md (phiên bản, dòng II); ✅ SPECKIT-GUIDE.md (Nguyên tắc II trong
  prompt constitution, mục "Sửa constitution theo feature", bước 0 của 027); spec, tasks, checklist template không nhắc
  mục này.
- Follow-up: feature 027 (`specs/027-uuid-v7-primary-keys/spec.md`, D-192). Plan các feature 001–026 giữ Constitution
  Check theo phiên bản lúc viết.

Sync Impact Report (3.3.0, 2026-10-28)
- Version change: 3.2.0 → 3.3.0
- Modified principles: VII. Triển khai đa instance: BE ngang hàng với Directus trên cùng DB và Redis (bỏ nghĩa chung
  pool sau load balancer); khi chạy cạnh Directus, Backoffice PHẢI ở domain riêng, Directus giữ domain, `/admin`,
  Ingress, Deployment và không vào pool API của Backoffice, pool API của Backoffice chỉ gồm replica BE; FE và BE của
  Backoffice nên chung domain của Backoffice (giữ "nên" cho cấu hình cross-site của 012).
  VIII. Kế thừa toàn bộ biến môi trường của Directus: `PUBLIC_URL` là biến duy nhất bản Backoffice đặt riêng khi chạy
  cạnh Directus (ngoại lệ T079 của 019 thành quy tắc).
  IV. Chạy song song an toàn: sửa lý do (replica bất kỳ của Backoffice; hai app dùng chung trạng thái, token dùng được
  ở app kia, cookie theo domain).
- MINOR theo yêu cầu của chủ dự án: các quy định đa instance giữ nguyên, thêm ràng buộc domain riêng. Bố cục chung
  domain của 019 (Directus trong pool của Backoffice) hợp lệ theo 3.2.0, không còn hợp lệ từ 3.3.0; spec 026 bỏ nó.
- Lý do: chủ dự án (kiêm tech lead) chọn ngày 2026-10-28 khi viết spec 026 (Clarifications Q2: A): Backoffice và
  Directus chạy song song thì không chung một domain.
- Templates: ✅ .specify/templates/plan-template.md (phiên bản, dòng VII, VIII); ✅ SPECKIT-GUIDE.md (Nguyên tắc VII,
  VIII trong prompt constitution, mục "Sửa constitution theo feature", bước 0 của 026); spec, tasks, checklist template
  không nhắc các mục này.
- Follow-up: feature 026 (`specs/026-separate-domain-only/spec.md`). Plan các feature 001–025 giữ Constitution Check theo
  phiên bản lúc viết.

Sync Impact Report (3.2.0, 2026-10-26)
- Version change: 3.1.0 → 3.2.0
- Modified principles: II. Dùng chung database với Directus: thêm migration riêng của Backoffice (bảng hệ thống
  `backoffice_migrations` cùng dạng `directus_migrations`, coi là collection hệ thống; không ghi `directus_migrations`;
  Directus không cần file hay cấu hình mới; chỉ được tạo bảng `backoffice_*`, thêm cột `bo_*` vào bảng `directus_*` và
  dòng `directus_fields` của chúng; chỉ có `up`, Knex, 7 vendor, chạy lại được; không có `down` hay lệnh CLI; `bootstrap`
  chạy trên mọi vendor sau migration Directus, sửa D-145 của 021); kiểm tra lúc khởi động thêm `backoffice_migrations`;
  `GET /collections` khác Directus ở bảng `backoffice_*` (ghi khác biệt).
  VII. Triển khai đa instance: migration riêng trong `bootstrap` chạy dưới lock dùng chung (Redis khi có cấu hình);
  migration Directus trong `bootstrap` vẫn không có lock.
- Modified sections: "Quy trình phát triển và cổng kiểm tra": Reviewer chấp nhận ghi vào `directus_*` qua migration
  riêng của Backoffice theo Nguyên tắc II.
- Không đổi: V (test đối chiếu so dump DB, bỏ qua bảng `backoffice_*`, cột `bo_*` và dòng `directus_fields` của chúng).
- MINOR: thêm ngoại lệ có điều kiện cho II và VII; mọi thứ hợp lệ theo 3.1.0 vẫn hợp lệ.
- Lý do: chủ dự án (kiêm tech lead) chọn ngày 2026-10-26 khi viết spec 022 (ẩn hiện ô tìm kiếm, Import, Export theo
  collection): cần nhiều migration riêng về sau và không đụng vào Directus đang chạy chung DB.
- Templates: ✅ .specify/templates/plan-template.md (phiên bản, dòng II, VII); ✅ SPECKIT-GUIDE.md (bảng quyết định,
  trạng thái prompt 022); spec, tasks, checklist template không nhắc các mục này.
- Follow-up: feature 022 (`specs/022-collection-ui-toggles/spec.md`, D-179..D-181). Plan các feature 001–021 giữ
  Constitution Check theo phiên bản lúc viết.
- Chủ dự án (kiêm tech lead) yêu cầu chạy và commit sửa đổi này ngày 2026-10-26 (quy trình không có PR). D-179..D-181
  của spec 022 vẫn chờ duyệt riêng.

Sync Impact Report (3.1.0, 2026-10-24)
- Version change: 3.0.0 → 3.1.0
- Modified principles: IX. Đổi thương hiệu Directus thành Backoffice: thêm quy ước viết tắt "DR" cho Directus trong
  comment code của `apps/web` và `apps/api`; đọc "DR" trong comment là Directus. Ngoại lệ giữ chữ "Directus": file port
  nguyên văn có test so với nguồn Directus (`apps/api/src/database/migrations/**`, seed `.yaml`), chuỗi trong code và
  tên test, tên định danh và kiểu (`DirectusError`), package `@directus/*`, đường dẫn `directus/app/...`.
- MINOR: thêm một quy ước mới trong nguyên tắc IX, không đổi ý nghĩa các quy định đã có.
- Lý do: chủ dự án (kiêm tech lead) yêu cầu ngày 2026-10-24: comment trong code không ghi tên Directus; 1536 chỗ trong
  845 file đã đổi cùng ngày.
- Templates: ✅ .specify/templates/plan-template.md (phiên bản); spec, tasks, checklist template không nhắc mục này.
- Tech lead duyệt ngày 2026-10-24 (chủ dự án; quy trình không có PR).

Sync Impact Report (3.0.0, 2026-10-22)
- Version change: 2.2.0 → 3.0.0
- Modified principles: II. Dùng chung database với Directus: bỏ "KHÔNG ĐƯỢC chạy migration hệ thống. Chỉ Directus được
  migrate."; Backoffice chạy được cùng Directus hoặc một mình; được khởi tạo DB và chạy migration giống Directus
  11.17.4 (CLI `bootstrap`, `database install`, `database migrate:latest|up|down`, seed và 101 migration port nguyên
  văn, ghim 11.17.4, custom migration trong `MIGRATIONS_PATH`), chỉ với Postgres và SQLite (vendor khác vẫn do Directus
  khởi tạo); không thêm bảng, cột hay migration hệ thống riêng; DB do Backoffice tạo dùng được với Directus 11.17.4 và
  ngược lại; kiểm tra `directus_migrations` lúc khởi động giữ nguyên (sau `bootstrap`).
  VII. Triển khai đa instance: thêm ngoại lệ thứ hai cho "KHÔNG ghi gì vào bảng hệ thống khi khởi động": lệnh
  `bootstrap` (image mặc định chạy `bootstrap` rồi `start` như Directus; chế độ chung: mỗi replica như một container
  Directus; chế độ độc lập nhiều replica: chạy một lần trong Helm Job `pre-install`/`pre-upgrade` hoặc service chạy một
  lần của compose; không có lock như Directus; clarify 021 Q1, 2026-10-22).
- Modified sections: "Quy trình phát triển và cổng kiểm tra": Reviewer từ chối ghi vào bảng hoặc cột `directus_*`
  ngoài luồng API, seed và migration của Directus (trước: ngoài luồng API).
- Không đổi: V (Directus vẫn là mốc test đối chiếu), XI (khi chạy độc lập, các mục ngoài phạm vi như gửi email,
  WebSocket, SAML, storage ngoài Local/S3 không có).
- MAJOR: định nghĩa lại Nguyên tắc II theo cách không tương thích (Backoffice được migrate và không còn bắt buộc chạy
  cùng Directus).
- Lý do: chủ dự án (kiêm tech lead) chọn ngày 2026-10-22 khi chuẩn bị feature 021: Backoffice tự khởi tạo DB, chạy
  migration và chạy production không cần Directus, DB vẫn dùng chung được với Directus 11.17.4.
- Templates: ✅ .specify/templates/plan-template.md (phiên bản, dòng II, VII); ✅ SPECKIT-GUIDE.md (bảng quyết định đã
  chốt, prompt nguồn mục II, VII); spec, tasks, checklist template không nhắc các mục này.
- Follow-up: feature 021 (`/speckit.specify` trong SPECKIT-GUIDE.md mục 6). Plan các feature 001–020 giữ Constitution
  Check theo phiên bản lúc viết.
- Tech lead duyệt ngày 2026-10-22 (chủ dự án; quy trình không có PR), gồm cả lý do ở trên.

Sync Impact Report (2.2.0, 2026-10-21)
- Version change: 2.1.0 → 2.2.0
- Modified principles: VII. Triển khai đa instance: câu "KHÔNG ghi gì vào bảng hệ thống khi khởi động" thêm một ngoại
  lệ duy nhất: dòng `directus_extensions` cho extension mới thấy lần đầu (và entry bundle), như Directus
  (`get-extensions-settings.ts`), ghi qua ItemsService và khóa Redis giữa các instance. Lý do: `/speckit.analyze` của
  020 (C1): không có dòng thì extension mặc định tắt và không bao giờ nạp khi hệ thống không có node Directus. Chủ dự án
  (kiêm tech lead) chọn sửa constitution (phương án a), 2026-10-21.
- MINOR: mở rộng có điều kiện hướng dẫn của một nguyên tắc; mọi thứ hợp lệ theo 2.1.0 vẫn hợp lệ.
- Templates: ✅ .specify/templates/plan-template.md (dòng VII); ✅ SPECKIT-GUIDE.md (prompt nguồn mục VII); spec, tasks,
  checklist template không nhắc mục này.
- Follow-up: plan 020 Constitution Check VII trỏ tới ngoại lệ này.

Sync Impact Report (2.1.0, 2026-10-21)
- Version change: 2.0.0 → 2.1.0
- Modified sections: XI. Ngoài phạm vi giai đoạn này: bỏ "Hệ thống extension" khỏi danh sách; chỉ còn
  extension loại `theme` ngoài phạm vi. Lý do: chủ dự án (kiêm tech lead) yêu cầu feature 020 (spec
  `specs/020-extensions/spec.md`, 2026-10-21): extension đã build cho Directus 11.17.4 chạy trên API và app
  mới không cần build lại, gồm marketplace và sandbox. Load balancer đưa request vào cả Directus lẫn
  Backoffice, nên extension API chỉ chạy ở Directus làm kết quả phụ thuộc node nhận request (Nguyên tắc IV).
- Modified principles: VII. Triển khai đa instance: thêm câu extension PHẢI nạp từ storage dùng chung
  (`EXTENSIONS_LOCATION`) hoặc đóng sẵn vào mọi image khi chạy nhiều instance, reload qua bus Redis như
  Directus.
- MINOR: mở rộng phạm vi và hướng dẫn; mọi thứ hợp lệ theo 2.0.0 vẫn hợp lệ.
- Templates: ✅ .specify/templates/plan-template.md (dòng VII, XI của Constitution Check);
  ✅ SPECKIT-GUIDE.md (bảng quyết định đã chốt, prompt nguồn của constitution mục VII, XI); spec, tasks,
  checklist template không nhắc mục này.
- Follow-up: các khác biệt D-17 (001), D-37 (010), D-41, D-45 (012), D-93 (016) và 011 FR-035 được gỡ ở
  feature 020 (ghi trong spec 020). Tech lead duyệt ngày 2026-10-21 (chủ dự án yêu cầu; quy trình không có PR).

Sync Impact Report (2.0.0, 2026-10-15)
- Version change: 1.5.0 → 2.0.0
- Modified principles: XII. Giao diện theo design-system: design-system chuyển từ bộ E-Hiring (token
  `--eh-*`, Tailwind v3) sang TailAdmin (Vue, MIT, Figma Community CC BY 4.0): dùng thẳng tên theme của
  TailAdmin (`brand-*`, `gray-*`, `success-*`, `warning-*`, `error-*`, `font-outfit`, `shadow-theme-*`...),
  design-system quyết định cả bố cục khung (sidebar, header, nội dung, panel); bỏ danh sách câu hỏi mở của
  migration-guide E-Hiring (primary, font, màu trạng thái, radius, theme tối đã có giá trị TailAdmin). Chủ dự
  án yêu cầu ngày 2026-10-15 khi xem thử app 012 (bố cục quá giống Directus). MAJOR: định nghĩa lại một
  nguyên tắc theo cách không tương thích (tên token, nguồn theme).
- Templates: ✅ .specify/templates/plan-template.md (dòng XII); ✅ CLAUDE.md (mục Design system (FE));
  ✅ SPECKIT-GUIDE.md (mục XII của prompt constitution); spec, tasks, checklist template không cần sửa.
- Follow-up: feature 012 Phase 11 đổi theme và bố cục `apps/web`; spec 012 sửa FR-020, FR-026, FR-028,
  FR-063 – FR-066 và bảng câu hỏi mở Q-1 – Q-8.

Sync Impact Report (1.5.0, 2026-10-14)
- Version change: 1.4.0 → 1.5.0
- Added principles: XII. Giao diện theo design-system. `design-system/` (E-Hiring Design System: token
  `--eh-*`, quy ước component Vue 3 + Reka UI) là nguồn chuẩn phần nhìn của `apps/web`; luồng và hành vi
  vẫn theo Directus app (VI). Bộ này viết cho Tailwind v3 nên token phải khai báo lại bằng `@theme` của
  Tailwind 4. Quyết định chưa duyệt trong `docs/migration-guide.md` phải ghi thành câu hỏi mở. Chủ dự án
  yêu cầu trước khi làm các feature FE (012 trở đi). Đặt số XII để không đổi số mục XI đang được các
  spec 001–011 tham chiếu; mục XII nằm trong Core Principles, ngay sau X. Branding trong settings áp
  lên token như Directus (`project_color` chỉ cho logo, trang public/share, favicon; theme overrides đè
  token): chủ dự án chọn ngày 2026-10-14, không tạo khác biệt với Directus.
- Modified sections: "Quy trình phát triển và cổng kiểm tra": Constitution Check gồm XII cho feature có
  FE; Reviewer từ chối component dùng hex thô hay màu palette Tailwind. MINOR: thêm nguyên tắc mới.
- Templates: ✅ .specify/templates/plan-template.md (dòng XII, v1.5.0); ✅ SPECKIT-GUIDE.md (prompt nguồn
  của constitution, mục XII); ✅ CLAUDE.md (mục Design system (FE)); ✅ spec, tasks, checklist template
  không cần sửa (câu hỏi mở đi vào phần clarification sẵn có của spec).
- Deferred TODOs: thư mục `design-system/` chưa được commit; phải commit cùng thay đổi này để
  nguyên tắc XII trỏ đúng file trên mọi máy và CI. Chủ dự án yêu cầu ngày 2026-10-14 (quy trình không
  có PR).

Sync Impact Report (1.4.0, 2026-10-12)
- Version change: 1.3.0 → 1.4.0
- Modified principles: II. Dùng chung database với Directus: câu "KHÔNG ĐƯỢC tạo, sửa, xóa bảng hay cột hệ
  thống `directus_*`" đổi thành "KHÔNG ĐƯỢC tạo, sửa, xóa bảng hệ thống `directus_*` hay cột gốc của chúng" và
  thêm "ĐƯỢC, như Directus: thêm, sửa, xóa cột người dùng trong collection hệ thống qua API fields; tạo, xóa
  index trên cột hệ thống qua `schema.is_indexed`". Lý do: Directus 11.17.4 cho phép hai việc đó qua
  `/fields` và `/schema/apply`; app Directus, bộ blackbox `change-fields.test.ts` và ma trận quyền của
  feature 004 dựa vào hành vi này. Chủ dự án chọn làm như Directus khi clarify feature 006 (2026-10-12).
  Xóa bảng hệ thống vẫn bị cấm: Directus không chặn `DELETE /collections/directus_*`, app mới trả 403
  (khác biệt D-32 của spec 006). MINOR: mở rộng hướng dẫn của một nguyên tắc; mọi thứ hợp lệ theo 1.3.0
  vẫn hợp lệ.
- Added/removed sections: không
- Templates: ✅ .specify/templates/plan-template.md (dòng II của Constitution Check); ✅ SPECKIT-GUIDE.md
  (prompt nguồn của constitution, mục II); ✅ spec, tasks, checklist template không nhắc mục này.
- Deferred TODOs: không. Tech lead duyệt ngày 2026-10-12 (chủ dự án xác nhận; quy trình không có PR).

Sync Impact Report (1.3.0, 2026-10-10)
- Version change: 1.2.0 → 1.3.0
- Modified sections: XI. Ngoài phạm vi giai đoạn này: "SSO bằng LDAP, OAuth2, SAML (chỉ làm OpenID Connect)" đổi
  thành "SSO bằng SAML (làm OpenID Connect, OAuth2, LDAP)". Lý do: app mới dùng chung `.env` với Directus; nếu Directus
  có provider OAuth2 hoặc LDAP mà app mới bỏ qua, request refresh của người dùng SSO rơi vào app mới sẽ lỗi và người
  dùng bị đăng xuất. Chủ dự án chọn khi clarify feature 003 (hỗ trợ đầy đủ OAuth2, LDAP ngay trong 003).
  MINOR: thu hẹp danh sách ngoài phạm vi (mở rộng phạm vi); mọi thứ hợp lệ theo 1.2.0 vẫn hợp lệ.
- Added/removed sections: không
- Templates: ✅ .specify/templates/plan-template.md (dòng XI của Constitution Check); ✅ SPECKIT-GUIDE.md (bảng tóm
  tắt và prompt nguồn của constitution); ✅ spec, tasks, checklist template không nhắc mục này.
- Deferred TODOs: không. Tech lead đã duyệt ngày 2026-10-10 (chủ dự án xác nhận; quy trình không có PR).

Sync Impact Report (1.2.0, 2026-10-10)
- Version change: 1.1.0 → 1.2.0
- Modified principles: VII. Triển khai đa instance: câu "KHÔNG dùng cache hay lock trong bộ nhớ process"
  đổi thành "KHÔNG dùng cache hay lock trong bộ nhớ process làm nguồn dữ liệu duy nhất. Cache trong process
  chỉ được phép khi được dựng lại từ DB hoặc Redis và bị xóa qua bus Redis trên mọi instance, như Directus."
  Câu tương ứng của Reviewer ở "Quy trình phát triển và cổng kiểm tra" sửa theo. Lý do: Directus 11.17.4
  giữ SchemaOverview, lớp local của permissions cache (và cache GraphQL schema) trong bộ nhớ process và xóa
  qua bus Redis; feature 002, 004, 011 cần làm giống. Chủ dự án yêu cầu khi phân tích feature 002.
  MINOR: mở rộng hướng dẫn của một nguyên tắc; mọi thứ hợp lệ theo 1.1.0 vẫn hợp lệ.
- Added/removed sections: không
- Templates: ✅ .specify/templates/plan-template.md (dòng VII của Constitution Check);
  ✅ SPECKIT-GUIDE.md (prompt nguồn của constitution); ✅ spec, tasks, checklist template không nhắc câu này.
- Deferred TODOs: không

Sync Impact Report (1.1.0, 2026-10-09)
- Version change: 1.0.0 → 1.1.0
- Modified principles: VI. Kiến trúc: thư viện UI của `apps/web` đổi từ PrimeVue sang Reka UI. Lý do: từ bản
  5.0 PrimeVue chuyển sang license thương mại PrimeUI (cần license key, bản miễn phí chỉ cho tổ chức dưới
  1 triệu USD doanh thu và dưới 5 lập trình viên). Reka UI (MIT, headless) là thư viện Directus app đang dùng
  (`reka-ui` 2.8.2), nên giữ được hành vi component như Directus, còn giao diện là style riêng của Backoffice.
  MINOR: đổi lựa chọn công nghệ trong
  nguyên tắc, chưa có code FE nào phụ thuộc PrimeVue.
- Templates: ✅ không template nào nhắc PrimeVue; ✅ SPECKIT-GUIDE.md, CLAUDE.md đã sửa theo.

Sync Impact Report (1.0.0)
- Version change: (template, chưa có) → 1.0.0
- Modified principles: không (lần ban hành đầu tiên)
- Added principles:
  I. Directus là nguồn tham chiếu, chỉ đọc
  II. Dùng chung database với Directus
  III. API giống hệt Directus
  IV. Chạy song song an toàn
  V. Kiểm thử đối chiếu là bắt buộc
  VI. Kiến trúc
  VII. Triển khai đa instance
  VIII. Kế thừa toàn bộ biến môi trường của Directus
  IX. Đổi thương hiệu Directus thành Backoffice
  X. Chất lượng, quy trình và vận hành
- Added sections: "XI. Ngoài phạm vi giai đoạn này", "Quy trình phát triển và cổng kiểm tra", "Governance"
- Removed sections: không
- Templates:
  ✅ .specify/templates/plan-template.md (Constitution Check điền cổng I–XI)
  ✅ .specify/templates/spec-template.md (thêm mục "Khác biệt so với Directus")
  ✅ .specify/templates/tasks-template.md (test là bắt buộc, thêm test đối chiếu)
  ✅ .specify/templates/checklist-template.md, agent-file-template.md (không tham chiếu nguyên tắc, không cần sửa)
  ✅ .claude/commands/speckit.tasks.md (bỏ "Tests are OPTIONAL", test là bắt buộc)
  ✅ .claude/commands/speckit.*.md còn lại (tham chiếu constitution chung, không cần sửa)
  ✅ SPECKIT-GUIDE.md (prompt nguồn của constitution, đã khớp)
- Deferred TODOs: không
-->

# Backoffice Constitution

## Core Principles

### I. Directus là nguồn tham chiếu, chỉ đọc

- KHÔNG ĐƯỢC sửa, xóa hay tạo file trong thư mục `directus/`.
- ĐƯỢC copy code từ `directus/` sang `apps/` và `libs/`. File copy hoặc port PHẢI ghi đường dẫn
  file gốc trong comment đầu file, tính từ thư mục `directus/` (ví dụ `// Ported from DR: api/src/services/items.ts`;
  "DR" là Directus, xem Nguyên tắc IX).
- Hành vi chuẩn là hành vi của Directus 11.17.4 (api 35.2.0, app 15.10.0). Khi spec không nói rõ,
  app mới PHẢI làm giống Directus.

Lý do: `directus/` là mốc so sánh cho mọi test đối chiếu. Sửa nó làm mất mốc so sánh.

### II. Dùng chung database với Directus

- Backoffice PHẢI chạy được cùng Directus trên một DB (như trước 3.0.0) hoặc một mình, không cần
  Directus.
- ĐƯỢC khởi tạo DB và chạy migration giống Directus 11.17.4: CLI `bootstrap`, `database install`,
  `database migrate:latest|up|down`. Seed và 101 migration hệ thống PHẢI là bản port nguyên văn từ
  `directus/api/src/database/{seeds,migrations}`, ghim ở 11.17.4; custom migration trong
  `MIGRATIONS_PATH` chạy như Directus.
- Backoffice tự khởi tạo và migrate Directus với Postgres và SQLite. Vendor khác: DB PHẢI do Directus
  khởi tạo và migrate; Backoffice chỉ kiểm tra `directus_migrations` (migration riêng ở dưới vẫn chạy).
- Ngoài seed, migration port từ Directus 11.17.4 và migration riêng của Backoffice (ý dưới), KHÔNG ĐƯỢC
  thêm bảng, cột hay migration hệ thống, và KHÔNG ĐƯỢC tạo, sửa, xóa bảng hệ thống `directus_*` hay cột
  gốc của chúng. DB do Backoffice tạo PHẢI dùng được với Directus 11.17.4 và ngược lại. ĐƯỢC, như
  Directus: thêm, sửa, xóa cột người dùng trong collection hệ thống qua API fields; tạo, xóa index trên
  cột hệ thống qua `schema.is_indexed`.
- Migration riêng của Backoffice (từ 3.2.0, feature 022):
  - Trạng thái ghi trong bảng hệ thống `backoffice_migrations` (`version`, `name`, `timestamp`, cùng
    dạng `directus_migrations`); Backoffice coi bảng này là collection hệ thống như
    `directus_migrations`. Backoffice KHÔNG ĐƯỢC ghi, xóa dòng nào trong `directus_migrations`;
    Directus KHÔNG cần file, biến môi trường hay cấu hình mới.
  - Migration riêng chỉ ĐƯỢC: tạo bảng tiền tố `backoffice_`; thêm cột tiền tố `bo_` vào bảng
    `directus_*`; thêm dòng `directus_fields` của các cột đó. KHÔNG ĐƯỢC sửa, xóa bảng hay cột gốc của
    Directus.
  - Mỗi migration riêng chỉ có `up`, chỉ dùng Knex, chạy được trên 7 vendor, chạy lại được trên DB đã
    có thay đổi của nó. Không có `down` và không có lệnh CLI riêng; rollback làm tay trên DB.
  - `bootstrap` chạy migration riêng còn thiếu trên mọi vendor, sau khi migration Directus đã đủ.
  - Directus chỉ thấy thêm cột `bo_*` và bảng `backoffice_*` (bảng chưa quản lý trong Data Model).
    `GET /collections` của hai app khác nhau ở các bảng `backoffice_*`; spec PHẢI ghi khác biệt này.
- Khi khởi động (sau `bootstrap`), app mới PHẢI đối chiếu bảng `directus_migrations` với danh sách
  migration của 11.17.4, và `backoffice_migrations` với danh sách migration riêng. Nếu lệch, app PHẢI
  dừng và báo lỗi rõ ràng (migration thiếu hoặc thừa).
- Dữ liệu app mới ghi ra (users, sessions, activity, revisions, files, hash mật khẩu argon2, uuid,
  ngày giờ, JSON) PHẢI có định dạng giống hệt Directus, để hai bên đọc ghi lẫn nhau được.
  - Ngoại lệ (từ 3.4.0, spec 027): field có special `uuid` của collection người dùng, khi API
    Backoffice tự sinh giá trị, là UUID v7 (RFC 9562), cùng dạng chuỗi 36 ký tự 8-4-4-4-12 nên
    Directus 11.17.4 đọc ghi được. Collection hệ thống (`directus_*`, `backoffice_*`) PHẢI giữ UUID
    v4 như Directus, kể cả field người dùng thêm vào đó. Giá trị client gửi PHẢI giữ nguyên.
- ĐƯỢC tạo và sửa bảng dữ liệu người dùng qua API collections/fields/relations, giống Directus.

Lý do: hai app có thể chạy trên cùng một DB. Một bên đổi schema hệ thống hoặc định dạng dữ liệu thì
bên kia hỏng. Seed và migration port nguyên văn giữ cho DB do Backoffice tạo giống DB do Directus tạo.
UUID v7 chỉ khác v4 ở ký tự version và cách sinh, nên hai app vẫn đọc ghi lẫn nhau; collection hệ
thống giữ v4 vì Directus có chỗ chỉ nhận v4 (role của `POST /users/invite`).

### III. API giống hệt Directus

- REST API PHẢI giữ nguyên: path; query (`fields`, `filter`, `search`, `sort`, `limit`, `offset`,
  `page`, `meta`, `aggregate`, `groupBy`, `deep`, `alias`, `export`); response `{data, meta}`;
  lỗi `{errors: [{message, extensions: {code}}]}`; HTTP status; header; tên cookie.
- `@directus/sdk` và mọi client đang gọi Directus PHẢI trỏ sang app mới được mà không cần sửa.
- GraphQL (`/graphql`, `/graphql/system`) PHẢI tương thích, trừ subscription.

Lý do: client hiện có là tiêu chí chấp nhận. Mọi khác biệt API đều là lỗi, trừ khi đã ghi nhận
theo Nguyên tắc X.

### IV. Chạy song song an toàn

- Dùng chung `SECRET` và cách ký JWT. Token do app này cấp PHẢI dùng được ở app kia.
- Dùng chung Redis: cùng namespace, cache key, kênh bus, rate limiter. Thay đổi schema hoặc
  permission ở app nào thì cache ở app kia cũng PHẢI bị xóa.
- Flow theo lịch PHẢI dùng lock trên Redis, mỗi lượt chỉ một instance chạy. Flow theo sự kiện chạy
  ở instance nhận request.
- KHÔNG ĐƯỢC giả định là instance duy nhất. KHÔNG ĐƯỢC giữ state quan trọng trong bộ nhớ của một
  process.
- PHẢI đọc cùng tên biến môi trường như Directus (`DB_*`, `SECRET`, `REDIS*`, `CACHE_*`,
  `STORAGE_*`, `PUBLIC_URL`...).

Lý do: request của một user có thể đi vào bất kỳ replica nào của Backoffice, và hai app dùng chung
trạng thái trên DB, Redis: token do app này cấp dùng được ở app kia (cookie theo domain của từng app),
thay đổi ở app nào cũng hiện ngay ở app kia.

### V. Kiểm thử đối chiếu là bắt buộc (NON-NEGOTIABLE)

- Mỗi endpoint PHẢI có test chạy với cả Directus thật và app mới, rồi so sánh status, body và tác
  động lên DB.
- Tái sử dụng bộ test trong `directus/tests/blackbox` (copy sang, cấu hình URL để chạy với cả hai
  app).
- Feature CHƯA xong khi còn khác biệt chưa được ghi lại và chấp nhận trong spec.
- PostgreSQL là DB chính: mọi PR PHẢI chạy đủ test đối chiếu trên Postgres. MySQL và SQLite chạy bộ
  test rút gọn ở mọi PR. MSSQL, Oracle, CockroachDB chạy đủ test hằng đêm.

Lý do: "giống Directus" chỉ kiểm chứng được bằng cách chạy cùng request trên cả hai app.

### VI. Kiến trúc

- Node 22 và pnpm 10 (giống Directus). Nx monorepo: `apps/api` (NestJS), `apps/web` (Vue 3 +
  Reka UI + Pinia + Vue Router), libs dùng chung (types, filter, validation, utils).
- BE: mỗi service của Directus tương ứng một provider NestJS. Controller mỏng, logic nằm trong
  service. Truy cập DB bằng Knex, KHÔNG dùng ORM.
- FE: viết mới bằng Composition API, giữ nguyên luồng màn hình, route và hành vi của Directus app.
  ĐƯỢC copy logic hoặc composable từ `directus/app` khi cần.
- FE hỗ trợ desktop, tablet và điện thoại (màn hình từ 360px) trên Chrome, Edge, Firefox, Safari bản mới.
  Kéo tile ở canvas Flows, ở lưới Insights và kéo khung cắt ảnh ĐƯỢC chỉ chạy bằng chuột (từ 3.6.0).
- FE hỗ trợ hai ngôn ngữ giao diện vi-VN và en-US, copy từ `directus/app/src/lang`. Kiến trúc i18n
  PHẢI cho phép thêm ngôn ngữ sau.
- TypeScript strict, ESLint, Prettier. Mỗi thay đổi PHẢI có test.

Lý do: bám cấu trúc service và Knex của Directus giúp port code trực tiếp và giữ đúng SQL sinh ra.

### VII. Triển khai đa instance

- FE build ra file tĩnh, chạy trong một container nginx. URL API và cấu hình PHẢI đọc lúc chạy
  (runtime config), KHÔNG ghi cứng lúc build. Một image dùng cho mọi môi trường.
- BE PHẢI chạy được nhiều container cùng lúc sau load balancer, ngang hàng với các instance
  Directus trên cùng DB và Redis. Không cần sticky session.
- Khi chạy nhiều instance, Redis là bắt buộc cho cache, bus, rate limiter, lock flow theo lịch và
  lock upload TUS. KHÔNG dùng cache hay lock trong bộ nhớ process làm nguồn dữ liệu duy nhất. Cache
  trong process chỉ được phép khi được dựng lại từ DB hoặc Redis và bị xóa qua bus Redis trên mọi
  instance, như Directus.
- File và ảnh đã transform PHẢI lưu trên storage dùng chung (S3, GCS, Azure hoặc volume dùng
  chung). KHÔNG dùng storage local riêng từng container.
- Khi chạy nhiều instance, extension PHẢI nạp từ storage dùng chung (`EXTENSIONS_LOCATION`) hoặc đóng
  sẵn vào mọi image; cài, gỡ, bật tắt PHẢI reload mọi instance (cả Directus) qua bus Redis như Directus.
- Khởi động nhiều replica cùng lúc PHẢI an toàn: chỉ đọc và kiểm tra migration, KHÔNG ghi gì vào
  bảng hệ thống khi khởi động. Hai ngoại lệ:
  - tạo dòng `directus_extensions` cho extension mới thấy lần đầu, như Directus, qua ItemsService và có
    khóa Redis giữa các instance;
  - lệnh `bootstrap`: image API mặc định chạy `bootstrap` rồi `start` như Dockerfile của Directus; ở chế độ
    chạy chung, mỗi replica khởi động như một container Directus. Ở chế độ độc lập với nhiều replica,
    `bootstrap` PHẢI chạy một lần trong Helm Job `pre-install`/`pre-upgrade` hoặc service chạy một lần của
    compose; các replica chỉ chạy `start`. Migration Directus trong `bootstrap` không có lock, như
    Directus; migration riêng của Backoffice (Nguyên tắc II, từ 3.2.0) PHẢI chạy dưới lock dùng chung
    (Redis khi có cấu hình Redis), mỗi lúc một process.
- PHẢI có `/server/health` cho readiness và liveness probe. Khi nhận SIGTERM: ngừng nhận request
  mới, chạy nốt request đang dở, đóng kết nối DB và Redis rồi mới thoát.
- Khi chạy cạnh Directus (chung DB, Redis, storage), Backoffice PHẢI ở domain riêng: Directus giữ
  domain, `/admin`, Ingress, Deployment của nó và KHÔNG vào pool API của Backoffice; pool API của
  Backoffice chỉ gồm replica BE (từ 3.3.0, spec 026).
- FE và BE của Backoffice nên đặt chung domain của Backoffice: `/admin/*` vào FE, các path API còn
  lại vào BE, giống bố cục của Directus.

Lý do: hệ thống chạy trên nhiều container ngang hàng, có thể bị tắt hoặc thêm bất kỳ lúc nào.

### VIII. Kế thừa toàn bộ biến môi trường của Directus

- BE PHẢI đọc toàn bộ biến môi trường Directus 11.17.4 hỗ trợ (danh sách và giá trị mặc định trong
  `directus/packages/env/src/constants/defaults.ts` và `directus-variables.ts`), kể cả biến động
  như `DB_*`, `STORAGE_<LOCATION>_*`, `AUTH_<PROVIDER>_*`, `EMAIL_*`, `CACHE_*`, `REDIS_*`.
- Giữ nguyên tên biến, giá trị mặc định và cách đọc: tiền tố ép kiểu (`string:`, `number:`,
  `regex:`, `array:`, `json:`, `boolean:`), hậu tố `_FILE` để đọc secret từ file, `CONFIG_PATH` với
  file `.env`, `.json`, `.yaml`, `.js`.
- KHÔNG đổi tên biến khi đổi thương hiệu. KHÔNG tạo biến mới thay thế biến đã có. Biến chỉ app mới
  cần PHẢI dùng tiền tố `BACKOFFICE_` và PHẢI có giá trị mặc định an toàn.
- Biến Directus mà app mới chưa hỗ trợ: ghi cảnh báo khi khởi động, KHÔNG dừng app.
- Khi deploy, cùng một file `.env`, ConfigMap, Secret đang dùng cho Directus PHẢI chạy được ngay
  cho BE mới mà không cần khai báo lại. FE nhận cấu hình lúc chạy từ chính các biến này (ví dụ
  `PUBLIC_URL`). Ngoại lệ duy nhất khi chạy cạnh Directus: bản Backoffice đặt riêng `PUBLIC_URL`
  theo domain của nó (Nguyên tắc VII, từ 3.3.0).

Lý do: đội vận hành chỉ duy trì một bộ cấu hình cho cả hai app.

### IX. Đổi thương hiệu Directus thành Backoffice

- Trong app mới, chữ "Directus" mà người dùng hoặc lập trình viên nhìn thấy PHẢI đổi thành
  "Backoffice", miễn là không ảnh hưởng luồng hoạt động hay khả năng chạy song song.
- ĐƯỢC đổi: tên hiển thị, tiêu đề trang, logo, favicon, chuỗi dịch i18n, email template, tên mặc
  định khi `project_name` trống (ví dụ nhãn issuer TFA), header `X-Powered-By`, tiêu đề tài liệu
  OpenAPI, log message, tên package nội bộ (`@directus/*` copy sang thành `@backoffice/*`), tên
  class, biến, comment trong code mới, key localStorage của FE, giá trị mặc định `METRICS_NAME_PREFIX`
  (`backoffice_`) và `METRICS_HEALTH_CHECK_PREFIX` (`backoffice-metric-`) (từ 3.5.0; muốn dashboard giám sát
  dùng chung với Directus thì đặt `METRICS_NAME_PREFIX=directus_`).
- PHẢI giữ nguyên vì ảnh hưởng luồng hoặc tương thích: tên bảng và cột `directus_*`; tên collection
  hệ thống trong API (`directus_users`...); JWT issuer `directus`; tên cookie mặc định
  (`directus_refresh_token`, `directus_session_token`); namespace Redis mặc định (`directus:bus`,
  `directus:lock`, `system-cache`); tên biến môi trường; tên event; mã lỗi; tên type GraphQL;
  thư viện bên thứ ba (`@directus/sdk`); dữ liệu trong DB (không sửa `project_name` hay settings
  đang dùng chung).
- Comment trong code của `apps/web` và `apps/api` viết Directus là "DR" (chủ dự án, 2026-10-24): đọc "DR"
  trong comment là Directus ("the DR app" là app Directus, "DR image" là image `directus/directus`, "DR v-select" là
  component `v-select` của Directus). Code mới PHẢI theo quy ước này. Giữ chữ "Directus" ở: file port nguyên văn có
  test so với nguồn Directus (`apps/api/src/database/migrations/**`, seed `.yaml`), chuỗi trong code và tên test, tên
  định danh và kiểu (`DirectusError`), package `@directus/*`, đường dẫn `directus/app/...`. `pnpm run
  check-dr-comments` (job `quality` của CI) chặn comment mới vi phạm.
- Khi không chắc một chỗ đổi tên có ảnh hưởng luồng hay không: giữ nguyên và ghi vào danh sách cần
  xác nhận.
- Test đối chiếu ĐƯỢC bỏ qua các khác biệt do đổi thương hiệu, nhưng PHẢI liệt kê rõ trong danh sách
  khác biệt được chấp nhận.

Lý do: thương hiệu chỉ là lớp hiển thị. Định danh kỹ thuật dùng chung với Directus phải giữ nguyên.

### X. Chất lượng, quy trình và vận hành

- Ngôn ngữ: `spec.md`, `plan.md`, `tasks.md` và tài liệu viết tiếng Việt. Tên biến, comment, commit
  message và PR viết tiếng Anh. Commit theo Conventional Commits.
- CI trên GitHub Actions. Mỗi PR PHẢI pass: lint, typecheck, unit test, test đối chiếu với Directus,
  E2E (với FE), build Docker image.
- Coverage tối thiểu: 80% cho `apps/api` và libs BE, 60% cho `apps/web`. Dưới ngưỡng thì không
  merge.
- Bảo mật trong CI: quét dependency (pnpm audit, Dependabot), quét secret (gitleaks), phân tích mã
  (CodeQL). KHÔNG commit secret.
- Hiệu năng: với cùng request và dữ liệu, p95 latency và throughput của BE mới KHÔNG được tệ hơn
  Directus quá 10%. Đo bằng benchmark tự động (autocannon, giống `directus/tests/blackbox`) cho các
  endpoint chính: items, auth, files, assets.
- Quy mô thiết kế: tới 2.000 user đồng thời, collection lớn nhất khoảng 10 triệu bản ghi. Benchmark
  và test hiệu năng dùng dữ liệu ở quy mô này.
- Giám sát: log JSON bằng pino, cùng biến `LOG_LEVEL`, `LOG_STYLE` như Directus, mỗi request có
  request id. Endpoint `/metrics` định dạng Prometheus, cùng biến `METRICS_*` và cùng tên metric
  như Directus.
- Không gửi email: mọi chỗ Directus gửi mail (quên mật khẩu, mời user, operation Send Email, email
  thông báo) vẫn PHẢI chạy đúng luồng và trả về như Directus, chỉ bỏ qua bước gửi và ghi log cảnh
  báo.
- Mọi khác biệt so với Directus PHẢI ghi trong spec, nêu lý do, và được tech lead duyệt trong PR.

Lý do: ngưỡng đo được giúp quyết định merge khách quan, không dựa vào cảm nhận.

### XII. Giao diện theo design-system

- `design-system/` là nguồn chuẩn về giao diện của `apps/web`, dựa trên TailAdmin (bản Vue miễn phí, giấy
  phép MIT, © TailAdmin; file Figma Community theo CC BY 4.0, ghi công trong `design-system/README.md`).
  Luồng màn hình, route và hành vi vẫn theo Directus app (Nguyên tắc VI); design-system quyết định phần
  nhìn và bố cục khung (sidebar, header, vùng nội dung, panel chi tiết).
- Spec, plan và component FE PHẢI đọc trước `design-system/README.md`, `docs/component-specs.md`,
  `docs/layout-patterns.md` và `qa/handoff-checklist.md`.
- Màu, font, cỡ chữ, shadow, z-index và breakpoint PHẢI lấy từ theme `design-system/tokens/theme.css`,
  dùng đúng tên của TailAdmin (`brand-*`, `gray-*`, `success-*`, `warning-*`, `error-*`, `blue-light-*`,
  `orange-*`, `theme-pink-500`, `theme-purple-500`, `white`, `black`, `font-outfit`, `text-theme-*`,
  `text-title-*`, `shadow-theme-*`). Spacing và radius dùng thang mặc định của Tailwind như TailAdmin.
  KHÔNG dùng mã hex thô, KHÔNG dùng màu palette Tailwind ngoài theme này (`red-*`, `slate-*`, `sky-*`...).
- `apps/web` dùng Tailwind 4: theme khai báo bằng `@theme` chép từ design-system; chế độ tối theo class
  `dark` trên `html` (`@custom-variant dark`).
- Component PHẢI theo quy ước của `docs/component-specs.md`: primitive Reka UI,
  `<script setup lang="ts">`, `modelValue`/`update:modelValue` cho component form, đủ state
  (focus-visible, disabled, invalid, loading, empty), dùng được bằng bàn phím, label và lỗi liên kết
  với control. Không truyền đạt trạng thái chỉ bằng màu. Code của TailAdmin chỉ là tham khảo; chép
  đoạn nào thì giữ thông báo MIT ở đầu file.
- Theme design-system là giá trị mặc định. Branding trong settings PHẢI áp lên trên như Directus:
  `project_color` cho nền logo, trang public (đăng nhập), trang share, favicon và meta `theme-color`
  (KHÔNG đổi màu primary của app); `theme_light_overrides`/`theme_dark_overrides` đè biến theme có
  ánh xạ (ví dụ `primary` → `--color-brand-500`).
- Chỗ design-system chưa có (ví dụ màn CMS riêng chưa có mẫu) PHẢI ghi thành câu hỏi mở trong spec.
  KHÔNG tự chọn.

Lý do: một theme và quy ước chung giúp các module FE nhìn đồng nhất và đổi theme ở một chỗ. TailAdmin
có sẵn bố cục admin, theme sáng/tối và cùng công nghệ (Vue 3, Tailwind 4) nên các feature FE dùng lại
được ngay.

## XI. Ngoài phạm vi giai đoạn này

- SSO bằng SAML (làm OpenID Connect, OAuth2, LDAP).
- Storage Azure, GCS, Cloudinary, Supabase (chỉ làm Local và S3/tương thích S3).
- Gửi email (xem Nguyên tắc X).
- Realtime WebSocket: `/websocket`, GraphQL subscription, collaborative editing, system logs
  realtime. `/server/info` trả `websocket: false`, giống Directus khi `WEBSOCKETS_ENABLED=false`.
  App web ẩn các tính năng này như Directus app.
- Extension loại `theme`, AI/MCP, module deployment của Directus (deploy lên Vercel, Netlify...),
  visual editing, telemetry. Các loại extension khác làm ở feature 020.

Spec hoặc plan chạm vào các mục trên PHẢI dừng lại và hỏi trước. Hành vi của app mới với các mục
này PHẢI giống Directus khi tính năng đó tắt.

## Quy trình phát triển và cổng kiểm tra

- `/speckit.plan` PHẢI điền mục "Constitution Check" với từng nguyên tắc I–XI (đạt / vi phạm có lý
  do), gồm cả XII cho feature có FE. Kiểm tra lại sau Phase 1.
- `spec.md` PHẢI có mục "Khác biệt so với Directus", gồm cả khác biệt do đổi thương hiệu (IX) và
  danh sách tên cần xác nhận.
- `tasks.md` PHẢI có task test đối chiếu cho mỗi endpoint thêm hoặc sửa (V), và test cho mỗi thay
  đổi (VI).
- Reviewer PHẢI từ chối PR khi: có file trong `directus/` bị đổi; có ghi vào bảng hoặc cột hệ thống
  `directus_*` ngoài luồng API, seed, migration của Directus và migration riêng của Backoffice (Nguyên tắc II); có lock hoặc state quan trọng trong bộ nhớ process, hoặc
  cache trong process không dựng lại được từ DB/Redis hay không bị xóa qua bus Redis (Nguyên tắc VII);
  có khác biệt với Directus chưa ghi trong spec; CI chưa pass đủ các cổng ở Nguyên tắc X; component
  FE dùng mã hex thô hay màu palette Tailwind ngoài theme TailAdmin của `design-system/` (Nguyên tắc XII).

## Governance

- Constitution này đứng trên mọi quy ước và tài liệu khác của dự án. Khi mâu thuẫn, làm theo
  constitution.
- Sửa constitution: mọi thay đổi PHẢI ghi lý do (trong Sync Impact Report ở đầu file và trong PR),
  tăng phiên bản theo semver, và cập nhật các template liên quan trong `.specify/templates/`.
- Quy tắc phiên bản:
  - MAJOR: bỏ hoặc định nghĩa lại một nguyên tắc theo cách không tương thích.
  - MINOR: thêm nguyên tắc hoặc mục mới, hoặc mở rộng đáng kể nội dung.
  - PATCH: làm rõ câu chữ, sửa lỗi chính tả, không đổi ý nghĩa.
- Thay đổi constitution PHẢI được tech lead duyệt trong PR.
- Mỗi PR và mỗi lần review PHẢI kiểm tra tuân thủ. Vi phạm chỉ được chấp nhận khi ghi trong bảng
  "Complexity Tracking" của plan, có lý do và được tech lead duyệt.

**Version**: 3.6.1 | **Ratified**: 2026-10-08 | **Last Amended**: 2026-12-29
