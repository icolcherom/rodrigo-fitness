import { useState, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, ReferenceLine } from 'recharts'
import {
  Flame, Dumbbell, Waves, Apple, Footprints, Moon, Droplet, TrendingDown,
  Calendar, Trophy, ChevronLeft, ChevronRight, Check, Target,
  BarChart3, Scale, ChevronDown, ChevronUp, Heart, Wind, Pill, AlertCircle,
  Play, Pause, RotateCcw, Shield, BookOpen
} from 'lucide-react'
import { SyncIndicator } from './components/SyncIndicator'
import { useSupabaseStorage, type TrackerData } from './hooks/useSupabaseStorage'

// ─── Types ───────────────────────────────────────────────────────────────────

type WarmupItem = { name: string; detail: string; timer?: number }
type ExerciseItem = { name: string; sets: string; reps: string; note?: string; timer?: number }
type WorkoutDetail = {
  name: string; duration: string
  warmup: WarmupItem[]; exercises: ExerciseItem[]; cooldown: WarmupItem[]
  warning?: string
}
type TherapyExercise = { id: string; name: string; detail: string; timer?: number }
type DayTask = { id: string; label: string; sub: string; icon: string; workoutKey?: string }
type DayPlan = { name: string; short: string; type: 'rest' | 'light' | 'workout' | 'weigh'; label: string; tasks: DayTask[] }
type Habit = { id: string; label: string; icon: string; critical?: boolean }

// ─── Constants ────────────────────────────────────────────────────────────────

const GRADUATION_DATE = new Date(2026, 6, 24)
const START_WEIGHT = 85
const GOAL_WEIGHT = 78
const START_DATE = new Date(2026, 3, 21)

const WORKOUT_DETAILS: Record<string, WorkoutDetail> = {
  upper_lower: {
    name: 'GYM ZONA MEDIA/BAJA', duration: '50 min',
    warmup: [
      { name: 'Bici estática suave', detail: '5 min · ritmo cómodo' },
      { name: 'Doble mentón', detail: '10 reps · activación cervical' },
      { name: 'Y-T-W sin peso', detail: '10 c/u · activación escapular' },
      { name: 'Rotación de cadera', detail: '10 por lado' },
    ],
    exercises: [
      { name: 'Sentadilla goblet con mancuerna', sets: '3', reps: '12', note: 'Sin barra en hombros. Inicio: 10 kg.' },
      { name: 'Peso muerto rumano con mancuernas', sets: '3', reps: '12', note: 'Ligero, espalda recta. Inicio: 10 kg c/mano.' },
      { name: 'Prensa de pierna', sets: '3', reps: '15', note: 'Sin cargar columna. Rango controlado.' },
      { name: 'Puente de glúteo con mancuerna en cadera', sets: '3', reps: '15', note: 'Aprieta glúteo arriba 2 seg.' },
      { name: 'Extensión de cadera en polea', sets: '3', reps: '12 c/lado', note: 'Activa glúteo medio.' },
      { name: 'Plancha frontal', sets: '3', reps: '30-45 seg', note: 'Core neutro, cadera alineada.', timer: 45 },
      { name: 'Bird-dog', sets: '3', reps: '10 por lado', note: 'CLAVE para tu lumbar. Movimiento lento.' },
    ],
    cooldown: [
      { name: 'Estiramiento isquiotibiales', detail: '30 seg por pierna', timer: 30 },
      { name: 'Estiramiento flexor de cadera', detail: '30 seg por lado', timer: 30 },
      { name: 'Gato-vaca', detail: '10 reps lentas' },
      { name: 'Doble mentón final', detail: '10 reps' },
    ]
  },
  back_posture: {
    name: 'GYM ESPALDA/POSTURA', duration: '50 min',
    warmup: [
      { name: 'Bici estática suave', detail: '5 min' },
      { name: 'Doble mentón', detail: '10 reps' },
      { name: 'Band pull-apart', detail: '15 reps · activa romboides' },
      { name: 'Círculos de hombro', detail: '10 adelante, 10 atrás' },
    ],
    exercises: [
      { name: 'Face pull en polea (altura cara)', sets: '3', reps: '15', note: 'FUNDAMENTAL para tu postura.' },
      { name: 'Remo sentado en máquina (pecho apoyado)', sets: '3', reps: '12', note: 'Pecho fijo. Jala al abdomen.' },
      { name: 'Pull-apart con banda elástica', sets: '3', reps: '20', note: 'Aprieta escápulas al final.' },
      { name: 'Y-T-W en banco inclinado con mancuernas 1-2 kg', sets: '3', reps: '10 c/letra', note: 'Peso MUY ligero.' },
      { name: 'Extensión lumbar en máquina', sets: '3', reps: '12', note: 'Rango controlado, sin hiperextender.' },
      { name: 'Curl femoral acostado', sets: '3', reps: '12', note: 'Controlado en la bajada.' },
      { name: 'Elevación de gemelos de pie', sets: '4', reps: '15', note: 'Rango completo.' },
      { name: 'Dead bug', sets: '3', reps: '10 por lado', note: 'Lumbar pegado al piso siempre.' },
    ],
    cooldown: [
      { name: 'Estiramiento pectoral en puerta', detail: '30 seg por lado', timer: 30 },
      { name: 'Estiramiento trapecio superior', detail: '20 seg por lado', timer: 20 },
      { name: 'Gato-vaca', detail: '10 reps lentas' },
      { name: 'Doble mentón final', detail: '10 reps' },
    ]
  },
  swim_recovery: {
    name: 'NADO RECOVERY', duration: '25 min',
    warmup: [
      { name: 'Doble mentón en el agua', detail: '10 reps' },
      { name: 'Movilidad de hombros', detail: 'Círculos lentos' },
    ],
    exercises: [
      { name: 'Crol muy suave', sets: '1', reps: '200 m', note: 'Respiración bilateral cada 3 brazadas.' },
      { name: 'Dorso continuo', sets: '1', reps: '400 m', note: 'TU MEJOR ESTILO. Descomprime cervical.' },
      { name: 'Crol suave', sets: '1', reps: '200 m', note: 'Enfriamiento.' },
    ],
    cooldown: [
      { name: 'Estiramiento en pared de alberca', detail: 'Brazos arriba, estira costado' },
      { name: 'Flotar de espalda', detail: '2 min · respiración 4-8' },
    ],
    warning: 'NO agarres el borde con fuerza. Sal por escalones.'
  },
  swim_back: {
    name: 'NADO DORSO ENFOCADO', duration: '25-30 min',
    warmup: [
      { name: 'Doble mentón en el agua', detail: '10 reps' },
      { name: 'Movilidad escapular', detail: '10 reps' },
    ],
    exercises: [
      { name: 'Crol suave', sets: '1', reps: '200 m', note: 'Calentamiento.' },
      { name: 'Dorso continuo', sets: '1', reps: '500 m', note: 'Respiración tranquila.' },
      { name: 'Crol suave', sets: '1', reps: '200 m', note: 'Enfriamiento.' },
    ],
    cooldown: [
      { name: 'Flotar de espalda relajado', detail: '3 min · respiración 4-8', timer: 180 },
    ],
    warning: 'NO mariposa. NO intervalos agresivos. Si hormigueo, sal del agua.'
  },
  swim_long: {
    name: 'NADO LARGO MIXTO', duration: '40-45 min',
    warmup: [
      { name: 'Doble mentón', detail: '10 reps' },
      { name: 'Movilidad hombros', detail: '10 por dirección' },
    ],
    exercises: [
      { name: 'Crol suave', sets: '1', reps: '300 m', note: 'Calentamiento.' },
      { name: 'Dorso continuo', sets: '1', reps: '600 m', note: 'Paradas 15 seg cada 200m si necesitas.' },
      { name: 'Braza muy suave', sets: '1', reps: '200 m', note: 'Sin hiperextender cuello.' },
      { name: 'Crol suave enfriamiento', sets: '1', reps: '200 m', note: 'Cierre relajado.' },
    ],
    cooldown: [
      { name: 'Flotación + respiración 4-8', detail: '5 min', timer: 300 },
    ]
  },
  squash: {
    name: 'SQUASH (PROTOCOLO CAUTELAR)', duration: '45-60 min',
    warmup: [
      { name: 'Doble mentón', detail: '10 reps' },
      { name: 'Movilidad cervical suave', detail: 'Lado a lado, arriba-abajo. NUNCA círculos' },
      { name: 'Activación de muñeca con banda', detail: '15 reps cada movimiento' },
      { name: 'Rotación de tronco', detail: '10 por lado' },
      { name: 'Face pulls con banda', detail: '15 reps' },
      { name: 'Trote suave en cancha', detail: '3 min antes de pelotear' },
    ],
    exercises: [
      { name: 'Peloteo de calentamiento', sets: '1', reps: '10 min', note: 'Sin partido. Golpes controlados.' },
      { name: 'Partido moderado', sets: '1', reps: '30-40 min', note: 'NO competitivo a muerte. Para si hormigueo.' },
    ],
    cooldown: [
      { name: 'Estiramiento flexores muñeca', detail: '30 seg por lado', timer: 30 },
      { name: 'Estiramiento extensores muñeca', detail: '30 seg por lado', timer: 30 },
      { name: 'Estiramiento cervical lateral', detail: '20 seg por lado SUAVE', timer: 20 },
      { name: 'Pectoral en puerta', detail: '30 seg por lado', timer: 30 },
    ],
    warning: 'MUÑEQUERAS DURANTE TODO EL JUEGO. Monitorea hormigueo 24-48h post. Si aumentan síntomas, pausa y avisa al neurólogo.'
  }
}

const DAILY_THERAPY: { morning: TherapyExercise[]; evening: TherapyExercise[] } = {
  morning: [
    { id: 'th_dm_am', name: 'Doble mentón', detail: '10 reps · lento y controlado' },
    { id: 'th_cerv_am', name: 'Estiramiento cervical lateral', detail: '20 seg por lado', timer: 20 },
    { id: 'th_gv_am', name: 'Gato-vaca', detail: '10 reps · movilidad columna' },
    { id: 'th_resp_am', name: 'Respiración 4-8', detail: '5 min · inhala 4, exhala 8', timer: 300 },
  ],
  evening: [
    { id: 'th_dm_pm', name: 'Doble mentón', detail: '10 reps' },
    { id: 'th_lumbar_pm', name: 'Rodillas al pecho', detail: '30 seg', timer: 30 },
    { id: 'th_trap_pm', name: 'Estiramiento trapecio superior', detail: '20 seg por lado', timer: 20 },
    { id: 'th_resp_pm', name: 'Respiración 4-8 pre-dormir', detail: '10 min', timer: 600 },
    { id: 'th_comp_pm', name: 'Compresa caliente cervical', detail: '15 min antes de dormir' },
    { id: 'th_mun_pm', name: 'Muñequeras al dormir', detail: 'Ambas manos · crucial para túnel carpo' },
  ]
}

const WEEKLY_PLAN: Record<number, DayPlan> = {
  0: { name: 'DOMINGO', short: 'DOM', type: 'rest', label: 'DESCANSO TOTAL', tasks: [] },
  1: { name: 'LUNES', short: 'LUN', type: 'light', label: 'DESCANSO + FISIO', tasks: [] },
  2: { name: 'MARTES', short: 'MAR', type: 'workout', label: 'GYM + NADO RECOVERY', tasks: [
    { id: 'gym_lower', label: 'GYM ZONA MEDIA/BAJA', sub: '50 MIN · SIN BARRAS EN HOMBROS', icon: 'Dumbbell', workoutKey: 'upper_lower' },
    { id: 'swim_rec', label: 'NADO RECOVERY', sub: '800 M · DORSO DOMINANTE', icon: 'Waves', workoutKey: 'swim_recovery' }
  ]},
  3: { name: 'MIÉRCOLES', short: 'MIÉ', type: 'light', label: 'DESCANSO + FISIO', tasks: [] },
  4: { name: 'JUEVES', short: 'JUE', type: 'workout', label: 'GYM + NADO DORSO', tasks: [
    { id: 'gym_back', label: 'GYM ESPALDA/POSTURA', sub: '50 MIN · CADENA POSTERIOR', icon: 'Dumbbell', workoutKey: 'back_posture' },
    { id: 'swim_back', label: 'NADO DORSO', sub: '900 M · CERVICAL RECOVERY', icon: 'Waves', workoutKey: 'swim_back' }
  ]},
  5: { name: 'VIERNES', short: 'VIE', type: 'weigh', label: 'PESAJE + FISIO', tasks: [
    { id: 'weigh', label: 'PESAJE EN AYUNAS', sub: 'DESPUÉS DE ORINAR · SIN ROPA', icon: 'Scale' }
  ]},
  6: { name: 'SÁBADO', short: 'SÁB', type: 'workout', label: 'SQUASH + NADO LARGO', tasks: [
    { id: 'squash', label: 'SQUASH (CAUTELAR)', sub: 'CON MUÑEQUERAS · MONITOREA SÍNTOMAS', icon: 'Trophy', workoutKey: 'squash' },
    { id: 'swim_long', label: 'NADO LARGO', sub: '1,300 M · DORSO DOMINANTE', icon: 'Waves', workoutKey: 'swim_long' }
  ]},
}

const DAILY_HABITS: Habit[] = [
  { id: 'fisio_am', label: 'FISIO MAÑANA', icon: 'Heart', critical: true },
  { id: 'fisio_pm', label: 'FISIO NOCHE', icon: 'Heart', critical: true },
  { id: 'respiracion', label: 'RESPIRACIÓN 4-8', icon: 'Wind', critical: true },
  { id: 'magnesio', label: 'MAGNESIO', icon: 'Pill' },
  { id: 'protein', label: '170G PROTEÍNA', icon: 'Apple' },
  { id: 'steps', label: '10,000 PASOS', icon: 'Footprints' },
  { id: 'sleep', label: '7H+ SUEÑO', icon: 'Moon' },
  { id: 'water', label: '3L AGUA', icon: 'Droplet' },
  { id: 'posture', label: 'POSTURA EN PANTALLA', icon: 'Shield' },
]

type IconComponent = React.FC<{ size?: number; className?: string; strokeWidth?: number }>
const ICON_MAP: Record<string, IconComponent> = {
  Dumbbell, Waves, Apple, Footprints, Moon, Droplet, Scale, Trophy, Heart, Wind, Pill, Shield
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000)

const weekStart = (date: Date) => {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  d.setHours(0, 0, 0, 0)
  return d
}

const getAllTaskIds = (plan: DayPlan) => [
  ...plan.tasks.map(t => t.id),
  ...DAILY_HABITS.map(h => h.id),
  ...DAILY_THERAPY.morning.map(t => t.id),
  ...DAILY_THERAPY.evening.map(t => t.id),
]

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const { data: state, update, syncStatus, loaded } = useSupabaseStorage()
  const [tab, setTab] = useState('today')
  const [currentDate, setCurrentDate] = useState(new Date())
  const [weightInput, setWeightInput] = useState('')
  const [celebrate, setCelebrate] = useState(false)
  const [activeTimer, setActiveTimer] = useState<{ name: string; seconds: number } | null>(null)

  const dateKey = fmtKey(currentDate)
  const dayPlan = WEEKLY_PLAN[currentDate.getDay()]
  const daysToGrad = Math.max(0, daysBetween(new Date(), GRADUATION_DATE))
  const totalDays = daysBetween(START_DATE, GRADUATION_DATE)
  const elapsed = Math.max(0, daysBetween(START_DATE, new Date()))
  const progressPct = Math.min(100, (elapsed / totalDays) * 100)

  const currentWeight = useMemo(() => {
    if (!state.weights?.length) return START_WEIGHT
    return [...state.weights].sort((a, b) => parseKey(b.date).getTime() - parseKey(a.date).getTime())[0].weight
  }, [state.weights])

  const weightLost = START_WEIGHT - currentWeight

  const streak = useMemo(() => {
    let count = 0
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const critical = DAILY_HABITS.filter(h => h.critical).map(h => h.id)
    for (let i = 0; i < 365; i++) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const check = state.checklist[fmtKey(d)] || {}
      const allDone = critical.every(id => check[id])
      if (i === 0 && !allDone) continue
      if (!allDone) break
      count++
    }
    return count
  }, [state.checklist])

  const toggleTask = (taskId: string) => {
    const dc = { ...(state.checklist[dateKey] || {}) }
    const was = dc[taskId]
    dc[taskId] = !was
    const ns: TrackerData = { ...state, checklist: { ...state.checklist, [dateKey]: dc } }
    update(ns)
    const all = getAllTaskIds(dayPlan)
    if (all.every(id => dc[id]) && !was) {
      setCelebrate(true)
      setTimeout(() => setCelebrate(false), 2500)
    }
  }

  const addWeight = () => {
    const w = parseFloat(weightInput)
    if (isNaN(w) || w < 40 || w > 200) return
    const filtered = (state.weights || []).filter(x => x.date !== dateKey)
    const nw = [...filtered, { date: dateKey, weight: w }].sort(
      (a, b) => parseKey(a.date).getTime() - parseKey(b.date).getTime()
    )
    update({ ...state, weights: nw })
    setWeightInput('')
  }

  const updateNote = (t: string) =>
    update({ ...state, notes: { ...state.notes, [dateKey]: t } })

  const updateSymptoms = (field: string, value: number) => {
    const ds = { ...(state.symptoms[dateKey] || {}) }
    ds[field] = value
    update({ ...state, symptoms: { ...state.symptoms, [dateKey]: ds } })
  }

  const note = state.notes[dateKey] || ''
  const symptoms = state.symptoms[dateKey] || {}
  const dayCheck = state.checklist[dateKey] || {}
  const allIds = getAllTaskIds(dayPlan)
  const dayCompletion = allIds.length
    ? Math.round((allIds.filter(id => dayCheck[id]).length / allIds.length) * 100)
    : 0
  const todaysWeight = state.weights.find(w => w.date === dateKey)?.weight

  if (!loaded) return (
    <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
      <div className="text-lime-400 font-mono text-sm animate-pulse">CARGANDO...</div>
    </div>
  )

  return (
    <>
      <SyncIndicator status={syncStatus} />
      <style>{`
        * { -webkit-tap-highlight-color: transparent; }
        .f-display { font-family: 'Bebas Neue', sans-serif; letter-spacing: 0.02em; }
        .f-mono { font-family: 'Space Mono', monospace; }
        .f-body { font-family: 'Manrope', sans-serif; }
        @keyframes celeb { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
        .celebrate { animation: celeb 0.6s ease-out; }
        @keyframes chk { from { transform: scale(0) rotate(-45deg); opacity: 0; } to { transform: scale(1) rotate(0); opacity: 1; } }
        .check-in { animation: chk 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
        @keyframes flame { 0%, 100% { transform: scale(1) rotate(-2deg); } 50% { transform: scale(1.1) rotate(2deg); } }
        .flame-active { animation: flame 1.4s ease-in-out infinite; }
        @keyframes slideup { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .slide-up { animation: slideup 0.4s ease-out backwards; }
        @keyframes conf { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(-200px) rotate(720deg); opacity: 0; } }
        .conf-piece { animation: conf 2s ease-out forwards; }
        .grain { background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.03) 1px, transparent 0); background-size: 3px 3px; }
      `}</style>

      <div className="f-body min-h-screen bg-neutral-950 text-neutral-100 pb-24 grain">
        {celebrate && (
          <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-lime-400/5" />
            <div className="f-display text-8xl text-lime-400 celebrate" style={{ textShadow: '0 0 40px rgba(163, 230, 53, 0.6)' }}>100%</div>
            {[...Array(12)].map((_, i) => (
              <div key={i} className="absolute w-2 h-4 conf-piece" style={{
                left: `${20 + i * 5}%`, top: '50%',
                backgroundColor: i % 3 === 0 ? '#a3e635' : i % 3 === 1 ? '#fde047' : '#f87171',
                animationDelay: `${i * 0.05}s`
              }} />
            ))}
          </div>
        )}
        {activeTimer && <TimerModal timer={activeTimer} onClose={() => setActiveTimer(null)} />}

        <header className="px-5 pt-6 pb-4 border-b border-neutral-800/60">
          <div className="flex items-start justify-between">
            <div>
              <div className="f-mono text-[10px] text-lime-400 tracking-[0.2em] mb-1">OPERACIÓN GRADUACIÓN</div>
              <div className="f-display text-4xl leading-none">RODRIGO<span className="text-lime-400">.</span></div>
            </div>
            <div className="text-right">
              <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-1">FALTAN</div>
              <div className="f-display text-5xl leading-none text-lime-400" style={{ textShadow: '0 0 20px rgba(163, 230, 53, 0.3)' }}>{daysToGrad}</div>
              <div className="f-mono text-[10px] text-neutral-500 tracking-widest mt-1">DÍAS · 24 JUL</div>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex justify-between f-mono text-[10px] text-neutral-500 tracking-wider mb-1.5">
              <span>{elapsed}D / {totalDays}D</span><span>{Math.round(progressPct)}%</span>
            </div>
            <div className="h-1.5 bg-neutral-900 overflow-hidden rounded-full">
              <div className="h-full bg-gradient-to-r from-lime-500 to-lime-300" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-5">
            <MetricBox label="PESO" value={currentWeight} unit="KG"
              delta={weightLost > 0 ? `-${weightLost.toFixed(1)}` : weightLost < 0 ? `+${Math.abs(weightLost).toFixed(1)}` : '0.0'}
              deltaGood={weightLost > 0} />
            <MetricBox label="META" value={GOAL_WEIGHT} unit="KG" delta={`${(currentWeight - GOAL_WEIGHT).toFixed(1)} FALTA`} small />
            <MetricBox label="RACHA" value={streak} unit={streak === 1 ? 'DÍA' : 'DÍAS'}
              icon={streak > 0 ? <Flame size={12} className={`text-amber-400 ${streak >= 3 ? 'flame-active' : ''}`} /> : undefined} />
          </div>
        </header>

        <main className="px-5 pt-5">
          {tab === 'today' && (
            <TodayView
              currentDate={currentDate} setCurrentDate={setCurrentDate}
              dayPlan={dayPlan} dayCheck={dayCheck} toggleTask={toggleTask}
              dayCompletion={dayCompletion} note={note} updateNote={updateNote}
              weightInput={weightInput} setWeightInput={setWeightInput}
              addWeight={addWeight} todaysWeight={todaysWeight}
              symptoms={symptoms} updateSymptoms={updateSymptoms}
              setActiveTimer={setActiveTimer}
            />
          )}
          {tab === 'routine' && <RoutineView setActiveTimer={setActiveTimer} />}
          {tab === 'week' && (
            <WeekView currentDate={currentDate}
              setCurrentDate={(d: Date) => { setCurrentDate(d); setTab('today') }}
              state={state} />
          )}
          {tab === 'weight' && <WeightView weights={state.weights} currentWeight={currentWeight} />}
          {tab === 'stats' && <StatsView state={state} streak={streak} />}
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-800/60 z-40">
          <div className="grid grid-cols-5 max-w-md mx-auto">
            <TabBtn active={tab === 'today'} onClick={() => setTab('today')} icon={<Calendar size={18} />} label="HOY" />
            <TabBtn active={tab === 'routine'} onClick={() => setTab('routine')} icon={<BookOpen size={18} />} label="PLAN" />
            <TabBtn active={tab === 'week'} onClick={() => setTab('week')} icon={<BarChart3 size={18} />} label="SEMANA" />
            <TabBtn active={tab === 'weight'} onClick={() => setTab('weight')} icon={<TrendingDown size={18} />} label="PESO" />
            <TabBtn active={tab === 'stats'} onClick={() => setTab('stats')} icon={<Trophy size={18} />} label="STATS" />
          </div>
        </nav>
      </div>
    </>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MetricBox({ label, value, unit, delta, deltaGood, icon, small }: {
  label: string; value: number; unit: string; delta?: string; deltaGood?: boolean; icon?: ReactNode; small?: boolean
}) {
  return (
    <div className="bg-neutral-900/60 border border-neutral-800/60 rounded-lg p-2.5">
      <div className="f-mono text-[9px] text-neutral-500 tracking-widest mb-1 flex items-center gap-1">{icon}{label}</div>
      <div className="flex items-baseline gap-1">
        <span className="f-display text-2xl leading-none">{value}</span>
        <span className="f-mono text-[10px] text-neutral-500">{unit}</span>
      </div>
      {delta && <div className={`f-mono text-[9px] mt-1 ${small ? 'text-neutral-500' : deltaGood ? 'text-lime-400' : 'text-red-400'}`}>{delta}</div>}
    </div>
  )
}

function TabBtn({ active, onClick, icon, label }: {
  active: boolean; onClick: () => void; icon: ReactNode; label: string
}) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 py-3 relative ${active ? 'text-lime-400' : 'text-neutral-600'}`}>
      {icon}<span className="f-mono text-[8px] tracking-widest">{label}</span>
      {active && <div className="absolute bottom-0 w-6 h-0.5 bg-lime-400" />}
    </button>
  )
}

function Checkbox({ checked, onChange, label, sub, icon, emphasis, critical, onExpand, expanded }: {
  checked: boolean; onChange: () => void; label: string; sub?: string; icon?: string
  emphasis?: boolean; critical?: boolean; onExpand?: () => void; expanded?: boolean
}) {
  const I = icon ? ICON_MAP[icon] : null
  return (
    <div className={`rounded-xl border ${checked ? 'bg-lime-400/10 border-lime-400/30' : critical ? 'bg-neutral-900 border-amber-900/40' : emphasis ? 'bg-neutral-900 border-neutral-700' : 'bg-neutral-900/50 border-neutral-800'}`}>
      <button onClick={onChange} className="w-full flex items-center gap-3 p-4 text-left">
        <div className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 border-2 ${checked ? 'bg-lime-400 border-lime-400' : critical ? 'border-amber-500/60' : 'border-neutral-600'}`}>
          {checked && <Check size={14} className="text-neutral-950 check-in" strokeWidth={3} />}
        </div>
        {I && <I size={emphasis ? 20 : 16} className={checked ? 'text-lime-400' : critical ? 'text-amber-400' : 'text-neutral-500'} />}
        <div className="flex-1 min-w-0">
          <div className={`f-display tracking-wide ${emphasis ? 'text-lg' : 'text-sm'} ${checked ? 'text-lime-400' : critical ? 'text-amber-400' : 'text-neutral-200'}`}>{label}</div>
          {sub && <div className="f-mono text-[10px] text-neutral-500 mt-0.5 tracking-wide">{sub}</div>}
        </div>
        {onExpand && (
          <div onClick={(e) => { e.stopPropagation(); onExpand() }} className="p-1 text-neutral-500">
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        )}
      </button>
    </div>
  )
}

function TodayView({ currentDate, setCurrentDate, dayPlan, dayCheck, toggleTask, dayCompletion, note, updateNote, weightInput, setWeightInput, addWeight, todaysWeight, symptoms, updateSymptoms, setActiveTimer }: {
  currentDate: Date; setCurrentDate: (d: Date) => void; dayPlan: DayPlan
  dayCheck: Record<string, boolean>; toggleTask: (id: string) => void; dayCompletion: number
  note: string; updateNote: (t: string) => void; weightInput: string
  setWeightInput: (v: string) => void; addWeight: () => void; todaysWeight?: number
  symptoms: Record<string, number>; updateSymptoms: (field: string, value: number) => void
  setActiveTimer: (t: { name: string; seconds: number } | null) => void
}) {
  const today = new Date()
  const isToday = fmtKey(today) === fmtKey(currentDate)
  const [expanded, setExpanded] = useState<string | null>(null)
  const go = (dir: number) => {
    const d = new Date(currentDate)
    d.setDate(d.getDate() + dir)
    setCurrentDate(d)
    setExpanded(null)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between slide-up">
        <button onClick={() => go(-1)} className="w-10 h-10 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 active:scale-95"><ChevronLeft size={18} /></button>
        <div className="text-center">
          <div className="f-mono text-[10px] text-neutral-500 tracking-widest">{isToday ? 'HOY' : currentDate.toLocaleDateString('es-MX', { weekday: 'long' }).toUpperCase()}</div>
          <div className="f-display text-3xl leading-tight">{currentDate.getDate()} <span className="text-neutral-500">{currentDate.toLocaleDateString('es-MX', { month: 'long' }).toUpperCase()}</span></div>
        </div>
        <button onClick={() => go(1)} className="w-10 h-10 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 active:scale-95"><ChevronRight size={18} /></button>
      </div>

      <div className="slide-up" style={{ animationDelay: '0.05s' }}>
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs f-mono tracking-wider ${dayPlan.type === 'workout' ? 'bg-lime-400/10 border-lime-400/30 text-lime-400' : dayPlan.type === 'weigh' ? 'bg-amber-400/10 border-amber-400/30 text-amber-400' : 'bg-neutral-900 border-neutral-800 text-neutral-500'}`}>
          <Target size={12} />{dayPlan.label}
        </div>
      </div>

      <div className="slide-up" style={{ animationDelay: '0.1s' }}><CompletionBar pct={dayCompletion} /></div>

      {dayPlan.tasks.length > 0 && (
        <div className="space-y-2 slide-up" style={{ animationDelay: '0.15s' }}>
          <SectionLabel>ENTRENAMIENTO DEL DÍA</SectionLabel>
          {dayPlan.tasks.map(task => (
            <div key={task.id}>
              <Checkbox checked={!!dayCheck[task.id]} onChange={() => toggleTask(task.id)}
                label={task.label} sub={task.sub} icon={task.icon} emphasis
                onExpand={task.workoutKey ? () => setExpanded(expanded === task.id ? null : task.id) : undefined}
                expanded={expanded === task.id} />
              {expanded === task.id && task.workoutKey && (
                <WorkoutDetails workoutKey={task.workoutKey} setActiveTimer={setActiveTimer} />
              )}
            </div>
          ))}
        </div>
      )}

      {(dayPlan.type === 'weigh' || todaysWeight !== undefined) && (
        <div className="slide-up" style={{ animationDelay: '0.18s' }}>
          <SectionLabel>PESAJE</SectionLabel>
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
            {todaysWeight !== undefined ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Scale size={20} className="text-amber-400" />
                  <div>
                    <div className="f-display text-2xl text-amber-400">{todaysWeight} KG</div>
                    <div className="f-mono text-[10px] text-neutral-500">REGISTRADO</div>
                  </div>
                </div>
                <button onClick={() => setWeightInput(String(todaysWeight))} className="f-mono text-[10px] tracking-widest text-neutral-500">EDITAR</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input type="number" step="0.1" placeholder="85.0" value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-4 py-3 f-display text-xl focus:outline-none focus:border-amber-400 text-amber-400" />
                <button onClick={addWeight} disabled={!weightInput}
                  className="px-5 bg-amber-400 text-neutral-950 rounded-lg f-display text-lg tracking-wide disabled:opacity-30 active:scale-95">GUARDAR</button>
              </div>
            )}
            {weightInput && todaysWeight !== undefined && (
              <div className="flex gap-2 mt-2">
                <input type="number" step="0.1" value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-4 py-3 f-display text-xl focus:outline-none focus:border-amber-400 text-amber-400" />
                <button onClick={addWeight}
                  className="px-5 bg-amber-400 text-neutral-950 rounded-lg f-display text-lg tracking-wide active:scale-95">ACTUALIZAR</button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="slide-up" style={{ animationDelay: '0.2s' }}>
        <SectionLabel>FISIO · MAÑANA <span className="text-amber-400">CRÍTICO</span></SectionLabel>
        <div className="space-y-1.5">
          {DAILY_THERAPY.morning.map(t => (
            <TherapyItem key={t.id} item={t} checked={!!dayCheck[t.id]} onToggle={() => toggleTask(t.id)} setActiveTimer={setActiveTimer} />
          ))}
        </div>
      </div>

      <div className="space-y-2 slide-up" style={{ animationDelay: '0.22s' }}>
        <SectionLabel>HÁBITOS DEL DÍA</SectionLabel>
        {DAILY_HABITS.filter(h => !['fisio_am', 'fisio_pm', 'respiracion'].includes(h.id)).map(habit => (
          <Checkbox key={habit.id} checked={!!dayCheck[habit.id]} onChange={() => toggleTask(habit.id)} label={habit.label} icon={habit.icon} />
        ))}
      </div>

      <div className="slide-up" style={{ animationDelay: '0.24s' }}>
        <SectionLabel>MONITOREO DE SÍNTOMAS</SectionLabel>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 space-y-3">
          <SymptomSlider label="HORMIGUEO" value={symptoms['hormigueo'] || 0} onChange={(v) => updateSymptoms('hormigueo', v)} />
          <SymptomSlider label="DOLOR CERVICAL" value={symptoms['cervical'] || 0} onChange={(v) => updateSymptoms('cervical', v)} />
          <SymptomSlider label="ESPASMOS" value={symptoms['espasmos'] || 0} onChange={(v) => updateSymptoms('espasmos', v)} />
          <SymptomSlider label="ENERGÍA" value={symptoms['energia'] ?? 5} onChange={(v) => updateSymptoms('energia', v)} positive />
        </div>
      </div>

      <div className="slide-up" style={{ animationDelay: '0.26s' }}>
        <SectionLabel>FISIO · NOCHE <span className="text-amber-400">CRÍTICO</span></SectionLabel>
        <div className="space-y-1.5">
          {DAILY_THERAPY.evening.map(t => (
            <TherapyItem key={t.id} item={t} checked={!!dayCheck[t.id]} onToggle={() => toggleTask(t.id)} setActiveTimer={setActiveTimer} />
          ))}
        </div>
      </div>

      <div className="slide-up" style={{ animationDelay: '0.28s' }}>
        <SectionLabel>OBSERVACIONES</SectionLabel>
        <textarea value={note} onChange={(e) => updateNote(e.target.value)}
          placeholder="Cómo te sentiste, bloqueos, síntomas..."
          className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-4 text-sm focus:outline-none focus:border-lime-400/50 min-h-[100px] resize-none f-body text-neutral-200 placeholder-neutral-600" />
      </div>

      {dayPlan.type === 'rest' && (
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-5 text-center slide-up" style={{ animationDelay: '0.3s' }}>
          <Moon size={24} className="mx-auto text-neutral-500 mb-2" />
          <div className="f-display text-lg text-neutral-400">DÍA DE DESCANSO ACTIVO</div>
          <div className="f-mono text-[10px] text-neutral-600 mt-1 tracking-wider">FISIO + CAMINATA + RESPIRACIÓN</div>
        </div>
      )}
    </div>
  )
}

function TherapyItem({ item, checked, onToggle, setActiveTimer }: {
  item: TherapyExercise; checked: boolean; onToggle: () => void
  setActiveTimer: (t: { name: string; seconds: number } | null) => void
}) {
  return (
    <div className={`rounded-lg border ${checked ? 'bg-lime-400/5 border-lime-400/20' : 'bg-neutral-900/40 border-neutral-800/60'}`}>
      <div className="flex items-center gap-3 p-3">
        <button onClick={onToggle} className="flex items-center gap-3 flex-1 text-left">
          <div className={`w-5 h-5 rounded flex items-center justify-center border-2 flex-shrink-0 ${checked ? 'bg-lime-400 border-lime-400' : 'border-neutral-600'}`}>
            {checked && <Check size={12} className="text-neutral-950" strokeWidth={3} />}
          </div>
          <div className="flex-1 min-w-0">
            <div className={`f-body text-sm ${checked ? 'text-lime-400' : 'text-neutral-200'}`}>{item.name}</div>
            <div className="f-mono text-[10px] text-neutral-500 mt-0.5">{item.detail}</div>
          </div>
        </button>
        {item.timer && (
          <button onClick={() => setActiveTimer({ name: item.name, seconds: item.timer! })}
            className="flex items-center gap-1 px-3 py-1.5 bg-neutral-800 active:bg-neutral-700 rounded-md text-xs f-mono text-neutral-300 flex-shrink-0">
            <Play size={12} />{fmtTime(item.timer)}
          </button>
        )}
      </div>
    </div>
  )
}

function SymptomSlider({ label, value, onChange, positive }: {
  label: string; value: number; onChange: (v: number) => void; positive?: boolean
}) {
  const getColor = (i: number) => {
    if (i > value) return 'bg-neutral-800'
    if (positive) return i >= 7 ? 'bg-lime-400' : i >= 4 ? 'bg-amber-400' : 'bg-red-400'
    return i <= 2 ? 'bg-lime-400' : i <= 5 ? 'bg-amber-400' : 'bg-red-400'
  }
  const tc = positive
    ? (value >= 7 ? 'text-lime-400' : value >= 4 ? 'text-amber-400' : 'text-red-400')
    : (value <= 2 ? 'text-lime-400' : value <= 5 ? 'text-amber-400' : 'text-red-400')
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="f-mono text-[10px] tracking-widest text-neutral-400">{label}</span>
        <span className={`f-display text-lg ${tc}`}>{value}/10</span>
      </div>
      <div className="flex gap-1">
        {[...Array(11)].map((_, i) => (
          <button key={i} onClick={() => onChange(i)} className={`flex-1 h-6 rounded-sm ${getColor(i)}`} />
        ))}
      </div>
    </div>
  )
}

function WorkoutDetails({ workoutKey, setActiveTimer }: {
  workoutKey: string; setActiveTimer: (t: { name: string; seconds: number } | null) => void
}) {
  const w = WORKOUT_DETAILS[workoutKey]
  if (!w) return null
  return (
    <div className="mt-2 bg-neutral-900/60 border border-neutral-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="f-display text-sm text-lime-400 tracking-wide">{w.name}</div>
        <div className="f-mono text-[10px] text-neutral-500">{w.duration}</div>
      </div>
      {w.warning && (
        <div className="mb-3 p-2.5 bg-red-500/10 border border-red-500/30 rounded-lg flex gap-2">
          <AlertCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5" />
          <div className="f-mono text-[10px] text-red-300 leading-relaxed">{w.warning}</div>
        </div>
      )}
      <SubSection title="CALENTAMIENTO">
        {w.warmup.map((e, i) => (
          <div key={i} className="flex items-start gap-2 py-1">
            <div className="w-1 h-1 rounded-full bg-neutral-600 mt-2 flex-shrink-0" />
            <div className="flex-1">
              <div className="f-body text-xs text-neutral-200">{e.name}</div>
              <div className="f-mono text-[9px] text-neutral-500">{e.detail}</div>
            </div>
          </div>
        ))}
      </SubSection>
      <SubSection title="EJERCICIOS">
        {w.exercises.map((e, i) => (
          <div key={i} className="py-2 border-b border-neutral-800/50 last:border-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="f-body text-xs font-semibold text-neutral-100">{e.name}</div>
                {e.note && <div className="f-mono text-[9px] text-neutral-500 mt-0.5">{e.note}</div>}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className="f-display text-sm text-lime-400">{e.sets}×{e.reps}</div>
                {e.timer && (
                  <button onClick={() => setActiveTimer({ name: e.name, seconds: e.timer! })}
                    className="flex items-center px-2 py-1 bg-neutral-800 rounded text-[10px] f-mono text-neutral-300">
                    <Play size={10} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </SubSection>
      <SubSection title="ENFRIAMIENTO · ESTIRAMIENTOS">
        {w.cooldown.map((e, i) => (
          <div key={i} className="flex items-start justify-between gap-2 py-1">
            <div className="flex items-start gap-2 flex-1">
              <div className="w-1 h-1 rounded-full bg-neutral-600 mt-2 flex-shrink-0" />
              <div className="flex-1">
                <div className="f-body text-xs text-neutral-200">{e.name}</div>
                <div className="f-mono text-[9px] text-neutral-500">{e.detail}</div>
              </div>
            </div>
            {e.timer && (
              <button onClick={() => setActiveTimer({ name: e.name, seconds: e.timer! })}
                className="flex items-center gap-1 px-2 py-1 bg-neutral-800 rounded text-[10px] f-mono text-neutral-300">
                <Play size={10} />
              </button>
            )}
          </div>
        ))}
      </SubSection>
    </div>
  )
}

function SubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <div className="f-mono text-[9px] text-neutral-500 tracking-widest mb-1.5 pb-1 border-b border-neutral-800">{title}</div>
      {children}
    </div>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="f-mono text-[10px] text-neutral-500 tracking-[0.2em] mb-2 flex items-center gap-2">
      <div className="w-1 h-1 bg-lime-400 rounded-full" />{children}
    </div>
  )
}

function CompletionBar({ pct }: { pct: number }) {
  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
      <div className="flex items-baseline justify-between mb-2">
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest">CUMPLIMIENTO HOY</div>
        <div className={`f-display text-3xl leading-none ${pct === 100 ? 'text-lime-400' : pct >= 50 ? 'text-neutral-200' : 'text-neutral-400'}`}>{pct}%</div>
      </div>
      <div className="h-2 bg-neutral-950 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${pct === 100 ? 'bg-gradient-to-r from-lime-500 to-lime-300' : 'bg-neutral-500'}`}
          style={{ width: `${pct}%`, boxShadow: pct === 100 ? '0 0 12px rgba(163, 230, 53, 0.5)' : 'none' }} />
      </div>
    </div>
  )
}

function TimerModal({ timer, onClose }: { timer: { name: string; seconds: number }; onClose: () => void }) {
  const [seconds, setSeconds] = useState(timer.seconds)
  const [running, setRunning] = useState(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (running && seconds > 0) {
      intervalRef.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            if (navigator.vibrate) navigator.vibrate([200, 100, 200])
            return 0
          }
          return s - 1
        })
      }, 1000)
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [running, seconds])

  const reset = () => { setSeconds(timer.seconds); setRunning(true) }
  const finished = seconds === 0
  const pct = ((timer.seconds - seconds) / timer.seconds) * 100

  return (
    <div className="fixed inset-0 bg-neutral-950/95 backdrop-blur-md z-50 flex items-center justify-center p-5">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8 max-w-sm w-full text-center">
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-2">TIMER</div>
        <div className="f-display text-2xl mb-6">{timer.name}</div>
        <div className="relative w-48 h-48 mx-auto mb-6">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 192 192">
            <circle cx="96" cy="96" r="88" fill="none" stroke="#262626" strokeWidth="6" />
            <circle cx="96" cy="96" r="88" fill="none" stroke={finished ? '#ef4444' : '#a3e635'}
              strokeWidth="6" strokeDasharray={`${2 * Math.PI * 88}`}
              strokeDashoffset={`${2 * Math.PI * 88 * (1 - pct / 100)}`}
              strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`f-display text-6xl ${finished ? 'text-red-400' : 'text-lime-400'}`}>{fmtTime(seconds)}</div>
          </div>
        </div>
        <div className="flex gap-2 justify-center mb-4">
          <button onClick={() => setRunning(r => !r)} disabled={finished}
            className="flex items-center gap-2 px-5 py-3 bg-lime-400 text-neutral-950 rounded-full f-display tracking-wide disabled:opacity-30 active:scale-95">
            {running ? <Pause size={16} /> : <Play size={16} />}{running ? 'PAUSA' : 'CONTINUAR'}
          </button>
          <button onClick={reset} className="p-3 bg-neutral-800 rounded-full text-neutral-300 active:scale-95"><RotateCcw size={16} /></button>
        </div>
        {finished && <div className="f-display text-lg text-lime-400 mb-4">¡COMPLETADO!</div>}
        <button onClick={onClose} className="f-mono text-[10px] tracking-widest text-neutral-500">CERRAR</button>
      </div>
    </div>
  )
}

function RoutineView({ setActiveTimer }: {
  setActiveTimer: (t: { name: string; seconds: number } | null) => void
}) {
  const [sel, setSel] = useState(2)
  const days = [
    { num: 1, name: 'LUN', label: 'Fisio' }, { num: 2, name: 'MAR', label: 'Gym+Nado' },
    { num: 3, name: 'MIÉ', label: 'Fisio' }, { num: 4, name: 'JUE', label: 'Gym+Dorso' },
    { num: 5, name: 'VIE', label: 'Pesaje' }, { num: 6, name: 'SÁB', label: 'Squash' },
    { num: 0, name: 'DOM', label: 'Descanso' },
  ]
  const plan = WEEKLY_PLAN[sel]
  return (
    <div className="space-y-5">
      <div>
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-1">PLAN COMPLETO</div>
        <div className="f-display text-3xl leading-tight">RUTINA</div>
        <div className="f-mono text-[10px] text-neutral-600 mt-1">ADAPTADA · CERVICAL · TÚNEL CARPO · LUMBAR</div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-5 px-5">
        {days.map(d => (
          <button key={d.num} onClick={() => setSel(d.num)}
            className={`flex-shrink-0 px-3 py-2 rounded-lg border ${sel === d.num ? 'bg-lime-400 border-lime-400' : 'bg-neutral-900 border-neutral-800'}`}>
            <div className={`f-display text-lg leading-none ${sel === d.num ? 'text-neutral-950' : 'text-neutral-200'}`}>{d.name}</div>
            <div className={`f-mono text-[8px] mt-0.5 ${sel === d.num ? 'text-neutral-800' : 'text-neutral-600'}`}>{d.label.toUpperCase()}</div>
          </button>
        ))}
      </div>
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
        <div className="f-display text-2xl mb-1">{plan.name}</div>
        <div className="f-mono text-xs text-lime-400 tracking-wider mb-4">{plan.label}</div>
        {plan.type === 'rest' && <div className="text-center py-4"><Moon size={28} className="mx-auto text-neutral-500 mb-2" /><div className="f-body text-sm text-neutral-400">Descanso total</div><div className="f-mono text-[10px] text-neutral-600 mt-1">Solo fisio AM/PM + caminata</div></div>}
        {plan.type === 'light' && <div className="text-center py-4"><Heart size={28} className="mx-auto text-amber-400 mb-2" /><div className="f-body text-sm text-neutral-300">Fisio y recuperación</div><div className="f-mono text-[10px] text-neutral-600 mt-1">Fisio + respiración 4-8 + caminata</div></div>}
        {plan.type === 'weigh' && <div className="text-center py-4"><Scale size={28} className="mx-auto text-amber-400 mb-2" /><div className="f-body text-sm text-neutral-300">Pesaje matutino</div><div className="f-mono text-[10px] text-neutral-600 mt-1">En ayunas, después de orinar, sin ropa</div></div>}
        {plan.tasks.map((task, i) => (
          <div key={i} className="mt-3">
            <div className="f-display text-sm text-lime-400">{task.label}</div>
            <div className="f-mono text-[10px] text-neutral-500 mb-2">{task.sub}</div>
            {task.workoutKey && <WorkoutDetails workoutKey={task.workoutKey} setActiveTimer={setActiveTimer} />}
          </div>
        ))}
      </div>

      <div>
        <SectionLabel>FISIO DIARIO</SectionLabel>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <div className="f-mono text-[10px] text-amber-400 tracking-widest mb-2">MAÑANA · 10 MIN</div>
          <div className="space-y-1.5 mb-4">
            {DAILY_THERAPY.morning.map((t, i) => (
              <div key={i} className="flex items-start justify-between gap-2 py-1.5 border-b border-neutral-800/50 last:border-0">
                <div className="flex-1"><div className="f-body text-xs text-neutral-200">{t.name}</div><div className="f-mono text-[9px] text-neutral-500">{t.detail}</div></div>
                {t.timer && <button onClick={() => setActiveTimer({ name: t.name, seconds: t.timer! })} className="flex items-center gap-1 px-2 py-1 bg-neutral-800 rounded text-[9px] f-mono text-neutral-300"><Play size={10} />{fmtTime(t.timer)}</button>}
              </div>
            ))}
          </div>
          <div className="f-mono text-[10px] text-amber-400 tracking-widest mb-2 mt-4">NOCHE · 20 MIN</div>
          <div className="space-y-1.5">
            {DAILY_THERAPY.evening.map((t, i) => (
              <div key={i} className="flex items-start justify-between gap-2 py-1.5 border-b border-neutral-800/50 last:border-0">
                <div className="flex-1"><div className="f-body text-xs text-neutral-200">{t.name}</div><div className="f-mono text-[9px] text-neutral-500">{t.detail}</div></div>
                {t.timer && <button onClick={() => setActiveTimer({ name: t.name, seconds: t.timer! })} className="flex items-center gap-1 px-2 py-1 bg-neutral-800 rounded text-[9px] f-mono text-neutral-300"><Play size={10} />{fmtTime(t.timer)}</button>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <SectionLabel>REGLAS NO NEGOCIABLES</SectionLabel>
        <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 space-y-2.5">
          {[
            'NUNCA círculos completos de cuello',
            'NUNCA barras en hombros (sentadilla, press militar, remo)',
            'NUNCA mariposa en natación',
            'Muñequeras SIEMPRE al dormir',
            'Si hormigueo aumenta 24h post-entreno, pausar y avisar al fisio',
            'Postura pantalla: altura de ojos, pies apoyados'
          ].map((r, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="w-1 h-1 rounded-full bg-red-400 mt-2 flex-shrink-0" />
              <div className="f-body text-xs text-red-200">{r}</div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>POR QUÉ EL DORSO ES TU MEJOR AMIGO</SectionLabel>
        <div className="bg-sky-500/5 border border-sky-500/20 rounded-xl p-4 space-y-2.5">
          {[
            'Descomprime cervical sin gravedad',
            'Abre túnel del carpo con brazos en extensión',
            'Fortalece romboides y trapecio inferior',
            'Activa nervio vago vía respiración coordinada',
            'Nutre disco C3-C4 con movimiento sin impacto',
            'Reduce cortisol (ansiedad + bruxismo)'
          ].map((b, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="w-1 h-1 rounded-full bg-sky-400 mt-2 flex-shrink-0" />
              <div className="f-body text-xs text-sky-100">{b}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WeekView({ setCurrentDate, state }: {
  currentDate?: Date; setCurrentDate: (d: Date) => void; state: TrackerData
}) {
  const [offset, setOffset] = useState(0)
  const today = new Date()
  const ws = weekStart(today)
  ws.setDate(ws.getDate() + offset * 7)
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return d })
  const label = `${ws.getDate()} ${ws.toLocaleDateString('es-MX', { month: 'short' }).toUpperCase()} – ${days[6].getDate()} ${days[6].toLocaleDateString('es-MX', { month: 'short' }).toUpperCase()}`

  const stats = days.reduce((acc, d) => {
    const check = state.checklist[fmtKey(d)] || {}
    const ids = getAllTaskIds(WEEKLY_PLAN[d.getDay()])
    if (ids.length === 0) return acc
    acc.total += ids.length
    acc.done += ids.filter(id => check[id]).length
    return acc
  }, { done: 0, total: 0 })

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={() => setOffset(o => o - 1)} className="w-10 h-10 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400"><ChevronLeft size={18} /></button>
        <div className="text-center">
          <div className="f-mono text-[10px] text-neutral-500 tracking-widest">SEMANA</div>
          <div className="f-display text-xl">{label}</div>
        </div>
        <button onClick={() => setOffset(o => o + 1)} disabled={offset >= 0} className="w-10 h-10 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 disabled:opacity-30"><ChevronRight size={18} /></button>
      </div>
      <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-800 rounded-xl p-5">
        <div className="flex items-baseline justify-between mb-3">
          <div className="f-mono text-[10px] text-neutral-500 tracking-widest">CUMPLIMIENTO SEMANAL</div>
          <div className={`f-display text-5xl leading-none ${pct === 100 ? 'text-lime-400' : pct >= 70 ? 'text-neutral-100' : pct >= 40 ? 'text-amber-400' : 'text-red-400'}`}>{pct}%</div>
        </div>
        <div className="h-2 bg-neutral-950 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${pct === 100 ? 'bg-gradient-to-r from-lime-500 to-lime-300' : pct >= 70 ? 'bg-neutral-400' : pct >= 40 ? 'bg-amber-400' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="f-mono text-[10px] text-neutral-500 mt-2 tracking-wider">{stats.done} DE {stats.total} TAREAS</div>
      </div>
      <div className="space-y-2">
        {days.map((d, i) => {
          const plan = WEEKLY_PLAN[d.getDay()]
          const check = state.checklist[fmtKey(d)] || {}
          const ids = getAllTaskIds(plan)
          const done = ids.filter(id => check[id]).length
          const dp = ids.length > 0 ? Math.round((done / ids.length) * 100) : 0
          const isToday = fmtKey(today) === fmtKey(d)
          const isFuture = d > today
          return (
            <button key={i} onClick={() => setCurrentDate(d)}
              className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left ${isToday ? 'bg-lime-400/5 border-lime-400/40' : dp === 100 ? 'bg-neutral-900 border-neutral-800' : 'bg-neutral-900/50 border-neutral-800/60'}`}>
              <div className="text-center min-w-[44px]">
                <div className={`f-mono text-[9px] tracking-widest ${isToday ? 'text-lime-400' : 'text-neutral-500'}`}>{plan.short}</div>
                <div className={`f-display text-2xl leading-none ${isToday ? 'text-lime-400' : isFuture ? 'text-neutral-600' : 'text-neutral-200'}`}>{d.getDate()}</div>
              </div>
              <div className="flex-1 min-w-0">
                <div className={`f-display text-sm tracking-wide ${isFuture ? 'text-neutral-500' : 'text-neutral-200'}`}>{plan.label}</div>
                {ids.length > 0 && (
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-1 bg-neutral-950 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${dp === 100 ? 'bg-lime-400' : dp >= 50 ? 'bg-neutral-400' : 'bg-neutral-700'}`} style={{ width: `${dp}%` }} />
                    </div>
                    <div className="f-mono text-[9px] text-neutral-500 min-w-[38px] text-right">{done}/{ids.length}</div>
                  </div>
                )}
              </div>
              {dp === 100 && <Check size={18} className="text-lime-400" strokeWidth={3} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function WeightView({ weights, currentWeight }: { weights: { date: string; weight: number }[]; currentWeight: number }) {
  const sorted = useMemo(() => [...weights].sort((a, b) => parseKey(a.date).getTime() - parseKey(b.date).getTime()), [weights])
  const chartData = sorted.map(w => ({
    date: w.date, peso: w.weight,
    label: parseKey(w.date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })
  }))
  const minW = Math.min(...sorted.map(w => w.weight), GOAL_WEIGHT) - 1
  const maxW = Math.max(...sorted.map(w => w.weight), START_WEIGHT) + 1
  const lost = START_WEIGHT - currentWeight
  const pct = Math.min(100, Math.max(0, (lost / (START_WEIGHT - GOAL_WEIGHT)) * 100))

  return (
    <div className="space-y-5">
      <div>
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-1">TRAYECTO</div>
        <div className="flex items-baseline gap-3">
          <div className="f-display text-6xl leading-none text-neutral-600">{START_WEIGHT}</div>
          <div className="flex-1 relative h-8">
            <div className="absolute inset-x-0 top-1/2 h-0.5 bg-neutral-800" />
            <div className="absolute inset-x-0 top-1/2 h-0.5 bg-lime-400" style={{ width: `${pct}%` }} />
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-lime-400 rounded-full"
              style={{ left: `${pct}%`, boxShadow: '0 0 12px rgba(163, 230, 53, 0.6)' }} />
          </div>
          <div className="f-display text-6xl leading-none text-lime-400">{GOAL_WEIGHT}</div>
        </div>
        <div className="flex justify-between f-mono text-[9px] text-neutral-600 tracking-widest mt-1"><span>INICIO</span><span>META</span></div>
      </div>
      <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-800 rounded-xl p-5 text-center">
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest">PESO ACTUAL</div>
        <div className="f-display text-7xl leading-none my-2" style={{ textShadow: '0 0 30px rgba(163, 230, 53, 0.2)' }}>
          {currentWeight} <span className="text-2xl text-neutral-500">KG</span>
        </div>
        {lost > 0 ? <div className="f-mono text-xs text-lime-400 tracking-wider">▼ {lost.toFixed(1)} KG PERDIDOS</div>
          : lost < 0 ? <div className="f-mono text-xs text-red-400 tracking-wider">▲ {Math.abs(lost).toFixed(1)} KG</div>
            : <div className="f-mono text-xs text-neutral-500 tracking-wider">SIN CAMBIO</div>}
        <div className="f-mono text-[10px] text-neutral-600 mt-1 tracking-wider">{(currentWeight - GOAL_WEIGHT).toFixed(1)} KG PARA LA META</div>
      </div>
      <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-3">EVOLUCIÓN</div>
        {chartData.length < 2 ? (
          <div className="h-40 flex items-center justify-center text-center">
            <div>
              <div className="f-mono text-xs text-neutral-500">REGISTRA PESO CADA VIERNES</div>
              <div className="f-mono text-[10px] text-neutral-600 mt-1">GRÁFICA CON 2+ REGISTROS</div>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <defs>
                <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a3e635" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#a3e635" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={{ fill: '#525252', fontSize: 9, fontFamily: 'Space Mono' }} axisLine={{ stroke: '#262626' }} tickLine={false} />
              <YAxis domain={[minW, maxW]} tick={{ fill: '#525252', fontSize: 10, fontFamily: 'Space Mono' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #262626', borderRadius: '8px', fontFamily: 'Space Mono', fontSize: '11px' }} labelStyle={{ color: '#a3e635' }} />
              <ReferenceLine y={GOAL_WEIGHT} stroke="#a3e635" strokeDasharray="3 3" strokeOpacity={0.5} />
              <Area type="monotone" dataKey="peso" stroke="#a3e635" strokeWidth={2.5} fill="url(#wg)" dot={{ fill: '#a3e635', r: 4 }} activeDot={{ r: 6 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
      <div>
        <SectionLabel>HISTORIAL</SectionLabel>
        <div className="space-y-1">
          {[...sorted].reverse().map((w, i, arr) => {
            const prev = arr[i + 1]
            const delta = prev ? w.weight - prev.weight : 0
            return (
              <div key={w.date} className="flex items-center justify-between py-2.5 px-3 bg-neutral-900/40 rounded-lg">
                <div className="f-mono text-xs text-neutral-500">{parseKey(w.date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                <div className="flex items-center gap-3">
                  {delta !== 0 && <span className={`f-mono text-[10px] ${delta < 0 ? 'text-lime-400' : 'text-red-400'}`}>{delta > 0 ? '+' : ''}{delta.toFixed(1)}</span>}
                  <span className="f-display text-xl">{w.weight} <span className="text-xs text-neutral-500">KG</span></span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function StatsView({ state, streak }: { state: TrackerData; streak: number }) {
  const stats = useMemo(() => {
    let gym = 0, swim = 0, squash = 0, fam = 0, fpm = 0, resp = 0, total = 0, done = 0, perfect = 0, totalDays = 0
    Object.entries(state.checklist).forEach(([k, check]) => {
      const d = parseKey(k)
      const ids = getAllTaskIds(WEEKLY_PLAN[d.getDay()])
      if (ids.length === 0) return
      const doneIds = ids.filter(id => check[id]).length
      total += ids.length; done += doneIds; totalDays++
      if (doneIds === ids.length) perfect++
      if (check['gym_lower'] || check['gym_back']) gym++
      if (check['swim_rec'] || check['swim_back'] || check['swim_long']) swim++
      if (check['squash']) squash++
      if (check['fisio_am']) fam++
      if (check['fisio_pm']) fpm++
      if (check['respiracion']) resp++
    })
    return { gym, swim, squash, fam, fpm, resp, total, done, perfect, totalDays }
  }, [state.checklist])

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0
  const lastWeight = state.weights[state.weights.length - 1]?.weight || START_WEIGHT

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-lime-400/10 via-neutral-900 to-neutral-950 border border-lime-400/20 rounded-xl p-6 text-center">
        <div className="f-mono text-[10px] text-lime-400 tracking-widest mb-2">CUMPLIMIENTO GLOBAL</div>
        <div className="f-display text-8xl leading-none text-lime-400" style={{ textShadow: '0 0 40px rgba(163, 230, 53, 0.4)' }}>{pct}<span className="text-4xl">%</span></div>
        <div className="f-mono text-[10px] text-neutral-500 mt-2 tracking-wider">{stats.done} / {stats.total} TAREAS</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <BigStat icon={<Flame size={20} className={`text-amber-400 ${streak >= 3 ? 'flame-active' : ''}`} />} label="RACHA FISIO" value={streak} sub={streak === 1 ? 'DÍA' : 'DÍAS'} />
        <BigStat icon={<Trophy size={20} className="text-lime-400" />} label="DÍAS PERFECTOS" value={stats.perfect} sub={`DE ${stats.totalDays}`} />
        <BigStat icon={<Heart size={20} className="text-red-400" />} label="FISIO AM" value={stats.fam} sub="SESIONES" />
        <BigStat icon={<Heart size={20} className="text-red-400" />} label="FISIO PM" value={stats.fpm} sub="SESIONES" />
        <BigStat icon={<Wind size={20} className="text-sky-400" />} label="RESPIRACIÓN" value={stats.resp} sub="DÍAS" />
        <BigStat icon={<Dumbbell size={20} className="text-neutral-300" />} label="GYM" value={stats.gym} sub="SESIONES" />
        <BigStat icon={<Waves size={20} className="text-sky-400" />} label="NADO" value={stats.swim} sub="SESIONES" />
        <BigStat icon={<Trophy size={20} className="text-orange-400" />} label="SQUASH" value={stats.squash} sub="PARTIDOS" />
      </div>
      <div className="border-l-2 border-lime-400 pl-4 py-2">
        <div className="f-mono text-[10px] text-neutral-500 tracking-widest mb-1">PRIORIDAD</div>
        <div className="f-display text-lg text-neutral-200 leading-tight">SALUD &gt; ESTÉTICA. LLEGAR SIN SÍNTOMAS.</div>
      </div>
      <div>
        <SectionLabel>CHECKPOINTS</SectionLabel>
        <div className="space-y-2">
          <Checkpoint week={4} target={82} current={lastWeight} />
          <Checkpoint week={8} target={80} current={lastWeight} />
          <Checkpoint week={12} target={79} current={lastWeight} />
          <Checkpoint week={13} target={78} current={lastWeight} final />
        </div>
      </div>
    </div>
  )
}

function BigStat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: number; sub: string }) {
  return (
    <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="f-mono text-[9px] text-neutral-500 tracking-widest">{label}</div>{icon}
      </div>
      <div className="f-display text-4xl leading-none">{value}</div>
      <div className="f-mono text-[9px] text-neutral-600 tracking-wider mt-1">{sub}</div>
    </div>
  )
}

function Checkpoint({ week, target, current, final }: {
  week: number; target: number; current: number; final?: boolean
}) {
  const ws = new Date(START_DATE)
  ws.setDate(ws.getDate() + week * 7)
  const reached = new Date() >= ws
  const hit = current <= target
  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${final ? 'bg-lime-400/5 border-lime-400/30' : 'bg-neutral-900/40 border-neutral-800'}`}>
      <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${reached && hit ? 'bg-lime-400 border-lime-400 text-neutral-950' : reached ? 'border-red-400 text-red-400' : 'border-neutral-700 text-neutral-600'}`}>
        {reached && hit ? <Check size={16} strokeWidth={3} /> : <span className="f-display text-sm">{week}</span>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="f-display text-sm tracking-wide">{final ? 'GRADUACIÓN' : `SEMANA ${week}`}</div>
        <div className="f-mono text-[10px] text-neutral-500 tracking-wider">META: {target} KG · {ws.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }).toUpperCase()}</div>
      </div>
      {reached && <div className={`f-mono text-[10px] tracking-wider ${hit ? 'text-lime-400' : 'text-red-400'}`}>{hit ? 'OK' : `+${(current - target).toFixed(1)}`}</div>}
    </div>
  )
}
