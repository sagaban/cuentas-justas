import { Portal } from '@ark-ui/react/portal'
import { XIcon } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import { HStack, Stack, styled } from 'styled-system/jsx'
import { Dialog, IconButton } from '@/components/ui'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  /** Footer actions. When `onSubmit` is set the body is a <form>, so put a type="submit" button here. */
  footer?: ReactNode
  onSubmit?: () => void
}

/** Thin wrapper over Park UI's Dialog with the layout used throughout the app. */
export function AppDialog({ open, onOpenChange, title, description, children, footer, onSubmit }: Props) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit?.()
  }
  const content = (
    <>
      <Dialog.Header>
        <Dialog.Title>{title}</Dialog.Title>
        {description && <Dialog.Description>{description}</Dialog.Description>}
      </Dialog.Header>
      <Dialog.Body>
        <Stack gap="4" width="full">
          {children}
        </Stack>
      </Dialog.Body>
      {footer && (
        <Dialog.Footer>
          <HStack gap="2" justify="flex-end" width="full" flexWrap="wrap">
            {footer}
          </HStack>
        </Dialog.Footer>
      )}
    </>
  )
  return (
    <Dialog.Root open={open} onOpenChange={(e) => onOpenChange(e.open)} placement={{ base: 'bottom', sm: 'center' }}>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content maxH="90dvh" overflowY="auto">
            {onSubmit ? (
              <styled.form onSubmit={handleSubmit} display="flex" flexDirection="column" gap="5">
                {content}
              </styled.form>
            ) : (
              <Stack gap="5">{content}</Stack>
            )}
            <Dialog.CloseTrigger asChild>
              <IconButton aria-label="Cerrar" variant="plain" size="sm">
                <XIcon />
              </IconButton>
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
