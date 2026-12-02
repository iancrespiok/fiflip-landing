import { QUESTIONS, defaultAltura, roomTypeLabel } from '../components/BudgetWizard.jsx'

// Rubros del resumen. Las claves son las del enum Trade del backend, que le asigna el rubro a cada
// ítem del checklist; los ítems adicionales llevan el rubro que se elige a mano.
export const TRADES = [
  { key: 'ALBANILERIA', label: 'Albañilería' },
  { key: 'PINTURA', label: 'Pintura' },
  { key: 'DURLOCK', label: 'Durlock (placas de yeso)' },
  { key: 'ELECTRICIDAD', label: 'Electricidad' },
  { key: 'PLOMERIA', label: 'Plomería y gas' },
  { key: 'GRIFERIA', label: 'Griferías' },
  { key: 'ABERTURAS', label: 'Aberturas' },
  { key: 'CARPINTERIA', label: 'Carpintería y muebles' },
  { key: 'MESADAS', label: 'Mesadas' },
  { key: 'ELECTRODOMESTICOS', label: 'Electrodomésticos y aire' },
  { key: 'OTROS', label: 'Otros' },
]

export function tradeLabel(key) {
  return TRADES.find((t) => t.key === key)?.label || key
}

// Cómo se escribe cada ítem del checklist en el PDF que recibe el cliente (el checklist de la
// calculadora está redactado como pregunta: "Cambiar ventana (si tiene)").
const TASK_TEXT = {
  sanitarios: 'Cambio de sanitarios por sanitarios nuevos a elección.',
  revestimientos: 'Cambio de cerámicos de pared y piso por cerámicos a elección.',
  ducha: 'Retiro de bañera y cambio por sector de ducha con mampara de vidrio.',
  enchufes: 'Cambio de tapas de enchufes por modelo a elección.',
  vanitory: 'Cambio de vanitory y espejo por nuevos.',
  griferias: 'Colocación de griferías a elección.',
  abertura: 'Cambio de abertura.',
  puerta_corrediza: 'Cambio de puerta abatible por puerta corrediza.',
  ampliar: 'Ampliación del espacio (integración con living o ampliación de mesada).',
  muebles: 'Cambio de alacenas y muebles bajo mesada.',
  mesadas: 'Cambio de mesada por mármol o piedra a elección.',
  techo: 'Bajada del techo con placas de yeso y colocación de luces dicroicas led.',
  pintar: 'Pintura de paredes y techo.',
  aire: 'Colocación de aire acondicionado con instalación incluida.',
  placar: 'Cambio de puertas de placard.',
  luminaria: 'Cambio de luminaria a elección.',
  impermeabilizar: 'Impermeabilización de pisos con membrana.',
  tanque: 'Traslado del tanque de agua.',
}

const TASK_TEXT_BY_TYPE = {
  BANO: {
    techo: 'Bajada del techo con placas de yeso antihumedad y colocación de luces dicroicas led.',
    abertura: 'Cambio de ventana.',
  },
  COCINA: { griferias: 'Cambio de grifería a elección.', abertura: 'Cambio de ventana.' },
  TERRAZA: { pintar: 'Pintura exterior.' },
}

// Qué se hace con "Cambiar pisos": el backend cobra cada uno con sus propios precios por m²
// (configurables en Precios). Sin elegir, cerámico, que es lo que usa la calculadora pública.
export const FLOOR_TYPES = [
  { key: 'CERAMICO', label: 'Cerámico / porcelanato', task: 'Cambio de pisos por cerámicos o porcelanatos a elección.' },
  { key: 'PARQUET', label: 'Pulir y plastificar parquet', task: 'Pulido y plastificado de pisos de parquet.' },
  { key: 'PVC', label: 'PVC tipo clic', task: 'Colocación de pisos vinílicos PVC tipo clic.' },
]

export function floorType(room) {
  return FLOOR_TYPES.some((f) => f.key === room.floorType) ? room.floorType : 'CERAMICO'
}

export function taskText(room, key) {
  if (key === 'pisos') return FLOOR_TYPES.find((f) => f.key === floorType(room)).task
  const type = room.type
  return TASK_TEXT_BY_TYPE[type]?.[key] || TASK_TEXT[key] || QUESTIONS[type]?.find((q) => q.key === key)?.label || key
}

// Nombre del ambiente en el editor y en el PDF: el que se cargó, o el tipo ("Cocina"), como en los
// presupuestos de FiFlip. Sin tipo todavía, "Habitación N".
export function placeTitle(room, index) {
  return room.nombre.trim() || (room.type ? roomTypeLabel(room) : `Habitación ${index + 1}`)
}

export function newId() {
  return crypto.randomUUID()
}

export function newRoom() {
  return { id: newId(), nombre: '', type: null, largo: '', ancho: '', altura: defaultAltura(null), answers: {}, floorType: 'CERAMICO', extras: [] }
}

export function newExtra() {
  return { id: newId(), description: '', trade: 'OTROS', material: '', labor: '' }
}

export function emptyBudget() {
  return {
    version: 1,
    clientName: '',
    durationWeeks: '10',
    usdRate: '',
    marginPercent: '',
    generalItems: [],
    rooms: [newRoom()],
    breakdown: { byRoom: {} }, // costo de cada ítem del checklist por id de habitación, devuelto por el backend
    breakdownKey: null, // calcKey() de las habitaciones con que se calculó `breakdown`
  }
}

export function isRoomComplete(room) {
  return !!room.type && Number(room.largo) > 0 && Number(room.ancho) > 0 && Number(room.altura) > 0
}

export function checkedKeys(room) {
  return (QUESTIONS[room.type] || []).filter((q) => room.answers[q.key]).map((q) => q.key)
}

// Lo único que cambia el cálculo del backend: si esto no cambió, el desglose guardado sigue valiendo.
// El tipo de piso solo se agrega si no es cerámico, para que los presupuestos guardados antes de
// existir no se recalculen solos al abrirlos.
export function calcKey(rooms) {
  return JSON.stringify(
    rooms.filter(isRoomComplete).map((r) => {
      const key = [r.id, r.type, +r.largo, +r.ancho, +r.altura, checkedKeys(r)]
      return floorType(r) === 'CERAMICO' ? key : [...key, floorType(r)]
    }),
  )
}

function amount(value) {
  return Number(value) || 0
}

// Todas las líneas del presupuesto (checklist + ítems adicionales), el resumen por rubro y el precio.
export function summarize(data) {
  const lines = []
  data.generalItems.forEach((x) =>
    lines.push({ place: 'General', description: x.description || 'Ítem sin descripción', trade: x.trade, material: amount(x.material), labor: amount(x.labor) }),
  )
  data.rooms.forEach((room, i) => {
    const place = placeTitle(room, i)
    ;(data.breakdown?.byRoom?.[room.id] || []).forEach((item) =>
      lines.push({ place, description: taskText(room, item.key), trade: item.trade, material: item.material, labor: item.labor }),
    )
    room.extras.forEach((x) =>
      lines.push({ place, description: x.description || 'Ítem sin descripción', trade: x.trade, material: amount(x.material), labor: amount(x.labor) }),
    )
  })

  const byTrade = TRADES.map((t) => {
    const ofTrade = lines.filter((l) => l.trade === t.key)
    const material = ofTrade.reduce((s, l) => s + l.material, 0)
    const labor = ofTrade.reduce((s, l) => s + l.labor, 0)
    return { ...t, material, labor, total: material + labor }
  }).filter((t) => t.total > 0)

  const material = byTrade.reduce((s, t) => s + t.material, 0)
  const labor = byTrade.reduce((s, t) => s + t.labor, 0)
  const cost = material + labor
  const marginPercent = amount(data.marginPercent)
  const price = Math.round(cost * (1 + marginPercent / 100))
  const usdRate = amount(data.usdRate)
  const priceUsd = usdRate > 0 ? Math.round(price / usdRate) : null

  return { lines, byTrade, material, labor, cost, marginPercent, margin: price - cost, price, priceUsd }
}

// Lo que va en "Tareas a realizar" del PDF: una sección por lugar, salteando los que no tienen tareas.
export function taskSections(data) {
  const sections = []
  const general = data.generalItems.map((x) => x.description.trim()).filter(Boolean)
  if (general.length) sections.push({ title: 'General', tasks: general })
  data.rooms.forEach((room, i) => {
    const tasks = [
      ...(room.type ? checkedKeys(room).map((k) => taskText(room, k)) : []),
      ...room.extras.map((x) => x.description.trim()).filter(Boolean),
    ]
    if (tasks.length) sections.push({ title: placeTitle(room, i), tasks })
  })
  return sections
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString('es-AR')
}

// Como en el PDF de Meli: "$33.121 USD". Sin cotización, el precio queda en pesos.
export function formatFinalPrice(summary) {
  return summary.priceUsd != null ? `$${formatNumber(summary.priceUsd)} USD` : `$${formatNumber(summary.price)} ARS`
}
