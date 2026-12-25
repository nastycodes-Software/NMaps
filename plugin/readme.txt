=== NMaps ===
Contributors: nastycodes
Tags: map, store locator, dealers, openstreetmap, directions
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 8.2
Stable tag: 0.1.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Maps in your own style, with your own places: dealers, locations or anything else. With search, filters and route planning.

== Description ==

NMaps shows your places on a map that looks like your website: dealers, locations or anything else. It needs no account and no API key.

**Version 0.1.1 is a preview.** Try it on a copy of your site first.

= Maps =

* Every colour of the map, and the look of markers, clusters, list and details, in a visual editor.
* Eight styles to start from, undo, and a preview for desktop, tablet and phone.
* One shortcode for the block editor, NCanvas and other page builders: [nmaps id="12"]

= Places =

* Add places by address or by click, and drag them into position.
* Collections with their own colour, icon and fields, such as opening hours.
* Import lists from a CSV file. Missing coordinates are looked up.
* With the AI of WordPress 7.0 or later: read places out of any text, and find addresses that have mistakes or are only described.

= Website =

* Search, nearest places, filters, route planning, my location and full screen. Each of them can be switched off.
* Loading only after consent, with a button in place of the map.

= For developers =

* Filters for the rights and for map servers of your own.

== External services ==

NMaps sends nothing to its author and does not track anybody. The browser of the visitor asks the first four services directly, and they receive its IP address:

* **OpenFreeMap** delivers the map when it is shown. Sent: the section of the map. [Terms](https://openfreemap.org/tos/), [privacy](https://openfreemap.org/privacy/)
* **Photon by komoot** finds addresses when somebody searches for one, also in the places editor and for a CSV import. Sent: the address and roughly the visible section. [Service](https://photon.komoot.io), [privacy](https://www.komoot.com/privacy)
* **FOSSGIS routing** computes a route when somebody asks for one. Sent: start and destination. [Service](https://routing.openstreetmap.de/about.html), [privacy](https://www.fossgis.de/datenschutzerkl%C3%A4rung/)
* **Google Maps** is only opened when a visitor clicks its link. [Terms](https://policies.google.com/terms), [privacy](https://policies.google.com/privacy)
* **Your AI provider.** Only when you use a function with AI in the places editor or import places while AI is available. The address or the text is sent through WordPress to the provider that you have connected there. Its terms and privacy policy apply.
* **GitHub.** When an administrator opens the dialog with the version, and twice a day together with the updates of other plugins, your server asks github.com for the newest release of NMaps, and downloads it when you install it. GitHub receives the IP address of your server. [Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service), [privacy](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)

With "Load only after consent" the map loads after a click. The filter `nmaps_services` replaces the servers of the first three.

The interface links to the website of the author and to a page for donations. Nothing is loaded from them.

== Source code ==

The scripts and styles in `dist` are compiled. Their sources are in the folder `source` of the plugin and on GitHub: [nastycodes-Software/NMaps](https://github.com/nastycodes-Software/NMaps). To build them with Node 20 or later, name the plugin's folder `plugin`, move `source` beside it as `web`, and run `npm ci` and `npm run build` there. React comes from WordPress. The licenses of the packages they contain are in `dist/licenses.txt`.

== Installation ==

1. Upload the ZIP file under Plugins → Add New and activate it.
2. Open NMaps → Places and add a collection with places.
3. Open NMaps → Maps, create a map, and put its shortcode on a page.

== Frequently Asked Questions ==

= I changed a place, but the page shows the old one. Why? =

The places are part of the page. Empty the cache of your cache plugin.

= What happens when I delete the plugin? =

Its maps, places and collections are deleted. Pictures stay in the media library.

= Who can edit maps and places? =

Editors and administrators. The filter `nmaps_capability` changes that.

= Can visitors see hidden places? =

No. A place with "Visible on maps" switched off is not part of the page. Everything else on a map is public.

== Screenshots ==

1. The map editor: styles on the left, the map in the middle, its colours on the right.
2. The places editor with collections, a map and the details of a place.
3. All places in one list with search.
4. A map on the website with list, filters and details.
5. All maps, in dark mode.

== Changelog ==

= 0.1.1 =
* New versions can be installed from the dialog behind the version, and under Plugins.
* Find addresses and read places with the AI of WordPress.

= 0.1.0 =
* First version.
