import { createFileRoute, Link } from '@tanstack/react-router'
import {
  CalendarIcon,
  ChevronLeftIcon,
  CloudOffIcon,
  FileDownIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  QrCodeIcon,
  Share2Icon,
  UserIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Box, Container, HStack, Stack } from 'styled-system/jsx'
import { BalancesTab } from '@/components/event/balances-tab'
import { EmptyState } from '@/components/event/empty-state'
import { EventInfoDialog } from '@/components/event/event-info-dialog'
import { ExpensesTab } from '@/components/event/expenses-tab'
import { JoinCard } from '@/components/event/join-card'
import { PeopleTab } from '@/components/event/people-tab'
import { QrDialog } from '@/components/event/qr-dialog'
import { ShoppingTab } from '@/components/event/shopping-tab'
import { ExpenseDialog } from '@/components/expense-dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge, Button, Heading, IconButton, Spinner, Tabs, Text } from '@/components/ui'
import { useEvent, useMe } from '@/hooks/use-event'
import { formatMoney } from '@/lib/money'
import { formatEventDate } from '@/lib/date'
import { notifyError, notifySuccess } from '@/lib/notify'

export const Route = createFileRoute('/e/$eventId')({
  component: EventPage,
})

type Tab = 'balances' | 'expenses' | 'shopping' | 'people'

function EventPage() {
  const { eventId } = Route.useParams()
  const { event, status, offline, apply } = useEvent(eventId)
  const [me, setMe] = useMe(eventId, event)
  const [justLooking, setJustLooking] = useState(false)
  const [tab, setTab] = useState<Tab>('balances')
  const [addingExpense, setAddingExpense] = useState(false)
  const [editing, setEditing] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [exporting, setExporting] = useState(false)

  if (status === 'not-found') return <NotFound />
  if (status === 'loading' || !event) {
    return (
      <Stack align="center" justify="center" minH="60dvh">
        <Spinner size="lg" />
      </Stack>
    )
  }

  const meMember = event.members.find((m) => m.id === me)
  const total = event.expenses.reduce((a, e) => a + e.amount, 0)

  const share = async () => {
    const url = `${window.location.origin}/e/${event.id}`
    const data = { title: event.name, text: `Sumate a "${event.name}" y cargá lo que gastaste:`, url }
    if (navigator.share) {
      try {
        await navigator.share(data)
        return
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
      }
    }
    await navigator.clipboard.writeText(url)
    notifySuccess('Link copiado')
  }

  const exportPdf = async () => {
    setExporting(true)
    try {
      const { exportEventPdf } = await import('@/lib/pdf')
      await exportEventPdf(event)
    } catch (err) {
      console.error(err)
      notifyError(new Error('No se pudo generar el PDF'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <Container maxW="2xl" px="4" pt="4" pb="32">
      <Stack gap="5">
        <HStack justify="space-between" gap="2">
          <IconButton asChild variant="plain" size="sm" aria-label="Inicio">
            <Link to="/">
              <ChevronLeftIcon />
            </Link>
          </IconButton>
          <HStack gap="1">
            {offline && (
              <Badge colorPalette="gray" variant="outline">
                <CloudOffIcon /> Sin conexión
              </Badge>
            )}
            <ThemeToggle />
            <IconButton
              size="sm"
              variant="plain"
              colorPalette="gray"
              aria-label="Exportar a PDF"
              title="Exportar a PDF"
              loading={exporting}
              onClick={exportPdf}
            >
              <FileDownIcon />
            </IconButton>
            <IconButton
              size="sm"
              variant="plain"
              colorPalette="gray"
              aria-label="Ver QR del evento"
              title="QR del evento"
              onClick={() => setShowQr(true)}
            >
              <QrCodeIcon />
            </IconButton>
            <Button size="sm" variant="surface" onClick={share}>
              <Share2Icon /> Compartir
            </Button>
          </HStack>
        </HStack>

        <Box>
          <HStack gap="1" alignItems="center">
            <Heading as="h1" textStyle="2xl" lineHeight="tight" wordBreak="break-word">
              {event.name}
            </Heading>
            <IconButton aria-label="Editar evento" size="xs" variant="plain" onClick={() => setEditing(true)}>
              <PencilIcon />
            </IconButton>
          </HStack>
          {(event.date || event.place) && (
            <HStack gap="3" color="fg.muted" textStyle="sm" flexWrap="wrap" mb="0.5">
              {event.date && (
                <HStack gap="1">
                  <CalendarIcon size={14} />
                  <Text>{formatEventDate(event.date)}</Text>
                </HStack>
              )}
              {event.place && (
                <HStack gap="1" minW="0">
                  <MapPinIcon size={14} />
                  <Text truncate>{event.place}</Text>
                </HStack>
              )}
            </HStack>
          )}
          <HStack gap="2" color="fg.muted" textStyle="sm" flexWrap="wrap">
            <Text>
              {event.members.length} {event.members.length === 1 ? 'persona' : 'personas'}
            </Text>
            <Text>·</Text>
            <Text>{formatMoney(total, event.currency)} en total</Text>
            {meMember && (
              <>
                <Text>·</Text>
                <Button size="xs" variant="plain" px="1" h="auto" onClick={() => setMe(null)} title="Cambiar">
                  <UserIcon /> {meMember.name}
                </Button>
              </>
            )}
          </HStack>
        </Box>

        {!meMember && !justLooking && (
          <JoinCard
            event={event}
            apply={apply}
            onChoose={(id) => {
              setMe(id)
              setTab('balances')
            }}
            onDismiss={() => setJustLooking(true)}
          />
        )}

        <Tabs.Root value={tab} onValueChange={(e) => setTab(e.value as Tab)} variant="enclosed" fitted>
          <Tabs.List>
            <Tabs.Trigger value="balances">Saldos</Tabs.Trigger>
            <Tabs.Trigger value="expenses">Gastos</Tabs.Trigger>
            <Tabs.Trigger value="shopping">Compras</Tabs.Trigger>
            <Tabs.Trigger value="people">Personas</Tabs.Trigger>
            <Tabs.Indicator />
          </Tabs.List>
          <Tabs.Content value="balances" pt="5">
            <BalancesTab event={event} apply={apply} me={me} />
          </Tabs.Content>
          <Tabs.Content value="expenses" pt="5">
            <ExpensesTab event={event} apply={apply} me={me} />
          </Tabs.Content>
          <Tabs.Content value="shopping" pt="5">
            <ShoppingTab event={event} apply={apply} me={me} />
          </Tabs.Content>
          <Tabs.Content value="people" pt="5">
            <PeopleTab event={event} apply={apply} me={me} />
          </Tabs.Content>
        </Tabs.Root>
      </Stack>

      {event.members.length > 0 && (
        <Box
          position="fixed"
          insetX="0"
          bottom="0"
          px="4"
          pt="3"
          pb="calc(env(safe-area-inset-bottom) + 16px)"
          bgGradient="to-t"
          gradientFrom="canvas"
          gradientVia="canvas"
          gradientTo="transparent"
          zIndex="sticky"
        >
          <Container maxW="2xl" px="0">
            <Button size="lg" width="full" onClick={() => setAddingExpense(true)} boxShadow="md">
              <PlusIcon /> Agregar gasto
            </Button>
          </Container>
        </Box>
      )}

      <ExpenseDialog open={addingExpense} onOpenChange={setAddingExpense} event={event} apply={apply} me={me} />
      <EventInfoDialog open={editing} onOpenChange={setEditing} event={event} apply={apply} />
      <QrDialog open={showQr} onOpenChange={setShowQr} event={event} />
    </Container>
  )
}

function NotFound() {
  return (
    <Container maxW="md" px="4">
      <EmptyState
        icon={<CloudOffIcon />}
        title="No encontramos este evento"
        description="Puede que lo hayan eliminado, o que el link no esté completo."
        action={
          <Button asChild variant="surface">
            <Link to="/">Ir al inicio</Link>
          </Button>
        }
      />
    </Container>
  )
}
