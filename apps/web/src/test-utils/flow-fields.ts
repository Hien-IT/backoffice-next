// The fields of `directus_flows` as `GET /fields` answers them (recorded 2026-12-30 on Postgres, the parts the filter
// reads), and its relations. The fixture snapshot holds the fields of the collections its forms show only.
import type { FieldRaw, Relation } from '@directus/types';

const field = (name: string, type: string, special: string[] | null = null, foreignKeyTable: string | null = null) =>
	({
		collection: 'directus_flows',
		field: name,
		type,
		schema:
			type === 'alias' ? null : { name, table: 'directus_flows', data_type: type, foreign_key_table: foreignKeyTable },
		meta: {
			system: true,
			collection: 'directus_flows',
			field: name,
			special,
			options: null,
			hidden: false,
			group: null,
		},
	}) as unknown as FieldRaw;

export const FLOW_FIELDS: FieldRaw[] = [
	field('id', 'uuid', ['uuid']),
	field('name', 'string'),
	field('icon', 'string'),
	field('color', 'string'),
	field('description', 'text'),
	field('status', 'string'),
	field('trigger', 'string'),
	field('accountability', 'string'),
	field('options', 'json', ['cast-json']),
	field('operation', 'uuid'),
	field('operations', 'alias', ['o2m']),
	field('date_created', 'timestamp', ['date-created']),
	field('user_created', 'uuid', ['user-created'], 'directus_users'),
];

const relation = (collection: string, name: string, related: string, oneField: string | null = null) =>
	({
		collection,
		field: name,
		related_collection: related,
		schema: null,
		meta: {
			many_collection: collection,
			many_field: name,
			one_collection: related,
			one_field: oneField,
			junction_field: null,
		},
	}) as unknown as Relation;

export const FLOW_RELATIONS: Relation[] = [
	relation('directus_flows', 'user_created', 'directus_users'),
	relation('directus_flows', 'operation', 'directus_operations'),
	relation('directus_operations', 'flow', 'directus_flows', 'operations'),
];
