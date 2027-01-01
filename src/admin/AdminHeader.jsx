const ADMIN_TABS = [
  { key: 'projects', label: 'Proyectos' },
  { key: 'pricing', label: 'Precios' },
  { key: 'budgets', label: 'Generar presupuesto' },
  { key: 'methodology', label: 'Cómo se calcula' },
  { key: 'finance', label: 'Gestión' },
]

// Socios e inversores solo tienen la pestaña Gestión, así que no ven el menú.
export default function AdminHeader({ tab, onTabChange, onLogout, isAdmin = true }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
        <h1 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.5rem' }}>FiFlip {isAdmin ? 'Admin' : 'Gestión'}</h1>
        {isAdmin && (
          <nav style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {ADMIN_TABS.map((t) => (
              <button key={t.key} className={tab === t.key ? 'btn' : 'btn btn-outline'} onClick={() => onTabChange(t.key)}>
                {t.label}
              </button>
            ))}
          </nav>
        )}
      </div>
      <button className="btn btn-outline" onClick={onLogout}>
        Salir
      </button>
    </div>
  )
}
