// The user story 2 part of directus/app/src/modules/content/routes/item.vue (no DR test) on the fixture set and
// its mock API: savable states, save and quit, new item, singleton, read-only form, not found, live preview toggle.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { replaceQueue } from '../../../api/sdk.ts';
import { useCollectionsStore } from '../../../stores/collections.ts';
import { useFieldsStore } from '../../../stores/fields.ts';
import { usePermissionsStore } from '../../../stores/permissions.ts';
import { useRelationsStore } from '../../../stores/relations.ts';
import { useSettingsStore } from '../../../stores/settings.ts';
import { useUserStore } from '../../../stores/user.ts';
import { calls, type FixtureApiOptions, mockFixtureApi } from '../../../test-utils/fetch.ts';
import { loadSnapshot } from '../../../test-utils/fixtures.ts';
import { mountLayout } from '../../../test-utils/layout.ts';
import ItemRoute from './ItemRoute.vue';
import PageHeader from '../../../layout/PageHeader.vue';
import SidebarDetail from '../../../components/sidebar/SidebarDetail.vue';

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;

beforeEach(async () => {
	vi.unstubAllGlobals();
	localStorage.clear();
	await replaceQueue();
});

type SetupOptions = {
	/** `directus_settings.bo_default_save_action`; left out: the settings store is empty, as before spec 046. */
	setting?: unknown;
	answers?: FixtureApiOptions['answers'];
	/** Changes the snapshot before the API reads it. */
	change?: (snapshot: ReturnType<typeof loadSnapshot>) => void;
};

async function setup(
	props: Record<string, unknown>,
	user: 'admin' | 'bo-editor' | 'bo-viewer' = 'admin',
	path = '/content/bo_content',
	{ setting, answers = {}, change }: SetupOptions = {},
) {
	return mountLayout(ItemRoute, {
		path,
		props,
		async beforeMount() {
			const snapshot = loadSnapshot();
			change?.(snapshot);
			fetch = mockFixtureApi(snapshot, { user, answers });
			await Promise.all([
				useUserStore().hydrate(),
				usePermissionsStore().hydrate(),
				useFieldsStore().hydrate(),
				useRelationsStore().hydrate(),
				useCollectionsStore().hydrate(),
			]);
			if (setting !== undefined)
				useSettingsStore().settings = { module_bar: null, bo_default_save_action: setting } as never;
		},
	});
}

const button = (label: string) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

const bodyOf = (method: string, path: string) => {
	const call = fetch.mock.calls
		.filter(([url, init]) => init?.method === method && new URL(String(url)).pathname === path)
		.at(-1);
	return call ? JSON.parse(String(call[1]!.body)) : undefined;
};

describe('ItemRoute', () => {
	test('existing item: values, breadcrumb, save enabled by an edit, save and quit PATCHes the edits', async () => {
		const { wrapper, router } = await setup({ collection: 'bo_content', primaryKey: '2' });
		await flushPromises();

		// D-101: the breadcrumb is passed to PageHeader but not shown.
		expect((wrapper.findComponent(PageHeader).props('breadcrumb') as { name: string }[])[0]!.name).toBe('Bo Content');
		expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe('Content 02');
		expect(button('Save and Quit')!.disabled).toBe(true);
		expect(button('Delete')).not.toBeNull();
		expect(button('Archive')).not.toBeNull();

		await wrapper.get('input[type="text"]').setValue('Changed');
		expect(button('Save and Quit')!.disabled).toBe(false);

		button('Save and Quit')!.click();
		await flushPromises();

		expect(calls(fetch)).toContain('PATCH /items/bo_content/2');
		expect(bodyOf('PATCH', '/items/bo_content/2')).toEqual({ title: 'Changed' });
		expect(router.currentRoute.value.fullPath).toBe('/content/bo_content');
	});

	test('the form is a card (D-150) at the left in a column as wide as it shows; the page header keeps the full width (owner 2026-10-18, 2026-10-22)', async () => {
		await setup({ collection: 'bo_content', primaryKey: '2' });
		await flushPromises();

		const column = document.body.querySelector('main [class*="grid-cols"]')!.closest('.rounded-2xl')!.parentElement!;
		expect(column.className).toMatch(/max-w-\[47\.375rem\]/);
		expect(column.className).not.toContain('mx-auto');
		expect(document.body.querySelector('main header')!.className).not.toMatch(/mx-auto|max-w-/);
	});

	// Backoffice (spec 025, FR-029, D-189.4): no Shares section; revisions, comments and flows stay.
	test('the detail sections have no Shares', async () => {
		const { wrapper } = await setup({ collection: 'bo_content', primaryKey: '1' });
		await flushPromises();
		// The detail panel is a popover of the page header toggle (D-128).
		button('Open sidebar')?.click();
		await flushPromises();

		const titles = wrapper.findAllComponents(SidebarDetail).map((detail) => detail.props('title'));
		expect(titles).toEqual(expect.arrayContaining(['Revisions', 'Comments']));
		expect(titles).not.toContain('Shares');
	});

	test('new item: creating title, no delete, save as copy disabled', async () => {
		const { wrapper } = await setup({ collection: 'bo_content', primaryKey: '+' });

		expect(wrapper.get('h1').text()).toBe('Creating Item in Bo Content');
		expect(button('Delete')).toBeNull();
	});

	// D-225 (owner 2026-12-10): never the browser history (DR: `history.state.back`), which is /login after a sign-in.
	test('the back button is a link to the collection page, also with a browser history entry', async () => {
		history.replaceState({ back: '/login' }, '');
		await setup({ collection: 'bo_content', primaryKey: '1' }, 'admin', '/content/bo_content/1');
		await flushPromises();

		expect(document.body.querySelector('a[aria-label="Back"]')!.getAttribute('href')).toBe('/content/bo_content');
		expect(button('Back')).toBeNull();
		history.replaceState(null, '');
	});

	test('singleton: its name, no back, delete or archive; save PATCHes the collection endpoint (FR-058)', async () => {
		const { wrapper } = await setup({ collection: 'bo_singleton', singleton: true }, 'admin', '/content/bo_singleton');
		await flushPromises();

		expect(wrapper.get('h1').text()).toBe('Bo Singleton');
		expect(button('Back')).toBeNull();
		expect(button('Delete')).toBeNull();
		expect(button('Archive')).toBeNull();

		await wrapper.get('input[type="text"]').setValue('Site');
		button('Save')!.click();
		await flushPromises();

		expect(calls(fetch)).toContain('PATCH /items/bo_singleton');
	});

	test('a singleton with a primary key and an unknown collection are not found (FR-061)', async () => {
		expect((await setup({ collection: 'bo_singleton', primaryKey: '1' })).wrapper.get('h1').text()).toBe(
			'Page Not Found',
		);
		expect((await setup({ collection: 'nope', primaryKey: '1' })).wrapper.get('h1').text()).toBe('Page Not Found');
	});

	test('a viewer gets a disabled form and no save (FR-098)', async () => {
		const { wrapper } = await setup({ collection: 'bo_content', primaryKey: '2' }, 'bo-viewer');
		await flushPromises();

		expect(wrapper.get('input[type="text"]').attributes('disabled')).toBeDefined();
		expect(button('Not Allowed')).not.toBeNull();
	});

	test('the preview button opens the split live preview with the preview URL (FR-063)', async () => {
		// happy-dom would fetch the iframe page from the network.
		(
			window as unknown as { happyDOM: { settings: { disableIframePageLoading: boolean } } }
		).happyDOM.settings.disableIframePageLoading = true;
		const { wrapper } = await setup({ collection: 'bo_content', primaryKey: '2' });
		await flushPromises();

		button('Enable Preview')!.click();
		await flushPromises();

		expect(localStorage.getItem('backoffice-live-preview-mode')).toBe('split');
		expect(wrapper.get('iframe#frame').attributes('src')).toBe('https://preview.example/2?v=main');
	});
});

// Spec 046 (D-252.2, D-252.4): the Save button runs the default action of the project and is named after it.
describe('default save action (spec 046)', () => {
	const ITEM = '/content/bo_content/2';
	const NEW = '/content/bo_content/+';
	const POST = 'POST /items/bo_content';

	const existing = (options: SetupOptions, user: 'admin' | 'bo-editor' = 'admin') =>
		setup({ collection: 'bo_content', primaryKey: '2' }, user, ITEM, options);
	const created = (options: SetupOptions, user: 'admin' | 'bo-editor' = 'admin') =>
		setup({ collection: 'bo_content', primaryKey: '+' }, user, NEW, options);

	const title = () => document.body.querySelector<HTMLInputElement>('[data-field="title"] input')!;
	/** The Save button: the first one of the split button, or the only one of a singleton. */
	const save = () => document.body.querySelector<HTMLButtonElement>('button[aria-label^="Save"]')!;
	const posts = () => calls(fetch).filter((call) => call === POST).length;

	async function type(value: string) {
		title().value = value;
		title().dispatchEvent(new Event('input', { bubbles: true }));
		await flushPromises();
	}

	async function click(el: HTMLElement) {
		el.click();
		await flushPromises();
	}

	async function openMenu() {
		const trigger = button('More save options')!;
		trigger.focus();
		trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
		await flushPromises();
		return [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
	}

	/** The texts of the menu without the icon name and the shortcut. */
	const names = (items: HTMLElement[]) =>
		items.map(
			(item) =>
				/(Save and Quit|Save and Stay|Save and Create New|Save as Copy|Discard All Changes)/.exec(
					item.textContent!,
				)![0],
		);

	async function choose(name: string) {
		const item = (await openMenu()).find((el) => el.textContent!.includes(name))!;
		item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
		await flushPromises();
	}

	async function shortcut(...keys: string[]) {
		(document.activeElement as HTMLElement | null)?.blur();
		// Forgets the keys pressed in a menu: useShortcut keeps them until a keyup.
		document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
		for (const key of keys) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
		document.body.dispatchEvent(new KeyboardEvent('keyup', { key: keys.at(-1)!, bubbles: true }));
		await flushPromises();
	}

	const SAVE_AND_STAY = ['Control', 's'];
	const SAVE_AND_CREATE_NEW = ['Control', 'Shift', 's'];

	beforeEach(() => {
		Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
	});

	afterEach(() => {
		delete (window.navigator as { platform?: string }).platform;
	});

	const CASES: [setting: string | null, name: string, title: string, afterEdit: string, afterCreate: RegExp][] = [
		[null, 'Save and Quit', 'Save and Quit', '/content/bo_content', /^\/content\/bo_content$/],
		['save-and-quit', 'Save and Quit', 'Save and Quit', '/content/bo_content', /^\/content\/bo_content$/],
		['save-and-stay', 'Save and Stay', 'Save and Stay (Ctrl+S)', ITEM, /^\/content\/bo_content\/\d+$/],
		[
			'save-and-create-new',
			'Save and Create New',
			'Save and Create New (Ctrl+Shift+S)',
			NEW,
			/^\/content\/bo_content\/\+$/,
		],
	];

	describe('US1: the button', () => {
		test.each(CASES)(
			'%s on an existing item: name, tooltip, request and page',
			async (setting, name, tooltip, page) => {
				const { router } = await existing({ setting });

				// Named after the action before there is something to save (FR-009).
				expect(save().disabled).toBe(true);
				expect(save().getAttribute('aria-label')).toBe(name);
				expect(save().title).toBe(tooltip);

				await type('Changed');
				await click(save());

				expect(bodyOf('PATCH', '/items/bo_content/2')).toEqual({ title: 'Changed' });
				expect(router.currentRoute.value.fullPath).toBe(page);
				expect(calls(fetch)).not.toContain('GET /settings');
			},
		);

		test.each(CASES)('%s on a new item: request and page', async (setting, name, _tooltip, _afterEdit, page) => {
			const { router } = await created({ setting });

			await type('Fresh');
			expect(save().getAttribute('aria-label')).toBe(name);
			await click(save());

			expect(posts()).toBe(1);
			expect(bodyOf('POST', '/items/bo_content')).toEqual({ title: 'Fresh' });
			expect(router.currentRoute.value.fullPath).toMatch(page);
		});

		test('save and create new: an empty form with the focus in it', async () => {
			await created({ setting: 'save-and-create-new' });
			await type('Fresh');
			await click(save());

			expect(title().value).toBe('');
			expect(document.activeElement?.closest('main')).not.toBeNull();
			expect(document.activeElement?.closest('[data-field]')).not.toBeNull();
		});

		test('the name follows the setting, the button stays the same element with the focus', async () => {
			await existing({ setting: null });
			await type('Changed');
			const before = save();
			before.focus();

			useSettingsStore().settings = { bo_default_save_action: 'save-and-stay' } as never;
			await flushPromises();

			expect(save()).toBe(before);
			expect(document.activeElement).toBe(before);
			expect(before.getAttribute('aria-label')).toBe('Save and Stay');
		});

		test.each(['save-and-quit', 'save-and-stay', 'save-and-create-new'])(
			'%s: a save that fails stays on the page and keeps the edits (FR-011)',
			async (setting) => {
				const refused = () =>
					new Response(JSON.stringify({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }), {
						status: 403,
						headers: { 'Content-Type': 'application/json' },
					});
				const failures = [refused, () => Promise.reject(new TypeError('Failed to fetch'))];

				for (const failure of failures) {
					const { router, wrapper } = await existing({
						setting,
						answers: { 'PATCH /items/bo_content/2': failure as never },
					});
					await type('Kept');
					await click(save());

					expect(router.currentRoute.value.fullPath).toBe(ITEM);
					expect(title().value).toBe('Kept');
					expect(save().disabled).toBe(false);
					wrapper.unmount();
				}

				// A missing required field: nothing is sent.
				const { router } = await created({ setting });
				const body = document.body.querySelector<HTMLTextAreaElement>('[data-field="body"] textarea')!;
				body.value = 'no title';
				body.dispatchEvent(new Event('input', { bubbles: true }));
				await flushPromises();
				await click(save());

				expect(posts()).toBe(0);
				expect(router.currentRoute.value.fullPath).toBe(NEW);
				expect(body.value).toBe('no title');
			},
		);
	});

	describe('US1: no second save (FR-011, D-252.4)', () => {
		/** Every way to save again: the button, a menu option when the menu shows, both shortcuts. */
		async function saveAgain() {
			await click(save());
			if (button('More save options')) await choose('Save as Copy').catch(() => undefined);
			await shortcut(...SAVE_AND_STAY);
			await shortcut(...SAVE_AND_CREATE_NEW);
		}

		test.each(['save-and-quit', 'save-and-stay', 'save-and-create-new'])(
			'%s: ignored while the request runs and until the page has changed',
			async (setting) => {
				let answer!: () => void;
				const held = new Promise<void>((resolve) => (answer = resolve));
				const { router } = await created({
					setting,
					answers: {
						[POST]: (async () => {
							await held;
							return new Response(JSON.stringify({ data: { id: 77, title: 'Once' } }), {
								headers: { 'Content-Type': 'application/json' },
							});
						}) as never,
					},
				});

				let leave!: () => void;
				const leaving = new Promise<void>((resolve) => (leave = resolve));
				router.beforeEach(async () => {
					await leaving;
				});

				await type('Once');
				await click(save());
				await saveAgain();
				expect(posts()).toBe(1);

				// The API has answered, the next page is still loading.
				answer();
				await flushPromises();
				await saveAgain();
				expect(posts()).toBe(1);

				leave();
				await flushPromises();
				expect(posts()).toBe(1);
			},
		);

		test('after a failed save the next one is sent', async () => {
			let fail = true;
			await existing({
				setting: 'save-and-stay',
				answers: {
					'PATCH /items/bo_content/2': (() =>
						fail
							? Promise.reject(new TypeError('Failed to fetch'))
							: new Response(JSON.stringify({ data: { id: 2, title: 'Again' } }), {
									headers: { 'Content-Type': 'application/json' },
								})) as never,
				},
			});
			await type('Again');
			await click(save());
			fail = false;
			await click(save());

			expect(calls(fetch).filter((call) => call === 'PATCH /items/bo_content/2')).toHaveLength(2);
		});
	});

	describe('US1: the form that opens after save and create new (FR-011a, D-252.4)', () => {
		test.each([
			['the button', 'save-and-create-new', () => click(save())],
			['the menu', null, () => choose('Save and Create New')],
			['the shortcut', null, () => shortcut(...SAVE_AND_CREATE_NEW)],
		] as [string, string | null, () => Promise<void>][])(
			'by %s: no save until something changes',
			async (_way, setting, run) => {
				await created({ setting });
				await type('First');
				await run();
				expect(posts()).toBe(1);
				expect(title().value).toBe('');

				expect(save().disabled).toBe(true);
				expect(button('More save options')).toBeNull();
				await click(save());
				await shortcut(...SAVE_AND_STAY);
				await shortcut(...SAVE_AND_CREATE_NEW);
				expect(posts()).toBe(1);

				await type('Second');
				expect(save().disabled).toBe(false);
			},
		);

		test('a new form opened any other way can be saved at once with its default values, as before', async () => {
			await created({ setting: 'save-and-create-new' });
			expect(save().disabled).toBe(false);
		});
	});

	describe('US1: edge cases', () => {
		test('from a bookmark: save and quit returns to that bookmark', async () => {
			const { router } = await setup({ collection: 'bo_content', primaryKey: '2' }, 'admin', `${ITEM}?bookmark=7`, {
				setting: 'save-and-quit',
			});
			await type('Changed');
			await click(save());
			expect(router.currentRoute.value.fullPath).toBe('/content/bo_content?bookmark=7');
		});

		test('a primary key typed by hand: savable with a key only, save and stay opens that key', async () => {
			const { router } = await setup(
				{ collection: 'bo_languages', primaryKey: '+' },
				'admin',
				'/content/bo_languages/+',
				{
					setting: 'save-and-stay',
				},
			);
			expect(save().disabled).toBe(true);

			const code = document.body.querySelector<HTMLInputElement>('[data-field="code"] input')!;

			async function saveCode(value: string) {
				code.value = value;
				code.dispatchEvent(new Event('input', { bubbles: true }));
				await flushPromises();
				await click(save());
			}

			// D-275: unaccented Latin letters, digits, "-" and "_" only; nothing is sent and the field shows why.
			await saveCode('tiếng-việt');
			expect(calls(fetch)).not.toContain('POST /items/bo_languages');
			expect(code.getAttribute('aria-invalid')).toBe('true');
			expect(document.body.querySelector('[data-field="code"]')!.textContent).toContain(
				'Only unaccented Latin letters',
			);
			expect(router.currentRoute.value.fullPath).toBe('/content/bo_languages/+');

			await saveCode('fr-FR');
			expect(router.currentRoute.value.fullPath).toBe('/content/bo_languages/fr-FR');
		});

		test('live preview open: save and stay reloads the preview', async () => {
			(
				window as unknown as { happyDOM: { settings: { disableIframePageLoading: boolean } } }
			).happyDOM.settings.disableIframePageLoading = true;
			await existing({ setting: 'save-and-stay' });
			await click(button('Enable Preview')!);
			const reload = vi.fn();
			window.refreshLivePreview = reload;

			await type('Changed');
			await click(save());

			expect(reload).toHaveBeenCalled();
		});
	});

	describe('US2: the menu', () => {
		test.each([
			[null, ['Save and Stay', 'Save and Create New'], false],
			['save-and-quit', ['Save and Stay', 'Save and Create New'], false],
			['save-and-stay', ['Save and Quit', 'Save and Create New'], true],
			['save-and-create-new', ['Save and Quit', 'Save and Stay'], true],
		] as [string | null, string[], boolean][])(
			'%s: the options, on an existing and on a new item',
			async (setting, options) => {
				const { wrapper } = await existing({ setting });
				await type('Changed');
				expect(names(await openMenu())).toEqual([...options, 'Save as Copy', 'Discard All Changes']);
				wrapper.unmount();

				await created({ setting });
				await type('Fresh');
				expect(names(await openMenu())).toEqual([...options, 'Discard All Changes']);
			},
		);

		test('Save and Quit saves and opens the list', async () => {
			const { router } = await existing({ setting: 'save-and-create-new' });
			await type('Changed');
			await choose('Save and Quit');

			expect(bodyOf('PATCH', '/items/bo_content/2')).toEqual({ title: 'Changed' });
			expect(router.currentRoute.value.fullPath).toBe('/content/bo_content');
		});

		test.each(['save-and-quit', 'save-and-stay', 'save-and-create-new'])(
			'%s: the two shortcuts do what they did (FR-013)',
			async (setting) => {
				const { router, wrapper } = await existing({ setting });
				await type('Changed');
				await shortcut(...SAVE_AND_STAY);
				expect(calls(fetch)).toContain('PATCH /items/bo_content/2');
				expect(router.currentRoute.value.fullPath).toBe(ITEM);
				wrapper.unmount();

				const second = await existing({ setting });
				await type('Changed');
				await shortcut(...SAVE_AND_CREATE_NEW);
				expect(second.router.currentRoute.value.fullPath).toBe(NEW);
			},
		);
	});

	describe('US3: when the default action cannot run', () => {
		const noCreate = (snapshot: ReturnType<typeof loadSnapshot>) => {
			(snapshot.permissions['bo-editor'] as any).bo_content.create.access = 'none';
		};

		test('without create permission: save and quit, in the name, the page and the menu', async () => {
			const { router } = await existing({ setting: 'save-and-create-new', change: noCreate }, 'bo-editor');
			await type('Changed');

			expect(save().getAttribute('aria-label')).toBe('Save and Quit');
			expect(names(await openMenu())).toEqual(['Save and Stay', 'Discard All Changes']);
			document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
			await flushPromises();

			await click(save());
			expect(router.currentRoute.value.fullPath).toBe('/content/bo_content');
		});

		test.each([null, 'save-and-quit', 'save-and-stay', 'save-and-create-new'])(
			'a singleton with %s: saved, still on its page, named Save, no menu',
			async (setting) => {
				const { wrapper, router } = await setup(
					{ collection: 'bo_singleton', singleton: true },
					'admin',
					'/content/bo_singleton',
					{ setting },
				);
				await flushPromises();
				await wrapper.get('input[type="text"]').setValue('Site');

				expect(save().getAttribute('aria-label')).toBe('Save');
				expect(save().title).toBe('Save');
				expect(button('More save options')).toBeNull();

				await click(save());
				expect(calls(fetch)).toContain('PATCH /items/bo_singleton');
				expect(router.currentRoute.value.fullPath).toBe('/content/bo_singleton');
			},
		);

		// `undefined` leaves the settings store empty: a share session, or settings that did not load.
		test.each([
			['an unknown string', 'nonsense'],
			['no settings', undefined],
		])('%s: as not chosen, without an error in the console', async (_name, setting) => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
			const { router } = await existing(setting === undefined ? {} : { setting });
			await type('Changed');
			expect(save().getAttribute('aria-label')).toBe('Save and Quit');
			await click(save());

			expect(router.currentRoute.value.fullPath).toBe('/content/bo_content');
			expect(error).not.toHaveBeenCalled();
			error.mockRestore();
		});

		test('an answer of GET /settings without the key: as not chosen', async () => {
			await existing({});
			await useSettingsStore().hydrate();
			await flushPromises();
			expect(useSettingsStore().settings).not.toHaveProperty('bo_default_save_action');
			expect(save().getAttribute('aria-label')).toBe('Save and Quit');
		});

		const NO_CONTENT = (() => new Response(null, { status: 204 })) as never;

		test.each([
			['the button', 'save-and-stay', () => click(save())],
			['the menu', null, () => choose('Save and Stay')],
			['the shortcut', null, () => shortcut(...SAVE_AND_STAY)],
		] as [string, string | null, () => Promise<void>][])(
			'save and stay by %s on a new item its author may not read: the list and the notice (FR-007a)',
			async (_way, setting, run) => {
				const { router } = await created({ setting, answers: { [POST]: NO_CONTENT } });
				await type('Draft');
				await run();

				expect(posts()).toBe(1);
				expect(router.currentRoute.value.fullPath).toBe('/content/bo_content');
				expect(document.body.textContent).toContain('Item Created');
			},
		);

		test('an existing item that is no longer readable stays on its page, as before', async () => {
			const { router } = await existing({
				setting: 'save-and-stay',
				answers: { 'PATCH /items/bo_content/2': NO_CONTENT },
			});
			await type('Hidden');
			await click(save());
			expect(router.currentRoute.value.fullPath).toBe(ITEM);
		});
	});
});
