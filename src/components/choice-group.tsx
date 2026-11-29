import { HStack } from 'styled-system/jsx'
import { Button } from '@/components/ui'

interface Props<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
}

/** Segmented toggle built from Park UI buttons. */
export function ChoiceGroup<T extends string>({ value, onChange, options }: Props<T>) {
  return (
    <HStack gap="1" p="1" bg="gray.2" borderRadius="l2" width="full" role="radiogroup">
      {options.map((o) => {
        const selected = o.value === value
        return (
          <Button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            size="sm"
            flex="1"
            variant={selected ? 'surface' : 'plain'}
            colorPalette={selected ? 'teal' : 'gray'}
            bg={selected ? 'canvas' : undefined}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </Button>
        )
      })}
    </HStack>
  )
}
