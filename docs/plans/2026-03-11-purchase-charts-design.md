# Purchase Tab Charts Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add 4 visually appealing charts to the Purchases tab using Apache ECharts.

**Architecture:** New `PurchaseCharts.vue` component with 4 ECharts instances, inserted between stat cards and data table in `PurchaseSummary.vue`. All data derived from existing `store.filaments[].purchases[]`.

**Tech Stack:** Vue 3, Vuetify 3, Apache ECharts (echarts + vue-echarts)

---

## Dependencies

- `echarts` + `vue-echarts`

## Layout

Charts sit between the existing stat cards and the data table in a 2x2 grid:

```
[ Stat Cards (existing) ........................... ]
[ Spending Over Time (wide)  ][ Calendar Heatmap   ]
[ Brand Treemap              ][ Color Distribution  ]
[ Data Table (existing) ........................... ]
```

Responsive: stacks to single column on mobile via Vuetify grid (v-row/v-col).

## Charts

### 1. Spending Over Time (area + line)
- X-axis: months
- Bar/area: monthly spend total
- Overlay line: cumulative spend
- Dual Y-axes (monthly left, cumulative right)

### 2. Calendar Heatmap
- GitHub-contribution-style calendar grid
- Color intensity = dollars spent that day
- Shows past 12 months
- Uses ECharts `calendar` coordinate system

### 3. Brand Treemap
- Hierarchy: Brand > Type > Color
- Sized by total spend ($)
- Each brand gets a distinct base color, children are shades

### 4. Color Distribution (donut)
- Each slice colored with filament's actual `hexColor`
- Sized by roll count
- Legend shows filament name + count

## Technical Approach

- New component: `src/components/PurchaseCharts.vue`
- Imported in `PurchaseSummary.vue` between stats row and data table
- All chart data computed from existing `store.filaments[].purchases[]`
- No backend changes needed
- Each chart wrapped in a `v-card` for consistent styling

## Data Shape

Each purchase has: `{ id, date, rolls, price }` nested under a filament with `{ id, brand, type, color, hexColor }`.

---

## Implementation Tasks

### Task 1: Install dependencies

**Step 1: Install echarts and vue-echarts**

Run: `npm install echarts vue-echarts`

**Step 2: Verify install**

Run: `npm ls echarts vue-echarts`
Expected: Both packages listed without errors.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -F - <<'EOF'
feat: add echarts and vue-echarts dependencies

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```

---

### Task 2: Create PurchaseCharts component with Spending Over Time chart

**Files:**
- Create: `src/components/PurchaseCharts.vue`
- Modify: `src/components/PurchaseSummary.vue`

**Step 1: Create `src/components/PurchaseCharts.vue`**

Start with just the first chart (Spending Over Time). The component:
- Imports `VChart` from `vue-echarts` and required echarts modules (register manually to keep bundle small)
- Registers: `BarChart`, `LineChart`, `GridComponent`, `TooltipComponent`, `LegendComponent`
- Computes `monthlyData` from store: group purchases by YYYY-MM, sum price per month, calculate cumulative
- Renders an area bar chart (monthly spend) with cumulative line overlay, dual Y-axes

```vue
<template>
  <v-row class="mb-6">
    <v-col cols="12" md="6">
      <v-card class="pa-4">
        <div class="text-subtitle-2 mb-2">Spending Over Time</div>
        <v-chart :option="spendingOverTimeOption" autoresize style="height: 300px" />
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup>
import { computed } from 'vue'
import { use } from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import { store } from '../stores/filamentStore.js'

use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const allPurchases = computed(() => {
  const purchases = []
  store.filaments.forEach(filament => {
    if (filament.purchases) {
      filament.purchases.forEach(purchase => {
        purchases.push({ ...purchase, filament })
      })
    }
  })
  return purchases
})

const spendingOverTimeOption = computed(() => {
  const monthMap = {}
  allPurchases.value.forEach(p => {
    const month = p.date.substring(0, 7) // YYYY-MM
    monthMap[month] = (monthMap[month] || 0) + p.price
  })

  const months = Object.keys(monthMap).sort()
  const amounts = months.map(m => monthMap[m])
  let cumulative = 0
  const cumulativeAmounts = amounts.map(a => { cumulative += a; return cumulative })

  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Monthly Spend', 'Cumulative'] },
    xAxis: { type: 'category', data: months },
    yAxis: [
      { type: 'value', name: 'Monthly ($)', position: 'left' },
      { type: 'value', name: 'Cumulative ($)', position: 'right' }
    ],
    series: [
      {
        name: 'Monthly Spend',
        type: 'bar',
        data: amounts,
        itemStyle: { color: '#5470c6' },
        emphasis: { focus: 'series' }
      },
      {
        name: 'Cumulative',
        type: 'line',
        yAxisIndex: 1,
        data: cumulativeAmounts,
        smooth: true,
        lineStyle: { width: 2 },
        itemStyle: { color: '#91cc75' }
      }
    ]
  }
})
</script>
```

**Step 2: Add PurchaseCharts to PurchaseSummary.vue**

In `src/components/PurchaseSummary.vue`:
- Add import: `import PurchaseCharts from './PurchaseCharts.vue'`
- Insert `<PurchaseCharts />` between the closing `</v-row>` of stat cards (line 38) and the `<!-- All Purchases Table -->` comment (line 40)

After the edit, lines 38-42 should look like:

```html
    </v-row>

    <PurchaseCharts />

    <!-- All Purchases Table -->
```

**Step 3: Verify visually**

Run: `npm run dev`
Open the Purchases tab. Confirm the Spending Over Time bar+line chart renders with monthly data.

**Step 4: Commit**

```bash
git add src/components/PurchaseCharts.vue src/components/PurchaseSummary.vue
git commit -F - <<'EOF'
feat: add Spending Over Time chart to purchases tab

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```

---

### Task 3: Add Calendar Heatmap chart

**Files:**
- Modify: `src/components/PurchaseCharts.vue`

**Step 1: Register additional echarts modules**

Add to imports and `use()`:
- `HeatmapChart` from `'echarts/charts'`
- `CalendarComponent`, `VisualMapComponent` from `'echarts/components'`

**Step 2: Add calendarHeatmapOption computed**

- Calculate date range: 12 months back from today
- Group purchases by exact date (YYYY-MM-DD), sum price per day
- Build ECharts calendar heatmap config with:
  - `calendar` coordinate: range = [12 months ago, today]
  - `visualMap`: continuous, min 0, max = largest single-day spend, green color gradient
  - `series`: heatmap type on calendar coordinate

```javascript
const calendarHeatmapOption = computed(() => {
  const today = new Date()
  const yearAgo = new Date(today)
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)

  const dateMap = {}
  allPurchases.value.forEach(p => {
    const date = p.date.substring(0, 10)
    dateMap[date] = (dateMap[date] || 0) + p.price
  })

  const data = Object.entries(dateMap).map(([date, value]) => [date, value])
  const maxValue = Math.max(...Object.values(dateMap), 1)

  const formatDate = (d) => d.toISOString().substring(0, 10)

  return {
    tooltip: {
      formatter: (params) => `${params.value[0]}<br/>$${params.value[1].toFixed(2)}`
    },
    visualMap: {
      min: 0,
      max: maxValue,
      type: 'piecewise',
      orient: 'horizontal',
      left: 'center',
      top: 0,
      pieces: [
        { min: 0, max: 0, label: '$0', color: '#ebedf0' },
        { min: 0.01, max: maxValue * 0.25, label: 'Low', color: '#9be9a8' },
        { min: maxValue * 0.25, max: maxValue * 0.5, label: 'Med', color: '#40c463' },
        { min: maxValue * 0.5, max: maxValue * 0.75, label: 'High', color: '#30a14e' },
        { min: maxValue * 0.75, max: maxValue, label: 'Max', color: '#216e39' }
      ]
    },
    calendar: {
      top: 60,
      left: 30,
      right: 10,
      cellSize: ['auto', 15],
      range: [formatDate(yearAgo), formatDate(today)],
      itemStyle: { borderWidth: 3, borderColor: '#fff' },
      yearLabel: { show: false },
      splitLine: { show: false }
    },
    series: [{
      type: 'heatmap',
      coordinateSystem: 'calendar',
      data: data
    }]
  }
})
```

**Step 3: Add chart to template**

Add a second `<v-col>` in the first `<v-row>`:

```html
<v-col cols="12" md="6">
  <v-card class="pa-4">
    <div class="text-subtitle-2 mb-2">Purchase Calendar</div>
    <v-chart :option="calendarHeatmapOption" autoresize style="height: 300px" />
  </v-card>
</v-col>
```

**Step 4: Verify visually**

Reload the Purchases tab. Confirm the GitHub-style calendar heatmap renders next to the spending chart.

**Step 5: Commit**

```bash
git add src/components/PurchaseCharts.vue
git commit -F - <<'EOF'
feat: add calendar heatmap chart to purchases tab

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```

---

### Task 4: Add Brand Treemap chart

**Files:**
- Modify: `src/components/PurchaseCharts.vue`

**Step 1: Register TreemapChart**

Add to imports and `use()`:
- `TreemapChart` from `'echarts/charts'`

**Step 2: Add brandTreemapOption computed**

- Build hierarchy: Brand > Type > Color
- Each node sized by total spend
- Use ECharts built-in color palette for brands

```javascript
const brandTreemapOption = computed(() => {
  const brandMap = {}
  allPurchases.value.forEach(p => {
    const { brand, type, color } = p.filament
    if (!brandMap[brand]) brandMap[brand] = {}
    if (!brandMap[brand][type]) brandMap[brand][type] = {}
    brandMap[brand][type][color] = (brandMap[brand][type][color] || 0) + p.price
  })

  const data = Object.entries(brandMap).map(([brand, types]) => ({
    name: brand,
    children: Object.entries(types).map(([type, colors]) => ({
      name: type,
      children: Object.entries(colors).map(([color, value]) => ({
        name: color,
        value: Math.round(value * 100) / 100
      }))
    }))
  }))

  return {
    tooltip: {
      formatter: (params) => {
        const path = params.treePathInfo.map(n => n.name).filter(Boolean).join(' > ')
        return `${path}<br/>$${params.value.toFixed(2)}`
      }
    },
    series: [{
      type: 'treemap',
      data: data,
      roam: false,
      breadcrumb: { show: true, top: 'bottom' },
      label: { show: true, formatter: '{b}' },
      upperLabel: { show: true, height: 20 },
      levels: [
        { itemStyle: { borderColor: '#555', borderWidth: 3, gapWidth: 3 } },
        { itemStyle: { borderColor: '#aaa', borderWidth: 1, gapWidth: 1 }, upperLabel: { show: true } },
        { itemStyle: { borderColorSaturation: 0.6, gapWidth: 1 }, colorSaturation: [0.35, 0.65] }
      ]
    }]
  }
})
```

**Step 3: Add second row to template with treemap**

Add a new `<v-row>` below the first:

```html
<v-row class="mb-6">
  <v-col cols="12" md="6">
    <v-card class="pa-4">
      <div class="text-subtitle-2 mb-2">Spending by Brand</div>
      <v-chart :option="brandTreemapOption" autoresize style="height: 300px" />
    </v-card>
  </v-col>
</v-row>
```

**Step 4: Verify visually**

Reload. Confirm treemap shows Brand > Type > Color hierarchy with drill-down.

**Step 5: Commit**

```bash
git add src/components/PurchaseCharts.vue
git commit -F - <<'EOF'
feat: add brand treemap chart to purchases tab

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```

---

### Task 5: Add Color Distribution donut chart

**Files:**
- Modify: `src/components/PurchaseCharts.vue`

**Step 1: Register PieChart**

Add to imports and `use()`:
- `PieChart` from `'echarts/charts'`

**Step 2: Add colorDistributionOption computed**

- Group by filament, sum roll count
- Use each filament's `hexColor` as the slice color

```javascript
const colorDistributionOption = computed(() => {
  const filamentRolls = {}
  const filamentColors = {}
  allPurchases.value.forEach(p => {
    const label = `${p.filament.brand} ${p.filament.type} ${p.filament.color}`
    filamentRolls[label] = (filamentRolls[label] || 0) + p.rolls
    filamentColors[label] = p.filament.hexColor || '#999999'
  })

  const data = Object.entries(filamentRolls)
    .map(([name, value]) => ({
      name,
      value,
      itemStyle: { color: filamentColors[name] }
    }))
    .sort((a, b) => b.value - a.value)

  return {
    tooltip: {
      formatter: (params) => `${params.name}<br/>${params.value} rolls (${params.percent}%)`
    },
    legend: {
      type: 'scroll',
      orient: 'vertical',
      right: 10,
      top: 20,
      bottom: 20
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: true,
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 14, fontWeight: 'bold' }
      },
      data: data
    }]
  }
})
```

**Step 3: Add donut chart to the second row**

Add to the existing second `<v-row>`, as a second `<v-col>`:

```html
<v-col cols="12" md="6">
  <v-card class="pa-4">
    <div class="text-subtitle-2 mb-2">Color Distribution</div>
    <v-chart :option="colorDistributionOption" autoresize style="height: 300px" />
  </v-card>
</v-col>
```

**Step 4: Verify visually**

Reload. Confirm donut chart shows filament colors with actual hex colors as slice colors.

**Step 5: Commit**

```bash
git add src/components/PurchaseCharts.vue
git commit -F - <<'EOF'
feat: add color distribution donut chart to purchases tab

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```

---

### Task 6: Final polish and commit

**Files:**
- Modify: `src/components/PurchaseCharts.vue` (if needed)

**Step 1: Visual review**

Open the Purchases tab and check:
- All 4 charts render correctly in 2x2 grid
- Charts are responsive (resize browser window)
- Tooltips work on all charts
- Calendar heatmap shows correct date range
- Treemap drill-down works
- Donut uses actual filament colors

**Step 2: Fix any visual issues found**

**Step 3: Final commit if any changes**

```bash
git add -A
git commit -F - <<'EOF'
chore: polish purchase charts layout and styling

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
EOF
```
