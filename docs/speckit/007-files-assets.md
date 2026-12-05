# 007: Files, folders, assets

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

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
