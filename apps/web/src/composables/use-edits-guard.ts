// Ported from directus/app/src/composables/use-edits-guard.ts
import { isEqual } from 'lodash-es';
import { type MaybeRef, type Ref, ref, unref } from 'vue';
import { type LocationQuery, useRoute } from 'vue-router';
import { useNavigationGuard } from './use-navigation-guard.ts';

type EditsGuardOptions = {
	ignorePrefix?: MaybeRef<string>;
	compareQuery?: MaybeRef<string[]>;
	/** Backoffice (spec 043, FR-042): also asks for a path below the current one, as an item opened from its list. */
	includeSubpaths?: boolean;
};

export function useEditsGuard(hasEdits: Ref<boolean>, opts?: EditsGuardOptions) {
	const confirmLeave = ref(false);
	const leaveTo = ref<string | null>(null);

	useNavigationGuard(hasEdits, (to) => {
		const { path, query } = useRoute();

		if (
			hasEdits.value &&
			((!(opts?.includeSubpaths ? path === to.path : isSubpath(path, to.path)) && !isIgnoredPath(to.path)) ||
				hasChangedQuery(query, to.query))
		) {
			confirmLeave.value = true;
			leaveTo.value = to.fullPath;
			return false;
		}

		return;
	});

	return { confirmLeave, leaveTo };

	function isSubpath(currentPath: string, newPath: string) {
		return (
			currentPath === newPath ||
			(newPath.startsWith(currentPath) && newPath.substring(currentPath.length).includes('/'))
		);
	}

	function isIgnoredPath(newPath: string) {
		const ignorePrefix = unref(opts?.ignorePrefix);

		if (!ignorePrefix) return false;

		return newPath.startsWith(ignorePrefix);
	}

	function hasChangedQuery(currentQuery: LocationQuery, newQuery: LocationQuery) {
		const compareQuery = unref(opts?.compareQuery);

		if (!compareQuery) return false;

		for (const query of compareQuery) {
			if (!isEqual(currentQuery[query], newQuery[query])) return true;
		}

		return false;
	}
}
