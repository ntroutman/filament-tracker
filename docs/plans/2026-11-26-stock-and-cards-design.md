# Stock levels and filament cards in the catalog

## Why

The tracker started as a flush-volume tool and is now mostly where Nathaniel
tracks what filament he owns and buys. Two things live outside it today:

- **What's on the shelf.** Purchases say what was bought, not what's left, so
  there's no way to see what's run out, what's plentiful, and what to reorder.
- **Sample cards.** `../filament-cards` holds a CSV of which filaments have a
  printed swatch card and a shell script that renders new cards with OpenSCAD.
  Keeping that list in step with the catalog is manual, and rendering needs a
  local OpenSCAD nightly that isn't currently installed.

This change puts both in the catalog: a rough stock level per filament, a
"Buy soon" list at the top, a card-printed flag, and a button that downloads a
card STL rendered in the browser.

## Goals

- Record per filament: number of sealed rolls, and the state of the open roll
  (mostly full / half / almost empty / empty).
- Show a "Buy soon" section above the catalog table listing filaments that are
  running out, with the ones fully out marked.
- A "don't restock" flag per filament that keeps it out of Buy soon.
- A "card printed" flag per filament, seeded once from
  `../filament-cards/filaments.csv`.
- Generate a card STL from a catalog row and download it, with no local
  OpenSCAD install.

## Non-goals

- Gram-level or percentage tracking of remaining filament.
- Changing stock automatically when a purchase is logged. Purchases and stock
  stay independent; Nathaniel updates sealed counts himself.
- Retiring or changing the `filament-cards` project, its CSV, or its script.
- Printing or slicing from the app. The output is an STL download.
- Rendering on the server.

## Anti-goals

- **Committing `filament-card.openscad` to this repo.** `filament-tracker` is
  public on GitHub and the file's license forbids hosting or distributing it.
  The template is referenced from `../filament-cards`, never copied in.
- **Flooding Buy soon on day one.** None of the 76 existing filaments has
  stock recorded. Unrecorded stock must not read as "out".
- **Cards that silently lose their text.** OpenSCAD drops `text()` without an
  error when no font is available, and still exits 0. A render with missing
  fonts must fail loudly, not download a blank card.

## Constraints

- Vue 3 + Vuetify 3, single module-level `reactive()` store
  (`src/stores/filamentStore.js`), whole `filaments` array saved to LevelDB on
  every change. New state follows that idiom.
- No test runner; verification is `npx vite build` plus clicking through at
  http://localhost:5174 (see `CLAUDE.md`).
- The API runs in Docker; `docker-compose.yml` only bind-mounts `./data`, and the
  image's build context can't see `../filament-cards`.

## Approaches considered

1. **OpenSCAD compiled to WebAssembly, running in the page (chosen).**
   `openscad-wasm-prebuilt@1.2.0` supports the Manifold backend. A spike
   rendered the Bambu ASA Basic Black card in about 1 s in Node's wasm runtime,
   and the result matched the existing native-nightly STL in
   `../filament-cards/output/` (identical bounds, 19,382 vs 19,416 triangles).
   Costs: an ~11 MB JS bundle (loaded only when a card is first rendered), and
   fonts must be shipped and wired into fontconfig by hand.
2. **OpenSCAD on the server**, called from a new endpoint. Rejected: Debian's
   package is the 2021 release (~2 min per card), getting a nightly into an
   arm64 container is fiddly, and every change needs an image rebuild.
3. **Re-implementing the card geometry in JavaScript.** Rejected: it's a
   rewrite of a third-party design whose license forbids derivative works.

Nathaniel picked approach 1 after the spike.

## Design

### Data model

Three new optional fields on each filament object (stored in the existing
`filaments` key, so Export/Import Data carry them with no format change):

```js
{
  // ...existing id, brand, type, color, hexColor, purchases
  stock: { sealed: 2, open: 'half' },  // absent = never recorded
  noRestock: false,
  cardPrinted: true,
}
```

- `stock.sealed`: integer ≥ 0.
- `stock.open`: one of `'mostly-full' | 'half' | 'almost-empty' | 'empty'`, or
  `null` meaning no roll is open.
- `stock` absent means "unknown". Filaments are not migrated to a default:
  unknown is a real state, shown as a dash, and excluded from Buy soon.

New store methods, each ending in `saveToStorage()` like the rest:
`setStock(id, sealed, open)`, `openNextRoll(id)` (sealed − 1, open =
`'mostly-full'`; only when sealed > 0), `setNoRestock(id, bool)`,
`setCardPrinted(id, bool)`. `editFilament` stays as is.

### Buy soon

Computed from the store. A filament is listed when all hold:

- `stock` is recorded,
- `noRestock` is not set,
- `stock.sealed === 0`,
- `stock.open` is `'almost-empty'`, `'empty'`, or `null`.

`'empty'` and `null` are tagged **Out**. The list is sorted by Out first, then
brand/type/color. It renders as a compact card above the existing Browse
Filament card, hidden when empty. Each entry shows the swatch, name, and state,
and clicking an entry opens the filament's existing details dialog (where Add
Purchase already lives).

### Catalog table

New columns, in this order after Color: **Sealed**, **Open roll**, **Card**.
Existing Rolls (total purchased) stays.

- **Sealed**: the count with small −/+ buttons. On a filament with unknown
  stock, − is disabled and + creates `{ sealed: 1, open: null }`.
- **Open roll**: a compact menu with the four states plus "None". A small
  "open next roll" action appears when sealed > 0. Sorting orders by fill level.
  Picking a state on a filament with unknown stock creates
  `{ sealed: 0, open: <state> }`. That's an explicit statement about what's
  on the shelf, so landing in Buy soon from it is correct. *(Builder's call,
  settled in review.)*
- **Card**: a checkmark toggle for `cardPrinted`, plus a download icon that
  opens the card dialog.
- `noRestock` is toggled in the details dialog and shown in the table as a
  muted icon next to the name. Sealed/Open stay editable for those filaments.

### Seeding card flags from filaments.csv

Extend `importCSV`'s header sniffing: a CSV whose headers include `brand`,
`material`, `material_type`, `color`, and `printed` is a card list. For each
row with a non-empty `printed`, find the catalog filament where, all
case-insensitive and trimmed:

- `brand` equals the filament's brand,
- `color` equals the filament's color,
- the filament's type matches `material` + `material_type`, where catalog
  type `"PLA Basic"` ↔ `pla,basic`, and a one-word catalog type (`"PETG"`)
  also matches `material_type` `basic`.

Matched filaments get `cardPrinted: true`. The import never sets it back to
false and never creates filaments. When it finishes, an alert lists the count
matched and every printed row that didn't match, so Nathaniel can tick those
by hand. This runs through the existing Import Data button, so the app never
reads the sibling folder for the CSV.

### Card generation

**Template delivery.** `server.js` gains `GET /api/card-template`, registered
before `/api/:key`. It reads the file at `CARD_TEMPLATE_PATH` (default
`/app/card-template/filament-card.openscad`) and returns it as text, or 404
with a plain message if absent. `docker-compose.yml` bind-mounts
`../filament-cards/filament-card.openscad` read-only at that path and sets
the env var. The Vite dev server already proxies `/api` to the container, so
5174 and 53721 both work once the container is recreated. Nothing in this
repo contains the template.

**Fonts.** Commit `LiberationSans-Regular.ttf` and `LiberationSans-Bold.ttf`
(SIL OFL, with its license text) under `public/fonts/`, taken from Liberation
2.00.1. This is the default font OpenSCAD uses natively, which is why the
spike matched the existing cards.

**Renderer.** A module Web Worker (`src/workers/cardRenderer.js`) imports
`openscad-wasm-prebuilt`. On each request it:

1. creates an OpenSCAD instance (`noInitialRun: true`),
2. writes the two fonts to `/fonts/` and a `/fonts/fonts.conf` containing
   `<dir>/fonts</dir>`; the spike showed OpenSCAD finds this without setting
   `FONTCONFIG_FILE`,
3. writes the template to `/card.scad`,
4. calls `callMain` with `--backend=manifold`, `-o /out.stl`, and `-D` for
   `txtColor`, `txtBrand`, `txtMaterialType`, `txtLineMaterial`, `material`,
   `materialColor` (same mapping as `render-cards.sh`),
5. scans stderr for `Can't get font` or `Fontconfig error`; if found, or exit
   code ≠ 0, or no output file, it fails with the captured stderr,
6. posts the STL bytes back.

The main thread fetches the template and fonts once, caches them, and starts
the worker lazily on the first render, so the 11 MB bundle never loads for
catalog browsing.

**Card dialog.** Opened from the row's download icon. Four editable text
fields, uppercased and prefilled from the filament:

| Card line | Prefill |
|---|---|
| Color | `color` |
| Brand | `brand` |
| Material type | type after the first word, or `BASIC` if none |
| Material | first word of `type` |

A Download STL button renders (spinner, button disabled) and saves the file
as `brand_material-type_color.stl` using `render-cards.sh`'s naming rule
(lowercase; spaces and `/` become `_`). Errors appear inline in the dialog. A
missing template gets its own message pointing at the docker-compose mount.
Downloading doesn't set `cardPrinted`; the dialog offers a "Mark card printed"
checkbox next to the button.

### Rename

The app's visible name becomes **Filament Tracker**: the `<title>` in
`index.html` (currently "Filament Flush Tracker") and the app-bar title in
`src/App.vue` (currently "Filament Flush Volume Tracker"). The npm package
name, repo directory, and Docker service stay as they are.

### Template exposure

`/api/card-template` serves the third-party template to whoever can reach
port 53721. The compose file publishes that port on all interfaces today, and
this design leaves networking alone: the tracker is a personal tool, and
serving the file to its owner's own browser isn't hosting it. If the port is
ever opened beyond Nathaniel's machine, bind it to `127.0.0.1`. *(Claude's
call, raised in review.)*

## Calls left to the builder

- Exact Vuetify components for the −/+ and open-roll menu, and column
  widths.
- Whether the worker reuses one OpenSCAD instance across renders or creates
  one each time. Fresh per render is the safe default since `callMain` isn't
  guaranteed re-entrant.
- Vite config needed to bundle the wasm package into a module worker.
- Sort order of the Open roll column for unknown/none.
