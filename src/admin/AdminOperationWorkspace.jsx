import { useEffect, useState } from 'react'
import AdminProviders from './AdminProviders.jsx'
import MoneyInput from './MoneyInput.jsx'
import MovementModal from './MovementModal.jsx'
import OperationDataModal from './OperationDataModal.jsx'
import { AdjustmentModal } from './PlanModals.jsx'
import { fetchDolar, savedDolarType } from './dolar.js'
import { parseOperation } from './financeApi.js'
import {
  EXPENSE_CATEGORIES,
  adjustmentAmount,
  categoryLabel,
  clientSchedule,
  contractSchedule,
  emptyMovement,
  flipProjection,
  formatDate,
  formatMoney,
  formatPercent,
  formatUsd,
  isClosed,
  memberIds,
  movementArs,
  movementUsd,
  newId,
  num,
  operationResult,
  projectedDates,
  sharesTotal,
  splitAmongPartners,
  statusLabel,
  totals,
} from './financeModel.js'
import { Line, Progress, Result, ScheduleTable, Tag } from './financeParts.jsx'
import ConfirmButton from './ConfirmButton.jsx'
import { card, errorText, muted, smallBtn, smallLabel } from './financeUi.js'

// Una operación abierta, pensada para escritorio: a la izquierda los gastos, en el medio los ingresos
// (los pagos del cliente) y a la derecha el resumen. Todo se carga con pop-ups y se guarda en el acto.
// Aparte, los proveedores (albañiles, etc.) y los socios e inversores.
export default function AdminOperationWorkspace({ api, me, operation, partners, onChanged, onDeleted, onBack }) {
  const [op, setOp] = useState(operation)
  const [view, setView] = useState('cuentas')
  const [modal, setModal] = useState(null) // { kind: 'movement' | 'data' | 'adjustment', ... }
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error' | 'conflict', text }
  const [display, setDisplay] = useState(savedDisplay) // ver los movimientos en USD o en ARS
  const [todayRate, setTodayRate] = useState(null) // para pasar a pesos lo que no tiene cotización

  useEffect(() => {
    if (display !== 'ARS' || todayRate) return
    fetchDolar(null, savedDolarType()).then((r) => r && setTodayRate(r.rate))
  }, [display, todayRate])

  const changeDisplay = (value) => {
    setDisplay(value)
    try {
      localStorage.setItem(DISPLAY_KEY, value)
    } catch {
      // sin almacenamiento: vuelve a USD la próxima vez
    }
  }

  const isAdmin = me.role === 'ADMIN'
  const isFlip = op.type === 'FLIP'
  const canAdd = isAdmin || (me.role === 'SOCIO' && (op.memberIds || []).includes(me.partnerId))
  const canChange = (m) => isAdmin || (canAdd && m.createdBy === me.partnerId)
  const data = op.data
  const movements = data.movements || []
  const lastRate = [...movements].reverse().find((m) => m.currency === 'ARS' && m.rate)?.rate || data.lastRate || ''

  const apply = (raw) => {
    const fresh = parseOperation(raw)
    setOp(fresh)
    onChanged(fresh)
  }

  // Guarda la operación entera (todo menos lo que cambió otro en el medio: el backend avisa con 409).
  const save = async ({ name = op.name, status = op.status, data: newData = op.data }) => {
    try {
      const raw = await api.request(`/operations/${op.id}`, {
        method: 'PUT',
        body: { type: op.type, name, status, memberIds: memberIds(newData), data: JSON.stringify(newData), expectedUpdatedAt: op.updatedAt },
      })
      apply(raw)
      setMessage(null)
    } catch (err) {
      if (err.status === 409) setMessage({ type: 'conflict', text: err.message })
      throw err
    }
  }
  const saveData = (patch) => save({ data: { ...op.data, ...patch } })

  const reload = async () => {
    setMessage(null)
    try {
      apply(await api.request(`/operations/${op.id}`))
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

  const openMovement = (m) => setModal({ kind: 'movement', movement: m })
  const newExpense = (patch = {}) => openMovement({ ...emptyMovement('EXPENSE', 'ARS', lastRate), ...patch })
  const newIncome = () => openMovement({ ...emptyMovement('INCOME', 'USD', lastRate), description: suggestedIncome(op) })

  const result = operationResult(op)
  const views = [
    { key: 'cuentas', label: 'Gastos e ingresos' },
    { key: 'proveedores', label: `Proveedores${data.contracts.length ? ` (${data.contracts.length})` : ''}` },
    ...(me.role !== 'INVERSOR' ? [{ key: 'socios', label: 'Socios e inversores' }] : []),
  ]
  const subtitle = [isFlip ? null : data.client, data.address].filter(Boolean).join(' · ')

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <button type="button" className="btn btn-outline" style={{ ...smallBtn, marginBottom: 12 }} onClick={onBack}>
            ← {isFlip ? 'Flips' : 'Refacciones'}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '1.6rem' }}>{op.name}</h2>
            <Tag dark>{statusLabel(op.type, op.status)}</Tag>
          </div>
          {subtitle && <p style={{ ...muted, marginTop: 4 }}>{subtitle}</p>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {view === 'cuentas' && <CurrencySwitch value={display} onChange={changeDisplay} />}
          {views.map((v) => (
            <button key={v.key} className={view === v.key ? 'btn' : 'btn btn-outline'} style={{ padding: '10px 16px', fontSize: '0.8rem' }} onClick={() => setView(v.key)}>
              {v.label}
            </button>
          ))}
          {isAdmin && (
            <button className="btn btn-outline" style={{ padding: '10px 16px', fontSize: '0.8rem' }} onClick={() => setModal({ kind: 'data' })}>
              Editar datos
            </button>
          )}
        </div>
      </div>

      {message && (
        <p style={{ ...(message.type === 'ok' ? { color: '#2e7d32', fontSize: '0.88rem' } : errorText), marginBottom: 14 }}>
          {message.text}{' '}
          {message.type === 'conflict' && (
            <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={reload}>
              Recargar
            </button>
          )}
          {message.type !== 'conflict' && (
            <button type="button" onClick={() => setMessage(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }} aria-label="Cerrar aviso">
              ✕
            </button>
          )}
        </p>
      )}

      {me.role === 'INVERSOR' && <InvestorView me={me} result={result} />}

      {view === 'cuentas' && (
        <div className="ws-grid">
          <MovementsColumn
            title="Gastos"
            kind="EXPENSE"
            movements={movements}
            contracts={data.contracts}
            partners={partners}
            canAdd={canAdd}
            canChange={canChange}
            display={display}
            todayRate={todayRate}
            onAdd={() => newExpense()}
            addLabel="+ Gasto"
            onOpen={openMovement}
            filterable
          />
          <MovementsColumn
            title={isFlip ? 'Ingresos' : 'Pagos del cliente'}
            kind="INCOME"
            movements={movements}
            contracts={data.contracts}
            partners={partners}
            canAdd={canAdd}
            canChange={canChange}
            display={display}
            todayRate={todayRate}
            onAdd={newIncome}
            addLabel={isFlip ? '+ Ingreso' : '+ Pago'}
            onOpen={openMovement}
          />
          <div className="ws-col">
            <div className="ws-scroll">
              {isFlip ? (
                <FlipSummary op={op} result={result} onProviders={() => setView('proveedores')} />
              ) : (
                <RenovationSummary
                  op={op}
                  isAdmin={isAdmin}
                  onAdjustment={(adjustment) => setModal({ kind: 'adjustment', adjustment })}
                  onProviders={() => setView('proveedores')}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'proveedores' && (
        <AdminProviders
          op={op}
          isAdmin={isAdmin}
          canAdd={canAdd}
          canChange={canChange}
          saveData={saveData}
          onNewPayment={(contract, patch) =>
            newExpense({ contractId: contract.id, category: 'MANO_OBRA', currency: contract.currency, ...patch })
          }
          onOpenMovement={openMovement}
        />
      )}

      {view === 'socios' && <PartnersAndInvestors key={op.updatedAt} op={op} partners={partners} isAdmin={isAdmin} onSave={saveData} />}

      {modal?.kind === 'movement' && (
        <MovementModal
          api={api}
          op={op}
          initial={modal.movement}
          canDelete={!!modal.movement.id && canChange(modal.movement)}
          onSaved={apply}
          onMessage={setMessage}
          onSaveClientEmail={isAdmin ? (email) => saveData({ clientEmail: email }) : null}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.kind === 'data' && <OperationDataModal op={op} onSave={save} onDelete={remove} onClose={() => setModal(null)} />}
      {modal?.kind === 'adjustment' && (
        <AdjustmentModal
          initial={modal.adjustment}
          schedule={clientSchedule(data)}
          currencyLabel="USD"
          finalPercent={data.plan.finalPercent}
          onSave={(a) => {
            const list = data.adjustments || []
            const exists = list.some((x) => x.id === a.id)
            return saveData({ adjustments: exists ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a] })
          }}
          onDelete={modal.adjustment && (() => saveData({ adjustments: data.adjustments.filter((x) => x.id !== modal.adjustment.id) }))}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

const DISPLAY_KEY = 'fiflip_fin_moneda'

function savedDisplay() {
  try {
    return localStorage.getItem(DISPLAY_KEY) === 'ARS' ? 'ARS' : 'USD'
  } catch {
    return 'USD'
  }
}

// Selector USD / ARS para los montos de las columnas.
function CurrencySwitch({ value, onChange }) {
  return (
    <div role="group" aria-label="Ver montos en" style={{ display: 'inline-flex', border: '2px solid var(--black)' }}>
      {[
        ['USD', 'US$'],
        ['ARS', '$ Pesos'],
      ].map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          style={{
            padding: '8px 14px',
            fontSize: '0.78rem',
            fontWeight: 700,
            fontFamily: 'inherit',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            border: 'none',
            cursor: 'pointer',
            background: value === key ? 'var(--black)' : 'var(--white)',
            color: value === key ? 'var(--white)' : 'var(--black)',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// La descripción sugerida para el próximo pago del cliente: la cuota que sigue.
function suggestedIncome(op) {
  if (op.type !== 'REFACCION' || !num(op.data.agreedPrice)) return ''
  const next = clientSchedule(op.data).nextRow
  return next ? `Pago ${next.label.toLowerCase()}` : ''
}

// Una columna de movimientos (gastos o ingresos): total arriba, botón para agregar y la lista. Tocar
// una fila abre el pop-up para editarla.
function MovementsColumn({ title, kind, movements, contracts, partners, canAdd, canChange, onAdd, addLabel, onOpen, filterable, display, todayRate }) {
  const [filter, setFilter] = useState('')
  const own = movements.filter((m) => (kind === 'INCOME' ? m.kind === 'INCOME' : m.kind !== 'INCOME'))
  const visible = own.filter((m) => !filter || m.category === filter).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const inArs = display === 'ARS'
  const total = visible.reduce((s, m) => s + (inArs ? movementArs(m, todayRate).value : movementUsd(m)), 0)
  const approx = inArs && visible.some((m) => movementArs(m, todayRate).approx)
  const used = EXPENSE_CATEGORIES.filter((c) => own.some((m) => m.category === c.key))
  const contractName = (id) => contracts.find((c) => c.id === id)?.name
  const who = (m) => (m.createdBy ? partners.find((p) => p.id === m.createdBy)?.name || 'Socio' : null)

  return (
    <section className="ws-col">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h3 style={{ fontSize: '1.05rem' }}>{title}</h3>
          <p style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 2 }}>
            {approx && '≈ '}
            {inArs ? formatMoney(total, 'ARS') : formatUsd(total)}
          </p>
          <p style={muted}>
            {visible.length} {visible.length === 1 ? 'movimiento' : 'movimientos'}
            {filter && ` de ${categoryLabel(filter)}`}
          </p>
        </div>
        {canAdd && (
          <button className="btn" style={smallBtn} onClick={onAdd}>
            {addLabel}
          </button>
        )}
      </div>
      {filterable && used.length > 1 && (
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ marginTop: 12, padding: '6px 8px', border: '2px solid var(--black)', fontFamily: 'inherit', fontSize: '0.85rem' }}>
          <option value="">Todas las categorías</option>
          {used.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      )}
      <div className="ws-scroll" style={{ marginTop: 12 }}>
        {visible.length === 0 ? (
          <p style={{ ...muted, padding: '12px 0' }}>Todavía no hay nada cargado.</p>
        ) : (
          <table className="fin-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th className="num">Monto</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((m) => {
                const editable = canChange(m)
                const provider = m.contractId && contractName(m.contractId)
                return (
                  <tr key={m.id} className={editable ? 'clickable' : undefined} onClick={editable ? () => onOpen(m) : undefined} title={editable ? 'Editar' : undefined}>
                    <td>{formatDate(m.date)}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 140 }}>
                      <div>{m.description}</div>
                      <div style={{ ...muted, fontSize: '0.76rem', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
                        <span>{provider || categoryLabel(m.category)}</span>
                        {m.advance && <Tag>Adelanto</Tag>}
                        {m.notifiedAt && <Tag>✉ Avisado</Tag>}
                        {who(m) && <span>· {who(m)}</span>}
                      </div>
                    </td>
                    <td className="num">
                      <Amount m={m} inArs={inArs} todayRate={todayRate} />
                    </td>
                    <td>
                      {m.receiptUrl ? (
                        <a href={m.receiptUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title={m.receiptName || 'Comprobante'}>
                          📎
                        </a>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

// El monto de un movimiento en la moneda elegida; abajo, en gris, el original si es otra moneda.
function Amount({ m, inArs, todayRate }) {
  if (!inArs) {
    return (
      <>
        <div style={{ fontWeight: 700 }}>{formatUsd(movementUsd(m))}</div>
        {m.currency === 'ARS' && <div style={{ ...muted, fontSize: '0.76rem' }}>{formatMoney(num(m.amount), 'ARS')}</div>}
      </>
    )
  }
  const ars = movementArs(m, todayRate)
  return (
    <>
      <div style={{ fontWeight: 700 }} title={ars.approx ? 'Sin cotización guardada: calculado con el dólar de hoy' : undefined}>
        {ars.approx && '≈ '}
        {formatMoney(ars.value, 'ARS')}
      </div>
      {m.currency === 'USD' && <div style={{ ...muted, fontSize: '0.76rem' }}>{formatUsd(num(m.amount))}</div>}
    </>
  )
}

// Panel derecho de una refacción: precio (con adicionales y descuentos), cobros, resultado y cuotas.
function RenovationSummary({ op, isAdmin, onAdjustment, onProviders }) {
  const data = op.data
  const t = totals(data)
  const s = clientSchedule(data)
  const adjustments = data.adjustments || []
  const plan = data.plan
  const weeklyPercent = 100 - num(plan.upfrontPercent) - num(plan.finalPercent)
  const estimated = num(data.estimatedCost)

  return (
    <div>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>Resumen</h3>
      <Line label="Precio acordado" value={formatUsd(num(data.agreedPrice))} />
      {adjustments.map((a) => (
        <div
          key={a.id}
          className="fin-line"
          style={{ cursor: isAdmin ? 'pointer' : 'default', paddingLeft: 10 }}
          onClick={isAdmin ? () => onAdjustment(a) : undefined}
          title={isAdmin ? 'Editar' : undefined}
        >
          <span>
            {a.kind === 'DESCUENTO' ? '− ' : '+ '}
            {a.description || (a.kind === 'DESCUENTO' ? 'Descuento' : 'Adicional')}
            {a.date && <span style={{ ...muted, marginLeft: 6 }}>{formatDate(a.date)}</span>}
          </span>
          <span>{formatUsd(adjustmentAmount(a))}</span>
        </div>
      ))}
      {isAdmin && (
        <button className="btn btn-outline" style={{ ...smallBtn, margin: '10px 0 4px' }} onClick={() => onAdjustment(null)}>
          + Adicional o descuento
        </button>
      )}
      <Line label="Precio final" value={formatUsd(s.price)} strong />

      <div style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
          <span style={smallLabel}>Cobrado</span>
          <span style={{ fontWeight: 700 }}>{formatPercent(s.paidPercent)}</span>
        </div>
        <Progress value={s.paidPercent} />
      </div>
      <Line label="Cobrado" value={formatUsd(s.paid)} />
      <Line label="Falta cobrar" value={formatUsd(s.remaining)} strong />
      <Line label="Gastado" value={formatUsd(t.expenses)} />
      <Line label="Balance actual" hint="cobrado − gastado" value={formatUsd(t.balance)} />
      {estimated > 0 && <Line label="Ganancia esperada" hint="precio − costo estimado" value={formatUsd(s.price - estimated)} />}
      <Line label="Si se cobra todo" hint="precio − gastado" value={formatUsd(s.price - t.expenses)} />

      <ProvidersBrief op={op} onProviders={onProviders} />

      <p style={{ ...smallLabel, margin: '22px 0 4px' }}>Cuotas del cliente</p>
      <p style={{ ...muted, marginBottom: 8 }}>
        {num(plan.upfrontPercent).toLocaleString('es-AR')} % anticipo · {weeklyPercent.toLocaleString('es-AR')} % en {num(plan.weeks)} semanas ·{' '}
        {num(plan.finalPercent).toLocaleString('es-AR')} % final
      </p>
      {s.price > 0 ? <ScheduleTable schedule={s} currency="USD" /> : <p style={muted}>Cargá el precio acordado en "Editar datos".</p>}

      {data.notes && (
        <>
          <p style={{ ...smallLabel, margin: '22px 0 6px' }}>Notas</p>
          <p style={{ ...muted, whiteSpace: 'pre-wrap' }}>{data.notes}</p>
        </>
      )}
    </div>
  )
}

// Cuánto se le pagó y cuánto falta pagarle a cada proveedor.
function ProvidersBrief({ op, onProviders }) {
  const contracts = op.data.contracts || []
  if (!contracts.length) return null
  return (
    <>
      <p style={{ ...smallLabel, margin: '22px 0 4px' }}>Proveedores</p>
      {contracts.map((c) => {
        const s = contractSchedule(c, op.data)
        return <Line key={c.id} label={c.name || 'Proveedor'} hint={`${formatPercent(s.paidPercent)} pagado`} value={`falta ${formatMoney(s.remaining, c.currency)}`} />
      })}
      <button className="btn btn-outline" style={{ ...smallBtn, marginTop: 10 }} onClick={onProviders}>
        Ver proveedores
      </button>
    </>
  )
}

// Panel derecho de un flip: la proyección, la tesorería y, si se vendió, el resultado real.
function FlipSummary({ op, result, onProviders }) {
  const data = op.data
  const p = data.projection
  const r = flipProjection(p)
  const t = totals(data)
  const start = data.dates.reservedAt || data.dates.purchasedAt
  const dates = projectedDates(start, p)
  const projected = num(p.renovation)
  return (
    <div>
      <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>Proyección</h3>
      <Line label="Inversión inicial" value={formatUsd(r.investment)} />
      <Line label="Monto de retiro" value={formatUsd(r.withdrawal)} />
      <Line label="Ganancia neta" value={formatUsd(r.profit)} strong />
      <Line label="ROI" value={formatPercent(r.roi)} />
      <Line label="TEA" value={formatPercent(r.tea)} />
      <Line label="Tiempo total" value={`${r.months.toLocaleString('es-AR')} meses`} />
      {dates && (
        <p style={{ ...muted, marginTop: 8 }}>
          Desde {formatDate(start)}: obra del {formatDate(dates.worksStart)} al {formatDate(dates.worksEnd)}, fin {formatDate(dates.end)}.
        </p>
      )}

      <h3 style={{ fontSize: '1.05rem', margin: '22px 0 10px' }}>Tesorería</h3>
      <Line label="Refacción proyectada" value={formatUsd(projected)} />
      <Line label="Gastado en obra" value={formatUsd(t.phase.obra)} />
      <Line label="Restante" value={formatUsd(projected - t.phase.obra)} strong />
      <Line label="Compra (real)" value={formatUsd(t.phase.compra)} />
      <Line label="Costos de venta (real)" value={formatUsd(t.phase.venta)} />
      <Line label="Balance actual" value={formatUsd(t.balance)} />

      {op.status === 'VENDIDA' && (
        <>
          <h3 style={{ fontSize: '1.05rem', margin: '22px 0 10px' }}>Resultado real</h3>
          <Line label="Ganancia real" value={formatUsd(result.realProfit)} strong />
          <Line label="ROI real" value={formatPercent(result.roi)} />
          <Line label="TEA real" value={formatPercent(result.tea)} />
          {!Number.isFinite(result.tea) && <p style={{ ...muted, marginTop: 8 }}>Para la TEA real cargá las fechas de reserva (o escritura) y de venta.</p>}
        </>
      )}
      <ProvidersBrief op={op} onProviders={onProviders} />
    </div>
  )
}

// % de cada socio en la operación y los inversores, con lo que le toca a cada uno.
function PartnersAndInvestors({ op, partners, isAdmin, onSave }) {
  const [data, setData] = useState(op.data)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (patch) => setData((d) => ({ ...d, ...patch }))
  const dirty = JSON.stringify([data.shares, data.investors]) !== JSON.stringify([op.data.shares, op.data.investors])
  const live = operationResult({ ...op, data })
  const socios = partners.filter((p) => p.kind === 'SOCIO' && (p.active || num(data.shares?.[p.id]) > 0))
  const investorsList = partners.filter((p) => p.kind === 'INVERSOR')
  const split = splitAmongPartners(data.shares, live.partnersProfit)
  const total = sharesTotal(data.shares)
  const investors = data.investors || []
  const setInvestor = (id, patch) => update({ investors: investors.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const profitLabel = isClosed(op) ? 'ganancia real' : 'ganancia proyectada'

  const submit = async () => {
    setError('')
    setBusy(true)
    try {
      await onSave({ shares: data.shares, investors: data.investors })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section style={{ ...card, maxWidth: 1100 }}>
      <fieldset className="fin-fieldset" disabled={!isAdmin}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
          <h3 style={{ fontSize: '1.05rem' }}>Socios e inversores</h3>
          {isAdmin && (
            <button className="btn" style={smallBtn} onClick={submit} disabled={busy || !dirty}>
              {busy ? 'Guardando…' : dirty ? 'Guardar' : 'Guardado ✓'}
            </button>
          )}
        </div>
        <p style={{ ...muted, marginBottom: 14 }}>
          Sobre la {profitLabel} ({formatUsd(live.profitForSplit)}): primero se paga a los inversores y el resto se reparte entre los socios
          según su %.
        </p>
        {error && <p style={{ ...errorText, marginBottom: 12 }}>{error}</p>}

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
          const payout = live.investors.find((i) => i.id === inv.id)?.payout || 0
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
                <div className="field">
                  <label>Monto invertido (USD)</label>
                  <MoneyInput value={inv.amount} onChange={(v) => setInvestor(inv.id, { amount: v })} />
                </div>
                <div className="field">
                  <label>Se le paga</label>
                  <select value={inv.returnType} onChange={(e) => setInvestor(inv.id, { returnType: e.target.value })}>
                    <option value="PERCENT">% de la ganancia</option>
                    <option value="FIXED">Monto fijo (USD)</option>
                  </select>
                </div>
                <div className="field">
                  <label>{inv.returnType === 'FIXED' ? 'Monto (USD)' : '% de la ganancia'}</label>
                  <MoneyInput value={inv.value} onChange={(v) => setInvestor(inv.id, { value: v })} />
                </div>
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
          <Result label="Para inversores" value={formatUsd(live.investorsTotal)} />
          <Result label="Para socios" value={formatUsd(live.partnersProfit)} strong />
        </div>
      </fieldset>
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
