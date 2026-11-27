const FONT_FILES = ['LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf']
const FONT_TYPES = ['font/ttf', 'font/sfnt', 'application/x-font-ttf', 'application/octet-stream']

let worker = null
let template = null
let fonts = null
let queue = Promise.resolve()

function fail(code, message, detail = '') {
  const err = new Error(message)
  err.code = code
  err.detail = detail
  return err
}

async function loadTemplate() {
  if (template !== null) return template
  let res
  try {
    res = await fetch('/api/card-template')
  } catch (e) {
    throw fail('NO_TEMPLATE', 'Card template not available', String(e))
  }
  // A missing host file makes Docker mount a directory, which yields 500, so any non-200 counts.
  if (res.status !== 200) {
    throw fail('NO_TEMPLATE', 'Card template not available', `HTTP ${res.status}: ${await res.text()}`)
  }
  // An old container falls through to /api/:key and returns JSON, not the template.
  if (!(res.headers.get('content-type') || '').includes('text/plain')) {
    throw fail('NO_TEMPLATE', 'Card template not available', `Unexpected content-type: ${res.headers.get('content-type')}`)
  }
  template = await res.text()
  return template
}

async function loadFonts() {
  if (fonts !== null) return fonts
  const loaded = {}
  for (const name of FONT_FILES) {
    let res
    try {
      res = await fetch('/fonts/' + name)
    } catch (e) {
      throw fail('NO_FONTS', `Font ${name} could not be loaded`, String(e))
    }
    if (!res.ok) throw fail('NO_FONTS', `Font ${name} could not be loaded`, `HTTP ${res.status}`)
    const type = res.headers.get('content-type') || ''
    if (!FONT_TYPES.some(t => type.includes(t))) {
      throw fail('NO_FONTS', `Font ${name} could not be loaded`, `Unexpected content-type: ${type}`)
    }
    loaded[name] = await res.arrayBuffer()
  }
  fonts = loaded
  return fonts
}

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('../workers/cardRenderer.js', import.meta.url), { type: 'module' })
  }
  return worker
}

function runWorker(message) {
  const w = getWorker()
  return new Promise((resolve, reject) => {
    w.onmessage = (e) => resolve(e.data)
    w.onerror = (e) => {
      e.preventDefault?.()
      worker = null
      w.terminate()
      reject(fail('RENDER_FAILED', 'Card renderer crashed', e.message || ''))
    }
    w.postMessage(message)
  })
}

export function renderCard({ color, brand, materialType, material }) {
  const job = queue.then(async () => {
    const [tpl, fontData] = await Promise.all([loadTemplate(), loadFonts()])
    const defines = {
      txtColor: color,
      txtBrand: brand,
      txtMaterialType: materialType,
      txtLineMaterial: material,
      material,
      materialColor: color
    }
    const result = await runWorker({ template: tpl, fonts: fontData, defines })
    if (!result.ok) {
      const message = result.code === 'NO_FONTS'
        ? 'Card fonts failed to load, so the text would be missing'
        : 'Card render failed'
      throw fail(result.code, message, result.detail)
    }
    return new Blob([result.stl], { type: 'model/stl' })
  })
  // Keep the queue alive after a failure.
  queue = job.catch(() => {})
  return job
}
