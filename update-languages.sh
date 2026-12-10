#!/usr/bin/env bash
# Writes languages.json: repo count per main language across your own non-fork repos, private included.
# Needs `gh auth login`. Only language names and counts go in the file, no repo names. Rerun to refresh.
set -euo pipefail
cd "$(dirname "$0")"
gh api 'user/repos?per_page=100&affiliation=owner' --paginate --jq '.[] | select(.fork | not) | .language // empty' |
  sort | uniq -c |
  awk -v d="$(date +%F)" 'BEGIN { printf "{\"updated\":\"%s\",\"counts\":{", d }
       { n = $1; $1 = ""; sub(/^ /, ""); printf "%s\"%s\":%d", (NR > 1 ? "," : ""), $0, n }
       END { print "}}" }' > languages.json
cat languages.json
