<!-- Ported from directus/app/src/interfaces/input-code/input-code.vue -->
<script setup lang="ts">
// Backoffice: EditorFrame recipe (FIELD border on the frame, CodeMirror colors from codemirror-theme.css on the theme
// tokens, light and dark) instead of the global DR `_codemirror.scss`; the template button is an ICON_BTN with a
// Tooltip; the form ids reach the CodeMirror textarea like system-raw-editor (FORM_FIELD_A11Y, FR-094). Owner
// 2026-10-29: the frame is resizable (resize-y, pointer only like a textarea grip; DR has none).
import { useResizeObserver, useWindowSize } from '@vueuse/core';
import CodeMirror, { type ModeSpec } from 'codemirror';
import { computed, inject, onMounted, type Ref, ref, useId, useTemplateRef, watch } from 'vue';
import BoIcon from '../../components/BoIcon.vue';
import BoTooltip from '../../components/BoTooltip.vue';
import { getStringifiedValue } from '../../components/form/utils/get-stringified-value.ts';
import { FORM_FIELD_A11Y } from '../../components/form/types.ts';
import importCodemirrorMode from './import-codemirror-mode.ts';

import 'codemirror/lib/codemirror.css';
import '../../styles/codemirror-theme.css';

import 'codemirror/mode/meta.js';

import 'codemirror/addon/comment/comment.js';
import 'codemirror/addon/dialog/dialog.js';
import 'codemirror/addon/display/placeholder.js';
import 'codemirror/addon/lint/lint.js';
import 'codemirror/addon/scroll/annotatescrollbar.js';
import 'codemirror/addon/search/matchesonscrollbar.js';
import 'codemirror/addon/search/search.js';
import 'codemirror/addon/search/searchcursor.js';

import 'codemirror/keymap/sublime.js';

/** Regex to check for interpolation, e.g. `{{ $trigger }}` */
const INTERPOLATION_REGEX = /^\{\{\s*[^}\s]+\s*\}\}$/;

const props = withDefaults(
	defineProps<{
		value?: string | Record<string, unknown> | unknown[] | boolean | number | null | undefined;
		disabled?: boolean;
		nonEditable?: boolean;
		altOptions?: Record<string, any> | undefined;
		template?: string | undefined;
		lineNumber?: boolean;
		lineWrapping?: boolean;
		placeholder?: string | undefined;
		language?: string;
		type?: string | undefined;
	}>(),
	{
		value: undefined,
		altOptions: undefined,
		template: undefined,
		lineNumber: true,
		placeholder: undefined,
		language: 'plaintext',
		type: undefined,
	},
);

// Backoffice (Q-60 question 14): the root is the frame plus the hint line, so the attributes stay on the frame.
defineOptions({ inheritAttrs: false });

const emit = defineEmits(['input']);

// Backoffice (spec 042, Q-60 question 14, component-specs EditorFrame): Tab indents like DR; Esc then Tab (or Shift+Tab)
// leaves the editor. An editable editor shows the hint, linked to the CodeMirror input.
const hintId = `${useId()}-leave-hint`;
const showsHint = computed(() => !props.disabled && !props.nonEditable);
let leaving = false;

const { width } = useWindowSize();

const a11y = inject(FORM_FIELD_A11Y, null);

const codemirrorEl: Ref<HTMLTextAreaElement | null> = ref(null);
let codemirror: CodeMirror.Editor | null;
let previousContent: string | null = null;

// A dragged frame has a height the editor fills: CodeMirror measures its viewport again.
const frameEl = useTemplateRef<HTMLElement>('frameEl');
useResizeObserver(frameEl, () => {
	if (frameEl.value?.style.height) codemirror?.refresh();
});

onMounted(async () => {
	if (codemirrorEl.value) {
		await getImports(cmOptions.value);

		await importCodemirrorMode(cmOptions.value['mode']);

		codemirror = CodeMirror(codemirrorEl.value, {
			...cmOptions.value,
			value: stringValue.value,
		});

		// Backoffice: label the hidden textarea CodeMirror types into (FR-094).
		linkInput();

		// Backoffice (Q-60 question 14): a Tab right after Esc goes to the browser, which moves the focus on; any other key
		// (Shift aside, for Shift+Tab) cancels it.
		codemirror.on('keydown', (_cm, event: KeyboardEvent & { codemirrorIgnore?: boolean }) => {
			if (event.key === 'Shift') return;
			if (event.key === 'Tab' && leaving) event.codemirrorIgnore = true;
			leaving = event.key === 'Escape';
		});
		codemirror.on('blur', () => (leaving = false));

		codemirror.setOption('mode', { name: 'javascript ' });

		await setLanguage();

		codemirror.on('change', (cm, { origin }) => {
			const content = cm.getValue();

			// prevent duplicate emits with same content
			if (content === previousContent) return;
			previousContent = content;

			if (origin === 'setValue') return;

			if (props.type === 'json') {
				if (content.length === 0) {
					return emit('input', null);
				}

				if (isInterpolation(content)) {
					return emit('input', content);
				}

				try {
					const parsedJson = JSON.parse(content);
					if (typeof parsedJson !== 'string') return emit('input', parsedJson);
					return emit('input', content);
				} catch {
					// We won't stage invalid JSON
				}
			} else {
				emit('input', content);
			}
		});
	}
});

function linkInput() {
	const input = codemirror?.getInputField();
	if (!input) return;

	const describedBy = [a11y?.value.describedBy, showsHint.value && hintId].filter(Boolean).join(' ');
	if (describedBy) input.setAttribute('aria-describedby', describedBy);
	else input.removeAttribute('aria-describedby');
	if (!a11y) return;

	input.id = a11y.value.inputId;
	input.setAttribute('aria-labelledby', a11y.value.labelId);
	if (a11y.value.invalid) input.setAttribute('aria-invalid', 'true');
	else input.removeAttribute('aria-invalid');
}

watch([() => a11y?.value, showsHint], linkInput);

const stringValue = computed(() => {
	if (props.value === null || props.value === undefined) return '';

	if (props.type === 'json' && isInterpolation(props.value)) return props.value as string;

	return getStringifiedValue(props.value, props.type === 'json');
});

watch(
	() => props.language,
	() => {
		setLanguage();
	},
);

watch(stringValue, () => {
	// prevent setting redundantly stringified json value when it's actually the same value
	if (props.type === 'json' && codemirror?.getValue() === props.value) return;

	if (codemirror?.getValue() !== stringValue.value) {
		codemirror?.setValue(stringValue.value || '');
	}
});

async function setLanguage() {
	if (codemirror) {
		const lang = (props.language || 'plaintext').toLowerCase();

		if (props.type === 'json' || lang === 'json') {
			// @ts-expect-error -- the CodeMirror mode files ship no types
			await import('codemirror/mode/javascript/javascript.js');

			// @ts-expect-error -- jsonlint-mod ships no types
			const jsonlint = (await import('jsonlint-mod')) as any;

			codemirror.setOption('mode', { name: 'javascript', json: true } as ModeSpec<{ json: boolean }>);

			CodeMirror.registerHelper('lint', 'json', (text: string) => {
				const found: Record<string, any>[] = [];

				if (isInterpolation(text)) return found;

				const parser = jsonlint.parser;

				parser.parseError = (str: string, hash: any) => {
					const loc = hash.loc;

					found.push({
						from: CodeMirror.Pos(loc.first_line - 1, loc.first_column),
						to: CodeMirror.Pos(loc.last_line - 1, loc.last_column),
						message: str,
					});
				};

				if (text.length > 0) {
					try {
						jsonlint.parse(text);
					} catch {
						// Do nothing
					}
				}

				return found;
			});
		} else if (lang === 'plaintext') {
			codemirror.setOption('mode', { name: 'plaintext' });
		} else {
			await importCodemirrorMode(lang);
			codemirror.setOption('mode', { name: lang });
		}
	}
}

async function getImports(optionsObj: Record<string, any>): Promise<void> {
	const imports = [] as Promise<any>[];

	if (optionsObj && optionsObj['size'] > 0) {
		if (optionsObj['styleActiveLine']) {
			imports.push(import('codemirror/addon/selection/active-line.js'));
		}

		if (optionsObj['markSelection']) {
			imports.push(import('codemirror/addon/selection/mark-selection.js'));
		}

		if (optionsObj['highlightSelectionMatches']) {
			imports.push(import('codemirror/addon/search/match-highlighter.js'));
		}

		if (optionsObj['autoRefresh']) {
			imports.push(import('codemirror/addon/display/autorefresh.js'));
		}

		if (optionsObj['matchBrackets']) {
			imports.push(import('codemirror/addon/edit/matchbrackets.js'));
		}

		if (optionsObj['hintOptions'] || optionsObj['showHint']) {
			imports.push(import('codemirror/addon/hint/show-hint.js'));
			imports.push(import('codemirror/addon/hint/show-hint.css'));
			imports.push(import('codemirror/addon/hint/javascript-hint.js'));
		}

		await Promise.all(imports);
	}
}

const readOnly = computed(() => {
	if (width.value < 600) {
		// mobile requires 'nocursor' to avoid bringing up the keyboard
		return props.disabled ? 'nocursor' : false;
	} else {
		// desktop cannot use 'nocursor' as it prevents copy/paste
		return props.disabled;
	}
});

const defaultOptions: CodeMirror.EditorConfiguration = {
	tabSize: 4,
	autoRefresh: true,
	indentUnit: 4,
	styleActiveLine: true,
	highlightSelectionMatches: { showToken: /\w/, annotateScrollbar: true, delay: 100 },
	hintOptions: {
		completeSingle: true,
		hint: () => undefined,
	},
	matchBrackets: true,
	showCursorWhenSelecting: true,
	lineWiseCopyCut: false,
	theme: 'default',
	extraKeys: { Ctrl: 'autocomplete' },
	lint: true,
	gutters: ['CodeMirror-lint-markers'],
} as CodeMirror.EditorConfiguration;

const cmOptions = computed<Record<string, any>>(() => {
	return Object.assign(
		{},
		defaultOptions,
		{
			lineNumbers: props.lineNumber,
			lineWrapping: props.lineWrapping,
			readOnly: readOnly.value,
			cursorBlinkRate: props.disabled ? -1 : 530,
			mode: props.language || 'plaintext',
			placeholder: props.placeholder,
		},
		props.altOptions ? props.altOptions : {},
	);
});

watch(
	() => props.disabled,
	(disabled) => {
		codemirror?.setOption('readOnly', readOnly.value);
		codemirror?.setOption('cursorBlinkRate', disabled ? -1 : 530);
	},
	{ immediate: true },
);

watch(
	() => props.altOptions,
	async (altOptions) => {
		if (!altOptions || altOptions['size'] === 0) return;
		await getImports(altOptions);

		for (const key in altOptions) {
			codemirror?.setOption(key as any, altOptions[key]);
		}
	},
);

watch(
	() => props.lineNumber,
	(lineNumber) => {
		codemirror?.setOption('lineNumbers', lineNumber);
	},
);

function fillTemplate() {
	if (props.type === 'json' && props.template) {
		try {
			emit('input', JSON.parse(props.template));
		} finally {
			// Do nothing
		}
	} else {
		emit('input', props.template);
	}
}

function isInterpolation(value: any) {
	return typeof value === 'string' && value.match(INTERPOLATION_REGEX);
}

// component-specs EditorFrame and ICON_BTN.
const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
const ICON_BTN = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 hover:bg-gray-100 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:text-brand-400 dark:hover:bg-white/5 dark:hover:text-brand-300 ${FOCUS}`;
</script>

<template>
	<div
		v-bind="$attrs"
		ref="frameEl"
		class="input-code bo-codemirror relative w-full resize-y overflow-hidden rounded-lg border shadow-theme-xs"
		:class="[
			{ disabled, 'non-editable': nonEditable },
			disabled
				? 'border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/[0.03]'
				: a11y?.invalid
					? 'border-error-600 bg-transparent focus-within:border-error-600 focus-within:ring-3 focus-within:ring-error-500/10 dark:border-error-400 dark:bg-gray-900'
					: 'border-gray-300 bg-transparent focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:focus-within:border-brand-400',
		]"
		dir="ltr"
	>
		<div ref="codemirrorEl" class="h-full"></div>

		<template v-if="!nonEditable && template">
			<button
				v-if="disabled"
				type="button"
				class="fill-template absolute end-2 top-2 z-4"
				:class="ICON_BTN"
				disabled
				:aria-label="$t('fill_template')"
			>
				<BoIcon name="playlist_add" size="sm" />
			</button>
			<BoTooltip v-else :text="$t('fill_template')" side="left">
				<button
					type="button"
					class="fill-template absolute end-2 top-2 z-4"
					:class="ICON_BTN"
					:aria-label="$t('fill_template')"
					@click="fillTemplate"
				>
					<BoIcon name="playlist_add" size="sm" />
				</button>
			</BoTooltip>
		</template>
	</div>
	<p
		v-if="showsHint"
		:id="hintId"
		class="input-code-hint mt-1 mb-0 block text-theme-xs text-gray-500 dark:text-gray-400"
	>
		{{ $t('code_editor_leave_hint') }}
	</p>
</template>

<style>
/*
 * An empty editor keeps the DR min height (--input-height-md, _codemirror.scss:360). Unlayered like the 2.625rem rule of
 * codemirror-theme.css, which outranks a Tailwind utility in @layer utilities.
 */
.input-code.bo-codemirror .CodeMirror-scroll {
	min-height: 9.4375rem;
}

/* resize-y: the frame never gets lower than the editor, and once dragged (a height) the editor fills it. */
.input-code.bo-codemirror {
	min-height: calc(9.4375rem + 2px);
}

.input-code.bo-codemirror .CodeMirror {
	height: 100%;
}
</style>
