import { resizeImageForUpload } from '../images.js'
import { normalizeData } from './financeModel.js'

const API_URL = import.meta.env.VITE_API_URL

// Pedidos a /api/admin/finance. Tira un Error con el mensaje del backend (en castellano) para mostrarlo
// tal cual; un 401 cierra la sesión.
export function financeApi(token, onLogout) {
  const request = async (path, { method = 'GET', body, raw } = {}) => {
    const headers = { Authorization: `Bearer ${token}` }
    if (body !== undefined && !raw) headers['Content-Type'] = 'application/json'
    const res = await fetch(`${API_URL}/api/admin/finance${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    })
    if (res.status === 401) {
      onLogout()
      throw new Error('La sesión venció. Volvé a entrar.')
    }
    if (!res.ok) {
      const error = await res.json().catch(() => null)
      const err = new Error(error?.error || 'No pudimos completar la acción. Probá de nuevo.')
      err.status = res.status
      throw err
    }
    return res.status === 204 ? null : res.json()
  }

  return {
    request,
    // Las fotos se achican antes de subir (como las de los proyectos); los PDF van tal cual.
    uploadReceipt: async (file) => {
      const form = new FormData()
      form.append('file', await resizeImageForUpload(file))
      return (await request('/uploads', { method: 'POST', body: form, raw: true })).url
    },
  }
}

// La operación como la devuelve el backend, con su JSON ya parseado.
export function parseOperation(op) {
  return { ...op, data: normalizeData(op.type, JSON.parse(op.data)) }
}
