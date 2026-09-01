import { computed, reactive } from 'vue'
import { formatMonthKey } from './useFormatting.js'

export const purchaseFilters = reactive({
  month: null,
  brand: null,
  type: null,
  color: null
})

export function toggleMonth(monthKey) {
  purchaseFilters.month = purchaseFilters.month === monthKey ? null : monthKey
}

// The treemap sets all three at once, so one navigation is one state change.
export function setTreemapPath({ brand, type, color }) {
  purchaseFilters.brand = brand
  purchaseFilters.type = type
  purchaseFilters.color = color
}

export function toggleColor(color) {
  purchaseFilters.color = purchaseFilters.color === color ? null : color
}

export function clearFilter(key) {
  purchaseFilters[key] = null

  if (key === 'brand') {
    purchaseFilters.type = null
    purchaseFilters.color = null
  } else if (key === 'type') {
    purchaseFilters.color = null
  }
}

export function clearAll() {
  Object.keys(purchaseFilters).forEach(key => {
    purchaseFilters[key] = null
  })
}

export const hasActiveFilters = computed(() =>
  Object.values(purchaseFilters).some(value => value !== null)
)

export const activeChips = computed(() => {
  const chips = []

  if (purchaseFilters.month) {
    chips.push({
      key: 'month',
      label: formatMonthKey(purchaseFilters.month)
    })
  }

  if (purchaseFilters.brand) {
    chips.push({ key: 'brand', label: purchaseFilters.brand })
  }

  if (purchaseFilters.type) {
    chips.push({ key: 'type', label: purchaseFilters.type })
  }

  if (purchaseFilters.color) {
    chips.push({ key: 'color', label: purchaseFilters.color })
  }

  return chips
})
