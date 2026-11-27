import { createOpenSCAD } from 'openscad-wasm-prebuilt'
import { scadString } from '../composables/useCards.js'

const FONTS_CONF = '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">' +
  '<fontconfig><dir>/fonts</dir><cachedir>/tmp/fc</cachedir></fontconfig>'

// OpenSCAD drops text() and still exits 0 when it can't load a font.
const FONT_ERROR = /Can't get font|Fontconfig error/

// Exported so it can run outside a Worker (e.g. a Node sanity check).
export async function renderStl({ template, fonts, defines }) {
  const log = []
  const capture = (s) => log.push(s)
  const openscad = await createOpenSCAD({ noInitialRun: true, print: capture, printErr: capture })
  const inst = openscad.getInstance()

  inst.FS.mkdir('/fonts')
  for (const [name, bytes] of Object.entries(fonts)) {
    inst.FS.writeFile('/fonts/' + name, new Uint8Array(bytes))
  }
  inst.FS.writeFile('/fonts/fonts.conf', FONTS_CONF)
  inst.FS.writeFile('/card.scad', template)

  const args = ['/card.scad', '--backend=manifold', '-o', '/out.stl']
  for (const [k, v] of Object.entries(defines)) args.push('-D', `${k}=${scadString(v)}`)

  let rc
  try {
    rc = inst.callMain(args)
  } catch (e) {
    log.push(String(e?.message ?? e))
    return { ok: false, code: 'RENDER_FAILED', detail: log.join('\n') }
  }
  const detail = log.join('\n')
  if (FONT_ERROR.test(detail)) return { ok: false, code: 'NO_FONTS', detail }
  if (rc !== 0) return { ok: false, code: 'RENDER_FAILED', detail }

  let stl
  try {
    stl = inst.FS.readFile('/out.stl')
  } catch {
    return { ok: false, code: 'RENDER_FAILED', detail }
  }
  const buf = stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength)
  return { ok: true, stl: buf }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async (e) => {
    let result
    try {
      result = await renderStl(e.data)
    } catch (err) {
      result = { ok: false, code: 'RENDER_FAILED', detail: String(err?.stack ?? err) }
    }
    if (result.ok) self.postMessage(result, [result.stl])
    else self.postMessage(result)
  }
}
