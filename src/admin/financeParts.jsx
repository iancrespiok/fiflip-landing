import { useEffect } from 'react'
import MoneyInput from './MoneyInput.jsx'
import { formatDate, formatMoney } from './financeModel.js'
import { muted, smallLabel } from './financeUi.js'

// Piezas chicas que comparten las pantallas de Gestión.

// Pop-up centrado. Se cierra con Escape o tocando afuera.
export function Modal({ title, onClose, children, width = 640 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return (
    <div className="fin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fin-modal" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <h3 style={{ fontSize: '1.15rem' }}>{title}</h3>
          <button type="button" className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function DateField({ label, value, onChange, required }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input type="date" required={required} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function MoneyField({ label, value, onChange, suffix, required, placeholder }) {
  return (
    <div className="field">
      <label>
        {label}
        {suffix && <span style={{ textTransform: 'none', fontWeight: 400 }}> {suffix}</span>}
      </label>
      <MoneyInput required={required} value={value} onChange={onChange} placeholder={placeholder} />
    </div>
  )
}

export function TextField({ label, value, onChange, ...props }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input value={value || ''} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  )
}

// Recuadro con un número grande (los KPI).
export function Result({ label, value, strong }) {
  return (
    <div style={{ border: '2px solid var(--black)', padding: 12, background: strong ? 'var(--black)' : 'transparent', color: strong ? 'var(--white)' : 'inherit' }}>
      <p style={smallLabel}>{label}</p>
      <p style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: 4 }}>{value}</p>
    </div>
  )
}

// Fila "etiqueta ........ valor" del panel de resumen.
export function Line({ label, value, strong, hint }) {
  return (
    <div className="fin-line" style={strong ? { fontWeight: 700, fontSize: '1.05rem' } : undefined}>
      <span>
        {label}
        {hint && <span style={{ ...muted, marginLeft: 6 }}>{hint}</span>}
      </span>
      <span>{value}</span>
    </div>
  )
}

export function Tag({ children, dark }) {
  return (
    <span
      style={{
        display: 'inline-block',
        border: '1px solid var(--black)',
        padding: '1px 6px',
        fontSize: '0.66rem',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        background: dark ? 'var(--black)' : 'transparent',
        color: dark ? 'var(--white)' : 'inherit',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}

// Barra de avance (% cobrado, % pagado).
export function Progress({ value }) {
  const pct = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
  return (
    <div style={{ border: '2px solid var(--black)', height: 12, marginTop: 6 }}>
      <div style={{ width: `${pct * 100}%`, height: '100%', background: 'var(--black)' }} />
    </div>
  )
}

// Tabla de cuotas: cuánto es cada una, cuánto se pagó y cuánto falta.
export function ScheduleTable({ schedule, currency }) {
  return (
    <table className="fin-table">
      <thead>
        <tr>
          <th>Cuota</th>
          <th>Fecha</th>
          <th className="num">Monto</th>
          <th className="num">Falta</th>
        </tr>
      </thead>
      <tbody>
        {schedule.rows.map((r) => {
          const left = r.amount - r.paid
          return (
            <tr key={r.key}>
              <td style={{ fontWeight: r.week ? 400 : 700 }}>{r.label}</td>
              <td>{r.date ? formatDate(r.date) : '—'}</td>
              <td className="num">{formatMoney(r.amount, currency)}</td>
              <td className="num" style={{ fontWeight: 700 }}>
                {left > 0.5 ? formatMoney(left, currency) : '✓'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// Estilos de Gestión: tablas, formularios, pop-ups y el layout de escritorio de tres columnas.
export function FinanceStyles() {
  return (
    <style>{`
      .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
      .fin-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
      .fin-table th { text-align: left; font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.06em; padding: 8px 8px; border-bottom: 2px solid var(--black); white-space: nowrap; position: sticky; top: 0; background: var(--white); z-index: 1; }
      .fin-table td { padding: 8px 8px; border-bottom: 1px solid var(--gray-200); white-space: nowrap; vertical-align: top; }
      .fin-table tbody tr:hover { background: var(--gray-100); }
      .fin-table tr.clickable { cursor: pointer; }
      .fin-table .num { text-align: right; }
      .fin-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
      .fin-form-grid .field, .fin-modal .field { margin-bottom: 0; }
      .fin-form-grid .field input, .fin-form-grid .field select, .fin-form-grid .field textarea { padding: 10px 12px; font-size: 0.95rem; }
      fieldset.fin-fieldset { border: none; padding: 0; margin: 0; min-width: 0; }
      fieldset.fin-fieldset:disabled input, fieldset.fin-fieldset:disabled select, fieldset.fin-fieldset:disabled textarea { background: var(--gray-100); border-color: var(--gray-200); color: var(--gray-700); }
      .fin-modal-backdrop { position: fixed; inset: 0; background: rgba(10, 10, 10, 0.55); z-index: 1000; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 16px; overflow-y: auto; }
      .fin-modal { width: 100%; background: var(--white); border: 2px solid var(--black); box-shadow: 8px 8px 0 var(--black); padding: 24px; }
      .fin-line { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--gray-200); font-size: 0.92rem; }
      .fin-line > span:last-child { white-space: nowrap; font-variant-numeric: tabular-nums; }
      .ws-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(330px, 0.85fr); gap: 16px; align-items: start; }
      .ws-col { background: var(--white); border: 2px solid var(--black); padding: 18px; display: flex; flex-direction: column; min-width: 0; }
      .ws-scroll { overflow: auto; margin: 0 -18px; padding: 0 18px; }
      .prov-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(520px, 1fr)); gap: 16px; align-items: start; }
      @media (min-width: 1101px) {
        .ws-col { max-height: calc(100vh - 170px); }
        .ws-scroll { flex: 1; min-height: 0; }
      }
      @media (max-width: 1100px) {
        .ws-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 600px) {
        .prov-grid { grid-template-columns: 1fr; }
        .fin-modal { padding: 18px; }
      }
    `}</style>
  )
}
