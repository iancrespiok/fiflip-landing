import { useState } from 'react'
import ConfirmButton from './ConfirmButton.jsx'
import MoneyInput from './MoneyInput.jsx'
import { parseOperation } from './financeApi.js'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, clientSchedule, formatDate, formatUsd, movementUsd } from './financeModel.js'
import { Modal } from './financeParts.jsx'
import { errorText, muted, smallBtn } from './financeUi.js'

// Pop-up para cargar o editar un gasto o un ingreso, con su comprobante. Cada movimiento se guarda
// solo (aparte del resto de la operación), así un socio carga lo que pagó sin tocar nada más.
// Un pago del cliente de una refacción puede mandarle un mail avisando que lo recibimos.
export default function MovementModal({ api, op, initial, canDelete, onSaved, onMessage, onClose }) {
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const contracts = op.data.contracts || []
  const clientEmail = (op.data.clientEmail || '').trim()
  const canNotify = op.type === 'REFACCION' && form.kind === 'INCOME' && !!clientEmail && !form.notifiedAt
  const [notify, setNotify] = useState(canNotify && !initial.id)
  const isIncome = form.kind === 'INCOME'
  const categories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const contract = contracts.find((c) => c.id === form.contractId)

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const save = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { id, createdBy, ...body } = form // eslint-disable-line no-unused-vars
      body.amount = Number(body.amount)
      body.rate = body.currency === 'ARS' ? Number(body.rate) : null
      body.advance = !!body.advance && (isIncome || !!body.contractId)
      if (!body.contractId) delete body.contractId
      const before = new Set((op.data.movements || []).map((m) => m.id))
      let raw = id
        ? await api.request(`/operations/${op.id}/movements/${id}`, { method: 'PUT', body })
        : await api.request(`/operations/${op.id}/movements`, { method: 'POST', body })
      if (notify && canNotify) {
        const fresh = parseOperation(raw)
        const movementId = id || fresh.data.movements.find((m) => !before.has(m.id))?.id
        const s = clientSchedule(fresh.data)
        try {
          raw = await api.request(`/operations/${op.id}/movements/${movementId}/notify`, {
            method: 'POST',
            body: { collected: s.paid, remaining: Math.max(0, s.remaining) },
          })
          onMessage?.({ type: 'ok', text: `Pago guardado. Le avisamos a ${clientEmail} por mail.` })
        } catch (err) {
          onMessage?.({ type: 'error', text: `El pago se guardó, pero el mail no salió: ${err.message}` })
        }
      }
      onSaved(raw)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setError('')
    try {
      onSaved(await api.request(`/operations/${op.id}/movements/${form.id}`, { method: 'DELETE' }))
      onClose()
    } catch (err) {
      setError(err.message)
    }
  }

  const upload = async (file) => {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const url = await api.uploadReceipt(file)
      set({ receiptUrl: url, receiptName: file.name })
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const title = `${form.id ? 'Editar' : 'Nuevo'} ${isIncome ? (op.type === 'REFACCION' ? 'pago del cliente' : 'ingreso') : contract ? `pago a ${contract.name || 'proveedor'}` : 'gasto'}`

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={save}>
        <div className="fin-form-grid">
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Descripción</label>
            <input
              required
              autoFocus
              maxLength={200}
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder={isIncome ? 'Ej: Pago semana 3' : 'Ej: Corralón — cemento y arena'}
            />
          </div>
          <div className="field">
            <label>Categoría</label>
            <select value={form.category} onChange={(e) => set({ category: e.target.value })}>
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Fecha</label>
            <input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div className="field">
            <label>Moneda</label>
            <select value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
              <option value="ARS">Pesos (ARS)</option>
              <option value="USD">Dólares (USD)</option>
            </select>
          </div>
          <div className="field">
            <label>Monto</label>
            <MoneyInput required value={form.amount} onChange={(v) => set({ amount: v })} />
          </div>
          {form.currency === 'ARS' && (
            <div className="field">
              <label>Cotización del día</label>
              <MoneyInput required value={form.rate} onChange={(v) => set({ rate: v })} placeholder="ARS por USD" />
            </div>
          )}
          {!isIncome && contracts.length > 0 && (
            <div className="field">
              <label>Proveedor</label>
              <select
                value={form.contractId || ''}
                onChange={(e) => set({ contractId: e.target.value, advance: e.target.value ? form.advance : false, category: e.target.value ? 'MANO_OBRA' : form.category })}
              >
                <option value="">— Ninguno —</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || 'Proveedor'}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(contract || isIncome) && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14, fontSize: '0.9rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={!!form.advance} onChange={(e) => set({ advance: e.target.checked })} />
            Es un adelanto (se descuenta del pago final)
          </label>
        )}

        <div className="field" style={{ marginTop: 14 }}>
          <label>Comprobante (PDF o foto)</label>
          {form.receiptUrl ? (
            <p style={{ fontSize: '0.9rem' }}>
              <a href={form.receiptUrl} target="_blank" rel="noreferrer">
                {form.receiptName || 'Ver comprobante'}
              </a>{' '}
              <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.7rem', marginLeft: 8 }} onClick={() => set({ receiptUrl: '', receiptName: '' })}>
                Quitar
              </button>
            </p>
          ) : (
            <input type="file" accept="image/*,application/pdf" disabled={uploading} onChange={(e) => upload(e.target.files[0])} />
          )}
          {uploading && <span style={muted}>Subiendo…</span>}
        </div>

        {form.amount && form.currency === 'ARS' && Number(form.rate) > 0 && <p style={{ ...muted, marginTop: 10 }}>= {formatUsd(movementUsd(form))}</p>}

        {canNotify && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14, fontSize: '0.9rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            Avisarle al cliente por mail ({clientEmail})
          </label>
        )}
        {form.notifiedAt && <p style={{ ...muted, marginTop: 12 }}>Se le avisó al cliente por mail el {formatDate(form.notifiedAt.slice(0, 10))}.</p>}
        {op.type === 'REFACCION' && isIncome && !clientEmail && (
          <p style={{ ...muted, marginTop: 12 }}>Para avisarle al cliente por mail, cargá su mail en "Editar datos".</p>
        )}

        {error && <p style={{ ...errorText, marginTop: 12 }}>{error}</p>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" style={smallBtn} disabled={busy || uploading}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" className="btn btn-outline" style={smallBtn} onClick={onClose}>
              Cancelar
            </button>
          </div>
          {form.id && canDelete && <ConfirmButton label="Borrar" question="¿Borrar este movimiento?" onConfirm={remove} />}
        </div>
      </form>
    </Modal>
  )
}
