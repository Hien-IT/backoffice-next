# Data Model: Trang trạng thái hệ thống trong Settings (040)

Không có bảng, cột, migration, khóa Redis hay file mới. 040 chỉ đọc dữ liệu có sẵn và trả một đối tượng tính lúc gọi.

## Nguồn đọc (có sẵn)

| Nguồn | Đọc gì | Section |
|-------|--------|---------|
| Tiến trình API | phiên bản Backoffice, phiên bản Node, uptime, hostname | `app`, `instance` |
| Kết nối database | vendor, phiên bản, thời gian trả lời, pool | `database` |
| `backoffice_migrations` (022) và danh sách tĩnh của bản đang chạy | version đã chạy, còn thiếu, không biết | `migrations` |
| `backoffice_indexes` (030) | dòng `creating`, `failed` | `indexes` |
| Cấu hình cache và phép thử ghi của health | bật/tắt, store, TTL, thời gian | `cache` |
| Redis dùng chung | có cấu hình, ping, `used_memory` | `redis` |
| Từng storage location và phép thử ghi của health | tên location, thời gian | `storage` |
| `directus_extensions` và extension đã nạp (020, 031) | số đã cài, đang bật, thiếu file | `extensions` |
| `directus_flows` và bộ quản lý flow của tiến trình | số active theo trigger, số đang nạp | `flows` |

Ghi duy nhất: file thử `directus-health-file` ở từng storage location và khóa cache `directus-health-<id>` (ghi rồi
xóa), đúng như một lần gọi `/server/health` (FR-023).

## Đối tượng trả về

```ts
type Level = 'ok' | 'warn' | 'error';

/** Có ở mọi section; `error` chỉ có khi section không đọc được hoặc quá giờ (R3, R12). */
interface SectionBase {
	status: Level;
	error?: string; // 'TIMEOUT', 'ERROR' hoặc mã lỗi khớp ^[A-Za-z0-9_]{1,40}$
}

interface Probe {
	status: Level;
	ms: number | null; // thời gian của phép thử, null khi lỗi trước khi đo được
	error?: string;
}

interface SystemStatus {
	status: Level; // mức nặng nhất của chín section
	instance: string; // hostname của tiến trình đã trả lời
	sections: {
		app: SectionBase & { version: string; node: string; uptime: number };
		database: SectionBase & {
			vendor: string;
			version: string | null;
			response: Probe;
			connections: { used: number; free: number };
		};
		migrations: SectionBase & { applied: number; total: number; missing: string[]; unknown: string[] };
		indexes: SectionBase & {
			creating: number;
			failed: number;
			items: { collection: string; name: string }[]; // tối đa 20 dòng lỗi, không có thông báo lỗi (FR-010)
		};
		cache: SectionBase & { enabled: boolean; store?: string; ttl?: string; write?: Probe };
		redis: SectionBase & { configured: boolean; ping?: Probe; memory_bytes?: number | null };
		storage: SectionBase & { locations: ({ name: string } & Probe)[] };
		extensions: SectionBase & { installed: number; enabled: number; missing: string[]; missing_total: number };
		flows: SectionBase & { active: number; loaded: number; by_trigger: Record<string, number> };
	};
}
```

Section lỗi hoặc quá giờ chỉ có `{ status: 'error', error }`; các trường riêng vắng mặt. Web coi mọi trường riêng là có
thể vắng.

## Luật mức độ (FR-015 đến FR-017)

| Section | error | warn | ok |
|---------|-------|------|----|
| `app` | section không đọc được | — | còn lại |
| `database` | không kết nối được (`response.status` error) | trả lời chậm hơn `DB_HEALTHCHECK_THRESHOLD` (mặc định 150 ms) | còn lại |
| `migrations` | `missing` có phần tử | `unknown` có phần tử | còn lại |
| `indexes` | section không đọc được | `failed > 0` | còn lại, kể cả `creating > 0` |
| `cache` | phép thử ghi lỗi | chậm hơn `CACHE_HEALTHCHECK_THRESHOLD` (mặc định 150 ms) | còn lại, kể cả `enabled: false` |
| `redis` | có cấu hình mà ping lỗi | — | còn lại, kể cả `configured: false` |
| `storage` | ít nhất một location thử lỗi | ít nhất một location chậm hơn ngưỡng của nó (mặc định 750 ms) | còn lại |
| `extensions` | section không đọc được | `missing_total > 0` | còn lại |
| `flows` | section không đọc được | `loaded !== active` | còn lại, kể cả `active: 0` |

Mọi section: quá `SECTION_TIMEOUT_MS` (5000) → `error: 'TIMEOUT'`. Khi vừa có điều kiện error vừa có điều kiện warn,
mức là error.

## Không có trong câu trả lời (FR-006a, FR-018)

- Thông báo lỗi đã lưu của index (`backoffice_indexes.error`, FR-010).
- Tên, phiên bản hay migration của Directus; khóa nào chứa chuỗi `directus` (không phân biệt hoa thường). Giá trị do
  người dùng đặt tên (tên extension, collection, index, location) được miễn.
- Giá trị của biến môi trường bí mật, host, cổng, user, tên database, chuỗi kết nối, tên bucket, endpoint, đường dẫn
  tuyệt đối, `message` và `stack` của lỗi.
- `serviceId` (`PUBLIC_URL`), `releaseId`, kết quả của hai rate limiter và của email (spec điểm 10).

## Bổ sung D-224.2: gom mọi instance (research R16–R18)

Không bảng, cột hay migration. Dữ liệu mới chỉ ở Redis (danh sách instance) và trên bus (tin của một lần đọc).

```ts
/** Một mục của danh sách instance: khóa `backoffice:status:<bus>:instance:<id>`, `PX 30000`, ghi lại mỗi 10 giây. */
interface InstanceEntry {
	name: string; // os.hostname(), như `instance` của lượt 1
	version: string; // BACKOFFICE_VERSION
}

/** Kênh `backoffice-status:ask`. */
interface StatusAsk {
	id: string; // nanoid, ^[A-Za-z0-9_-]{1,32}$
	origin: string; // processId() của instance điều phối
}

/** Kênh `backoffice-status:answer`. */
interface StatusAnswer {
	id: string; // id của câu hỏi
	from: string; // processId() của instance trả lời
	name: string;
	version: string;
	data: { status: Level; instance: string; sections: Sections }; // giá trị của readStatus, đã lọc
}

type InstanceStatus =
	| {
			id: string;
			name: string;
			version: string;
			coordinator: boolean;
			answered: true;
			status: Level; // mức nặng nhất của chín section của instance đó
			sections: Sections;
	  }
	| {
			id: string;
			name: string;
			version: string;
			coordinator: false;
			answered: false;
			status: 'error';
			last_seen_ms: number; // 30000 − PTTL của mục
	  };

/** SystemStatus sau bổ sung: ba khóa của lượt 1 giữ nguyên, `status` là của cả cụm. */
interface SystemStatus {
	status: Level; // mức nặng nhất trên instances[], `error` khi peers_unreachable
	instance: string; // tên instance điều phối
	sections: Sections; // chín section của instance điều phối
	instances: InstanceStatus[]; // theo name rồi id; đúng một phần tử coordinator
	peers_unreachable: boolean;
}
```

Luật: một phần tử `answered: false` là `error` (FR-038). Danh sách là hợp của mục còn hạn và instance đã trả lời
(FR-037). Không có Redis: `instances` một phần tử, `peers_unreachable: false`.
