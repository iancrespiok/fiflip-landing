import { formatUsd, operationResult, statusesFor } from './financeModel.js'
import { card, muted, smallLabel } from './financeUi.js'

// Operaciones de un tipo agrupadas por estado: en los flips, "Reservada" y "Comprada" son las
// propiedades en etapa de compra (todavía sin obra).
export default function AdminOperationsList({ type, operations, canCreate, onOpen, onCreate }) {
  const statuses = statusesFor(type)
  const isFlip = type === 'FLIP'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>{isFlip ? 'Flips' : 'Refacciones'}</h2>
        {canCreate && (
          <button className="btn" onClick={onCreate}>
            + {isFlip ? 'Nuevo flip' : 'Nueva refacción'}
          </button>
        )}
      </div>

      {operations.length === 0 && <p style={{ ...card, ...muted }}>Todavía no hay {isFlip ? 'flips' : 'refacciones'} cargados.</p>}

      {statuses.map((status) => {
        const ops = operations.filter((o) => o.status === status.key)
        if (!ops.length) return null
        return (
          <section key={status.key} style={{ marginBottom: 28 }}>
            <h3 style={{ ...smallLabel, marginBottom: 10 }}>
              {status.label} ({ops.length}){status.hint && <span style={{ ...muted, textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}> · {status.hint}</span>}
            </h3>
            <div className="op-grid">
              {ops.map((op) => (
                <OperationCard key={op.id} op={op} onOpen={() => onOpen(op)} />
              ))}
            </div>
          </section>
        )
      })}

      <style>{`
        .op-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
        .op-card { text-align: left; background: var(--white); border: 2px solid var(--black); padding: 18px; cursor: pointer; font: inherit; color: inherit; transition: transform 0.15s ease, box-shadow 0.15s ease; }
        .op-card:hover { transform: translate(-3px, -3px); box-shadow: 5px 5px 0 var(--black); }
      `}</style>
    </div>
  )
}

function OperationCard({ op, onOpen }) {
  const r = operationResult(op)
  const closed = ['VENDIDA', 'CAIDA', 'TERMINADA', 'CANCELADA'].includes(op.status)
  const subtitle = op.type === 'FLIP' ? op.data.address : [op.data.client, op.data.address].filter(Boolean).join(' · ')
  return (
    <button className="op-card" onClick={onOpen}>
      <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>{op.name}</p>
      {subtitle && <p style={{ ...muted, marginTop: 2 }}>{subtitle}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
        <Stat label="Gastado" value={formatUsd(r.totals.expenses)} />
        <Stat label={op.type === 'FLIP' ? 'Ingresado' : 'Cobrado'} value={formatUsd(r.totals.incomes)} />
        <Stat label={closed ? 'Ganancia' : 'Ganancia proyectada'} value={formatUsd(closed ? r.realProfit : r.projectedProfit)} />
        <Stat label="Balance" value={formatUsd(r.totals.balance)} />
      </div>
    </button>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gray-700)' }}>{label}</p>
      <p style={{ fontWeight: 700 }}>{value}</p>
    </div>
  )
}
