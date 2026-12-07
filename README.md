# filament-tracker

A Vue 3 + Vuetify web app for tracking 3D-printer filament purchases, stock, and
the purge/flush volumes between filaments. An Express server stores everything
in LevelDB and serves the built SPA on port 53721.

## Deploy to a home server

The app runs on the home server in Docker, reachable only over Tailscale at
`https://filament.<your-tailnet>.ts.net`. A `tailscale/tailscale` sidecar
container joins the tailnet as its own node and proxies HTTPS to the app, which
shares the sidecar's network namespace. No ports are published on the LAN.
`compose.tailscale.yml` and `tailscale/serve.json` define this setup.

### Prerequisites

- Docker with the Compose v2 plugin, and git.
- A Tailscale auth key (admin console → Settings → Keys). Make it reusable if
  other apps on the server will share it.
- HTTPS certificates enabled for the tailnet (admin console → DNS → Enable
  HTTPS). Without it, `tailscale serve` cannot get a cert and the URL never answers.

### First install

Clone this repo and the card template side by side. The compose file mounts
the template from `../filament-cards`:

```bash
mkdir -p ~/apps && cd ~/apps
git clone https://github.com/ntroutman/filament-tracker.git
git clone https://github.com/ntroutman/filament-cards.git
cd filament-tracker
```

Create `.env` next to the compose file. It is gitignored:

```bash
printf 'TS_AUTHKEY=tskey-auth-...\nAPP_NAME=filament\n' > .env && chmod 600 .env
```

`APP_NAME` becomes the tailnet hostname, and it defaults to `filament`.

Build and start:

```bash
docker compose -f compose.tailscale.yml up -d --build
```

Check that the sidecar joined the tailnet and is serving:

```bash
docker compose -f compose.tailscale.yml exec ts tailscale serve status
```

It should print `https://filament.<tailnet>.ts.net (tailnet only)` proxying to
`http://127.0.0.1:53721`. Open that URL from any device on the tailnet.

### Moving existing data

The LevelDB database is the `data/` directory. Stop whatever is writing to it
first, so the copy is consistent, then copy it into the server checkout before
starting the stack:

```bash
docker compose down
```

```bash
rsync -a --delete data/ <server>:apps/filament-tracker/data/
```

You can also start the server empty and use **Import Data** in the app bar with
a file from **Export Data**.

### Updating

From your laptop, on `main`:

```bash
scripts/deploy.sh
```

It refuses to run with uncommitted changes to tracked files, because the
server builds from GitHub and would never see them. Otherwise it:

1. Pushes `main`.
2. Takes a backup snapshot.
3. Pulls and rebuilds on the server.
4. Checks that the server is on your commit and the app answers.

It needs SSH access to the server; `DEPLOY_HOST` overrides
`homeassistant.local`.

To update by hand on the server instead:

```bash
cd ~/apps/filament-tracker && git pull && docker compose -f compose.tailscale.yml up -d --build
```

The SPA is built into the image, so a pull alone changes nothing until the
rebuild.

`data/` and `tailscale/state/` live on the host and survive rebuilds. Keep
`tailscale/state/`: deleting it makes the sidecar register as a new node,
which needs a valid auth key and may come back as `filament-1`.

### Backups

`data/` is not tracked in git. Backups are JSON snapshots on the orphan
`data` branch of this repo. That branch shares no history with `main`;
its own README explains how to restore. Note that the repo is public,
so the snapshots are too.

`scripts/backup-data.sh` reads `GET /api` and commits `filament-data.json`
to a clone that has the `data` branch checked out. It pushes only when the
data changed. It refuses to commit a snapshot with no filaments, so a
broken or empty app never overwrites a good backup. On the server, that
clone sits next to the app checkout. It needs push access, here via a
deploy key:

```bash
cd ~/apps && git clone -b data --single-branch git@github.com:ntroutman/filament-tracker.git filament-data
```

A nightly cron entry runs it and logs to `~/apps/filament-backup.log`:

```
15 3 * * * $HOME/apps/filament-tracker/scripts/backup-data.sh >> $HOME/apps/filament-backup.log 2>&1
```

To restore, use **Import Data** in the app with
`git show data:filament-data.json > filament-data.json`. Import Data reads
the same `filaments`, `flushData` and `nextSampleId` keys that `/api` returns.

## Local development

```bash
npm install
```

The Vite dev server (http://localhost:5174) proxies `/api` to
`localhost:53721`, so it needs a local API. Run one with your own copy of the
data:

```bash
docker compose up -d
```

```bash
npm run dev
```

`docker-compose.yml` is the local, LAN-published variant on port 53721. It
expects the card template at `../filament-cards` as well. Rebuild its image
with `./rebuild.sh` after changing `server.js`.
