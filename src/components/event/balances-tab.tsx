import { ArrowRightIcon, CheckIcon, PartyPopperIcon, Trash2Icon, UsersIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Box, HStack, Stack } from 'styled-system/jsx'
import { Badge, Button, Card, Heading, IconButton, Text } from '@/components/ui'
import { randomId } from '@/lib/id'
import { formatMoney } from '@/lib/money'
import { attempt } from '@/lib/notify'
import type { Op } from '@/lib/ops'
import { computeTransfers, computeUnits, isSettled, type Transfer, type Unit, unitIdOf } from '@/lib/settle'
import { type EventDoc, ROUNDING_STEPS } from '@/lib/types'
import { ChoiceGroup } from '../choice-group'
import { EmptyState } from './empty-state'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
}

export function BalancesTab({ event, apply, me }: Props) {
  const units = useMemo(() => computeUnits(event), [event])
  const step = (event.rounding ?? 0) * 100
  const transfers = useMemo(() => computeTransfers(units, step), [units, step])
  // With rounding up, whoever received a bit extra has nobody left to pay back: they're done.
  const involved = useMemo(() => new Set(transfers.flatMap((t) => [t.from, t.to])), [transfers])
  const settled = (u: Unit) => isSettled(u.balance, step) || (step > 0 && !involved.has(u.id))
  const unitsById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units])
  const memberName = useMemo(() => new Map(event.members.map((m) => [m.id, m.name])), [event.members])
  const meMember = event.members.find((m) => m.id === me)
  const myUnitId = meMember ? unitIdOf(meMember) : null
  const total = event.expenses.reduce((a, e) => a + e.amount, 0)
  const fmt = (c: number) => formatMoney(c, event.currency)

  if (event.members.length === 0 || event.expenses.length === 0) {
    return (
      <EmptyState
        icon={<UsersIcon />}
        title="Todavía no hay nada para dividir"
        description="Cuando carguen gastos, acá vas a ver quién le tiene que pagar a quién."
      />
    )
  }

  /** Real people who'll appear on the recorded payment: prefer "me" when it's my unit. */
  const representative = (unit: Unit) =>
    myUnitId === unit.id && me ? me : unit.memberIds[0]

  const markPaid = (t: Transfer) =>
    attempt(
      () =>
        apply({
          type: 'addPayment',
          payment: {
            id: randomId(10),
            from: representative(unitsById.get(t.from)!),
            to: representative(unitsById.get(t.to)!),
            amount: t.amount,
          },
        }),
      'Pago registrado',
    )

  // My transfers first.
  const sortedTransfers = [...transfers].sort(
    (a, b) => Number(b.from === myUnitId || b.to === myUnitId) - Number(a.from === myUnitId || a.to === myUnitId),
  )
  const myUnit = myUnitId ? unitsById.get(myUnitId) : undefined
  const mySettled = myUnit ? settled(myUnit) : true

  return (
    <Stack gap="6">
      <HStack gap="3">
        <Stat label="Gasto total" value={fmt(total)} />
        {myUnit && (
          <Stat
            label={myUnit.isGroup ? `Saldo de ${myUnit.name}` : 'Tu saldo'}
            value={mySettled ? 'Al día' : fmt(Math.abs(myUnit.balance))}
            hint={mySettled ? undefined : myUnit.balance > 0 ? 'te deben' : 'debés'}
            tone={mySettled ? undefined : myUnit.balance > 0 ? 'green' : 'red'}
          />
        )}
      </HStack>

      <Stack gap="3">
        <Heading as="h3" textStyle="md">
          ¿Quién le paga a quién?
        </Heading>
        <Stack gap="1.5">
          <Text textStyle="xs" color="fg.muted">
            Redondear pagos para arriba (quien puso la plata nunca pierde)
          </Text>
          <ChoiceGroup
            value={String(event.rounding ?? 0)}
            onChange={(v) => attempt(() => apply({ type: 'setRounding', step: Number(v) }))}
            options={ROUNDING_STEPS.map((s) => ({
              value: String(s),
              label: s === 0 ? 'Exacto' : formatMoney(s * 100, event.currency),
            }))}
          />
        </Stack>
        {sortedTransfers.length === 0 ? (
          <Card.Root>
            <Card.Body pt="6">
              <HStack gap="3" color="green.11">
                <PartyPopperIcon />
                <Text fontWeight="semibold">¡Todo saldado! Nadie le debe nada a nadie.</Text>
              </HStack>
            </Card.Body>
          </Card.Root>
        ) : (
          sortedTransfers.map((t) => (
            <TransferRow
              key={`${t.from}-${t.to}`}
              transfer={t}
              from={unitsById.get(t.from)!}
              to={unitsById.get(t.to)!}
              myUnitId={myUnitId}
              fmt={fmt}
              onPaid={() => markPaid(t)}
            />
          ))
        )}
      </Stack>

      <Stack gap="3">
        <Heading as="h3" textStyle="md">
          Cómo quedó cada uno
        </Heading>
        <Card.Root>
          <Stack gap="0" divideY="1px">
            {units
              .slice()
              .sort((a, b) => b.balance - a.balance)
              .map((u) => (
                <HStack key={u.id} justify="space-between" px="4" py="3" gap="3">
                  <Box minW="0">
                    <HStack gap="2">
                      <Text fontWeight="medium" truncate>
                        {u.name}
                      </Text>
                      {u.id === myUnitId && <Badge size="sm">Vos</Badge>}
                    </HStack>
                    {u.isGroup && (
                      <Text textStyle="xs" color="fg.muted" truncate>
                        {u.memberIds.map((id) => memberName.get(id)).join(', ')}
                      </Text>
                    )}
                    <Text textStyle="xs" color="fg.muted">
                      Pagó {fmt(u.paid)} · Le tocaba {fmt(u.consumed)}
                    </Text>
                  </Box>
                  <BalanceBadge cents={u.balance} settled={settled(u)} fmt={fmt} />
                </HStack>
              ))}
          </Stack>
        </Card.Root>
      </Stack>

      {event.payments.length > 0 && (
        <PaymentsList event={event} apply={apply} memberName={memberName} fmt={fmt} />
      )}
    </Stack>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'green' | 'red' }) {
  return (
    <Card.Root flex="1" minW="0">
      <Card.Body pt="4" pb="4">
        <Text textStyle="xs" color="fg.muted" truncate>
          {label}
        </Text>
        <Text textStyle="xl" fontWeight="bold" color={tone ? `${tone}.11` : undefined} truncate>
          {value}
        </Text>
        {hint && (
          <Text textStyle="xs" color={tone ? `${tone}.11` : 'fg.muted'}>
            {hint}
          </Text>
        )}
      </Card.Body>
    </Card.Root>
  )
}

function BalanceBadge({ cents, settled, fmt }: { cents: number; settled: boolean; fmt: (c: number) => string }) {
  if (settled)
    return (
      <Badge variant="outline" colorPalette="gray" flexShrink="0">
        Al día
      </Badge>
    )
  const positive = cents > 0
  return (
    <Stack gap="0" alignItems="flex-end" flexShrink="0">
      <Text fontWeight="bold" color={positive ? 'green.11' : 'red.11'}>
        {positive ? '+' : '−'}
        {fmt(Math.abs(cents))}
      </Text>
      <Text textStyle="xs" color="fg.muted">
        {positive ? 'recibe' : 'debe'}
      </Text>
    </Stack>
  )
}

function TransferRow({
  transfer,
  from,
  to,
  myUnitId,
  fmt,
  onPaid,
}: {
  transfer: Transfer
  from: Unit
  to: Unit
  myUnitId: string | null
  fmt: (c: number) => string
  onPaid: () => Promise<boolean>
}) {
  const [busy, setBusy] = useState(false)
  const iPay = from.id === myUnitId
  const iReceive = to.id === myUnitId
  return (
    <Card.Root borderColor={iPay ? 'red.7' : iReceive ? 'green.7' : undefined}>
      <Card.Body pt="4" pb="4">
        <Stack gap="3">
          <HStack gap="2" flexWrap="wrap">
            <Text fontWeight="semibold">{iPay ? 'Vos' : from.name}</Text>
            <ArrowRightIcon size={16} />
            <Text fontWeight="semibold">{iReceive ? 'vos' : to.name}</Text>
            <Text ml="auto" textStyle="lg" fontWeight="bold">
              {fmt(transfer.amount)}
            </Text>
          </HStack>
          <HStack justify="space-between">
            <Text textStyle="xs" color="fg.muted">
              {iPay ? 'Te toca pagar' : iReceive ? 'Te tienen que pagar' : ' '}
            </Text>
            <Button
              size="xs"
              variant="surface"
              loading={busy}
              onClick={async () => {
                setBusy(true)
                await onPaid()
                setBusy(false)
              }}
            >
              <CheckIcon /> Marcar pagado
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}

function PaymentsList({
  event,
  apply,
  memberName,
  fmt,
}: {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  memberName: Map<string, string>
  fmt: (c: number) => string
}) {
  return (
    <Stack gap="3">
      <Heading as="h3" textStyle="md">
        Pagos ya hechos
      </Heading>
      <Card.Root>
        <Stack gap="0" divideY="1px">
          {[...event.payments].reverse().map((p) => (
            <HStack key={p.id} px="4" py="2" gap="3" justify="space-between">
              <Text textStyle="sm">
                <b>{memberName.get(p.from)}</b> le pagó {fmt(p.amount)} a <b>{memberName.get(p.to)}</b>
              </Text>
              <IconButton
                aria-label="Deshacer pago"
                size="xs"
                variant="plain"
                onClick={() => attempt(() => apply({ type: 'removePayment', id: p.id }), 'Pago deshecho')}
              >
                <Trash2Icon />
              </IconButton>
            </HStack>
          ))}
        </Stack>
      </Card.Root>
    </Stack>
  )
}
