export const OPEN_STATES = [
  { value: 'mostly-full', title: 'Mostly full' },
  { value: 'half', title: 'Half' },
  { value: 'almost-empty', title: 'Almost empty' },
  { value: 'empty', title: 'Empty' }
]

export function isBuySoon(filament) {
  const stock = filament.stock
  if (!stock || filament.noRestock) return false
  if (stock.sealed !== 0) return false
  return stock.open === 'almost-empty' || stock.open === 'empty' || stock.open === null
}

export function isOut(filament) {
  return isBuySoon(filament) && (filament.stock.open === 'empty' || filament.stock.open === null)
}

export function buySoonList(filaments) {
  return filaments
    .filter(isBuySoon)
    .sort((a, b) =>
      (isOut(b) - isOut(a)) ||
      a.brand.localeCompare(b.brand) ||
      a.type.localeCompare(b.type) ||
      a.color.localeCompare(b.color)
    )
}

const OPEN_RANK = { null: 0, 'empty': 1, 'almost-empty': 2, 'half': 3, 'mostly-full': 4 }

export function stockSortKey(filament) {
  const stock = filament.stock
  if (!stock) return -1
  return OPEN_RANK[stock.open] + stock.sealed * 10
}
