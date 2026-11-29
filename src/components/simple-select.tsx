import { createListCollection } from '@ark-ui/react/select'
import { Portal } from '@ark-ui/react/portal'
import { useMemo } from 'react'
import { Select } from '@/components/ui'

export interface SelectOption {
  value: string
  label: string
}

interface Props {
  label?: string
  options: SelectOption[]
  value: string | null
  onChange: (value: string) => void
  placeholder?: string
  size?: 'xs' | 'sm' | 'md'
  ariaLabel?: string
}

export function SimpleSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Elegí una opción',
  size,
  ariaLabel,
}: Props) {
  const collection = useMemo(() => createListCollection({ items: options }), [options])
  return (
    <Select.Root
      collection={collection}
      value={value ? [value] : []}
      onValueChange={(e) => e.value[0] && onChange(e.value[0])}
      positioning={{ sameWidth: !!label }}
      size={size}
    >
      {label && <Select.Label>{label}</Select.Label>}
      <Select.Control>
        <Select.Trigger aria-label={ariaLabel}>
          <Select.ValueText placeholder={placeholder} />
          <Select.Indicator />
        </Select.Trigger>
      </Select.Control>
      <Portal>
        <Select.Positioner>
          <Select.Content>
            <Select.List>
              {collection.items.map((item) => (
                <Select.Item key={item.value} item={item}>
                  <Select.ItemText>{item.label}</Select.ItemText>
                  <Select.ItemIndicator />
                </Select.Item>
              ))}
            </Select.List>
          </Select.Content>
        </Select.Positioner>
      </Portal>
      <Select.HiddenSelect />
    </Select.Root>
  )
}
