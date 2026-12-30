# 045: Danh sách Flows: nhân bản flow, ô tìm kiếm, tên flow dịch được (`$t:`)

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-29, chưa chạy lệnh nào. Nguồn: rà Directus 12.0.0–12.8.0 ngày 2026-12-29, chủ dự án chọn làm
(đề xuất số 4 của lần rà đó). Hành vi tham khảo: một phần của Directus 12 PR 28206 (nhân bản, tìm kiếm) và PR 27472 (tên
flow dịch được); được đọc và chép code của hai PR này (chủ dự án 2026-12-30; cách làm ở mục "Dùng code của Directus 12"). Phạm vi và phần
ngoài phạm vi do lần rà chốt và chủ dự án giữ; các điểm khác là đề xuất của Claude, `/speckit.clarify` hỏi lại. Phần "Ghi
chú" là đọc code của repo cùng ngày, chưa chạy thử. Thư mục: `specs/045-flows-list-tools/`. Làm trên: `main`, không tạo
branch. Model: mục 8, cột "feature còn lại". Đã kiểm với Spec Kit 1.5.0 (`specify version`, 2026-12-29) và mục 2.

[Inference] Không sửa constitution (3.6.0): chỉ sửa `apps/web`, không route mới, không đổi luồng màn hình của trang Flows
(Nguyên tắc VI), không DDL (Nguyên tắc II), không biến môi trường (Nguyên tắc VIII), không dependency mới. `/speckit.plan`
kiểm lại ở Constitution Check. Mã khác biệt: D-251 (044 dùng D-250; D-247, D-248, D-249 đã được một session khác giữ).
Recipe design-system: Q-66 (Q-65 là số cuối trong `design-system/docs/component-specs.md` ngày 2026-12-29), là câu hỏi mở
cho chủ thiết kế.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Phạm vi đã chốt:** chỉ web, không DDL, không đổi API. Ba việc: nhân bản một flow từ danh sách; ô tìm kiếm trên danh
sách Flows; tên flow bắt đầu bằng `$t:` được dịch theo ngôn ngữ của người dùng.

**Ngoài phạm vi đã chốt:** thư mục cho flow và module Flows riêng (cần cột mới ở `directus_flows`, `directus_folders` và
route mới: Nguyên tắc II và VI); import, export flow bằng file (Environment Sync của 032 đã chuyển flow giữa các môi
trường); các phần khác của PR 28206 (vị trí "None (Hidden)" của trigger tay, From Name của thao tác gửi mail, ô
Collections tìm được).

**Ảnh hưởng tới Directus** (không sửa code, cấu hình hay DB của Directus):

- Flow nhân bản là các dòng thường trong `directus_flows` và `directus_operations`, tạo qua route có sẵn; Directus đọc
  và chạy chúng như mọi flow khác.
- Tên flow dạng `$t:<khóa>` nằm ở `directus_flows.name` dùng chung. [Inference] Directus 11.17.4 app hiện nguyên chuỗi
  `$t:<khóa>` vì `directus/app/src/modules/settings/routes/flows/overview.vue` in `name` không qua hàm dịch; lượt
  implement đo ở cấu hình E2E proxy-directus rồi ghi D-251.1.
- [Inference] Ba việc chỉ gọi route có sẵn (`POST /flows`, `POST /operations`, `PATCH`, `DELETE /flows/:id`) nên chạy
  được cả khi API là Directus; không cần probe. Plan kiểm lại.

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 045, D-251)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; plan chốt danh sách sau khi đọc code): `apps/web/src/modules/settings/routes/flows/`
(`FlowsOverviewRoute.vue`, `FlowDrawer.vue`, `FlowRoute.vue`, `OperationDetail.vue`),
`apps/web/src/components/sidebar/FlowSidebarDetail.vue`, `apps/web/src/composables/use-run-manual-flow.ts`,
`apps/web/src/interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue`,
`apps/web/src/operations/trigger/index.ts`. Không chạm: `apps/api`, `libs`, canvas của flow, `use-flow-editor.ts` (trừ
khi plan dùng lại hàm của nó cho việc nhân bản), store `flows.ts`.

**Dùng code của Directus 12** (chủ dự án cho phép 2026-12-30; chủ dự án phụ trách giấy phép, không thêm file hay dòng
giấy phép vào repo):

1. Lấy diff về thư mục tạm, ngoài repo. Không sửa `directus/` (bản 11.17.4, chỉ đọc) và không merge hay cherry-pick:

   ```bash
   gh pr diff 28206 --repo directus/directus > "${TMPDIR:-/tmp}/directus-28206.diff"
   ```

   ```bash
   gh pr diff 27472 --repo directus/directus > "${TMPDIR:-/tmp}/directus-27472.diff"
   ```

2. Đối chiếu từng file của diff với danh sách file ở trên. Chỉ chép phần nhân bản,
   tìm kiếm và tên dịch được; bỏ thư mục flow, module Flows riêng và các phần khác ở "Ngoài phạm vi đã chốt". Không kéo theo dependency mới
   hay nâng phiên bản gói `@directus/*`.
3. Giữ dòng `Ported from DR:` ở đầu file. Chỗ chép ghi comment `Backoffice (spec 045, D-251): from DR 12 PR <số>`.
4. Phần logic chép được; phần nhìn (markup, class, component) theo `design-system/` (Nguyên tắc XII).
5. Spec thắng khi khác Directus 12. Các câu trả lời ở bảng dưới có thể khác Directus 12 (bộ lọc, nhớ từ khóa, bỏ dấu).
6. Test của PR cũng chép được, nhưng không thay cho test đã nêu ở các khối dưới.

**Câu hỏi chủ dự án** (trả lời trước `/speckit.specify` thì sửa câu tương ứng trong khối 1; chưa trả lời thì khối 2 hỏi):

| #   | Câu hỏi                                                                     | Đề xuất của Claude                                                                                                    |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Sau khi nhân bản thì ở lại danh sách hay mở flow mới                        | Ở lại danh sách, flow mới hiện trong bảng (như nhân bản policy ở Settings > Policies)                                 |
| 2   | Ô tìm kiếm có kèm bộ lọc theo field (trạng thái, trigger) như Directus 12   | Không: chỉ ô tìm theo tên và mô tả; cột Status đã sắp xếp được                                                        |
| 3   | Từ khóa tìm kiếm có được nhớ sau khi rời trang không                        | Không nhớ (Directus 12 nhớ trong trình duyệt)                                                                         |
| 4   | Tìm kiếm có bỏ dấu tiếng Việt không                                         | Có, như ô tìm của trang tài liệu (033): không phân biệt hoa thường và dấu                                             |
| 5   | Ô nhập tên trong drawer của flow                                            | Đổi sang ô chọn hoặc tạo khóa dịch (`system-input-translated-string` đã có), như Directus 12; gõ tên thường vẫn được |

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/045-flows-list-tools và đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Feature 045: ba cải tiến cho danh sách Flows (Settings > Flows) của app Backoffice: nhân bản flow, ô tìm kiếm, tên flow dịch được bằng tiền tố $t:. Bối cảnh: trang /settings/flows (spec 017) là bảng các flow có sắp xếp, chọn nhiều để bật, tắt (D-231), menu dòng (bật hoặc tắt, sửa, xóa). Muốn có một flow giống flow đã có thì phải dựng lại từng thao tác; danh sách dài không tìm được; tên flow là chuỗi cố định trong khi nhãn của field và collection đã dịch được bằng $t:. Directus 12 có ba việc này (một phần của PR 28206 và PR 27472); Backoffice làm hành vi tương đương, được tham khảo và chép code của PR đó (mục "Dùng code của Directus 12" ở docs/speckit/045-flows-list-tools.md). Đọc trước docs/speckit/045-flows-list-tools.md (phạm vi, bảng câu hỏi, phần Ghi chú). Phạm vi đã chốt: chỉ web, không DDL, không route mới, không đổi API. Nhân bản: 1. Menu của mỗi dòng có mục "Duplicate Flow"; bấm thì mở hộp thoại có ô tên điền sẵn "<tên> (copy)", nút Hủy và nút nhân bản (tắt khi tên rỗng; tên được cắt khoảng trắng hai đầu). 2. Flow mới sao chép mô tả, icon, màu, trigger và tùy chọn của trigger, cài đặt theo dõi (accountability) và mọi thao tác (operation) với tên, khóa, loại, tùy chọn, vị trí trên canvas và các nối resolve, reject giữa chúng; flow mới luôn ở trạng thái inactive để trigger theo lịch hay sự kiện không chạy hai lần; id mới, nên webhook của flow mới có URL khác. 3. Không sao chép log (revisions) và ngày tạo, người tạo. Thao tác "Trigger Flow" trỏ tới flow khác vẫn trỏ tới flow đó. 4. Mục nhân bản bị tắt với người không có quyền tạo ở directus_flows và directus_operations. 5. Nhân bản là tất cả hoặc không gì cả với người dùng: lỗi giữa chừng thì không để lại flow dở, hiện lỗi của API, hộp thoại vẫn mở. 6. Xong thì đóng hộp thoại, bảng có flow mới, có lời báo; ở lại danh sách hay mở flow mới là câu hỏi 1. Tìm kiếm: 7. Trang có ô tìm kiếm; gõ thì bảng chỉ còn flow có tên (đã dịch) hoặc mô tả chứa từ khóa, không phân biệt hoa thường; có bỏ dấu tiếng Việt hay không là câu hỏi 4. 8. Lọc tại chỗ trên danh sách đã nạp, không gửi request (danh sách Flows đọc từ store, CHK021 của 017). 9. Không có kết quả thì hiện trạng thái "No Results" có nút xóa từ khóa, khác với trạng thái chưa có flow nào. 10. Đổi từ khóa thì bỏ chọn các dòng đang chọn, để nút bật, tắt hàng loạt không áp lên dòng không còn thấy. 11. Sắp xếp vẫn hoạt động trên kết quả; từ khóa có được nhớ khi quay lại trang hay không là câu hỏi 3; bộ lọc theo field là câu hỏi 2. Tên dịch được: 12. Tên flow bắt đầu bằng $t: được hiện bằng bản dịch của khóa đó theo ngôn ngữ của người dùng (chuỗi do admin tạo ở Settings > Translations hoặc chuỗi có sẵn của app); không có bản dịch thì hiện như nhãn field hiện nay; tên thường không đổi. 13. Áp dụng ở mọi nơi app hiện tên flow: bảng Flows (ô tên, tooltip, tên trợ năng của nút menu, hộp thoại xóa), trang flow (tiêu đề, hộp thoại xóa), drawer thao tác (dòng phụ), nút flow tay ở trang item và trang collection, lời báo chạy flow xong, ô chọn flow tay (system-manual-flow-select), danh sách flow của thao tác "Trigger Flow". 14. Sắp xếp và tìm kiếm ở bảng Flows dùng tên đã dịch. 15. Ô tên trong drawer của flow cho chọn hoặc tạo khóa dịch như ô nhãn của field (câu hỏi 5); giá trị lưu vào directus_flows.name vẫn là chuỗi $t:<khóa>. 16. Nhân bản flow có tên $t:<khóa>: ô tên điền sẵn bằng tên đã dịch kèm " (copy)", không phải "$t:<khóa> (copy)" (chuỗi đó không còn là khóa hợp lệ). Chung: 17. Chuỗi en-US và vi-VN mới; trang hướng dẫn Flows trong docs (033) có mục cho ba việc ở hai ngôn ngữ, chụp lại ảnh. 18. Giao diện (vị trí ô tìm kiếm, trạng thái không có kết quả, mục menu và hộp thoại nhân bản, ô tên dịch được) là câu hỏi mở cho chủ thiết kế, recipe Q-66; spec không tự chọn. 19. A11y: dùng được bằng bàn phím, có nhãn, focus trở về nút menu sau khi đóng hộp thoại, AA ở sáng và tối. 20. Chạy ở cả ba cấu hình (API Backoffice, API Directus qua proxy, cross-site) vì chỉ dùng route có sẵn. Khác biệt với Directus ghi từ D-251, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được; mỗi mã có mục trong tests/parity/accepted-differences.ts): D-251 nhân bản và ô tìm kiếm chỉ có ở app Backoffice, loại doc; D-251.1 tên flow $t:<khóa> được app Backoffice dịch, Directus 11 app hiện nguyên chuỗi (ghi theo số đo), loại doc; D-251.2 ô tên của drawer flow là ô khóa dịch thay cho ô chữ thường, loại doc. Test: unit cho hàm nhân bản (payload của từng request, nối lại resolve và reject, dọn khi lỗi) và hàm tìm kiếm; test component của trang danh sách (menu, hộp thoại, tìm kiếm, bỏ chọn, sắp xếp theo tên đã dịch); test trình duyệt (bàn phím, axe sáng và tối); E2E apps/web-e2e/src/settings-flows-overview.spec.ts ở ba cấu hình (nhân bản một flow có nhiều thao tác rồi so flow mới với flow gốc qua API; tìm kiếm; tên $t: ở hai ngôn ngữ), ca đo Directus app với tên $t: ở proxy-directus. Không có test parity mới vì API không đổi; ghi lý do. Ngoài phạm vi: thư mục flow và module Flows riêng (cần cột mới ở directus_flows, directus_folders và route mới: Nguyên tắc II, VI); import, export flow bằng file (Environment Sync của 032 đã làm); nhân bản nhiều flow một lần; nhân bản sang môi trường khác; dịch mô tả của flow và tên thao tác; các phần khác của PR 28206.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Đã chốt, không hỏi lại: chỉ web, không DDL, không route mới; không làm thư mục flow, module Flows riêng, import và export flow. Hỏi năm câu của bảng "Câu hỏi chủ dự án" ở docs/speckit/045-flows-list-tools.md nếu spec chưa có câu trả lời, mỗi câu kèm đề xuất: 1. sau khi nhân bản ở lại danh sách hay mở flow mới (đề xuất: ở lại); 2. có bộ lọc theo field cạnh ô tìm kiếm không (đề xuất: không); 3. từ khóa có được nhớ không (đề xuất: không); 4. tìm kiếm có bỏ dấu tiếng Việt không (đề xuất: có, như ô tìm của trang tài liệu); 5. ô tên trong drawer flow đổi sang ô khóa dịch (đề xuất: có). Mặc định không hỏi, ghi vào spec: flow nhân bản luôn inactive; không sao chép log; tên điền sẵn là "<tên đã dịch> (copy)" ở cả hai ngôn ngữ, người dùng sửa được; hai flow được trùng tên (DB không ràng buộc); nhân bản không đổi flow gốc; thao tác "Trigger Flow" giữ flow đích cũ; tìm kiếm khớp chuỗi con của tên đã dịch và mô tả, mọi từ phải có; tên flow $t: ở trang Environment Sync và trong log của server giữ nguyên chuỗi gốc; tên thao tác và mô tả flow không dịch. Ghi "Clarifications" vào spec; D-251.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-251+; chủ thiết kế duyệt Q-66 trước khi implement)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Được tham khảo và chép code của Directus 12 theo mục "Dùng code của Directus 12" ở docs/speckit/045-flows-list-tools.md: đọc diff trước, research.md ghi từng file là chép, sửa hay tự viết. Phần chung FE: mục 7 của SPECKIT-GUIDE.md (không có phần BE). Feature 045 chỉ sửa apps/web, không dependency mới, không đổi API, DB, env. Đọc trước: phần "Ghi chú" ở docs/speckit/045-flows-list-tools.md; specs/017-flows-editor (spec, contracts, checklists, D-106, D-231) và docs/speckit/017-flows-editor.md; apps/web/src/modules/settings/routes/flows/FlowsOverviewRoute.vue (:48 danh sách từ store và sortBy, :125 menuItems, :196 BoTable, :223 ô tên, :247 hộp thoại xóa), FlowDrawer.vue (:282 BoInput của tên), FlowRoute.vue (:154, :213, :276), OperationDetail.vue (:153), use-flow-editor.ts (cách trang flow ghi thao tác lồng trong một PATCH /flows/:id), stores/flows.ts; apps/web/src/modules/settings/routes/policies/PoliciesCollectionRoute.vue và use-duplicate.ts (mẫu hộp thoại nhân bản đã có), apps/web/src/modules/insights/routes/InsightsOverviewRoute.vue (:108 duplicateDashboard); apps/web/src/utils/translate-object-values.ts (translateString lấy cả phần sau $t: làm khóa; translate thay từng $t:<khóa> trong chuỗi), apps/web/src/interfaces/_system/system-input-translated-string; nơi hiện tên flow: components/sidebar/FlowSidebarDetail.vue (:38), composables/use-run-manual-flow.ts (:284 lời báo), interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue (:32), operations/trigger/index.ts (:22), interfaces/presentation-header/FlowDialogs.vue, interfaces/presentation-links, modules/content/routes/{ItemRoute,CollectionRoute}.vue, components/drawers/DrawerItem.vue (grep thêm, ghi danh sách đầy đủ vào plan); components/SearchInput.vue và recipe Q-7, ô tìm của trang tài liệu apps/web/src/docs/search.ts (hàm bỏ dấu, 033 FR-050) để dùng lại; components/BoMenu.vue, BoDialog.vue (fallbackFocus), BoInfo.vue; apps/web/src/lang/translations/en-US.json (đã có duplicate, search_flow, no_results, clear_filters; chưa có duplicate_flow), lang/overlay/{en-US,vi-VN}.ts (khóa phẳng); apps/web-e2e/src/settings-flows-overview.spec.ts, settings-flows-cross-use.spec.ts, payload/flows.spec.ts và payload/flows-baselines.spec.ts (ca nào so request hay giao diện với Directus app thì ghi cách loại trừ phần mới); design-system/README.md, docs/component-specs.md (Q-2, Q-7, Q-33), docs/layout-patterns.md, qa/handoff-checklist.md; apps/web/src/docs/content/guides/flows.md và en/guides/flows.md; tests/parity/accepted-differences.ts và tests/parity/src/spec-differences.ts (mã D mới phải có mục, bài học D-238); directus/app/src/modules/settings/routes/flows/overview.vue (bản 11.17.4: không có tìm kiếm, nhân bản, dịch tên). Quyết định kỹ thuật cần ghi ở plan: 1. Cách nhân bản: một request lồng (POST /flows có operations, nếu API của cả Backoffice và Directus 11 nhận và nối được resolve, reject trong cùng transaction) hay nhiều request (tạo flow, tạo các thao tác, nối lại, xóa flow mới khi lỗi); đo ở cả hai API rồi chọn, ưu tiên cách một transaction; ghi payload của từng request vào contracts. 2. Trường nào của flow và thao tác được sao chép, trường nào bỏ (id, flow, date_created, user_created, resolve, reject trước khi nối lại). 3. Quyền: mục menu dùng useCollectionPermissions của directus_flows và directus_operations. 4. Tìm kiếm: computed trên store, hàm chuẩn hóa (hoa thường, dấu) dùng lại của docs nếu clarify chọn bỏ dấu; không request; bỏ chọn khi từ khóa đổi; trạng thái không có kết quả. 5. Dịch tên: một hàm cho tên flow dùng ở mọi nơi trong danh sách của plan (không dịch rải rác từng chỗ), phản ứng khi đổi ngôn ngữ (nút đổi ngôn ngữ D-242) và khi admin sửa chuỗi dịch; sắp xếp theo tên đã dịch. 6. Ô tên trong FlowDrawer theo câu hỏi 5; điều kiện "có tên mới sang được tab trigger" giữ nguyên. 7. Tên điền sẵn khi nhân bản flow có tên $t:. 8. Chuỗi overlay en-US và vi-VN; thuật ngữ kỹ thuật giữ tiếng Anh (flow). 9. Câu hỏi mở cho chủ thiết kế, Q-66: ô tìm kiếm đặt ở hàng action của page header (SearchInput của Q-7) hay trên bảng; trạng thái không có kết quả; mục "Duplicate Flow" trong menu dòng (icon, vị trí so với Edit và Delete); hộp thoại nhân bản; ô tên dịch được trong drawer; hành vi ở 360 px (D-243). Plan liệt kê câu hỏi và đề xuất, không tự chọn. 10. Đo và ghi vào research.md: Directus 11 app (proxy-directus) với flow có tên $t:<khóa> ở danh sách, trang flow và nút flow tay; flow nhân bản từ Backoffice mở ở Directus app và chạy được (trigger tay và webhook); nhân bản flow 50 thao tác (thời gian, số request). Kết quả khác spec thì dừng, báo chủ dự án. 11. Test: unit, component, trình duyệt (axe sáng và tối, ui-invariants vì có hộp thoại và ô tìm mới; trang đã có trong responsive.spec.ts thì kiểm lại ở 360 px), E2E ba cấu hình, ca đo Directus app. 12. Docs 033: mục mới trong guides/flows.md vi và en, ảnh flows bằng docs:shots; chữ Directus không xuất hiện trong docs. 13. Không có parity, deploy, benchmark mới; ghi lý do (API không đổi). Kết quả: research.md (số đo), contracts (request của nhân bản, luồng web), quickstart.md; không có data-model mới.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. ux: nhân bản có yêu cầu cho từng trạng thái (đang chạy, lỗi giữa chừng, không có quyền, tên rỗng, flow không có thao tác, flow có tên $t:); yêu cầu nêu rõ trường nào được sao chép và trường nào không; tìm kiếm có yêu cầu cho không có kết quả, cho dòng đang chọn, cho sắp xếp và cho tên đã dịch; mọi nơi hiện tên flow được liệt kê, không sót; không yêu cầu nào tự chọn giao diện thay cho Q-66. a11y: hộp thoại có tên, focus vào ô tên và trở về nút menu, ô tìm kiếm có nhãn, kết quả tìm được báo cho trình đọc màn hình, AA ở sáng và tối. data-safety: nhân bản không sửa flow gốc; không để lại flow dở khi lỗi; flow mới inactive; không yêu cầu nào ghi ngoài directus_flows và directus_operations. directus-compat: D-251.x ghi đủ trong bảng FR-101; hành vi của Directus app với tên $t: là số đo; không DDL, không route, không biến môi trường mới; payload của các thao tác có sẵn trên trang (tạo, sửa, bật, tắt, xóa) không đổi so với Directus app.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Một lượt, theo thứ tự: số đo của plan điểm 10 ghi vào research.md; bảng D-251 trong spec và mục trong tests/parity/accepted-differences.ts; hàm dịch tên flow và mọi nơi hiện tên; ô tìm kiếm; nhân bản (hàm, menu, hộp thoại); ô tên trong drawer theo clarify; chuỗi overlay en-US và vi-VN; unit, component, test trình duyệt, E2E ba cấu hình và ca đo Directus app; docs guides vi và en, ảnh docs:shots; design-system/docs/component-specs.md thêm Q-66 đã duyệt; rà spec và tài liệu cũ; CLAUDE.md và SPECKIT-GUIDE.md. Chỉ bắt đầu phần giao diện sau khi chủ thiết kế duyệt Q-66. Nếu số đo khác spec (API không nhận cách nhân bản đã chọn, Directus app hỏng với tên $t:) thì dừng, báo chủ dự án. Kết thúc bằng lint, typecheck, unit, test trình duyệt và E2E settings-flows, rồi commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json), chạy graphify update . sau khi sửa code.
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify.
```

**7. `/speckit.implement`** (một lượt)

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Một lượt, sau khi chủ thiết kế duyệt Q-66: số đo của plan ghi vào research.md trước khi viết code phụ thuộc vào nó; bảng D-251 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit; hàm dịch tên flow dùng ở mọi nơi trong danh sách của plan; ô tìm kiếm tại chỗ; nhân bản (menu, hộp thoại, tất cả hoặc không gì cả, flow mới inactive); ô tên trong drawer theo clarify; overlay en-US/vi-VN; unit, component, test trình duyệt (bàn phím, axe sáng và tối), E2E settings-flows-overview ở ba cấu hình và ca đo Directus app ở proxy-directus; mục mới trong guides/flows.md vi và en, ảnh docs:shots; rà spec và tài liệu cũ (ghi chú "(045: ...)" ở spec 017 chỗ FR-010 đến FR-016 và recipe Q-33, spec 009 nếu có câu về tên flow); cập nhật design-system/docs/component-specs.md (Q-66), CLAUDE.md (Active Technologies, Recent Changes) và SPECKIT-GUIDE.md (dòng 045 ở mục 5, ghi chú ở mục 6); đóng spec (Status, D-251.x duyệt). Được tham khảo và chép code của Directus 12 theo mục "Dùng code của Directus 12" ở docs/speckit/045-flows-list-tools.md; chỗ spec khác Directus 12 thì theo spec. Comment theo Nguyên tắc IX ("DR"); mỗi chỗ sửa code port ghi `Backoffice (spec 045, D-251)`. Không sửa apps/api, libs. Kết quả đo khác spec thì dừng và báo. Commit thẳng main theo Conventional Commits khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json; chạy graphify update . sau khi sửa code.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau lượt implement khi nghi còn phần chưa làm; lệnh so code
với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Không thêm task cho phần ngoài phạm vi (thư mục flow, module Flows riêng, import và export flow, nhân bản nhiều flow, bộ lọc theo field nếu clarify chốt là không, dịch mô tả và tên thao tác). Một nơi hiện tên flow chưa dịch, thiếu ca E2E ở một cấu hình, thiếu số đo của Directus app hay thiếu bản en của trang hướng dẫn thì thêm task.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/045-flows-list-tools khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-29):

| Câu hỏi                               | Trả lời                                                                     | Trạng thái |
| ------------------------------------- | --------------------------------------------------------------------------- | ---------- |
| Làm feature này                       | Có (đề xuất số 4 của lần rà Directus 12)                                    | Chốt       |
| Phạm vi                               | Nhân bản, ô tìm kiếm, tên `$t:`; chỉ web, không DDL                         | Chốt       |
| Thư mục flow, module Flows riêng      | Không làm (Nguyên tắc II, VI)                                               | Chốt       |
| Import, export flow bằng file         | Không làm (Environment Sync của 032)                                        | Chốt       |
| Sau khi nhân bản (câu 1)              | Ở lại danh sách                                                             | Đề xuất    |
| Bộ lọc theo field (câu 2)             | Không                                                                       | Đề xuất    |
| Nhớ từ khóa (câu 3)                   | Không                                                                       | Đề xuất    |
| Bỏ dấu khi tìm (câu 4)                | Có                                                                          | Đề xuất    |
| Ô tên trong drawer (câu 5)            | Ô khóa dịch                                                                 | Đề xuất    |
| Số lượt                               | Một                                                                         | Đề xuất    |
| D-251+, recipe Q-66                   | D-251+ duyệt sau plan; Q-66 duyệt trước khi implement                       | Đề xuất    |

## Ghi chú đưa vào spec và plan 045 (đọc code ngày 2026-12-29, chưa chạy thử)

- `FlowsOverviewRoute.vue` (267 dòng): danh sách là `sortBy(flowsStore.flows, ...)` (`:48`), không có ô tìm kiếm; menu
  dòng có ba mục: bật hoặc tắt, `edit_flow`, `delete_flow` (`:125`); tên in thẳng `item.name` (`:223`), cả trong
  `aria-label` của nút menu (`:238`) và hộp thoại xóa (`:247`). Mở trang không gửi request (comment đầu file, CHK021).
- Nơi khác in `flow.name` không qua hàm dịch: `FlowRoute.vue:154` (tiêu đề), `:213`, `:276`; `OperationDetail.vue:153`;
  `components/sidebar/FlowSidebarDetail.vue:38`; `composables/use-run-manual-flow.ts:284` (lời báo
  `trigger_flow_success`); `SystemManualFlowSelect.vue:32`; `operations/trigger/index.ts:22`. [Unverified] Danh sách này
  đủ chưa: `FlowDialogs.vue`, `PresentationLinks.vue`, `InterfaceHeader.vue`, `DrawerItem.vue` cũng dùng flow tay, chưa
  đọc từng dòng.
- `FlowDrawer.vue:282`: ô tên là `BoInput`; tab trigger bị khóa khi chưa có tên (`:142`, `:157`).
- `apps/web/src/utils/translate-object-values.ts`: `translateString` chỉ dịch khi chuỗi bắt đầu bằng `$t:` và lấy cả
  phần còn lại làm khóa, nên `"$t:flows.x (copy)"` không dịch được; `translate(chuỗi)` thay từng `$t:<khóa>` bằng regex.
- Interface `system-input-translated-string` đã có (`apps/web/src/interfaces/_system/system-input-translated-string/`).
- Mẫu nhân bản đã có trong app: `modules/settings/routes/policies/{PoliciesCollectionRoute.vue,use-duplicate.ts}` (hộp
  thoại có ô tên, nạp lại danh sách khi xong) và `modules/insights/routes/InsightsOverviewRoute.vue:108`.
- Chuỗi: `en-US.json` đã có `duplicate` (`:1995`), `search_flow` (`:3081`), `no_results` (`:999`), `clear_filters`
  (`:1003`); không có `duplicate_flow`.
- Directus 11.17.4: `directus/app/src/modules/settings/routes/flows/overview.vue` không có tìm kiếm, nhân bản và không
  gọi hàm dịch cho tên (grep ngày 2026-12-29).
- Directus 12 PR 28206, phần nhân bản và tìm kiếm (đọc mô tả và diff ngày 2026-12-29, chỉ để biết hành vi): hộp thoại
  điền sẵn "<tên> (copy)"; tạo flow mới inactive không mang id; tạo mọi thao tác trong một request, chưa có nối
  resolve, reject; nối lại theo id mới; xóa flow mới nếu tạo thao tác hoặc nối lại lỗi; mục menu cần quyền tạo flow và
  thao tác; tìm kiếm tại chỗ trên tên đã dịch và mô tả, không phân biệt hoa thường; từ khóa nhớ trong trình duyệt; đổi từ
  khóa thì bỏ chọn; có thêm bộ lọc theo field. PR 27472: dịch tên ở bảy nơi và đổi ô tên sang ô khóa dịch.
- [Unverified] `POST /flows` với `operations` lồng có tạo được cả cây thao tác và các nối trong một request không, ở
  Backoffice và ở Directus 11; plan điểm 1 đo.
- [Inference] Nhân bản flow có trigger webhook tạo URL mới; flow trigger theo lịch được nhân bản ở trạng thái inactive
  nên không chạy hai lần.
