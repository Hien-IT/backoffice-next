# 043: Ba layout riêng của Backoffice cho Content (Tree, Timeline, Spreadsheet)

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-23 từ trao đổi với chủ dự án cùng ngày (bảng "Quyết định của chủ dự án" cuối file); cùng ngày
đã chạy specify và hai lượt clarify (mười hai câu, cả mười hai điểm chờ đã chốt; ba câu khác đề xuất: drawer chọn item có ba
layout, Spreadsheet có dòng mới ở cuối lưới, nút hàng loạt bị tắt khi còn thay đổi chưa lưu; Timeline bỏ nhóm dòng; năm câu
đầu: preset lưu id thật, Spreadsheet giữ tạm rồi một nút Lưu, ba layout có trong drawer
chọn item ở chế độ chọn, Tree khi lọc là danh sách phẳng, Timeline vẽ bằng apexcharts đã cài). Khối specify và clarify
dưới đây là prompt đã chạy; câu về drawer trong hai khối đó đã được clarify thay (spec FR-008a). Chủ dự án chốt hai điểm: viết layout nội bộ của Backoffice (không cài extension layout của Directus) và làm cả
ba layout trong một feature. Mọi điểm khác là đề xuất của Claude, `/speckit.clarify` hỏi lại. Phần "Ghi chú" là đọc code
của repo cùng ngày; số đo của lượt 1 ở `research.md` của feature. Lượt 1 (phần chung và Tree) viết xong 2026-12-23 (CI 51389783637 xanh), lượt 2 (Timeline) và lượt 3 (Spreadsheet, tài liệu) 2026-12-24 (CI 51418568949 xanh). Thư mục: `specs/043-content-layouts/`. Làm trên: `main`, không tạo branch. Model:
mục 8, cột "feature còn lại". Đã kiểm với Spec Kit 1.5.0 (`specify version`, 2026-12-23) và mục 2.

[Inference] Không sửa constitution (3.5.0): feature chỉ thêm layout ở `apps/web`, không đổi route, luồng màn hình hay
hành vi của năm layout có sẵn (Nguyên tắc VI), không DDL (Nguyên tắc II), không biến môi trường (Nguyên tắc VIII); layout
mới ghi là khác biệt theo Nguyên tắc X từ D-239 (D-238 là mã cuối đã dùng). `/speckit.plan` kiểm lại ở Constitution
Check. Không đổi API, DB, env. Dependency mới: đề xuất là không (xem bảng cuối file). Recipe design-system kế tiếp là Q-61
(Q-60 dùng ở 042); feature này dùng Q-61 (Tree), Q-62 (Timeline), Q-63 (Spreadsheet).

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Preset và bookmark nằm ở `directus_presets`, dùng chung với Directus app. Một preset do Backoffice ghi với
  `layout` là id của layout mới sẽ được Directus app đọc.
- Directus app dựng `layout-${layout || 'tabular'}` (`directus/app/src/modules/content/routes/collection.vue:507`) và
  không lùi về `tabular` khi id lạ. [Inference] Trang collection của Directus app không hiện danh sách item với preset
  đó; người dùng vẫn đổi được layout ở sidebar. Lượt 1 đo ở cấu hình E2E proxy-directus rồi ghi vào D-239.1.
- Backoffice gặp id layout lạ thì lùi về `tabular` (`apps/web/src/modules/content/routes/CollectionRoute.vue:94`), nên
  bỏ feature này về sau không làm hỏng preset đã lưu.
- Ba layout chỉ gọi các route có sẵn (`GET /items`, `PATCH /items`, `POST /utils/sort`). [Inference] Chúng chạy được cả
  khi API là Directus; không cần probe.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 043, D-239)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; plan chốt danh sách sau khi đọc code): `apps/web/src/layouts/types.ts` (comment "the five
internal layouts only"), `apps/web/src/components/sidebar/LayoutSidebarDetail.vue` (danh sách layout theo trang, nếu chủ
dự án chọn chỉ hiện ở Content), `apps/web/src/components/drawers/DrawerCollection.vue` (drawer chọn item dựng
layout mới ở chế độ chọn, clarify 2026-12-23; plan đọc xem có phải sửa file này không). Không chạm: năm layout có sẵn, `use-layout.ts`, `use-preset.ts`, mọi file của
`apps/api`.

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/043-content-layouts và đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Feature 043: ba layout mới cho trang collection của module Content, chỉ có ở app Backoffice: Tree, Timeline, Spreadsheet. Bối cảnh: Content có năm layout của Directus (tabular, cards, calendar, kanban, map). Người dùng có dữ liệu cha con (danh mục, menu, đơn vị), dữ liệu có ngày bắt đầu và ngày kết thúc (kế hoạch, hợp đồng, chiến dịch) và nhu cầu sửa nhanh nhiều dòng thì hiện phải dùng bảng rồi mở từng item. Chủ dự án chốt ngày 2026-12-23: viết layout nội bộ của Backoffice (không cài extension layout của Directus) và làm cả ba trong một feature. Các điểm còn lại là đề xuất, ghi ở bảng cuối docs/speckit/043-content-layouts.md. Phần chung: 1. Ba layout xuất hiện trong ô chọn Layout của trang collection Content cùng năm layout có sẵn, có tên, icon, phần tùy chọn ở panel Layout, và lưu tùy chọn vào preset, bookmark như năm layout có sẵn. 2. Tìm kiếm, bộ lọc, chọn nhiều item để sửa hàng loạt, xóa, lưu trữ, mở item khi bấm, dòng đếm item, quyền theo collection và field hoạt động như ở layout bảng. 3. Layout thiếu điều kiện dữ liệu (không có field phù hợp) hiện lời báo nêu field cần có, không hiện lỗi. 4. Preset có layout mới mở ở app Directus: spec ghi hành vi đo được và coi là khác biệt đã chấp nhận; Backoffice không ghi gì thêm vào DB ngoài dạng preset sẵn có. 5. Ba layout chạy ở cả ba cấu hình (API Backoffice, API Directus qua proxy, cross-site) vì không cần route mới. Tree: 6. Dùng cho collection có một field quan hệ nhiều-một trỏ về chính nó (field cha); người dùng chọn field cha ở tùy chọn, tự chọn khi chỉ có một. 7. Item hiện thành cây: mỗi nút có tiêu đề theo template hiển thị và một dòng phụ tùy chọn; nút có con thì mở, đóng được; trạng thái mở không lưu vào preset. 8. Nạp theo cấp: ban đầu chỉ nạp các item gốc (field cha rỗng), con của một nút nạp khi mở nút đó; mỗi cấp nạp theo trang và có nút nạp thêm; nút biết mình có con hay không trước khi mở. 9. Thứ tự anh em theo field sắp xếp tay của collection nếu có, nếu không theo field và chiều chọn ở tùy chọn. 10. Kéo thả: đổi thứ tự giữa các anh em (chỉ khi collection có field sắp xếp tay) và chuyển nút sang cha khác hoặc ra gốc; không cho thả một nút vào chính nó hay vào con cháu của nó; mọi thao tác kéo thả có cách làm tương đương bằng bàn phím và menu. 11. Khi đang tìm kiếm hoặc lọc, kết quả hiện thành danh sách phẳng kèm lời báo, không kéo thả. 12. Người không có quyền sửa field cha hoặc field sắp xếp thì không kéo thả được; lỗi của API khi lưu hiện ra và cây trở về trạng thái trước. Timeline: 13. Dùng cho collection có ít nhất một field ngày (date, dateTime, timestamp); tùy chọn gồm field bắt đầu, field kết thúc (không bắt buộc), template tiêu đề, field màu (như calendar), field nhóm dòng (không bắt buộc), mức thời gian (ngày, tuần, tháng, quý). 14. Mỗi item là một thanh trên trục thời gian nằm ngang, từ ngày bắt đầu tới ngày kết thúc; item không có ngày kết thúc hiện thành một mốc; item không có ngày bắt đầu không hiện và được đếm trong một dòng báo. 15. Chỉ nạp item giao với khoảng thời gian đang xem; có nút lùi, tới, hôm nay; khoảng đang xem và mức thời gian lưu vào preset. 16. Bấm một thanh mở item. Bản đầu chỉ xem: không kéo thanh để đổi ngày. 17. Người dùng bàn phím và trình đọc màn hình có một bảng các item đang hiện (tiêu đề, ngày bắt đầu, ngày kết thúc, link mở item). 18. Số item vượt giới hạn một lần nạp thì hiện lời báo, không cắt im lặng. Spreadsheet: 19. Một lưới như layout bảng (chọn cột, độ rộng cột, sắp xếp, phân trang) mà ô sửa được ngay tại chỗ. 20. Ô sửa được tại chỗ: field kiểu chuỗi, số, boolean, ngày giờ và field có danh sách lựa chọn; các field khác (quan hệ, file, JSON, soạn thảo, field nhóm, field chỉ đọc, field có điều kiện hiển thị) chỉ hiện giá trị, muốn sửa thì mở item. 21. Thay đổi được giữ tạm trên trang, ô đã đổi có dấu; người dùng bấm Lưu để ghi mọi thay đổi trong một lần, hoặc Hủy; lưu là tất cả hoặc không gì cả; rời trang khi còn thay đổi chưa lưu thì hỏi lại như trang item. 22. Lỗi kiểm tra dữ liệu và lỗi quyền của API khi lưu hiện ở đúng ô, kèm một lời báo chung; thay đổi vẫn còn để sửa tiếp. 23. Dùng bàn phím như một lưới: phím mũi tên chuyển ô, Enter hoặc F2 vào sửa, Esc bỏ sửa, Tab sang ô kế. 24. Tạo item mới vẫn mở trang item như hiện nay. Chung: 25. Chuỗi en-US và vi-VN mới; trang hướng dẫn Content trong docs (033) có mục cho ba layout ở hai ngôn ngữ, có ảnh. 26. Giao diện của ba layout chưa có mẫu trong design-system: mỗi layout là một câu hỏi mở cho chủ thiết kế (Q-61 Tree, Q-62 Timeline, Q-63 Spreadsheet), spec không tự chọn. 27. A11y: dùng được bằng bàn phím, có nhãn, đạt AA ở sáng và tối; ngoại lệ nếu có phải được chủ dự án duyệt. Giới hạn ghi rõ trong spec và trang hướng dẫn: Tree không kiểm vòng lặp cha con đã có sẵn trong dữ liệu; collection lớn cần index trên field cha (030) để cây nạp nhanh; Timeline bản đầu chỉ xem; Spreadsheet không dán nhiều ô, không kéo điền, không thêm dòng tại chỗ. Khác biệt với Directus ghi từ D-239, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được): D-239 ba layout chỉ có ở app Backoffice, loại doc; D-239.1 hành vi của Directus app khi mở preset có layout mới (ghi theo số đo), loại doc; D-239.2 nơi ba layout xuất hiện ngoài trang Content (các trang Files, Users, Activity, Presets, Translations và drawer chọn item), loại doc. Test: mỗi layout có test component khẳng định request /items (fields, filter, sort, limit) và layout_options ghi ra, test trình duyệt (bàn phím, axe sáng và tối), E2E ở ba cấu hình trên một collection tạo riêng mỗi lần chạy (có field cha, field sắp xếp, hai field ngày), một ca E2E ở proxy-directus đo Directus app với preset có layout mới. Không có test parity mới vì API không đổi. Ngoài phạm vi: extension layout của Directus cho cùng việc; Timeline kéo thả đổi ngày và phụ thuộc giữa các thanh (Gantt); Spreadsheet dán vùng, kéo điền, công thức, thêm dòng tại chỗ, sửa field quan hệ tại chỗ; Tree nhiều cột như bảng; ba layout trong drawer chọn item và trên các trang Files, Users, Activity; layout Form, Gallery, Chart; mọi thay đổi ở API.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Đã chốt với chủ dự án ngày 2026-12-23, không hỏi lại: viết layout nội bộ của Backoffice, không cài extension layout của Directus; làm cả ba layout Tree, Timeline, Spreadsheet trong một feature. Hỏi nếu spec chưa rõ (mỗi câu kèm đề xuất): id của ba layout lưu trong preset (đề xuất: bo-tree, bo-timeline, bo-spreadsheet, tiền tố bo- như cột bo_* để không trùng id của extension layout; phương án khác: tree, timeline, spreadsheet); preset có layout mới ở Directus app (đề xuất: lưu id thật vào directus_presets, đo hành vi của Directus app rồi ghi D-239.1; phương án khác: giữ layout là tabular trong preset và lưu layout của Backoffice ở một khóa riêng trong layout_options để Directus app vẫn hiện bảng); ba layout có hiện ở các trang Files, Users, Activity, Presets, Translations và trong drawer chọn item không (đề xuất: chỉ trang collection của Content và trang Settings > Presets; drawer chọn item gặp layout mới thì hiện bảng); Timeline vẽ bằng gì (đề xuất: apexcharts rangeBar đã cài, chỉ xem; phương án khác: tự vẽ bằng lưới CSS; @fullcalendar/timeline chỉ xét sau khi kiểm giấy phép); Spreadsheet lưu thế nào (đề xuất: giữ tạm rồi một nút Lưu ghi tất cả trong một request; phương án khác: mỗi ô lưu ngay khi rời ô); Tree khi đang lọc hoặc tìm kiếm (đề xuất: danh sách phẳng; phương án khác: giữ cây và hiện cả tổ tiên của item khớp); Tree nhiều cột (đề xuất: không, chỉ tiêu đề và một dòng phụ); số item mỗi cấp của Tree và giới hạn một lần nạp của Timeline (đề xuất: 100 mỗi cấp có nút nạp thêm; Timeline dùng giới hạn trang của layout và hiện lời báo khi còn item chưa nạp); Spreadsheet có thêm dòng tại chỗ không (đề xuất: không ở bản đầu); một recipe cho mỗi layout hay một recipe chung (đề xuất: Q-61, Q-62, Q-63, duyệt trước lượt của layout đó). Mặc định không hỏi, ghi vào spec: trạng thái mở, đóng của cây không lưu vào preset; field cha là quan hệ nhiều-một trỏ về chính collection, loại khác không được chọn; thả vào con cháu bị chặn ở client trên các nút đang hiện; item có ngày kết thúc trước ngày bắt đầu hiện thành một mốc ở ngày bắt đầu; múi giờ của Timeline như calendar; Spreadsheet không sửa khóa chính và field hệ thống tự sinh (ngày tạo, người tạo); ô đang sửa mà đổi trang hoặc đổi sắp xếp thì hỏi lại khi còn thay đổi chưa lưu; "Download Page as CSV" có ở ba layout như năm layout có sẵn và theo công tắc export của 022, quyền của 025. Ghi "Clarifications" vào spec; D-239.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-239+; chủ thiết kế duyệt Q-61, Q-62, Q-63 trước lượt của từng layout)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Phần chung FE như mục 7 (không có phần BE). Đọc trước: phần "Ghi chú" ở docs/speckit/043-content-layouts.md; apps/web/src/layouts/index.ts (glob ./*/index.ts ở :10, registerLayouts ở :41), types.ts, use-layout.ts và năm thư mục layout (mẫu index.ts, types.ts, component, Options, Actions; calendar/index.ts nạp thư viện lười vì registry import mọi index.ts ngay, SC-012 của 014); apps/web/src/components/sidebar/LayoutSidebarDetail.vue và sáu trang dùng nó (Content, Files, Users, Activity, Presets, Translations), apps/web/src/modules/settings/routes/presets/PresetItemRoute.vue, apps/web/src/components/drawers/DrawerCollection.vue; apps/web/src/modules/content/routes/CollectionRoute.vue (:94 lùi về tabular); apps/web/src/extensions.ts (:84 gộp layout nội bộ và layout của extension, :119 đăng ký layout-<id>) để ghi điều gì xảy ra khi một extension có cùng id; apps/web/src/composables/use-items.ts (sắp xếp tay qua /utils/sort), use-collection.ts (sortField), use-layout-click-handler.ts, use-preset.ts, use-edits-guard.ts, use-permissions, use-item; Tree: apps/web/src/interfaces/list-o2m-tree-view (ListO2MTreeView.vue, NestedDraggable.vue trên vuedraggable), apps/web/src/components/BoCheckboxTree.vue (TreeRoot, TreeItem của Reka UI), BoSortableList.vue và cách Data Model kéo lồng nhau (D-131, modules/settings/routes/data-model/CollectionsRoute.vue), layouts/kanban (kéo thả ghi PATCH, menu "Move to group…" là đường bàn phím, FR-116 của 014); Timeline: layouts/calendar/index.ts (filter theo khoảng ngày, kiểu date và dateTime, colorField D-233, múi giờ), apps/web/src/panels/time-series và panels/shared (apexcharts 4.7.0 nạp lười, màu từ theme token D-108, bảng sr-only cho mỗi biểu đồ), layouts/map (danh sách bàn phím của item đang hiện, FR-039 của 014); Spreadsheet: layouts/tabular (index.ts, Tabular.vue, perf.browser.test.ts), components/BoTable.vue (cột, đổi độ rộng, sắp xếp), components/form/FormField.vue và các interface input, boolean, datetime, select-dropdown của 013, components/drawers/DrawerBatch.vue, apps/api/src/controllers/items.controller.ts (:159 PATCH /items/:collection nhận mảng, updateBatch) chỉ để ghi hợp đồng request; apps/web/src/lang/overlay/en-US.ts và vi-VN.ts (khóa phẳng); apps/web-e2e/src/content-layouts.spec.ts, content-parity-ui.spec.ts và thư mục payload (ca nào so danh sách layout với Directus app thì phải bỏ ba layout mới); design-system/README.md, docs/component-specs.md, docs/layout-patterns.md, qa/handoff-checklist.md; apps/web/src/docs/content/guides/content.md và en/guides/content.md; tests/parity/accepted-differences.ts và tests/parity/src/spec-differences.ts (mã D mới phải có mục, bài học D-238); directus/app/src/modules/content/routes/collection.vue (:507) và directus/app/src/views/private/components/layout-sidebar-detail.vue (fallbackLayout). Quyết định kỹ thuật cần ghi ở plan: 1. Ba thư mục mới dưới apps/web/src/layouts, id theo câu trả lời clarify, tên là khóa overlay phẳng, index.ts nhẹ và component nạp lười; ghi kích thước chunk thêm vào so với ngân sách bundle của 014. 2. Nơi lọc danh sách layout theo trang (một hàm ở registry hoặc một prop của LayoutSidebarDetail) và hành vi của DrawerCollection, theo D-239.2. 3. Extension có id trùng layout nội bộ: ghi hành vi hiện có, không đổi nếu không cần. 4. Tree: hợp đồng request (gốc: filter field cha _null; con: field cha _eq; biết có con: một request aggregate count groupBy field cha với _in các id đang hiện), nạp theo cấp và nạp thêm, cây trên TreeRoot của Reka UI hay trên NestedDraggable (chọn một, nêu lý do), kéo thả đổi cha bằng PATCH item và đổi thứ tự bằng /utils/sort, chặn thả vào con cháu, đường bàn phím (menu: lên, xuống, thụt vào, thụt ra, chuyển ra gốc), hoàn lại khi API lỗi, trạng thái khi lọc. 5. Timeline: thư viện theo clarify; nếu apexcharts thì cấu hình rangeBar, sự kiện bấm thanh, màu từ theme token và từ field màu (chữ đạt AA như D-163), bảng thay thế là chế độ Bảng nhìn thấy được (research R5); filter giao khoảng thời gian như calendar; lưu khoảng xem và mức thời gian vào layout_options; cách đếm item không có ngày bắt đầu (một request aggregate). 6. Spreadsheet: mở rộng BoTable hay component riêng dùng lại phần cột của BoTable (chọn một, nêu lý do; không đổi hành vi của layout bảng); danh sách kiểu và interface sửa được tại chỗ là một bảng tĩnh có test; thay đổi giữ tạm theo khóa chính; lưu bằng một PATCH /items/<collection> thân là mảng; dòng mới ở cuối lưới (FR-044 đến FR-044c) tạo bằng một POST /items/<collection> thân là mảng, gửi trước phần sửa, lỗi thì không gửi phần sửa (FR-039); field bắt buộc mà lưới không nhập được báo ở dòng trước khi gửi; nút xóa, lưu trữ, sửa hàng loạt tắt khi còn thay đổi chưa lưu (FR-042a); ánh xạ lỗi FAILED_VALIDATION và FORBIDDEN về ô (lỗi của server không mang collection, bài học 035); use-edits-guard khi rời trang, đổi trang, đổi sắp xếp; mẫu grid của WAI-ARIA (role grid, một điểm dừng Tab, phím mũi tên). 7. Chuỗi overlay en-US và vi-VN; không khóa lồng nhau. 8. Câu hỏi mở cho chủ thiết kế: Q-61 (Tree: hàng nút, thụt cấp, tay kéo, chỉ báo chỗ thả, menu di chuyển, trạng thái rỗng và thiếu field), Q-62 (Timeline: thanh công cụ, trục, thanh, mốc, lời báo), Q-63 (Spreadsheet: ô đang chọn, ô đang sửa, ô đã đổi, ô lỗi, ô chỉ đọc, thanh Lưu và Hủy, dòng mới ở cuối lưới, nút hàng loạt bị tắt); plan liệt kê câu hỏi và đề xuất, không tự chọn. 9. Đo ở lượt 1 và ghi vào research.md: Directus app (proxy-directus) mở preset có layout mới của user, của role và global: trang hiện gì, đổi lại layout được không, console có lỗi không; ba request của Tree trên Postgres với bảng tự tham chiếu 10 triệu dòng (Nguyên tắc X), có và không có index trên field cha; apexcharts rangeBar với 100, 500, 2000 thanh (thời gian vẽ, bấm thanh); PATCH mảng và POST mảng với một dòng sai validation có hoàn lại cả lô không, ở Backoffice và ở Directus. Kết quả khác với spec thì dừng, báo chủ dự án. 10. Test: unit cho index.ts của từng layout (request và layout_options như Independent Test của US4 ở 014), test trình duyệt (kéo thả, bàn phím, axe sáng và tối, ui-invariants nếu có menu hay popover mới), perf.browser.test.ts cho Spreadsheet theo mẫu của tabular; E2E apps/web-e2e/src/content-layouts-bo.spec.ts ở ba cấu hình, collection tạo riêng mỗi lần chạy, và ca đo Directus app ở proxy-directus. 11. Docs 033: mục mới trong guides/content.md vi và en, ảnh bằng docs:shots; chữ Directus không xuất hiện trong docs. 12. Không có parity, deploy, benchmark mới; ghi lý do (API không đổi). 13. Dependency: không thêm; nếu clarify chọn thư viện mới thì ghi giấy phép, phiên bản, kích thước và hỏi chủ dự án trước. Kết quả: research.md (số đo), data-model.md (layout_options và layout_query của ba layout trong directus_presets), contracts (request của từng layout, luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. ux: mỗi layout có yêu cầu cho trạng thái rỗng, đang nạp, lỗi, thiếu field phù hợp, không có quyền; mỗi thao tác kéo thả có yêu cầu cho đường bàn phím tương đương; yêu cầu nêu rõ điều gì lưu vào preset và điều gì không; hành vi khi đang lọc, tìm kiếm, chọn nhiều item được nêu cho cả ba layout; mỗi giới hạn (Timeline chỉ xem, Spreadsheet không dán vùng, Tree không kiểm vòng lặp có sẵn) có trong spec và trong trang hướng dẫn; không yêu cầu nào tự chọn giao diện thay cho Q-61, Q-62, Q-63. a11y: cây, trục thời gian, lưới có vai trò và tên theo WAI-ARIA, thứ tự focus, focus trở về sau khi đóng menu hay hộp thoại, lỗi gắn với ô, màu không là kênh duy nhất, AA ở sáng và tối. data-safety: Spreadsheet có yêu cầu cho phần sửa và phần tạo mỗi phần là tất cả hoặc không gì cả, cho trường hợp phần tạo xong mà phần sửa bị từ chối, cho thay đổi chưa lưu khi rời trang, đổi trang, đổi sắp xếp, đổi layout; Tree có yêu cầu hoàn lại khi API từ chối và chặn thả vào con cháu; không yêu cầu nào ghi dữ liệu ngoài field người dùng vừa đổi. directus-compat: D-239.x ghi đủ trong bảng FR-101; hành vi của Directus app với preset có layout mới là số đo, không phải suy đoán; năm layout có sẵn và preset của chúng không đổi; không DDL, không route, không biến môi trường mới.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Chia ba lượt, mỗi layout một lượt: lượt 1 phần chung và Tree (số đo của plan điểm 9 ghi vào research.md; id và tên layout, nơi hiện layout theo D-239.2, hành vi của DrawerCollection; bảng D-239 và mục trong tests/parity/accepted-differences.ts; layout Tree theo Q-61 với unit, test trình duyệt, E2E ba cấu hình và ca đo Directus app; strings); lượt 2 Timeline theo Q-62 (layout, tùy chọn, chế độ Bảng nhìn thấy được, unit, test trình duyệt, E2E, strings); lượt 3 Spreadsheet theo Q-63 và đóng feature (layout, lưu một lần, dòng mới ở cuối lưới, nút hàng loạt tắt khi còn thay đổi chưa lưu, lỗi theo ô, guard thay đổi chưa lưu, unit, test trình duyệt, perf, E2E, strings; docs guides vi và en, ảnh docs:shots; rà spec và tài liệu cũ). Mỗi lượt chỉ bắt đầu sau khi chủ thiết kế duyệt recipe của layout đó. Nếu lượt 1 đo ra kết quả khác spec (Directus app hỏng nặng hơn dự kiến với preset có layout mới, request của Tree quá chậm khi đã có index) thì dừng, báo chủ dự án trước khi viết layout. Mỗi lượt kết thúc bằng lint, unit, test trình duyệt và E2E liên quan, rồi commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json).
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Lượt 1: phần chung và Tree, sau khi chủ thiết kế duyệt Q-61 (số đo của plan ghi vào research.md trước khi viết code phụ thuộc vào nó; đăng ký ba id layout chỉ khi layout đó đã có, lượt này chỉ Tree; nơi hiện layout theo D-239.2 và hành vi của DrawerCollection; bảng D-239 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit; layout Tree: nạp theo cấp, biết có con, mở đóng, kéo thả đổi cha và thứ tự, đường bàn phím, danh sách phẳng khi lọc, chế độ chọn trong drawer chọn item (FR-008a), tùy chọn; overlay en-US/vi-VN) với unit, test trình duyệt (kéo thả, bàn phím, axe sáng và tối), E2E ba cấu hình và ca đo Directus app ở proxy-directus. Comment theo Nguyên tắc IX ("DR"); mỗi chỗ sửa code port ghi `Backoffice (spec 043, D-239)`. Không sửa năm layout có sẵn. Kết quả đo khác spec thì dừng và báo. Chạy lint, unit, test trình duyệt và E2E content-layouts trước khi commit; commit thẳng main khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Lượt 2: Timeline, sau khi chủ thiết kế duyệt Q-62 (layout với field bắt đầu, kết thúc, tiêu đề, màu, mức thời gian, mỗi item một dòng, tối đa 500 item mỗi khoảng xem; nạp theo khoảng đang xem; lùi, tới, hôm nay; bấm thanh mở item; chế độ chọn trong drawer chọn item (FR-008a); chế độ Bảng nhìn thấy được (research R5); lời báo khi còn item chưa nạp và khi có item thiếu ngày bắt đầu; lưu khoảng xem vào preset; overlay en-US/vi-VN) với unit, test trình duyệt, E2E ba cấu hình và a11y. Thư viện vẽ nạp lười, không vào chunk đầu. Không thêm dependency nếu chủ dự án chưa duyệt. Chạy lint, unit, test trình duyệt và E2E content-layouts trước khi commit; commit thẳng main khi CI xanh; không stage hai project.json.
```

Lượt 3:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Lượt 3: Spreadsheet và đóng feature, sau khi chủ thiết kế duyệt Q-63 (lưới sửa tại chỗ theo danh sách kiểu của plan; thay đổi giữ tạm, Lưu, Hủy; dòng mới ở cuối lưới tạo trước phần sửa (FR-039, FR-044 đến FR-044c); nút xóa, lưu trữ, sửa hàng loạt tắt khi còn thay đổi chưa lưu (FR-042a); lỗi theo ô; guard khi rời trang, đổi trang, đổi sắp xếp, đổi layout; bàn phím theo mẫu grid; chế độ chọn trong drawer chọn item không sửa ô (FR-008a); overlay en-US/vi-VN) với unit, test trình duyệt, perf, E2E ba cấu hình và a11y; mục mới trong guides/content.md vi và en, ảnh docs:shots; rà spec và tài liệu cũ (ghi chú "(043: ...)" ở spec 014 chỗ FR-020 và FR-021 "năm layout", spec 020 chỗ layout của extension, design-system/docs/component-specs.md thêm Q-61, Q-62, Q-63 đã duyệt); cập nhật CLAUDE.md (Active Technologies, Recent Changes) và SPECKIT-GUIDE.md (dòng 043 ở mục 5, ghi chú ở mục 6); đóng spec (Status, D-239.x duyệt). Commit thẳng main khi CI xanh; không stage hai project.json.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau một lượt implement khi nghi còn phần chưa làm; lệnh so
code với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Không thêm task cho phần ngoài phạm vi (Timeline kéo thả và phụ thuộc, Timeline nhóm dòng, Spreadsheet dán vùng, kéo điền, Tree nhiều cột, ba layout ở các trang Files, Users, Activity, Translations, kéo thả và sửa ô trong drawer chọn item). Thiếu số đo, thiếu đường bàn phím cho một thao tác kéo thả hay thiếu ca E2E ở một cấu hình thì thêm task.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/043-content-layouts khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-23):

| Câu hỏi                               | Trả lời                                                                                   | Trạng thái |
| ------------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| Cách thêm layout                      | Layout nội bộ của Backoffice, không cài extension layout của Directus                     | Chốt       |
| Phạm vi                               | Cả ba: Tree, Timeline, Spreadsheet trong một feature                                      | Chốt       |
| Tên thư mục                           | `specs/043-content-layouts`                                                               | Đề xuất    |
| Id layout trong preset                | `bo-tree`, `bo-timeline`, `bo-spreadsheet` (clarify)                                      | Chốt       |
| Preset có layout mới ở Directus app   | Lưu id thật, đo rồi ghi D-239.1 (clarify)                                                 | Chốt       |
| Nơi ba layout xuất hiện               | Content, form preset, drawer chọn item ở chế độ chọn (clarify; đề xuất cũ: drawer hiện bảng) | Chốt    |
| API là Directus                       | Ba layout vẫn dùng được, không probe                                                      | Đề xuất    |
| Tree: nạp dữ liệu                     | Theo cấp, 100 item mỗi cấp, có nút nạp thêm (clarify); Timeline tối đa 500 item mỗi khoảng | Chốt      |
| Tree: khi lọc, tìm kiếm               | Danh sách phẳng có phân trang (clarify)                                                   | Chốt       |
| Tree: nhiều cột                       | Không; tiêu đề và một dòng phụ (clarify)                                                  | Chốt       |
| Timeline: thư viện                    | `apexcharts` `rangeBar` (đã cài), chỉ xem (clarify); lượt 1 chạy thử                      | Chốt       |
| Timeline: kéo thả đổi ngày            | Không ở bản đầu                                                                           | Đề xuất    |
| Spreadsheet: cách lưu                 | Giữ tạm, một nút Lưu, một request, tất cả hoặc không gì cả (clarify)                      | Chốt       |
| Spreadsheet: field sửa tại chỗ        | Chuỗi, số, boolean, ngày giờ, field có lựa chọn                                           | Đề xuất    |
| Spreadsheet: thêm dòng, dán vùng      | Có dòng mới ở cuối lưới (clarify; đề xuất cũ: không); dán vùng: không                     | Chốt       |
| Dependency mới                        | Không (theo câu trả lời về Timeline)                                                      | Chốt       |
| Thứ tự lượt                           | Tree, Timeline, Spreadsheet                                                               | Đề xuất    |
| D-239+, recipe Q-61, Q-62, Q-63       | Ba recipe riêng, mỗi Q duyệt trước lượt của layout đó (clarify); D-239+ duyệt sau plan    | Chốt       |
| Timeline: field nhóm dòng             | Không ở bản đầu (clarify; đề xuất cũ: có)                                                 | Chốt       |
| Spreadsheet: hàng loạt khi chưa lưu   | Tắt nút xóa, lưu trữ, sửa hàng loạt tới khi Lưu hoặc Hủy (clarify; đề xuất cũ: hỏi lại)   | Chốt       |
| Spreadsheet: chi tiết của dòng mới    | Tạo trước, sửa sau; nhiều dòng mới; field bắt buộc thiếu báo ở dòng; lời báo số item đã tạo | Đề xuất  |

## Ghi chú đưa vào spec và plan 043 (đọc code ngày 2026-12-23)

- Layout nội bộ được nạp bằng `import.meta.glob('./*/index.ts', { eager: true })` (`apps/web/src/layouts/index.ts:10`):
  thêm một thư mục có `index.ts` là có layout mới. Vì nạp ngay, `index.ts` phải nhẹ và component nạp lười (comment đầu
  `layouts/calendar/index.ts`).
- `apps/web/src/layouts/types.ts` còn comment "the five internal layouts only, no layout extensions (D-41, spec 014
  FR-020)"; layout của extension đã có từ 020 (`registerLayouts`, `index.ts:41`). FR-020 và FR-021 của spec 014 ghi "năm
  layout".
- `LayoutSidebarDetail.vue` lấy `getLayouts()` không lọc, và được dùng ở sáu trang: Content, Files, Users, Activity,
  Presets, Translations. `PresetItemRoute.vue` cũng gọi `getLayouts()`. [Inference] Không lọc thì ba layout mới hiện ở
  cả sáu trang.
- `apps/web/src/extensions.ts:84` gộp layout nội bộ trước, layout của extension sau; `getLayout` lấy mục đầu tiên khớp
  id. [Inference] Extension có id trùng layout nội bộ bị che; chưa đo.
- Directus app: `collection.vue:507` dựng `layout-${layout || 'tabular'}`; `layout-sidebar-detail.vue:29` có
  `fallbackLayout` cho ô chọn layout. [Inference] Vùng danh sách trống, ô chọn layout vẫn dùng được; chưa đo.
- Đã có sẵn để dùng lại cho Tree: `apps/web/src/interfaces/list-o2m-tree-view/NestedDraggable.vue` (port của Directus,
  trên `vuedraggable` 4.1.0), `BoCheckboxTree.vue` (dùng `TreeRoot`, `TreeItem` của Reka UI 2.8.2), `BoSortableList.vue`.
- `useCollection` trả `sortField`; layout bảng và kanban đã dùng (`layouts/tabular/index.ts:57`,
  `layouts/kanban/index.ts:82`). Sắp xếp tay đi qua `/utils/sort` trong `composables/use-items.ts`.
- Đã cài: `@fullcalendar/{core,daygrid,timegrid,list,interaction}` 6.1.19, `apexcharts` 4.7.0. Không có
  `@fullcalendar/timeline`. [Unverified] `@fullcalendar/timeline` thuộc gói Premium, cần giấy phép thương mại; chưa
  kiểm trên trang của FullCalendar.
- [Unverified] `apexcharts` 4.7.0 có kiểu `rangeBar` và sự kiện bấm vào thanh; chưa chạy thử trong repo (các panel của
  018 dùng line, bar, pie).
- `PATCH /items/:collection` nhận thân là mảng và gọi `updateBatch` (`apps/api/src/controllers/items.controller.ts:159`).
  [Inference] Cả lô chạy trong một transaction; lượt 1 đo ở cả hai API.
- E2E của layout: `apps/web-e2e/src/content-layouts.spec.ts` (cards, calendar, kanban, map).
  `content-parity-ui.spec.ts` so cây, cột, số đếm và các mục của panel với Directus app; đọc các dòng 85-130 không thấy
  nó so danh sách layout. [Unverified] Các suite payload có so danh sách layout không.
- Layout của extension trên marketplace cho cùng việc (không dùng, chỉ để tham khảo hành vi):
  `@directus-labs/tree-view-table-layout`, `@directus-labs/spreadsheet-layout`, một layout Gantt. [Unverified] Id layout
  mà các gói này đăng ký; đây là lý do đề xuất tiền tố `bo-`.
