# Contract: Test (FR-026, SC-002 đến SC-010)

## Unit

| File | Ca |
|------|----|
| `libs/utils/.../get-filter-operators-for-type.test.ts` | bốn kiểu chuỗi có ba toán tử, có và không có `includeValidation`; kiểu khác không đổi |
| `libs/utils/.../insensitive.test.ts` (mới) | bảng ca dùng chung; `filterText` với `Date`, số, boolean, null |
| `libs/utils/.../generate-joi.test.ts` | ba toán tử: mã lỗi, rule null, `requireAll`, lồng qua quan hệ; mọi ca cũ không đổi |
| `libs/validation/.../joi-to-error-extensions.test.ts`, `failed-validation.test.ts` | ba loại lỗi, ba câu; `icontains` vẫn là `contains` |
| `apps/api/.../filter/operator.test.ts` | SQL và binding của ba toán tử với client SQLite và Postgres; null; số, boolean, `Date`; `%`, `_`, `\`, dấu nháy chỉ ở binding; đường dẫn json và `[*]` |
| `apps/api/.../filter/validate-operator.test.ts` | nhận ở bốn kiểu; 400 ở kiểu khác và `conceal` |
| `apps/api/src/services/permissions.service.test.ts` | `permissions` có ba toán tử (object, chuỗi JSON, lồng `_and`, `_or`, `_some`, quan hệ) bị từ chối ở `createOne`, `updateMany`; `validation` được nhận; sửa phần khác của permission đã có sẵn ba toán tử được nhận |
| `apps/api/src/services/backoffice-permissions.service.test.ts` | cả hai khóa được nhận; path json và `$FIELD` vẫn bị từ chối |
| `apps/api/src/utils/validate-query.test.ts` | chuỗi rỗng, danh sách, object với ba toán tử (FR-008) |
| `apps/api/.../import-access.test.ts` | dòng khớp và không khớp rule `_ieq` |
| `apps/api/src/operations/condition/index.test.ts`, `apps/api/src/services/users.service.test.ts` | bước Condition và bộ lọc email khi đăng ký với ba toán tử (FR-018b) |
| `apps/api/src/services/graphql/schema/index.test.ts` | ba field ở hai kiểu input, hai scope |
| `apps/web/src/utils/validate-payload.test.ts` (mới) | bảng ca dùng chung, kể cả rule null của cả ba toán tử; `_and`, `_or`; điều kiện khác giao cho gói npm |
| `apps/web/.../form/utils/*.test.ts` | validate-item, apply-conditions, joi-to-error-extensions, format-validation-structure với ba toán tử |
| `apps/web/.../system-filter/utils.test.ts`, `SystemFilter.test.ts`, `InputGroup.test.ts` | danh sách theo kiểu; `excludeInsensitive` ở nhóm lồng nhau; ô chữ khi field có lựa chọn; dòng có sẵn hiện nhãn |
| `apps/web/.../system-filter/SystemFilter.browser.test.ts` | chọn mục mới bằng bàn phím, axe ở chế độ sáng và tối |
| `apps/web/.../system-permissions/detail/*.test.ts` | tắt ở `read`, có ở `import`, `export` |
| `apps/web/src/lang/*.test.ts` | `operators.*` và `validationError.*` của ba toán tử có ở hai ngôn ngữ; khóa cũ không mất |

## Parity (`tests/parity`, Postgres đủ bộ; MySQL, SQLite bộ rút gọn)

| File | Nội dung |
|------|----------|
| `src/items/insensitive-operators.test.ts` (mới) | collection `parity_insensitive_<run>` có `string`, `text`, `csv`, `integer`, `uuid`, `json`, field `conceal`, m2o; mọi dòng của api.md §1 và §3; validation (validation.md §3); `SEARCH`, export, aggregate, `_some`, `_none`; bước Condition của flow; field quan hệ có khóa chuỗi và khóa số; công tắc của 024 và quyền export của 025 chặn như với `_eq`; rule do Directus lưu chạy như bộ lọc ở Backoffice; request không dùng ba toán tử giống hệt Directus |
| cùng file | ghi câu trả lời thật của Directus trên từng vendor; khác R11 thì test đỏ |
| `accepted-differences.ts` | D-250, D-250.5 `http`; D-250.1, D-250.2, D-250.3, D-250.4 `doc` |
| `src/suite.ts`, `src/vendors.test.ts` | tên file mới ở `REDUCED_FILES`, `FULL_FILES` và test của danh sách |
| `src/graphql/read.test.ts` | khối "spec 044 D-250.3": tập id bằng REST cho ba toán tử, khóa chuỗi, khóa uuid 400, `/graphql/system` |
| `src/normalizers.ts` và test, `src/parity.ts` | bỏ ba field trong hai kiểu input ở introspection, SDL; bỏ so ETag; field cùng tên ở kiểu khác không bị bỏ |
| `src/items/json-path.test.ts` | ba toán tử trên đường dẫn kiểu chữ, có và không có `[*]` |
| `src/permissions/invite-register.test.ts` | đăng ký với bộ lọc email có `_ieq`, `_nicontains`: email đúng và trái bộ lọc |
| `src/permissions/backoffice-permissions.test.ts` | quyền import, export có rule `_ieq` |
| `src/items/blackbox/tests/db/schema/string/index.ts` | danh sách toán tử của blackbox không có ba toán tử, vì bộ đó cũng chạy với Directus |

Mọi request của file mới gửi `Cache-Control: no-store`, vì hai app dùng chung response cache. Các đường ngoài phạm vi mục
`http` (research R12) so riêng từng app.

## E2E (`apps/web-e2e/src/content-filter-insensitive.spec.ts`, mới, ba cấu hình)

1. Content: chọn mục mới bằng chuột và bằng bàn phím, gõ giá trị, danh sách đúng; lưu bookmark, tải lại, mở lại.
2. Trang Users: lọc email khác hoa thường.
3. Data Model: validation `_ieq` và condition `_ieq`. Trang item: lưu giá trị trái luật thì thông báo đầu form nêu tên
   field và câu lỗi. Drawer item: lỗi tại field trước khi gửi. Field ẩn, hiện theo trạng thái.

## Đo trên app Directus (lượt 2, ghi vào research R11)

Mở bookmark có ba toán tử, và mở form item có condition dùng ba toán tử. Đo bằng tay hoặc trong bộ test cùng dữ liệu của
`apps/web-e2e`; kết quả khác spec thì dừng và báo.

## Không có

Dòng benchmark mới (research R10), migration, DDL.
