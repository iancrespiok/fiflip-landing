export default function AdminHeader({ tab, onTabChange, onLogout }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <h1 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.5rem' }}>FiFlip Admin</h1>
        <nav style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className={tab === 'projects' ? 'btn' : 'btn btn-outline'}
            onClick={() => onTabChange('projects')}
          >
            Proyectos
          </button>
          <button
            className={tab === 'pricing' ? 'btn' : 'btn btn-outline'}
            onClick={() => onTabChange('pricing')}
          >
            Precios
          </button>
          <button
            className={tab === 'budgets' ? 'btn' : 'btn btn-outline'}
            onClick={() => onTabChange('budgets')}
          >
            Generar presupuesto
          </button>
          <button
            className={tab === 'methodology' ? 'btn' : 'btn btn-outline'}
            onClick={() => onTabChange('methodology')}
          >
            Cómo se calcula
          </button>
        </nav>
      </div>
      <button className="btn btn-outline" onClick={onLogout}>
        Salir
      </button>
    </div>
  )
}
