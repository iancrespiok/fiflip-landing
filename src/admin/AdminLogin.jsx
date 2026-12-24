import { useState } from 'react'
import GoogleSignIn, { googleSignInEnabled } from './GoogleSignIn.jsx'

const API_URL = import.meta.env.VITE_API_URL

// Dos formas de entrar: la contraseña del admin, o una cuenta de Google (admins de ADMIN_EMAILS en el
// backend, y socios e inversores cargados en Gestión → Socios con ese email).
export default function AdminLogin({ onLogin }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const finish = (token) => {
    localStorage.setItem('fiflip_admin_token', token)
    onLogin(token)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!res.ok) throw new Error('bad credentials')
      const { token } = await res.json()
      finish(token)
    } catch {
      setError('Contraseña incorrecta.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = async (credential) => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/admin/login/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'No pudimos entrar con Google.')
      finish(body.token)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--black)',
        color: 'var(--white)',
        padding: 24,
      }}
    >
      <div style={{ width: '100%', maxWidth: 360 }}>
        <h1 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.6rem', marginBottom: 24 }}>
          FiFlip Admin
        </h1>
        {googleSignInEnabled && (
          <>
            <GoogleSignIn onCredential={handleGoogle} onError={setError} />
            <p style={{ color: '#8a8a8a', fontSize: '0.8rem', margin: '20px 0', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              o con la contraseña de admin
            </p>
          </>
        )}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="password" style={{ color: '#c9c9c9' }}>
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              autoFocus={!googleSignInEnabled}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ borderColor: '#4d4d4d', color: 'var(--white)' }}
            />
          </div>
          {error && <p style={{ color: '#ff8a7a', fontSize: '0.85rem', marginTop: 10 }}>{error}</p>}
          <button type="submit" className="btn btn-white" style={{ marginTop: 20, width: '100%' }} disabled={loading}>
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}
