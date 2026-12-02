/**
 * Splits a pasted list into names: one per line (or separated by ";"), dropping list markers
 * like "1.", "2)", "-", "*", "•" and blank lines. Duplicates, ignoring case and accents, are kept once.
 */
export function parseNameList(text: string, maxLength = 60): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split(/[\r\n;]+/)) {
    const name = raw
      .replace(/^\s*(?:\d+\s*[.)\-:]|[-*•·–—])\s*/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLength)
      .trim()
    if (!name) continue
    const key = nameKey(name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

/** Comparison key for names: case- and accent-insensitive. */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}
