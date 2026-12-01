<!-- Backoffice (spec 035, FR-040..FR-045, recipe Q-52): the password rules checklist under a password input. DR has no
counterpart. Not a live region (no reading on every key): the input lists the `ul` in aria-describedby and the state of
each line is its sr-only text, never the color alone. -->
<script setup lang="ts">
import { computed } from 'vue';
import { passwordRuleText } from '../utils/password-rule-errors.ts';
import { type PasswordRules, passwordRuleLines, type RuleState } from '../utils/password-rules.ts';
import BoIcon from './BoIcon.vue';

const props = defineProps<{
	/** The answer of `GET /backoffice/users/:pk/password-rules`; null draws nothing. */
	rules: PasswordRules | null;
	password: string | null | undefined;
	id: string;
}>();

const lines = computed(() => (props.rules ? passwordRuleLines(props.password ?? '', props.rules) : []));

const ICONS: Record<Exclude<RuleState, 'info'>, string> = {
	met: 'check_circle',
	unmet: 'radio_button_unchecked',
	on_save: 'schedule',
};
</script>

<template>
	<div v-if="lines.length > 0" class="mt-1.5" data-password-rules>
		<p class="text-theme-xs font-medium text-gray-500 dark:text-gray-400">{{ $t('password_rules') }}</p>
		<ul :id class="mt-1 space-y-1">
			<li
				v-for="(line, index) in lines"
				:key="index"
				:data-state="line.state"
				class="flex items-start gap-1.5 text-theme-xs"
				:class="line.state === 'met' ? 'text-success-700 dark:text-success-400' : 'text-gray-500 dark:text-gray-400'"
			>
				<span v-if="line.state === 'info'" class="size-4 shrink-0" aria-hidden="true" />
				<BoIcon v-else :name="ICONS[line.state]" size="sm" class="shrink-0 [font-size:1rem]!" />
				<span>
					{{ passwordRuleText(line) }}
					<span v-if="line.state !== 'info'" class="sr-only">({{ $t(`password_rule_${line.state}`) }})</span>
				</span>
			</li>
		</ul>
	</div>
</template>
