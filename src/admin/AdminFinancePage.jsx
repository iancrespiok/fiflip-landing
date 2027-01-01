import { useCallback, useEffect, useMemo, useState } from 'react'
import AdminFinanceSummary from './AdminFinanceSummary.jsx'
import AdminOperationEditor from './AdminOperationEditor.jsx'
import AdminOperationsList from './AdminOperationsList.jsx'
import AdminPartnersPage from './AdminPartnersPage.jsx'
import { financeApi, parseOperation } from './financeApi.js'
import { emptyOperation } from './financeModel.js'
import { errorText, muted } from './financeUi.js'

const SECTIONS = [
  { key: 'summary', label: 'Resumen' },
  { key: 'FLIP', label: 'Flips' },
  { key: 'REFACCION', label: 'Refacciones' },
  { key: 'partners', label: 'Socios e inversores' },
]

// Pestaña "Gestión": reemplaza los Excel de cada operación. Trae todo de una vez (operaciones, socios
// y movimientos de capital) porque el resumen de capital necesita todo junto.
export default function AdminFinancePage({ token, onLogout, me }) {
  const api = useMemo(() => financeApi(token, onLogout), [token, onLogout])
  const [operations, setOperations] = useState(null)
  const [partners, setPartners] = useState([])
  const [capitalMovements, setCapitalMovements] = useState([])
  const [error, setError] = useState('')
  const [section, setSection] = useState(me.role === 'INVERSOR' ? 'FLIP' : 'summary')
  const [editing, setEditing] = useState(null) // operación abierta (nueva: sin id)

  const load = useCallback(async () => {
    setError('')
    try {
      const [ops, people, capital] = await Promise.all([
        api.request('/operations'),
        api.request('/partners'),
        api.request('/capital-movements'),
      ])
      setOperations(ops.map(parseOperation))
      setPartners(people)
      setCapitalMovements(capital)
    } catch (err) {
      setError(err.message)
    }
  }, [api])

  useEffect(() => {
    load()
  }, [load])

  const isAdmin = me.role === 'ADMIN'
  const sections = me.role === 'INVERSOR' ? SECTIONS.filter((s) => s.key === 'FLIP' || s.key === 'REFACCION') : SECTIONS

  // Al guardar o cargar un movimiento, el editor devuelve la operación actualizada.
  const onOperationChanged = (op) => {
    setOperations((list) => {
      const exists = list.some((o) => o.id === op.id)
      return exists ? list.map((o) => (o.id === op.id ? op : o)) : [op, ...list]
    })
  }

  if (editing) {
    return (
      <AdminOperationEditor
        key={editing.id ?? 'new'}
        api={api}
        me={me}
        operation={editing}
        partners={partners}
        onChanged={onOperationChanged}
        onDeleted={(id) => {
          setOperations((list) => list.filter((o) => o.id !== id))
          setEditing(null)
        }}
        onClose={() => setEditing(null)}
      />
    )
  }

  return (
    <div>
      <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        {sections.map((s) => (
          <button
            key={s.key}
            className={section === s.key ? 'btn' : 'btn btn-outline'}
            style={{ padding: '10px 18px', fontSize: '0.8rem' }}
            onClick={() => setSection(s.key)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {error && (
        <p style={{ ...errorText, marginBottom: 16 }}>
          {error}{' '}
          <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={load}>
            Reintentar
          </button>
        </p>
      )}
      {!operations && !error && <p style={muted}>Cargando…</p>}

      {operations && section === 'summary' && (
        <AdminFinanceSummary operations={operations} partners={partners} capitalMovements={capitalMovements} onOpen={setEditing} />
      )}
      {operations && (section === 'FLIP' || section === 'REFACCION') && (
        <AdminOperationsList
          type={section}
          operations={operations.filter((o) => o.type === section)}
          canCreate={isAdmin}
          onOpen={setEditing}
          onCreate={() =>
            setEditing({ id: null, type: section, name: '', status: section === 'FLIP' ? 'RESERVADA' : 'PRESUPUESTADA', data: emptyOperation(section, partners) })
          }
        />
      )}
      {operations && section === 'partners' && (
        <AdminPartnersPage
          api={api}
          isAdmin={isAdmin}
          partners={partners}
          capitalMovements={capitalMovements}
          onPartnersChange={setPartners}
          onCapitalChange={setCapitalMovements}
        />
      )}
    </div>
  )
}
