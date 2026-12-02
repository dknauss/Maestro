---
created: 2026-12-02T00:00:00.000Z
title: Personal menus (designated roles customize their own admin menu)
area: permissions
issue: https://github.com/newlocalmedia/Maestro/issues/309
files:
  - maestro-menu-editor.php (capability(), the `maestro_capability` filter)
  - includes/class-rest.php (can_edit(); a new narrow personal route)
  - includes/class-config.php (sanitize(), reset())
  - includes/class-replay.php (apply the current user's changes after the site delta)
  - uninstall.php (remove the personal store)
  - SPEC.md (Roadmap item 13; "customizations are global")
---

## The idea

Raised by Dan, 2026-12-01: an "only apply these changes to me" version of
Maestro, offering fewer features and letting certain designated roles
customize their own admin menu. Full write-up, costs and checks:
[#309](https://github.com/newlocalmedia/Maestro/issues/309).

## Status

Unscheduled backlog. Suggested for 1.12 or later, after the #261
selected-row prototype. About one phase of work.

## Open decisions (from #309)

1. **Shape.** A mode chosen after activation (site-wide or personal editor),
   or a personal "My menu" layer on top of the administrator's site-wide
   configuration. Not decided.
2. **Scope.** Whether a per-person feature belongs in Maestro at all, given
   SPEC.md describes customizations as global.
3. **Fields.** Hiding only (the self-service form in
   [[2026-10-07-delegated-menu-editing]]) is the smallest step; rename,
   reorder, icons and separators is the full proposal.
4. **Conflicts.** Whether personal changes survive when the administrator
   later changes the same item.

## What either shape needs

- Per-person storage (likely user meta), sanitized and size-limited like the
  site option, removed on uninstall.
- Replay that applies the current user's changes on every admin page load.
- A narrow save route that can write only the caller's own data. Do not
  loosen `can_edit()` on the full-config route.
- An opt-in way to designate roles (a capability plus a filter, off by
  default).
- A trimmed editor: no role or person targeting, visibility groups, preview
  as a role, or export/import.
- Undo: reset my menu, and a way to see items I hid.
- Administrator oversight and a multisite decision.

## Check when doing it

- Integration: the personal route writes only the caller's own data and
  rejects every other user, field or shape.
- Integration: a personal change never affects another user's menu or the
  site option.
- Integration: uninstall removes the personal store.
- E2E: as a designated non-admin role, rename and reorder an item, reload,
  then reset.

See also [[2026-10-07-delegated-menu-editing]].
