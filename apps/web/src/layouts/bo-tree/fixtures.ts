// Test data of the Tree layout: bo_tree of the fixture set with a manual sort field and more rows.
// root 1 → 2 → 3; 1 → 4; root 5 (no children); root 6 → 150 children (101 to 250).
import type { Row, Snapshot } from '../../test-utils/fixtures.ts';
import { loadSnapshot } from '../../test-utils/fixtures.ts';

const row = (id: number, name: string, parent: number | null, sort: number): Row => ({
	id,
	name,
	parent,
	sort,
	children: [],
});

export function treeSnapshot({
	sortField = 'sort' as string | null,
	rows,
}: { sortField?: string | null; rows?: Row[] } = {}) {
	const snapshot = structuredClone(loadSnapshot()) as Snapshot;
	const collection = snapshot.collections.find(({ collection }) => collection === 'bo_tree')!;
	collection['meta'].sort_field = sortField;

	snapshot.items['bo_tree'] = rows ?? [
		row(1, 'Root', null, 1),
		row(2, 'Child A', 1, 1),
		row(3, 'Grandchild', 2, 1),
		row(4, 'Child B', 1, 2),
		row(5, 'Leaf', null, 2),
		row(6, 'Many', null, 3),
		...Array.from({ length: 150 }, (_, index) => row(101 + index, `Item ${index + 1}`, 6, index + 1)),
	];

	return snapshot;
}
