=== Maestro: The Inline Admin Menu Editor ===
Contributors: dpknauss, newlocalmedia
Donate link: https://github.com/sponsors/dknauss
Tags: admin menu, menu editor, hide menu items, user roles, white label
Requires at least: 6.4
Tested up to: 7.2
Stable tag: 1.11.3
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Edit the WordPress admin menu in place. Hide menu items by user role or person, rename, reorder and change icons. All free, with no Pro version.

== Description ==

Install and activate Maestro, click **Edit Menu** in the admin bar, and your admin menu becomes editable. Rename a cryptic plugin label, drag a menu item you use every day to the top, give it a better icon, or hide it from the users who don't need it. There's no settings screen to get lost in, because the menu you're editing *is* the menu you're looking at.

Every WordPress site collects menu clutter. Many commercial plugins compete to claim a top-level slot, submenus sit in an order nobody chose, and clients log in to a dashboard full of noise and features they never use. Maestro lets you quickly make the admin menu neat and tidy for your users or clients.

Maestro has no settings page of its own — one of its unique features. You make the interface changes you want directly on the menu elements you select. Don't waste time picking hex codes and adjusting mock layouts on a separate screen with someone else's logo and design system. Maestro doesn't bring its brand or non-standard design elements into your admin interface. It fits in naturally and natively as an intuitive part of your dashboard.

**Hiding menu items by user role is a free feature, and so is everything else Maestro does.** Other menu editors restrict hiding by role to a paid version. Maestro has no Pro version and no upsells.

Use Maestro to hide items from all users in one or more roles, target specific individuals, or create visibility groups. Preview how the admin menu appears to any role, and when you have it to your liking, export the configuration. You can import your preferred menu visibility rules to other sites so you never have to repeat the manual steps again.

**Try Maestro before you install it.** [Launch a live demo](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/newlocalmedia/Maestro/main/playground/blueprint-hosted.json) in WordPress Playground. This link opens a throwaway site with Maestro already in edit mode and a test user for each role, so you can switch accounts and see per-role hiding in action.

= Who it's for =

Maestro is built first for agencies and freelancers who want to hand off finished sites to clients with a clean, custom, intuitive admin interface that only shows users what they need for their role. Ease the cognitive burden of complex navigation structures with Maestro.

* **Agencies and freelancers.** Maestro is the essential ingredient in a white label dashboard — a customized admin menu. Deliberately, there's no Maestro branding to diminish the client experience with noise and clutter. Give each client a dashboard that shows only their own tools, tailored to their user roles and workflows. Hide menu items by role for free, so a client's Editors see Posts, Pages and Media while your team and Admins keep the full menu. Rename plugin labels in words the end users will understand, preview and verify the custom menu experience before rolling it out, and copy the same setup to your next site with a simple export and import dialog.
* **Multi-author sites and stores.** Authors, contributors and shop managers each get a menu that suits their role and workflow.
* **Anyone with a plugin-heavy dashboard.** Put what you use every day at the top, and hide the rest.

= Features =

* **Hide items by role, for free.** Hide menu items from any user role, from one named person, or from a visibility group, like "Client staff." Custom roles from plugins such as [User Role Editor](https://wordpress.org/plugins/user-role-editor/) and [Members](https://wordpress.org/plugins/members/) show up automatically.
* **Preview as a role** to see exactly what an Editor will see (or not see) before they ever log in.
* **Rename anything.** Click a label and type. "WPForms" can become "Contact forms."
* **Reorder by dragging,** or with the keyboard.
* **Group the menu with separators.** Add, move or remove them.
* **Swap icons** from 700+ searchable Dashicons and Bootstrap Icons, plus WordPress's own icon library on 7.1 and later. All three icon sets follow your admin color scheme.
* **Widen the menu** so long labels fit on one line.
* **Copy your menu to another site** with export and import, and review the file before anything changes.
* **Undo anything.** Reset one item, or the whole menu, at any time.
* Maestro **works well even on small mobile devices.**

Only administrators can edit the menu, and one configuration applies to the whole site. Hiding is the exception: it lets each role, person or group see a different menu.

= Menus, not permissions =

Maestro tidies what people *see*. It doesn't change what they're *allowed* to do: a hidden page still opens by URL for anyone whose role permits it. To lock pages down, pair Maestro with a capability manager like [PublishPress Capabilities](https://wordpress.org/plugins/capability-manager-enhanced/).

= Light enough to forget about =

Maestro does nothing on your public pages: no extra queries, and nothing added to the settings WordPress loads for every visitor. In the admin, it adds about a tenth of a millisecond to a page. It stores one small database row, created when you first save a change, and uninstalling removes it.

* **Nothing autoloaded.** Maestro's one option is explicitly non-autoloaded, so front-end visitors never pay for admin-only data.
* **One cached query in the admin,** and none with a persistent object cache like Redis or Memcached.
* **Small download,** about 290 KB. Nearly a third of that is Bootstrap Icons, which load only when you open that tab.

Full method and numbers: [config size vs. page-load cost](https://github.com/newlocalmedia/Maestro/blob/main/docs/performance/config-size-and-page-load.md). (Timings measured 2026-08-03 on WordPress 7.0 and PHP 8.3.)

= Accessible, and ready in six languages =

You can do everything with the keyboard: select with `Enter` or `Space`, reorder with `Alt`+`Arrow`, and hear every move and save announced by your screen reader. Changed items are marked with more than color alone.

Maestro ships with Spanish, German, Japanese, French, Brazilian Portuguese and Italian translations. WordPress.org language packs override and extend them, and reviews from native speakers are welcome. The Maestro interface has been tested and works with RTL languages.

= For developers =

Maestro stores only your changes, as a sparse delta in one option, and it replays them over the menu WordPress builds on each admin load. The `maestro_capability` filter hands editing rights to a custom capability instead of `manage_options`. The architecture, REST endpoint and design notes are in the [spec on GitHub](https://github.com/newlocalmedia/Maestro/blob/main/SPEC.md#architecture).

== Installation ==

1. In your dashboard, go to **Plugins → Add New**, search for "Maestro: The Inline Admin Menu Editor", and click **Install Now**, then **Activate**.
2. Or upload the plugin zip via **Plugins → Add New → Upload Plugin**, then activate it.
3. Or, manually: unzip into `wp-content/plugins/maestro-menu-editor` and activate from **Plugins**.
4. After activating, click **Edit Menu** in the admin bar to start editing the admin menu in place.

== Frequently Asked Questions ==

= Is Maestro free? Is there a Pro version? =

Maestro is free, and every feature is in the version on WordPress.org. There is no Pro version. If it saves you time, you can support its maintenance through [GitHub Sponsors](https://github.com/sponsors/dknauss).

= Does hiding a menu item block access to that page? =

No, and this is important. Hiding an item is cosmetic: it removes the link from the admin menu, but anyone allowed to open the page can still reach it by typing or bookmarking its URL. Real access is governed by each page's registered capability. To block a page, use a capability manager such as [User Role Editor](https://wordpress.org/plugins/user-role-editor/) or [PublishPress Capabilities](https://wordpress.org/plugins/capability-manager-enhanced/).

= Will it slow down my site? =

No. Maestro does no work on your public pages, adds nothing to the options WordPress autoloads, and adds about a tenth of a millisecond to an admin page. See **Light enough to forget about** above for the numbers.

= Do my changes affect everyone, or just me? =

Everyone. Maestro stores one configuration for the whole site, so renames, order and icons are the same for all users. Hiding is the exception: you can hide items from chosen roles, named people or visibility groups, so what each person sees can differ.

= Can I see the menu the way an Editor would? =

Yes. Press **Preview as** (the screen button in the editor toolbar), choose a role and press **Preview**. The Dashboard shows that role's menu, with your rules for the role applied, under a read-only banner with **Exit preview**. You stay signed in as yourself and nothing is saved.

It is an approximation: rules for specific people or visibility groups, capabilities given to individual users, people with several roles, and plugins that check the user directly can differ. Network super admins on multisite cannot preview.

= Can I hide something from just one person? =

Yes. Alongside the role lists, the visibility popover has a search box for people. Type a name, pick them, and the item disappears from that person's menu only. Everyone else with the same role still sees it. You can target several people, and on an item with children you can hide the sub-items per person while the parent stays visible.

Use it when a role is the wrong unit: one editor on a team of editors who doesn't need a particular tool. If you find yourself adding the same people to many items, a visibility group or a role is probably the better fit.

Targeting your own account is allowed. Maestro warns you, and you can always get back in, because the Edit Menu control lives in the admin bar and no hide rule can remove it. On a multisite network, network super admins are exempt from person-targeted hides (role-targeted hides still apply to them).

= What is a visibility group, and when should I use one instead of a role? =

A visibility group is a named list of people, like "Client staff," that you can tick in any item's visibility popover the way you tick a role. Create it under **Visibility groups** in the editing toolbar, add people with the same search box, and tick it on the items it should hide. Change who is in the group later, and every item it hides follows right away.

Use a group when a role is the wrong unit and you would otherwise add the same few people to many items, for example a client's staff who share the Editor role with your own team. If a role already matches the people you mean, use the role: it is simpler, and it is how WordPress itself groups people.

A group is not a role and not a permission. WordPress never sees it, and it grants or removes nothing; it only changes those people's menu.

Groups are made and edited by people who can list users (administrators, by default). Anyone else using the editor does not see them, and their saves leave groups alone. On a multisite network, network super admins are exempt from group hides, as they are from person-targeted hides.

= How is Maestro different from Admin Menu Editor? =

[Admin Menu Editor](https://wordpress.org/plugins/admin-menu-editor/) is the long-established choice, and it does more. It can add custom menu items, move an item into a different submenu and change the capability a menu requires, all from its own screen under **Settings → Menu Editor**.

Maestro does less, on purpose. You edit on the menu itself, with no separate screen to learn. Hiding items by role, by person or by visibility group is free, and so are preview as a role and export and import. Admin Menu Editor lists per-role menu permissions and menu export as Pro features (as of December 2026).

Choose Admin Menu Editor if you need custom menu items or real permission changes. Choose Maestro if you want a quick, native way to tidy the menu and show each role only what it needs.

= Can I use it alongside Admin Menu Editor? =

It will run, but the two will fight. Admin Menu Editor rebuilds the menu from its own saved settings, so its order, names, icons, and hidden items can override the changes you make in Maestro, and the reverse. Use one menu editor at a time. While Admin Menu Editor is active, Maestro shows a warning in edit mode.

= Can I copy a configuration to another site? =

Yes. In Edit Menu, open **Settings**, export the JSON file, then review and import it on the destination. Import replaces names, icons, role rules, order, separators and menu width, and reports any roles or menu items the destination lacks. Rules for named people and visibility groups never leave the site, and those already on the destination are kept.

= Does it work with custom roles from other plugins? =

Yes. Any role registered on the site, including custom roles from User Role Editor, Members, and similar plugins, appears automatically in the visibility popover.

= Can I hide items from administrators, too? =

Yes. You can hide items from the Administrator role, but since only administrators can use Maestro, that hides them from you as well. **All other roles** at the top of the list ticks every role except your own in one step. You can reset any change at any time.

= Is the editor keyboard accessible? =

Yes. You can select, rename, reorder (`Alt`+`Arrow`), open the icon and visibility controls, and reset items without a mouse. Saves and moves are announced to screen readers.

= What happens when I deactivate or reset the plugin? =

The admin menu returns to exactly what WordPress and your active plugins generate. Maestro keeps your changes in a single option: **Reset All** deletes it, and deactivating the plugin stops it from being applied.

= Can I move an item between a top-level position and a submenu? =

Not yet (see **Known limits** below). Top-level items reorder among top-level items, and submenu items reorder within their current parent.

== Screenshots ==

1. Click any menu item to edit it right where it is. One admin-bar button turns editing on and off.
2. Pick a new icon from 700+ searchable Dashicons and Bootstrap Icons.
3. Hide an item from chosen roles, specific people or a visibility group, or hide just its sub-items.
4. Rename an item, and it saves automatically.
5. Drag whole menu groups into the order you want.
6. Prefer the keyboard? Move items up and down with the arrow controls.
7. Set the menu width, or copy your whole menu to another site after reviewing the file.
8. Preview as: see exactly what an Editor sees before they do.

== Known limits ==

* **Moving items between levels** (from top level into a submenu, or the reverse) isn't supported yet. Top-level items reorder among top-level items, and submenu items reorder within their current parent.
* **Separators** are top-level only, because WordPress has no submenu separator. WordPress also hides a separator that directly follows another one or ends the menu.
* **Renaming** an item drops any count badge WordPress adds to its label, such as pending comments, because the badge is part of the label text.
* A plugin that adds its submenus unusually late may not have them picked up for sorting.

== Credits ==

Bundled [Bootstrap Icons](https://icons.getbootstrap.com/) are © The Bootstrap Authors, licensed under the MIT License. They are recolored to WordPress menu gray and stored as data-URIs in `assets/icons-bootstrap.json`; see `bin/generate-bootstrap-icons.mjs`.

== Support This Plugin ==

If Maestro saves you time or brings you or your clients the joy of a tidy admin menu, you can support its ongoing maintenance through [GitHub Sponsors](https://github.com/sponsors/dknauss).

== Changelog ==

= 1.11.3 =
* Listing: the plugin description now leads with hiding menu items by role for free, and adds a "Who it's for" section and a comparison with Admin Menu Editor. No change to the plugin itself.

= 1.11.2 =
* **Fixed: SVG icons match WordPress's own icons.** WordPress-tab icons now draw at the size WordPress 7.2 uses for its menu icons. Bootstrap icons are no longer a size too big beside them, and their outline icons use the same line weight. On WordPress 7.2, Reset and the Dashicons tab show the SVG that WordPress draws for a Dashicon.
* Listing: a rewritten plugin description that leads with what Maestro does for you, and a "white label" tag in place of "dashboard".

= 1.11.1 =
* **Fixed: icon previews on WordPress 7.2.** WordPress 7.2 draws many core menu icons as inline SVG instead of a Dashicons glyph. Choosing **No icon**, an image or an image URL now replaces that SVG in the live preview instead of showing both, and **Reset** brings back the icon WordPress drew.
* **Fixed: the WordPress icon tab lists each icon once on WordPress 7.2,** which registers most admin icons under two names.
* **Fixed: count badges no longer leak into item names.** Selecting Comments, Plugins or a WooCommerce item with a count filled the rename field with text like "Comments 00 Comments in moderation". The field now starts with the plain name.
* **Improved: iPad and other touch screens.** Fields in the editor no longer make Safari zoom in when tapped, the editing toolbar's buttons are 44px tall on touch screens, and the menu width handle is easier to grab with a finger.
* Tested up to WordPress 7.2.

= 1.11.0 =
* **New: WordPress icons.** On WordPress 7.1 and later, the icon picker has a third tab, **WordPress**, with every icon in WordPress's own icon library, plus any icons another plugin adds to it. Icons from another plugin name their source in the tooltip. A chosen icon follows the menu colors like the others, and keeps showing if the plugin that added it is removed. The tab loads the first time you open it. Below 7.1 the picker is unchanged.
* **Improved: separators.** Selecting a separator now puts focus on its move-up button, not on **Remove separator**, so pressing Enter twice can no longer remove one by accident. A move that would put two separators together, or a separator at the end of the menu, is refused with the reason, because WordPress would hide the separator there. Removing a separator also removes any hidden twin in the same place, so nothing reappears. The separator line is now visible on light color schemes, and the add and remove separator buttons show only their icons at every width, keeping their names for screen readers and as tooltips.
* **New: a notice when the browser has old editor files.** If the browser is still running the menu editor's files from an earlier Maestro version, Edit Menu says so and offers **Reload**, which fetches the current files and reloads the page. This mostly happens on sites where something removes the `?ver=` from plugin files in the admin, which stops browsers noticing an update.
* **Improved: save feedback.** After "Saved" fades, a small muted check stays in the editing toolbar, with the tooltip "All changes saved", until your next change. Screen readers now hear each save once instead of twice.

= 1.10.0 =
* **New: copy a menu configuration to another site.** In Edit Menu, open **Settings** and use **Export/import**. Export downloads a JSON file of names, icons, role rules, ordering, separators and menu width. Rules for individual people and visibility groups are never exported. On the destination, **Review file** lists anything that cannot be applied before **Import configuration** changes anything; the destination's own people rules and visibility groups are kept. Long reports can be downloaded in full. Settings, and so export/import, is available on screens 961px and wider. Hiding stays cosmetic.
* **Improved: the icon picker.** Dashicons and Bootstrap Icons now show in square cells in one color. The Bootstrap set grows from 87 to 437 icons, grouped and searchable by admin topic, and loads the first time you open its tab. The picker opens on the tab of the item's current icon. Icons you already chose are unchanged.
* **Fixed: SVG menu icons now follow the menu color.** A Bootstrap or other SVG icon set from Maestro takes the menu's idle, hover and current colors in every admin color scheme, like a Dashicon (#172).
* **Fixed: in right-to-left languages, a dialog's close button no longer covers its title.**

Older releases are in the [full changelog on GitHub](https://github.com/newlocalmedia/Maestro/blob/main/CHANGELOG.md).

== Upgrade Notice ==

= 1.11.3 =
Ships the 1.11.2 icon fixes to WordPress.org along with a clearer plugin description. No other change to the plugin.

= 1.11.2 =
Draws SVG menu icons at the size and line weight of WordPress 7.2's own icons, and shows WordPress 7.2's SVG for Dashicons in the preview and picker.

= 1.11.1 =
Fixes icon previews with WordPress 7.2's SVG menu icons, count badges in item names, and iPad zoom and touch targets. Tested up to WordPress 7.2.

= 1.11.0 =
Adds a WordPress icon tab on WordPress 7.1 and later, safer separator editing, a notice when the browser runs old editor files, and a lasting saved check. Hiding stays cosmetic.

= 1.10.0 =
Adds export/import, to copy a menu configuration to another site from Settings on desktop. Expands the Bootstrap icon set to 437 icons and makes SVG menu icons follow the admin color scheme. Hiding stays cosmetic.

= 1.9.0 =
Adds preview as a role, an "All other roles" checkbox in every role list, and visibility groups for hiding items from a named group of people. Improves editing on phones and tablets. Fixes per-user hide data reaching menu editors who cannot list users. Cosmetic only: no access changed.

= 1.7.0 =
Adds a menu width setting: 160 to 320px, set from Menu settings or by dragging the menu edge, applied on every admin page. Stands aside when another plugin sets the width. Fixes the first menu row hiding under the admin bar on phones. Cosmetic only.

= 1.6.0 =
Adds separator editing and brings back separators lost after reordering. Fixes icon previews on image-icon plugins, the toolbar over widened menus, and multisite network admin. Warns when Admin Menu Editor is active. Cosmetic only — no access changed.

= 1.5.4 =
Fixes Google Site Kit ignoring where you moved it in the menu. Edit Menu no longer appears in the post editor, so 1.5.3's unsaved-post handling there is gone too; use Edit Menu from any other admin screen. Cosmetic only — no access changed. No configuration changes.

= 1.5.3 =
Adds WordPress 7.1 support and fixes four ways Edit Menu could take you somewhere it could not work: the post and site editors, narrow windows, and the Collapse menu button. Unsaved posts are now saved before Edit Menu navigates. Cosmetic only — no access changed. No configuration changes.

= 1.5.2 =
Fixes an override that could silently stop applying when one save carried two spellings of the same item's address, and closes a way for a delegated editor to undo an administrator's per-person visibility rule. Cosmetic only — no access changed. No configuration changes.

= 1.5.1 =
Fixes a toolbar that shifted sideways while saving, and three editor accessibility gaps. Also fixes a rare case where the visibility popover could show a rule as active while the menu ignored it, and saving could then store it. No configuration changes; existing overrides are untouched.

= 1.5.0 =
Adds hiding menu items from specific people, alongside hiding by role — on items and their sub-items. Still cosmetic only: a hidden page still opens by URL for anyone allowed to see it, and no capability changes. Existing role rules are untouched.

= 1.4.1 =
Fixes editing a top-level item also changing a submenu item that shares its slug (the "All Products" self-link shape, and plugin shortcuts pointing at an existing screen). If a submenu item was already renamed with its parent, that name is kept — select it and use Reset Item once.

= 1.4.0 =
Hide a parent's sub-items from chosen roles while the parent stays visible. Renames now keep count bubbles and badges. Editing a submenu that shares its slug with its parent no longer changes the parent too. Existing overrides keep working; no config changes needed.

= 1.3.1 =
Editor visual refresh: the edit-mode toolbar and controls now match wp-admin's native look (the 1.2.0 colored-outline system is retired), exit is consolidated onto the admin-bar "Exit Menu Editor" toggle, and dark-scheme contrast is improved. No config changes required.

= 1.3.0 =
Reliability fix: your saved menu overrides keep applying after a site moves hosts, a plugin update changes a menu URL's version number, tracking parameters drift, or a slug's `&` is stored as `&amp;`. Adds a first-run guided tour for the editor (replay it with the toolbar "?"). No configuration changes required.

= 1.2.0 =
A redesigned, compact icon-only edit-mode toolbar; the editor is now reachable and touch-friendly on mobile; clearer "Edit Mode" and save states; separator-safe reordering; and internal hardening (scoped menu-order, bounded config, race-safe saves). No configuration changes required.

= 1.1.1 =
Minor editor UI tidy: the item-name label is now screen-reader-only, and the reset buttons are "Reset Item" / "Reset All". No configuration changes.

= 1.1.0 =
Keyboard-accessible reordering, a live "modified" indicator, solid bundled icons, native dashicon save-status, and responsive/edit-mode polish. No configuration changes required.
