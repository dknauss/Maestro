import { test, expect, EDITOR_STATE } from './fixtures';
import * as fs from 'fs';

/**
 * End-to-end coverage of the in-place editor against a live WordPress.
 * Run with: `npm run env:start` then `npm run test:e2e`.
 *
 * The editor uses a click-to-select model with debounced autosave: there is
 * no manual Save button. Every spec that mutates server state ends with a
 * Reset all so the next spec starts from a stable baseline.
 */

const POST_SAVE = ( url: string ) =>
	url.includes( '/maestro/v1/config' );

test.describe( 'Admin Menu Maestro — editor', () => {

	test( 'edit mode is off by default and the admin-bar toggle is present', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php' );

		// No toolbar without the flag.
		await expect( page.locator( '.maestro-toolbar' ) ).toHaveCount( 0 );

		// The toggle lives on the admin bar, not the menu it edits.
		await expect( page.locator( '#wp-admin-bar-maestro-toggle' ) ).toBeVisible();
	} );

	test( 'entering edit mode shows the toolbar and decorates the menu', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		await expect( page.locator( '.maestro-toolbar' ) ).toBeVisible();
		await expect( page.locator( '#adminmenu li.maestro-item' ).first() ).toBeVisible();
		await expect( page.locator( '#menu-posts.maestro-item' ) ).toBeVisible();

		// No edit chrome until selection — the shared panel is hidden, and no
		// per-item button clusters exist on the menu.
		await expect( page.locator( '.maestro-toolbar .maestro-panel' ) ).toBeHidden();
		await expect( page.locator( '#adminmenu .maestro-controls' ) ).toHaveCount( 0 );
	} );

	test( 'folded mode is neutralized — editor stays expanded and selectable', async ( { page } ) => {
		// Between 783px and 960px WordPress auto-folds the menu to icons and
		// common.js adds body.folded. The editor must force it back open.
		await page.setViewportSize( { width: 900, height: 800 } );
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		const body = page.locator( 'body' );
		await expect( body ).toHaveClass( /maestro-editing/ );
		// forceUnfold() + the MutationObserver strip these even if common.js
		// reapplies them; the web-first assertion retries through that.
		await expect( body ).not.toHaveClass( /\bfolded\b/ );

		// The menu is at expanded width, and selection still works from a width
		// that would otherwise be showing icon-only flyouts.
		await expect( page.locator( '#adminmenu' ) ).toHaveCSS( 'width', '160px' );
		await page.locator( '#menu-posts > a.menu-top' ).click();
		await expect( page.locator( '.maestro-toolbar .maestro-panel' ) ).toBeVisible();
		await expect( page.locator( '.maestro-toolbar .maestro-panel .maestro-icon-btn' ) ).toBeVisible();
	} );

	test( 'rename persists across reload, then reset restores the default', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Click the top-level Posts link specifically. The submenu is force-
		// expanded while editing, so #menu-posts is a tall <li>; clicking its
		// geometric center would land on a submenu child. Target the menu-top
		// anchor to select the top-level item unambiguously.
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		const rename = panel.locator( '.maestro-rename-input' );
		await expect( rename ).toBeVisible();
		await rename.fill( 'Articles' );

		// Pressing Enter blurs the input, which commits and schedules autosave.
		const savePosted = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await rename.press( 'Enter' );
		await savePosted;

		// Hard reload: the change is only authoritative if the server stored it.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Articles' );

		// Reset everything so the next test starts clean.
		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Posts' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).not.toContainText( 'Articles' );
	} );

	test( 'exiting via the admin-bar toggle flushes the pending save before navigating (no lost last change)', async ( { page } ) => {
		// Phase 23 plan 02: the redundant bottom-toolbar `.maestro-exit` control was
		// removed; the WP Toolbar admin-bar toggle (#wp-admin-bar-maestro-toggle,
		// relabelled "Exit Menu Editor" while editing) is now the single entry/exit,
		// and bindAdminBarExit() re-homes the save-flush-before-navigate guarantee
		// onto its click. This proves that guarantee end to end: edit → click the
		// Toolbar exit → after the reload, the change PERSISTED.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		const rename = panel.locator( '.maestro-rename-input' );
		await expect( rename ).toBeVisible();
		await rename.fill( 'Exit Test' );
		await rename.press( 'Enter' );

		// Click the admin-bar toggle immediately after committing the rename, while
		// the debounced autosave is still pending/in-flight — this is the race the
		// click-intercept must win by awaiting waitForSaveIdle() before navigating.
		const toggle = page.locator( '#wp-admin-bar-maestro-toggle > .ab-item' );
		await expect( toggle ).toContainText( 'Exit Menu Editor' );
		await toggle.click();

		// The intercept navigates via the toggle's own href once the save settles —
		// wait for that navigation to land on the non-editing admin page (the href
		// is `remove_query_arg( 'maestro_edit' )`, so the flag is absent entirely).
		await page.waitForURL( ( url ) => ! url.search.includes( 'maestro_edit' ) );

		// Re-enter edit mode and reload: the change must have persisted server-side,
		// proving the click-intercept awaited the pending save rather than racing it.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '.maestro-toolbar' ) ).toBeVisible();
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Exit Test' );

		// Clean up so the next test starts from a stable baseline. force:true —
		// after this test's double navigation (admin-bar click-intercept, then a
		// second page.goto), Playwright's actionability "stable" wait hangs on
		// this element even though its bounding box is static, hit-tests to
		// itself, and is enabled/opaque/pointer-events:auto (verified directly);
		// force bypasses only that hover/animation-frame wait, not a real
		// obstruction — same escape hatch this suite already relies on for
		// click-delivery quirks after multi-step navigations (see STATE.md's
		// 11-08 race(b) note on position:fixed toolbar click-delivery).
		const resetAll = page.locator( '.maestro-toolbar .maestro-reset-all' );
		await expect( resetAll ).toBeVisible();
		page.once( 'dialog', d => d.accept() );
		await resetAll.click( { force: true } );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Posts' );
	} );

	test( 'reset this item clears a single item override without resetting everything', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		const rename = panel.locator( '.maestro-rename-input' );
		const renamePosted = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await rename.fill( 'Articles' );
		await rename.press( 'Enter' );
		await renamePosted;
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Articles' );

		const resetPosted = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await panel.locator( '.maestro-reset-item' ).click();
		const payload = ( await resetPosted ).request().postDataJSON();
		expect( payload?.config?.items?.[ 'edit.php' ] ).toBeUndefined();

		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Posts' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).not.toContainText( 'Articles' );
	} );

	test( 'icon pick persists across reload and the autosave carries it', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select the top-level Posts item (see note in the rename test about why
		// the menu-top anchor is targeted rather than the whole <li>).
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();
		// The icon picker is top-level only, so it must be visible here.
		await panel.locator( '.maestro-icon-btn' ).click();

		const picker = page.locator( '.maestro-icon-popover' );
		await expect( picker ).toBeVisible();

		// Wait for the save to COMPLETE (not just fire) so the reload below sees
		// the stored icon — and assert the icon is in the payload. The confirmed
		// miss before this work was the icon not being persisted at all.
		const saveResp = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await picker.locator( '.maestro-icon-cell[data-maestro-icon="dashicons-book"]' ).click();
		const payload = ( await saveResp ).request().postDataJSON();
		expect( payload?.config?.items?.[ 'edit.php' ]?.icon ).toBe( 'dashicons-book' );

		// Preview updated synchronously.
		await expect( page.locator( '#menu-posts .wp-menu-image' ) ).toHaveClass( /dashicons-book/ );

		// Persistence across reload — server-rendered class survives.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '#menu-posts .wp-menu-image' ) ).toHaveClass( /dashicons-book/ );

		// Clean up.
		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await expect( page.locator( '#menu-posts .wp-menu-image' ) ).not.toHaveClass( /dashicons-book/ );
	} );

	test( 'a bundled Bootstrap (data-URI) icon persists across reload', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();
		await panel.locator( '.maestro-icon-btn' ).click();

		const picker = page.locator( '.maestro-icon-popover' );
		await expect( picker ).toBeVisible();

		// Switch to the Bootstrap tab: its panel shows, the Dashicons panel hides.
		await picker.getByRole( 'tab', { name: 'Bootstrap' } ).click();
		await expect( picker.locator( '#maestro-panel-dashicons' ) ).toBeHidden();
		const btPanel = picker.locator( '#maestro-panel-bootstrap' );
		await expect( btPanel ).toBeVisible();

		// The search filter narrows the visible cells (regression guard: a CSS
		// display rule once outranked [hidden] and the filter silently no-op'd).
		// The set loads on first open; wait for it before measuring the filter.
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell:visible' ).count() )
			.toBeGreaterThan( 300 );
		const allCells = await btPanel.locator( '.maestro-icon-cell:visible' ).count();
		await picker.locator( '.maestro-icon-search' ).fill( 'gear' );
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell:visible' ).count() )
			.toBeLessThan( allCells );
		await picker.locator( '.maestro-icon-search' ).fill( '' );

		// Pick a known icon by its accessible name.
		// Wait for completion so the reload sees the stored value (not just fired).
		const saveResp = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await picker.getByRole( 'button', { name: 'Gear', exact: true } ).click();

		// The payload carries a base64 SVG data-URI, not a dashicon class.
		const payload = ( await saveResp ).request().postDataJSON();
		const icon = payload?.config?.items?.[ 'edit.php' ]?.icon as string;
		expect( icon ).toMatch( /^data:image\/svg\+xml;base64,/ );

		// Preview keeps core's .svg sizing class and paints the SVG as a mask on
		// the glyph slot (#172), so it takes the menu's icon colour.
		// (The class match is exact: WordPress 7.2 gives its own SVG-drawn icons
		// an `svg-icon` class, which a `\bsvg\b` match would also accept.)
		const img = page.locator( '#menu-posts .wp-menu-image' );
		await expect( img ).toHaveClass( /(^|\s)svg(\s|$)/ );

		// Regression: the icon must actually PAINT, not merely carry the class.
		// Core's `menu-icon-* div.wp-menu-image:before { content: ... }` used to
		// keep the stock glyph; the menu-icon-* class is stripped, and the mask
		// resolves both live and after reload.
		const maskOf = () => img.evaluate( el => {
			const before = getComputedStyle( el, '::before' );
			return before.maskImage || before.webkitMaskImage;
		} );
		await expect.poll( maskOf ).toMatch( /^url\("?data:image\/svg\+xml;base64,/ );
		await expect( page.locator( '#menu-posts' ) ).not.toHaveClass( /menu-icon-/ );
		await expect( page.locator( '#menu-posts' ) ).toHaveClass( /\bmaestro-mask-icon\b/ );

		// A 16-unit Bootstrap icon paints at 16px, one unit per pixel like
		// core's 24px SVGs, not a size too big beside them; still centred in
		// the 34px row.
		const boxOf = () => img.evaluate( el => {
			const before = getComputedStyle( el, '::before' );
			return [ before.width, before.height, before.paddingTop, before.paddingBottom ].join( ' ' );
		} );
		await expect.poll( boxOf ).toBe( '16px 16px 9px 9px' );

		// Persistence: core re-renders the data-URI icon after reload, and
		// Replay marks the row so the mask, not the grey background, shows.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( img ).toHaveClass( /(^|\s)svg(\s|$)/ );
		await expect( img ).toHaveAttribute( 'style', /data:image\/svg\+xml;base64,/ );
		await expect( page.locator( '#menu-posts' ) ).toHaveClass( /\bmaestro-mask-icon\b/ );
		await expect.poll( maskOf ).toMatch( /^url\("?data:image\/svg\+xml;base64,/ );
		await expect.poll( boxOf ).toBe( '16px 16px 9px 9px' );
		expect( await img.evaluate( el => getComputedStyle( el ).backgroundImage ) ).toBe( 'none' );
		await expect( page.locator( '#menu-posts' ) ).not.toHaveClass( /menu-icon-/ );

		// The glyph colour is core's own, so it changes on hover like a dashicon.
		const glyphColour = () => img.evaluate( el => getComputedStyle( el, '::before' ).backgroundColor );
		const idle = await glyphColour();
		await page.locator( '#menu-posts > a.menu-top' ).hover();
		await expect.poll( glyphColour ).not.toBe( idle );
		await page.locator( '#wpbody-content' ).hover( { position: { x: 400, y: 300 } } );

		// After reload the picker opens on the Bootstrap tab, with the stored
		// icon marked current: the server matched it against the catalog.
		await page.locator( '#menu-posts > a.menu-top' ).click();
		await page.locator( '.maestro-toolbar .maestro-panel .maestro-icon-btn' ).click();
		const reopened = page.locator( '.maestro-icon-popover' );
		await expect( reopened.getByRole( 'tab', { name: 'Bootstrap' } ) ).toHaveAttribute( 'aria-selected', 'true' );
		await expect( reopened.locator( '#maestro-panel-bootstrap .maestro-icon-cell.is-current' ) ).toHaveCount( 1 );
		await page.keyboard.press( 'Escape' );

		// Clean up.
		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await expect( page.locator( '#menu-posts .wp-menu-image' ) ).not.toHaveClass( /(^|\s)svg(\s|$)/ );
	} );

	test( 'a WordPress registry icon (7.1+) saves, masks and reopens on its tab', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await page.locator( '#menu-posts > a.menu-top' ).click();
		await page.locator( '.maestro-toolbar .maestro-panel .maestro-icon-btn' ).click();

		const picker = page.locator( '.maestro-icon-popover' );
		const wpPanel = picker.locator( '#maestro-panel-registry' );

		// The list comes from Maestro's /icons route, which needs the REST nonce.
		const listResp = page.waitForResponse( r => r.url().includes( 'maestro/v1/icons' ) || r.url().includes( 'maestro%2Fv1%2Ficons' ) );
		await picker.getByRole( 'tab', { name: 'WordPress' } ).click();
		expect( ( await listResp ).status() ).toBe( 200 );
		await expect
			.poll( () => wpPanel.locator( '.maestro-icon-cell' ).count() )
			.toBeGreaterThanOrEqual( 80 );

		// Search reaches the registry's labels.
		await picker.locator( '.maestro-icon-search' ).fill( 'store' );
		await expect( wpPanel.locator( '.maestro-icon-cell:visible' ) ).toHaveCount( 1 );

		const saveResp = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await wpPanel.getByRole( 'button', { name: 'Store', exact: true } ).click();
		const icon = ( await saveResp ).request().postDataJSON()?.config?.items?.[ 'edit.php' ]?.icon as string;
		expect( icon ).toMatch( /^data:image\/svg\+xml;base64,/ );

		// After reload it renders through the #172 mask path, like Bootstrap.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		const img = page.locator( '#menu-posts .wp-menu-image' );
		await expect( page.locator( '#menu-posts' ) ).toHaveClass( /\bmaestro-mask-icon\b/ );
		await expect
			.poll( () => img.evaluate( el => {
				const before = getComputedStyle( el, '::before' );
				return before.maskImage || before.webkitMaskImage;
			} ) )
			.toMatch( /^url\("?data:image\/svg\+xml;base64,/ );

		// A 24-unit registry icon paints at 24px, the size WordPress 7.2 draws
		// its own admin SVGs at, centred in the 34px row.
		await expect
			.poll( () => img.evaluate( el => {
				const before = getComputedStyle( el, '::before' );
				return [ before.width, before.height, before.paddingTop, before.paddingBottom ].join( ' ' );
			} ) )
			.toBe( '24px 24px 5px 5px' );

		// The server matched the stored icon to the registry: the picker reopens
		// on the WordPress tab with it marked current.
		await page.locator( '#menu-posts > a.menu-top' ).click();
		await page.locator( '.maestro-toolbar .maestro-panel .maestro-icon-btn' ).click();
		const reopened = page.locator( '.maestro-icon-popover' );
		await expect( reopened.getByRole( 'tab', { name: 'WordPress' } ) ).toHaveAttribute( 'aria-selected', 'true' );
		await expect( reopened.locator( '#maestro-panel-registry .maestro-icon-cell.is-current' ) ).toHaveCount( 1 );
		await page.keyboard.press( 'Escape' );

		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await expect( img ).not.toHaveClass( /(^|\s)svg(\s|$)/ );
	} );

	test( 'a failed Bootstrap download can be retried without a stale error', async ( { page } ) => {
		// The first request for the catalog fails; later ones go through.
		let failed = false;
		await page.route( '**/assets/icons-bootstrap.json*', route => {
			if ( failed ) { return route.continue(); }
			failed = true;
			return route.abort();
		} );
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await page.locator( '#menu-posts > a.menu-top' ).click();
		await page.locator( '.maestro-toolbar .maestro-panel .maestro-icon-btn' ).click();
		const picker = page.locator( '.maestro-icon-popover' );
		const btPanel = picker.locator( '#maestro-panel-bootstrap' );

		await picker.getByRole( 'tab', { name: 'Bootstrap' } ).click();
		await expect( btPanel.locator( '.maestro-icon-status' ) ).toHaveText( /Could not load/ );

		// Switching tabs retries; success leaves only the icons.
		await picker.getByRole( 'tab', { name: 'Dashicons' } ).click();
		await picker.getByRole( 'tab', { name: 'Bootstrap' } ).click();
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell' ).count() )
			.toBeGreaterThan( 300 );
		await expect( btPanel.locator( '.maestro-icon-status' ) ).toHaveCount( 0 );
		await page.keyboard.press( 'Escape' );
	} );

	test( 'per-role visibility hides an item from that role only', async ( { page, browser } ) => {
		// Retained transitionally. The mid-test login this protected is gone —
		// the editor session is restored from storageState now — so this should
		// be unnecessary. Keeping it until CI shows several runs with no `flaky`
		// in the summary, then remove it rather than leave a guard whose reason
		// has expired.
		test.slow();

		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		await page.locator( '#menu-media > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();
		await panel.locator( '.maestro-vis-btn' ).click();

		const picker = page.locator( '.maestro-vis-popover' );
		await expect( picker ).toBeVisible();

		const saveResp = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		// Media has children (Library, Add Media File), so the popover now also
		// shows the "Hide its sub-items from:" group (COMPAT-10 REVISED) with its
		// own "Editor" checkbox — scope to the item's OWN hide group
		// (.maestro-vis-own) so this test hides Media itself, not its children.
		await picker.locator( '.maestro-vis-own' ).getByLabel( 'Editor' ).check();
		const payload = ( await saveResp ).request().postDataJSON();
		expect( payload?.config?.items?.[ 'upload.php' ]?.hidden_roles ).toContain( 'editor' );

		// Restore the stored maestro_editor session instead of logging in —
		// that login exceeded even the 60s navigationTimeout on a cold CI
		// container. See auth.setup.ts.
		const editorContext = await browser.newContext( { storageState: EDITOR_STATE } );
		const editorPage = await editorContext.newPage();
		await editorPage.goto( '/wp-admin/index.php' );

		await expect( editorPage.locator( '#menu-media' ) ).toHaveCount( 0 );
		await expect( editorPage.locator( '#menu-posts' ) ).toBeVisible();
		await editorContext.close();

		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await expect( page.locator( '#menu-media' ) ).toBeVisible();
	} );

	test( 'dragging a top-level item by the row reorders it and persists', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '.maestro-toolbar' ) ).toBeVisible();

		const order = () =>
			page.$$eval( '#adminmenu > li.menu-top.maestro-item', els => els.map( e => ( e as HTMLElement ).dataset.maestroSlug ) );
		const before = await order();
		const fromIdx = before.indexOf( 'edit.php' );

		// No handle — grab the row itself and drag Posts down past Media. The
		// distance threshold means we must move beyond a few pixels to start.
		const posts = await page.locator( '#menu-posts > a.menu-top' ).boundingBox();
		const media = await page.locator( '#menu-media > a.menu-top' ).boundingBox();
		const saveResp = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await page.mouse.move( posts!.x + 40, posts!.y + 10 );
		await page.mouse.down();
		const dy = ( media!.y - posts!.y ) + 30;
		for ( let i = 1; i <= 8; i++ ) {
			await page.mouse.move( posts!.x + 40, posts!.y + 10 + ( dy * i ) / 8 );
		}
		await page.mouse.up();
		await saveResp;

		const after = await order();
		expect( after ).not.toEqual( before );
		expect( after.indexOf( 'edit.php' ) ).toBeGreaterThan( fromIdx );

		// The new order survives a reload (server replays top_order).
		await page.reload();
		await expect.poll( order ).toEqual( after );

		// Reset back to the natural order. Reset All issues a DELETE and then
		// window.location.reload(); wait for that reload to finish before reading
		// order via $$eval, which throws "Execution context was destroyed" if it
		// evaluates mid-navigation (the source of this test's intermittent flake).
		const reloaded = page.waitForEvent( 'load' );
		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await reloaded;
		await expect.poll( order ).toEqual( before );
	} );

	test( 'modified indicator appears on change and clears on per-item keyboard reset', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select the Posts top-level item.
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		// 1. Initially, #menu-posts must NOT have the modified class.
		await expect( page.locator( '#menu-posts' ) ).not.toHaveClass( /maestro-modified/ );

		// 2. Rename to 'Articles' and commit (Enter).
		const rename = panel.locator( '.maestro-rename-input' );
		const savePosted = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await rename.fill( 'Articles' );
		await rename.press( 'Enter' );
		await savePosted;

		// 3. After the change, the indicator must be present.
		await expect( page.locator( '#menu-posts' ) ).toHaveClass( /maestro-modified/ );
		// The non-color badge glyph must be in the row.
		await expect( page.locator( '#menu-posts .maestro-modified-badge' ) ).toBeVisible();
		// The screen-reader-text "(modified)" node must exist inside the row.
		await expect( page.locator( '#menu-posts .maestro-modified-sr' ) ).toBeAttached();

		// 4. Discoverable reset: the panel's .maestro-reset-item must be visible and
		//    keyboard-reachable. Focus it and activate it via keyboard (Enter), NOT mouse.
		const resetBtn = panel.locator( '.maestro-reset-item' );
		await expect( resetBtn ).toBeVisible();
		// Confirm it has the is-modified emphasis class.
		await expect( resetBtn ).toHaveClass( /is-modified/ );

		const resetPosted = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		// Keyboard-activate: focus → press Enter (proves keyboard-reachability).
		await resetBtn.focus();
		await page.keyboard.press( 'Enter' );
		// Payload must no longer carry a delta for edit.php.
		const payload = ( await resetPosted ).request().postDataJSON();
		expect( payload?.config?.items?.[ 'edit.php' ] ).toBeUndefined();

		// 5. After reset, the indicator must be gone.
		await expect( page.locator( '#menu-posts' ) ).not.toHaveClass( /maestro-modified/ );
		await expect( page.locator( '#menu-posts .maestro-modified-badge' ) ).not.toBeAttached();

		// 6. Reload and verify the title is back to 'Posts'.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).toContainText( 'Posts' );
		await expect( page.locator( '#menu-posts .wp-menu-name' ) ).not.toContainText( 'Articles' );
	} );

	test( 'panel reorder buttons move a top-level item and persist (control-driven, OS-independent)', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '.maestro-toolbar' ) ).toBeVisible();

		// Capture the baseline order so we can assert the delta and clean up.
		const order = () =>
			page.$$eval( '#adminmenu > li.menu-top.maestro-item', els => els.map( e => ( e as HTMLElement ).dataset.maestroSlug ) );
		const baseline = await order();
		const fromIdx = baseline.indexOf( 'edit.php' );

		// Select Posts via keyboard: focus the anchor then press Enter.
		// selectItem() is called, which populates the panel and moves focus to
		// the rename input (real post-selection focus context on all OSes).
		await page.locator( '#menu-posts > a.menu-top' ).focus();
		await page.locator( '#menu-posts > a.menu-top' ).press( 'Enter' );
		await expect( page.locator( '.maestro-toolbar .maestro-panel' ) ).toBeVisible();

		// Assert the rename input is focused — this is the real focus context after
		// selection. The original test cheated by re-focusing the row anchor here to
		// paper over the fact that Alt+Arrow on macOS performs caret navigation in the
		// input and never reaches the reorder handler.
		await expect( page.locator( '.maestro-toolbar .maestro-rename-input' ) ).toBeFocused();

		// Drive the panel ▼ reorder button (Tab-reachable from the rename input,
		// OS-independent). button.maestro-move-down is delivered by 11-07.
		// This is RED today: the button does not exist yet.
		const moveDown = page.locator( '.maestro-toolbar .maestro-panel button.maestro-move-down' );

		// First move-down — await the debounced autosave.
		const save1 = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await moveDown.click();
		await save1;

		// Second move-down — the button exercises the same reorderMove/insertBefore path.
		const save2 = page.waitForResponse(
			r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await moveDown.click();
		await save2;

		// Posts should have advanced by two positions (boundary permitting).
		const afterMove = await order();
		expect( afterMove ).not.toEqual( baseline );
		const newIdx = afterMove.indexOf( 'edit.php' );
		expect( newIdx ).toBeGreaterThan( fromIdx );
		// Two chained moves: index increased by exactly 2 (or clamped at the boundary).
		const expectedIdx = Math.min( fromIdx + 2, baseline.length - 1 );
		expect( newIdx ).toBe( expectedIdx );

		// Persistence: reload and assert the server replayed the two-step order.
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect.poll( order ).toEqual( afterMove );

		// Clean up: reset all to restore baseline. Wait for the reload triggered
		// by doResetAll to complete before polling order, so $$eval does not race
		// against the navigation destroying the execution context.
		const resetNav = page.waitForNavigation();
		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await resetNav;
		await expect.poll( order ).toEqual( baseline );
	} );

} );

/**
 * Phase 7 — Visual Polish & Icons regression suite
 *
 * Three areas covered:
 *   1. ICON-01: solid (Bootstrap -fill) grid scanability + side-by-side screenshots
 *   2. UX-02: no text-overlap, no control-resize at 1200px and 700px breakpoints
 *   3. First-run cue: shown once per session, suppressed after dismissal
 *
 * Screenshots are written to tests/e2e/screenshots/editor/ as deliverable PNGs
 * for human review (not pixel-diff baselines). NOT an archived phase dir —
 * writing under .planning/phases/ resurrected archived milestone dirs on capture.
 */

const SCREENSHOTS_DIR = 'tests/e2e/screenshots/editor';

// GUARD: these are committed deliverable artifacts, not gate assertions. Only
// (re)write them when MAESTRO_CAPTURE is set (via `npm run screenshots`), so the
// normal `test:e2e` / CI run never overwrites the committed PNGs with byte-level
// churn. The behavioral assertions in these tests run unconditionally.
const CAPTURE_07 = Boolean( process.env.MAESTRO_CAPTURE );

test.describe( 'Phase 7 — ICON-01 solid grid scanability and side-by-side screenshots', () => {

	test.beforeAll( () => {
		if ( CAPTURE_07 ) {
			fs.mkdirSync( SCREENSHOTS_DIR, { recursive: true } );
		}
	} );

	test( 'Bootstrap tab renders >50 visible cells each with a 20px img, search narrows them', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select Posts to reveal the panel with the icon button.
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();
		await panel.locator( '.maestro-icon-btn' ).click();

		const picker = page.locator( '.maestro-icon-popover' );
		await expect( picker ).toBeVisible();

		// The default tab is Dashicons (index 0). Switch to Bootstrap (index 1).
		await picker.getByRole( 'tab', { name: 'Bootstrap' } ).click();
		await expect( picker.locator( '#maestro-panel-dashicons' ) ).toBeHidden();
		const btPanel = picker.locator( '#maestro-panel-bootstrap' );
		await expect( btPanel ).toBeVisible();

		// Assert: the set loads on first open, near Dashicons parity (342).
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell:visible' ).count() )
			.toBeGreaterThan( 300 );
		await expect( btPanel ).not.toHaveAttribute( 'aria-busy', 'true' );

		// Both tabs draw the same square cells in the same icon colour.
		const cellBox = async ( panelId: string ) => picker.locator( `#${ panelId } .maestro-icon-cell` ).first().evaluate( el => {
			const r = el.getBoundingClientRect();
			const glyph = el.firstElementChild as Element;
			const style = getComputedStyle( glyph );
			return {
				w: Math.round( r.width ),
				h: Math.round( r.height ),
				// A font glyph and 7.2's inline SVG (fill: currentColor) take the
				// text colour; a mask paints its background colour.
				colour: glyph.classList.contains( 'maestro-icon-mask' ) ? style.backgroundColor : style.color,
			};
		} );
		const bootstrapCell = await cellBox( 'maestro-panel-bootstrap' );
		expect( bootstrapCell.w ).toBe( bootstrapCell.h );

		// Assert: each cell paints its base64 data-URI as a mask. Spot-check the
		// first one.
		const firstGlyph = btPanel.locator( '.maestro-icon-cell .maestro-icon-mask' ).first();
		await expect( firstGlyph ).toBeVisible();
		expect( await firstGlyph.getAttribute( 'style' ) ).toMatch( /data:image\/svg\+xml;base64,/ );

		// Search regression: 'gear' must narrow the visible set (same guard as the
		// Phase 6 filter regression that caught CSS display overriding [hidden]).
		const countBefore = await btPanel.locator( '.maestro-icon-cell:visible' ).count();
		await picker.locator( '.maestro-icon-search' ).fill( 'gear' );
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell:visible' ).count() )
			.toBeLessThan( countBefore );

		// Clear the filter.
		await picker.locator( '.maestro-icon-search' ).fill( '' );
		await expect
			.poll( () => btPanel.locator( '.maestro-icon-cell:visible' ).count() )
			.toBeGreaterThan( 50 );

		// Screenshot the Bootstrap (solid) tab as an ICON-01 deliverable.
		if ( CAPTURE_07 ) {
			await page.screenshot( {
				path: `${ SCREENSHOTS_DIR }/icons-bootstrap-tab.png`,
			} );
		}

		// Switch to Dashicons for the comparison screenshot.
		await picker.getByRole( 'tab', { name: 'Dashicons' } ).click();
		await expect( picker.locator( '#maestro-panel-bootstrap' ) ).toBeHidden();
		await expect( picker.locator( '#maestro-panel-dashicons' ) ).toBeVisible();
		const dashiconCell = await cellBox( 'maestro-panel-dashicons' );
		expect( dashiconCell ).toEqual( bootstrapCell );

		if ( CAPTURE_07 ) {
			await page.screenshot( {
				path: `${ SCREENSHOTS_DIR }/icons-dashicons-tab.png`,
			} );
		}

		// Capture the picker open with Bootstrap tab active as the "side-by-side"
		// deliverable (shows tab strip and solid grid side by side the tab list).
		await picker.getByRole( 'tab', { name: 'Bootstrap' } ).click();
		await expect( picker.locator( '#maestro-panel-bootstrap' ) ).toBeVisible();
		if ( CAPTURE_07 ) {
			await page.screenshot( {
				path: `${ SCREENSHOTS_DIR }/icons-side-by-side.png`,
			} );
		}

		// Clean up by pressing Escape to close the picker.
		await page.keyboard.press( 'Escape' );
	} );

} );

test.describe( 'Phase 7 — UX-02 no-overlap / no-resize at 1200px and 700px', () => {

	// 700px is the narrowest the editor exercises: below 782px wp-admin drops to
	// the mobile off-canvas menu, where a menu item can't be selected at all.
	for ( const viewport of [
		{ width: 1200, height: 800, label: '1200' },
		{ width: 700,  height: 800, label: '700'  },
	] ) {
		test( `toolbar has no overflow and rename input fits its container at ${ viewport.width }px`, async ( { page } ) => {
			await page.setViewportSize( { width: viewport.width, height: viewport.height } );
			await page.goto( '/wp-admin/index.php?maestro_edit=1' );

			// Select Posts to show the panel and rename input.
			await page.locator( '#menu-posts > a.menu-top' ).click();
			const panel = page.locator( '.maestro-toolbar .maestro-panel' );
			await expect( panel ).toBeVisible();

			// The toolbar must be visible. (Phase 23 plan 02: the persistent
			// `.maestro-mode-label` pencil chip was REMOVED — mode is now named
			// by the WP Toolbar admin-bar toggle, not a bottom-toolbar element.
			// `.maestro-status` remains the transient save-status, empty/hidden
			// at idle — no relocation happened.)
			const toolbar = page.locator( '.maestro-toolbar' );
			await expect( toolbar ).toBeVisible();

			// No horizontal overflow: toolbar width must fit within the viewport.
			const toolbarBox = await toolbar.boundingBox();
			expect( toolbarBox ).not.toBeNull();
			expect( toolbarBox!.width ).toBeLessThanOrEqual( viewport.width );
			// Right edge must not exceed viewport width (1px tolerance for subpixel rounding).
			expect( toolbarBox!.x + toolbarBox!.width ).toBeLessThanOrEqual( viewport.width + 1 );

			// Rename input must not exceed the panel container width.
			const renameInput = panel.locator( '.maestro-rename-input' );
			await expect( renameInput ).toBeVisible();
			const renameBox = await renameInput.boundingBox();
			const panelBox  = await panel.boundingBox();
			expect( renameBox ).not.toBeNull();
			expect( panelBox ).not.toBeNull();
			// The input right edge must not exceed the panel right edge (2px tolerance).
			expect( renameBox!.x + renameBox!.width ).toBeLessThanOrEqual( panelBox!.x + panelBox!.width + 2 );

			// BUG-03: no two toolbar controls may visually overlap at any width.
			// (Overlapping flex items don't widen the toolbar, so the width checks
			// above can't catch this — assert it directly. >1px in BOTH axes counts
			// as a real overlap, ignoring subpixel touching.)
			const buttons = await toolbar.locator( '.button' ).all();
			const boxes = [];
			for ( const b of buttons ) {
				const box = await b.boundingBox();
				if ( box ) {
					boxes.push( box );
				}
			}
			expect( boxes.length ).toBeGreaterThan( 0 );
			for ( let i = 0; i < boxes.length; i++ ) {
				for ( let j = i + 1; j < boxes.length; j++ ) {
					const a = boxes[ i ];
					const c = boxes[ j ];
					const overlaps =
						a.x < c.x + c.width - 1 &&
						c.x < a.x + a.width - 1 &&
						a.y < c.y + c.height - 1 &&
						c.y < a.y + a.height - 1;
					expect(
						overlaps,
						`toolbar controls ${ i } and ${ j } overlap at ${ viewport.label }px`
					).toBe( false );
				}
			}

			// Capture the toolbar deliverable screenshot.
			if ( CAPTURE_07 ) {
				await page.screenshot( {
					path: `${ SCREENSHOTS_DIR }/toolbar-${ viewport.label }.png`,
				} );
			}
		} );
	}

} );

// First-run guidance is now the guided coachmark tour (UX-11) — see tour.spec.ts.
// The former first-run cue/pulse describe blocks were removed with that feature.

test.describe( 'Phase 7 — status icon: none when idle, dashicon for save states', () => {

	test( 'idle status shows no ::before glyph; the saved state keeps its dashicon', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		const status = page.locator( '.maestro-toolbar .maestro-status' );
		// The save-status element is intentionally empty (zero-size) at idle, so
		// assert it is PRESENT rather than visible; ::before is queryable regardless.
		await expect( status ).toHaveCount( 1 );

		// Idle: the leading icon is unnecessary (the toolbar + text already signal
		// edit mode), so there must be no ::before glyph.
		const idleContent = await status.evaluate(
			( el ) => getComputedStyle( el, '::before' ).content
		);
		expect( idleContent ).toBe( 'none' );

		// Save states still carry their non-color dashicon (autosave feedback +
		// WCAG 1.4.1 shape cue) — guard against removing the icon outright.
		const savedContent = await status.evaluate( ( el ) => {
			el.classList.remove( 'maestro-status-idle' );
			el.classList.add( 'maestro-status-saved' );
			const c = getComputedStyle( el, '::before' ).content;
			el.classList.remove( 'maestro-status-saved' );
			el.classList.add( 'maestro-status-idle' );
			return c;
		} );
		expect( savedContent ).not.toBe( 'none' );
		expect( savedContent ).not.toBe( 'normal' );
	} );

} );

test.describe( 'UX-03/UX-09 — mode named by the admin-bar toggle; transient save-status in the toolbar', () => {

	// Phase 23 plan 02 REMOVED the persistent `.maestro-mode-label` pencil chip
	// entirely (no relocation, no replacement bottom-toolbar element) — the mode
	// is now named by the WP Toolbar (admin-bar) toggle, whose editing-state
	// label reads "Exit Menu Editor". The two mode-label tests that used to live
	// here are deleted (never silently — see 23-05-SUMMARY.md); the admin-bar
	// toggle's label is asserted directly below and in the save-flush-on-exit
	// test further down this file.

	test( 'the admin-bar toggle is relabelled "Exit Menu Editor" while editing, and the toolbar save-status stays a separate, empty-at-idle element', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// The mode indicator is the WP Toolbar toggle, not a bottom-toolbar element.
		const toggle = page.locator( '#wp-admin-bar-maestro-toggle' );
		await expect( toggle ).toBeVisible();
		await expect( toggle ).toContainText( 'Exit Menu Editor' );

		// The transient save-status element must be present as a SEPARATE element,
		// still under `.maestro-toolbar` (no relocation happened).
		const saveStatus = page.locator( '.maestro-toolbar .maestro-status' );
		await expect( saveStatus ).toHaveCount( 1 );

		// At idle, the save-status element must be empty (textContent is '' or whitespace).
		const idleText = await saveStatus.textContent();
		expect( ( idleText ?? '' ).trim() ).toBe( '' );
	} );

	test( 'idle .maestro-status::before content is none (save-status has no glyph at idle)', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		const status = page.locator( '.maestro-toolbar .maestro-status' );
		// Save-status is empty/zero-size at idle by design — assert presence, not visibility.
		await expect( status ).toHaveCount( 1 );

		// PRESERVED GUARD (Phase 7): the save-status ::before must have content:none at idle.
		// (The removed .maestro-mode-label pencil chip carried its own idle icon as a
		// real DOM <span> child before Phase 23 plan 02 removed it entirely; that never
		// touched .maestro-status, so this assertion still holds unchanged.)
		const idleContent = await status.evaluate(
			( el ) => getComputedStyle( el, '::before' ).content
		);
		expect( idleContent ).toBe( 'none' );
	} );

	test( 'a check stays in the toolbar after the Saved bubble fades, and only after a save', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		const mark = page.locator( '.maestro-toolbar .maestro-saved-mark' );
		await expect( mark ).toBeHidden(); // nothing has been saved yet

		await page.locator( '#menu-posts > a.menu-top' ).click();
		const saved = page.waitForResponse( r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok() );
		await page.locator( '.maestro-panel .maestro-move-down' ).click();
		await saved;
		await expect( page.locator( '.maestro-toolbar .maestro-status-saved' ) ).toBeVisible();
		// The bubble fades after 2s; the check takes over and stays.
		await expect( page.locator( '.maestro-toolbar .maestro-status-idle' ) ).toHaveCount( 1, { timeout: 5000 } );
		await expect( mark ).toBeVisible();
		await expect( mark ).toHaveAttribute( 'title', 'All changes saved' );
		await expect( mark ).toHaveAccessibleName( 'All changes saved' );

		// The next change hides it until that save lands.
		await page.locator( '.maestro-panel .maestro-move-up' ).click();
		await expect( mark ).toBeHidden();

		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
	} );

	test( 'a save is announced once, through wp.a11y, not also by a live region', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		const status = page.locator( '.maestro-toolbar .maestro-status' );
		// Two channels made VoiceOver say "Saved" twice (v1.11 Phase 35).
		await expect( status ).not.toHaveAttribute( 'role', /./ );
		await expect( status ).not.toHaveAttribute( 'aria-live', /./ );

		await page.locator( '#menu-posts > a.menu-top' ).click();
		const saved = page.waitForResponse( r => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok() );
		await page.locator( '.maestro-panel .maestro-move-down' ).click();
		await saved;
		await expect( page.locator( '#a11y-speak-polite' ) ).toContainText( 'Saved' );

		page.once( 'dialog', d => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
	} );

} );

test.describe( 'UX-05 — selected-item name is screen-reader-only (no visible breadcrumb)', () => {

	test( 'panel item-name label is present for screen readers but visually hidden', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const label = page.locator( '.maestro-toolbar .maestro-panel-label' );

		// Still in the DOM (carries the selected item / submenu context for SR users).
		await expect( label ).toHaveCount( 1 );
		await expect( label ).toHaveText( /Posts/ );

		// But visually hidden (screen-reader-text clips to ~1px) — it must not take
		// up visible space in the panel.
		const box = await label.boundingBox();
		expect( box ).not.toBeNull();
		expect( box!.width ).toBeLessThanOrEqual( 1 );
		expect( box!.height ).toBeLessThanOrEqual( 1 );
	} );

} );

test.describe( 'UX-04 — rename placeholder + accessible name', () => {

	test( 'no visible "Rename " text node; input has accessible name via SR label and correct placeholder', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// 1. The old visible "Rename " text-node wrapper label must be gone.
		const panelField = page.locator( '.maestro-toolbar .maestro-panel-field' );
		await expect( panelField ).toHaveCount( 0 );  // renameField wrapper <label> removed

		// 2. The rename input exists with id="maestro-rename-field".
		const renameInput = page.locator( 'input#maestro-rename-field' );
		await expect( renameInput ).toHaveCount( 1 );

		// 3. The input's placeholder attribute is "Menu label".
		//    (Visible only when the field is empty; browser handles this natively.)
		await expect( renameInput ).toHaveAttribute( 'placeholder', 'Menu label' );

		// 4. WCAG 2.5.3 (Label in Name): the accessible name must MATCH the visible
		//    placeholder text "Menu label", so speech-control users saying "Menu label"
		//    reach the control. getByLabel resolves the input via the visually-hidden
		//    <label for> — proving the accessible name equals the visible placeholder.
		const labelledInput = page.getByLabel( 'Menu label' );
		await expect( labelledInput ).toHaveAttribute( 'id', 'maestro-rename-field' );
	} );

	test( 'rename input is pre-filled with the selected item title; placeholder shows only when empty', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select a menu item (Posts).
		await page.locator( '#menu-posts > a.menu-top' ).click();

		// The panel must be visible after selection.
		await expect( page.locator( '.maestro-toolbar .maestro-panel' ) ).toBeVisible();

		// The rename input must be pre-filled with the item's title ("Posts"),
		// not empty — placeholder only shows when value is empty.
		const renameInput = page.locator( 'input#maestro-rename-field' );
		await expect( renameInput ).toBeVisible();
		const value = await renameInput.inputValue();
		expect( value ).toBeTruthy();  // non-empty: title was set by populatePanel()
		expect( value ).toMatch( /Posts/i );  // specifically the Posts menu item title
	} );

} );

test.describe( 'Phase 11 — editor entry & reorder fixes (Wave 0 guards)', () => {

	/**
	 * UX-08a: The admin-bar maestro-toggle must stay visible and render icon-only
	 * (dashicon visible, label text hidden) at mobile widths <=782px and <=600px.
	 *
	 * WordPress core hides top-level admin-bar nodes at <=782px — this test is
	 * EXPECTED TO FAIL against current code (no override yet). Wave 0 red guard.
	 * 11-02 makes it green by adding a scoped CSS override.
	 *
	 * NOTE(11-02): The icon-only assertion targets `#wp-admin-bar-maestro-toggle .ab-icon`
	 * (the dashicon span that core wraps in .ab-icon). The label-wrapper selector
	 * contract for 11-02 is: keep the full label text inside `.ab-label` (or a maestro
	 * class of 11-02's choosing) and ensure it is visually hidden at <=782px while the
	 * `.ab-icon` span remains visible. Asserting `.ab-icon` visible + node bounding width
	 * is used here as a selector-agnostic proxy for icon-only rendering.
	 */
	test( 'UX-08a: edit toggle stays visible and icon-only at <=782px and <=600px', async ( { page } ) => {
		for ( const width of [ 782, 600 ] ) {
			await page.setViewportSize( { width, height: 800 } );
			await page.goto( '/wp-admin/index.php?maestro_edit=1' );

			// The toggle node must remain visible (core hides it at <=782px — override needed).
			await expect( page.locator( '#wp-admin-bar-maestro-toggle' ) ).toBeVisible();

			// Icon-only: the .ab-icon dashicon inside the node must be visible.
			await expect( page.locator( '#wp-admin-bar-maestro-toggle .ab-icon' ) ).toBeVisible();

			// The node bounding width should be small (icon-only, no label text expanding it).
			// 60px is a generous upper bound for a single dashicon node — label text would push
			// it larger. 11-02 wires the label-wrapper to be hidden; this width proxy is
			// selector-agnostic.
			const toggleBox = await page.locator( '#wp-admin-bar-maestro-toggle' ).boundingBox();
			expect( toggleBox, `#wp-admin-bar-maestro-toggle must be in the DOM at ${ width }px` ).not.toBeNull();
			expect(
				toggleBox!.width,
				`toggle must be icon-only (narrow) at ${ width }px — label text hidden`
			).toBeLessThanOrEqual( 60 );
		}
	} );

	/**
	 * UX-08a (enter state): The admin-bar maestro-toggle must stay visible and render
	 * icon-only at mobile widths <=782px and <=600px in the NON-edit (enter) state —
	 * navigated with NO maestro_edit param.
	 *
	 * The existing UX-08a test above only exercises the EXIT state (maestro_edit=1).
	 * This test exercises the ENTER state: the user is not yet editing and needs the
	 * "Edit Menu" entry toggle to be visible on mobile.
	 *
	 * EXPECTED TO FAIL against current code: includes/class-assets.php:55 returns early
	 * before enqueuing maestro.css when is_edit_mode() is false, so the <=782px admin-bar
	 * override (maestro.css:516/521) never loads and WP core's display:none hides the node.
	 * 11-06 makes this GREEN by enqueuing the override unconditionally.
	 *
	 * Wave 0 red guard — RED before any source change.
	 */
	test( 'UX-08a: edit ENTER toggle stays visible and icon-only at <=782px and <=600px (non-edit state)', async ( { page } ) => {
		for ( const width of [ 782, 600 ] ) {
			await page.setViewportSize( { width, height: 800 } );
			// Navigate with NO maestro_edit param — this is the enter (non-edit) state.
			await page.goto( '/wp-admin/index.php' );

			// The toggle node must remain visible (core hides it at <=782px — override needed).
			await expect( page.locator( '#wp-admin-bar-maestro-toggle' ) ).toBeVisible();

			// Icon-only: the .ab-icon dashicon inside the node must be visible.
			await expect( page.locator( '#wp-admin-bar-maestro-toggle .ab-icon' ) ).toBeVisible();

			// The node bounding width should be small (icon-only, no label text expanding it).
			// 60px is a generous upper bound for a single dashicon node — label text would push
			// it larger. Width proxy is selector-agnostic.
			const toggleBox = await page.locator( '#wp-admin-bar-maestro-toggle' ).boundingBox();
			expect( toggleBox, `#wp-admin-bar-maestro-toggle must be in the DOM at ${ width }px` ).not.toBeNull();
			expect(
				toggleBox!.width,
				`toggle must be icon-only (narrow) at ${ width }px — label text hidden`
			).toBeLessThanOrEqual( 60 );
		}
	} );

	/**
	 * BUG-06: Alt+Arrow keyboard reorder must leave wp-menu-separator nodes in place.
	 *
	 * The current DOM-application step calls parentUl.appendChild() for every
	 * maestro-item, pushing them all past any wp-menu-separator children. This test
	 * probes for separators at runtime: if none exist in wp-env it skips (never passes
	 * vacuously). When separators ARE present, it asserts their child-index positions
	 * are unchanged after a keyboard reorder across a separator boundary.
	 *
	 * EXPECTED TO FAIL (or skip with fixture note) against current code. Wave 0 red guard.
	 * 11-03 makes it green by switching appendChild to single-node insertBefore.
	 */
	test( 'BUG-06: Alt+Arrow keyboard reorder leaves wp-menu-separator nodes in place', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );
		await expect( page.locator( '.maestro-toolbar' ) ).toBeVisible();

		// Probe: capture separator count BEFORE asserting any fixture is needed.
		const sepBefore = await page.$$eval(
			'#adminmenu > li.wp-menu-separator',
			( els ) => els.map( ( e, i ) => ( { className: ( e as HTMLElement ).className, index: i } ) )
		);
		const sepCount = sepBefore.length;

		// Record separator count as a test annotation so CI logs show fixture status.
		test.info().annotations.push( {
			type: 'separator-count',
			description: `wp-menu-separator count in wp-env: ${ sepCount }`,
		} );

		if ( sepCount === 0 ) {
			// wp-env has no separators registered — a fixture mu-plugin is needed
			// to exercise separator preservation. Wave 1 (11-03) adds the fixture.
			// Skip (not pass) so a vacuous green is never reported.
			test.skip( true, 'no wp-menu-separator in wp-env — fixture needed; see 11-03 notes' );
			return;
		}

		// Capture separator indices among all #adminmenu > li children BEFORE the move.
		const sepIndicesBefore = await page.$$eval(
			'#adminmenu > li',
			( els ) => els
				.map( ( e, i ) => ( { i, isSep: ( e as HTMLElement ).classList.contains( 'wp-menu-separator' ) } ) )
				.filter( ( x ) => x.isSep )
				.map( ( x ) => x.i )
		);

		// Perform a keyboard reorder: focus Posts, Enter to select, re-focus, Alt+ArrowDown.
		await page.locator( '#menu-posts > a.menu-top' ).focus();
		await page.locator( '#menu-posts > a.menu-top' ).press( 'Enter' );
		await expect( page.locator( '.maestro-toolbar .maestro-panel' ) ).toBeVisible();
		await page.locator( '#menu-posts > a.menu-top' ).focus();

		const saveResp = page.waitForResponse(
			( r ) => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await page.keyboard.press( 'Alt+ArrowDown' );
		await saveResp;

		// Capture separator indices AFTER the move.
		const sepIndicesAfter = await page.$$eval(
			'#adminmenu > li',
			( els ) => els
				.map( ( e, i ) => ( { i, isSep: ( e as HTMLElement ).classList.contains( 'wp-menu-separator' ) } ) )
				.filter( ( x ) => x.isSep )
				.map( ( x ) => x.i )
		);

		// Separators must be at the same child indices after the reorder.
		expect( sepIndicesAfter ).toEqual( sepIndicesBefore );

		// Guard: no separator must have been pushed to the very end of #adminmenu.
		const allItemCount = await page.locator( '#adminmenu > li' ).count();
		for ( const idx of sepIndicesAfter ) {
			expect( idx ).toBeLessThan( allItemCount - 1 );
		}

		// Clean up — reset to baseline.
		const resetNav = page.waitForNavigation();
		page.once( 'dialog', ( d ) => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await resetNav;
	} );

	/**
	 * BUG-07: The modified-state badge must render INSIDE .wp-menu-name (beside the
	 * label text), not after the submenu <ul> at the end of the <li>.
	 *
	 * Current code appends .maestro-modified-badge to the <li>, which for items with
	 * a submenu puts the badge after <ul class="wp-submenu"> — it renders below the row.
	 * This test asserts the corrected (target) placement: badge is a descendant of
	 * `.wp-menu-name`, not just of `<li>`.
	 *
	 * EXPECTED TO FAIL against current code. Wave 0 red guard.
	 * 11-03 makes it green by changing the append target to .wp-menu-name.
	 */
	test( 'BUG-07: modified badge renders inside .wp-menu-name for an item with a submenu', async ( { page } ) => {
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select Posts (which has a submenu — it is the prime BUG-07 repro target).
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		// Rename to 'Articles' and commit to trigger the modified indicator.
		const rename = panel.locator( '.maestro-rename-input' );
		const savePosted = page.waitForResponse(
			( r ) => POST_SAVE( r.url() ) && r.request().method() === 'POST' && r.ok()
		);
		await rename.fill( 'Articles' );
		await rename.press( 'Enter' );
		await savePosted;

		// The badge must be a DESCENDANT of .wp-menu-name (not just of the <li>).
		// This is the BUG-07 contract: badge sits beside the label, not after the submenu.
		await expect( page.locator( '#menu-posts .wp-menu-name .maestro-modified-badge' ) ).toBeVisible();
		await expect( page.locator( '#menu-posts .wp-menu-name .maestro-modified-sr' ) ).toBeAttached();

		// Clean up: reset-all and await the reload to leave a clean baseline.
		const resetNav = page.waitForNavigation();
		page.once( 'dialog', ( d ) => d.accept() );
		await page.locator( '.maestro-reset-all' ).click();
		await resetNav;
	} );

} );

test.describe( 'UX-07 — tap-target floor: every button and rename input >=44px tall at <=782px', () => {

	// At 700px (the tightest viewport the existing e2e suite exercises, below the 782px
	// WP admin mobile breakpoint) every real tap target must have a bounding-box height
	// of at least 44px. This guards the min-height:44px rules added to the <=782px media
	// query and proves they are not accidentally overridden by anything more specific.
	test( 'all toolbar buttons and the rename input have boundingBox height >= 44 at 700px', async ( { page } ) => {
		await page.setViewportSize( { width: 700, height: 800 } );
		await page.goto( '/wp-admin/index.php?maestro_edit=1' );

		// Select Posts to show the panel (and therefore the rename input).
		await page.locator( '#menu-posts > a.menu-top' ).click();
		const panel = page.locator( '.maestro-toolbar .maestro-panel' );
		await expect( panel ).toBeVisible();

		// Check every VISIBLE .maestro-toolbar .button: the panel hides the
		// controls that do not apply to the selection (no icon for a submenu row,
		// only move/remove for a separator), and a hidden button is no tap target.
		// A separator is selected too, so its own controls are measured as well.
		const toolbar = page.locator( '.maestro-toolbar' );
		const measure = async () => {
			const buttons = await toolbar.locator( '.button:visible' ).all();
			expect( buttons.length ).toBeGreaterThan( 0 );
			for ( const btn of buttons ) {
				const box = await btn.boundingBox();
				expect( box, 'boundingBox must not be null for toolbar button' ).not.toBeNull();
				expect(
					box!.height,
					`toolbar button must be >= 44px tall (got ${ box!.height }px)`
				).toBeGreaterThanOrEqual( 44 );
			}
		};
		await measure();
		await page.locator( '#adminmenu > li.maestro-separator' ).first().click();
		await expect( panel.locator( '.maestro-remove-separator' ) ).toBeVisible();
		await measure();
		await page.locator( '#menu-posts > a.menu-top' ).click();

		// Check the rename input specifically.
		const renameInput = page.locator( '.maestro-rename-input' );
		await expect( renameInput ).toBeVisible();
		const renameBox = await renameInput.boundingBox();
		expect( renameBox, 'boundingBox must not be null for rename input' ).not.toBeNull();
		expect(
			renameBox!.height,
			`rename input must be >= 44px tall (got ${ renameBox!.height }px)`
		).toBeGreaterThanOrEqual( 44 );
	} );

} );
