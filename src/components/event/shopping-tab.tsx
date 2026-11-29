import { PlusIcon, ReceiptIcon, ShoppingCartIcon, Trash2Icon } from 'lucide-react'
import { type FormEvent, useMemo, useRef, useState } from 'react'
import { Box, HStack, Stack } from 'styled-system/jsx'
import { Badge, Button, Card, Checkbox, IconButton, Input, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import type { EventDoc, ShoppingItem } from '@/lib/types'
import { ExpenseDialog } from '../expense-dialog'
import { SimpleSelect } from '../simple-select'
import { EmptyState } from './empty-state'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
}

const UNASSIGNED = '__none'

export function ShoppingTab({ event, apply, me }: Props) {
  const [charging, setCharging] = useState<ShoppingItem | null>(null)
  const items = event.items ?? []
  // Pending first (oldest first), bought at the bottom.
  const sorted = useMemo(
    () => [...items].sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt),
    [items],
  )
  const assigneeOptions = useMemo(
    () => [{ value: UNASSIGNED, label: 'Sin asignar' }, ...event.members.map((m) => ({ value: m.id, label: m.name }))],
    [event.members],
  )
  const doneCount = items.filter((i) => i.done).length
  const mine = items.filter((i) => i.assignee === me && !i.done).length

  const update = (item: ShoppingItem, patch: Partial<Pick<ShoppingItem, 'name' | 'assignee' | 'done'>>) =>
    attempt(() => apply({ type: 'updateItem', id: item.id, name: item.name, assignee: item.assignee, done: item.done, ...patch }))

  return (
    <Stack gap="3">
      <HStack justify="space-between" gap="3" flexWrap="wrap">
        <Text textStyle="sm" color="fg.muted">
          Anotá qué hay que comprar y quién se encarga.
        </Text>
        {items.length > 0 && (
          <HStack gap="2">
            {me && mine > 0 && <Badge size="sm">{mine} a tu cargo</Badge>}
            <Badge size="sm" variant="outline" colorPalette="gray">
              {doneCount} de {items.length} comprados
            </Badge>
          </HStack>
        )}
      </HStack>

      <Card.Root>
        <Stack gap="0" divideY="1px">
          {sorted.length === 0 && (
            <EmptyState
              icon={<ShoppingCartIcon />}
              title="La lista está vacía"
              description="Por ejemplo: carne, carbón, hielo, pan. Después cada uno se anota en lo que compra."
            />
          )}
          {sorted.map((item) => (
            <Stack key={item.id} gap="1.5" px="3" py="2.5" opacity={item.done ? 0.6 : 1}>
              <HStack gap="2">
                <Checkbox.Root
                  checked={item.done}
                  onCheckedChange={(e) => update(item, { done: e.checked === true })}
                  size="sm"
                >
                  <Checkbox.HiddenInput aria-label={`${item.name} comprado`} />
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Root>
                <ItemNameInput item={item} onSave={(name) => update(item, { name })} />
                <IconButton
                  aria-label={`Quitar ${item.name}`}
                  size="xs"
                  variant="plain"
                  colorPalette="gray"
                  onClick={() => attempt(() => apply({ type: 'removeItem', id: item.id }))}
                >
                  <Trash2Icon />
                </IconButton>
              </HStack>
              <HStack gap="2" pl="7" flexWrap="wrap">
                <Box minW="36">
                  <SimpleSelect
                    size="xs"
                    ariaLabel={`Quién compra ${item.name}`}
                    options={assigneeOptions}
                    value={item.assignee ?? UNASSIGNED}
                    onChange={(v) => update(item, { assignee: v === UNASSIGNED ? null : v })}
                  />
                </Box>
                {item.assignee === me && me && <Badge size="sm">Vos</Badge>}
                {!item.assignee && !item.done && me && (
                  <Button size="xs" variant="plain" onClick={() => update(item, { assignee: me })}>
                    Yo me encargo
                  </Button>
                )}
                <Button size="xs" variant="plain" ml="auto" onClick={() => setCharging(item)}>
                  <ReceiptIcon /> Cargar gasto
                </Button>
              </HStack>
            </Stack>
          ))}
          <AddItemRow apply={apply} />
        </Stack>
      </Card.Root>

      <ExpenseDialog
        open={!!charging}
        onOpenChange={(open) => !open && setCharging(null)}
        event={event}
        apply={apply}
        me={me}
        initial={charging ? { description: charging.name, paidBy: charging.assignee ?? me } : undefined}
        onSaved={() => {
          // Buying it and paying for it go together.
          if (charging && !charging.done) update(charging, { done: true })
        }}
      />
    </Stack>
  )
}

function ItemNameInput({ item, onSave }: { item: ShoppingItem; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? item.name
  const save = () => {
    const name = value.trim()
    setDraft(null)
    if (name && name !== item.name) onSave(name)
  }
  return (
    <Input
      size="sm"
      variant="flushed"
      borderColor="transparent"
      _hover={{ borderColor: 'border' }}
      textDecoration={item.done ? 'line-through' : undefined}
      value={value}
      maxLength={80}
      aria-label={`Nombre de ${item.name}`}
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

function AddItemRow({ apply }: { apply: (op: Op) => Promise<void> }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const ok = await attempt(() => apply({ type: 'addItem', item: { id: randomId(10), name: trimmed, assignee: null } }))
    setBusy(false)
    if (ok) setName('')
    inputRef.current?.focus()
  }

  return (
    <Box px="3" py="2.5">
      <form onSubmit={submit}>
        <HStack gap="2">
          <Input
            ref={inputRef}
            size="sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Agregar algo para comprar…"
            maxLength={80}
            aria-label="Agregar algo para comprar"
          />
          <Button type="submit" size="sm" loading={busy} disabled={!name.trim()} aria-label="Agregar a la lista">
            <PlusIcon />
          </Button>
        </HStack>
      </form>
    </Box>
  )
}
