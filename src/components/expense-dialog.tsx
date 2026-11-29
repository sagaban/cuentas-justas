import { useEffect, useMemo, useState } from 'react'
import { Box, HStack, Stack } from 'styled-system/jsx'
import { Button, Checkbox, Field, Input, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import { centsToInput, formatMoney, parseAmount } from '@/lib/money'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import { participantsOf, splitCents } from '@/lib/settle'
import type { EventDoc, Expense, Member } from '@/lib/types'
import { AppDialog } from './app-dialog'
import { ChoiceGroup } from './choice-group'
import { SimpleSelect } from './simple-select'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
  expense?: Expense
  /** Prefill for a new expense (e.g. from a shopping item). */
  initial?: { description: string; paidBy: string | null }
  onSaved?: () => void
}

type Mode = 'all' | 'some'

export function ExpenseDialog({ open, onOpenChange, event, apply, me, expense, initial, onSaved }: Props) {
  const [description, setDescription] = useState('')
  const [amountText, setAmountText] = useState('')
  const [paidBy, setPaidBy] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setDescription(expense?.description ?? initial?.description ?? '')
    setAmountText(expense ? centsToInput(expense.amount) : '')
    setPaidBy(expense?.paidBy ?? initial?.paidBy ?? me ?? event.members[0]?.id ?? null)
    setMode(expense && expense.splitAmong.length > 0 ? 'some' : 'all')
    setSelected(new Set(expense?.splitAmong.length ? expense.splitAmong : event.members.map((m) => m.id)))
    // Only reset the form when the dialog opens, not on every remote update.
  }, [open])

  const amount = parseAmount(amountText)
  const splitAmong = useMemo(() => (mode === 'all' ? [] : [...selected]), [mode, selected])
  const valid = description.trim() && amount && paidBy && (mode === 'all' || selected.size > 0)

  const memberOptions = useMemo(() => event.members.map((m) => ({ value: m.id, label: m.name })), [event.members])

  const sections = useMemo(() => {
    const result: { key: string; title: string | null; members: Member[] }[] = event.groups.map((g) => ({
      key: g.id,
      title: g.name,
      members: event.members.filter((m) => m.groupId === g.id),
    }))
    result.push({ key: '__solo', title: null, members: event.members.filter((m) => !m.groupId) })
    return result.filter((s) => s.members.length > 0)
  }, [event.groups, event.members])

  const preview = useMemo(() => {
    if (!amount) return null
    const people = participantsOf(event, splitAmong)
    if (people.length === 0) return null
    const shares = splitCents(amount, people)
    const values = [...shares.values()]
    const min = Math.min(...values)
    const max = Math.max(...values)
    return { count: people.length, min, max }
  }, [amount, event, splitAmong])

  const toggle = (ids: string[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const submit = async () => {
    if (!valid || !amount || !paidBy) return
    setBusy(true)
    const ok = await attempt(
      () =>
        apply({
          type: 'upsertExpense',
          expense: {
            id: expense?.id ?? randomId(10),
            description: description.trim(),
            amount,
            paidBy,
            splitAmong,
          },
        }),
      expense ? 'Gasto actualizado' : 'Gasto agregado',
    )
    setBusy(false)
    if (ok) {
      onSaved?.()
      onOpenChange(false)
    }
  }

  const remove = async () => {
    if (!expense) return
    setBusy(true)
    const ok = await attempt(() => apply({ type: 'removeExpense', id: expense.id }), 'Gasto eliminado')
    setBusy(false)
    if (ok) onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? 'Editar gasto' : 'Nuevo gasto'}
      onSubmit={submit}
      footer={
        <>
          {expense && (
            <Button variant="plain" colorPalette="red" onClick={remove} disabled={busy} mr="auto">
              Eliminar
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!valid}>
            Guardar
          </Button>
        </>
      }
    >
      <Field.Root>
        <Field.Label>¿En qué?</Field.Label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={80}
          placeholder="Ej: Carne, bebidas, nafta…"
          autoFocus={!expense && !initial}
        />
      </Field.Root>

      <Field.Root invalid={!!amountText && !amount}>
        <Field.Label>Monto ({event.currency})</Field.Label>
        <Input
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          inputMode="decimal"
          placeholder="0"
          fontSize="lg"
          fontWeight="semibold"
        />
        <Field.ErrorText>Ingresá un monto válido</Field.ErrorText>
      </Field.Root>

      <SimpleSelect label="¿Quién pagó?" options={memberOptions} value={paidBy} onChange={setPaidBy} />

      <Field.Root>
        <Field.Label>¿Entre quiénes se divide?</Field.Label>
        <ChoiceGroup
          value={mode}
          onChange={setMode}
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'some', label: 'Algunos' },
          ]}
        />
        {mode === 'all' && (
          <Field.HelperText>Incluye también a quienes se sumen después.</Field.HelperText>
        )}
      </Field.Root>

      {mode === 'some' && (
        <Stack gap="3" borderWidth="1px" borderRadius="l2" p="3">
          <HStack justify="space-between">
            <Text textStyle="sm" color="fg.muted">
              {selected.size} de {event.members.length} seleccionados
            </Text>
            <HStack gap="1">
              <Button size="xs" variant="plain" onClick={() => toggle(event.members.map((m) => m.id), true)}>
                Todos
              </Button>
              <Button size="xs" variant="plain" onClick={() => setSelected(new Set())}>
                Ninguno
              </Button>
            </HStack>
          </HStack>
          {sections.map((section) => {
            const ids = section.members.map((m) => m.id)
            const count = ids.filter((id) => selected.has(id)).length
            return (
              <Stack key={section.key} gap="2">
                {section.title && (
                  <CheckRow
                    label={section.title}
                    bold
                    checked={count === ids.length ? true : count === 0 ? false : 'indeterminate'}
                    onChange={(on) => toggle(ids, on)}
                  />
                )}
                <Stack gap="2" pl={section.title ? '6' : '0'}>
                  {section.members.map((m) => (
                    <CheckRow
                      key={m.id}
                      label={m.name}
                      checked={selected.has(m.id)}
                      onChange={(on) => toggle([m.id], on)}
                    />
                  ))}
                </Stack>
              </Stack>
            )
          })}
        </Stack>
      )}

      {preview && (
        <Box bg="gray.2" borderRadius="l2" px="3" py="2">
          <Text textStyle="sm" color="fg.muted">
            {preview.count} {preview.count === 1 ? 'persona' : 'personas'} ·{' '}
            {preview.min === preview.max
              ? `${formatMoney(preview.max, event.currency)} c/u`
              : `entre ${formatMoney(preview.min, event.currency)} y ${formatMoney(preview.max, event.currency)} c/u`}
          </Text>
        </Box>
      )}
    </AppDialog>
  )
}

function CheckRow({
  label,
  checked,
  onChange,
  bold,
}: {
  label: string
  checked: boolean | 'indeterminate'
  onChange: (on: boolean) => void
  bold?: boolean
}) {
  return (
    <Checkbox.Root checked={checked} onCheckedChange={(e) => onChange(e.checked === true)} size="sm">
      <Checkbox.HiddenInput />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label fontWeight={bold ? 'semibold' : 'normal'}>{label}</Checkbox.Label>
    </Checkbox.Root>
  )
}
