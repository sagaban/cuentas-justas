import { useEffect, useState } from 'react'
import { Button, Field, Input } from '@/components/ui'
import { AppDialog } from './app-dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  label: string
  initialValue: string
  submitLabel?: string
  onSubmit: (value: string) => Promise<void>
}

/** Single text field dialog, used for renaming events and groups. */
export function TextDialog({ open, onOpenChange, title, label, initialValue, submitLabel = 'Guardar', onSubmit }: Props) {
  const [value, setValue] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  const submit = async () => {
    if (!value.trim()) return
    setBusy(true)
    try {
      await onSubmit(value.trim())
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      onSubmit={submit}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!value.trim()}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <Field.Root>
        <Field.Label>{label}</Field.Label>
        <Input value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} autoFocus />
      </Field.Root>
    </AppDialog>
  )
}
