<?php

declare(strict_types=1);

namespace NMaps;

/** What the interface reads and writes, under `nmaps/v1`. Visitors get their data from the shortcode. */
final class Api
{
    public static function register(): void
    {
        $permission = static fn (): bool => current_user_can(Plugin::capability());
        $route = static fn (string $path, string $method, \Closure $callback): bool => register_rest_route('nmaps/v1', $path, [
            'methods' => $method,
            'callback' => $callback,
            'permission_callback' => $permission,
            'show_in_index' => false,
        ]);
        $route('/data', 'GET', static fn (): array => [
            'maps' => Store::maps(),
            'collections' => Store::collections(),
            'places' => Store::places(hiddenToo: true),
        ]);
        $route('/ai/address', 'POST', static fn (\WP_REST_Request $request): array|\WP_Error => Assistant::address((string) $request['text']));
        $route('/ai/places', 'POST', static fn (\WP_REST_Request $request): array|\WP_Error => Assistant::places(
            (string) $request['text'],
            array_slice(array_map(sanitize_text_field(...), array_values(array_filter((array) $request['fields'], is_string(...)))), 0, 20),
        ));
        foreach ([
            'maps' => [Store::MAP, Store::saveMap(...)],
            'places' => [Store::PLACE, Store::savePlace(...)],
            'collections' => [Store::COLLECTION, Store::saveCollection(...)],
        ] as $path => [$type, $save]) {
            $route("/{$path}", 'POST', static fn (\WP_REST_Request $request): array|\WP_Error => $save(null, (array) $request->get_json_params()));
            $route("/{$path}/(?P<id>\d+)", 'PUT', static fn (\WP_REST_Request $request): array|\WP_Error => $save((int) $request['id'], (array) $request->get_json_params()));
            $route("/{$path}/(?P<id>\d+)", 'DELETE', static fn (\WP_REST_Request $request): bool|\WP_Error => Store::delete($type, (int) $request['id']));
        }
    }
}
