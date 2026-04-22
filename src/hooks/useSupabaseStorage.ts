import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const ROW_ID = 'rodrigo'
const DEBOUNCE_MS = 500
const LS_KEY = 'tracker_state_rodrigo'

export type WeightEntry = { date: string; weight: number }

export type TrackerData = {
  checklist: Record<string, Record<string, boolean>>
  weights: WeightEntry[]
  notes: Record<string, string>
  symptoms: Record<string, Record<string, number>>
}

export type SyncStatus = 'synced' | 'syncing' | 'offline'

const DEFAULT_STATE: TrackerData = {
  checklist: {},
  weights: [],
  notes: {},
  symptoms: {},
}

function loadFromLS(): TrackerData | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.weights)) parsed.weights = []
    return parsed
  } catch {
    return null
  }
}

function saveToLS(data: TrackerData) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data))
  } catch {}
}

export function useSupabaseStorage() {
  const [data, setData] = useState<TrackerData>(DEFAULT_STATE)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing')
  const [loaded, setLoaded] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<TrackerData | null>(null)

  const writeToSupabase = useCallback(async (d: TrackerData) => {
    if (!supabase) {
      setSyncStatus('synced')
      return
    }
    setSyncStatus('syncing')
    try {
      const { error } = await supabase.from('tracker_state').upsert({
        id: ROW_ID,
        checklist: d.checklist,
        weights: d.weights,
        notes: d.notes,
        symptoms: d.symptoms,
        updated_at: new Date().toISOString(),
      })
      if (error) throw error
      setSyncStatus('synced')
      pendingRef.current = null
    } catch {
      setSyncStatus('offline')
      pendingRef.current = d
    }
  }, [])

  useEffect(() => {
    async function load() {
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
              weights: Array.isArray(row.weights) ? row.weights : [],
              notes: row.notes ?? {},
              symptoms: row.symptoms ?? {},
            }
            setData(loaded)
            saveToLS(loaded)
            setSyncStatus('synced')
            setLoaded(true)
            return
          }
        } catch {
          // fall through to localStorage
        }
      }
      const local = loadFromLS()
      if (local) setData(local)
      setSyncStatus(navigator.onLine ? 'synced' : 'offline')
      setLoaded(true)
    }
    load()
  }, [])

  useEffect(() => {
    const onOnline = async () => {
      if (pendingRef.current) {
        await writeToSupabase(pendingRef.current)
      } else {
        setSyncStatus('synced')
      }
    }
    const onOffline = () => setSyncStatus('offline')
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [writeToSupabase])

  const update = useCallback((newState: TrackerData) => {
    setData(newState)
    saveToLS(newState)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (navigator.onLine) {
        writeToSupabase(newState)
      } else {
        pendingRef.current = newState
        setSyncStatus('offline')
      }
    }, DEBOUNCE_MS)
  }, [writeToSupabase])

  return { data, update, syncStatus, loaded }
}
