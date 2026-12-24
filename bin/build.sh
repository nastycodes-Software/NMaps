#!/usr/bin/env bash
# Builds the plugin as an installable ZIP: build/nmaps-<version>.zip
#
# Usage: bin/build.sh [--verbose] [--help]
#
#   --verbose   Show the output of npm and Vite.
#
# Needs PHP with the zip extension, and Node 20 or later.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

for argument in "$@"; do
    case "$argument" in
        --verbose) VERBOSE=1 ;;
        -h | --help) usage; exit ;;
        *) die "Unknown option: $argument" 'See bin/build.sh --help' ;;
    esac
done

need php 'Install PHP 8.2 or later.'
need npm 'Install Node 20 or later.'
php -r 'exit(class_exists("ZipArchive") ? 0 : 1);' || die 'PHP has no zip extension.' 'Install it, for example with "apt install php-zip".'

package="$LOGS/nmaps"
version="$(sed -n 's/^ \* Version: *//p' "$ROOT/plugin/nmaps.php")"
zip="$ROOT/build/nmaps-$version.zip"

same_version() {
    grep -qF "const NMAPS_VERSION = '$version';" "$ROOT/plugin/nmaps.php" \
        && grep -qF "\"version\": \"$version\"" "$ROOT/web/package.json" \
        && grep -qxF "Stable tag: $version" "$ROOT/plugin/readme.txt" \
        || { echo "The header of nmaps.php says $version. NMAPS_VERSION, package.json or readme.txt says something else."; return 1; }
}
# The licenses of everything the compiled interface contains.
licenses() {
    local folder name packages
    packages="$(npm --prefix "$ROOT/web" ls --omit=dev --all --parseable | grep /node_modules/ | sort -u)" || return 1
    {
        echo '== Fonts'
        cat "$ROOT/web/src/fonts/OFL.txt" || return 1
        while read -r folder; do
            name="$(node -p 'const p = require(process.argv[1]); if (!p.license) throw new Error(`${p.name} has no license`); `${p.name} ${p.version} (${p.license})`' "$folder/package.json")" || return 1
            printf '\n== %s\n' "$name"
            find "$folder" -maxdepth 1 -iname 'licen[sc]e*' -exec cat {} +
        done <<< "$packages"
    } > "$ROOT/plugin/dist/licenses.txt"
}
copy_files() {
    mkdir -p "$package/source"
    tar cf - -C "$ROOT/plugin" . | tar xf - -C "$package"
    cp "$ROOT/LICENSE" "$package/"
    # WordPress.org wants the readable source of compiled files in the plugin.
    tar cf - -C "$ROOT/web" --exclude=node_modules . | tar xf - -C "$package/source"
}

heading "Building NMaps $version"
step 'Same version everywhere' same_version
step 'Node packages' npm --prefix "$ROOT/web" ci --no-audit --no-fund
step 'Interface' npm --prefix "$ROOT/web" run build
step 'Licenses' licenses
step 'Plugin files' copy_files
mkdir -p "$ROOT/build"
step 'ZIP archive' php "$ROOT/bin/create-zip.php" "$package" "$zip"

finish 'Done'
printf '  %-9s%s\n' \
    File "build/$(basename "$zip")" \
    Size "$(du -k --apparent-size "$zip" | cut -f1) KB, $(find "$package" -type f | wc -l) files" \
    SHA-256 "$(php -r 'echo hash_file("sha256", $argv[1]);' "$zip")"
echo
