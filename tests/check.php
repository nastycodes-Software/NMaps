<?php

/**
 * Self-check inside a WordPress test site with NMaps active. It removes what it creates.
 *
 *   wp eval-file tests/check.php
 */

$failed = 0;
$check = static function (string $what, mixed $expected, mixed $actual) use (&$failed): void {
    if ($expected !== $actual) {
        $failed++;
        echo "FAILED  {$what}\n  expected ", var_export($expected, true), "\n  got      ", var_export($actual, true), "\n";
    }
};
$api = static function (string $method, string $path, ?array $body = null): WP_REST_Response {
    $request = new WP_REST_Request($method, '/nmaps/v1' . $path);
    $request->set_header('Content-Type', 'application/json');
    $request->set_body((string) wp_json_encode($body ?? new stdClass()));

    return rest_do_request($request);
};
/** What the browser reads from the shortcode. */
$embedded = static function (int $id): ?array {
    $html = new WP_HTML_Tag_Processor(do_shortcode("[nmaps id=\"{$id}\"]"));

    return $html->next_tag(['class_name' => 'nmaps']) ? json_decode((string) $html->get_attribute('data-nmaps'), true) : null;
};
$config = static fn (): array => (new ReflectionMethod(NMaps\Admin::class, 'config'))->invoke(null, 'en');
$collections = $maps = [];

// Nobody without the right reads or writes, places that are hidden from visitors least of all.
wp_set_current_user(0);
foreach (['GET /data', 'POST /maps', 'POST /ai/address', 'POST /ai/places', 'PUT /places/1', 'DELETE /collections/1'] as $route) {
    $check("visitor: {$route}", 401, $api(...explode(' ', $route))->get_status());
}
$check('others do not see the versions of the server', [NMAPS_VERSION, false], [$config()['version'], isset($config()['system'])]);
wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1])[0]->ID);
$check('administrators see the versions of the server', PHP_VERSION, $config()['system']['php'] ?? null);

// The AI is not asked here. What it may answer is checked instead.
$schema = ['type' => 'object', 'properties' => ['queries' => ['type' => 'array', 'items' => ['type' => 'string']]], 'required' => ['queries'], 'additionalProperties' => false];
$check('answer in a code block', ['queries' => ['Kiel']], NMaps\Ai::read("Sure:\n```json\n{\"queries\": [\"Kiel\"]}\n```", $schema));
foreach (['no JSON', '{"queries": [["Kiel"]]}', '{"other": []}', '{"queries": ['] as $text) {
    $check("unusable answer: {$text}", true, is_wp_error(NMaps\Ai::read($text, $schema)));
}
$row = static fn (string $phone, string $address = 'Holm 1, Kiel'): array => ['name' => 'A <b>x</b>', 'address' => $address, 'description' => '', 'field_0' => $phone];
$check('made-up numbers and places without address are dropped', [['A x', 'Holm 1, Kiel', '', '0431 / 12-3'], ['A x', 'Holm 1, Kiel', '', '']], NMaps\Assistant::rows([$row('0431 / 12-3'), $row('0431 999'), $row('', '')], ['field_0'], 'A x, Tel. 0431 123'));
$check('empty text', 422, $api('POST', '/ai/places', ['text' => ' '])->get_status());

// New versions from GitHub, whose answers are made up here.
$latest = static function (string $releases, string $header = " * Requires at least: 6.9\n * Requires PHP:      8.4\n", string $file = ''): mixed {
    $answer = static fn ($response, $arguments, string $url): array => ['response' => ['code' => 200], 'body' => str_starts_with($url, 'https://github.com/') ? $releases : $header];
    add_filter('pre_http_request', $answer, 10, 3);
    $update = apply_filters('update_plugins_github.com', false, [], $file ?: plugin_basename(NMAPS_FILE), []);
    remove_filter('pre_http_request', $answer);

    return $update;
};
$release = '<link href="https://github.com/nastycodes-Software/NMaps/releases/tag/v9.1.0"/><link href="https://github.com/nastycodes-Software/NMaps/releases/tag/v9.0.0"/>';
$update = $latest($release);
$check('newest release', ['9.1.0', '6.9', '8.4'], [$update['version'] ?? null, $update['requires'] ?? null, $update['requires_php'] ?? null]);
$check('an update never replaces source code', is_link(WP_PLUGIN_DIR . '/' . dirname(plugin_basename(NMAPS_FILE))) ? '' : 'https://github.com/nastycodes-Software/NMaps/releases/download/v9.1.0/nmaps-9.1.0.zip', $update['package'] ?? null);
$check('updates of other plugins', false, $latest($release, file: 'other/other.php'));
$check('a release without requirements', false, $latest($release, 'no header'));
foreach (['', '<feed></feed>', '<link href="https://github.com/nastycodes-Software/NMaps/releases/tag/v1/../../x"/>'] as $answer) {
    $check("unusable answer of GitHub: {$answer}", false, $latest($answer));
}

try {
    // Text comes back as it was typed, and markup never survives.
    $nasty = 'Müller & Söhne "A" \\ [gallery] <b>x</b>';
    $plain = 'Müller & Söhne "A" \\ [gallery] x';
    $field = static fn (string $key, string $type): array => ['key' => $key, 'label' => ucfirst($key), 'type' => $type];
    $collection = $api('POST', '/collections', ['name' => $nasty, 'color' => 'red', 'icon' => 'store', 'fields' => [$field('site', 'url'), $field('note', 'textarea'), $field('odd', 'script'), ['key' => 'empty', 'label' => '']]])->get_data();
    $collections[] = $collection['id'];
    $check('name of a collection', $plain, $collection['name']);
    $check('invalid colour', '#ff4a1c', $collection['color']);
    $check('fields', ['url', 'textarea', 'text'], array_column($collection['fields'], 'type'));
    $collections[] = $other = $api('POST', '/collections', ['name' => $nasty])->get_data()['id'];
    $check('two collections with one name', true, $other !== $collection['id']);

    $place = ['title' => $nasty, 'description' => "One\nTwo", 'collection' => $collection['id'], 'lat' => 54.32, 'lng' => 10.13, 'address' => 'Kiel', 'visible' => true, 'values' => ['site' => 'javascript:alert(1)', 'note' => "Mo–Fr\n9–18"]];
    $saved = $api('POST', '/places', $place)->get_data();
    $check('title of a place', $plain, $saved['title']);
    $check('lines of a description', "One\nTwo", $saved['description']);
    $check('dangerous link is dropped, lines stay', ['note' => "Mo–Fr\n9–18"], (array) $saved['values']);
    $again = $api('PUT', "/places/{$saved['id']}", (array) json_decode(wp_json_encode($saved), true))->get_data();
    $check('saving again changes nothing', wp_json_encode($saved), wp_json_encode($again));
    $check('position outside the world', 422, $api('POST', '/places', ['lat' => 91] + $place)->get_status());
    $check('place without a collection', 422, $api('POST', '/places', ['collection' => 0] + $place)->get_status());
    $hidden = $api('POST', '/places', ['title' => 'Hidden', 'visible' => false] + $place)->get_data()['id'];
    $elsewhere = $api('POST', '/places', ['title' => 'Elsewhere', 'collection' => $other] + $place)->get_data()['id'];

    // Settings: valid ones stay, everything else becomes the default.
    $map = $api('POST', '/maps', ['title' => 'Check', 'config' => [
        'data' => ['all' => false, 'collections' => [$collection['id']]],
        'colors' => ['land' => '#123456', 'water' => 'red;}'],
        'marker' => ['size' => 9999, 'shape' => 'dot'],
        'unknown' => ['x' => 1],
    ]])->get_data();
    $maps[] = $map['id'];
    $check('valid colour', '#123456', $map['config']['colors']['land']);
    $check('invalid colour of a map', NMaps\Store::config(null)['colors']['water'], $map['config']['colors']['water']);
    $check('size beyond the limit', 38, $map['config']['marker']['size']);
    $check('valid choice', 'dot', $map['config']['marker']['shape']);
    $check('unknown group', false, isset($map['config']['unknown']));

    // The shortcode.
    $data = $embedded($map['id']);
    $check('only visible places of the chosen collection', [$saved['id']], array_column($data['places'], 'id'));
    $check('text in the shortcode', $plain, $data['places'][0]['title']);
    $api('PUT', "/maps/{$map['id']}", ['title' => 'Check', 'config' => ['data' => ['all' => false, 'collections' => []]]]);
    $check('no collection chosen, no places', [], $embedded($map['id'])['places']);
    $check('a place is no map', null, $embedded($saved['id']));
    $check('a place cannot be saved as a map', 404, $api('PUT', "/maps/{$saved['id']}", ['title' => 'x'])->get_status());
    $check('other posts cannot be deleted', 404, $api('DELETE', '/places/' . $map['id'])->get_status());
    wp_set_current_user(0);
    $check('visitors see nothing in place of a missing map', '', do_shortcode('[nmaps id="999999"]'));
    wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1])[0]->ID);

    // A collection takes its own places along, and no others.
    $check('delete a collection', 200, $api('DELETE', "/collections/{$collection['id']}")->get_status());
    $check('its places are gone', [null, null], [get_post($saved['id']), get_post($hidden)]);
    $check('other places stay', true, get_post($elsewhere) !== null);
} finally {
    foreach ($collections as $id) {
        NMaps\Store::delete(NMaps\Store::COLLECTION, $id);
    }
    foreach ($maps as $id) {
        NMaps\Store::delete(NMaps\Store::MAP, $id);
    }
}

echo $failed === 0 ? "All checks passed.\n" : "{$failed} checks failed.\n";
exit($failed === 0 ? 0 : 1);
