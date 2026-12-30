# Contract: Nhân bản flow (FR-001 đến FR-012)

Code: `apps/web/src/modules/settings/routes/flows/use-duplicate.ts`. Lý do và số đo: [research.md](../research.md) R1, R2.

## 1. Request

Theo thứ tự, khi người dùng xác nhận:

| # | Request | Ghi chú |
|---|---------|---------|
| 1 | `GET /flows/<id>?fields=*,operations.*,count(operations)&deep={"operations":{"_limit":-1}}` | Đường mới trong hai danh sách cho phép của test (#267); route có sẵn ở cả hai API. `operations_count` là tổng thật, kể cả khi danh sách bị cắt |
| 2 | `POST /flows?fields=id` | Một transaction |
| 3 | `GET /flows?fields=*,operations.*` | `flowsStore.hydrate()` có sẵn |

Request 1 hoặc 2 lỗi thì không gửi request sau.

## 2. Body của `POST /flows`

```json
{
  "name": "Low stock alert (copy)",
  "status": "inactive",
  "icon": "bolt",
  "color": "#6644FF",
  "description": "$t:low_stock_note",
  "accountability": "all",
  "trigger": "event",
  "options": { "type": "action", "scope": ["items.update"], "collections": ["products"] },
  "operation": "<id mới của thao tác đầu>",
  "operations": {
    "create": [
      { "id": "<B'>", "name": "Log", "key": "log", "type": "log", "position_x": 37, "position_y": 1, "options": {}, "resolve": null, "reject": null },
      { "id": "<A'>", "name": "Check", "key": "check", "type": "condition", "position_x": 19, "position_y": 1, "options": {}, "resolve": "<B'>", "reject": null }
    ],
    "update": [],
    "delete": []
  }
}
```

| Điểm | Quy tắc |
|------|---------|
| `name` | Ô tên, đã cắt khoảng trắng hai đầu |
| `status` | Luôn `inactive` |
| Trường của flow, của thao tác | Đúng các trường trên, giá trị nguyên như câu trả lời của request 1 |
| Không bao giờ gửi | `date_created`, `user_created`, `flow`, id cũ, cột admin thêm |
| `id` của thao tác | UUID v4 mới |
| `resolve`, `reject` | id mới của thao tác đích, hoặc null |
| `operation` | id mới của thao tác đầu; null khi flow gốc không có, hoặc khi nó trỏ tới thao tác đã mất |
| Thứ tự `create` | Thao tác con trước, thao tác cha sau |
| `options` của thao tác "Trigger Flow" | Giữ flow đích cũ |
| Flow không có thao tác | `create` rỗng, `operation` null |

## 3. Lỗi

| Trường hợp | Hành vi |
|------------|---------|
| Request 1 lỗi (flow đã bị xóa: 403) | Hộp lỗi của app với mã lỗi; hộp thoại nhân bản vẫn mở, giữ tên |
| Số thao tác nhận được khác `operations_count` (`QUERY_LIMIT_MAX` cắt cả khi `_limit` là -1), hoặc `resolve` hay `reject` trỏ tới thao tác không có trong câu trả lời | Như trên, mã `UNKNOWN`; không gửi `POST` |
| `POST` bị từ chối | Như trên; DB không còn gì (transaction) |
| Không nhận được câu trả lời của `POST` | Như trên; bản sao có thể đã tạo xong, đầy đủ và đang tắt; danh sách cho thấy nó ở lần nạp sau |
| Bấm hai lần, Enter khi đang chạy | Lần thứ hai không gửi gì |
| Hủy hoặc Esc khi request 1 chưa trả lời | Không gửi `POST`; chỉ có hộp lỗi khi request 1 lỗi |
| Hủy hoặc Esc khi `POST` đã gửi | Bản sao vẫn được tạo (đầy đủ, đang tắt); danh sách nạp lại và có lời báo; hộp thoại mở cho flow khác trong lúc đó không bị đóng |

## 4. Giao diện của composable

```ts
export function duplicateBody(flow: FlowRaw, name: string): Record<string, unknown>; // thuần, dùng cho unit test
export function useDuplicate(options: {
	source: Ref<{ id: string } | null>;
	name: Ref<string>;
	onSuccess: (name: string) => void | Promise<void>;
}): { duplicating: Ref<boolean>; duplicate: () => Promise<void> };
```

Ghi xong thì `duplicate` đặt `source` về null, tức là đóng hộp thoại. `onSuccess` ở trang danh sách: `flowsStore.hydrate()`, `notify` với `duplicate_flow_success` và
`flowName(name)`, để tên `$t:<khóa>` người dùng gõ cũng hiện bản dịch (FR-011).
