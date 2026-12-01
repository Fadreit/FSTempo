export type NavSection = 'today' | 'calendar' | 'tasks' | 'focus' | 'insights'
export type CalendarViewMode = 'day' | 'week' | 'month'
export type Priority = 'high' | 'medium' | 'low' | 'none'
export type EventTone = 'indigo' | 'sand' | 'amber' | 'teal' | 'slate' | 'rose' | 'violet' | 'emerald'
export type FocusMode = 'pomodoro' | 'countup' | 'countdown'
export type FocusRating = 'flow' | 'steady' | 'distracted'
export type SoundPreset = 'crisp' | 'soft' | 'wood' | 'mute'
export type AccentPreset = 'indigo' | 'emerald' | 'amber' | 'violet' | 'slate'
export type UiDensity = 'comfortable' | 'compact'
export type FontFamilyPreset = 'sans' | 'serif' | 'rounded' | 'mono'
export type FontSizePreset = 'sm' | 'md' | 'lg' | 'xl'

export interface UserPreferences {
  accentPreset: AccentPreset
  uiDensity: UiDensity
  fontFamily: FontFamilyPreset
  fontSize: FontSizePreset
  smoothMotion: boolean
  weekStartsOn: 'monday' | 'sunday'
  timelineStartHour: number
  timelineEndHour: number
  defaultTaskPriority: Priority
  defaultTaskListId: string
  pomodoroFocusMins: number
  pomodoroShortBreakMins: number
  pomodoroLongBreakMins: number
  autoStartBreak: boolean
  soundVolume: number
  dndDuringFocus: boolean
  morningBroadcast: boolean
  morningBroadcastTime: string
  eveningBroadcast: boolean
  eveningBroadcastTime: string
}

export interface ClearDataOptions {
  tasks: boolean
  events: boolean
  focusSessions: boolean
  lists: boolean
  tags: boolean
  thoughtsAndMarkers: boolean
  preferences: boolean
}

export interface UiState {
  theme: 'light' | 'dark'
  showLunar: boolean
  showHolidays: boolean
  showFocusMapping: boolean
  activeNav: NavSection
  calendarView: CalendarViewMode
  onboardingCompleted?: boolean
}

export interface StorageInfo {
  dataDir: string
  dbPath?: string
  backupsDir?: string
  logsDir?: string
  dbBytes: number
  totalBytes: number
  backupCount: number
  portableMode?: boolean
}

export type DateMicroIconId =
  | 'book'
  | 'exam'
  | 'run'
  | 'target'
  | 'coffee'
  | 'plane'
  | 'music'
  | 'code'
  | 'heart'
  | 'trophy'
  | 'sparkles'
  | 'stethoscope'

export interface Subtask {
  id: string
  title: string
  completed: boolean
}

export interface TaskList {
  id: string
  name: string
  color: string // hex color
}

export interface TagItem {
  id: string
  name: string
  color: string // hex color
}

export interface TaskItem {
  id: string
  title: string
  listId: string
  tags: string[]
  priority: Priority
  plannedDate: string | null // YYYY-MM-DD
  dueTime?: string // HH:mm
  completed: boolean
  deleted?: boolean
  repeatRule: string
  focusMinutes: number
  subtasks: Subtask[]
  notes: string
  countdownId?: string
  order: number
}

export interface CalendarEvent {
  id: string
  title: string
  date: string // YYYY-MM-DD (start date)
  endDate?: string // YYYY-MM-DD for multi-day spanning events
  startMinutes: number // minutes from 00:00 (ignored if isAllDay)
  endMinutes: number // minutes from 00:00
  isAllDay?: boolean
  tag: string
  tags?: string[]
  tone: EventTone
  repeatRule: string
  reminder: string
  importantReminder?: boolean
  linkedTaskId?: string
  linkedCountdownId?: string
  notes: string
  completed?: boolean
  focusMinutes?: number
}

export interface CountdownItem {
  id: string
  title: string
  targetDate: string // YYYY-MM-DD
  startDate: string // YYYY-MM-DD
  icon: DateMicroIconId
  pinned: boolean
  tag: string
  tone: EventTone
  focusHours: number
  completedTasks: number
  mode: 'countdown' | 'progress' | 'countup'
}

export interface FocusSession {
  id: string
  date: string // YYYY-MM-DD
  startMinutes: number
  endMinutes: number
  durationMinutes: number
  title: string
  tag: string
  mode: FocusMode
  rating: FocusRating
  notes?: string
  linkedTaskId?: string
  linkedEventId?: string
  linkedCountdownId?: string
  mappedToTimeline: boolean
}

export interface DayMarker {
  date: string // YYYY-MM-DD
  icon: DateMicroIconId
  label: string
}

export interface CapturedThought {
  id: string
  text: string
  createdAt: string
}

export interface ToastItem {
  id: string
  message: string
  undoLabel?: string
  onUndo?: () => void
}
