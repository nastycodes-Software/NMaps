<?php

declare(strict_types=1);

namespace NMaps;

final class Plugin
{
    public static function boot(): void
    {
        add_action('init', [self::class, 'translate'], 0);
        add_action('change_locale', [self::class, 'translate']);
        add_action('init', [Store::class, 'register']);
        add_action('rest_api_init', [Api::class, 'register']);
        Front::register();
        Admin::register();
        Updater::register();
    }

    /** One German file for de_DE, de_AT, de_CH and their formal variants. */
    public static function translate(): void
    {
        unload_textdomain('nmaps', true);
        if (str_starts_with(determine_locale(), 'de')) {
            load_textdomain('nmaps', dirname(__DIR__) . '/languages/nmaps-de_DE.mo');
        }
    }

    /** What somebody needs to edit maps and places. */
    public static function capability(): string
    {
        return (string) apply_filters('nmaps_capability', 'edit_pages');
    }

    /**
     * The servers a map talks to. `{profile}` is car, bike or foot; `{from}` and `{to}` are "longitude,latitude".
     *
     * @return array{tiles: string, glyphs: string, geocoder: string, router: string}
     */
    public static function services(): array
    {
        return (array) apply_filters('nmaps_services', [
            'tiles' => 'https://tiles.openfreemap.org/planet',
            'glyphs' => 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
            'geocoder' => 'https://photon.komoot.io/api/',
            'router' => 'https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/{from};{to}?overview=full&geometries=geojson',
        ]);
    }
}
