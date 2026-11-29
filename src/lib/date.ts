const fmt = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtYear = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** "sáb, 6 dic" — adds the year only when it isn't the current one. Input is YYYY-MM-DD (local date). */
export function formatEventDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return (y === new Date().getFullYear() ? fmt : fmtYear).format(date)
}
