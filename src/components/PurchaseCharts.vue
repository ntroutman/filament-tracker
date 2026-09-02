<template>
  <v-row class="mb-6">
    <v-col cols="12" md="6">
      <ChartCard
        title="Spending Over Time"
        :option="spendingOverTimeOption"
        clickable
        @chart-click="handleSpendingClick"
      />
    </v-col>
    <v-col cols="12" md="6">
      <ChartCard
        title="Purchase Calendar"
        :option="calendarHeatmapOption"
        clickable
        @chart-click="handleCalendarClick"
      />
    </v-col>
  </v-row>
  <v-row class="mb-6">
    <v-col cols="12" md="6">
      <ChartCard
        title="Spending by Brand"
        :option="brandTreemapOption"
        clickable
        @chart-click="handleTreemapClick"
        @treemap-zoom-to-node="handleTreemapNavigation"
        @treemap-root-to-node="handleTreemapNavigation"
      />
    </v-col>
    <v-col cols="12" md="3">
      <ChartCard
        title="Type Distribution"
        :option="typeDistributionOption"
        clickable
        @chart-click="handleTypeClick"
      />
    </v-col>
    <v-col cols="12" md="3">
      <ChartCard
        title="Color Distribution"
        :option="colorDistributionOption"
        clickable
        @chart-click="handleColorClick"
      />
    </v-col>
  </v-row>
</template>

<script setup>
import { computed } from 'vue'
import { use } from 'echarts/core'
import { BarChart, LineChart, HeatmapChart, TreemapChart, PieChart, CustomChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import ChartCard from './ChartCard.vue'
import { addMonths, allPurchases, filterPurchases, monthKeyOf, monthRange } from '../composables/usePurchases.js'
import { purchaseFilters, setTreemapPath, toggleColor, toggleMonth, toggleType } from '../composables/usePurchaseFilters.js'

use([BarChart, LineChart, HeatmapChart, TreemapChart, PieChart, CustomChart, GridComponent, TooltipComponent, LegendComponent, VisualMapComponent, CanvasRenderer])

const selectedColor = '#c2410c'

// Months of history the spend chart shows. Interim until the range filter (a79.5).
const VISIBLE_MONTHS = 24

const spendingOverTimeOption = computed(() => {
  const purchases = filterPurchases(allPurchases.value, { except: ['month'] })
  if (purchases.length === 0) return null

  // Group by YYYY-MM and sum price
  const monthlyMap = {}
  purchases.forEach(p => {
    const month = monthKeyOf(p)
    if (month) {
      monthlyMap[month] = (monthlyMap[month] || 0) + p.price
    }
  })

  const monthsWithData = Object.keys(monthlyMap).sort()

  // The axis is a continuous timeline, not just the months that have purchases:
  // collapsing empty months makes the spacing between two bars meaningless (this
  // data draws 2018-11 and 2024-04 adjacent, 65 months apart). Window it to the
  // recent past so one old outlier does not flatten everything — a79.5 replaces
  // this fixed window with a real range filter.
  const lastMonth = monthsWithData[monthsWithData.length - 1]
  const windowStart = addMonths(lastMonth, -(VISIBLE_MONTHS - 1))
  const firstMonth = monthsWithData[0] > windowStart ? monthsWithData[0] : windowStart
  const axisMonths = monthRange(firstMonth, lastMonth)

  const monthlySeriesData = axisMonths.map(month => ({
    // null, not 0: leaves the slot empty rather than drawing a zero-height bar.
    value: monthlyMap[month] ?? null,
    ...(month === purchaseFilters.month ? { itemStyle: { color: selectedColor } } : {})
  }))

  // Cumulative stays a lifetime running total, so it must not restart at zero
  // when the window hides earlier purchases.
  let cumulative = monthsWithData
    .filter(month => month < firstMonth)
    .reduce((sum, month) => sum + monthlyMap[month], 0)

  const cumulativeValues = axisMonths.map(month => {
    cumulative += monthlyMap[month] ?? 0
    return cumulative
  })

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      valueFormatter: (value) => `$${Math.round(value)}`
    },
    legend: {
      data: ['Monthly Spend', 'Cumulative']
    },
    xAxis: {
      type: 'category',
      data: axisMonths
    },
    yAxis: [
      {
        type: 'value',
        name: 'Monthly ($)',
        position: 'left',
        axisLabel: {
          formatter: '${value}'
        }
      },
      {
        type: 'value',
        name: 'Cumulative ($)',
        position: 'right',
        axisLabel: {
          formatter: '${value}'
        }
      }
    ],
    series: [
      {
        name: 'Monthly Spend',
        type: 'bar',
        data: monthlySeriesData,
        yAxisIndex: 0
      },
      {
        name: 'Cumulative',
        type: 'line',
        data: cumulativeValues,
        yAxisIndex: 1,
        smooth: true
      }
    ]
  }
})

function handleSpendingClick(params) {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(params.name)) {
    toggleMonth(params.name)
  }
}

function handleCalendarClick(params) {
  const monthKey = params.value?.[4]
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
    toggleMonth(monthKey)
  }
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function interpolateColor(colors, t) {
  t = Math.max(0, Math.min(1, t))
  const idx = t * (colors.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.min(lo + 1, colors.length - 1)
  const f = idx - lo
  const parse = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
  const [r1, g1, b1] = parse(colors[lo])
  const [r2, g2, b2] = parse(colors[hi])
  const r = Math.round(r1 + (r2 - r1) * f)
  const g = Math.round(g1 + (g2 - g1) * f)
  const b = Math.round(b1 + (b2 - b1) * f)
  return `rgb(${r},${g},${b})`
}

const greenRamp = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39']
const blueRamp = ['#ebedf0', '#9ecae1', '#6baed6', '#3182bd', '#08519c']

const calendarHeatmapOption = computed(() => {
  const purchases = filterPurchases(allPurchases.value, { except: ['month'] })
  const selectedMonth = purchaseFilters.month
  if (purchases.length === 0) return null

  const costMap = {}
  const rollsMap = {}
  const yearsSet = new Set()
  purchases.forEach(p => {
    const monthKey = monthKeyOf(p)
    if (!monthKey) return
    const year = monthKey.substring(0, 4)
    const monthIdx = parseInt(monthKey.substring(5, 7), 10) - 1
    yearsSet.add(year)
    const key = `${year}-${monthIdx}`
    costMap[key] = (costMap[key] || 0) + p.price
    rollsMap[key] = (rollsMap[key] || 0) + p.rolls
  })

  const years = [...yearsSet].sort()
  const maxCost = Math.max(...Object.values(costMap), 1)
  const maxRolls = Math.max(...Object.values(rollsMap), 1)

  // data: [monthIdx, yearIdx, cost, rolls, monthKey]
  const data = []
  years.forEach((year, yi) => {
    for (let mi = 0; mi < 12; mi++) {
      const key = `${year}-${mi}`
      const cost = costMap[key] || 0
      const rolls = rollsMap[key] || 0
      const monthKey = `${year}-${String(mi + 1).padStart(2, '0')}`
      if (cost || rolls) data.push([mi, yi, cost, rolls, monthKey])
    }
  })

  return {
    tooltip: {
      formatter: params => {
        const [mi, yi, cost, rolls] = params.value
        return `${months[mi]} ${years[yi]}<br/>$${Math.round(cost)} · ${rolls} roll${rolls !== 1 ? 's' : ''}`
      }
    },
    grid: {
      top: 30,
      left: 60,
      right: 20,
      bottom: 40
    },
    xAxis: {
      type: 'category',
      data: months,
      splitArea: { show: true }
    },
    yAxis: {
      type: 'category',
      data: years,
      splitArea: { show: true }
    },
    graphic: [
      { type: 'text', left: 10, top: 5, style: { text: '◤ Cost', fill: '#30a14e', fontSize: 11 } },
      { type: 'text', left: 80, top: 5, style: { text: '◢ Rolls', fill: '#3182bd', fontSize: 11 } }
    ],
    series: [{
      type: 'custom',
      data: data,
      renderItem: (params, api) => {
        const [mi, yi, cost, rolls, monthKey] = api.value(0) !== undefined
          ? [api.value(0), api.value(1), api.value(2), api.value(3), api.value(4)]
          : [0, 0, 0, 0, null]
        const point = api.coord([mi, yi])
        const size = api.size([1, 1])
        const hw = size[0] / 2 - 1.5
        const hh = size[1] / 2 - 1.5
        const x = point[0]
        const y = point[1]

        const costColor = interpolateColor(greenRamp, cost / maxCost)
        const rollsColor = interpolateColor(blueRamp, rolls / maxRolls)

        const children = []
        if (cost > 0) {
          children.push({
            type: 'polygon',
            shape: { points: [[x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh]] },
            style: { fill: costColor }
          })
        }
        if (rolls > 0) {
          children.push({
            type: 'polygon',
            shape: { points: [[x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]] },
            style: { fill: rollsColor }
          })
        }
        if (monthKey === selectedMonth) {
          children.push({
            type: 'rect',
            shape: { x: x - hw, y: y - hh, width: hw * 2, height: hh * 2 },
            style: { fill: 'transparent', stroke: selectedColor, lineWidth: 3 }
          })
        }

        return { type: 'group', children }
      },
      encode: { x: 0, y: 1, tooltip: [0, 1, 2, 3, 4] }
    }]
  }
})

function setTreemapFilters(path) {
  setTreemapPath({
    brand: path[0] || null,
    type: path[1] || null,
    color: path[2] || null
  })
}

function handleTreemapClick(params) {
  const path = params.treeAncestors?.map(node => node.name).filter(Boolean)
  if (path) setTreemapFilters(path)
}

function handleTreemapNavigation(params) {
  const path = params.targetNode?.getAncestors(true).map(node => node.name).filter(Boolean)
  if (path) setTreemapFilters(path)
}

// Depth of each dimension in the Brand > Type > Color tree.
const TREEMAP_DEPTH = { brand: 0, type: 1, color: 2 }

// Mark only the shallowest nodes that satisfy every active filter, never their
// descendants — selecting a brand outlines the brand tile, not each leaf inside
// it. The depth to mark is the deepest active dimension: type alone marks type
// tiles across every brand, type + color marks just the matching leaves.
// Returns -1 when nothing is selected, and no node sits at depth -1.
function treemapHighlightDepth() {
  return Object.entries(TREEMAP_DEPTH)
    .filter(([key]) => purchaseFilters[key])
    .reduce((deepest, [, depth]) => Math.max(deepest, depth), -1)
}

function treemapNodeMatches(depth, brand, type, color) {
  if (depth !== treemapHighlightDepth()) return false

  return (!purchaseFilters.brand || purchaseFilters.brand === brand) &&
    (!purchaseFilters.type || purchaseFilters.type === type) &&
    (!purchaseFilters.color || purchaseFilters.color === color)
}

const brandTreemapOption = computed(() => {
  const purchases = filterPurchases(allPurchases.value, { except: ['brand', 'type', 'color'] })
  if (purchases.length === 0) return null

  const brandMap = {}
  purchases.forEach(p => {
    const { brand, type, color } = p.filament
    if (!brandMap[brand]) brandMap[brand] = {}
    if (!brandMap[brand][type]) brandMap[brand][type] = {}
    if (!brandMap[brand][type][color]) brandMap[brand][type][color] = { price: 0, rolls: 0 }
    brandMap[brand][type][color].price += p.price
    brandMap[brand][type][color].rolls += p.rolls
  })

  const selectedItemStyle = { borderColor: selectedColor, borderWidth: 2 }
  const data = Object.entries(brandMap).map(([brand, types]) => {
    const typeNodes = Object.entries(types).map(([type, colors]) => {
      const colorNodes = Object.entries(colors).map(([color, { price, rolls }]) => ({
        name: color,
        value: Math.round(price * 100) / 100,
        rolls,
        ...(treemapNodeMatches(2, brand, type, color) ? { itemStyle: selectedItemStyle } : {})
      }))
      return {
        name: type,
        children: colorNodes,
        rolls: colorNodes.reduce((sum, n) => sum + n.rolls, 0),
        ...(treemapNodeMatches(1, brand, type) ? { itemStyle: selectedItemStyle } : {})
      }
    })
    return {
      name: brand,
      children: typeNodes,
      rolls: typeNodes.reduce((sum, n) => sum + n.rolls, 0),
      ...(treemapNodeMatches(0, brand) ? { itemStyle: selectedItemStyle } : {})
    }
  })

  return {
    tooltip: {
      formatter: (params) => {
        const path = params.treeAncestors.map(n => n.name).filter(Boolean).join(' > ')
        const rolls = params.data.rolls ?? data.reduce((sum, n) => sum + n.rolls, 0)
        return `${path}<br/>$${params.value.toFixed(2)} · ${rolls} roll${rolls !== 1 ? 's' : ''}`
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

function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max - min)
  let h
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return [h, s, l]
}

const colorDistributionOption = computed(() => {
  const purchases = filterPurchases(allPurchases.value, { except: ['color'] })
  if (purchases.length === 0) return null

  const colorRolls = {}
  const colorPrice = {}
  const colorHex = {}
  purchases.forEach(p => {
    const color = p.filament.color
    colorRolls[color] = (colorRolls[color] || 0) + p.rolls
    colorPrice[color] = (colorPrice[color] || 0) + p.price
    if (!colorHex[color]) colorHex[color] = p.filament.hexColor || '#999999'
  })

  const data = Object.entries(colorRolls)
    .map(([name, value]) => ({
      name,
      value,
      price: colorPrice[name],
      itemStyle: {
        color: colorHex[name],
        ...(name === purchaseFilters.color ? { borderColor: selectedColor, borderWidth: 4 } : {})
      },
      _hsl: hexToHsl(colorHex[name])
    }))
    .sort((a, b) => {
      const [ah, as, al] = a._hsl
      const [bh, bs, bl] = b._hsl
      if (ah !== bh) return ah - bh
      if (as !== bs) return as - bs
      return al - bl
    })

  return {
    tooltip: {
      formatter: (params) => `${params.name}<br/>$${params.data.price.toFixed(2)} · ${params.value} roll${params.value !== 1 ? 's' : ''} (${params.percent}%)`
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: true,
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 14, fontWeight: 'bold' }
      },
      data: data
    }]
  }
})

function handleColorClick(params) {
  if (params.componentType === 'series' && params.seriesType === 'pie' && typeof params.name === 'string') {
    toggleColor(params.name)
  }
}

// Filament types have no inherent color the way filament colors do, and there are
// more types (10 and growing) than any categorical palette can keep apart. So hue
// carries the FAMILY — every PLA variant is blue, every PETG orange — and the
// variant is read from the label, not the color. Three hues rather than ten also
// clears the strict all-pairs colorblind check in both light and dark.
const TYPE_FAMILY_COLORS = [
  [/^PLA/i, '#2a78d6'],
  [/^PETG/i, '#eb6834'],
  [/^(ASA|ABS)/i, '#1baf7a']
]
const TYPE_FALLBACK_COLOR = '#8a8a85'

function typeFamilyColor(type) {
  const match = TYPE_FAMILY_COLORS.find(([pattern]) => pattern.test(type))
  return match ? match[1] : TYPE_FALLBACK_COLOR
}

const typeDistributionOption = computed(() => {
  const purchases = filterPurchases(allPurchases.value, { except: ['type'] })
  if (purchases.length === 0) return null

  const typeRolls = {}
  const typePrice = {}
  purchases.forEach(p => {
    const type = p.filament.type
    typeRolls[type] = (typeRolls[type] || 0) + p.rolls
    typePrice[type] = (typePrice[type] || 0) + p.price
  })

  // Biggest family first, its variants biggest-first within it, so each family is
  // one contiguous arc. Ordering by family TOTAL rather than by hue keeps a
  // two-roll outlier like ASA from opening the chart.
  const familyRolls = {}
  Object.entries(typeRolls).forEach(([name, value]) => {
    const family = typeFamilyColor(name)
    familyRolls[family] = (familyRolls[family] || 0) + value
  })

  const data = Object.entries(typeRolls)
    .map(([name, value]) => ({ name, value, _color: typeFamilyColor(name) }))
    .sort((a, b) =>
      familyRolls[b._color] - familyRolls[a._color] ||
      a._color.localeCompare(b._color) ||
      b.value - a.value
    )
    .map(({ name, value, _color }) => ({
      name,
      value,
      price: typePrice[name],
      itemStyle: {
        color: _color,
        // A 2px surface-coloured gap keeps same-family neighbours legible as
        // separate slices when they share a hue.
        borderColor: '#fff',
        borderWidth: 2,
        ...(name === purchaseFilters.type ? { borderColor: selectedColor, borderWidth: 4 } : {})
      }
    }))

  return {
    tooltip: {
      formatter: (params) => `${params.name}<br/>$${params.data.price.toFixed(2)} · ${params.value} roll${params.value !== 1 ? 's' : ''} (${params.percent}%)`
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: true,
      // Variant identity comes from the label, since hue only carries the family.
      // The labels double as click targets, which is what makes a one-roll sliver
      // selectable — its arc is under 3 degrees.
      label: { show: true, fontSize: 11, formatter: '{b}' },
      labelLine: { show: true, length: 6, length2: 6 },
      emphasis: {
        label: { fontSize: 13, fontWeight: 'bold' }
      },
      data: data
    }]
  }
})

function handleTypeClick(params) {
  if (params.componentType === 'series' && params.seriesType === 'pie' && typeof params.name === 'string') {
    toggleType(params.name)
  }
}
</script>
