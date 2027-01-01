import { useState } from 'react'
import AdminMovements from './AdminMovements.jsx'
import { FinanceTableStyles } from './AdminFinanceSummary.jsx'
import { FinanceFormStyles } from './AdminPartnersPage.jsx'
import ConfirmButton from './ConfirmButton.jsx'
import MoneyInput from './MoneyInput.jsx'
import { parseOperation } from './financeApi.js'
import {
  contractSummary,
  emptyAdjustment,
  emptyContract,
  flipProjection,
  formatDate,
  formatMoney,
  formatPercent,
  formatUsd,
  isClosed,
  memberIds,
  newId,
  num,
  operationResult,
  projectedDates,
  renovationSchedule,
  sharesTotal,
  splitAmongPartners,
  statusesFor,
  totals,
} from './financeModel.js'
import { card, errorText, muted, smallBtn, smallLabel } from './financeUi.js'

// Lo que se guarda con "Guardar" (todo menos los movimientos, que se guardan uno por uno).
const withoutMovements = (data) => JSON.stringify({ ...data, movements: undefined })

// Un flip o una refacción. El admin edita todo; un socio de la operación solo carga gastos e ingresos
// (el resto lo ve sin poder cambiarlo); un inversor solo mira.
export default function AdminOperationEditor({ api, me, operation, partners, onChanged, onDeleted, onClose }) {
  const [op, setOp] = useState(operation) // id, type, name, status, updatedAt, memberIds
  const [data, setData] = useState(operation.data)
  const [savedJson, setSavedJson] = useState(operation.id ? withoutMovements(operation.data) : null)
  const [savedMeta, setSavedMeta] = useState({ name: operation.name, status: operation.status })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error' | 'conflict', text }

  const isAdmin = me.role === 'ADMIN'
  const isFlip = op.type === 'FLIP'
  const canAddMovements = isAdmin || (me.role === 'SOCIO' && (op.memberIds || []).includes(me.partnerId))
  const dirty = isAdmin && (op.id == null || withoutMovements(data) !== savedJson || op.name !== savedMeta.name || op.status !== savedMeta.status)

  const update = (patch) => setData((d) => ({ ...d, ...patch }))
  const updateNested = (key, patch) => setData((d) => ({ ...d, [key]: { ...d[key], ...patch } }))

  // Respuesta del backend (al guardar o al cargar un movimiento).
  const applyServer = (raw, { keepLocalEdits }) => {
    const fresh = parseOperation(raw)
    setOp((o) => ({ ...fresh, name: keepLocalEdits ? o.name : fresh.name, status: keepLocalEdits ? o.status : fresh.status }))
    setData((d) => (keepLocalEdits ? { ...d, movements: fresh.data.movements } : fresh.data))
    if (!keepLocalEdits) {
      setSavedJson(withoutMovements(fresh.data))
      setSavedMeta({ name: fresh.name, status: fresh.status })
    }
    onChanged(fresh)
  }

  const save = async () => {
    setMessage(null)
    if (!op.name.trim()) {
      setMessage({ type: 'error', text: 'Ponele un nombre a la operación.' })
      return
    }
    setSaving(true)
    try {
      const body = {
        type: op.type,
        name: op.name.trim(),
        status: op.status,
        memberIds: memberIds(data),
        data: JSON.stringify(data),
        expectedUpdatedAt: op.updatedAt ?? null,
      }
      const raw = op.id
        ? await api.request(`/operations/${op.id}`, { method: 'PUT', body })
        : await api.request('/operations', { method: 'POST', body })
      applyServer(raw, { keepLocalEdits: false })
      setMessage({ type: 'ok', text: 'Guardado.' })
    } catch (err) {
      setMessage({ type: err.status === 409 ? 'conflict' : 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const reload = async () => {
    setMessage(null)
    try {
      const raw = await api.request(`/operations/${op.id}`)
      applyServer(raw, { keepLocalEdits: false })
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  const remove = async () => {
    try {
      await api.request(`/operations/${op.id}`, { method: 'DELETE' })
      onDeleted(op.id)
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  const result = operationResult({ ...op, data })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <ConfirmButton
          label={`← ${isFlip ? 'Flips' : 'Refacciones'}`}
          question="Hay cambios sin guardar. ¿Salir igual?"
          skipConfirm={!dirty}
          onConfirm={onClose}
          style={{ padding: '16px 30px', fontSize: '0.95rem' }}
        />
        {isAdmin && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={muted}>{dirty ? 'Cambios sin guardar' : 'Guardado ✓'}</span>
            <button className="btn" onClick={save} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        )}
      </div>

      {message && (
        <p style={{ ...(message.type === 'ok' ? { color: '#2e7d32', fontSize: '0.85rem' } : errorText), marginBottom: 16 }}>
          {message.text}{' '}
          {message.type === 'conflict' && (
            <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={reload}>
              Recargar
            </button>
          )}
        </p>
      )}

      {me.role === 'INVERSOR' && <InvestorView me={me} result={result} />}

      <fieldset className="fin-fieldset" disabled={!isAdmin}>
        <section style={card}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: 18 }}>{op.id ? op.name || 'Operación' : isFlip ? 'Nuevo flip' : 'Nueva refacción'}</h2>
          <div className="fin-form-grid">
            <div className="field">
              <label>Nombre</label>
              <input maxLength={120} value={op.name} onChange={(e) => setOp({ ...op, name: e.target.value })} placeholder={isFlip ? 'Ej: Belaustegui' : 'Ej: Amenábar'} />
            </div>
            <div className="field">
              <label>Estado</label>
              <select value={op.status} onChange={(e) => setOp({ ...op, status: e.target.value })}>
                {statusesFor(op.type).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            {!isFlip && (
              <div className="field">
                <label>Cliente</label>
                <input maxLength={120} value={data.client} onChange={(e) => update({ client: e.target.value })} />
              </div>
            )}
            <div className="field">
              <label>Dirección</label>
              <input maxLength={200} value={data.address} onChange={(e) => update({ address: e.target.value })} />
            </div>
          </div>
          <div className="fin-form-grid" style={{ marginTop: 14 }}>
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
          <div className="field" style={{ marginTop: 14 }}>
            <label>Notas</label>
            <textarea rows={2} maxLength={2000} value={data.notes} onChange={(e) => update({ notes: e.target.value })} />
          </div>
        </section>

        {isFlip ? <FlipProjection data={data} onChange={(patch) => updateNested('projection', patch)} /> : <RenovationIncome data={data} update={update} />}
      </fieldset>

      {isFlip && <Treasury data={data} op={op} result={result} />}

      <AdminMovements
        api={api}
        me={me}
        operationId={op.id}
        data={data}
        canAdd={canAddMovements}
        partners={partners}
        onOperation={(raw) => applyServer(raw, { keepLocalEdits: true })}
      />

      <fieldset className="fin-fieldset" disabled={!isAdmin}>
        <Contracts data={data} update={update} isAdmin={isAdmin} />
        {me.role !== 'INVERSOR' && <PartnersAndInvestors op={op} data={data} update={update} partners={partners} result={result} isAdmin={isAdmin} />}
      </fieldset>

      {isAdmin && op.id && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <ConfirmButton label="Borrar operación" question="¿Borrar la operación y todos sus movimientos?" onConfirm={remove} />
        </div>
      )}

      <FinanceTableStyles />
      <FinanceFormStyles />
    </div>
  )
}

function DateField({ label, value, onChange }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function MoneyField({ label, value, onChange, suffix }) {
  return (
    <div className="field">
      <label>
        {label}
        {suffix && <span style={{ textTransform: 'none', fontWeight: 400 }}> {suffix}</span>}
      </label>
      <MoneyInput value={value} onChange={onChange} />
    </div>
  )
}

function Result({ label, value, strong }) {
  return (
    <div style={{ border: '2px solid var(--black)', padding: 12, background: strong ? 'var(--black)' : 'transparent', color: strong ? 'var(--white)' : 'inherit' }}>
      <p style={smallLabel}>{label}</p>
      <p style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: 4 }}>{value}</p>
    </div>
  )
}

// La hoja "Proyeccion" del Excel: lo que se espera ganar con el flip.
function FlipProjection({ data, onChange }) {
  const p = data.projection
  const r = flipProjection(p)
  const start = data.dates.reservedAt || data.dates.purchasedAt
  const dates = projectedDates(start, p)
  return (
    <section style={card}>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>Proyección (USD)</h3>
      <p style={{ ...muted, marginBottom: 16 }}>Los números que se estiman antes de comprar, como en el Excel.</p>
      <div className="fin-form-grid">
        <MoneyField label="Precio de compra" value={p.purchasePrice} onChange={(v) => onChange({ purchasePrice: v })} />
        <MoneyField label="Escribanía compra" value={p.notaryBuy} onChange={(v) => onChange({ notaryBuy: v })} />
        <MoneyField label="Inmobiliaria compra" value={p.agencyBuy} onChange={(v) => onChange({ agencyBuy: v })} />
        <MoneyField label="Costo de refacción" value={p.renovation} onChange={(v) => onChange({ renovation: v })} />
        <MoneyField label="Precio de venta" value={p.salePrice} onChange={(v) => onChange({ salePrice: v })} />
        <MoneyField label="Escribanía venta" value={p.notarySell} onChange={(v) => onChange({ notarySell: v })} />
        <MoneyField label="Inmobiliaria venta" value={p.agencySell} onChange={(v) => onChange({ agencySell: v })} />
      </div>
      <div className="fin-form-grid" style={{ marginTop: 14 }}>
        <MoneyField label="Meses de selección / compra" value={p.monthsSelection} onChange={(v) => onChange({ monthsSelection: v })} />
        <MoneyField label="Meses de obra" value={p.monthsWorks} onChange={(v) => onChange({ monthsWorks: v })} />
        <MoneyField label="Meses de venta" value={p.monthsSale} onChange={(v) => onChange({ monthsSale: v })} />
      </div>
      <div className="kpi-grid" style={{ marginTop: 18 }}>
        <Result label="Inversión inicial" value={formatUsd(r.investment)} />
        <Result label="Monto de retiro" value={formatUsd(r.withdrawal)} />
        <Result label="Ganancia neta" value={formatUsd(r.profit)} strong />
        <Result label="ROI" value={formatPercent(r.roi)} />
        <Result label="TEA" value={formatPercent(r.tea)} />
        <Result label="Tiempo total" value={`${r.months.toLocaleString('es-AR')} meses`} />
      </div>
      {dates && (
        <p style={{ ...muted, marginTop: 14 }}>
          Fechas estimadas desde {formatDate(start)}: obra del {formatDate(dates.worksStart)} al {formatDate(dates.worksEnd)}, fin de la
          operación {formatDate(dates.end)}.
        </p>
      )}
    </section>
  )
}

// La hoja "Tesoreria": cuánto de la refacción proyectada ya se gastó, y el resultado real.
function Treasury({ data, op, result }) {
  const t = totals(data)
  const projected = num(data.projection.renovation)
  const spentWorks = t.phase.obra
  return (
    <section style={card}>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Tesorería</h3>
      <div className="kpi-grid">
        <Result label="Refacción proyectada" value={formatUsd(projected)} />
        <Result label="Gastado en obra" value={formatUsd(spentWorks)} />
        <Result label="Restante" value={formatUsd(projected - spentWorks)} strong />
        <Result label="Compra (real)" value={formatUsd(t.phase.compra)} />
        <Result label="Costos de venta (real)" value={formatUsd(t.phase.venta)} />
      </div>
      {op.status === 'VENDIDA' && (
        <div className="kpi-grid" style={{ marginTop: 12 }}>
          <Result label="Ganancia real" value={formatUsd(result.realProfit)} strong />
          <Result label="ROI real" value={formatPercent(result.roi)} />
          <Result label="TEA real" value={formatPercent(result.tea)} />
        </div>
      )}
      {op.status === 'VENDIDA' && !Number.isFinite(result.tea) && (
        <p style={{ ...muted, marginTop: 10 }}>Para la TEA real cargá las fechas de reserva (o escritura) y de venta.</p>
      )}
    </section>
  )
}

// Refacción para un cliente: el precio (con adicionales y descuentos), las cuotas y lo cobrado contra lo gastado.
function RenovationIncome({ data, update }) {
  const t = totals(data)
  const collected = t.incomes
  const schedule = renovationSchedule(data, collected)
  const price = schedule.price
  const adjustments = data.adjustments || []
  const adjustmentsTotal = price - num(data.agreedPrice)
  const setPlan = (patch) => update({ plan: { ...data.plan, ...patch } })
  const setAdjustment = (id, patch) => update({ adjustments: adjustments.map((a) => (a.id === id ? { ...a, ...patch } : a)) })
  const weeklyPercent = 100 - num(data.plan.upfrontPercent) - num(data.plan.finalPercent)

  return (
    <section style={card}>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>Cobros del cliente (USD)</h3>
      <p style={{ ...muted, marginBottom: 16 }}>Los pagos que hace el cliente se cargan como ingresos en "Gastos e ingresos".</p>
      <div className="fin-form-grid">
        <MoneyField label="Precio acordado" value={data.agreedPrice} onChange={(v) => update({ agreedPrice: v })} />
        <MoneyField label="Costo estimado" value={data.estimatedCost} onChange={(v) => update({ estimatedCost: v })} />
        <MoneyField label="Anticipo (%)" value={data.plan.upfrontPercent} onChange={(v) => setPlan({ upfrontPercent: v })} />
        <MoneyField label="Pago final (%)" value={data.plan.finalPercent} onChange={(v) => setPlan({ finalPercent: v })} />
        <MoneyField label="Semanas" suffix={`(${weeklyPercent.toLocaleString('es-AR')} % en cuotas)`} value={data.plan.weeks} onChange={(v) => setPlan({ weeks: v })} />
      </div>
      {weeklyPercent < 0 && <p style={{ ...errorText, marginTop: 8 }}>El anticipo y el pago final suman más de 100 %.</p>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, gap: 12, flexWrap: 'wrap' }}>
        <p style={smallLabel}>Adicionales y descuentos</p>
        <button
          type="button"
          className="btn btn-outline"
          style={smallBtn}
          onClick={() => update({ adjustments: [...adjustments, emptyAdjustment(schedule.nextWeek)] })}
        >
          + Adicional o descuento
        </button>
      </div>
      <p style={{ ...muted, marginTop: 6 }}>
        Se reparten en las semanas que faltan (desde la que elijas), así el pago final sigue siendo el {num(data.plan.finalPercent).toLocaleString('es-AR')} % del
        precio final.
      </p>
      {adjustments.map((a) => (
        <div key={a.id} style={{ border: '2px solid var(--black)', padding: 14, marginTop: 12 }}>
          <div className="fin-form-grid">
            <div className="field">
              <label>Tipo</label>
              <select value={a.kind} onChange={(e) => setAdjustment(a.id, { kind: e.target.value })}>
                <option value="ADICIONAL">Adicional</option>
                <option value="DESCUENTO">Descuento</option>
              </select>
            </div>
            <div className="field">
              <label>Descripción</label>
              <input maxLength={200} value={a.description} onChange={(e) => setAdjustment(a.id, { description: e.target.value })} placeholder="Ej: Electricidad" />
            </div>
            <DateField label="Fecha" value={a.date} onChange={(v) => setAdjustment(a.id, { date: v })} />
            <MoneyField label="Monto (USD)" value={a.amount} onChange={(v) => setAdjustment(a.id, { amount: v })} />
            <div className="field">
              <label>Se reparte desde</label>
              <select value={String(Math.min(Math.max(1, num(a.fromWeek) || 1), schedule.weeks + 1))} onChange={(e) => setAdjustment(a.id, { fromWeek: e.target.value })}>
                {Array.from({ length: schedule.weeks }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    Semana {i + 1}
                  </option>
                ))}
                <option value={String(schedule.weeks + 1)}>Pago final</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <ConfirmButton label="Quitar" question="¿Quitar?" onConfirm={() => update({ adjustments: adjustments.filter((x) => x.id !== a.id) })} />
          </div>
        </div>
      ))}

      <div className="kpi-grid" style={{ marginTop: 18 }}>
        <Result label="Precio acordado" value={formatUsd(num(data.agreedPrice))} />
        <Result label="Adicionales y descuentos" value={`${adjustmentsTotal > 0 ? '+' : ''}${formatUsd(adjustmentsTotal)}`} />
        <Result label="Precio final" value={formatUsd(price)} strong />
        <Result label="Cobrado" value={formatUsd(collected)} />
        <Result label="Falta cobrar" value={formatUsd(price - collected)} />
        <Result label="% cobrado" value={formatPercent(price > 0 ? collected / price : NaN)} />
        <Result label="Balance actual" value={formatUsd(t.balance)} strong />
        <Result label="Ganancia esperada" value={formatUsd(price - num(data.estimatedCost))} />
      </div>

      {price > 0 && (
        <div style={{ overflowX: 'auto', marginTop: 18 }}>
          <table className="fin-table">
            <thead>
              <tr>
                <th>Cuota</th>
                <th>Fecha estimada</th>
                <th>Monto</th>
                <th>Cobrado</th>
                <th>Falta</th>
              </tr>
            </thead>
            <tbody>
              {schedule.rows.map((r) => (
                <tr key={r.key}>
                  <td style={{ fontWeight: r.week ? 400 : 700 }}>{r.label}</td>
                  <td>{r.date ? formatDate(r.date) : '—'}</td>
                  <td>{formatUsd(r.amount)}</td>
                  <td>{formatUsd(r.paid)}</td>
                  <td style={{ fontWeight: 700 }}>{r.amount - r.paid > 0.5 ? formatUsd(r.amount - r.paid) : '✓'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// La hoja "Albaniles pago": total del contrato, una parte en pagos semanales y el resto al final.
function Contracts({ data, update, isAdmin }) {
  const contracts = data.contracts || []
  const set = (id, patch) => update({ contracts: contracts.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
  return (
    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ fontSize: '1.05rem' }}>Contratos de mano de obra</h3>
        {isAdmin && (
          <button type="button" className="btn btn-outline" style={smallBtn} onClick={() => update({ contracts: [...contracts, emptyContract()] })}>
            + Contrato
          </button>
        )}
      </div>
      <p style={{ ...muted, marginTop: 6 }}>Los pagos se cargan como gastos eligiendo el contrato en "Pago de contrato".</p>
      {contracts.map((c) => {
        const s = contractSummary(c, data.movements)
        return (
          <div key={c.id} style={{ border: '2px solid var(--black)', padding: 16, marginTop: 14 }}>
            <div className="fin-form-grid">
              <div className="field">
                <label>Quién</label>
                <input maxLength={120} value={c.name} onChange={(e) => set(c.id, { name: e.target.value })} />
              </div>
              <div className="field">
                <label>Moneda</label>
                <select value={c.currency} onChange={(e) => set(c.id, { currency: e.target.value })}>
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <MoneyField label="Total del contrato" value={c.total} onChange={(v) => set(c.id, { total: v })} />
              <MoneyField label="% en pagos semanales" value={c.weeklyPercent} onChange={(v) => set(c.id, { weeklyPercent: v })} />
              <MoneyField label="Semanas estimadas" value={c.weeks} onChange={(v) => set(c.id, { weeks: v })} />
            </div>
            <div className="kpi-grid" style={{ marginTop: 14 }}>
              <Result label="Por semana" value={formatMoney(s.weekly, c.currency)} />
              <Result label="Pago final" value={formatMoney(s.finalPayment, c.currency)} />
              <Result label={`Pagado (${s.payments} pagos)`} value={formatMoney(s.paid, c.currency)} />
              <Result label="Restante" value={formatMoney(s.remaining, c.currency)} strong />
              <Result label="% abonado" value={formatPercent(s.paidPercent)} />
            </div>
            {isAdmin && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <ConfirmButton label="Quitar contrato" question="¿Quitar?" onConfirm={() => update({ contracts: contracts.filter((x) => x.id !== c.id) })} />
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}

// % de cada socio en la operación y los inversores, con lo que le toca a cada uno.
function PartnersAndInvestors({ op, data, update, partners, result, isAdmin }) {
  const socios = partners.filter((p) => p.kind === 'SOCIO' && (p.active || num(data.shares?.[p.id]) > 0))
  const investorsList = partners.filter((p) => p.kind === 'INVERSOR')
  const split = splitAmongPartners(data.shares, result.partnersProfit)
  const total = sharesTotal(data.shares)
  const investors = data.investors || []
  const setInvestor = (id, patch) => update({ investors: investors.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const profitLabel = isClosed(op) ? 'ganancia real' : 'ganancia proyectada'

  return (
    <section style={card}>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>Socios e inversores</h3>
      <p style={{ ...muted, marginBottom: 14 }}>
        Sobre la {profitLabel} ({formatUsd(result.profitForSplit)}): primero se paga a los inversores y el resto se reparte entre los
        socios según su %.
      </p>

      <p style={{ ...smallLabel, marginBottom: 8 }}>Socios</p>
      {socios.length === 0 && <p style={muted}>Cargá socios en "Socios e inversores".</p>}
      <div className="fin-form-grid">
        {socios.map((p) => (
          <div key={p.id} className="field">
            <label>
              {p.name} (%) <span style={{ textTransform: 'none', fontWeight: 400 }}>→ {formatUsd(split[p.id] || 0)}</span>
            </label>
            <MoneyInput value={data.shares?.[p.id] ?? ''} onChange={(v) => update({ shares: { ...data.shares, [p.id]: v } })} />
          </div>
        ))}
      </div>
      {socios.length > 0 && Math.abs(total - 100) > 0.01 && (
        <p style={{ ...errorText, marginTop: 8 }}>Los % suman {total.toLocaleString('es-AR')}: se reparte en proporción, pero revisalo.</p>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, gap: 12, flexWrap: 'wrap' }}>
        <p style={smallLabel}>Inversores</p>
        {isAdmin && investorsList.length > 0 && (
          <button
            type="button"
            className="btn btn-outline"
            style={smallBtn}
            onClick={() => update({ investors: [...investors, { id: newId(), partnerId: investorsList[0].id, amount: '', returnType: 'PERCENT', value: '' }] })}
          >
            + Inversor
          </button>
        )}
      </div>
      {investorsList.length === 0 && <p style={{ ...muted, marginTop: 6 }}>Para sumar un inversor, primero cargalo en "Socios e inversores" como Inversor.</p>}
      {investors.map((inv) => {
        const payout = result.investors.find((i) => i.id === inv.id)?.payout || 0
        return (
          <div key={inv.id} style={{ border: '2px solid var(--black)', padding: 14, marginTop: 12 }}>
            <div className="fin-form-grid">
              <div className="field">
                <label>Inversor</label>
                <select value={inv.partnerId} onChange={(e) => setInvestor(inv.id, { partnerId: Number(e.target.value) })}>
                  {investorsList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <MoneyField label="Monto invertido (USD)" value={inv.amount} onChange={(v) => setInvestor(inv.id, { amount: v })} />
              <div className="field">
                <label>Se le paga</label>
                <select value={inv.returnType} onChange={(e) => setInvestor(inv.id, { returnType: e.target.value })}>
                  <option value="PERCENT">% de la ganancia</option>
                  <option value="FIXED">Monto fijo (USD)</option>
                </select>
              </div>
              <MoneyField label={inv.returnType === 'FIXED' ? 'Monto (USD)' : '% de la ganancia'} value={inv.value} onChange={(v) => setInvestor(inv.id, { value: v })} />
            </div>
            <p style={{ marginTop: 10, fontSize: '0.9rem' }}>
              Gana <strong>{formatUsd(payout)}</strong> y recupera {formatUsd(num(inv.amount))}: se le devuelven{' '}
              <strong>{formatUsd(payout + num(inv.amount))}</strong>.
            </p>
            {isAdmin && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <ConfirmButton label="Quitar" question="¿Quitar?" onConfirm={() => update({ investors: investors.filter((x) => x.id !== inv.id) })} />
              </div>
            )}
          </div>
        )
      })}

      <div className="kpi-grid" style={{ marginTop: 18 }}>
        <Result label="Para inversores" value={formatUsd(result.investorsTotal)} />
        <Result label="Para socios" value={formatUsd(result.partnersProfit)} strong />
      </div>
    </section>
  )
}

// Lo primero que ve un inversor: cuánto puso y cuánto le toca.
function InvestorView({ me, result }) {
  const mine = result.investors.filter((i) => Number(i.partnerId) === me.partnerId)
  const amount = mine.reduce((s, i) => s + num(i.amount), 0)
  const payout = mine.reduce((s, i) => s + i.payout, 0)
  return (
    <section style={card}>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Tu inversión</h3>
      <div className="kpi-grid">
        <Result label="Invertiste" value={formatUsd(amount)} />
        <Result label="Tu ganancia" value={formatUsd(payout)} />
        <Result label="Te devolvemos" value={formatUsd(amount + payout)} strong />
      </div>
      <p style={{ ...muted, marginTop: 12 }}>Calculado sobre la ganancia {result.profitForSplit === result.realProfit ? 'real' : 'proyectada'} de la operación.</p>
    </section>
  )
}
