import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const ROW_ID = 'rodrigo'
const DEBOUNCE_MS = 500
const LS_KEY = 'tracker_state_rodrigo'

type TrackerData = {
  checklist: Record<string, unknown>
  weights: Record<string, unknown>
  notes: Record<string, unknown>
  symptoms: Record<string, unknown>
}

type SyncStatus = 'synced' | 'syncing' | 'offline'

function loadFromLocalStorage(): TrackerData | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveToLocalStorage(data: TrackerData) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data))
  } catch {
    // ignore
  }
}

export function useSupabaseStorage() {
  const [data, setData] = useState<TrackerData>({
    checklist: {},
    weights: {},
    notes: {},
    symptoms: {},
  })
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing')
  const [loaded, setLoaded] = useState(false)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingWrite = useRef<TrackerData | null>(null)

  // Load initial data
  useEffect(() => {
    async function loadData() {
      // Try Supabase first
      if (supabase) {
        try {
          const { data: row, error } = await supabase
            .from('tracker_state')
            .select('*')
            .eq('id', ROW_ID)
            .maybeSingle()

          if (!error && row) {
            const loaded: TrackerData = {
              checklist: row.checklist ?? {},
              weights: row.weights ?? {},
              notes: row.notes ?? {},
              symptoms: row.symptoms ?? {},
            }
            setData(loaded)
            saveToLocalStorage(loaded)
            setSyncStatus('synced')
            setLoaded(true)
            return
          }
        } catch {
          // fall through to localStorage
        }
      }

      // Fallback to localStorage
      const local = loadFromLocalStorage()
      if (local) {
        setData(local)
      }
      setSyncStatus(navigator.onLine ? 'synced' : 'offline')
      setLoaded(true)
    }

    loadData()
  }, [])

  // Online/offline detection
  useEffect(() => {
    const handleOnline = async () => {
      setSyncStatus('syncing')
      // Sync pending write if exists
      if (pendingWrite.current && supabase) {
        await writeToSupabase(pendingWrite.current)
        pendingWrite.current = null
      } else {
        setSyncStatus('synced')
      }
    }
    const handleOffline = () => setSyncStatus('offline')

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  async function writeToSupabase(d: TrackerData) {
    if (!supabase) {
      setSyncStatus('synced')
      return
    }
    setSyncStatus('syncing')
    try {
      const { error } = await supabase
        .from('tracker_state')
        .upsert({
          id: ROW_ID,
          checklist: d.checklist,
          weights: d.weights,
          notes: d.notes,
          symptoms: d.symptoms,
          updated_at: new Date().toISOString(),
        })
      if (error) throw error
      setSyncStatus('synced')
    } catch {
      setSyncStatus('offline')
      pendingWrite.current = d
    }
  }

  const updateData = useCallback((key: keyof TrackerData, value: unknown) => {
    setData(prev => {
      const next = { ...prev, [key]: value }
      // Optimistic: save to localStorage immediately
      saveToLocalStorage(next)
      // Debounced Supabase write
      if (debounceTimer.current) clearTimeout(debounceTimer.current)
      debounceTimer.current = setTimeout(() => {
        if (navigator.onLine) {
          writeToSupabase(next)
        } else {
          pendingWrite.current = next
          setSyncStatus('offline')
        }
      }, DEBOUNCE_MS)
      return next
    })
  }, [])

  // Expose a storage-like interface compatible with the original app
  const storage = {
    getItem: (key: string) => {
      const k = key as keyof TrackerData
      return data[k] ?? null
    },
    setItem: (key: string, value: unknown) => {
      const k = key as keyof TrackerData
      updateData(k, value)
    },
  }

  return { storage, data, syncStatus, loaded }
}
