import express from 'express'
import { Level } from 'level'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { readFile } from 'fs/promises'

const __dirname = dirname(fileURLToPath(import.meta.url))

const app = express()
const db = new Level('./data')

app.use(cors())
app.use(express.json())

// Serve built frontend static files
app.use(express.static(join(__dirname, 'dist')))

// Card template is bind-mounted read-only at runtime; never shipped in the repo
app.get('/api/card-template', async (req, res) => {
  const path = process.env.CARD_TEMPLATE_PATH ?? '/app/card-template/filament-card.openscad'
  try {
    const text = await readFile(path, 'utf8')
    res.type('text/plain').send(text)
  } catch (err) {
    if (err.code === 'ENOENT') return res.status(404).json({ error: 'card template not mounted' })
    res.status(500).json({ error: err.message })
  }
})

// Get value by key
app.get('/api/:key', async (req, res) => {
  try {
    const value = await db.get(req.params.key)
    res.json({ value: JSON.parse(value) })
  } catch (err) {
    if (err.code === 'LEVEL_NOT_FOUND') {
      res.json({ value: null })
    } else {
      res.status(500).json({ error: err.message })
    }
  }
})

// Set value by key
app.put('/api/:key', async (req, res) => {
  try {
    await db.put(req.params.key, JSON.stringify(req.body.value))
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Get all keys
app.get('/api', async (req, res) => {
  try {
    const data = {}
    for await (const [key, value] of db.iterator()) {
      data[key] = JSON.parse(value)
    }
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// SPA fallback - serve index.html for all non-API routes
app.get('/{*path}', (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'))
})

app.listen(53721, () => {
  console.log('Server running on http://localhost:53721')
})
