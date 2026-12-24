import { useState } from 'react'
import ConfirmButton from './ConfirmButton.jsx'
import MoneyInput from './MoneyInput.jsx'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  categoryLabel,
  emptyMovement,
  formatDate,
  formatMoney,
  formatUsd,
  movementUsd,
  totals,
} from './financeModel.js'
import { card, errorText, muted, smallBtn, smallLabel } from './financeUi.js'

// Gastos e ingresos de una operación (las hojas "Gastos Refaccion" de los Excel). Cada movimiento se
// guarda apenas se confirma, aparte del resto de la operación: así un socio carga lo que pagó sin
// tocar la proyección, y lo que carga el admin no espera al "Guardar" de arriba.
export default function AdminMovements({ api, me, operationId, data, canAdd, partners, onOperation }) {
  const [form, setForm] = useState(null) // { id?, ...movimiento }
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const movements = data.movements || []
  const t = totals(data)
  const isAdmin = me.role === 'ADMIN'
  const canChange = (m) => isAdmin || (canAdd && m.createdBy === me.partnerId)
  const lastRate = [...movements].reverse().find((m) => m.currency === 'ARS' && m.rate)?.rate || ''

  const save = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { id, createdBy, ...body } = form // eslint-disable-line no-unused-vars
      body.amount = Number(body.amount)
      body.rate = body.currency === 'ARS' ? Number(body.rate) : null
      if (!body.contractId) delete body.contractId
      const op = id
        ? await api.request(`/operations/${operationId}/movements/${id}`, { method: 'PUT', body })
        : await api.request(`/operations/${operationId}/movements`, { method: 'POST', body })
      onOperation(op)
      setForm(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (m) => {
    setError('')
    try {
      onOperation(await api.request(`/operations/${operationId}/movements/${m.id}`, { method: 'DELETE' }))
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
      setForm((f) => ({ ...f, receiptUrl: url, receiptName: file.name }))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const who = (m) => (m.createdBy ? partners.find((p) => p.id === m.createdBy)?.name || 'Socio' : 'Admin')
  const visible = movements
    .filter((m) => !filter || m.category === filter)
    .slice()
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const usedCategories = [...new Set(movements.map((m) => m.category))]
  const categories = form?.kind === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  return (
    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ fontSize: '1.05rem' }}>Gastos e ingresos</h3>
        {canAdd && operationId && !form && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" style={smallBtn} onClick={() => setForm(emptyMovement('EXPENSE', 'ARS', lastRate))}>
              + Gasto
            </button>
            <button className="btn btn-outline" style={smallBtn} onClick={() => setForm(emptyMovement('INCOME', 'USD', lastRate))}>
              + Ingreso
            </button>
          </div>
        )}
      </div>
      {!operationId && <p style={{ ...muted, marginTop: 10 }}>Guardá la operación para empezar a cargar gastos e ingresos.</p>}

      <div className="kpi-grid" style={{ marginTop: 16 }}>
        <Total label="Gastos" value={formatUsd(t.expenses)} />
        <Total label="Ingresos" value={formatUsd(t.incomes)} />
        <Total label="Balance" value={formatUsd(t.balance)} />
      </div>

      {Object.keys(t.byCategory).length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginTop: 14, fontSize: '0.85rem' }}>
          {Object.entries(t.byCategory).map(([key, value]) => (
            <span key={key}>
              {categoryLabel(key)}: <strong>{formatUsd(value)}</strong>
            </span>
          ))}
        </div>
      )}

      {error && <p style={{ ...errorText, marginTop: 14 }}>{error}</p>}

      {form && (
        <form onSubmit={save} style={{ border: '2px solid var(--black)', padding: 16, marginTop: 16 }}>
          <p style={{ ...smallLabel, marginBottom: 12 }}>{form.id ? 'Editar' : 'Nuevo'} {form.kind === 'INCOME' ? 'ingreso' : 'gasto'}</p>
          <div className="fin-form-grid">
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Descripción</label>
              <input required maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={form.kind === 'INCOME' ? 'Ej: Pago semana 3' : 'Ej: Corralón — cemento y arena'} />
            </div>
            <div className="field">
              <label>Categoría</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Fecha</label>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="field">
              <label>Moneda</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                <option value="ARS">Pesos (ARS)</option>
                <option value="USD">Dólares (USD)</option>
              </select>
            </div>
            <div className="field">
              <label>Monto</label>
              <MoneyInput required value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
            </div>
            {form.currency === 'ARS' && (
              <div className="field">
                <label>Cotización del día</label>
                <MoneyInput required value={form.rate} onChange={(v) => setForm({ ...form, rate: v })} placeholder="ARS por USD" />
              </div>
            )}
            {form.kind === 'EXPENSE' && (data.contracts || []).length > 0 && (
              <div className="field">
                <label>Pago de contrato</label>
                <select value={form.contractId || ''} onChange={(e) => setForm({ ...form, contractId: e.target.value, category: e.target.value ? 'MANO_OBRA' : form.category })}>
                  <option value="">— Ninguno —</option>
                  {data.contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || 'Contrato'}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Comprobante (PDF o foto)</label>
              {form.receiptUrl ? (
                <p style={{ fontSize: '0.9rem' }}>
                  <a href={form.receiptUrl} target="_blank" rel="noreferrer">
                    {form.receiptName || 'Ver comprobante'}
                  </a>{' '}
                  <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.7rem', marginLeft: 8 }} onClick={() => setForm({ ...form, receiptUrl: '', receiptName: '' })}>
                    Quitar
                  </button>
                </p>
              ) : (
                <input type="file" accept="image/*,application/pdf" disabled={uploading} onChange={(e) => upload(e.target.files[0])} />
              )}
              {uploading && <span style={muted}>Subiendo…</span>}
            </div>
          </div>
          {form.amount && form.currency === 'ARS' && Number(form.rate) > 0 && (
            <p style={{ ...muted, marginTop: 10 }}>= {formatUsd(movementUsd(form))}</p>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button className="btn" style={smallBtn} disabled={busy || uploading}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" className="btn btn-outline" style={smallBtn} onClick={() => setForm(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {movements.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
            <span style={smallLabel}>Filtrar</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: '6px 8px', border: '2px solid var(--black)', fontFamily: 'inherit' }}>
              <option value="">Todas las categorías</option>
              {usedCategories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Descripción</th>
                  <th>Categoría</th>
                  <th>Monto</th>
                  <th>USD</th>
                  <th>Comprobante</th>
                  <th>Cargó</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDate(m.date)}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{m.description}</td>
                    <td>{categoryLabel(m.category)}</td>
                    <td>{formatMoney(m.amount, m.currency)}</td>
                    <td style={{ fontWeight: 700 }}>{m.kind === 'INCOME' ? '+' : '−'}{formatUsd(movementUsd(m)).replace('−', '')}</td>
                    <td>
                      {m.receiptUrl ? (
                        <a href={m.receiptUrl} target="_blank" rel="noreferrer">
                          Ver
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{who(m)}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {canChange(m) && !form && (
                        <>
                          <button
                            className="btn btn-outline"
                            style={{ padding: '6px 10px', fontSize: '0.7rem' }}
                            onClick={() => setForm({ ...emptyMovement(m.kind), ...m, amount: String(m.amount ?? ''), rate: m.rate ? String(m.rate) : '' })}
                          >
                            Editar
                          </button>
                          <ConfirmButton label="Borrar" question="¿Borrar?" onConfirm={() => remove(m)} />
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

function Total({ label, value }) {
  return (
    <div style={{ border: '2px solid var(--black)', padding: 12 }}>
      <p style={smallLabel}>{label}</p>
      <p style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 4 }}>{value}</p>
    </div>
  )
}
