<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/logo-dark.svg">
    <img src="docs/logo/logo.svg" alt="NMaps" height="48">
  </picture>
</h1>

Maps for WordPress in your own style, with your own places: dealers, locations or anything else.
A visual editor, search, filters and route planning, embedded with one shortcode.

> **Version 0.1.1 is a preview.** Try it on a copy of your site first.
> [What works and what is missing](docs/ROADMAP.md)

## What it does

**Maps**

- Map editor: every colour of the map, and the look of markers, clusters, list and details. Click
  something in the map to find its colour.
- Eight styles to start from, undo, and a preview for desktop, tablet and phone.
- One shortcode, `[nmaps id="12"]`, for the block editor (block "Shortcode"),
  [NCanvas](https://github.com/nastycodes-Software/NCanvas) and wherever else shortcodes run.

**Places**

- All places in one list with search, and an editor on the map: add them by address or by click, and
  drag them into position.
- Collections, each with its own colour, icon and fields, such as opening hours.
- Import from CSV files, for example from Excel. Missing coordinates are looked up, and uncertain
  addresses stay hidden until you have checked them.
- With the AI of WordPress 7.0 or later: paste any text, such as an e-mail or a contact page, and get
  its places. Addresses with mistakes, or only described, are found too. Works with
  [Ollama](https://wordpress.org/plugins/ai-provider-for-ollama/) on your own computer.

**Website**

- Search, the nearest places to an address, filters, routes by car, by bike or on foot, my location
  and full screen. Each of them can be switched off.
- Loading only after consent, with a button in place of the map.
- No account and no API key.
- An interface in English and German, light and dark.

## Install

Requires PHP 8.2 and WordPress 6.6, or later. Download the ZIP of a
[release](https://github.com/nastycodes-Software/NMaps/releases), or build it yourself, which needs
Node 20 and the PHP extension `zip`:

```bash
bin/build.sh        # creates build/nmaps-0.1.1.zip
```

Upload it under Plugins → Add New, activate it, and open **NMaps**. Or with WP-CLI:

```bash
wp plugin install build/nmaps-0.1.1.zip --activate
```

New versions appear in NMaps itself: open the dialog behind the version at the bottom and choose
**Install**. They are listed under Plugins as well.

The browser of the visitor loads the map from [external services](docs/PHP-API.md#services), which
receive its IP address. Mention them in your privacy policy.

## Use it in code

```php
// Let only administrators edit maps and places.
add_filter('nmaps_capability', fn (): string => 'manage_options');

// Load the map from a server of your own.
add_filter('nmaps_services', function (array $services): array {
    $services['tiles'] = 'https://tiles.example.org/planet';

    return $services;
});
```

## Documentation

| For | Document | Content |
|-----|----------|---------|
| Themes and plugins | [PHP API](docs/PHP-API.md) | Shortcode, filters and external services |
| Contributors | [Development](docs/DEVELOPMENT.md) | Set up, commands, where things are, recipes, tests, release |
| Contributors | [Architecture](docs/ARCHITECTURE.md) | Parts, data model and the reasons behind them |
| Everybody | [Roadmap](docs/ROADMAP.md) | State, known limits, next steps |

[CONTRIBUTING.md](CONTRIBUTING.md) describes how to send a change, [SECURITY.md](SECURITY.md) how to
report a vulnerability.

## License

Copyright (C) 2026 nasty.codes Software

[GPLv2 or later](LICENSE). It contains work by others under licenses that fit it:

| Part | License |
|------|---------|
| Fonts of the interface: Bricolage Grotesque, Instrument Sans, JetBrains Mono | SIL Open Font License 1.1 |
| Packages in the compiled interface, such as MapLibre GL JS | Listed with their licenses in `dist/licenses.txt` of the ZIP |

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
