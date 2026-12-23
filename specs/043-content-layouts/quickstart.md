# Quickstart: kiểm 043

Hành vi ở [contracts/web.md](./contracts/web.md), danh sách test ở [contracts/tests.md](./contracts/tests.md), phép đo
ở [research.md](./research.md) R9, dạng preset ở [data-model.md](./data-model.md).

Các lệnh dưới đây chép theo quickstart của 041 và `apps/web-e2e/playwright.config.ts`; chưa lệnh nào được chạy cho 043
khi viết file này.

## Cần có

- Node 22 trên PATH, Docker đang chạy, `unset DOCKER_DEFAULT_PLATFORM`.
- Môi trường parity profile `web` cho E2E (proxy-directus 8161, proxy-api 8162, cors `localhost:8181`).
- Recipe của layout đang làm đã được chủ thiết kế duyệt (Q-61 trước lượt 1, Q-62 trước lượt 2, Q-63 trước lượt 3).

## 1. Lượt 1: đo, phần chung, Tree

1. Chạy M1..M4 (research R9) và ghi kết quả vào `research.md`. Có kết quả chạm cột "Dừng và báo khi": dừng, báo chủ dự
   án, chưa viết layout.
2. Ghi D-239.1 theo M1 vào bảng khác biệt của `spec.md`.

```bash
pnpm nx run web:test:unit -- layouts/index LayoutSidebarDetail DrawerCollection PresetItemRoute bo-tree
```

```bash
pnpm nx run web:test -- --project browser bo-tree
```

```bash
pnpm --filter @backoffice/parity-tests exec vitest run src/accepted-differences.test.ts
```

Mong đợi: xanh; test của năm layout có sẵn xanh mà không sửa kỳ vọng; ba mục D-239.x có trong danh sách khác biệt.

## 2. Lượt 2: Timeline

```bash
pnpm nx run web:test:unit -- bo-timeline
```

```bash
pnpm nx run web:test -- --project browser bo-timeline
```

```bash
PERF=1 pnpm nx run web:test -- --project browser bo-timeline/perf
```

Mong đợi: xanh; 500 thanh vẽ trong ngưỡng đã đo ở M3.

## 3. Lượt 3: Spreadsheet và phần đóng

```bash
pnpm nx run web:test:unit -- bo-spreadsheet CollectionRoute use-edits-guard tabular
```

```bash
pnpm nx run web:test -- --project browser bo-spreadsheet BoTable Tabular ui-invariants
```

```bash
PERF=1 pnpm nx run web:test -- --project browser bo-spreadsheet/perf
```

Mong đợi: xanh; test của `tabular` và `BoTable` không sửa kỳ vọng.

## 4. Mọi lượt: chất lượng và bundle

```bash
pnpm nx run web:lint
```

```bash
pnpm nx run web:typecheck
```

```bash
pnpm nx run web:build
```

```bash
pnpm nx run web:check-bundle
```

Mong đợi: `check-brand`, `check-raw-colors` xanh; bundle chính trong `BUDGET_043`; ba marker `data-layout="bo-*"` chỉ
có ở chunk nạp chậm (SC-010). Target `check-bundle` ở `apps/web/project.json` chạy `node scripts/check-bundle.mjs`.

## 5. E2E

```bash
E2E_CONFIG=proxy-api pnpm nx run web-e2e:e2e -- content-layouts-bo
```

```bash
E2E_CONFIG=proxy-directus pnpm nx run web-e2e:e2e -- content-layouts-bo
```

```bash
E2E_CONFIG=cors pnpm nx run web-e2e:e2e -- content-layouts-bo
```

Mong đợi: xanh ở ba cấu hình (SC-012); ca Directus app chỉ chạy ở proxy-directus, chromium-1280.

## 6. Kiểm tay (API là Backoffice)

Dùng một collection có: `title`, `parent` (nhiều-một về chính nó), field sắp xếp tay, `start`, `end` (date), một field
`select-color`, một field boolean, một field `select-dropdown`, một field bắt buộc.

| # | Làm | Thấy |
|---|---|---|
| 1 | Content > collection > panel Layout | ô Layout có tám layout; Users, Files chỉ có năm |
| 2 | Chọn Cây | các item gốc; nút có con có nút mở; mở một nút thấy con |
| 3 | Kéo một nút vào nút khác; rồi dùng menu "Chuyển vào…" và "Chuyển ra gốc" bằng bàn phím | nút đổi chỗ, focus về menu của nút, không mở trang item; mỗi lần một `PATCH` (tab Network) |
| 4 | Kéo một nút vào con của chính nó | không thả được, không có request (tab Network) |
| 5 | Nhập tìm kiếm | danh sách phẳng, lời báo cây đang tắt; xóa tìm kiếm thì cây trở lại |
| 6 | Chọn Dòng thời gian, chọn field bắt đầu, kết thúc | mỗi item một thanh; item không có ngày kết thúc là một mốc |
| 7 | Tới, lùi, hôm nay, đổi mức thời gian; nạp lại trang | khoảng và mức được nhớ |
| 8 | Chuyển sang Bảng bằng bàn phím, Enter trên một dòng | mở item |
| 9 | Chọn Bảng tính; sửa hai ô; thêm một dòng ở cuối | ô đã đổi có dấu; thanh hiện "3 thay đổi chưa lưu"; ba nút hàng loạt bị tắt |
| 10 | Bấm một bookmark khác | hộp hỏi; "Keep Editing" giữ nguyên thay đổi |
| 11 | Lưu | một POST, một PATCH (tab Network); toast "Đã tạo 1 item" |
| 12 | Để trống ô bắt buộc rồi Lưu | lỗi ở ô, không có request |
| 13 | Ở một collection khác, mở field nhiều-một tới collection này (preset đang là Cây) | drawer dựng cây, bấm dòng là chọn, không có tay kéo |
| 14 | Đổi sang giao diện tối; thu cửa sổ về 768px | chữ đọc được, không cuộn ngang |
| 15 | Mở Documentation > Content | có ba mục mới, mỗi mục một ảnh, ở hai ngôn ngữ |
| 16 | Bấm giờ: chuyển một nút sang cha khác bằng chuột, rồi bằng bàn phím; sửa 20 ô ở 10 item rồi Lưu; thêm 5 dòng mới rồi Lưu | mỗi lần chuyển dưới 30 giây (SC-001); dưới 2 phút (SC-005); một lần bấm Lưu, không mở trang item (SC-013) |

## 7. Kiểm tay (Directus app, cùng database)

Mở cùng collection ở Directus app khi preset đang là Cây: thấy đúng điều D-239.1 ghi; đổi về Table được; mở lại ở
Backoffice thì preset theo layout vừa chọn.
