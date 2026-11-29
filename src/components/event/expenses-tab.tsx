import { ReceiptIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Box, HStack, Stack } from 'styled-system/jsx'
import { Card, Text } from '@/components/ui'
import { formatMoney } from '@/lib/money'
import type { Op } from '@/lib/ops'
import type { EventDoc, Expense } from '@/lib/types'
import { ExpenseDialog } from '../expense-dialog'
import { EmptyState } from './empty-state'

interface Props {
  event: EventDoc
  apply: (op: Op) => Promise<void>
  me: string | null
}

export function ExpensesTab({ event, apply, me }: Props) {
  const [editing, setEditing] = useState<Expense | null>(null)
  const memberName = useMemo(() => new Map(event.members.map((m) => [m.id, m.name])), [event.members])
  const expenses = useMemo(() => [...event.expenses].sort((a, b) => b.createdAt - a.createdAt), [event.expenses])

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={<ReceiptIcon />}
        title="Sin gastos todavía"
        description="Cada uno carga lo que gastó con el botón de abajo."
      />
    )
  }

  const splitLabel = (e: Expense) => {
    if (e.splitAmong.length === 0) return 'entre todos'
    if (e.splitAmong.length === 1) return `solo ${memberName.get(e.splitAmong[0])}`
    return `entre ${e.splitAmong.length}`
  }

  return (
    <>
      <Card.Root>
        <Stack gap="0" divideY="1px">
          {expenses.map((e) => (
            <Box
              as="button"
              key={e.id}
              onClick={() => setEditing(e)}
              textAlign="left"
              px="4"
              py="3"
              cursor="pointer"
              _hover={{ bg: 'gray.2' }}
              focusVisibleRing="inside"
            >
              <HStack justify="space-between" gap="3">
                <Box minW="0">
                  <Text fontWeight="medium" truncate>
                    {e.description}
                  </Text>
                  <Text textStyle="xs" color="fg.muted" truncate>
                    {e.paidBy === me ? 'Pagaste vos' : `Pagó ${memberName.get(e.paidBy) ?? '?'}`} · {splitLabel(e)}
                  </Text>
                </Box>
                <Text fontWeight="semibold" flexShrink="0">
                  {formatMoney(e.amount, event.currency)}
                </Text>
              </HStack>
            </Box>
          ))}
        </Stack>
      </Card.Root>
      <ExpenseDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        event={event}
        apply={apply}
        me={me}
        expense={editing ?? undefined}
      />
    </>
  )
}
