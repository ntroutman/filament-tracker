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

The real, in-use instance lives on the home server (`homeassistant.local`,
`~/apps/filament-tracker`, tailnet-only at https://filament.tail0c81bf.ts.net,
deployed with `compose.tailscale.yml`; see README). Since 2026-12-05 the laptop
container is no longer kept running and its `data/` is a stale copy. For dev,
start it with `docker compose up -d` and check `docker compose ps` before
assuming the backend is the problem. Never point dev at the home-server API:
that is Nathaniel's live data.

**Deploying = `scripts/deploy.sh`**, and only when Nathaniel asks. The server
builds from GitHub `main`, so uncommitted work never reaches it. On
2026-12-07 a finished stock panel worked on the laptop (`./rebuild.sh` builds
the working tree) but was missing on the server for exactly that reason.
The script refuses to run on a dirty tree. Commit first, with his OK.

`data/` is no longer tracked. Backups are JSON snapshots on the orphan `data`
branch, written nightly by `scripts/backup-data.sh` on the server. Never
commit to that branch from a feature workflow.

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
`./data` and the card template (below), so `dist/` is **baked into the image** at image-build time. `npx vite build`
updates your working tree and changes nothing about what 53721 serves. Getting a
change onto 53721 means `./rebuild.sh` (down, rebuild image, up) — slow, and rarely
what you want mid-iteration. Use 5174 instead.

## Sample-card template

The card template is bind-mounted read-only from the sibling `../filament-cards`
checkout (`../filament-cards:/app/card-template:ro`). **Never copy it into this repo
or commit it.** The repo is public and the template's license forbids hosting it;
`.gitignore` guards `*.scad` / `*.openscad`. `server.js` serves it, so `server.js`
changes need `./rebuild.sh`. The first card render in the dev server can trigger a
one-time Vite dependency reload unless `optimizeDeps` in `vite.config.js` covers
`openscad-wasm-prebuilt` (it does now; keep it there).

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


<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:6cd5cc61 -->
## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

**Architecture in one line:** issues live in a local Dolt DB; sync uses `refs/dolt/data` on your git remote; `.beads/issues.jsonl` is a passive export. See https://github.com/gastownhall/beads/blob/main/docs/SYNC_CONCEPTS.md for details and anti-patterns.

## Agent Context Profiles

The managed Beads block is task-tracking guidance, not permission to override repository, user, or orchestrator instructions.

- **Conservative (default)**: Use `bd` for task tracking. Do not run git commits, git pushes, or Dolt remote sync unless explicitly asked. At handoff, report changed files, validation, and suggested next commands.
- **Minimal**: Keep tool instruction files as pointers to `bd prime`; use the same conservative git policy unless active instructions say otherwise.
- **Team-maintainer**: Only when the repository explicitly opts in, agents may close beads, run quality gates, commit, and push as part of session close. A current "do not commit" or "do not push" instruction still wins.

## Session Completion

This protocol applies when ending a Beads implementation workflow. It is subordinate to explicit user, repository, and orchestrator instructions.

1. **File issues for remaining work** - Create beads for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **Handle git/sync by active profile**:
   ```bash
   # Conservative/minimal/default: report status and proposed commands; wait for approval.
   git status

   # Team-maintainer opt-in only, unless current instructions forbid it:
   git pull --rebase
   git push
   git status
   ```
5. **Hand off** - Summarize changes, validation, issue status, and any blocked sync/commit/push step

**Critical rules:**
- Explicit user or orchestrator instructions override this Beads block.
- Do not commit or push without clear authority from the active profile or the current user request.
- If a required sync or push is blocked, stop and report the exact command and error.
<!-- END BEADS INTEGRATION -->
