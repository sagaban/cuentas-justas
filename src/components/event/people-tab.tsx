import { PencilIcon, UserPlusIcon, UsersIcon, UnlinkIcon } from 'lucide-react'
import { useState } from 'react'
import { HStack, Stack } from 'styled-system/jsx'
import { Badge, Button, Card, IconButton, Text } from '@/components/ui'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc, Group, Member } from '@/lib/types'
import { MemberDialog } from '../member-dialog'
import { TextDialog } from '../text-dialog'
import { EmptyState } from './empty-state'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
  onBecome: (memberId: string) => void
}

export function PeopleTab({ event, apply, me, onBecome }: Props) {
  const [editing, setEditing] = useState<Member | null>(null)
  const [adding, setAdding] = useState<{ groupId: string | null } | null>(null)
  const [renaming, setRenaming] = useState<Group | null>(null)

  const solo = event.members.filter((m) => !m.groupId)

  return (
    <Stack gap="4">
      <Button variant="surface" onClick={() => setAdding({ groupId: null })}>
        <UserPlusIcon /> Agregar persona o familia
      </Button>

      {event.members.length === 0 && (
        <EmptyState
          icon={<UsersIcon />}
          title="Nadie se sumó todavía"
          description="Compartí el link para que cada uno se agregue, o cargalos vos."
        />
      )}

      {event.groups.map((g) => {
        const members = event.members.filter((m) => m.groupId === g.id)
        return (
          <Card.Root key={g.id}>
            <Card.Header pb="2">
              <HStack justify="space-between">
                <HStack gap="2">
                  <UsersIcon size={16} />
                  <Card.Title>{g.name}</Card.Title>
                </HStack>
                <HStack gap="0">
                  <IconButton aria-label="Renombrar grupo" size="xs" variant="plain" onClick={() => setRenaming(g)}>
                    <PencilIcon />
                  </IconButton>
                  <IconButton
                    aria-label="Disolver grupo"
                    title="Disolver grupo (sus integrantes pasan a pagar por separado)"
                    size="xs"
                    variant="plain"
                    onClick={() => attempt(() => apply({ type: 'removeGroup', id: g.id }), 'Grupo disuelto')}
                  >
                    <UnlinkIcon />
                  </IconButton>
                </HStack>
              </HStack>
              <Card.Description>Saldan como una sola unidad</Card.Description>
            </Card.Header>
            <Card.Body>
              <Stack gap="1">
                {members.map((m) => (
                  <MemberRow key={m.id} member={m} isMe={m.id === me} onClick={() => setEditing(m)} />
                ))}
                {members.length === 0 && (
                  <Text textStyle="sm" color="fg.muted">
                    Sin integrantes
                  </Text>
                )}
                <Button size="xs" variant="plain" alignSelf="flex-start" onClick={() => setAdding({ groupId: g.id })}>
                  <UserPlusIcon /> Agregar a {g.name}
                </Button>
              </Stack>
            </Card.Body>
          </Card.Root>
        )
      })}

      {solo.length > 0 && (
        <Card.Root>
          <Card.Header pb="2">
            <Card.Title>Individuales</Card.Title>
            <Card.Description>Cada uno salda por su cuenta</Card.Description>
          </Card.Header>
          <Card.Body>
            <Stack gap="1">
              {solo.map((m) => (
                <MemberRow key={m.id} member={m} isMe={m.id === me} onClick={() => setEditing(m)} />
              ))}
            </Stack>
          </Card.Body>
        </Card.Root>
      )}

      <MemberDialog
        open={!!adding}
        onOpenChange={(open) => !open && setAdding(null)}
        event={event}
        apply={apply}
        defaultGroupId={adding?.groupId}
      />
      <MemberDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        event={event}
        apply={apply}
        member={editing ?? undefined}
        me={me}
        onBecome={onBecome}
      />
      <TextDialog
        open={!!renaming}
        onOpenChange={(open) => !open && setRenaming(null)}
        title="Renombrar grupo"
        label="Nombre del grupo"
        initialValue={renaming?.name ?? ''}
        onSubmit={async (name) => {
          if (renaming) await attempt(() => apply({ type: 'renameGroup', id: renaming.id, name }))
        }}
      />
    </Stack>
  )
}

function MemberRow({ member, isMe, onClick }: { member: Member; isMe: boolean; onClick: () => void }) {
  return (
    <HStack
      as="button"
      onClick={onClick}
      justify="space-between"
      py="1.5"
      px="2"
      mx="-2"
      borderRadius="l2"
      cursor="pointer"
      _hover={{ bg: 'gray.2' }}
      focusVisibleRing="inside"
      textAlign="left"
    >
      <HStack gap="2">
        <Text>{member.name}</Text>
        {isMe && <Badge size="sm">Vos</Badge>}
      </HStack>
      {member.weight !== 1 && (
        <Badge size="sm" variant="outline" colorPalette="gray">
          {member.weight === 0 ? 'No consume' : `×${member.weight}`}
        </Badge>
      )}
    </HStack>
  )
}
