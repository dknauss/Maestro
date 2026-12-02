#!/usr/bin/env node
/**
 * npm audit wrapper with a narrow, documented dev-tooling allowlist.
 *
 * Open exceptions: none.
 *
 * Closed exceptions, kept for the record:
 *
 * - GHSA-v5rq-49vh-5v5c (@simple-git/argv-parser < 2.0.1), GHSA-x6jw-m9v5-85vh,
 *   GHSA-g4wm-2vf7-vfgr and GHSA-858h-whjf-mvg5 (simple-git 3.x), via
 *   @wordpress/env: allowlisted 2026-10-07, closed 2026-10-21. All four are
 *   bypasses of simple-git's guard against unsafe git options, fixed in
 *   simple-git 4.x. The allowlist existed because @wordpress/env 11.17.0
 *   required ^3.32.3 and failed to start against 4.x ("SimpleGit is not a
 *   function"). @wordpress/env 12.0.0 requires ^4.0.2, so bumping the
 *   devDependency to ^12.0.0 closed all four with no override: the tree now
 *   resolves simple-git 4.0.2 and @simple-git/argv-parser 2.0.1. wp-env 12
 *   needs Node >= 22.13.0, which CI has since the Node 24 bump (#222).
 *
 * - GHSA-h67p-54hq-rp68 (js-yaml 3.x via @wordpress/env): closed by pinning
 *   js-yaml >= 3.15.2 in the lockfile.
 * - GHSA-vwc7-r8mq-g2x9 (adm-zip extraction follows destination symlinks,
 *   via @wordpress/env): closed 2026-09-21 by overriding adm-zip to 0.6.1,
 *   the first release outside its affected range. The same bump fixes
 *   GHSA-7q85-xj36-vmfc (adm-zip DoS via declared uncompressed size, < 0.6.1).
 * - GHSA-3g3m-2fjr-6pw4 (glob 9.0.0-14.0.1) and GHSA-g3hv-75wg-m249
 *   (minimatch < 11.0.1), via @wordpress/env > rimraf 5 > glob 10: closed
 *   2026-11-02 by overriding glob to ^14.0.3, which brings minimatch 11.
 *   rimraf 5 only imports glob() and globSync(), which glob 14 keeps. Drop
 *   the override once @wordpress/env moves past rimraf 5. Raised to ^14.0.7
 *   on 2026-12-02 for GHSA-qxr8-q827-836c (glob 13.0.5-14.0.5) and the
 *   minimatch 11.0.10 fixes (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4,
 *   GHSA-hqmv-qgp3-jx75).
 * - GHSA-37g9-w4hg-h9qr (ws 8.0.0-8.22.2), via @wordpress/env >
 *   @wp-playground/cli > @php-wasm/node and @php-wasm/xdebug-bridge, which
 *   pin ws 8.21.0 exactly: closed 2026-12-02 by overriding ws to ^8.23.1,
 *   a same-major patch line. Drop the override once @php-wasm moves past
 *   8.22.2. The same day, a lockfile refresh closed GHSA-ghv9-86vm-4v8m
 *   (cross-spawn) and GHSA-7cfw-w2rf-f3jc (fast-xml-parser) with no override.
 * - GHSA-cw2g-2vwq-88w6, GHSA-96wc-2m84-2cj7 and GHSA-9qw7-j9xw-fv9c
 *   (isomorphic-git <= 1.38.5), via @wordpress/env > @wp-playground/cli >
 *   @wp-playground/storage, which pins 1.37.6: closed 2026-11-09 by overriding
 *   isomorphic-git to ^1.38.6. Behaviour is unchanged: storage's build bundles
 *   its own copy of isomorphic-git's internals and never loads the installed
 *   package. Drop the override once storage moves past 1.38.5.
 * - GHSA-hp3w-g68c-fv3c (sprintf-js, every release affected, via
 *   @wordpress/env > js-yaml 3.x > argparse 1.x): closed 2026-10-07 by
 *   overriding js-yaml's argparse to 2.x, which has no sprintf-js dependency.
 *   Only js-yaml's own CLI (bin/js-yaml.js) uses argparse, and that CLI does
 *   not work with argparse 2.x; nothing here runs it. Drop the override once
 *   @wordpress/env moves to js-yaml 4+.
 *
 * Keep any future entry small, dev-scope only (never a runtime-shipped
 * dependency), and remove it as soon as upstream publishes a non-vulnerable
 * dependency path.
 */
import { spawnSync } from 'node:child_process';

const allowed = new Set();
const result = spawnSync( 'npm', [ 'audit', '--json' ], { encoding: 'utf8' } );
const stdout = result.stdout || '{}';
let report;
try {
	report = JSON.parse( stdout );
} catch ( error ) {
	process.stdout.write( stdout );
	process.stderr.write( result.stderr || '' );
	process.exit( result.status || 1 );
}

const findings = [];
for ( const vulnerability of Object.values( report.vulnerabilities || {} ) ) {
	for ( const via of vulnerability.via || [] ) {
		if ( typeof via === 'string' ) {
			continue;
		}
		const url = via.url || '';
		const id = url.split( '/' ).pop();
		if ( ! allowed.has( id ) ) {
			findings.push( { name: vulnerability.name, title: via.title, severity: via.severity, url } );
		}
	}
}

if ( findings.length ) {
	console.error( JSON.stringify( findings, null, 2 ) );
	process.exit( 1 );
}

if ( ( report.metadata?.vulnerabilities?.total || 0 ) > 0 ) {
	console.log( 'npm audit: only allowlisted dev-tooling advisories found.' );
} else {
	console.log( 'npm audit: no vulnerabilities found.' );
}
