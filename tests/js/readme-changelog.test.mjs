/**
 * Tests for bin/trim-readme-changelog.mjs, which keeps readme.txt's changelog
 * under WordPress.org's 5,000-word section limit.
 *
 * Uses node:test + node:assert/strict (built-in, zero new deps).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const {
	trimChangelog,
	changelogWordCount,
	KEEP_RELEASES,
	MAX_WORDS,
	FULL_CHANGELOG_LINE,
} = await import( '../../bin/trim-readme-changelog.mjs' );

const repoRoot = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );

const readme = ( versions, footer = '' ) =>
	[
		'=== Plugin ===',
		'',
		'== Description ==',
		'',
		'Words.',
		'',
		'== Changelog ==',
		'',
		versions
			.map( ( v ) => `= ${ v } =\n* Change in ${ v }.\n* Another change.` )
			.join( '\n\n' ),
		'',
		footer,
		'== Upgrade Notice ==',
		'',
		'= 1.0.0 =',
		'Notice.',
		'',
	].join( '\n' );

const headings = ( text ) =>
	[ ...text.matchAll( /^= (.+) =$/gm ) ].map( ( m ) => m[ 1 ] );

test( 'keeps the newest releases and links the full changelog', () => {
	const out = trimChangelog( readme( [ '1.4.0', '1.3.0', '1.2.0', '1.1.0', '1.0.0' ] ), 3 );
	assert.deepEqual( headings( out ), [ '1.4.0', '1.3.0', '1.2.0', '1.0.0' ] ); // last is the Upgrade Notice.
	assert.equal( out.split( FULL_CHANGELOG_LINE ).length - 1, 1 );
	assert.match( out, /\* Another change\.\n\nOlder releases .*\n\n== Upgrade Notice ==\n/ );
	assert.match( out, /== Description ==\n\nWords\.\n\n== Changelog ==\n\n= 1\.4\.0 =\n/ );
} );

test( 'is idempotent', () => {
	const once = trimChangelog( readme( [ '1.2.0', '1.1.0', '1.0.0' ] ), 2 );
	assert.equal( trimChangelog( once, 2 ), once );
} );

test( 'a new release pushes the oldest kept one out and keeps one link', () => {
	const trimmed = trimChangelog( readme( [ '1.1.0', '1.0.0' ] ), 2 );
	// What bin/changeset version produces: the new release right after the heading.
	const released = trimmed.replace( '== Changelog ==\n\n', '== Changelog ==\n\n= 1.2.0 =\n* New.\n\n' );
	const out = trimChangelog( released, 2 );
	assert.deepEqual( headings( out ).slice( 0, 2 ), [ '1.2.0', '1.1.0' ] );
	assert.ok( ! out.includes( '= 1.0.0 =\n* Change' ) );
	assert.equal( out.split( FULL_CHANGELOG_LINE ).length - 1, 1 );
} );

test( 'counts only the changelog section', () => {
	assert.equal( changelogWordCount( readme( [ '1.0.0' ] ) ), 10 );
} );

test( 'fails clearly without a changelog section', () => {
	assert.throws( () => trimChangelog( '=== Plugin ===\n' ), /no == Changelog ==/ );
} );

test( 'readme.txt is trimmed and under the word ceiling', () => {
	const real = readFileSync( resolve( repoRoot, 'readme.txt' ), 'utf8' );
	assert.equal( trimChangelog( real, KEEP_RELEASES ), real, 'run node bin/trim-readme-changelog.mjs' );
	assert.ok( changelogWordCount( real ) <= MAX_WORDS );
} );

test( 'CHANGELOG.md keeps every release that readme.txt lists', () => {
	const real = readFileSync( resolve( repoRoot, 'readme.txt' ), 'utf8' );
	const full = readFileSync( resolve( repoRoot, 'CHANGELOG.md' ), 'utf8' );
	const changelog = real.split( '== Changelog ==' )[ 1 ].split( '== Upgrade Notice ==' )[ 0 ];
	for ( const version of headings( changelog ) ) {
		assert.match( full, new RegExp( `^## ${ version.replaceAll( '.', '\\.' ) } \\(`, 'm' ) );
	}
} );
