import { expect, test } from 'vitest';
import { parseXmp } from './parse-image-metadata.js';

test('parseXmp reads plain and list values', () => {
	const xmp = `<dc:title> <rdf:Alt><rdf:li>A
title</rdf:li></rdf:Alt> </dc:title><DC:SUBJECT><rdf:Bag><rdf:li>one</rdf:li> <rdf:li>two</rdf:li><rdf:li></rdf:Bag></DC:SUBJECT>`;

	expect(parseXmp(Buffer.from(xmp))).toEqual({ title: 'A\ntitle', subject: ['one', 'two'] });
});

// DR 12 PR 28521: every opening tag scanned the rest of the file
test('parseXmp stays fast on opening tags without a closing one', () => {
	const start = performance.now();
	expect(parseXmp(Buffer.from('<dc:title>'.repeat(100_000)))).toEqual({});
	expect(performance.now() - start).toBeLessThan(1000);
});
