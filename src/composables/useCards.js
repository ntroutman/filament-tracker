const norm = (s) => String(s ?? '').trim().toLowerCase()

export function splitType(type) {
  const words = norm(type).split(/\s+/).filter(Boolean)
  return {
    material: words[0] || '',
    materialType: words.slice(1).join(' ') || 'basic'
  }
}

export function matchesCardRow(filament, row) {
  if (norm(filament.brand) !== norm(row.brand)) return false
  if (norm(filament.color) !== norm(row.color)) return false
  const { material, materialType } = splitType(filament.type)
  return material === norm(row.material) && materialType === (norm(row.material_type) || 'basic')
}

export function cardText(filament) {
  const { material, materialType } = splitType(filament.type)
  return {
    color: String(filament.color ?? '').trim().toUpperCase(),
    brand: String(filament.brand ?? '').trim().toUpperCase(),
    materialType: materialType.toUpperCase(),
    material: material.toUpperCase()
  }
}

export function cardFilename({ brand, material, materialType, color }) {
  const matPart = materialType ? `${material}-${materialType}` : material
  return `${brand}_${matPart}_${color}`.toLowerCase().replace(/[ /]/g, '_') + '.stl'
}

export function scadString(value) {
  return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
}
