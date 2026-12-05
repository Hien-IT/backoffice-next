# 004: Phân quyền

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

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
