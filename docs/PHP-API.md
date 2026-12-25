# PHP API

What themes and plugins can use. It is a preview like the plugin itself: names may still change.

- [Shortcode](#shortcode)
- [Filters](#filters)
- [Services](#services)

## Shortcode

```
[nmaps id="12"]
```

`id` is the number of the map. The overview and the editor show the shortcode ready to copy. In PHP:

```php
echo do_shortcode('[nmaps id="12"]');
```

If there is no published map with this number, visitors see nothing, and editors see a message.

## Filters

### `nmaps_capability`

The capability somebody needs to edit maps, places and collections. Default: `edit_pages`, which
editors and administrators have.

```php
add_filter('nmaps_capability', fn (): string => 'manage_options');
```

### `nmaps_services`

The servers that a map talks to, see [Services](#services). It applies to the editors and the website.

```php
add_filter('nmaps_services', function (array $services): array {
    $services['tiles'] = 'https://tiles.example.org/planet';
    $services['glyphs'] = 'https://tiles.example.org/fonts/{fontstack}/{range}.pbf';
    $services['geocoder'] = 'https://photon.example.org/api/';
    $services['router'] = 'https://osrm.example.org/{profile}/route/v1/driving/{from};{to}?overview=full&geometries=geojson';

    return $services;
});
```

| Key | Expected |
|-----|----------|
| `tiles` | Address of a TileJSON file. The tiles follow the [OpenMapTiles](https://openmaptiles.org/schema/) schema |
| `glyphs` | Fonts for the names on the map, with Noto Sans. `{fontstack}` and `{range}` are filled in |
| `geocoder` | The search of a [Photon](https://github.com/komoot/photon) server |
| `router` | A route of an [OSRM](https://project-osrm.org) server. `{profile}` is `car`, `bike` or `foot`; `{from}` and `{to}` are "longitude,latitude" |

### `nmaps_ai_prompt`

The question to the AI, before it is sent: a `WP_AI_Client_Prompt_Builder` of WordPress. NMaps uses Ollama
if it is connected, with `qwen3:8b` if that model is installed, and otherwise lets WordPress choose.

```php
add_filter('nmaps_ai_prompt', fn ($prompt) => $prompt->using_model_preference(['ollama', 'gemma3:12b']));
```

## Services

The browser asks these services directly, and they receive its IP address:

| Service | When | What is sent |
|---------|------|--------------|
| [OpenFreeMap](https://openfreemap.org) | A map is shown | The section of the map |
| [Photon](https://photon.komoot.io) by komoot | Somebody searches for an address, also in the places editor and for a CSV import | The address, and roughly the visible section |
| [FOSSGIS routing](https://routing.openstreetmap.de/about.html) | Somebody plans a route in the map | Start and destination |

"Load only after consent" shows a button first. Mention the services in your privacy policy.

With AI, your server asks too: the address or the text goes through WordPress to the provider you have
connected under Settings → Connectors. With Ollama on the same computer it does not leave it.

The services are free and run by communities, for fair use and without a guarantee. For a site with many
visitors, use servers of your own or of a provider.
