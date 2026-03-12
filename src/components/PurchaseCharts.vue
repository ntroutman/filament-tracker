<template>
  <v-row class="mb-6">
    <v-col cols="12" md="6">
      <v-card class="pa-4" subtitle="Spending Over Time">
        <v-chart
          v-if="spendingOverTimeOption"
          :option="spendingOverTimeOption"
          style="height: 300px"
          autoresize
        />
        <v-alert v-else type="info" variant="tonal" class="mt-2">
          No purchase data available for chart.
        </v-alert>
      </v-card>
    </v-col>
    <v-col cols="12" md="6">
      <v-card class="pa-4" subtitle="Purchase Calendar">
        <v-chart
          v-if="calendarHeatmapOption"
          :option="calendarHeatmapOption"
          style="height: 300px"
          autoresize
        />
      </v-card>
    </v-col>
  </v-row>
  <v-row class="mb-6">
    <v-col cols="12" md="6">
      <v-card class="pa-4" subtitle="Spending by Brand">
        <v-chart
          v-if="brandTreemapOption"
          :option="brandTreemapOption"
          style="height: 300px"
          autoresize
        />
      </v-card>
    </v-col>
    <v-col cols="12" md="6">
      <v-card class="pa-4" subtitle="Color Distribution">
        <v-chart
          v-if="colorDistributionOption"
          :option="colorDistributionOption"
          style="height: 300px"
          autoresize
        />
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup>
import { computed } from 'vue'
import { use } from 'echarts/core'
import { BarChart, LineChart, HeatmapChart, TreemapChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import { store } from '../stores/filamentStore.js'

use([BarChart, LineChart, HeatmapChart, TreemapChart, PieChart, GridComponent, TooltipComponent, LegendComponent, VisualMapComponent, CanvasRenderer])

const allPurchases = computed(() => {
  const purchases = []
  store.filaments.forEach(filament => {
    if (filament.purchases) {
      filament.purchases.forEach(purchase => {
        purchases.push({
          ...purchase,
          filament
        })
      })
    }
  })
  return purchases
})

const spendingOverTimeOption = computed(() => {
  if (allPurchases.value.length === 0) return null

  // Group by YYYY-MM and sum price
  const monthlyMap = {}
  allPurchases.value.forEach(p => {
    const month = p.date ? p.date.substring(0, 7) : null
    if (month) {
      monthlyMap[month] = (monthlyMap[month] || 0) + p.price
    }
  })

  const sortedMonths = Object.keys(monthlyMap).sort()
  const monthlyValues = sortedMonths.map(m => monthlyMap[m])

  // Calculate cumulative running total
  let cumulative = 0
  const cumulativeValues = monthlyValues.map(v => {
    cumulative += v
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
      data: sortedMonths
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
        data: monthlyValues,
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

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const calendarHeatmapOption = computed(() => {
  if (allPurchases.value.length === 0) return null

  // Group purchases by year+month, sum price
  const monthlyMap = {}
  const yearsSet = new Set()
  allPurchases.value.forEach(p => {
    if (!p.date) return
    const year = p.date.substring(0, 4)
    const monthIdx = parseInt(p.date.substring(5, 7), 10) - 1
    yearsSet.add(year)
    const key = `${year}-${monthIdx}`
    monthlyMap[key] = (monthlyMap[key] || 0) + p.price
  })

  const years = [...yearsSet].sort()

  // ECharts heatmap data: [monthIdx, yearIdx, value]
  const data = []
  years.forEach((year, yi) => {
    for (let mi = 0; mi < 12; mi++) {
      const val = monthlyMap[`${year}-${mi}`]
      if (val) data.push([mi, yi, val])
    }
  })

  const maxVal = Math.max(...data.map(d => d[2]), 1)

  return {
    tooltip: {
      formatter: params => `${months[params.value[0]]} ${years[params.value[1]]}<br/>$${Math.round(params.value[2])}`
    },
    grid: {
      top: 10,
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
    visualMap: {
      min: 0,
      max: maxVal,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      show: false,
      inRange: {
        color: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39']
      }
    },
    series: [{
      type: 'heatmap',
      data: data,
      itemStyle: { borderColor: '#fff', borderWidth: 3 },
      emphasis: {
        itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' }
      }
    }]
  }
})

const brandTreemapOption = computed(() => {
  if (allPurchases.value.length === 0) return null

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
  if (allPurchases.value.length === 0) return null

  const colorRolls = {}
  const colorHex = {}
  allPurchases.value.forEach(p => {
    const color = p.filament.color
    colorRolls[color] = (colorRolls[color] || 0) + p.rolls
    if (!colorHex[color]) colorHex[color] = p.filament.hexColor || '#999999'
  })

  const data = Object.entries(colorRolls)
    .map(([name, value]) => ({
      name,
      value,
      itemStyle: { color: colorHex[name] },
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
      formatter: (params) => `${params.name}<br/>${params.value} rolls (${params.percent}%)`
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
</script>
