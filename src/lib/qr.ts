import { renderSVG } from 'uqr'

export function eventUrl(eventId: string): string {
  return `${window.location.origin}/e/${eventId}`
}

/**
 * PNG data URL of a QR for `value`, always black on white with a quiet zone, so it scans even
 * when the app is in dark mode. Used for the download and for the PDF.
 */
export async function qrPngDataUrl(value: string, size = 768): Promise<string> {
  const svg = renderSVG(value, { ecc: 'M', border: 2, whiteColor: '#ffffff', blackColor: '#000000' })
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0, size, size)
  return canvas.toDataURL('image/png')
}

export function downloadDataUrl(dataUrl: string, fileName: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** "Asado del sábado" → "asado-del-sabado" for file names. */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'evento'
  )
}
