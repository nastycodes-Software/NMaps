<?php

declare(strict_types=1);

namespace NMaps;

/**
 * Maps, places and collections. Maps and places are posts, collections are terms, so exports, backups
 * and other plugins find them where they look for content.
 */
final class Store
{
    public const MAP = 'nmaps_map';
    public const PLACE = 'nmaps_place';
    public const COLLECTION = 'nmaps_collection';

    private const FIELD_TYPES = ['text', 'textarea', 'phone', 'email', 'url'];

    public static function register(): void
    {
        $hidden = ['public' => false, 'rewrite' => false, 'query_var' => false];
        register_post_type(self::MAP, $hidden + ['label' => __('Maps', 'nmaps'), 'supports' => ['title']]);
        register_post_type(self::PLACE, $hidden + ['label' => __('Places', 'nmaps'), 'supports' => ['title', 'editor', 'thumbnail']]);
        register_taxonomy(self::COLLECTION, self::PLACE, $hidden + ['label' => __('Collections', 'nmaps')]);
    }

    // ── Maps ────────────────────────────────────────────────────

    /** @return list<array<string, mixed>> */
    public static function maps(): array
    {
        return array_map([self::class, 'map'], get_posts(['post_type' => self::MAP, 'post_status' => 'publish', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'DESC']));
    }

    /** @return array{id: int, title: string, config: array<string, mixed>} */
    public static function map(\WP_Post $post): array
    {
        return ['id' => $post->ID, 'title' => self::plain($post->post_title), 'config' => self::config(get_post_meta($post->ID, '_nmaps_config', true))];
    }

    /** @param array<string, mixed> $data */
    public static function saveMap(?int $id, array $data): array|\WP_Error
    {
        $saved = self::savePost(self::MAP, $id, ['post_title' => self::title($data, __('Untitled map', 'nmaps')), 'post_status' => 'publish']);
        if (is_wp_error($saved)) {
            return $saved;
        }
        update_post_meta($saved, '_nmaps_config', wp_slash(self::config($data['config'] ?? null)));

        return self::map(get_post($saved));
    }

    /**
     * Every setting of a map: what is stored if it is valid, otherwise the default of `resources/schema.json`.
     * So settings that a later version adds have a value in older maps too.
     *
     * @return array<string, mixed>
     */
    public static function config(mixed $stored): array
    {
        static $schema;
        $schema ??= wp_json_file_decode(dirname(__DIR__) . '/resources/schema.json', ['associative' => true]);

        return self::complete($schema, is_array($stored) ? $stored : []);
    }

    private static function complete(array $schema, array $stored): array
    {
        $config = [];
        foreach ($schema['properties'] as $key => $property) {
            $value = $stored[$key] ?? null;
            $config[$key] = match (true) {
                isset($property['properties']) => self::complete($property, is_array($value) ? $value : []),
                $value === null || is_wp_error(rest_validate_value_from_schema($value, $property, $key)) => $property['default'],
                default => rest_sanitize_value_from_schema($value, $property, $key),
            };
        }

        return $config;
    }

    // ── Collections ─────────────────────────────────────────────

    /** @return list<array<string, mixed>> */
    public static function collections(): array
    {
        return array_map([self::class, 'collection'], get_terms(['taxonomy' => self::COLLECTION, 'hide_empty' => false, 'orderby' => 'term_id']));
    }

    private static function collection(\WP_Term $term): array
    {
        return [
            'id' => $term->term_id,
            'name' => self::plain($term->name),
            'color' => (string) (get_term_meta($term->term_id, 'nmaps_color', true) ?: '#ff4a1c'),
            'icon' => (string) (get_term_meta($term->term_id, 'nmaps_icon', true) ?: 'map-pin'),
            'fields' => get_term_meta($term->term_id, 'nmaps_fields', true) ?: [],
        ];
    }

    /** @param array<string, mixed> $data */
    public static function saveCollection(?int $id, array $data): array|\WP_Error
    {
        if ($id !== null && !get_term($id, self::COLLECTION) instanceof \WP_Term) {
            return self::missing();
        }
        $name = sanitize_text_field((string) ($data['name'] ?? '')) ?: __('Untitled collection', 'nmaps');
        // A slug of its own allows two collections with the same name.
        $saved = $id === null
            ? wp_insert_term(wp_slash($name), self::COLLECTION, ['slug' => 'nmaps-' . wp_generate_uuid4()])
            : wp_update_term($id, self::COLLECTION, ['name' => wp_slash($name)]);
        if (is_wp_error($saved)) {
            return $saved;
        }
        $fields = [];
        foreach (is_array($data['fields'] ?? null) ? $data['fields'] : [] as $field) {
            $key = sanitize_key($field['key'] ?? '');
            $label = sanitize_text_field((string) ($field['label'] ?? ''));
            if ($key !== '' && $label !== '') {
                $fields[$key] = ['key' => $key, 'label' => $label, 'type' => in_array($field['type'] ?? '', self::FIELD_TYPES, true) ? $field['type'] : 'text'];
            }
        }
        update_term_meta($saved['term_id'], 'nmaps_color', sanitize_hex_color((string) ($data['color'] ?? '')) ?: '#ff4a1c');
        update_term_meta($saved['term_id'], 'nmaps_icon', sanitize_key($data['icon'] ?? ''));
        update_term_meta($saved['term_id'], 'nmaps_fields', wp_slash(array_values($fields)));

        return self::collection(get_term($saved['term_id'], self::COLLECTION));
    }

    // ── Places ──────────────────────────────────────────────────

    /**
     * @param ?list<int> $collections only places of these, null for all
     * @return list<array<string, mixed>>
     */
    public static function places(bool $hiddenToo, ?array $collections = null): array
    {
        $query = new \WP_Query([
            'post_type' => self::PLACE,
            'post_status' => $hiddenToo ? ['publish', 'draft'] : 'publish',
            'posts_per_page' => -1,
            'orderby' => 'title',
            'order' => 'ASC',
            'no_found_rows' => true,
            // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- By id, over the indexes of WordPress.
        ] + ($collections === null ? [] : ['tax_query' => [['taxonomy' => self::COLLECTION, 'terms' => $collections]]]));
        update_post_thumbnail_cache($query);

        return array_map([self::class, 'place'], $query->posts);
    }

    private static function place(\WP_Post $post): array
    {
        $meta = (array) get_post_meta($post->ID, '_nmaps_place', true);
        $terms = get_the_terms($post, self::COLLECTION);
        $image = (int) get_post_thumbnail_id($post);

        return [
            'id' => $post->ID,
            'title' => self::plain($post->post_title),
            'description' => self::plain($post->post_content),
            'visible' => $post->post_status === 'publish',
            'collection' => is_array($terms) ? $terms[0]->term_id : 0,
            'lat' => (float) ($meta['lat'] ?? 0),
            'lng' => (float) ($meta['lng'] ?? 0),
            'address' => (string) ($meta['address'] ?? ''),
            // An object in JSON, also while it is empty.
            'values' => (object) ($meta['values'] ?? []),
            'imageId' => $image,
            'image' => $image ? (string) wp_get_attachment_image_url($image, 'medium_large') : '',
        ];
    }

    /** @param array<string, mixed> $data */
    public static function savePlace(?int $id, array $data): array|\WP_Error
    {
        $collection = get_term((int) ($data['collection'] ?? 0), self::COLLECTION);
        if (!$collection instanceof \WP_Term) {
            return new \WP_Error('nmaps_collection', __('Choose a collection for this place.', 'nmaps'), ['status' => 422]);
        }
        $lat = $data['lat'] ?? null;
        $lng = $data['lng'] ?? null;
        if (!is_numeric($lat) || !is_numeric($lng) || abs((float) $lat) > 90 || abs((float) $lng) > 180) {
            return new \WP_Error('nmaps_position', __('The position of this place is not valid.', 'nmaps'), ['status' => 422]);
        }
        $types = array_column(self::collection($collection)['fields'], 'type', 'key');
        $values = [];
        foreach (is_array($data['values'] ?? null) ? $data['values'] : [] as $key => $value) {
            $value = is_scalar($value) ? self::text((string) $value) : '';
            $values[sanitize_key($key)] = ($types[$key] ?? '') === 'url' ? esc_url_raw($value, ['http', 'https']) : $value;
        }
        $saved = self::savePost(self::PLACE, $id, [
            'post_title' => self::title($data, __('Untitled place', 'nmaps')),
            'post_content' => self::text((string) ($data['description'] ?? '')),
            'post_status' => ($data['visible'] ?? true) ? 'publish' : 'draft',
        ]);
        if (is_wp_error($saved)) {
            return $saved;
        }
        update_post_meta($saved, '_nmaps_place', wp_slash([
            'lat' => (float) $lat,
            'lng' => (float) $lng,
            'address' => sanitize_text_field((string) ($data['address'] ?? '')),
            'values' => array_filter($values, static fn (string $value): bool => $value !== ''),
        ]));
        wp_set_object_terms($saved, $collection->term_id, self::COLLECTION);
        $image = (int) ($data['imageId'] ?? 0);
        $image && wp_attachment_is_image($image) ? set_post_thumbnail($saved, $image) : delete_post_thumbnail($saved);

        return self::place(get_post($saved));
    }

    // ── Shared ──────────────────────────────────────────────────

    /** A collection takes its places along. */
    public static function delete(string $type, int $id): bool|\WP_Error
    {
        if ($type === self::COLLECTION) {
            if (!get_term($id, self::COLLECTION) instanceof \WP_Term) {
                return self::missing();
            }
            // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- By id, and only when a collection is deleted.
            foreach (get_posts(['post_type' => self::PLACE, 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'tax_query' => [['taxonomy' => self::COLLECTION, 'terms' => $id]]]) as $place) {
                wp_delete_post($place, true);
            }

            return wp_delete_term($id, self::COLLECTION) === true;
        }

        return get_post_type($id) === $type ? (bool) wp_delete_post($id, true) : self::missing();
    }

    /** @param array<string, string> $fields */
    private static function savePost(string $type, ?int $id, array $fields): int|\WP_Error
    {
        if ($id !== null && get_post_type($id) !== $type) {
            return self::missing();
        }

        return wp_insert_post(wp_slash($fields + ['ID' => $id ?? 0, 'post_type' => $type]), true);
    }

    private static function missing(): \WP_Error
    {
        return new \WP_Error('nmaps_missing', __('This entry no longer exists.', 'nmaps'), ['status' => 404]);
    }

    private static function title(array $data, string $fallback): string
    {
        return sanitize_text_field((string) ($data['title'] ?? '')) ?: $fallback;
    }

    private static function text(string $text): string
    {
        return sanitize_textarea_field($text);
    }

    /** WordPress stores some characters as entities; the interface and the map show plain text. */
    private static function plain(string $text): string
    {
        return html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
}
