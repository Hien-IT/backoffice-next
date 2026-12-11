# 039: Import, Export XLSX

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: đề xuất của Claude ngày 2026-12-04 (mục 4 của danh sách), chủ dự án chưa chọn làm; chưa chạy bước nào. Mục
này soạn 2026-12-05 từ code đọc cùng ngày (phần "Ghi chú", chưa chạy thử); mọi dòng ở bảng cuối mục là đề xuất. Thư
mục: `specs/039-xlsx-import-export/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột "feature còn lại". Không
sửa constitution, không DDL, không migration. Khác biệt API ghi theo Nguyên tắc X từ D-223. **Cần dependency mới** (thư
viện đọc, ghi `.xlsx`): plan so sánh license và GHSA, chủ dự án duyệt trước khi cài; không biến môi trường mới.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi của session khác).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Directus 11.17.4 export `csv`, `csv_utf8`, `json`, `xml`, `yaml` và import `csv`, `json`. Các định dạng đó giữ nguyên
  từng byte ở Backoffice.
- `xlsx` chỉ Backoffice hiểu. [Inference] Directus từ chối `?export=xlsx` (danh sách giá trị hợp lệ của query) và file
  `.xlsx` ở `/utils/import` (kiểu file không hỗ trợ); đo mã lỗi thật ở parity rồi ghi vào D-223.
- Không bảng, không cột mới. Quyền import, export theo policy (025) có thêm một định dạng trong `options.formats` của
  `backoffice_permissions`, bảng mà Directus không đọc.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 039, D-223)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file): `apps/api/src/services/import-export.service.ts` (kiểu file của import, bảng kiểu file và
`transform` của export), `apps/api/src/utils/validate-query.ts` (giá trị `export`), `apps/api/src/middleware/respond.ts`
(export trả thẳng), `libs/types/src/import-export.ts`, `libs/types/src/query.ts`, web
`components/sidebar/ExportSidebarDetail.vue` (danh sách định dạng, `accept` của ô chọn file). Code của 025 mở rộng:
`libs/constants/src/backoffice-permissions.ts`. Không chạm: `libs/specs` (`/server/specs/oas` giữ giống Directus),
GraphQL, flows.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/039-xlsx-import-export và đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Feature 039: import và export file Excel (.xlsx). Bối cảnh: Directus 11.17.4 export csv, csv_utf8, json, xml, yaml và import csv, json; người dùng nghiệp vụ làm việc bằng Excel phải đổi qua CSV, dễ hỏng số có số 0 đầu, ngày tháng và tiếng Việt có dấu. Backoffice đã có công tắc import, export theo collection (022, 024) và quyền import, export theo policy với danh sách định dạng (025). Đây là tính năng chỉ của Backoffice. Mục tiêu: 1. Phần Export của trang Content có thêm định dạng XLSX ở cả hai cách: tải về ngay và xuất vào thư viện file. 2. File xuất có một sheet, dòng đầu là tên field như file CSV của cùng truy vấn (cùng field, cùng thứ tự, cùng cách trải field quan hệ), mỗi item một dòng; filter, search, sort, limit, fields áp dụng như các định dạng khác. 3. Kiểu ô: số là số, boolean là boolean, chuỗi là chuỗi; giá trị json, mảng, object ghi thành chuỗi JSON; null là ô trống. Chuỗi bắt đầu bằng =, +, -, @ vẫn là ô kiểu chuỗi, mở bằng Excel không chạy thành công thức. 4. Phần Import nhận file .xlsx: sheet đầu tiên, dòng đầu là tên field, mỗi dòng sau là một item; tạo mới hoặc cập nhật theo khóa chính như import CSV; lỗi báo như import CSV. Ô công thức lấy giá trị đã lưu trong file, không tính lại. 5. File xuất ra import lại được vào cùng collection mà không đổi dữ liệu (số, chuỗi có số 0 đầu, tiếng Việt, ngày giờ, boolean, json). 6. Quyền: xlsx là một định dạng trong quyền import và quyền export của 025 (policy chọn "mọi định dạng" thì có luôn xlsx, policy liệt kê định dạng thì admin phải tick thêm); công tắc theo collection của 022/024 chặn như các định dạng khác; phần Formats của ma trận quyền hiện thêm XLSX. 7. Vượt giới hạn của Excel (1.048.576 dòng, 16.384 cột, 32.767 ký tự một ô) thì export báo lỗi rõ ràng, không cắt bớt âm thầm. 8. File .xlsx hỏng, file .xls kiểu cũ, file có mật khẩu, file nén phình quá mức bị từ chối bằng lỗi rõ ràng, không làm treo hay hết bộ nhớ. 9. Các định dạng hiện có không đổi. 10. Khi API là Directus, lựa chọn XLSX không hiện. API: giá trị mới xlsx cho ?export= trên /items và SEARCH, cho format của POST /utils/export, và kiểu file mới ở POST /utils/import; không route mới. Khác biệt với Directus ghi từ D-223, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101): D-223 export=xlsx và import .xlsx chạy ở Backoffice, Directus từ chối (mã đo ở parity). Parity: các định dạng cũ giống Directus từng byte như hiện nay; xlsx ở Backoffice 200, ở Directus bị từ chối. E2E: content-export-xlsx.spec.ts ở ba cấu hình. Chuỗi en-US và vi-VN mới ở overlay; guide Content và Import/Export permissions của docs (033) có mục mới ở hai ngôn ngữ. Ngoài phạm vi: nhiều sheet, định dạng ô (màu, độ rộng, định dạng số), công thức, ảnh, file .xls và .ods, chọn sheet khi import, ánh xạ cột bằng giao diện, export quan hệ thành sheet riêng, xlsx trong GraphQL và flows.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Hỏi nếu spec chưa rõ: field date, dateTime, timestamp ghi thành ô ngày của Excel hay chuỗi ISO (đề xuất chuỗi ISO như CSV: không lệch múi giờ, import lại đúng; Excel không tự nhận là ngày); khi import, ô ngày thật của Excel (người dùng tự gõ) đổi thành gì (đề xuất chuỗi ISO theo UTC, không giờ nếu ô chỉ có ngày); ô số trong cột của field kiểu string (mã có số 0 đầu) khi import (đề xuất lấy đúng giá trị ô: người dùng phải để cột dạng Text; file do Backoffice xuất đã là chuỗi); tên sheet (đề xuất tên collection, cắt còn 31 ký tự, bỏ ký tự Excel cấm); vượt giới hạn Excel thì lỗi hay tách nhiều sheet (đề xuất lỗi); giới hạn file import (đề xuất dùng giới hạn upload hiện có cộng một giới hạn kích thước sau giải nén do plan đặt); policy đang để "mọi định dạng" có tự được xlsx không (đề xuất có, ghi rõ trong ghi chú phát hành). Ghi "Clarifications" vào spec; D-223.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-223+ và dependency mới)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Phần chung BE/FE như mục 7. Đọc trước: apps/api/src/services/import-export.service.ts (import: kiểm mimetype ở :273 nhận application/json, text/csv, application/vnd.ms-excel (trình duyệt Windows gửi kiểu này cho .csv, không phải xlsx), importJSON ở :361, importCSV ở :476 với rowGuard của 025; exportToFile ở :678, bảng kiểu file ở :693, vòng đọc theo lô ở :752, transform ở :855), apps/api/src/middleware/respond.ts (:39–:45 export không vào response cache, :113 nhánh csv_utf8), apps/api/src/utils/validate-query.ts:40, apps/api/src/middleware/collection-toggles-guard và phần quyền export/import của 025 (forFormat, applyExportAccess, rowGuard), libs/constants/src/backoffice-permissions.ts (:4 BACKOFFICE_EXPORT_FORMATS, :6 BACKOFFICE_IMPORT_FORMATS), libs/types/src/import-export.ts và query.ts, web: apps/web/src/components/sidebar/ExportSidebarDetail.vue (:179 danh sách định dạng, :436 đuôi file, :604 accept=".csv,.json"), interfaces/_system/system-permissions/detail/FormatsTab.vue và app-permissions.ts, composables/use-permissions/collection/use-collection-permissions.ts (importAllowed/exportAllowed, luật khi API là Directus). Quyết định kỹ thuật cần ghi ở plan: 1. Thư viện: lập bảng so sánh ít nhất ba phương án với license, ngày phát hành bản mới nhất, kết quả `pnpm audit --prod` sau khi thêm thử, có đọc/ghi kiểu stream không, kích thước: (a) exceljs, (b) một cặp thư viện nhỏ chỉ đọc và chỉ ghi, (c) tự ghi bằng archiver (đã là dependency) + XML và chỉ thêm thư viện đọc. Gói `xlsx` trên npm chỉ đưa vào bảng nếu bản trên npm không còn GHSA mở. Không chọn bản có GHSA high chưa vá; ghi phương án chọn và lý do, chờ chủ dự án duyệt. 2. Export: transform nhận 'xlsx' và trả Buffer hoặc stream; đường tải về ngay (respond.ts) đặt Content-Type application/vnd.openxmlformats-officedocument.spreadsheetml.sheet và tên file .xlsx; đường xuất vào thư viện ghi theo lô như CSV mà không giữ cả file trong bộ nhớ nếu thư viện cho phép; header và thứ tự cột dùng chung hàm với CSV; kiểu ô theo spec; mọi chuỗi ghi là ô chuỗi (không bao giờ là công thức); kiểm giới hạn dòng, cột, độ dài ô trước hoặc trong lúc ghi. 3. Import: nhận mimetype xlsx (và đuôi .xlsx khi trình duyệt gửi application/octet-stream: quyết định ở plan), đọc sheet đầu theo stream, dòng đầu là key, đưa từng dòng vào đúng hàng đợi và rowGuard của importCSV (cùng MAX_IMPORT_ERRORS, IMPORT_MAX_CONCURRENCY, bộ đếm Redis); chuyển ô ngày, ô công thức (giá trị đã lưu), ô rich text (chuỗi thuần), ô lỗi (#N/A → null) theo spec; giới hạn kích thước sau giải nén và số dòng, từ chối file mã hóa. 4. Hằng số và kiểu: thêm 'xlsx' vào BACKOFFICE_EXPORT_FORMATS, BACKOFFICE_IMPORT_FORMATS, Joi của validate-query, kiểu ExportFormat; /permissions/me và permissions_me trả formats có xlsx; libs/specs không đổi (OAS giống Directus), mô tả xlsx chỉ ở docs supplement. 5. Response cache: export không vào cache (respond.ts), giữ nguyên; kiểm ?export=xlsx không ghi khóa nào vào cache dùng chung với Directus. 6. Web: thêm XLSX vào danh sách định dạng và accept của ExportSidebarDetail, tải về dạng blob, FormatsTab lấy danh sách từ hằng số; ẩn XLSX khi API là Directus bằng dấu hiệu đã có của 025 (/permissions/me không có khóa import/export); "Download Page as CSV" giữ nguyên. Không recipe mới; nếu cần thì ghi câu hỏi mở. 7. Parity tests/parity/src/items/export-xlsx.test.ts và system/import-xlsx.test.ts (các định dạng cũ: test hiện có vẫn xanh nguyên văn; xlsx: Backoffice 200, Directus theo D-223 với mã đo được; đọc file trả về bằng chính thư viện đã chọn và so với câu trả lời JSON của cùng truy vấn; vòng export → import không đổi dữ liệu; chuỗi "=1+1" là ô chuỗi; quyền 025: policy không có xlsx → 403, toggle 024 tắt → 403; file hỏng, .xls, quá giới hạn → lỗi theo spec), chạy trên Postgres, SQLite, MySQL. 8. Benchmark: export 100.000 dòng xlsx so với csv ở Backoffice (thời gian, bộ nhớ đỉnh), không so với Directus. 9. E2E apps/web-e2e/src/content-export-xlsx.spec.ts ở ba cấu hình (proxy-directus: không có lựa chọn XLSX). 10. Docs 033: guides content.md và import-export-permissions.md (vi và en), mô tả giá trị xlsx trong API supplement kèm en.json. Kết quả: research.md (bảng so sánh thư viện), data-model.md (ánh xạ kiểu field ↔ kiểu ô), contracts, quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. security: không ô nào ghi thành công thức; import không tính công thức, không đọc liên kết ngoài, không giải nén quá giới hạn (zip bomb), từ chối file mã hóa; quyền export/import theo policy và công tắc theo collection chặn xlsx như định dạng khác, field không được đọc không có trong file, dòng ngoài filter của quyền import bị từ chối; dependency mới không có GHSA high mở, license được phép. api-compat: csv, csv_utf8, json, xml, yaml giống Directus từng byte, D-223 ghi đủ trong bảng FR-101 với mã đo thật, /server/specs/oas không đổi, không khóa cache mới dùng chung với Directus.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Chia hai lượt: lượt 1 API (dependency đã duyệt, hằng số và kiểu, export xlsx ở transform + respond + exportToFile với unit test kiểu ô và giới hạn, import xlsx với unit test file mẫu trong tests/fixtures, quyền 025 và toggle 024, parity items/export-xlsx và system/import-xlsx trên ba vendor, benchmark, bảng D-223); lượt 2 web (ExportSidebarDetail, FormatsTab, strings, E2E ba cấu hình, a11y, docs vi và en, API supplement). Mỗi lượt kết thúc bằng lint, unit, parity liên quan, pnpm audit và commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Lượt 1: API (thư viện đã duyệt thêm vào catalog, sửa lockfile chỉ ở các dòng của gói mới nếu pnpm install đổi peer typescript, export và import xlsx, hằng số định dạng, quyền, parity, benchmark, bảng D-223). Comment theo Nguyên tắc IX ("DR"), mỗi chỗ sửa code port ghi `Backoffice (spec 039, D-223)`. Chạy lint, unit API, parity items và system, pnpm audit --prod trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/039-xlsx-import-export khi chạy script .specify. Lượt 2: Web (XLSX trong ExportSidebarDetail và FormatsTab, overlay en-US/vi-VN) với E2E ba cấu hình và a11y; docs guides vi và en, API supplement; cập nhật spec 005/010/014/025 ghi chú "(039: ...)"; cập nhật CLAUDE.md (dependency mới); đóng spec (Status, D-223.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

Đề xuất chờ chủ dự án (chưa câu nào được chốt):

| Câu hỏi                          | Đề xuất                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| Làm không                        | Chưa chọn                                                                               |
| Thư viện                         | Plan lập bảng so sánh (license, GHSA, stream); chủ dự án duyệt, không chọn trước ở đây  |
| Phạm vi                          | Một sheet, dòng đầu là tên field, không định dạng ô                                     |
| Ngày giờ khi export              | Chuỗi ISO như CSV                                                                       |
| Chuỗi bắt đầu bằng `=`, `+`, `-`, `@` | Ô kiểu chuỗi, không bao giờ là công thức                                           |
| Ô công thức khi import           | Lấy giá trị đã lưu trong file, không tính lại                                           |
| Vượt giới hạn của Excel          | Lỗi, không cắt bớt, không tách sheet                                                    |
| Policy "mọi định dạng" của 025   | Có luôn xlsx                                                                            |
| `libs/specs` (OAS)               | Không đổi; mô tả xlsx chỉ ở docs                                                        |
| Khi API là Directus              | Ẩn lựa chọn XLSX                                                                        |
| `.xls`, `.ods`, nhiều sheet      | Ngoài phạm vi                                                                           |

Ghi chú đưa vào spec và plan 039 (đọc code ngày 2026-12-05, chưa chạy thử):

- Định dạng export hiện có ở năm chỗ: `libs/constants/src/backoffice-permissions.ts:4`, `utils/validate-query.ts:40`
  (Joi), `services/import-export.service.ts:693` (kiểu file) và `:855` (`transform`), web
  `ExportSidebarDetail.vue:179`; thêm `libs/types/src/import-export.ts`, `libs/types/src/query.ts`.
- Import chỉ nhận `application/json`, `text/csv`, `application/vnd.ms-excel` (`import-export.service.ts:273`), còn lại
  ném `UnsupportedMediaTypeError`. `application/vnd.ms-excel` ở đây là file CSV, không phải Excel.
- Export không vào response cache dùng chung: `respond.ts:39`–`:45` loại mọi request có `sanitizedQuery.export`.
- `archiver` đã là dependency của `apps/api` (zip của `/assets`), nên phương án tự ghi `.xlsx` không cần thư viện ghi.
- [Unverified] Tình trạng GHSA và license hôm nay của các thư viện xlsx (exceljs, gói `xlsx` trên npm, các thư viện
  nhỏ): chưa tra; plan chạy `pnpm audit` trên bản thử rồi mới đề xuất.
- [Unverified] Trình duyệt gửi mimetype nào cho `.xlsx` trên Windows, macOS, Linux: plan đo bằng E2E ba trình duyệt.
- [Unverified] `libs/specs/src/parameters/export.yaml` có danh sách định dạng; đề xuất không sửa để `/server/specs/oas`
  giống Directus, plan xác nhận test parity của OAS.
