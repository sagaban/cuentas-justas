import { useState } from 'react'
import { Stack } from 'styled-system/jsx'
import { Button, Text } from '@/components/ui'
import { local, type RecentEvent } from '@/lib/local'
import { notifyError, notifySuccess } from '@/lib/notify'
import { deleteEvent } from '@/server/events'
import { AppDialog } from './app-dialog'

interface Props {
  event: RecentEvent | null
  onClose: () => void
  /** Called after the event left this device's list (either way). */
  onRemoved: () => void
}

export function DeleteEventDialog({ event, onClose, onRemoved }: Props) {
  const [busy, setBusy] = useState(false)

  const forgetHere = () => {
    if (!event) return
    local.removeRecent(event.id)
    onRemoved()
    onClose()
  }

  const deleteForEveryone = async () => {
    if (!event) return
    setBusy(true)
    try {
      await deleteEvent({ data: { id: event.id } })
      local.removeRecent(event.id)
      notifySuccess(`"${event.name}" fue eliminado`)
      onRemoved()
      onClose()
    } catch {
      notifyError(new Error('No se pudo eliminar. ¿Estás con conexión?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog
      open={!!event}
      onOpenChange={(open) => !open && onClose()}
      title={`¿Eliminar "${event?.name ?? ''}"?`}
    >
      <Stack gap="3">
        <Button variant="outline" onClick={forgetHere} disabled={busy} justifyContent="flex-start" h="auto" py="3">
          <Stack gap="0.5" alignItems="flex-start" textAlign="left" whiteSpace="normal">
            <Text fontWeight="semibold">Quitar de mi lista</Text>
            <Text textStyle="xs" color="fg.muted" fontWeight="normal">
              Solo desaparece de este dispositivo. Podés volver a abrirlo con el link.
            </Text>
          </Stack>
        </Button>
        <Button
          variant="outline"
          colorPalette="red"
          onClick={deleteForEveryone}
          loading={busy}
          justifyContent="flex-start"
          h="auto"
          py="3"
        >
          <Stack gap="0.5" alignItems="flex-start" textAlign="left" whiteSpace="normal">
            <Text fontWeight="semibold">Eliminar para todos</Text>
            <Text textStyle="xs" color="fg.muted" fontWeight="normal">
              Se borran el evento, sus gastos y pagos. Nadie va a poder abrirlo. No se puede deshacer.
            </Text>
          </Stack>
        </Button>
      </Stack>
    </AppDialog>
  )
}
