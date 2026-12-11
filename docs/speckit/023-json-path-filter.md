# 023: Filter theo path trong field json

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đã xong 2026-10-27. Ba lượt trên `main` (`7412cb45`..`9033b7d7`), 57/58 task, CI 40404290750 và 40423967360 xanh, benchmark-items 40423999222 và benchmark-web 40415449804 xanh; D-184..D-187 đã duyệt (C1: form path + kiểu ghép từ recipe Q-7, Input, Select). T055 (nightly MariaDB, MSSQL, Oracle, CockroachDB, postgres10) chưa chạy: chủ dự án quyết định. Kết quả từng lượt ở `research.md` "Kết quả lượt 1/2/3". Thư mục: `specs/023-json-path-filter/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/023-json-path-filter và đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Feature 023: filter theo path trong field json (json-path-filter). Bối cảnh: field kiểu json (cột json hoặc jsonb) hiện chỉ filter được _null/_nnull. API trả 400 "Invalid filter key" cho key json(field, path) trong filter; FieldList có mục "functions.json" nhưng gửi json(field) không có path nên cũng 400. Directus 11.17.4 giống vậy. Ví dụ: field transaction_data = {"Amount": 6000, "ApprovalCode": "940172", "Currency": "VND", "GatewayCode": "00", "GatewayID": "7051273", "RefCode": "0fb07794-..."}; người dùng cần lọc item có Amount = 6000. Mục tiêu: lọc item theo giá trị tại một path trong field json; field vẫn là json, schema và dữ liệu không đổi, chạy song song với Directus. Phạm vi: REST /items và mọi chỗ dùng chung query (export theo filter hiện tại) nhận key json(field, path), path cùng cú pháp với json() của fields: Amount, a.b, items[0].sku; thêm [*] nghĩa là khớp khi một phần tử bất kỳ của mảng khớp (VD items[*].sku). Người dùng chọn kiểu giá trị tại path: Text, Number, Boolean; toán tử theo kiểu (Text như string, Number như integer/float, Boolean như boolean). Dòng không có path hoặc giá trị khác kiểu thì không khớp, không làm lỗi cả query. Kiểu nằm trong query để bookmark giữ được. Field json ở collection hiện tại và qua quan hệ m2o. GraphQL /graphql có filter tương đương. Vendor: Postgres (cột json và jsonb) và SQLite; MySQL/MariaDB, MSSQL, Oracle, CockroachDB trả 400 với thông báo rõ. Quyền: kiểm quyền đọc trên field gốc như filter thường; path chỉ đi qua binding, không ghép chuỗi SQL. UI: filter của trang Content (sidebar filter, bookmark/preset) và DrawerCollection: khi chọn hàm json của field json thì gõ path và chọn kiểu; nhãn functions.json có en-US và vi-VN. Mọi chỗ khác dùng filter (permission/policy, flow, insights, validation của field) không hiện hàm json; API từ chối json path trong filter của permission. Khác biệt với Directus, chủ dự án đã chấp nhận ngày 2026-10-27, ghi từ D-184: 1. Bookmark/preset có json path lưu vào directus_presets dùng chung; Directus app mở bookmark đó bị lỗi 400: chấp nhận. 2. Chỉ dùng trong filter của Content và drawer chọn item. 3. Với request có json path, Directus trả 400 còn Backoffice trả 200; parity suite ghi nhận khác biệt này, mọi request khác vẫn phải giống Directus, kể cả GraphQL introspection/SDL. 4. Chỉ cần API Backoffice hỗ trợ: ở chế độ shared-domain (compose api_pool, Helm Service -api) pool có cả Directus nên request có json path rơi vào Directus sẽ nhận 400; không thêm định tuyến ở lb. Ngoài phạm vi: tự tạo index; search trong json; aggregate/groupBy theo path; MySQL, MSSQL, Oracle, CockroachDB.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Tập trung vào: cú pháp mang kiểu giá trị trong query (VD json(field, path, number) hay cách khác) dùng chung cho REST, GraphQL và bookmark; ngữ nghĩa [*] với _neq, _nin, _null (một phần tử khớp hay mọi phần tử); Text có phân biệt hoa thường không; Number có khớp chuỗi số "6000" không; API có chặn json path trong filter của flow condition và validation của field không; input GraphQL mới ảnh hưởng introspection parity thế nào.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt các khác biệt D-xxx)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Phần chung BE: Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Phần chung FE: Node 22, pnpm 10, Nx monorepo, apps/web là Vue 3 (Composition API, script setup, TypeScript strict), Vite, Pinia, Vue Router, Reka UI 2.8.2 (headless, MIT, cùng bản Directus app) + Tailwind CSS 4.3 (style và bố cục khung theo design-system/ dựa trên TailAdmin: theme design-system/tokens/theme.css chép bằng @theme, dùng tên brand-*, gray-*, success-*..., không dùng hex thô hay màu palette ngoài theme; bố cục theo docs/layout-patterns.md, component theo docs/component-specs.md; theme là mặc định, settings áp lên trên như directus/app/src/app.vue: project_color vào --project-color cho logo, trang public/share, favicon, theme_light_overrides/theme_dark_overrides đè biến theme có ánh xạ), vue-i18n dùng file dịch copy từ directus/app/src/lang (đổi chữ Directus thành Backoffice), gọi API bằng @directus/sdk. Được copy composable hoặc utils từ directus/app/src khi cần, nhưng viết lại component bằng Reka UI. Test: Vitest + Vue Test Utils cho component, Playwright cho luồng E2E chạy với cả Directus thật và API mới. CI trên GitHub Actions, coverage FE tối thiểu 60%. Feature 023 có cả BE và FE, không thêm dependency. API: parse-filter-key.ts, get-filter-type.ts, filter/operator.ts (key.split('.') hỏng với path có dấu chấm), filter/index.ts (m2o qua getColumnPath), helpers/fn/json và dialects postgres.ts (json và jsonb, ->> và ép kiểu an toàn theo json_typeof/jsonb_typeof, json_array_elements cho [*]) và sqlite.ts (json_extract, json_type, json_each cho [*]); dialect khác ném InvalidQueryError; permissions extract-fields-from-query.ts kiểm quyền trên field gốc; filter input của GraphQL và normalizer parity cho introspection/SDL. Web: FieldList.vue gõ path và chọn kiểu khi chọn hàm json, chỉ bật bằng prop; filter của Content và DrawerCollection bật prop đó; nhãn functions.json en-US/vi-VN ngoài script sync. Test: unit API cho Postgres và SQLite, parity tests/parity/src/items ghi khác biệt D-184+, blackbox json-fields giữ nguyên, E2E filter Content trong ba cấu hình, benchmark 10 triệu dòng có và không có expression index. Ghi D-184+ vào spec và migration-guide.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. api-compat: kiểm khác biệt D-184+ có ghi đủ, request không có json path vẫn giống Directus, quyền trên field gốc, path chỉ qua binding, Postgres và SQLite
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Chia ba lượt như 020–022: lượt 1 API REST (Postgres, SQLite, m2o, [*], quyền, chặn json path trong permission) với unit và parity; lượt 2 Web (FieldList, Content, DrawerCollection, nhãn) với E2E; lượt 3 GraphQL, parity introspection, benchmark, tài liệu. Mỗi lượt kết thúc bằng task "đóng lượt" (lint, typecheck, test, build, E2E, commit, push, CI xanh, graphify update .).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Lượt 1: API REST (Postgres, SQLite, m2o, [*], quyền, chặn json path trong permission) với unit và parity. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Lượt 2: Web (FieldList, Content, DrawerCollection, nhãn) với E2E. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/023-json-path-filter khi chạy script .specify. Lượt 3: GraphQL, parity introspection, benchmark, tài liệu. Commit thẳng main theo Conventional Commits, chạy graphify update . sau khi sửa code, xem CI.
```

Quyết định của owner (2026-10-27):

| Câu hỏi                          | Chốt                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Kiểu field                       | Giữ `json`, không đổi schema hay dữ liệu                                          |
| DB vendor                        | Postgres và SQLite; vendor khác trả 400                                           |
| Kiểu giá trị tại path            | Người dùng chọn trong UI: Text, Number, Boolean                                   |
| Nhập path                        | Gõ tay, cùng cú pháp với `json(field, path)` của `fields`                         |
| Phạm vi thêm                     | Field json qua m2o, phần tử bất kỳ của mảng `[*]`, GraphQL, DrawerCollection      |
| Bookmark mở trên Directus app    | Lỗi 400, chấp nhận                                                                |
| Chỗ dùng filter json             | Chỉ filter của Content (và drawer chọn item)                                      |
| Khác biệt parity                 | Đồng ý ghi thành khác biệt D-184+                                                 |
| Định tuyến lb chế độ shared-domain | Không thêm; API Backoffice hỗ trợ là đủ, request rơi vào Directus nhận 400      |

Không sửa constitution: Nguyên tắc III cho phép khác biệt API khi đã ghi theo Nguyên tắc X (ghi trong spec, nêu lý do,
tech lead duyệt).

Ghi chú đưa vào spec và plan 023 (đọc code ngày 2026-10-27; SQL thử bằng test tạm với Knex `pg`, chưa chạy trên DB
thật):

- Field `json` trên Postgres tạo cột `json`, không phải `jsonb` (`table.json()` ở
  `apps/api/src/services/fields.service.ts:955`); cột `jsonb` tạo tay vẫn đọc là field `json`
  (`apps/api/src/schema/get-local-type.ts:73`).
- Filter `json(metadata, color)` trả 400 `Invalid filter key`: `parseFilterKey` lấy tên field là `"metadata, color"`
  (`apps/api/src/utils/parse-filter-key.ts`, giống hệt Directus). Field json chỉ có toán tử `null`, `nnull`
  (`getFilterOperatorsForType`).
- Sort theo `json()` đã chạy: `order by "products"."metadata"::json->$1 desc` (`::jsonb` với cột jsonb). `fields=json(...)`
  có blackbox `json-fields`.
- UI: `FieldList.vue` hiện mục `functions.json` vì `getFunctionsForType('json')` = `['count', 'json']`, gửi `json(field)`
  không có path, API trả 400 `requires json(field, path) format`
  (`apps/api/src/database/helpers/fn/json/parse-function.ts:48`). Directus app giống vậy (`VFieldListItem.vue:45`); en-US
  của Directus thiếu `functions.json`. `getOutputTypeForFunction('json')` = `undefined` nên UI hiện danh sách toán tử mặc
  định.
- `apps/api/src/database/run-ast/lib/apply-query/filter/operator.ts:35` tách key bằng `split('.')`, hỏng với path có dấu
  chấm.
- Kiểu `json` của Postgres không có toán tử `=`: so sánh phải dùng `->>` rồi ép kiểu; Number cần ép an toàn theo
  `json_typeof`/`jsonb_typeof` để một dòng không phải số không làm lỗi cả query.
- Hàm `json()` đã có cho postgres (cả cockroachdb, redshift), mysql, sqlite, mssql, oracle
  (`apps/api/src/database/helpers/fn/dialects/*.ts`).
- Lb: `deploy/compose/lb/shared-domain.conf` có `directus:8055` và `backoffice-api` trong `api_pool`; Helm Service `-api`
  chọn pod theo label pool dùng chung. Chế độ separate-domain chỉ có Backoffice.
- Hiệu năng [Inference]: `->>` không dùng index thường; expression index (VD `((transaction_data->>'Amount'))`) tạo tay.
