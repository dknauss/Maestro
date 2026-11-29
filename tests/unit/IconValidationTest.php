<?php
/**
 * Pure unit tests for the icon validator.
 *
 * `is_valid_icon()` is the dashicon-only predicate (unchanged). `icon_form()`
 * classifies a candidate into one of the four WordPress-native menu-icon forms
 * — dashicon, none, data (base64 image data-URI), url — or '' for anything that
 * doesn't safely match. The classifier is the security allowlist and is pure
 * (preg only); the WP-function-dependent sanitisation is covered by integration.
 *
 * @package Maestro
 */

namespace Maestro\Tests\Unit;

use Maestro\Config;
use Yoast\PHPUnitPolyfills\TestCases\TestCase;

class IconValidationTest extends TestCase {

	/**
	 * @dataProvider valid_icons
	 */
	public function test_accepts_valid_dashicons( $icon ) {
		$this->assertTrue( Config::is_valid_icon( $icon ) );
	}

	/**
	 * @dataProvider invalid_icons
	 */
	public function test_rejects_invalid_icons( $icon ) {
		$this->assertFalse( Config::is_valid_icon( $icon ) );
	}

	public function valid_icons() {
		return array(
			array( 'dashicons-admin-home' ),
			array( 'dashicons-chart-pie' ),
			array( 'dashicons-a' ),
			array( 'dashicons-store' ),
		);
	}

	public function invalid_icons() {
		return array(
			'missing prefix'   => array( 'admin-home' ),
			'empty suffix'     => array( 'dashicons-' ),
			'uppercase'        => array( 'dashicons-Admin' ),
			'space'            => array( 'dashicons-admin home' ),
			'markup'           => array( '<script>alert(1)</script>' ),
			'url'              => array( 'https://evil.example/x.png' ),
			'empty'            => array( '' ),
			'underscore'       => array( 'dashicons_admin_home' ),
		);
	}

	/* ---- icon_form() : the four native forms + rejection -------------------- */

	/**
	 * @dataProvider icon_forms
	 */
	public function test_icon_form_classifies( $icon, $expected ) {
		$this->assertSame( $expected, Config::icon_form( $icon ) );
	}

	public function icon_forms() {
		return array(
			// Accepted forms.
			'dashicon'           => array( 'dashicons-store', 'dashicon' ),
			'dashicon single'    => array( 'dashicons-a', 'dashicon' ),
			'none literal'       => array( 'none', 'none' ),
			'https url'          => array( 'https://cdn.example.com/i.png', 'url' ),
			'http url'           => array( 'http://example.com/i.svg', 'url' ),
			'protocol-relative'  => array( '//cdn.example.com/i.png', 'url' ),
			'root-relative'      => array( '/wp-content/uploads/i.png', 'url' ),
			'data svg base64'    => array( 'data:image/svg+xml;base64,PHN2Zy8+', 'data' ),
			'data png base64'    => array( 'data:image/png;base64,iVBORw0KGgo=', 'data' ),
			'data webp base64'   => array( 'data:image/webp;base64,UklGRg==', 'data' ),

			// Rejected — return ''.
			'empty'              => array( '', '' ),
			'bare word'          => array( 'admin-home', '' ),
			'uppercase dashicon' => array( 'dashicons-Admin', '' ),
			'javascript uri'     => array( 'javascript:alert(1)', '' ),
			'vbscript uri'       => array( 'vbscript:msgbox(1)', '' ),
			'data html'          => array( 'data:text/html;base64,PHNjcmlwdD4=', '' ),
			'data svg not b64'   => array( 'data:image/svg+xml,<svg onload=alert(1)>', '' ),
			'url with space'     => array( '/x y.png', '' ),
			'url with quote'     => array( '/x".png', '' ),
			'url with angle'     => array( '/x<b>.png', '' ),
			'markup'             => array( '<script>alert(1)</script>', '' ),
		);
	}
	/* ---- mask_icon_size() : one viewBox unit per pixel, 16-24 ------------- */

	/**
	 * @dataProvider mask_sizes
	 */
	public function test_mask_icon_size_follows_the_viewbox( $svg, $expected ) {
		$this->assertSame( $expected, Config::mask_icon_size( 'data:image/svg+xml;base64,' . base64_encode( $svg ) ) );
	}

	public function mask_sizes() {
		return array(
			'core 24-unit grid'      => array( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M0 0"/></svg>', 24 ),
			'bootstrap 16-unit grid' => array( '<svg xmlns="http://www.w3.org/2000/svg" fill="#a7aaad" viewBox="0 0 16 16"><path d="M0 0"/></svg>', 16 ),
			'dashicons 20-unit grid' => array( '<svg viewBox="0 0 20 20"></svg>', 20 ),
			'padded grid, commas'    => array( '<svg viewBox="-4,-4,24,24"></svg>', 24 ),
			'font awesome 512 grid'  => array( '<svg viewBox="0 0 512 512"></svg>', 20 ),
			'non-square grid'        => array( '<svg viewBox="0 0 24 16"></svg>', 20 ),
			'no viewBox'             => array( '<svg width="24" height="24"></svg>', 20 ),
			'too small'              => array( '<svg viewBox="0 0 12 12"></svg>', 20 ),
		);
	}

	public function test_mask_icon_size_defaults_for_other_forms() {
		$this->assertSame( 20, Config::mask_icon_size( 'dashicons-admin-post' ) );
		$this->assertSame( 20, Config::mask_icon_size( 'data:image/png;base64,iVBORw0KGgo=' ) );
		$this->assertSame( 20, Config::mask_icon_size( 'data:image/svg+xml;base64,!!!' ) );
		$this->assertSame( 20, Config::mask_icon_size( '' ) );
	}
	/* ---- upgrade_bootstrap_icon() : pre-1.11.2 outline icons gain a stroke -- */

	public function test_every_legacy_outline_icon_upgrades_to_the_bundled_one() {
		$file  = json_decode( (string) file_get_contents( dirname( __DIR__, 2 ) . '/assets/icons-bootstrap.json' ), true );
		$srcs  = array_column( $file['icons'], 'src' );
		$count = 0;
		foreach ( $srcs as $src ) {
			$svg = base64_decode( substr( $src, strlen( 'data:image/svg+xml;base64,' ) ) );
			if ( false === strpos( $svg, Config::BOOTSTRAP_OUTLINE_STROKE ) ) {
				// A solid icon: never touched.
				$this->assertSame( $src, Config::upgrade_bootstrap_icon( $src ) );
				continue;
			}
			// Its pre-1.11.2 form, without the stroke, upgrades to exactly the bundled value.
			$legacy = 'data:image/svg+xml;base64,' . base64_encode( str_replace( Config::BOOTSTRAP_OUTLINE_STROKE . ' ', '', $svg ) );
			$this->assertSame( $src, Config::upgrade_bootstrap_icon( $legacy ) );
			// And the current value is stable.
			$this->assertSame( $src, Config::upgrade_bootstrap_icon( $src ) );
			++$count;
		}
		$this->assertSame( 194, $count );
	}

	public function test_upgrade_leaves_other_icons_alone() {
		$this->assertSame( 'dashicons-admin-post', Config::upgrade_bootstrap_icon( 'dashicons-admin-post' ) );
		$this->assertSame( '', Config::upgrade_bootstrap_icon( '' ) );
		$other = 'data:image/svg+xml;base64,' . base64_encode( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></svg>' );
		$this->assertSame( $other, Config::upgrade_bootstrap_icon( $other ) );
	}
}
