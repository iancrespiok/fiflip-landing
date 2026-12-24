import { capitalSummary, formatPercent, formatUsd, statusLabel } from './financeModel.js'
import { card, muted, smallLabel } from './financeUi.js'

// Capital de la empresa y de cada socio, y dónde está la plata ahora.
export default function AdminFinanceSummary({ operations, partners, capitalMovements, onOpen }) {
  const s = capitalSummary(operations, partners, capitalMovements)
  const pipeline = ['RESERVADA', 'COMPRADA', 'EN_OBRA', 'EN_VENTA'].map((status) => {
    const items = s.open.filter(({ op }) => op.type === 'FLIP' && op.status === status)
    return { status, count: items.length, invested: items.reduce((sum, { result }) => sum - result.totals.balance, 0) }
  })
  const openRenovations = s.open.filter(({ op }) => op.type === 'REFACCION')

  return (
    <div>
      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        <Kpi label="Capital total" value={formatUsd(s.total)} note="Aportes − retiros + ganancias de operaciones cerradas" strong />
        <Kpi label="En operaciones" value={formatUsd(s.invested)} note="Plata neta puesta en operaciones abiertas" />
        <Kpi label="De inversores" value={formatUsd(s.investorsMoney)} note="Invertida en operaciones abiertas, a devolver" />
        <Kpi label="Disponible" value={formatUsd(s.available)} note="Capital + inversores − en operaciones" />
      </div>

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Socios</h3>
        {s.rows.length === 0 ? (
          <p style={muted}>Cargá los socios y sus aportes en "Socios e inversores".</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Socio</th>
                  <th>Aportes</th>
                  <th>Retiros</th>
                  <th>Ganancia realizada</th>
                  <th>Capital</th>
                  <th>% del total</th>
                  <th>Ganancia proyectada</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.map((r) => (
                  <tr key={r.partner.id}>
                    <td style={{ fontWeight: 700 }}>{r.partner.name}</td>
                    <td>{formatUsd(r.contributions)}</td>
                    <td>{formatUsd(r.withdrawals)}</td>
                    <td>{formatUsd(r.profit)}</td>
                    <td style={{ fontWeight: 700 }}>{formatUsd(r.capital)}</td>
                    <td>{formatPercent(r.percent)}</td>
                    <td>{formatUsd(r.projected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p style={{ ...muted, marginTop: 12 }}>
          La ganancia de cada operación se reparte según el % de cada socio en esa operación, después de pagar a los inversores. La
          proyectada es la de las operaciones abiertas y todavía no suma al capital.
        </p>
      </section>

      <section style={card}>
        <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Flips en curso</h3>
        <div className="kpi-grid">
          {pipeline.map((p) => (
            <div key={p.status} style={{ border: '2px solid var(--black)', padding: 14 }}>
              <p style={smallLabel}>{statusLabel('FLIP', p.status)}</p>
              <p style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: 4 }}>{p.count}</p>
              <p style={muted}>{formatUsd(p.invested)} puestos</p>
            </div>
          ))}
        </div>
      </section>

      {s.open.length > 0 && (
        <section style={card}>
          <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>Operaciones abiertas</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Operación</th>
                  <th>Estado</th>
                  <th>Puesto (neto)</th>
                  <th>Inversores</th>
                  <th>Ganancia proyectada socios</th>
                </tr>
              </thead>
              <tbody>
                {s.open.map(({ op, result }) => (
                  <tr key={op.id} onClick={() => onOpen(op)} style={{ cursor: 'pointer' }}>
                    <td style={{ fontWeight: 700, textDecoration: 'underline' }}>{op.name}</td>
                    <td>
                      {op.type === 'FLIP' ? 'Flip' : 'Refacción'} · {statusLabel(op.type, op.status)}
                    </td>
                    <td>{formatUsd(-result.totals.balance)}</td>
                    <td>{formatUsd(result.investorsCapital)}</td>
                    <td>{formatUsd(result.partnersProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {openRenovations.length > 0 && (
            <p style={{ ...muted, marginTop: 12 }}>En las refacciones, "puesto" negativo quiere decir que el cliente pagó más de lo gastado hasta ahora.</p>
          )}
        </section>
      )}

      <FinanceTableStyles />
    </div>
  )
}

function Kpi({ label, value, note, strong }) {
  return (
    <div style={{ background: strong ? 'var(--black)' : 'var(--white)', color: strong ? 'var(--white)' : 'inherit', border: '2px solid var(--black)', padding: 18 }}>
      <p style={smallLabel}>{label}</p>
      <p style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6, fontFamily: "'Archivo Black', sans-serif" }}>{value}</p>
      <p style={{ fontSize: '0.75rem', marginTop: 6, opacity: 0.75 }}>{note}</p>
    </div>
  )
}

export function FinanceTableStyles() {
  return (
    <style>{`
      .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
      .fin-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
      .fin-table th { text-align: left; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; padding: 8px 10px; border-bottom: 2px solid var(--black); white-space: nowrap; }
      .fin-table td { padding: 9px 10px; border-bottom: 1px solid var(--gray-200); white-space: nowrap; }
      .fin-table tbody tr:hover { background: var(--gray-100); }
    `}</style>
  )
}
