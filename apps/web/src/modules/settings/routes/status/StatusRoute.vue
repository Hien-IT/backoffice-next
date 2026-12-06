<script setup lang="ts">
// Backoffice (spec 040, D-224.1, contracts/web.md, recipe Q-58): Settings > System Status, the read-only status of the
// instance that answered GET /backoffice/status. One request on open and one per Refresh, never by itself (each call
// runs the write tests of storage and cache). Hidden when the API is DR (the probe of useEnvironmentSync answers 404
// there): the page shows the Settings not-found page.
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiFetch } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoIcon from '../../../../components/BoIcon.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import { useEnvironmentSync } from '../../../../composables/use-environment-sync.ts';
import { translateAPIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { formatFilesize } from '../../../../utils/format-filesize.ts';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';

type Level = 'ok' | 'warn' | 'error';
interface Probe {
	status: Level;
	ms: number | null;
	error?: string;
}
// A failed section is only { status, error }; every other field may be missing.
type Section = { status: Level; error?: string } & Record<string, any>;
interface Status {
	status: Level;
	instance: string;
	sections: Record<string, Section | undefined>;
}
interface View {
	lines: string[];
	rows: { label: string; value: string }[];
	lists: { label?: string; items: string[]; more: number }[];
	notes: string[];
}

// FR-002 order.
const SECTIONS = ['app', 'database', 'migrations', 'indexes', 'cache', 'redis', 'storage', 'extensions', 'flows'];
const TRIGGERS = ['event', 'webhook', 'operation', 'schedule', 'manual'];

// Badge recipe, Light, with an icon: the level is never told by color alone.
const BADGE = 'inline-flex shrink-0 items-center justify-center gap-1 rounded-full px-2.5 py-0.5 font-medium';
const LEVELS: Record<Level, { class: string; icon: string; label: string }> = {
	ok: {
		class: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
		icon: 'check_circle',
		label: 'status_ok',
	},
	warn: {
		class: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
		icon: 'warning',
		label: 'status_warn',
	},
	error: {
		class: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
		icon: 'error',
		label: 'status_error',
	},
};

const { t, locale } = useI18n();
const id = useId();
const { available, ready } = useEnvironmentSync();
const probed = ref(false);

const loading = ref(true);
const data = ref<Status | null>(null);
const error = ref<unknown>(null);
const readAt = ref<Date | null>(null);
const refreshButton = useTemplateRef<{ $el: HTMLElement }>('refresh');

async function load(focus = false) {
	loading.value = true;
	data.value = null;
	error.value = null;

	try {
		const res = await apiFetch('/backoffice/status');
		const body = (await res.json().catch(() => ({}))) as { data?: Status; errors?: unknown[] };
		if (!res.ok || !body.data) throw { errors: body.errors ?? [] };
		data.value = body.data;
		readAt.value = new Date();
	} catch (e) {
		error.value = e;
	} finally {
		loading.value = false;
	}

	// The button was disabled while loading, which drops its focus.
	if (focus) {
		await nextTick();
		refreshButton.value?.$el.focus();
	}
}

ready.then(() => {
	probed.value = true;
	if (available.value) void load();
});

const num = (value: number) => new Intl.NumberFormat(locale.value).format(value);
const unit = (value: number, name: string, unitDisplay: 'short' | 'long' = 'short') =>
	new Intl.NumberFormat(locale.value, { style: 'unit', unit: name, unitDisplay, maximumFractionDigits: 0 }).format(
		value,
	);

function duration(seconds: number) {
	const parts: [string, number][] = [
		['day', Math.floor(seconds / 86_400)],
		['hour', Math.floor((seconds % 86_400) / 3600)],
		['minute', Math.floor((seconds % 3600) / 60)],
	];
	const shown = parts.filter(([, value]) => value > 0);
	return (shown.length ? shown : [parts[2]!]).map(([name, value]) => unit(value, name, 'long')).join(' ');
}

const errorText = (code: string) => (code === 'TIMEOUT' ? t('status_error_timeout') : t('status_error_code', { code }));

/** A probe row: the level in words, then the time, or the reason when it failed. */
function probeText(probe: Probe) {
	const parts = [t(LEVELS[probe.status].label)];
	if (probe.status === 'error') parts.push(errorText(probe.error ?? 'ERROR'));
	else {
		if (probe.ms !== null) parts.push(unit(probe.ms, 'millisecond'));
		if (probe.status === 'warn') parts.push(t('status_slow'));
	}
	return parts.join(' · ');
}

const triggerName = (trigger: string) => (TRIGGERS.includes(trigger) ? t(`triggers.${trigger}.name`) : trigger);

/** What one card shows; a missing field draws no row. */
function view(key: string, s: Section, instance: string): View {
	const v: View = { lines: [], rows: [], lists: [], notes: [] };
	const row = (label: string, value: unknown, format: (x: any) => string = String) => {
		if (value !== null && value !== undefined) v.rows.push({ label: t(label), value: format(value) });
	};

	switch (key) {
		case 'app':
			row('status_app_version', s['version']);
			row('status_app_node', s['node']);
			row('status_app_uptime', s['uptime'], duration);
			row('status_app_instance', instance);
			break;
		case 'database':
			row('status_database_vendor', s['vendor']);
			row('status_database_version', s['version']);
			row('status_database_response', s['response'], probeText);
			row('status_database_used', s['connections']?.used, num);
			row('status_database_free', s['connections']?.free, num);
			break;
		case 'migrations':
			if (s['total'] !== undefined) {
				row('status_migrations_applied', t('status_migrations_count', { applied: s['applied'], total: s['total'] }));
			}
			for (const [field, label] of [
				['missing', 'status_migrations_missing'],
				['unknown', 'status_migrations_unknown'],
			] as const) {
				if (s[field]?.length) v.lists.push({ label: t(label), items: s[field], more: 0 });
			}
			break;
		case 'indexes':
			if (!s['creating'] && !s['failed']) v.lines.push(t('status_indexes_none'));
			else {
				row('status_indexes_creating', s['creating'], num);
				row('status_indexes_failed', s['failed'], num);
			}
			if (s['items']?.length) {
				const items = (s['items'] as { collection: string; name: string }[]).map((i) => `${i.collection} · ${i.name}`);
				v.lists.push({ items, more: (s['failed'] ?? 0) - items.length });
				v.notes.push(t('status_indexes_see_data_model'));
			}
			break;
		case 'cache':
			v.lines.push(t(s['enabled'] ? 'status_cache_enabled' : 'status_cache_disabled'));
			row('status_cache_store', s['store']);
			row('status_cache_ttl', s['ttl']);
			row('status_write_test', s['write'], probeText);
			break;
		case 'redis':
			v.lines.push(t(s['configured'] ? 'status_redis_configured' : 'status_redis_not_configured'));
			row('status_redis_ping', s['ping'], probeText);
			row('status_redis_memory', s['memory_bytes'], (bytes: number) => formatFilesize(bytes));
			if (typeof s['memory_bytes'] === 'number') v.notes.push(t('status_redis_memory_note'));
			break;
		case 'storage':
			for (const location of (s['locations'] ?? []) as (Probe & { name: string })[]) {
				v.rows.push({ label: location.name, value: probeText(location) });
			}
			break;
		case 'extensions':
			row('status_extensions_installed', s['installed'], num);
			row('status_extensions_enabled', s['enabled'], num);
			if (s['missing']?.length) {
				v.lists.push({
					label: t('status_extensions_missing'),
					items: s['missing'],
					more: (s['missing_total'] ?? 0) - s['missing'].length,
				});
			}
			break;
		case 'flows':
			row('status_flows_active', s['active'], num);
			row('status_flows_loaded', s['loaded'], num);
			for (const [trigger, count] of Object.entries((s['by_trigger'] ?? {}) as Record<string, number>)) {
				v.rows.push({ label: triggerName(trigger), value: num(count) });
			}
			if (s['active'] !== s['loaded']) v.notes.push(t('status_flows_mismatch'));
			break;
	}

	return v;
}

const cards = computed(() =>
	SECTIONS.map((key) => {
		const section = data.value?.sections[key];
		return {
			key,
			section,
			view: section && !section.error ? view(key, section, data.value!.instance) : null,
		};
	}),
);

const readAtText = computed(() =>
	readAt.value
		? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'medium' }).format(readAt.value)
		: '',
);
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="t('settings_status')"
		icon="monitor_heart"
		:breadcrumb="[{ name: t('settings'), to: '/settings' }]"
	>
		<template #navigation>
			<SettingsNavigation />
		</template>

		<template #actions>
			<BoButton ref="refresh" variant="secondary" icon="refresh" :loading :disabled="loading" @click="load(true)">
				{{ t('status_refresh') }}
			</BoButton>
		</template>

		<div class="flex max-w-6xl flex-col gap-6">
			<!-- Always in the DOM, so a screen reader reads each new result. -->
			<div role="status" data-status-region class="flex flex-wrap items-center gap-3">
				<span v-if="loading" class="sr-only">{{ t('loading') }}</span>
				<template v-else-if="data">
					<span class="text-sm font-medium text-gray-800 dark:text-white/90">{{ t('status_overall') }}</span>
					<span :class="[BADGE, LEVELS[data.status].class, 'text-sm']">
						<BoIcon :name="LEVELS[data.status].icon" size="sm" />
						<span data-level>{{ t(LEVELS[data.status].label) }}</span>
					</span>
					<span class="text-sm break-words text-gray-500 dark:text-gray-400">
						{{ t('status_instance_note', { instance: data.instance }) }}
					</span>
					<span class="text-sm text-gray-500 dark:text-gray-400">
						{{ t('status_read_at', { date: readAtText }) }}
					</span>
				</template>
			</div>

			<BoNotice v-if="error" type="danger">
				<span>{{ t('status_load_failed') }} {{ translateAPIError(error as never) }}</span>
				<BoButton class="ms-3" variant="secondary" size="sm" @click="load(true)">
					{{ t('sessions_retry') }}
				</BoButton>
			</BoNotice>

			<div
				v-if="loading || data"
				data-status-grid
				class="grid gap-4 md:gap-6 xl:grid-cols-2"
				:aria-busy="loading ? 'true' : 'false'"
			>
				<section
					v-for="card in cards"
					:key="card.key"
					:data-section="card.key"
					:aria-labelledby="`${id}-${card.key}`"
					class="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
				>
					<header class="flex items-center justify-between gap-3 px-6 py-5">
						<h2 :id="`${id}-${card.key}`" class="m-0 text-base font-medium text-gray-800 dark:text-white/90">
							{{ t(`status_${card.key}`) }}
						</h2>
						<span v-if="card.section" :class="[BADGE, LEVELS[card.section.status].class, 'text-theme-xs']">
							<BoIcon :name="LEVELS[card.section.status].icon" size="sm" />
							<span data-level>{{ t(LEVELS[card.section.status].label) }}</span>
						</span>
					</header>

					<div class="space-y-5 border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800">
						<div v-if="loading" class="space-y-3">
							<div v-for="n in 3" :key="n" class="h-4 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
						</div>

						<p v-else-if="card.section?.error" class="m-0 text-sm text-error-700 dark:text-error-400">
							{{ errorText(card.section.error) }}
						</p>

						<template v-else-if="card.view">
							<p v-for="line in card.view.lines" :key="line" class="m-0 text-sm text-gray-800 dark:text-white/90">
								{{ line }}
							</p>

							<dl v-if="card.view.rows.length" class="m-0 space-y-3">
								<div
									v-for="(row, i) in card.view.rows"
									:key="i"
									class="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm"
								>
									<dt class="break-words text-gray-500 dark:text-gray-400">{{ row.label }}</dt>
									<dd class="m-0 text-end break-words text-gray-800 dark:text-white/90">{{ row.value }}</dd>
								</div>
							</dl>

							<div v-for="(list, i) in card.view.lists" :key="i">
								<p v-if="list.label" class="m-0 mb-2 text-sm text-gray-500 dark:text-gray-400">{{ list.label }}</p>
								<ul class="m-0 list-none space-y-1 p-0 font-mono text-sm break-words text-gray-800 dark:text-white/90">
									<li v-for="(item, j) in list.items" :key="j">{{ item }}</li>
								</ul>
								<p v-if="list.more > 0" class="m-0 mt-1 text-sm text-gray-500 dark:text-gray-400">
									{{ t('status_more', { count: list.more }) }}
								</p>
							</div>

							<p v-for="note in card.view.notes" :key="note" class="m-0 text-sm text-gray-500 dark:text-gray-400">
								{{ note }}
							</p>
						</template>
					</div>
				</section>
			</div>
		</div>
	</PrivateView>
</template>
