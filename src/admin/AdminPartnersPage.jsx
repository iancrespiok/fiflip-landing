import { useState } from 'react'
import ConfirmButton from './ConfirmButton.jsx'
import MoneyInput from './MoneyInput.jsx'
import { FinanceTableStyles } from './AdminFinanceSummary.jsx'
import { formatDate, formatMoney, formatUsd, today, toUsd } from './financeModel.js'
import { card, errorText, muted, smallBtn } from './financeUi.js'

const emptyPartner = { name: '', kind: 'SOCIO', email: '', notes: '', active: true }
const emptyCapital = (partnerId) => ({ partnerId: partnerId ?? '', date: today(), type: 'APORTE', currency: 'USD', amount: '', rate: '', note: '' })

// Socios (con cuenta de capital) e inversores (ponen plata en una operación puntual). Con el email de
// Google entran a ver la pestaña Gestión.
export default function AdminPartnersPage({ api, isAdmin, partners, capitalMovements, onPartnersChange, onCapitalChange }) {
  const [form, setForm] = useState(null) // socio en edición ({ id?, ... })
  const [capitalForm, setCapitalForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn) => {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const savePartner = (e) => {
    e.preventDefault()
    run(async () => {
      const body = { ...form, email: form.email.trim() || null, notes: form.notes || null }
      const saved = form.id
        ? await api.request(`/partners/${form.id}`, { method: 'PUT', body })
        : await api.request('/partners', { method: 'POST', body })
      onPartnersChange(form.id ? partners.map((p) => (p.id === saved.id ? saved : p)) : [...partners, saved])
      setForm(null)
    })
  }

  const deletePartner = (p) =>
    run(async () => {
      await api.request(`/partners/${p.id}`, { method: 'DELETE' })
      onPartnersChange(partners.filter((x) => x.id !== p.id))
    })

  const saveCapital = (e) => {
    e.preventDefault()
    run(async () => {
      const body = {
        ...capitalForm,
        partnerId: Number(capitalForm.partnerId),
        amount: Number(capitalForm.amount),
        rate: capitalForm.currency === 'ARS' ? Number(capitalForm.rate) : null,
        note: capitalForm.note || null,
      }
      const saved = capitalForm.id
        ? await api.request(`/capital-movements/${capitalForm.id}`, { method: 'PUT', body })
        : await api.request('/capital-movements', { method: 'POST', body })
      onCapitalChange(
        capitalForm.id ? capitalMovements.map((m) => (m.id === saved.id ? saved : m)) : [saved, ...capitalMovements],
      )
      setCapitalForm(null)
    })
  }

  const deleteCapital = (m) =>
    run(async () => {
      await api.request(`/capital-movements/${m.id}`, { method: 'DELETE' })
      onCapitalChange(capitalMovements.filter((x) => x.id !== m.id))
    })

  const nameOf = (id) => partners.find((p) => p.id === id)?.name || '—'
  const socios = partners.filter((p) => p.kind === 'SOCIO')

  return (
    <div>
      {error && <p style={{ ...errorText, marginBottom: 16 }}>{error}</p>}

      <section style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.05rem' }}>Socios e inversores</h3>
          {isAdmin && !form && (
            <button className="btn" style={smallBtn} onClick={() => setForm(emptyPartner)}>
              + Agregar
            </button>
          )}
        </div>
        <p style={{ ...muted, marginBottom: 14 }}>
          Con el email de su cuenta de Google pueden entrar al admin: los socios ven todo y cargan gastos en sus operaciones; los
          inversores ven solo las operaciones donde invirtieron. Uno desactivado ya no entra.
        </p>

        {form && (
          <form onSubmit={savePartner} style={{ border: '2px solid var(--black)', padding: 16, marginBottom: 16 }}>
            <div className="fin-form-grid">
              <div className="field">
                <label>Nombre</label>
                <input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  <option value="SOCIO">Socio</option>
                  <option value="INVERSOR">Inversor</option>
                </select>
              </div>
              <div className="field">
                <label>Email de Google (para entrar)</label>
                <input type="email" maxLength={200} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nombre@gmail.com" />
              </div>
              <div className="field">
                <label>Notas</label>
                <input maxLength={1000} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, fontSize: '0.9rem' }}>
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Activo
            </label>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button className="btn" style={smallBtn} disabled={busy}>
                Guardar
              </button>
              <button type="button" className="btn btn-outline" style={smallBtn} onClick={() => setForm(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="fin-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Tipo</th>
                <th>Email</th>
                <th>Estado</th>
                {isAdmin && <th />}
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 700 }}>{p.name}</td>
                  <td>{p.kind === 'SOCIO' ? 'Socio' : 'Inversor'}</td>
                  <td>{p.email || '—'}</td>
                  <td>{p.active ? 'Activo' : 'Inactivo'}</td>
                  {isAdmin && (
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-outline" style={{ padding: '6px 10px', fontSize: '0.7rem' }} onClick={() => setForm({ ...p, email: p.email || '', notes: p.notes || '' })}>
                        Editar
                      </button>
                      <ConfirmButton label="Borrar" question="¿Borrar?" onConfirm={() => deletePartner(p)} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.05rem' }}>Aportes y retiros de capital</h3>
          {isAdmin && !capitalForm && socios.length > 0 && (
            <button className="btn" style={smallBtn} onClick={() => setCapitalForm(emptyCapital(socios[0]?.id))}>
              + Aporte o retiro
            </button>
          )}
        </div>

        {capitalForm && (
          <form onSubmit={saveCapital} style={{ border: '2px solid var(--black)', padding: 16, marginBottom: 16 }}>
            <div className="fin-form-grid">
              <div className="field">
                <label>Socio</label>
                <select required value={capitalForm.partnerId} onChange={(e) => setCapitalForm({ ...capitalForm, partnerId: e.target.value })}>
                  {socios.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={capitalForm.type} onChange={(e) => setCapitalForm({ ...capitalForm, type: e.target.value })}>
                  <option value="APORTE">Aporte</option>
                  <option value="RETIRO">Retiro</option>
                </select>
              </div>
              <div className="field">
                <label>Fecha</label>
                <input type="date" required value={capitalForm.date} onChange={(e) => setCapitalForm({ ...capitalForm, date: e.target.value })} />
              </div>
              <div className="field">
                <label>Moneda</label>
                <select value={capitalForm.currency} onChange={(e) => setCapitalForm({ ...capitalForm, currency: e.target.value })}>
                  <option value="USD">USD</option>
                  <option value="ARS">ARS</option>
                </select>
              </div>
              <div className="field">
                <label>Monto</label>
                <MoneyInput required value={capitalForm.amount} onChange={(v) => setCapitalForm({ ...capitalForm, amount: v })} />
              </div>
              {capitalForm.currency === 'ARS' && (
                <div className="field">
                  <label>Cotización (ARS por USD)</label>
                  <MoneyInput required value={capitalForm.rate} onChange={(v) => setCapitalForm({ ...capitalForm, rate: v })} />
                </div>
              )}
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Nota</label>
                <input maxLength={500} value={capitalForm.note || ''} onChange={(e) => setCapitalForm({ ...capitalForm, note: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button className="btn" style={smallBtn} disabled={busy}>
                Guardar
              </button>
              <button type="button" className="btn btn-outline" style={smallBtn} onClick={() => setCapitalForm(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {capitalMovements.length === 0 ? (
          <p style={muted}>Todavía no hay aportes ni retiros.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Socio</th>
                  <th>Tipo</th>
                  <th>Monto</th>
                  <th>En USD</th>
                  <th>Nota</th>
                  {isAdmin && <th />}
                </tr>
              </thead>
              <tbody>
                {capitalMovements.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDate(m.date)}</td>
                    <td>{nameOf(m.partnerId)}</td>
                    <td>{m.type === 'APORTE' ? 'Aporte' : 'Retiro'}</td>
                    <td>{formatMoney(m.amount, m.currency)}</td>
                    <td>{formatUsd(toUsd(m.amount, m.currency, m.rate))}</td>
                    <td style={{ whiteSpace: 'normal' }}>{m.note}</td>
                    {isAdmin && (
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-outline"
                          style={{ padding: '6px 10px', fontSize: '0.7rem' }}
                          onClick={() => setCapitalForm({ ...m, amount: String(m.amount), rate: m.rate ? String(m.rate) : '', note: m.note || '' })}
                        >
                          Editar
                        </button>
                        <ConfirmButton label="Borrar" question="¿Borrar?" onConfirm={() => deleteCapital(m)} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FinanceTableStyles />
      <FinanceFormStyles />
    </div>
  )
}

export function FinanceFormStyles() {
  return (
    <style>{`
      .fin-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
      .fin-form-grid .field input, .fin-form-grid .field select, .fin-form-grid .field textarea { padding: 10px 12px; font-size: 0.95rem; }
      fieldset.fin-fieldset { border: none; padding: 0; margin: 0; min-width: 0; }
      fieldset.fin-fieldset:disabled input, fieldset.fin-fieldset:disabled select, fieldset.fin-fieldset:disabled textarea { background: var(--gray-100); border-color: var(--gray-200); color: var(--gray-700); }
    `}</style>
  )
}
