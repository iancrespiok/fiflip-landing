// Cuentas de la pestaña "Gestión" (flips, refacciones, socios, inversores y capital). Todo en dólares:
// cada movimiento en pesos lleva la cotización de ese día, como en los Excel de cada operación. El
// backend guarda el JSON de cada operación sin interpretarlo (salvo la lista de movimientos, para que
// un socio cargue los suyos), así que las fórmulas viven acá.

export const FLIP_STATUSES = [
  { key: 'RESERVADA', label: 'Reservada', hint: 'Seña puesta, todavía sin escriturar' },
  { key: 'COMPRADA', label: 'Comprada', hint: 'Escriturada, sin obra' },
  { key: 'EN_OBRA', label: 'En obra' },
  { key: 'EN_VENTA', label: 'En venta' },
  { key: 'VENDIDA', label: 'Vendida' },
  { key: 'CAIDA', label: 'Caída', hint: 'La reserva no se concretó' },
]

export const RENOVATION_STATUSES = [
  { key: 'PRESUPUESTADA', label: 'Presupuestada' },
  { key: 'EN_OBRA', label: 'En obra' },
  { key: 'TERMINADA', label: 'Terminada' },
  { key: 'CANCELADA', label: 'Cancelada' },
]

// Una operación cerrada ya tiene su ganancia (o pérdida) realizada y repartida entre los socios.
const CLOSED = new Set(['VENDIDA', 'CAIDA', 'TERMINADA', 'CANCELADA'])

export function isClosed(op) {
  return CLOSED.has(op.status)
}

export function statusesFor(type) {
  return type === 'FLIP' ? FLIP_STATUSES : RENOVATION_STATUSES
}

export function statusLabel(type, status) {
  return statusesFor(type).find((s) => s.key === status)?.label || status
}

// Categorías de movimientos. "phase" separa lo que es inversión de lo que es costo de vender, para
// calcular el ROI real como en la proyección (inversión inicial vs. monto de retiro).
export const EXPENSE_CATEGORIES = [
  { key: 'SENA', label: 'Seña', phase: 'compra' },
  { key: 'COMPRA', label: 'Compra (saldo de precio)', phase: 'compra' },
  { key: 'ESCRIBANIA_COMPRA', label: 'Escribanía compra', phase: 'compra' },
  { key: 'INMOBILIARIA_COMPRA', label: 'Inmobiliaria compra', phase: 'compra' },
  { key: 'MATERIALES', label: 'Materiales', phase: 'obra' },
  { key: 'MANO_OBRA', label: 'Mano de obra', phase: 'obra' },
  { key: 'MUEBLES', label: 'Muebles y electrodomésticos', phase: 'obra' },
  { key: 'SERVICIOS', label: 'Servicios, expensas e impuestos', phase: 'obra' },
  { key: 'OTROS_GASTOS', label: 'Otros gastos', phase: 'obra' },
  { key: 'ESCRIBANIA_VENTA', label: 'Escribanía venta', phase: 'venta' },
  { key: 'INMOBILIARIA_VENTA', label: 'Inmobiliaria venta', phase: 'venta' },
]

export const INCOME_CATEGORIES = [
  { key: 'VENTA', label: 'Venta de la propiedad' },
  { key: 'COBRO_CLIENTE', label: 'Pago del cliente' },
  { key: 'DEVOLUCION', label: 'Devolución (seña, depósito…)' },
  { key: 'OTROS_INGRESOS', label: 'Otros ingresos' },
]

export function categoryLabel(key) {
  return [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.key === key)?.label || key
}

const PHASE = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.key, c.phase]))

export function num(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

// Un monto en dólares: USD tal cual, ARS dividido la cotización (sin cotización no se puede convertir).
export function toUsd(amount, currency, rate) {
  if (currency === 'ARS') return num(rate) > 0 ? num(amount) / num(rate) : 0
  return num(amount)
}

export function movementUsd(m) {
  return toUsd(m.amount, m.currency, m.rate)
}

// Un movimiento en pesos: los de pesos tal cual; los de dólares, con la cotización que tienen (o con la
// de hoy si no tienen, y entonces es aproximado).
export function movementArs(m, fallbackRate) {
  if (m.currency === 'ARS') return { value: num(m.amount), approx: false }
  const rate = num(m.rate) || num(fallbackRate)
  return { value: num(m.amount) * rate, approx: !num(m.rate) }
}

export function formatUsd(n) {
  if (!Number.isFinite(n)) return '—'
  const rounded = Math.round(n)
  return `${rounded < 0 ? '−' : ''}US$${Math.abs(rounded).toLocaleString('es-AR')}`
}

export function formatArs(n) {
  return `$${Math.round(n).toLocaleString('es-AR')}`
}

export function formatMoney(n, currency) {
  return currency === 'ARS' ? formatArs(n) : formatUsd(n)
}

export function formatPercent(n) {
  return Number.isFinite(n) ? `${(n * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %` : '—'
}

export function newId() {
  return Math.random().toString(36).slice(2, 10)
}

export function today() {
  return new Date().toISOString().slice(0, 10)
}

export function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

// --- Datos nuevos ---

export function emptyMovement(kind = 'EXPENSE', currency = 'ARS', rate = '') {
  return {
    kind,
    category: kind === 'EXPENSE' ? 'MATERIALES' : 'COBRO_CLIENTE',
    description: '',
    date: today(),
    currency,
    amount: '',
    rate,
    receiptUrl: '',
    receiptName: '',
    contractId: '',
    advance: false,
  }
}

// Planes de pago por defecto: el cliente paga 30 % de anticipo, 60 % en cuotas semanales y 10 % al
// final; a un proveedor (albañiles, etc.) se le paga 70 % por semana y 30 % al final.
export const CLIENT_PLAN = { upfrontPercent: '30', finalPercent: '10', weeks: '10' }
export const PROVIDER_PLAN = { upfrontPercent: '0', finalPercent: '30', weeks: '10' }

// Un proveedor de la operación (la hoja "Albaniles pago"): lo que se le paga, con su plan, sus
// adicionales y descuentos. Los pagos son gastos con su contractId.
export function emptyContract() {
  return { id: newId(), name: '', service: '', currency: 'ARS', total: '', plan: { ...PROVIDER_PLAN }, adjustments: [], startAt: '' }
}

// Los contratos viejos guardaban "% en pagos semanales" y semanas sueltos: se pasan al plan.
function normalizeContract(c) {
  const plan = c.plan
    ? { ...PROVIDER_PLAN, ...c.plan }
    : { upfrontPercent: '0', finalPercent: String(100 - num(c.weeklyPercent ?? 70)), weeks: String(c.weeks ?? '') }
  const { weeklyPercent, weeks, ...rest } = c // eslint-disable-line no-unused-vars
  return { service: '', startAt: '', ...rest, plan, adjustments: Array.isArray(c.adjustments) ? c.adjustments : [] }
}

export function emptyOperation(type, partners) {
  const socios = partners.filter((p) => p.kind === 'SOCIO' && p.active)
  const share = socios.length ? String(Math.round((100 / socios.length) * 100) / 100) : ''
  const base = {
    address: '',
    notes: '',
    lastRate: '',
    movements: [],
    contracts: [],
    shares: Object.fromEntries(socios.map((p) => [p.id, share])),
    investors: [],
  }
  if (type === 'FLIP') {
    return {
      ...base,
      dates: { reservedAt: '', purchasedAt: '', worksStartAt: '', worksEndAt: '', soldAt: '' },
      projection: {
        purchasePrice: '',
        notaryBuy: '',
        agencyBuy: '',
        renovation: '',
        monthsSelection: '0',
        monthsWorks: '',
        monthsSale: '',
        salePrice: '',
        notarySell: '',
        agencySell: '',
      },
    }
  }
  return {
    ...base,
    client: '',
    clientEmail: '',
    agreedPrice: '',
    estimatedCost: '',
    // Cómo paga el cliente: un anticipo, pagos semanales y un pago final (en % del precio).
    plan: { ...CLIENT_PLAN },
    adjustments: [],
    dates: { startAt: '', endAt: '' },
  }
}

// Completa una operación guardada con los campos que le falten (por ejemplo, uno agregado después a
// emptyOperation), para que el editor no se rompa con datos viejos o incompletos.
export function normalizeData(type, data) {
  const base = emptyOperation(type, [])
  const merged = { ...base, ...data, dates: { ...base.dates, ...data?.dates } }
  if (type === 'FLIP') merged.projection = { ...base.projection, ...data?.projection }
  else merged.plan = { ...base.plan, ...data?.plan }
  for (const key of ['movements', 'contracts', 'investors', 'adjustments']) if (!Array.isArray(merged[key])) merged[key] = []
  if (!merged.shares || typeof merged.shares !== 'object') merged.shares = {}
  merged.contracts = merged.contracts.map(normalizeContract)
  return merged
}

// Socios (con %) e inversores de la operación: el backend lo usa para decidir quién la ve.
export function memberIds(data) {
  const socios = Object.entries(data.shares || {})
    .filter(([, pct]) => num(pct) > 0)
    .map(([id]) => Number(id))
  const investors = (data.investors || []).map((i) => Number(i.partnerId)).filter(Boolean)
  return [...new Set([...socios, ...investors])]
}

// --- Proyección de un flip (la hoja "Proyeccion" del Excel) ---

export function flipProjection(p) {
  const investment = num(p.purchasePrice) + num(p.notaryBuy) + num(p.agencyBuy) + num(p.renovation)
  const withdrawal = num(p.salePrice) - num(p.notarySell) - num(p.agencySell)
  // Sin precio de venta todavía no hay ganancia que proyectar (no es que se pierda todo lo invertido).
  const profit = num(p.salePrice) > 0 ? withdrawal - investment : NaN
  const months = num(p.monthsSelection) + num(p.monthsWorks) + num(p.monthsSale)
  const roi = investment > 0 ? profit / investment : NaN
  const tea = investment > 0 && months > 0 ? Math.pow(1 + roi, 12 / months) - 1 : NaN
  return { investment, withdrawal, profit, roi, months, tea }
}

// Fechas estimadas a partir de la fecha de inicio y los meses de cada etapa (meses de 30 días, como el Excel).
export function projectedDates(startIso, p) {
  if (!startIso) return null
  const add = (iso, months) => {
    const d = new Date(`${iso}T00:00:00`)
    d.setDate(d.getDate() + Math.round(num(months) * 30))
    return d.toISOString().slice(0, 10)
  }
  const worksStart = add(startIso, p.monthsSelection)
  const worksEnd = add(worksStart, p.monthsWorks)
  const end = add(worksEnd, p.monthsSale)
  return { worksStart, worksEnd, end }
}

// --- Lo real (movimientos) ---

export function totals(data) {
  const byCategory = {}
  let expenses = 0
  let incomes = 0
  const phase = { compra: 0, obra: 0, venta: 0 }
  for (const m of data.movements || []) {
    const usd = movementUsd(m)
    byCategory[m.category] = (byCategory[m.category] || 0) + usd
    if (m.kind === 'INCOME') {
      incomes += usd
    } else {
      expenses += usd
      phase[PHASE[m.category] || 'obra'] += usd
    }
  }
  return { byCategory, expenses, incomes, balance: incomes - expenses, phase }
}

function monthsBetween(fromIso, toIso) {
  if (!fromIso || !toIso) return NaN
  const days = (new Date(`${toIso}T00:00:00`) - new Date(`${fromIso}T00:00:00`)) / 86400000
  return days / 30
}

// Resultado de una operación: lo proyectado y lo real, lo que se lleva cada inversor y lo que queda
// para repartir entre los socios.
export function operationResult(op) {
  const data = op.data
  const t = totals(data)
  let projectedProfit
  let realProfit = t.balance
  let roi = NaN
  let tea = NaN
  if (op.type === 'FLIP') {
    const proj = flipProjection(data.projection || {})
    projectedProfit = proj.profit
    // ROI real como el de la proyección: inversión (compra + obra) vs. lo que queda de la venta.
    const investment = t.phase.compra + t.phase.obra
    const withdrawal = t.incomes - t.phase.venta
    if (op.status === 'VENDIDA' && investment > 0) {
      roi = (withdrawal - investment) / investment
      const months = monthsBetween(data.dates?.reservedAt || data.dates?.purchasedAt, data.dates?.soldAt)
      if (months > 0) tea = Math.pow(1 + roi, 12 / months) - 1
    }
  } else {
    const price = renovationPrice(data)
    projectedProfit = price > 0 ? price - num(data.estimatedCost) : NaN
  }
  // Una operación abierta sin proyección completa no reparte nada (cuenta como 0 en los totales).
  const profitForSplit = isClosed(op) ? realProfit : Number.isFinite(projectedProfit) ? projectedProfit : 0
  const investors = (data.investors || []).map((inv) => ({ ...inv, payout: investorPayout(inv, profitForSplit) }))
  const investorsTotal = investors.reduce((s, i) => s + i.payout, 0)
  const investorsCapital = investors.reduce((s, i) => s + num(i.amount), 0)
  const partnersProfit = profitForSplit - investorsTotal
  return { totals: t, projectedProfit, realProfit, roi, tea, investors, investorsTotal, investorsCapital, partnersProfit, profitForSplit }
}

// Lo que gana un inversor (además de recuperar lo que puso): un % de la ganancia de la operación
// (nada si hay pérdida) o un monto fijo.
export function investorPayout(inv, profit) {
  if (inv.returnType === 'FIXED') return num(inv.value)
  return Math.max(profit, 0) * (num(inv.value) / 100)
}

// Reparte la ganancia de los socios según el % de cada uno en la operación (normalizado, por si no suma 100).
export function splitAmongPartners(shares, amount) {
  const entries = Object.entries(shares || {}).filter(([, pct]) => num(pct) > 0)
  const total = entries.reduce((s, [, pct]) => s + num(pct), 0)
  if (!total) return {}
  return Object.fromEntries(entries.map(([id, pct]) => [id, (amount * num(pct)) / total]))
}

export function sharesTotal(shares) {
  return Object.values(shares || {}).reduce((s, pct) => s + num(pct), 0)
}

// --- Cobros de una refacción: adicionales, descuentos y cuotas ---

export function emptyAdjustment(fromWeek = 1) {
  return { id: newId(), kind: 'ADICIONAL', description: '', date: today(), amount: '', fromWeek: String(fromWeek) }
}

// Un adicional suma y un descuento resta (el monto siempre se carga en positivo).
export function adjustmentAmount(a) {
  return a.kind === 'DESCUENTO' ? -num(a.amount) : num(a.amount)
}

// Precio final: el acordado más los adicionales y menos los descuentos.
export function renovationPrice(data) {
  return num(data.agreedPrice) + (data.adjustments || []).reduce((s, a) => s + adjustmentAmount(a), 0)
}

function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

// Cuotas de un plan de pagos (al cliente o a un proveedor): anticipo, N semanas y pago final. El
// anticipo y las semanas salen del monto acordado; cada adicional o descuento se prorratea en las
// semanas que faltan desde la que se eligió ("fromWeek"), así el pago final sigue siendo el mismo %
// del total final. Si ya no quedan semanas (fromWeek > N), va entero al pago final.
// Los pagos cubren las cuotas en orden, salvo los adelantos, que se descuentan del pago final.
export function paymentSchedule({ base, plan = {}, adjustments = [], startAt, payments = [] }) {
  const up = num(plan.upfrontPercent) / 100
  const fin = num(plan.finalPercent) / 100
  const weeks = Math.max(0, Math.floor(num(plan.weeks)))
  const price = num(base) + adjustments.reduce((s, a) => s + adjustmentAmount(a), 0)

  const weekly = Array.from({ length: weeks }, () => (weeks ? (num(base) * (1 - up - fin)) / weeks : 0))
  let final = price * fin
  for (const a of adjustments) {
    const amount = adjustmentAmount(a)
    const from = Math.max(1, Math.floor(num(a.fromWeek)) || 1)
    if (from > weeks) {
      final += amount * (1 - fin)
      continue
    }
    const share = (amount * (1 - fin)) / (weeks - from + 1)
    for (let k = from; k <= weeks; k++) weekly[k - 1] += share
  }

  const rows = [
    ...(up > 0 ? [{ key: 'anticipo', label: 'Anticipo', amount: num(base) * up, date: startAt || '', paid: 0 }] : []),
    ...weekly.map((amount, i) => ({ key: `s${i + 1}`, week: i + 1, label: `Semana ${i + 1}`, amount, date: startAt ? addDays(startAt, 7 * (i + 1)) : '', paid: 0 })),
    { key: 'final', label: 'Pago final', amount: final, date: startAt ? addDays(startAt, 7 * (weeks + 1)) : '', paid: 0 },
  ]
  const finalRow = rows[rows.length - 1]
  const advances = payments.filter((p) => p.advance).reduce((s, p) => s + num(p.amount), 0)
  const regular = payments.filter((p) => !p.advance).reduce((s, p) => s + num(p.amount), 0)
  finalRow.paid = Math.max(0, Math.min(finalRow.amount, advances))
  let left = regular + advances - finalRow.paid
  for (const r of rows) {
    const pay = Math.max(0, Math.min(r.amount - r.paid, left))
    r.paid += pay
    left -= pay
  }
  const paid = regular + advances
  // La primera semana que todavía no se pagó entera: desde ahí se prorratea un adicional nuevo.
  const nextWeek = rows.find((r) => r.week && r.paid < r.amount - 0.5)?.week ?? weeks + 1
  const nextRow = rows.find((r) => r.paid < r.amount - 0.5)
  return { rows, price, weeks, nextWeek, nextRow, paid, advances, remaining: price - paid, paidPercent: price > 0 ? paid / price : NaN }
}

// Lo que paga el cliente de una refacción: los ingresos de la operación.
export function clientSchedule(data) {
  const payments = (data.movements || []).filter((m) => m.kind === 'INCOME').map((m) => ({ amount: movementUsd(m), advance: !!m.advance }))
  return paymentSchedule({ base: data.agreedPrice, plan: data.plan, adjustments: data.adjustments, startAt: data.dates?.startAt, payments })
}

// Lo que se le paga a un proveedor: los gastos vinculados a su contrato, en la moneda del contrato.
export function contractPayments(contract, movements) {
  return (movements || []).filter((m) => m.contractId === contract.id && m.kind !== 'INCOME')
}

export function inContractCurrency(m, contract) {
  if (m.currency === contract.currency) return num(m.amount)
  return contract.currency === 'ARS' ? movementUsd(m) * num(m.rate) : movementUsd(m)
}

export function contractSchedule(contract, data) {
  const payments = contractPayments(contract, data.movements).map((m) => ({ amount: inContractCurrency(m, contract), advance: !!m.advance }))
  const startAt = contract.startAt || data.dates?.startAt || data.dates?.worksStartAt
  return paymentSchedule({ base: contract.total, plan: contract.plan, adjustments: contract.adjustments, startAt, payments })
}

// --- Capital de la empresa y de cada socio ---

export function capitalSummary(operations, partners, capitalMovements) {
  const socios = partners.filter((p) => p.kind === 'SOCIO')
  const perPartner = Object.fromEntries(
    socios.map((p) => [p.id, { partner: p, contributions: 0, withdrawals: 0, profit: 0, projected: 0 }]),
  )
  const ensure = (id) => {
    if (!perPartner[id]) {
      const partner = partners.find((p) => String(p.id) === String(id)) || { id, name: `Socio ${id}`, kind: 'SOCIO' }
      perPartner[id] = { partner, contributions: 0, withdrawals: 0, profit: 0, projected: 0 }
    }
    return perPartner[id]
  }

  for (const m of capitalMovements) {
    const row = ensure(m.partnerId)
    const usd = toUsd(m.amount, m.currency, m.rate)
    if (m.type === 'RETIRO') row.withdrawals += usd
    else row.contributions += usd
  }

  let invested = 0 // plata neta que salió para operaciones abiertas
  let investorsMoney = 0 // plata de inversores en operaciones abiertas (todavía no se les devolvió)
  let projectedOpen = 0
  const open = []
  for (const op of operations) {
    const r = operationResult(op)
    const split = splitAmongPartners(op.data.shares, r.partnersProfit)
    if (isClosed(op)) {
      for (const [id, amount] of Object.entries(split)) ensure(id).profit += amount
    } else {
      invested += -r.totals.balance
      investorsMoney += r.investorsCapital
      projectedOpen += r.partnersProfit
      for (const [id, amount] of Object.entries(split)) ensure(id).projected += amount
      open.push({ op, result: r })
    }
  }

  const rows = Object.values(perPartner).map((row) => ({ ...row, capital: row.contributions - row.withdrawals + row.profit }))
  const total = rows.reduce((s, r) => s + r.capital, 0)
  for (const row of rows) row.percent = total > 0 ? row.capital / total : NaN
  const available = total + investorsMoney - invested
  return { rows, total, invested, investorsMoney, available, projectedOpen, open }
}
