<?php

/**
 * Plugin Name:       NMaps
 * Plugin URI:        https://github.com/nastycodes-Software/NMaps
 * Description:       Maps in your own style, with your own places: dealers, locations or anything else. A visual editor, search, filters and route planning, embedded with a shortcode.
 * Version:           0.1.1
 * Requires at least: 6.6
 * Requires PHP:      8.2
 * Author:            nasty.codes Software
 * Author URI:        https://nasty.codes
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       nmaps
 * Domain Path:       /languages
 * Update URI:        https://github.com/nastycodes-Software/NMaps
 *
 * @package NMaps
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

const NMAPS_VERSION = '0.1.1';
const NMAPS_FILE = __FILE__;

spl_autoload_register(static function (string $class): void {
    if (str_starts_with($class, 'NMaps\\') && is_file($file = __DIR__ . '/app/' . substr($class, 6) . '.php')) {
        require $file;
    }
});

add_action('plugins_loaded', [NMaps\Plugin::class, 'boot']);
