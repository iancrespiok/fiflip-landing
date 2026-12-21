import { useCallback, useEffect, useState } from 'react'
import AdminBudgetEditor from './AdminBudgetEditor.jsx'
import { brandsMap, emptyBudget, formatNumber, withCurrentBrands } from './budgetModel.js'
import { downloadBudgetPdf } from './budgetPdf.js'
import ConfirmButton from './ConfirmButton.jsx'

const API_URL = import.meta.env.VITE_API_URL

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatSummaryPrice(b) {
  return b.usdRate ? `$${formatNumber(b.priceTotal / b.usdRate)} USD` : `$${formatNumber(b.priceTotal)}`
}

// Pestaña "Generar presupuesto": listado de los presupuestos guardados y el editor.
export default function AdminBudgetsPage({ token, onLogout }) {
  const [budgets, setBudgets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // { id, data } del presupuesto abierto
  const [busyId, setBusyId] = useState(null)

  const authHeaders = { Authorization: `Bearer ${token}` }

  const load = useCallback(() => {
    fetch(`${API_URL}/api/admin/budgets`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (res.status === 401) {
          onLogout()
          return []
        }
        if (!res.ok) throw new Error('list failed')
        return res.json()
      })
      .then(setBudgets)
      .catch(() => setError('No pudimos cargar los presupuestos.'))
      .finally(() => setLoading(false))
  }, [token, onLogout])

  useEffect(load, [load])

  const fetchBudget = async (id) => {
    const res = await fetch(`${API_URL}/api/admin/budgets/${id}`, { headers: authHeaders })
    if (res.status === 401) {
      onLogout()
      return null
    }
    if (!res.ok) throw new Error('get failed')
    const budget = await res.json()
    return { id: budget.id, data: JSON.parse(budget.data) }
  }

  const open = async (id) => {
    setError('')
    setBusyId(id)
    try {
      const budget = await fetchBudget(id)
      if (budget) setEditing(budget)
    } catch {
      setError('No pudimos abrir el presupuesto.')
    } finally {
      setBusyId(null)
    }
  }

  const downloadPdf = async (id) => {
    setError('')
    setBusyId(id)
    try {
      const budget = await fetchBudget(id)
      if (!budget) return
      // Las marcas que no tenía cargadas al guardarse se completan con las actuales.
      const res = await fetch(`${API_URL}/api/admin/budget/brands`, { headers: authHeaders })
      const current = res.ok ? brandsMap(await res.json()) : {}
      await downloadBudgetPdf({ ...budget.data, brands: withCurrentBrands(budget.data.brands, current) })
    } catch {
      setError('No pudimos generar el PDF.')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (b) => {
    setError('')
    const res = await fetch(`${API_URL}/api/admin/budgets/${b.id}`, { method: 'DELETE', headers: authHeaders })
    if (res.status === 401) return onLogout()
    if (!res.ok && res.status !== 404) return setError('No pudimos eliminar el presupuesto.')
    setBudgets((list) => list.filter((x) => x.id !== b.id))
  }

  if (editing) {
    return (
      <AdminBudgetEditor
        key={editing.id ?? 'new'}
        token={token}
        onUnauthorized={onLogout}
        budget={editing}
        onSaved={load}
        onClose={() => {
          setEditing(null)
          load()
        }}
      />
    )
  }

  return (
    <div style={{ background: 'var(--white)', border: '2px solid var(--black)', padding: 28 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem' }}>Presupuestos</h2>
          <p style={{ marginTop: 6, fontSize: '0.9rem', color: 'var(--gray-700)' }}>
            Armá el presupuesto de una obra, mirá el costo por rubro y descargá el PDF para el cliente.
          </p>
        </div>
        <button className="btn" onClick={() => setEditing({ id: null, data: emptyBudget() })}>
          + Nuevo presupuesto
        </button>
      </div>

      {error && (
        <p className="form-error" style={{ marginTop: 18 }}>
          {error}
        </p>
      )}

      {loading ? (
        <p style={{ marginTop: 24, color: 'var(--gray-400)' }}>Cargando…</p>
      ) : budgets.length === 0 ? (
        <p style={{ marginTop: 24, color: 'var(--gray-400)' }}>Todavía no guardaste ningún presupuesto.</p>
      ) : (
        <div style={{ marginTop: 24, borderTop: '2px solid var(--black)' }}>
          {budgets.map((b) => (
            <div key={b.id} className="budget-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{b.clientName}</strong>
                <p style={{ marginTop: 4, fontSize: '0.8rem', color: 'var(--gray-400)' }}>
                  {formatSummaryPrice(b)} · actualizado el {formatDate(b.updatedAt)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn" style={{ padding: '9px 14px', fontSize: '0.75rem' }} onClick={() => open(b.id)} disabled={busyId === b.id}>
                  Editar
                </button>
                <button className="btn btn-outline" style={{ padding: '9px 14px', fontSize: '0.75rem' }} onClick={() => downloadPdf(b.id)} disabled={busyId === b.id}>
                  PDF
                </button>
                <ConfirmButton
                  label="Eliminar"
                  question="¿Eliminar? No se puede deshacer."
                  onConfirm={() => remove(b)}
                  ariaLabel={`Eliminar presupuesto de ${b.clientName}`}
                  style={{ padding: '9px 14px', fontSize: '0.75rem' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        .budget-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          padding: 16px 0;
          border-bottom: 2px solid var(--gray-200);
        }
      `}</style>
    </div>
  )
}
