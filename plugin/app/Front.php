<?php

declare(strict_types=1);

namespace NMaps;

/** The shortcode `[nmaps id="12"]`. */
final class Front
{
    public static function register(): void
    {
        add_shortcode('nmaps', [self::class, 'render']);
    }

    /** @param array<string, string>|string $attributes */
    public static function render(array|string $attributes): string
    {
        $id = absint(shortcode_atts(['id' => 0], (array) $attributes, 'nmaps')['id']);
        $post = $id ? get_post($id) : null;
        if ($post?->post_type !== Store::MAP || $post->post_status !== 'publish') {
            return current_user_can(Plugin::capability()) ? '<p>' . esc_html(sprintf(
                /* translators: %d: number of the map in the shortcode */
                __('NMaps: there is no map with the number %d. Only editors see this message.', 'nmaps'),
                $id,
            )) . '</p>' : '';
        }
        $script = dirname(__DIR__) . '/dist/map.js';
        // A classic script: previews of page builders run in frames without an origin, which refuse modules.
        wp_enqueue_script('nmaps', plugins_url('resources/front.js', NMAPS_FILE), [], NMAPS_VERSION, ['in_footer' => true, 'strategy' => 'defer']);

        $map = Store::map($post);
        $config = $map['config'];
        $places = Store::places(hiddenToo: false, collections: $config['data']['all'] ? null : $config['data']['collections']);
        $used = array_flip(array_column($places, 'collection'));
        $data = [
            'title' => $map['title'],
            'config' => $config,
            'places' => $places,
            'collections' => array_values(array_filter(Store::collections(), static fn (array $collection): bool => isset($used[$collection['id']]))),
            'lang' => substr(determine_locale(), 0, 2),
            'services' => Plugin::services(),
        ];
        $list = '';
        foreach ($places as $place) {
            $list .= '<li><strong>' . esc_html($place['title']) . '</strong> ' . esc_html($place['address']) . '</li>';
        }

        return sprintf(
            '<div class="nmaps" style="min-height:%dpx;display:grid;place-items:center" data-src="%s" data-error="%s" data-nmaps="%s">%s<noscript><ul>%s</ul></noscript></div>',
            $config['layout']['height'],
            esc_url(plugins_url('dist/map.js', NMAPS_FILE) . '?ver=' . (is_file($script) ? filemtime($script) : NMAPS_VERSION)),
            esc_attr__('The map could not be loaded.', 'nmaps'),
            // Without &, < and quotes, so no filter between here and the browser changes the data.
            esc_attr((string) wp_json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)),
            $config['features']['consent'] ? '<div style="max-width:32em;padding:1.5em;text-align:center"><p>' . esc_html__('The map is loaded from an external service, which receives your IP address.', 'nmaps') . '</p><button type="button" class="wp-element-button button">' . esc_html__('Load map', 'nmaps') . '</button></div>' : '',
            $list,
        );
    }
}
