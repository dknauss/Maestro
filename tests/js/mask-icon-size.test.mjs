/**
 * Unit tests for maskIconSize(): the pixel box a masked SVG icon is painted
 * in. It mirrors Config::mask_icon_size() (IconValidationTest on the PHP
 * side), so the live preview and the picker draw an icon at the size a
 * reload will.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire( import.meta.url );
const { maskIconSize } = require( '../../assets/maestro-logic.js' );

const uri = ( svg ) => 'data:image/svg+xml;base64,' + Buffer.from( svg, 'utf8' ).toString( 'base64' );

test( 'a 24-unit core or registry icon is painted at 24px, as WordPress 7.2 draws its own', () => {
	assert.equal( maskIconSize( uri( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M0 0"/></svg>' ) ), 24 );
} );

test( 'a 16-unit Bootstrap icon is painted at 16px', () => {
	assert.equal( maskIconSize( uri( '<svg xmlns="http://www.w3.org/2000/svg" fill="#a7aaad" viewBox="0 0 16 16"><path d="M0 0"/></svg>' ) ), 16 );
} );

test( 'every bundled Bootstrap icon is on the 16-unit grid', async () => {
	const { readFileSync } = await import( 'node:fs' );
	const file = JSON.parse( readFileSync( new URL( '../../assets/icons-bootstrap.json', import.meta.url ), 'utf8' ) );
	for ( const icon of file.icons ) {
		assert.equal( maskIconSize( icon.src ), 16, icon.label );
	}
} );

test( 'other grids and forms keep 20px', () => {
	assert.equal( maskIconSize( uri( '<svg viewBox="0 0 20 20"></svg>' ) ), 20 );
	assert.equal( maskIconSize( uri( '<svg viewBox="0 0 512 512"></svg>' ) ), 20 );
	assert.equal( maskIconSize( uri( '<svg viewBox="0 0 24 16"></svg>' ) ), 20 );
	assert.equal( maskIconSize( uri( '<svg width="24" height="24"></svg>' ) ), 20 );
	assert.equal( maskIconSize( uri( '<svg viewBox="0 0 12 12"></svg>' ) ), 20 );
	assert.equal( maskIconSize( 'dashicons-admin-post' ), 20 );
	assert.equal( maskIconSize( 'data:image/png;base64,iVBORw0KGgo=' ), 20 );
	assert.equal( maskIconSize( '' ), 20 );
	assert.equal( maskIconSize( undefined ), 20 );
} );

test( 'a padded 24-unit viewBox with commas still reads as 24', () => {
	assert.equal( maskIconSize( uri( '<svg viewBox="-4,-4,24,24"></svg>' ) ), 24 );
} );
