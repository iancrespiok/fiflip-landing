// Cotización del dólar para los movimientos en pesos. Hoy: dolarapi.com (la del momento); un día
// anterior: argentinadatos.com (histórico). Si ese día no hubo cotización (fin de semana, feriado), usa
// la del último día hábil anterior. Se toma el valor de venta. Las dos APIs son públicas y sin clave.

export const DOLAR_TYPES = [
  { key: 'oficial', label: 'Oficial' },
  { key: 'blue', label: 'Blue' },
  { key: 'bolsa', label: 'MEP' },
]

const STORAGE_KEY = 'fiflip_dolar_casa'
const cache = new Map()

export function savedDolarType() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return DOLAR_TYPES.some((t) => t.key === value) ? value : 'oficial'
  } catch {
    return 'oficial'
  }
}

export function saveDolarType(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // sin almacenamiento: se vuelve al oficial la próxima vez
  }
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function json(url) {
  const res = await fetch(url)
  if (!res.ok) return null
  return res.json()
}

// { rate, date } con la cotización de venta de ese día (o del último día hábil antes), o null.
export async function fetchDolar(date, type = 'oficial') {
  const day = !date || date >= localToday() ? 'hoy' : date
  const key = `${type}:${day}`
  if (cache.has(key)) return cache.get(key)
  let result = null
  try {
    if (day === 'hoy') {
      const r = await json(`https://dolarapi.com/v1/dolares/${type}`)
      if (r?.venta) result = { rate: r.venta, date: (r.fechaActualizacion || '').slice(0, 10) }
    } else {
      const d = new Date(`${day}T12:00:00`)
      for (let i = 0; i < 7 && !result; i++) {
        const [y, m, dd] = d.toISOString().slice(0, 10).split('-')
        const r = await json(`https://api.argentinadatos.com/v1/cotizaciones/dolares/${type}/${y}/${m}/${dd}`)
        if (r?.venta) result = { rate: r.venta, date: r.fecha }
        d.setDate(d.getDate() - 1)
      }
    }
  } catch {
    result = null
  }
  if (result) cache.set(key, result)
  return result
}
