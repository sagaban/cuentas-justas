import { QrCode } from '@ark-ui/react/qr-code'
import { CopyIcon, DownloadIcon } from 'lucide-react'
import { Box, Stack } from 'styled-system/jsx'
import { Button, Text } from '@/components/ui'
import { notifyError, notifySuccess } from '@/lib/notify'
import { downloadDataUrl, eventUrl, qrPngDataUrl, slugify } from '@/lib/qr'
import type { EventDoc } from '@/lib/types'
import { AppDialog } from '../app-dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventDoc
}

/** QR with the event link, to share in person (e.g. on a table at the event). */
export function QrDialog({ open, onOpenChange, event }: Props) {
  const url = typeof window === 'undefined' ? '' : eventUrl(event.id)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      notifySuccess('Link copiado')
    } catch {
      notifyError(new Error('No se pudo copiar el link'))
    }
  }

  const download = async () => {
    try {
      downloadDataUrl(await qrPngDataUrl(url), `qr-${slugify(event.name)}.png`)
    } catch {
      notifyError(new Error('No se pudo generar la imagen'))
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="QR del evento"
      description="Que lo escaneen para abrir el evento y sumarse."
      footer={
        <>
          <Button variant="outline" onClick={copy}>
            <CopyIcon /> Copiar link
          </Button>
          <Button onClick={download}>
            <DownloadIcon /> Descargar imagen
          </Button>
        </>
      }
    >
      <Stack align="center" gap="3">
        {/* Always dark-on-white so it scans in dark mode too. */}
        <Box bg="white" p="4" borderRadius="l3" borderWidth="1px">
          <QrCode.Root value={url} encoding={{ ecc: 'M' }}>
            <QrCode.Frame style={{ width: 224, height: 224, display: 'block' }}>
              <QrCode.Pattern style={{ fill: '#000' }} />
            </QrCode.Frame>
          </QrCode.Root>
        </Box>
        <Text textStyle="sm" fontWeight="semibold" textAlign="center">
          {event.name}
        </Text>
        <Text textStyle="xs" color="fg.muted" textAlign="center" wordBreak="break-all">
          {url}
        </Text>
      </Stack>
    </AppDialog>
  )
}
