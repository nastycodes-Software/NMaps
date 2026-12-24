#!/usr/bin/env bash
# Updates the translations of the PHP part in plugin/languages.
#
# Usage: bin/i18n.sh [--verbose] [--help]
#
#   1. Collects the texts of PHP in nmaps.pot.
#   2. Adds new texts to nmaps-de_DE.po.
#   3. Builds nmaps-de_DE.l10n.php, which WordPress loads.
#
# Translate the texts it lists in the .po file, then run it again.
# The interface has its own texts, in web/src/lib/i18n.ts and web/src/map/text.ts.
# Needs the LocalWP site (see bin/local-wp.sh).
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

for argument in "$@"; do
    case "$argument" in
        --verbose) VERBOSE=1 ;;
        -h | --help) usage; exit ;;
        *) die "Unknown option: $argument" 'See bin/i18n.sh --help' ;;
    esac
done

cd "$ROOT/plugin"
po=languages/nmaps-de_DE.po

i18n() { ../bin/local-wp.sh i18n "$@"; }

collect() {
    i18n make-pot . languages/nmaps.pot --domain=nmaps --exclude=dist \
        --headers='{"POT-Creation-Date":"","Report-Msgid-Bugs-To":""}' --skip-audit
}
build() {
    i18n update-po languages/nmaps.pot "$po"
    # Dates would change the files although no text has changed.
    sed -i 's/^"\(POT-Creation\|PO-Revision\)-Date:.*/"\1-Date: \\n"/' "$po"
    i18n make-php "$po" languages
}

heading 'Updating translations'
step 'Collect texts' collect
step 'Build German' build

missing="$(grep -A1 '^msgid "..*"$' "$po" | grep -B1 '^msgstr ""$' | grep '^msgid' || true)"
if [[ -n "$missing" ]]; then
    warned 'German is incomplete' "$(wc -l <<< "$missing") texts to translate in plugin/$po"
    printf '\n%s\n' "$missing" | indent
    finish 'Done, with missing translations'
else
    finish 'Done, all texts are translated'
fi
