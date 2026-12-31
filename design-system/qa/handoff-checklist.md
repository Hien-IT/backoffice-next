# Developer handoff checklist (TailAdmin pack)

## Theme

- [ ] `design-system/tokens/theme.css` copied once into the app (`apps/web/src/styles/theme.css`), imported after
      `@import 'tailwindcss';`, not edited in the app.
- [ ] `tokens/tokens.json` matches `theme.css` when the theme changed.
- [ ] Space Grotesk and Noto Sans self-hosted (no Google Fonts request); Vietnamese text renders in Space Grotesk only,
      in every weight.
- [ ] No raw hex, `rgb()` or arbitrary color values in components; no palette outside the theme (`red-*`, `slate-*`,
      `sky-*` ...).
- [ ] No `dark-900` or other class TailAdmin uses without a theme value.
- [ ] Settings branding: `project_color` only on logo, public/share pages, favicon, meta `theme-color`; theme overrides
      change the mapped variables.

## Layout

- [ ] Shell follows `docs/layout-patterns.md`: sidebar widths 290px / 90px, inline from `xl` (1280px) with
      hover-to-expand when collapsed, off-canvas drawer **with** Backdrop below `xl`, sticky header, content
      `max-w-(--breakpoint-2xl) p-4 md:p-6`; checked at 360px, 768px, 1024px, 1279px and 1280px.
- [ ] One "Menu" group: modules and `module_bar` links in `module_bar` order, Settings last for admins; module
      navigation as one sub-menu level; external links open a new tab with a hint.
- [ ] Page header (title, breadcrumb, actions) in the header row after the sidebar toggle, at the top of `main`; right
      detail panel 333px as a popover of its page header toggle, closed on load, on every width (owner 2026-10-20).
- [ ] User menu and notifications bell under the sidebar logo; on the 90px rail the avatar only, with the unread badge;
      the rail stays expanded while the user menu is open.
- [ ] No horizontal page scroll from 360px (D-243); tables scroll in their own container, and that container is
      `relative` when its cells hold `sr-only` texts.
- [ ] Touch: nothing shows on hover only (`pointer-coarse:opacity-100`), small controls follow the Touch area table of
      component-specs, a new text button in a tall row has `touch-y`.
- [ ] A change for phones or touch leaves the screen at 1280px as it was (`max-md:`, `max-xl:`, `pointer-coarse:`).
- [ ] A new page is in the list of `apps/web-e2e/src/responsive.spec.ts` (project `chromium-360`).
- [ ] At 360px also checked with names of 60 characters without a space (collection keys): the sample data has only short
      ones and does not show an overflow (D-243).

## Components

- [ ] Reka UI primitives used; exports checked against the installed `reka-ui`.
- [ ] Final recipes from `docs/component-specs.md` copied as they are (not the original TailAdmin values), each with its
      `dark:` classes.
- [ ] States covered where relevant: default, hover, focus-visible, active/checked, disabled, invalid, loading, empty.
- [ ] TailAdmin code copied? MIT notice kept at the top of the file.

## Dark mode

- [ ] Every screen checked with `dark` on `<html>` and in light mode; no white flashes, no unreadable text.
- [ ] Appearance follows the Directus user/settings value (light, dark, auto).

## Accessibility

- [ ] Every color pair used by the screen is in the contrast table of `docs/migration-guide.md` (all pass: 4.5:1 text,
      3:1 meaningful icons and focus; control borders and toggle tracks follow TailAdmin, C-2 lifted 2026-10-22); a new
      pair is added and passes.
- [ ] Keyboard: every action reachable, `FOCUS` recipe on every interactive element, Esc closes menus, drawers and
      dialogs, focus returns to the trigger.
- [ ] Skip link, landmarks, `aria-current="page"` on the active nav item, `aria-expanded` on toggles, labels on
      icon-only buttons.
- [ ] Drawers and dialogs trap focus while open.
- [ ] Labels, hints and errors linked (`for`, `aria-describedby`, `aria-invalid`); status never by color alone.
- [ ] `prefers-reduced-motion` respected for sidebar and sub-menu transitions.
- [ ] UI sweep green (owner 2026-12-11): `apps/web/src/components/form/ui-invariants.browser.test.ts` opens every
      menu, select, picker, relational popup, WYSIWYG dialog and full screen of the fixture forms `bo_std`, `bo_groups`,
      `bo_rel`, light and dark, and checks with `src/test-utils/ui-invariants.ts`: no layer cut off or outside the
      window, no icon name drawn as text, no window-covering layer you can see through, AA contrast on the form and
      in each open layer, Escape closes the layer, no height jump between the tabs of a dialog. A new interface or
      popup gets a field in the fixture set so the sweep reaches it; an accepted problem goes into `KNOWN` with its
      reason. Not covered: the Editor.js toolbar menus, colors that only look wrong to the eye.

## Attribution and release

- [ ] `design-system/README.md` attribution (TailAdmin MIT, Figma CC BY 4.0 credit, Space Grotesk and Noto Sans OFL) kept;
      OFL text shipped with the fonts.
- [ ] Open questions of the feature listed in its spec, none picked silently.
- [ ] Visual check against TailAdmin reference screens and the Directus flow for the same screen.

## Recorded exceptions

- Image editor (feature 015, FR-111, owner 2026-10-15): dragging the crop box and the focal point is mouse only, as in
  Directus; every toolbar control is reachable by keyboard. axe does not check dragging.
- Flow canvas (feature 017, FR-106, owner 2026-10-17; tech lead approved 2026-10-17): dragging panels, dragging arrows
  between handles and the hint "+" buttons are mouse/pointer only, as in Directus; touch drag on tablets and phones is not
  guaranteed (no `touch-action` handling, as Directus; kept by the owner 2026-12-24, D-243). Reachable by keyboard: pencil, tile menu (Copy To, Duplicate,
  Delete), trigger status select, header buttons, drawers; the canvas box itself is a focusable region, so the
  keyboard scrolls it. axe does not check dragging; the Flows screens pass axe light and dark (a11y.spec, T094).
- Insights dashboard grid (feature 018, FR-027, owner 2026-10-17; tech lead approved 2026-10-18): dragging tiles and
  the 8 resize handles are mouse/pointer only, as in Directus; touch on tablets and phones is not guaranteed (kept by
  the owner 2026-12-24, D-243; in view mode a phone shows one column). Reachable by
  keyboard: edit, "+", Save, Clear Changes, zoom-to-fit, pencil, tile menu (Copy To, Duplicate, Delete), note button,
  panel drawer; the grid box is a focusable region so the keyboard scrolls it. axe does not check dragging.
- Extension shim `v-workspace` / `v-workspace-tile` (feature 020, SC-007, owner and design owner 2026-10-21): an app
  extension that edits a workspace drags and resizes tiles with the mouse/pointer only, as the Insights grid above;
  `v-resizeable` has keyboard handles. Everything else of the shim is keyboard reachable (contract and axe tests).
