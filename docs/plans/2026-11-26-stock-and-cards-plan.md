# Stock Levels and Filament Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add rough stock tracking, a Buy soon list, card-printed flags and in-browser card STL downloads to the catalog, and rename the app to Filament Tracker.

**Architecture:** New per-filament fields live on the existing `filaments` array in the reactive store. Pure logic (Buy soon rules, CSV matching, card text, filenames) goes in Vue-free modules under `src/composables/`, so it can be checked with `node`. Card STLs come from `openscad-wasm-prebuilt` running in a module Web Worker. The worker gets the `.scad` template from a new server endpoint that reads a read-only bind mount of `../filament-cards`.

**Tech Stack:** Vue 3, Vuetify 3, Vite 7, Express 5 + LevelDB (Docker), openscad-wasm-prebuilt 1.2.0.

**Spec:** `docs/plans/2026-11-26-stock-and-cards-design.md`

## Global Constraints

- The project has no test runner, and none may be added (`CLAUDE.md`). Check pure modules with `node --input-type=module -e '…'`. Check UI with `npx vite build` and then by clicking through at **http://localhost:5174**.
- Never commit `filament-card.openscad` or any copy of it. The repo is public, and the template's license forbids hosting it.
- Never commit anything under `data/`.
- Open-roll states are exactly `'mostly-full' | 'half' | 'almost-empty' | 'empty'`, plus `null` for no open roll.
- A missing `stock` means unknown. Do not migrate existing filaments to a default value.
- The app's visible name is **Filament Tracker**.
- Store mutations end in `saveToStorage()`, following the existing idiom. Table rows in `FilamentCatalog.vue` are copies (`{...filament, totalRolls}`), so every inline edit must call a store method by `id`.
- `server.js` is baked into the Docker image, so changing it needs `./rebuild.sh`. Changing `docker-compose.yml` needs `docker compose up -d`.
- Each commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and is written via `git commit -F -` with a heredoc.

## Review Focus

1. **Unrecorded stock never shows in Buy soon.** None of the 76 existing filaments has `stock`, so on first load Buy soon must be empty. Pinned in Task 2's node check.
2. **Characters in card text that break `-D` arguments.** A color containing `"` or `\` must not break the OpenSCAD command line. Values are escaped, and parentheses and `/` in filenames follow `render-cards.sh` (`teal_(green)`). Pinned in Task 5's node check.
3. **Case and whitespace in the card CSV.** "ESun" vs "eSun", stray spaces, and one-word catalog types like "PETG" must all match. Pinned in Task 5's node check against the real `filaments.csv`.
4. **Template mount missing.** If the container runs without the bind mount, the card dialog says so and points at `docker-compose.yml`; it must not show a generic failure. Pinned in Task 7's browser check.
5. **Fonts missing.** A render that drops its text must fail; it must not download a blank card. Pinned in Task 7's browser check (rename a font file, render, expect an error).

---

### Task 1: Rename to Filament Tracker

**Files:**
- Modify: `index.html:7`
- Modify: `src/App.vue:4`

- [ ] **Step 1:** Change `<title>Filament Flush Tracker</title>` to `<title>Filament Tracker</title>`. Change `<v-app-bar-title>Filament Flush Volume Tracker</v-app-bar-title>` to `<v-app-bar-title>Filament Tracker</v-app-bar-title>`.
- [ ] **Step 2:** Run `grep -rn "Flush Tracker\|Flush Volume Tracker" index.html src`. Expected: no output.
- [ ] **Step 3:** Commit: `chore: rename the app to Filament Tracker`.

### Task 2: Stock model and store methods

**Files:**
- Create: `src/composables/useStock.js` (no Vue imports)
- Modify: `src/stores/filamentStore.js` (new methods after `editFilament`)

**Interfaces:**
- Produces (`useStock.js`):
  - `OPEN_STATES: [{ value: 'mostly-full', title: 'Mostly full' }, { value: 'half', title: 'Half' }, { value: 'almost-empty', title: 'Almost empty' }, { value: 'empty', title: 'Empty' }]`
  - `isBuySoon(filament) -> boolean`: true only when `stock` exists, `!noRestock`, `stock.sealed === 0`, and `stock.open` ∈ {`'almost-empty'`, `'empty'`, `null`}.
  - `isOut(filament) -> boolean`: `isBuySoon` and `stock.open` ∈ {`'empty'`, `null`}.
  - `buySoonList(filaments) -> filament[]`: filtered by `isBuySoon` and sorted with Out first, then brand, type and color using `localeCompare`.
  - `stockSortKey(filament) -> number`: unknown = −1, `null` = 0, `empty` = 1, `almost-empty` = 2, `half` = 3, `mostly-full` = 4, plus `sealed * 10`.
- Produces (store):
  - `setStock(id, sealed, open)`
  - `openNextRoll(id)`: no-op unless `stock.sealed > 0`; then sets sealed − 1 and `open = 'mostly-full'`.
  - `setNoRestock(id, bool)`
  - `setCardPrinted(id, bool)`

- [ ] **Step 1: Write the node check** (run from the repo root):

```bash
node --input-type=module -e '
import { isBuySoon, isOut, buySoonList } from "./src/composables/useStock.js"
const f = (o) => ({ brand: "B", type: "T", color: "C", ...o })
const eq = (a, b, m) => { if (a !== b) { console.error("FAIL", m, a, b); process.exit(1) } }
eq(isBuySoon(f({})), false, "unknown stock")
eq(isBuySoon(f({ stock: { sealed: 0, open: "almost-empty" } })), true, "almost empty")
eq(isBuySoon(f({ stock: { sealed: 1, open: "empty" } })), false, "sealed backup")
eq(isBuySoon(f({ stock: { sealed: 0, open: "half" } })), false, "half")
eq(isBuySoon(f({ stock: { sealed: 0, open: null }, noRestock: true })), false, "noRestock")
eq(isOut(f({ stock: { sealed: 0, open: null } })), true, "none open = out")
eq(isOut(f({ stock: { sealed: 0, open: "almost-empty" } })), false, "almost empty not out")
const l = buySoonList([f({ color: "A", stock: { sealed: 0, open: "almost-empty" } }), f({ color: "Z", stock: { sealed: 0, open: "empty" } })])
eq(l[0].color, "Z", "out sorts first")
console.log("ok")'
```

- [ ] **Step 2:** Run it. Expected: it fails with a module-not-found error.
- [ ] **Step 3:** Implement `useStock.js` per the interface above.
- [ ] **Step 4:** Run it. Expected: `ok`.
- [ ] **Step 5:** Add the four store methods. Each looks up the filament with `getFilamentById`, mutates it, and calls `saveToStorage()`. `setStock` writes `filament.stock = { sealed: Math.max(0, Number(sealed)), open }`.
- [ ] **Step 6:** Run `npx vite build`. Expected: the build succeeds.
- [ ] **Step 7:** Commit: `feat: add stock fields and Buy soon rules`.

### Task 3: Sealed / Open roll columns and don't restock

**Files:**
- Modify: `src/components/FilamentCatalog.vue`

**Interfaces:**
- Consumes: `OPEN_STATES` and `stockSortKey` from Task 2, plus `store.setStock`, `store.openNextRoll` and `store.setNoRestock`.

- [ ] **Step 1:** Add headers after Color, in this order: `{ title: 'Sealed', key: 'sealed' }`, `{ title: 'Open roll', key: 'stockKey' }`. Add `sealed` and `stockKey: stockSortKey(f)` to the mapped rows in `filteredFilaments`.
- [ ] **Step 2:** Add the `item.sealed` slot: −/count/+ buttons. − is disabled when stock is unknown or `sealed === 0`. + on unknown stock calls `setStock(id, 1, null)`; otherwise it calls `setStock(id, sealed + 1, open)`. When stock is unknown, show "—".
- [ ] **Step 3:** Add the `item.stockKey` slot: a `v-menu` listing `OPEN_STATES` plus "None" (`null`). Choosing one on unknown stock calls `setStock(id, 0, value)`; otherwise it keeps `sealed`. Next to it, add an "open next roll" icon button, shown only when `sealed > 0`, that calls `openNextRoll(id)`.
- [ ] **Step 4:** In the details dialog view mode, add a "Don't restock" `v-switch` bound through `store.setNoRestock(detailsData.id, v)`. Copy `noRestock` into `detailsData` in `openDetailsDialog`. In the color cell, show `mdi-cart-off` (muted, tooltip "Don't restock") when it's set.
- [ ] **Step 5:** Run `npx vite build`, then check at http://localhost:5174. Every row shows "—"/"—" at first. Pressing + on one row shows 1 sealed. Choosing Half shows it, and a reload keeps it. Pressing open-next-roll takes sealed from 1 to 0 with open = Mostly full. Sorting by Open roll orders by fill level. Toggling Don't restock shows the icon.
- [ ] **Step 6:** Commit: `feat: edit sealed rolls, open-roll state and don't restock in the catalog`.

### Task 4: Buy soon section

**Files:**
- Create: `src/components/BuySoon.vue`
- Modify: `src/components/FilamentCatalog.vue` (render it above the Browse Filament card)

**Interfaces:**
- Consumes: `buySoonList` and `isOut` from Task 2.
- Produces: `<BuySoon @select="filament => openDetailsDialog(filament)" />`, which emits the store filament object.

- [ ] **Step 1:** Implement `BuySoon.vue`: a `v-card` titled "Buy soon", rendered only when the list is non-empty. Each row shows a swatch (same inline style as the catalog color cell), `brand type color`, the open-state title, and a red "Out" chip when `isOut` is true. Clicking a row emits `select`.
- [ ] **Step 2:** Run `npx vite build`, then check at http://localhost:5174. With no stock recorded, nothing shows. Setting a row to 0 sealed / Almost empty makes it appear. Setting it to Empty or None adds the Out chip and moves it to the top. Turning on Don't restock removes it. Clicking an entry opens its details dialog.
- [ ] **Step 3:** Commit: `feat: show a Buy soon list above the catalog`.

### Task 5: Card-printed flags and filaments.csv import

**Files:**
- Create: `src/composables/useCards.js` (no Vue imports)
- Modify: `src/stores/filamentStore.js` (`importCSV` header sniffing, new `importCardList`)
- Modify: `src/components/FilamentCatalog.vue` (Card column)

**Interfaces:**
- Produces (`useCards.js`):
  - `splitType(type) -> { material, materialType }`: the first whitespace-separated word, and the rest joined with spaces or `'basic'` when empty. Lowercased and trimmed.
  - `matchesCardRow(filament, row) -> boolean`: `row` has `brand`, `material`, `material_type` and `color`. All comparisons are case-insensitive and trimmed, following the spec's rule.
  - `cardText(filament) -> { color, brand, materialType, material }`: uppercased. `materialType` is `'BASIC'` when the type has one word.
  - `cardFilename({ brand, material, materialType, color }) -> string`: implements `render-cards.sh`'s naming as `${brand}_${material}-${materialType}_${color}`, lowercased with spaces and `/` turned into `_`, plus `.stl`.
  - `scadString(value) -> string`: a `"…"`-quoted value with `\` and `"` escaped.
- Produces (store): `importCardList(lines, headers)` sets `cardPrinted = true` on matches and returns `{ matched: number, unmatched: string[] }`, then shows an alert listing both.

- [ ] **Step 1: Write the node check.** It runs against the real CSV and a copy of live catalog data.

```bash
curl -s localhost:53721/api/filaments > /tmp/cat.json && node --input-type=module -e '
import { readFileSync } from "fs"
import { matchesCardRow, cardText, cardFilename, scadString } from "./src/composables/useCards.js"
const eq = (a, b, m) => { if (a !== b) { console.error("FAIL", m, JSON.stringify(a), JSON.stringify(b)); process.exit(1) } }
const cat = JSON.parse(readFileSync("/tmp/cat.json")).value
const [h, ...rows] = readFileSync("../filament-cards/filaments.csv", "utf8").trim().split("\n")
const keys = h.split(",")
const printed = rows.map(r => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v]))).filter(r => r.printed?.trim())
const unmatched = printed.filter(r => !cat.some(f => matchesCardRow(f, r)))
console.log("printed", printed.length, "unmatched", unmatched.length, unmatched.map(r => r.brand + " " + r.color))
eq(matchesCardRow({ brand: "ESun", type: "PLA Plus", color: "Red" }, { brand: "eSun ", material: "pla", material_type: "plus", color: "red" }), true, "case/space")
eq(matchesCardRow({ brand: "Bambu", type: "PETG", color: "Black" }, { brand: "Bambu", material: "petg", material_type: "basic", color: "Black" }), true, "one-word type")
eq(cardText({ brand: "Bambu", type: "PLA Basic", color: "Jade White" }).materialType, "BASIC", "material type")
eq(cardFilename({ brand: "Kingroon", material: "PLA", materialType: "BASIC", color: "Teal (Green)" }), "kingroon_pla-basic_teal_(green).stl", "filename")
eq(scadString("6\" \\ x"), "\"6\\\" \\\\ x\"", "escape")
console.log("ok")'
```

- [ ] **Step 2:** Run it. Expected: it fails with a module-not-found error.
- [ ] **Step 3:** Implement `useCards.js` per the interface above.
- [ ] **Step 4:** Run it. Expected: `ok`, with the unmatched list printed above it. Most of the 64 printed rows should match. Record the unmatched count in the commit message.
- [ ] **Step 5:** In `importCSV`, detect a card list when the lowercased headers include `brand`, `material`, `material_type`, `color` and `printed`. Check for it before the existing branches, and call `importCardList`.
- [ ] **Step 6:** Add a Card column after Open roll (`{ title: 'Card', key: 'cardPrinted' }`). It holds a checkbox-style icon button that calls `store.setCardPrinted(id, !cardPrinted)`, plus a `mdi-download` button that emits nothing yet. Task 7 wires it up.
- [ ] **Step 7:** Run `npx vite build`, then check at http://localhost:5174. Use Import Data on `../filament-cards/filaments.csv`. The alert shows matched/unmatched counts, the matched rows show ✓, and a reload keeps them. Importing again changes nothing and adds no filaments.
- [ ] **Step 8:** Commit: `feat: track card-printed flags and import them from filaments.csv`.

### Task 6: Serve the template and ship fonts

**Files:**
- Modify: `server.js` (new route before `app.get('/api/:key', …)`)
- Modify: `docker-compose.yml`
- Create: `public/fonts/LiberationSans-Regular.ttf`, `public/fonts/LiberationSans-Bold.ttf`, `public/fonts/LICENSE`
- Modify: `.gitignore` (add `*.openscad` and `*.scad` as a guard)

**Interfaces:**
- Produces: `GET /api/card-template` returns `text/plain` with the template, or 404 `{ error: 'card template not mounted' }`.
- Produces: `/fonts/LiberationSans-Regular.ttf` and `/fonts/LiberationSans-Bold.ttf`, served statically.

- [ ] **Step 1:** Copy the two TTFs and `LICENSE` from `/Users/nathaniel.troutman/playspace/openscad/fonts/Liberation-2.00.1/` (the `ttf/` subfolder holds the TTFs).
- [ ] **Step 2:** Add the route. It reads `process.env.CARD_TEMPLATE_PATH ?? '/app/card-template/filament-card.openscad'` with `fs/promises.readFile`; on `ENOENT` it returns 404.
- [ ] **Step 3:** In `docker-compose.yml`, add the volume `- ../filament-cards/filament-card.openscad:/app/card-template/filament-card.openscad:ro` and `environment: [CARD_TEMPLATE_PATH=/app/card-template/filament-card.openscad]`.
- [ ] **Step 4:** Run `./rebuild.sh`, then `curl -s -o /dev/null -w '%{http_code}\n' localhost:53721/api/card-template`. Expected: `200`. Then run `curl -s localhost:53721/api/card-template | head -1`. Expected: it starts with `// Author: GlennovitS 3D`.
- [ ] **Step 5:** Run `git status --short | grep -i scad`. Expected: no output.
- [ ] **Step 6:** Commit: `feat: serve the card template from filament-cards and ship Liberation fonts`.

### Task 7: In-browser renderer and card dialog

**Files:**
- Modify: `package.json` (add the dependency `openscad-wasm-prebuilt@1.2.0`)
- Modify: `vite.config.js` (add `worker: { format: 'es' }`)
- Create: `src/workers/cardRenderer.js`
- Create: `src/composables/useCardRenderer.js`
- Create: `src/components/CardDialog.vue`
- Modify: `src/components/FilamentCatalog.vue` (connect the download button)

**Interfaces:**
- Consumes: `cardText`, `cardFilename` and `scadString` from Task 5. `/api/card-template` and `/fonts/*` from Task 6. `store.setCardPrinted`.
- Produces: `renderCard({ color, brand, materialType, material }) -> Promise<Blob>` (in `useCardRenderer.js`). It rejects with an `Error` whose `code` is `'NO_TEMPLATE' | 'NO_FONTS' | 'RENDER_FAILED'` and whose `detail` holds stderr.
- Worker protocol: in, `{ template: string, fonts: { [name]: ArrayBuffer }, defines: { [k]: string } }`. Out, `{ ok: true, stl: ArrayBuffer }` or `{ ok: false, code, detail }`.

- [ ] **Step 1:** Run `npm i openscad-wasm-prebuilt@1.2.0`, then add the `worker` option to `vite.config.js`.
- [ ] **Step 2:** Implement the worker. It follows the spec's six steps: create a fresh instance per request, write `/fonts` and `fonts.conf` (`<dir>/fonts</dir>`), call `callMain` with `--backend=manifold`, and pass each define as `-D`, `k=` + `scadString(v)`. The defines are `txtColor`, `txtBrand`, `txtMaterialType`, `txtLineMaterial`, `material` and `materialColor`, mapped as in `render-cards.sh`. Fail with `NO_FONTS` when stderr matches `/Can't get font|Fontconfig error/`, and with `RENDER_FAILED` on a non-zero exit or a missing `/out.stl`.
- [ ] **Step 3:** Implement `useCardRenderer.js`. It's a module-level singleton that creates the worker lazily (`new Worker(new URL('../workers/cardRenderer.js', import.meta.url), { type: 'module' })`). It caches the template and fonts after the first successful fetch, and maps a 404 on the template to `NO_TEMPLATE`.
- [ ] **Step 4:** Implement `CardDialog.vue`. Its props are `modelValue` and `filament`. It shows four `v-text-field`s prefilled from `cardText`. The Download STL button shows a spinner and is disabled while rendering. A successful render triggers a download via an object URL named with `cardFilename`. Next to the button, a "Mark card printed" checkbox calls `setCardPrinted`. Errors show in a `v-alert` inside the dialog, and `NO_TEMPLATE` shows the text "Card template not found — check the filament-cards mount in docker-compose.yml".
- [ ] **Step 5:** Run `npx vite build`. Expected: the build succeeds. The wasm chunk is emitted as a separate worker asset, not inside the main bundle.
- [ ] **Step 6:** Check in the browser at http://localhost:5174:
  - The Network tab shows no `openscad` request until the first download.
  - Downloading Bambu ASA Basic Black gives `bambu_asa-basic_black.stl` in about 1–2 s. It has the same bounds as `../filament-cards/output/bambu_asa-basic_black.stl` (use the Python bounds snippet from the spike, or open both in a slicer).
  - Editing the Color field changes the text on the card.
  - Temporarily renaming `public/fonts/LiberationSans-Regular.ttf` produces a font error and no download. Rename it back afterward.
  - With the compose mount commented out (`docker compose up -d`), the error is the template-not-found message. Restore the mount afterward.
- [ ] **Step 7:** Commit: `feat: render filament card STLs in the browser`.

### Task 7b: Move delete into the details dialog

Requested by Nathaniel mid-execution: "delete action should get hidden on the 'view' card only, not out in the open."

**Files:**
- Modify: `src/components/FilamentCatalog.vue`

- [ ] **Step 1:** Remove the `mdi-delete` button from the table's `item.actions` slot. Keep Details and Add Purchase.
- [ ] **Step 2:** In the details dialog, add a "Delete filament" button (`color="error"`, `variant="text"`, `mdi-delete` icon) to `v-card-actions`, rendered only when `!isEditMode`, on the left before the spacer. It calls the existing `confirmDelete(filament)` with the store filament (`store.getFilamentById(detailsData.id)`). After the delete is confirmed, close the details dialog too.
- [ ] **Step 3:** Run `npx vite build`. Expected: the build succeeds. Then check at http://localhost:5174: rows show no trash icon; the dialog in view mode shows Delete, and edit mode does not; confirming the delete removes the filament and closes both dialogs.
- [ ] **Step 4:** Commit: `feat: move filament delete into the details dialog`.

### Task 8: Final check

- [ ] **Step 1:** Run `npx vite build`, then `./rebuild.sh`. On http://localhost:53721, confirm a card download works from the built image.
- [ ] **Step 2:** Run `git log --oneline main..HEAD` (eight commits including the spec) and `git status --short | grep -v '^.. data/'` (nothing from this work left uncommitted).
