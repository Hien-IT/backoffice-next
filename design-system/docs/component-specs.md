# Component specifications

Vue 3 + Reka UI + Tailwind CSS 4 with the TailAdmin theme (`tokens/theme.css`). The recipes below are **final**: copy
them as they are. They start from the TailAdmin Vue sources (commit `6d5a365`, MIT, see `../LICENSE-TailAdmin.md`; the
source file is named for each component) with the owner decisions of 2026-10-15 applied (`migration-guide.md`,
Decisions): every text pair reaches 4.5:1, every focus indicator reaches 3:1 (control borders
follow TailAdmin since C-2 was lifted, 2026-10-22), and every interactive
element has the focus-visible recipe. "Changed" lines say what differs from TailAdmin so reviewers do not "fix" it back.

## Conventions

- Vue 3 SFC with `<script setup lang="ts">`; typed `defineProps` / `defineEmits`.
- Interactive behaviour comes from Reka UI primitives (Select, Checkbox, Switch, DropdownMenu, Dialog, Tooltip, Popover
  ...). TailAdmin's hand-made versions (hidden `sr-only` checkbox + styled div, `v-if` dropdown with click-outside,
  `fixed` div modal) are visual references only. Check exports against the installed `reka-ui` (2.8.2 at the time of
  writing).
- Form components: `modelValue` / `update:modelValue`.
- States, where they apply: default, hover, focus-visible, active/checked, disabled, invalid (error), loading, empty.
- Keyboard: every action works without a mouse; order follows the visual order; Esc closes overlays.
- Labels: every control has a visible `<label for>` (or `aria-labelledby`); hint and error text are linked with
  `aria-describedby`; invalid controls get `aria-invalid="true"`; required fields get `required` / `aria-required` and
  the visible `*` is `aria-hidden`.
- Never convey state by color alone: status, validation and selection also have text or an icon shape.
- Theme classes only (README, Rules). Every recipe includes its `dark:` classes.
- Disabled controls are exempt from contrast (WCAG). Light disabled fields are `border-gray-200 bg-gray-100` (owner
  2026-12-11: the TailAdmin `border-gray-100 bg-gray-50` vanished on a white popup or card); dark keeps the TailAdmin colors.
- TailAdmin writes `dark:bg-dark-900` and `hover:text-dark-900`: not theme colors, no effect. Do not copy them.
- Global CSS that styles classes the app's own templates also carry goes in a layer below `utilities` (the Material
  Symbols font rule in `base`, the shim `.type-*` / `.form-grid` in `components`): unlayered CSS beats every utility, so
  `hidden` on an icon did nothing (2026-10-23). Third-party CSS for the library's own elements stays as shipped.
- Scroll areas use the utility `custom-scrollbar` (`theme.css`): 6px, thumb `gray-200`, in dark `gray-700`, the corner
  between two scrollbars transparent. Changed 2026-12-24: TailAdmin's `dark:bg-gray-700` on the
  `::-webkit-scrollbar-thumb` itself never matches in chromium, so the thumb stayed `gray-200` in dark. A dark color of a
  scrollbar goes in `@variant dark` on the element, around the pseudo-element.
- Surfaces that content scrolls under (the CodeMirror gutter) use an opaque background in dark mode, not a
  `white/[0.03]` tint.

### Touch area (D-243, owner 2026-12-24)

On a touch screen (`@media (pointer: coarse)`, `styles/base.css`) a small control answers to a finger beside it through
an invisible `::after`; its size and look stay. The rule reads the size classes of the recipes, so a new button needs
nothing:

| Control                                                         | Answers on                       |
| --------------------------------------------------------------- | -------------------------------- |
| Button or link `size-8` / `h-8 w-8`, `size-6` / `h-6 w-6`       | 40px                             |
| `size-7` / `h-7 w-7`, `size-5`                                  | 36px                             |
| `size-4`                                                        | 32px                             |
| Checkbox, radio                                                 | 32px, in a table cell 40px       |
| Text button in a taller row (table header, chip): add `touch-y` | 12px above and below, same width |

- A control right after another control does not reach over it (its start side is 0).
- `absolute` on the button keeps working; a button with its own `::after` needs another way.
- What shows on hover only (card menu, card checkbox, bookmark menu, folder menu) also has `pointer-coarse:opacity-100`.
- Not covered: the 18 x 16px steps of a number field (type the number instead).

### Focus-visible recipe (all interactive elements)

`FOCUS` below means:

```text
focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400
```

Error controls use `FOCUS_ERROR`:

```text
focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error-600 dark:focus-visible:outline-error-400
```

brand-500 is ≥ 4.63:1 on white and gray-50, brand-400 ≥ 5.12:1 on gray-900, gray-800 and gray-dark. The `menu-item` and
`menu-dropdown-item` utilities in `theme.css` already include `FOCUS`. Text inputs also get `focus:outline-hidden` so
mouse focus shows only the border change. Measured in chromium 2026-12-10 (BoInput, BoTextarea): `focus:outline-hidden`
sets `--tw-outline-style: none`, so `FOCUS` draws no outline on a `FIELD` at all, with the keyboard too; its focus is
the brand border and ring.

Frame controls (a bordered frame around a bare input: the `input` interface, the shim `v-input`) have no
`outline-hidden` on the frame, so its outline does show. It sits on the border:
`has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-1`, one 2px line (owner 2026-12-10;
with `outline-offset-2` the focused field showed two lines, the brand border and the outline).

### Shared form classes

`FIELD` (input, select trigger, textarea):

```text
w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-500 focus:border-brand-500 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 FOCUS dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-400 dark:focus:border-brand-400
```

- `FIELD_INVALID` (replaces the border/focus/FOCUS part):
  `border-error-600 focus:border-error-600 focus:ring-error-500/10 FOCUS_ERROR dark:border-error-400 dark:focus:border-error-400`
- `FIELD_VALID`:
  `border-success-600 focus:border-success-600 focus:ring-success-500/10 dark:border-success-400 dark:focus:border-success-400`
  (+ `FOCUS`)
- `FIELD_DISABLED`:
  `disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-500 disabled:placeholder:text-gray-300 dark:disabled:border-gray-800 dark:disabled:bg-white/[0.03] dark:disabled:placeholder:text-white/15`
- Label: `mb-1.5 block text-sm font-semibold text-gray-800 dark:text-white/90`; disabled label
  `text-gray-300 dark:text-white/15`. Changed from TailAdmin (owner, 2026-10-17, feature 017): a field label is semibold
  gray-800 and an option label (Checkbox, Radio, Toggle, CheckboxTree row) normal gray-700 / dark gray-300, so a field
  and its choices read apart (TailAdmin gives both `font-medium text-gray-700 dark:text-gray-400`; Directus also sets
  the field label above its options).
- Required mark: `<span class="text-error-600 dark:text-error-400" aria-hidden="true">*</span>` followed by
  `<span class="sr-only">` with `required`, in every form and in the Data Model field grid; never the Directus `star`
  icon, which reads as a rating or a favourite (owner, 2026-12-16)
- Hint: `mt-1.5 text-theme-xs text-gray-500 dark:text-gray-400`
- Error message: `mt-1.5 text-theme-xs text-error-600 dark:text-error-400`
- Success message: `mt-1.5 text-theme-xs text-success-700 dark:text-success-400`
- Border gray-300 / dark gray-700 as TailAdmin: C-2 lifted by the owner (2026-10-22), the boundary stays below 3:1
  (1.47:1 on white), accepted. Changed from TailAdmin: focus border brand-300/brand-800 → brand-500/brand-400;
  placeholder gray-400 / white/30 → gray-500 / gray-400; error and success text 500 → error-600 / success-700 (dark
  error-400 / success-400); invalid border error-300 → error-600; valid border success-300 → success-600.

## Tiers

- **Tier 1 (generic controls, this document):** Button, Input, Select, Checkbox, Toggle, Textarea, Badge, Alert,
  Dropdown menu, Modal, Avatar, Table, Card, Breadcrumb, Tooltip. Also Radio, Popover, Pagination (to specify when first
  needed, same rules).
- **Tier 2 (composed patterns):** app shell (`layout-patterns.md`), page header, filter bar, data table with
  sorting/selection/pagination, detail panel, form layout, empty and error pages, file upload.
- **Tier 3 (domain, Directus parity):** interfaces and displays per field type, layouts (table, cards, calendar, map
  ...), revisions and comments, flow editor, insights panels. These follow the Directus behaviour and are open questions
  in their feature spec when TailAdmin has no pattern.

## Tier 1 recipes

### Button (`ui/Button.vue`)

- Base: `inline-flex items-center justify-center gap-2 rounded-lg font-medium transition FOCUS`
- Sizes: `sm` → `px-4 py-3 text-sm`; `md` → `px-5 py-3.5 text-sm`; compact (modal footers) → `px-4 py-2.5 text-sm`
- Primary: `bg-brand-500 text-white shadow-theme-xs hover:bg-brand-600 disabled:bg-brand-300`
- Outline:
  `bg-white text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03] dark:hover:text-gray-300`
  (the label identifies the button, so its ring is not a required boundary)
- Danger (B-1): `bg-error-600 text-white shadow-theme-xs hover:bg-error-700 disabled:bg-error-300` + `FOCUS_ERROR`
  instead of `FOCUS` (white on error-600 4.83:1, on error-700 6.57:1)
- Status-colored solid buttons, if ever needed: only `bg-success-700`, `bg-warning-700`, `bg-blue-light-700` with white
  text (≥ 5.41:1); never the 500 shades with white text.
- Disabled: native `disabled` + `cursor-not-allowed opacity-50`
- Loading: disabled + `aria-busy="true"` + spinner (`animate-spin`, `aria-hidden`) before the kept label
- Icons: start/end icon in `span.flex.items-center`, `aria-hidden`; icon-only buttons need `aria-label`; default
  `type="button"`.

### Input (`forms/FormElements/DefaultInputs.vue`, `InputState.vue`)

- Input: `h-11 FIELD` (+ `FIELD_DISABLED`); invalid: `h-11` + `FIELD` with `FIELD_INVALID`; valid: with `FIELD_VALID`
- Below `md` the text of every `input`, `select` and `textarea` is 16px (`base.css`, D-243): iOS Safari is known to zoom
  the page in when a field with smaller text gets the focus (not checked on an iPhone here).
- State icon (error/success): `absolute end-3.5 top-1/2 -translate-y-1/2`, `text-error-600 dark:text-error-400` /
  `text-success-600 dark:text-success-400`, `aria-hidden` (the message carries the meaning); input gets `pe-10`
- Trailing button (password eye): input `pe-11`; `<button type="button" aria-label="Show password" aria-pressed>` with
  `absolute end-4 top-1/2 -translate-y-1/2 rounded text-gray-500 dark:text-gray-400 FOCUS`
- Search (header): `h-11 FIELD ps-12 pe-14 xl:w-[430px]` with a `sr-only` label; leading icon
  `text-gray-500 dark:text-gray-400`.
- Clear button of a search field (D-169, owner 2026-10-23; `BoSearchClear`): every search field with text (`BoInput`
  `type="search"`, the search inputs of the select dropdown, icon picker and checkbox tree; `SearchInput` has its own)
  gets an X at the end, `absolute end-1.5 top-1/2 h-7 w-7 -translate-y-1/2 rounded-md text-gray-500
  hover:bg-gray-100 hover:text-gray-700 FOCUS` (dark `text-gray-400 hover:bg-white/5 hover:text-gray-300`),
  `aria-label` `clear_value`, input `pe-10`; a click empties the field and focuses it again (mousedown keeps the
  focus, so a popover or select stays open). Hidden when empty, disabled or read-only. Directus has none.
  A leading icon placed by the caller over a search `BoInput` takes `z-1`: the input sits in a `relative` box that
  would paint over it (the Marketplace filter).

### Select (`forms/FormElements/SelectInput.vue`, example `components/SelectField.vue`)

- Reka `SelectRoot` / `SelectTrigger` / `SelectValue` / `SelectPortal` / `SelectContent` / `SelectViewport` /
  `SelectItem` / `SelectItemText` / `SelectItemIndicator`
- Trigger:
  `flex h-11 items-center justify-between gap-2 text-start FIELD data-[placeholder]:text-gray-500 dark:data-[placeholder]:text-gray-400`
  (+ `FIELD_INVALID` / `FIELD_DISABLED`); chevron 20px `text-gray-500 dark:text-gray-400`, `aria-hidden`
- Content:
  `z-99999 min-w-(--reka-select-trigger-width) max-h-(--reka-select-content-available-height) overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800`,
  `position="popper"`, `side-offset` 4; viewport `custom-scrollbar`
- Item:
  `relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-theme-sm font-medium text-gray-700 outline-hidden data-[highlighted]:bg-gray-100 data-[state=checked]:bg-brand-50 data-[state=checked]:text-brand-600 data-[disabled]:pointer-events-none data-[disabled]:text-gray-300 dark:text-gray-300 dark:data-[highlighted]:bg-white/5 dark:data-[state=checked]:bg-brand-500/10 dark:data-[state=checked]:text-brand-400 dark:data-[disabled]:text-white/15`;
  checked item shows a check icon (`SelectItemIndicator`)
- Empty: `px-3 py-2 text-theme-sm text-gray-500 dark:text-gray-400` "No options".
- Hint: attributes the caller sets go on the wrapping `div`; a hint line under the control is linked to the trigger with
  the prop `describedBy` (ids, like `ariaDescribedby` of BoCombobox), also when the select is disabled (the lock reason
  of Q-59). Tests: `components/BoSelect.test.ts`.
- Choices of `select-dropdown` as the Directus v-select (2026-10-23/24): a choice whose value is `null` (the appearance
  "Default (Sync with Project)") shows its text when the value is `null` and maps to a Reka value of its own (Reka items
  cannot be `null` or `''`); a `{ divider: true }` choice is a `SelectSeparator` `my-1 h-px bg-gray-200 dark:bg-gray-800`,
  never an item or the selected text; a choice with `disabled: true` is a disabled item (the metric panel "Average" on
  a field that is not a number). Tests: `interfaces/select-dropdown/SelectDropdown.test.ts`.

### Checkbox (`forms/FormElements/CheckboxInput.vue`)

- Reka `CheckboxRoot` + `CheckboxIndicator`; label row
  `flex items-center gap-3 text-sm font-normal text-gray-700 cursor-pointer select-none dark:text-gray-300` (option
  label, see Label)
- Box:
  `flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.25px] border-gray-300 bg-transparent hover:border-brand-500 FOCUS data-[state=checked]:border-brand-500 data-[state=checked]:bg-brand-500 data-[state=indeterminate]:border-brand-500 data-[state=indeterminate]:bg-brand-500 dark:border-gray-700 dark:hover:border-brand-400`
- Indicator: white check (14px, stroke 1.94) or a dash for indeterminate, `text-white`
- Invalid: box `border-error-600 dark:border-error-400` + `FOCUS_ERROR`, message linked
- Disabled: label `text-gray-300 dark:text-gray-700`; box
  `data-[disabled]:border-gray-200 data-[disabled]:bg-transparent dark:data-[disabled]:border-gray-800`, check
  `text-gray-200 dark:text-gray-800`
- Unchecked border gray-300 / gray-700 as TailAdmin (C-2 lifted, owner 2026-10-22; below 3:1, accepted).

### Toggle (`forms/FormElements/ToggleSwitch.vue`)

- Reka `SwitchRoot` (`role="switch"`) + `SwitchThumb`; label row
  `flex cursor-pointer select-none items-center gap-3 text-sm font-normal text-gray-700 dark:text-gray-300` (option
  label, see Label)
- Track:
  `relative inline-flex h-6 w-11 shrink-0 rounded-full bg-gray-200 data-[state=checked]:bg-brand-500 FOCUS dark:bg-white/10 dark:data-[state=checked]:bg-brand-500`
- Thumb:
  `block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow-theme-sm transition-transform duration-300 ease-linear data-[state=checked]:translate-x-[22px] rtl:-translate-x-0.5 rtl:data-[state=checked]:-translate-x-[22px] motion-reduce:transition-none`
  (top offset via `items-center` on the track)
- Disabled: label `text-gray-400`; track `data-[disabled]:bg-gray-100 dark:data-[disabled]:bg-gray-800` (checked keeps
  `bg-brand-500` with `opacity-50`), thumb `data-[disabled]:bg-gray-50`
- Off track gray-200 / white/10 as TailAdmin (C-2 lifted, owner 2026-10-22; below 3:1, accepted). The gray-700
  "neutral" variant is not used.

### Textarea (`forms/FormElements/TextArea.vue`)

- `FIELD` without `h-11`, `rows="6"`, plus `FIELD_INVALID` / `FIELD_DISABLED`, same label/hint/error lines.

### Badge (`ui/Badge.vue`, `tables/basic-tables/BasicTableOne.vue`)

- Base: `inline-flex items-center justify-center gap-1 rounded-full px-2.5 py-0.5 font-medium`; sizes `sm` →
  `text-theme-xs`, `md` → `text-sm` (TailAdmin `capitalize` dropped: labels come translated)

| Color   | Light                                                                                     | Solid                                                       |
| ------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| primary | `bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400`                     | `bg-brand-500 text-white`                                   |
| success | `bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400`             | `bg-success-700 text-white`                                 |
| error   | `bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400`                     | `bg-error-600 text-white`                                   |
| warning | `bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400`             | `bg-warning-700 text-white`                                 |
| info    | `bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400` | `bg-blue-light-700 text-white`                              |
| light   | `bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80`                            | `bg-gray-500 text-white dark:bg-white/5 dark:text-white/80` |
| dark    | `bg-gray-500 text-white dark:bg-white/5 dark:text-white`                                  | `bg-gray-700 text-white`                                    |

- Status badges add an icon shape per status and keep a visible text label (example `components/StatusBadge.vue`); not a
  live region.
- Changed from TailAdmin: light text -500/-600 → -700 (brand → 600), dark text → -400 (warning was orange-400), solid
  success/warning/info 500 → 700, solid error 500 → 600, solid light gray-400 → gray-500.

### Alert (`ui/Alert.vue`)

- Container: `rounded-xl border p-4`; layout `flex items-start gap-3`; icon wrapper `-mt-0.5`, `aria-hidden`. In a form
  field (`[data-interface]` of BoForm) `in-[[data-interface]]:min-h-11 in-[[data-interface]]:px-3.5 in-[[data-interface]]:py-2.5`:
  a one-line notice is as high as an input (h-11), like the Directus v-notice, so it lines up with the field beside it
  (D-178, owner 2026-10-24)
- success `border-success-500 bg-success-50 dark:border-success-500/30 dark:bg-success-500/15`, icon
  `text-success-600 dark:text-success-500`
- error `border-error-500 bg-error-50 dark:border-error-500/30 dark:bg-error-500/15`, icon
  `text-error-600 dark:text-error-500`
- warning `border-warning-500 bg-warning-50 dark:border-warning-500/30 dark:bg-warning-500/15`, icon
  `text-warning-600 dark:text-warning-500`
- info `border-blue-light-500 bg-blue-light-50 dark:border-blue-light-500/30 dark:bg-blue-light-500/15`, icon
  `text-blue-light-600 dark:text-blue-light-500`
- normal (Directus v-notice `normal`) `border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.03]`, icon
  `text-gray-500 dark:text-gray-400`; no role (static note). `BoNotice` takes a custom `icon`.
- Title `mb-1 text-sm font-semibold text-gray-800 dark:text-white/90`; message
  `text-sm text-gray-500 dark:text-gray-400`; link
  `mt-3 inline-block rounded text-sm font-medium text-gray-700 underline dark:text-gray-300 FOCUS`
- Each variant has its own icon shape. `role="alert"` for errors raised by an action, `role="status"` for confirmations,
  nothing for static notes; optional dismiss button (icon-only, `aria-label`, `FOCUS`).
- Changed from TailAdmin: light icons 500 → 600 (3:1 on the tint), link gray-500 → gray-700.

### Dropdown menu (`common/DropdownMenu.vue`, `layout/header/UserMenu.vue`)

- Reka `DropdownMenuRoot` / `Trigger` / `Portal` / `Content` / `Item` / `Separator` / `Label`
- Icon trigger: `rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 FOCUS` +
  `aria-label`
- Content:
  `z-99999 min-w-40 space-y-1 rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800`
  (user menu: `w-[260px] p-3`)
- Dark surface (owner 2026-12-11): every floating surface (select, menu, popover, panel) is `gray-800` with a `gray-700`
  border, and dividers inside it are `gray-700`. The TailAdmin `gray-dark` + `gray-800` border matched the dark card
  (`white/[0.03]` on gray-900, #192130) and the menu could not be told from the form under it. Checked tints are
  `brand-500/10` (brand-400 text 4.68:1; at /15 it is 4.44:1 on gray-800) and the hovered calendar today is `brand-300`.
- Item:
  `flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-start text-theme-sm font-medium text-gray-700 outline-hidden data-[highlighted]:bg-gray-100 data-[highlighted]:text-gray-800 data-[disabled]:pointer-events-none data-[disabled]:text-gray-300 dark:text-gray-400 dark:data-[highlighted]:bg-white/5 dark:data-[highlighted]:text-gray-300`;
  item icon `text-gray-500 dark:text-gray-400`, `aria-hidden`
- `BoMenu` items: `to` (router link), `href` (new tab, `rel="noopener noreferrer"`), `disabled`, `loading` (spinner in
  place of the text, text kept for screen readers); dark disabled text `dark:data-[disabled]:text-white/15`.
- `BoMenu` `searchable` (owner 2026-11-12, D-213; the Related Collection menu of the field detail): above 10 items a sticky
  search row at the top of the content (the select dropdown search input `h-9` + `BoSearchClear`), focused on open; it
  filters on the item text, hides the dividers while filtering and shows `no_results` when nothing matches.
- Separator: `my-1 border-t border-gray-200 dark:border-gray-800`; label:
  `px-3 py-1 text-theme-xs text-gray-500 dark:text-gray-400`
- Changed from TailAdmin: `shadow-lg` → `shadow-theme-lg`; item text gray-500 `text-theme-xs` → gray-700 `text-theme-sm`
  (user menu recipe); keyboard highlight via `data-[highlighted]`.

### Modal (`ui/Modal.vue`, `profile/PersonalInfoCard.vue`)

- Reka `DialogRoot` / `DialogPortal` / `DialogOverlay` / `DialogContent` / `DialogTitle` / `DialogDescription` /
  `DialogClose`
- Overlay: `fixed inset-0 z-99999 bg-gray-900/40 backdrop-blur-[2px] dark:bg-gray-950/60` (016: the TailAdmin
  `bg-gray-400/50 backdrop-blur-[32px]` hid the page too much; the dark panel gets `dark:border dark:border-gray-800`)
- Content:
  `fixed left-1/2 top-1/2 z-99999 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[700px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white p-4 no-scrollbar lg:p-11 dark:bg-gray-900`
- Close:
  `absolute end-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:bg-white/[0.05] dark:text-gray-400 dark:hover:bg-white/[0.07] dark:hover:text-gray-300 FOCUS` +
  `aria-label="Close"`
- Title `mb-2 pe-14 text-2xl font-semibold text-gray-800 dark:text-white/90`; description
  `mb-6 text-sm text-gray-500 lg:mb-7 dark:text-gray-400`; body `custom-scrollbar overflow-y-auto p-2`; footer
  `mt-6 flex items-center gap-3 px-2 lg:justify-end` with an outline and a primary (or danger) compact button
- Focus trap, Esc, focus return and scroll lock come from Reka. A modal opened from a menu item returns the focus to
  that menu's trigger (BoDialog records it on open; Reka would record the menu item, gone on close; 013 D-197).
- A description with markup (the "old → new" line of Q-59) goes in the BoDialog `description` slot: the same
  `DialogDescription` classes as a `div`, still the accessible description of the dialog.
- Changed from TailAdmin: close icon gray-400 → gray-500.

### Avatar (`ui/Avatar.vue`)

- `relative shrink-0 rounded-full`; sizes xsmall `h-6 w-6`, small `h-8 w-8`, medium `h-10 w-10`, large `h-12 w-12`,
  xlarge `h-14 w-14`, xxlarge `h-16 w-16`; image `h-full w-full object-cover rounded-full`
- Fallback (B-2, no image or load error):
  `flex items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400` with the
  Material Symbols `account_circle` icon (`aria-hidden`, font size about 80 % of the avatar)
- `alt` = user name, or `alt=""` when the name is shown next to it
- Status dot: `absolute bottom-0 end-0 rounded-full border-[1.5px] border-white dark:border-gray-900`, sizes
  `h-1.5`…`h-4`; online `bg-success-500`, offline `bg-error-400`, busy `bg-warning-500`, with a `sr-only` text
  ("Online") next to it.

### Table (`tables/basic-tables/BasicTableOne.vue`)

- Frame: `overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`;
  scroller `max-w-full overflow-x-auto custom-scrollbar`; `table.min-w-full` + `<caption class="sr-only">`
- Header row: `border-b border-gray-200 dark:border-gray-700`;
  `<th scope="col" class="px-5 py-3 text-start text-theme-xs font-medium text-gray-500 sm:px-6 dark:text-gray-400">`;
  sortable header content is a `<button class="inline-flex items-center gap-1 rounded FOCUS">` with `aria-sort` on the
  `th`
- Body: `divide-y divide-gray-200 dark:divide-gray-700`; row
  `border-t border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.03]` (B-1 row hover); cell
  `px-5 py-4 sm:px-6`
- Text: primary `block text-theme-sm font-medium text-gray-800 dark:text-white/90`, secondary
  `block text-theme-xs text-gray-500 dark:text-gray-400`, other cells `text-theme-sm text-gray-500 dark:text-gray-400`
- Clickable rows: the row action is a real link or button in the first cell (with `FOCUS`), not a click handler on `tr`
  only
- Empty: one row, `td colspan` all, `px-5 py-10 text-center text-theme-sm text-gray-500 dark:text-gray-400`; loading:
  `aria-busy="true"` on the table.

### Card (`common/ComponentCard.vue`)

- Container: `rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`
- Header: `px-6 py-5`; title `text-base font-medium text-gray-800 dark:text-white/90`; description
  `mt-1 text-sm text-gray-500 dark:text-gray-400`
- Body: `border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800`, content `space-y-5`
- Form cards (Backoffice, D-150; page forms, layout-patterns §8 Form card): one Card per divider section; the first
  has no header (body `p-4 sm:p-6`, no `border-t`), the others take the divider title and icon as the header.
- Blank/empty page card (`views/Pages/BlankPage.vue`):
  `rounded-2xl border border-gray-200 bg-white px-5 py-7 xl:px-10 xl:py-12 dark:border-gray-800 dark:bg-white/[0.03]`.

### Breadcrumb (`common/PageBreadcrumb.vue`)

- Wrapper `mb-6 flex flex-wrap items-center justify-between gap-3`; page title
  `h1.text-xl.font-semibold.text-gray-800 dark:text-white/90` (TailAdmin uses `h2`)
- `<nav aria-label="Breadcrumb"><ol class="flex items-center gap-1.5">`; link
  `inline-flex items-center gap-1.5 rounded text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 FOCUS`;
  separator chevron `aria-hidden`; current item `text-sm text-gray-800 dark:text-white/90` with `aria-current="page"`.
- Not shown in the page header since 016 D-101 (owner, 2026-10-17): the title row (back button, icon, h1) stays; the
  recipe is kept for when the breadcrumb comes back.

### Tooltip (not in TailAdmin)

TailAdmin Vue has no tooltip component; the theme only defines `--shadow-tooltip`.

- Reka `TooltipProvider` (once in the app) / `TooltipRoot` / `TooltipTrigger` / `TooltipPortal` / `TooltipContent` /
  `TooltipArrow`
- Content:
  `z-99999 max-w-xs rounded-lg bg-gray-900 px-3 py-2 text-theme-xs font-medium text-white shadow-tooltip dark:bg-gray-800 dark:text-white/90`
  (17.75:1 / 12.16:1)
- Arrow: `fill-gray-900 dark:fill-gray-800`
- Opens on hover and keyboard focus, Esc closes; never the only place for essential information or interactive content.

## Tier 3 recipes, 013, duyệt 2026-10-15

**Draft (nháp, 013).** Written for feature 013 (spec Q-1 to Q-12, FR-093) before the code, then updated to the code as
built (T098): each recipe states the classes, states, ARIA and keyboard of the component it names
(`apps/web/src/components/`, `interfaces/`, `displays/`). "Deviation" lines say where the code differs from the first
draft, with the reason; "Open" lines are questions for the design owner. The design owner reviews them before 013 closes
(`qa/handoff-checklist.md`; review checklist `specs/013-interfaces-displays/design-review/README.md`); a review only
changes recipes and classes. They are built from the Tier 1 recipes and constants above (`FIELD`, `FIELD_INVALID`,
`FIELD_DISABLED`, `FOCUS`, `FOCUS_ERROR`, Label, Hint, Error message). New color pairs are rows marked "013" in the
contrast table of `migration-guide.md`. Behaviour and logic come from the Directus component named in each recipe; only
the markup and classes are ours. Colors that come from data (choice colors, chip colors, color values, header colors)
are applied with `style`, never classes; axe `color-contrast` findings on such elements are the accepted Q-C exception
of `apps/web/src/components/form/a11y.browser.test.ts`. Form grid and drawer: `layout-patterns.md` §8.

Shared parts (each component declares the constants it uses locally; there is no shared class module):

- `POPOVER` (panel of popover pickers): Reka `PopoverRoot` / `PopoverTrigger` / `PopoverPortal` / `PopoverContent`
  (`side-offset` 4, `align="start"`, `collision-padding` 8),
  `z-99999 max-h-(--reka-popover-content-available-height) overflow-y-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg custom-scrollbar dark:border-gray-700 dark:bg-gray-800`.
  Focus moves into the content, Esc and outside click close, focus returns to the trigger (Reka). Where Reka's auto
  focus lands on the popper wrapper (no `tabindex`), the component focuses the `[role="dialog"]` content itself
  (ItemsMenu, UserPopover). Used by Datetime, ColorPicker, IconPicker, UserPopover, ItemsMenu and the markdown table
  popover. This is the Tier 1 Popover.
- `ICON_BTN` (icon-only button inside fields, chips, rows, toolbars):
  `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300 FOCUS`,
  `type="button"`, `aria-label`, icon `sm` (20px) `aria-hidden`. Variants: destructive hover
  `hover:text-error-600 dark:hover:text-error-400` (BoRemove, clear of a tags variable); `h-6 w-6` in the field label
  row.
- `SPINNER`: Material Symbols `progress_activity`,
  `animate-spin text-gray-500 motion-reduce:animate-none dark:text-gray-400`, `aria-hidden`; the busy element gets
  `aria-busy="true"` and the text says what loads (Combobox, MultiSelect, UserPopover).
- `PROGRESS` (`BoProgressLinear`): `role="progressbar"`, `aria-valuemin` 0, `aria-valuemax` 100, `aria-valuenow` (none
  when indeterminate), `aria-label`; track `relative h-1 w-full overflow-hidden bg-gray-100 dark:bg-white/5`, bar
  `h-full bg-brand-500 dark:bg-brand-400` with the width by `style`; indeterminate = a 40 % bar sliding (keyframes).
  `BoProgressCircular` (indeterminate, `aria-label`) for the map.
- `ERROR_MSG` (error line of a Tier 3 control used on its own with an `error` prop):
  `mt-1.5 flex items-center gap-1 text-theme-xs text-error-600 dark:text-error-400`, `role="alert"`, `error` icon (sm)
  before the text. Inside a form the control only gets `invalid` and the ids; the error line is FormField's (Field label
  row).
- Motion: every `transition*` gets `motion-reduce:transition-none`, every `animate-*` gets `motion-reduce:animate-none`;
  `styles/base.css` also sets transition and animation durations to 0 under `prefers-reduced-motion: reduce`.

### Radio (`BoRadio`, Reka RadioGroup; Directus `select-radio`)

- Built: `components/BoRadio.vue`; allowOther row in `interfaces/select-radio/SelectRadio.vue`.
- Reka `RadioGroupRoot` / `RadioGroupItem` / `RadioGroupIndicator`; the root is labelled by the field label
  (`aria-labelledby`), hint and error by `aria-describedby`, and gets `aria-required` / `aria-invalid`; each item text
  is a `<label for>` of its item.
- Layout: `grid gap-x-6 gap-y-3` + `grid-cols-1`, or `grid-cols-1 sm:grid-cols-2` / `-3` / `-4` from the Directus
  `getMinimalGridClass` (longest label).
- Row: `flex items-center gap-3 text-sm font-normal select-none text-gray-700 dark:text-gray-300` (disabled
  `text-gray-300 dark:text-gray-700`); item:
  `flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.25px] bg-transparent border-gray-300 hover:border-brand-500 FOCUS data-[state=checked]:border-brand-500 data-[state=checked]:bg-brand-500 data-[disabled]:cursor-not-allowed data-[disabled]:border-gray-200 dark:border-gray-700 dark:hover:border-brand-400 dark:data-[disabled]:border-gray-800`;
  indicator `block h-2 w-2 rounded-full bg-white`.
- Custom icons (Directus `iconOn` / `iconOff` other than the radio defaults): the item is the icon only,
  `inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-500 data-[state=checked]:text-brand-500 dark:text-gray-400 dark:data-[state=checked]:text-brand-400 FOCUS`
  (checked and unchecked differ by icon shape).
- Data color: the field `color` option (one color per field, as Directus) sets the checked border and fill (or the icon
  color) by `style`.
- Invalid: item `border-error-600 dark:border-error-400` + `FOCUS_ERROR`; `ERROR_MSG`.
- allowOther (Directus markup, in SelectRadio): a row under the grid
  `flex h-11 w-full items-center gap-2 rounded-lg border px-2 focus-within:ring-3 focus-within:ring-brand-500/10`: empty
  `border-dashed border-gray-300 dark:border-gray-700`; text typed but not selected
  `border-transparent bg-gray-100 dark:bg-white/5`; selected
  `border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15` (data color on the border); a round icon
  button (`add`, else `iconOn` / `iconOff`; `aria-label` "Other", `aria-pressed`; `text-brand-500 dark:text-brand-400`
  when selected, else gray-500 / gray-400; `FOCUS`) selects the typed value; the borderless input (`aria-label` and
  placeholder "Other",
  `text-sm text-gray-800 placeholder:text-gray-500 dark:text-white/90 dark:placeholder:text-gray-400`) sets it on
  change.
- Deviation: the "other" row is a toggle button plus an input, not a Reka radio item (Directus markup; a Reka radio item
  cannot hold an input), so arrows do not reach it; Tab does.
- Empty choices: Notice info `no_options_available`; wrong choices option: Notice warning.
- Keyboard (Reka): Tab enters at the checked (or first) item, arrows move and check, Space checks.

### Combobox (`BoCombobox`; Directus `input-autocomplete-api`, `select-dropdown` with search / allowOther)

- Built: `components/BoCombobox.vue`; used by `select-dropdown` and `input-autocomplete-api`.
- Reka `ComboboxRoot` / `ComboboxAnchor` / `ComboboxInput` / `ComboboxTrigger` / `ComboboxPortal` / `ComboboxContent` /
  `ComboboxViewport` / `ComboboxItem` / `ComboboxItemIndicator` / `ComboboxEmpty`; `ignore-filter` when the results come
  from the API (Directus throttle/debounce logic kept); the typed text is emitted as `update:search`.
- Anchor `relative`; input `h-11 FIELD ps-4 pe-11` (+ `FIELD_INVALID` / `FIELD_DISABLED`).
- Chevron: `ComboboxTrigger` with the `ICON_BTN` classes without `FOCUS`, `absolute end-1.5 top-1/2 -translate-y-1/2`,
  `expand_more`, `aria-hidden="true"`. Deviation: not a Tab stop (Reka gives it `tabindex="-1"`; the input is the
  combobox and opens with the arrows), so it is hidden from assistive technology.
- Content: Select Content classes with `min-w-(--reka-combobox-trigger-width)` and
  `max-h-(--reka-combobox-content-available-height)`, `position="popper"`, `side-offset` 4, viewport `custom-scrollbar`;
  item: Select Item classes with a `check` `ComboboxItemIndicator`.
- Note rows (empty, loading): `flex items-center gap-2 px-3 py-2 text-theme-sm text-gray-500 dark:text-gray-400`; empty
  = `no_results`; loading = `SPINNER` + `loading`, content `aria-busy="true"`.
- allowOther: when the text matches no choice, a last item with an `add` icon and the typed text; same Item classes.
- Prepend (slot, else the selected item's `itemIcon` / `itemColor` like Directus v-select):
  `pointer-events-none absolute start-4` `text-gray-500 dark:text-gray-400`, input `ps-11`; color dot
  `h-3 w-3 shrink-0 rounded-full` with the color by `style`; item icons / dots in the list when allowOther is off.
- Append (slot, Directus `iconRight`): `pointer-events-none absolute end-11`, input `pe-20`.
- Form linking: own `<label for>` when `label` is set, else `id`, `aria-labelledby`, `aria-describedby` (merged with
  hint / error) and `aria-invalid` on the input; `ERROR_MSG`.
- Keyboard (Reka): typing filters, arrows open and move, Enter selects, Esc closes and keeps the text, Tab leaves;
  `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` come from Reka.

### MultiSelect (`BoMultiSelect`; Directus `select-multiple-dropdown`)

- Built: `components/BoMultiSelect.vue`; used by `select-multiple-dropdown`.
- Deviation: always Reka `ComboboxRoot multiple` with a search input inside the panel (the draft used `SelectRoot`
  without search): one component covers search, allowOther, allowNone and nonEditable.
- Trigger: the `ComboboxTrigger` is the focusable field (`tabindex="0"`, Down opens):
  `flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-lg border bg-transparent px-4 py-1.5 pe-10 text-start text-sm text-gray-800 shadow-theme-xs focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90`
  - the `FIELD` border/focus part (or `FIELD_INVALID`) + the `FIELD_DISABLED` colors; chevron `expand_more`
    `absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400`; placeholder
    `py-1 text-gray-500 dark:text-gray-400`.
- Values: below `previewThreshold` (default 3) selected values show as Chips (sm, no delete button: no interactive
  element inside the trigger); from the threshold the Directus text `item_count` ("N items") or `all_items` when all are
  selected. A value is removed by unchecking it in the list.
- Panel: Select Content classes; search `mb-2 h-9 FIELD px-3` (`aria-label` "Search", placeholder "Other" when
  allowOther).
- Item: Select Item classes + `group gap-3` with a Checkbox box at the start
  (`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.25px] border-gray-300 text-white group-data-[state=checked]:border-brand-500 group-data-[state=checked]:bg-brand-500 dark:border-gray-700`,
  `check` icon, `aria-hidden`; Reka sets `aria-selected`, `aria-multiselectable`); Space/Enter toggles and the list
  stays open; Esc closes.
- allowNone: a first item "Deselect all" (`close` icon), disabled while nothing is selected. allowOther: an `add` item
  with the typed text; selected values that are not choices stay listed so they can be unchecked. Empty:
  `no_options_available` (no choices) or `no_results` (search); loading as Combobox.
- Prepend slot: first item inside the trigger, `text-gray-500 dark:text-gray-400`. Form linking: `id`, `aria-labelledby`
  (label then trigger, so the value is read), `aria-describedby`, `aria-invalid` on the trigger; `ERROR_MSG`.
  `nonEditable` (Directus): the list still opens, even when disabled with a value; its items are disabled and the
  deselect / add rows are hidden.

### CheckboxGroup (`BoCheckboxGroup`; Directus `select-multiple-checkbox`)

- Built: `components/BoCheckboxGroup.vue`; used by `select-multiple-checkbox`.
- `role="group"` + `aria-labelledby` (field label, with the required mark) + `aria-describedby` (hint, error); rows and
  grid as Radio.
- Box: Checkbox recipe box + `cursor-pointer text-white` and a `check` indicator; custom `iconOn` / `iconOff`: the icon
  only (defaults `check_box` / `check_box_outline_blank`),
  `text-gray-500 data-[state=checked]:text-brand-500 dark:text-gray-400 dark:data-[state=checked]:text-brand-400`.
- Show more (`itemsShown`, Directus default 8): extra choices hidden; toggle
  `mt-3 inline-flex items-center gap-1 rounded text-theme-sm font-medium text-brand-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-brand-400 FOCUS`
  with `expand_more` / `expand_less`, `aria-expanded` + `aria-controls` (the grid), text
  `interfaces.select-multiple-checkbox.show_more` (with the hidden count) / `show_less`; focus stays on the toggle.
- allowOther: each "other" row = checkbox (`aria-label` = its value or "Other") + `h-9 FIELD px-3` input (`aria-label`
  "Other") + remove `ICON_BTN` `delete` (`remove_item`); an "Other" button (`add` icon) styled as the show-more toggle
  adds a row and focuses its input.
- Choice `color` (data, one per field): checked box border and fill (or icon color) by `style`. Invalid: every box gets
  the invalid Checkbox classes; `ERROR_MSG`. No choices: `text-theme-sm text-gray-500 dark:text-gray-400`
  `no_options_available`.

### CheckboxTree (`BoCheckboxTree`; Directus `v-checkbox-tree`, `select-multiple-checkbox-tree`)

- Built: `components/BoCheckboxTree.vue` (+ `checkbox-tree/value-combining.ts`); used by
  `select-multiple-checkbox-tree`.
- Value logic (`all` / `branch` / `leaf` / `indeterminate` / `exclusive` combining) ported from Directus. One flat Reka
  `TreeRoot` / `TreeItem` list gives roving focus and expand/collapse (`role="tree"`, `treeitem`, `aria-expanded`); the
  root gets `aria-multiselectable`, `aria-labelledby`, `aria-describedby`, `aria-invalid`; each treeitem carries
  `aria-checked` (`true` / `false` / `mixed`) and `aria-disabled`.
- Frame: `rounded-lg border p-2 border-gray-200 dark:border-gray-800` (invalid
  `border-error-600 dark:border-error-400`).
- Row:
  `flex cursor-pointer items-center gap-2 rounded-lg py-1.5 pe-2 text-sm text-gray-700 outline-hidden hover:bg-gray-50 FOCUS aria-disabled:cursor-not-allowed aria-disabled:text-gray-300 dark:text-gray-300 dark:hover:bg-white/[0.03] dark:aria-disabled:text-gray-700`,
  indent by `style` `padding-inline-start: (level − 1) × 1.5rem`; text `truncate`.
- Chevron (rows with children): `span` `aria-hidden`, mouse only,
  `inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-transform hover:bg-gray-100 hover:text-gray-700 motion-reduce:transition-none dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300`,
  `chevron_right`, `rotate-90` when open, `rtl:rotate-180` when closed; leaves get a `w-6` spacer.
- Box (`aria-hidden`): `flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.25px] text-white`;
  checked and mixed `border-brand-500 bg-brand-500` with `check` / `remove` (dash) icons; unchecked
  `border-gray-300 dark:border-gray-700`; disabled `border-gray-200 dark:border-gray-800`.
- Search: only with more than 10 choices (Directus), `mb-3 h-9 FIELD px-3` `type="search"`, sr-only label "Search", 250
  ms debounce; matching branches open. "Show selected only": Toggle (`BoSwitch`, `mt-3`,
  `interfaces.select-multiple-checkbox-tree.show_selected`), disabled while nothing is selected.
- Keyboard (Reka Tree): Up/Down move, Right opens or enters, Left closes or goes to the parent, Home/End, Enter/Space
  toggle the check (a click on the chevron only expands).
- Empty: note `px-3 py-2 text-theme-sm text-gray-500 dark:text-gray-400` with `no_options_available` (no choices) or
  `no_results` (search).
- Deviation: the Directus search highlight, `nonEditable`, `openGroups` and group toggle are not ported (code header).

### DatePicker (`BoDatePicker`; Directus `datetime` + `v-date-picker`)

- Built: trigger and popover in `interfaces/datetime/Datetime.vue`, panel in `components/BoDatePicker.vue`.
- Trigger: `PopoverTrigger as-child` on a `<button type="button">` that keeps the form input id (Reka adds
  `aria-haspopup="dialog"`, `aria-expanded`):
  `flex h-11 w-full items-center gap-2 rounded-lg border bg-transparent px-4 pe-20 text-start text-sm text-gray-800 shadow-theme-xs focus:outline-hidden focus:ring-3 FOCUS dark:bg-gray-900 dark:text-white/90`
  - the `FIELD` border/focus part (open state
    `data-[state=open]:border-brand-500 data-[state=open]:ring-3 data-[state=open]:ring-brand-500/10 dark:data-[state=open]:border-brand-400`)
    or `FIELD_INVALID`, + the `FIELD_DISABLED` colors; value `min-w-0 truncate`. Accessible name: field label + value
    (`aria-labelledby`).
- End actions `absolute end-1.5 top-1/2 flex -translate-y-1/2 items-center`: time zone icon `schedule` with a Tooltip of
  the zone (when `tz` is set, `h-8 w-8 text-gray-500 dark:text-gray-400`); clear `ICON_BTN` `close` (`clear_value`) when
  a value is set, else a decorative `today` icon (`text-gray-500 dark:text-gray-400`, disabled
  `text-gray-300 dark:text-white/15`). Hidden when nonEditable.
- Deviation: the calendar icon sits at the end and becomes the clear button once a value is set (Directus); no
  `calendar_today` inside the value.
- Panel: `POPOVER w-auto`.
- Calendar (types `date`, `dateTime`, `timestamp`): Reka `CalendarRoot` (`locale` = user language, `fixed-weeks`,
  `weekday-format="short"`, `initial-focus`: focus on the selected day, else today, when the panel opens; `dir` from the
  user) / `CalendarHeader` `mb-2 flex items-center justify-between gap-2` / `CalendarPrev` + `CalendarNext` (`ICON_BTN`,
  `aria-label` `previous` / `next`) / `CalendarHeading`
  `flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90` holding a month Select (Tier 1 Select,
  `w-36`, sr-only label `month`) and a year number Input (`w-24`, `aria-label` `year`) as the Directus v-date-picker /
  `CalendarGrid` `w-full border-collapse select-none`, rows `grid grid-cols-7` / `CalendarHeadCell`
  `h-8 w-9 text-theme-xs font-medium text-gray-500 dark:text-gray-400` / `CalendarCellTrigger`:
  `flex h-9 w-9 items-center justify-center rounded-lg text-theme-sm text-gray-700 outline-hidden hover:bg-gray-100 FOCUS data-[today]:font-semibold data-[today]:text-brand-600 data-[today]:underline data-[today]:underline-offset-4 data-[selected]:bg-brand-500 data-[selected]:text-white data-[outside-view]:text-gray-500 data-[unavailable]:line-through data-[disabled]:pointer-events-none data-[disabled]:text-gray-300 dark:text-gray-300 dark:hover:bg-white/5 dark:data-[today]:text-brand-400 dark:data-[selected]:text-white dark:data-[outside-view]:text-gray-400 dark:data-[disabled]:text-white/15`
  (today = weight + underline, selected = solid fill, not color alone). Type `date` closes on select.
- Time (types `time`, `dateTime`, `timestamp`): Reka `TimeFieldRoot` (`hour-cycle` 24 when Directus `use24`, else the
  locale's; `granularity` `second` when `includeSeconds`, else `minute`; default 12:00), root
  `mt-3 flex h-11 items-center gap-0.5 rounded-lg border border-gray-300 px-4 text-sm text-gray-800 shadow-theme-xs focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus-within:border-brand-400`;
  segment
  `rounded px-0.5 tabular-nums outline-hidden focus:bg-brand-50 focus:text-brand-600 data-[placeholder]:text-gray-500 dark:focus:bg-brand-500/15 dark:focus:text-brand-400 dark:data-[placeholder]:text-gray-400`,
  literal segments `text-gray-500 dark:text-gray-400`. Type `time` shows only the TimeField.
- Footer `mt-3 flex items-center justify-between gap-2`: "Set to now" (`set_to_now`, secondary Button, closes the
  panel); for `timestamp` the zone name (the field's `tz`, else `Intl.DateTimeFormat().resolvedOptions().timeZone`) in
  `text-theme-xs text-gray-500 dark:text-gray-400`. Types `dateTime`, `date`, `time` show no zone. Deviation: no clear
  button in the footer (clear is on the trigger, as Directus).
- Keyboard (Reka): arrows move days, PageUp/PageDown months, Home/End week, Enter/Space select; segments: arrows change,
  digits type, Tab next; Esc closes, focus returns to the trigger. A Reka time segment prevents the default of every key
  but Tab, so the popover would not dismiss on Esc there: the TimeField root emits `close` on Esc (owner 2026-12-11,
  `BoDatePicker.test.ts`).

### Slider (`BoSlider`; Directus `slider`)

- Built: `components/BoSlider.vue` (`slider`); the same track / range / thumb classes in the ColorPicker channels.
- Reka `SliderRoot` (`min`, `max`, `step` from options) / `SliderTrack` / `SliderRange` / `SliderThumb`; thumb labelled
  by the field label (`aria-labelledby`), `aria-valuetext` = the value, `aria-describedby`, `aria-invalid`.
- Wrapper `pt-8` (room for the value bubble). Root `relative flex h-5 w-full touch-none select-none items-center`; track
  `relative h-1.5 grow overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800`; range
  `absolute h-full rounded-full bg-brand-500 dark:bg-brand-400`; thumb
  `group relative block h-5 w-5 cursor-pointer rounded-full border-2 border-brand-500 bg-white shadow-theme-sm hover:bg-brand-50 FOCUS data-[disabled]:cursor-not-allowed data-[disabled]:border-gray-300 dark:border-brand-400 dark:bg-gray-900 dark:data-[disabled]:border-gray-700`.
- Value bubble inside the thumb (Directus `alwaysShowValue`, else `hidden group-hover:block group-focus:block`):
  `pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-lg bg-gray-900 px-2 py-1 text-theme-xs font-medium text-white tabular-nums dark:bg-gray-800 dark:text-white/90`
  (Tooltip colors), `aria-hidden`.
- Ticks (when (max − min) / step ≤ 20): `mt-1 flex justify-between px-2.5` of `h-1.5 w-px bg-gray-500`; min and max
  labels always shown, `mt-1 flex justify-between text-theme-xs text-gray-500 dark:text-gray-400`; both `aria-hidden`.
- Invalid: thumb `border-error-600 dark:border-error-400` + `FOCUS_ERROR`; `ERROR_MSG`.
- Keyboard (Reka): arrows ± step, PageUp/PageDown ± 10 steps, Home/End min/max.

### Rating (display only; Directus `rating` display)

- Built: `displays/rating/DisplayRating.vue`.
- Detailed (Directus `simple` false, the default): `relative inline-flex w-min`, `role="img"`, `aria-label` = value and
  maximum (e.g. "3.5 / 5"), with a Tooltip of the value. Two layers of `star` icons (sm): filled stars (`FILL` 1)
  `relative z-2 inline-flex overflow-hidden text-warning-600 dark:text-warning-400` clipped to the rating percentage by
  `style`, over outline stars (`FILL` 0) `absolute start-0 top-0 z-1 inline-flex text-gray-500` (no dark variant:
  gray-500 is 3.57:1 on gray-900). Filled and empty differ by shape, not only color.
- Deviation: half values are a clipped filled star (Directus markup), not `star_half`.
- Simple (Directus `simple` true): warning light Badge with `font-semibold`
  (`inline-flex items-center gap-1 rounded-full bg-warning-50 px-2.5 py-0.5 text-theme-xs font-semibold text-warning-700 dark:bg-warning-500/15 dark:text-warning-400`),
  one filled star and the number.

### Translation progress (Q-4; Directus `translations` interface language select and display)

- Built: `interfaces/translations/LanguageSelect.vue`, `displays/translations/DisplayTranslations.vue`, both with
  `PROGRESS`.
- Language bar (interface): `flex h-11 w-full items-center gap-1 rounded-lg ps-2 pe-1`; first language
  `bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400`, second language (split view)
  `bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400`, danger
  `bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400`, disabled
  `cursor-not-allowed bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400`. Inside, a Reka
  `DropdownMenuTrigger`
  (`flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg px-1 text-start text-sm font-medium FOCUS`, value
  `truncate`, `expand_more` flipped when open) and a controls slot.
- Menu: Dropdown menu recipe (`max-h` available height, `min-w` trigger width); item = edited marker
  `me-1.5 h-1 w-1 rounded-sm bg-gray-500` + sr-only "(edited)", language name, and a `w-24` `PROGRESS` (`rounded-full`)
  with `aria-label` "language: N%" and the same `title`.
- Display: an icon trigger (`info`, "N items" menu icon variant) opens a list `w-[16.875rem] space-y-1`; each entry
  `px-3 py-1` (from the second, `border-t border-gray-100 pt-2 dark:border-gray-800`): header
  `flex items-center justify-between gap-4 text-theme-xs text-gray-500 dark:text-gray-400` with `translate` icon and the
  language (`font-semibold`), a `max-w-[5.625rem]` `PROGRESS` with a Tooltip of the percent; then the item rendered
  `text-theme-sm text-gray-700 dark:text-gray-400`.
- Progress colors of the display (Directus `colorful`): bar `bg-error-500` up to 33 %, `bg-warning-500` up to 66 %, else
  `bg-success-500`, no dark variant.
- Open: in light mode the warning-500 (2.13:1) and success-500 (2.38:1) bars on the gray-100 track are below 3:1
  (migration-guide, rows marked "fail"); the value is also in `aria-valuenow` and in the hover Tooltip, not in visible
  text. Owner question: keep the Directus colors, or darker shades (-700) / a visible percent.

### Chip (`BoChip`; tags, `labels` display, multi-value displays)

- Built: `components/BoChip.vue`; used by `labels`, MultiSelect values, group badges, UserPopover role.
- Base:
  `inline-flex max-w-full items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-700 dark:bg-white/5 dark:text-white/80`
  (Badge light) with the Badge sizes `sm` → `text-theme-xs` (default), `md` → `text-sm`; text `truncate`.
- Data color (Directus choice `foreground` / `background`): `color` / `background` props set by `style`; the base color
  classes are dropped then.
- Leading slot `#leading` (default: the `icon` prop, sm): the `labels` display puts the choice icon there colored by
  `style`, or a Color dot when the choice has a color and no icon.
- Removable: delete button
  `-me-1 inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-500 hover:bg-gray-200 hover:text-gray-700 FOCUS disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-gray-300`,
  `close` icon at 14px (`font-size: var(--text-theme-sm)`), `aria-label` "Remove <text>" (`remove`).
- Deviation: BoChip has no dot or clickable / toggle variant. `labels` with Directus `showAsDot` renders Color dots,
  each with a Tooltip of its text, plus one sr-only list of the texts; toggle chips are the TagsInput presets.
- Color dot (`displays/color/DisplayColor.vue`): `inline-block size-2.25 shrink-0 rounded-full`, color by `style`;
  `border border-gray-500` when the color's contrast with the page background (white, dark gray-900) is below 1.1
  (Directus rule); default `#B0BEC5` (Directus data constant); no value and no default → ValueNull.

### TagsInput (`BoTagsInput`; Directus `tags`)

- Built: `components/BoTagsInput.vue`, `interfaces/tags/Tags.vue`.
- Reka `TagsInputRoot` (`delimiter=","`, `add-on-blur`, `add-on-paste`) / `TagsInputInput` / `TagsInputItem` /
  `TagsInputItemText` / `TagsInputItemDelete`; options (`alphabetize`, `lowercase`, `whitespace`, `trim`, `allowCustom`)
  applied by the Directus logic.
- Input on top as Directus: `h-11 FIELD` (+ invalid / disabled), placeholder `interfaces.tags.add_tags`, Enter adds;
  tags below in `mt-2 flex flex-wrap gap-1.5`; each tag = Chip base, active tag (`data-[state=active]`)
  `ring-2 ring-brand-500 dark:ring-brand-400`; delete = Chip delete button (`aria-label` "Remove <tag>").
- Presets (`mt-2 flex flex-wrap gap-1.5`): toggle buttons; off
  `inline-flex items-center gap-1 rounded-full bg-transparent px-2.5 py-0.5 text-theme-xs font-medium text-gray-700 ring-1 ring-gray-500 ring-inset hover:bg-gray-100 dark:text-white/80 dark:hover:bg-white/5 FOCUS`
  with `aria-pressed="false"`; on Chip base + `hover:bg-gray-200 dark:hover:bg-white/10 FOCUS` + `check` icon (14px)
  with `aria-pressed="true"`; disabled `opacity-50`. Without allowCustom only the presets render, as a `role="group"`
  labelled by the field label.
- Tags interface: `iconLeft` / `iconRight`
  `pointer-events-none absolute top-0 flex h-11 items-center text-gray-500 dark:text-gray-400` (input `ps-11` /
  `pe-11`); a variable value (`{{ … }}`) shows a disabled input and a clear `ICON_BTN` with the destructive hover.
- Keyboard (Reka): Enter adds, Backspace in the empty input selects the last tag, Left/Right move between tags,
  Backspace/Delete remove the active tag.

### FieldTemplate (`VFieldTemplate`; Directus `v-field-template`, `system-display-template`)

- Built: `directus-shim/components/VFieldTemplate.vue` (spec 020, Q-44); used by `system-display-template` since
  D-166 (owner 2026-10-23: the display template of relational fields and collections shows field chips like Directus)
  and by `VCollectionFieldTemplate`.
- Field: `relative flex h-11 w-full items-center gap-2 rounded-lg border border-gray-300 ps-4 pe-1.5 text-sm
  shadow-theme-xs focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-500/10` (dark
  `border-gray-700 bg-gray-900 text-white/90`); disabled `border-gray-200 bg-gray-100 text-gray-500`.
- Content: a `contenteditable` `role="textbox"` in `font-mono text-theme-xs`, one line; the text between fields stays
  text, each `{{ field }}` is a chip button `.selected-field` `mx-1 rounded-md bg-brand-50 px-1 text-brand-600` (dark
  `bg-brand-500/15 text-brand-400`) with the field name, `data-field` the path; hover `bg-error-600 text-white` (a
  click, Enter or Space removes it).
- Field menu: the `add` icon button `h-8 w-8` at the end, or `{` / `}` typed in the textbox, opens a Reka popover with
  `FieldList` on the collection tree (relational paths load per level); the chosen field is inserted at the caret.
- Labels: the textbox takes `aria-label` or `aria-labelledby` (a form label names it through `aria-labelledby`, a
  `contenteditable` is not labelable by `for`) and the form `aria-describedby`.

### Tabs (`BoTabs`; Directus `group-tabs`)

- Built: `components/BoTabs.vue`, `interfaces/group-tabs/GroupTabs.vue`.
- Reka `TabsRoot` (`dir`) / `TabsList` (`aria-label` = group name)
  `no-scrollbar flex gap-1 overflow-x-auto border-b border-gray-200 dark:border-gray-800` / `TabsTrigger` /
  `TabsContent`.
- Trigger:
  `-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-theme-sm font-medium text-gray-500 hover:text-gray-700 FOCUS data-[state=active]:border-brand-500 data-[state=active]:text-brand-600 data-[disabled]:pointer-events-none data-[disabled]:text-gray-300 dark:text-gray-400 dark:hover:text-gray-300 dark:data-[state=active]:border-brand-400 dark:data-[state=active]:text-brand-400 dark:data-[disabled]:text-white/15`
  (active = underline + color); `flex-1 justify-center` with Directus `fillWidth`. Group tabs put in the trigger: the
  edited dot (Field label row), the name, the badge Chip, and an `error` icon `text-error-600 dark:text-error-400` with
  a Tooltip and sr-only text of the section's validation messages.
- Content `pt-5 FOCUS` (Reka makes it focusable), holding a nested form grid.
- Keyboard (Reka): Left/Right move and activate, Home/End.

### Accordion (`BoAccordion`; Directus `group-accordion`)

- Built: `components/BoAccordion.vue`, `interfaces/group-accordion/GroupAccordion.vue`.
- Reka `AccordionRoot` (`type="single" collapsible` when Directus `accordionMode`, else `type="multiple"`; open item
  from `start`) / `AccordionItem` `border-b border-gray-200 dark:border-gray-800` / `AccordionHeader` (`h3`) /
  `AccordionTrigger` / `AccordionContent` `pb-5`.
- Trigger:
  `group flex w-full items-center gap-2 py-4 text-start text-sm font-medium text-gray-800 FOCUS dark:text-white/90`;
  content: edited dot, name `truncate`, required mark + sr-only "required", badge Chip, and, while the section is
  closed, the `error` icon with a Tooltip and sr-only text of the validation message; chevron `expand_more`
  `ms-auto text-gray-500 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none dark:text-gray-400`,
  `aria-hidden`. No height animation.
- Keyboard (Reka): Enter/Space toggle, Up/Down between headers, Home/End.

### Detail (`BoDetail`; Directus `group-detail`)

- Built: `components/BoDetail.vue`, `interfaces/group-detail/GroupDetail.vue`.
- Reka `CollapsibleRoot` (`default-open` from Directus `start`) / `CollapsibleTrigger` / `CollapsibleContent` `pt-5`
  (holds a nested form grid, layout §8).
- Trigger:
  `group flex w-full items-center gap-2 border-b border-gray-200 py-2 text-start text-sm font-medium FOCUS disabled:cursor-not-allowed dark:border-gray-800`,
  title `min-w-0 truncate` `text-gray-800 dark:text-white/90`; header icon (Directus `headerIcon`)
  `text-gray-500 dark:text-gray-400`; Directus `headerColor` (data) sets the title and icon color by `style`.
- Edited dot while closed (a child field is edited): the Field label row dot with Tooltip and sr-only "Edited".
- Error while closed: `error` icon `text-error-600 dark:text-error-400` with a Tooltip and sr-only text listing the
  messages. Deviation: the messages, not a count.
- Chevron as Accordion; `aria-expanded` / `aria-controls` from Reka.

### Divider with title and icon (`BoDivider`; Directus `presentation-divider`, `v-divider`)

- Built: `components/BoDivider.vue`, `interfaces/presentation-divider/PresentationDivider.vue`.
- Line: Reka `Separator` (`decorative` when no title), `h-px w-full bg-gray-200 dark:bg-gray-800`; vertical
  (`orientation="vertical"`, decorative) `w-px self-stretch bg-gray-200 dark:bg-gray-800`.
- With title: `flex min-w-0 items-center gap-3` `text-gray-800 dark:text-white/90` (Directus `color` by `style`); icon
  `text-gray-500 dark:text-gray-400` (takes the data color when set); title `h3.truncate.text-sm.font-semibold`; line
  `flex-1` after the title (Directus `inlineTitle`, wrapper `flex items-center gap-3`), else the title above and the
  line `mt-2 w-full`.

### ColorPicker (`BoColorPicker`; Directus `select-color`)

- Built: `components/BoColorPicker.vue`, `interfaces/select-color/SelectColor.vue`.
- Field (`PopoverAnchor`, `relative`): input `h-11 FIELD px-4 ps-12 pe-11` with the hex/rgb/hsl text (+ invalid /
  disabled; nonEditable = `readonly` with `read-only:bg-gray-50 dark:read-only:bg-white/[0.03]`), placeholder
  `interfaces.select-color.placeholder`.
- Swatch = `PopoverTrigger`
  `absolute start-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md FOCUS`, color by
  `style`, `aria-label` "Pick color"; no valid value: `bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400`
  with `colorize`; a value the swatch cannot draw: `question_mark`. Low contrast (Directus rule: contrast < 1.1 with the
  field background): `ring-1 ring-gray-500 ring-inset`.
- End (`absolute end-1.5`): clear `ICON_BTN` `close` (`clear_value`) when the value is valid, else a `palette`
  `ICON_BTN` that toggles the popover (`aria-haspopup="dialog"`, `aria-expanded`). Hidden when nonEditable.
- Popover `POPOVER w-72 space-y-3`:
  - Mode: Tier 1 Select (`h-11`, sr-only label `interfaces.select-color.color`) RGB / HSL (Directus).
  - One row per channel (+ alpha with `opacity`) `flex items-center gap-3`: label
    `w-5 shrink-0 truncate text-theme-xs text-gray-500 dark:text-gray-400` (full name in `title`), a Slider (Slider
    track / range / thumb classes, thumb labelled by the label) and a `h-9 w-16 shrink-0 FIELD px-2` number input.
  - Hex: visible label "HEX" (Label classes) and a `h-10 FIELD px-3` input (`maxlength` 7, 9 with opacity), next to an
    icon-only secondary Button `colorize` (`size-10`, `aria-label` and Tooltip `browser_color_picker`, D-201) that opens
    a hidden `<input type="color" class="sr-only" tabindex="-1" aria-hidden="true">`.
  - Presets (Directus `presets`; without the option, D-201: the Directus defaults without Yellow, Orange and White, then 7 deep colors: Royal Blue
    `#0023C4`, Ocean `#0B6E99`, Teal `#00796B`, Forest `#2E7D32`, Burgundy `#8B1E3F`, Magenta `#B5179E`, Burnt Orange
    `#C2410C`, white text 5.1:1 or more on each): `grid grid-cols-8 gap-2`; button `h-6 w-6 rounded-md FOCUS`, color by `style`, Tooltip
    and `aria-label` = preset name or value, `aria-pressed`; selected adds
    `ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-gray-800`, low contrast
    with the popover adds `ring-1 ring-gray-500 ring-inset`.
- Deviation: the mode Select is the Tier 1 `h-11` size (the draft said `h-9`); since D-201 (owner 2026-10-31) the
  native picker button is icon-only (it had the text label) and the default presets drop Directus Yellow, Orange and
  White and add 7 deep colors.
- Invalid value: `FIELD_INVALID` (error line from the form).

### IconPicker (`BoIconPicker`; Directus `select-icon`)

- Built: `components/BoIconPicker.vue`, `interfaces/select-icon/SelectIcon.vue`.
- Trigger: `PopoverTrigger as-child` on a `<button>` that keeps the form input id,
  `flex h-11 items-center gap-3 px-4 py-2.5 pe-12 text-start FIELD` (+ invalid / disabled; also disabled when
  nonEditable), selected icon (sm, `text-gray-800 dark:text-white/90`) and its title-cased name, or the placeholder
  `interfaces.select-icon.search_for_icon` in `text-gray-500 dark:text-gray-400`; `aria-labelledby` = label + value.
- End: clear `ICON_BTN` (`clear_value`) when a value is set, else a decorative chevron flipped while open.
- Popover: `POPOVER w-[min(28rem,calc(100vw-2rem))] p-0`; search wrapper `m-3`, input `h-9 FIELD px-4` `type="search"`,
  sr-only label "Search".
- Scroll area: `vue-virtual-scroller` `DynamicScroller` (`h-80 overflow-y-auto pb-3 custom-scrollbar`, rows rendered
  only while active). Deviation: the draft said `useVirtualList`; the Directus scroller is kept (release-gate decision)
  and the number of icons per row comes from the panel width (40px buttons, 4px gap), not a fixed 8.
- Group heading `px-3 pt-3 pb-1 text-theme-xs font-medium text-gray-500 dark:text-gray-400`; grid `grid gap-1 px-3 pb-1`
  with `grid-template-columns: repeat(n, 2.5rem)` by `style`.
- Icon button:
  `flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 FOCUS aria-pressed:bg-brand-50 aria-pressed:text-brand-600 aria-pressed:ring-1 aria-pressed:ring-brand-500 dark:text-gray-400 dark:hover:bg-white/5 dark:aria-pressed:bg-brand-500/15 dark:aria-pressed:text-brand-400 dark:aria-pressed:ring-brand-400`,
  icon `md`, `aria-label` = icon name, `aria-pressed`. Deviation: no Tooltip per icon (the name is the `aria-label`).
- Keyboard: one Tab stop for the grid (roving `tabindex`), Left/Right move by icon and wrap rows (swapped in RTL),
  Up/Down by row, Home/End in the row, Enter/Space selects and closes, Esc closes. Known limit (code `shortcut:`
  comment): the Tab stop resets to the first icon after a search or opening; once it scrolled out of the virtual window
  the arrows work again only after scrolling back.
- Empty: `flex items-center justify-center gap-2 px-3 py-6 text-center text-theme-sm text-gray-500 dark:text-gray-400`
  with `search_off` and `no_results`.

### EditorFrame (`BoEditorFrame`; code, rich text, markdown, block editor)

- Built: `components/BoEditorFrame.vue` (markdown, block editor with `bordered`); the same frame classes inline in
  `interfaces/input-code/InputCode.vue`; CodeMirror theme `styles/codemirror-theme.css`; Editor.js theme
  `interfaces/input-block-editor/editorjs-overrides.css`.
- Frame: `overflow-hidden rounded-lg border shadow-theme-xs` +
  `border-gray-300 bg-transparent focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:focus-within:border-brand-400`;
  invalid
  `border-error-600 bg-transparent focus-within:border-error-600 focus-within:ring-3 focus-within:ring-error-500/10 dark:border-error-400 dark:bg-gray-900`;
  disabled `border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/[0.03]`.
- Toolbar row: Reka `ToolbarRoot` (`aria-label`, `aria-controls` = editor)
  `flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-gray-50 px-2 py-1.5 dark:border-gray-800 dark:bg-white/[0.03]`;
  buttons use the exported `EDITOR_TOOLBAR_BUTTON` = `ICON_BTN` +
  `data-[state=on]:bg-brand-50 data-[state=on]:text-brand-600 dark:data-[state=on]:bg-brand-500/15 dark:data-[state=on]:text-brand-400`,
  each with a Tooltip and `aria-label` "<name> - <shortcut>". Markdown toolbar: heading menu (Dropdown menu, items with
  their shortcut), bold, italic, strikethrough, lists, quote, code, link, table (Popover with rows / columns Inputs and
  a primary "Create" Button), image (upload dialog), custom syntax buttons; Ctrl/Cmd shortcuts as Directus (B, I, K,
  Alt+D/Q/C/1–6). One Tab stop, Left/Right move (Reka). No `ToolbarSeparator` and no overflow menu (the row wraps).
- Markdown edit / preview. Deviation: a Reka `ToolbarToggleGroup` (segmented control at the end of the toolbar, inside
  its arrow-key navigation) instead of Tabs: group `flex gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-white/5`, item
  `rounded-md px-2.5 py-1 text-theme-xs font-medium text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 data-[state=on]:bg-white data-[state=on]:text-gray-800 data-[state=on]:shadow-theme-xs dark:text-gray-400 dark:hover:text-gray-300 dark:data-[state=on]:bg-gray-800 dark:data-[state=on]:text-white/90 FOCUS`.
- Preview `min-h-[200px] px-4 py-3 text-sm text-gray-800 dark:text-white/90` + prose classes (links
  `text-brand-500 dark:text-brand-400` underlined on hover, `code` / `pre` `bg-gray-100 dark:bg-white/5`, blockquote
  `border-s-[3px] border-brand-500 ps-3 italic`, table cells `border-gray-200 dark:border-gray-800`); HTML sanitized by
  DOMPurify (FR-065).
- Code (CodeMirror 5, as Directus 11.17.4). Deviation: no `EditorView.theme` (that is CodeMirror 6); the theme is CSS on
  `.bo-codemirror` with the theme variables: text gray-800 / dark white 90 %, monospace 13px; gutters gray-50 with a
  gray-200 end border (dark white 3 %, gray-800); line numbers and placeholder gray-500 / gray-400; active line gray-50
  / white 3 %; selection brand-100 / gray-700; syntax keyword brand-600 / brand-400, atom / def / builtin / link
  blue-light-700 / blue-light-400, number / type / tag / matching bracket success-700 / success-400, comment warning-700
  / warning-400, string / error error-700 / error-400, property orange-700 / orange-400, bracket gray-500 / gray-400;
  lint: dashed underline + gutter icon (the shape carries the meaning) warning-600 / error-600 (dark -400); lint tooltip
  in Tooltip colors. The hidden textarea CodeMirror types into gets the form input id, `aria-labelledby`,
  `aria-describedby`, `aria-invalid` (FR-094).
- Height (do not remove, guarded by `interfaces/input-code/InputCode.browser.test.ts`): the CodeMirror scroller stops at
  56.25rem like Directus `_codemirror.scss` (`:where(.bo-codemirror) .CodeMirror-scroll`). Without a bound CodeMirror
  renders every line: the 62k-line "Show code" of the Schema Management extension froze the page (2026-10-21). Inside a
  dialog card (`.v-dialog-body`, card 90vh and scrolling) it stops at `min(56.25rem, calc(90vh - 10rem))`, the room
  the title and actions leave, so the card does not scroll around it and only the editor scrollbar shows (D-175 of
  020, owner 2026-10-24). Both rules use `:where()`: an editor or extension height still wins.
- input-code: frame classes on the wrapper (`dir="ltr"`); "fill template" button `absolute end-2 top-2 z-4`, `ICON_BTN`
  variant
  `bg-white text-brand-500 hover:bg-gray-100 hover:text-brand-600 dark:bg-gray-900 dark:text-brand-400 dark:hover:bg-white/5 dark:hover:text-brand-300`
  with a Tooltip `fill_template`.
- Leaving by keyboard (Q-60 question 14, design owner 2026-12-19): Tab keeps indenting like Directus, and `Esc` then
  `Tab` (or `Shift+Tab`) leaves the editor, in every `input-code` (an `extraKeys` entry passes the next Tab to the
  browser after Esc; any other key cancels it). An editable editor shows the hint `code_editor_leave_hint` under the
  frame (`mt-1 block text-theme-xs text-gray-500 dark:text-gray-400`), linked to the CodeMirror input by
  `aria-describedby`; a disabled or non-editable editor has no hint. Inside a dialog or drawer Esc still closes the
  layer first, as before.
- Block editor (Editor.js): `editorjs-overrides.css` maps the Directus theme variables to local `--bo-ej-*` variables on
  the theme tokens, light and dark (background gray-100 / gray-800, text gray-800 / white 90 %, subdued gray-500 /
  gray-400, border gray-300 / gray-700, primary brand-500 / brand-400, danger error-600 / error-400, tooltips gray-900 /
  gray-800 with white); `bordered` → BoEditorFrame, else a plain block; content
  `rounded-lg px-[1.8125rem] py-3 text-sm text-gray-800 dark:text-white/90`, `role="group"` labelled by the field label.
  Image upload: a popup (D-226) with a preview and the Upload, library through DrawerFiles. Owner 2026-12-11: the frame
  of this editor does not clip (`[&>.bo-editor-frame]:overflow-visible`, it has no toolbar to round), so the toolbox and
  block menus show below the last block, and the collapsed Content split pane (`SplitPanel`, no live preview) is
  `overflow-visible` for the same reason; tune icons use `'Material Symbols Rounded'` 18px (DR's `'Material Symbols'`
  showed the icon name as text) with the Editor.js `ce-popover-item__icon--tool` gap; the menu separator is
  `--bo-ej-border`; the Editor.js `.cdx-button` (image upload) has the primary Button colors in both themes, white on
  brand-500, hover brand-600 (white on the dark `--bo-ej-primary` brand-400 was 2.87:1).
- Rich text HTML (TinyMCE 6.8.6, 013, duyệt 2026-10-15): the editor sits in BoEditorFrame (the frame draws the FIELD
  border and focus ring; TinyMCE's own border and inner ring are removed); skin `oxide` with `tinymce-overrides.css`
  mapping its colors to tokens through `--bo-tx-*` variables (light and `html.dark`, transparent toolbar), icons
  Material Symbols; content iframe CSS from `get-editor-styles.ts` on tokens via `cssVar()` (read at init, a theme
  switch applies on remount, as in Directus). Link: BoDialog form (Enter saves); source code, image and media: BoDrawer
  popups (D-226; media tabs with BoTabs, content `min-h-47` = the Embed tab, so the popup keeps its height between the tabs); uploads with BoUpload and DrawerFiles. TinyMCE popups use z-index 100000,
  fullscreen 99999 with the editor background `--bo-tx-bg` (owner 2026-12-11: the editor is transparent in the form, so
  full screen showed the page through it).
- Soft-length counter (Directus `softLength`), markdown (BoEditorFrame `data-remaining`):
  `mt-1.5 flex justify-end text-theme-xs tabular-nums`, `text-gray-500 dark:text-gray-400`; below 10 % remaining
  `text-warning-700 dark:text-warning-400`, below 5 % `text-error-600 dark:text-error-400` (Directus thresholds; the
  number itself shows the state); linked by `aria-describedby`, no live region. The `input` and `input-multiline`
  counters sit inside the field (input: append slot, shown on focus, `font-semibold`; multiline:
  `pointer-events-none absolute end-2.5 bottom-1.5 text-sm font-semibold tabular-nums`) and use
  `text-warning-600 dark:text-warning-500` below 10 %. Open: warning-600 text is 3.49:1 on white (below 4.5:1,
  migration-guide row marked "fail"); the recipe value is warning-700 (code to align).
- Loading: the markdown and block editors are async components and show no pulse area while their chunk loads (Deviation
  from the draft); the map frame sets `aria-busy` while MapLibre starts.

### Map frame (`BoMapFrame`; Directus `map` interface and layout)

- Built: `interfaces/map/InterfaceMap.vue` (MapLibre GL 6.14.0 + Mapbox Draw; no separate BoMapFrame component).
- Frame `relative overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700`, `role="group"` labelled by
  the field label, `aria-describedby`, `aria-invalid`, `aria-busy` while loading; map area `relative h-112.5 w-full`
  (450px, Directus), `opacity-25` while loading or on error; the MapLibre canvas is labelled by the field label and gets
  the focus ring
  (`[&_.maplibregl-canvas:focus-visible]:outline-2 [&_.maplibregl-canvas:focus-visible]:-outline-offset-2 [&_.maplibregl-canvas:focus-visible]:outline-brand-500 dark:[&_.maplibregl-canvas:focus-visible]:outline-brand-400`).
- Controls `absolute end-3 top-3 flex flex-col gap-2`: zoom in, zoom out (also for nonEditable), geolocate, fit to data,
  one button per allowed draw type, delete (when something is selected):
  `flex h-10 w-10 items-center justify-center rounded-lg bg-white text-gray-700 shadow-theme-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 FOCUS dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-gray-dark`
  (Outline button colors), icon sm, `aria-label`; active draw mode `aria-pressed="true"` +
  `aria-pressed:bg-brand-50 aria-pressed:text-brand-600 dark:aria-pressed:bg-brand-500/15 dark:aria-pressed:text-brand-400`.
  The library's own control groups are hidden (`[&_.maplibregl-ctrl-group]:hidden`); the buttons drive their APIs.
- Basemap: Tier 1 Select (sr-only label `layouts.map.basemap`) in
  `absolute bottom-8 end-3 w-48 rounded-lg bg-white dark:bg-gray-900`; the choice is local to the field (D-45).
- Draw hint: `role="tooltip"` at the pointer,
  `pointer-events-none absolute rounded-lg bg-gray-900 px-3 py-2 text-theme-xs text-white shadow-theme-lg dark:bg-gray-800`.
- Loading: `BoProgressCircular` indeterminate, `text-brand-500 dark:text-brand-400`, centered, `aria-label` "Loading".
- Errors. Deviation: Notices under the map (`mt-3`), not an Alert only: invalid options = danger Notice; invalid
  geometry = warning Notice with "Continue" (secondary) and "Reset" (danger) Buttons, as Directus.
- Geocoder (only with a Mapbox key) and attribution are MapLibre DOM; the attribution links without underline are an
  accepted axe exception (`link-in-text-block`).
- Reduced motion. Deviation: no explicit `jumpTo`; MapLibre already makes `flyTo` / `easeTo` instant under
  `prefers-reduced-motion` (FR-094).

### Table, simple (`BoTable`; Directus `v-table` in relational lists)

- Built: `components/BoTable.vue`; used by DrawerCollection and the table layout of `list-o2m` and `list-m2m`.
- Tier 1 Table frame and scroller; `table.w-full.table-fixed` with `min-width` = sum of the column widths, a `colgroup`
  with the widths (default 130px, Directus), a filler column, and the sr-only caption.
- Sticky header: `thead` `sticky top-0 z-1 bg-white dark:bg-gray-900`; header row
  `border-b border-gray-200 dark:border-gray-700`; `th`
  `group relative truncate px-3 py-3 text-theme-xs font-medium text-gray-500 dark:text-gray-400` + `text-start` /
  `text-center` / `text-end`.
- Row height (Directus `spacing`): compact `h-[29px]`, cozy `h-[43px]` (default), comfortable `h-[58px]`; row
  `border-t border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.03]`; cells
  `truncate px-3 py-0 text-theme-sm text-gray-500 dark:text-gray-400` (displays render inside).
- Select column (44px, `px-3`): Checkbox (BoCheckbox); header box = select all (multiple only, indeterminate when some,
  `aria-label` `select_all`), row box `aria-label` `select_item`; single selection also uses a checkbox and keeps the
  last one; selected row `aria-selected="true"` + `bg-gray-50 dark:bg-white/[0.03]` (the box shows the state; brand-50
  is not used: gray-500 on brand-50 is 4.46:1).
- Sort: `th` `aria-sort` (`ascending` / `descending` / `none`); header button
  `inline-flex max-w-full items-center gap-1 rounded FOCUS` with `arrow_upward` / `arrow_downward`
  `text-gray-500 dark:text-gray-400` (`aria-hidden`), visible on the sorted column, else on hover / focus
  (`opacity-0 group-hover:opacity-100 group-focus-within:opacity-100`,
  `transition-opacity motion-reduce:transition-none`); toggling as Directus (asc → desc → none, or asc ↔ desc with
  `mustSort`).
- Manual sort (Directus `showManualSort`, new): first column (40px) with a header toggle
  `inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5 FOCUS`,
  `sort` icon, `aria-pressed`, `aria-label` and `title` `toggle_manual_sorting`; on
  `text-brand-500 dark:text-brand-400`, off `text-gray-500 dark:text-gray-400`. Row cell: `drag_handle`
  `cursor-grab text-gray-500 dark:text-gray-400` while sorted manually, else
  `cursor-not-allowed text-gray-300 dark:text-gray-600`. Dragging is mouse only, as Directus; the keyboard path is the
  row menu of the caller (SortableList row menu items).
- Resize handle (`th` `relative`, Directus `showResize`):
  `absolute end-0 top-0 z-1 h-full w-2 cursor-col-resize after:absolute after:top-1/2 after:end-0 after:h-4 after:w-px after:-translate-y-1/2 after:bg-gray-300 hover:after:bg-brand-500 dark:after:bg-gray-700 dark:hover:after:bg-brand-400`,
  `aria-hidden`, pointer only (minimum 32px, RTL aware). The line is the control border color (gray-300 / dark
  gray-700, owner 2026-12-10): gray-200 / gray-800 could not be seen on the header, so nothing showed where to drag.
  Handle and line stay inside the `th` (2026-12-11): the `th` is `truncate` (overflow hidden), so the earlier
  `-end-1` + `after:start-1/2` line sat just past its edge and was clipped away. The line is a centred 16 px mark (owner 2026-12-11: the
  line over most of the header height read as heavy column dividers; DR draws 60 %); the hit area keeps the full height.
- Open: keyboard resize is not built (Directus has none). The draft proposal (`role="separator"`
  `aria-orientation="vertical"` `tabindex="0"` + `FOCUS`, Left/Right ± 10px) needs an owner decision and a D-xx if
  wanted.
- Clickable rows (`click:row`). Deviation from the Tier 1 Table rule: the `tr` itself is focusable (`tabindex="0"`,
  `cursor-pointer FOCUS focus-visible:-outline-offset-2`) and Enter/Space activate it, as the Directus table-row; cell
  controls (checkbox, handle, actions) stop the row click.
- Item append column (`item-append` / `header-append`, `px-2`): row actions (open link, row menu, Remove).
- Loading: table `aria-busy="true"`, a header row with an indeterminate `PROGRESS`; without rows a
  `px-5 py-10 text-center text-theme-sm text-gray-500 dark:text-gray-400` row with the loading text; empty: the same row
  with `no_items` (or the `empty` slot).

### Upload (`BoUpload`; Directus `v-upload`)

- Built: `components/files/BoUpload.vue`; used by `file`, `files`, `file-image`, markdown and block editor images.
- Dropzone:
  `flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 py-8 text-center transition-colors motion-reduce:transition-none dark:border-gray-700 dark:bg-white/[0.03]`,
  `aria-busy` while uploading.
- Idle: actions `flex items-center gap-2`: secondary Button `file_upload` "upload_from_device" (opens
  `<input type="file" class="sr-only" tabindex="-1" aria-hidden="true">`) and an `ICON_BTN` `more_vert` menu
  (`aria-label` `options`, Dropdown menu recipe) with `choose_from_library` and `import_from_url` as Directus
  `fromLibrary` / `fromUrl` allow; without any item (e.g. the server has the import from a URL off, D-236) the menu
  button is not drawn; then the text `drag_file_here` (`choose_from_library` without device upload)
  `text-sm text-gray-700 dark:text-gray-400`. Deviation: no separate hint line.
- Drag over (`data-dragging`): `border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/[0.12]`, a
  `file_upload` icon (lg) and the Directus `drop_to_upload` text, both `text-gray-700 dark:text-gray-400` (not color
  alone).
- Uploading: percent and `upload_files_indeterminate` (done / total) or `upload_file_indeterminate`,
  `text-theme-sm text-gray-700 dark:text-gray-400`, then a `rounded-full` `PROGRESS`; progress moves per finished file
  (multipart `POST /files` through the SDK, no byte progress); an `aria-live="polite"` region announces start and end.
- Errors: zone `border-error-600 dark:border-error-400` + a `role="alert"` list
  `mt-1.5 text-theme-xs text-error-600 dark:text-error-400`, one line per file. Disabled:
  `cursor-not-allowed opacity-50`, drops ignored. Drop is pointer-only; the buttons give the keyboard path.
- Import from URL: Modal (BoDialog) `import_from_url` with a form: Input `type="url"` (label `url`, autofocus), then
  Cancel (secondary) and Import (primary submit, loading, disabled until the URL is valid).
- Upload dialogs of the callers: markdown image = Modal `upload_from_device` with the Upload and Cancel; block editor
  image = Drawer `upload_from_device` with a preview (`rounded-lg bg-gray-100 dark:bg-white/5`) and the Upload; "choose
  from library" opens DrawerFiles.

### Image preview and Lightbox (`FilePreview`, `FileLightbox`; Directus `image`, `file-preview`, `file-lightbox`)

- Built: `components/files/FilePreview.vue`, `components/files/FileLightbox.vue`, `interfaces/file-image/FileImage.vue`,
  `interfaces/file/File.vue`.
- FilePreview: outside a modal the preview is a `<button>` (`block w-full cursor-zoom-in rounded-xl FOCUS`) that opens
  the lightbox; image box
  `overflow-hidden rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/5` (`p-14` for SVG
  and small images), image `mx-auto block max-w-full object-contain`, `alt` = file title, `loading="lazy"`; loading
  `animate-pulse`; error `broken_image` (lg) + `image_load_error` `text-gray-500 dark:text-gray-400`. Not an image:
  `flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/5`
  with `insert_drive_file` `text-gray-500 dark:text-gray-400` and the type
  `text-theme-xs font-medium uppercase text-gray-700 dark:text-gray-400`; video / audio with native controls.
- file-image card:
  `overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`; image area
  `relative flex w-full items-center justify-center overflow-hidden bg-gray-100 dark:bg-white/5`, `h-[200px]`
  (`max-h-[360px]` for full / fill widths), `object-contain` (`object-cover` when Directus `crop`, `p-7` letterbox),
  `alt=""` (the title is shown below); error: icon + message `text-gray-500 dark:text-gray-400`; footer
  `flex items-center gap-2 border-t border-gray-200 px-3 py-2 dark:border-gray-800` with title
  `truncate text-sm font-medium text-gray-800 dark:text-white/90`, meta
  `truncate text-theme-xs text-gray-500 dark:text-gray-400` and the actions (zoom, download link, edit, Remove) as
  `ICON_BTN`, always visible (Directus shows them on hover; hover-only would hide them from keyboard and touch).
  nonEditable: the image is a button that opens the details. Loading
  `h-[200px] animate-pulse rounded-xl bg-gray-100 dark:bg-white/5`.
- Lightbox: Reka `Dialog`; transparent overlay; content `fixed inset-0 z-99999 flex flex-col bg-gray-900/95 text-white`
  (same in both modes); header `flex items-center justify-between gap-3 px-4 py-3` with `DialogTitle`
  `m-0 min-w-0 truncate text-sm font-medium text-white` (file title); buttons
  `flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 FOCUS`: a
  download link (`aria-label` `download`) and `DialogClose` (`aria-label` `close`); media in `min-h-0 flex-1 p-4`, a
  click on it closes (Directus). Focus trap, Esc, focus return (Reka).

### ValueNull (`ValueNull`; Directus `value-null`)

- Built: `components/render/ValueNull.vue`.
- `<span class="text-gray-500 dark:text-gray-400"><span aria-hidden="true">--</span><span class="sr-only">…</span></span>`;
  the sr-only text is the Directus key `no_value`. Deviation: the draft planned a Backoffice overlay string; the
  Directus key exists in both languages.

### UserPopover (`UserPopover`; Directus `user-popover`)

- Built: `components/render/UserPopover.vue`; used by the `user` display.
- Trigger: `PopoverTrigger` wrapping the user display (Avatar small + name)
  `inline-flex max-w-full items-center gap-2 rounded-lg text-start FOCUS`; opens on click / Enter, and on hover after
  300 ms (closes 300 ms after leaving trigger and content; touch pointers ignored) like Directus; opening by hover does
  not move the focus.
- Content: `POPOVER w-[280px]`, `side="top"`; `flex items-center gap-3`: Avatar large (48px), then `min-w-0 space-y-1`:
  name `truncate text-sm font-medium text-gray-800 dark:text-white/90`; a row with the status light Badge (active
  success, invited primary, suspended warning, archived error, other light) and the role Chip; email
  `truncate text-theme-xs text-gray-500 dark:text-gray-400`; a router link `open`
  `text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400 FOCUS` to the user.
- Loading: `progress_activity` spinning + `loading` `text-theme-sm text-gray-500 dark:text-gray-400`, `aria-busy`;
  error: `text-theme-sm text-error-700 dark:text-error-400`, `role="alert"`.

### "N items" menu (relational displays; Directus `related-values` and similar)

- Built: `components/render/ItemsMenu.vue`; used by `related-values`, `translations`, `formatted-json-value`.
- Trigger:
  `inline-flex items-center gap-1 rounded text-theme-sm text-gray-700 underline decoration-dotted underline-offset-4 hover:text-gray-800 FOCUS disabled:pointer-events-none disabled:text-gray-500 disabled:no-underline dark:text-gray-400 dark:hover:text-gray-300`;
  text = the Directus "N <unit>" (`+` from 100); opens on click / Enter; the click does not reach the table row.
  Deviation: no hover opening (the Directus related-values menu opens on click).
- Icon variant (`triggerClass`, translations display):
  `flex shrink-0 rounded text-gray-500 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100 FOCUS motion-reduce:transition-none dark:text-gray-400`
  with an `aria-label`.
- Content: `POPOVER min-w-48 p-2` + `PopoverArrow` `fill-white dark:fill-gray-800`; focus moves into the content.
  related-values rows `flex items-center gap-2 px-3 py-2 text-theme-sm text-gray-700 dark:text-gray-400` with the
  rendered template and an icon link `launch` (`aria-label` `open`,
  `rounded text-gray-500 hover:text-brand-500 FOCUS dark:text-gray-400 dark:hover:text-brand-400`) to the item
  (read-only list, so a Popover, not a menu).

### SortableList row menu (D-60; `list`, `files`, `list-o2m`, `list-m2m`, `list-m2a`, tree view)

- Built: `components/BoSortableList.vue`; used by `list`, `files`, `list-o2m`, `list-m2m`, `list-m2a`,
  `collection-item-multiple-dropdown`, `list-o2m-tree-view` (NestedDraggable, `tree`).
- List `ul.space-y-2` (vuedraggable, `force-fallback`, handle `.drag-handle`, only `.draggable` rows move); row
  (Directus `list-interface` mixin):
  `flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 dark:border-gray-800 dark:bg-white/[0.03]`;
  drag handle `drag_handle` (sm) `cursor-grab text-gray-500 dark:text-gray-400` (mouse only); chosen row `opacity-50`,
  ghost `shadow-theme-lg`. Rows that cannot move (deleted, disabled field, sorting off) have no handle and no move
  items.
- Nested trees (a `group` is set: Data Model collections and fields, `list-o2m-tree-view`): `animation` 150 ms,
  `swap-threshold` 0.3 (Directus data model), `fallback-on-body` (the dragged clone does not push the nested lists) and
  `empty-insert-threshold` 20px (owner 2026-10-21, smoother drags into a group).
- Row content of the interfaces: a button that opens the item
  `min-w-0 flex-1 rounded text-start text-sm text-gray-800 FOCUS dark:text-white/90`; deleted rows
  `text-error-600 line-through dark:text-error-400`; link `ICON_BTN` `launch` (`navigate_to_item`); Remove.
- Menu: `ICON_BTN` `more_vert` (class `row-menu`, `aria-label` `item_options` with the row name) + Dropdown menu recipe
  (`align="end"`): the row actions of the interface, then "Move up" (`arrow_upward`), "Move down" (`arrow_downward`);
  the tree view adds "Indent" (`format_indent_increase`) and "Outdent" (`format_indent_decrease`). Move up is `disabled`
  on the first row, Move down on the last, Indent on the first row (no previous sibling), Outdent at the root; strings
  in the overlay (D-60). The menu is hidden when a row has no item. Deviation: no separator between the row actions and
  the move items (BoMenu has no separator item).
- After a move, focus returns to the moved row's menu trigger and a `sr-only` `aria-live="polite"` `aria-atomic` region
  says the new position (`moved_to_position`, overlay string).

### Remove button (`BoRemove`; Directus `v-remove`)

- Built: `components/BoRemove.vue` (+ `getRemoveAction` for row-menu items).
- `ICON_BTN` with the destructive hover (`hover:text-error-600 dark:hover:text-error-400`), icon (sm) by the Directus
  rule: `delete` "Remove item" (`remove_item`), `close` "Deselect" (`deselect`, local or deselectable items),
  `settings_backup_restore` "Undo removed item" (`undo_removed_item`, deleted rows); `aria-label` = that text, `title`
  when enabled; the caller's classes (e.g. a round button on an image) come through `$attrs`.
- Items with unsaved edits (or `confirm`) ask first: Modal (BoDialog) `batch_delete_confirm` with Cancel (secondary) and
  Delete (danger, `delete_label`).

### Field label row (Q-1; Directus `form-field-label`, `form-field-menu`)

- Built: `components/form/FormFieldLabel.vue`, `FormFieldMenu.vue`, `FormField.vue`, `FormFieldRawEditor.vue`.
- Row: `group mb-1.5 flex min-h-6 items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90` (the Tier
  1 Label, owner 2026-10-17); the name is the `<label for>` (`min-w-0 truncate`, full name in `title`; its `id` is used
  by `aria-labelledby` for groups); batch-edit Checkbox (labelled by the label) before it (Directus batch mode).
  Disabled field: `text-gray-500 dark:text-gray-400`. Deviation: Tier 1 disabled labels are gray-300; the form keeps
  disabled labels readable (4.97:1).
- Required: the Tier 1 required mark + sr-only "required". Edited dot:
  `h-1.5 w-1.5 rounded-full bg-gray-500 dark:bg-gray-400`, Tooltip and sr-only `edited` (Directus uses the subdued text
  color; research R6's `bg-warning-500` is not used); hidden in batch mode, on error and while loading.
- Hidden: light Badge (sm) with `visibility_off` icon and `hidden`; group `badge`: light Badge. Raw value toggle:
  `ICON_BTN h-6 w-6` (`data_object`, Tooltip `toggle_raw_editor`, `aria-pressed`; on
  `bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400`).
- Menu: Reka `DropdownMenuTrigger` `ICON_BTN h-6 w-6` `expand_more` (`aria-label` "<field>: Options"), shown on hover,
  focus and while open
  (`opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100`);
  Dropdown menu recipe items with icons: edit / view raw value, copy, paste, separator, reset to default, undo changes,
  clear value (Directus rules for hidden and disabled items).
- Raw value: Modal (BoDialog) "Edit raw value" / "View raw value" with the code editor (JSON) or the system raw editor,
  Cancel and Done.
- Note (Directus `note`, markdown via `marked` + `dompurify`):
  `mt-1.5 block max-w-[29.25rem] text-theme-xs text-gray-500 dark:text-gray-400`, links
  `text-brand-500 underline hover:text-brand-600 dark:text-brand-400`, in `aria-describedby`.
- Validation text: `mt-1.5 flex items-center gap-1 text-theme-xs text-error-600 dark:text-error-400` (Directus prefix +
  message); with a custom `validation_message`, that text and a `help` icon button (`FOCUS_ERROR`, `aria-label` and
  Tooltip = the default message). Linked by `aria-describedby`.
- Hidden label (e.g. a section header shows the name): sr-only `<label>`; half widths keep a `mb-1.5 h-6` spacer.

### ValidationErrors notice (Directus `validation-errors`)

- Built: `components/form/ValidationErrors.vue`, `ValidationNestedGroups.vue`, `ValidationNestedGroupsList.vue`.
- Alert error recipe (BoNotice `danger`, `role="alert"`), `col-span-full`; title
  `mb-1 text-sm font-semibold text-gray-800 dark:text-white/90` `validation_errors_notice`.
- List `mt-2 list-disc space-y-1 ps-5 text-sm`; each entry: field name as
  `<button type="button" class="rounded font-medium text-gray-800 underline underline-offset-2 hover:text-gray-700 FOCUS dark:text-white/90">`
  (scrolls to the field and focuses it, as the Directus link; "(hidden)" / "hidden in group" suffixes as Directus) + the
  message `text-gray-500 dark:text-gray-400` (custom validation messages as written).
- Nested validation (Directus validation structure): a toggle `expand_circle_down` (`aria-label` `toggle`,
  `aria-expanded`, rotated when collapsed) and nested lists (`list-disc` for "and", `list-[square]` for "or", uppercase
  group labels, field names in `strong`).

### Flow dialogs (`FlowDialogs`; Directus `flow-dialogs`)

- Built: `interfaces/presentation-header/FlowDialogs.vue`; used by `presentation-header`, `presentation-links` and
  DrawerItem.
- Modal recipe (BoDialog): unsaved changes (`unsaved_changes`, `run_flow_on_current_edited_confirm`) with Cancel
  (secondary) and the confirm button; custom confirmation (the flow's description as title) with the flow's fields as a
  form grid (autofocus), Cancel and the confirm button (disabled until the required fields are filled). Enter does not
  confirm (Directus `@apply`), the button does.
- Result (owner 2026-12-21): a success toast (`notify`, NoticeStack) or the error dialog with the error code and
  message (`showUnexpectedError`), as Directus `notify`/`unexpectedError`. Before, a Notice under the dialogs (D-45)
  fell under the form at the end of the page, and an error without a translation read only "Unexpected Error".
- Open: BoDialog (all 013 dialogs) has no close button in the corner; Esc, the outside click and Cancel close it. The
  Tier 1 Modal recipe has one. `persistent` (Directus `v-dialog persistent`, e.g. the 016 create role and create policy
  dialogs) ignores the outside click; Esc and Cancel still close.

## Tier 3 recipes, nháp (014)

**Draft (nháp, 014)** for the open questions Q-2 to Q-12 of `specs/014-content-module/spec.md`, written before the code
(FR-110), then updated to the code as built (T098) like the 013 recipes: each recipe names the files it describes
(`apps/web/src/components/`, `layouts/`, `modules/content/`, `interfaces/_system/system-filter/`). "Deviation" lines say
where the code differs from the first draft, with the reason; "Open" lines are questions for the design owner. The
design owner reviews them before 014 closes (SC-009; review checklist
`specs/014-content-module/design-review/README.md`). Behaviour is the Directus one (screens of `modules/content`,
`layouts/*`, `views/private/components/*`); classes reuse the Tier 1 recipes and the 013 Tier 3 recipes (`FOCUS`,
`ICON_BTN`, `POPOVER`, `PROGRESS`). Every color pair is already in the contrast table of `migration-guide.md` (no new
pair in 014).

Shared menu classes (Reka `DropdownMenu`, declared locally in each component): panel
`z-99999 min-w-40 space-y-1 rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800`;
item
`flex w-full cursor-pointer items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-start text-theme-sm font-medium text-gray-700 outline-hidden data-[highlighted]:bg-gray-100 data-[highlighted]:text-gray-800 data-[disabled]:text-gray-300 dark:text-gray-400 dark:data-[highlighted]:bg-white/5 dark:data-[highlighted]:text-gray-300`
with a `sm` icon `text-gray-500 dark:text-gray-400`; checked radio item `menu-dropdown-item-active`; danger item
`text-error-600 data-[highlighted]:bg-error-50 dark:text-error-400 dark:data-[highlighted]:bg-error-500/15`; separator
`my-1 border-t border-gray-200 dark:border-gray-800`. Simple menus use `BoMenu` (same classes, items as data).

### Data table and pagination (Q-2; `BoTable` extended, `BoPagination`; Directus `v-table`, `v-pagination`)

Built: `components/BoTable.vue`, `components/BoPagination.vue`,
`layouts/tabular/{Tabular,TabularActions,TabularOptions}.vue`.

- `BoTable` (013 recipe "Table, simple") gains optional props only: `fixedHeader` (the table sits in its own
  `min-h-0 flex-1 overflow-auto` scroller of the layout height, the header stays sticky), column `width`, `align`
  (`text-start` / `text-center` / `text-end` on `th` and cells), `description` (header `title` plus an sr-only
  "(description)"), `sortable`, `rowHeight` (Directus spacing), `allowHeaderReorder`, the `manual-sort` event
  (`{ item, to }`) and a `header-context-menu` slot. `grid` (043) makes it a `role="grid"` with one focusable cell: the
  Spreadsheet layout (Q-63) only.
- Digits (D-276, owner 2027-01-01): the table has `tabular-nums`, and so has every `input[type='number']` (`base.css`): in
  Space Grotesk seven `1` are 41 px wide and seven `0` 63 px. A column of a number type shown by the `raw` or
  `formatted-value` display is `right` unless the preset has an alignment for it. Thousands separators come from the
  Format option of the Formatted Value display, not by default (a year would read 2.026). The select checkbox is in the
  middle of its row (`[&>span]:flex` on the cell).
- Header button: the label, then `arrow_upward` / `arrow_downward` on the sorted column, else `arrow_drop_down` (`sm`,
  gray-500), `FOCUS`; it opens a Reka Dropdown menu (shared menu classes): radio group `sort_asc` / `sort_desc`
  (disabled when the column cannot sort), separator, radio group `left_align` / `center_align` / `right_align`,
  separator, `pin_column` (icon `keep`) or `unpin_column` (`keep_off`) (D-241), `move_left` / `move_right` (D-69,
  disabled at the ends and at the edge of the pinned columns), a width row (`field_width` text and a number input
  `h-8 w-24`, min 32, Enter applies), separator, `hide_field`. `aria-sort` stays on `th`.
- Column reorder: the header content is draggable (`cursor-grab`), the target `th` shows `border-s-2 border-brand-500`;
  keyboard path = Move left / Move right, announced in a polite live region. Deviation: native HTML drag and drop on the
  header instead of vuedraggable on the header row, so the rows keep the only Draggable.
- Pinned columns (D-241, owner 2026-12-24; column `pinned`, the caller puts them first): the drag handle, select and
  pinned cells are `position: sticky` with an inline `inset-inline-start`, `z-2` in the row (`z-3` with an open editor,
  which may be wider than its cell), `thead` `z-4`, the table `isolate`. They take the row color (`bg-inherit`), so the
  rows are opaque then: `bg-white dark:bg-gray-dark`, hovered or selected `bg-gray-50 dark:bg-gray-800`; header cells
  `bg-white dark:bg-gray-900`. Edge after the last one: a 1 px line, `gray-300 dark:gray-700` (`after:`, a border of a
  collapsed table does not move with a sticky cell). A header is dropped among the pinned or among the other columns
  only. A cell, link or button that gets the focus by keyboard scrolls out from under them. Without a pinned column the
  table is unchanged.
- Add column: the `header-append` cell holds an `ICON_BTN` `add` (`aria-label` and `title` `add_field`) opening a
  `POPOVER` (`w-80`, `align="end"`) with `FieldList` (fields already shown are disabled).
- Manual sort: the 013 row drag handle; while the table is sorted manually each row also has a row menu (`ICON_BTN`
  `h-7 w-7` `more_vert`, `aria-label` `item_options`) with `move_up` / `move_down` (D-69).
- Pagination (`BoPagination`, the TailAdmin data table pagination since D-160, owner 2026-10-22): `nav aria-label`
  (collection name) `flex items-center gap-0.5`, hidden with one page or none; page buttons
  `inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-2 text-sm font-medium FOCUS disabled:cursor-not-allowed disabled:opacity-50`,
  idle `text-gray-700 hover:bg-brand-500/[0.08] hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400`,
  current `bg-brand-500/[0.08] text-brand-600 dark:bg-brand-500/[0.12] dark:text-brand-400` + `aria-current="page"`
  (TailAdmin: `blue-500/[0.08]` and brand-500 text, 4.35:1; brand-600 gives 5.84:1), gaps `…` (`text-gray-500`,
  `aria-hidden`), previous/next bordered icon buttons
  `size-10 rounded-lg border border-gray-300 bg-white text-gray-700 shadow-theme-xs hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] FOCUS`
  (`me-2.5` / `ms-2.5`) with `arrow_back` / `arrow_forward` (mirrored in RTL) and `aria-label` `previous` / `next`; `totalVisible` 7 plus the first and last page
  (`showFirstLast`, Directus tabular values). Compact variant (revisions): `totalVisible` 3, no first/last.
- Footer row:
  `flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 pt-3 dark:border-gray-800` (no bottom
  padding since 2026-10-22: the page padding under it is enough, D-160):
  pagination at the start, `per_page` BoSelect at the end with its label inline
  (`flex items-center gap-2 text-theme-sm text-gray-500 dark:text-gray-400`, trigger `w-24`), shown when a page has 25
  rows or more or the limit is below 25 (Directus). Deviation: the Select is the Tier 1 `h-11` BoSelect, not `h-9` (one
  Select size in the app). Deviation: no skeleton while the count loads; the pagination shows once the count is there.
- Count line (layout actions, `TabularActions`):
  `whitespace-nowrap text-theme-sm text-gray-500 max-sm:sr-only dark:text-gray-400`, `role="status"`
  `aria-live="polite"`, always in the DOM (FR-115b), the sort change in sr-only text. Deviation: below `sm` it is
  screen-reader only, not `display: none` (Directus), so the page change is still announced.
- Ctrl/Cmd + A on the table box selects all (Directus `useShortcut('meta+a')`).

### Cards grid (Q-3; Directus `layouts/cards`)

Built: `layouts/cards/{Cards,CardsActions,CardsOptions}.vue`, `layouts/cards/components/{Card,CardsHeader}.vue`.

- Grid `grid gap-6` with `grid-template-columns: repeat(auto-fill, minmax(0, <size × 40>px))` (inline style from the
  `size` option). Deviation: `size × 40` px instead of the Directus `size × 2.25rem` (40 px is the width its
  `isSingleRow` already uses). D-228 (owner 2026-12-12): every card keeps that width whatever the page width and item
  count, the space left goes after the last column; a card only shrinks when the layout is narrower than one card
  (Directus stretches the columns with `minmax(size, 1fr)` unless the items fit one row). Below `sm` (D-243) the cards
  share the width, two in a row or more for the small sizes, `gap-4`; the width is the same in every folder there too.
- Card:
  `group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/[0.03]`;
  the body is a link (`href` from the router, `flex flex-col gap-2 rounded-xl FOCUS`; Enter opens, Space and click
  toggle the selection in select mode as Directus); image box
  `relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800` with
  `object-cover` (crop) or `object-contain` (SVG `h-3/4 w-3/4 object-contain`); fallback icon
  `lg text-gray-500 dark:text-gray-400` (collection icon, or `insert_drive_file` plus the extension
  `text-theme-xs font-medium uppercase` for files); title
  `truncate text-theme-sm font-medium text-gray-800 dark:text-white/90`, subtitle
  `truncate text-theme-xs text-gray-500 dark:text-gray-400`.
- Selection: a BoCheckbox outside the link (no interactive element inside a link),
  `absolute start-3 top-3 rounded-md bg-white dark:bg-gray-900`,
  `opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100` (always visible in select mode or when any card is
  selected), `aria-label` `select_item_key`; selected card `border-brand-500 ring-1 ring-inset ring-brand-500` (dark
  `brand-400`): a 2px brand border drawn inside the card, as an outer ring is clipped by the scrolling grid of `fill`
  pages (owner 2026-10-21).
- Header bar above the grid (`CardsHeader`):
  `mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-gray-200 px-2 py-2 dark:border-gray-800`:
  select-all BoCheckbox (indeterminate while items are selected, a click clears them), then card size `ICON_BTN`
  (`h-9 w-9`, `grid_view`, `aria-label` `card_size`), sort field BoSelect (`w-44`, sr-only label, sortable fields only),
  direction `ICON_BTN` `sort` (`aria-pressed`, flipped when descending) and the `per_page` BoSelect (tabular rule).
  Deviation: `grid_view` for every size (Material Symbols has no `grid_<n>`); unsortable fields are left out of the
  Select (Directus shows them disabled); the bar is not sticky. Below `sm` (D-243) it is a box (`rounded-2xl p-3`) of
  two lines: select-all and `per_page`, then the sort field over the free width, the direction and the card size.
- Footer: BoPagination (`pt-9`), no skeleton while the count loads (as tabular).
- Loading: 12 skeleton cards (image
  `aspect-square animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800 motion-reduce:animate-none` and a `h-4 w-2/3`
  line), the grid `aria-busy`. Count line as tabular.

### Calendar layout (Q-4; FullCalendar 6 as Directus `layouts/calendar`)

Built: `layouts/calendar/{Calendar,CalendarActions,CalendarOptions}.vue`, `layouts/calendar/calendar.css`.

- FullCalendar keeps its DOM; `calendar.css` sets its variables on `.bo-calendar .fc` (they win over the `:root`
  defaults FullCalendar injects) from the theme, light and `.dark`: `--fc-border-color` gray-200 (dark gray-800),
  `--fc-page-bg-color` white (dark gray-900), `--fc-neutral-bg-color` gray-50 (dark white 3 %), `--fc-today-bg-color` /
  `--fc-highlight-color` brand-50 (dark brand-500 12 %), `--fc-event-bg-color` and `--fc-event-border-color` brand-500,
  `--fc-event-text-color` white, `--fc-now-indicator-color` error-500, buttons: text gray-700, background white, border
  gray-300, hover gray-50, active brand-50 (dark: gray-400 on gray-800, border gray-700).
- Toolbar (`flex-wrap`, gap 0.75rem): buttons are the Tier 1 outline Button look through `.fc .fc-button` (`h-9`,
  `rounded-lg`, `text-theme-sm font-medium`, active `text-brand-600` / dark `brand-400`, disabled 50 %), focus = `FOCUS`
  outline (the FullCalendar box shadow is removed); title `text-lg font-semibold text-gray-800 dark:text-white/90`. The
  toolbar icons FullCalendar renders as unnamed `role="img"` get `aria-hidden` (the button `title` names it). Deviation:
  outline buttons instead of the Directus text buttons; the toolbar is not sticky.
- Day cells, headers and list: `text-theme-sm`, numbers `font-medium`, text gray-700 (dark gray-400); "more" links and
  dot events brand-600 (dark brand-400); selected events `box-shadow 0 0 0 2px brand-300`; select mode puts a Material
  Symbols check box (radio for single select) before the title, as Directus.
- Notice above when the dataset is cut (`dataset_too_large_currently_showing_n_items`): BoNotice warning (Tier 1 Alert).
- `prefers-reduced-motion`: the global rule of `styles/base.css` plus `dragRevertDuration: 0`.
- Keyboard path of the event drag (D-69): the dates are edited in the item form; no extra UI. Count line as tabular.

### Kanban board (Q-5; Directus `layouts/kanban`)

Built: `layouts/kanban/{Kanban,KanbanActions,KanbanOptions}.vue`.

- Board `flex min-h-0 flex-1 gap-4 overflow-x-auto pb-4 custom-scrollbar` (the board scrolls, the page does not,
  FR-116); column `section` (`aria-label` = group title)
  `flex w-72 shrink-0 flex-col rounded-2xl bg-gray-50 dark:bg-white/[0.03]` (`cursor-move` when columns can be
  reordered); column header `flex items-center gap-2 px-3 py-2`: `h3` title
  `truncate text-theme-sm font-medium text-gray-800 dark:text-white/90`, count Badge light, column menu (`ICON_BTN`
  `h-7 w-7` `more_horiz`, `aria-label` `item_options`): `layouts.kanban.edit_group`, delete (danger), separator,
  `move_left` / `move_right` (D-69). The menu shows for relational groups, and for `choices` groups when they can be
  reordered. Deleting a group asks first in a BoDialog (`delete_are_you_sure`, Cancel first, danger Delete, D-74:
  Directus deletes at once).
- Cards list `flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3`. Card
  `relative cursor-pointer rounded-xl border border-gray-200 bg-white p-3 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900 FOCUS`,
  `tabindex="0"` (Enter / Space opens it, as a table row), selected `ring-2 ring-brand-500 dark:ring-brand-400`; content
  in the Directus order: title `mb-1 pe-8 text-theme-sm font-medium text-gray-800 dark:text-white/90`, image
  `mt-1 w-full rounded-lg` (`aspect-[5/3] object-cover` when cropped, else `max-h-64 object-contain`), text
  `mt-1 line-clamp-3 text-theme-xs text-gray-500 dark:text-gray-400`, tags (labels display, 013 Chips), footer row date
  (`text-theme-xs text-gray-500`) and up to 3 avatars `-space-x-2`
  (`h-7 w-7 rounded-full border-2 border-white dark:border-gray-900`, `person` fallback) plus `+N`. Deviation: the title
  is above the image (Directus order), and the avatars are inline `h-7` circles, not the Avatar component.
- Card menu (`ICON_BTN` `h-7 w-7` `more_vert`, `absolute end-2 top-2`, `opacity-0`, visible on card hover, focus within,
  while open, or always on touch): `move_to_group` sub menu (the other columns), `move_up` / `move_down` when the group has a sort field
  (D-69); moves are announced in a polite live region.
- Add group (relational groups, create permission): a column
  `flex w-72 shrink-0 items-start justify-center rounded-2xl border-2 border-dashed border-gray-200 p-3 dark:border-gray-800`
  with a secondary Button `add` (`layouts.kanban.add_group`) opening the add dialog (BoDialog with one Input).
  Deviation: Directus has the dialog but no button for it.
- Drag on a touch screen (D-243): a card or a column moves after a 300 ms hold; a finger that moves more than 5px first
  scrolls the column or the board. Before, a swipe picked up the card, and a drop in another column saved the change. The
  mouse drags at once, as before. The card menu is always visible on touch.
- Drag: `ghost-class` `opacity-50`. Deviation: no drop zone highlight (`bg-brand-50`): vuedraggable gives none and the
  ghost already shows the target place.
- Dataset cut: BoNotice warning above the board, as calendar.

### Map layout (Q-6; `BoMapFrame` of 013; Directus `layouts/map`)

Built: `layouts/map/{MapLayout,MapActions,MapOptions}.vue`, `layouts/map/components/MapView.vue`,
`layouts/map/style.ts`.

- Frame
  `relative h-[calc(100vh-12rem)] min-h-120 w-full overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`,
  `aria-busy` while loading; the map dims (`opacity-90` loading, `opacity-40` on error or without a geometry field).
- Controls: the library control groups are hidden; a column of theme buttons
  `absolute start-3 top-3 flex flex-col gap-2`, each
  `flex h-10 w-10 items-center justify-center rounded-lg bg-white text-gray-700 shadow-theme-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 FOCUS dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700`,
  pressed `bg-brand-50 text-brand-600` (dark `brand-500/15`, `brand-400`): zoom in `add`, zoom out `remove`, geolocate
  `my_location`, fit data `fit_screen`, box select `highlight_alt` (`aria-pressed`; Shift + drag still box-selects). The
  canvas gets the `FOCUS` outline (inset). The Mapbox geocoder and its CSS load only with a Mapbox key.
- Item popup on hover:
  `pointer-events-none fixed z-99999 max-w-[80%] rounded-lg bg-white px-3 py-2 text-theme-sm font-medium text-gray-800 shadow-theme-lg dark:bg-gray-dark dark:text-white/90`,
  the rendered template.
- Feature colors (`style.ts`, read once from the theme): brand-500 for features, orange-500 for hovered and selected
  ones, clusters in brand-300 / orange-200 / error-300 steps. Deviation: selected features are orange-500 (Directus
  `--theme--secondary`), not brand-500 as the draft said.
- Keyboard list (D-69, `MapActions` in the layout actions): a round `h-11 w-11` button `list` (`aria-label`
  `map_items_in_view`) opening a Popover `max-h-80 w-80 overflow-auto rounded-2xl ... p-2` with a heading and up to 100
  items of the map as buttons (open the item; in select mode `aria-pressed` and a check box icon, select).
- Footer (over the map, `absolute end-0 bottom-0 flex gap-3 p-3`): BoPagination (`totalVisible` 7, first/last) and the
  `limit` BoSelect, each on a `rounded-lg bg-white shadow-theme-sm dark:bg-gray-dark` plate.
- Errors over the map (`absolute inset-0 flex items-center justify-center p-6`): the layout error slot on a white plate;
  a geometry error = BoNotice danger `role="alert"` (`layouts.map.invalid_geometry` and the message); loading =
  BoProgressCircular brand-500; no geometry field = BoInfo `layouts.map.no_compatible_fields` (`wrong_location`).
  Deviation: BoNotice danger instead of an Alert error (same Tier 1 Alert classes, BoNotice is the app component).
- Layout options (`MapOptions`): basemap Select (`layouts.map.basemap`, kept in the app store like Directus), geometry
  field Select, display template text Input, cluster Checkbox.

### Search and advanced filter (Q-7; `SearchInput`, `SystemFilter`; Directus `search-input`, `system-filter`)

Built: `components/SearchInput.vue`, `components/FieldList.vue`,
`interfaces/_system/system-filter/{SystemFilter,Nodes,InputGroup,InputComponent}.vue`.

- `SearchInput` (page header actions; also the item select drawer): `role="search"` pill
  `relative flex h-10 items-center rounded-full border border-gray-200 bg-white px-0.75 transition-[width] duration-200 motion-reduce:transition-none dark:border-gray-800 dark:bg-gray-900`
  (as high as the buttons beside it, so every page header has one height; D-276, `h-11` before),
  `w-10` idle (`w-20` when the filter button shows), `w-72 max-w-[calc(100vw-2rem)]` when active or filled (below `md`
  the rest of its line, at least 8rem, so the buttons after it stay on the screen; always open in a page header with two
  lines; `autofocus` does nothing on touch, where it would open the on-screen keyboard; D-243); `ICON_BTN`
  buttons `search`, clear (`close`, `clear_value`) and filter (`filter_list`, `aria-label` `filter`) with a count badge
  `absolute -end-0.5 -bottom-0.5 min-w-4 rounded-full bg-brand-500 px-1 text-theme-xs font-medium text-white` when
  filters are active; input without border (`aria-label` = placeholder or `search_items`). Esc collapses the pill and
  blurs the input (Directus `disable`). Deviation: buttons instead of clickable icons (FR-027); the filter opens in a
  Reka Popover anchored to the pill instead of the inline expand.
- Filter panel: Popover
  `z-99999 w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-gray-200 bg-white p-4 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800`,
  `SystemFilter` inside (016 Q-28: the dark surface is lifted above the table card; nested filter popovers match).
  Inside a drawer the drawer body is the collision boundary and the width is capped by
  `--reka-popover-content-available-width`, so the panel stays within the drawer.
- `SystemFilter`: the rule list in a box
  `mb-2 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900` (no box when `inline`),
  empty = `interfaces.filter.no_rules` in `font-mono text-theme-sm text-gray-500`; rule row = the Directus `.header`
  pill (016 Q-28)
  `flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full border border-gray-200 bg-white py-0.5 ps-1.5 pe-1 text-theme-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90`:
  drag handle (`cursor-grab`), field button (chip button `rounded-md px-1.5 py-0.5 hover:bg-gray-100`, opens `FieldList`
  in a `POPOVER` `w-80`), operator button (same chip, `font-semibold`, BoMenu of `operators.*`), value control, then at
  the end the row menu (`size-7` `more_vert`) and remove (`hover:text-error-500`). Group rows: a logic chip button
  (`and` `bg-brand-50 text-brand-600`, `or` `bg-orange-50 text-orange-700`, dark `/15` with `-400`,
  `text-theme-xs font-semibold`)
  that toggles `_and` / `_or`. Deviation: the logic chip is brand / orange like the Directus primary / secondary, not a
  light Badge. A group (D-171, owner 2026-10-23; Directus indents the children under a pill header) is a card
  `rounded-xl border border-s-[3px] border-gray-200 bg-gray-50 p-3 shadow-theme-xs` (dark `border-gray-800
  bg-white/[0.03]`) whose start border takes the logic color (`border-s-brand-400` AND, `border-s-orange-400` OR; dark
  `-500`); its header row is flat (`flex w-full items-center gap-1`, no pill, the menu and remove at the end) and its
  rows sit inside (`mt-2 ps-4`). While a row is dragged (D-170) `bo-filter-dragging` is on body from the drag start to
  its end: the card border turns `border-dashed border-brand-300` (dark `border-brand-500/40`) on `bg-brand-500/5` and an
  empty group keeps `min-h-8`; the Sortable options stay Directus's.
- Value controls (`InputComponent`): a text input that grows with its text (`size`), Directus patterns and dynamic
  variables (`$NOW(-7 days)`, `$CURRENT_USER`); choices = BoMenu; dates = BoDatePicker in a Popover; json, text, hash,
  geometry = the 013 interface of the same id in a Popover. Deviation: no `allow-other` on choices.
- Add filter: a text Button
  `inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-theme-sm font-medium text-brand-500 hover:bg-brand-50 hover:text-brand-600 dark:text-brand-400 dark:hover:bg-brand-500/15 dark:hover:text-brand-400 FOCUS`
  (`interfaces.filter.add_filter` and an `expand_more` that flips when open) opening a `POPOVER` `w-80`: "And / Or
  group" first, a separator, then `FieldList`. Rule menu: `move_up` / `move_down` (D-69, announced, focus back on the
  menu). Deviation: no "wrap in group" item (no Directus equivalent); delete stays the row's remove button.
- Field list (`FieldList`): a search Input on top, one flat `ul role="tree"` (`aria-label` fields,
  `max-h-80 overflow-auto`) of `treeitem` rows (`aria-level`, roving tabindex, Up/Down/Left/Right/Home/End, Enter/Space,
  the §9 rules of layout-patterns); relational fields have a `chevron_right` toggle (`size-6`, turns 90°, lazy
  children); functions listed under date fields (`auto_awesome`, brand text); no match = `role="status"` text.
  Deviation: no search highlight (BoTextOverflow has none) and no `$version` field yet.
- JSON path form (spec 023, D-187; owner as design owner 2026-10-27: built from this recipe and the Input and Select
  recipes, no new component recipe): with `includeJsonPath` (Content page, item drawer) a json field lists "JSON path
  (Field)" after `count`; choosing it turns the same `POPOVER` into step 2: an `arrow_back` icon Button back to the field
  list, the `json_path` title, a labelled Input for the path (placeholder `Amount, items[*].sku`, error under it with
  `role="alert"` and `aria-describedby`), the type as a labelled Select (Text, Number, Boolean; its listbox opens
  above the popover like the Select of the tabular options) and a small primary Button `json_path_apply`; Enter in the
  input applies; an invalid path shows the error and adds nothing. The rule chip of a json path reads
  `Field › path (Type)` and, with `includeJsonPath`, opens the same form prefilled; elsewhere it is plain text.
- Field compare (spec 028, D-206; owner as design owner 2026-11-01: built from this recipe, no new component recipe):
  with `includeFieldCompare` (Content page only) the value control of `_eq`, `_neq`, `_gt`, `_gte`, `_lt`, `_lte` on a
  number, string, boolean, uuid or date field gets a picker icon Button `swap_horiz` (`size-6` round, `aria-label`
  `field_compare`, the classes of the `{{ }}` toggle) after the input; it opens a BoMenu with `field_compare_value`
  ("Enter a value") first and then the fields of the same type group of the collection of the field, by display name
  (the key in parentheses when two share a name). A chosen field replaces the input by a chip button (`font-mono
  text-theme-sm text-brand-500`, the `swap_horiz` icon, the classes of the rule's field chip, `aria-label`
  `field_compare_with`) that opens the same menu; a field that no longer exists shows its key in `text-error-500` with
  `aria-invalid` and the `field_compare_missing` title. The value is stored as `$FIELD(<key>)`; typed by hand it is read
  the same way; without the prop (item drawer, policies, flows, insights) it stays a plain value in the input.
- Case-insensitive operators (spec 044, D-250.4; owner as design owner 2026-12-30): string fields also list `ieq`, `nieq`
  and `nicontains`, each next to its case-sensitive or insensitive relative, with the text input of `icontains` as the
  value control. Every filter has them but the item rule tab of the read, create, update and delete permissions
  (`excludeInsensitive`), whose rules the API refuses.

### Page header controls (Q-8; bookmark, version menu, save split button, notices)

Built: `modules/content/routes/{CollectionRoute,ItemRoute}.vue`,
`modules/content/components/{BookmarkAdd,VersionMenu}.vue`, `components/SaveOptions.vue`, `components/NoticeStack.vue`,
`layout/PageHeader.vue` (slots `title-append`, `headline-append`).

- Bookmark controls in `title-append` (`flex items-center gap-1`), each
  `inline-flex size-8 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 FOCUS` with a `sm`
  icon: `bookmark` gray-500 (create, opens the dialog), `bookmark` filled `text-brand-500 dark:text-brand-400` (saved),
  `bookmark_save` `text-warning-600 dark:text-warning-400` (unsaved changes of my bookmark, saves), and a reset button
  `settings_backup_restore` gray-500 next to it while my bookmark has unsaved changes; names by `aria-label` and `title`
  (`create_bookmark`, `update_bookmark`, `reset_bookmark`). Deviation: the saved state is a plain icon (not a button; it
  has no action, as Directus) and the hints are `title` attributes, not BoTooltip. A share session gets no bookmark
  controls (it writes no presets, FR-084).
- Bookmark dialog (`BookmarkAdd`): BoDialog (Tier 1 Modal) `create_bookmark`, form `grid grid-cols-2 gap-4`: name
  (`system-input-translated-string`, full width, autofocus), icon picker and color picker (half each); Cancel / Save
  (disabled without a name); Enter submits, Esc or outside click cancels.
- Version menu (`VersionMenu`, `title-append`: after the title on the title row, owner 2026-10-22; no `•`, the
  breadcrumb it followed is gone since D-101): button
  `inline-flex h-8 min-w-0 items-center gap-1 rounded-lg px-2 text-theme-sm text-gray-700 hover:bg-gray-100 FOCUS dark:text-gray-400 dark:hover:bg-white/5`
  with `published_with_changes`, the version name (truncated) and `arrow_drop_down`, `aria-label` "Version: <name>";
  menu (`max-w-64`): radio items main, the global draft and the local versions (checked `bg-brand-50 text-brand-600`,
  dark `brand-500/12` and `brand-400`; a `size-1.5` brand dot plus sr-only `content_edited` marks a version with edits),
  separator, `create_version`, separator, `promote_version` (opens the comparison modal), `rename_version`,
  `delete_version` (danger; `discard_changes` with `undo` for the global draft). Dialogs are BoDialogs (Enter submits
  create/rename; a reserved key shows `reserved_version_key` as the key field error). Deviation: no separate "compare"
  item: promote opens the comparison (Directus). Deviation: the menu is not modal (`:modal="false"`, as v-menu): a modal
  Reka menu sets `aria-hidden` on the page while its controls stay tabbable (axe `aria-hidden-focus`).
- Save split button: primary icon Button `check` (`aria-label` `save`, `rounded-e-none` when the menu follows; (046: the
  item page names it after its action, see Q-67)) and
  `SaveOptions`: secondary icon Button `more_vert` (`rounded-s-none`, `aria-label` `more_save_options`) opening a
  Dropdown with `save_and_stay`, `save_and_create_new` (each with its shortcut hint
  `ms-auto ps-4 text-theme-xs text-gray-500 dark:text-gray-400`), `save_as_copy`, `discard_all_changes`. On a version: primary `beenhere`
  (`save_version`) and a BoMenu with `save_and_return_to_main`, `save_and_quit` (shortcut in the text, BoMenu has no
  hint column), `discard_all_changes`.
- Item actions before save: live preview toggle (secondary icon Button `visibility`, primary while the preview is on,
  `aria-pressed`, `live_preview.enable` / `live_preview.disable`), secondary icon Buttons `delete` and `archive` /
  `unarchive`; `not_allowed` as name and title when disabled. Collection page with a selection: `delete` (secondary,
  `hover:bg-error-600 hover:text-white`), `archive`, `edit` (batch), then the primary `add` (`create_item`). The item
  page `delete` has the same danger hover (design owner, 2026-10-15).
- Title skeleton (item page with a display template):
  `inline-block h-6 w-48 animate-pulse rounded-lg bg-gray-100 align-middle motion-reduce:animate-none dark:bg-gray-800`
  with `aria-label` `loading`. Deviation: `h-6 w-48 bg-gray-100` like the drawer title skeleton of §8 (the draft said
  `h-7 w-64 bg-gray-200`).
- Notices (`NoticeStack` in PrivateView; toasts since D-172, owner 2026-10-23, were under the page header by D-66):
  a `role="status"` `aria-live="polite"` region
  `pointer-events-none fixed inset-x-4 bottom-4 z-99999 flex flex-col items-end gap-2 sm:start-auto sm:end-6 sm:bottom-6 sm:w-80`
  at the bottom end like the Directus notifications-group; at the z of menus, popovers, dialogs and drawers, which are
  teleported after the app and so stay above it (a persistent toast must not block a menu, 2026-10-24); one opaque card per notice
  `pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-s-4 border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900`
  with the type in the start border and the icon (`border-s-<type>-500` also under `dark:`, Alert recipe icon and
  color), title `font-medium`, text, a small ghost `close` Button (`dismiss`); slide in from the end (`motion-safe`).
  Not a tinted BoNotice: a translucent dark background would show the page under it. Notices that are not `persist`
  go after 3 s (Directus notifications store); unexpected errors open a BoDialog with the title, text and
  `[code] message` in a `pre` (`rounded-lg bg-gray-100 p-3 text-theme-xs`), Dismiss. The live region is always in the
  page (empty without notices) so the first notice is announced too (design owner, 2026-10-15).

### Default save action (Q-67; spec 046, D-252; Directus 12 PR 27993)

- Item page save button: icon `check` for every action; `aria-label` is the action that runs (`save_and_quit`,
  `save_and_stay`, `save_and_create_new`; `save` on a singleton), `title` the same with the shortcut in brackets when the
  action has one. Loading from the press until the next page is there (D-252.4).
- `SaveOptions`: `save_and_quit` (`arrow_back`) first; the action of the save button is left out (prop `defaultAction`,
  `save-and-quit` on every other page).
- Settings > Project: Select (half, clearable, placeholder `save_and_quit`) after Default Language with
  `default_save_action_note`.
- Below 640px the button shows its `aria-label` as text (D-243); a long name takes two lines, no new CSS.

### Detail panel sections (Q-9; `SidebarDetail`; Directus `sidebar-detail`)

Built:
`components/sidebar/{SidebarDetail,LayoutSidebarDetail,ArchiveSidebarDetail,RefreshSidebarDetail,ExportSidebarDetail,FlowSidebarDetail}.vue`.

- L-4 section block (layout-patterns §7): each section is its own Reka `AccordionRoot` (single, collapsible) bound to
  `sidebarStore.activeAccordionItem`, so one section is open at a time; item
  `border-b border-gray-200 dark:border-gray-800`; trigger
  `group flex w-full cursor-pointer items-center gap-3 px-5 py-4 text-start FOCUS` with the icon (gray-500), title
  `min-w-0 flex-1 truncate text-theme-sm font-medium text-gray-800 dark:text-white/90`, the badge, and `expand_more`
  turning 180° when open (`motion-reduce:transition-none`); content
  `px-5 pb-5 text-theme-sm text-gray-500 dark:text-gray-400`. Deviation: the badge is a light BoChip with a value, or a
  `size-2` brand dot when it is only "on" (archive, refresh); one AccordionRoot per section because DetailPanel has no
  shared root.
- Layout section (`layers`, `layout_options`): layout BoSelect with item icons, then the layout options stacked
  (`flex flex-col gap-4.5`, BoSelect / BoInput / BoCheckbox with their labels).
- Archive (`archive`) and Refresh (`sync` / `sync_disabled`): one BoSelect each. Deviation: Reka Select items cannot
  have an empty value, so "not archived" and "do not refresh" are the `active` / `none` items.
- Flows (`bolt`): one secondary Button per manual flow (`full-width justify-start`, `flex flex-col gap-3.5`), the flow
  icon with the flow color as a data color (`style`), loading while running, disabled with the reason in a BoTooltip on
  a wrapper (a disabled button gets no pointer events). Deviation: the color is on the icon, not the button background.
- Import / export (`import_export`): recipe Q-12.

### Revisions and comparison (Q-10)

Built: `components/sidebar/{RevisionsSidebarDetail,RevisionsDateGroup,RevisionItem}.vue`,
`components/comparison/{ComparisonModal,ComparisonHeader,ComparisonToggle}.vue`, `components/form/BoForm.vue`
(comparison classes).

- Revisions section (`change_history`, badge = count): loading `PROGRESS` indeterminate, empty `no_revisions` (italic);
  date group heading `h3` `mb-1 px-2 text-theme-xs font-medium uppercase text-gray-500 dark:text-gray-400`, then rows
  (button) `flex w-full gap-3 rounded-lg px-2 py-2 text-start hover:bg-gray-50 FOCUS dark:hover:bg-white/5`: action dot
  `mt-1.5 size-2 rounded-full` (create success-500, update brand-500, delete error-500, version save and others
  warning-500), the action written (`text-theme-sm font-medium`), then time and user
  `truncate text-theme-xs text-gray-500`; `revision_delta_created_externally` on the last page; BoPagination compact,
  centered. Deviation: the dot colors are the recipe ones (Directus: primary for create, update and version save, danger
  for delete); the user name is plain text (Directus nests a user popover button inside the row button, invalid HTML).
- Comparison modal: a Reka Dialog with the Tier 1 Modal overlay
  (`bg-gray-900/40 backdrop-blur-[2px] dark:bg-gray-950/60`) and panel
  `max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-6xl rounded-3xl bg-white dark:bg-gray-900`, sr-only title
  (`promote_version` / `item_revision`); body two columns `grid grid-cols-1 md:grid-cols-2` (the second with
  `md:border-l`), each with a `ComparisonHeader` (`text-lg font-semibold` title, date and `edited_by` user; the incoming
  side of a revision has a BoMenu picker of revisions) over a read-only BoForm (skeleton rows while loading). Differing
  fields: `rounded-sm bg-warning-50 ring-8 ring-warning-50 dark:bg-warning-500/15 dark:ring-warning-500/15` and a
  Checkbox in the label row on the incoming side. `outdated` (version mode): BoNotice warning `main_updated_notice` on
  top. Footer `flex flex-col gap-4 border-t px-6 py-4 lg:flex-row lg:justify-between`: `differences_count`
  (`role="status"`), in revision mode `comparing_to` with `ComparisonToggle` (chip button: "previous" solid brand,
  "latest" light), then the `show_differences_only` Switch, `select_all_differences` Checkbox (n/total), in version mode
  the `delete_version_after_promote` Checkbox, the hint when Apply is disabled (text, `aria-describedby`), Cancel
  (secondary, `close`) and `apply` (primary). Focus returns to the element that opened the modal. Deviation: no shared
  "base / incoming" header row (each column has its header); the panel is a Reka Dialog because BoDialog is fixed at 700
  px; the delete-version choice is a footer Checkbox instead of the Directus keep/delete dialog; no `collab` mode
  (D-68).

### Comments and shares (Q-11)

Built:
`components/sidebar/{CommentsSidebarDetail,CommentInput,CommentItem,CommentItemHeader,SharesSidebarDetail,ShareItem}.vue`.

- Comments section (`chat_bubble_outline`): input first, then date groups with a sticky heading
  (`sticky top-0 z-1 bg-white py-1 text-theme-xs font-medium uppercase text-gray-500 dark:bg-gray-900 dark:text-gray-400`);
  loading `PROGRESS`, empty `no_comments`, load error BoNotice danger.
- Comment input: BoTextarea `min-h-20` (`aria-label` `leave_comment`); typing `@` opens a listbox under the field
  (`absolute inset-x-0 z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900`,
  options avatar `size-6`, name, email `text-theme-xs text-gray-500`) driven by Up/Down/Enter/Esc with
  `aria-activedescendant`; actions `mt-2 flex justify-end gap-2`: Cancel (secondary, while editing or not empty) and the
  primary icon Button `send` (`aria-label` `submit`, BoTooltip `comment_submit_shortcut`); Ctrl/Cmd + Enter posts.
  Deviation: a mention shows as `@<uuid>` while typing (BoTextarea, not v-template-input); no emoji picker and no
  mention button.
- Comment item: header avatar xs, name `text-theme-sm font-medium`, time, BoMenu (edit, delete; delete confirms in a
  BoDialog with Cancel first); text `whitespace-pre-wrap` plain text; mentions `<mark>` as
  `rounded bg-brand-50 px-1 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400` with the HTML-escaped name.
  Deviation: the menu stays visible (Directus swaps the time for it on hover); the text is plain text through DOMPurify,
  not markdown.
- Shares section (`share`, hidden without share permission, FR-083): items, then a full-width primary Button `add`
  `new_share` opening DrawerItem of `directus_shares`. Share item `article`
  `flex flex-col gap-1 rounded-lg border border-gray-200 p-3 dark:border-gray-800`: name
  `truncate text-theme-sm font-medium`, time `text-theme-xs`, menu (`size-7` `more_horiz`): `share_copy_link`,
  `share_send_link`, `edit`, `delete_label` (by permission); a line `text-theme-xs text-gray-500` with uses left
  (error-600 at 0), `lock` with the label `password` when protected, and the status `font-semibold uppercase` (expired
  error-600, upcoming success-600). Deviation: the role is not shown (the Directus `/shares` request has no role name);
  copy uses the clipboard with a notice toast (D-172; in place by D-66 before 2026-10-23).
- Send dialog: BoDialog `share_send_link`: read-only Input of the share link with a secondary icon Button
  `content_copy`, a Textarea of emails (4 rows, comma or new line); Cancel / Send (the API only logs, D-36).

### Export, import and batch dialogs (Q-12)

Built: `components/sidebar/{ExportSidebarDetail,ImportErrorDialog}.vue`, `modules/content/routes/CollectionRoute.vue`
(batch dialogs), `components/drawers/DrawerBatch.vue` (§8 drawer).

- Export dialog: BoDialog (Tier 1 Modal, `max-w-[700px]`) `export_items`, fields in
  `grid grid-cols-1 gap-4 sm:grid-cols-2`: format Select, limit Input (`unlimited` placeholder), location BoRadio
  (`download_file` / `file_library`, disabled when locked to files), folder Select (files) or a normal BoNotice
  `not_available_for_local_downloads`, the count BoNotice full width (`aria-live="polite"`, normal, warning when locked
  to files), Divider, sort field Select, sort direction Select, full-text search Input, filter (`SystemFilter`, labelled
  group), fields (labelled group: removable BoChips plus a brand text button opening `FieldList` in a `POPOVER`); footer
  Cancel / Export (disabled with no field, FR-091). Deviation: the Modal is the 700 px BoDialog, not `max-w-2xl`; the
  count is a BoNotice (Directus v-notice), not a text line; no drag reorder of the chosen fields.
- Import / export section (Q-9): `label_import`, a file picker row
  `flex items-center gap-2 rounded-lg border border-gray-300 p-1.5 focus-within:border-brand-500 dark:border-gray-700`
  (a button with a `size-9` box showing the extension or `folder_open`, the file name, then BoRemove or `attach_file`),
  the `import_background` Checkbox, a full-width primary Import Button (loading); while uploading or importing a
  `rounded-lg bg-brand-500 px-4 py-2.5 text-white` box with the step text and a `PROGRESS` bar; Divider; full-width
  primary `export_items`; a text button `download_page_as_csv` (`text-theme-sm text-gray-500 hover:text-brand-500`) with
  a BoTooltip, disabled when the layout cannot download. Deviation: a file picker row like the Directus one, not the 013
  Upload drop zone.
- Import error dialog: BoDialog `import_data_errors` with a BoNotice danger (summary, then a
  `max-h-80 overflow-auto list-disc` list of `import_data_error_row` lines; a custom message has a focusable `help` icon
  with the raw message in a BoTooltip), Dismiss.
- Batch confirm dialogs (collection page): BoDialog titled with the count (`batch_delete_confirm`,
  `archive_confirm_count`), Cancel first (secondary, focused on open, FR-115d) then danger Delete or primary Archive
  (loading); a failed delete opens `something_went_wrong` with the translated error. Batch edit is `DrawerBatch` (§8).
  Deviation: the 700 px BoDialog, not a small Modal (one dialog size in the app).

## Tier 3 recipes (015)

Recipes for the questions Q-14 to Q-16, Q-18 and Q-19 of `specs/015-files-users-modules/spec.md`, written before the
code (T006, T007, FR-110) and compared with the code at the end of the feature; approved by the design owner on
2026-10-16 (Q-14 with the checkbox name change below). Q-13 and Q-17 are in `layout-patterns.md` §11. Tokens and the
`FOCUS`, `ICON_BTN` helpers as in the 014 recipes.

### Folder cards and drop zone (Q-14; Directus `modules/files/routes/collection.vue`, `folder-section.vue`)

- Folder cards come first in the cards grid through the layout `prepend` slot (`hasPrependContent`), only on the cards
  layout and only without search, filter and special view (Directus). A folder card is the 014 Card with
  `icon="folder"` and `folder` (D-176, owner 2026-10-24: tile `bg-brand-50 dark:bg-brand-500/10`, the icon filled
  `text-brand-500 dark:text-brand-300`: brand-400 fell to 2.6:1 on the dark tile with a dark project color, brand-300
  keeps at least 4.4:1), no image request, the folder name as title and the subtitle "Folder"
  (`$t('folder')`, so the link reads "<name> Folder"); the body is a link to
  `/files/folders/<id>`; the selection BoCheckbox sits outside the link, named "Select <card title>". Selected folders
  and files share the header count (`selection + extraSelection`) and select-all.
- Drop zone over the whole library page while files are dragged from the OS: four fixed bars around the `<main>` box
  (`pointer-events-none fixed z-99999 bg-brand-500`, 2px thick, `aria-hidden`); not shown over a `BoUpload` dropzone
  (`data-dropzone`).
- Notices in the page header notice area (D-66, `BoNotice` info, `aria-live="polite"`): `drop_to_upload`
  (`cloud_upload`) while dragging; `upload_files_indeterminate` with done/total and a BoProgressLinear while uploading;
  removed when done.
- Empty states: the 014 blank state with `folder` icon, `file_count` 0, `no_files_copy` and a primary Button `add_file`
  (disabled with tooltip `not_allowed` without create).
- Built: `modules/files/components/FolderSection.vue` (the 014 `layouts/cards/Card.vue` per folder, `icon="folder"`),
  `layouts/cards/Cards.vue` + `CardsHeader.vue` (`prepend` slot, `hasPrependContent`, `extraSelection`, `select-all`),
  drop zone and notices in `modules/files/routes/FilesCollectionRoute.vue`; folder delete in
  `modules/files/components/DeleteFolderDialog.vue`.
- Owner change (2026-10-16): every card checkbox (folders and files, the shared 014 Card) is named by `aria-labelledby`
  = an sr-only "Select" (`select_item_key` without the item) and the card title, so "Select bo-files"; a card without a
  title keeps `select_item_key` with the item key.

### File page and file details (Q-15; Directus `modules/files/routes/item.vue`, `file-info-sidebar-detail.vue`)

- Preview block above the form, same width as the form (the form card column, D-150): FilePreview (013) in
  `overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03]`
  (the form card padding, owner 2026-10-22), max height
  `max-h-[60vh]` with `object-contain`; under it a secondary small Button `replace_file` (`swap_horiz`), hidden without
  update; the replace dialog is a BoDialog with BoUpload (`fileId`, from URL).
- Header actions (page header L-5, right): delete (danger ghost icon, D-76 dialog), move to folder (`folder_move`,
  dialog with the folder picker), download (`download`, a link), edit image (`tune`, images with update, opens the image
  editor), save split button (014 SaveOptions).
- Folder picker in dialogs: the §11 tree rows without menus, single select (`aria-selected`), the current folder's
  parents open, `disabledFolders` rows `opacity-50` and `aria-disabled`.
- File details section of the detail panel (014 SidebarDetail): a `dl` with rows
  `grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-theme-sm`, `dt` `text-gray-500 dark:text-gray-400`, `dd`
  `text-gray-800 dark:text-white/90 break-words`; dates show the short form with the long form in a BoTooltip; owner and
  editor are links with UserPopover; "open in new window" link with `open_in_new` and sr-only "opens in a new tab"; copy
  id is an `ICON_BTN` `content_copy` with `aria-label` `copy_id`; EXIF rows (camera, exposure, shutter, focal length,
  ISO) after a divider.
- Built: `modules/files/routes/FileItemRoute.vue`, `components/files/FilePreviewReplace.vue`,
  `components/files/FolderPicker.vue`, `modules/files/components/FileInfoSidebarDetail.vue`.
- Deviation: the preview has no `max-h-[60vh]` (FilePreview of 013 sizes the media); delete and move are secondary icon
  Buttons (delete turns `error-600` on hover) as the 014 item page, not a danger ghost; the "open in new window" link
  text already says it opens a new window, so no extra sr-only text; the edit image button is a secondary icon Button
  named `edit` (Directus tooltip).

### Image editor (Q-16; Directus `views/private/components/image-editor.vue`)

- BoDrawer (013) full width (`w-full` at every breakpoint; from the `file-image` field a popup, D-226: 64rem wide at
  most and as high as the window allows), title `editing_image`, subtitle `changes_are_permanent` in
  `text-warning-600 dark:text-warning-500`; header actions: primary save icon Button (`check`, disabled without edits)
  with a menu button (`more_vert`) holding `save_as_new_file` when create is allowed.
- Canvas area `flex-1 bg-gray-900` holding the Cropper.js view; Cropper colors set from the theme (crop box and handles
  `brand-500`, modal backdrop `bg-gray-900/60`) in the editor's CSS, no raw hex.
- Toolbar below the canvas:
  `flex flex-wrap items-center gap-2 border-t border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900`;
  a segmented group of three `ICON_BTN` (`pan_tool` move, `crop` crop, `location_searching` focal point) with
  `aria-pressed`; then rotate (`rotate_90_degrees_ccw`), flip horizontal, flip vertical, aspect ratio menu button (icon
  by ratio, BoMenu with custom ratios, a divider, 16:9, 3:2, 5:4, 7:5, square, free, original; the active item has a
  check); a spacer; reset (`restart_alt`); the dimensions text
  `text-theme-sm tabular-nums text-gray-500 dark:text-gray-400`; a secondary small Button `cancel_crop` /
  `cancel_selection` while cropping. Every button has a name and a BoTooltip.
- Exception (FR-111, owner 2026-10-15): dragging the crop box and the focal point is mouse only, as Directus.
- Built: `components/files/ImageEditor.vue` (BoDrawer `flush`: full width, body without padding), wired in
  `FileItemRoute.vue` and `interfaces/file-image/FileImage.vue`; BoMenu items gained `active` (`menuitemradio` with a
  check) and `divider` for the aspect ratio menu.
- Deviation: the pressed tool is a raised white segment (`bg-white text-gray-800 shadow-theme-xs`,
  `dark:bg-gray-700 dark:text-white`), the TailAdmin segmented control: `brand-500` on `brand-50` failed axe contrast;
  flip horizontal / vertical use the Material `flip` icon (rotated for horizontal) as Material Symbols has no
  `flip_horizontal`; Cropper colors use `--color-brand-500` and `--color-gray-900` at 0.6 opacity.; the subtitle is
  `text-warning-700` in light mode (`warning-600` is 3.49:1 on white, axe failed in CI).

### User box (Q-18; Directus `modules/users/routes/item.vue`)

- Above the form, same width (`max-w-5xl`):
  `flex items-center gap-5 rounded-2xl border border-gray-200 p-5 dark:border-gray-800`; avatar
  `size-20 rounded-full object-cover` (`system-medium-cover`), fallback BoIcon `account_circle` `size-20 text-gray-400`;
  skeleton circle and three lines while loading.
- Text: name `text-lg font-semibold text-gray-800 dark:text-white/90` with `, <title>` in
  `font-normal text-gray-500 dark:text-gray-400`; email and location rows
  `text-theme-sm text-gray-500 dark:text-gray-400` with `alternate_email` / `place` icons (`aria-hidden`).
- Role chip: Badge (Tier 1) light variant by status: active `success`, invited `warning`, draft `light` (gray),
  suspended `error`, archived `light`; the status is also in the text for screen readers (sr-only "(<status>)").
- Built: the user box in `modules/users/routes/UserItemRoute.vue`; information panel
  `modules/users/components/UserInfoSidebarDetail.vue`.
- Deviation: the fallback icon is `text-gray-500 dark:text-gray-400` (`gray-400` on white failed axe contrast); the
  badge uses the Badge light pairs of BoInfo (`success-50`/`success-700`, `warning-50`/`warning-700`,
  `error-50`/`error-700`, `gray-100`/`gray-700`); the sr-only status text is the Directus status label
  (`fields.directus_users.status_<status>`).

### Invite, TFA, token and theme controls (Q-19)

- Invite dialog: BoDialog `invite_users`; BoTextarea `emails` (label linked, placeholder
  `admin@example.com, user@example.com...`), BoSelect `role` (hidden when the route has a role); duplicate emails in an
  error BoNotice inside the dialog; Cancel then primary `invite` (disabled when empty, loading while sending). After
  closing, the page header shows `contact_admin_for_link` (D-83).
- TFA field (`system-mfa-setup`): a block checkbox row (BoCheckbox in a bordered `h-11` box like inputs) with `enabled`
  / `disabled` and a `launch` icon; dialogs: password step (BoInput password, `next`), QR step (the canvas with
  `aria-label` from `tfa_scan_code`, the secret in a `font-mono select-all` output, an OTP BoInput, `done` enabled at 6
  digits), disable (OTP for oneself; admin text for another user; danger button), cancel SSO setup. Errors inline
  (`BoNotice` error).
- Token field (`system-token`): a read-only BoInput (`password` until a new token is shown) with end icon buttons copy,
  generate / regenerate (`add` / `refresh`) and remove (`clear`), each named; notices under it; regenerate and remove
  confirm in danger BoDialogs.
- Theme picker (`system-theme`): a radio group (Reka RadioGroup) of cards `grid grid-cols-2 gap-4 sm:grid-cols-3`, each
  `rounded-xl border p-2` (selected `border-brand-500 ring-2 ring-brand-500/20`) with the 200×140 Directus theme preview
  SVG (colors inline from the theme data) and the radio label; under it a hint `theme_applies_in_directus`
  (`text-theme-xs text-gray-500`).
- Theme overrides (`system-theme-overrides`): groups as disclosure buttons (`aria-expanded`, `font-mono text-theme-sm`,
  a dot when a value is set), rules as rows `grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.5rem] items-center gap-2`
  (`rule:` label, text input with the default as placeholder, a swatch `size-5 rounded border` with the value as inline
  background when it parses as a color); the whole block `lang="en-US" dir="ltr"`.
- Built: `modules/users/components/UsersInvite.vue`; `interfaces/_system/system-mfa-setup`, `system-token`,
  `system-theme` (+ `ThemePreview.vue`, data `theme/theme-presets.json`), `system-theme-overrides` (+ group and rule
  components), `system-language`, `system-input-password`.
- Deviation: an email of a known user is not an error (Directus `UsersService.inviteUser` skips it); only a
  `RECORD_NOT_UNIQUE` answer shows in the dialog. The QR code is an `<img>` of the data URL (`alt` from
  `tfa_scan_code`), not a canvas. The token field is built on the form `InputField` (the VInput port), not BoInput. The
  `theme_applies_in_directus` hint reads "The theme is saved to your profile. The Backoffice look does not change."
  (owner, 2026-10-16: no other app named, D-88). In the overrides each rule input is named by its full path
  (`navigation.background`), and the root rules sit in a collapsed `globals` group, as Directus.

## Tier 3 recipes, nháp (016)

Drafts for the questions Q-21, Q-22, Q-23, Q-25, Q-26 and Q-27 of `specs/016-settings-module/spec.md`, written before
the code (T006, T007, FR-107); approved by the owner on 2026-10-17. Q-20 and Q-24 are in `layout-patterns.md` §12.
Tokens and the `FOCUS`, `ICON_BTN` helpers as in the 014 recipes.

### Field grid (Q-21; Directus `routes/data-model/fields/components/fields-management.vue`, `FieldSelect.vue`)

- Heading `fields_and_layout` (`text-theme-sm font-medium text-gray-800 dark:text-white/90`) with a Badge
  `saves_automatically` (light gray). Below, a two-column grid (`grid grid-cols-2 gap-3`, one column below 600px);
  `half` takes one column, `full` and `fill` take both (fill only differs on the item form).
- Field row: a read-only box like Input
  (`h-11 rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900`) holding the drag handle
  (`drag_indicator`, mouse only), the key in `font-mono`, the required mark (`*`, see Field), the
  interface name in `text-gray-500`, then status icons with tooltips (`vpn_key` primary key, `report_problem` in
  `text-warning-500` for no meta, `visibility_off`, `open_in_new` link to the related collection) and the row menu
  (`more_vert`). The box is a link to the field drawer.
- Locked system fields come first: same box, `bg-gray-50 text-gray-500 dark:bg-white/[0.03]`, a `lock` icon with the
  tooltip `system_fields_locked`, no handle, no menu.
- Group field: a container spanning its width with a header row (handle, name, required mark, `visibility_off`, menu) and its own
  grid inside (`rounded-xl border border-dashed border-gray-300 p-3 dark:border-gray-700`); an empty group shows a
  `min-h-11` drop area.
- Row menu (BoMenu): `edit_field`, `duplicate_field`, hide/show, divider, `half_width` / `full_width` / `fill_width`
  (current one disabled), divider, `delete_field` (`text-error-600`), divider, then the D-96 move items of the
  SortableList row (Move up, Move down, Into the group above (only below a group), Out of the group), as the collection
  tree.
- Under the grid: a full-width secondary Button `create_field` (`add`) and a dashed Button
  `create_in_advanced_field_creation_mode` opening a BoMenu of the ten types with dividers as Directus.
- Duplicate dialog (BoDialog `duplicate_where_to`): collection select (`system-collection`) and key (BoInput `dbSafe`,
  default `<field>_copy`); Cancel first. Delete dialog: `delete_field_are_you_sure`, danger Button.

### Field drawer (Q-22; Directus `field-detail/field-detail.vue`, `field-detail-simple/*`, `field-detail-advanced/*`)

- BoDrawer, full width up to `max-w-5xl`, title `creating_new_field` / `field_in_collection`.
- Simple mode: header search (SearchInput `search_field`, autofocus). Body: one section per interface group
  (`interface_group_*` heading `text-theme-xs uppercase tracking-wide text-gray-500`), then a grid of interface cards
  (`grid gap-3`, 1/2/3/4 columns from the window widths 0/400/600/840 like Directus). A card is a `radio` of a
  `radiogroup` (arrow keys move, Enter/Space choose): `rounded-xl border border-gray-200 p-3`, the `preview` SVG in a
  `h-20 rounded-lg bg-gray-50 dark:bg-white/[0.03]` box (`text-gray-500`, `currentColor`) or the interface icon, then
  the name `text-theme-sm`. Chosen: `border-brand-500 ring-2 ring-brand-500/20`; the others `opacity-50`.
- The configuration panel opens in the grid right after the chosen card's row (`col-span-full`,
  `rounded-xl bg-gray-50 p-4 dark:bg-white/[0.03]`): key (`dbSafe`, `font-mono`, focused on open), type select, default
  value, required checkbox, the relationship block, the standard options form; at the end Save (primary, disabled until
  ready) and the link-styled Button `continue_in_advanced_field_creation_mode`.
- Advanced mode: the drawer body is two columns: a vertical BoTabs list (`w-56`, rows `menu-dropdown-item`, a
  `size-1.5 rounded-full bg-brand-500` dot when the tab holds a value; the active row `bg-brand-50 text-brand-600`,
  `text-brand-500` on `brand-50` failing axe color-contrast, T114) and the tab content. Header: Save icon Button
  (`check`, `aria-label` `save`). Below 1024px the tab list becomes a horizontal scrolling BoTabs on top.
- Relationship tab: a `new_data_alert` BoNotice (warning) listing the collections and fields that will be created.
  Related collection / field selects: a `font-mono` BoInput with a trailing `list_alt` icon Button (`aria-label`
  `select_existing`) opening a BoMenu (managed collections, divider, `system` group); a value that matches an existing
  collection shows `text-success-700` and a `check` icon.

### Permissions matrix (Q-23; Directus `interfaces/_system/system-permissions/*`)

- A Table (`BoTable` look) with a sr-only caption: first column `collection` (key in `font-mono`, tooltip the display
  name, two text Buttons `all` / `none`), then five action columns (create, read, update, delete, share) and a remove
  icon Button (`close`, `aria-label` `remove`). A divider row `system_collections`
  (`bg-gray-50 text-theme-xs uppercase`) separates system collections. The row header is a `th scope="row"`; cells keep
  `px-1` around the chips (`ps-3 pe-2` for the collection cell) so the six columns fit the 706px form at 1109px without
  horizontal scroll. Below `md` (D-243) the matrix scrolls sideways in its box and the collection column stays in place
  (`max-md:sticky max-md:start-0 max-md:z-1`, opaque `bg-white` / dark `bg-gray-dark`).
- Action chip: a `button` with `aria-haspopup="menu"`, `rounded-full px-2.5 py-0.5 text-theme-xs font-medium`, the
  action name always shown and the level in an sr-only text: all =
  `bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500` + `check` icon; none =
  `border border-gray-300 text-gray-500 dark:border-gray-700` + `block` icon; custom =
  `bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400` + `rule` icon. App-minimal chips are
  static (`cursor-default`, a `lock` icon, tooltip `required_for_app_access`). Menu: `all_access`, `no_access`, divider,
  `use_custom`. An import or export chip of a collection whose toggle is off (spec 025, FR-025) keeps its level colors
  and adds `outline-1 outline-dashed outline-offset-2 outline-gray-500 focus-visible:outline-solid`, with the hint in
  `title` and in the accessible name; no opacity (M-1).
- Footer (with `app_access`): `reset_system_permissions_to` followed by two link Buttons `app_access_minimum` and
  `recommended_defaults`; confirmation BoDialog with Cancel first. Add collection: a secondary Button
  `permission_add_collection` opening a BoMenu (managed collections, divider, system ones; existing rows disabled).
- `admin_access`: a BoNotice info `admins_have_all_permissions` instead of the table.
- Detail drawer: BoDrawer `<policy> → <collection> → <action>`, vertical BoTabs as Q-22 with the dot; notices
  (`permissions_for_policy`…) as BoNotice info on top of each tab; the field tab is a BoCheckboxTree with `all` / `none`
  text Buttons; the app-minimal values sit read-only under a BoNotice warning `the_following_are_minimum_permissions`.

### Settings system controls (Q-25)

- `system-modules`: a BoSortableList; a module row is `flex h-11 items-center gap-3` with handle, icon, name and a
  BoSwitch `enabled` (a `lock` icon instead for `locked`); a link row adds a `clear` icon Button and opens the
  `custom_link` BoDrawer (name, icon, url, all required) on click; a secondary Button `add_link` below. The Directus
  documentation link (D-100) and the modules without a port, `visual` and `deployments` (D-41, owner 2026-10-21), are
  not listed, only kept in the value at their place.
- `system-fields`: a BoSortableList of field paths (`font-mono`, `→` between levels, `functions.<fn>` for functions), a
  remove icon Button per row, and a secondary Button `add_field` opening the FieldList menu.
- `system-folder`: a read-only Input with the folder path (root `interfaces.system-folder.root_name`, a `folder_special`
  / `folder_open` icon inside) and a trailing `folder` icon Button opening a Popover with the 015 FolderPicker tree (its
  root row named `interfaces.system-folder.root_name`).
- `system-scope`: a Select with the current user or role first (its name), then `all_users`, `user: select…`,
  `role: select…`; the two last open DrawerCollection.
- `system-owner`: a read-only row with the owner email and an `edit` icon Button (tooltip
  `interfaces.system-owner.edit`) opening a BoDrawer with the 012 SetupForm fields; Save disabled until changed.

### Preset editor (Q-26; Directus `routes/presets/item.vue`)

- The form (BoForm, `max-w-5xl`) with name, icon, color (the 014 BookmarkAdd interfaces), collection, scope, layout,
  search and filter, then a BoDivider `layout_preview`. Below, the chosen layout in a bordered box
  (`rounded-2xl border border-gray-200 p-4 dark:border-gray-800`, read-only, `min-h-96`); without collection or layout,
  a BoNotice info `no_layout_collection_selected_yet`. The layout options and layout sidebar go to the detail panel.
- The preset and translation lists use the 014 table (Q-2) and blank states.

### Data model dialogs (Q-27)

- New collection: BoDrawer `creating_new_collection` with horizontal BoTabs over the form (`collection_setup`,
  `optional_system_fields`, the second disabled until a name is set; two steps, and a vertical list leaves the 640px
  drawer too narrow); header icon Button `arrow_forward` (`next`) then `check` (`finish_setup`). Step 1: BoNotice info,
  name (`font-mono`, `dbSafe`, required mark, note `collection_names_are_case_sensitive`), singleton checkbox, divider,
  primary key name and type select. Step 2: BoNotice info and six rows `flex items-center gap-3`: a BoCheckbox, the
  field label, a `font-mono` name input, the field icon; focusing the input checks the box.
- New role: BoDialog `create_role` with one Input (`role_name`), Cancel first, Save disabled when empty. New policy: the
  same with two BoCheckbox rows (`app_access`, `admin_access`, label `enabled`). Duplicate policy: BoDialog
  `duplicate_policy` with the name prefilled `<name> (copy)`.
- Delete collection or folder: BoDialog with a danger BoNotice `delete_collection_peer_dependencies` listing "field
  (collection)" when relations depend on it; Cancel first and focused; danger Button.

## Tier 3 recipes, 017, duyệt 2026-10-17

Drafts for the questions Q-30 to Q-33 of `specs/017-flows-editor/spec.md`, written before the code (T005, FR-107) and
updated to it (T101, 2026-10-17, after the axe scans of T094); approved by the design owner on 2026-10-17. Q-29 (canvas)
is in `layout-patterns.md` §13. Tokens and the `FOCUS`, `ICON_BTN` helpers as in the 014 recipes. "Primary" below is
`brand`, "secondary" (Directus `--theme--secondary`) is `orange`.

### Flow operation panel (Q-30; Directus `components/operation.vue`, `options-overview.vue`, `v-workspace-tile.vue`)

- Box:
  `absolute w-[252px] h-[252px] rounded-xl border border-gray-200 bg-white shadow-theme-xs dark:border-gray-800 dark:bg-gray-900`,
  attribute `data-panel-key`, `data-pos-x`, `data-pos-y`. Selected for drag: `shadow-theme-md`.
- Header (`flex h-10 items-center gap-2 border-b border-gray-200 px-3 dark:border-gray-800`): type icon
  (`text-brand-500`, a reject child `text-orange-500`; trigger `offline_bolt`), type name
  `text-theme-xs font-medium uppercase text-gray-500`. In edit mode at the end: pencil `ICON_BTN` (`edit`, `aria-label`
  edit) and, for operations, a `more_vert` `ICON_BTN` opening BoMenu `copy_to` (disabled for unsaved `_` ids),
  `duplicate`, `delete` (`text-error-600`).
- Body (`px-3 pt-2 pb-0.5`, not a flex column: that squeezed the title): title = operation name
  `text-theme-sm font-semibold text-gray-800 dark:text-white/90 truncate`, tooltip the key; then a `<dl>` (`mt-2`,
  `gap-1`) of overview rows, so that the event trigger fits above its footer: `dt` `text-theme-xs text-gray-500`, `dd`
  `text-theme-sm text-gray-700 dark:text-gray-300 font-mono break-all line-clamp-2`; copy `ICON_BTN` `content_copy`
  after a copyable value. All text is plain interpolation.
- Trigger footer (`border-t px-3 py-2`): status dot (`size-2 rounded-full bg-brand-500` active, `bg-gray-400`
  inactive) + in edit mode a compact BoSelect (`h-8`; `active` / `inactive`), in view mode the text.
- Handles: round buttons on the right edge, 32 × 32 hit area with a 20 px icon: resolve `check_circle` `text-brand-500`
  at 10 cells from the top, reject `cancel` `text-orange-500` at 12 cells; input `adjust` `text-gray-400` on the left
  edge at 3 cells (operations only). Hint "+" (`add_circle_outline`) next to a free handle on hover in edit mode.
  Tooltips `operation_handle_resolve` / `operation_handle_reject`.
- Subdued (flow inactive or loner): `opacity-50` and an sr-only line ("not linked to the trigger" / "flow inactive").
- Drag position label while moving: `absolute -top-6 start-0 rounded bg-gray-800 px-1.5 text-theme-xs text-white`
  showing `(x:y)`.
- Error boundary: a danger BoNotice `unexpected_error` inside the body.

### Flow operation drawer (Q-31; Directus `components/operation-detail.vue`)

- BoDrawer `persistent`, `max-w-3xl`, title `create_operation` / `edit_operation`, subtitle the flow name, icon
  `offline_bolt`; one primary header action Done (`check`), disabled without type or with a duplicate key.
- First row `grid grid-cols-2 gap-6`: Name (BoInput, placeholder the chosen type name) and Key (BoInput `dbSafe`,
  `font-mono`, placeholder the generated key, error `operation_key_unique_error` linked by `aria-describedby`).
- Type: BoFancySelect (the 016 Field drawer recipe) with icon, name and description of the 15 operations; once chosen
  only the chosen card stays with a change button. The name is one line, the description wraps (2027-01-01).
  Description and change button `text-gray-600` (`gray-500` is 4.46:1 on the chosen card's `brand-50`).
- Options: the form of ExtensionOptions (BoForm grid of §8) with the raw editor toggle; for `mail` an info BoNotice
  `operations_mail_not_sent_notice` above the form (D-106). Unknown type: danger BoNotice `operation_not_found` with a
  text button to reset the type.

### Flow logs (Q-32; Directus `components/logs-sidebar-detail.vue`, `logs-drawer.vue`)

- Detail panel section (SidebarDetail) `logs`, icon `fact_check`, badge = abbreviated count. Top: a toggle button
  `show_failed_only` with `aria-pressed` (`text-theme-sm`; icon `circle` `text-gray-500`, pressed `cancel`
  `text-orange-700`, dark `text-gray-400` / `text-orange-400`). Loading: BoProgressLinear indeterminate.
- List: one open BoDetail per day (its title the day), a `<ul data-flow-log>` of rows; a row is a full-width button
  `flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-white/5` with `check_circle`
  `text-brand-500` (resolve, label `success`) or `cancel` `text-orange-700` (other, label `flow_run_failed`; dark
  `text-orange-400`; `orange-500` is 3.01:1 on white) and the relative time in `text-theme-sm`. Empty:
  `text-theme-sm text-gray-500` `no_logs` / `no_logs_on_page`. Pager: BoPagination compact (3 visible).
- Log drawer: BoDrawer (not persistent), title the run time, icon `fact_check`. Body is an `<ol>` timeline: each step a
  `relative ps-6` item with a dot (`absolute -start-1.5 top-1.5 size-3 rounded-full`, `bg-brand-500` default and
  resolve, `bg-orange-500` reject) on a `border-s border-gray-200 dark:border-gray-800` line; heading = name
  (`font-medium`, tooltip key) + type in `text-gray-500`; under it BoDetail sections Options / Payload (/ Accountability
  for the trigger), each a
  `<pre class="overflow-x-auto rounded-lg bg-gray-50 p-3 font-mono text-theme-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">`.

### Flow list, flow drawer and dialogs (Q-33; Directus `overview.vue`, `flow-drawer.vue`, `flow.vue`)

- List: Data table (Q-2) with columns icon (42 px, flow icon in the flow color inline, default `text-brand-500`), Status
  (Badge: `active` brand light, `inactive` gray light), Name, Description (truncate); header "+" Button (`create_flow`,
  disabled with tooltip `not_allowed`); row menu `more_vert` (BoMenu: `set_flow_inactive` `block` / `set_flow_active`
  `check`, `edit_flow` `edit`, divider, `delete_flow` `text-error-600`; 045: also `duplicate_flow`, see Q-66). Empty: the
  014 blank state with `bolt`, `no_flows`, `no_flows_copy` and the create Button.
- Flow drawer: BoDrawer `persistent`, title `creating_new_flow` / `updating_flow`, vertical BoTabs (Q-22) `flow_setup`
  and `trigger_setup` (second disabled without a name). Flow setup grid: Name (half, required mark, autofocus), Status
  (half), Description (full), Icon (half), Color (half), Divider, `flow_tracking` select (full). Trigger setup:
  BoFancySelect of the five triggers, then the options BoForm. Header action changes with the tab: Next
  (`arrow_forward`), Save / Finish Setup (`check`).
- Copy To dialog: BoDialog `copy_to` with one BoSelect of the other flows; empty → info BoNotice `no_other_flows_copy`;
  Cancel first, confirm primary (disabled without choice).
- Delete flow dialog: BoDialog `flow_delete_confirm`, Cancel first, danger Button `delete_label`.

### Flow list tools (Q-66; spec 045, D-251; Directus 12 PR 28206, 27472), duyệt 2026-12-30

- Header: `SearchInput` (Q-7) with the filter button before the batch and "+" buttons, placeholder `search_flow`, also
  when there is no flow. The filter runs on the page: `fieldFilter` keeps the plain fields of `directus_flows`,
  `fieldChoices` gives Status, Trigger and accountability a select.
- No match: the Content blank state (`search`, `no_results`, `no_results_copy`, Button `clear_filters`), apart from
  `no_flows`. An sr-only `role="status"` reads `flows_shown`. Matches are not highlighted: the search ignores diacritics.
- Row menu: `duplicate_flow` (`content_copy`) between `edit_flow` and `delete_flow`, disabled without the create permission of
  flows and operations.
- Duplicate dialog: BoDialog `duplicate_flow` with the description `duplicate_flow_note`, one Input (label `flow_name`,
  prefilled `<name> (copy)`, focused), Cancel first, primary Button `duplicate` disabled when the name is empty. On success a
  toast `duplicate_flow_success`, the page stays.
- Flow drawer: Name (half, next to Status) is the translated string input: a text input with the `translate` button at its
  end, or the chosen key as a button that clears it. The key is `brand-600` on `brand-50` (dark `brand-400`); a click on the
  label does not press it.

## Tier 3 recipes, 018, duyệt 2026-10-18

Drafts for the questions Q-36 to Q-39 of `specs/018-insights-activity-notifications/spec.md`, written before the code
(T004, FR-107) and updated to it (T120, after the axe scans of waves 1 to 3); approved by the design owner on
2026-10-18. Q-34 and Q-35 (dashboard grid, tiles, charts) are in `layout-patterns.md` §14. Tokens and the `FOCUS`,
`ICON_BTN` helpers as in the 014 recipes.

### Metric and metric list (Q-36; Directus `panels/metric`, `panels/metric-list`)

- Metric: one value centered in the tile body, `font-semibold text-gray-800 dark:text-white/90`, size fitted to the tile
  by the Directus auto-fit; `textAlign`, `fontWeight`, `fontStyle` and `font` (`sans-serif` → `font-outfit`, `serif`,
  `monospace` → `font-mono`) from the options.
- Metric list: rows `flex items-center justify-between gap-3 py-1.5 text-theme-sm`, label via the field display, value
  `font-medium tabular-nums`; under each row a bar `h-1.5 rounded-full bg-gray-100 dark:bg-gray-800` filled to the value
  share in the panel color (default `bg-brand-500`).
- Conditional formatting: the matching rule's `color` is user data (inline style), as Directus.
- Directus metadata colors (Q-36, decided 2026-10-17, shades 2026-10-18): `var(--theme--primary)`,
  `--theme--primary-subdued`, `--blue`, `--blue-25`, `--theme--danger`, `--danger-25`, `--purple`, `--purple-25` (the
  Activity `action` labels, the danger divider of the user page) are aliased in `apps/web/src/styles/base.css`. Text:
  `brand-600`, `blue-light-700`, `error-700`, `theme-purple-500` mixed 80 % with `gray-900` (4.5:1 on white and on the
  tint; the -500 shades of the draft fail it); tints `brand-50`, `blue-light-50`, `error-50`, `theme-purple-500` 12 % on
  white. Dark: text `brand-400`, `blue-light-400`, `error-400`, `theme-purple-500` mixed 70 % with white; tints the -500
  at 15 % on transparent.

### Panel drawer (Q-37; Directus `routes/panel-configuration.vue`)

- BoDrawer `persistent`, `max-w-3xl`, title the panel name or the type name, icon the type icon or `insert_chart`;
  header action Done (`check`) disabled without a type.
- Type picker: BoFancySelect `layout="grid"`: 2 columns at 768, 3 from `lg`; each card `rounded-xl border p-4` with a 30
  px type icon (`BoIcon size="lg"`) in `text-brand-500 dark:text-brand-400`, name `text-theme-sm font-semibold`,
  description `text-theme-xs text-gray-600` (no preview image, D-110); the chosen card
  `border-brand-500 bg-brand-50 dark:bg-brand-500/[0.12]`, the others `opacity-60` once a type is chosen; the options
  follow the grid (no Directus `configRow` insertion).
- Options: ExtensionOptions form (BoForm grid of layout-patterns §8) with the raw editor toggle.
- Header group after a divider titled `panel_header`: Show Header toggle, then Name, Icon, Color, Note (half/half rows),
  disabled while the header is off. Labels follow the 017 label recipe.

### Notifications bell (Q-38; Directus `module-bar-avatar.vue`)

- Placed in the sidebar after the user menu, under the logo (owner 2026-10-20); on the collapsed rail it folds into the
  avatar (`compact`: no button, the badge on the avatar, 2026-10-21); below `xl` it is at the end of the header. A click
  opens the notification panel (layout-patterns §4, D-132); "View all" opens the drawer. The look stays the TailAdmin
  header button:
  `relative flex size-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white` +
  `FOCUS`, icon `notifications`.
- Count badge instead of the TailAdmin dot:
  `absolute -top-0.5 -end-0.5 min-w-5 h-5 px-1 rounded-full bg-error-600 text-white text-theme-xs font-medium leading-5 text-center`;
  more than 99 shows `99+` (the full number stays in the `aria-label`); hidden at 0, the button stays enabled (Archive
  tab).
- `aria-label` "Notifications, N unread" (`notifications_unread_count`); an sr-only `aria-live="polite"` region
  announces a changed count, not the count on load. `bg-error-600` is the solid error badge of the design-system
  (`error-500` fails 4.5:1 with white text).

### Notifications drawer (Q-39; Directus `notifications-drawer.vue`)

- BoDrawer (not persistent), `max-w-2xl`, title `notifications`; header shows the item count, a SearchInput and, when
  rows are selected, Archive/Unarchive (`archive` / `move_to_inbox`) and Delete (`delete`, `text-error-600`) `ICON_BTN`
  buttons with labels.
- Inside the drawer body (BoDrawer's own sidebar is on the end side and is not a tab panel): vertical BoTabs Inbox
  (`inbox`) / Archive (`archive`), horizontal below 1024 px, then an "Activity" link to `/activity` in the BoTabs
  `list-append` slot; the list is the tab panel.
- List: a select-all BoCheckbox row (indeterminate when partly selected), then rows
  `flex items-start gap-3 border-b border-gray-100 py-3 dark:border-gray-800`: BoCheckbox, subject
  `text-theme-sm font-medium text-gray-800 dark:text-white/90` (search hits in
  `<mark class="bg-warning-50 text-inherit">`), relative time `text-theme-xs text-gray-500`, then `ICON_BTN` open
  (`open_in_new`, only with a target) and expand (`expand_more`). Expanded: the markdown message in the prose style of
  `md()` (013), `text-theme-sm`.
- Loading: 10 skeleton rows (`h-12 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse`, no pulse with
  `motion-reduce`). Empty: `no_notifications` / `no_results` with a clear-filters button. BoPagination under the list.

## Tier 3 recipes, 020, duyệt 2026-10-21

Drafts for the questions Q-41 to Q-46 of `specs/020-extensions/spec.md`, written before the code (T003, T101, T170);
approved by the owner and design owner on 2026-10-21 (SC-008, T201). Tokens and the `FOCUS`, `ICON_BTN` helpers as in the 014 recipes.

### Extensions list (Q-41; Directus `modules/settings/routes/extensions/*`)

- Page: `PrivateView` title `extensions`, icon `category`, Settings breadcrumb and sub-menu like the other settings
  pages; content `max-w-5xl` with the layout-patterns §8 page padding.
- Groups in API order (no sorting), one per `schema.type`, rows without schema in a last group `missing`. Group divider:
  BoDivider with the type icon and `extension_<type>s` (`extension_missing`),
  `text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400`, `mt-6 mb-2`.
- Row:
  `flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]`,
  `mb-2`. Leading 20 px type icon (Directus icon map: interface `design_services`, display `label`, layout `dataset`,
  module `web`, panel `analytics`, theme `palette`, hook `webhook`, endpoint `api`, operation `flowsheet`, bundle `hub`,
  missing `warning`) in `text-gray-500`. Name `text-theme-sm font-medium text-gray-800 dark:text-white/90`
  (`schema.name ?? meta.folder`); a registry extension that is not a bundle child links to the marketplace page
  (`underline-offset-2 hover:underline` + `FOCUS`, tooltip `open_in_marketplace`). Version chip `BoChip size="sm"`
  neutral; status chip after it: enabled `bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400`,
  disabled `bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400`, partial
  `bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400`; no status chip on missing rows.
  Disabled and missing rows: name and icon `text-gray-400`, row `bg-gray-50 dark:bg-transparent`.
- Trailing `ICON_BTN` `more_vert` (aria-label `options` + the extension name) opens a BoMenu: `enable`/`disable`
  (`mode_off_on`; bundle `enable_all`/`disable_all`, partial bundles show both), divider, `uninstall` (`delete`,
  disabled with tooltip `uninstall_locked` unless the source is `registry`); missing rows: `reinstall` (`download`,
  registry only) and `remove` (`delete`). No confirm dialog, as Directus. While a request runs the button shows
  BoProgressCircular `size="sm"`.
- Bundle children: nested list `ms-8 mt-2 space-y-2` under the bundle row, same row recipe with `py-2`, no menu when the
  bundle is not `partial`.
- Loading: 6 skeleton rows `h-14 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse` (`motion-reduce:animate-none`)
  until the first answer; empty: BoInfo icon `error`, title `no_extensions`, text `no_extensions_copy`.
- "Reload required" (after a toggle changes the enabled app extensions): persistent warning notice toast (D-172; in place by D-66 before 2026-10-23) with
  title `reload_required`, text `extension_reload_required_copy` and a button `extension_reload_now` (`refresh`).

### Marketplace registry (Q-42; Directus `routes/marketplace/routes/registry/*`, `components/extension-list-item.vue`)

- Page: `PrivateView` title `marketplace`, icon `storefront`, Settings breadcrumb and sub-menu (Settings navigation item
  `marketplace`, icon `storefront`, before `extensions` as in Directus); content `max-w-5xl`.
- Toolbar row `flex flex-wrap items-center gap-3 mb-4`: search BoInput (`search_extensions`, leading `search` icon,
  debounced 500 ms, `type="search"`), type BoSelect (`all_types` + the extension types with their icon map of Q-41),
  sort BoSelect (`popular`, `recent`, `downloads`), all three synced to the route query (`search`, `type`, `sort`,
  `page`) like Directus.
- Result list `space-y-2`. Row = a RouterLink card
  `flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-4 hover:border-brand-300 dark:border-gray-800
  dark:bg-white/[0.03] dark:hover:border-brand-800` + `FOCUS`: 40 px icon tile `rounded-lg bg-gray-100 dark:bg-gray-800`
  with the type icon; body: name (`formatName`) `text-theme-sm font-semibold text-gray-800 dark:text-white/90` with
  `BoChip size="sm"` outlined for the type (when not filtered by type) and `installed`; author line
  `text-theme-xs text-gray-500` (`github_name ?? username`, `verified` icon `text-brand-500` with sr-only `verified`);
  description `text-theme-sm text-gray-500 line-clamp-2` (`no_description` when empty). Trailing meta column
  `hidden sm:flex flex-col items-end gap-1 text-theme-xs text-gray-500`: relative update date (`event`), abbreviated
  downloads (`download`), license or `unknown` (`policy`).
- Pagination: BoPagination under the list when `filter_count > limit` (limit 10, as Directus).
- States: loading 5 skeleton cards `h-24`; error: BoNotice danger with the registry error text (the 503 reason of
  `handleRegistryError`); empty: BoInfo icon `search`, title `no_results`, text `no_results_copy`.

### Marketplace extension and account pages (Q-43; Directus `routes/extension/*`, `routes/account/*`)

- Extension page: `PrivateView` title `marketplace`, back to `/settings/marketplace`, Settings sub-menu. Two columns at
  `xl` (`grid xl:grid-cols-[1fr_20rem] gap-6`), one below.
- Banner: card `rounded-2xl border border-gray-200 p-6 dark:border-gray-800` with the 48 px type icon tile, name
  `text-title-sm font-semibold`, description `text-theme-sm text-gray-500`, type chip.
- Readme: card with the markdown of `readme` rendered by `md()` with `target: '_blank'` in the `prose` styles of the
  011 markdown display (`max-w-none`), links `text-brand-500`.
- Metadata column: card `space-y-4 p-5`. Top: the install button BoButton block (`install_extension`, `download`;
  `loading` while installing; disabled with tooltip `reached_maximum_number_of_extensions` at the limit, R-60) or
  `manage` (`settings`) linking to Settings > Extensions when installed; then author rows (avatar 32 px rounded-full,
  name, `verified` icon) linking to the account page. Below a divider, metadata items `flex items-center gap-3
  text-theme-sm` (20 px icon `text-gray-500`, label, value `text-gray-800 dark:text-white/90`): downloads sparkline
  (ApexCharts area, 48 px high, brand-500 stroke, no axis, sr-only table of the weekly counts), total downloads,
  latest version, compatibility (`success`/`warning` icon from `semver.satisfies(directusVersion, host_version)` with
  the text `compatible`/`incompatible`), publish date, license, size (`formatFilesize` + `file_count` files), links
  `homepage` (`link`), `repository` (`commit`), `report_an_issue` (`bug_report`) as external links with
  `rel="noopener noreferrer"`.
- Account page: banner with the 64 px avatar, `github_name ?? username`, verified chip, GitHub link; then the account's
  extensions in the Q-42 row recipe, paginated.
- States: loading skeleton of banner + column; not found or registry error: BoNotice danger (`extension_not_found` /
  registry reason) with a link back to the registry.

### Shim components of app extensions (Q-44; Directus `components/v-*`, data-model §7 of spec 020)

- Rule: a shim keeps the Directus contract (props, slots, emits, expose) and draws with the recipes of this file. Where
  a Bo* component exists the shim wraps it (optional props added to the Bo* component keep their old default); where
  none exists the shim is built on the Reka primitive named below with the same tokens, `FOCUS` and states.
- `BoPopover` (new shared component, Reka `PopoverRoot`/`PopoverTrigger`/`PopoverContent`): panel
  `rounded-xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800`, offset 8 px,
  `side`/`align` from the Directus `placement`, Esc closes and focus returns to the activator; `v-model:open`. `VMenu`
  sits on it; its content lists use the menu item recipe of `BoMenu`.
- Dialog without a title (`VDialog`): the `BoDialog` panel without the header row, `aria-label` from the first heading
  of the content or `dialog`; `placement` left/right draws the panel at that edge full height (drawer sizes);
  `persistent` keeps it open on Esc and outside click.
- Select groups (`VSelect` items with `children` or `{divider: true}`): group label
  `px-3 pt-2 pb-1 text-theme-xs font-medium uppercase text-gray-500 dark:text-gray-400`, divider
  `my-1 h-px bg-gray-200 dark:bg-gray-800`, item icon before the text (`text-gray-500`), item color as a 10 px dot.
- Lists (`VList`, `VListItem`, `VListGroup`): the sub-menu row recipe of `layout-patterns.md` (`menu-dropdown-item`),
  `dense` = `min-h-8 py-1`, active = `menu-dropdown-item-active`, `block` = bordered row
  `rounded-lg border border-gray-200 px-3 dark:border-gray-800`.
- Tabs (`VTabs`): the `BoTabs` trigger row; vertical tabs stack with the active bar on the start edge.
- Cards (`VCard*`): the Card recipe
  (`rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`), title
  `text-theme-sm font-medium text-gray-800 dark:text-white/90`, actions row `flex justify-end gap-3 px-5 pb-5`.
- Badge (`VBadge`): Badge solid small, dot 8 px; Avatar (`VAvatar`):
  `rounded-full bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80`, sizes 24/32/40/48 px, `tile` =
  `rounded-lg`.
- z-index scale with the app shell (lowest to highest): page content, sticky page header, sidebar, drawer (`BoDrawer`),
  dialog, popover/menu (`#menu-outlet`), tooltip (`#tooltip`), notices. A menu opened inside a dialog or drawer stacks
  above it (it is teleported to `#menu-outlet`, after `#dialog-outlet` in `index.html`).

### App views of extensions (Q-45; `PrivateView`, `PublicView`, `SharedView`)

- `PrivateView` (11 slots, 7 props) maps onto the app shell of D-127/D-128: `title`/`icon` → page header; `navigation` →
  module sub-menu; `actions`, `actions:prepend`, `actions:append` → page header actions row in that order;
  `title-outer:prepend`, `title:prepend`, `title:append`, `title-outer:append`, `headline` → around the page header
  title; `sidebar` → the detail panel popover (sections are `SidebarDetail` accordions); `showBack`/`backTo` → the back
  button of the page header. `provide('main-element')` is the scrolling element of the content area.
- `PublicView` → the public layout of 012 (`wide` widens the form column to 40 rem); `SharedView` → the same layout with
  the title row of the share page.

### Theme variables of extensions (Q-46; `--theme--*`)

- The 173 `--theme--*` rules of the Directus theme schema are declared in
  `apps/web/src/directus-shim/styles/theme-vars.css` from the tokens of this design system (base mapping: foreground
  `gray-700`/`gray-300`, foreground-accent `gray-800`/`white`, foreground-subdued `gray-500`/`gray-400`, background
  `white`/`gray-900`, background-normal `gray-50`/`gray-dark`, background-accent `gray-100`/`gray-800`, border
  `gray-200`/`gray-800`, primary `brand-500`, secondary `blue-light-500`, success/warning/danger the matching 500
  tokens, border radius 0.5 rem, border width 1 px, font `font-outfit`, inputs 44 px high with 16 px padding and the focus
  ring of the Input recipe); every other rule chains these like the Directus default theme. `.type-*` and `.form-grid`
  keep the Directus metrics.

### Passkeys (Q-47; spec 029, D-207.4, no Directus counterpart)

- Login button: under the login form (outside the `<form>`, so Enter sends the password form), BoButton `secondary`
  `full-width` with icon `passkey`, text `passkey_sign_in`; only when the browser has WebAuthn, the API is Backoffice and
  the page host is the RP ID; loading while the ceremony runs (the Sign In button disabled meanwhile, and the other way);
  a cancelled browser dialog shows nothing and puts the focus back on the button; API errors in the danger BoNotice of
  the form, worded like a wrong password.
- Card (user page, after the form cards, same column; layout-patterns §8): the Card recipe (`rounded-2xl border
  border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`); header `px-6 py-5` with BoIcon `passkey`
  `text-gray-500 dark:text-gray-400`, an `h3` `text-base font-medium text-gray-800 dark:text-white/90`, the description
  `mt-1 text-sm text-gray-500 dark:text-gray-400` and, on one's own page, BoButton `sm` `add` `passkey_add`; body
  `border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800`. A plain `div` (no landmark), like the D-150 form cards.
- List: BoTable (`caption` sr-only `passkeys`) with Name, Created, Last used; dates relative with the exact date as
  `title`; `passkey_never_used` when never used; empty slot with the `passkey` icon, `passkey_none` title and
  `passkey_none_hint`. Row actions in `item-append`: own passkeys a ghost square `more_vert` BoMenu trigger named
  "Passkey actions: <name>" with Rename and Delete (danger); another user's (admin) a ghost square `delete` button named
  "Delete passkey: <name>".
- Dialogs (BoDialog, Q-19 pattern): add in two steps, password (BoInput password, `current-password`, autofocus, `next`)
  then name (BoInput, max 100, suggested "Passkey on <platform>", `save`), with the submit button outside the form via
  `form`; rename (one BoInput, `save`); delete (`passkey_delete_confirm`, plus `passkey_admin_delete_text` for another
  user; Cancel then danger Delete, D-76). Errors in a danger BoNotice inside the dialog; a cancelled browser dialog closes
  the add dialog quietly; focus back on the trigger (D-197).
- Limit: at 10 passkeys the add button is disabled with `aria-describedby` on the `passkey_limit` line
  (`text-theme-xs text-gray-500 dark:text-gray-400`).
- Built: `routes/login/LoginForm.vue`, `modules/users/components/UserPasskeys.vue`, `composables/use-passkeys.ts`,
  `composables/use-passkey-support.ts`. No new component, no new color pair.

### Collection indexes (Q-48; spec 030, D-210.4, no Directus counterpart)

- Card (collection page of Data Model, between the field list and the Collection Setup cards, same column; owner
  2026-11-03): the Card recipe of Q-47
  with BoIcon `database`, `h3` `indexes`, description `indexes_description`, BoButton `sm` `add` `add_index`; a
  `role="region"` labelled by the title, `data-testid="collection-indexes"`. Only when the API answers the indexes
  route (hidden at Directus, 404) and the collection is not a system one.
- List: BoTable (`caption` sr-only `indexes`) with Index (name as `code`), Fields (BoChip per field, in column order),
  Index type (`index_type_btree` / `index_type_trigram`), Unique (`check` icon or an em dash), Status:
  `index_status_creating` with the `progress_activity` icon `animate-spin motion-reduce:animate-none text-brand-500`,
  `index_status_ready`, `index_status_failed` in `text-error-500` with the message, a BoChip `index_missing` when the
  database lost the index. Row action in `item-append`: a ghost square `delete` button named "Delete: <name>", disabled
  while creating. Empty slot with the `database` icon and `indexes_empty`. The card polls every 5 s while a row is
  creating and toasts `index_ready_notice` / `index_failed_notice` (D-172).
- Add dialog (BoDialog, Q-19 pattern): a BoDetail `index_help_title` (icon `help`, closed by default) holding an info
  BoNotice (`index_help_*`: what an index does, field order, unique, trigram, without locking, background status); a
  BoSelect `index_fields_add` whose choice goes into a BoSortableList of the
  chosen fields (drag, or the row menu Move up / Move down / Remove, D-60); a BoSelect `index_type` (trigram only when
  the API reports it; choosing it keeps one string field and turns unique off); BoSwitch `index_unique_label`; BoSwitch
  `index_concurrent` on by default when the API reports it. Create submits the form via `form`; API errors in a danger
  BoNotice inside the dialog showing the API's reason; focus back on the trigger (D-197).
- Delete dialog: title `index_delete_title`, body `index_delete_text` and the name as a `code` block with `wrap-anywhere`
  (long names wrap, owner 2026-11-04); Cancel then danger Delete (D-76). BoDialog titles and NoticeStack toasts also
  carry `wrap-anywhere`.
- Delete-field dialog of the field list: one line `indexes_dropped_with_field` naming the indexes with that field.
- Built: `modules/settings/routes/data-model/components/CollectionIndexes.vue`,
  `composables/use-collection-indexes.ts`, `fields/FieldsManagement.vue`. No new component, no new color pair.

### Environment sync page (Q-49; spec 032, D-214.1, no Directus counterpart)

- Route `/settings/sync` with the Settings sub-menu; the sub-menu row `settings_sync` (icon `sync_alt`) ends the first
  group (after Flows), only when the probe `GET /backoffice/sync` answers (hidden at Directus, 404; the route then shows
  the Settings not-found page). Design owner 2026-11-14: one screen compares and selects (no separate compare page).
  Owner change 2026-12-24 (after a view of the real page on sample data: the form filled the first screen, five of
  eleven groups were empty tables, the name column was 130 px next to an empty 439 px one, each row needed a dialog,
  the fields of the data model sat flat next to their collections, and the state chips lost their color under the
  gray of BoChip): the comparison is a list of group cards whose rows open under themselves.
- Body `max-w-6xl`, top to bottom: the copy `sync_copy` (`text-sm text-gray-500`); the connect form (BoInput `type="url"`
  `sync_source_url`, BoInput `type="password"` `autocomplete="off"` `sync_source_token`, a fieldset `sync_groups` of
  ten BoCheckbox, primary BoButton `compare_arrows` `sync_compare` with `loading`); a danger BoNotice with the API reason
  in words (`sync_error_*`; a stale comparison adds a secondary `sync_compare_again` button); the result or the list.
- Source line: after a comparison the form gives way to one bordered line (`rounded-xl border border-gray-200 px-4
  py-2.5`): icon `description` (file) or `link` (URL), the file name or URL in `font-medium`, `sync_source_info`, and
  a secondary `sm` BoButton `sync_change_source` that brings the form back with its values. The focus moves to that
  button when the form goes away. With the form open again the comparison stays under it.
- List: BoTabs (`sync_filter`) Differences / Different / Only at source / Only here / All with counts in the labels;
  in the tab content a BoInput `type="search"` `sync_search` (`max-w-xs`, filters on the row name), then one Card per
  group that has a row for the filter (`rounded-2xl border border-gray-200 bg-white dark:border-gray-800
  dark:bg-white/[0.03]`), then one line `sync_groups_no_rows` naming the groups without one. Card header: the group
  BoCheckbox (`indeterminate` when only some creates and updates are ticked; never ticks a delete) and a button with
  `aria-expanded` holding the group name (`h2`, `text-sm font-medium`), `sync_group_summary` (differences and ticked
  rows) and the `expand_more` chevron.
- Row (`li`, split by `border-t`): BoCheckbox, then the name as a button with `aria-expanded` / `aria-controls` (a
  `div` when there is nothing to open), the kind in `text-theme-xs text-gray-500`, the changed properties by name
  (three, then `+n`) and the chevron; at the row end the state in words on the Badge "light" recipe (success tint only
  at source, warning different, error only here, gray same: color is never the only cue; drawn as a `span`, not
  BoChip). The reason a row cannot be ticked, or "deleted with another ticked row", is a second line under the name.
  A row with one change whose two values are short (40 characters, no object) shows it on the row itself: the value
  here in `del`, the `arrow_forward` icon with an `sr-only` `sync_after_apply`, the value of the source; it has no
  button. A row ticks the rows it needs; a delete ticks and locks its cascade.
- Data model: a tree by collection. A collection that is created or deleted is one strong row (`created with n
  fields: …`, or `sync_deletes_here` with the items lost in `text-error-700 dark:text-error-400`; error-500 is
  4.39:1 on the dark card, measured with axe). Any other collection is a head row on
  `bg-gray-50 dark:bg-white/[0.03]` (BoCheckbox for the creates and updates under it, the collection icon, the key)
  over its rows, indented `ps-11`: `sync_collection_settings` for the collection itself, then its fields and
  relations by field key in `font-mono text-xs`. Each stays a row of its own: ticking the settings of a collection
  does not take its fields along.
- Details under a row (`bg-gray-50 dark:bg-white/[0.03]`, `sm:ps-12`): a table Property / `sync_here_now` /
  `sync_after_apply`. A property reads as the form of its collection names it (the fields store; `Length`, `Default
  Value` and the like for the column of a field; an operation or panel by its name), with the path of the answer as
  the fallback and as `title`. The value here is in `del` (gray-500), the value of the source in gray-800. Two
  objects show as one line diff over both columns: lines that go are `- ` on the error tint, lines that come `+ ` on
  the success tint (the sign is the cue, not the color). A row on one side only starts with `sync_only_source_note`
  or `sync_only_target_note` (`text-error-*`) and lists Property / Value without empty values. Not the comparison
  modal of 014 (bound to items and versions).
- Header action: primary BoButton `check` `sync_apply_count` (disabled with nothing ticked).
- Confirm dialog (BoDialog, `persistent` while applying): counts per group, then `sync_confirm_delete` in `text-error-*`
  with each deleted row, its impact (items lost, users suspended, permissions, files moved) and the rows deleted along,
  the active flows that start at once, a danger BoNotice `sync_confirm_irreversible`; Cancel then a danger Apply when
  something is deleted, primary otherwise.
- Result: a bordered section `role="status"` with the counts per group, the deleted names, the index jobs, a warning
  BoNotice per step after the commit that failed; a secondary `sync_compare_again` button below.
- Export page (D-214.2, owner 2026-12-02: a screen of its own): route `/settings/sync/export`, no sub-menu row of its
  own (the Environment Sync row stays active), reached by a secondary BoButton link `download` `sync_export` in the
  header of the sync page, before Apply. PrivateView with the breadcrumb Settings / Environment Sync; body `max-w-6xl`,
  top to bottom: the copy `sync_export_copy` (`text-sm text-gray-500`), a fieldset `sync_export_groups` of ten
  BoCheckbox (all ticked; the same `SyncGroupPicker` as the groups to compare), a warning BoNotice
  `sync_export_warning`, a danger BoNotice for an error, a primary BoButton `download` `sync_export_download` with
  `loading`, disabled with no group ticked.
- Export file as the source (D-214.2, owner request 2026-12-02). The connect form starts with a BoRadio `sync_source`
  (`sync_source_by_url`, the default, and `sync_source_by_file`, two columns); with the file choice the two inputs give
  way to a secondary BoButton `folder_open` `sync_file_browse` that opens a hidden file input (as the 031 upload
  dialog), followed by the picked file name (`text-theme-sm font-medium`) or the hint `sync_file_hint`
  (`text-sm text-gray-500`). Compare stays disabled until a file is picked.
- Built: `modules/settings/routes/sync/SyncRoute.vue`, `SyncExportRoute.vue`, `use-sync.ts`, `changes.ts` (property
  names, short changes, line diff on `diff`), `components/SyncGroupPicker.vue`, `components/{SyncConnectForm,SyncGroup,
  SyncRowItem,SyncChanges,SyncConfirmDialog,SyncResult}.vue`, `composables/use-environment-sync.ts`. No new
  component, no new color pair, no new dependency.

### Collections of an environment export (Q-65; spec 032, D-214.3, no Directus counterpart)

Design owner 2026-12-25 (layout of `specs/032-environment-sync/contracts/web.md` "Bổ sung 2026-12-25"). Existing
components only, no new color pair.

- Export page, right under the group fieldset, only while the Data model group is ticked: a BoRadio
  `sync_export_collections` with `sync_export_collections_all` (the default: the file as before) and
  `sync_export_collections_some`, two columns.
- With the second choice, a bordered block (`rounded-xl border border-gray-200 dark:border-gray-800`, `role="group"`
  labelled by the radio label). Its head row (`border-b`, outside the scroll area, so it stays in place): a BoInput
  `type="search"` `sync_export_collections_search` (`max-w-xs`), the count `sync_export_collections_count`
  (`text-theme-xs text-gray-500`, `aria-live="polite"`) and, since 2026-12-29, a ghost `sm` BoButton `deselect_all`
  (disabled with nothing ticked). Under it the list scrolls (`max-h-80 overflow-y-auto
  custom-scrollbar`): one BoCheckbox per collection in the order of the Data Model tree, a collection inside a folder
  indented 1.25rem per level, with the collection icon (`sm`, gray-500) and its key in `font-mono text-xs
  wrap-anywhere`. System collections with a field an admin added come last with `sync_export_collections_custom_fields`
  in `text-theme-xs text-gray-500` after the key; a system collection whose only extra fields are the `bo_*` ones of
  Backoffice is not listed (owner 2026-12-25), nor is `directus_files` for the `$thumbnail` the app adds to it. The
  checkbox of a folder ticks and unticks every collection inside it
  (owner 2026-12-29); no indeterminate state, its own tick means the folder itself is in the file. A search without a match shows `no_results`.
- Under the block, while a chosen collection uses one that is not chosen (the other side of a relation, a junction
  collection, its folder): an info BoNotice `sync_export_related` naming them, with a secondary `sm` BoButton
  `sync_export_related_add`. Nothing is ticked on its own. Each name carries the ticked collections linked to it
  (`sync_export_related_by`, three at most, then `sync_schema_scope_more`): they may be scrolled out of the list
  (owner 2026-12-29).
- Export is disabled while the second choice has no collection ticked, and while the chosen names are too many for
  one request (a danger BoNotice `sync_export_collections_too_many`).
- Sync page, after a comparison with such a file: one line under the header of the Data model card
  (`px-4 pb-3 text-theme-xs text-gray-500 dark:text-gray-400`), `sync_schema_scope` with the names; above ten names
  `sync_schema_scope_more` and every name in `title`. The same line follows `sync_groups_no_rows` when the filter
  leaves the Data model card out, so "no rows" is not read as "the whole data model is the same".
- A row that cannot be ticked because this environment lacks what it needs names it in its second line
  (`sync_needs_missing`: the kind in lower case and the key); other blocked rows keep `sync_needs_row`.
- Keyboard: radio, search, each checkbox and the add button are tab stops; the list scrolls with the focus.
- Built: `modules/settings/routes/sync/components/SyncCollectionPicker.vue`, `SyncExportRoute.vue`, `SyncRoute.vue`,
  `components/{SyncGroup,SyncRowItem}.vue`.

### Documentation area (Q-50; spec 033, D-215, no Directus counterpart)

Approved by the owner on 2026-11-17 (option A: inside the app shell; body text `text-base`; one dark code block palette
for both themes; menu item "Documentation" / "Tài liệu" with the `menu_book` icon).

- Routes `/docs` and `/docs/<part>/<page>` of the hidden module `docs` (no tile in the module grid; the sidebar title row
  shows `menu_book` and the module name). Entry: the user menu item `documentation` (icon `menu_book`) before Sign out;
  share users have none.
- **Left menu** in the sidebar `navigation` slot (`<nav aria-label>` with the module name): the part name is a label
  `text-theme-xs font-medium uppercase text-gray-500 dark:text-gray-400`; a group title is a button row with
  `aria-expanded` and the chevron at the row end (D-129); a page row is a `menu-dropdown-item` link as in the Settings
  sub-menu (layout-patterns §12), the open page has the active state and `aria-current="page"`.
- **Content**: grid `xl:grid-cols-[minmax(0,1fr)_14rem] gap-8`; the article column is `max-w-3xl`, at the start of the
  content like the item page (D-150). Top of the article: breadcrumb `text-theme-xs text-gray-500 dark:text-gray-400`
  (part / group), then the lead `text-theme-xl text-gray-500 dark:text-gray-400`; the page title is the page header `h1`.
- **"On this page"** column, from `xl` only: `sticky`, as high as the viewport at most, own scroll; title
  `text-theme-xs font-medium uppercase text-gray-500 dark:text-gray-400`; an item `text-theme-sm text-gray-600
  dark:text-gray-400`, third-level items indented `ps-3`; the item being read is `text-brand-600 dark:text-brand-400`
  with a start border `border-s-2 border-brand-500` and `aria-current="location"` (never color alone).
- **Article** (`lang="vi"`): `h2` `text-title-sm` with `border-t border-gray-200 dark:border-gray-800 pt-8 mt-10`
  (none on the first), `h3` `text-theme-xl font-medium`; paragraphs and lists `text-base leading-7 text-gray-700
  dark:text-gray-300`; links `text-brand-600 dark:text-brand-400 underline underline-offset-2` (always underlined: axe
  `link-in-text-block`, a link in running text is not told apart by color alone; thicker underline on hover). Each heading has a
  copy-link button (`ICON_BTN`, icon `link`, shown on hover and on focus) and `scroll-mt-24` so the sticky header does
  not cover it.
- **Note boxes**: `BoNotice`, types info and warning. A page or an endpoint that exists only at Backoffice starts with an
  info `BoNotice` `docs_backoffice_only`.
- **Tables** (variables, parameters): wrapper `overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800`
  with `role="region"`, `aria-label` and `tabindex="0"`; `text-theme-sm`; header row `bg-gray-50 dark:bg-white/[0.03]`
  with `th scope="col"` `text-start font-medium text-gray-500 dark:text-gray-400`; rows split by `border-t
  border-gray-200 dark:border-gray-800`; cells `px-4 py-3 align-top`; variable and parameter names `font-mono`.
- **Endpoint block**: Card (`rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`).
  Head: a method chip with the method as text, the Badge "light" recipe (GET success, POST info, PATCH and PUT warning,
  DELETE error, HEAD and SEARCH light) and the path in `font-mono text-theme-sm`. An API page takes the whole article
  column (no `max-w-3xl`), so the card has room for its two columns (measured in the browser 2026-11-17: 768 px left
  each column too narrow for the parameter tables). From `2xl` the body has two columns (description, parameters
  and responses at the start; examples and the response example at the end, sticky); below `2xl` one column with the
  examples last. The examples are `BoTabs` REST / GraphQL (no tabs with one example); the structure of the success
  response is a closed `BoDetail`.
- **Code block**: `rounded-xl bg-gray-900 text-gray-100 font-mono text-theme-sm overflow-x-auto p-4` in both themes
  (`pre tabindex="0"` with `FOCUS`); copy button `ICON_BTN` at the top end, `text-gray-300 hover:text-white`, result
  announced in an `aria-live="polite"` region. Syntax colors on `gray-900` (highlight.js classes): string `success-400`,
  number and literal `orange-400`, keyword `warning-300`, attribute, symbol and JSON key `blue-light-300`, comment
  `gray-400`, punctuation `gray-300`. No `brand-*` color here: that scale follows the project color of the settings
  (D-158), so its contrast is not known in advance.
- **Images**: `rounded-xl border border-gray-200 dark:border-gray-700 max-w-full`; the border separates a light
  screenshot from the dark page.
- **Previous / next**: two card links at the end of the article (`rounded-xl border border-gray-200 p-4
  dark:border-gray-800`, label `text-theme-xs text-gray-500`, page name `text-theme-sm font-medium`).
- **States**: every interactive element (menu row, "On this page" item, copy buttons, previous and next links, example
  tabs) has `FOCUS` and the hover of its recipe; nothing is disabled. First load: skeleton lines in the article
  (`animate-pulse rounded bg-gray-200 dark:bg-gray-800`, as layout-patterns §11) inside `aria-busy="true"`; a page change
  keeps the old content until the new one is ready. Load error: danger `BoNotice` with a secondary retry button. Not
  found: the `page_not_found` title, its body and a link to `/docs`.
- **Below `xl`**: the sidebar is the drawer (layout-patterns §2), no "On this page" column, endpoint blocks in one
  column; tables and code scroll in their own box, the page never scrolls sideways (768 px minimum).
- **Motion**: scrolling to an anchor is instant under `prefers-reduced-motion: reduce`; collapsing a group has no
  transition then.
- **Search** (owner and design owner 2026-12-21, spec 033 FR-050 revised): a `role="search"` box at the top of the left
  menu, the Content sidebar search recipe: `BoInput type="search"` `h-9!` (with `BoSearchClear`), label and placeholder
  `docs_search`, `sticky top-0 z-2 bg-white pb-2 dark:bg-gray-900` so the list scrolls under it. From 2 characters the
  results replace the menu: a list (`aria-label` `docs_search_results`, `lang` of the docs) of `menu-dropdown-item
  menu-dropdown-item-inactive` links, two lines: the section title (`BoTextOverflow`), then part / page `text-theme-xs
  text-gray-500 dark:text-gray-400`; `FOCUS` like the menu rows. Loading, a failed load (`docs_search_failed`) and
  `no_results` are a gray `text-theme-sm` line and the text of an sr-only `role="status"`. Clearing the box shows the
  menu again.
- **Headings**: Markdown pages start at `h2`; an API resource page has each endpoint as `h2` and its parts (parameters,
  request body, responses, examples) as `h3`; a variables page has each table as `h2`.
- Built: `modules/docs.ts`, `modules/docs/routes/DocsRoute.vue`, `modules/docs/components/{DocsNavigation,DocsToc,
  DocsArticle,DocsApiResource,DocsEndpoint,DocsConfigGroup,DocsCodeBlock,DocsPager}.vue`, `docs/docs.css`. New color
  pairs: the code block rows of the contrast table in `migration-guide.md`.

### Change password page (Q-51; spec 034, D-217.3, no Directus counterpart)

- Route `/change-password`, the public layout of §6 of `layout-patterns.md` (`PublicView`) like the TFA setup page: h1
  `change_password`, a description paragraph (`text-gray-700 dark:text-gray-400`; `change_password_expired_description`
  when the password expired, spec 035), two `BoInput type="password"`
  (`new-password` autocomplete, `required`, labels `new_password` / `confirm_new_password`, the first autofocused), the
  password rules checklist of Q-52 between the two inputs (spec 035, only when the API answers the rules), the
  error notice, then one row: a sign-out link to `/logout` on the start side (the cancel-link classes of the TFA page)
  and the primary `BoButton type="submit"` `save` on the end side (`ms-auto`), disabled while a field is empty, `loading`
  while saving. The footer band shows `lock_open` + `authenticated`, like the login page of a signed-in session.
- Errors: two different passwords put the BoInput `error` (`passwords_do_not_match`) on the second field
  (`aria-invalid`, `aria-describedby`), nothing is sent; an API refusal is a danger `BoNotice` (`role="alert"`) with
  `password_policy_not_met` (FAILED_VALIDATION), `password_same_as_current` (INVALID_PAYLOAD) or the translated error.
  No visible `*` on the two fields: like the login and reset forms, `required` is on the input only.
- Focus order follows the visual order: new password, (show button), confirm, (show button), sign out, save.
- User form: the toggle `bo_password_change_required` is the `boolean` interface, half width, placed right after
  Password by the user page (a copy among the system fields, so no divider); DR shows it at the end of the form.
- Password rule errors (spec 035): one API error per broken rule (`password_*` types); the danger BoNotice lists each
  one on its own line with the list classes of the ValidationErrors notice; other errors as above.

### Password rules checklist (Q-52; spec 035, FR-040..FR-045, no Directus counterpart)

Approved by the owner and design owner on 2026-12-02.

- Component `components/PasswordRules.vue`, props `rules` (the answer of `GET /backoffice/users/:pk/password-rules`, or
  null), `password`, `id`. Null rules draw nothing (the API is Directus, the user is not local, or no rule applies).
- Place: right under the password input, inside the field (user page: `input-hash` of `directus_users.password` on an
  existing user, rules read on the first focus; `/change-password`: between the two inputs, rules read on mount). Not on
  user create, reset or invite pages.
- Markup: a title `password_rules` (the "Hint" classes plus `font-medium`) and a `ul`
  with the `id` (the input lists it in `aria-describedby` with its note and error); one `li` per rule,
  `flex items-start gap-1.5 text-theme-xs` with a 16 px BoIcon (`aria-hidden`) and the text, then the state in a
  `sr-only` span (`password_rule_met`, `password_rule_unmet`, `password_rule_on_save`).
- States (the classes of Shared form classes, no new color pair):
  - met: the "Success message" colors `text-success-700 dark:text-success-400`, icon `check_circle`;
  - not met (also every line while the input is empty, never the error color): the "Hint" colors
    `text-gray-500 dark:text-gray-400`, icon `radio_button_unchecked`;
  - checked on save (password history, and a pattern the browser cannot build): "Hint" colors, icon `schedule`;
  - information (expiry, min age): a plain "Hint" line with no icon (a 16 px spacer keeps the text aligned) and no
    state text.
- Lines in this order: `password_rule_min_length`, `_uppercase`, `_lowercase`, `_number`, `_special`, one
  `password_rule_regex` per pattern, `password_rule_history`, `password_rule_expiry`, `password_rule_min_age`.
- Not a live region (no reading on every key); the shape of the icon and the `sr-only` text carry the state, never the
  color alone. The browser check (`utils/password-rules.ts`) follows the API rules; the server decides on save.
- Rule errors of a save on the user page (owner 2026-12-02): every one in the ValidationErrors notice, and the Password
  field marked invalid with the first one as its "Validation text" under the checklist (the page gives the `password_*`
  errors the users collection; a DR settings regex error, which only a Directus API sends since D-219.1, stays in the
  notice only, as in the Directus app).

### Password policies pages (Q-53; spec 035, D-218, no Directus counterpart)

- Routes `/settings/password-policies`, `/settings/password-policies/+` and `/:primaryKey` in the Settings wrapper
  (`max-w-5xl`, layout-patterns §5, §8); the sub-menu row `settings_password_policies` (icon `password`) comes right
  after Access Policies in the second group, only when `GET /backoffice/password-policies` answers (hidden at Directus,
  404, or for a non-admin, 403; the routes then show the Settings not-found page).
- List: BoTable with clickable rows (Table, simple) and the columns Name, Min Length, Expiry Days, Password History
  Count; an off rule (null or 0) is `ValueNull`; sorted by Name; loading `aria-busy`; empty: the blank state of Q-26
  (icon `password`, `no_password_policies`, primary `create_password_policy`); a load error is a danger BoNotice. Page
  header: primary `add` button `create_password_policy`.
- Item: `BoForm card` with its own field list in the order Name, Min Length, Require Uppercase, Require Lowercase,
  Require Number, Require Special, Expiry Days, Min Age Days, Password History Count, Regex, then on the last row
  Temporary Lockout After Failed Logins (`half-left`) and Temporary Lockout Duration (Minutes) (`half-right`; spec 038,
  owner 2026-12-05: after Regex) (`input` for text, integer
  `input` with min/max for numbers, `boolean` for the four Require toggles, Regex in `font-mono`). Every field has a
  note (owner 2026-12-24): what it does and, for a number, the allowed range and that empty or 0 turns the rule off; the
  lockout pair says once how to turn it off, under the duration (`password_lockout_note`). Page header: icon
  `check` save (primary) and icon `delete` (hover danger) on an existing row (Q-8); API validation errors under the
  field and in the ValidationErrors notice; leaving with edits asks first like the other item pages.
- Delete dialog: BoDialog `password_policy_delete_confirm` with `password_policy_in_use` and the list (System default,
  then each access policy name) or `password_policy_not_in_use`; Cancel then danger Delete (D-76); API errors in a danger
  BoNotice inside the dialog; focus back on the trigger (D-197). Saved and deleted notices are toasts (D-172).
- Selects: the field `bo_password_policy` of Settings > Project (in the place of Auth Password Policy, which the page
  hides while the password policies exist, D-219) and of the access
  policy form (right after Enforce TFA) is a `select-dropdown` with the policy names and `allowNone`, half width; hidden
  when the pages are hidden. A value pointing to a deleted policy shows empty.
- Built: `modules/settings/routes/password-policies/{PasswordPoliciesRoute,PasswordPolicyItemRoute}.vue`, `field.ts`,
  `composables/use-password-policies.ts`. No new component, no new color pair.

### Sessions card (Q-54; spec 036, D-220.1, no Directus counterpart)

- Card: the Q-47 card right after the Passkeys card (same header, body and classes), BoIcon `devices`, `h3` `sessions`
  (`tabindex="-1"`, it takes the focus when the header button is disabled after a sign-out), description
  `sessions_description`. Shown when the first GET answers 200 and the page is one's own or the viewer is an admin; a
  404 (the API is DR) hides it silently; a non-admin on another user's page sends nothing and sees nothing.
- Header button: BoButton `sm` `secondary` icon `logout`, `sessions_revoke_others` on one's own page (disabled with no
  other session), `sessions_revoke_all` on another user's page (disabled with an empty list).
- List: BoTable (`caption` sr-only `sessions`), every session, no paging, API order (the session in use first); columns
  Device 250 px, Signed In 130 px, Last Used 130 px, Expires 140 px (with the 56 px button column: the 706 px table of
  the 47.375rem form column; "about 1 hour ago" and "in about 24 hours" fit, "less than a minute ago" is cut; wider
  content scrolls in the table frame). The Device cell has two lines: on one line without wrapping,
  `truncate text-sm text-gray-800 dark:text-white/90` "<browser> · <system>" (from the user agent, `title` = the full
  string), then `shrink-0` a success light Badge `session_this_device` (own page, the session in use; owner 2026-12-05:
  the gray chip on its own line looked off) and BoChip `sm` `session_passkey`; then
  `text-theme-xs text-gray-500 dark:text-gray-400` IP · origin. Dates relative with the
  exact date as `title`; an empty value reads `unknown`. `item-append`: a ghost square `logout` button named
  "Sign out session: <device>", none on the "This device" row. Empty slot (another user's page only): `devices` icon and
  `sessions_none`. Loading: BoTable `loading` on the first read. Error: a danger BoNotice in the body with a secondary
  `sm` `sessions_retry` button.
- Dialogs (BoDialog, Q-19 pattern): one session (`session_revoke_title`, device · IP, plus `session_revoke_admin_text`
  on another user's page) and all sessions (the header button text as title, `sessions_revoke_others_text` or
  `sessions_revoke_all_text` with the count); Cancel then danger; API errors in a danger BoNotice inside the dialog; a
  session that is gone (403) closes the dialog, reloads and shows the info toast `session_gone`. Focus back on the
  trigger (D-197); when the trigger row is gone or the trigger is disabled, on the header button, else on the title
  (BoDialog `fallbackFocus`).
- Built: `modules/users/components/UserSessions.vue`, `composables/use-sessions.ts`, `utils/user-agent.ts`, BoDialog prop
  `fallbackFocus`. No new component, no new color pair.

### API tokens card (Q-55; spec 037, D-221.2, D-221.4, no Directus counterpart)

- Card: the Q-54 card right after the Sessions card, BoIcon `key`, `h3` `api_tokens` (`tabindex="-1"`), description
  `api_tokens_description`, `data-testid="user-tokens"`. Same visibility rule as Q-54 (one's own page or an admin, first
  GET 200, a 404 hides it). With the API Backoffice the DR static Token field (`system-token`) is not in the user form
  (D-221.4, one probe per app session, `useTokensSupport`).
- Header button: BoButton `sm` `secondary` icon `add` `api_token_create`; at 20 tokens disabled with `aria-describedby`
  on the `api_token_limit` line (the Q-47 way at 10 passkeys).
- List: BoTable (`caption` sr-only `api_tokens`), every token, API order; columns Name 250 px, Created 130 px, Last Used
  130 px, Expires 140 px. The Name cell has two lines: the name (`truncate`, `title` = full name) then BoChip `sm`
  `api_token_expired` once expired; then `text-theme-xs font-mono` "…<hint>". Dates relative with the exact date as
  `title`; `api_token_never_used`, `api_token_no_expiry` for empty values. `item-append`: own page a ghost square
  `more_vert` button "Token actions: <name>" opening BoMenu (`api_token_rename`, `delete_label` danger); another user's
  page a ghost square `delete` button "Delete token: <name>". Empty slot: `key` icon, `api_tokens_none`,
  `api_tokens_none_hint`. Loading, error with retry: as Q-54.
- Create dialog: BoInput `name` (autofocus, max 255, invalid when empty on submit); BoSelect `api_token_expires` with
  7, 30, 90 (preselected), 365 days, `api_token_expiry_custom`, `api_token_no_expiry`; under it a
  `text-theme-xs text-gray-500 dark:text-gray-400` line with `api_token_expires_on` (short date) or
  `api_token_no_expiry_hint`. Custom date: a labelled `role="group"` with BoDatePicker `type="date"` in a bordered
  frame; empty or past is a `role="alert"` error linked by `aria-describedby`, nothing is sent; the token expires at the
  end of the picked local day. Actions: Cancel, then primary `api_token_create` as a submit button outside the form.
- Value dialog (the same BoDialog after the API answers): `persistent` (outside click keeps it; Esc and `done` close),
  title `api_token_created`, warning BoNotice `api_token_copy_warning`, a readonly BoInput in mono type named "Token"
  (selects all on focus) next to a secondary `content_copy` `copy` button (`useClipboard`, toast `api_token_copied`;
  hidden when copy is not supported); on another user's page a `text-sm` line `api_token_acts_as`. Closing clears the
  value from the component; focus back on the header button.
- Rename (BoInput, `save`) and delete (`api_token_delete_title`, `api_token_delete_text`, `api_token_acts_as` on
  another user's page; Cancel then danger) dialogs: as Q-54, a token that is gone (403) closes with the info toast
  `api_token_gone`.
- Built: `modules/users/components/UserTokens.vue`, `composables/use-tokens.ts`. No new component, no new color pair.

### Lockout notice (Q-56; spec 038, D-222.3, no Directus counterpart)

- Where: the user page, above the form card (before the fields in the Tab order). Shown to an admin at a Backoffice API
  (`usePasswordPolicies().available`) on an existing user whose `bo_locked_until` is later than the time the page read
  it; hidden at Directus, for a non-admin and on a new user. No clock: the notice stays after the lock ends until the
  page loads again.
- What: BoNotice `warning` (Alert; its `role="status"`) with the text `user_locked_until` (the end in the viewer's
  language and time zone, `formatDate` type `timestamp`), then inside the notice a BoButton `secondary` `sm` `ms-3`
  `unlock` (the notice-with-button precedent of Q-54). The texts say "temporary" and set the lock apart from the Suspended
  status (owner 2026-12-06).
- Unlock asks first (owner 2026-12-06; the recipe first ran at once): a BoDialog titled `user_unlock_confirm` with the
  description `user_unlock_confirm_copy`, actions Cancel (`secondary`, first, initial focus like Delete) and `unlock`
  (primary, `loading` meanwhile). On success the dialog closes, the notice goes away without a reload, a toast
  `user_unlocked` (D-172) and the focus moves to the page title (`h1` of PageHeader, `tabindex="-1"`, no outline;
  BoDialog `fallbackFocus`, the notice button is gone); on an error the dialog closes, the notice stays, the focus goes
  back to its button and an error toast shows the translated API error.
- Built: `modules/users/routes/UserItemRoute.vue`, `layout/PageHeader.vue` (focusable title). No new component, no new
  color pair.

### Suspended notice (Q-57; owner 2026-12-06, D-223, no Directus counterpart)

- Where: the user page, above the form card and above the lockout notice (Q-56) when both show. Shown at both APIs
  (Suspended is a DR status) on an existing user whose `status` is `suspended`, to anyone who can read the user.
- What: BoNotice `danger` (Alert; its `role="alert"`, the red of the suspended role badge of Q-18) with the text
  `user_suspended_notice`, then inside the notice a BoButton `secondary` `sm` `ms-3` `user_activate`, only when the
  viewer may edit the Status field (item update allowed and the field not read-only).
- Activate asks first (owner 2026-12-06): a BoDialog titled `user_activate_confirm` with the description
  `user_activate_confirm_copy`, actions Cancel (first, initial focus) and `user_activate` (primary, `loading`
  meanwhile), then one `PATCH /users/:id` with `{ status: 'active' }`. On success the dialog closes, the notice goes
  away without a reload, the Status field and the role badge show Active, the revisions detail refreshes, a toast
  `user_activated` and the focus moves to the page title (as Q-56); on an error the dialog closes, the notice stays and
  an error toast shows the translated API error. Activating does not end a temporary lock (the lockout notice stays).
- Built: `modules/users/routes/UserItemRoute.vue`. No new component, no new color pair.

### System status page (Q-58; spec 040, D-224.1, no Directus counterpart)

Approved by the design owner on 2026-12-06 (seven questions as proposed in specs/040-system-status/contracts/web.md).

- Route `/settings/status` with the Settings sub-menu; the row `settings_status` (icon `monitor_heart`) comes right
  after Environment Sync in the first group, under the same probe (`useEnvironmentSync().available`: hidden at Directus
  and for a non-admin; the route then shows the Settings not-found page). One `GET /backoffice/status` on open and one
  per Refresh, never by itself (no timer: each call runs the write tests of storage and cache).
- Page header: title `settings_status`; action a secondary BoButton `refresh` `status_refresh` with `loading` and
  `disabled` while loading. Once loaded the focus goes back to it when the user pressed it (a disabled button drops
  the focus). Tab order: Refresh, then the retry button of a failed call (the page has no other control).
- Body `max-w-6xl`, top to bottom:
  1. A region `role="status"` always in the DOM (never removed and added again, so a screen reader reads each new
     result): while loading only `loading` (`sr-only`); once loaded the overall row `flex flex-wrap items-center gap-3`:
     `status_overall` (`text-sm font-medium text-gray-800 dark:text-white/90`), the overall badge (size `md`), then
     `status_instance_note` and `status_read_at` in `text-sm text-gray-500 dark:text-gray-400`.
  2. A failed call (network, 5xx, 404 of a replica before 040, 401, 403): a danger BoNotice (`role="alert"`) with
     `status_load_failed` and the translated API error, then a secondary `sm` `ms-3` BoButton `sessions_retry`; the
     data of the last read is not shown.
  3. A grid `grid gap-4 md:gap-6 xl:grid-cols-2` (one column below `xl`) with nine Cards in the order of FR-002 (app,
     database, migrations, indexes, cache, redis, storage, extensions, flows); `aria-busy="true"` while loading.
- Card of a section (Card recipe): a `section` with `aria-labelledby` its title. Header
  `flex items-center justify-between gap-3 px-6 py-5`: `h2` `text-base font-medium text-gray-800 dark:text-white/90`,
  the status badge (size `sm`) at the end. Body `space-y-5 border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800`:
  a statement line (cache on or off, Redis configured or not) `text-sm text-gray-800 dark:text-white/90`; a `dl` of rows
  `flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm` (`dt` `text-gray-500 dark:text-gray-400`, `dd`
  `text-end text-gray-800 dark:text-white/90`); name lists (migrations missing or unknown, failed indexes as
  `collection · name`, extensions without files) as a `ul` `font-mono text-sm` with a `text-sm text-gray-500` label, and
  `status_more` with the count left when the API cut the list; notes (`status_indexes_see_data_model`,
  `status_redis_memory_note`, `status_flows_mismatch`) in `text-sm text-gray-500 dark:text-gray-400`. A field the API
  left out draws no row. Every name from the answer is Vue text (no `v-html`) with `break-words`.
- A failed section: its badge reads Error and the body is one line `text-sm text-error-700 dark:text-error-400`:
  `status_error_timeout` for `TIMEOUT`, else `status_error_code` with the code. The other cards stay as they are.
- Probe rows (database response time, cache write test, Redis ping, each storage location): the level in words, then
  the time rounded to 1 ms (`Intl.NumberFormat` unit `millisecond`); a warn adds `status_slow`; an error puts the
  reason in place of the time, joined by ` · `. Uptime in days, hours and minutes of the app language; Redis memory
  through `formatFilesize`. The level is never told by color alone.
- Status badge (Badge recipe, Light, with an icon `aria-hidden`; the accessible name is the word):

  | Level | Color   | Icon           | Text           |
  | ----- | ------- | -------------- | -------------- |
  | ok    | success | `check_circle` | `status_ok`    |
  | warn  | warning | `warning`      | `status_warn`  |
  | error | error   | `error`        | `status_error` |

- Loading: the nine Cards with their real titles and three skeleton rows each
  (`h-4 animate-pulse rounded bg-gray-200 dark:bg-gray-800`, layout-patterns §8); no overall row.
- No link to the guide on the page (what to do per level is in the in-app documentation, FR-034); no action button
  other than Refresh and retry.
- Built: `modules/settings/routes/status/StatusRoute.vue`, `modules/settings/components/SettingsNavigation.vue`. No new
  component, no new color pair (the error line pairs `error-700` on white and `error-400` on gray-900 are in the
  contrast table of `migration-guide.md`).
- Every instance (D-224.2; questions 8–13 approved by the design owner on 2026-12-06, option (a) of each, in
  specs/040-system-status/contracts/web.md). Still one request on open and one per Refresh; choosing an instance never
  calls the API. Body order: the overall row (the badge is the level of the whole cluster; then `status_instances_count`,
  `status_instance_note`, `status_read_at`), a danger BoNotice `status_peers_unreachable` when the answer has
  `peers_unreachable`, the instance table, an `h2` `status_details_of` with the chosen name
  (`m-0 text-lg font-semibold break-words text-gray-800 dark:text-white/90`), then the nine Cards of the chosen instance.
  - Table recipe: frame, scroller `max-w-full overflow-x-auto custom-scrollbar`, `caption.sr-only` `status_instances`,
    `th scope="col"` `status_col_instance`, `status_col_overall`, then the nine section titles in FR-002 order. Rows in
    the order of the API (name, then id), kept between reads; the table shows even with one instance.
  - Instance cell: `sticky start-0` with an opaque background (`bg-white dark:bg-gray-900`), `border-s-2` (transparent,
    `border-brand-500` on the chosen row). The name is a `button type="button"` with `aria-pressed` and the accessible name
    `status_show_details` (`block rounded text-start text-theme-sm font-medium break-words text-gray-800
    dark:text-white/90 FOCUS`); under it the version and, for the instance that answered the request,
    `status_coordinator` (`block text-theme-xs text-gray-600 dark:text-gray-400`: gray-500 on brand-50 is 4.46:1). The
    focus stays on the button after choosing.
  - Chosen row: `bg-brand-50 dark:bg-brand-500/15`; its sticky cell `bg-brand-50` and, in dark, gray-900 under a
    brand-500/15 layer (`dark:bg-linear-to-r dark:from-brand-500/15 dark:to-brand-500/15`), so scrolled cells never show
    through.
  - Overall cell: the status badge with its icon (size `sm`). Section cells (`px-3 py-4`): the Light badge with the word
    only, no icon, `text-theme-xs`, so nine columns fit from `xl`; below `xl` the table scrolls inside its frame. In
    dark the table badges sit on gray-900 under their 500/15 layer (`dark:bg-gray-900 dark:bg-linear-to-r
    dark:from-<level>-500/15 dark:to-<level>-500/15`): on the chosen row's tint the translucent card badge drops
    error-400 to 4.48:1 (axe).
  - An instance that did not answer: the name is plain text, not a button; the overall cell is the Error badge with
    `status_no_answer`; the nine section cells are one cell (`colspan="9"`) with `status_last_seen` (seconds of
    `last_seen_ms` in the app language, as uptime) in `text-theme-sm text-gray-500 dark:text-gray-400`.
  - Default choice: the answered instance with the worst level, the one that answered the request on a tie, then the row
    order. After Refresh the chosen instance stays when its id is still there and answered; otherwise the default again.
  - An answer without `instances` (a replica before D-224.2): one row built from `instance` and `sections`.
  - No new component, no new color pair: gray-800 (13.18:1) and gray-600 (6.89:1) on brand-50, gray-400 on brand-500
    tint (6.15:1 at 0.12) are in the contrast table of `migration-guide.md`.

### Field type change (Q-59; spec 041, D-234, no Directus counterpart)

Approved by the design owner on 2026-12-15 (four questions as proposed in specs/041-field-type-change/contracts/web.md).
Reused as they are: the locked Select and Input (`FIELD_DISABLED`), a hint linked by `aria-describedby`, BoDialog as
Modal with Cancel first and then the danger button (Q-27, Q-48), BoNotice `warning` and `danger` (Alert), index names
as `code` with `wrap-anywhere` (Q-48).

- Lock reason (question 1): one line of text under the Type control of an existing field, styled like the Key hint
  (`mt-1 block text-theme-xs text-gray-500 dark:text-gray-400`), with a fixed `id` linked to the Type trigger by
  `aria-describedby` (BoSelect `describedBy`) and to Length only when Length is locked too; no icon, no status color.
  An alias field keeps its locked "Alias" input with the line under it.
- Type list of an existing field (question 2): flat, the current type first and then the target types in the order of
  the create form; no group labels and no risk marks in the list (the risk is told in the dialog).
- Confirm dialog (question 3): BoDialog titled with the field name; the "old → new" line is the two type names as
  `code` with a decorative `arrow_forward` icon between them (screen readers read `type_change_to`), plus the old and
  new length when the length changes; the structure sentence and the group 2 sentence are plain text
  (`text-sm text-gray-500 dark:text-gray-400`); a data-loss warning is a BoNotice `warning`; dropped default, dropped
  interface or display and dropped indexes share one BoNotice `danger` when any shows; actions Cancel (`secondary`,
  first, initial focus) and the danger confirm (`loading` while saving). Esc closes the dialog only and the focus goes
  back to the save button of the drawer.
- Errors (question 4): a BoNotice `danger` (`role="alert"`) at the top of the drawer content, seen on every tab, titled
  with the feature string; under it the database message in a `font-mono text-theme-xs` block, at most 8rem high,
  scrolling, `wrap-anywhere`, `tabindex="0"` with an `aria-label` (`FOCUS`); it goes away on the next save or when the
  type changes. An index that could not be created again is a `NoticeStack` error toast (D-172) with the index name,
  like `index_failed_notice` of Q-48, that stays until the admin closes it (`persist`).
- Built: `modules/settings/routes/data-model/field-detail/advanced/AdvancedSchema.vue`,
  `field-detail/type-change/TypeChangeDialog.vue`, `field-detail/FieldDetail.vue`. No new component, no new color pair.

### Custom APIs pages (Q-60; spec 042, D-237, no Directus counterpart)

Approved by the design owner on 2026-12-19 (15 questions as proposed in specs/042-custom-api/contracts/web.md; question 13
settled with plan point 23). Reused as they are: the Settings wrapper `max-w-5xl` (Q-53), Table simple, the Q-26 blank
state, page header save `check` and delete `delete` (Q-8), the delete dialog of Q-53, toasts (D-172), the code editor
frame (EditorFrame), the database message block of Q-59, Card, Badge.

- Routes `/settings/custom-apis`, `/settings/custom-apis/+` and `/:primaryKey`; the sub-menu row `settings_custom_apis`
  (icon `api`) is the last row of the first group (after Flows, and after Environment Sync and System Status when they
  show), only when `GET /backoffice/custom-apis` answers 200 or 503 (`useCustomApis`); otherwise (Directus 404, flag
  off 404, non-admin 403) no row and the routes show the Settings not-found page.
- Unsupported database (503, question 12): the page body is the Q-26 blank state with icon `block` and
  `custom_api_unsupported`, no button; no list, no create button, the item route shows the same.
- List: BoTable with clickable rows, columns Name, Method, Path, Status, sorted by path. Method (question 6) is a neutral
  BoChip `sm` with the method text in `font-mono`; Path is `code` `text-theme-xs` with the `/api` prefix; Status
  (question 7) is a Badge `sm` Light, success `custom_api_status_active` or light `custom_api_status_inactive`, the word
  always shown; the status changes in the form only. Empty: blank state icon `api`, `custom_api_none`, primary
  `custom_api_create`. A load error is a danger BoNotice. Page header: primary `add` button `custom_api_create`.
- Item (questions 1 and 2): Cards stacked (`flex flex-col gap-6`), each a `section` with `aria-labelledby` its `h2`
  (Card recipe: header `px-6 py-5`, `h2` `text-base font-medium text-gray-800 dark:text-white/90`; body
  `border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800`), in this order:
  1. `custom_api_section_endpoint`: a `grid gap-5 md:grid-cols-2` of Name, Method (BoSelect GET, POST, PATCH), Path
     (BoInput `font-mono`, note `custom_api_path_note`), Status (BoSelect Enabled, Disabled), Rows Returned and
     Statement Timeout (integer BoInput with their notes).
  2. `custom_api_params` (question 3): each parameter a bordered block
     (`relative rounded-xl border border-gray-200 p-4 dark:border-gray-800`, `role="group"` named
     `custom_api_param_group`, `bg-white dark:bg-white/[0.03]`); Name, Location, Type, then the inputs
     that fit the type (Default Value, Minimum, Maximum, Maximum Length, Maximum Items) in one `grid gap-4 pe-10
     md:grid-cols-3`, the switches (Required, List of Values) in a row under it (`mt-4 flex flex-wrap gap-x-8 gap-y-3`;
     owner 2026-12-21: a switch in the input grid sat off the input line); the remove button (ghost `sm` square `delete`, `custom_api_param_remove`) at `absolute end-3 top-3`. Under the blocks
     a secondary `sm` `add` button `custom_api_param_add`; no block: `custom_api_params_none` in
     `text-sm text-gray-500 dark:text-gray-400`.
  3. `custom_api_sql` (GET) or `custom_api_statements` (POST, PATCH; owner 2026-12-21, one script replaces the step
     list): a BoNotice `warning` `custom_api_raw_sql_warning` at the top of the body (question 11). One `input-code`
     with `language="sql"`, labelled through `FORM_FIELD_A11Y`, at the D-195 minimum height and resizable (question 5),
     note `custom_api_sql_note` (GET) or `custom_api_statements_note` (POST, PATCH). Under the note a hint line
     (owner 2026-12-21; `components/SqlEditor.vue` + `syntax.ts`): node-sql-parser in the dialect of the 032 probe
     vendor, 400 ms after the last change: `custom_api_sql_syntax` / `custom_api_sql_syntax_end` (line, column, text
     near the error) or `custom_api_sql_unknown_names` (tables and columns missing from the fields store; aliases, CTE
     names and other schemas are not flagged); `text-theme-xs text-warning-700 dark:text-warning-400` with the
     `warning` icon, `aria-live="polite"`, in the editor's `aria-describedby` while shown; a hint, never an error: Save
     stays open. A save error of statement n reads `custom_api_statement_error` ("Statement n: ...").
  4. `custom_api_policies`: BoMultiSelect of the access policy names (`GET /policies`), note `custom_api_policies_note`;
     ids no longer in `/policies` are dropped when the form loads.
  5. `custom_api_test`, GET only (question 8): note `custom_api_test_note`; one BoInput per declared parameter labelled
     with its name in `font-mono`; a secondary `play_arrow` button `custom_api_test_run`; a `role="status"` line
     (`custom_api_test_result` or `custom_api_test_no_rows`, `text-sm text-gray-500 dark:text-gray-400`); BoTabs
     `custom_api_test_table` and `custom_api_test_json`. Table: Table simple inside a scroller
     `max-w-full overflow-x-auto custom-scrollbar`, `tabindex="0"`, `role="region"` named
     `custom_api_test_results_region`, `FOCUS`; columns from the keys of the first row; null as `NULL` in
     `text-gray-500 dark:text-gray-400`, an empty string empty, an object or array as one line of JSON cut with
     `truncate max-w-80` (full text in `title`). JSON: `pre` `font-mono text-theme-xs` in the same scroller. A database
     error is a danger BoNotice (`role="alert"`) `custom_api_test_error` with the code, then the message block of Q-59.
     A statement refused by the save checks marks its control and shows a danger BoNotice `custom_api_test_invalid`
     (owner 2026-12-20, T107: it said `custom_api_save_failed`). The focus stays on the Run button.
- Errors: server `FAILED_VALIDATION` errors go under their control (BoInput `error`, `aria-invalid`,
  `aria-describedby`; the SQL editor through `FORM_FIELD_A11Y`) with the text `custom_api_error_<type>` (an unknown type
  reads `custom_api_error_unknown`, a duplicate method and path `custom_api_error_path_unique`); a danger BoNotice at the
  top of the form (`tabindex="-1"`, focused after a failed save) says `custom_api_save_failed`, or the error itself when it
  belongs to no control (network, 500).
- Method change (question 13): the SQL stays while the page is open (one editor for every method since 2026-12-21); a `body` parameter left when the method is GET shows `custom_api_error_param_rule` under its Location; the focus
  stays on the Method select.
- Sync page (question 9): the eleventh group checkbox `sync_group_endpoints` keeps the `lg:grid-cols-5` grid (rows of 5,
  5 and 1).
- Built: `modules/settings/routes/custom-apis/{CustomApisRoute,CustomApiItemRoute}.vue`,
  `components/{ParamList,SqlEditor,TestRunPanel}.vue`, `syntax.ts`, `composables/use-custom-apis.ts`. No new component, no new color
  pair. Zoom (question 15): no check beyond the 768 px width of the handoff checklist.

### Content Tree layout (Q-61; spec 043, D-239, no Directus counterpart)

Approved by the design owner on 2026-12-23 (eight questions as proposed in specs/043-content-layouts/contracts/web.md).
Reused as they are: SortableList with its row menu (D-60) and nested-drag settings, the collection tree of
layout-patterns §12 (Q-20), Checkbox, BoInfo, Notice, Pagination, the item drawer (D-226).

- Structure (question 2): nested lists with an expand button, not `role="tree"`. `data-layout="bo-tree"`.
- Row (question 1): the SortableList row; its content line is `flex min-h-9 items-center gap-3` (44 px with the row
  padding): drag handle, checkbox (`select_item_key`), title, expand button, `more_vert` menu. The title is a button that
  opens the item (`block w-full truncate rounded text-start text-sm text-gray-800 dark:text-white/90 FOCUS`), the
  optional second line under it `truncate text-theme-xs text-gray-500 dark:text-gray-400`. The expand button is an
  `ICON_BTN` (`unfold_more` / `unfold_less`, `aria-expanded`, `tree_expand` / `tree_collapse` with the title), only on an
  item with children. Tab order: checkbox, title, expand, menu, then the children (the `children` slot of BoSortableList
  comes after the menu).
- Children: `mt-2 ms-2 ps-4 border-s border-gray-100 dark:border-gray-800`, the values of the Data Model rows.
- Dropping into an item without open children (question 3): its empty list is a drop target of no layout height; while a
  row is dragged it shows the dashed frame of D-131 (`rounded-lg border border-dashed border-gray-300
  dark:border-gray-700`). Not shown at rest (approved 2026-12-23): every leaf of
  the tree would have one.
  Over a row, the top and middle are the place before or after it, the bottom edge its children (empty lists take a drop
  from 4 px, not the 20 px of the Data Model tree, which covered the place between two rows).
- Row menu: Move up, Move down (only in a fully loaded level of a collection with a manual sort field), Indent, Outdent,
  `tree_move_to_root` (`first_page`), `tree_move_into` (`drive_file_move`, opens the item drawer). While a move is being
  saved these items are disabled and dragging is off. After a move the focus is on the menu button of the moved row and a
  polite live region says the new parent.
- Load more (question 4): the CheckboxGroup "show more" text button at the end of the level, `tree_load_more` with the
  number of items left; the focus stays on it, and goes to the first new title when the level is complete.
- Loading (question 8): three `h-4 animate-pulse rounded bg-gray-200 dark:bg-gray-800` lines (`motion-reduce`: no pulse) in
  the level, `aria-busy` on the level.
- Search or filter (question 5): a BoNotice `info` without a role above a flat list of the same rows, without handle, expand
  button and menu; Pagination and per page as the cards layout. No parent field, several to choose from, or no item at
  the root: BoInfo `account_tree`.
- Options (question 6): parent field, display template, second line, then sort by and direction (both hidden when the
  collection has a manual sort field).
- Layout select (question 7): icon `account_tree`, order by id as the others.
- Built: `layouts/bo-tree/{Tree,TreeLevel,TreeRow,TreeOptions,TreeActions}.vue`; BoSortableList props `reorder`, `locked`,
  `moveActions`, event `drag`, slot `children`. No new color pair.

### Content Timeline layout (Q-62; spec 043, D-239, no Directus counterpart)

Approved by the design owner on 2026-12-23, the milestone (question 3) on 2026-12-24 (ten questions of
specs/043-content-layouts/contracts/web.md). Reused as they are: the calendar toolbar, the segment group, BoTable with
clickable rows, Notice, BoInfo, the chart theme of layout-patterns §14, the item drawer (D-226).

- Toolbar (question 1): one row in the layout above the chart, not sticky (`flex flex-wrap items-center gap-3`): outline
  `h-9` buttons previous, next, `today`; the period (`text-lg font-semibold text-gray-800 dark:text-white/90`,
  `aria-live="polite"`); two segment groups, `timeline_scale` (Day, Week, Month, Quarter) and `timeline_view` (Chart, Table).
- Periods (question 8): 14 days, 12 weeks, 12 months, 8 quarters; previous and next move by a whole period.
- Chart frame (question 4): `rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900`, scrolls
  inside, `role="region"` `tabindex="0"`; `max-h-[60vh]` in the item drawer. Its content is `aria-hidden`: the table is
  the way for the keyboard and screen readers.
- Rows (questions 2 and 4): `h-8`; the title in its own column (`minmax(8rem,25%)`, `truncate text-theme-sm`), never on
  the bar. The time axis (`h-12`, `text-theme-xs text-gray-500 dark:text-gray-400`) is sticky at the top; tick lines
  `border-gray-100 dark:border-gray-800`.
- Bar: the chart primary color (D-108) or the item's color from a `select-color` field; a bar that goes on before or after
  the period has a `chevron_left` / `chevron_right` mark at that end.
- Milestone (question 3): a diamond in the bar color at the start date, for an item without an end or with an end not
  after its start.
- Today (question 5): a 2 px `error-500` line with the label `today` (`text-error-600 dark:text-error-400`) in the axis.
- Selected (question 6): a 2 px brand-300 border on the bar or diamond, and a checkbox icon (radio when one is chosen)
  before the title in select mode.
- Table (questions 7 and 10): BoTable with title, start, end and the color field when chosen; a row opens the item by
  click, Enter or Space; the choice is kept in the preset.
- Counts (question 9): the count line (`role="status"`) also says how many items have no start date.
- Notices: over 500 items a `warning` BoNotice with `timeline_narrow_hint`; an empty period
  `timeline_empty_period` under the axis; no date field or none chosen: BoInfo `view_timeline`.
- Options: start date field, end date field, display template, color field, time scale.
- Built: `layouts/bo-timeline/{Timeline,TimelineOptions,TimelineActions}.vue`, `period.ts`. ApexCharts draws the bars and
  diamonds only, the rest is HTML around it. No new component, no new color pair.

### Content Spreadsheet layout (Q-63; spec 043, D-239, no Directus counterpart)

Approved by the design owner on 2026-12-23 (nine questions of specs/043-content-layouts/contracts/web.md); the parts
marked "added while building" came on 2026-12-24. Reused as they are: the Data table recipe (Q-2) with its header menu,
column widths and pagination, the form interfaces, Notice, the Discard dialog of layout-patterns §8.

- Grid: `BoTable` with its optional `grid` prop: `role="grid"`, one cell with `tabindex="0"`, the others `-1`, cells
  `relative` and not `truncate` (the text inside is). The buttons of the column headers keep their own tab stops (added
  while building). Without the prop the table is the one of Q-2.
- Cell, chosen (question 1): a 2 px `brand-500 dark:brand-400` outline inside the cell. Being edited: the control only,
  with its own focus border, no second line.
- Cell, changed: a `border-t-8 border-s-8` triangle in `brand-500 dark:brand-400` at the top end corner plus sr-only text;
  no background (gray-500 on brand-50 is 4.46:1).
- Cell, error: an `error-600 dark:error-400` outline, the icon `error` before the value (added while building: color is
  not the only sign) and the message as sr-only text, `title` and `aria-describedby`; under the control while editing.
- Editor (question 2): the interface of the field over the cell (`absolute z-1 min-w-56`; `min-w-36`
  in a new row, so that the box or value beside it stays in sight), so the row keeps its height; the smallest row height
  is `cozy` (43 px).
- Save bar (question 3): `sticky top-(--bo-sticky-top,0px) z-3 rounded-xl border bg-white px-4 py-2 dark:bg-gray-900`
  above the grid, only while something is changed: the count (`role="status"`, always in the DOM), the reason why batch
  actions are off (question 6), `spreadsheet_cancel` (secondary), `spreadsheet_save` (primary, icon `check`).
- Add row (question 4, redesigned by the owner 2026-12-24, mock-up B "a waiting box in each column"; mock-up A, one "Add
  Item" button over the row, was used for a few hours): the empty row at the end has the icon `add` (brand-600 dark:brand-400,
  `title` = `spreadsheet_add_item`) in the select column and, in every cell that can have a value, a dashed box with the name
  of the column: `rounded-lg border border-dashed border-gray-300 px-2 py-1.5 text-theme-xs text-gray-500
  dark:border-gray-600 dark:text-gray-400`, hovered `border-brand-500 text-brand-600` (dark `brand-400` both), `cursor-text`.
  A press on a box opens that cell, on the icon the first text or number cell on screen (a pinned column first, D-241);
  Enter, F2 or typing in a cell opens it. The boxes of the other cells stay while one is edited. The box is `aria-hidden`:
  the cell already has the column name as sr-only text.
- New rows: a row that was added keeps the boxes of its cells without a value, reads "New" (`text-theme-xs font-medium
  text-brand-600 dark:text-brand-400`) in the select column and has a `close` button in the `item-append` column. One press
  or typing edits its cells; the cells of an item keep double click, Enter and F2.
- A press anywhere else, also where nothing takes the focus (the empty page, the end of the empty row), keeps the value
  and closes the editor, with the list or picker it has open.
- Presses act on mousedown, not on click: taking the value of the open editor may show the Save bar, which moves the grid
  74 px away from the pointer before the button is up.
- Opening an item (question 5): the `launch` link in the `item-append` column. A changed row that left the page after a
  reload stays, with the icon `visibility_off` (`text-warning-700 dark:text-warning-400`) and its text as `title` (added
  while building).
- Batch actions (question 6): the page buttons delete, archive, edit, import and manual flows are disabled while something
  is changed, with the reason as name and `title`.
- Errors of a save (question 7): a danger BoNotice above the grid (`role="alert"`) with a button to the first cell with an
  error; when the answer never came, a button that reloads the page of items, and Save is off until then.
- Keys (questions 8 and 9): arrows, Home, End, Enter or F2 to edit, Esc, Tab to the next cell. Ctrl/Cmd + A selects every
  row, inside an editor its text.
- Leaving with changes (page, sort, search, filter, layout, bookmark, route): the dialog `unsaved_changes` with
  `discard_changes` and `keep_editing`. Rows cannot be dragged meanwhile; the drag handle is a disabled control then.
- Select mode (item drawer): the table of Q-2, no editor, no new row, no bar.
- Options: row height without `compact`.
- Built: `layouts/bo-spreadsheet/{Spreadsheet,SpreadsheetEditor,SpreadsheetOptions}.vue`, `use-grid-keys.ts`,
  `editable.ts`. No new color pair.

## Acceptance criteria

- Recipes above copied as they are; only theme classes; `dark:` classes present.
- Reka primitive used where one exists; exports checked against the installed version.
- `FOCUS` (or `FOCUS_ERROR`) on every interactive element; keyboard works; labels, hints and errors linked; state not by
  color alone.
- Default, hover, focus-visible, disabled, invalid, loading and empty states covered where relevant.
- Any new color pair is added to the contrast table in `migration-guide.md` and passes (4.5:1 text, 3:1 focus and
  meaningful icons; control borders follow TailAdmin, C-2 lifted 2026-10-22).
