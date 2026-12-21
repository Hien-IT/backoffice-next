Besides the marketplace, an admin can install an extension from a `.tgz` package on their computer (a package made with
`npm pack`), for example an extension written by your team.

## Who can use it

Admins only.

## Steps

1. Package the extension as in [Packaging an extension](#packaging-an-extension).
2. Open **Settings** → **Extensions**.
3. Click **Upload extension** in the top corner.
4. Drag the `.tgz` file into the box, or click **Choose a .tgz file**.
5. Click **Upload**. The extension shows in the list with the **Uploaded** label.

![Upload extension dialog: drop area with the Choose a .tgz file button, and the Cancel and Upload buttons](./images/extension-upload-1.png)

## Packaging an extension

The uploaded package is a `.tgz` (or `.tar.gz`) file made by `npm pack`: a gzipped tar file with every file inside a
`package/` folder of the archive (`npm pack` creates this folder). A zip file, or a tar
file without a `package/` folder, is refused.

### Source folder structure

An example source folder of an endpoint extension named `my-endpoint` (any folder name works). When packing,
`npm pack` puts the files into `package/`, see [Check the package before uploading](#check-the-package-before-uploading).

```text
my-endpoint/
├── package.json     required: name, version, the "directus:extension" block
├── src/
│   └── index.js     source code
├── dist/
│   └── index.js     built file, the server runs this one
└── node_modules/    not part of the package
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

| Key | Meaning |
| --- | --- |
| `name` | Extension name. Must not be used by another extension, including one installed from the marketplace or present in the extensions folder. |
| `version` | Version, shown in the extension list. |
| `files` | The paths `npm pack` puts in the package. `package.json` is always included. |
| `directus:extension.type` | `interface`, `display`, `layout`, `module`, `panel`, `theme`, `hook`, `endpoint`, `operation` or `bundle`. |
| `directus:extension.path` | The built file. For `operation` and `bundle` two files: `{ "app": "dist/app.js", "api": "dist/api.js" }`. |
| `directus:extension.source` | The source file the build command reads. |
| `directus:extension.host` | Required. The version range the extension supports, for example `^11.0.0`. |
| `directus:extension.sandbox` | For `hook`, `endpoint`, `operation`: `enabled: true` and `requestedScopes` (`request`, `log`, `sleep`). |

When `MARKETPLACE_TRUST` is `sandbox` (the default):

- `hook`, `endpoint`, `operation` need `sandbox.enabled: true`.
- `interface`, `display`, `layout`, `module`, `panel`, `theme` run only in the app and need no `sandbox` block.
- `bundle` has no `sandbox` key: a bundle is accepted only when every item of `entries` is a type that runs in the app.

### Build and compress

Run these in the extension's folder, one after the other:

```bash
npm install
```

```bash
npm run build
```

```bash
npm pack
```

`npm pack` writes `my-endpoint-1.0.0.tgz` (`<name>-<version>.tgz`) in that folder.

### Check the package before uploading

```bash
tar -tzf my-endpoint-1.0.0.tgz
```

Expected output:

```text
package/dist/index.js
package/package.json
```

- `package/package.json` is there.
- The file named in `path` is there (here `package/dist/index.js`).
- No `node_modules` and no older `.tgz` file.

### Packaging notes

- The server does not run `npm install`. The files in `dist` must already hold every library the extension uses; the
  build command of `@directus/extensions-sdk` bundles them into the built file.
- Always declare `"files": ["dist"]`. Without `files`, when `dist` is in `.gitignore`, `npm pack` leaves `dist` out of
  the package; the extension still installs but has no file to run.
- Without `files`, `npm pack` takes every file of the folder, including the `.tgz` of the previous run. Delete the old
  `.tgz` before packing again.
- Symbolic and hard links in the package are dropped when the server extracts it.
- The package does not exceed `FILES_MAX_UPLOAD_SIZE`.

Without `npm pack`, build the same layout with `tar` (on macOS, `COPYFILE_DISABLE=1` keeps `._*` files out of the
package):

```bash
mkdir package && cp -R package.json dist package/
```

```bash
COPYFILE_DISABLE=1 tar -czf my-endpoint-1.0.0.tgz package
```

### Bundle example

A bundle puts several extensions in one package. The build command writes two files, one for the app and one for the
server:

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

### Common errors

The upload dialog shows the reason the server returns.

| Reason | Fix |
| --- | --- |
| `The file is not a gzipped tar archive` | The file is not a gzipped tar (a zip file, for example). Package it again with `npm pack`. |
| `package/package.json is missing (npm pack layout expected)` | The package has no `package/` folder at its root. Use `npm pack` instead of compressing the extension folder itself. |
| `Invalid extension manifest: ...` | `package.json` lacks a key or has a wrong one; the part after the colon names it. |
| `MARKETPLACE_TRUST=sandbox requires a sandboxed extension` | Add `sandbox.enabled: true`, or for a bundle remove the items that run on the server. |
| `An extension named "..." is already installed (...)` | The name is taken. Remove the old extension, or change `name`. |

## What the server checks

- The package is well formed and its name is not already used by another extension.
- When `MARKETPLACE_TRUST` is `sandbox` (the default), only extensions that run in the sandbox or only in the app are
  accepted.
- The number of extensions does not exceed `EXTENSIONS_LIMIT`; the package does not exceed `FILES_MAX_UPLOAD_SIZE`.

See [extension configuration](/docs/configuration/flows-extensions#extensions) and
[marketplace](/docs/configuration/flows-extensions#marketplace).

## Removing and reinstalling

Remove an extension with the menu of its row. To install a new version, remove the old one and upload the new package.

> [!WARNING] Extensions run on the server. Only upload packages you trust.

## Related

- API:
  [install an extension from an uploaded package](/docs/api/backoffice#install-an-extension-from-an-uploaded-package).
