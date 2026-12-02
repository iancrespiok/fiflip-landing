import { useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL

const UNIT_LABEL = {
  M2: 'por m²',
  FIXED: 'fijo',
  PERCENT: '%',
  COVERAGE_M2: 'm² por unidad',
}

const GROUP_ORDER = ['GENERAL', 'PINTURA', 'BAÑO', 'COCINA', 'HABITACIÓN', 'TERRAZA', 'FRECUENTES', 'CONFIG']
const GROUP_LABEL = {
  GENERAL: 'General (compartido entre habitaciones)',
  PINTURA: 'Pintura',
  BAÑO: 'Baño',
  COCINA: 'Cocina',
  HABITACIÓN: 'Habitación (también aplica a pasillo o distribuidor)',
  TERRAZA: 'Espacio exterior (patio, balcón, terraza)',
  FRECUENTES: 'Ítems frecuentes de toda la obra (botones de "General" en Generar presupuesto)',
  CONFIG: 'Configuración',
}

export default function AdminBudgetPricingPage({ token, onLogout }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [brands, setBrands] = useState([]) // marcas de referencia por tipo de material (texto libre)

  useEffect(() => {
    fetch(`${API_URL}/api/admin/budget/pricing`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.status === 401) {
          onLogout()
          return []
        }
        return res.ok ? res.json() : []
      })
      .then(setItems)
      .catch(() => setError('No pudimos cargar los precios.'))
      .finally(() => setLoading(false))

    fetch(`${API_URL}/api/admin/budget/brands`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then(setBrands)
      .catch(() => {})
  }, [token, onLogout])

  const updateBrands = (key, value) => {
    setSaved(false)
    setBrands((arr) => arr.map((b) => (b.key === key ? { ...b, brands: value } : b)))
  }

  const updatePrice = (key, value) => {
    setSaved(false)
    setItems((arr) => arr.map((i) => (i.key === key ? { ...i, price: value } : i)))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const res = await fetch(`${API_URL}/api/admin/budget/pricing`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ key: i.key, price: Number(i.price) || 0 })),
        }),
      })
      if (res.status === 401) {
        onLogout()
        return
      }
      if (!res.ok) throw new Error('save failed')
      if (brands.length) {
        const brandsRes = await fetch(`${API_URL}/api/admin/budget/brands`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: brands.map((b) => ({ key: b.key, brands: b.brands })) }),
        })
        if (brandsRes.status === 401) return onLogout()
        if (!brandsRes.ok) throw new Error('save failed')
      }
      setSaved(true)
    } catch {
      setError('No pudimos guardar los precios. Probá de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p style={{ color: 'var(--gray-400)' }}>Cargando…</p>

  const groups = GROUP_ORDER.filter((g) => items.some((i) => i.group === g))

  return (
    <form onSubmit={handleSave} style={{ background: 'var(--white)', border: '2px solid var(--black)', padding: 28 }}>
      <h2 style={{ fontSize: '1.1rem', marginBottom: 8 }}>Precios de la calculadora de presupuesto</h2>
      <p style={{ color: 'var(--gray-700)', fontSize: '0.9rem', marginBottom: 24 }}>
        Estos valores se usan para calcular el presupuesto aproximado en{' '}
        <a href="/presupuesto" target="_blank" rel="noreferrer">
          /presupuesto
        </a>
        . El margen de ganancia se aplica sobre el total de todos los ítems.
      </p>

      {groups.map((group) => (
        <div key={group} style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
            {GROUP_LABEL[group] || group}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items
              .filter((i) => i.group === group)
              .map((i) => (
                <div key={i.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ flex: 1, fontSize: '0.9rem' }}>{i.label}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 220 }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--gray-700)' }}>
                      {i.unit === 'PERCENT' || i.unit === 'COVERAGE_M2' ? '' : '$'}
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={i.price}
                      onChange={(e) => updatePrice(i.key, e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <span style={{ fontSize: '0.75rem', color: 'var(--gray-400)', width: 50 }}>
                      {UNIT_LABEL[i.unit]}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}

      {brands.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
            Marcas de referencia (salen en el PDF del presupuesto)
          </h3>
          <p style={{ color: 'var(--gray-700)', fontSize: '0.85rem', marginBottom: 12 }}>
            Separadas por coma. Salen entre paréntesis en cada tarea que usa ese material, por ejemplo: "Cambio de sanitarios por
            sanitarios nuevos a elección (marcas de referencia: Ferrum, Roca)." Vacío = no se muestra. La aclaración de aberturas sale
            tal cual, sin "marcas de referencia".
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {brands.map((b) => (
              <div key={b.key} className="brand-row">
                <label htmlFor={`brand-${b.key}`} style={{ fontSize: '0.9rem' }}>
                  {b.label}
                </label>
                <input id={`brand-${b.key}`} value={b.brands} maxLength={200} onChange={(e) => updateBrands(b.key, e.target.value)} placeholder="Ej: Ferrum, Roca" />
              </div>
            ))}
          </div>
          <style>{`
            .brand-row { display: grid; grid-template-columns: 1fr 1.4fr; gap: 12px; align-items: center; }
            @media (max-width: 640px) { .brand-row { grid-template-columns: 1fr; gap: 4px; } }
          `}</style>
        </div>
      )}

      {error && <p style={{ color: '#c0392b', fontSize: '0.85rem', marginBottom: 16 }}>{error}</p>}
      {saved && <p style={{ color: '#2e7d32', fontSize: '0.85rem', marginBottom: 16 }}>Precios y marcas guardados.</p>}

      <button type="submit" className="btn" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar precios y marcas'}
      </button>
    </form>
  )
}
