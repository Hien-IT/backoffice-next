Ngoài marketplace, admin cài được extension từ một gói `.tgz` trên máy (gói tạo bằng `npm pack`), ví dụ extension do
đội của bạn viết.

## Ai dùng được

Chỉ admin.

## Các bước

1. Đóng gói extension như ở [Đóng gói extension](#dong-goi-extension).
2. Mở **Cài đặt** → **Phần mở rộng**.
3. Bấm **Tải extension lên** ở góc trên.
4. Kéo file `.tgz` vào hộp, hoặc bấm **Chọn file .tgz**.
5. Bấm **Tải lên**. Extension hiện trong danh sách với nhãn **Đã tải lên**.

![Hộp thoại Tải extension lên: vùng thả file với nút Chọn file .tgz, nút Huỷ và Tải lên](./images/extension-upload-1.png)

## Đóng gói extension

Gói tải lên là file `.tgz` (hoặc `.tar.gz`) do `npm pack` tạo: một file tar nén gzip, mọi file nằm trong thư mục
`package/` của file nén (`npm pack` tự tạo thư mục này). File zip, hoặc file
tar không có thư mục `package/`, bị từ chối.

### Cấu trúc thư mục mã nguồn

Ví dụ thư mục mã nguồn của một extension loại endpoint tên `my-endpoint` (tên thư mục tùy ý). Khi đóng gói,
`npm pack` đưa các file vào `package/`, xem [Kiểm tra gói trước khi tải lên](#kiem-tra-goi-truoc-khi-tai-len).

```text
my-endpoint/
├── package.json     bắt buộc: tên, phiên bản, khối "directus:extension"
├── src/
│   └── index.js     mã nguồn
├── dist/
│   └── index.js     file đã build, máy chủ chạy file này
└── node_modules/    không vào gói
```

### package.json

```json
{
	"name": "my-endpoint",
	"version": "1.0.0",
	"type": "module",
	"files": ["dist"],
	"scripts": {
		"build": "directus-extension build"
	},
	"devDependencies": {
		"@directus/extensions-sdk": "^17.1.4"
	},
	"directus:extension": {
		"type": "endpoint",
		"path": "dist/index.js",
		"source": "src/index.js",
		"host": "^11.0.0",
		"sandbox": {
			"enabled": true,
			"requestedScopes": {
				"log": {}
			}
		}
	}
}
```

| Khóa | Nghĩa |
| --- | --- |
| `name` | Tên extension. Không trùng với extension nào đã có, kể cả extension cài từ marketplace hay có sẵn trong thư mục extension. |
| `version` | Phiên bản, hiện trong danh sách extension. |
| `files` | Các đường dẫn `npm pack` đưa vào gói. `package.json` luôn có trong gói. |
| `directus:extension.type` | `interface`, `display`, `layout`, `module`, `panel`, `theme`, `hook`, `endpoint`, `operation` hoặc `bundle`. |
| `directus:extension.path` | File đã build. Với `operation` và `bundle` là hai file: `{ "app": "dist/app.js", "api": "dist/api.js" }`. |
| `directus:extension.source` | File nguồn mà lệnh build đọc. |
| `directus:extension.host` | Bắt buộc. Dải phiên bản mà extension hỗ trợ, ví dụ `^11.0.0`. |
| `directus:extension.sandbox` | Cho `hook`, `endpoint`, `operation`: `enabled: true` và `requestedScopes` (`request`, `log`, `sleep`). |

Khi `MARKETPLACE_TRUST` là `sandbox` (mặc định):

- `hook`, `endpoint`, `operation` phải có `sandbox.enabled: true`.
- `interface`, `display`, `layout`, `module`, `panel`, `theme` chỉ chạy ở app nên không cần khối `sandbox`.
- `bundle` không có khóa `sandbox`: bundle chỉ được nhận khi mọi mục trong `entries` là loại chạy ở app.

### Build và nén

Chạy lần lượt trong thư mục của extension:

```bash
npm install
```

```bash
npm run build
```

```bash
npm pack
```

`npm pack` tạo file `my-endpoint-1.0.0.tgz` (`<name>-<version>.tgz`) ngay trong thư mục đó.

### Kiểm tra gói trước khi tải lên

```bash
tar -tzf my-endpoint-1.0.0.tgz
```

Kết quả đúng:

```text
package/dist/index.js
package/package.json
```

- Có `package/package.json`.
- Có file ở `path` (ở đây là `package/dist/index.js`).
- Không có `node_modules` và không có file `.tgz` cũ.

### Lưu ý khi đóng gói

- Máy chủ không chạy `npm install`. File trong `dist` phải chứa sẵn mọi thư viện mà extension dùng; lệnh build của
  `@directus/extensions-sdk` gộp chúng vào file build.
- Luôn khai `"files": ["dist"]`. Không có `files` mà `dist` nằm trong `.gitignore` thì `npm pack` bỏ `dist` ra khỏi
  gói; extension vẫn cài được nhưng không có file để chạy.
- Không có `files` thì `npm pack` lấy mọi file của thư mục, gồm cả file `.tgz` của lần đóng gói trước. Xóa file
  `.tgz` cũ trước khi chạy lại.
- Symlink và hard link trong gói bị bỏ khi máy chủ giải nén.
- Gói không vượt `FILES_MAX_UPLOAD_SIZE`.

Nếu không dùng `npm pack`, tự tạo đúng cấu trúc đó bằng `tar` (trên macOS, `COPYFILE_DISABLE=1` để gói không có file
`._*`):

```bash
mkdir package && cp -R package.json dist package/
```

```bash
COPYFILE_DISABLE=1 tar -czf my-endpoint-1.0.0.tgz package
```

### Ví dụ bundle

Một bundle gom nhiều extension vào một gói. Lệnh build tạo hai file, một cho app và một cho máy chủ:

```text
my-bundle/
├── package.json
├── src/
│   ├── my-interface/
│   │   ├── index.js
│   │   └── interface.vue
│   └── my-display/
│       ├── index.js
│       └── display.vue
└── dist/
    ├── app.js
    └── api.js
```

```json
{
	"name": "my-bundle",
	"version": "1.0.0",
	"type": "module",
	"files": ["dist"],
	"directus:extension": {
		"type": "bundle",
		"path": {
			"app": "dist/app.js",
			"api": "dist/api.js"
		},
		"entries": [
			{ "type": "interface", "name": "my-interface", "source": "src/my-interface/index.js" },
			{ "type": "display", "name": "my-display", "source": "src/my-display/index.js" }
		],
		"host": "^11.0.0"
	}
}
```

### Lỗi thường gặp

Hộp thoại tải lên hiện lý do máy chủ trả về.

| Lý do | Cách sửa |
| --- | --- |
| `The file is not a gzipped tar archive` | File không phải tar nén gzip (ví dụ file zip). Đóng gói lại bằng `npm pack`. |
| `package/package.json is missing (npm pack layout expected)` | Gói thiếu thư mục `package/` ở gốc. Dùng `npm pack`, không nén thẳng thư mục của extension. |
| `Invalid extension manifest: ...` | `package.json` thiếu hoặc sai một khóa; phần sau dấu hai chấm nêu khóa nào. |
| `MARKETPLACE_TRUST=sandbox requires a sandboxed extension` | Thêm `sandbox.enabled: true`, hoặc với bundle thì bỏ các mục chạy ở máy chủ. |
| `An extension named "..." is already installed (...)` | Tên đã có. Gỡ extension cũ, hoặc đổi `name`. |

## Máy chủ kiểm tra gì

- Gói đúng dạng và có tên chưa trùng với extension nào đã có.
- Khi `MARKETPLACE_TRUST` là `sandbox` (mặc định), chỉ nhận extension chạy trong sandbox hoặc chỉ chạy ở app.
- Số extension không vượt `EXTENSIONS_LIMIT`; gói không vượt `FILES_MAX_UPLOAD_SIZE`.

Xem [cấu hình extension](/docs/configuration/flows-extensions#extension) và
[marketplace](/docs/configuration/flows-extensions#marketplace).

## Gỡ và cài lại

Gỡ bằng menu của dòng extension. Muốn cài phiên bản mới, gỡ bản cũ rồi tải gói mới lên.

> [!WARNING]
> Extension chạy ở máy chủ. Chỉ tải lên gói bạn tin cậy.

## Liên quan

- API: [cài extension từ gói tải lên](/docs/api/backoffice#cai-extension-tu-goi-tai-len).
