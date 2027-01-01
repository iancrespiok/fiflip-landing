import { useState } from 'react'
import ConfirmButton from './ConfirmButton.jsx'
import { flipProjection, formatPercent, formatUsd, statusesFor } from './financeModel.js'
import { DateField, Modal, MoneyField, TextField } from './financeParts.jsx'
import { PlanFields, planIsValid } from './PlanModals.jsx'
import { errorText, muted, smallBtn, smallLabel } from './financeUi.js'

// "Editar datos" de una operación (o el alta de una nueva): nombre, estado, cliente, fechas, precio y
// plan de pagos de una refacción, o la proyección de un flip. Lo del día a día (gastos, pagos,
// proveedores) se carga desde la pantalla de la operación.
export default function OperationDataModal({ op, onSave, onDelete, onClose }) {
  const [name, setName] = useState(op.name)
  const [status, setStatus] = useState(op.status)
  const [data, setData] = useState(op.data)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isFlip = op.type === 'FLIP'

  const update = (patch) => setData((d) => ({ ...d, ...patch }))
  const updateNested = (key, patch) => setData((d) => ({ ...d, [key]: { ...d[key], ...patch } }))

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Ponele un nombre a la operación.')
    if (!isFlip && !planIsValid(data.plan)) return setError('El anticipo y el pago final suman más de 100 %.')
    setError('')
    setBusy(true)
    try {
      await onSave({ name: name.trim(), status, data })
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const title = op.id ? 'Editar datos' : isFlip ? 'Nuevo flip' : 'Nueva refacción'

  return (
    <Modal title={title} onClose={onClose} width={860}>
      <form onSubmit={submit}>
        <div className="fin-form-grid">
          <TextField label="Nombre" required autoFocus maxLength={120} value={name} onChange={setName} placeholder={isFlip ? 'Ej: Belaustegui' : 'Ej: Amenábar'} />
          <div className="field">
            <label>Estado</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {statusesFor(op.type).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <TextField label="Dirección" maxLength={200} value={data.address} onChange={(v) => update({ address: v })} />
          {!isFlip && (
            <>
              <TextField label="Cliente" maxLength={120} value={data.client} onChange={(v) => update({ client: v })} />
              <TextField label="Mail del cliente" type="email" maxLength={200} value={data.clientEmail} onChange={(v) => update({ clientEmail: v })} placeholder="Para avisarle de cada pago" />
            </>
          )}
        </div>

        <p style={{ ...smallLabel, margin: '22px 0 10px' }}>Fechas</p>
        <div className="fin-form-grid">
          {isFlip ? (
            <>
              <DateField label="Reserva (seña)" value={data.dates.reservedAt} onChange={(v) => updateNested('dates', { reservedAt: v })} />
              <DateField label="Escritura (compra)" value={data.dates.purchasedAt} onChange={(v) => updateNested('dates', { purchasedAt: v })} />
              <DateField label="Inicio de obra" value={data.dates.worksStartAt} onChange={(v) => updateNested('dates', { worksStartAt: v })} />
              <DateField label="Fin de obra" value={data.dates.worksEndAt} onChange={(v) => updateNested('dates', { worksEndAt: v })} />
              <DateField label="Venta" value={data.dates.soldAt} onChange={(v) => updateNested('dates', { soldAt: v })} />
            </>
          ) : (
            <>
              <DateField label="Inicio de obra" value={data.dates.startAt} onChange={(v) => updateNested('dates', { startAt: v })} />
              <DateField label="Fin de obra" value={data.dates.endAt} onChange={(v) => updateNested('dates', { endAt: v })} />
            </>
          )}
        </div>

        {isFlip ? (
          <FlipProjectionFields p={data.projection} onChange={(patch) => updateNested('projection', patch)} />
        ) : (
          <>
            <p style={{ ...smallLabel, margin: '22px 0 10px' }}>Precio y pagos del cliente (USD)</p>
            <div className="fin-form-grid">
              <MoneyField label="Precio acordado" value={data.agreedPrice} onChange={(v) => update({ agreedPrice: v })} />
              <MoneyField label="Costo estimado" value={data.estimatedCost} onChange={(v) => update({ estimatedCost: v })} />
              <PlanFields plan={data.plan} onChange={(patch) => updateNested('plan', patch)} />
            </div>
            <p style={{ ...muted, marginTop: 8 }}>Los adicionales y descuentos se cargan desde el panel de la derecha.</p>
          </>
        )}

        <div className="field" style={{ marginTop: 18 }}>
          <label>Notas</label>
          <textarea rows={2} maxLength={2000} value={data.notes} onChange={(e) => update({ notes: e.target.value })} />
        </div>

        {error && <p style={{ ...errorText, marginTop: 12 }}>{error}</p>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" style={smallBtn} disabled={busy}>
              {busy ? 'Guardando…' : op.id ? 'Guardar' : 'Crear'}
            </button>
            <button type="button" className="btn btn-outline" style={smallBtn} onClick={onClose}>
              Cancelar
            </button>
          </div>
          {op.id && onDelete && <ConfirmButton label="Borrar operación" question="¿Borrar la operación y todos sus movimientos?" onConfirm={onDelete} />}
        </div>
      </form>
    </Modal>
  )
}

// La hoja "Proyeccion" del Excel: lo que se espera ganar con el flip.
function FlipProjectionFields({ p, onChange }) {
  const r = flipProjection(p)
  return (
    <>
      <p style={{ ...smallLabel, margin: '22px 0 10px' }}>Proyección (USD)</p>
      <div className="fin-form-grid">
        <MoneyField label="Precio de compra" value={p.purchasePrice} onChange={(v) => onChange({ purchasePrice: v })} />
        <MoneyField label="Escribanía compra" value={p.notaryBuy} onChange={(v) => onChange({ notaryBuy: v })} />
        <MoneyField label="Inmobiliaria compra" value={p.agencyBuy} onChange={(v) => onChange({ agencyBuy: v })} />
        <MoneyField label="Costo de refacción" value={p.renovation} onChange={(v) => onChange({ renovation: v })} />
        <MoneyField label="Precio de venta" value={p.salePrice} onChange={(v) => onChange({ salePrice: v })} />
        <MoneyField label="Escribanía venta" value={p.notarySell} onChange={(v) => onChange({ notarySell: v })} />
        <MoneyField label="Inmobiliaria venta" value={p.agencySell} onChange={(v) => onChange({ agencySell: v })} />
        <MoneyField label="Meses de selección / compra" value={p.monthsSelection} onChange={(v) => onChange({ monthsSelection: v })} />
        <MoneyField label="Meses de obra" value={p.monthsWorks} onChange={(v) => onChange({ monthsWorks: v })} />
        <MoneyField label="Meses de venta" value={p.monthsSale} onChange={(v) => onChange({ monthsSale: v })} />
      </div>
      <p style={{ ...muted, marginTop: 10 }}>
        Ganancia {formatUsd(r.profit)} · ROI {formatPercent(r.roi)} · TEA {formatPercent(r.tea)}
      </p>
    </>
  )
}
