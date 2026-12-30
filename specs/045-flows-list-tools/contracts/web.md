# Contract: Web (D-251, D-251.1, D-251.2)

Không màn mới, route mới. Đường dẫn tính từ `apps/web/src/`.

## 1. Trang Flows (`modules/settings/routes/flows/FlowsOverviewRoute.vue`)

Dòng của bảng = store flows → đổi `name` sang tên hiển thị → bộ lọc → từ khóa → sắp xếp.

| Trạng thái | Điều kiện | Trang hiện |
|------------|-----------|------------|
| Chưa có flow | store rỗng | "No Flows" như hiện nay, bất kể từ khóa và bộ lọc |
| Không có kết quả | store có flow, không dòng nào khớp | "No Results" và nút xóa cả từ khóa và bộ lọc |
| Có dòng | còn lại | bảng |

| Sự kiện | Lựa chọn dòng | Từ khóa, bộ lọc |
|---------|---------------|-----------------|
| Từ khóa hoặc bộ lọc đổi, bị xóa | bỏ hết | |
| Sắp xếp | giữ | giữ |
| Bật, tắt, sửa, xóa, nhân bản | giữ, trừ dòng không còn hiện | giữ |
| Rời trang, tải lại | bỏ hết | bỏ hết (state của component, không lưu) |

Nút bật, tắt hàng loạt gửi `keys` là các dòng vừa được chọn vừa đang hiện. Body của `PATCH /flows` giữ dạng của D-231.

Một vùng `role="status"` chỉ cho trình đọc màn hình đọc số flow đang hiện khi có từ khóa hoặc bộ lọc (`flows_shown`), hoặc
"No Results".

Menu dòng: bật hoặc tắt, sửa, **nhân bản**, xóa (vị trí và icon: Q-66 câu 3). Mục nhân bản bị tắt khi thiếu quyền tạo ở
`directus_flows` hoặc `directus_operations`.

## 2. Tìm kiếm và bộ lọc

```ts
// utils/fold.ts (chuyển từ docs/search.ts)
export const fold: (text: string) => string;

// modules/settings/routes/flows/search-flows.ts
export function searchFlows<T extends { name: string; description: string | null }>(rows: T[], query: string | null): T[];

// utils/filter-items.ts
export function filterItems<T extends Item>(items: T[], filter: Filter | null, typeOf: (field: string) => string): T[];
```

`filterItems` theo bảng quy tắc ở [research.md](../research.md) R5. Toán tử nó không biết làm hàm ném lỗi, không bỏ qua. Mọi
toán tử mà bộ lọc cho chọn ở các kiểu của R6 đều có trong bảng, và một unit test giữ điều đó.

Prop mới của `SearchInput`, `SystemFilter`, `Nodes`; mặc định không có thì mọi thứ như trước:

| Prop | Kiểu |
|------|------|
| `fieldFilter` | `(field: Field) => boolean` |
| `fieldChoices` | `Record<string, { text: string; value: string }[]>` |

`InputGroup` nhận `fieldChoices`; danh sách này đứng trước `meta.options.choices` của field. `SystemFilter.addNode` chọn toán tử
`eq` cho field có danh sách, như với `choices` hiện nay.

Trang Flows không truyền `includeJsonPath`, `includeFieldCompare`.

## 3. Tên flow

```ts
// utils/flow-name.ts
export function flowName(name: string | null | undefined): string;
```

| Giá trị lưu | Hiện |
|-------------|------|
| `Weekly report` | `Weekly report` |
| `$t:approve_order`, có bản dịch | bản dịch theo ngôn ngữ đang dùng |
| `$t:khoa_khong_co` | `khoa_khong_co` |
| `$t:` | `$t:` |
| `Báo cáo $t:x` | `Báo cáo $t:x` |

Nơi gọi:

| File | Chỗ |
|------|-----|
| `modules/settings/routes/flows/FlowsOverviewRoute.vue` | khi dựng dòng: ô tên, tooltip, tên nút menu, hộp thoại xóa, tên điền sẵn, lời báo nhân bản xong |
| `modules/settings/routes/flows/FlowRoute.vue` | `:title`, `aria-label` của canvas, hộp thoại xóa |
| `modules/settings/routes/flows/components/CopyToDialog.vue` | danh sách flow đích |
| `modules/settings/routes/flows/OperationDetail.vue` | `:subtitle` |
| `composables/use-run-manual-flow.ts` | `manualFlows` (nút ở panel chi tiết, lời báo) |
| `interfaces/_system/system-manual-flow-select/SystemManualFlowSelect.vue` | chữ của từng mục |
| `operations/trigger/index.ts` | `flowChoices` |

Không gọi ở: body ghi, `FlowDrawer` (hiện khóa đang lưu), trang Environment Sync, Activity, store flows, shim cho extension.

## 4. Hộp thoại nhân bản

`BoDialog` với một ô `BoInput` và hai nút, form submit bằng Enter, như nhân bản policy (recipe Q-27). Ô tên nhận focus khi mở.
Đóng lại thì focus về nút menu của dòng: `BoDialog` đã làm việc này cho hộp thoại mở từ menu (D-197). Danh sách nạp lại không
đổi nút đó vì dòng có khóa là id.

## 5. Ô tên trong drawer

`modules/settings/routes/flows/components/FlowNameInput.vue`: props `modelValue`, `label`, `placeholder`, `autofocus`; phát
`update:modelValue` với chuỗi hoặc `null`. Bên trong là `InputTranslatedString`, nhãn nối qua `FORM_FIELD_A11Y`.

`autofocus` chỉ có tác dụng khi tên là chữ thường. Khi tên là khóa dịch, ô là một nút mà nhấn Enter là xóa khóa; drawer không
đặt focus vào nút đó lúc mở (FR-033).

## 6. Chuỗi (overlay)

| Khóa | en-US | vi-VN |
|------|-------|-------|
| `duplicate_flow` | Duplicate Flow | Nhân bản flow |
| `duplicate_flow_note` | The copy starts inactive. A webhook trigger gets a new URL. | Bản sao ở trạng thái tắt. Trigger webhook có URL mới. |
| `duplicate_flow_success` | Flow "{flow}" created. It is inactive. | Đã tạo flow "{flow}". Flow này đang tắt. |
| `flows_shown` | No flows shown \| One flow shown \| {count} flows shown | Không có flow nào \| Có 1 flow \| Có {count} flow |

Chuỗi có sẵn thiếu tiếng Việt: `search_flow` → "Tìm flow..." (`lang/supplement/vi-VN.ts`).

## 7. Câu hỏi cho chủ thiết kế (Q-66): duyệt 2026-12-30

Chủ dự án kiêm chủ thiết kế duyệt cả bảy câu theo cột đề xuất. Mọi đề xuất dùng recipe đã có; không màu, kích thước hay
component mới.

| Câu | Đề xuất (đã duyệt) | Phương án khác |
|-----|---------|----------------|
| 1. Vị trí ô tìm và bộ lọc | `SearchInput` (Q-7) ở hàng nút của đầu trang, trước các nút bật, tắt và "+", như trang Policies và Content. Luôn có mặt, kể cả khi chưa có flow | Ẩn khi chưa có flow; hoặc đặt trong một hàng ngay trên bảng |
| 2. "No Results" | `BoInfo` icon `search`, `no_results`, `no_results_copy`, nút `clear_filters`: y hệt trang Content | Nút phụ (secondary) như trang Insights |
| 3. Mục "Duplicate Flow" | Icon `content_copy`, sau "Edit Flow", trước "Delete Flow" (thứ tự của Directus 12) | Ngay sau mục bật, tắt |
| 4. Hộp thoại nhân bản | Tiêu đề `duplicate_flow`, dòng mô tả `duplicate_flow_note`, ô "Name", nút `cancel` rồi `duplicate`; như nhân bản policy, thêm dòng mô tả | Không có dòng mô tả |
| 5. Ô tên trong drawer | Giữ nửa hàng cạnh ô Status; nút `translate` ở cuối ô, như ô nhãn dịch được ở nơi khác | Ô tên chiếm cả hàng, Status xuống hàng dưới |
| 6. Làm nổi chữ khớp | Không: tìm bỏ dấu và nhiều từ nên phần khớp không trùng một đoạn chữ gốc | Làm nổi như trang Policies, chỉ khi từ khóa khớp nguyên văn |
| 7. 360 px và cảm ứng | Theo Q-7 và D-243: đầu trang hai dòng, ô tìm luôn mở, các nút sau ô vẫn trên màn hình; hộp thoại và bộ lọc theo recipe sẵn có | |

**Recipe thêm vào `design-system/docs/component-specs.md`**, ngay sau Q-33: hai gạch đầu dòng
về menu và hộp thoại cùng gạch về drawer ở lượt 1, hai gạch đầu ở lượt 2:

> ### Flow list tools (Q-66; spec 045, D-251; Directus 12 PR 28206, 27472)
>
> - Header: `SearchInput` (Q-7) with the filter button before the batch and "+" buttons, placeholder `search_flow`. The filter
>   runs on the page: `fieldFilter` keeps the plain fields of `directus_flows`, `fieldChoices` gives Status, Trigger and
>   accountability a select.
> - No match: the Content blank state (`search`, `no_results`, `no_results_copy`, Button `clear_filters`), apart from
>   `no_flows`. An sr-only `role="status"` reads `flows_shown`.
> - Row menu: `duplicate_flow` (`content_copy`) between `edit_flow` and `delete_flow`, disabled without create permission.
> - Duplicate dialog: BoDialog `duplicate_flow` with the description `duplicate_flow_note`, one Input (`flow_name`, prefilled
>   `<name> (copy)`), Cancel first, `duplicate` disabled when empty.
> - Flow drawer: Name is the translated string input (half, next to Status).
