import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  Plus,
  Play,
  X,
  Trash2,
  Check,
  PanelRightOpen,
  PanelRightClose,
  GripVertical,
  CalendarPlus,
  Bell,
  Repeat,
  Clock,
  ArrowLeft,
  Maximize2,
  FileText,
  CalendarDays,
  Inbox,
  Undo2,
  Sparkles,
  Link2,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import {
  Button,
  SegmentedControl,
  Switch,
  TagPill,
  getToneStyle,
} from '../components/ui'
import { DATE_MICRO_ICON_LIST, DateMicroIcon, HolidayVectorIcon } from '../components/Icons'
import { BindTaskModal } from '../components/BindTaskModal'
import { TagMultiPicker } from '../components/TagMultiPicker'
import {
  CreateEventConfirmModal,
  PendingDragCreateSlot,
} from '../components/CreateEventConfirmModal'
import {
  EventNotePreview,
  EventStatusChips,
  EventTagChips,
  EventTimeChip,
} from '../components/EventCardMeta'
import { CalendarEvent, CalendarViewMode, DateMicroIconId, EventTone } from '../types'
import {
  addDays,
  diffDays,
  formatDateStr,
  formatMonthDay,
  formatShortSlash,
  getLunarMeta,
  getMonthGridDates,
  getWeekDates,
  getWeekdayName,
  layoutOverlappingEvents,
  minutesToTime,
  parseDate,
  snapMinutes,
} from '../utils/dateUtils'

const HOUR_HEIGHT = 60
const RIGHT_PANE_WIDTH_KEY = 'fstempo_calendar_right_pane_width'
const DEFAULT_RIGHT_PANE_WIDTH = 340
const ALL_EVENT_TONES: EventTone[] = [
  'indigo',
  'violet',
  'emerald',
  'amber',
  'rose',
  'teal',
  'sand',
  'slate',
]

type ReturnTarget = 'unscheduled' | { day: string }

type RightPaneMode =
  | null
  | { kind: 'unscheduled' }
  | { kind: 'create'; returnTo?: ReturnTarget }
  | { kind: 'event'; eventId: string; returnTo?: ReturnTarget }
  | { kind: 'day'; date: string; returnTo?: 'unscheduled' }

interface DraftEventForm {
  title: string
  date: string
  endDate: string
  isAllDay: boolean
  startMinutes: number
  endMinutes: number
  tags: string[]
  tone: EventTone
  repeatRule: string
  reminder: string
  importantReminder: boolean
  notes: string
}

function createEmptyDraft(initialDate = ''): DraftEventForm {
  return {
    title: '',
    date: initialDate,
    endDate: '',
    isAllDay: false,
    startMinutes: 9 * 60,
    endMinutes: 10 * 60 + 30,
    tags: [],
    tone: 'indigo',
    repeatRule: '不重复',
    reminder: '提前15分钟',
    importantReminder: false,
    notes: '',
  }
}

function getEventTags(ev: CalendarEvent): string[] {
  if (ev.tags && ev.tags.length > 0) return ev.tags
  return ev.tag ? [ev.tag] : []
}

function formatDurationLabel(mins: number): string {
  const safe = Math.max(15, mins)
  const h = Math.floor(safe / 60)
  const m = safe % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

export const CalendarView: React.FC = () => {
  const {
    todayStr,
    currentTimeMinutes,
    calendarView,
    setCalendarView,
    calendarAnchorDate,
    setCalendarAnchorDate,
    showLunar,
    setShowLunar,
    showHolidays,
    setShowHolidays,
    preferences,
    lists,
    tags,
    events,
    tasks,
    dayMarkers,
    addTask,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleEventComplete,
    bindTaskToEvent,
    unbindTaskFromEvent,
    getSharedFocusMinutes,
    setDayMarker,
    removeDayMarker,
    toggleTaskComplete,
    startFocusForItem,
    pushToast,
  } = useApp()

  const TODAY_STR = todayStr
  const START_HOUR = Math.max(0, Math.min(23, preferences.timelineStartHour ?? 7))
  const END_HOUR = Math.max(START_HOUR + 1, Math.min(24, preferences.timelineEndHour ?? 22))
  const [bindTaskModalOpen, setBindTaskModalOpen] = useState(false)
  const [pendingDragSlot, setPendingDragSlot] = useState<PendingDragCreateSlot | null>(null)
  const timeInputToMinutes = (val: string, fallback: number): number => {
    const parts = val.split(':').map(Number)
    if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return fallback
    return Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, parts[0] * 60 + parts[1]))
  }

  const [searchQuery, setSearchQuery] = useState('')
  const [filterTag, setFilterTag] = useState<string | null>(null)
  const [showFilterMenu, setShowFilterMenu] = useState(false)

  // Unified right split-pane state (pushes/compresses left calendar!)
  const [rightPane, setRightPane] = useState<RightPaneMode>(null)
  const [draft, setDraft] = useState<DraftEventForm>(() => createEmptyDraft(''))
  const [showIconPicker, setShowIconPicker] = useState(false)

  // Resizable right split pane width (260px – 520px, persisted, double-click resets to 340px)
  const [rightPaneWidth, setRightPaneWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_RIGHT_PANE_WIDTH
    const saved = Number(window.localStorage.getItem(RIGHT_PANE_WIDTH_KEY))
    if (!Number.isNaN(saved) && saved >= 260 && saved <= 520) return saved
    return DEFAULT_RIGHT_PANE_WIDTH
  })
  const [isResizingSplit, setIsResizingSplit] = useState(false)

  const startSplitResize = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsResizingSplit(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const startX = e.clientX
    const startWidth = rightPaneWidth
    let latest = startWidth

    const onMove = (me: PointerEvent) => {
      const delta = startX - me.clientX
      latest = Math.max(260, Math.min(520, Math.round(startWidth + delta)))
      setRightPaneWidth(latest)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizingSplit(false)
      window.localStorage.setItem(RIGHT_PANE_WIDTH_KEY, String(latest))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const resetSplitWidth = () => {
    setRightPaneWidth(DEFAULT_RIGHT_PANE_WIDTH)
    window.localStorage.setItem(RIGHT_PANE_WIDTH_KEY, String(DEFAULT_RIGHT_PANE_WIDTH))
    pushToast('已恢复默认分栏宽度')
  }

  // Close right split pane on ESC
  useEffect(() => {
    if (!rightPane) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRightPane(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rightPane])

  const selectedEvent =
    rightPane?.kind === 'event'
      ? events.find((e) => e.id === rightPane.eventId) || null
      : null

  // Dragging unscheduled event from right 「待排日程表」 -> left calendar
  const [draggingUnscheduledId, setDraggingUnscheduledId] = useState<string | null>(null)
  const [dropSlot, setDropSlot] = useState<{ date: string; minutes: number } | null>(null)
  const [monthHoverDate, setMonthHoverDate] = useState<string | null>(null)
  const [draggingMonthEventId, setDraggingMonthEventId] = useState<string | null>(null)

  // Separate scheduled vs unscheduled calendar events
  const unscheduledEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (ev.date !== '') return false
        const evTags = getEventTags(ev)
        if (filterTag && !evTags.includes(filterTag)) return false
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase()
          return (
            ev.title.toLowerCase().includes(q) ||
            evTags.some((t) => t.toLowerCase().includes(q)) ||
            ev.notes.toLowerCase().includes(q)
          )
        }
        return true
      }),
    [events, filterTag, searchQuery],
  )

  const scheduledEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (!ev.date) return false
        const evTags = getEventTags(ev)
        if (filterTag && !evTags.includes(filterTag)) return false
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase()
          return (
            ev.title.toLowerCase().includes(q) ||
            evTags.some((t) => t.toLowerCase().includes(q)) ||
            ev.notes.toLowerCase().includes(q)
          )
        }
        return true
      }),
    [events, filterTag, searchQuery],
  )

  const totalUnscheduledCount = useMemo(
    () => events.filter((ev) => ev.date === '').length,
    [events],
  )

  // Helper to remember if 「待排日程表」 was open before inspecting an event / creating
  const currentReturnTarget = (): ReturnTarget | undefined => {
    if (rightPane?.kind === 'unscheduled') return 'unscheduled'
    if (rightPane?.kind === 'day') return { day: rightPane.date }
    if (rightPane?.kind === 'event' && rightPane.returnTo) return rightPane.returnTo
    if (rightPane?.kind === 'create' && rightPane.returnTo) return rightPane.returnTo
    return undefined
  }

  const openEventDetail = (eventId: string, overrideReturn?: ReturnTarget) => {
    const returnTo = overrideReturn ?? (rightPane?.kind === 'unscheduled' ? 'unscheduled' : undefined)
    setRightPane({ kind: 'event', eventId, returnTo })
  }

  const openCreateForm = (initialDate = '', overrideReturn?: ReturnTarget) => {
    setDraft(createEmptyDraft(initialDate))
    setRightPane({
      kind: 'create',
      returnTo: overrideReturn ?? currentReturnTarget(),
    })
  }

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault()
    const title = draft.title.trim()
    if (!title) return

    const created = addEvent({
      title,
      date: draft.date, // '' means saved to 「待排日程表」!
      endDate: draft.date && draft.endDate && draft.endDate > draft.date ? draft.endDate : undefined,
      isAllDay: draft.isAllDay,
      startMinutes: draft.startMinutes,
      endMinutes: Math.max(draft.startMinutes + 30, draft.endMinutes),
      tag: draft.tags[0] || '',
      tags: draft.tags,
      tone: draft.tone,
      repeatRule: draft.repeatRule,
      reminder: draft.reminder,
      importantReminder: draft.importantReminder,
      notes: draft.notes,
    })

    if (draft.date) {
      setRightPane({ kind: 'event', eventId: created.id })
      pushToast(`已创建日程「${created.title}」于 ${formatMonthDay(draft.date)}`)
    } else {
      setRightPane({ kind: 'unscheduled' })
      pushToast(`已存入待排日程表「${created.title}」，可随时拖入左侧日历`)
    }
  }

  // Anchor month/week dates
  const anchorDateObj = parseDate(calendarAnchorDate)
  const displayYear =
    calendarView === 'month' && calendarAnchorDate === TODAY_STR
      ? 2026
      : anchorDateObj.getFullYear()
  const displayMonth0 =
    calendarView === 'month' && calendarAnchorDate === TODAY_STR
      ? 11 // Dec 2026
      : anchorDateObj.getMonth()

  const headerTitle = useMemo(() => {
    if (calendarView === 'month') {
      return `${displayYear}年 ${displayMonth0 + 1}月`
    }
    if (calendarView === 'week') {
      const wd = getWeekDates(calendarAnchorDate, preferences.weekStartsOn)
      const endObj = parseDate(wd[6])
      return `${endObj.getFullYear()}年 ${endObj.getMonth() + 1}月`
    }
    return `${formatMonthDay(calendarAnchorDate)} ${getWeekdayName(calendarAnchorDate)}`
  }, [calendarView, calendarAnchorDate, displayYear, displayMonth0])

  const stepCalendar = (dir: -1 | 1) => {
    if (calendarView === 'day') {
      setCalendarAnchorDate(addDays(calendarAnchorDate, dir))
    } else if (calendarView === 'week') {
      setCalendarAnchorDate(addDays(calendarAnchorDate, dir * 7))
    } else {
      const next = new Date(displayYear, displayMonth0 + dir, 1)
      setCalendarAnchorDate(formatDateStr(next))
    }
  }

  const jumpToDayView = (dateStr: string) => {
    setCalendarAnchorDate(dateStr)
    setCalendarView('day')
    if (rightPane?.kind === 'day') setRightPane(null)
    pushToast(`已进入 ${formatMonthDay(dateStr)} 日视图`)
  }

  // Schedule an unscheduled event onto a specific date & time (removes it from 待排日程表 automatically!)
  const scheduleUnscheduledEvent = (
    eventId: string,
    targetDate: string,
    startMin?: number,
  ) => {
    const ev = events.find((item) => item.id === eventId)
    if (!ev) return
    const dur = Math.max(30, ev.endMinutes - ev.startMinutes || 60)
    const nextStart =
      startMin !== undefined
        ? Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - dur, startMin))
        : ev.startMinutes || 9 * 60
    const nextEnd = Math.min(END_HOUR * 60, nextStart + dur)

    updateEvent(ev.id, {
      date: targetDate,
      startMinutes: nextStart,
      endMinutes: nextEnd,
    })
    pushToast(
      `已排入「${ev.title}」至 ${formatMonthDay(targetDate)} ${minutesToTime(nextStart)}-${minutesToTime(nextEnd)}`,
      {
        label: '撤销',
        onUndo: () => updateEvent(ev.id, { date: '' }),
      },
    )
  }

  // =========================================================================
  // WEEK & DAY TIMELINE POINTER ENGINE (cross-day move + top/bottom resize + box-create)
  // =========================================================================
  const weekGridRef = useRef<HTMLDivElement | null>(null)
  const [gridDrag, setGridDrag] = useState<
    | null
    | {
        type: 'move' | 'resize-top' | 'resize-bottom'
        eventId: string
        origDate: string
        origStart: number
        origEnd: number
        currDate: string
        currStart: number
        currEnd: number
        moved: boolean
      }
    | {
        type: 'create'
        date: string
        anchorMin: number
        currStart: number
        currEnd: number
      }
  >(null)

  const visibleDates = useMemo(
    () =>
      calendarView === 'week'
        ? getWeekDates(calendarAnchorDate, preferences.weekStartsOn)
        : [calendarAnchorDate],
    [calendarView, calendarAnchorDate],
  )

  const pointToDateAndMinutes = (clientX: number, clientY: number) => {
    const rect = weekGridRef.current?.getBoundingClientRect()
    if (!rect) return { date: visibleDates[0], minutes: 9 * 60 }
    const colWidth = rect.width / visibleDates.length
    const colIdx = Math.max(
      0,
      Math.min(visibleDates.length - 1, Math.floor((clientX - rect.left) / colWidth)),
    )
    const offsetY = clientY - rect.top
    const rawMin = START_HOUR * 60 + (offsetY / HOUR_HEIGHT) * 60
    const minutes = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, snapMinutes(rawMin, 15)))
    return { date: visibleDates[colIdx], minutes }
  }

  const startWeekEventPointer = (
    e: React.PointerEvent,
    ev: CalendarEvent,
    mode: 'move' | 'resize-top' | 'resize-bottom',
  ) => {
    e.stopPropagation()
    const startX = e.clientX
    const startY = e.clientY
    const origDate = ev.date
    const origStart = ev.startMinutes
    const origEnd = ev.endMinutes
    const dur = origEnd - origStart
    let moved = false
    let latestDate = origDate
    let latestStart = origStart
    let latestEnd = origEnd

    setGridDrag({
      type: mode,
      eventId: ev.id,
      origDate,
      origStart,
      origEnd,
      currDate: origDate,
      currStart: origStart,
      currEnd: origEnd,
      moved: false,
    })

    const onMove = (me: PointerEvent) => {
      if (Math.abs(me.clientX - startX) > 4 || Math.abs(me.clientY - startY) > 4) {
        moved = true
      }
      const dy = me.clientY - startY
      const deltaMin = snapMinutes((dy / HOUR_HEIGHT) * 60, 15)

      if (mode === 'move') {
        const hit = pointToDateAndMinutes(me.clientX, me.clientY)
        latestDate = hit.date
        latestStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - dur, origStart + deltaMin))
        latestEnd = latestStart + dur
      } else if (mode === 'resize-top') {
        latestDate = origDate
        latestStart = Math.max(START_HOUR * 60, Math.min(origEnd - 30, origStart + deltaMin))
        latestEnd = origEnd
      } else {
        latestDate = origDate
        latestStart = origStart
        latestEnd = Math.max(origStart + 30, Math.min(END_HOUR * 60, origEnd + deltaMin))
      }

      setGridDrag({
        type: mode,
        eventId: ev.id,
        origDate,
        origStart,
        origEnd,
        currDate: latestDate,
        currStart: latestStart,
        currEnd: latestEnd,
        moved,
      })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (!moved) {
        openEventDetail(ev.id)
      } else if (latestDate !== origDate || latestStart !== origStart || latestEnd !== origEnd) {
        updateEvent(ev.id, {
          date: latestDate,
          startMinutes: latestStart,
          endMinutes: latestEnd,
        })
        pushToast(
          `已调整「${ev.title}」至 ${formatMonthDay(latestDate)} ${minutesToTime(latestStart)}-${minutesToTime(latestEnd)}`,
          {
            label: '撤销',
            onUndo: () =>
              updateEvent(ev.id, {
                date: origDate,
                startMinutes: origStart,
                endMinutes: origEnd,
              }),
          },
        )
      }
      setGridDrag(null)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const startWeekEmptyCreate = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-cal-event]')) return
    const { date, minutes: anchorMin } = pointToDateAndMinutes(e.clientX, e.clientY)
    let latestStart = anchorMin
    let latestEnd = Math.min(END_HOUR * 60, anchorMin + 60)
    let dragged = false

    setGridDrag({
      type: 'create',
      date,
      anchorMin,
      currStart: latestStart,
      currEnd: latestEnd,
    })

    const onMove = (me: PointerEvent) => {
      dragged = true
      const { minutes: cur } = pointToDateAndMinutes(me.clientX, me.clientY)
      latestStart = Math.min(anchorMin, cur)
      latestEnd = Math.max(anchorMin + 30, cur)
      if (latestEnd - latestStart < 30) latestEnd = Math.min(END_HOUR * 60, latestStart + 30)
      setGridDrag({
        type: 'create',
        date,
        anchorMin,
        currStart: latestStart,
        currEnd: latestEnd,
      })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setGridDrag(null)
      if (dragged) {
        setPendingDragSlot({
          date,
          startMinutes: latestStart,
          endMinutes: latestEnd,
        })
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // =========================================================================
  // MONTH GRID HELPERS
  // =========================================================================
  const monthDates = useMemo(
    () => getMonthGridDates(displayYear, displayMonth0, preferences.weekStartsOn),
    [displayYear, displayMonth0],
  )
  const monthWeeks = useMemo(() => {
    const rows: string[][] = []
    for (let i = 0; i < monthDates.length; i += 7) {
      rows.push(monthDates.slice(i, i + 7))
    }
    return rows
  }, [monthDates])

  const handleMonthDrop = (targetDate: string, e: React.DragEvent) => {
    e.preventDefault()
    setMonthHoverDate(null)
    const unschedId =
      e.dataTransfer.getData('text/fstempo-unscheduled') || draggingUnscheduledId
    if (unschedId) {
      scheduleUnscheduledEvent(unschedId, targetDate)
      setDraggingUnscheduledId(null)
      return
    }
    const evId = e.dataTransfer.getData('text/fstempo-event') || draggingMonthEventId
    if (evId) {
      const ev = events.find((item) => item.id === evId)
      if (ev && ev.date !== targetDate) {
        const prevDate = ev.date
        const prevEnd = ev.endDate
        const span = ev.endDate ? diffDays(ev.date, ev.endDate) : 0
        const nextEnd = span > 0 ? addDays(targetDate, span) : undefined
        updateEvent(ev.id, { date: targetDate, endDate: nextEnd })
        pushToast(`已将「${ev.title}」调整至 ${formatMonthDay(targetDate)}`, {
          label: '撤销',
          onUndo: () => updateEvent(ev.id, { date: prevDate, endDate: prevEnd }),
        })
      }
      setDraggingMonthEventId(null)
    }
  }

  // Clicking a day cell in Month view:
  // If Create Form is active -> fills draft date directly! Otherwise opens Day Full Agenda split pane.
  const handleMonthDayClick = (dateStr: string) => {
    if (rightPane?.kind === 'create') {
      setDraft((prev) => ({ ...prev, date: dateStr }))
      pushToast(`已填入日期 ${formatMonthDay(dateStr)}`)
      return
    }
    setRightPane({
      kind: 'day',
      date: dateStr,
      returnTo: rightPane?.kind === 'unscheduled' ? 'unscheduled' : undefined,
    })
  }

  const getEventsForDate = (dateStr: string) => {
    const allDay = scheduledEvents.filter((ev) => {
      if (!ev.isAllDay && !(ev.endDate && ev.endDate > ev.date)) return false
      const end = ev.endDate || ev.date
      return ev.date <= dateStr && end >= dateStr
    })
    const timed = scheduledEvents
      .filter((ev) => !ev.isAllDay && (!ev.endDate || ev.endDate === ev.date) && ev.date === dateStr)
      .sort((a, b) => a.startMinutes - b.startMinutes)
    return { allDay, timed }
  }

  const visibleAllDayEvents = useMemo(() => {
    const first = visibleDates[0]
    const last = visibleDates[visibleDates.length - 1]
    return scheduledEvents.filter((ev) => {
      if (!ev.isAllDay) return false
      const end = ev.endDate || ev.date
      return ev.date <= last && end >= first
    })
  }, [scheduledEvents, visibleDates])

  const activeDetailDate =
    rightPane?.kind === 'day'
      ? rightPane.date
      : selectedEvent?.date || calendarAnchorDate
  const activeDayMarker = dayMarkers.find((m) => m.date === activeDetailDate)
  const linkedTask = selectedEvent?.linkedTaskId
    ? tasks.find((t) => t.id === selectedEvent.linkedTaskId)
    : undefined

  const draggingUnscheduled = events.find((e) => e.id === draggingUnscheduledId)
  const isNowInTimeline =
    currentTimeMinutes >= START_HOUR * 60 && currentTimeMinutes <= END_HOUR * 60
  const currentLineTop = ((currentTimeMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
  const isUnscheduledOpen = rightPane?.kind === 'unscheduled'

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)] overflow-hidden">
      {/* Top Calendar Toolbar */}
      <div className="shrink-0 px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)] min-w-[116px]">
            {headerTitle}
          </h1>

          {/* Nav arrows + Today */}
          <div className="inline-flex items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => stepCalendar(-1)}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarAnchorDate(TODAY_STR)}
              className="h-7 px-2.5 rounded-[6px] text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              今天
            </button>
            <button
              type="button"
              onClick={() => stepCalendar(1)}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day / Week / Month Segmented Control */}
          <SegmentedControl<CalendarViewMode>
            value={calendarView}
            onChange={(v) => {
              setCalendarView(v)
              if (rightPane?.kind === 'day') setRightPane(null)
            }}
            options={[
              { value: 'day', label: '日' },
              { value: 'week', label: '周' },
              { value: 'month', label: '月' },
            ]}
          />
        </div>

        {/* Right Controls: Search + Filter + 农历 / 节假日 + 待排日程 + 新建 */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索日程..."
              className="h-8 w-[148px] focus:w-[190px] pl-8 pr-3 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
            />
          </div>

          <div className="relative">
            <Button
              size="sm"
              variant={filterTag ? 'soft' : 'secondary'}
              icon={<Filter className="w-3.5 h-3.5" />}
              onClick={() => setShowFilterMenu(!showFilterMenu)}
            >
              {filterTag ? `#${filterTag}` : '筛选'}
            </Button>
            {showFilterMenu && (
              <div className="absolute right-0 mt-1.5 w-48 p-2 rounded-[11px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] z-40 animate-scale-in">
                <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1 border-b border-[var(--border-subtle)] text-[11.5px] text-[var(--text-muted)]">
                  <span>按标签筛选</span>
                  {filterTag && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterTag(null)
                        setShowFilterMenu(false)
                      }}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      重置
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 p-1">
                  {tags.length === 0 ? (
                    <span className="text-[11px] text-[var(--text-muted)] px-1 py-0.5">
                      暂无标签
                    </span>
                  ) : (
                    tags.map((t) => (
                      <TagPill
                        key={t.id}
                        tag={t.name}
                        active={filterTag === t.name}
                        onClick={() => {
                          setFilterTag(filterTag === t.name ? null : t.name)
                          setShowFilterMenu(false)
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Separated 农历 & 节假日 toggles */}
          <div className="flex items-center gap-3 px-3 h-8 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <Switch checked={showLunar} onChange={setShowLunar} label="农历" size="sm" />
            <span className="w-[1px] h-3.5 bg-[var(--border-subtle)]" />
            <Switch checked={showHolidays} onChange={setShowHolidays} label="节假日" size="sm" />
          </div>

          {/* Right-side 「待排日程」 toggle button with live badge */}
          <Button
            size="sm"
            variant={isUnscheduledOpen ? 'soft' : 'secondary'}
            icon={
              isUnscheduledOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )
            }
            onClick={() =>
              setRightPane(isUnscheduledOpen ? null : { kind: 'unscheduled' })
            }
          >
            <span>待排日程</span>
            {totalUnscheduledCount > 0 && (
              <span className="ml-0.5 px-1.5 py-[0.5px] rounded-full text-[10.5px] font-mono-num font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                {totalUnscheduledCount}
              </span>
            )}
          </Button>

          {/* + 新建 opens Draft Form with NO preset date! */}
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => openCreateForm('')}
          >
            新建
          </Button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* SIDE-BY-SIDE RESIZABLE SPLIT WORKSPACE: Left Calendar + Right Pane  */}
      {/* =================================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANE: Calendar Canvas (smoothly compresses when Right Pane opens) */}
        <div
          key={calendarView}
          className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden animate-calendar-morph"
        >
          {calendarView === 'month' ? (
            /* ===================== MONTH VIEW ===================== */
            <div className="flex-1 flex flex-col min-h-0">
              <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] shrink-0">
                {(preferences.weekStartsOn === 'sunday'
                  ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
                  : ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
                ).map((day, idx) => (
                  <div
                    key={day}
                    className={`py-2.5 text-center text-[12px] font-semibold ${
                      idx >= 5
                        ? 'text-[var(--accent)]/75 bg-[var(--accent-soft)]/14'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="flex-1 flex flex-col min-h-0">
                {monthWeeks.map((week, wIdx) => {
                  const weekStart = week[0]
                  const weekEnd = week[6]
                  const multiDayEvents = scheduledEvents.filter((ev) => {
                    const end = ev.endDate || ev.date
                    const isSpan = Boolean(ev.endDate && ev.endDate > ev.date)
                    return isSpan && ev.date <= weekEnd && end >= weekStart
                  })

                  return (
                    <div
                      key={wIdx}
                      className="relative flex-1 grid grid-cols-7 border-b border-[var(--border-subtle)] last:border-b-0 min-h-[108px]"
                    >
                      {week.map((dateStr, colIdx) => {
                        const dObj = parseDate(dateStr)
                        const isCurrentMonth = dObj.getMonth() === displayMonth0
                        const isWeekend = colIdx >= 5
                        const isToday = dateStr === TODAY_STR
                        const isSelectedDay =
                          (rightPane?.kind === 'day' && rightPane.date === dateStr) ||
                          (rightPane?.kind === 'create' && draft.date === dateStr)
                        const isHover = monthHoverDate === dateStr
                        const meta = getLunarMeta(dateStr)
                        const marker = dayMarkers.find((m) => m.date === dateStr)
                        const singleDayEvents = scheduledEvents
                          .filter(
                            (ev) => ev.date === dateStr && (!ev.endDate || ev.endDate === ev.date),
                          )
                          .sort((a, b) => a.startMinutes - b.startMinutes)
                        const maxVisible = multiDayEvents.length > 0 ? 2 : 3
                        const hiddenCount = Math.max(0, singleDayEvents.length - maxVisible)

                        return (
                          <div
                            key={dateStr}
                            title={
                              rightPane?.kind === 'create'
                                ? '单击将此日期填入右侧新建表单'
                                : '单击展开当日全部日程，双击进入日视图'
                            }
                            onClick={() => handleMonthDayClick(dateStr)}
                            onDoubleClick={() => jumpToDayView(dateStr)}
                            onDragOver={(e) => {
                              e.preventDefault()
                              setMonthHoverDate(dateStr)
                            }}
                            onDragLeave={() => {
                              if (monthHoverDate === dateStr) setMonthHoverDate(null)
                            }}
                            onDrop={(e) => handleMonthDrop(dateStr, e)}
                            className={`relative border-r border-[var(--border-subtle)] last:border-r-0 p-2 flex flex-col transition-colors cursor-pointer ${
                              isHover
                                ? 'bg-[var(--accent-soft)]/50 ring-2 ring-inset ring-[var(--accent)]'
                                : isSelectedDay
                                  ? 'bg-[var(--accent-soft)]/24 ring-[1.5px] ring-inset ring-[var(--accent)]'
                                  : !isCurrentMonth
                                    ? 'month-adjacent-cell hover:brightness-97'
                                    : isToday
                                      ? 'bg-[var(--accent-soft)]/18'
                                      : isWeekend
                                        ? 'bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-hover)]'
                                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)]/75'
                            }`}
                          >
                            {/* Top Row: Day number + Lunar + Holiday / Micro Icon */}
                            <div className="flex items-start justify-between gap-1 shrink-0 min-h-[24px]">
                              <div className="flex items-center gap-1 min-w-0 flex-wrap">
                                <span
                                  className={`font-mono-num text-[13px] font-semibold leading-none shrink-0 ${
                                    isToday
                                      ? 'px-1.5 py-0.5 rounded-[6px] bg-[var(--accent)] text-white'
                                      : showHolidays && meta.holidayName && isCurrentMonth
                                        ? 'text-[#C84B47] dark:text-[#F07A76]'
                                        : isCurrentMonth
                                          ? 'text-[var(--text-primary)]'
                                          : 'text-[var(--text-muted)]/65 font-medium'
                                  }`}
                                >
                                  {!isCurrentMonth
                                    ? `${dObj.getMonth() + 1}/${dObj.getDate()}`
                                    : dObj.getDate()}
                                </span>

                                {!isCurrentMonth && dObj.getDate() === 1 && (
                                  <span className="px-1 py-[1px] rounded-[4px] bg-[var(--bg-subtle)] text-[9.5px] font-semibold text-[var(--text-muted)] border border-[var(--border-subtle)]">
                                    次月
                                  </span>
                                )}

                                {showLunar && (
                                  <span
                                    className={`text-[10.5px] whitespace-nowrap ${
                                      isCurrentMonth
                                        ? 'text-[var(--text-muted)]'
                                        : 'text-[var(--text-muted)]/55'
                                    }`}
                                  >
                                    {meta.lunar}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {showHolidays && (meta.holidayName || meta.solarTerm) && (
                                  <span
                                    title={meta.holidayName || meta.solarTerm}
                                    className={`inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[6px] text-[10.5px] font-semibold border shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
                                      meta.holidayName
                                        ? 'bg-[#D9534F]/12 text-[#C23B37] dark:text-[#F48A86] border-[#D9534F]/28'
                                        : 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]/50'
                                    } ${!isCurrentMonth ? 'opacity-75' : ''}`}
                                  >
                                    {meta.holidayIcon && (
                                      <HolidayVectorIcon
                                        type={meta.holidayIcon}
                                        className="w-3.5 h-3.5 shrink-0"
                                      />
                                    )}
                                    <span className="whitespace-nowrap">
                                      {meta.holidayName || meta.solarTerm}
                                    </span>
                                  </span>
                                )}

                                {showHolidays && meta.holidayBadge && (
                                  <span className="inline-flex items-center justify-center w-[20px] h-[20px] rounded-[5px] text-[10.5px] font-bold bg-[#D9534F]/16 text-[#C23B37] dark:text-[#F48A86] border border-[#D9534F]/25">
                                    {meta.holidayBadge}
                                  </span>
                                )}

                                {marker && (
                                  <span
                                    title={`日期微标：${marker.label}`}
                                    className="w-[21px] h-[21px] rounded-[6px] bg-[var(--bg-subtle)] text-[var(--accent)] flex items-center justify-center border border-[var(--border-subtle)]"
                                  >
                                    <DateMicroIcon icon={marker.icon} className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Single-day colored pills */}
                            <div
                              className={`mt-auto pt-1 space-y-1 ${
                                !isCurrentMonth ? 'opacity-65 hover:opacity-95 transition-opacity' : ''
                              }`}
                              style={{
                                marginTop: multiDayEvents.length > 0 ? 30 : 6,
                              }}
                            >
                              {singleDayEvents.slice(0, maxVisible).map((ev) => (
                                <div
                                  key={ev.id}
                                  draggable
                                  onDragStart={(e) => {
                                    e.stopPropagation()
                                    setDraggingMonthEventId(ev.id)
                                    e.dataTransfer.setData('text/fstempo-event', ev.id)
                                  }}
                                  onDragEnd={() => {
                                    setDraggingMonthEventId(null)
                                    setMonthHoverDate(null)
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openEventDetail(
                                      ev.id,
                                      rightPane?.kind === 'unscheduled'
                                        ? 'unscheduled'
                                        : { day: dateStr },
                                    )
                                  }}
                                  style={getToneStyle(ev.tone)}
                                  className={`px-2 py-[3px] rounded-[6px] border-l-[3px] text-[11.5px] font-medium flex items-center justify-between gap-1 drag-grab transition-all ${
                                    selectedEvent?.id === ev.id
                                      ? 'ring-[1.5px] ring-[var(--accent)] shadow-xs'
                                      : 'hover:brightness-[0.96]'
                                  }`}
                                >
                                  <span className="truncate">{ev.title}</span>
                                  {!ev.isAllDay && (
                                    <span className="font-mono-num text-[10px] opacity-70 shrink-0">
                                      {minutesToTime(ev.startMinutes)}
                                    </span>
                                  )}
                                </div>
                              ))}

                              {hiddenCount > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleMonthDayClick(dateStr)
                                  }}
                                  className="w-full text-left px-2 py-[2px] rounded-[5px] text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-soft)]/70 hover:bg-[var(--accent-soft)] transition-colors cursor-pointer truncate"
                                >
                                  +{hiddenCount} 项 · 展开全部
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}

                      {/* Multi-day Continuous Spanning Bars */}
                      {multiDayEvents.map((ev, idx) => {
                        const evEnd = ev.endDate || ev.date
                        const startCol = Math.max(0, diffDays(weekStart, ev.date))
                        const endCol = Math.min(6, diffDays(weekStart, evEnd))
                        const spanCols = endCol - startCol + 1
                        return (
                          <div
                            key={`${ev.id}-${wIdx}`}
                            draggable
                            onDragStart={(e) => {
                              setDraggingMonthEventId(ev.id)
                              e.dataTransfer.setData('text/fstempo-event', ev.id)
                            }}
                            onDragEnd={() => {
                              setDraggingMonthEventId(null)
                              setMonthHoverDate(null)
                            }}
                            onClick={(e) => {
                              e.stopPropagation()
                              openEventDetail(ev.id)
                            }}
                            style={{
                              left: `calc(${(startCol / 7) * 100}% + 5px)`,
                              width: `calc(${(spanCols / 7) * 100}% - 10px)`,
                              top: 34 + idx * 25,
                              backgroundColor: `var(--tone-${ev.tone}-border)`,
                            }}
                            className={`absolute z-10 h-[23px] px-2.5 rounded-[6px] text-white text-[11.5px] font-medium flex items-center justify-between shadow-xs drag-grab hover:brightness-105 transition ${
                              selectedEvent?.id === ev.id
                                ? 'ring-2 ring-offset-1 ring-[var(--accent)]'
                                : ''
                            }`}
                          >
                            <span className="truncate">{ev.title}</span>
                            {ev.importantReminder && (
                              <Bell className="w-3 h-3 shrink-0 opacity-90 ml-1" />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            /* ===================== WEEK / DAY TIME GRID VIEW ===================== */
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Column Date Headers */}
              <div className="shrink-0 flex border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-[6px]">
                <div className="w-[56px] shrink-0" />
                <div
                  className="flex-1 grid"
                  style={{ gridTemplateColumns: `repeat(${visibleDates.length}, minmax(0, 1fr))` }}
                >
                  {visibleDates.map((d, idx) => {
                    const isToday = d === TODAY_STR
                    const isWeekend = calendarView === 'week' && idx >= 5
                    const isDraftDate = rightPane?.kind === 'create' && draft.date === d
                    const meta = getLunarMeta(d)
                    return (
                      <div
                        key={d}
                        onClick={() => {
                          if (rightPane?.kind === 'create') {
                            setDraft((prev) => ({ ...prev, date: d }))
                            pushToast(`已填入日期 ${formatMonthDay(d)}`)
                          }
                        }}
                        onDoubleClick={() => {
                          if (calendarView === 'week') jumpToDayView(d)
                        }}
                        title={
                          rightPane?.kind === 'create'
                            ? '单击填入此日期'
                            : calendarView === 'week'
                              ? '双击跳转到当日视图'
                              : undefined
                        }
                        className={`py-2.5 px-1.5 text-center border-l border-[var(--border-subtle)] transition-colors ${
                          calendarView === 'week' || rightPane?.kind === 'create'
                            ? 'cursor-pointer hover:bg-[var(--bg-surface-hover)]'
                            : ''
                        } ${
                          isDraftDate
                            ? 'bg-[var(--accent-soft)]/35 ring-1 ring-inset ring-[var(--accent)]'
                            : isWeekend
                              ? 'bg-[var(--accent-soft)]/10'
                              : ''
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1 flex-wrap">
                          <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                            {getWeekdayName(d)}
                          </span>
                          {showHolidays && (meta.holidayName || meta.solarTerm) && (
                            <span
                              className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-[5px] text-[10px] font-semibold ${
                                meta.holidayName
                                  ? 'bg-[#D9534F]/14 text-[#C23B37] dark:text-[#F48A86]'
                                  : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              }`}
                            >
                              {meta.holidayIcon && (
                                <HolidayVectorIcon type={meta.holidayIcon} className="w-3 h-3" />
                              )}
                              {meta.holidayName || meta.solarTerm}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center justify-center gap-1 text-[11px] whitespace-nowrap overflow-hidden">
                          <span
                            className={`font-mono-num px-1.5 py-[1px] rounded-full font-semibold shrink-0 ${
                              isToday
                                ? 'bg-[var(--accent)] text-white'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {formatShortSlash(d)}
                          </span>
                          {showLunar && (
                            <span className="text-[var(--text-muted)] truncate">{meta.lunar}</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* All-day Events Strip */}
              {visibleAllDayEvents.length > 0 && (
                <div className="shrink-0 flex border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-[6px]">
                  <div className="w-[56px] shrink-0 flex items-center justify-end pr-2.5 text-[11px] font-medium text-[var(--text-muted)]">
                    全天
                  </div>
                  <div className="flex-1 relative py-1.5 border-l border-[var(--border-subtle)] min-h-[34px] space-y-1">
                    {visibleAllDayEvents.map((ev) => {
                      const evEnd = ev.endDate || ev.date
                      const startIdx = Math.max(0, visibleDates.indexOf(ev.date))
                      const endIdx =
                        visibleDates.indexOf(evEnd) === -1
                          ? visibleDates.length - 1
                          : visibleDates.indexOf(evEnd)
                      const span = Math.max(1, endIdx - startIdx + 1)
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEventDetail(ev.id)}
                          style={{
                            marginLeft: `calc(${(startIdx / visibleDates.length) * 100}% + 4px)`,
                            width: `calc(${(span / visibleDates.length) * 100}% - 8px)`,
                            backgroundColor: `var(--tone-${ev.tone}-border)`,
                          }}
                          className="h-[24px] px-2.5 rounded-[6px] text-white text-[12px] font-medium text-left truncate shadow-xs hover:brightness-105 transition cursor-pointer block"
                        >
                          {ev.title}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Scrollable Time Grid */}
              <div className="flex-1 overflow-y-auto pt-3 pb-5 select-none">
                <div
                  className="relative flex"
                  style={{ height: (END_HOUR - START_HOUR) * HOUR_HEIGHT }}
                >
                  {/* Left Time Gutter */}
                  <div className="w-[56px] shrink-0 relative pr-2.5 text-right">
                    {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => (
                      <div
                        key={i}
                        style={{ top: i * HOUR_HEIGHT - 7 }}
                        className="absolute right-2.5 text-[11px] font-mono-num text-[var(--text-muted)]"
                      >
                        {String(START_HOUR + i).padStart(2, '0')}:00
                      </div>
                    ))}
                    {isNowInTimeline && (
                      <div
                        style={{ top: currentLineTop - 9 }}
                        className="absolute right-1.5 px-1.5 py-[1px] rounded-[5px] bg-[var(--accent)] text-white text-[10.5px] font-mono-num font-semibold z-[26]"
                      >
                        {minutesToTime(currentTimeMinutes)}
                      </div>
                    )}
                  </div>

                  {/* Multi-column Interactive Grid */}
                  <div
                    ref={weekGridRef}
                    onPointerDown={startWeekEmptyCreate}
                    onDragOver={(e) => {
                      if (!draggingUnscheduledId) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = 'move'
                      setDropSlot(pointToDateAndMinutes(e.clientX, e.clientY))
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDropSlot(null)
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      const unschedId =
                        e.dataTransfer.getData('text/fstempo-unscheduled') || draggingUnscheduledId
                      if (unschedId) {
                        const hit = pointToDateAndMinutes(e.clientX, e.clientY)
                        scheduleUnscheduledEvent(unschedId, hit.date, hit.minutes)
                      }
                      setDropSlot(null)
                      setDraggingUnscheduledId(null)
                    }}
                    className="relative flex-1 grid"
                    style={{
                      gridTemplateColumns: `repeat(${visibleDates.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {/* Horizontal hour lines */}
                    {Array.from({ length: END_HOUR - START_HOUR }, (_, i) => (
                      <div
                        key={i}
                        style={{ top: i * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                        className="absolute left-0 right-0 border-t border-[var(--border-subtle)] pointer-events-none"
                      >
                        <div
                          style={{ top: HOUR_HEIGHT / 2 }}
                          className="absolute left-0 right-0 border-t border-dashed border-[var(--border-subtle)]/45"
                        />
                      </div>
                    ))}

                    {/* Current time indicator line (always above cards!) */}
                    {isNowInTimeline && (
                      <div
                        style={{ top: currentLineTop }}
                        className="absolute left-0 right-0 z-[25] pointer-events-none flex items-center"
                      >
                        <span className="w-2.5 h-2.5 -ml-1.5 rounded-full bg-[var(--accent)] ring-4 ring-[var(--accent)]/20" />
                        <div className="flex-1 h-[1.5px] bg-[var(--accent)]/85 shadow-[0_0_4px_rgba(59,98,196,0.35)]" />
                      </div>
                    )}

                    {/* Day Columns */}
                    {visibleDates.map((dayStr, colIdx) => {
                      const isToday = dayStr === TODAY_STR
                      const isWeekend = calendarView === 'week' && colIdx >= 5
                      const dayEvents = scheduledEvents.filter((ev) => {
                        if (ev.isAllDay) return false
                        if (gridDrag && gridDrag.type !== 'create' && gridDrag.eventId === ev.id) {
                          return gridDrag.currDate === dayStr
                        }
                        return ev.date === dayStr
                      })

                      const adjustedEvents = dayEvents.map((ev) => {
                        if (gridDrag && gridDrag.type !== 'create' && gridDrag.eventId === ev.id) {
                          return {
                            ...ev,
                            startMinutes: gridDrag.currStart,
                            endMinutes: gridDrag.currEnd,
                          }
                        }
                        return ev
                      })

                      const positioned = layoutOverlappingEvents(adjustedEvents)

                      return (
                        <div
                          key={dayStr}
                          className={`relative border-l border-[var(--border-subtle)] ${
                            isToday
                              ? 'bg-[var(--accent-soft)]/14'
                              : isWeekend
                                ? 'bg-[var(--bg-subtle)]/28'
                                : ''
                          }`}
                        >
                          {/* Positioned Events */}
                          {positioned.map(({ event: ev, col, totalCols, hasConflict }) => {
                            const isDragged =
                              gridDrag && gridDrag.type !== 'create' && gridDrag.eventId === ev.id
                            const top = ((ev.startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
                            const height = Math.max(
                              32,
                              ((ev.endMinutes - ev.startMinutes) / 60) * HOUR_HEIGHT - 2,
                            )
                            const durationMins = ev.endMinutes - ev.startMinutes
                            const widthPct = 100 / totalCols
                            const leftPct = col * widthPct
                            const isSelected = selectedEvent?.id === ev.id
                            const sharedFocusMins = getSharedFocusMinutes({ eventId: ev.id })
                            const showRichDetail =
                              height >= 72 && (calendarView === 'day' || totalCols === 1)
                            const evTags = getEventTags(ev)
                            const rawNotes = (ev.notes ?? '').trim()

                            return (
                              <div
                                key={ev.id}
                                data-cal-event="true"
                                onPointerDown={(e) => startWeekEventPointer(e, ev, 'move')}
                                style={{
                                  ...getToneStyle(ev.tone),
                                  top,
                                  height,
                                  left: `calc(${leftPct}% + 3px)`,
                                  width: `calc(${widthPct}% - 6px)`,
                                  zIndex: isDragged ? 35 : isSelected ? 22 : 12,
                                }}
                                className={`group absolute rounded-[10px] border-l-[3.5px] px-2.5 py-1.5 overflow-hidden drag-grab transition-shadow flex flex-col ${
                                  ev.completed ? 'opacity-68 hover:opacity-95' : ''
                                } ${
                                  isDragged
                                    ? 'shadow-[var(--shadow-drag)] ring-2 ring-[var(--accent)] opacity-95'
                                    : isSelected
                                      ? 'ring-2 ring-[var(--accent)]/80 shadow-sm'
                                      : 'hover:shadow-md hover:brightness-[0.98]'
                                }`}
                              >
                                {/* TOP Edge Resize Handle */}
                                <div
                                  onPointerDown={(e) => startWeekEventPointer(e, ev, 'resize-top')}
                                  title="拖动上边线调整开始时间"
                                  className="absolute left-2 right-2 top-0 h-2.5 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                >
                                  <span className="w-7 h-[3px] rounded-full bg-current opacity-40" />
                                </div>

                                {/* Row 1: Check + Title + Quick Focus */}
                                <div className="flex items-center justify-between gap-1.5 shrink-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <button
                                      type="button"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        toggleEventComplete(ev.id)
                                      }}
                                      title={
                                        ev.linkedTaskId
                                          ? '勾选完成（与绑定待办实时同步）'
                                          : '标记日程完成'
                                      }
                                      className={`w-[14px] h-[14px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                        ev.completed
                                          ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                                          : 'border-current/45 bg-[var(--bg-surface)]/55 hover:border-current'
                                      }`}
                                    >
                                      {ev.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                    </button>
                                    <span
                                      className={`text-[12.5px] font-semibold leading-snug truncate ${
                                        ev.completed ? 'line-through opacity-75' : ''
                                      }`}
                                    >
                                      {ev.title}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {hasConflict && (
                                      <span
                                        title="存在时段重叠"
                                        className="w-1.5 h-1.5 rounded-full bg-[#D68B33]"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        startFocusForItem({
                                          title: ev.title,
                                          tag: ev.tag,
                                          eventId: ev.id,
                                        })
                                      }}
                                      title="立即专注"
                                      className="opacity-0 group-hover:opacity-100 w-4.5 h-4.5 rounded-full bg-[var(--bg-surface)]/90 text-[var(--accent)] flex items-center justify-center shadow-xs hover:scale-110 transition-all cursor-pointer"
                                    >
                                      <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Row 2: Fused Time + Tag Chips */}
                                {height >= 36 && (
                                  <div className="flex items-center flex-wrap gap-1 mt-1 shrink-0 overflow-hidden max-h-[22px]">
                                    <EventTimeChip
                                      startMinutes={ev.startMinutes}
                                      endMinutes={ev.endMinutes}
                                      showDuration={totalCols === 1 && height >= 48}
                                      compact
                                    />
                                    {(calendarView === 'day' || totalCols === 1) && (
                                      <EventTagChips tags={evTags} max={2} compact />
                                    )}
                                    {!showRichDetail &&
                                      ev.linkedTaskId &&
                                      (calendarView === 'day' || totalCols === 1) && (
                                        <Link2 className="w-3 h-3 shrink-0 opacity-75" />
                                      )}
                                  </div>
                                )}

                                {showRichDetail && (
                                  <div className="mt-1.5 flex-1 min-h-0 flex flex-col justify-between gap-1 overflow-hidden">
                                    {rawNotes && (
                                      <EventNotePreview
                                        notes={rawNotes}
                                        clampClass={height >= 120 ? 'line-clamp-3' : 'line-clamp-2'}
                                        className="text-[11px]"
                                      />
                                    )}
                                    {(ev.linkedTaskId ||
                                      sharedFocusMins > 0 ||
                                      ev.reminder ||
                                      (ev.repeatRule && ev.repeatRule !== '不重复')) && (
                                      <div className="flex items-center flex-wrap gap-1 mt-auto pt-0.5">
                                        <EventStatusChips
                                          linkedTaskId={ev.linkedTaskId}
                                          sharedFocusMins={sharedFocusMins}
                                          reminder={ev.reminder}
                                          importantReminder={ev.importantReminder}
                                          repeatRule={ev.repeatRule}
                                          compact
                                        />
                                      </div>
                                    )}
                                  </div>
                                )}

                                {isDragged && gridDrag.moved && (
                                  <div className="absolute right-1.5 bottom-1.5 px-1.5 py-0.5 rounded-[5px] bg-[var(--accent)] text-white text-[10px] font-mono-num font-semibold shadow-sm pointer-events-none z-20">
                                    {minutesToTime(ev.startMinutes)}-
                                    {minutesToTime(ev.endMinutes)}
                                  </div>
                                )}

                                {/* BOTTOM Edge Resize Handle */}
                                <div
                                  onPointerDown={(e) =>
                                    startWeekEventPointer(e, ev, 'resize-bottom')
                                  }
                                  title="拖动下边线调整结束时间"
                                  className="absolute left-2 right-2 bottom-0 h-2.5 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                >
                                  <span className="w-7 h-[3px] rounded-full bg-current opacity-40" />
                                </div>
                              </div>
                            )
                          })}

                          {/* Drag-to-Create Selection Box (live drag or awaiting secondary confirmation) */}
                          {((gridDrag?.type === 'create' && gridDrag.date === dayStr) ||
                            (pendingDragSlot && pendingDragSlot.date === dayStr)) && (() => {
                            const s =
                              gridDrag?.type === 'create'
                                ? gridDrag.currStart
                                : pendingDragSlot!.startMinutes
                            const e =
                              gridDrag?.type === 'create'
                                ? gridDrag.currEnd
                                : pendingDragSlot!.endMinutes
                            return (
                              <div
                                style={{
                                  top: ((s - START_HOUR * 60) / 60) * HOUR_HEIGHT,
                                  height: Math.max(24, ((e - s) / 60) * HOUR_HEIGHT),
                                }}
                                className="absolute left-1 right-1 z-30 rounded-[8px] bg-[var(--accent-soft)] border-[1.5px] border-dashed border-[var(--accent)] px-2 py-1 pointer-events-none"
                              >
                                <div className="text-[10.5px] font-mono-num font-semibold text-[var(--accent)]">
                                  {minutesToTime(s)}-{minutesToTime(e)} ({formatDurationLabel(e - s)})
                                </div>
                              </div>
                            )
                          })()}

                          {/* Magnetic Drop Preview when dragging from Right 「待排日程表」 */}
                          {dropSlot && dropSlot.date === dayStr && draggingUnscheduled && (
                            (() => {
                              const dur = Math.max(
                                30,
                                draggingUnscheduled.endMinutes - draggingUnscheduled.startMinutes || 60,
                              )
                              return (
                                <div
                                  style={{
                                    top: ((dropSlot.minutes - START_HOUR * 60) / 60) * HOUR_HEIGHT,
                                    height: Math.max(36, (dur / 60) * HOUR_HEIGHT),
                                  }}
                                  className="absolute left-1 right-1 z-30 rounded-[9px] bg-[var(--accent-soft)] border-2 border-dashed border-[var(--accent)] px-2 py-1.5 pointer-events-none animate-scale-in"
                                >
                                  <div className="flex items-center gap-1 text-[10.5px] font-mono-num font-semibold text-[var(--accent)]">
                                    <CalendarPlus className="w-3 h-3 shrink-0" />
                                    {minutesToTime(dropSlot.minutes)}-
                                    {minutesToTime(dropSlot.minutes + dur)}
                                  </div>
                                  <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate mt-0.5">
                                    {draggingUnscheduled.title}
                                  </div>
                                </div>
                              )
                            })()
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* RESIZABLE SPLIT DIVIDER + RIGHT SPLIT PANE (Compresses Calendar!) */}
        {/* ================================================================= */}
        {rightPane && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              onPointerDown={startSplitResize}
              onDoubleClick={resetSplitWidth}
              title="左右拖动调整分栏宽度，双击恢复默认宽度"
              className="group relative w-[9px] -mx-[4px] z-20 shrink-0 flex items-center justify-center cursor-col-resize select-none"
            >
              <div
                className={`w-[1px] h-full transition-all duration-150 ${
                  isResizingSplit
                    ? 'w-[2px] bg-[var(--accent)]'
                    : 'bg-[var(--border-subtle)] group-hover:w-[2px] group-hover:bg-[var(--accent)]/75'
                }`}
              />
              <div
                className={`absolute w-[5px] h-10 rounded-full transition-all duration-150 ${
                  isResizingSplit
                    ? 'bg-[var(--accent)] opacity-100 scale-y-110'
                    : 'bg-[var(--text-muted)]/35 opacity-0 group-hover:opacity-100 group-hover:bg-[var(--accent)]'
                }`}
              />
            </div>

            <aside
              key={
                rightPane.kind === 'event'
                  ? `ev-${rightPane.eventId}`
                  : rightPane.kind === 'day'
                    ? `day-${rightPane.date}`
                    : rightPane.kind
              }
              style={{ width: rightPaneWidth }}
              className="shrink-0 bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] flex flex-col min-h-0 animate-slide-in-right"
            >
              {/* MODE 1: 「待排日程表」 (Unscheduled Calendar Events ONLY!) */}
              {rightPane.kind === 'unscheduled' && (
                <>
                  <div className="shrink-0 px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Inbox className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <span className="text-[14.5px] font-bold text-[var(--text-primary)]">
                          待排日程表
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono-num font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                          {unscheduledEvents.length}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                        拖动卡片到左侧日历即可排程
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRightPane(null)}
                      className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                      title="收起分栏 (ESC)"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {unscheduledEvents.length === 0 ? (
                      <div className="py-14 text-center space-y-2">
                        <Sparkles className="w-7 h-7 text-[var(--accent)]/55 mx-auto" />
                        <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                          待排日程已全部排完
                        </div>
                        <p className="text-[12px] text-[var(--text-muted)] px-4">
                          点击下方「新建待排日程」，或点击顶部「+ 新建」留空日期即可添加到此处
                        </p>
                      </div>
                    ) : (
                      unscheduledEvents.map((ev) => {
                        const dur = Math.max(30, ev.endMinutes - ev.startMinutes || 60)
                        return (
                          <div
                            key={ev.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingUnscheduledId(ev.id)
                              e.dataTransfer.setData('text/fstempo-unscheduled', ev.id)
                              e.dataTransfer.effectAllowed = 'move'
                            }}
                            onDragEnd={() => {
                              setDraggingUnscheduledId(null)
                              setDropSlot(null)
                              setMonthHoverDate(null)
                            }}
                            onClick={() => openEventDetail(ev.id, 'unscheduled')}
                            style={getToneStyle(ev.tone)}
                            className={`group p-3 rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] transition-all cursor-pointer drag-grab hover:shadow-sm hover:brightness-[0.98] ${
                              draggingUnscheduledId === ev.id ? 'opacity-40 scale-[0.98]' : ''
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <GripVertical className="w-3.5 h-3.5 opacity-45 group-hover:opacity-85 mt-0.5 -ml-1 shrink-0 transition-opacity" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13.5px] font-semibold truncate">
                                    {ev.title}
                                  </span>
                                  <span className="shrink-0 text-[10.5px] font-mono-num px-1.5 py-[1px] rounded-[4px] bg-black/6 dark:bg-white/10 opacity-85">
                                    {ev.isAllDay ? '全天' : formatDurationLabel(dur)}
                                  </span>
                                </div>
                                {(getEventTags(ev).length > 0 || ev.importantReminder) && (
                                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                    {getEventTags(ev).map((t) => (
                                      <span
                                        key={t}
                                        className="text-[10.5px] px-1.5 py-[1px] rounded-[4px] bg-black/6 dark:bg-white/10 font-medium"
                                      >
                                        #{t}
                                      </span>
                                    ))}
                                    {ev.importantReminder && (
                                      <span className="inline-flex items-center gap-0.5 text-[10.5px] text-[#C84B47] dark:text-[#F07A76] font-medium">
                                        <Bell className="w-3 h-3" />
                                        重要
                                      </span>
                                    )}
                                  </div>
                                )}
                                {ev.notes && (
                                  <EventNotePreview
                                    notes={ev.notes}
                                    clampClass="line-clamp-3"
                                    className="mt-1.5 text-[11.5px]"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>

                  <div className="shrink-0 p-3.5 border-t border-[var(--border-subtle)]">
                    <Button
                      variant="soft"
                      size="md"
                      className="w-full"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => openCreateForm('', 'unscheduled')}
                    >
                      新建待排日程
                    </Button>
                  </div>
                </>
              )}

              {/* MODE 2: 「新建日程」 Draft Form (NO default date — user chooses!) */}
              {rightPane.kind === 'create' && (
                <form onSubmit={handleSaveDraft} className="flex-1 flex flex-col min-h-0">
                  <div className="shrink-0 px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {rightPane.returnTo && (
                        <button
                          type="button"
                          onClick={() =>
                            setRightPane(
                              rightPane.returnTo === 'unscheduled'
                                ? { kind: 'unscheduled' }
                                : { kind: 'day', date: rightPane.returnTo!.day },
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          返回
                        </button>
                      )}
                      <span className="text-[14.5px] font-bold text-[var(--text-primary)]">
                        新建日程
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRightPane(null)}
                      className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Title */}
                    <div>
                      <input
                        autoFocus
                        required
                        value={draft.title}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        placeholder="输入日程标题..."
                        className="w-full bg-transparent text-[17px] font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none border-b border-[var(--border-subtle)] focus:border-[var(--accent)] pb-1.5"
                      />
                      <div className="mt-2.5">
                        <TagMultiPicker
                          compact
                          selected={draft.tags}
                          onChange={(next) => setDraft((p) => ({ ...p, tags: next }))}
                        />
                      </div>
                    </div>

                    {/* Date Picker (Initially Empty! Can click left calendar to fill!) */}
                    <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] space-y-2.5 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--text-secondary)]">
                          日期（可留空存待排）
                        </span>
                        {draft.date && (
                          <button
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, date: '', endDate: '' }))}
                            className="text-[11.5px] text-[var(--text-muted)] hover:text-[#C84B47] cursor-pointer"
                          >
                            清空日期
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                            开始日期
                          </span>
                          <input
                            type="date"
                            value={draft.date}
                            onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                            className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                        <div>
                          <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                            结束日期（跨天可选）
                          </span>
                          <input
                            type="date"
                            value={draft.endDate}
                            min={draft.date || undefined}
                            disabled={!draft.date}
                            onChange={(e) => setDraft((p) => ({ ...p, endDate: e.target.value }))}
                            className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] disabled:opacity-45 focus:outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                      </div>

                      {!draft.date && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] bg-[var(--accent-soft)]/75 px-2.5 py-1.5 rounded-[7px]">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>提示：直接点击左侧日历某天即可自动填入；留空则存入待排日程表</span>
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Clock className="w-3.5 h-3.5" />
                          预计时段 / 时长
                        </span>
                        <Switch
                          checked={draft.isAllDay}
                          onChange={(v) => setDraft((p) => ({ ...p, isAllDay: v }))}
                          label="全天"
                        />
                      </div>

                      {!draft.isAllDay && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                              开始时间
                            </span>
                            <input
                              type="time"
                              value={minutesToTime(draft.startMinutes)}
                              onChange={(e) => {
                                const ns = timeInputToMinutes(e.target.value, draft.startMinutes)
                                setDraft((p) => ({
                                  ...p,
                                  startMinutes: ns,
                                  endMinutes: Math.max(ns + 30, p.endMinutes),
                                }))
                              }}
                              className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                          </div>
                          <div>
                            <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                              结束时间
                            </span>
                            <input
                              type="time"
                              value={minutesToTime(draft.endMinutes)}
                              onChange={(e) => {
                                const ne = timeInputToMinutes(e.target.value, draft.endMinutes)
                                if (ne >= draft.startMinutes + 15) {
                                  setDraft((p) => ({ ...p, endMinutes: ne }))
                                }
                              }}
                              className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Color Swatches */}
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="text-[var(--text-muted)]">日程配色</span>
                      <div className="flex items-center gap-1.5">
                        {ALL_EVENT_TONES.map((tone) => (
                          <button
                            key={tone}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, tone }))}
                            style={{ backgroundColor: `var(--tone-${tone}-border)` }}
                            className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                              draft.tone === tone
                                ? 'scale-120 ring-2 ring-offset-2 ring-[var(--accent)]'
                                : 'opacity-65 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Repeat & Reminder */}
                    <div className="space-y-2.5 text-[12.5px] pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Repeat className="w-3.5 h-3.5" />
                          重复规则
                        </span>
                        <select
                          value={draft.repeatRule}
                          onChange={(e) => setDraft((p) => ({ ...p, repeatRule: e.target.value }))}
                          className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                        >
                          <option value="不重复">不重复</option>
                          <option value="每天">每天</option>
                          <option value="仅法定工作日">仅法定工作日</option>
                          <option value="每周">每周</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Bell className="w-3.5 h-3.5" />
                          提醒
                        </span>
                        <select
                          value={draft.reminder}
                          onChange={(e) => setDraft((p) => ({ ...p, reminder: e.target.value }))}
                          className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                        >
                          <option value="准点">准点</option>
                          <option value="提前10分钟">提前10分钟</option>
                          <option value="提前15分钟">提前15分钟</option>
                          <option value="提前30分钟">提前30分钟</option>
                          <option value="提前1天 · 07:00">提前1天 · 07:00</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">重要提醒（常驻弹窗）</span>
                        <Switch
                          checked={draft.importantReminder}
                          onChange={(v) => setDraft((p) => ({ ...p, importantReminder: v }))}
                        />
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                      <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                        <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        简息 / 备注
                      </label>
                      <textarea
                        value={draft.notes}
                        onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                        rows={4}
                        placeholder="- 写下该日程的要点或备注..."
                        className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </div>
                  </div>

                  <div className="shrink-0 p-3.5 border-t border-[var(--border-subtle)] flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      onClick={() => setRightPane(null)}
                    >
                      取消
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      className="flex-1"
                      disabled={!draft.title.trim()}
                    >
                      {draft.date ? '创建日程' : '存入待排日程表'}
                    </Button>
                  </div>
                </form>
              )}

              {/* MODE 3: 「当日全部日程」 (Month single-click!) */}
              {rightPane.kind === 'day' &&
                (() => {
                  const dayDate = rightPane.date
                  const meta = getLunarMeta(dayDate)
                  const { allDay, timed } = getEventsForDate(dayDate)
                  const totalCount = allDay.length + timed.length

                  return (
                    <>
                      <div className="shrink-0 px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {rightPane.returnTo === 'unscheduled' && (
                            <button
                              type="button"
                              onClick={() => setRightPane({ kind: 'unscheduled' })}
                              className="inline-flex items-center gap-1 mb-1 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                              返回待排日程表
                            </button>
                          )}
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                              {formatMonthDay(dayDate)} {getWeekdayName(dayDate)}
                            </h3>
                            {showHolidays && (meta.holidayName || meta.solarTerm) && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-semibold bg-[#D9534F]/12 text-[#C23B37] dark:text-[#F48A86]">
                                {meta.holidayIcon && (
                                  <HolidayVectorIcon
                                    type={meta.holidayIcon}
                                    className="w-3 h-3"
                                  />
                                )}
                                {meta.holidayName || meta.solarTerm}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-[var(--text-muted)]">
                            {showLunar && <span>农历{meta.lunar}</span>}
                            <span>·</span>
                            <span className="font-mono-num">共 {totalCount} 项日程</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="xs"
                            variant="soft"
                            icon={<Maximize2 className="w-3 h-3" />}
                            onClick={() => jumpToDayView(dayDate)}
                          >
                            日视图
                          </Button>
                          <button
                            type="button"
                            onClick={() => setRightPane(null)}
                            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {/* Date Micro-Icon Setter */}
                        <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
                          <div className="flex items-center justify-between">
                            <span className="text-[12px] text-[var(--text-secondary)]">
                              当日微标
                            </span>
                            <div className="flex items-center gap-1.5">
                              {activeDayMarker ? (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] font-medium text-[var(--text-primary)]">
                                  <DateMicroIcon
                                    icon={activeDayMarker.icon}
                                    className="w-3.5 h-3.5 text-[var(--accent)]"
                                  />
                                  {activeDayMarker.label}
                                </span>
                              ) : (
                                <span className="text-[12px] text-[var(--text-muted)]">未设置</span>
                              )}
                              <Button
                                size="xs"
                                variant="secondary"
                                onClick={() => setShowIconPicker(!showIconPicker)}
                              >
                                {showIconPicker ? '收起' : '更换'}
                              </Button>
                            </div>
                          </div>
                          {showIconPicker && (
                            <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] grid grid-cols-4 gap-1.5">
                              {DATE_MICRO_ICON_LIST.map(({ id, label, Icon }) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => {
                                    setDayMarker(dayDate, id as DateMicroIconId, label)
                                    setShowIconPicker(false)
                                  }}
                                  className={`flex flex-col items-center gap-1 py-1.5 rounded-[7px] text-[10.5px] cursor-pointer ${
                                    activeDayMarker?.icon === id
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                  <span>{label}</span>
                                </button>
                              ))}
                              {activeDayMarker && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    removeDayMarker(dayDate)
                                    setShowIconPicker(false)
                                  }}
                                  className="col-span-4 py-1 text-[11px] text-[#C84B47] hover:underline cursor-pointer"
                                >
                                  清除当日微标
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {allDay.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                              全天与跨天阶段
                            </div>
                            {allDay.map((ev) => (
                              <div
                                key={ev.id}
                                onClick={() => openEventDetail(ev.id, { day: dayDate })}
                                style={getToneStyle(ev.tone)}
                                className="p-3 rounded-[10px] border-l-[3.5px] cursor-pointer hover:brightness-[0.97] transition"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13.5px] font-semibold">{ev.title}</span>
                                  {getEventTags(ev).length > 0 && (
                                    <div className="flex items-center gap-1 shrink-0">
                                      {getEventTags(ev).slice(0, 2).map((t) => (
                                        <span
                                          key={t}
                                          className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] bg-black/6 dark:bg-white/10 font-medium"
                                        >
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                {ev.notes && (
                                  <EventNotePreview
                                    notes={ev.notes}
                                    clampClass="line-clamp-3"
                                    className="mt-1 text-[11.5px]"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {timed.length > 0 ? (
                          <div className="space-y-2">
                            <div className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                              时段日程 ({timed.length})
                            </div>
                            {timed.map((ev) => (
                              <div
                                key={ev.id}
                                onClick={() => openEventDetail(ev.id, { day: dayDate })}
                                style={getToneStyle(ev.tone)}
                                className="group p-3 rounded-[10px] border-l-[3.5px] cursor-pointer hover:shadow-sm hover:brightness-[0.98] transition-all"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13.5px] font-semibold truncate">
                                    {ev.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      startFocusForItem({
                                        title: ev.title,
                                        tag: ev.tag,
                                        eventId: ev.id,
                                        navigate: true,
                                      })
                                    }}
                                    title="立即专注"
                                    className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full bg-[var(--bg-surface)]/90 text-[var(--accent)] flex items-center justify-center shadow-xs cursor-pointer transition-opacity shrink-0"
                                  >
                                    <Play className="w-3 h-3 fill-current ml-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                                  <EventTimeChip
                                    startMinutes={ev.startMinutes}
                                    endMinutes={ev.endMinutes}
                                  />
                                  <EventTagChips tags={getEventTags(ev)} max={4} />
                                </div>
                                {ev.notes && (
                                  <EventNotePreview
                                    notes={ev.notes}
                                    clampClass="line-clamp-4"
                                    className="mt-2 text-[11.5px]"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        ) : allDay.length === 0 ? (
                          <div className="py-12 text-center space-y-2">
                            <CalendarDays className="w-7 h-7 text-[var(--text-muted)]/45 mx-auto" />
                            <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                              当日暂无日程安排
                            </div>
                            <p className="text-[12px] text-[var(--text-muted)]">
                              可新建日程，或从待排日程表拖入安排
                            </p>
                          </div>
                        ) : null}
                      </div>

                      <div className="shrink-0 p-3.5 border-t border-[var(--border-subtle)]">
                        <Button
                          variant="primary"
                          size="md"
                          className="w-full"
                          icon={<Plus className="w-4 h-4" />}
                          onClick={() => openCreateForm(dayDate, { day: dayDate })}
                        >
                          在 {formatMonthDay(dayDate)} 新建日程
                        </Button>
                      </div>
                    </>
                  )
                })()}

              {/* MODE 4: 「日程详情」 Editor */}
              {rightPane.kind === 'event' && selectedEvent && (
                <>
                  <div className="shrink-0 px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {rightPane.returnTo && (
                        <button
                          type="button"
                          onClick={() =>
                            setRightPane(
                              rightPane.returnTo === 'unscheduled'
                                ? { kind: 'unscheduled' }
                                : { kind: 'day', date: rightPane.returnTo!.day },
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer transition-colors shrink-0"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          {rightPane.returnTo === 'unscheduled' ? '返回待排表' : '返回当日'}
                        </button>
                      )}
                      <span className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                        {selectedEvent.date ? '日程详情' : '待排日程详情'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRightPane(null)}
                      className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <div>
                      <input
                        value={selectedEvent.title}
                        onChange={(e) => updateEvent(selectedEvent.id, { title: e.target.value })}
                        className="w-full bg-transparent text-[17.5px] font-bold text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--accent)] pb-1"
                      />
                      <div className="mt-2.5">
                        <TagMultiPicker
                          compact
                          selected={getEventTags(selectedEvent)}
                          onChange={(next) =>
                            updateEvent(selectedEvent.id, { tags: next, tag: next[0] || '' })
                          }
                        />
                      </div>
                    </div>

                    <Button
                      variant="soft"
                      size="md"
                      className="w-full"
                      icon={<Play className="w-3.5 h-3.5 fill-current" />}
                      onClick={() =>
                        startFocusForItem({
                          title: selectedEvent.title,
                          tag: selectedEvent.tag,
                          eventId: selectedEvent.id,
                          navigate: true,
                        })
                      }
                    >
                      立即专注此日程
                    </Button>

                    {/* Editable Date & Time Range + Unschedule button */}
                    <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] space-y-2.5 text-[12.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Clock className="w-3.5 h-3.5" />
                          日期与时段
                        </span>
                        {selectedEvent.date ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateEvent(selectedEvent.id, { date: '', endDate: undefined })
                              setRightPane({ kind: 'unscheduled' })
                              pushToast(`已将「${selectedEvent.title}」退回待排日程表`)
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            <Undo2 className="w-3 h-3" />
                            退回待排
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[var(--accent)]">
                            未定日期（待排中）
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                            日期
                          </span>
                          <input
                            type="date"
                            value={selectedEvent.date}
                            onChange={(e) =>
                              updateEvent(selectedEvent.id, { date: e.target.value })
                            }
                            className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                        <div className="flex items-end pb-1 justify-end">
                          <Switch
                            checked={Boolean(selectedEvent.isAllDay)}
                            onChange={(v) => updateEvent(selectedEvent.id, { isAllDay: v })}
                            label="全天"
                          />
                        </div>
                      </div>

                      {!selectedEvent.isAllDay && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                              开始时间
                            </span>
                            <input
                              type="time"
                              value={minutesToTime(selectedEvent.startMinutes)}
                              onChange={(e) => {
                                const nextStart = timeInputToMinutes(
                                  e.target.value,
                                  selectedEvent.startMinutes,
                                )
                                const nextEnd = Math.max(nextStart + 30, selectedEvent.endMinutes)
                                updateEvent(selectedEvent.id, {
                                  startMinutes: nextStart,
                                  endMinutes: Math.min(END_HOUR * 60, nextEnd),
                                })
                              }}
                              className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                          </div>
                          <div>
                            <span className="block text-[11px] text-[var(--text-muted)] mb-1">
                              结束时间
                            </span>
                            <input
                              type="time"
                              value={minutesToTime(selectedEvent.endMinutes)}
                              onChange={(e) => {
                                const nextEnd = timeInputToMinutes(
                                  e.target.value,
                                  selectedEvent.endMinutes,
                                )
                                if (nextEnd >= selectedEvent.startMinutes + 15) {
                                  updateEvent(selectedEvent.id, { endMinutes: nextEnd })
                                }
                              }}
                              className="w-full h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 8 Rich Tone Swatches */}
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="text-[var(--text-muted)]">日程配色</span>
                      <div className="flex items-center gap-1.5">
                        {ALL_EVENT_TONES.map((tone) => (
                          <button
                            key={tone}
                            type="button"
                            onClick={() => updateEvent(selectedEvent.id, { tone })}
                            style={{ backgroundColor: `var(--tone-${tone}-border)` }}
                            className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                              selectedEvent.tone === tone
                                ? 'scale-120 ring-2 ring-offset-2 ring-[var(--accent)]'
                                : 'opacity-65 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Repeat & Reminder */}
                    <div className="space-y-2.5 text-[12.5px] pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Repeat className="w-3.5 h-3.5" />
                          重复规则
                        </span>
                        <select
                          value={selectedEvent.repeatRule}
                          onChange={(e) =>
                            updateEvent(selectedEvent.id, { repeatRule: e.target.value })
                          }
                          className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                        >
                          <option value="不重复">不重复</option>
                          <option value="每天">每天</option>
                          <option value="仅法定工作日">仅法定工作日</option>
                          <option value="每周">每周</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <Bell className="w-3.5 h-3.5" />
                          提醒
                        </span>
                        <select
                          value={selectedEvent.reminder}
                          onChange={(e) =>
                            updateEvent(selectedEvent.id, { reminder: e.target.value })
                          }
                          className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                        >
                          <option value="准点">准点</option>
                          <option value="提前10分钟">提前10分钟</option>
                          <option value="提前15分钟">提前15分钟</option>
                          <option value="提前15分钟 · 准点">提前15分钟 · 准点</option>
                          <option value="提前30分钟">提前30分钟</option>
                          <option value="提前1天 · 07:00">提前1天 · 07:00</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">重要提醒（常驻弹窗）</span>
                        <Switch
                          checked={Boolean(selectedEvent.importantReminder)}
                          onChange={(v) => updateEvent(selectedEvent.id, { importantReminder: v })}
                        />
                      </div>
                    </div>

                    {/* Bidirectional Task Binding Card (opens visual BindTaskModal!) */}
                    <div className="p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 space-y-2.5">
                      <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="w-3 h-3 text-[var(--accent)]" />
                          关联待办
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBindTaskModalOpen(true)}
                            className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            {linkedTask ? '更换' : '选择待办'}
                          </button>
                          {linkedTask && (
                            <button
                              type="button"
                              onClick={() => unbindTaskFromEvent(selectedEvent.id)}
                              className="text-[11px] text-[#C84B47] hover:underline cursor-pointer"
                            >
                              解绑
                            </button>
                          )}
                        </div>
                      </div>

                      {linkedTask ? (
                        <div className="flex items-center justify-between gap-2 p-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                          <label className="flex items-center gap-2 text-[13px] text-[var(--text-primary)] cursor-pointer min-w-0">
                            <button
                              type="button"
                              onClick={() => toggleTaskComplete(linkedTask.id)}
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                                linkedTask.completed
                                  ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                                  : 'border-[var(--text-muted)]'
                              }`}
                            >
                              {linkedTask.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                            <span
                              className={`truncate ${
                                linkedTask.completed ? 'line-through text-[var(--text-muted)]' : ''
                              }`}
                            >
                              {linkedTask.title}
                            </span>
                          </label>
                          <span className="shrink-0 text-[11px] font-mono-num text-[var(--accent)] font-semibold">
                            已专注 {linkedTask.focusMinutes}m
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setBindTaskModalOpen(true)}
                          className="w-full h-8 px-3 rounded-[8px] bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[12px] text-[var(--text-secondary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          选择或新建关联待办...
                        </button>
                      )}
                    </div>

                    {/* Notes */}
                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                      <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                        <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        简息 / 备注
                      </label>
                      <textarea
                        value={selectedEvent.notes}
                        onChange={(e) => updateEvent(selectedEvent.id, { notes: e.target.value })}
                        rows={4}
                        placeholder="- 添加日程要点或备注..."
                        className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </div>
                  </div>

                  <div className="shrink-0 p-3.5 border-t border-[var(--border-subtle)] flex items-center gap-2">
                    <Button
                      variant="danger"
                      size="md"
                      className="flex-1"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      onClick={() => {
                        deleteEvent(selectedEvent.id)
                        setRightPane(
                          rightPane.returnTo === 'unscheduled' ? { kind: 'unscheduled' } : null,
                        )
                      }}
                    >
                      删除
                    </Button>
                    <Button
                      variant="primary"
                      size="md"
                      className="flex-1"
                      onClick={() => {
                        pushToast(`已保存日程「${selectedEvent.title}」`)
                        setRightPane(
                          rightPane.returnTo === 'unscheduled'
                            ? { kind: 'unscheduled' }
                            : rightPane.returnTo
                              ? { kind: 'day', date: rightPane.returnTo.day }
                              : null,
                        )
                      }}
                    >
                      完成
                    </Button>
                  </div>
                </>
              )}
            </aside>
          </>
        )}
      </div>

      {/* Visual Schedule -> Task Binding Modal */}
      <BindTaskModal
        open={bindTaskModalOpen && Boolean(selectedEvent)}
        onClose={() => setBindTaskModalOpen(false)}
        event={selectedEvent ?? null}
        tasks={tasks}
        lists={lists}
        currentBoundTaskId={selectedEvent?.linkedTaskId}
        onSelectTask={(taskId) => {
          if (selectedEvent) bindTaskToEvent(taskId, selectedEvent.id)
        }}
        onUnbind={() => {
          if (selectedEvent) unbindTaskFromEvent(selectedEvent.id)
        }}
        onCreateAndBind={() => {
          if (!selectedEvent) return
          const created = addTask({
            title: selectedEvent.title,
            listId: lists[0]?.id || '',
            tags: getEventTags(selectedEvent),
            priority: preferences.defaultTaskPriority || 'none',
            plannedDate: selectedEvent.date || null,
            completed: Boolean(selectedEvent.completed),
            repeatRule: selectedEvent.repeatRule || '不重复',
            focusMinutes: selectedEvent.focusMinutes || 0,
            subtasks: [],
            notes: selectedEvent.notes || '',
          })
          bindTaskToEvent(created.id, selectedEvent.id)
        }}
      />

      {/* Secondary Confirmation Modal for Timeline Drag-Create */}
      <CreateEventConfirmModal
        slot={pendingDragSlot}
        startHour={START_HOUR}
        endHour={END_HOUR}
        onClose={() => setPendingDragSlot(null)}
        onConfirm={(payload) => {
          const created = addEvent({
            title: payload.title,
            date: payload.date,
            startMinutes: payload.startMinutes,
            endMinutes: payload.endMinutes,
            tag: payload.tags[0] || '',
            tags: payload.tags,
            tone: payload.tone,
            repeatRule: '不重复',
            reminder: payload.reminder,
            notes: payload.notes,
          })
          setPendingDragSlot(null)
          openEventDetail(created.id)
          pushToast(
            `已创建日程「${created.title}」(${formatMonthDay(payload.date)} ${minutesToTime(payload.startMinutes)}-${minutesToTime(payload.endMinutes)})`,
          )
        }}
      />
    </div>
  )
}
