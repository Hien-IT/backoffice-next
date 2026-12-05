# 005: CRUD items, response cache, export, event

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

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
