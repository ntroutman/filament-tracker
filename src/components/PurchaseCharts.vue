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
          :style="{ height: calendarChartHeight + 'px' }"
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
import { GridComponent, TooltipComponent, LegendComponent, CalendarComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import { store } from '../stores/filamentStore.js'

use([BarChart, LineChart, HeatmapChart, TreemapChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CalendarComponent, VisualMapComponent, CanvasRenderer])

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

const calendarHeatmapOption = computed(() => {
  if (allPurchases.value.length === 0) return null

  // Group purchases by exact date, sum price per day
  const dailyMap = {}
  const yearsSet = new Set()
  allPurchases.value.forEach(p => {
    const day = p.date ? p.date.substring(0, 10) : null
    if (day) {
      dailyMap[day] = (dailyMap[day] || 0) + p.price
      yearsSet.add(day.substring(0, 4))
    }
  })

  const years = [...yearsSet].sort()
  const calendarHeight = 130
  const calendarGap = 30

  const calendars = years.map((year, i) => ({
    top: 40 + i * (calendarHeight + calendarGap),
    range: year,
    cellSize: ['auto', 15],
    yearLabel: { show: true, position: 'top' },
    splitLine: { show: false },
    itemStyle: { borderWidth: 3, borderColor: '#fff' }
  }))

  const series = years.map((year, i) => ({
    type: 'heatmap',
    coordinateSystem: 'calendar',
    calendarIndex: i,
    data: Object.entries(dailyMap)
      .filter(([date]) => date.startsWith(year))
      .map(([date, total]) => [date, total])
  }))

  return {
    tooltip: {
      formatter: params => `${params.value[0]}<br/>$${params.value[1].toFixed(2)}`
    },
    visualMap: {
      type: 'piecewise',
      orient: 'horizontal',
      left: 'center',
      top: 0,
      pieces: [
        { min: 0, max: 0, label: '$0', color: '#ebedf0' },
        { min: 0.01, max: 25, label: '$0-25', color: '#9be9a8' },
        { min: 25, max: 50, label: '$25-50', color: '#40c463' },
        { min: 50, max: 100, label: '$50-100', color: '#30a14e' },
        { min: 100, label: '$100+', color: '#216e39' }
      ]
    },
    calendar: calendars,
    series: series
  }
})

const calendarChartHeight = computed(() => {
  const yearsSet = new Set()
  allPurchases.value.forEach(p => {
    if (p.date) yearsSet.add(p.date.substring(0, 4))
  })
  const numYears = Math.max(yearsSet.size, 1)
  return 40 + numYears * 160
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

const colorDistributionOption = computed(() => {
  if (allPurchases.value.length === 0) return null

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
</script>
