<?php

declare(strict_types=1);

namespace NMaps;

/** NMaps in the WordPress administration. The interface is a document of its own in a frame, as in NCanvas. */
final class Admin
{
    public static function register(): void
    {
        add_action('admin_menu', [self::class, 'menu']);
        add_action('admin_enqueue_scripts', [self::class, 'enqueue']);
        add_action('admin_post_nmaps_app', [self::class, 'app']);
        add_filter('plugin_action_links_' . plugin_basename(NMAPS_FILE), static fn (array $links): array => ['<a href="' . esc_url(admin_url('admin.php?page=nmaps')) . '">' . esc_html__('Open', 'nmaps') . '</a>', ...$links]);
    }

    public static function menu(): void
    {
        $icon = 'data:image/svg+xml;base64,' . base64_encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="black"><path d="M32 42.75L51 23.75L60 32.75L32 60.75L4 32.75L13 23.75ZM32 37.8L22.1 27.9A14 14 0 1 1 41.9 27.9Z"/></svg>');
        $screen = static function (): void {
            echo self::entry() === null
                ? '<div class="wrap"><p>' . esc_html__('The interface of NMaps has not been built. Run bin/build.sh.', 'nmaps') . '</p></div>'
                : '<iframe id="nmaps-frame" title="NMaps" class="hide-if-no-js" allow="geolocation; fullscreen; clipboard-write" data-src="' . esc_url(admin_url('admin-post.php?action=nmaps_app')) . '"></iframe><noscript><div class="wrap"><p>' . esc_html__('NMaps needs JavaScript.', 'nmaps') . '</p></div></noscript>';
        };
        $capability = Plugin::capability();
        add_menu_page('NMaps', 'NMaps', $capability, 'nmaps', $screen, $icon, 22);
        add_submenu_page('nmaps', __('Maps', 'nmaps'), __('Maps', 'nmaps'), $capability, 'nmaps', $screen);
        add_submenu_page('nmaps', __('Places', 'nmaps'), __('Places', 'nmaps'), $capability, 'admin.php?page=nmaps#/places');
    }

    public static function enqueue(string $hook): void
    {
        if ($hook !== 'toplevel_page_nmaps' || self::entry() === null) {
            return;
        }
        wp_enqueue_media();
        wp_enqueue_style('nmaps-admin', plugins_url('resources/admin.css', NMAPS_FILE), [], NMAPS_VERSION);
        wp_enqueue_script('nmaps-admin', plugins_url('resources/admin.js', NMAPS_FILE), ['media-views'], NMAPS_VERSION, true);
        // Notices of other plugins would push the editor down.
        remove_all_actions('admin_notices');
        remove_all_actions('all_admin_notices');
    }

    /** @return ?array{file: string, css?: list<string>} what Vite built, or null before the first build */
    private static function entry(): ?array
    {
        $manifest = json_decode((string) @file_get_contents(dirname(__DIR__) . '/dist/.vite/manifest.json'), true);

        return $manifest['src/main.tsx'] ?? null;
    }

    public static function app(): void
    {
        $entry = self::entry();
        if ($entry === null || !current_user_can(Plugin::capability())) {
            wp_die(esc_html__('You are not allowed to open NMaps.', 'nmaps'), '', ['response' => 403]);
        }
        nocache_headers();
        header('Content-Type: text/html; charset=utf-8');
        header('X-Frame-Options: SAMEORIGIN');
        $base = plugins_url('dist/', NMAPS_FILE);
        $language = str_starts_with(get_user_locale(), 'de') ? 'de' : 'en';
        echo '<!doctype html><html lang="' . esc_attr($language) . '" data-nmaps-theme="light"><head>';
        // Before the first paint, so a dark screen never flashes.
        wp_print_inline_script_tag('document.documentElement.dataset.nmapsTheme=parent.document.documentElement.dataset.nmapsTheme||"light"');
        echo '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NMaps</title>';
        foreach ($entry['css'] ?? [] as $css) {
            wp_enqueue_style($css, $base . $css, [], NMAPS_VERSION);
        }
        wp_print_styles($entry['css'] ?? []);
        echo '</head><body><div id="nmaps"></div>';
        wp_print_inline_script_tag('window.nmaps=' . wp_json_encode(self::config($language), JSON_HEX_TAG | JSON_HEX_AMP) . ';');
        // The React of WordPress, which dist/ is built against (web/vite.config.ts).
        wp_print_scripts(['react', 'react-dom', 'react-jsx-runtime']);
        // The canvas of the editor is the script visitors get.
        wp_print_script_tag(['src' => $base . 'map.js?ver=' . filemtime(dirname(__DIR__) . '/dist/map.js')]);
        wp_print_script_tag(['type' => 'module', 'src' => $base . $entry['file']]);
        echo '</body></html>';
        exit;
    }

    /** @return array<string, mixed> */
    private static function config(string $language): array
    {
        return [
            'rest' => esc_url_raw(rest_url('nmaps/v1')),
            'nonce' => wp_create_nonce('wp_rest'),
            'lang' => $language,
            'services' => Plugin::services(),
            'ai' => Ai::available(),
            'version' => NMAPS_VERSION,
            ...(current_user_can('manage_options') ? ['system' => ['wordpress' => get_bloginfo('version'), 'php' => PHP_VERSION]] : []),
            'update' => Updater::config(),
        ];
    }
}
