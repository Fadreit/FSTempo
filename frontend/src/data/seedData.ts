import {
  CalendarEvent,
  CountdownItem,
  DayMarker,
  FocusSession,
  TaskItem,
  TaskList,
} from '../types'

export const INITIAL_LISTS: TaskList[] = [
  { id: 'list-daily', name: '日常', color: '#E09252' },
  { id: 'list-study', name: '学习', color: '#5A82DF' },
  { id: 'list-work', name: '工作', color: '#2E9E6F' },
]

export const ALL_TAGS = ['日常', '学习', '工作']

export const INITIAL_TASKS: TaskItem[] = []

export const INITIAL_EVENTS: CalendarEvent[] = []

export const INITIAL_COUNTDOWNS: CountdownItem[] = []

export const INITIAL_DAY_MARKERS: DayMarker[] = []

export const INITIAL_FOCUS_SESSIONS: FocusSession[] = []
