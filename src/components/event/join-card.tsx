import { HandIcon } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { HStack, Stack, Wrap } from 'styled-system/jsx'
import { Button, Card, Input, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc } from '@/lib/types'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  onChoose: (memberId: string) => void
  onDismiss: () => void
}

/** Shown to visitors who haven't told us who they are on this device yet. */
export function JoinCard({ event, apply, onChoose, onDismiss }: Props) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const hasMembers = event.members.length > 0

  const join = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setBusy(true)
    const id = randomId(10)
    const ok = await attempt(
      () => apply({ type: 'addMember', member: { id, name: trimmed, groupId: null, weight: 1 } }),
      `¡Hola, ${trimmed}!`,
    )
    setBusy(false)
    if (ok) onChoose(id)
  }

  return (
    <Card.Root bg="teal.2" borderColor="teal.6">
      <Card.Header>
        <HStack gap="2">
          <HandIcon size={18} />
          <Card.Title>{hasMembers ? '¿Quién sos?' : 'Sumate al evento'}</Card.Title>
        </HStack>
        <Card.Description>No hace falta registrarse.</Card.Description>
      </Card.Header>
      <Card.Body>
        <Stack gap="4">
          {hasMembers && (
            <Wrap gap="2">
              {event.members.map((m) => (
                <Button key={m.id} size="sm" variant="surface" onClick={() => onChoose(m.id)}>
                  {m.name}
                </Button>
              ))}
            </Wrap>
          )}
          <form onSubmit={join}>
            <Stack gap="2">
              {hasMembers && (
                <Text textStyle="sm" color="fg.muted">
                  ¿No estás en la lista?
                </Text>
              )}
              <HStack gap="2">
                <Input
                  size="sm"
                  bg="canvas"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                  maxLength={60}
                  aria-label="Tu nombre"
                />
                <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
                  Sumarme
                </Button>
              </HStack>
            </Stack>
          </form>
          <Button size="xs" variant="plain" alignSelf="flex-start" px="0" onClick={onDismiss}>
            Solo quiero mirar
          </Button>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
