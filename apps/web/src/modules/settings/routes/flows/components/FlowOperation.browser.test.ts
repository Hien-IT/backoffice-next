// The trigger tile (recipe Q-30) has a footer, which left too little room: the title was squeezed to half a line in view
// mode and to nothing in edit mode (found on the guide picture flows-1).
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, expect, test } from 'vitest';
import { i18n } from '../../../../../lang/index.ts';
import '../../../../../styles/index.css';
import FlowOperation from './FlowOperation.vue';

enableAutoUnmount(afterEach);

const options = { type: 'action', scope: ['items.update'], collections: ['products'] };
const panel = { id: '$trigger', type: 'event', panel_name: 'Trigger', x: 1, y: 1, width: 14, height: 14, options };

test.each([false, true])('the event trigger fits its tile, title included (edit mode %s)', (editMode) => {
	const wrapper = mount(FlowOperation, {
		props: { panel, type: 'trigger', editMode, flow: { id: 'f', status: 'active' } as never, panelsToBeDeleted: [] },
		global: { plugins: [i18n] },
		attrs: { style: 'width: 252px; height: 252px' },
		attachTo: document.body,
	});
	const title = wrapper.get<HTMLElement>('[data-panel-title]').element;
	const body = title.parentElement!;

	expect(title.textContent).toContain('Event Hook');
	expect(title.clientHeight).toBeGreaterThanOrEqual(title.scrollHeight);
	expect(body.scrollHeight).toBe(body.clientHeight);
});
