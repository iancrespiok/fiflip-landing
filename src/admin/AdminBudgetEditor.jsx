import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_NAME_PLACEHOLDER,
  NAME_PLACEHOLDERS,
  QUESTIONS,
  ROOM_TYPES,
  defaultAltura,
  formatM2,
  formatMoney,
  roomFloorM2,
} from '../components/BudgetWizard.jsx'
import {
  TRADES,
  calcKey,
  checkedKeys,
  FLOOR_TYPES,
  floorType,
  brandsMap,
  withCurrentBrands,
  formatFinalPrice,
  formatPlacePrice,
  isRoomComplete,
  newExtra,
  newId,
  newRoom,
  PRESETS,
  placePrices,
  placeTitle,
  presetExtra,
  summarize,
  tradeLabel,
} from './budgetModel.js'
import { downloadBudgetPdf } from './budgetPdf.js'
import ConfirmButton from './ConfirmButton.jsx'
import MoneyInput from './MoneyInput.jsx'

const API_URL = import.meta.env.VITE_API_URL
const MAX_ROOMS = 20

const card = { background: 'var(--white)', border: '2px solid var(--black)', padding: 24, marginBottom: 20 }
const smallLabel = { fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }

// Todo el presupuesto en una sola vista: datos del cliente, ítems generales, cada habitación con su
// checklist e ítems adicionales, y abajo el resumen por rubro. El costo del checklist lo calcula el
// backend (/breakdown) cada vez que cambian las habitaciones; los ítems adicionales se cargan a mano.
export default function AdminBudgetEditor({ token, onUnauthorized, budget, onSaved, onClose }) {
  const [id, setId] = useState(budget?.id ?? null)
  const [data, setData] = useState(budget.data)
  const [savedJson, setSavedJson] = useState(budget.id ? JSON.stringify(budget.data) : null)
  const [calcState, setCalcState] = useState('idle') // idle | calculating | error
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }
  const [pdfBusy, setPdfBusy] = useState(false)
  const [prices, setPrices] = useState(null) // { clave: precio } de la pestaña "Precios"
  const [currentBrands, setCurrentBrands] = useState(null) // marcas de referencia actuales de "Precios"

  const authHeaders = { Authorization: `Bearer ${token}` }
  const update = (patch) => setData((d) => ({ ...d, ...patch }))
  const updateRoom = (roomId, patch) =>
    setData((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)) }))

  // Precios de la pestaña "Precios": el costo de los ítems frecuentes y el margen con que arranca un
  // presupuesto nuevo (uno guardado conserva el suyo).
  useEffect(() => {
    fetch(`${API_URL}/api/admin/budget/pricing`, { headers: authHeaders })
      .then((res) => (res.ok ? res.json() : []))
      .then((items) => {
        setPrices(Object.fromEntries(items.map((i) => [i.key, i.price])))
        const margin = items.find((i) => i.key === 'margin_percent')
        if (margin) setData((d) => (d.marginPercent === '' ? { ...d, marginPercent: String(margin.price) } : d))
      })
      .catch(() => setPrices({}))

    // Como los precios, las marcas quedan guardadas con el presupuesto: uno nuevo toma las actuales y
    // uno guardado conserva las suyas hasta "Recalcular con precios actuales".
    fetch(`${API_URL}/api/admin/budget/brands`, { headers: authHeaders })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        const brands = brandsMap(list)
        setCurrentBrands(brands)
        if (!budget.id) setData((d) => (d.brands ? d : { ...d, brands }))
      })
      .catch(() => setCurrentBrands({}))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const key = calcKey(data.rooms)
  const stale = key !== data.breakdownKey

  // Recalcula el checklist cuando cambian las habitaciones (con una pausa para no pedirlo en cada tecla).
  useEffect(() => {
    if (!stale) return
    const complete = data.rooms.filter(isRoomComplete)
    if (complete.length === 0) {
      update({ breakdown: { byRoom: {} }, breakdownKey: key })
      return
    }
    let cancelled = false
    setCalcState('calculating')
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/budget/breakdown`, {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rooms: complete.map((r) => ({
              type: r.type,
              largo: Number(r.largo),
              ancho: Number(r.ancho),
              altura: Number(r.altura),
              itemKeys: checkedKeys(r),
              floorType: floorType(r),
            })),
          }),
        })
        if (res.status === 401) return onUnauthorized()
        if (!res.ok) throw new Error('breakdown failed')
        const result = await res.json()
        if (cancelled) return
        const byRoom = {}
        complete.forEach((r, i) => (byRoom[r.id] = result.rooms[i] || []))
        update({ breakdown: { byRoom }, breakdownKey: key })
        setCalcState('idle')
      } catch {
        if (!cancelled) setCalcState('error')
      }
    }, 450)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key, stale]) // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useMemo(() => summarize(data), [data])
  const dirty = JSON.stringify(data) !== savedJson
  const ready = !stale && calcState !== 'calculating'
  const canSave = ready && data.clientName.trim() !== ''

  const addRoom = () => setData((d) => ({ ...d, rooms: [...d.rooms, newRoom()] }))
  const duplicateRoom = (room) =>
    setData((d) => {
      const copy = { ...room, id: newId(), nombre: room.nombre ? `${room.nombre} (copia)` : '', extras: room.extras.map((x) => ({ ...x, id: newId() })) }
      const index = d.rooms.findIndex((r) => r.id === room.id)
      return { ...d, rooms: [...d.rooms.slice(0, index + 1), copy, ...d.rooms.slice(index + 1)] }
    })
  const removeRoom = (room) => setData((d) => ({ ...d, rooms: d.rooms.filter((r) => r.id !== room.id) }))

  // Las marcas que el presupuesto no tenía cargadas (guardado antes de que existieran, o vacías en
  // ese momento) se toman de las actuales.
  const withBrands = (d) => ({ ...d, brands: withCurrentBrands(d.brands, currentBrands) })

  const save = async () => {
    setMessage(null)
    setSaving(true)
    const full = withBrands(data)
    try {
      const res = await fetch(`${API_URL}/api/admin/budgets${id ? `/${id}` : ''}`, {
        method: id ? 'PUT' : 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: data.clientName.trim(),
          priceTotal: summary.price,
          usdRate: Number(data.usdRate) > 0 ? Number(data.usdRate) : null,
          data: JSON.stringify(full),
        }),
      })
      if (res.status === 401) return onUnauthorized()
      if (!res.ok) throw new Error('save failed')
      const saved = await res.json()
      setId(saved.id)
      setData(full)
      setSavedJson(JSON.stringify(full))
      setMessage({ type: 'ok', text: 'Presupuesto guardado.' })
      onSaved()
    } catch {
      setMessage({ type: 'error', text: 'No pudimos guardar el presupuesto. Probá de nuevo.' })
    } finally {
      setSaving(false)
    }
  }

  const downloadPdf = async () => {
    setPdfBusy(true)
    try {
      await downloadBudgetPdf(withBrands(data))
    } catch {
      setMessage({ type: 'error', text: 'No pudimos generar el PDF.' })
    } finally {
      setPdfBusy(false)
    }
  }


  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <ConfirmButton
          label="← Presupuestos"
          question="Hay cambios sin guardar. ¿Salir igual?"
          skipConfirm={!dirty}
          onConfirm={onClose}
          style={{ padding: '16px 30px', fontSize: '0.95rem' }}
        />
        <p style={{ fontSize: '0.85rem', color: 'var(--gray-700)' }}>
          {calcState === 'calculating' ? 'Calculando…' : dirty ? 'Cambios sin guardar' : id ? 'Guardado ✓' : 'Nuevo presupuesto'}
        </p>
      </div>

      <section style={card}>
        <h2 style={{ fontSize: '1.3rem', marginBottom: 18 }}>{id ? 'Editar presupuesto' : 'Nuevo presupuesto'}</h2>
        <div className="budget-data-grid">
          <div className="field">
            <label htmlFor="b-client">Cliente</label>
            <input id="b-client" value={data.clientName} onChange={(e) => update({ clientName: e.target.value })} placeholder="Ej: Meli" maxLength={120} />
          </div>
          <div className="field">
            <label htmlFor="b-weeks">Duración (semanas)</label>
            <input id="b-weeks" type="number" min="1" value={data.durationWeeks} onChange={(e) => update({ durationWeeks: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="b-margin">Margen (%)</label>
            <input id="b-margin" type="number" min="0" step="0.1" value={data.marginPercent} onChange={(e) => update({ marginPercent: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="b-usd">Cotización (ARS por USD)</label>
            <MoneyInput id="b-usd" value={data.usdRate} onChange={(v) => update({ usdRate: v })} placeholder="Vacío = precio en pesos" />
          </div>
        </div>
      </section>

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem' }}>General (toda la propiedad)</h3>
        <p style={{ marginTop: 6, fontSize: '0.85rem', color: 'var(--gray-700)' }}>
          Trabajos que no son de un ambiente puntual: plomería, tablero eléctrico, zócalos, arreglo de puertas…
        </p>
        <div style={{ marginTop: 16 }}>
          <p style={smallLabel}>Frecuentes</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            {PRESETS.map((p) => {
              const added = data.generalItems.some((x) => x.preset === p.key)
              return (
                <button
                  key={p.key}
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '8px 12px', fontSize: '0.72rem' }}
                  disabled={added || !prices}
                  title={p.description}
                  onClick={() => update({ generalItems: [...data.generalItems, presetExtra(p, prices)] })}
                >
                  {added ? `✓ ${p.label}` : `+ ${p.label}`}
                </button>
              )
            })}
          </div>
        </div>
        <ExtraItems items={data.generalItems} onChange={(generalItems) => update({ generalItems })} />
      </section>

      {data.rooms.map((room, index) => (
        <RoomCard
          key={room.id}
          room={room}
          index={index}
          items={data.breakdown?.byRoom?.[room.id] || []}
          onChange={(patch) => updateRoom(room.id, patch)}
          onDuplicate={data.rooms.length < MAX_ROOMS ? () => duplicateRoom(room) : null}
          onRemove={() => removeRoom(room)}
        />
      ))}

      {data.rooms.length === 0 && (
        <p style={{ ...card, color: 'var(--gray-700)', fontSize: '0.9rem' }}>No hay habitaciones. Agregá una o dejá solo los ítems generales.</p>
      )}

      <button className="btn btn-outline" style={{ width: '100%', marginBottom: 20 }} onClick={addRoom} disabled={data.rooms.length >= MAX_ROOMS}>
        + Agregar habitación
      </button>

      <section style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '1.05rem' }}>Resumen por rubro</h3>
          <button
            className="btn btn-outline"
            style={{ padding: '8px 14px', fontSize: '0.75rem' }}
            onClick={() => update({ breakdownKey: null, brands: currentBrands ?? data.brands })}
            disabled={calcState === 'calculating'}
            title="Vuelve a calcular el checklist con los precios actuales de la pestaña Precios y toma las marcas de referencia actuales"
          >
            Recalcular con precios actuales
          </button>
        </div>
        {calcState === 'error' && (
          <p className="form-error" style={{ marginTop: 14 }}>
            No pudimos calcular el checklist.{' '}
            <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => update({ breakdownKey: null })}>
              Reintentar
            </button>
          </p>
        )}
        <TradeSheet summary={summary} />
        <PlaceSheet data={data} summary={summary} />
        <details style={{ marginTop: 20 }}>
          <summary style={{ cursor: 'pointer', ...smallLabel }}>Detalle de cada ítem ({summary.lines.length})</summary>
          <LineSheet lines={summary.lines} />
        </details>
      </section>

      <div className="budget-actions">
        <div>
          <p style={{ ...smallLabel, color: 'var(--gray-700)' }}>Precio final</p>
          <p style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.6rem' }}>{formatFinalPrice(summary)}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={downloadPdf} disabled={!ready || !data.clientName.trim() || pdfBusy}>
            {pdfBusy ? 'Generando…' : 'Descargar PDF'}
          </button>
          <button className="btn" onClick={save} disabled={!canSave || saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
      {!data.clientName.trim() && <p style={{ marginTop: 10, fontSize: '0.85rem', color: 'var(--gray-700)' }}>Poné el nombre del cliente para guardar o descargar el PDF.</p>}
      {message && (
        <p className={message.type === 'error' ? 'form-error' : ''} style={{ marginTop: 12, fontSize: '0.9rem', fontWeight: 600 }} role="status">
          {message.text}
        </p>
      )}

      <style>{`
        .budget-data-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1.4fr;
          gap: 16px;
        }
        .budget-checklist {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px 24px;
        }
        .budget-checklist label {
          display: flex;
          gap: 10px;
          align-items: flex-start;
          cursor: pointer;
          font-size: 0.9rem;
          line-height: 1.35;
        }
        .budget-checklist input { width: 18px; height: 18px; flex-shrink: 0; }
        .budget-extra {
          display: grid;
          grid-template-columns: 1fr 170px 110px 110px 36px;
          gap: 8px;
          align-items: end;
        }
        .budget-extra input, .budget-extra select { padding: 10px 12px; font-size: 0.9rem; }
        .budget-sheet {
          width: 100%;
          border-collapse: collapse;
          margin-top: 16px;
          font-size: 0.9rem;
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
        }
        .budget-sheet .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .budget-sheet tfoot td { border-bottom: none; font-weight: 700; }
        .budget-sheet tfoot tr:first-child td { border-top: 2px solid var(--black); }
        .budget-sheet .price-row td { font-family: 'Archivo Black', sans-serif; font-size: 1.05rem; background: var(--black); color: var(--white); }
        .budget-sheet-wrap { overflow-x: auto; }
        .budget-actions {
          position: sticky;
          bottom: 0;
          z-index: 5;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          background: var(--white);
          border: 2px solid var(--black);
          padding: 16px 24px;
        }
        @media (max-width: 760px) {
          .budget-data-grid { grid-template-columns: 1fr 1fr; }
          .budget-checklist { grid-template-columns: 1fr; }
          .budget-extra { grid-template-columns: 1fr 1fr; }
          .budget-extra .extra-desc { grid-column: 1 / -1; }
        }
      `}</style>
    </div>
  )
}

function RoomCard({ room, index, items, onChange, onDuplicate, onRemove }) {
  const questions = room.type ? QUESTIONS[room.type] : []
  const allChecked = questions.length > 0 && questions.every((q) => room.answers[q.key])
  const checklistCost = items.reduce((s, i) => s + i.material + i.labor, 0)
  const extrasCost = room.extras.reduce((s, x) => s + (Number(x.material) || 0) + (Number(x.labor) || 0), 0)
  const missingSize = room.type && !isRoomComplete(room)

  return (
    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <p className="eyebrow">
          {index + 1}. {placeTitle(room, index)}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: '0.95rem' }}>{formatMoney(checklistCost + extrasCost)}</strong>
          {onDuplicate && (
            <button className="btn btn-outline" style={{ padding: '6px 10px', fontSize: '0.7rem' }} onClick={onDuplicate}>
              Duplicar
            </button>
          )}
          <ConfirmButton
            label="Quitar"
            question={`¿Quitar ${placeTitle(room, index)}?`}
            skipConfirm={!room.type && room.extras.length === 0}
            onConfirm={onRemove}
            ariaLabel={`Quitar ${placeTitle(room, index)}`}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        {ROOM_TYPES.map((rt) => (
          <button
            key={rt.key}
            type="button"
            className={rt.key === room.type ? 'btn' : 'btn btn-outline'}
            style={{ padding: '9px 14px', fontSize: '0.75rem' }}
            onClick={() =>
              onChange({
                type: rt.key,
                answers: {},
                altura: room.altura === defaultAltura(room.type) ? defaultAltura(rt.key) : room.altura,
              })
            }
          >
            {rt.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12, marginTop: 16 }}>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label>Nombre</label>
          <input
            maxLength={40}
            value={room.nombre}
            onChange={(e) => onChange({ nombre: e.target.value })}
            placeholder={NAME_PLACEHOLDERS[room.type] || DEFAULT_NAME_PLACEHOLDER}
          />
        </div>
        <div className="field">
          <label>Largo (m)</label>
          <input type="number" min="0" step="0.1" value={room.largo} onChange={(e) => onChange({ largo: e.target.value })} />
        </div>
        <div className="field">
          <label>Ancho (m)</label>
          <input type="number" min="0" step="0.1" value={room.ancho} onChange={(e) => onChange({ ancho: e.target.value })} />
        </div>
        <div className="field">
          <label>{room.type === 'TERRAZA' ? 'Alto paredes (m)' : 'Alto techo (m)'}</label>
          <input type="number" min="0" step="0.1" value={room.altura} onChange={(e) => onChange({ altura: e.target.value })} />
        </div>
      </div>
      {roomFloorM2(room) > 0 && (
        <p style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--gray-400)' }}>{formatM2(roomFloorM2(room))} m² de piso</p>
      )}

      {!room.type ? (
        <p style={{ marginTop: 16, fontSize: '0.9rem', color: 'var(--gray-700)' }}>Elegí el tipo de espacio para ver el checklist.</p>
      ) : (
        <div style={{ marginTop: 18 }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', paddingBottom: 10, marginBottom: 12, borderBottom: '2px solid var(--black)' }}>
            <input
              type="checkbox"
              checked={allChecked}
              onChange={(e) => {
                const answers = {}
                questions.forEach((q) => (answers[q.key] = e.target.checked))
                onChange({ answers })
              }}
              style={{ width: 18, height: 18 }}
            />
            <span style={smallLabel}>Reforma integral (seleccionar todo)</span>
          </label>
          <div className="budget-checklist">
            {questions.map((q) => (
              <label key={q.key}>
                <input
                  type="checkbox"
                  checked={!!room.answers[q.key]}
                  onChange={(e) => onChange({ answers: { ...room.answers, [q.key]: e.target.checked } })}
                />
                <span>{q.label}</span>
              </label>
            ))}
          </div>
          {room.answers.pisos && questions.some((q) => q.key === 'pisos') && (
            <div style={{ marginTop: 14 }}>
              <p style={smallLabel}>Tipo de piso</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }} role="group" aria-label="Tipo de piso">
                {FLOOR_TYPES.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={f.key === floorType(room) ? 'btn' : 'btn btn-outline'}
                    style={{ padding: '8px 12px', fontSize: '0.72rem' }}
                    aria-pressed={f.key === floorType(room)}
                    onClick={() => onChange({ floorType: f.key })}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {missingSize && checkedKeys(room).length > 0 && (
            <p className="form-error" style={{ marginTop: 14 }}>
              Completá largo, ancho y alto para calcular el checklist de este ambiente.
            </p>
          )}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <p style={smallLabel}>Ítems adicionales</p>
        <ExtraItems items={room.extras} onChange={(extras) => onChange({ extras })} />
      </div>
    </section>
  )
}

// Ítems cargados a mano (lo que no está en el checklist): descripción para el PDF, rubro y costo.
function ExtraItems({ items, onChange }) {
  const set = (itemId, patch) => onChange(items.map((x) => (x.id === itemId ? { ...x, ...patch } : x)))

  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((x) => (
        <div className="budget-extra" key={x.id}>
          <div className="field extra-desc">
            <label>Descripción (sale en el PDF)</label>
            <input value={x.description} onChange={(e) => set(x.id, { description: e.target.value })} placeholder="Ej: Cambio de tablero eléctrico." />
          </div>
          <div className="field">
            <label>Rubro</label>
            <select value={x.trade} onChange={(e) => set(x.id, { trade: e.target.value })}>
              {TRADES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Material $</label>
            <MoneyInput value={x.material} onChange={(v) => set(x.id, { material: v })} />
          </div>
          <div className="field">
            <label>M. de obra $</label>
            <MoneyInput value={x.labor} onChange={(v) => set(x.id, { labor: v })} />
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: 0, height: 42 }}
            onClick={() => onChange(items.filter((i) => i.id !== x.id))}
            aria-label="Quitar ítem"
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-outline" style={{ alignSelf: 'flex-start', padding: '8px 14px', fontSize: '0.75rem' }} onClick={() => onChange([...items, newExtra()])}>
        + Agregar ítem
      </button>
    </div>
  )
}

// Lo mismo que sale al pie del PDF: el precio de cada ambiente (con margen) y el total.
function PlaceSheet({ data, summary }) {
  const places = placePrices(data, summary)
  if (places.length === 0) return null
  return (
    <div className="budget-sheet-wrap" style={{ marginTop: 20 }}>
      <table className="budget-sheet">
        <thead>
          <tr>
            <th>Precio por ambiente (con margen)</th>
            <th className="num">Precio</th>
          </tr>
        </thead>
        <tbody>
          {places.map((p, i) => (
            <tr key={i}>
              <td>{p.title}</td>
              <td className="num">{formatPlacePrice(summary, p.price)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="price-row">
            <td>Total</td>
            <td className="num">{formatFinalPrice(summary)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function TradeSheet({ summary }) {
  if (summary.byTrade.length === 0) {
    return <p style={{ marginTop: 14, color: 'var(--gray-400)', fontSize: '0.9rem' }}>Todavía no hay ítems con costo.</p>
  }
  return (
    <div className="budget-sheet-wrap">
      <table className="budget-sheet">
        <thead>
          <tr>
            <th>Rubro</th>
            <th className="num">Materiales</th>
            <th className="num">Mano de obra</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {summary.byTrade.map((t) => (
            <tr key={t.key}>
              <td>{t.label}</td>
              <td className="num">{formatMoney(t.material)}</td>
              <td className="num">{formatMoney(t.labor)}</td>
              <td className="num">{formatMoney(t.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Costo total</td>
            <td className="num">{formatMoney(summary.material)}</td>
            <td className="num">{formatMoney(summary.labor)}</td>
            <td className="num">{formatMoney(summary.cost)}</td>
          </tr>
          <tr>
            <td colSpan={3}>Margen ({summary.marginPercent}%)</td>
            <td className="num">{formatMoney(summary.margin)}</td>
          </tr>
          <tr className="price-row">
            <td colSpan={3}>Precio final{summary.priceUsd != null ? ` (${formatMoney(summary.price)})` : ''}</td>
            <td className="num">{formatFinalPrice(summary)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function LineSheet({ lines }) {
  return (
    <div className="budget-sheet-wrap">
      <table className="budget-sheet">
        <thead>
          <tr>
            <th>Lugar</th>
            <th>Ítem</th>
            <th>Rubro</th>
            <th className="num">Material</th>
            <th className="num">M. de obra</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>{l.place}</td>
              <td>{l.description}</td>
              <td>{tradeLabel(l.trade)}</td>
              <td className="num">{formatMoney(l.material)}</td>
              <td className="num">{formatMoney(l.labor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
