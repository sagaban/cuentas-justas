import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { IconButton } from '@/components/ui'
import { type ThemePref, useTheme } from '@/lib/theme'

const NEXT: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' }
const LABEL: Record<ThemePref, string> = {
  system: 'Tema: automático (según el sistema)',
  light: 'Tema: claro',
  dark: 'Tema: oscuro',
}

/** Cycles system → light → dark. */
export function ThemeToggle() {
  const [pref, setPref] = useTheme()
  const Icon = pref === 'dark' ? MoonIcon : pref === 'light' ? SunIcon : MonitorIcon
  return (
    <IconButton
      variant="plain"
      size="sm"
      colorPalette="gray"
      aria-label={`${LABEL[pref]}. Cambiar`}
      title={LABEL[pref]}
      onClick={() => setPref(NEXT[pref])}
    >
      <Icon />
    </IconButton>
  )
}
