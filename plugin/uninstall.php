<?php

/** Deletes everything NMaps has stored. Pictures stay in the media library. */

declare(strict_types=1);

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

require_once __DIR__ . '/app/Store.php';

function nmaps_uninstall_site(): void
{
    NMaps\Store::register();
    foreach (get_terms(['taxonomy' => NMaps\Store::COLLECTION, 'hide_empty' => false, 'fields' => 'ids']) as $nmaps_term) {
        wp_delete_term($nmaps_term, NMaps\Store::COLLECTION);
    }
    foreach (get_posts(['post_type' => [NMaps\Store::MAP, NMaps\Store::PLACE], 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids']) as $nmaps_post) {
        wp_delete_post($nmaps_post, true);
    }
}

if (is_multisite()) {
    foreach (get_sites(['fields' => 'ids', 'number' => 0]) as $nmaps_site) {
        switch_to_blog((int) $nmaps_site);
        nmaps_uninstall_site();
        restore_current_blog();
    }
} else {
    nmaps_uninstall_site();
}
