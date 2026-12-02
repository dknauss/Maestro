#!/usr/bin/env node
/**
 * Keep readme.txt's == Changelog == short enough for WordPress.org.
 *
 * WordPress.org truncates a readme section past 5,000 words and warns the
 * plugin's committers. The full history lives in CHANGELOG.md, so readme.txt
 * keeps only the most recent releases and ends with a link to the rest.
 *
 * `bin/changeset version` runs this after it adds a release to the readme.
 *
 * CLI: node bin/trim-readme-changelog.mjs [--keep N] [--check]
 *      --keep N  releases to keep (default KEEP_RELEASES)
 *      --check   change nothing; exit non-zero if the section is not trimmed
 *                or is over MAX_WORDS
 *
 * Exports: trimChangelog(), changelogWordCount(), KEEP_RELEASES, MAX_WORDS,
 *          FULL_CHANGELOG_LINE
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Releases kept in readme.txt. */
export const KEEP_RELEASES = 5;

/** Our own ceiling, well under WordPress.org's 5,000-word limit. */
export const MAX_WORDS = 2500;

export const FULL_CHANGELOG_LINE =
	'Older releases are in the [full changelog on GitHub](https://github.com/newlocalmedia/Maestro/blob/main/CHANGELOG.md).';

const SECTION = /^==\s*Changelog\s*==[ \t]*\r?\n/m;
const NEXT_SECTION = /^==\s*[^=\r\n]+?\s*==[ \t]*$/m;
const RELEASE = /^=\s*[^=\r\n]+?\s*=[ \t]*$/m;

/**
 * Split a readme into the text before the changelog body, the body, and the
 * text from the next section on.
 *
 * @param {string} readme
 * @return {{ before: string, body: string, after: string }}
 */
function splitChangelog( readme ) {
	const start = SECTION.exec( readme );
	if ( ! start ) {
		throw new Error( 'readme.txt has no == Changelog == section.' );
	}
	const bodyStart = start.index + start[ 0 ].length;
	const rest = readme.slice( bodyStart );
	const next = NEXT_SECTION.exec( rest );
	const bodyEnd = next ? bodyStart + next.index : readme.length;
	return {
		before: readme.slice( 0, bodyStart ),
		body: readme.slice( bodyStart, bodyEnd ),
		after: readme.slice( bodyEnd ),
	};
}

/**
 * Count the words in the changelog section, as WordPress.org would.
 *
 * @param {string} readme
 * @return {number}
 */
export function changelogWordCount( readme ) {
	const words = splitChangelog( readme ).body.trim().split( /\s+/ );
	return words[ 0 ] === '' ? 0 : words.length;
}

/**
 * Keep the first `keep` releases of the changelog and end it with a link to
 * the full changelog. Other sections are untouched. Idempotent.
 *
 * @param {string} readme
 * @param {number} keep
 * @return {string}
 */
export function trimChangelog( readme, keep = KEEP_RELEASES ) {
	const { before, body, after } = splitChangelog( readme );

	// Each release runs from its "= x.y.z =" line to the next one.
	const releases = [];
	let rest = body;
	let match;
	while ( ( match = RELEASE.exec( rest ) ) ) {
		const from = match.index;
		const tail = rest.slice( from + match[ 0 ].length );
		const next = RELEASE.exec( tail );
		const to = next ? from + match[ 0 ].length + next.index : rest.length;
		releases.push( rest.slice( from, to ) );
		rest = rest.slice( to );
	}

	const kept = releases
		.slice( 0, keep )
		.map( ( release ) =>
			release
				.split( '\n' )
				.filter( ( line ) => line.trim() !== FULL_CHANGELOG_LINE )
				.join( '\n' )
				.trimEnd()
		);

	const lead = body.match( /^\s*/ )[ 0 ];
	const newBody = `${ lead }${ kept.join( '\n\n' ) }\n\n${ FULL_CHANGELOG_LINE }\n\n`;
	return before + newBody + after;
}

const isCli =
	process.argv[ 1 ] &&
	resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url );

if ( isCli ) {
	const args = process.argv.slice( 2 );
	const keepAt = args.indexOf( '--keep' );
	const keep = keepAt === -1 ? KEEP_RELEASES : Number( args[ keepAt + 1 ] );
	if ( ! Number.isInteger( keep ) || keep < 1 ) {
		console.error( '--keep needs a whole number of releases, 1 or more.' );
		process.exit( 2 );
	}

	const file = resolve(
		dirname( fileURLToPath( import.meta.url ) ),
		'../readme.txt'
	);
	const readme = readFileSync( file, 'utf8' );
	const trimmed = trimChangelog( readme, keep );
	const words = changelogWordCount( trimmed );

	if ( args.includes( '--check' ) ) {
		const problems = [];
		if ( trimmed !== readme ) {
			problems.push(
				'readme.txt changelog is not trimmed; run node bin/trim-readme-changelog.mjs.'
			);
		}
		if ( words > MAX_WORDS ) {
			problems.push(
				`readme.txt changelog is ${ words } words; keep it under ${ MAX_WORDS } (WordPress.org truncates at 5,000).`
			);
		}
		if ( problems.length ) {
			console.error( problems.join( '\n' ) );
			process.exit( 1 );
		}
		console.log( `readme.txt changelog OK: ${ words } words.` );
	} else {
		if ( trimmed !== readme ) {
			writeFileSync( file, trimmed );
		}
		console.log( `readme.txt changelog: ${ words } words.` );
	}
}
