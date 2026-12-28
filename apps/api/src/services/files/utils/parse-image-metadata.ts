// Ported from DR: api/src/services/files/utils/parse-image-metadata.ts
const IPTC_ENTRY_TYPES = new Map([
	[0x78, 'caption'],
	[0x6e, 'credit'],
	[0x19, 'keywords'],
	[0x37, 'dateCreated'],
	[0x50, 'byline'],
	[0x55, 'bylineTitle'],
	[0x7a, 'captionWriter'],
	[0x69, 'headline'],
	[0x74, 'copyright'],
	[0x0f, 'category'],
]);

const IPTC_ENTRY_MARKER = Buffer.from([0x1c, 0x02]);

export function parseIptc(buffer: Buffer): Record<string, unknown> {
	if (!Buffer.isBuffer(buffer)) return {};

	const iptc: Record<string, any> = {};
	let lastIptcEntryPos = buffer.indexOf(IPTC_ENTRY_MARKER);

	while (lastIptcEntryPos !== -1) {
		lastIptcEntryPos = buffer.indexOf(IPTC_ENTRY_MARKER, lastIptcEntryPos + IPTC_ENTRY_MARKER.byteLength);

		const iptcBlockTypePos = lastIptcEntryPos + IPTC_ENTRY_MARKER.byteLength;
		const iptcBlockSizePos = iptcBlockTypePos + 1;
		const iptcBlockDataPos = iptcBlockSizePos + 2;

		const iptcBlockType = buffer.readUInt8(iptcBlockTypePos);
		const iptcBlockSize = buffer.readUInt16BE(iptcBlockSizePos);

		if (!IPTC_ENTRY_TYPES.has(iptcBlockType)) {
			continue;
		}

		const iptcBlockTypeId = IPTC_ENTRY_TYPES.get(iptcBlockType);
		const iptcData = buffer.subarray(iptcBlockDataPos, iptcBlockDataPos + iptcBlockSize).toString();

		if (iptcBlockTypeId) {
			if (iptc[iptcBlockTypeId] == null) {
				iptc[iptcBlockTypeId] = iptcData;
			} else if (Array.isArray(iptc[iptcBlockTypeId])) {
				iptc[iptcBlockTypeId].push(iptcData);
			} else {
				iptc[iptcBlockTypeId] = [iptc[iptcBlockTypeId], iptcData];
			}
		}
	}

	return iptc;
}

/**
 * The text between each `<name>` and the `</name>` after it. Backoffice: DR's `<name>(.*?)</name>` scans to the end for
 * every opening tag without a closing one, quadratic in a file the uploader chose (DR 12 PR 28521).
 */
function* readTags(text: string, name: string): Generator<string> {
	const open = new RegExp(`<${name}>`, 'gi');
	const close = new RegExp(`</${name}>`, 'gi');

	while (open.exec(text)) {
		close.lastIndex = open.lastIndex;
		const end = close.exec(text);
		if (!end) return;

		yield text.slice(open.lastIndex, end.index);
		open.lastIndex = close.lastIndex;
	}
}

export function parseXmp(buffer: Buffer): Record<string, unknown> {
	const xmp: Record<string, unknown> = {};

	['title', 'description', 'rights', 'creator', 'subject'].forEach((x) => {
		const [tag] = readTags(buffer.toString(), `dc:${x}`);
		if (tag === undefined) return;

		const value = tag.trim();

		if (value?.toLowerCase().indexOf('<rdf:bag>') === 0) {
			xmp[x] = [...readTags(value, 'rdf:li')];
		} else {
			xmp[x] = value?.replace(/<[^>]*>?/gm, '').trim();
		}
	});

	return xmp;
}
