# 006: Quản lý data model

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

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
