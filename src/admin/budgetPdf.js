import { formatFinalPrice, formatPlacePrice, placePrices, summarize, taskSections } from './budgetModel.js'

// PDF para el cliente con el formato de los presupuestos de FiFlip (como el de Meli): barra con el
// logo arriba, aclaraciones y forma de pago, tareas por ambiente y precio por ambiente y total. No
// lleva costos ni rubros: eso queda solo en el admin. Times es una de las fuentes que trae jsPDF y es la del modelo.

const PAGE_W = 595.28 // A4 en puntos
const PAGE_H = 841.89
const MARGIN_X = 72
const CONTENT_W = PAGE_W - MARGIN_X * 2
const CONTENT_TOP = 104
const CONTENT_BOTTOM = PAGE_H - 92
const INSTAGRAM_URL = 'https://www.instagram.com/fiflip.realestate/'
const WEB_URL = 'https://fiflip-landing.vercel.app/'

async function loadLogo() {
  try {
    const blob = await (await fetch('/logo.jpg')).blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch {
    return null // sin logo el PDF sale igual
  }
}

function drawChrome(doc, logo) {
  // Barra negra con el logo al centro.
  doc.setFillColor(20, 20, 20)
  doc.rect(146, 44, PAGE_W - 292, 10, 'F')
  if (logo) doc.addImage(logo, 'JPEG', PAGE_W / 2 - 26, 23, 52, 52)

  // Pie: Instagram y web, centrados.
  const y = PAGE_H - 52
  doc.setDrawColor(20, 20, 20)
  doc.setLineWidth(1.4)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(20, 20, 20)
  const handle = 'fiflip.realestate'
  const web = 'fiflip.com' // el texto que se lee; el link va a WEB_URL
  const gap = 46
  const handleW = doc.getTextWidth(handle)
  const webW = doc.getTextWidth(web)
  const total = 18 + handleW + gap + 18 + webW
  let x = (PAGE_W - total) / 2

  // Ícono + texto de cada uno son un link clickeable.
  doc.roundedRect(x, y - 11, 14, 14, 4, 4, 'S') // ícono de Instagram
  doc.circle(x + 7, y - 4, 3.2, 'S')
  doc.circle(x + 11, y - 8, 0.6, 'F')
  doc.text(handle, x + 18, y + 1)
  doc.link(x - 2, y - 14, 18 + handleW + 4, 20, { url: INSTAGRAM_URL })
  x += 18 + handleW + gap

  doc.circle(x + 7, y - 4, 7, 'S') // ícono de globo
  doc.ellipse(x + 7, y - 4, 3, 7, 'S')
  doc.line(x, y - 4, x + 14, y - 4)
  doc.text(web, x + 18, y + 1)
  doc.link(x - 2, y - 14, 18 + webW + 4, 20, { url: WEB_URL })
}

export async function downloadBudgetPdf(data) {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const summary = summarize(data)
  let y = CONTENT_TOP

  drawChrome(doc, logo)
  const newPage = () => {
    doc.addPage()
    drawChrome(doc, logo)
    y = CONTENT_TOP
  }
  const ensure = (h) => {
    if (y + h > CONTENT_BOTTOM) newPage()
  }

  const write = (text, { size = 12, style = 'normal', gapAfter = 6, x = MARGIN_X, width = CONTENT_W } = {}) => {
    doc.setFont('times', style)
    doc.setFontSize(size)
    doc.setTextColor(20, 20, 20)
    const lineH = size * 1.2
    doc.splitTextToSize(text, width).forEach((line) => {
      ensure(lineH)
      doc.text(line, x, y + size * 0.8)
      y += lineH
    })
    y += gapAfter
  }

  const heading = (text, size) => {
    ensure(size * 1.2 + 40) // que un título no quede solo al pie de la página
    y += size * 0.5
    write(text, { size, style: 'bold', gapAfter: size * 0.45 })
  }

  const bullets = (items) => {
    items.forEach((item) => {
      doc.setFont('times', 'normal')
      doc.setFontSize(12)
      ensure(14.4)
      doc.setFillColor(20, 20, 20)
      doc.circle(MARGIN_X + 22, y + 5.6, 2.3, 'F')
      write(item, { x: MARGIN_X + 34, width: CONTENT_W - 34, gapAfter: 1.5 })
    })
    y += 4
  }

  write(`Presupuesto ${data.clientName.trim()}`, { size: 27, style: 'bold', gapAfter: 10 })

  heading('Tiempo y aclaraciones', 18)
  write(
    'El presupuesto incluye mano de obra, materiales, mobiliario y electrodomésticos mencionados y una garantía de 6 meses en lo instalado.',
    { gapAfter: 12 },
  )
  write('Forma de abono:', { gapAfter: 3 })
  bullets([
    '30% al menos 2 días hábiles previo al comienzo de la obra.',
    '60% distribuido uniformemente en la cantidad de semanas planificadas en cada viernes.',
    '10% restante al finalizar la obra.',
  ])
  y += 6
  write('Trabajo llave en mano con supervisión y control diario de la obra.', { gapAfter: 12 })
  const weeks = Number(data.durationWeeks)
  if (weeks > 0) write(`Duración aproximada: ${weeks} semana${weeks === 1 ? '' : 's'}.`, { gapAfter: 12 })

  const sections = taskSections(data)
  if (sections.length) {
    heading('Tareas a realizar', 18)
    sections.forEach((section) => {
      ensure(14.4 * 3)
      write(section.title, { size: 13, style: 'bold', gapAfter: 3 })
      bullets(section.tasks)
    })
  }

  // Precio de cada ambiente y el total, en dos columnas (nombre a la izquierda, precio a la derecha).
  const places = placePrices(data, summary)
  ensure(110 + places.length * 20)
  heading('Precio final', 20)
  const row = (label, value, { size = 12, style = 'normal' } = {}) => {
    doc.setFont('times', style)
    doc.setFontSize(size)
    const valueW = doc.getTextWidth(value)
    const lines = doc.splitTextToSize(label, CONTENT_W - valueW - 24)
    const lineH = size * 1.2
    ensure(lines.length * lineH + 6)
    doc.text(lines, MARGIN_X, y + size * 0.8)
    doc.text(value, MARGIN_X + CONTENT_W, y + size * 0.8, { align: 'right' })
    y += lines.length * lineH + 6
  }
  if (places.length > 1) {
    places.forEach((p) => row(p.title, formatPlacePrice(summary, p.price)))
    doc.setDrawColor(20, 20, 20)
    doc.setLineWidth(1)
    doc.line(MARGIN_X, y + 2, MARGIN_X + CONTENT_W, y + 2)
    y += 10
    row('Total', formatFinalPrice(summary), { size: 20, style: 'bold' })
    y += 4
  } else {
    write(formatFinalPrice(summary), { size: 20, style: 'bold', gapAfter: 8 })
  }
  write('El precio podrá variar en función de la selección de materiales y marcas indicados.', { size: 9.5, style: 'bold', gapAfter: 3 })
  write(
    'Los márgenes de "calidad" en el rango de precio indicado es en función a los trabajos ya realizados en FiFlip accesibles mediante nuestro Instagram o webpage.',
    { size: 9.5 },
  )

  doc.save(`Presupuesto ${data.clientName.trim() || 'FiFlip'}.pdf`)
}
