# Development

How to work on NMaps itself. For themes and plugins that use it, see [PHP-API.md](PHP-API.md). How the
parts fit together is described in [ARCHITECTURE.md](ARCHITECTURE.md).

- [Set up](#set-up)
- [Commands](#commands)
- [Where things are](#where-things-are)
- [Recipes](#recipes)
- [Tests](#tests)
- [Release](#release)

## Set up

You need PHP 8.2 or later with `zip`, Node 22.18 or later, and a WordPress site for tests with
[LocalWP](https://localwp.com). There is no Composer.

```bash
# In web/
npm ci
npm run build

# From the root of the repository: make the plugin available to the site, and activate it
ln -s "$PWD/plugin" "/path/to/site/wp-content/plugins/nmaps"
bin/local-wp.sh plugin activate nmaps
```

Never delete the plugin in the admin of this site: WordPress would follow the link and delete your
source code. Test installation and deletion with the ZIP, on another site.

## Commands

Each script explains itself with `--help`; for `bin/local-wp.sh` it is `-h`.

| Command | Purpose |
|---------|---------|
| `bin/check.sh` | Syntax of PHP, types, and the self-check of the CSV import. With `--site` also the self-check in WordPress |
| `bin/build.sh` | Builds the interface and packs `build/nmaps-<version>.zip` |
| `bin/test-package.sh` | Runs [Plugin Check](https://wordpress.org/plugins/plugin-check/) on the ZIP. It has to be free of errors and warnings |
| `bin/i18n.sh` | Updates the German translation of the PHP part |
| `bin/local-wp.sh` | WP-CLI for the LocalWP site. `NMAPS_WP_PATH` chooses another site |

In `web/`:

| Command | Purpose |
|---------|---------|
| `npm run build` | Checks the types and builds the interface and the map into `plugin/dist` |
| `npm run typecheck` | Checks the types only |

There is no development server: the interface needs the login and the configuration of WordPress.

## Where things are

| You want to change | Look at |
|--------------------|---------|
| What is stored, and how it is checked | `plugin/app/Store.php` |
| A setting: its default and its limits | `plugin/resources/schema.json`, `web/src/map/types.ts` |
| What a visitor gets | `plugin/app/Front.php`, `web/src/map` |
| How the map is drawn | `web/src/map/style.ts` |
| The styles to start from | `web/src/lib/presets.ts` |
| The import of CSV files | `web/src/lib/csv.ts`, `web/src/components/ImportDialog.tsx` |
| The pages and editors | `web/src/screens` |
| The frame around the pages | `web/src/components/AppShell.tsx` |
| Colours and base styles of the interface | `web/src/index.css` |

## Recipes

### A text

| Where it appears | File |
|------------------|------|
| In the interface | `web/src/lib/i18n.ts` |
| On the map | `web/src/map/text.ts` |
| In PHP | `__('…', 'nmaps')`, then run `bin/i18n.sh` and translate it in `plugin/languages/nmaps-de_DE.po` |

### A setting of a map

1. Add it to `plugin/resources/schema.json` with a default and limits, and to `web/src/map/types.ts`.
2. Use it in `web/src/map`.
3. Add its control to `web/src/screens/MapEditor.tsx`, with a text in both languages.

Maps that exist already get the default.

## Tests

| Test | Checks |
|------|--------|
| `tests/csv.mjs` | Reading of CSV files, coordinates and addresses |
| `tests/check.php` | Inside WordPress: rights, checks of the input, what a visitor receives. It removes what it creates |

There are no tests of the interface yet. Before a release, click through this on a new site:

1. Install the ZIP, create a collection, and add places by address, by click and from a CSV file.
2. Create a map, change its style, and put its shortcode on a page.
3. Open the page signed out, also at the width of a phone: search, filter, plan a route.
4. Delete the plugin. No post with the type `nmaps_map` or `nmaps_place` is left.

## Release

1. Set the version in `plugin/nmaps.php` (twice), `plugin/readme.txt` and `web/package.json`.
   `bin/build.sh` stops if they differ.
2. Add the changes to the changelog in `plugin/readme.txt`, and update [ROADMAP.md](ROADMAP.md).
3. Commit. Run `bin/check.sh --site`, `bin/build.sh`, `bin/test-package.sh` and the round above.
4. Push, and start the workflow "Release" on GitHub (Actions > Release > Run workflow). It builds the
   ZIP and publishes it as the release `v<version>`, before 1.0 as a pre-release.
   The dialog behind the version at the bottom of the interface shows the number of this build and its
   commit.

Every website with NMaps then offers the new version, because `app/Updater.php` reads the
newest release: its tag has to be `v<version>`, and its ZIP `nmaps-<version>.zip`. A plugin folder that
is a link, as in development, is not replaced.

WordPress.org does not allow updates from elsewhere. Before a submission there, remove that class and
the header `Update URI` in `nmaps.php`.

`.wordpress-org` contains the icons, banners and screenshots for the page on WordPress.org. They are not
part of the ZIP. `readme.txt` has the captions of the screenshots.
