# Quickstart: kiểm 041

Chi tiết hành vi ở [contracts/web.md](./contracts/web.md), danh sách test ở [contracts/tests.md](./contracts/tests.md),
phép đo ở [research.md](./research.md) R10.

## Cần có

- Node 22 trên PATH, Docker đang chạy; image `hiennd23/backoffice-api:local` đã build (đặt `PARITY_NO_BUILD=1` để dùng
  lại), `unset DOCKER_DEFAULT_PLATFORM`.
- Môi trường parity: Directus ở cổng 8155, Backoffice ở 8156, tài khoản admin của fixture môi trường parity.

## 1. Lượt 1: đo và parity

```bash
pnpm nx run parity-tests:env-up --vendor=postgres
```

```bash
TEST_DB=postgres pnpm nx run parity-tests:parity -- schema/field-type-change
```

```bash
pnpm nx run parity-tests:env-down --vendor=postgres
```

- Lặp lại với `sqlite3` và `mysql` (và `maria`, `mysql5` cho M9, chỉ phần đo).
- Mong đợi: suite xanh trên ba vendor; mười ba kết quả M1–M13 đã ghi vào cuối `research.md`; không kết quả nào chạm điều
  kiện dừng. Có điểm dừng thì báo chủ dự án, chưa làm lượt 2.

## 2. Lượt 2: test của web

```bash
pnpm nx run web:test:unit -- type-change field-detail use-environment-sync
```

```bash
pnpm nx run web:test -- --project browser type-change
```

```bash
pnpm nx run web:lint
```

```bash
pnpm nx run web:typecheck
```

- Mong đợi: xanh; snapshot của form tạo field không đổi; `check-brand` và `check-raw-colors` (trong `lint`) xanh.

## 3. E2E

```bash
pnpm nx run web-e2e:e2e -- settings-data-model-field-type
```

- Chạy ở ba cấu hình (`proxy-api`, `proxy-directus`, `cors`) theo cách chọn cấu hình hiện có của `web-e2e`
  [Unverified: biến chọn cấu hình không kiểm lại ở lần này; xem `apps/web-e2e/src/helpers/config.ts`].

## 4. Kiểm tay (API là Backoffice, Postgres)

1. Tạo collection `qs_types` có field `amount` kiểu `string`, ba item `"1"`, `"2"`, `"42"`.
2. Settings > Data Model > `qs_types` > `amount` > tab Schema: ô Type mở, danh sách có `string` đứng đầu rồi `text`,
   `integer`, `bigInteger`, `float`, `decimal`, `boolean`, `date`, `time`, `dateTime`, `timestamp`, `json`; không có
   `uuid`, `csv`, `hash`, `geometry`.
3. Chọn `integer`, bấm lưu: hộp xác nhận nêu `string` thành `integer`, có câu "database từ chối nếu có giá trị không
   chuyển được", không có khối mất dữ liệu. Bấm Hủy: tab Network không có `PATCH`.
4. Lưu lại và xác nhận: drawer đóng; danh sách field ghi `integer`; trang Content hiện 1, 2, 42 mà không tải lại trang.
5. Thêm field `note` kiểu `string`, một item có `"abc"`; đổi sang `integer` và xác nhận: drawer vẫn mở, có lỗi kèm
   thông báo của database, ô Type vẫn là `integer` đã chọn; đóng drawer: danh sách field vẫn ghi `string`.
6. Field `price` kiểu `decimal` có 1.5: đổi sang `integer`: hộp có câu làm tròn; sau khi lưu giá trị là 2.
7. Field `code` kiểu `string`, độ dài 255: sửa Length thành 100: hộp nêu 255 thành 100 và rủi ro cắt chuỗi; sửa thành
   500: hộp không có rủi ro cắt chuỗi.
8. Field `qty` kiểu `integer`, bật Unique, thêm một index ghép (`qty`, `code`) ở thẻ Indexes; đổi `qty` sang
   `bigInteger`: sau khi lưu thẻ Indexes có index ghép ở trạng thái sẵn sàng, ô Unique còn bật.
9. Trên Postgres: field `title` kiểu `string` có index trigram; đổi sang `integer` (dữ liệu là chuỗi số): hộp nêu tên
   index trigram sẽ bị xóa; sau khi lưu index đó không còn ở thẻ Indexes.
10. Mở khóa chính `id`, một field m2o, một field alias, một field `csv`, một field của `directus_users`: ô Type (hoặc ô
    Alias) khóa, mỗi ô có dòng lý do ngay bên dưới; trình đọc màn hình (macOS: VoiceOver) đọc được dòng đó mà không cần focus vào ô.
11. Chế độ tối và tiếng Việt: mọi chữ có bản dịch, không chữ "Directus".

## 5. Chạy song song với Directus

- Sau bước 4.4: `GET /fields/qs_types/amount` và `GET /items/qs_types` ở Directus (cổng 8155) trả `integer` và số.
- Directus app: mở field `amount`: kiểu là Integer, ô Type khóa.

## 6. API là Directus

- App trỏ vào Directus (`proxy-directus`): mở một field thường đã có: ô Type và ô Length khóa; tab Network không có
  request mới so với trước 041, ngoài một `GET /backoffice/sync` (404) khi cửa sổ hẹp hơn 1280 px (FR-003).

## 7. SQLite

- Môi trường `sqlite3`: field `string` chỉ có đích `text`; field `text`, `time`, `dateTime`, `timestamp` khóa với lý do
  "không có kiểu đích trên database này"; `date` sang `timestamp` đọc lại là `timestamp` (sau M7).

## 8. Đo SC-001

- Từ lúc mở field tới lúc thấy kiểu mới ở danh sách field, bằng chuột và bằng bàn phím; ghi số đo vào spec khi đóng lượt
  web.
