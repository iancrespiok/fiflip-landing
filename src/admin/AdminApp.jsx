import { useCallback, useEffect, useState } from 'react'
import AdminLogin from './AdminLogin.jsx'
import AdminHeader from './AdminHeader.jsx'
import AdminProjectsPage from './AdminProjectsPage.jsx'
import AdminBudgetPricingPage from './AdminBudgetPricingPage.jsx'
import AdminBudgetsPage from './AdminBudgetsPage.jsx'
import AdminMethodologyPage from './AdminMethodologyPage.jsx'
import AdminFinancePage from './AdminFinancePage.jsx'
import { navigate } from '../router.js'

const API_URL = import.meta.env.VITE_API_URL

export default function AdminApp({ pathname }) {
  const [token, setToken] = useState(() => localStorage.getItem('fiflip_admin_token'))
  const [me, setMe] = useState(null) // { role: ADMIN | SOCIO | INVERSOR, partnerId }
  const [tab, setTab] = useState('projects')

  const onLogout = useCallback(() => {
    localStorage.removeItem('fiflip_admin_token')
    setToken(null)
    setMe(null)
  }, [])

  // Quién es: el admin ve todo; un socio o inversor (entró con Google) solo la pestaña Gestión.
  useEffect(() => {
    if (!token) return
    fetch(`${API_URL}/api/admin/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (res.status === 401) throw new Error('unauthorized')
        return res.ok ? res.json() : { role: 'ADMIN', partnerId: null }
      })
      .then(setMe)
      .catch(onLogout)
  }, [token, onLogout])

  if (!token) {
    return <AdminLogin onLogin={setToken} />
  }

  if (!me) {
    return <p style={{ padding: 40, color: 'var(--gray-400)' }}>Cargando…</p>
  }

  const isAdmin = me.role === 'ADMIN'

  // Gestión es una página aparte, a pantalla completa (socios e inversores solo ven esa).
  if (pathname.startsWith('/admin/gestion') || !isAdmin) {
    return <AdminFinancePage token={token} onLogout={onLogout} me={me} pathname={pathname} />
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--gray-100)', padding: '40px 24px' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <AdminHeader tab={tab} onTabChange={(t) => (t === 'finance' ? navigate('/admin/gestion') : setTab(t))} onLogout={onLogout} />
        {tab === 'projects' && <AdminProjectsPage token={token} onLogout={onLogout} />}
        {tab === 'pricing' && <AdminBudgetPricingPage token={token} onLogout={onLogout} />}
        {tab === 'budgets' && <AdminBudgetsPage token={token} onLogout={onLogout} />}
        {tab === 'methodology' && <AdminMethodologyPage token={token} onLogout={onLogout} />}
      </div>
    </div>
  )
}
