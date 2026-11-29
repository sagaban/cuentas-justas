import { useEffect, useMemo, useState } from 'react'
import { Box } from 'styled-system/jsx'
import { Button, Field, Input } from '@/components/ui'
import { randomId } from '@/lib/id'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc, Member } from '@/lib/types'
import { AppDialog } from './app-dialog'
import { ChoiceGroup } from './choice-group'
import { SimpleSelect } from './simple-select'

const NO_GROUP = '__none'
const NEW_GROUP = '__new'

const WEIGHTS = [
  { value: '1', label: 'Adulto' },
  { value: '0.5', label: 'Niño/a (½)' },
  { value: '0', label: 'No consume' },
]

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventDoc
  apply: (op: Op) => Promise<void>
  /** Member to edit; omit to add a new one. */
  member?: Member
  /** Preselect a group when adding (e.g. "add someone to my family"). */
  defaultGroupId?: string | null
  title?: string
  onCreated?: (memberId: string) => void
  /** When editing: current device's member id, to offer "Soy yo". */
  me?: string | null
  onBecome?: (memberId: string) => void
}

export function MemberDialog({ open, onOpenChange, event, apply, member, defaultGroupId, title, onCreated, me, onBecome }: Props) {
  const [name, setName] = useState('')
  const [groupChoice, setGroupChoice] = useState(NO_GROUP)
  const [newGroupName, setNewGroupName] = useState('')
  const [weight, setWeight] = useState('1')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(member?.name ?? '')
    setGroupChoice(member?.groupId ?? defaultGroupId ?? NO_GROUP)
    setNewGroupName('')
    setWeight(String(member?.weight ?? 1))
  }, [open, member, defaultGroupId])

  const groupOptions = useMemo(
    () => [
      { value: NO_GROUP, label: 'Sin grupo (paga solo/a)' },
      ...event.groups.map((g) => ({ value: g.id, label: g.name })),
      { value: NEW_GROUP, label: '+ Crear grupo familiar…' },
    ],
    [event.groups],
  )

  const valid = name.trim() && (groupChoice !== NEW_GROUP || newGroupName.trim())

  const submit = async () => {
    if (!valid) return
    setBusy(true)
    const newGroup = groupChoice === NEW_GROUP ? { id: randomId(10), name: newGroupName.trim() } : undefined
    const groupId = newGroup ? newGroup.id : groupChoice === NO_GROUP ? null : groupChoice
    const id = member?.id ?? randomId(10)
    const op: Op = member
      ? { type: 'updateMember', id, name: name.trim(), groupId, weight: Number(weight), newGroup }
      : { type: 'addMember', member: { id, name: name.trim(), groupId, weight: Number(weight) }, newGroup }
    const ok = await attempt(() => apply(op), member ? undefined : `${name.trim()} se sumó`)
    setBusy(false)
    if (ok) {
      onOpenChange(false)
      if (!member) onCreated?.(id)
    }
  }

  const remove = async () => {
    if (!member) return
    setBusy(true)
    const ok = await attempt(() => apply({ type: 'removeMember', id: member.id }), `${member.name} ya no está en el evento`)
    setBusy(false)
    if (ok) onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title ?? (member ? 'Editar persona' : 'Agregar persona')}
      onSubmit={submit}
      footer={
        <>
          {member && (
            <Button variant="plain" colorPalette="red" onClick={remove} disabled={busy} mr="auto">
              Quitar
            </Button>
          )}
          {member && onBecome && member.id !== me && (
            <Button
              variant="outline"
              onClick={() => {
                onBecome(member.id)
                onOpenChange(false)
              }}
            >
              Soy {member.name}
            </Button>
          )}
          <Button type="submit" loading={busy} disabled={!valid}>
            {member ? 'Guardar' : 'Agregar'}
          </Button>
        </>
      }
    >
      <Field.Root>
        <Field.Label>Nombre</Field.Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ej: Juan" autoFocus />
      </Field.Root>

      <Box>
        <SimpleSelect label="Grupo familiar" options={groupOptions} value={groupChoice} onChange={setGroupChoice} />
        <Field.Root mt="1.5">
          <Field.HelperText>Los integrantes de un grupo saldan las deudas juntos, como una sola unidad.</Field.HelperText>
        </Field.Root>
      </Box>

      {groupChoice === NEW_GROUP && (
        <Field.Root>
          <Field.Label>Nombre del grupo</Field.Label>
          <Input
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            maxLength={60}
            placeholder="Ej: Familia Pérez"
          />
        </Field.Root>
      )}

      <Field.Root>
        <Field.Label>¿Cuánto consume?</Field.Label>
        <ChoiceGroup value={weight} onChange={setWeight} options={WEIGHTS} />
        <Field.HelperText>Define qué parte de cada gasto compartido le toca.</Field.HelperText>
      </Field.Root>
    </AppDialog>
  )
}
