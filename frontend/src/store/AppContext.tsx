import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  AccentPreset,
  CalendarEvent,
  CalendarViewMode,
  CapturedThought,
  ClearDataOptions,
  CountdownItem,
  DateMicroIconId,
  DayMarker,
  EventTone,
  FocusMode,
  FocusRating,
  FocusSession,
  NavSection,
  SoundPreset,
  StorageInfo,
  TagItem,
  TaskItem,
  TaskList,
  ToastItem,
  UiState,
  UserPreferences,
} from '../types'
import {
  ALL_TAGS,
  INITIAL_COUNTDOWNS,
  INITIAL_DAY_MARKERS,
  INITIAL_EVENTS,
  INITIAL_FOCUS_SESSIONS,
  INITIAL_LISTS,
  INITIAL_TASKS,
} from '../data/seedData'
import { getCurrentTimeMinutes, getTodayStr } from '../utils/dateUtils'
import { playFocusChime } from '../utils/sound'
import {
  BackupPayload,
  BootstrapResponse,
  apiClearAllData,
  apiDeleteDayMarker,
  apiDeleteEvent,
  apiDeleteList,
  apiDeleteTag,
  apiDeleteTask,
  apiDeleteThought,
  apiExportBackup,
  apiGetStorageInfo,
  apiImportBackup,
  apiOpenDataDir,
  apiOpenExternalUrl,
  apiReorderTasks,
  apiResetDemoData,
  apiSavePreferences,
  apiUpsertDayMarker,
  apiUpsertEvent,
  apiUpsertFocusSession,
  apiUpsertList,
  apiUpsertTag,
  apiUpsertTask,
  apiUpsertThought,
  fetchBootstrap,
} from '../api/client'

export type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak'
export type { CapturedThought }

export interface FocusState {
  mode: FocusMode
  pomodoroPhase: PomodoroPhase
  isRunning: boolean
  secondsLeft: number
  elapsedSeconds: number
  targetMinutes: number
  targetSeconds: number
  round: number
  totalRounds: number
  linkedTitle: string
  linkedTag: string
  linkedTaskId?: string
  linkedEventId?: string
  linkedCountdownId?: string
  mapToTimeline: boolean
  soundPreset: SoundPreset
}

export interface PendingSettlement {
  durationMinutes: number
  elapsedSeconds: number
  title: string
  tag: string
  mode: FocusMode
  linkedTaskId?: string
  linkedEventId?: string
  linkedCountdownId?: string
  mapToTimeline: boolean
}

interface AppContextValue {
  // Real-time Windows system clock
  todayStr: string
  currentTimeMinutes: number

  // Backend & local storage status
  isHydrating: boolean
  backendConnected: boolean
  storageInfo: StorageInfo | null
  refreshStorageInfo: () => Promise<void>
  openDataFolder: () => Promise<void>
  openExternalUrl: (url: string) => Promise<void>

  theme: 'light' | 'dark'
  setTheme: (theme: 'light' | 'dark', origin?: { x: number; y: number }) => void
  toggleTheme: (origin?: { x: number; y: number }) => void

  activeNav: NavSection
  setActiveNav: (nav: NavSection) => void

  // Calendar global state
  calendarView: CalendarViewMode
  setCalendarView: (view: CalendarViewMode) => void
  calendarAnchorDate: string
  setCalendarAnchorDate: (date: string) => void
  showLunar: boolean
  setShowLunar: (v: boolean) => void
  showHolidays: boolean
  setShowHolidays: (v: boolean) => void
  showFocusMapping: boolean
  setShowFocusMapping: (v: boolean) => void

  // Data collections
  lists: TaskList[]
  tags: TagItem[]
  tasks: TaskItem[]
  events: CalendarEvent[]
  countdowns: CountdownItem[]
  dayMarkers: DayMarker[]
  focusSessions: FocusSession[]

  // List & Tag actions
  addList: (name: string, color: string) => void
  updateList: (id: string, patch: Partial<Omit<TaskList, 'id'>>) => void
  deleteList: (id: string) => void
  addTag: (name: string, color?: string) => TagItem | null
  deleteTag: (idOrName: string) => void

  // Task actions
  addTask: (task: Omit<TaskItem, 'id' | 'order'>) => TaskItem
  updateTask: (id: string, patch: Partial<TaskItem>) => void
  toggleTaskComplete: (id: string) => void
  deleteTask: (id: string) => void
  restoreTask: (id: string) => void
  permanentDeleteTask: (id: string) => void
  reorderTasks: (sourceId: string, targetId: string) => void
  toggleSubtask: (taskId: string, subtaskId: string) => void
  addSubtask: (taskId: string, title: string) => void
  deleteSubtask: (taskId: string, subtaskId: string) => void

  // Event actions
  addEvent: (ev: Omit<CalendarEvent, 'id'>) => CalendarEvent
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void
  deleteEvent: (id: string) => void
  toggleEventComplete: (id: string) => void
  bindTaskToEvent: (taskId: string, eventId: string) => void
  unbindTaskFromEvent: (eventId: string) => void
  getSharedFocusMinutes: (opts: { taskId?: string; eventId?: string }) => number
  timeboxTaskToEvent: (taskId: string, date: string, startMinutes: number, duration?: number) => CalendarEvent | null

  // Day markers
  setDayMarker: (date: string, icon: DateMicroIconId, label: string) => void
  removeDayMarker: (date: string) => void

  // Countdowns
  addCountdown: (item: Omit<CountdownItem, 'id'>) => void
  updateCountdown: (id: string, patch: Partial<CountdownItem>) => void
  deleteCountdown: (id: string) => void

  // Focus Timer & Sessions (live focus state is isolated in useFocusTimer() to prevent 1s app-wide re-renders)
  setFocusMode: (mode: FocusMode) => void
  setPomodoroPhase: (phase: PomodoroPhase) => void
  setFocusTargetMinutes: (mins: number) => void
  setFocusTargetSeconds: (secs: number) => void
  toggleFocusRunning: () => void
  ensureFocusRunning: () => void
  capturedThoughts: CapturedThought[]
  addCapturedThought: (text: string) => void
  removeCapturedThought: (id: string) => void
  convertThoughtToTask: (id: string) => void
  startFocusForItem: (payload: {
    title: string
    tag: string
    taskId?: string
    eventId?: string
    countdownId?: string
    minutes?: number
    navigate?: boolean
  }) => void
  selectFocusTarget: (payload: {
    title: string
    tag: string
    taskId?: string
    eventId?: string
    minutes?: number
  }) => void
  clearFocusTarget: () => void
  setFocusFreeTag: (tag: string) => void
  requestEndFocusSession: () => void
  resetFocusTimer: () => void
  setFocusMapToTimeline: (v: boolean) => void
  setFocusSoundPreset: (p: SoundPreset) => void
  pendingSettlement: PendingSettlement | null
  confirmSettlement: (rating: FocusRating, notes: string) => void
  dismissSettlement: () => void
  addManualFocusSession: (session: Omit<FocusSession, 'id'>) => void

  // Overlays & Desktop Shell
  showFloatingCapsule: boolean
  setShowFloatingCapsule: (v: boolean) => void
  zenMode: boolean
  setZenMode: (v: boolean) => void
  showSettings: boolean
  setShowSettings: (v: boolean) => void
  showYesterdayTriage: boolean
  setShowYesterdayTriage: (v: boolean) => void
  showOnboarding: boolean
  setShowOnboarding: (v: boolean) => void
  onboardingCompleted: boolean
  completeOnboarding: (opts?: { startBlank?: boolean }) => Promise<void>

  // User Preferences & Local Data Management
  preferences: UserPreferences
  updatePreferences: (patch: Partial<UserPreferences>) => void
  exportBackupJson: () => Promise<void>
  importBackupJson: (rawJson: string) => Promise<boolean>
  resetDemoData: () => Promise<void>
  clearAllData: (options?: ClearDataOptions, meta?: { silent?: boolean }) => Promise<void>

  // Toasts
  toasts: ToastItem[]
  pushToast: (message: string, undo?: { label: string; onUndo: () => void }) => void
  dismissToast: (id: string) => void
}

const PREFS_STORAGE_KEY = 'fstempo_user_preferences'

export const DEFAULT_PREFERENCES: UserPreferences = {
  accentPreset: 'indigo',
  uiDensity: 'comfortable',
  fontFamily: 'sans',
  fontSize: 'md',
  smoothMotion: true,
  weekStartsOn: 'monday',
  timelineStartHour: 7,
  timelineEndHour: 22,
  defaultTaskPriority: 'none',
  defaultTaskListId: 'list-inbox',
  pomodoroFocusMins: 25,
  pomodoroShortBreakMins: 5,
  pomodoroLongBreakMins: 15,
  autoStartBreak: false,
  soundVolume: 70,
  dndDuringFocus: true,
  morningBroadcast: true,
  morningBroadcastTime: '08:00',
  eveningBroadcast: true,
  eveningBroadcastTime: '21:30',
}

const DEFAULT_TAG_COLORS: Record<string, string> = {
  数学: '#3B62C4',
  英语: '#D69038',
  专业课: '#7C58CC',
  政治: '#D65B57',
  错题复盘: '#2A8A74',
  重要节点: '#269464',
  复盘: '#2A8A74',
}

const INITIAL_TAG_ITEMS: TagItem[] = ALL_TAGS.map((name, idx) => ({
  id: `tag-seed-${idx + 1}`,
  name,
  color: DEFAULT_TAG_COLORS[name] || '#5A82DF',
}))

function normalizeEventTags(ev: CalendarEvent): CalendarEvent {
  const cleaned = (ev.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t, i, arr) => arr.indexOf(t) === i)
  if (cleaned.length === 0 && ev.tag && ev.tag.trim()) {
    cleaned.push(ev.tag.trim())
  }
  return {
    ...ev,
    tags: cleaned,
    tag: cleaned[0] || '',
  }
}

const ACCENT_PALETTES: Record<
  AccentPreset,
  {
    light: { main: string; hover: string; active: string; soft: string; border: string }
    dark: { main: string; hover: string; active: string; soft: string; border: string }
  }
> = {
  indigo: {
    light: {
      main: '#3b62c4',
      hover: '#3053ad',
      active: '#274594',
      soft: 'rgba(59, 98, 196, 0.11)',
      border: 'rgba(59, 98, 196, 0.30)',
    },
    dark: {
      main: '#5e84e8',
      hover: '#7194ef',
      active: '#4c72d8',
      soft: 'rgba(94, 132, 232, 0.16)',
      border: 'rgba(94, 132, 232, 0.36)',
    },
  },
  emerald: {
    light: {
      main: '#1f8a5b',
      hover: '#19754c',
      active: '#14603e',
      soft: 'rgba(31, 138, 91, 0.11)',
      border: 'rgba(31, 138, 91, 0.30)',
    },
    dark: {
      main: '#42bf86',
      hover: '#55cf97',
      active: '#32a872',
      soft: 'rgba(66, 191, 134, 0.16)',
      border: 'rgba(66, 191, 134, 0.36)',
    },
  },
  violet: {
    light: {
      main: '#6d4ec4',
      hover: '#5d3fb2',
      active: '#4e339c',
      soft: 'rgba(109, 78, 196, 0.11)',
      border: 'rgba(109, 78, 196, 0.30)',
    },
    dark: {
      main: '#977ae8',
      hover: '#a990f0',
      active: '#8364db',
      soft: 'rgba(151, 122, 232, 0.16)',
      border: 'rgba(151, 122, 232, 0.36)',
    },
  },
  amber: {
    light: {
      main: '#b87222',
      hover: '#9f6019',
      active: '#874f12',
      soft: 'rgba(184, 114, 34, 0.12)',
      border: 'rgba(184, 114, 34, 0.32)',
    },
    dark: {
      main: '#e09d49',
      hover: '#ebad5f',
      active: '#cf8b36',
      soft: 'rgba(224, 157, 73, 0.16)',
      border: 'rgba(224, 157, 73, 0.36)',
    },
  },
  slate: {
    light: {
      main: '#475569',
      hover: '#334155',
      active: '#1e293b',
      soft: 'rgba(71, 85, 105, 0.11)',
      border: 'rgba(71, 85, 105, 0.28)',
    },
    dark: {
      main: '#94a3b8',
      hover: '#cbd5e1',
      active: '#64748b',
      soft: 'rgba(148, 163, 184, 0.16)',
      border: 'rgba(148, 163, 184, 0.34)',
    },
  },
}

const AppContext = createContext<AppContextValue | null>(null)
const FocusTimerContext = createContext<FocusState | null>(null)

function applyThemeAndPrefsToDom(theme: 'light' | 'dark', prefs: UserPreferences): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') root.classList.add('dark')
  else root.classList.remove('dark')

  const palette = (ACCENT_PALETTES[prefs.accentPreset] || ACCENT_PALETTES.indigo)[theme]
  root.style.setProperty('--accent', palette.main)
  root.style.setProperty('--accent-hover', palette.hover)
  root.style.setProperty('--accent-active', palette.active)
  root.style.setProperty('--accent-soft', palette.soft)
  root.style.setProperty('--accent-border', palette.border)
  root.setAttribute('data-density', prefs.uiDensity || 'comfortable')
  root.setAttribute('data-font-family', prefs.fontFamily || 'sans')
  root.setAttribute('data-font-size', prefs.fontSize || 'md')
  root.setAttribute('data-motion', prefs.smoothMotion === false ? 'reduced' : 'smooth')
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function tagToTone(tag: string): EventTone {
  switch (tag) {
    case '数学':
      return 'indigo'
    case '重要节点':
      return 'emerald'
    case '专业课':
      return 'violet'
    case '政治':
      return 'rose'
    case '英语':
      return 'amber'
    case '复盘':
    case '错题复盘':
      return 'teal'
    default:
      return 'sand'
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Real-time Windows PC system clock
  const [todayStr, setTodayStr] = useState<string>(() => getTodayStr())
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState<number>(() => getCurrentTimeMinutes())

  useEffect(() => {
    const syncClock = () => {
      const nextDate = getTodayStr()
      const nextMin = getCurrentTimeMinutes()
      setTodayStr((prev) => (prev === nextDate ? prev : nextDate))
      setCurrentTimeMinutes((prev) => (prev === nextMin ? prev : nextMin))
    }
    syncClock()
    const timer = window.setInterval(syncClock, 15000)
    window.addEventListener('focus', syncClock)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', syncClock)
    }
  }, [])

  const [isHydrating, setIsHydrating] = useState(true)
  const [backendConnected, setBackendConnected] = useState(false)
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null)

  const [theme, setThemeState] = useState<'light' | 'dark'>('light')
  const [activeNav, setActiveNavState] = useState<NavSection>('today')
  const [calendarView, setCalendarViewState] = useState<CalendarViewMode>('week')
  const [calendarAnchorDate, setCalendarAnchorDate] = useState<string>(() => getTodayStr())
  const [showLunar, setShowLunarState] = useState(true)
  const [showHolidays, setShowHolidaysState] = useState(true)
  const [showFocusMapping, setShowFocusMappingState] = useState(true)

  const [lists, setLists] = useState<TaskList[]>(INITIAL_LISTS)
  const [tags, setTags] = useState<TagItem[]>(INITIAL_TAG_ITEMS)
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS)
  const [events, setEvents] = useState<CalendarEvent[]>(() => INITIAL_EVENTS.map(normalizeEventTags))
  const [countdowns, setCountdowns] = useState<CountdownItem[]>(INITIAL_COUNTDOWNS)
  const [dayMarkers, setDayMarkers] = useState<DayMarker[]>(INITIAL_DAY_MARKERS)
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>(INITIAL_FOCUS_SESSIONS)

  const [showFloatingCapsule, setShowFloatingCapsule] = useState(false)
  const [zenMode, setZenMode] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showYesterdayTriage, setShowYesterdayTriage] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [onboardingCompleted, setOnboardingCompleted] = useState(true)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [pendingSettlement, setPendingSettlement] = useState<PendingSettlement | null>(null)
  const [capturedThoughts, setCapturedThoughts] = useState<CapturedThought[]>([])
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    if (typeof window === 'undefined') return DEFAULT_PREFERENCES
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
      if (!raw) return DEFAULT_PREFERENCES
      return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
    } catch {
      return DEFAULT_PREFERENCES
    }
  })

  const [focus, setFocus] = useState<FocusState>({
    mode: 'pomodoro',
    pomodoroPhase: 'focus',
    isRunning: false,
    secondsLeft: 25 * 60,
    elapsedSeconds: 0,
    targetMinutes: 25,
    targetSeconds: 25 * 60,
    round: 1,
    totalRounds: 4,
    linkedTitle: '',
    linkedTag: '自由专注',
    linkedTaskId: undefined,
    linkedEventId: undefined,
    linkedCountdownId: undefined,
    mapToTimeline: true,
    soundPreset: 'crisp',
  })

  // Mutable refs so async sync callbacks always see fresh state without stale closures
  const backendConnectedRef = useRef(backendConnected)
  backendConnectedRef.current = backendConnected
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks
  const eventsRef = useRef(events)
  eventsRef.current = events
  const tagsRef = useRef(tags)
  tagsRef.current = tags
  const listsRef = useRef(lists)
  listsRef.current = lists
  const preferencesRef = useRef(preferences)
  preferencesRef.current = preferences
  const uiStateRef = useRef<UiState>({
    theme,
    showLunar,
    showHolidays,
    showFocusMapping,
    activeNav,
    calendarView,
    onboardingCompleted,
  })
  uiStateRef.current = {
    theme,
    showLunar,
    showHolidays,
    showFocusMapping,
    activeNav,
    calendarView,
    onboardingCompleted,
  }

  const syncCall = useCallback((fn: () => Promise<unknown>) => {
    if (!backendConnectedRef.current) return
    void fn().catch((err) => {
      console.warn('[FSTempo] 本地数据保存同步异常:', err)
    })
  }, [])

  const applyBootstrap = useCallback((data: BootstrapResponse, isInitialMount = false) => {
    if (Array.isArray(data.lists)) setLists(data.lists)
    if (Array.isArray(data.tags)) setTags(data.tags)
    if (Array.isArray(data.tasks)) setTasks(data.tasks)
    if (Array.isArray(data.events)) setEvents(data.events.map(normalizeEventTags))
    if (Array.isArray(data.focusSessions)) setFocusSessions(data.focusSessions)
    if (Array.isArray(data.dayMarkers)) setDayMarkers(data.dayMarkers)
    if (Array.isArray(data.capturedThoughts)) setCapturedThoughts(data.capturedThoughts)

    if (data.preferences && typeof data.preferences === 'object') {
      const mergedPrefs: UserPreferences = { ...DEFAULT_PREFERENCES, ...data.preferences }
      setPreferences(mergedPrefs)
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(mergedPrefs))
      }
    }

    if (data.uiState && typeof data.uiState === 'object') {
      if (data.uiState.theme === 'light' || data.uiState.theme === 'dark') {
        setThemeState(data.uiState.theme)
      }
      if (typeof data.uiState.showLunar === 'boolean') setShowLunarState(data.uiState.showLunar)
      if (typeof data.uiState.showHolidays === 'boolean') {
        setShowHolidaysState(data.uiState.showHolidays)
      }
      if (typeof data.uiState.showFocusMapping === 'boolean') {
        setShowFocusMappingState(data.uiState.showFocusMapping)
      }
      if (data.uiState.activeNav) setActiveNavState(data.uiState.activeNav)
      if (data.uiState.calendarView) setCalendarViewState(data.uiState.calendarView)
      if (isInitialMount) {
        const done = Boolean(data.uiState.onboardingCompleted)
        setOnboardingCompleted(done)
        if (!done) {
          setShowOnboarding(true)
        }
      }
    }

    if (data.storage) {
      setStorageInfo(data.storage)
    }
  }, [])

  // Hydrate from local embedded .NET backend on mount
  useEffect(() => {
    let cancelled = false
    setIsHydrating(true)
    fetchBootstrap()
      .then((data) => {
        if (cancelled) return
        setBackendConnected(true)
        backendConnectedRef.current = true
        applyBootstrap(data, true)
      })
      .catch(() => {
        if (cancelled) return
        setBackendConnected(false)
        backendConnectedRef.current = false
        if (typeof window !== 'undefined' && !window.localStorage.getItem('fstempo_onboarding_done')) {
          setOnboardingCompleted(false)
          setShowOnboarding(true)
        }
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false)
      })
    return () => {
      cancelled = true
    }
  }, [applyBootstrap])

  // Apply theme class, accent palette tokens, font family/size, motion, and density to html
  useEffect(() => {
    applyThemeAndPrefsToDom(theme, preferences)
  }, [
    theme,
    preferences.accentPreset,
    preferences.uiDensity,
    preferences.fontFamily,
    preferences.fontSize,
    preferences.smoothMotion,
  ])

  // Toast helpers
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback(
    (message: string, undo?: { label: string; onUndo: () => void }) => {
      const id = uid('toast')
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, undoLabel: undo?.label, onUndo: undo?.onUndo },
      ])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 5000)
    },
    [],
  )

  const refreshStorageInfo = useCallback(async () => {
    try {
      const info = await apiGetStorageInfo()
      if (info) {
        setStorageInfo(info)
        setBackendConnected(true)
        backendConnectedRef.current = true
      }
    } catch {
      // ignore if offline preview
    }
  }, [])

  const openDataFolder = useCallback(async () => {
    if (!backendConnectedRef.current) {
      pushToast('请在桌面客户端中使用“打开数据文件夹”功能')
      return
    }
    try {
      await apiOpenDataDir()
    } catch {
      pushToast('无法打开数据文件夹，请确认软件目录权限正常')
    }
  }, [pushToast])

  const openExternalUrl = useCallback(async (url: string) => {
    if (backendConnectedRef.current) {
      try {
        await apiOpenExternalUrl(url)
        return
      } catch {
        // fallback to window.open
      }
    }
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }, [])

  const persistUiPatch = useCallback(
    (patch: Partial<UiState>) => {
      const nextUi: UiState = { ...uiStateRef.current, ...patch }
      uiStateRef.current = nextUi
      syncCall(() => apiSavePreferences(preferencesRef.current, nextUi))
    },
    [syncCall],
  )

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch }
        preferencesRef.current = next
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next))
        }
        syncCall(() => apiSavePreferences(next, uiStateRef.current))
        return next
      })
    },
    [syncCall],
  )

  const setTheme = useCallback(
    (next: 'light' | 'dark', origin?: { x: number; y: number }) => {
      if (next === uiStateRef.current.theme) return

      const canViewTransition =
        typeof document !== 'undefined' &&
        typeof window !== 'undefined' &&
        preferencesRef.current.smoothMotion !== false &&
        'startViewTransition' in document &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (!canViewTransition) {
        setThemeState(next)
        persistUiPatch({ theme: next })
        return
      }

      const x = origin?.x ?? window.innerWidth / 2
      const y = origin?.y ?? window.innerHeight / 2
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      )

      const startViewTransition = (
        document as Document & {
          startViewTransition: (cb: () => void) => { ready: Promise<void> }
        }
      ).startViewTransition.bind(document)

      const transition = startViewTransition(() => {
        flushSync(() => {
          setThemeState(next)
        })
        applyThemeAndPrefsToDom(next, preferencesRef.current)
      })

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 460,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          )
        })
        .catch(() => {
          // Fallback silently if transition is skipped
        })

      persistUiPatch({ theme: next })
    },
    [persistUiPatch],
  )

  const toggleTheme = useCallback(
    (origin?: { x: number; y: number }) => {
      const next = uiStateRef.current.theme === 'light' ? 'dark' : 'light'
      setTheme(next, origin)
    },
    [setTheme],
  )

  const setActiveNav = useCallback(
    (nav: NavSection) => {
      setActiveNavState(nav)
      persistUiPatch({ activeNav: nav })
    },
    [persistUiPatch],
  )

  const setCalendarView = useCallback(
    (view: CalendarViewMode) => {
      setCalendarViewState(view)
      persistUiPatch({ calendarView: view })
    },
    [persistUiPatch],
  )

  const setShowLunar = useCallback(
    (v: boolean) => {
      setShowLunarState(v)
      persistUiPatch({ showLunar: v })
    },
    [persistUiPatch],
  )

  const setShowHolidays = useCallback(
    (v: boolean) => {
      setShowHolidaysState(v)
      persistUiPatch({ showHolidays: v })
    },
    [persistUiPatch],
  )

  const setShowFocusMapping = useCallback(
    (v: boolean) => {
      setShowFocusMappingState(v)
      persistUiPatch({ showFocusMapping: v })
    },
    [persistUiPatch],
  )

  // Live timer ticker
  const focusRef = useRef(focus)
  focusRef.current = focus

  useEffect(() => {
    if (!focus.isRunning) return
    const timer = window.setInterval(() => {
      setFocus((prev) => {
        if (!prev.isRunning) return prev
        if (prev.mode === 'countup') {
          return { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
        }
        if (prev.secondsLeft <= 1) {
          playFocusChime(prev.soundPreset, preferencesRef.current.soundVolume)
          const actualSeconds = Math.max(1, prev.elapsedSeconds + 1)
          const durationMinutes = Math.max(1, Math.round(actualSeconds / 60))
          const resolvedTitle =
            prev.linkedTitle ||
            (prev.linkedTag && prev.linkedTag !== '自由专注'
              ? `${prev.linkedTag}专注`
              : '自由专注')
          setPendingSettlement({
            durationMinutes,
            elapsedSeconds: actualSeconds,
            title: resolvedTitle,
            tag: prev.linkedTag || '自由专注',
            mode: prev.mode,
            linkedTaskId: prev.linkedTaskId,
            linkedEventId: prev.linkedEventId,
            linkedCountdownId: prev.linkedCountdownId,
            mapToTimeline: prev.mapToTimeline,
          })
          return {
            ...prev,
            isRunning: false,
            secondsLeft: prev.targetSeconds,
            elapsedSeconds: 0,
          }
        }
        return {
          ...prev,
          secondsLeft: prev.secondsLeft - 1,
          elapsedSeconds: prev.elapsedSeconds + 1,
        }
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [focus.isRunning])

  // List & Tag actions
  const addList = useCallback(
    (name: string, color: string) => {
      const trimmed = name.trim()
      if (!trimmed) return
      const created: TaskList = { id: uid('list'), name: trimmed, color }
      setLists((prev) => [...prev, created])
      syncCall(() => apiUpsertList(created))
      pushToast(`已创建分组「${trimmed}」`)
    },
    [pushToast, syncCall],
  )

  const updateList = useCallback(
    (id: string, patch: Partial<Omit<TaskList, 'id'>>) => {
      let updated: TaskList | null = null
      setLists((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l
          updated = { ...l, ...patch }
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertList(toSave))
      }
    },
    [syncCall],
  )

  const deleteList = useCallback(
    (id: string) => {
      const target = listsRef.current.find((l) => l.id === id)
      if (!target) return
      setLists((prev) => prev.filter((l) => l.id !== id))
      setTasks((prev) =>
        prev.map((t) => (t.listId === id ? { ...t, listId: '' } : t)),
      )
      syncCall(() => apiDeleteList(id))
      pushToast(`已删除分组「${target.name}」`)
    },
    [pushToast, syncCall],
  )

  const addTag = useCallback(
    (name: string, color?: string): TagItem | null => {
      const trimmed = name.trim().replace(/^#+/, '')
      if (!trimmed) return null
      const existing = tagsRef.current.find((t) => t.name === trimmed)
      if (existing) return existing
      const palette = ['#3B62C4', '#7C58CC', '#2A8A74', '#D69038', '#D65B57', '#269464', '#5F7294']
      const pickedColor =
        color ||
        DEFAULT_TAG_COLORS[trimmed] ||
        palette[tagsRef.current.length % palette.length]
      const created: TagItem = { id: uid('tag'), name: trimmed, color: pickedColor }
      setTags((prev) => [...prev, created])
      syncCall(() => apiUpsertTag(created))
      return created
    },
    [syncCall],
  )

  const deleteTag = useCallback(
    (idOrName: string) => {
      const target = tagsRef.current.find((t) => t.id === idOrName || t.name === idOrName)
      const nameToStrip = target?.name ?? idOrName
      const keyToDelete = target?.id ?? idOrName
      setTags((prev) => prev.filter((t) => t.id !== keyToDelete && t.name !== nameToStrip))
      setTasks((prev) =>
        prev.map((task) =>
          task.tags.includes(nameToStrip)
            ? { ...task, tags: task.tags.filter((x) => x !== nameToStrip) }
            : task,
        ),
      )
      setEvents((prev) =>
        prev.map((ev) => {
          const curTags = ev.tags ?? (ev.tag ? [ev.tag] : [])
          if (!curTags.includes(nameToStrip) && ev.tag !== nameToStrip) return ev
          const nextTags = curTags.filter((x) => x !== nameToStrip)
          return { ...ev, tags: nextTags, tag: nextTags[0] || '' }
        }),
      )
      syncCall(() => apiDeleteTag(keyToDelete))
      if (target) {
        pushToast(`已删除标签「#${target.name}」`)
      }
    },
    [pushToast, syncCall],
  )

  // Task actions
  const addTask = useCallback(
    (task: Omit<TaskItem, 'id' | 'order'>) => {
      const minOrder = tasksRef.current.reduce((acc, t) => Math.min(acc, t.order), 0)
      const newTask: TaskItem = {
        ...task,
        id: uid('task'),
        order: minOrder - 1,
      }
      setTasks((prev) => [newTask, ...prev])
      syncCall(() => apiUpsertTask(newTask))
      return newTask
    },
    [syncCall],
  )

  const updateTask = useCallback(
    (id: string, patch: Partial<TaskItem>) => {
      let updated: TaskItem | null = null
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          updated = { ...t, ...patch }
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertTask(toSave))
      }
    },
    [syncCall],
  )

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const target = tasksRef.current.find((t) => t.id === id)
      if (!target) return
      const nextCompleted = !target.completed
      const updatedTask: TaskItem = { ...target, completed: nextCompleted }
      const affectedEvents = eventsRef.current
        .filter((ev) => ev.linkedTaskId === id)
        .map((ev) => ({ ...ev, completed: nextCompleted }))

      setTasks((prev) => prev.map((t) => (t.id === id ? updatedTask : t)))
      setEvents((prev) =>
        prev.map((ev) => (ev.linkedTaskId === id ? { ...ev, completed: nextCompleted } : ev)),
      )
      syncCall(() => apiUpsertTask(updatedTask))
      affectedEvents.forEach((ev) => syncCall(() => apiUpsertEvent(ev)))

      if (nextCompleted) {
        pushToast(`已完成「${target.title}」`, {
          label: '撤销',
          onUndo: () => {
            const revertedTask: TaskItem = { ...updatedTask, completed: false }
            const revertedEvents = affectedEvents.map((ev) => ({ ...ev, completed: false }))
            setTasks((prev) => prev.map((t) => (t.id === id ? revertedTask : t)))
            setEvents((prev) =>
              prev.map((ev) => (ev.linkedTaskId === id ? { ...ev, completed: false } : ev)),
            )
            syncCall(() => apiUpsertTask(revertedTask))
            revertedEvents.forEach((ev) => syncCall(() => apiUpsertEvent(ev)))
          },
        })
      }
    },
    [pushToast, syncCall],
  )

  const deleteTask = useCallback(
    (id: string) => {
      const target = tasksRef.current.find((t) => t.id === id)
      if (!target) return
      const deletedTask: TaskItem = { ...target, deleted: true }
      setTasks((prev) => prev.map((t) => (t.id === id ? deletedTask : t)))
      syncCall(() => apiUpsertTask(deletedTask))
      pushToast(`已移至回收站「${target.title}」`, {
        label: '撤销',
        onUndo: () => {
          const restoredTask: TaskItem = { ...target, deleted: false }
          setTasks((prev) => prev.map((t) => (t.id === id ? restoredTask : t)))
          syncCall(() => apiUpsertTask(restoredTask))
        },
      })
    },
    [pushToast, syncCall],
  )

  const restoreTask = useCallback(
    (id: string) => {
      const target = tasksRef.current.find((t) => t.id === id)
      if (!target) return
      const restored: TaskItem = { ...target, deleted: false }
      setTasks((prev) => prev.map((t) => (t.id === id ? restored : t)))
      syncCall(() => apiUpsertTask(restored))
      pushToast('已从回收站恢复待办')
    },
    [pushToast, syncCall],
  )

  const permanentDeleteTask = useCallback(
    (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id))
      syncCall(() => apiDeleteTask(id))
      pushToast('已彻底删除该待办')
    },
    [pushToast, syncCall],
  )

  const reorderTasks = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return
      let nextOrders: { id: string; order: number }[] | null = null
      setTasks((prev) => {
        const list = [...prev]
        const srcIdx = list.findIndex((t) => t.id === sourceId)
        const dstIdx = list.findIndex((t) => t.id === targetId)
        if (srcIdx === -1 || dstIdx === -1) return prev
        const [moved] = list.splice(srcIdx, 1)
        list.splice(dstIdx, 0, moved)
        const reordered = list.map((item, idx) => ({ ...item, order: idx }))
        nextOrders = reordered.map((item) => ({ id: item.id, order: item.order }))
        return reordered
      })
      if (nextOrders) {
        const ordersPayload = nextOrders
        syncCall(() => apiReorderTasks(ordersPayload))
      }
    },
    [syncCall],
  )

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      let updated: TaskItem | null = null
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t
          updated = {
            ...t,
            subtasks: t.subtasks.map((st) =>
              st.id === subtaskId ? { ...st, completed: !st.completed } : st,
            ),
          }
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertTask(toSave))
      }
    },
    [syncCall],
  )

  const addSubtask = useCallback(
    (taskId: string, title: string) => {
      const trimmed = title.trim()
      if (!trimmed) return
      let updated: TaskItem | null = null
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t
          updated = {
            ...t,
            subtasks: [...t.subtasks, { id: uid('st'), title: trimmed, completed: false }],
          }
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertTask(toSave))
      }
    },
    [syncCall],
  )

  const deleteSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      let updated: TaskItem | null = null
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t
          updated = {
            ...t,
            subtasks: t.subtasks.filter((st) => st.id !== subtaskId),
          }
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertTask(toSave))
      }
    },
    [syncCall],
  )

  // Event actions
  const addEvent = useCallback(
    (ev: Omit<CalendarEvent, 'id'>) => {
      const created = normalizeEventTags({ ...ev, id: uid('ev') })
      setEvents((prev) => [...prev, created])
      syncCall(() => apiUpsertEvent(created))
      return created
    },
    [syncCall],
  )

  const updateEvent = useCallback(
    (id: string, patch: Partial<CalendarEvent>) => {
      let updated: CalendarEvent | null = null
      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== id) return e
          const merged = { ...e, ...patch }
          if (patch.tags !== undefined) {
            merged.tag = patch.tags[0] || ''
          } else if (patch.tag !== undefined) {
            merged.tags = patch.tag.trim() ? [patch.tag.trim()] : []
          }
          updated = normalizeEventTags(merged)
          return updated
        }),
      )
      if (updated) {
        const toSave = updated
        syncCall(() => apiUpsertEvent(toSave))
      }
    },
    [syncCall],
  )

  const deleteEvent = useCallback(
    (id: string) => {
      const target = eventsRef.current.find((e) => e.id === id)
      if (!target) return
      setEvents((prev) => prev.filter((e) => e.id !== id))
      syncCall(() => apiDeleteEvent(id))
      pushToast(`已删除日程「${target.title}」`, {
        label: '撤销',
        onUndo: () => {
          setEvents((prev) => [...prev, target])
          syncCall(() => apiUpsertEvent(target))
        },
      })
    },
    [pushToast, syncCall],
  )

  const toggleEventComplete = useCallback(
    (id: string) => {
      const target = eventsRef.current.find((e) => e.id === id)
      if (!target) return
      const nextCompleted = !target.completed
      const boundTaskId = target.linkedTaskId

      const updatedEvents: CalendarEvent[] = []
      setEvents((prev) =>
        prev.map((e) => {
          if (e.id === id || (boundTaskId && e.linkedTaskId === boundTaskId)) {
            const nextEv = { ...e, completed: nextCompleted }
            updatedEvents.push(nextEv)
            return nextEv
          }
          return e
        }),
      )

      let updatedTask: TaskItem | null = null
      if (boundTaskId) {
        const existingTask = tasksRef.current.find((t) => t.id === boundTaskId)
        if (existingTask) {
          updatedTask = { ...existingTask, completed: nextCompleted }
          setTasks((prev) => prev.map((t) => (t.id === boundTaskId ? updatedTask! : t)))
        }
      }

      updatedEvents.forEach((ev) => syncCall(() => apiUpsertEvent(ev)))
      if (updatedTask) {
        const toSaveTask = updatedTask
        syncCall(() => apiUpsertTask(toSaveTask))
      }

      if (nextCompleted) {
        pushToast(
          boundTaskId ? `已完成「${target.title}」（已同步关联待办）` : `已完成日程「${target.title}」`,
          {
            label: '撤销',
            onUndo: () => {
              const revertedEvents = updatedEvents.map((e) => ({ ...e, completed: false }))
              setEvents((prev) =>
                prev.map((e) =>
                  e.id === id || (boundTaskId && e.linkedTaskId === boundTaskId)
                    ? { ...e, completed: false }
                    : e,
                ),
              )
              revertedEvents.forEach((ev) => syncCall(() => apiUpsertEvent(ev)))
              if (updatedTask) {
                const revertedTask = { ...updatedTask, completed: false }
                setTasks((prev) => prev.map((t) => (t.id === boundTaskId ? revertedTask : t)))
                syncCall(() => apiUpsertTask(revertedTask))
              }
            },
          },
        )
      }
    },
    [pushToast, syncCall],
  )

  const bindTaskToEvent = useCallback(
    (taskId: string, eventId: string) => {
      const task = tasksRef.current.find((t) => t.id === taskId)
      const ev = eventsRef.current.find((e) => e.id === eventId)
      if (!task || !ev) return
      const mergedCompleted = Boolean(task.completed || ev.completed)
      const extraEventMins = ev.linkedTaskId ? 0 : ev.focusMinutes || 0

      const nextEvent: CalendarEvent = {
        ...ev,
        linkedTaskId: taskId,
        completed: mergedCompleted,
      }
      const nextTask: TaskItem = {
        ...task,
        completed: mergedCompleted,
        focusMinutes: task.focusMinutes + extraEventMins,
      }

      setEvents((prev) => prev.map((e) => (e.id === eventId ? nextEvent : e)))
      setTasks((prev) => prev.map((t) => (t.id === taskId ? nextTask : t)))
      syncCall(() => apiUpsertEvent(nextEvent))
      syncCall(() => apiUpsertTask(nextTask))
      pushToast(`已绑定待办「${task.title}」与日程「${ev.title}」，共用完成度与专注时长`)
    },
    [pushToast, syncCall],
  )

  const unbindTaskFromEvent = useCallback(
    (eventId: string) => {
      const ev = eventsRef.current.find((e) => e.id === eventId)
      if (!ev) return
      const nextEvent: CalendarEvent = { ...ev, linkedTaskId: undefined }
      setEvents((prev) => prev.map((e) => (e.id === eventId ? nextEvent : e)))
      syncCall(() => apiUpsertEvent(nextEvent))
      pushToast('已解除待办与日程绑定')
    },
    [pushToast, syncCall],
  )

  const getSharedFocusMinutes = useCallback(
    (opts: { taskId?: string; eventId?: string }): number => {
      if (opts.taskId) {
        return tasks.find((t) => t.id === opts.taskId)?.focusMinutes ?? 0
      }
      if (opts.eventId) {
        const ev = events.find((e) => e.id === opts.eventId)
        if (!ev) return 0
        if (ev.linkedTaskId) {
          return tasks.find((t) => t.id === ev.linkedTaskId)?.focusMinutes ?? 0
        }
        return ev.focusMinutes ?? 0
      }
      return 0
    },
    [tasks, events],
  )

  const timeboxTaskToEvent = useCallback(
    (taskId: string, date: string, startMinutes: number, duration = 60) => {
      const task = tasksRef.current.find((t) => t.id === taskId)
      if (!task) return null
      const startH = Math.max(0, Math.min(23, preferencesRef.current.timelineStartHour ?? 7))
      const endH = Math.max(startH + 1, Math.min(24, preferencesRef.current.timelineEndHour ?? 22))
      const clampedStart = Math.max(startH * 60, Math.min(endH * 60 - 30, startMinutes))
      const clampedEnd = Math.min(endH * 60, clampedStart + duration)
      const primaryTag = task.tags[0] || ''
      const created = normalizeEventTags({
        id: uid('ev'),
        title: task.title,
        date,
        startMinutes: clampedStart,
        endMinutes: clampedEnd,
        tag: primaryTag,
        tags: [...task.tags],
        tone: primaryTag ? tagToTone(primaryTag) : 'indigo',
        repeatRule: '不重复',
        reminder: '提前15分钟',
        linkedTaskId: task.id,
        linkedCountdownId: task.countdownId,
        completed: task.completed,
        notes: task.notes || '',
      })
      setEvents((prev) => [...prev, created])
      syncCall(() => apiUpsertEvent(created))
      if (task.plannedDate !== date) {
        const updatedTask: TaskItem = { ...task, plannedDate: date }
        setTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)))
        syncCall(() => apiUpsertTask(updatedTask))
      }
      pushToast(`已排入时间轴并绑定「${task.title}」`, {
        label: '撤销',
        onUndo: () => {
          setEvents((prev) => prev.filter((e) => e.id !== created.id))
          syncCall(() => apiDeleteEvent(created.id))
        },
      })
      return created
    },
    [pushToast, syncCall],
  )

  // Day markers
  const setDayMarker = useCallback(
    (date: string, icon: DateMicroIconId, label: string) => {
      const marker: DayMarker = { date, icon, label }
      setDayMarkers((prev) => {
        const exists = prev.some((m) => m.date === date)
        if (exists) {
          return prev.map((m) => (m.date === date ? marker : m))
        }
        return [...prev, marker]
      })
      syncCall(() => apiUpsertDayMarker(marker))
    },
    [syncCall],
  )

  const removeDayMarker = useCallback(
    (date: string) => {
      setDayMarkers((prev) => prev.filter((m) => m.date !== date))
      syncCall(() => apiDeleteDayMarker(date))
    },
    [syncCall],
  )

  // Countdowns (retained as no-op/in-memory compatibility only; not exposed in v1.0.0 UI)
  const addCountdown = useCallback((item: Omit<CountdownItem, 'id'>) => {
    setCountdowns((prev) => [...prev, { ...item, id: uid('cd') }])
  }, [])

  const updateCountdown = useCallback((id: string, patch: Partial<CountdownItem>) => {
    setCountdowns((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }, [])

  const deleteCountdown = useCallback((id: string) => {
    setCountdowns((prev) => prev.filter((c) => c.id !== id))
  }, [])

  // Focus controls
  const setFocusMode = useCallback((mode: FocusMode) => {
    setFocus((prev) => {
      const nextTargetSec =
        mode === 'pomodoro' ? prev.targetSeconds : mode === 'countdown' ? 45 * 60 : 0
      return {
        ...prev,
        mode,
        pomodoroPhase: 'focus',
        isRunning: false,
        targetSeconds: nextTargetSec || prev.targetSeconds,
        targetMinutes: Math.max(1, Math.round((nextTargetSec || prev.targetSeconds) / 60)),
        secondsLeft: nextTargetSec,
        elapsedSeconds: 0,
      }
    })
  }, [])

  const setPomodoroPhase = useCallback(
    (phase: PomodoroPhase) => {
      const mins =
        phase === 'focus'
          ? preferences.pomodoroFocusMins
          : phase === 'shortBreak'
            ? preferences.pomodoroShortBreakMins
            : preferences.pomodoroLongBreakMins
      setFocus((prev) => ({
        ...prev,
        mode: 'pomodoro',
        pomodoroPhase: phase,
        targetMinutes: mins,
        targetSeconds: mins * 60,
        secondsLeft: mins * 60,
        elapsedSeconds: 0,
        isRunning: false,
      }))
    },
    [
      preferences.pomodoroFocusMins,
      preferences.pomodoroShortBreakMins,
      preferences.pomodoroLongBreakMins,
    ],
  )

  const addCapturedThought = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const now = new Date()
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const created: CapturedThought = { id: uid('thought'), text: trimmed, createdAt: timeStr }
      setCapturedThoughts((prev) => [created, ...prev])
      syncCall(() => apiUpsertThought(created))
    },
    [syncCall],
  )

  const removeCapturedThought = useCallback(
    (id: string) => {
      setCapturedThoughts((prev) => prev.filter((t) => t.id !== id))
      syncCall(() => apiDeleteThought(id))
    },
    [syncCall],
  )

  const convertThoughtToTask = useCallback(
    (id: string) => {
      const target = capturedThoughts.find((t) => t.id === id)
      if (!target) return
      addTask({
        title: target.text,
        listId: 'list-daily',
        tags: ['复盘'],
        priority: 'none',
        plannedDate: null,
        completed: false,
        repeatRule: '不重复',
        focusMinutes: 0,
        subtasks: [],
        notes: '来自专注闪念暂存',
      })
      setCapturedThoughts((prev) => prev.filter((t) => t.id !== id))
      syncCall(() => apiDeleteThought(id))
      pushToast(`已转入收集箱待办「${target.text}」`)
    },
    [capturedThoughts, addTask, pushToast, syncCall],
  )

  const setFocusTargetMinutes = useCallback((mins: number) => {
    setFocus((prev) => ({
      ...prev,
      targetMinutes: mins,
      targetSeconds: mins * 60,
      secondsLeft: mins * 60,
      elapsedSeconds: 0,
      isRunning: false,
    }))
  }, [])

  const setFocusTargetSeconds = useCallback((totalSecs: number) => {
    const safe = Math.max(5, Math.min(23 * 3600 + 59 * 60 + 59, Math.round(totalSecs)))
    setFocus((prev) => ({
      ...prev,
      targetSeconds: safe,
      targetMinutes: Math.max(1, Math.round(safe / 60)),
      secondsLeft: safe,
      elapsedSeconds: 0,
      isRunning: false,
    }))
  }, [])

  const toggleFocusRunning = useCallback(() => {
    setFocus((prev) => ({ ...prev, isRunning: !prev.isRunning }))
  }, [])

  const ensureFocusRunning = useCallback(() => {
    setFocus((prev) => (prev.isRunning ? prev : { ...prev, isRunning: true }))
  }, [])

  const startFocusForItem = useCallback(
    (payload: {
      title: string
      tag: string
      taskId?: string
      eventId?: string
      countdownId?: string
      minutes?: number
      navigate?: boolean
    }) => {
      const mins = payload.minutes ?? preferencesRef.current.pomodoroFocusMins
      // Resolve bidirectional link so focusing either Task or Event credits both!
      let resolvedTaskId = payload.taskId
      let resolvedEventId = payload.eventId
      if (!resolvedTaskId && resolvedEventId) {
        resolvedTaskId = eventsRef.current.find((e) => e.id === resolvedEventId)?.linkedTaskId
      } else if (resolvedTaskId && !resolvedEventId) {
        resolvedEventId = eventsRef.current.find((e) => e.linkedTaskId === resolvedTaskId)?.id
      }

      setFocus((prev) => ({
        ...prev,
        mode: 'pomodoro',
        pomodoroPhase: 'focus',
        targetMinutes: mins,
        targetSeconds: mins * 60,
        secondsLeft: mins * 60,
        elapsedSeconds: 0,
        isRunning: true,
        linkedTitle: payload.title,
        linkedTag: payload.tag || '专业课',
        linkedTaskId: resolvedTaskId,
        linkedEventId: resolvedEventId,
        linkedCountdownId: payload.countdownId,
      }))
      if (payload.navigate) {
        setActiveNav('focus')
      }
      pushToast(`开始专注「${payload.title}」`)
    },
    [pushToast, setActiveNav],
  )

  const selectFocusTarget = useCallback(
    (payload: {
      title: string
      tag: string
      taskId?: string
      eventId?: string
      minutes?: number
    }) => {
      let resolvedTaskId = payload.taskId
      let resolvedEventId = payload.eventId
      if (!resolvedTaskId && resolvedEventId) {
        resolvedTaskId = eventsRef.current.find((e) => e.id === resolvedEventId)?.linkedTaskId
      } else if (resolvedTaskId && !resolvedEventId) {
        resolvedEventId = eventsRef.current.find((e) => e.linkedTaskId === resolvedTaskId)?.id
      }
      setFocus((prev) => {
        const nextMins = payload.minutes ?? prev.targetMinutes
        const nextSecs = payload.minutes ? nextMins * 60 : prev.targetSeconds
        return {
          ...prev,
          linkedTitle: payload.title,
          linkedTag: payload.tag || '自由专注',
          linkedTaskId: resolvedTaskId,
          linkedEventId: resolvedEventId,
          targetMinutes: nextMins,
          targetSeconds: nextSecs,
          secondsLeft: prev.isRunning ? prev.secondsLeft : nextSecs,
        }
      })
      pushToast(`已选择专注目标「${payload.title}」`)
    },
    [pushToast],
  )

  const clearFocusTarget = useCallback(() => {
    setFocus((prev) => ({
      ...prev,
      linkedTitle: '',
      linkedTag: '自由专注',
      linkedTaskId: undefined,
      linkedEventId: undefined,
      linkedCountdownId: undefined,
    }))
  }, [])

  const setFocusFreeTag = useCallback((tag: string) => {
    setFocus((prev) => ({
      ...prev,
      linkedTag: tag || '自由专注',
    }))
  }, [])

  const requestEndFocusSession = useCallback(() => {
    const curr = focusRef.current
    if (curr.elapsedSeconds <= 0) {
      setFocus((prev) => ({
        ...prev,
        isRunning: false,
      }))
      pushToast('尚未开始计时，暂无可记录的专注时长')
      return
    }
    const mins = Math.max(1, Math.round(curr.elapsedSeconds / 60))
    setFocus((prev) => ({
      ...prev,
      isRunning: false,
    }))
    setPendingSettlement({
      durationMinutes: mins,
      elapsedSeconds: curr.elapsedSeconds,
      title:
        curr.linkedTitle ||
        (curr.linkedTag && curr.linkedTag !== '自由专注' ? `${curr.linkedTag}专注` : '自由专注'),
      tag: curr.linkedTag || '自由专注',
      mode: curr.mode,
      linkedTaskId: curr.linkedTaskId,
      linkedEventId: curr.linkedEventId,
      linkedCountdownId: curr.linkedCountdownId,
      mapToTimeline: curr.mapToTimeline,
    })
  }, [pushToast])

  const resetFocusTimer = useCallback(() => {
    setFocus((prev) => ({
      ...prev,
      isRunning: false,
      secondsLeft: prev.mode === 'countup' ? 0 : prev.targetSeconds,
      elapsedSeconds: 0,
    }))
  }, [])

  const setFocusMapToTimeline = useCallback((v: boolean) => {
    setFocus((prev) => ({ ...prev, mapToTimeline: v }))
  }, [])

  const setFocusSoundPreset = useCallback(
    (p: SoundPreset) => {
      setFocus((prev) => ({ ...prev, soundPreset: p }))
      playFocusChime(p, preferences.soundVolume)
    },
    [preferences.soundVolume],
  )

  const confirmSettlement = useCallback(
    (rating: FocusRating, notes: string) => {
      if (!pendingSettlement) return
      const nowMins = getCurrentTimeMinutes()
      const nowToday = getTodayStr()
      const startMinutes = Math.max(0, nowMins - pendingSettlement.durationMinutes)
      const session: FocusSession = {
        id: uid('fs'),
        date: nowToday,
        startMinutes,
        endMinutes: Math.max(startMinutes + 1, nowMins),
        durationMinutes: pendingSettlement.durationMinutes,
        title: pendingSettlement.title,
        tag: pendingSettlement.tag,
        mode: pendingSettlement.mode,
        rating,
        notes: notes.trim() || undefined,
        linkedTaskId: pendingSettlement.linkedTaskId,
        linkedEventId: pendingSettlement.linkedEventId,
        linkedCountdownId: pendingSettlement.linkedCountdownId,
        mappedToTimeline: pendingSettlement.mapToTimeline,
      }
      setFocusSessions((prev) => [session, ...prev])
      syncCall(() => apiUpsertFocusSession(session))

      // Resolve bound task so focus duration stays shared between bound Task & Event
      const boundTaskId =
        pendingSettlement.linkedTaskId ||
        (pendingSettlement.linkedEventId
          ? eventsRef.current.find((e) => e.id === pendingSettlement.linkedEventId)?.linkedTaskId
          : undefined)
      if (boundTaskId) {
        const existingTask = tasksRef.current.find((t) => t.id === boundTaskId)
        if (existingTask) {
          const updatedTask: TaskItem = {
            ...existingTask,
            focusMinutes: existingTask.focusMinutes + pendingSettlement.durationMinutes,
          }
          setTasks((prev) => prev.map((t) => (t.id === boundTaskId ? updatedTask : t)))
          syncCall(() => apiUpsertTask(updatedTask))
        }
      } else if (pendingSettlement.linkedEventId) {
        const existingEv = eventsRef.current.find((e) => e.id === pendingSettlement.linkedEventId)
        if (existingEv) {
          const updatedEv: CalendarEvent = {
            ...existingEv,
            focusMinutes: (existingEv.focusMinutes ?? 0) + pendingSettlement.durationMinutes,
          }
          setEvents((prev) => prev.map((e) => (e.id === existingEv.id ? updatedEv : e)))
          syncCall(() => apiUpsertEvent(updatedEv))
        }
      }

      if (pendingSettlement.linkedCountdownId) {
        setCountdowns((prev) =>
          prev.map((c) =>
            c.id === pendingSettlement.linkedCountdownId
              ? {
                  ...c,
                  focusHours: Number((c.focusHours + pendingSettlement.durationMinutes / 60).toFixed(1)),
                }
              : c,
          ),
        )
      }
      setPendingSettlement(null)
      setFocus((prev) => ({
        ...prev,
        isRunning: false,
        secondsLeft: prev.mode === 'countup' ? 0 : prev.targetSeconds,
        elapsedSeconds: 0,
      }))
      pushToast(`已记录 ${pendingSettlement.durationMinutes} 分钟专注并映照到时间轴`)
    },
    [pendingSettlement, pushToast, syncCall],
  )

  const dismissSettlement = useCallback(() => {
    setPendingSettlement(null)
    setFocus((prev) => ({
      ...prev,
      isRunning: false,
      secondsLeft: prev.mode === 'countup' ? 0 : prev.targetSeconds,
      elapsedSeconds: 0,
    }))
  }, [])

  const addManualFocusSession = useCallback(
    (session: Omit<FocusSession, 'id'>) => {
      const created: FocusSession = { ...session, id: uid('fs') }
      setFocusSessions((prev) => [created, ...prev])
      syncCall(() => apiUpsertFocusSession(created))
      pushToast(`已补录学习记录「${session.title}」`)
    },
    [pushToast, syncCall],
  )

  const exportBackupJson = useCallback(async () => {
    try {
      let payload: BackupPayload
      let savedInFolder = false

      if (backendConnectedRef.current) {
        payload = await apiExportBackup()
        savedInFolder = true
        void refreshStorageInfo()
      } else {
        payload = {
          app: 'FSTempo',
          version: '1.0.0',
          exportedAt: new Date().toISOString(),
          theme,
          showLunar,
          showHolidays,
          showFocusMapping,
          uiState: uiStateRef.current,
          preferences,
          lists,
          tags,
          tasks,
          events,
          dayMarkers,
          focusSessions,
          capturedThoughts,
        }
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `FSTempo_Backup_${getTodayStr()}.json`
      a.click()
      URL.revokeObjectURL(url)

      pushToast(
        savedInFolder
          ? '已导出本地备份文件，同时已在软件 data/backups 文件夹留存一份副本'
          : '已导出本地备份文件',
      )
    } catch {
      pushToast('导出备份失败，请确认软件目录可正常写入后重试')
    }
  }, [
    theme,
    showLunar,
    showHolidays,
    showFocusMapping,
    preferences,
    lists,
    tags,
    tasks,
    events,
    dayMarkers,
    focusSessions,
    capturedThoughts,
    pushToast,
    refreshStorageInfo,
  ])

  const importBackupJson = useCallback(
    async (rawJson: string): Promise<boolean> => {
      let data: BackupPayload
      try {
        data = JSON.parse(rawJson) as BackupPayload
      } catch {
        pushToast('无法识别这个备份文件，请确认选择的是正确的备份格式。')
        return false
      }

      if (!data || typeof data !== 'object' || data.app !== 'FSTempo') {
        pushToast('无法识别这个备份文件，请确认选择的是正确的备份格式。')
        return false
      }

      if (backendConnectedRef.current) {
        try {
          const hydrated = await apiImportBackup(data)
          applyBootstrap(hydrated)
          void refreshStorageInfo()
          pushToast('已成功从备份文件恢复数据')
          return true
        } catch {
          pushToast('导入未完成，原有数据未受影响，请重试。')
          return false
        }
      }

      // Standalone offline fallback
      if (Array.isArray(data.lists)) setLists(data.lists)
      if (Array.isArray(data.tags)) setTags(data.tags)
      if (Array.isArray(data.tasks)) setTasks(data.tasks)
      if (Array.isArray(data.events)) setEvents(data.events.map(normalizeEventTags))
      if (Array.isArray(data.dayMarkers)) setDayMarkers(data.dayMarkers)
      if (Array.isArray(data.focusSessions)) setFocusSessions(data.focusSessions)
      if (Array.isArray(data.capturedThoughts)) setCapturedThoughts(data.capturedThoughts)
      if (data.theme === 'light' || data.theme === 'dark') setThemeState(data.theme)
      if (typeof data.showLunar === 'boolean') setShowLunarState(data.showLunar)
      if (typeof data.showHolidays === 'boolean') setShowHolidaysState(data.showHolidays)
      if (data.preferences && typeof data.preferences === 'object') {
        updatePreferences(data.preferences)
      }
      pushToast('已成功从备份文件恢复数据')
      return true
    },
    [applyBootstrap, pushToast, refreshStorageInfo, updatePreferences],
  )

  const resetDemoData = useCallback(async () => {
    if (backendConnectedRef.current) {
      try {
        const hydrated = await apiResetDemoData()
        applyBootstrap(hydrated)
        void refreshStorageInfo()
        pushToast('已恢复初始数据与默认偏好')
        return
      } catch {
        pushToast('重置未完成，请稍后重试')
        return
      }
    }

    setLists(INITIAL_LISTS)
    setTags(INITIAL_TAG_ITEMS)
    setTasks(INITIAL_TASKS)
    setEvents(INITIAL_EVENTS.map(normalizeEventTags))
    setDayMarkers(INITIAL_DAY_MARKERS)
    setFocusSessions(INITIAL_FOCUS_SESSIONS)
    setCapturedThoughts([])
    setShowLunarState(true)
    setShowHolidaysState(true)
    setShowFocusMappingState(true)
    setThemeState('light')
    setPreferences(DEFAULT_PREFERENCES)
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PREFS_STORAGE_KEY)
    }
    pushToast('已恢复初始数据')
  }, [applyBootstrap, pushToast, refreshStorageInfo])

  const clearAllData = useCallback(
    async (options?: ClearDataOptions, meta?: { silent?: boolean }) => {
      const opts: ClearDataOptions = options ?? {
        tasks: true,
        events: true,
        focusSessions: true,
        lists: false,
        tags: false,
        thoughtsAndMarkers: true,
        preferences: false,
      }
      if (backendConnectedRef.current) {
        try {
          const hydrated = await apiClearAllData(opts)
          applyBootstrap(hydrated)
          if (opts.preferences) {
            setThemeState('light')
            setPreferences(DEFAULT_PREFERENCES)
            if (typeof window !== 'undefined') {
              window.localStorage.removeItem(PREFS_STORAGE_KEY)
            }
          }
          void refreshStorageInfo()
          if (!meta?.silent) pushToast('已清空所选数据')
          return
        } catch {
          if (!meta?.silent) pushToast('清空失败，请稍后重试')
          return
        }
      }
      if (opts.tasks) setTasks([])
      if (opts.events) setEvents([])
      if (opts.focusSessions) setFocusSessions([])
      if (opts.lists) {
        setLists([])
        if (!opts.tasks) {
          setTasks((prev) => prev.map((t) => ({ ...t, listId: '' })))
        }
      }
      if (opts.tags) {
        setTags([])
        if (!opts.tasks) {
          setTasks((prev) => prev.map((t) => ({ ...t, tags: [] })))
        }
        if (!opts.events) {
          setEvents((prev) => prev.map((e) => ({ ...e, tags: [], tag: '' })))
        }
      }
      if (opts.thoughtsAndMarkers) {
        setDayMarkers([])
        setCapturedThoughts([])
      }
      if (opts.preferences) {
        setThemeState('light')
        setPreferences(DEFAULT_PREFERENCES)
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(PREFS_STORAGE_KEY)
        }
      }
      if (!meta?.silent) pushToast('已清空所选数据')
    },
    [applyBootstrap, pushToast, refreshStorageInfo],
  )

  const completeOnboarding = useCallback(
    async (opts?: { startBlank?: boolean }) => {
      // Strictly protect existing user data when replaying onboarding from Settings -> About
      const isFirstRun = !uiStateRef.current.onboardingCompleted
      if (isFirstRun && opts?.startBlank) {
        await clearAllData(
          {
            tasks: true,
            events: true,
            focusSessions: true,
            lists: true,
            tags: true,
            thoughtsAndMarkers: true,
            preferences: false,
          },
          { silent: true },
        )
      }
      setOnboardingCompleted(true)
      setShowOnboarding(false)
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('fstempo_onboarding_done', '1')
      }
      persistUiPatch({ onboardingCompleted: true })
    },
    [clearAllData, persistUiPatch],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      todayStr,
      currentTimeMinutes,
      isHydrating,
      backendConnected,
      storageInfo,
      refreshStorageInfo,
      openDataFolder,
      openExternalUrl,
      theme,
      setTheme,
      toggleTheme,
      activeNav,
      setActiveNav,
      calendarView,
      setCalendarView,
      calendarAnchorDate,
      setCalendarAnchorDate,
      showLunar,
      setShowLunar,
      showHolidays,
      setShowHolidays,
      showFocusMapping,
      setShowFocusMapping,
      lists,
      tags,
      tasks,
      events,
      countdowns,
      dayMarkers,
      focusSessions,
      addList,
      updateList,
      deleteList,
      addTag,
      deleteTag,
      addTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      restoreTask,
      permanentDeleteTask,
      reorderTasks,
      toggleSubtask,
      addSubtask,
      deleteSubtask,
      addEvent,
      updateEvent,
      deleteEvent,
      toggleEventComplete,
      bindTaskToEvent,
      unbindTaskFromEvent,
      getSharedFocusMinutes,
      timeboxTaskToEvent,
      setDayMarker,
      removeDayMarker,
      addCountdown,
      updateCountdown,
      deleteCountdown,
      setFocusMode,
      setPomodoroPhase,
      setFocusTargetMinutes,
      setFocusTargetSeconds,
      toggleFocusRunning,
      ensureFocusRunning,
      capturedThoughts,
      addCapturedThought,
      removeCapturedThought,
      convertThoughtToTask,
      startFocusForItem,
      selectFocusTarget,
      clearFocusTarget,
      setFocusFreeTag,
      requestEndFocusSession,
      resetFocusTimer,
      setFocusMapToTimeline,
      setFocusSoundPreset,
      pendingSettlement,
      confirmSettlement,
      dismissSettlement,
      addManualFocusSession,
      showFloatingCapsule,
      setShowFloatingCapsule,
      zenMode,
      setZenMode,
      showSettings,
      setShowSettings,
      showYesterdayTriage,
      setShowYesterdayTriage,
      showOnboarding,
      setShowOnboarding,
      onboardingCompleted,
      completeOnboarding,
      preferences,
      updatePreferences,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
      clearAllData,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      todayStr,
      currentTimeMinutes,
      isHydrating,
      backendConnected,
      storageInfo,
      refreshStorageInfo,
      openDataFolder,
      openExternalUrl,
      theme,
      setTheme,
      toggleTheme,
      activeNav,
      setActiveNav,
      calendarView,
      setCalendarView,
      calendarAnchorDate,
      showLunar,
      setShowLunar,
      showHolidays,
      setShowHolidays,
      showFocusMapping,
      setShowFocusMapping,
      lists,
      tags,
      tasks,
      events,
      countdowns,
      dayMarkers,
      focusSessions,
      addList,
      updateList,
      deleteList,
      addTag,
      deleteTag,
      addTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      restoreTask,
      permanentDeleteTask,
      reorderTasks,
      toggleSubtask,
      addSubtask,
      deleteSubtask,
      addEvent,
      updateEvent,
      deleteEvent,
      toggleEventComplete,
      bindTaskToEvent,
      unbindTaskFromEvent,
      getSharedFocusMinutes,
      timeboxTaskToEvent,
      setDayMarker,
      removeDayMarker,
      addCountdown,
      updateCountdown,
      deleteCountdown,
      setFocusMode,
      setPomodoroPhase,
      setFocusTargetMinutes,
      setFocusTargetSeconds,
      toggleFocusRunning,
      ensureFocusRunning,
      capturedThoughts,
      addCapturedThought,
      removeCapturedThought,
      convertThoughtToTask,
      startFocusForItem,
      selectFocusTarget,
      clearFocusTarget,
      setFocusFreeTag,
      requestEndFocusSession,
      resetFocusTimer,
      setFocusMapToTimeline,
      setFocusSoundPreset,
      pendingSettlement,
      confirmSettlement,
      dismissSettlement,
      addManualFocusSession,
      showFloatingCapsule,
      zenMode,
      showSettings,
      showYesterdayTriage,
      showOnboarding,
      onboardingCompleted,
      completeOnboarding,
      preferences,
      updatePreferences,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
      clearAllData,
      toasts,
      pushToast,
      dismissToast,
    ],
  )

  return (
    <AppContext.Provider value={value}>
      <FocusTimerContext.Provider value={focus}>{children}</FocusTimerContext.Provider>
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

export function useFocusTimer(): FocusState {
  const ctx = useContext(FocusTimerContext)
  if (!ctx) throw new Error('useFocusTimer must be used inside AppProvider')
  return ctx
}
