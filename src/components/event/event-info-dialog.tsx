import { useEffect, useState } from 'react'
import { Button, Field, Input } from '@/components/ui'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc } from '@/lib/types'
import { AppDialog } from '../app-dialog'
import { EventInfoFields } from '../event-info-fields'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventDoc
  apply: (op: Op) => Promise<void>
}

export function EventInfoDialog({ open, onOpenChange, event, apply }: Props) {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [place, setPlace] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(event.name)
    setDate(event.date ?? '')
    setPlace(event.place ?? '')
    // Only reset when the dialog opens.
  }, [open])

  const submit = async () => {
    if (!name.trim()) return
    setBusy(true)
    const ok = await attempt(() =>
      apply({ type: 'updateEventInfo', name: name.trim(), date: date || null, place: place.trim() || null }),
    )
    setBusy(false)
    if (ok) onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Editar evento"
      onSubmit={submit}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!name.trim()}>
            Guardar
          </Button>
        </>
      }
    >
      <Field.Root>
        <Field.Label>Nombre</Field.Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </Field.Root>
      <EventInfoFields date={date} place={place} onDateChange={setDate} onPlaceChange={setPlace} />
    </AppDialog>
  )
}
