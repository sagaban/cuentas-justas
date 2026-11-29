import { HStack } from 'styled-system/jsx'
import { Field, Input } from '@/components/ui'

interface Props {
  date: string
  place: string
  onDateChange: (value: string) => void
  onPlaceChange: (value: string) => void
}

/** Optional date + place inputs shared by "new event" and "edit event". */
export function EventInfoFields({ date, place, onDateChange, onPlaceChange }: Props) {
  return (
    <HStack gap="3" alignItems="flex-start" flexWrap={{ base: 'wrap', sm: 'nowrap' }}>
      <Field.Root flex={{ base: '1 1 100%', sm: '0 0 auto' }}>
        <Field.Label>Fecha (opcional)</Field.Label>
        <Input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} />
      </Field.Root>
      <Field.Root flex="1 1 100%">
        <Field.Label>Lugar (opcional)</Field.Label>
        <Input value={place} onChange={(e) => onPlaceChange(e.target.value)} placeholder="Ej: Casa de Gonza" maxLength={80} />
      </Field.Root>
    </HStack>
  )
}
