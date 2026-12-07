#!/usr/bin/env bash
# Deploy main to the home server: push, back up, pull, rebuild, verify.
#
#   scripts/deploy.sh
#
# The server builds from GitHub, so only committed, pushed code ever reaches
# it. This refuses to run with uncommitted changes to tracked files, which is
# how "works on my laptop, missing on the server" happens.
#
# DEPLOY_HOST (default homeassistant.local) and DEPLOY_DIR (default
# apps/filament-tracker, relative to the remote home) override the target.
set -euo pipefail

host="${DEPLOY_HOST:-homeassistant.local}"
dir="${DEPLOY_DIR:-apps/filament-tracker}"
url="${FILAMENT_URL:-https://filament.tail0c81bf.ts.net}"

cd "$(dirname "$0")/.."

branch="$(git branch --show-current)"
if [[ "$branch" != main ]]; then
  echo "deploy: on '$branch'; the server tracks main. Merge to main first." >&2
  exit 1
fi

# .beads churns on its own and never affects the app.
dirty="$(git status --porcelain --untracked-files=no -- . ':!.beads')"
if [[ -n "$dirty" ]]; then
  echo "deploy: uncommitted changes would not reach the server:" >&2
  echo "$dirty" >&2
  echo "Commit or stash them first." >&2
  exit 1
fi

# Pin the commit before pushing: the beads pre-push hook can add a commit
# mid-push, which would move HEAD past what actually reached GitHub.
want="$(git rev-parse --short HEAD)"
echo "==> Pushing main ($want)"
git push -q origin "$want:refs/heads/main"

echo "==> Backing up, pulling and rebuilding on $host"
# A failed backup (say, the app is down) warns rather than blocks, since the
# deploy may be what fixes it.
out="$(ssh "$host" "set -e; cd $dir
  scripts/backup-data.sh || echo 'deploy: WARNING backup failed, continuing'
  git pull -q --ff-only
  docker compose -f compose.tailscale.yml up -d --build 2>&1 | tail -2
  git rev-parse --short HEAD")"
echo "$out"
got="$(tail -n 1 <<<"$out")"

if [[ "$got" != "$want" ]]; then
  echo "deploy: server is at $got, expected $want" >&2
  exit 1
fi

echo "==> Waiting for $url"
# Checked from the server, so this works even when this machine is not on the tailnet.
for _ in $(seq 1 20); do
  if ssh "$host" "curl -fsS -o /dev/null --max-time 10 $url/api"; then
    echo "deploy: $want is live at $url"
    exit 0
  fi
  sleep 3
done
echo "deploy: $want deployed but $url/api is not answering" >&2
exit 1
