const API_BASE = '/api'

export function useDatabase() {
  const get = async (key) => {
    const response = await fetch(`${API_BASE}/${key}`)
    const data = await response.json()
    return data.value
  }

  const set = async (key, value) => {
    await fetch(`${API_BASE}/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value })
    })
  }

  const getAll = async () => {
    const response = await fetch(API_BASE)
    return await response.json()
  }

  return { get, set, getAll }
}
