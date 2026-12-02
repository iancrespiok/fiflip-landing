const TABS = [
  { key: 'projects', label: 'Proyectos' },
  { key: 'pricing', label: 'Precios' },
  { key: 'budgets', label: 'Generar presupuesto' },
  { key: 'methodology', label: 'Cómo se calcula' },
]

// Dos filas: título y "Salir" arriba, pestañas abajo. Con todo en una fila no entraba y se partía.
export default function AdminHeader({ tab, onTabChange, onLogout }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <h1 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.5rem', whiteSpace: 'nowrap' }}>FiFlip Admin</h1>
        <button className="btn btn-outline" style={{ padding: '10px 18px', fontSize: '0.8rem' }} onClick={onLogout}>
          Salir
        </button>
      </div>
      <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18, paddingTop: 18, borderTop: '2px solid var(--black)' }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            className={tab === t.key ? 'btn' : 'btn btn-outline'}
            style={{ padding: '12px 20px', fontSize: '0.8rem' }}
            aria-current={tab === t.key ? 'page' : undefined}
            onClick={() => onTabChange(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
