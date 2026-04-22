type SyncStatus = 'synced' | 'syncing' | 'offline'

export function SyncIndicator({ status }: { status: SyncStatus }) {
  const config = {
    synced: { color: 'bg-lime-400', title: 'Sincronizado' },
    syncing: { color: 'bg-amber-400 animate-pulse', title: 'Sincronizando...' },
    offline: { color: 'bg-red-500', title: 'Sin conexión' },
  }[status]

  return (
    <div
      className={`fixed top-3 right-3 z-50 w-2.5 h-2.5 rounded-full ${config.color}`}
      title={config.title}
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
    />
  )
}
