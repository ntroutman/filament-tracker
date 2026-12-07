import { reactive } from 'vue'
import { matchesCardRow } from '../composables/useCards.js'

const API_BASE = '/api'

async function saveToStorage() {
  try {
    await fetch(`${API_BASE}/filaments`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: store.filaments })
    })
    await fetch(`${API_BASE}/flushData`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: store.flushData })
    })
    await fetch(`${API_BASE}/nextSampleId`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: store.nextSampleId })
    })
  } catch (error) {
    console.error('Failed to save to database:', error)
  }
}

const clean = (s) => String(s ?? '').trim()
const sameName = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase()

// Ids are opaque once assigned; brand-type-color is only the starting point.
// Deleted filaments keep their ids, so they still count as taken.
function uniqueFilamentId(filaments, brand, type, color) {
  const base = `${brand}-${type}-${color}`
  const taken = new Set(filaments.map(f => f.id))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

// A repeated id makes every by-id operation hit several filaments at once
// (one delete once removed four). Keep the first and give later ones new ids.
// Flush entries pointing at a repeated id stay with the first filament.
export function dedupeFilamentIds(filaments) {
  const seen = new Set()
  const renamed = []
  for (const f of filaments) {
    if (seen.has(f.id)) {
      const oldId = f.id
      f.id = uniqueFilamentId(filaments, clean(f.brand), clean(f.type), clean(f.color))
      renamed.push({ from: oldId, to: f.id })
    }
    seen.add(f.id)
  }
  return renamed
}

export const store = reactive({
  filaments: [],
  flushData: [],
  nextSampleId: 1,

  get activeFilaments() {
    return this.filaments.filter(f => !f.deletedAt)
  },

  // Flush entries whose filaments are both live; a deleted filament's entries are
  // kept for restore but hidden everywhere else.
  get activeFlushData() {
    const live = new Set(this.activeFilaments.map(f => f.id))
    return this.flushData.filter(f => live.has(f.fromId) && live.has(f.toId))
  },

  findActiveFilament(brand, type, color) {
    return this.activeFilaments.find(f =>
      sameName(f.brand, brand) && sameName(f.type, type) && sameName(f.color, color))
  },

  addFilament(brand, type, color, hexColor = '#000000') {
    brand = clean(brand); type = clean(type); color = clean(color)
    if (!brand || !type || !color) return null
    const id = uniqueFilamentId(this.filaments, brand, type, color)
    this.filaments.push({ id, brand, type, color, hexColor, purchases: [] })
    saveToStorage()
    return id
  },
  
  addPurchase(filamentId, date, rolls, price) {
    const filament = this.getFilamentById(filamentId)
    if (filament) {
      const purchaseId = Date.now().toString()

      // purchases were added after some data was already loaded, migrate in place
      if (!filament.purchases) {
        filament.purchases = []
      }

      filament.purchases.push({ id: purchaseId, date: date, rolls: Number(rolls), price: Number(price) })
      saveToStorage()
      return purchaseId
    }
  },
  
  editPurchase(filamentId, purchaseId, date, rolls, price) {
    const filament = this.getFilamentById(filamentId)
    if (filament && filament.purchases) {
      const purchase = filament.purchases.find(p => p.id === purchaseId)
      if (purchase) {
        purchase.date = date
        purchase.rolls = Number(rolls)
        purchase.price = Number(price)
        saveToStorage()
      }
    }
  },
  
  deletePurchase(filamentId, purchaseId) {
    const filament = this.getFilamentById(filamentId)
    if (filament && filament.purchases) {
      filament.purchases = filament.purchases.filter(p => p.id !== purchaseId)
      saveToStorage()
    }
  },
  
  editFilament(id, brand, type, color, hexColor) {
    const filament = this.getFilamentById(id)
    if (filament) {
      filament.brand = brand
      filament.type = type
      filament.color = color
      filament.hexColor = hexColor
      saveToStorage()
    }
  },

  setStock(id, sealed, open) {
    const filament = this.getFilamentById(id)
    if (filament) {
      filament.stock = { sealed: Math.max(0, Number(sealed)), open }
      saveToStorage()
    }
  },

  openNextRoll(id) {
    const filament = this.getFilamentById(id)
    if (filament && filament.stock && filament.stock.sealed > 0) {
      filament.stock = { sealed: filament.stock.sealed - 1, open: 'mostly-full' }
      saveToStorage()
    }
  },

  setNoRestock(id, value) {
    const filament = this.getFilamentById(id)
    if (filament) {
      filament.noRestock = Boolean(value)
      saveToStorage()
    }
  },

  setCardPrinted(id, value) {
    const filament = this.getFilamentById(id)
    if (filament) {
      filament.cardPrinted = Boolean(value)
      saveToStorage()
    }
  },
  
  // Soft delete: the filament and its flush entries stay in storage and can be restored.
  deleteFilament(id) {
    const filament = this.getFilamentById(id)
    if (filament) {
      filament.deletedAt = new Date().toISOString()
      saveToStorage()
    }
  },

  restoreFilament(id) {
    const filament = this.getFilamentById(id)
    if (filament) {
      delete filament.deletedAt
      saveToStorage()
    }
  },
  
  addFlushData(fromId, toId, volume, retraction = 'Long (18mm)') {
    const sampleId = this.nextSampleId++
    this.flushData.push({ sampleId, fromId, toId, volume: Number(volume), retraction })
    saveToStorage()
    return sampleId
  },
  
  editFlushData(sampleId, fromId, toId, volume, retraction) {
    const flushEntry = this.flushData.find(f => f.sampleId === sampleId)
    if (flushEntry) {
      flushEntry.fromId = fromId
      flushEntry.toId = toId
      flushEntry.volume = Number(volume)
      flushEntry.retraction = retraction
      saveToStorage()
    }
  },
  
  getFilamentById(id) {
    return this.filaments.find(f => f.id === id)
  },
  
  getFlushVolume(fromId, toId) {
    const entry = this.flushData.find(f => f.fromId === fromId && f.toId === toId)
    return entry ? entry.volume : null
  },
  
  exportData() {
    const data = {
      filaments: this.filaments,
      flushData: this.flushData,
      exportDate: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `filament-data-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  },
  
  importCSV(csvText) {
    try {
      const lines = csvText.trim().split(/\r?\n/)
      if (lines.length < 2) return
      
      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''))
      const headerLower = headers.map(h => h.toLowerCase())
      
      const isCardList = ['brand', 'material', 'material_type', 'color', 'printed']
        .every(h => headerLower.includes(h))

      if (isCardList) {
        this.importCardList(lines, headers)
      } else if (headerLower.includes('filament') && headerLower.includes('color')) {
        this.importFilamentTable(lines, headers)
      } else if ((headerLower.includes('sample_id') || headerLower.includes('sample id')) && headerLower.includes('volume')) {
        this.importFlushTable(lines, headers)
      }
      saveToStorage()
    } catch (error) {
      console.error('CSV import error:', error)
      alert('Error importing CSV. Please check the file format.')
    }
  },
  
  importCardList(lines, headers) {
    const keys = headers.map(h => h.toLowerCase())
    let matched = 0
    const unmatched = []
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''))
      const row = {}
      keys.forEach((key, index) => {
        row[key] = values[index] || ''
      })
      if (!row.printed) continue

      const filament = this.filaments.find(f => matchesCardRow(f, row))
      if (filament) {
        filament.cardPrinted = true
        matched++
      } else {
        unmatched.push(`${row.brand} ${row.material} ${row.material_type} ${row.color}`.replace(/\s+/g, ' ').trim())
      }
    }
    alert(`Card list imported\n${matched} matched\n${unmatched.length} unmatched` +
      (unmatched.length ? `:\n${unmatched.join('\n')}` : ''))
    return { matched, unmatched }
  },

  importFilamentTable(lines, headers) {
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''))
      const row = {}
      headers.forEach((header, index) => {
        row[header] = values[index]
      })
      
      const filament = this.parseFilament(row.Filament)
      if (filament) {
        this.addFilamentIfNotExists(
          filament.brand, 
          filament.type, 
          filament.color, 
          row.Color || '#000000'
        )
      }
    }
  },
  
  importFlushTable(lines, headers) {
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''))
      const row = {}
      headers.forEach((header, index) => {
        row[header] = values[index] || ''
      })
      
      // Skip empty rows
      if (!row.TO || !row.FROM || !row.Volume) continue
      
      const toFilament = this.parseFilament(row.TO)
      const fromFilament = this.parseFilament(row.FROM)
      
      if (toFilament && fromFilament) {
        const toId = this.addFilamentIfNotExists(toFilament.brand, toFilament.type, toFilament.color)
        const fromId = this.addFilamentIfNotExists(fromFilament.brand, fromFilament.type, fromFilament.color)
        if (!toId || !fromId) continue
        const sampleId = parseInt(row.sample_id) || this.nextSampleId++
        const volume = parseFloat(row.Volume)
        
        // Only add if volume is valid
        if (!isNaN(volume)) {
          this.flushData.push({ 
            sampleId, 
            fromId, 
            toId, 
            volume, 
            retraction: row.retraction || 'Long (18mm)' 
          })
          // Update nextSampleId to be higher than any imported ID
          if (sampleId >= this.nextSampleId) {
            this.nextSampleId = sampleId + 1
          }
        }
      }
    }
  },
  
  importJSON(jsonText) {
    try {
      const data = JSON.parse(jsonText)
      
      if (data.filaments && Array.isArray(data.filaments)) {
        // Clear existing data and import
        this.filaments.length = 0
        this.flushData.length = 0
        
        // Import filaments
        this.filaments.push(...data.filaments)
        const renamed = dedupeFilamentIds(this.filaments)

        // Import flush data
        if (data.flushData && Array.isArray(data.flushData)) {
          this.flushData.push(...data.flushData)
        }
        
        // Update next sample ID
        if (data.nextSampleId) {
          this.nextSampleId = data.nextSampleId
        } else if (this.flushData.length > 0) {
          // Calculate next ID from existing data
          const maxId = Math.max(...this.flushData.map(f => f.sampleId || 0))
          this.nextSampleId = maxId + 1
        }
        
        saveToStorage()
        
        // Show success message
        alert(`Import successful!\n${this.filaments.length} filaments loaded\n${this.flushData.length} flush entries loaded` +
          (renamed.length ? `\n\n${renamed.length} duplicate ids were renamed:\n` +
            renamed.map(r => `${r.from} → ${r.to}`).join('\n') : ''))
      } else {
        alert('Import failed: Invalid JSON format - missing filaments array')
      }
    } catch (error) {
      console.error('JSON import error:', error)
      alert('Import failed: Invalid JSON file format')
    }
  },
  
  parseFilament(filamentString) {
    if (!filamentString || typeof filamentString !== 'string') return null
    
    const parts = filamentString.trim().split(' ').filter(p => p.length > 0)
    if (parts.length >= 3) {
      return {
        brand: parts[0],
        type: parts[1],
        color: parts.slice(2).join(' ')
      }
    }
    return null
  },
  
  // Returns the id of the live filament with this name, creating it if needed.
  addFilamentIfNotExists(brand, type, color, hexColor = '#000000') {
    brand = clean(brand); type = clean(type); color = clean(color)
    if (!brand || !type || !color) return null
    const existing = this.findActiveFilament(brand, type, color)
    if (existing) return existing.id
    const id = uniqueFilamentId(this.filaments, brand, type, color)
    this.filaments.push({ id, brand, type, color, hexColor, purchases: [] })
    return id
  }
})

// Load saved data on startup
async function loadData() {
  try {
    const [filamentsRes, flushDataRes, nextIdRes] = await Promise.all([
      fetch(`${API_BASE}/filaments`),
      fetch(`${API_BASE}/flushData`),
      fetch(`${API_BASE}/nextSampleId`)
    ])
    
    const filaments = await filamentsRes.json()
    const flushData = await flushDataRes.json()
    const nextSampleId = await nextIdRes.json()
    
    if (filaments.value) {
      const migratedFilaments = filaments.value.map(filament => ({
        ...filament,
        purchases: filament.purchases || []
      }))
      store.filaments.push(...migratedFilaments)
      const renamed = dedupeFilamentIds(store.filaments)
      if (renamed.length) console.warn('Renamed duplicate filament ids (saved on next change):', renamed)
    }
    
    if (flushData.value) {
      store.flushData.push(...flushData.value)
    }
    
    if (nextSampleId.value) {
      store.nextSampleId = nextSampleId.value
    }
  } catch (error) {
    console.log('No existing data found, starting fresh')
  }
}

// Load data when store is created
loadData()
