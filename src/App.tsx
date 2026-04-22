import { SyncIndicator } from './components/SyncIndicator'
import { useSupabaseStorage } from './hooks/useSupabaseStorage'

function App() {
  const { syncStatus, loaded } = useSupabaseStorage()

  if (!loaded) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-lime-400 font-mono text-sm animate-pulse">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <SyncIndicator status={syncStatus} />
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lime-400 font-mono">Dashboard pendiente — pega el código del artifact</p>
      </div>
    </div>
  )
}

export default App
