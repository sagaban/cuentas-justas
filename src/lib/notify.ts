import { toaster } from '@/components/ui'

export function notifyError(err: unknown) {
  toaster.create({
    type: 'error',
    title: err instanceof Error ? err.message : 'Algo salió mal',
    closable: true,
  })
}

export function notifySuccess(title: string) {
  toaster.create({ type: 'success', title, duration: 2500 })
}

/** Runs an async action, showing an error toast when it fails. Returns whether it succeeded. */
export async function attempt(fn: () => Promise<void>, success?: string): Promise<boolean> {
  try {
    await fn()
    if (success) notifySuccess(success)
    return true
  } catch (err) {
    notifyError(err)
    return false
  }
}
