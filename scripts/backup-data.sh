#!/usr/bin/env bash
# Snapshot the live database as JSON and commit it to the orphan `data` branch.
#
#   scripts/backup-data.sh [DATA_CHECKOUT]
#
# DATA_CHECKOUT is a clone of this repo with the `data` branch checked out
# (default: ../filament-data next to this checkout). FILAMENT_URL overrides
# where the app is read from. Commits and pushes only when the data changed.
# The snapshot is what GET /api returns, which Import Data in the app accepts.
set -euo pipefail

repo_dir="$(cd "$(dirname "$0")/.." && pwd)"
data_dir="${1:-$repo_dir/../filament-data}"
url="${FILAMENT_URL:-https://filament.tail0c81bf.ts.net}"
out="$data_dir/filament-data.json"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

curl -fsS --max-time 60 "$url/api" | python3 -m json.tool --sort-keys > "$tmp"

# Refuse to replace a real snapshot with an empty database.
python3 - "$tmp" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
if not d.get("filaments"):
    sys.exit("backup-data: snapshot has no filaments; not committing it")
PY

cd "$data_dir"
git pull -q --ff-only
mv "$tmp" "$out"
git add filament-data.json
if git diff --cached --quiet; then
  echo "backup-data: no changes"
  exit 0
fi
git commit -q -m "snapshot $(date +%F)"
git push -q origin data
echo "backup-data: committed $(git rev-parse --short HEAD)"
