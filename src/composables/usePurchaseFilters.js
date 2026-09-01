import { computed, reactive } from 'vue'
import { formatMonthKey } from './useFormatting.js'

export const purchaseFilters = reactive({
  month: null,
  color: null
})

export function toggleMonth(monthKey) {
  purchaseFilters.month = purchaseFilters.month === monthKey ? null : monthKey
}

export function toggleColor(color) {
  purchaseFilters.color = purchaseFilters.color === color ? null : color
}

export function clearFilter(key) {
  purchaseFilters[key] = null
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

  if (purchaseFilters.color) {
    chips.push({
      key: 'color',
      label: purchaseFilters.color
    })
  }

  return chips
})
