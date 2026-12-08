#!/usr/bin/env bash
# Runs the checks and stops at the first one that fails.
#
# Usage: bin/check.sh [--site] [--php | --ui] [--help]
#
#   --php    Only PHP: syntax.
#   --ui     Only the interface: types, import of CSV files.
#   --site   Also the self-check in the LocalWP site (see bin/local-wp.sh).
#            It removes what it creates. The plugin has to be active there.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

php=1 ui=1 site=0
for argument in "$@"; do
    case "$argument" in
        --php) ui=0 ;;
        --ui) php=0 ;;
        --site) site=1 ;;
        -h | --help) usage; exit ;;
        *) die "Unknown option: $argument" 'See bin/check.sh --help' ;;
    esac
done
((php || ui)) || die '--php and --ui exclude each other.'

cd "$ROOT"
[[ -d web/node_modules ]] || ((!ui)) || die 'The Node packages are missing.' 'Run "npm ci" in web/.'

syntax() { find plugin tests bin -name '*.php' -not -path 'plugin/dist/*' -print0 | xargs -0 -n 1 -P 8 php -l; }

heading 'Checking NMaps'
if ((php)); then
    step 'PHP syntax' syntax
fi
if ((ui)); then
    step 'Types' npm --prefix web run typecheck
    step 'CSV import' node tests/csv.mjs
fi
if ((site)); then
    step 'Self-check in WordPress' bin/local-wp.sh eval-file tests/check.php
fi
finish 'All checks passed'
