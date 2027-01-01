import { useState } from 'react'
import ConfirmButton from './ConfirmButton.jsx'
import { emptyAdjustment, num } from './financeModel.js'
import { DateField, Modal, MoneyField, TextField } from './financeParts.jsx'
import { errorText, muted, smallBtn } from './financeUi.js'

// Botones de abajo de un pop-up: Guardar / Cancelar y, si corresponde, Borrar.
function ModalActions({ busy, onClose, onDelete, deleteQuestion }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn" style={smallBtn} disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="btn btn-outline" style={smallBtn} onClick={onClose}>
          Cancelar
        </button>
      </div>
      {onDelete && <ConfirmButton label="Borrar" question={deleteQuestion} onConfirm={onDelete} />}
    </div>
  )
}

// Corre la acción (guardar o borrar) y cierra; si falla, muestra el error en el pop-up.
function useSubmit(onClose) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action) => {
    setError('')
    setBusy(true)
    try {
      await action()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

// Un adicional o un descuento (al cliente o a un proveedor). Se reparte en las semanas que faltan desde
// la que se elige, así el pago final sigue siendo el mismo % del total.
export function AdjustmentModal({ initial, schedule, currencyLabel, finalPercent, onSave, onDelete, onClose }) {
  const [a, setA] = useState(() => initial || emptyAdjustment(schedule.nextWeek))
  const { busy, error, run } = useSubmit(onClose)
  const set = (patch) => setA((x) => ({ ...x, ...patch }))
  const fromWeek = String(Math.min(Math.max(1, num(a.fromWeek) || 1), schedule.weeks + 1))
  return (
    <Modal title={initial ? 'Editar adicional o descuento' : 'Nuevo adicional o descuento'} onClose={onClose} width={560}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(() => onSave({ ...a, fromWeek }))
        }}
      >
        <div className="fin-form-grid">
          <div className="field">
            <label>Tipo</label>
            <select value={a.kind} onChange={(e) => set({ kind: e.target.value })}>
              <option value="ADICIONAL">Adicional (suma)</option>
              <option value="DESCUENTO">Descuento (resta)</option>
            </select>
          </div>
          <MoneyField label={`Monto (${currencyLabel})`} required value={a.amount} onChange={(v) => set({ amount: v })} />
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Descripción</label>
            <input required autoFocus maxLength={200} value={a.description} onChange={(e) => set({ description: e.target.value })} placeholder="Ej: Adicional de plomería" />
          </div>
          <DateField label="Fecha" value={a.date} onChange={(v) => set({ date: v })} />
          <div className="field">
            <label>Se reparte desde</label>
            <select value={fromWeek} onChange={(e) => set({ fromWeek: e.target.value })}>
              {Array.from({ length: schedule.weeks }, (_, i) => (
                <option key={i} value={String(i + 1)}>
                  Semana {i + 1}
                </option>
              ))}
              <option value={String(schedule.weeks + 1)}>Pago final</option>
            </select>
          </div>
        </div>
        <p style={{ ...muted, marginTop: 12 }}>
          Se reparte en partes iguales entre las semanas que faltan desde la elegida, y el pago final sigue siendo el{' '}
          {num(finalPercent).toLocaleString('es-AR')} % del total.
        </p>
        {error && <p style={{ ...errorText, marginTop: 12 }}>{error}</p>}
        <ModalActions busy={busy} onClose={onClose} onDelete={onDelete && (() => run(onDelete))} deleteQuestion="¿Borrar?" />
      </form>
    </Modal>
  )
}

// Campos del plan de pagos: anticipo, pago final y semanas (lo del medio se paga por semana).
export function PlanFields({ plan, onChange }) {
  const weeklyPercent = 100 - num(plan.upfrontPercent) - num(plan.finalPercent)
  return (
    <>
      <MoneyField label="Anticipo (%)" value={plan.upfrontPercent} onChange={(v) => onChange({ upfrontPercent: v })} />
      <MoneyField label="Pago final (%)" value={plan.finalPercent} onChange={(v) => onChange({ finalPercent: v })} />
      <MoneyField
        label="Semanas"
        suffix={weeklyPercent >= 0 ? `(${weeklyPercent.toLocaleString('es-AR')} % por semana)` : ''}
        value={plan.weeks}
        onChange={(v) => onChange({ weeks: v })}
      />
    </>
  )
}

export function planIsValid(plan) {
  return num(plan.upfrontPercent) + num(plan.finalPercent) <= 100
}

// Alta o edición de un proveedor (albañiles, electricista…): cuánto se le paga y cómo.
export function ProviderModal({ initial, onSave, onDelete, onClose }) {
  const [c, setC] = useState(initial)
  const { busy, error, run } = useSubmit(onClose)
  const set = (patch) => setC((x) => ({ ...x, ...patch }))
  return (
    <Modal title={initial.name ? `Editar ${initial.name}` : 'Nuevo proveedor'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!planIsValid(c.plan)) return
          run(() => onSave(c))
        }}
      >
        <div className="fin-form-grid">
          <TextField label="Nombre" required autoFocus maxLength={120} value={c.name} onChange={(v) => set({ name: v })} placeholder="Ej: Albañiles (Carlos)" />
          <TextField label="Rubro" maxLength={120} value={c.service} onChange={(v) => set({ service: v })} placeholder="Ej: Albañilería" />
          <div className="field">
            <label>Moneda</label>
            <select value={c.currency} onChange={(e) => set({ currency: e.target.value })}>
              <option value="ARS">Pesos (ARS)</option>
              <option value="USD">Dólares (USD)</option>
            </select>
          </div>
          <MoneyField label="Total acordado" required value={c.total} onChange={(v) => set({ total: v })} />
          <PlanFields plan={c.plan} onChange={(patch) => set({ plan: { ...c.plan, ...patch } })} />
          <DateField label="Inicio" value={c.startAt} onChange={(v) => set({ startAt: v })} />
        </div>
        {!planIsValid(c.plan) && <p style={{ ...errorText, marginTop: 10 }}>El anticipo y el pago final suman más de 100 %.</p>}
        {error && <p style={{ ...errorText, marginTop: 12 }}>{error}</p>}
        <ModalActions busy={busy} onClose={onClose} onDelete={onDelete && (() => run(onDelete))} deleteQuestion="¿Borrar el proveedor?" />
      </form>
    </Modal>
  )
}
