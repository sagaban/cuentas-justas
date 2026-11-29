import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowRightIcon, CalendarIcon, ChevronRightIcon, MapPinIcon, ScaleIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Box, Container, HStack, Stack } from 'styled-system/jsx'
import { DeleteEventDialog } from '@/components/delete-event-dialog'
import { EventInfoFields } from '@/components/event-info-fields'
import { SimpleSelect } from '@/components/simple-select'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button, Card, Field, Heading, IconButton, Input, Text } from '@/components/ui'
import { formatEventDate } from '@/lib/date'
import { local, type RecentEvent } from '@/lib/local'
import { notifyError } from '@/lib/notify'
import { CURRENCIES, DEFAULT_CURRENCY } from '@/lib/types'
import { createEvent } from '@/server/events'

export const Route = createFileRoute('/')({ component: Home })

const currencyOptions = CURRENCIES.map((c) => ({ value: c, label: c }))

function Home() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>(DEFAULT_CURRENCY)
  const [date, setDate] = useState('')
  const [place, setPlace] = useState('')
  const [deleting, setDeleting] = useState<RecentEvent | null>(null)
  const [creating, setCreating] = useState(false)
  const [code, setCode] = useState('')
  const [recent, setRecent] = useState<RecentEvent[]>([])

  useEffect(() => setRecent(local.getRecent()), [])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setCreating(true)
    try {
      const doc = await createEvent({
        data: { name: name.trim(), currency, date: date || null, place: place.trim() || null },
      })
      local.setCachedEvent(doc)
      local.touchRecent(doc)
      await navigate({ to: '/e/$eventId', params: { eventId: doc.id } })
    } catch (err) {
      console.error(err)
      notifyError(new Error('No se pudo crear el evento. ¿Estás con conexión?'))
      setCreating(false)
    }
  }

  const join = (e: React.FormEvent) => {
    e.preventDefault()
    // Accept a full link or the bare code.
    const match = code.trim().match(/([A-Za-z0-9]{8,32})\/?$/)
    if (!match) return notifyError(new Error('Pegá el link o el código del evento'))
    navigate({ to: '/e/$eventId', params: { eventId: match[1] } })
  }

  return (
    <Container maxW="lg" px="4" py="10" position="relative">
      <Box position="absolute" top="3" right="3">
        <ThemeToggle />
      </Box>
      <Stack gap="8">
        <Stack gap="3" align="center" textAlign="center">
          <Box bg="teal.9" color="white" p="3" borderRadius="l3" boxShadow="md">
            <ScaleIcon size={28} />
          </Box>
          <Heading as="h1" textStyle="3xl">
            Cuentas Justas
          </Heading>
          <Text color="fg.muted" maxW="sm">
            Creá un evento, compartí el link y que cada uno cargue lo que gastó. Te decimos quién le paga a quién.
            Sin registrarse.
          </Text>
        </Stack>

        {recent.length > 0 && (
          <Stack gap="3">
            <Heading as="h2" textStyle="md">
              Tus eventos
            </Heading>
            <Card.Root>
              <Stack gap="0" divideY="1px">
                {recent.map((r) => (
                  <HStack key={r.id} gap="1" pr="2">
                    <Link
                      to="/e/$eventId"
                      params={{ eventId: r.id }}
                      style={{ flex: 1, minWidth: 0 }}
                    >
                      <HStack px="4" py="3" justify="space-between" gap="2" _hover={{ color: 'teal.11' }}>
                        <Box minW="0">
                          <Text fontWeight="medium" truncate>
                            {r.name}
                          </Text>
                          {(r.date || r.place) && (
                            <HStack gap="3" color="fg.muted" textStyle="xs" minW="0">
                              {r.date && (
                                <HStack gap="1" flexShrink="0">
                                  <CalendarIcon size={12} />
                                  {formatEventDate(r.date)}
                                </HStack>
                              )}
                              {r.place && (
                                <HStack gap="1" minW="0">
                                  <MapPinIcon size={12} />
                                  <Text as="span" truncate>
                                    {r.place}
                                  </Text>
                                </HStack>
                              )}
                            </HStack>
                          )}
                        </Box>
                        <ChevronRightIcon size={18} />
                      </HStack>
                    </Link>
                    <IconButton
                      aria-label={`Eliminar ${r.name}`}
                      size="xs"
                      variant="plain"
                      colorPalette="gray"
                      onClick={() => setDeleting(r)}
                    >
                      <Trash2Icon />
                    </IconButton>
                  </HStack>
                ))}
              </Stack>
            </Card.Root>
          </Stack>
        )}

        <Card.Root>
          <Card.Header>
            <Card.Title>Nuevo evento</Card.Title>
          </Card.Header>
          <Card.Body>
            <form onSubmit={create}>
              <Stack gap="4">
                <Field.Root>
                  <Field.Label>Nombre</Field.Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Asado del sábado, Viaje a Bariloche"
                    maxLength={60}
                  />
                </Field.Root>
                <EventInfoFields date={date} place={place} onDateChange={setDate} onPlaceChange={setPlace} />
                <SimpleSelect
                  label="Moneda"
                  options={currencyOptions}
                  value={currency}
                  onChange={(v) => setCurrency(v as typeof currency)}
                />
                <Button type="submit" loading={creating} disabled={!name.trim()}>
                  Crear evento <ArrowRightIcon />
                </Button>
              </Stack>
            </form>
          </Card.Body>
        </Card.Root>

        <form onSubmit={join}>
          <Stack gap="2">
            <Text textStyle="sm" color="fg.muted">
              ¿Te pasaron un link? Pegalo acá
            </Text>
            <HStack gap="2">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Link o código" />
              <Button type="submit" variant="outline" disabled={!code.trim()}>
                Abrir
              </Button>
            </HStack>
          </Stack>
        </form>
      </Stack>
      <DeleteEventDialog event={deleting} onClose={() => setDeleting(null)} onRemoved={() => setRecent(local.getRecent())} />
    </Container>
  )
}
