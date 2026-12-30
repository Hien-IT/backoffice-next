# Quickstart: Danh sách Flows: nhân bản, tìm kiếm và bộ lọc, tên dịch được (045)

Không cấu hình, không migration. Chạy được với API Backoffice và API Directus 11.17.4. Chi tiết:
[contracts/duplicate.md](./contracts/duplicate.md), [contracts/web.md](./contracts/web.md).

## 1. Chuẩn bị

Một tài khoản admin, vài flow có mô tả, trong đó một flow không có mô tả và một flow theo lịch đang tắt. Tạo ở Settings >
Translations khóa `approve_order`: en-US "Approve order", vi-VN "Duyệt đơn hàng".

## 2. Kiểm bằng tay

1. Settings > Flows → menu dòng → **Duplicate Flow** → tên điền sẵn "... (copy)" → Enter. Mong đợi: hộp thoại đóng, có lời báo,
   flow mới trong bảng, đang tắt. Mở flow mới: đủ thao tác và nối.
2. Mở hộp thoại, xóa hết tên: nút nhân bản bị tắt. Esc: focus về nút menu.
3. Gõ một từ của mô tả, không dấu: bảng còn đúng flow đó. Gõ chữ không có: "No Results" và nút xóa.
4. Chọn hai dòng rồi gõ từ khóa: không còn dòng nào được chọn.
5. Bộ lọc → Trigger → ô giá trị là danh sách tên trigger. Thêm "Status bằng Inactive": còn flow theo lịch đang tắt.
6. Bộ lọc → Description → trống: còn flow không có mô tả.
7. Rời trang rồi quay lại: ô tìm và bộ lọc trống.
8. Sửa một flow tay → ô Name → nút dịch → chọn `approve_order` → lưu. Danh sách, trang flow và nút flow ở trang item hiện
   "Approve order". Đổi ngôn ngữ bằng nút EN/VI: thành "Duyệt đơn hàng", không tải lại trang.

## 3. Chạy test

```bash
pnpm --filter @backoffice/web exec vitest run --project unit src/modules/settings/routes/flows src/utils src/interfaces/_system/system-filter
```

```bash
pnpm --filter @backoffice/web exec vitest run --project browser src/modules/settings/routes/flows
```

```bash
pnpm nx run parity-tests:env-up --vendor=postgres --profiles=app,web
```

E2E: `settings-flows-overview`, `settings-flows-cross-use`, `responsive` ([contracts/tests.md](./contracts/tests.md)). Trên máy
Apple Silicon chạy `unset DOCKER_DEFAULT_PLATFORM` trước `env-up`.

## 4. Số đo

Đã đo ngày 2026-12-30: [research.md](./research.md) R1 (nhân bản), R2 (giới hạn 100 thao tác), R5 (bộ lọc), R10 (Directus app).
Lượt implement giữ lại các phép đo này dưới dạng test.
