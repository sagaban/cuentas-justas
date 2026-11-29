import type { ReactNode } from 'react'
import { Box, Stack } from 'styled-system/jsx'
import { Text } from '@/components/ui'

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <Stack align="center" textAlign="center" gap="3" py="12" px="6">
      <Box color="fg.subtle" css={{ '& svg': { width: '10', height: '10' } }}>
        {icon}
      </Box>
      <Text fontWeight="semibold">{title}</Text>
      {description && (
        <Text textStyle="sm" color="fg.muted" maxW="xs">
          {description}
        </Text>
      )}
      {action}
    </Stack>
  )
}
