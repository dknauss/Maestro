---
created: 2026-12-01T00:00:00.000Z
title: Test the "hide" title variant on the WordPress.org listing
area: listing
trigger: about three weeks after the rewritten listing (1.11.2 or later) is live on WordPress.org
files:
  - readme.txt (title line, installation step 1)
  - maestro-menu-editor.php (Plugin Name header)
  - README.md (title references)
  - languages/maestro-menu-editor.pot (plugin name string)
---

## Decision

Dan, 2026-12-01: keep the title "Maestro: The Inline Admin Menu Editor" for
now, and test variant B later.

Variant B: **Maestro: Inline Admin Menu Editor – Hide Menu Items by Role**
(59 characters; the current title is 37).

## Why wait

The directory has no A/B test, so the only honest test is one change at a
time. The rewritten short description, tags and description go live first. If
the title changed in the same release, nobody could say which change moved
the search positions.

The current title already holds the exact phrase "Admin Menu Editor". The one
search word it lacks is "hide", which the small plugins that rank well for
"admin menu" carry in their titles.

## Baseline (old 1.11.0 listing, counted 2026-12-02 from the search API)

Positions may be off by a place or two.

- "admin menu editor": about 24th
- "menu editor": about 26th
- "hide admin menu items": about 33rd
- "admin menu": about 50th
- "hide admin menu": outside the top 20
- About 30 active installs, 1 rating

## Steps

1. When the new listing is live, record the same five positions, plus active
   installs and ratings.
2. Record them again about three weeks later.
3. If the hide-related searches have not improved, change the title to
   variant B in one release that changes no other listing copy, and record
   the positions again three weeks after that.
4. Keep whichever title ranks better. If B shows no gain, return to the
   current title: it is the cleaner brand.

## Not doing

Variant C ("Maestro – Admin Menu Editor: Hide, Rename & Reorder Menu Items by
User Role") was rejected: it drops "inline" and reads as keyword stuffing.

Source: listing review, https://claude.ai/artifact/5ifAW2cKVKzYBmWEu1yNQV
