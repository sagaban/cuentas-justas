import { HandIcon, UserPlusIcon } from 'lucide-react'
import { useState } from 'react'
import { HStack, Stack, Wrap } from 'styled-system/jsx'
import { Button, Card } from '@/components/ui'
import type { Op } from '@/lib/ops'
import type { EventDoc } from '@/lib/types'
import { MemberDialog } from '../member-dialog'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  onChoose: (memberId: string) => void
  onDismiss: () => void
}

/** Shown to visitors who haven't told us who they are on this device yet. */
export function JoinCard({ event, apply, onChoose, onDismiss }: Props) {
  const [adding, setAdding] = useState(false)
  const hasMembers = event.members.length > 0

  return (
    <Card.Root variant="subtle" colorPalette="teal" bg="teal.2" borderColor="teal.6" borderWidth="1px">
      <Card.Header>
        <HStack gap="2">
          <HandIcon size={18} />
          <Card.Title>{hasMembers ? '¿Quién sos?' : 'Sumate al evento'}</Card.Title>
        </HStack>
        <Card.Description>
          {hasMembers
            ? 'Elegí tu nombre para ver lo que te toca. No hace falta registrarse.'
            : 'Agregate para empezar a cargar gastos. No hace falta registrarse.'}
        </Card.Description>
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
          <HStack gap="2" flexWrap="wrap">
            <Button size="sm" onClick={() => setAdding(true)}>
              <UserPlusIcon /> {hasMembers ? 'No estoy en la lista' : 'Sumarme'}
            </Button>
            <Button size="sm" variant="plain" onClick={onDismiss}>
              Solo mirar
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
      <MemberDialog
        open={adding}
        onOpenChange={setAdding}
        event={event}
        apply={apply}
        title="Sumarme al evento"
        onCreated={onChoose}
      />
    </Card.Root>
  )
}
