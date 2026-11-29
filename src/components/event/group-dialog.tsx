import { useEffect, useMemo, useState } from 'react'
import { Button, Field, Input, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import type { EventDoc, Member } from '@/lib/types'
import { AppDialog } from '../app-dialog'
import { SimpleSelect } from '../simple-select'

const NEW = '__new'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventDoc
  members: Member[]
  /** Resolves to whether the change was applied. */
  onSubmit: (groupId: string, newGroup?: { id: string; name: string }) => Promise<boolean>
}

/** Puts the selected people into a new or existing family. */
export function GroupDialog({ open, onOpenChange, event, members, onSubmit }: Props) {
  const [choice, setChoice] = useState(NEW)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setChoice(NEW)
    setName(members[0] ? `Familia de ${members[0].name}` : '')
    // Only reset when the dialog opens.
  }, [open])

  const options = useMemo(
    () => [{ value: NEW, label: 'Nueva familia' }, ...event.groups.map((g) => ({ value: g.id, label: g.name }))],
    [event.groups],
  )
  const valid = choice !== NEW || name.trim()

  const submit = async () => {
    if (!valid) return
    setBusy(true)
    const ok =
      choice === NEW
        ? await (async () => {
            const g = { id: randomId(10), name: name.trim() }
            return onSubmit(g.id, g)
          })()
        : await onSubmit(choice)
    setBusy(false)
    if (ok) onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Agrupar en familia"
      onSubmit={submit}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!valid}>
            Agrupar
          </Button>
        </>
      }
    >
      <Text textStyle="sm" color="fg.muted">
        {members.map((m) => m.name).join(', ')} van a saldar cuentas juntos, como una sola unidad.
      </Text>
      {event.groups.length > 0 && <SimpleSelect label="Familia" options={options} value={choice} onChange={setChoice} />}
      {choice === NEW && (
        <Field.Root>
          <Field.Label>Nombre de la familia</Field.Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        </Field.Root>
      )}
    </AppDialog>
  )
}
