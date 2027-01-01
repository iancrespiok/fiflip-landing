import { useState } from 'react'
import { AdjustmentModal, ProviderModal } from './PlanModals.jsx'
import {
  adjustmentAmount,
  contractPayments,
  contractSchedule,
  emptyContract,
  formatDate,
  formatMoney,
  formatPercent,
  inContractCurrency,
  num,
} from './financeModel.js'
import { Line, Progress, ScheduleTable, Tag } from './financeParts.jsx'
import { muted, smallBtn, smallLabel } from './financeUi.js'

// Los proveedores de la operación (la hoja "Albaniles pago", pero para cualquier rubro): lo acordado,
// el plan (por ejemplo 70 % por semana y 30 % al final), los adicionales y descuentos prorrateados,
// los adelantos que se descuentan del pago final, y los pagos (que son gastos de la operación).
export default function AdminProviders({ op, isAdmin, canAdd, canChange, saveData, onNewPayment, onOpenMovement }) {
  const [modal, setModal] = useState(null) // { kind: 'provider' | 'adjustment', contract, adjustment }
  const contracts = op.data.contracts || []

  const saveContract = (c) => {
    const exists = contracts.some((x) => x.id === c.id)
    return saveData({ contracts: exists ? contracts.map((x) => (x.id === c.id ? c : x)) : [...contracts, c] })
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <p style={muted}>Lo que se le paga a cada proveedor. Los pagos se suman a los gastos de la operación.</p>
        {isAdmin && (
          <button className="btn" style={smallBtn} onClick={() => setModal({ kind: 'provider', contract: emptyContract() })}>
            + Proveedor
          </button>
        )}
      </div>

      {contracts.length === 0 && <p style={{ background: 'var(--white)', border: '2px solid var(--black)', padding: 24, ...muted }}>Todavía no hay proveedores.</p>}

      <div className="prov-grid">
        {contracts.map((c) => (
          <ProviderCard
            key={c.id}
            contract={c}
            data={op.data}
            isAdmin={isAdmin}
            canAdd={canAdd}
            canChange={canChange}
            onEdit={() => setModal({ kind: 'provider', contract: c })}
            onAdjustment={(adjustment) => setModal({ kind: 'adjustment', contract: c, adjustment })}
            onNewPayment={onNewPayment}
            onOpenMovement={onOpenMovement}
          />
        ))}
      </div>

      {modal?.kind === 'provider' && (
        <ProviderModal
          initial={modal.contract}
          onSave={saveContract}
          onDelete={
            contracts.some((x) => x.id === modal.contract.id) && contractPayments(modal.contract, op.data.movements).length === 0
              ? () => saveData({ contracts: contracts.filter((x) => x.id !== modal.contract.id) })
              : null
          }
          onClose={() => setModal(null)}
        />
      )}
      {modal?.kind === 'adjustment' && (
        <AdjustmentModal
          initial={modal.adjustment}
          schedule={contractSchedule(modal.contract, op.data)}
          currencyLabel={modal.contract.currency}
          finalPercent={modal.contract.plan.finalPercent}
          onSave={(a) => {
            const list = modal.contract.adjustments || []
            const exists = list.some((x) => x.id === a.id)
            return saveContract({ ...modal.contract, adjustments: exists ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a] })
          }}
          onDelete={modal.adjustment && (() => saveContract({ ...modal.contract, adjustments: modal.contract.adjustments.filter((x) => x.id !== modal.adjustment.id) }))}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

function ProviderCard({ contract: c, data, isAdmin, canAdd, canChange, onEdit, onAdjustment, onNewPayment, onOpenMovement }) {
  const s = contractSchedule(c, data)
  const payments = contractPayments(c, data.movements).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const money = (n) => formatMoney(n, c.currency)
  const plan = c.plan
  const weeklyPercent = 100 - num(plan.upfrontPercent) - num(plan.finalPercent)
  const next = s.nextRow
  const name = c.name || 'Proveedor'

  return (
    <section style={{ background: 'var(--white)', border: '2px solid var(--black)', padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ fontSize: '1.15rem' }}>{name}</h3>
          <p style={muted}>
            {[c.service, c.currency === 'ARS' ? 'en pesos' : 'en dólares'].filter(Boolean).join(' · ')} ·{' '}
            {num(plan.upfrontPercent) > 0 && `${num(plan.upfrontPercent).toLocaleString('es-AR')} % anticipo · `}
            {weeklyPercent.toLocaleString('es-AR')} % en {num(plan.weeks)} semanas · {num(plan.finalPercent).toLocaleString('es-AR')} % final
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canAdd && (
            <>
              <button className="btn" style={smallBtn} onClick={() => onNewPayment(c, { description: next ? `${name} ${next.label.toLowerCase()}` : name })}>
                + Pago
              </button>
              <button className="btn btn-outline" style={smallBtn} onClick={() => onNewPayment(c, { description: `${name} adelanto`, advance: true })}>
                + Adelanto
              </button>
            </>
          )}
          {isAdmin && (
            <button className="btn btn-outline" style={smallBtn} onClick={onEdit}>
              Editar
            </button>
          )}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <Line label="Total acordado" value={money(num(c.total))} />
        {(c.adjustments || []).map((a) => (
          <div key={a.id} className="fin-line" style={{ cursor: isAdmin ? 'pointer' : 'default', paddingLeft: 10 }} onClick={isAdmin ? () => onAdjustment(a) : undefined}>
            <span>
              {a.kind === 'DESCUENTO' ? '− ' : '+ '}
              {a.description}
              {a.date && <span style={{ ...muted, marginLeft: 6 }}>{formatDate(a.date)}</span>}
            </span>
            <span>{money(adjustmentAmount(a))}</span>
          </div>
        ))}
        {isAdmin && (
          <button className="btn btn-outline" style={{ ...smallBtn, margin: '10px 0 4px' }} onClick={() => onAdjustment(null)}>
            + Adicional o descuento
          </button>
        )}
        <Line label="Total final" value={money(s.price)} strong />
        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
          <span style={smallLabel}>Pagado</span>
          <span style={{ fontWeight: 700 }}>{formatPercent(s.paidPercent)}</span>
        </div>
        <Progress value={s.paidPercent} />
        <Line label="Pagado" hint={s.advances > 0 ? `incluye ${money(s.advances)} de adelantos` : null} value={money(s.paid)} />
        <Line label="Restante" value={money(s.remaining)} strong />
      </div>

      <div style={{ marginTop: 18 }}>
        <p style={{ ...smallLabel, marginBottom: 6 }}>Cuotas</p>
        <div style={{ overflowX: 'auto' }}>
          <ScheduleTable schedule={s} currency={c.currency} />
        </div>
      </div>
      <div style={{ marginTop: 18 }}>
        <p style={{ ...smallLabel, marginBottom: 6 }}>Pagos ({payments.length})</p>
        {payments.length === 0 ? (
          <p style={muted}>Todavía no hay pagos.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="fin-table">
              <tbody>
                {payments.map((m) => (
                  <tr key={m.id} className={canChange(m) ? 'clickable' : undefined} onClick={canChange(m) ? () => onOpenMovement(m) : undefined}>
                    <td>{formatDate(m.date)}</td>
                    <td style={{ whiteSpace: 'normal' }}>
                      {m.description} {m.advance && <Tag>Adelanto</Tag>}
                    </td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      {money(inContractCurrency(m, c))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
