---
description: Sync the Backoffice templates after a constitution change
---


<!-- Extension: backoffice -->
<!-- Config: .specify/extensions/backoffice/ -->
# Sync templates after /speckit.constitution

Runs as the `after_constitution` hook of the `backoffice` extension. The project keeps its templates in
`.specify/templates/overrides/`; the files in `.specify/templates/*.md` are managed by the Specify CLI and are
replaced by `specify integration upgrade`, so never edit them.

When the constitution changed:

- `.specify/templates/overrides/plan-template.md`: make the Constitution Check match the new principles and version
  (the `(vX.Y.Z)` in its first line and one gate per principle).
- `.specify/templates/overrides/spec-template.md`: update it if the constitution adds or removes mandatory sections or
  constraints.
- `.specify/templates/overrides/tasks-template.md`: update it if principle-driven task types changed (for example the
  testing rules).
- Commands: the core commands in `.claude/commands/speckit.*.md` are managed by the CLI as well; put project rules in
  this extension (`.specify/extensions-src/backoffice/`) instead and reinstall it.

List what you changed in the Sync Impact Report.