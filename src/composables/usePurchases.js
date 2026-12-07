import { computed } from 'vue'
import { store } from '../stores/filamentStore.js'
import { purchaseFilters } from './usePurchaseFilters.js'

export const allPurchases = computed(() => {
  const purchases = []
  store.activeFilaments.forEach(filament => {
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

export function monthKeyOf(purchase) {
  return purchase.date?.substring(0, 7) || null
}

// Month arithmetic on 'YYYY-MM' strings, done on the parts. Going through Date
// would reintroduce the UTC-parsing shift formatMonthKey exists to avoid.
export function addMonths(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number)
  const total = year * 12 + (month - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

// Every month from `from` to `to` inclusive, so a chart axis can be a real
// timeline instead of only the months that happen to have data.
export function monthRange(from, to) {
  const months = []
  for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m)
  return months
}

// A chart used to select a month passes except: ['month'] so it keeps showing
// every month; otherwise selecting one would leave nothing left to click.
export function filterPurchases(purchases, { except = [] } = {}) {
  return purchases.filter(purchase => {
    if (!except.includes('month') && purchaseFilters.month && monthKeyOf(purchase) !== purchaseFilters.month) {
      return false
    }
    if (!except.includes('brand') && purchaseFilters.brand && purchase.filament.brand !== purchaseFilters.brand) {
      return false
    }
    if (!except.includes('type') && purchaseFilters.type && purchase.filament.type !== purchaseFilters.type) {
      return false
    }
    if (!except.includes('color') && purchaseFilters.color && purchase.filament.color !== purchaseFilters.color) {
      return false
    }

    return true
  })
}
