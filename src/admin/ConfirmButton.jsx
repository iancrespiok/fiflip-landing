import { useEffect, useState } from 'react'

// Botón que pide confirmación en el mismo lugar ("¿Quitar? Sí / No") en vez de window.confirm(),
// que algunos navegadores y webviews bloquean sin mostrar nada: ahí la acción parecía no funcionar.
export default function ConfirmButton({ label, question, onConfirm, style, ariaLabel, skipConfirm = false }) {
  const [asking, setAsking] = useState(false)

  // Si no se contesta, vuelve solo al botón original.
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 6000)
    return () => clearTimeout(timer)
  }, [asking])

  const small = { padding: '6px 10px', fontSize: '0.7rem', ...style }

  if (!asking) {
    return (
      <button type="button" className="btn btn-outline" style={small} aria-label={ariaLabel} onClick={() => (skipConfirm ? onConfirm() : setAsking(true))}>
        {label}
      </button>
    )
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} role="group" aria-label={question}>
      <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{question}</span>
      <button
        type="button"
        className="btn"
        style={{ ...small, transform: 'none' }}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
      >
        Sí
      </button>
      <button type="button" className="btn btn-outline" style={{ ...small, transform: 'none' }} onClick={() => setAsking(false)}>
        No
      </button>
    </span>
  )
}
