import { useLayoutEffect, useRef } from 'react'

// Input de montos con separador de miles mientras se escribe: 1500000.5 se ve "1.500.000,5".
// El valor (value / onChange) sigue siendo el número crudo como string ("1500000.5"), igual que
// un <input type="number">, así que quien lo usa no cambia nada.

// "1500000.5" → "1.500.000,5"
function toDisplay(value) {
  if (value === null || value === undefined || value === '') return ''
  const [int, dec] = String(value).split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec === undefined ? grouped : `${grouped},${dec}`
}

// Lo que escribió el usuario → número crudo. El punto es separador de miles (se descarta) y la
// coma es el decimal.
function toRaw(text) {
  const clean = text.replace(/\./g, '').replace(/[^\d,]/g, '')
  const [int, ...rest] = clean.split(',')
  const intPart = int.replace(/^0+(?=\d)/, '')
  return rest.length ? `${intPart || '0'}.${rest.join('').slice(0, 2)}` : intPart
}

// Cuántos dígitos/comas hay antes de la posición pos (los puntos no cuentan: los agrega el formato).
function significantBefore(text, pos) {
  return text.slice(0, pos).replace(/[^\d,]/g, '').length
}

export default function MoneyInput({ value, onChange, ...props }) {
  const ref = useRef(null)
  const caret = useRef(null)

  // Después de reformatear, deja el cursor después del mismo dígito en el que estaba.
  useLayoutEffect(() => {
    const input = ref.current
    if (caret.current === null || !input || document.activeElement !== input) return
    const text = input.value
    let pos = 0
    let seen = 0
    while (pos < text.length && seen < caret.current) {
      if (/[\d,]/.test(text[pos])) seen++
      pos++
    }
    input.setSelectionRange(pos, pos)
    caret.current = null
  })

  const handleChange = (e) => {
    caret.current = significantBefore(e.target.value, e.target.selectionStart ?? e.target.value.length)
    onChange(toRaw(e.target.value))
  }

  return <input {...props} ref={ref} type="text" inputMode="decimal" value={toDisplay(value)} onChange={handleChange} />
}
