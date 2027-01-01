import { useCallback, useEffect, useMemo, useState } from 'react'
import AdminFinanceSummary from './AdminFinanceSummary.jsx'
import AdminOperationWorkspace from './AdminOperationWorkspace.jsx'
import AdminOperationsList from './AdminOperationsList.jsx'
import AdminPartnersPage from './AdminPartnersPage.jsx'
import OperationDataModal from './OperationDataModal.jsx'
import { financeApi, parseOperation } from './financeApi.js'
import { emptyOperation, memberIds } from './financeModel.js'
import { FinanceStyles } from './financeParts.jsx'
import { errorText, muted } from './financeUi.js'
import { navigate } from '../router.js'

// Cada sección de Gestión tiene su dirección, así se puede volver atrás o abrir una operación directo.
const SECTIONS = [
  { key: 'summary', path: '/admin/gestion', label: 'Resumen' },
  { key: 'FLIP', path: '/admin/gestion/flips', label: 'Flips' },
  { key: 'REFACCION', path: '/admin/gestion/refacciones', label: 'Refacciones' },
  { key: 'partners', path: '/admin/gestion/socios', label: 'Socios e inversores' },
]

function parseRoute(pathname, role) {
  const id = pathname.match(/^\/admin\/gestion\/(\d+)/)?.[1]
  if (id) return { operationId: Number(id) }
  const section = SECTIONS.find((s) => s.path === pathname.replace(/\/$/, ''))?.key
  return { section: section || (role === 'INVERSOR' ? 'FLIP' : 'summary') }
}

// Gestión (/admin/gestion): reemplaza los Excel de cada operación. Es una página aparte, a pantalla
// completa, pensada para escritorio. Trae todo de una vez (operaciones, socios y movimientos de
// capital) porque el resumen de capital necesita todo junto.
export default function AdminFinancePage({ token, onLogout, me, pathname }) {
  const api = useMemo(() => financeApi(token, onLogout), [token, onLogout])
  const [operations, setOperations] = useState(null)
  const [partners, setPartners] = useState([])
  const [capitalMovements, setCapitalMovements] = useState([])
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(null) // operación nueva (todavía sin id)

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
  const route = parseRoute(pathname, me.role)
  const sections = me.role === 'INVERSOR' ? SECTIONS.filter((s) => s.key === 'FLIP' || s.key === 'REFACCION') : SECTIONS
  const open = (op) => navigate(`/admin/gestion/${op.id}`)
  const opened = route.operationId && operations?.find((o) => o.id === route.operationId)
  const activeSection = opened ? opened.type : route.section

  const onOperationChanged = (op) => {
    setOperations((list) => {
      const exists = list.some((o) => o.id === op.id)
      return exists ? list.map((o) => (o.id === op.id ? op : o)) : [op, ...list]
    })
  }

  const create = async ({ name, status, data }) => {
    const raw = await api.request('/operations', {
      method: 'POST',
      body: { type: creating.type, name, status, memberIds: memberIds(data), data: JSON.stringify(data) },
    })
    const op = parseOperation(raw)
    onOperationChanged(op)
    open(op)
  }

  const sectionPath = (type) => SECTIONS.find((s) => s.key === type).path

  return (
    <div style={{ minHeight: '100vh', background: 'var(--gray-100)', padding: '20px clamp(16px, 2.2vw, 36px) 40px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 22, paddingBottom: 16, borderBottom: '2px solid var(--black)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
          <h1 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.4rem' }}>FiFlip Gestión</h1>
          <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {sections.map((s) => (
              <button key={s.key} className={activeSection === s.key ? 'btn' : 'btn btn-outline'} style={{ padding: '9px 16px', fontSize: '0.78rem' }} onClick={() => navigate(s.path)}>
                {s.label}
              </button>
            ))}
          </nav>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {isAdmin && (
            <button className="btn btn-outline" style={{ padding: '9px 16px', fontSize: '0.78rem' }} onClick={() => navigate('/admin')}>
              ← Admin
            </button>
          )}
          <button className="btn btn-outline" style={{ padding: '9px 16px', fontSize: '0.78rem' }} onClick={onLogout}>
            Salir
          </button>
        </div>
      </header>

      {error && (
        <p style={{ ...errorText, marginBottom: 16 }}>
          {error}{' '}
          <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={load}>
            Reintentar
          </button>
        </p>
      )}
      {!operations && !error && <p style={muted}>Cargando…</p>}

      {operations && route.operationId && !opened && <p style={muted}>No encontramos esa operación (o no tenés acceso).</p>}

      {opened && (
        <AdminOperationWorkspace
          key={opened.id}
          api={api}
          me={me}
          operation={opened}
          partners={partners}
          onChanged={onOperationChanged}
          onDeleted={(id) => {
            setOperations((list) => list.filter((o) => o.id !== id))
            navigate(sectionPath(opened.type))
          }}
          onBack={() => navigate(sectionPath(opened.type))}
        />
      )}

      {!route.operationId && (
        <div style={{ maxWidth: 1400 }}>
          {operations && route.section === 'summary' && (
            <AdminFinanceSummary operations={operations} partners={partners} capitalMovements={capitalMovements} onOpen={open} />
          )}
          {operations && (route.section === 'FLIP' || route.section === 'REFACCION') && (
            <AdminOperationsList
              type={route.section}
              operations={operations.filter((o) => o.type === route.section)}
              canCreate={isAdmin}
              onOpen={open}
              onCreate={() =>
                setCreating({
                  id: null,
                  type: route.section,
                  name: '',
                  status: route.section === 'FLIP' ? 'RESERVADA' : 'PRESUPUESTADA',
                  data: emptyOperation(route.section, partners),
                })
              }
            />
          )}
          {operations && route.section === 'partners' && (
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
      )}

      {creating && <OperationDataModal op={creating} onSave={create} onClose={() => setCreating(null)} />}
      <FinanceStyles />
    </div>
  )
}
