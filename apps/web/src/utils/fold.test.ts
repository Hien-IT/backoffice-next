import { expect, test } from 'vitest';
import { fold } from './fold.ts';

test('fold drops case and Vietnamese diacritics', () => {
	expect(fold('Tải extension LÊN, Đóng gói')).toBe('tai extension len, dong goi');
	expect(fold('ĐÀ NẴNG đà nẵng')).toBe('da nang da nang');
});
