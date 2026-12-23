import type { Item, PrimaryKey } from '@directus/types';
import type { InjectionKey } from 'vue';
import type { ShowSelect } from '../types.ts';

export type LayoutOptions = {
	parentField?: string;
	template?: string;
	subtitle?: string;
	sortField?: string;
	sortDirection?: 'asc' | 'desc';
};

/** Only for the flat list shown while a search or filter is active. */
export type LayoutQuery = {
	page?: number;
	limit?: number;
};

/** Loaded items of one parent, in tree order. */
export type TreeLevel = { items: Item[]; loading: boolean };

/** Key of a level: the parent's primary key as text, or the root. */
export type LevelKey = string;

export type MoveInto = 'moved' | 'unchanged' | 'refused';

export type { Item, PrimaryKey };

/** What Tree.vue gives the rows and levels of its tree. */
export interface TreeContext {
	collection: () => string;
	template: () => string;
	subtitle: () => string | undefined;
	showSelect: () => ShowSelect;
	readonly: () => boolean;
	isSelected: (id: PrimaryKey) => boolean;
	select: (id: PrimaryKey, selected: boolean) => void;
	onClick: (item: Item, event: MouseEvent) => void;
	pkOf: (item: Item) => PrimaryKey;
	labelOf: (item: Item) => string;
	levelItems: (parent: PrimaryKey | null) => Item[];
	isLoading: (parent: PrimaryKey | null) => boolean;
	remaining: (parent: PrimaryKey | null) => number;
	isOpen: (id: PrimaryKey) => boolean;
	hasChildren: (id: PrimaryKey) => boolean;
	canMove: () => boolean;
	canReorder: (parent: PrimaryKey | null) => boolean;
	saving: () => boolean;
	dragging: () => boolean;
	setDragging: (active: boolean) => void;
	toggle: (item: Item) => void;
	loadMore: (parent: PrimaryKey | null) => void;
	reorder: (parent: PrimaryKey | null, items: Item[]) => void;
	moveTo: (item: Item, parent: PrimaryKey | null, index?: number) => void;
	indent: (parent: PrimaryKey | null, index: number) => void;
	outdent: (parent: PrimaryKey | null, index: number) => void;
	openMoveInto: (item: Item) => void;
}

export const TREE: InjectionKey<TreeContext> = Symbol('bo-tree');
