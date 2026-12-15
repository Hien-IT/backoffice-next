// Spec 041 (D-234, FR-009..FR-012, contracts/web.md "Bảng cặp kiểu"): the types an existing field may change to, per
// database vendor. The same table as tests/fixtures/field-type-change/pairs.json, which the parity test measures on
// both apps; pairs.test.ts keeps the two equal (FR-012).
import type { Type } from '@directus/types';

export type TypeChangeVendor = 'postgres' | 'mysql' | 'sqlite';

export type TypeChangeLoss =
	| 'round'
	| 'round_scale'
	| 'precision'
	| 'truncate'
	| 'time_part'
	| 'time_part_timezone'
	| 'date_part'
	| 'date_part_timezone'
	| 'timezone';

/** 1 safe; 2 the database refuses a value that does not convert; 3 the database changes data without an error. */
export interface TypeChangeTarget {
	to: Type;
	group: 1 | 2 | 3;
	loss?: TypeChangeLoss;
}

type PairTable = Partial<Record<Type, TypeChangeTarget[]>>;

// MySQL 8, MySQL 5.7 and MariaDB were measured with the same results as Postgres (research D3).
const SQL: PairTable = {
	string: [
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 2 },
		{ to: 'bigInteger', group: 2 },
		{ to: 'boolean', group: 2 },
		{ to: 'json', group: 2 },
		{ to: 'float', group: 3, loss: 'precision' },
		{ to: 'decimal', group: 3, loss: 'round_scale' },
		{ to: 'date', group: 3, loss: 'time_part' },
		{ to: 'time', group: 3, loss: 'date_part' },
		{ to: 'dateTime', group: 3, loss: 'timezone' },
		{ to: 'timestamp', group: 3, loss: 'timezone' },
	],
	text: [
		{ to: 'integer', group: 2 },
		{ to: 'bigInteger', group: 2 },
		{ to: 'boolean', group: 2 },
		{ to: 'json', group: 2 },
		{ to: 'float', group: 3, loss: 'precision' },
		{ to: 'decimal', group: 3, loss: 'round_scale' },
		{ to: 'date', group: 3, loss: 'time_part' },
		{ to: 'time', group: 3, loss: 'date_part' },
		{ to: 'dateTime', group: 3, loss: 'timezone' },
		{ to: 'timestamp', group: 3, loss: 'timezone' },
		{ to: 'string', group: 3, loss: 'truncate' },
	],
	integer: [
		{ to: 'bigInteger', group: 1 },
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'decimal', group: 2 },
		{ to: 'float', group: 3, loss: 'precision' },
	],
	bigInteger: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 2 },
		{ to: 'decimal', group: 2 },
		{ to: 'float', group: 3, loss: 'precision' },
	],
	float: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 3, loss: 'round' },
		{ to: 'bigInteger', group: 3, loss: 'round' },
		{ to: 'decimal', group: 3, loss: 'round_scale' },
	],
	decimal: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 3, loss: 'round' },
		{ to: 'bigInteger', group: 3, loss: 'round' },
		{ to: 'float', group: 3, loss: 'precision' },
	],
	boolean: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 1 },
	],
	date: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'dateTime', group: 1 },
		{ to: 'timestamp', group: 3, loss: 'timezone' },
	],
	time: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	dateTime: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'date', group: 3, loss: 'time_part' },
		{ to: 'time', group: 3, loss: 'date_part' },
		{ to: 'timestamp', group: 3, loss: 'timezone' },
	],
	timestamp: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'date', group: 3, loss: 'time_part_timezone' },
		{ to: 'time', group: 3, loss: 'date_part_timezone' },
		{ to: 'dateTime', group: 3, loss: 'timezone' },
	],
	uuid: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	json: [
		{ to: 'text', group: 1 },
		{ to: 'string', group: 3, loss: 'truncate' },
	],
};

// SQLite rebuilds the table and keeps every value as it is: only the pairs measured as right (FR-011), all group 1.
const SQLITE: PairTable = {
	string: [{ to: 'text', group: 1 }],
	integer: [
		{ to: 'bigInteger', group: 1 },
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	bigInteger: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	float: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	decimal: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	boolean: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
		{ to: 'integer', group: 1 },
	],
	date: [
		{ to: 'dateTime', group: 1 },
		{ to: 'timestamp', group: 1 },
	],
	uuid: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
	json: [
		{ to: 'string', group: 1 },
		{ to: 'text', group: 1 },
	],
};

export const TYPE_CHANGE_PAIRS: Record<TypeChangeVendor, PairTable> = { postgres: SQL, mysql: SQL, sqlite: SQLITE };

export function isTypeChangeVendor(vendor: string | null): vendor is TypeChangeVendor {
	return vendor === 'postgres' || vendor === 'mysql' || vendor === 'sqlite';
}

/** The target types of `from` on `vendor`; empty for an unknown vendor or a type without targets. */
export function targetsFor(vendor: string | null, from: Type): TypeChangeTarget[] {
	return isTypeChangeVendor(vendor) ? (TYPE_CHANGE_PAIRS[vendor][from] ?? []) : [];
}
