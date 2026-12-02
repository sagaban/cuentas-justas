import { PlusIcon, Trash2Icon, UnlinkIcon, UsersIcon } from 'lucide-react'
import { type ClipboardEvent, type FormEvent, useMemo, useRef, useState } from 'react'
import { Box, HStack, Stack } from 'styled-system/jsx'
import { Badge, Button, Checkbox, Input, Table, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import { nameKey, parseNameList } from '@/lib/names'
import { attempt, notifyError, notifySuccess } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc, Group, Member } from '@/lib/types'
import { SimpleSelect } from '../simple-select'
import { TextDialog } from '../text-dialog'
import { GroupDialog } from './group-dialog'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
}

const WEIGHT_OPTIONS = [
  { value: '1', label: '1' },
  { value: '0.5', label: '½' },
  { value: '0', label: '0' },
]

export function PeopleTab({ event, apply, me }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [grouping, setGrouping] = useState(false)
  const [renaming, setRenaming] = useState<Group | null>(null)

  const groupsById = useMemo(() => new Map(event.groups.map((g) => [g.id, g])), [event.groups])

  // Family members are listed together, in order of first appearance.
  const rows = useMemo(() => {
    const order: Member[] = []
    const seen = new Set<string>()
    for (const m of event.members) {
      if (seen.has(m.id)) continue
      const family = m.groupId ? event.members.filter((x) => x.groupId === m.groupId) : [m]
      for (const x of family) {
        seen.add(x.id)
        order.push(x)
      }
    }
    return order
  }, [event.members])

  // Drop selections for people that no longer exist.
  const selectedIds = rows.filter((m) => selected.has(m.id)).map((m) => m.id)
  const selectedMembers = rows.filter((m) => selected.has(m.id))
  const anyGrouped = selectedMembers.some((m) => m.groupId)
  const allChecked = rows.length > 0 && selectedIds.length === rows.length

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const ungroup = async () => {
    if (await attempt(() => apply({ type: 'setGroup', memberIds: selectedIds, groupId: null }), 'Listo, pagan por separado'))
      setSelected(new Set())
  }

  const removeSelected = async () => {
    const failed: string[] = []
    for (const m of selectedMembers) {
      try {
        await apply({ type: 'removeMember', id: m.id })
      } catch {
        failed.push(m.name)
      }
    }
    setSelected(new Set(selectedMembers.filter((m) => failed.includes(m.name)).map((m) => m.id)))
    if (failed.length) notifyError(new Error(`No se puede quitar a ${failed.join(', ')}: tiene gastos o pagos cargados`))
  }

  return (
    <Stack gap="3">
      <Text textStyle="sm" color="fg.muted">
        Agregá a todos los que participan (podés pegar una lista, uno por renglón). Si una familia paga junta, tildalos y agrupalos.
      </Text>

      {selectedIds.length > 0 && (
        <HStack
          gap="2"
          flexWrap="wrap"
          bg="teal.2"
          borderWidth="1px"
          borderColor="teal.6"
          borderRadius="l2"
          px="3"
          py="2"
          position="sticky"
          top="2"
          zIndex="docked"
        >
          <Text textStyle="sm" fontWeight="medium" mr="auto">
            {selectedIds.length} {selectedIds.length === 1 ? 'seleccionada' : 'seleccionadas'}
          </Text>
          <Button size="xs" onClick={() => setGrouping(true)}>
            <UsersIcon /> Agrupar en familia
          </Button>
          {anyGrouped && (
            <Button size="xs" variant="surface" onClick={ungroup}>
              <UnlinkIcon /> Separar
            </Button>
          )}
          <Button size="xs" variant="surface" colorPalette="red" onClick={removeSelected}>
            <Trash2Icon /> Quitar
          </Button>
        </HStack>
      )}

      <Box borderWidth="1px" borderRadius="l3" overflow="hidden">
        <Table.Root>
          <Table.Head>
            <Table.Row>
              <Table.Header w="10" px="3">
                <RowCheckbox
                  label="Seleccionar todos"
                  checked={allChecked ? true : selectedIds.length ? 'indeterminate' : false}
                  disabled={rows.length === 0}
                  onChange={(on) => setSelected(on ? new Set(rows.map((m) => m.id)) : new Set())}
                />
              </Table.Header>
              <Table.Header px="1" whiteSpace="nowrap">
                Personas ({rows.length})
              </Table.Header>
              <Table.Header px="2">Familia</Table.Header>
              <Table.Header px="2" w="20" title="Qué parte de cada gasto le toca: 1 adulto, ½ niño, 0 no consume">
                Consume
              </Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {rows.map((m) => {
              const group = m.groupId ? groupsById.get(m.groupId) : undefined
              return (
                <Table.Row key={m.id} bg={selected.has(m.id) ? 'teal.2' : undefined}>
                  <Table.Cell px="3" py="1">
                    <RowCheckbox label={`Seleccionar a ${m.name}`} checked={selected.has(m.id)} onChange={(on) => toggle(m.id, on)} />
                  </Table.Cell>
                  <Table.Cell px="1" py="1">
                    <HStack gap="1">
                      <NameInput member={m} apply={apply} />
                      {m.id === me && (
                        <Badge size="sm" flexShrink="0">
                          Vos
                        </Badge>
                      )}
                    </HStack>
                  </Table.Cell>
                  <Table.Cell px="2" py="1">
                    {group ? (
                      <Badge
                        asChild
                        size="sm"
                        variant="surface"
                        maxW="28"
                        cursor="pointer"
                        title="Renombrar familia"
                      >
                        <button type="button" onClick={() => setRenaming(group)}>
                          <Text as="span" truncate>
                            {group.name}
                          </Text>
                        </button>
                      </Badge>
                    ) : (
                      <Text as="span" color="fg.subtle">
                        —
                      </Text>
                    )}
                  </Table.Cell>
                  <Table.Cell px="2" py="1">
                    <WeightSelect member={m} apply={apply} />
                  </Table.Cell>
                </Table.Row>
              )
            })}
            <AddRow apply={apply} members={event.members} />
          </Table.Body>
        </Table.Root>
      </Box>

      <GroupDialog
        open={grouping}
        onOpenChange={setGrouping}
        event={event}
        members={selectedMembers}
        onSubmit={async (groupId, newGroup) => {
          if (await attempt(() => apply({ type: 'setGroup', memberIds: selectedIds, groupId, newGroup }), 'Familia armada')) {
            setSelected(new Set())
            return true
          }
          return false
        }}
      />
      <TextDialog
        open={!!renaming}
        onOpenChange={(open) => !open && setRenaming(null)}
        title="Renombrar familia"
        label="Nombre de la familia"
        initialValue={renaming?.name ?? ''}
        onSubmit={async (name) => {
          if (renaming) await attempt(() => apply({ type: 'renameGroup', id: renaming.id, name }))
        }}
      />
    </Stack>
  )
}

function RowCheckbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean | 'indeterminate'
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <Checkbox.Root
      checked={checked}
      onCheckedChange={(e) => onChange(e.checked === true)}
      disabled={disabled}
      size="sm"
    >
      <Checkbox.HiddenInput aria-label={label} />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
    </Checkbox.Root>
  )
}

/** Looks like plain text; saves on blur or Enter. */
function NameInput({ member, apply }: { member: Member; apply: (op: Op) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? member.name

  const save = async () => {
    const name = value.trim()
    setDraft(null)
    if (!name || name === member.name) return
    await attempt(() =>
      apply({ type: 'updateMember', id: member.id, name, groupId: member.groupId, weight: member.weight }),
    )
  }

  return (
    <Input
      size="sm"
      variant="flushed"
      borderColor="transparent"
      _hover={{ borderColor: 'border' }}
      value={value}
      maxLength={60}
      aria-label={`Nombre de ${member.name}`}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setDraft(null)
          e.currentTarget.blur()
        }
      }}
    />
  )
}

function WeightSelect({ member, apply }: { member: Member; apply: (op: Op) => Promise<void> }) {
  return (
    <SimpleSelect
      size="xs"
      ariaLabel={`Cuánto consume ${member.name}`}
      options={WEIGHT_OPTIONS}
      value={String(member.weight)}
      onChange={(v) =>
        attempt(() =>
          apply({ type: 'updateMember', id: member.id, name: member.name, groupId: member.groupId, weight: Number(v) }),
        )
      }
    />
  )
}

/** Inline "add person" row: type a name and press Enter, or paste a list (one name per line). */
function AddRow({ apply, members }: { apply: (op: Op) => Promise<void>; members: Member[] }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const ok = await attempt(() =>
      apply({ type: 'addMember', member: { id: randomId(10), name: trimmed, groupId: null, weight: 1 } }),
    )
    setBusy(false)
    if (ok) setName('')
    inputRef.current?.focus()
  }

  // A text input would flatten a multi-line paste into one name: add each line as a person instead.
  const paste = async (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text')
    if (!/[\r\n;]/.test(text.trim())) return
    const names = parseNameList(text)
    if (names.length < 2) return
    e.preventDefault()
    if (busy) return
    const existing = new Set(members.map((m) => nameKey(m.name)))
    const fresh = names.filter((n) => !existing.has(nameKey(n)))
    const skipped = names.length - fresh.length
    const note = skipped ? ` (${skipped} ya ${skipped === 1 ? 'estaba' : 'estaban'})` : ''
    if (fresh.length === 0) {
      notifyError(new Error(`Esas ${names.length} personas ya estaban en la lista`))
      return
    }
    setBusy(true)
    const ok = await attempt(() =>
      apply({ type: 'addMembers', members: fresh.map((n) => ({ id: randomId(10), name: n })) }),
    )
    setBusy(false)
    if (ok) notifySuccess(`${fresh.length === 1 ? 'Se agregó 1 persona' : `Se agregaron ${fresh.length} personas`}${note}`)
    inputRef.current?.focus()
  }

  return (
    <Table.Row>
      <Table.Cell colSpan={4} px="3" py="2">
        <form onSubmit={submit}>
          <HStack gap="2">
            <Input
              ref={inputRef}
              size="sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onPaste={paste}
              placeholder="Agregar persona… (o pegá una lista)"
              maxLength={60}
              aria-label="Nombre de la persona a agregar"
            />
            <Button type="submit" size="sm" loading={busy} disabled={!name.trim()} aria-label="Agregar persona">
              <PlusIcon />
            </Button>
          </HStack>
        </form>
      </Table.Cell>
    </Table.Row>
  )
}
