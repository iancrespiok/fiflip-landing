import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// En los campos numéricos, la ruedita del mouse cambia el valor si el campo tiene el foco: al scrollear
// la página con el cursor encima, un monto o una medida cambiaba sin querer. Sacándole el foco antes,
// la rueda scrollea la página y el valor queda como estaba.
document.addEventListener(
  'wheel',
  (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'number' && e.target === document.activeElement) e.target.blur()
  },
  { passive: true },
)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
