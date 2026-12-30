# 046: Hành động mặc định của nút Save ở trang item

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: soạn 2026-12-29, chưa chạy lệnh nào. Nguồn: rà Directus 12.0.0–12.8.0 ngày 2026-12-29, chủ dự án chọn làm
(đề xuất số 5 của lần rà đó). Hành vi tham khảo: Directus 12 PR 27993; được đọc và chép code của
PR này (chủ dự án 2026-12-30; cách làm ở mục "Dùng code của Directus 12"). **Chủ dự án chốt ngày 2026-12-29:** cài đặt lưu cho cả dự án
(phương án A của câu hỏi 1: `directus_settings.bo_default_save_action`, sửa ở Settings > Project); mọi điểm khác là đề
xuất của Claude, `/speckit.clarify` hỏi lại. Phần "Ghi chú" là đọc code của repo
cùng ngày, chưa chạy thử. Thư mục: `specs/046-default-save-action/`. Làm trên: `main`, không tạo branch. Model: mục 8, cột
"feature còn lại". Đã kiểm với Spec Kit 1.5.0 (`specify version`, 2026-12-29) và mục 2.

[Inference] Không sửa constitution (3.6.0): cột mới là cột `bo_*` trên bảng `directus_*`, thêm bằng migration riêng của
Backoffice kèm dòng `directus_fields` trong cùng migration (Nguyên tắc II, VII từ 3.2.0); không route mới, không biến môi
trường, không dependency mới. `/speckit.plan` kiểm lại ở Constitution Check. Mã khác biệt: D-252 (044 dùng D-250, 045
dùng D-251; D-247, D-248, D-249 đã được một session khác giữ). Recipe design-system: Q-67 (045 dùng Q-66), là câu hỏi mở
cho chủ thiết kế.

Lưu ý: không stage `apps/api/project.json`, `apps/web/project.json` (thay đổi cục bộ của chủ dự án).

**Ảnh hưởng tới Directus** (không sửa code hay cấu hình của Directus; DB dùng chung có thêm một cột `bo_*`):

- Directus không biết cột `bo_default_save_action`: với nó đây là một field thường của bảng hệ thống. [Inference]
  Directus app hiện field này trong form Project Settings của nó vì có dòng `directus_fields`, và nút Save của
  Directus app không đổi. Lượt 1 đo trên Directus app rồi ghi D-252.1.
- Directus 12 có cột `default_save_action` (không có tiền tố) ở `directus_settings`. [Inference] Nếu sau này DB dùng
  chung được nâng lên Directus 12 thì hai cài đặt cùng tồn tại và không đồng bộ với nhau; ghi vào spec là rủi ro đã
  biết, không xử lý ở feature này.
- API là Directus (cấu hình proxy-directus) hoặc DB chưa chạy migration của Backoffice: không có cột, app Backoffice giữ
  hành vi cũ (Save rồi quay về danh sách).

**Code port từ Directus bị sửa** (mỗi chỗ ghi comment `Backoffice (spec 046, D-252)` theo Nguyên tắc IX, giữ dòng
`Ported from` ở đầu file; plan chốt danh sách sau khi đọc code): `apps/web/src/modules/content/routes/ItemRoute.vue`,
`apps/web/src/components/SaveOptions.vue`; form chứa cài đặt
(`apps/web/src/modules/settings/routes/project/ProjectRoute.vue`). API: migration mới trong
`apps/api/src/database/backoffice-migrations/` và danh sách của nó ở `index.ts`; không sửa service nào. Không chạm:
`use-item.ts`, phím tắt của trang item, nút lưu của phiên bản (version), sáu trang khác dùng `SaveOptions` (trừ khi câu
hỏi 2 chọn khác).

**Dùng code của Directus 12** (chủ dự án cho phép 2026-12-30; chủ dự án phụ trách giấy phép, không thêm file hay dòng
giấy phép vào repo):

1. Lấy diff về thư mục tạm, ngoài repo. Không sửa `directus/` (bản 11.17.4, chỉ đọc) và không merge hay cherry-pick:

   ```bash
   gh pr diff 27993 --repo directus/directus > "${TMPDIR:-/tmp}/directus-27993.diff"
   ```

2. Đối chiếu từng file của diff với danh sách file ở trên. Chỉ chép phần của nút Save. Không kéo theo dependency mới
   hay nâng phiên bản gói `@directus/*`.
3. Giữ dòng `Ported from DR:` ở đầu file. Chỗ chép ghi comment `Backoffice (spec 046, D-252): from DR 12 PR <số>`.
4. Phần logic chép được; phần nhìn (markup, class, component) theo `design-system/` (Nguyên tắc XII).
5. Spec thắng khi khác Directus 12. Không chép migration của PR: cột là `bo_default_save_action`, thêm bằng migration riêng của
   Backoffice; mọi chỗ đọc `default_save_action` phải đổi tên theo.
6. Test của PR cũng chép được, nhưng không thay cho test đã nêu ở các khối dưới.

**Câu hỏi chủ dự án** (câu 1 đã chốt ngày 2026-12-29: phương án A; câu 2 đến 4 trả lời trước `/speckit.specify` thì sửa
câu tương ứng trong khối 1, chưa trả lời thì khối 2 hỏi):

| #   | Câu hỏi                                              | Phương án                                                                                                                                                                                                                                                                                                                                                       | Đề xuất của Claude                                                             |
| --- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Cài đặt nằm ở đâu                                    | A. Cả dự án: `directus_settings.bo_default_save_action`, sửa ở Settings > Project (như Directus 12). B. Theo collection: `directus_collections.bo_default_save_action`, sửa ở form collection của Data Model (như ba công tắc của 022). C. Theo user: `directus_users.bo_default_save_action`, mỗi người tự chọn ở trang user. D. A và B: collection đè lên dự án | **Chốt 2026-12-29: A** (cả dự án). B, C, D không làm ở feature này            |
| 2   | Áp dụng cho trang nào                                | Chỉ trang item của Content (như Directus 12), hay cả các trang khác có nút Save tách đôi (file, user, role, policy, translation)                                                                                                                                                                                                                                | Chỉ trang item của Content                                                     |
| 3   | Các giá trị                                          | Ba giá trị của Directus 12: lưu rồi quay về danh sách, lưu rồi ở lại, lưu rồi tạo mới; có thêm "lưu thành bản sao" không                                                                                                                                                                                                                                        | Ba giá trị; chưa chọn (null) nghĩa là quay về danh sách như hiện nay           |
| 4   | Ai được đổi                                          | Theo quyền sửa `directus_settings` (admin), hay thêm luật riêng                                                                                                                                                                                                                                                                                                  | Theo quyền sửa `directus_settings`                                             |

**1. `/speckit.specify`**

```text
/speckit.specify Làm trên main, không tạo branch (không chạy git checkout -b): tạo thư mục specs/046-default-save-action và đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Feature 046: hành động mặc định của nút Save ở trang item (default-save-action). Bối cảnh: ở trang item của Content, nút Save chính luôn lưu rồi quay về danh sách; lưu rồi ở lại, lưu rồi tạo mới, lưu thành bản sao và bỏ thay đổi nằm trong menu bên cạnh (và phím tắt). Người nhập liệu liên tục phải mở menu mỗi lần. Directus 12 (PR 27993) có một cài đặt chọn hành động mặc định của nút Save; Backoffice làm hành vi tương đương, được tham khảo và chép code của PR đó (mục "Dùng code của Directus 12" ở docs/speckit/046-default-save-action.md). Đọc trước docs/speckit/046-default-save-action.md (bảng câu hỏi và phần Ghi chú). Mục tiêu: 1. Có một cài đặt "hành động mặc định khi lưu" với ba giá trị: lưu rồi quay về danh sách (save-and-quit), lưu rồi ở lại (save-and-stay), lưu rồi tạo mới (save-and-create-new); chưa chọn thì như hiện nay (quay về danh sách). 2. Nơi lưu cài đặt, chủ dự án chốt ngày 2026-12-29: cả dự án, một giá trị cho mọi collection và mọi người dùng, admin sửa ở Settings > Project (như Directus 12). Không có cài đặt theo collection hay theo user ở feature này. 3. Ở trang item của Content, bấm nút Save chính thì chạy hành động mặc định. Tên trợ năng và tooltip của nút nói đúng hành động sẽ chạy. 4. Menu bên cạnh nút Save không lặp lại hành động đang là mặc định và có mục "Save and Quit" khi mặc định không phải là quay về danh sách; các mục còn lại (lưu thành bản sao, bỏ mọi thay đổi) giữ nguyên. 5. Lùi về quay về danh sách khi mặc định là tạo mới mà không tạo mới được: collection singleton, người dùng không có quyền tạo. Collection singleton không có menu như hiện nay. 6. Phím tắt không đổi: lưu rồi ở lại và lưu rồi tạo mới giữ phím hiện có. 7. Nút lưu của phiên bản (version), drawer sửa item trong field quan hệ, sửa hàng loạt và layout Spreadsheet không đổi. Trang file, user, role, policy, translation có áp dụng hay không là câu hỏi 2 (đề xuất: không). 8. Cài đặt là một cột riêng của Backoffice tên bo_default_save_action trên bảng directus_settings, thêm bằng migration riêng của Backoffice, có dòng directus_fields trong cùng migration (ô chọn một giá trị, nhãn và ghi chú en-US và vi-VN), chạy trên mọi vendor; null là chưa chọn. Giá trị lưu dùng đúng ba chuỗi trên. 9. Người đọc được cài đặt: mọi người dùng app phải đọc được giá trị để nút Save chạy đúng (người dùng app đã đọc được directus_settings); ai sửa được theo quyền sửa directus_settings (câu hỏi 4). 10. Đổi cài đặt có hiệu lực ở lần mở trang item kế tiếp, không cần đăng nhập lại (spec ghi rõ khi nào app đọc lại). 11. API là Directus hoặc DB chưa có cột: app giữ hành vi cũ, không lỗi. 12. Environment Sync (032) mang cài đặt này sang môi trường khác như các field khác của nhóm settings. 13. Chuỗi en-US và vi-VN mới; trang hướng dẫn trong docs (033) có mục ở hai ngôn ngữ, chụp lại ảnh nếu ảnh cũ có nút Save. 14. Giao diện (nút Save khi mặc định khác quay về danh sách, mục "Save and Quit" trong menu, vị trí và dạng của ô cài đặt) là câu hỏi mở cho chủ thiết kế, recipe Q-67; spec không tự chọn. 15. A11y: tên nút đúng hành động, menu dùng được bằng bàn phím, AA ở sáng và tối. Khác biệt với Directus ghi từ D-252, chủ dự án duyệt theo Nguyên tắc X (bảng "Khác biệt so với Directus" theo FR-101 để tests/parity/src/spec-differences.ts đọc được; mỗi mã có mục trong tests/parity/accepted-differences.ts): D-252 cột directus_settings.bo_default_save_action và field của nó chỉ có ở DB đã chạy migration của Backoffice, GET /settings có thêm khóa này (so parity như bo_password_policy của 035), loại doc; D-252.1 Directus app hiện field này trong form Project Settings nhưng nút Save của nó không đổi (ghi theo số đo), loại doc; D-252.2 ở app Backoffice nút Save chính và menu của trang item theo cài đặt, khác Directus 11 app, loại doc; D-252.3 rủi ro đã biết: Directus 12 có cột default_save_action riêng, hai cài đặt không đồng bộ, loại doc. Test: unit cho migration (thêm cột và dòng directus_fields, chạy lại không lỗi) và cho hàm chọn hành động (ba giá trị, null, singleton, không có quyền tạo, không có cột); test component của trang item và của SaveOptions (nút chạy đúng hành động, menu đúng mục, tên trợ năng); test trình duyệt (bàn phím, axe sáng và tối); parity: cột mới trong so sánh schema của profile bootstrap và danh sách bo_* của bootstrap/cli.test.ts, GET /settings ở hai app; E2E apps/web-e2e/src/content-item.spec.ts ở ba cấu hình (đổi cài đặt ở Settings > Project rồi lưu item: ở lại, tạo mới, quay về; proxy-directus: không có cột, hành vi cũ). Ngoài phạm vi: cài đặt theo collection, theo user, theo role hay policy; nhớ hành động vừa dùng lần trước; đổi phím tắt; hành động mặc định cho drawer và cho nút lưu của phiên bản; đồng bộ với cột default_save_action của Directus 12.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Đã chốt với chủ dự án ngày 2026-12-29, không hỏi lại: cài đặt lưu cho cả dự án (directus_settings.bo_default_save_action, sửa ở Settings > Project, một giá trị cho mọi collection và mọi người); không làm cài đặt theo collection hay theo user. Hỏi nếu spec chưa rõ, mỗi câu kèm đề xuất: 2. áp dụng cho trang nào (đề xuất: chỉ trang item của Content; phương án khác: cả trang file, user, role, policy, translation); 3. các giá trị (đề xuất: ba giá trị, null là quay về danh sách; có thêm "lưu thành bản sao" không: đề xuất không); 4. ai được đổi (đề xuất: theo quyền sửa directus_settings, không thêm luật riêng); 5. nút Save chính có đổi icon, có chữ khi mặc định khác quay về danh sách không (chuyển cho chủ thiết kế ở Q-67, clarify chỉ ghi là câu hỏi mở). Mặc định không hỏi, ghi vào spec: phím tắt không đổi; singleton và người không có quyền tạo lùi về quay về danh sách; version, drawer, sửa hàng loạt, Spreadsheet không đổi; giá trị lạ trong cột coi như null; không có cột thì hành vi cũ; tên cột bo_default_save_action và ba chuỗi giá trị; migration chỉ có up. Ghi "Clarifications" vào spec; D-252.x cập nhật theo câu trả lời.
```

**3. `/speckit.plan`** (sau bước này, chủ dự án duyệt D-252+; chủ thiết kế duyệt Q-67 trước lượt web)

```text
/speckit.plan Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Được tham khảo và chép code của Directus 12 theo mục "Dùng code của Directus 12" ở docs/speckit/046-default-save-action.md: đọc diff trước, research.md ghi từng file là chép, sửa hay tự viết. Phần chung BE và FE: mục 7 của SPECKIT-GUIDE.md. Feature 046 có một migration của Backoffice ở BE và phần còn lại ở FE; không dependency mới, không route mới, không biến môi trường. Đọc trước: phần "Ghi chú" ở docs/speckit/046-default-save-action.md; .specify/memory/constitution.md Nguyên tắc II và VII (migration của Backoffice: chỉ cột bo_* trên bảng directus_*, có dòng directus_fields cùng migration, chỉ up, mọi vendor); apps/api/src/database/backoffice-migrations (index.ts, run.ts, 20261202A của 035 cho bo_password_policy trên directus_settings là mẫu gần nhất, mỗi file có test bên cạnh); specs/022-collection-ui-toggles, specs/034-temporary-password, specs/035-password-policies (cách ghi khác biệt của cột bo_*, cách parity bỏ qua hoặc so cột bo_*); apps/web/src/modules/content/routes/ItemRoute.vue (:168, :180, :192 phím tắt; :257 disabledOptions; :492 saveAndStay, :511 saveAndAddNew, :540 saveAndQuit; :705 nút Save gọi saveAndQuit; :707 SaveOptions chỉ hiện khi không phải singleton; :428 versionSaveOptions không đổi), apps/web/src/components/SaveOptions.vue (bốn mục, không có save-and-quit; sáu trang khác cũng dùng: FileItemRoute, UserItemRoute, RoleItemRoute, RolePublicRoute, PolicyItemRoute, TranslationItemRoute); apps/web/src/stores/settings.ts (nơi đọc giá trị); form chứa ô cài đặt: modules/settings/routes/project/ProjectRoute.vue (cách 035 đặt ô bo_password_policy, D-191 và D-219 ẩn field); libs/system-data/src/app-access-permissions/app-access-permissions.yaml (:82 directus_settings đọc được với mọi người dùng app); apps/api/src/sync/state.ts (columnsOf, để biết cột mới có tự vào Environment Sync không); tests/parity/src/bootstrap/cli.test.ts (:84 danh sách field bo_* trên bảng directus_*), bootstrap/cross.test.ts, tests/parity/src/normalizers.ts, tests/parity/src/web/fixtures-seed.test.ts (khóa của fixture), tests/parity/accepted-differences.ts và tests/parity/src/spec-differences.ts (mã D mới phải có mục, bài học D-238); apps/web-e2e/src/content-item.spec.ts, settings-project.spec.ts, payload/items.spec.ts (ca so request lưu item với Directus app: hành vi mặc định khi chưa đặt cài đặt phải giữ nguyên); design-system/README.md, docs/component-specs.md (recipe Q-8 nút Save tách đôi), docs/layout-patterns.md, qa/handoff-checklist.md; apps/web/src/docs/content/guides/content.md và bản en, trang hướng dẫn có phần Settings > Project (plan tìm); directus/app/src/modules/content/routes/item.vue (:800 nút Save gọi saveAndQuit, bản 11.17.4) và directus/app/src/views/private/components/save-options.vue. Quyết định kỹ thuật cần ghi ở plan: 1. Migration: tên file theo ngày viết (<yyyymmdd>A), bảng directus_settings, kiểu cột (string, nullable, không default), dòng directus_fields (interface select-dropdown, ba lựa chọn, nhãn và ghi chú hai ngôn ngữ, vị trí sort, width), chạy lại an toàn. 2. Web đọc giá trị từ store settings, khi nào đọc lại (sau khi lưu Settings > Project, khi hydrate), và hành vi khi thiếu khóa (API Directus). 3. Một hàm thuần trả hành động mặc định từ (giá trị cài đặt, singleton, quyền tạo), có test; ItemRoute gọi hàm đó cho nút Save chính. 4. SaveOptions: thêm sự kiện save-and-quit và cách ẩn mục đang là mặc định bằng disabledOptions có sẵn; sáu trang khác không đổi khi không truyền gì mới. 5. Tên trợ năng, tooltip của nút Save theo hành động; icon theo Q-67. 6. Ô cài đặt ở Settings > Project: do dòng directus_fields tự hiện hay do trang đặt chỗ (như bo_password_policy của 035); thứ tự field. 7. Environment Sync: đo cột mới có trong state và diff của nhóm settings không; thiếu thì thêm. 8. Chuỗi overlay en-US và vi-VN (khóa phẳng); nhãn field trong directus_fields. 9. Câu hỏi mở cho chủ thiết kế, Q-67: nút Save chính khi mặc định là ở lại hoặc tạo mới (icon check giữ hay đổi, có nhãn chữ không), mục "Save and Quit" trong menu (icon, vị trí), ô cài đặt (vị trí trong form, ghi chú), hành vi ở 360 px (D-243). Plan liệt kê câu hỏi và đề xuất, không tự chọn. 10. Đo ở lượt 1 và ghi vào research.md: Directus 11 app trên DB đã có cột (form Project Settings hiện field mới thế nào, lưu form có lỗi không, snapshot schema của Directus có thấy cột không); GET /settings ở hai app; migration trên Postgres, SQLite, MySQL; người dùng không phải admin có đọc được giá trị không. Kết quả khác spec thì dừng, báo chủ dự án. 11. Test: unit migration và hàm chọn hành động; component và trình duyệt cho ItemRoute, SaveOptions; parity bootstrap (dump, cli.test.ts, cross.test.ts) và GET /settings; E2E content-item ở ba cấu hình và ô cài đặt trong settings-project.spec.ts. 12. Docs 033: mục trong guides vi và en, ảnh docs:shots; chữ Directus không xuất hiện trong docs. 13. Không có benchmark mới (một cột đọc cùng request có sẵn); ghi lý do. Kết quả: research.md (số đo), data-model.md (cột và dòng directus_fields), contracts (migration, luồng web), quickstart.md.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. ux: mỗi giá trị của cài đặt có yêu cầu cho nút Save chính và cho menu; có yêu cầu cho singleton, cho người không có quyền tạo, cho item mới, cho item có lỗi validation khi lưu (ở lại trang, không chuyển trang), cho phiên bản; nêu rõ khi nào thay đổi cài đặt có hiệu lực; trang nào áp dụng và trang nào không được liệt kê đủ; không yêu cầu nào tự chọn giao diện thay cho Q-67. a11y: tên nút nói đúng hành động, thay đổi tên không làm mất focus, menu theo bàn phím, AA ở sáng và tối. data-safety: không giá trị nào của cài đặt làm mất thay đổi chưa lưu; lưu lỗi thì không chuyển trang với mọi giá trị; giá trị lạ và thiếu cột lùi về hành vi cũ. directus-compat: migration chỉ thêm cột bo_* và dòng directus_fields của nó, chỉ up, chạy trên mọi vendor; D-252.x ghi đủ trong bảng FR-101 và có mục trong accepted-differences.ts; hành vi của Directus app với field mới là số đo; khi chưa đặt cài đặt thì request và điều hướng của trang item giống hệt hiện nay; không route, không biến môi trường mới.
```

**5. `/speckit.tasks`**

```text
/speckit.tasks Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Chia hai lượt như 034: lượt 1 API (số đo của plan điểm 10 ghi vào research.md; migration thêm directus_settings.bo_default_save_action với test bên cạnh, danh sách migration, dòng directus_fields; parity bootstrap, danh sách bo_* của cli.test.ts, GET /settings; Environment Sync nếu plan thấy thiếu; bảng D-252 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit; deploy/README mục migration riêng của Backoffice nếu có danh sách cột); lượt 2 web và đóng feature (đọc cài đặt, hàm chọn hành động, nút Save và SaveOptions theo Q-67 đã duyệt, ô cài đặt ở Settings > Project, chuỗi overlay, unit, component, test trình duyệt, E2E ba cấu hình, docs guides vi và en với ảnh docs:shots, component-specs thêm Q-67, rà spec và tài liệu cũ, CLAUDE.md, SPECKIT-GUIDE.md). Nếu lượt 1 đo ra kết quả khác spec (Directus app lỗi khi lưu form có field mới, người dùng thường không đọc được giá trị) thì dừng, báo chủ dự án. Mỗi lượt kết thúc bằng lint, typecheck, unit, parity hoặc E2E liên quan, rồi commit thẳng main sau khi CI của commit trước xanh (không stage apps/api/project.json, apps/web/project.json), chạy graphify update . sau khi sửa code.
```

**6. `/speckit.analyze`**

```text
/speckit.analyze Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify.
```

**7. `/speckit.implement`** (mỗi lượt một lần chạy)

Lượt 1:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Lượt 1: API (đo trước, ghi research.md; migration của Backoffice thêm directus_settings.bo_default_save_action và dòng directus_fields của nó trong cùng migration, test bên cạnh, thêm vào index.ts; parity profile bootstrap, danh sách bo_* trong tests/parity/src/bootstrap/cli.test.ts, GET /settings ở hai app; Environment Sync nếu cần; bảng D-252 trong spec và mục trong tests/parity/accepted-differences.ts cùng commit). Không sửa service, controller. Comment theo Nguyên tắc IX ("DR"). Kết quả đo khác spec thì dừng và báo. Với bộ lọc file, parity chạy bằng TEST_DB=<vendor>. Commit thẳng main theo Conventional Commits khi CI của commit trước xanh; không stage apps/api/project.json, apps/web/project.json; chạy graphify update . sau khi sửa code.
```

Lượt 2:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Lượt 2: web và đóng feature, sau khi chủ thiết kế duyệt Q-67 (đọc cài đặt từ store settings; hàm thuần chọn hành động mặc định; nút Save chính của ItemRoute chạy hành động đó, tên trợ năng và tooltip theo hành động; SaveOptions có mục "Save and Quit" và ẩn mục đang là mặc định; ô cài đặt ở Settings > Project; overlay en-US/vi-VN) với unit, component, test trình duyệt (bàn phím, axe sáng và tối), E2E content-item ở ba cấu hình (proxy-directus: hành vi cũ) và settings-project.spec.ts; mục trong guides vi và en, ảnh docs:shots; rà spec và tài liệu cũ (ghi chú "(046: ...)" ở spec 014 chỗ nút Save của trang item và recipe Q-8, spec 016 chỗ Settings > Project); cập nhật design-system/docs/component-specs.md (Q-67), CLAUDE.md (Active Technologies, Recent Changes) và SPECKIT-GUIDE.md (dòng 046 ở mục 5, ghi chú ở mục 6); đóng spec (Status, D-252.x duyệt). Được tham khảo và chép code của Directus 12 theo mục "Dùng code của Directus 12" ở docs/speckit/046-default-save-action.md; chỗ spec khác Directus 12 thì theo spec. Mỗi chỗ sửa code port ghi `Backoffice (spec 046, D-252)`. Sáu trang khác dùng SaveOptions không đổi nếu clarify không chọn khác. Commit thẳng main khi CI xanh; không stage hai project.json.
```

**8. `/speckit.converge`** (tùy chọn, từ Spec Kit 1.5.0: chạy sau một lượt implement khi nghi còn phần chưa làm; lệnh so
code với spec, plan, tasks và thêm task còn thiếu vào `tasks.md`, xong thì chạy lại `/speckit.implement`)

```text
/speckit.converge Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Chỉ thêm task cho phần spec, plan đã ghi mà code chưa có; không thêm yêu cầu mới, không sửa spec hay plan. Không thêm task cho phần ngoài phạm vi (nhớ hành động lần trước, cài đặt theo role hay policy, đổi phím tắt, drawer, nút lưu của phiên bản, đồng bộ với cột của Directus 12, cài đặt theo collection hay theo user, các trang ngoài câu trả lời clarify về trang áp dụng). Thiếu test của migration trên một vendor, thiếu mục accepted-differences cho một mã D, thiếu ca lùi về (singleton, không có quyền tạo, không có cột), thiếu ca E2E ở một cấu hình hay thiếu bản en của trang hướng dẫn thì thêm task.
```

Chạy lại sau converge:

```text
/speckit.implement Đặt SPECIFY_FEATURE_DIRECTORY=specs/046-default-save-action khi chạy script .specify. Làm các task converge vừa thêm vào tasks.md. Commit thẳng main khi CI xanh; không stage hai project.json.
```

Quyết định của chủ dự án (2026-12-29):

| Câu hỏi                          | Trả lời                                                              | Trạng thái  |
| -------------------------------- | -------------------------------------------------------------------- | ----------- |
| Làm feature này                  | Có (đề xuất số 5 của lần rà Directus 12)                             | Chốt        |
| Nơi lưu cài đặt (câu 1)          | A: cả dự án, `directus_settings.bo_default_save_action`              | Chốt        |
| Trang áp dụng (câu 2)            | Chỉ trang item của Content                                           | Đề xuất     |
| Các giá trị (câu 3)              | `save-and-quit`, `save-and-stay`, `save-and-create-new`; null = cũ   | Đề xuất     |
| Ai được đổi (câu 4)              | Theo quyền sửa `directus_settings`                                   | Đề xuất     |
| Tên cột                          | `bo_default_save_action` (Nguyên tắc II)                             | Đề xuất     |
| Phím tắt                         | Không đổi                                                            | Đề xuất     |
| Số lượt                          | Hai: API (migration), rồi web và tài liệu                            | Đề xuất     |
| D-252+, recipe Q-67              | D-252+ duyệt sau plan; Q-67 duyệt trước lượt 2                       | Đề xuất     |

## Ghi chú đưa vào spec và plan 046 (đọc code ngày 2026-12-29, chưa chạy thử)

- `apps/web/src/modules/content/routes/ItemRoute.vue:705`: nút Save chính gọi `saveAndQuit`; `:707` `SaveOptions` chỉ hiện
  khi collection không phải singleton và item lưu được; `:257` `disabledOptions` bỏ `save-and-add-new`, `save-as-copy`
  khi không có quyền tạo và bỏ `save-as-copy` khi item mới.
- Phím tắt ở `:168` (`meta+s`, lưu rồi ở lại), `:180` (`meta+shift+s`, lưu rồi tạo mới), `:192` (`meta+alt+s`, chỉ cho
  phiên bản).
- `apps/web/src/components/SaveOptions.vue`: bốn mục `save-and-stay`, `save-and-add-new`, `save-as-copy`,
  `discard-and-stay`; không có `save-and-quit`. Bảy trang dùng component này: `ItemRoute`, `FileItemRoute`,
  `UserItemRoute`, `RoleItemRoute`, `RolePublicRoute`, `PolicyItemRoute`, `TranslationItemRoute`.
- Chuỗi đã có trong `en-US.json`: `save_and_create_new` (`:689`), `save_and_stay` (`:690`), `save_and_quit` (`:691`),
  `save_as_copy` (`:693`).
- Tiền lệ cho ba nơi lưu: `directus_collections.bo_show_*` (022, migration 20261026A, ô ở form collection, D-182);
  `directus_settings.bo_password_policy` (035, migration 20261202A, ô ở Settings > Project); `directus_users.bo_*` (034,
  migration 20261201A, ô ở trang user qua `user-form-fields.ts`).
- Quyền đọc `directus_settings` của người dùng app: từ 2026-12-29 (D-262, spec 004) API Backoffice chỉ cho đọc các field
  trong `libs/system-data/src/app-access-permissions/settings-fields.yaml`. Với phương án A (đã chốt), field
  `bo_default_save_action` PHẢI thêm vào file đó, nếu không người dùng không phải admin nhận `403` hoặc không thấy giá
  trị; Directus vẫn cho đọc mọi field. Lượt 1 đo với một user không phải admin.
- `tests/parity/src/bootstrap/cli.test.ts:84`: danh sách field `bo_*` trên bảng `directus_*`; cột mới phải thêm vào (bài
  học 034).
- Directus 11.17.4 không có cài đặt này (grep `default_save_action` trong `directus/app/src` và `directus/api/src`
  không có kết quả); `directus/app/src/modules/content/routes/item.vue:800` gọi `saveAndQuit`.
- Directus 12 PR 27993 (đọc mô tả và diff ngày 2026-12-29, chỉ để biết hành vi): cột `default_save_action` ở
  `directus_settings`, không null, mặc định `save-and-quit`; ô chọn ở Project Settings; chỉ trang item của Content đọc;
  `save-and-create-new` lùi về `save-and-quit` với singleton và khi mục tạo mới đang bị tắt; menu ẩn mục đang là mặc
  định và có thêm mục "Save and Quit". [Inference] Phím tắt không đổi (diff không chạm phần phím tắt).
- [Unverified] Cột `bo_*` mới trên `directus_settings` có tự vào nhóm settings của Environment Sync không
  (`apps/api/src/sync/state.ts` có `columnsOf`, chưa đọc); cột trên `directus_collections` có vào nhóm schema không.
- [Unverified] Directus app hiện field `bo_*` mới thế nào trong form của bảng hệ thống và có lưu được form không; chưa
  tìm số đo của việc này trong spec 022, 034, 035 (chưa đọc hết ba spec đó).
