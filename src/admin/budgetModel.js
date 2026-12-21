import { QUESTIONS, defaultAltura, formatM2, roomTypeLabel } from '../components/BudgetWizard.jsx'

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
  horno_anafe: 'Colocación de horno y anafe nuevos con instalación incluida.',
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

// Para el PDF: el nombre con las medidas, "Living (5 × 4 m = 20 m²)", así el cliente las puede
// corroborar. Sin medidas cargadas, solo el nombre.
export function placeTitleWithSize(room, index) {
  const title = placeTitle(room, index)
  const largo = Number(room.largo)
  const ancho = Number(room.ancho)
  if (!(largo > 0 && ancho > 0)) return title
  const n = (v) => formatM2(v).toLocaleString('es-AR')
  return `${title} (${n(largo)} × ${n(ancho)} m = ${n(largo * ancho)} m²)`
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

// Trabajos de toda la obra que se repiten en casi todos los presupuestos: se agregan a "General" con
// un botón, con el texto del PDF y el costo de la pestaña "Precios" (grupo Frecuentes) ya cargados.
// Después se editan como cualquier ítem.
export const PRESETS = [
  {
    key: 'ppr',
    label: 'Plomería PPR',
    trade: 'PLOMERIA',
    description: 'Cambio de todo el tendido de plomería de agua fría y caliente por cañerías de PPR con termofusión, el estándar actual.',
    materialKey: 'ppr_plumbing_material_fixed',
    laborKey: 'ppr_plumbing_labor_fixed',
  },
  {
    key: 'electricidad',
    label: 'Tendido eléctrico y tablero',
    trade: 'ELECTRICIDAD',
    description:
      'Cambio de todo el tendido eléctrico por cables nuevos y del tablero eléctrico, con térmicas separadas para iluminación, enchufes y refrigeración/calefacción.',
    materialKey: 'electrical_rewire_material_fixed',
    laborKey: 'electrical_rewire_labor_fixed',
  },
  {
    key: 'desagues',
    label: 'Desagües',
    trade: 'PLOMERIA',
    description: 'Cambio de desagües por cañerías de polipropileno.',
    materialKey: 'drains_material_fixed',
    laborKey: 'drains_labor_fixed',
  },
  {
    key: 'escombros',
    label: 'Escombros y limpieza',
    trade: 'OTROS',
    description: 'Retiro de escombros con volquetes y limpieza final de obra.',
    materialKey: 'debris_cleanup_material_fixed',
    laborKey: 'debris_cleanup_labor_fixed',
  },
]

// prices: { clave de "Precios": precio }. Si la clave no está, el costo queda vacío para cargarlo a mano.
export function presetExtra(preset, prices) {
  const value = (k) => (prices[k] != null ? String(prices[k]) : '')
  return { ...newExtra(), preset: preset.key, description: preset.description, trade: preset.trade, material: value(preset.materialKey), labor: value(preset.laborKey) }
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

// Qué marcas de referencia (pestaña "Precios") lleva cada tarea del PDF: clave del checklist → tipo
// de material. Los pisos dependen del tipo de piso y los ítems frecuentes, de cuál es.
const BRAND_BY_ITEM = {
  sanitarios: 'SANITARIOS',
  revestimientos: 'CERAMICOS',
  griferias: 'GRIFERIAS',
  vanitory: 'VANITORY',
  mesadas: 'MESADAS',
  pintar: 'PINTURA',
  enchufes: 'ELECTRICIDAD',
  aire: 'AIRE',
  horno_anafe: 'HORNO_ANAFE',
  abertura: 'ABERTURAS',
}
const BRAND_BY_FLOOR = { CERAMICO: 'CERAMICOS', PVC: 'PVC', PARQUET: 'PARQUET' }
const BRAND_BY_PRESET = { ppr: 'PPR', electricidad: 'ELECTRICIDAD' }
// Aclaraciones que no son marcas: salen entre paréntesis tal cual.
const SPEC_BRANDS = new Set(['ABERTURAS'])

// "Cambio de sanitarios." → "Cambio de sanitarios (marcas de referencia: Ferrum, Roca)."
function withBrands(text, brandKey, brands) {
  const value = brandKey && brands?.[brandKey]?.trim()
  if (!value) return text
  const note = SPEC_BRANDS.has(brandKey) ? value : `marcas de referencia: ${value}`
  return `${text.replace(/\.\s*$/, '')} (${note}).`
}

// { CERAMICOS: 'Alberdi, Cerro Negro', ... } a partir de lo que devuelve GET /api/admin/budget/brands.
export function brandsMap(list) {
  return Object.fromEntries(list.map((b) => [b.key, b.brands]))
}

// Las marcas guardadas con el presupuesto, completando con las actuales las que estaban vacías o no
// existían cuando se guardó (por ejemplo, un tipo de material nuevo cargado después en Precios).
export function withCurrentBrands(saved, current) {
  const kept = Object.entries(saved || {}).filter(([, value]) => value?.trim())
  return { ...(current || {}), ...Object.fromEntries(kept) }
}

// Precio de cada lugar (General y cada habitación con costo) con el margen aplicado, en la moneda del
// precio final. Se redondea cada uno y la diferencia de redondeo va al más caro, así la lista suma
// exactamente el precio final.
export function placePrices(data, summary = summarize(data)) {
  const extrasCost = (items) => items.reduce((s, x) => s + amount(x.material) + amount(x.labor), 0)
  const places = []
  if (data.generalItems.length) places.push({ title: 'General', cost: extrasCost(data.generalItems) })
  data.rooms.forEach((room, i) => {
    const checklist = (data.breakdown?.byRoom?.[room.id] || []).reduce((s, item) => s + item.material + item.labor, 0)
    places.push({ title: placeTitleWithSize(room, i), cost: checklist + extrasCost(room.extras) })
  })
  const priced = places.filter((p) => p.cost > 0)
  if (summary.cost <= 0) return []

  const total = summary.priceUsd ?? summary.price
  const rows = priced.map((p) => ({ title: p.title, price: Math.round((p.cost / summary.cost) * total) }))
  const diff = total - rows.reduce((s, r) => s + r.price, 0)
  if (diff !== 0) rows.reduce((max, r) => (r.price > max.price ? r : max), rows[0]).price += diff
  return rows
}

export function formatPlacePrice(summary, value) {
  return summary.priceUsd != null ? `$${formatNumber(value)} USD` : `$${formatNumber(value)} ARS`
}

// Lo que va en "Tareas a realizar" del PDF: una sección por lugar, salteando los que no tienen tareas.
export function taskSections(data) {
  const sections = []
  const brands = data.brands
  const extraTasks = (items) =>
    items.filter((x) => x.description.trim()).map((x) => withBrands(x.description.trim(), BRAND_BY_PRESET[x.preset], brands))
  const general = extraTasks(data.generalItems)
  if (general.length) sections.push({ title: 'General', tasks: general })
  data.rooms.forEach((room, i) => {
    const tasks = [
      ...(room.type
        ? checkedKeys(room).map((k) => withBrands(taskText(room, k), k === 'pisos' ? BRAND_BY_FLOOR[floorType(room)] : BRAND_BY_ITEM[k], brands))
        : []),
      ...extraTasks(room.extras),
    ]
    if (tasks.length) sections.push({ title: placeTitleWithSize(room, i), tasks })
  })
  return sections
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString('es-AR')
}

// Como en el PDF de Meli: "$33.121 USD". Sin cotización, el precio queda en pesos.
export function formatFinalPrice(summary) {
  return formatPlacePrice(summary, summary.priceUsd ?? summary.price)
}
