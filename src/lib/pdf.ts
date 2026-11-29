import { formatEventDate } from './date'
import { formatMoney } from './money'
import { encode } from 'uqr'
import { eventUrl, slugify } from './qr'
import { participantsOf, summarize } from './settle'
import type { EventDoc } from './types'

// The built-in PDF fonts only cover Latin-1: normalize the few characters Intl/our UI use outside it.
const latin1 = (s: string) => s.replace(/[   ]/g, ' ').replace(/−/g, '-')

const TEAL: [number, number, number] = [18, 165, 148]
const MUTED: [number, number, number] = [110, 110, 105]

/** Builds a printable summary of the event and downloads it. Loads the PDF libs on demand. */
export async function exportEventPdf(event: EventDoc): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 14
  const money = (c: number) => latin1(formatMoney(c, event.currency))
  const names = new Map(event.members.map((m) => [m.id, m.name]))
  const groups = new Map(event.groups.map((g) => [g.id, g.name]))
  const { step, units, transfers, settled, total } = summarize(event)
  const unitName = new Map(units.map((u) => [u.id, u.name]))

  // Header + QR
  const url = eventUrl(event.id)
  const qrSize = 30
  // Vector QR: crisp at any zoom and a few KB, unlike an embedded bitmap.
  const qr = encode(url, { ecc: 'M', border: 1 })
  const cell = qrSize / qr.size
  const qrX = pageW - margin - qrSize
  doc.setFillColor(0, 0, 0)
  qr.data.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark) doc.rect(qrX + c * cell, 10 + r * cell, cell + 0.02, cell + 0.02, 'F')
    }),
  )
  doc.setFontSize(7).setTextColor(...MUTED)
  doc.text('Escaneá para abrir', pageW - margin - qrSize / 2, 10 + qrSize + 3.5, { align: 'center' })

  doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(20, 20, 20)
  const titleLines = doc.splitTextToSize(latin1(event.name), pageW - margin * 2 - qrSize - 6)
  doc.text(titleLines, margin, 20)
  let y = 20 + (titleLines.length - 1) * 8 + 7
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...MUTED)
  const meta = [event.date && formatEventDate(event.date), event.place].filter(Boolean).join('  ·  ')
  if (meta) {
    doc.text(latin1(meta), margin, y)
    y += 5.5
  }
  doc.text(
    latin1(
      `${event.members.length} personas  ·  Total ${money(total)}${step ? `  ·  Pagos redondeados a ${money(step)}` : ''}`,
    ),
    margin,
    y,
  )
  y = Math.max(y + 10, 10 + qrSize + 10)

  const section = (title: string) => {
    if (y > 260) {
      doc.addPage()
      y = 18
    }
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(20, 20, 20)
    doc.text(latin1(title), margin, y)
    y += 2.5
  }
  const table = (head: string[], body: (string | number)[][], opts: { right?: number[] } = {}) => {
    autoTable(doc, {
      startY: y,
      head: [head.map(latin1)],
      body: body.map((r) => r.map((c) => latin1(String(c)))),
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: TEAL, textColor: 255 },
      alternateRowStyles: { fillColor: [245, 245, 243] },
      columnStyles: Object.fromEntries((opts.right ?? []).map((i) => [i, { halign: 'right' }])),
      didParseCell: (data) => {
        if (data.section === 'head' && opts.right?.includes(data.column.index)) data.cell.styles.halign = 'right'
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9
  }

  section('Quién le paga a quién')
  if (transfers.length === 0) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...TEAL)
    doc.text(event.expenses.length ? '¡Todo saldado! Nadie le debe nada a nadie.' : 'Todavía no hay gastos.', margin, y + 4)
    y += 13
  } else {
    table(
      ['Paga', 'Recibe', 'Monto'],
      transfers.map((t) => [unitName.get(t.from) ?? '', unitName.get(t.to) ?? '', money(t.amount)]),
      { right: [2] },
    )
  }

  section('Cómo quedó cada uno')
  table(
    ['Persona / familia', 'Pagó', 'Le tocaba', 'Saldo'],
    [...units]
      .sort((a, b) => b.balance - a.balance)
      .map((u) => [
        u.isGroup ? `${u.name} (${u.memberIds.map((id) => names.get(id)).join(', ')})` : u.name,
        money(u.paid),
        money(u.consumed),
        settled(u) ? 'Al día' : `${u.balance > 0 ? 'Recibe' : 'Debe'} ${money(Math.abs(u.balance))}`,
      ]),
    { right: [1, 2, 3] },
  )

  if (event.expenses.length) {
    section('Gastos')
    table(
      ['Descripción', 'Pagó', 'Entre', 'Monto'],
      [...event.expenses]
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((e) => [
          e.description,
          names.get(e.paidBy) ?? '?',
          e.splitAmong.length === 0
            ? 'Todos'
            : participantsOf(event, e.splitAmong)
                .map((m) => m.name)
                .join(', '),
          money(e.amount),
        ]),
      { right: [3] },
    )
  }

  if (event.payments.length) {
    section('Pagos ya hechos')
    table(
      ['De', 'A', 'Monto'],
      event.payments.map((p) => [names.get(p.from) ?? '?', names.get(p.to) ?? '?', money(p.amount)]),
      { right: [2] },
    )
  }

  const items = event.items ?? []
  if (items.length) {
    section('Compras')
    table(
      ['Qué', 'Quién', 'Estado'],
      items.map((i) => [i.name, (i.assignee && names.get(i.assignee)) || 'Sin asignar', i.done ? 'Comprado' : 'Pendiente']),
    )
  }

  section('Personas')
  table(
    ['Nombre', 'Familia', 'Consume'],
    event.members.map((m) => [
      m.name,
      (m.groupId && groups.get(m.groupId)) || '-',
      m.weight === 1 ? '1' : m.weight === 0.5 ? '½' : String(m.weight),
    ]),
  )

  // Footer on every page
  const pages = doc.getNumberOfPages()
  const generated = new Date().toLocaleDateString('es-AR')
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
    const h = doc.internal.pageSize.getHeight()
    doc.text(latin1(`Cuentas Justas · ${url} · generado el ${generated}`), margin, h - 8)
    doc.text(`${i} / ${pages}`, pageW - margin, h - 8, { align: 'right' })
  }

  doc.save(`${slugify(event.name)}.pdf`)
}
