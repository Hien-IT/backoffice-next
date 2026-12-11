---
description: Backoffice test rule for /speckit.tasks
---


<!-- Extension: backoffice -->
<!-- Config: .specify/extensions/backoffice/ -->
# Test rule for /speckit.tasks

Runs as the `before_tasks` hook of the `backoffice` extension. Apply it in the `/speckit.tasks` run that follows. It replaces the core rule "**Tests are OPTIONAL**" under Task Generation Rules:

**Tests are MANDATORY** (constitution V, VI): generate test tasks for every change, and a parity test (Directus vs new app) for every endpoint added or changed.