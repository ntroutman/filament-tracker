export function formatDate(dateString) {
  const [year, month, day] = dateString.split('-')
  return new Date(year, month - 1, day).toLocaleDateString()
}

// Build from parts: a bare YYYY-MM-DD string parses as UTC and can shift a month.
export function formatMonthKey(monthKey) {
  const [year, month] = monthKey.split('-')
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric'
  })
}

export function getLocalDateString() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function getFilamentSearchText(filament) {
  return `${filament.brand} ${filament.type} ${filament.color}`
}
