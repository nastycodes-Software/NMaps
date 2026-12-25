# Architecture

How NMaps is built, and why. For step-by-step instructions see [DEVELOPMENT.md](DEVELOPMENT.md).

- [Parts](#parts)
- [Life of a request](#life-of-a-request)
- [Data model](#data-model)
- [One script for the map](#one-script-for-the-map)
- [Interface](#interface)
- [Security](#security)

## Parts

```
 Visitors                    Interface (React)
 [nmaps id="12"]             web/src → REST nmaps/v1
     │                            │
 app/Front                   app/Admin, app/Api
     └──────────────┬─────────────┘
                    ▼
                app/Store
                    │
        posts, terms and their meta
```

| Class | Concern |
|-------|---------|
| `Plugin` | Hooks, translation, and two of the filters |
| `Store` | Everything that is stored: reads, checks and writes it |
| `Api` | REST routes for the interface. They only call `Store` and `Assistant` |
| `Assistant` | What the AI is asked, and what is kept of its answer |
| `Updater` | New versions from the releases on GitHub, which WordPress installs |
| `Ai` | The AI client of WordPress |
| `Front` | The shortcode |
| `Admin` | Menu, and the page that shows the interface |

There is no Composer: `nmaps.php` loads the seven classes by their name.

## Life of a request

**A visitor opens a page with a map.** `Front` writes the settings of the map and its visible places
into the page as JSON, and a list of the places for browsers without JavaScript.
`resources/front.js` loads `dist/map.js` when the map comes into view, or after a click if the map asks
for consent. There is no request to the server for the places, so a page from a cache works. The price:
after a change of the places, that cache has to be emptied.

**Somebody edits a map.** The interface reads everything at once with `GET /data` and keeps it. Every
save goes to `/maps`, `/places` or `/collections`, and answers with the stored version.

**Somebody uses AI.** `/ai/places` turns a text into rows, which then go through the same import as a CSV
file. `/ai/address` returns better searches for an address. The model never gives coordinates: those
come from the geocoder, and details that the text does not contain are dropped. Neither route stores anything.

The REST routes exist for the interface only. They are not listed in the index of WordPress and may
change with every version.

## Data model

There are no tables. Everything is content of WordPress, so exports, backups and copies of a site
contain it.

| What | Stored as |
|------|-----------|
| Map | Post type `nmaps_map`, settings in the meta `_nmaps_config` |
| Place | Post type `nmaps_place`, details in the meta `_nmaps_place`. A hidden place is a draft |
| Collection | Taxonomy `nmaps_collection`, with the meta `nmaps_color`, `nmaps_icon` and `nmaps_fields` |

`plugin/resources/schema.json` describes the settings of a map with defaults and limits. `Store` checks
stored settings against it when it reads them too: a map from an older version gets the defaults of
new settings, and there is no migration.

Deleting the plugin deletes all of it. Pictures stay in the media library.

## One script for the map

`web/src/map` becomes `dist/map.js`, one classic script without React. Visitors get it, and the canvas of
the editors runs the same file, so the preview cannot differ from the website. It is not a module,
because page builders show previews in frames without an origin, and those refuse modules.

`style.ts` builds the whole look of the map from a few colours. Every layer names the colour it is drawn
with, so a click in the editor finds its control.

## Interface

The interface is an iframe in `admin.php?page=nmaps`, so styles of the admin and of other plugins cannot
reach it. React comes from WordPress, which is why 6.6 is the oldest version. The router uses the part of
the address after `#`. The design comes from [NCanvas](https://github.com/nastycodes-Software/NCanvas).

## Security

- Every REST route checks the capability from `nmaps_capability`. WordPress checks the nonce.
- `Store` checks all input: settings against the schema, positions, types of fields, addresses of links.
- `Front` writes the data for the script into an attribute, without characters that could end it. The
  script sets texts as text, not as HTML.
- Whatever is visible on a map is public. Hidden places are not part of the page.
