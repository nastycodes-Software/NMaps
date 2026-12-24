# Roadmap

What NMaps 0.1.0 can do, what is missing, and what comes next. It is a preview: tested by hand and with
self-checks, but not yet on many sites.

## State

- [x] Map editor with eight styles, undo and preview for each screen size
- [x] Places with collections, own fields, pictures and icons
- [x] Import of places from CSV files, with search for missing coordinates
- [x] Search, nearest places, filters, routes, my location, full screen
- [x] Loading only after consent
- [x] Own servers for map, search and routes
- [x] Interface in English and German, light and dark
- [x] Clean removal

## Next

- [ ] A block for the block editor, with a preview
- [ ] Self-check on every change in GitHub Actions
- [ ] Tests for the interface

## Known limits

- **Caches:** the places are part of the page. If a cache plugin stores whole pages, empty its cache
  after you have changed places.
- **Many places:** all visible places of a map are sent with the page, so very many of them make it
  large. This has not been measured yet.
- **Free services** come without a guarantee. See [Services](PHP-API.md#services).
- **Networks** are supported in the code for removal, but not tested.
