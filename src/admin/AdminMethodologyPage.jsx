import { useEffect, useState } from 'react'
import { QUESTIONS, ROOM_TYPES, defaultAltura, formatM2, formatMoney } from '../components/BudgetWizard.jsx'
import { FLOOR_TYPES, PRESETS, tradeLabel } from './budgetModel.js'

const API_URL = import.meta.env.VITE_API_URL

// Medidas del ejemplo de cada tipo de espacio (el alto es el que trae por defecto el editor).
const EXAMPLE_SIZE = {
  BANO: [2, 1.5],
  COCINA: [3, 2.5],
  HABITACION: [4, 3],
  PASILLO: [3, 1.2],
  TERRAZA: [4, 3],
}

const card = { background: 'var(--white)', border: '2px solid var(--black)', padding: 24, marginBottom: 20 }
const muted = { fontSize: '0.85rem', color: 'var(--gray-700)', lineHeight: 1.5 }

function floorM2([largo, ancho]) {
  return largo * ancho
}

function wallM2([largo, ancho], altura) {
  return 2 * (largo + ancho) * altura
}

function n(value) {
  return formatM2(value).toLocaleString('es-AR')
}

// Pestaña "Cómo se calcula": la fórmula de cada ítem y los precios que usa. Las fórmulas vienen del
// backend (el mismo catálogo con que calcula) y los ejemplos los calcula el backend con /breakdown,
// así que lo que se lee acá es exactamente lo que se cobra.
export default function AdminMethodologyPage({ token, onLogout }) {
  const [methodology, setMethodology] = useState(null)
  const [prices, setPrices] = useState({}) // clave → { label, price }
  const [examples, setExamples] = useState(null) // { BANO: [ItemCost], ..., floors: { PVC: ItemCost } }
  const [error, setError] = useState('')

  useEffect(() => {
    const headers = { Authorization: `Bearer ${token}` }
    const getJson = async (path, init) => {
      const res = await fetch(`${API_URL}${path}`, { headers: { ...headers, 'Content-Type': 'application/json' }, ...init })
      if (res.status === 401) {
        onLogout()
        throw new Error('unauthorized')
      }
      if (!res.ok) throw new Error(path)
      return res.json()
    }

    const exampleRooms = [
      ...ROOM_TYPES.map((rt) => ({
        type: rt.key,
        largo: EXAMPLE_SIZE[rt.key][0],
        ancho: EXAMPLE_SIZE[rt.key][1],
        altura: defaultAltura(rt.key),
        itemKeys: (QUESTIONS[rt.key] || []).map((q) => q.key),
      })),
      ...FLOOR_TYPES.map((f) => ({ type: 'HABITACION', largo: 4, ancho: 3, altura: defaultAltura('HABITACION'), itemKeys: ['pisos'], floorType: f.key })),
    ]

    Promise.all([
      getJson('/api/admin/budget/methodology'),
      getJson('/api/admin/budget/pricing'),
      getJson('/api/admin/budget/breakdown', { method: 'POST', body: JSON.stringify({ rooms: exampleRooms }) }),
    ])
      .then(([m, pricing, breakdown]) => {
        setMethodology(m)
        setPrices(Object.fromEntries(pricing.map((p) => [p.key, p])))
        const byType = {}
        ROOM_TYPES.forEach((rt, i) => (byType[rt.key] = breakdown.rooms[i]))
        byType.floors = {}
        FLOOR_TYPES.forEach((f, i) => (byType.floors[f.key] = breakdown.rooms[ROOM_TYPES.length + i][0]))
        setExamples(byType)
      })
      .catch((e) => {
        if (e.message !== 'unauthorized') setError('No pudimos cargar la metodología.')
      })
  }, [token, onLogout])

  if (error) return <p className="form-error">{error}</p>
  if (!methodology || !examples) return <p style={{ color: 'var(--gray-400)' }}>Cargando…</p>

  const price = (key) => prices[key]?.price
  const money = (key) => (price(key) != null ? formatMoney(price(key)) : 'sin precio')
  const margin = price('margin_percent')

  const formulaText = (item) => {
    switch (item.formula) {
      case 'FIXED':
        return 'Monto fijo por ambiente.'
      case 'FLOOR_AREA':
        return 'm² de piso × precio por m².'
      case 'WALL_AREA':
        return 'm² de paredes × precio por m².'
      case 'PAINT':
        return item.includesCeiling
          ? 'm² de paredes + techo → baldes según rendimiento (material) y m² × precio (mano de obra).'
          : 'm² de paredes (sin techo) → baldes según rendimiento (material) y m² × precio (mano de obra).'
      default:
        return item.formula
    }
  }

  const pricesText = (item) => {
    if (item.formula === 'PAINT') {
      return `Baldes: pintura ${money('paint_bucket_price')}, enduido ${money('putty_bucket_price')}, fijador ${money('primer_price')}. M. de obra ${money('paint_labor_m2')} por m².`
    }
    const unit = item.formula === 'FIXED' ? '' : ' por m²'
    return `Material ${money(item.materialKey)}${unit}. M. de obra ${money(item.laborKey)}${unit}.`
  }

  const exampleCell = (cost) =>
    cost ? (
      <>
        <strong>{formatMoney(cost.material + cost.labor)}</strong>
        <br />
        <span style={{ fontSize: '0.75rem', color: 'var(--gray-400)' }}>
          mat. {formatMoney(cost.material)} · M.O. {formatMoney(cost.labor)}
        </span>
      </>
    ) : (
      '—'
    )

  return (
    <div>
      <section style={card}>
        <h2 style={{ fontSize: '1.3rem' }}>Cómo se calcula un presupuesto</h2>
        <p style={{ ...muted, marginTop: 8 }}>
          Todo sale de los valores de la pestaña <strong>Precios</strong>. Si cambiás un precio, cambian las fórmulas y los ejemplos
          de esta página.
        </p>
        <ol style={{ marginTop: 16, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.92rem', lineHeight: 1.5 }}>
          <li>
            <strong>Medidas de cada ambiente.</strong> m² de piso = largo × ancho (también se usa para el techo). m² de paredes = 2 ×
            (largo + ancho) × alto. Por ejemplo, una habitación de 4 × 3 m con 2,6 m de alto tiene {n(12)} m² de piso y {n(wallM2([4, 3], 2.6))} m² de paredes.
          </li>
          <li>
            <strong>Cada ítem marcado</strong> del checklist se cobra con su fórmula (tablas de abajo), con material y mano de obra
            por separado. Cada ítem tiene un rubro, que es lo que arma el resumen por rubro.
          </li>
          <li>
            <strong>Ítems adicionales y frecuentes</strong> (General o de cada ambiente): se cobra el monto que se carga a mano. Los
            frecuentes arrancan con el monto de Precios → Ítems frecuentes, y se pueden cambiar en cada presupuesto.
          </li>
          <li>
            <strong>Costo total</strong> = suma de material + mano de obra de todos los ítems, sin margen.
          </li>
          <li>
            <strong>Precio final</strong> = costo total × (1 + margen %), redondeado a pesos. El margen de cada presupuesto se edita
            en el presupuesto; uno nuevo arranca con el de Precios ({margin != null ? `${margin}%` : 'sin cargar'}).
          </li>
          <li>
            <strong>En dólares</strong>: si el presupuesto tiene cotización, precio final ÷ cotización, redondeado a dólares enteros.
          </li>
          <li>
            <strong>Precio por ambiente</strong> (PDF): el precio final se reparte según el costo de cada ambiente (y General). Cada
            uno se redondea y la diferencia de redondeo va al más caro, así la lista suma exactamente el total.
          </li>
          <li>
            <strong>Presupuestos guardados</strong>: guardan los costos y las marcas con que se calcularon. Si después cambiás Precios,
            no cambian hasta que toques "Recalcular con precios actuales".
          </li>
          <li>
            <strong>Calculadora pública (/presupuesto)</strong>: usa las mismas fórmulas y le suma el margen de Precios a cada
            ambiente, redondeado a pesos.
          </li>
        </ol>
      </section>

      {methodology.rooms.map((room) => {
        const label = ROOM_TYPES.find((rt) => rt.key === room.type)?.label || room.type
        const size = EXAMPLE_SIZE[room.type]
        const altura = defaultAltura(room.type)
        const questionLabel = (key) => QUESTIONS[room.type]?.find((q) => q.key === key)?.label || key
        const costOf = (key) => examples[room.type]?.find((c) => c.key === key)
        // En el orden del checklist del presupuesto.
        const order = (key) => (QUESTIONS[room.type] || []).findIndex((q) => q.key === key)
        const items = [...room.items].sort((a, b) => order(a.key) - order(b.key))
        return (
          <section key={room.type} style={card}>
            <h3 style={{ fontSize: '1.05rem' }}>{label}</h3>
            <p style={{ ...muted, marginTop: 6 }}>
              Ejemplo: {n(size[0])} × {n(size[1])} m, alto {n(altura)} m → {n(floorM2(size))} m² de piso y {n(wallM2(size, altura))} m² de paredes.
              {room.type === 'PASILLO' && ' Usa los mismos precios que Habitación, sin aire ni aberturas.'}
            </p>
            <div className="budget-sheet-wrap">
              <table className="budget-sheet method-sheet">
                <thead>
                  <tr>
                    <th>Ítem</th>
                    <th>Rubro</th>
                    <th>Cómo se calcula</th>
                    <th>Precios que usa</th>
                    <th className="num">Ejemplo</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.key}>
                      <td>{questionLabel(item.key)}</td>
                      <td>{tradeLabel(item.trade)}</td>
                      <td>
                        {formulaText(item)}
                        {item.key === 'pisos' && ' El precio depende del tipo de piso (ver abajo); el ejemplo es cerámico.'}
                      </td>
                      <td>{pricesText(item)}</td>
                      <td className="num">{exampleCell(costOf(item.key))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem' }}>Tipos de piso</h3>
        <p style={{ ...muted, marginTop: 6 }}>
          "Cambiar pisos" se cobra por m² de piso con los precios del tipo elegido en el presupuesto. La calculadora pública siempre
          usa cerámico. Ejemplo: 4 × 3 m = 12 m².
        </p>
        <div className="budget-sheet-wrap">
          <table className="budget-sheet method-sheet">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Precios que usa</th>
                <th className="num">Ejemplo</th>
              </tr>
            </thead>
            <tbody>
              {FLOOR_TYPES.map((f) => (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  <td>{pricesText(methodology.floors[f.key])}</td>
                  <td className="num">{exampleCell(examples.floors[f.key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem' }}>Pintura</h3>
        <p style={{ ...muted, marginTop: 6 }}>
          Los m² pintados son las paredes, más el techo en baño, cocina, habitación y pasillo (en espacios exteriores, solo paredes).
          Con esos m²:
        </p>
        <ul style={{ marginTop: 10, paddingLeft: 20, fontSize: '0.92rem', lineHeight: 1.6 }}>
          <li>
            Baldes de pintura = m² ÷ {methodology.paintBucketCoverageM2}, redondeado para arriba × {money('paint_bucket_price')}.
          </li>
          <li>
            Baldes de enduido = m² ÷ {methodology.puttyBucketCoverageM2}, redondeado para arriba × {money('putty_bucket_price')}.
          </li>
          <li>
            Fijador = m² ÷ {methodology.primerCoverageM2}, redondeado para arriba × {money('primer_price')}.
          </li>
          <li>Mano de obra = m² × {money('paint_labor_m2')}.</li>
        </ul>
        <p style={{ ...muted, marginTop: 10 }}>
          Los rendimientos (m² por balde) están fijos en el sistema según las fichas técnicas; los precios de los baldes se cambian
          en Precios.
        </p>
      </section>

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem' }}>Ítems frecuentes (General)</h3>
        <p style={{ ...muted, marginTop: 6 }}>Monto fijo por obra, que se carga al agregarlo y se puede cambiar en cada presupuesto.</p>
        <div className="budget-sheet-wrap">
          <table className="budget-sheet method-sheet">
            <thead>
              <tr>
                <th>Ítem</th>
                <th>Rubro</th>
                <th>Precios que usa</th>
              </tr>
            </thead>
            <tbody>
              {PRESETS.map((p) => (
                <tr key={p.key}>
                  <td>{p.label}</td>
                  <td>{tradeLabel(p.trade)}</td>
                  <td>
                    Material {money(p.materialKey)}. M. de obra {money(p.laborKey)}.
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <style>{`
        .budget-sheet {
          width: 100%;
          border-collapse: collapse;
          margin-top: 16px;
          font-size: 0.88rem;
        }
        .budget-sheet th {
          text-align: left;
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          padding: 8px 10px;
          border-bottom: 2px solid var(--black);
        }
        .budget-sheet td {
          padding: 9px 10px;
          border-bottom: 1px solid var(--gray-200);
          vertical-align: top;
          line-height: 1.4;
        }
        .budget-sheet .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .budget-sheet-wrap { overflow-x: auto; }
        .method-sheet { min-width: 720px; }
      `}</style>
    </div>
  )
}
