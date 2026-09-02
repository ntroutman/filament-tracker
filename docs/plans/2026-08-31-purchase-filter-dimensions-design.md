# Purchase Filter Dimensions

**Goal:** Define the Purchases tab's filter model as four named dimensions —
`month`, `brand`, `type`, `color` — and let clicks on any chart set them.

Clicking is not the feature. The four dimensions are the feature; clicking a chart
is one way to set them. Framing it that way is what makes the treemap and donut fall
out as ordinary consumers rather than special cases.

Builds on the month filter shipped in `feat/purchase-month-filter` (4280421).

## The dimensions

| Key | Values | Set by |
|---|---|---|
| `month` | `YYYY-MM` | Spending Over Time (bar), Purchase Calendar (cell) |
| `brand` | `filament.brand` | Spending by Brand (tile / breadcrumb) |
| `type` | `filament.type` | Spending by Brand, at depth ≥ 2 |
| `color` | `filament.color` | Spending by Brand at depth 3; Color Distribution (slice) |

Filters **intersect**: `month: '2026-03'` + `brand: 'Elegoo'` means purchases that are
both. Nothing is mutually exclusive, and no chart's selection clears another's.

## The self-exemption rule, generalized

A chart never applies the dimensions it is used to *set* — otherwise selecting
collapses the chart to the one element you picked and you can't change your mind.
This already exists as `filterPurchases(purchases, { except: [...] })`; this change
only adds keys to it.

| Chart | Sets | Passes `except` |
|---|---|---|
| Spending Over Time | `month` | `['month']` |
| Purchase Calendar | `month` | `['month']` |
| Spending by Brand | `brand`, `type`, `color` | `['brand', 'type', 'color']` |
| Color Distribution | `color` | `['color']` |
| Stat cards, purchases table | — | `[]` |

Note the treemap exempts `color` and so does the donut, but each still honors the
*other's* non-shared dimensions: the treemap narrows by `month`, the donut narrows by
`month`/`brand`/`type`. So selecting Elegoo does re-shape the donut.

## Zoom navigates; highlight shows selection

Two separate mechanisms, and keeping them separate is the point:

- **Zoom** is navigation. It moves only when *you* click the treemap or its
  breadcrumb. Nothing else ever re-roots it.
- **Highlight** is selection. Any tile matching the active brand/type/color filters
  gets an outline, whichever chart set them.

The treemap keeps `nodeClick: 'zoomToNode'` (the default) so drill-down and the
breadcrumb keep working as they do today. A tile click additionally sets the filters
for the node's path.

Verified in `echarts@6` (`dist/echarts.js`): both a tile click and a breadcrumb click
dispatch actions carrying `targetNode`, and `treemapRootToNode` fires for **both**
directions — drilling in and rolling back out — so one listener catches every
navigation, including a click on `All`.

Depth → keys, read from the click params' `treeAncestors` (`treePathInfo` is the same
data but flagged `@deprecated` in the echarts types; the existing tooltip formatter
uses it):

| Rooted at | Sets |
|---|---|
| `All` | clears `brand`, `type`, `color` |
| `Elegoo` | `brand` |
| `Elegoo › PLA Matte` | `brand`, `type` |
| `Elegoo › PLA Matte › Black` | `brand`, `type`, `color` |

### Why highlight rather than sync the zoom

`color` has two sources — a treemap leaf and a donut slice — and a color rarely maps
to one tile. In the live data, 10 of 48 distinct colors (across 69 purchased
filaments) appear under more than one brand/type path; `Black` appears under 8 (Bambu
PLA Basic, Elegoo PLA Matte, Anycubic PLA Basic, Elegoo PETG Rapid, Bambu ASA, Elegoo
PETG, Tinmorry PETG-GF, Tinmorry PETG-CF).

So "re-root to the node matching the filters" is undefined for the common case.
Highlighting answers it directly instead: selecting Black outlines all 8 Black tiles
in place, showing *where* Black spending went without moving the view. It also means
the view never navigates on its own, so nothing is yanked out from under you.

This removes the zoom-follows-filters watcher, its feedback guard, and the
"unambiguously determines a single node" rule entirely.

### Implementing the highlight

Per-node `itemStyle` overrides its level's. Verified in `dist/echarts.js`: treemap
wires `model.parentModel = levelModel`, putting the level style *above* the node in
the prototype chain, so a node's own `borderColor`/`borderWidth` wins over the
`levels[]` borders the chart already sets.

`brandTreemapOption` builds the `data` tree itself, so tag matching nodes as it
builds: a node matches when every active brand/type/color filter agrees with its own
path. Use the same `#c2410c` as the month selection, at a width that reads against
the existing 1–3px level borders.

A brand tile and its matching descendants can both highlight; that is correct — it
shows the containment.

## Selection affordances

Every selector marks its own selection, so the chips are never the only clue as to
*which* value is active. Use `#c2410c` throughout, matching the shipped month filter.

| Chart | How the selection reads |
|---|---|
| Spending Over Time | selected bar filled `#c2410c` (shipped) |
| Purchase Calendar | 3px outline on the selected cell (shipped) |
| Spending by Brand | outline on every matching tile |
| Color Distribution | outline on the selected slice — **not** a fill, since each slice is deliberately painted its filament's real `hexColor` |

The donut's slices carry real color as data, which is why its selection has to be an
outline. A `#c2410c` fill would destroy the one thing that chart is for.

Give the treemap and donut `cursor: 'pointer'` via the `clickable` prop `ChartCard`
already accepts.

## Chips

`activeChips` grows from one entry to four, in a fixed display order
(`month`, `brand`, `type`, `color`) so chips don't reorder as you click. Each chip
already renders and dismisses generically, so `PurchaseFilterBar.vue` needs no
template change — only the label/order logic in `usePurchaseFilters.js`.

Each chip clears only its own dimension. An earlier draft cascaded — dismissing
`brand` also cleared `type` and `color` — on the grounds that "PLA Matte in any
brand" was not a state the treemap could be *rooted* at. Separating zoom from
highlight removed that constraint: the state is now both drawable (it marks the
PLA Matte tile in every brand) and useful (21 purchases across 4 brands in the
live data, answering "how much PLA Matte do I buy regardless of brand"). Cascading
would discard that answer on a single stray click.

A treemap click is a different gesture and still replaces all three at once,
because it means "the path I just navigated to" — clicking `Elegoo` sets brand and
clears type and color by construction.

## Out of scope

- Persisting filters in the URL hash. Worth doing, but it's a separate concern that
  should cover all four dimensions plus the tab at once.
- A filter UI other than chart clicks (dropdowns, a search box).
- Filtering the other three tabs.

## Verification

No test runner in this project (see `CLAUDE.md`); verification is `npx vite build`
plus clicking through at **http://localhost:5174** (the Vite dev server — port 53721
serves a stale bundle baked into the Docker image).

1. Click a brand tile → chip appears, breadcrumb shows it, that tile is outlined,
   cards/table/donut narrow, treemap keeps all brands, spend chart keeps all months.
2. Drill to a leaf → three chips, and the leaf outlined.
3. Breadcrumb back to `All` → all three chips clear, outlines gone.
4. Click a donut slice for `Black` → color chip, **all 8 Black tiles outlined**, and
   the treemap does **not** navigate. Donut keeps every slice.
5. Combine with a month → both chips, intersection in the table.
6. Dismiss each chip → outlines update, zoom stays exactly where you left it.
7. Dismiss `brand` while `type`/`color` are set → only the brand chip goes; the
   type/color chips stay, and the highlight moves to matching tiles in every brand.
8. Zoom into a brand, then set a color from the donut → the view stays inside that
   brand; only the outlines change.
