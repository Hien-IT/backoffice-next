# Quickstart: Hành động mặc định của nút Save (046)

Chi tiết: [contracts/migration.md](./contracts/migration.md), [contracts/web.md](./contracts/web.md). DB cần chạy migration mới:
khởi động lại container API, hoặc `node cli.js bootstrap`.

## 1. Chuẩn bị

- Một admin, một collection thường, một collection singleton.
- Một biên tập viên có app access và quyền đọc, tạo, sửa collection thường.
- Một người chỉ có quyền đọc và sửa collection đó, không có quyền tạo.

## 2. Kiểm bằng tay

1. Chưa chọn gì. Mở một item, sửa, đưa chuột lên nút Save: "Save and Quit". Bấm: về danh sách. Menu không có "Save and Quit".
2. Admin → Settings > Project → chọn "Save and Create New" → lưu. Mở một item trong cùng tab, sửa, bấm Save: form tạo mới mở ra,
   nút Save đang tắt. Gõ vào một ô: nút bật.
3. Biên tập viên tải lại trang, tạo hai item liên tiếp chỉ bằng nút Save. Nếu còn hành vi cũ và response cache đang bật với
   `CACHE_AUTO_PURGE=false`, chờ hết `CACHE_TTL` hoặc xóa cache ([research.md](./research.md) R7).
4. Mở menu: có "Save and Quit" và "Save and Stay". Chọn "Save and Quit": về danh sách.
5. Người không có quyền tạo: nút là "Save and Quit", bấm thì về danh sách.
6. Singleton: nút là "Save", không có menu, bấm thì ở lại trang.
7. Để trống ô bắt buộc rồi bấm Save, với từng giá trị: ở lại trang, thay đổi còn nguyên.
8. Bỏ chọn ở Settings > Project: trở lại như bước 1.
9. Mở Project Settings ở Directus app (khi chạy chung): có ô "Default Save Action" ở cuối form, lưu được.

## 3. Chạy test

```bash
pnpm --filter @backoffice/api exec vitest run src/database/backoffice-migrations src/database/validate-migrations.test.ts src/utils/diff-kind.test.ts
```

```bash
pnpm --filter @backoffice/web exec vitest run --project unit src/modules/content src/components/SaveOptions.test.ts src/modules/settings/routes/project
```

```bash
pnpm nx run parity-tests:env-up --vendor=postgres --profiles=app,web
```

Parity: `system/settings`, `schema-management/schema`, `bootstrap/*`, `sync/*`. E2E: `content-item`, `settings-project`,
`settings-cross-use` ([contracts/tests.md](./contracts/tests.md)). Trên máy Apple Silicon chạy `unset DOCKER_DEFAULT_PLATFORM` trước
`env-up`.

## 4. Số đo

Đã đo ngày 2026-12-30 với bản nháp của migration: [research.md](./research.md) R1, R3 đến R7, R10, R11. Lượt implement giữ lại các
phép đo này dưới dạng test. R15 đo sau, khi checklist.
