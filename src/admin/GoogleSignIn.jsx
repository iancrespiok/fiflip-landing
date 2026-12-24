import { useEffect, useRef } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

let scriptPromise = null
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = resolve
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('google script'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export const googleSignInEnabled = Boolean(CLIENT_ID)

// Botón "Acceder con Google" (Google Identity Services). Devuelve el ID token, que el backend valida.
export default function GoogleSignIn({ onCredential, onError }) {
  const ref = useRef(null)
  const callback = useRef(onCredential)
  callback.current = onCredential

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false
    loadGoogleScript()
      .then(() => {
        if (cancelled || !ref.current) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => callback.current(response.credential),
        })
        window.google.accounts.id.renderButton(ref.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'rectangular',
          text: 'signin_with',
          locale: 'es',
          width: Math.min(360, ref.current.offsetWidth || 360),
        })
      })
      .catch(() => onError?.('No pudimos cargar el acceso con Google.'))
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!CLIENT_ID) return null
  return <div ref={ref} style={{ width: '100%', minHeight: 44 }} />
}
