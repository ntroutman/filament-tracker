# filament-flush-volumes

Vue 3 + Vuetify 3 SPA for tracking 3D-printer filament purchases and inter-filament
purge/flush volumes. Data lives in LevelDB behind a small Express API.

## Running the app

Two processes, and they are not interchangeable:

| Process | Port | Serves | How it runs |
|---|---|---|---|
| Express + LevelDB API | 53721 | the API **and prebuilt `dist/`** | Docker (`docker compose up -d`) |
| Vite dev server | 5174 | `src/` with HMR | `npm run dev` |

Vite proxies `/api` to `localhost:53721` (see `vite.config.js`), so the dev server
is useless on its own — with the API down, the app loads but shows zero filaments.

The API container is long-lived; it normally just stays up. Check it with
`docker compose ps` before assuming the backend is the problem.

### Always give Nathaniel the explicit URL when asking him to test

**Say `http://localhost:5174` every time.** His default habit is the Docker
URL (`http://localhost:53721`), which serves the **last built `dist/`** — not the
working tree. Uncommitted `src/` changes are invisible there, so he will exercise
old code, see none of the new behavior, and reasonably report the feature as broken.
Debugging that costs a round trip and it is entirely avoidable.

Verified on 2026-08-31: the container was serving `index-CavMuPPI.js` while a local
build produced `index-HEqKe-Cq.js`, and none of that session's new code
(`filterPurchases`, `activeChips`) appeared in the bundle 53721 served.

Note *why* a local build does not fix this: `docker-compose.yml` bind-mounts only
`./data`, so `dist/` is **baked into the image** at image-build time. `npx vite build`
updates your working tree and changes nothing about what 53721 serves. Getting a
change onto 53721 means `./rebuild.sh` (down, rebuild image, up) — slow, and rarely
what you want mid-iteration. Use 5174 instead.

## Restart the dev server after changing files Vite does not hot-reload

HMR covers edits inside `src/`. It does NOT pick up:

- `vite.config.js`, `package.json`, or anything else Vite reads at startup
- new files that alter module resolution (a new composable another module imports)
- changes to `server.js` — that runs in the container, so it needs
  `docker compose restart app`, or `./rebuild.sh` if dependencies changed

When in doubt after adding files, restart Vite. A stale dev server reports errors
from code that no longer exists, which sends you debugging the wrong thing.

Kill it precisely. `pkill -f vite` matches every Vite process on the machine,
including dev servers for unrelated projects in other terminals. Prefer stopping
the process you started, or `lsof -nP -iTCP:5174 -sTCP:LISTEN` to find just this one.

## Verification is visual — there is no test runner

No `test` script, no vitest/jest/playwright. Do not add one as a side effect of
another task. Verify with:

1. `npx vite build` — catches import errors and template syntax
2. `npm run dev`, then exercise the change in a browser at http://localhost:5174

`vite build` passing means it compiles, not that it works. Chart interactions,
filter behavior, and anything involving a click have to be clicked.

Existing build noise, safe to ignore: a `--localstorage-file` node warning and a
"chunks larger than 500 kB" notice.

## Data

`data/` is a live LevelDB directory, bind-mounted into the container. Its `.ldb`,
`LOG`, `CURRENT`, and `MANIFEST-*` files churn as the app runs, so they show up
dirty in `git status` constantly. Leave them alone — do not commit them as part of
a feature, and do not `git checkout` them to "clean up" the working tree.

Import/export goes through the UI (Import Data / Export Data in the app bar),
which reads `.json` and `.csv`.

## Layout

- `src/stores/filamentStore.js` — the single reactive store, a module-level
  `reactive()` export rather than Pinia. New shared state follows this idiom.
- `src/composables/` — plain named-export functions and module-level singletons.
  No factory-function composables, no provide/inject.
- `src/components/` — one component per concern; `ChartCard.vue` wraps every chart.

`ChartCard.vue` renders its `<v-chart>` **twice** — once inline, once inside the
fullscreen dialog. Any prop, style, or event handler added to one must be added to
the other, or the chart behaves differently in fullscreen than in the card.
