import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Play,
  Pause,
  Square,
  Plus,
  GripVertical,
  Check,
  Clock,
  Sparkles,
  PictureInPicture2,
  X,
  CalendarPlus,
  Eye,
  Trash2,
  Bell,
  Repeat,
  FileText,
  Flag,
  Link2,
  CalendarDays,
} from 'lucide-react'
import { useApp, useFocusTimer } from '../store/AppContext'
import {
  drawerRightVariants,
  modalBackdropVariants,
} from '../utils/motion'
import {
  Button,
  PriorityBadge,
  Switch,
  TagPill,
  getTaskCardStyle,
  getToneStyle,
} from '../components/ui'
import { TagMultiPicker } from '../components/TagMultiPicker'
import { BindTaskModal } from '../components/BindTaskModal'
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
import { EmptyTasksArt } from '../components/EmptyStateArt'
import {
  formatMonthDay,
  getFullWeekdayName,
  getLunarMeta,
  layoutOverlappingEvents,
  minutesToTime,
  parseDate,
  snapMinutes,
} from '../utils/dateUtils'
import { parseQuickTaskInput } from '../utils/nlpParser'
import { CalendarEvent, EventTone, Priority, TaskItem } from '../types'

const HOUR_HEIGHT = 64 // 64px per hour for crisp adaptive card detail
const SPLIT_STORAGE_KEY = 'fstempo_today_split_ratio'

type DrawerSelection =
  | { kind: 'event'; id: string }
  | { kind: 'task'; id: string }
  | null

function formatDurationLabel(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

/**
 * Isolated subscriber for the docked mini focus capsule so 1s focus ticks
 * never trigger re-renders across the full TodayView timeline and task list.
 */
const TodayMiniFocusCapsule: React.FC<{
  draggingTaskId: string | null
  draggingTaskTitle?: string
  focusDropActive: boolean
  setFocusDropActive: (v: boolean) => void
  onDropTask: (e: React.DragEvent) => void
  isRightCompact: boolean
}> = ({
  draggingTaskId,
  draggingTaskTitle,
  focusDropActive,
  setFocusDropActive,
  onDropTask,
  isRightCompact,
}) => {
  const {
    toggleFocusRunning,
    requestEndFocusSession,
    setShowFloatingCapsule,
    showFloatingCapsule,
  } = useApp()
  const focus = useFocusTimer()

  const focusSec = focus.mode === 'countup' ? focus.elapsedSeconds : focus.secondsLeft
  const focusMM = String(Math.floor(focusSec / 60)).padStart(2, '0')
  const focusSS = String(focusSec % 60).padStart(2, '0')
  const focusPct =
    focus.mode === 'countup'
      ? Math.min(100, (focus.elapsedSeconds / Math.max(1, focus.targetMinutes * 60)) * 100)
      : Math.min(
          100,
          Math.max(0, (1 - focus.secondsLeft / Math.max(1, focus.targetMinutes * 60)) * 100),
        )

  return (
    <div
      onDragOver={(e) => {
        if (!draggingTaskId) return
        e.preventDefault()
        setFocusDropActive(true)
      }}
      onDragLeave={() => setFocusDropActive(false)}
      onDrop={onDropTask}
      className={`absolute left-5 right-5 bottom-4 rounded-[13px] bg-[var(--bg-surface)]/95 backdrop-blur-md border px-3.5 py-2.5 shadow-[var(--shadow-float)] transition-all ${
        focusDropActive
          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35 scale-[1.01]'
          : 'border-[var(--border-strong)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              focus.isRunning
                ? 'bg-[var(--accent)] animate-pulse'
                : 'bg-[var(--text-muted)]/50'
            }`}
          />
          <span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
            {focusDropActive
              ? `松开专注：${draggingTaskTitle}`
              : isRightCompact
                ? focus.linkedTitle || '自由专注'
                : focus.linkedTitle
                  ? `番茄专注 · ${focus.linkedTitle}`
                  : '自由专注'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="font-mono-num text-[15px] font-semibold text-[var(--text-primary)] mr-1">
            {focusMM}:{focusSS}
          </span>
          <button
            type="button"
            onClick={toggleFocusRunning}
            className="w-7 h-7 rounded-[7px] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title={focus.isRunning ? '暂停' : '开始'}
          >
            {focus.isRunning ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={requestEndFocusSession}
            className="w-7 h-7 rounded-[7px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[#C84B47] flex items-center justify-center transition-colors cursor-pointer"
            title="结束并记录"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
          {!isRightCompact && (
            <button
              type="button"
              onClick={() => setShowFloatingCapsule(!showFloatingCapsule)}
              className="w-7 h-7 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
              title="打开专注悬浮窗"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="mt-2 h-[3px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
          style={{ width: `${Math.max(4, focusPct)}%` }}
        />
      </div>
    </div>
  )
}

export const TodayView: React.FC = () => {
  const {
    todayStr,
    currentTimeMinutes,
    showLunar,
    lists,
    tasks,
    events,
    focusSessions,
    showFocusMapping,
    setShowFocusMapping,
    preferences,
    toggleTaskComplete,
    addTag,
    addTask,
    updateTask,
    deleteTask,
    reorderTasks,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleEventComplete,
    bindTaskToEvent,
    unbindTaskFromEvent,
    getSharedFocusMinutes,
    timeboxTaskToEvent,
    startFocusForItem,
    ensureFocusRunning,
    setActiveNav,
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

  const lunar = getLunarMeta(TODAY_STR)

  // Resizable split ratio (35% - 72%, persisted in localStorage, double-click resets to 56%)
  const [leftRatio, setLeftRatio] = useState<number>(() => {
    if (typeof window === 'undefined') return 56
    const saved = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY))
    if (!Number.isNaN(saved) && saved >= 35 && saved <= 72) return saved
    return 56
  })
  const [isResizingSplit, setIsResizingSplit] = useState(false)
  const splitContainerRef = useRef<HTMLDivElement | null>(null)

  const startSplitDrag = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsResizingSplit(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    let latest = leftRatio

    const onMove = (me: PointerEvent) => {
      const rect = splitContainerRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      const pct = ((me.clientX - rect.left) / rect.width) * 100
      latest = Math.max(35, Math.min(72, Number(pct.toFixed(2))))
      setLeftRatio(latest)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizingSplit(false)
      window.localStorage.setItem(SPLIT_STORAGE_KEY, String(latest))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const resetSplitRatio = () => {
    setLeftRatio(56)
    window.localStorage.setItem(SPLIT_STORAGE_KEY, '56')
    pushToast('已恢复默认分栏比例')
  }

  // Unified Today tasks (completed stay in-place, never moved!)
  const todayTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.deleted && t.plannedDate === TODAY_STR)
        .sort((a, b) => a.order - b.order),
    [tasks],
  )
  const completedCount = todayTasks.filter((t) => t.completed).length
  const remainingCount = todayTasks.length - completedCount
  const progressPct =
    todayTasks.length === 0 ? 100 : Math.round((completedCount / todayTasks.length) * 100)

  // Today timed events & focus sessions
  const todayEvents = useMemo(
    () => events.filter((e) => !e.isAllDay && e.date === TODAY_STR),
    [events],
  )
  const todayFocusLogs = useMemo(
    () => focusSessions.filter((s) => s.date === TODAY_STR && s.mappedToTimeline),
    [focusSessions],
  )

  // Right slide-over drawer selection (Event or Task)
  const [drawerSelection, setDrawerSelection] = useState<DrawerSelection>(null)
  const selectedEvent =
    drawerSelection?.kind === 'event'
      ? events.find((e) => e.id === drawerSelection.id) || null
      : null
  const selectedTask =
    drawerSelection?.kind === 'task'
      ? tasks.find((t) => t.id === drawerSelection.id && !t.deleted) || null
      : null

  // Close drawer with ESC
  useEffect(() => {
    if (!drawerSelection) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerSelection(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerSelection])

  // Quick Add Task state (live NLP)
  const [quickInput, setQuickInput] = useState('')
  const parsedQuick = useMemo(() => parseQuickTaskInput(quickInput), [quickInput])

  // Timeline drag state (move / resize-top / resize-bottom / create)
  const timelineRef = useRef<HTMLDivElement | null>(null)
  const [dragOp, setDragOp] = useState<
    | null
    | {
        type: 'move' | 'resize-top' | 'resize-bottom'
        eventId: string
        origStart: number
        origEnd: number
        currStart: number
        currEnd: number
        moved: boolean
      }
    | {
        type: 'create'
        anchorMin: number
        currStart: number
        currEnd: number
      }
  >(null)

  // Live preview events array so overlapping columns adapt smoothly during drag
  const renderedEvents = useMemo(() => {
    const adjusted = todayEvents.map((ev) => {
      if (
        dragOp &&
        dragOp.type !== 'create' &&
        dragOp.eventId === ev.id
      ) {
        return { ...ev, startMinutes: dragOp.currStart, endMinutes: dragOp.currEnd }
      }
      return ev
    })
    return layoutOverlappingEvents(adjusted)
  }, [todayEvents, dragOp])

  // HTML5 Drag task -> Timeline & Task reorder & Focus drop
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)
  const [timelineDropMin, setTimelineDropMin] = useState<number | null>(null)
  const [hoverReorderTaskId, setHoverReorderTaskId] = useState<string | null>(null)
  const [focusDropActive, setFocusDropActive] = useState(false)

  const draggingTask: TaskItem | undefined = tasks.find((t) => t.id === draggingTaskId)

  const yToMinutes = (clientY: number): number => {
    const rect = timelineRef.current?.getBoundingClientRect()
    if (!rect) return 9 * 60
    const offsetY = clientY - rect.top
    const rawMin = START_HOUR * 60 + (offsetY / HOUR_HEIGHT) * 60
    return Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, snapMinutes(rawMin, 15)))
  }

  // Event move / top-edge resize / bottom-edge resize pointer handlers
  const beginEventDrag = (
    e: React.PointerEvent,
    ev: CalendarEvent,
    mode: 'move' | 'resize-top' | 'resize-bottom',
  ) => {
    e.stopPropagation()
    const startY = e.clientY
    const origStart = ev.startMinutes
    const origEnd = ev.endMinutes
    let moved = false
    let latestStart = origStart
    let latestEnd = origEnd

    setDragOp({
      type: mode,
      eventId: ev.id,
      origStart,
      origEnd,
      currStart: origStart,
      currEnd: origEnd,
      moved: false,
    })

    const onMove = (me: PointerEvent) => {
      const dy = me.clientY - startY
      if (Math.abs(dy) > 4) moved = true
      const deltaMin = snapMinutes((dy / HOUR_HEIGHT) * 60, 15)

      if (mode === 'move') {
        const dur = origEnd - origStart
        latestStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - dur, origStart + deltaMin))
        latestEnd = latestStart + dur
      } else if (mode === 'resize-top') {
        latestStart = Math.max(START_HOUR * 60, Math.min(origEnd - 30, origStart + deltaMin))
        latestEnd = origEnd
      } else {
        latestStart = origStart
        latestEnd = Math.max(origStart + 30, Math.min(END_HOUR * 60, origEnd + deltaMin))
      }

      setDragOp({
        type: mode,
        eventId: ev.id,
        origStart,
        origEnd,
        currStart: latestStart,
        currEnd: latestEnd,
        moved,
      })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (!moved) {
        setDrawerSelection({ kind: 'event', id: ev.id })
      } else if (latestStart !== origStart || latestEnd !== origEnd) {
        updateEvent(ev.id, { startMinutes: latestStart, endMinutes: latestEnd })
        pushToast(
          `已调整「${ev.title}」至 ${minutesToTime(latestStart)} - ${minutesToTime(latestEnd)}`,
          {
            label: '撤销',
            onUndo: () => updateEvent(ev.id, { startMinutes: origStart, endMinutes: origEnd }),
          },
        )
      }
      setDragOp(null)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Empty timeline box-select create
  const beginTimelineCreate = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-event-card]')) return
    const anchorMin = yToMinutes(e.clientY)
    let latestStart = anchorMin
    let latestEnd = Math.min(END_HOUR * 60, anchorMin + 60)
    let dragged = false

    setDragOp({
      type: 'create',
      anchorMin,
      currStart: latestStart,
      currEnd: latestEnd,
    })

    const onMove = (me: PointerEvent) => {
      dragged = true
      const cur = yToMinutes(me.clientY)
      latestStart = Math.min(anchorMin, cur)
      latestEnd = Math.max(anchorMin + 30, cur)
      if (latestEnd - latestStart < 30) latestEnd = Math.min(END_HOUR * 60, latestStart + 30)
      setDragOp({
        type: 'create',
        anchorMin,
        currStart: latestStart,
        currEnd: latestEnd,
      })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setDragOp(null)
      if (dragged && latestEnd - latestStart >= 30) {
        setPendingDragSlot({
          date: TODAY_STR,
          startMinutes: latestStart,
          endMinutes: latestEnd,
        })
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Quick Add submit
  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!parsedQuick.cleanTitle) return
    parsedQuick.tags.forEach((tg) => addTag(tg))
    const defaultListId =
      preferences.defaultTaskListId && preferences.defaultTaskListId !== 'list-inbox'
        ? lists.find((l) => l.id === preferences.defaultTaskListId)?.id ?? ''
        : ''
    addTask({
      title: parsedQuick.cleanTitle,
      listId: defaultListId,
      tags: parsedQuick.tags,
      priority:
        parsedQuick.priority !== 'none'
          ? parsedQuick.priority
          : preferences.defaultTaskPriority || 'none',
      plannedDate: parsedQuick.plannedDate ?? TODAY_STR,
      dueTime: parsedQuick.dueTime ?? undefined,
      completed: false,
      repeatRule: '不重复',
      focusMinutes: 0,
      subtasks: [],
      notes: '',
    })
    setQuickInput('')
    pushToast(`已添加待办「${parsedQuick.cleanTitle}」`)
  }

  const isNowInTimeline =
    currentTimeMinutes >= START_HOUR * 60 && currentTimeMinutes <= END_HOUR * 60
  const currentLineTop = ((currentTimeMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
  const isRightCompact = leftRatio >= 64

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)] overflow-hidden relative">
      {/* Top Header with Editorial Date Lockup */}
      <div className="shrink-0 px-7 pt-4 pb-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
        {(() => {
          const d = parseDate(todayStr)
          const dayNum = String(d.getDate()).padStart(2, '0')
          return (
            <div className="flex items-center gap-3.5">
              <span className="font-art-display text-[34px] font-bold leading-none tracking-tight text-[var(--accent)]">
                {dayNum}
              </span>
              <div className="h-7 w-[1px] bg-[var(--border-strong)]" />
              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-2">
                  <h1 className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                    {d.getFullYear()}年{formatMonthDay(todayStr)}
                  </h1>
                  <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                    {getFullWeekdayName(todayStr)}
                  </span>
                </div>
                {showLunar && (
                  <span className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                    农历{lunar.lunar}
                    {lunar.holidayName ? ` · ${lunar.holidayName}` : lunar.solarTerm ? ` · ${lunar.solarTerm}` : ''}
                  </span>
                )}
              </div>
            </div>
          )
        })()}

        {/* Right Progress + Primary Focus CTA */}
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-3">
            <div className="w-44">
              <div className="flex items-center justify-between text-[12px] mb-1">
                <span className="text-[var(--text-muted)] font-medium">今日待办进度</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {completedCount}/{todayTasks.length} · {progressPct}%
                </span>
              </div>
              <div className="h-[5.5px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            icon={<Play className="w-3.5 h-3.5 fill-current" />}
            onClick={() => {
              ensureFocusRunning()
              setActiveNav('focus')
            }}
          >
            开始专注
          </Button>
        </div>
      </div>

      {/* Main Resizable Split Workspace */}
      <div ref={splitContainerRef} className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* LEFT COLUMN: Today's Interactive Timeline */}
        <section
          style={{ width: `${leftRatio}%` }}
          className="flex flex-col min-h-0 min-w-0 shrink-0"
        >
          <div className="shrink-0 flex items-center justify-between px-6 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] shrink-0">
                今日日程
              </h2>
              <span className="text-[11.5px] text-[var(--text-muted)] truncate hidden lg:inline">
                拖动调时 · 框选新建
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowFocusMapping(!showFocusMapping)}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium border transition-all cursor-pointer shrink-0 ${
                showFocusMapping
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
              title="在时间轴右侧半透明显示实际专注色块"
            >
              <Eye className="w-3.5 h-3.5" />
              专注映照
            </button>
          </div>

          {/* Scrollable Timeline Canvas */}
          <div className="flex-1 overflow-y-auto px-5 pt-3 pb-6">
            <div
              className="relative flex select-none"
              style={{ height: (END_HOUR - START_HOUR) * HOUR_HEIGHT }}
            >
              {/* Time Gutter */}
              <div className="w-[52px] shrink-0 relative pr-2.5 text-right">
                {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => {
                  const hour = START_HOUR + i
                  return (
                    <div
                      key={hour}
                      style={{ top: i * HOUR_HEIGHT - 8 }}
                      className="absolute right-2.5 text-[11px] font-mono-num text-[var(--text-muted)]"
                    >
                      {String(hour).padStart(2, '0')}:00
                    </div>
                  )
                })}
                {/* Current Time Badge */}
                {isNowInTimeline && (
                  <div
                    style={{ top: currentLineTop - 9 }}
                    className="absolute right-1.5 px-1.5 py-[1px] rounded-[5px] bg-[var(--accent)] text-white text-[10.5px] font-mono-num font-semibold shadow-sm z-20"
                  >
                    {minutesToTime(currentTimeMinutes)}
                  </div>
                )}
              </div>

              {/* Interactive Timeline Track */}
              <div
                ref={timelineRef}
                onPointerDown={beginTimelineCreate}
                onDragOver={(e) => {
                  if (!draggingTaskId) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'copy'
                  setTimelineDropMin(yToMinutes(e.clientY))
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setTimelineDropMin(null)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const tid = e.dataTransfer.getData('text/fstempo-task') || draggingTaskId
                  if (tid) {
                    const dropMin = yToMinutes(e.clientY)
                    const created = timeboxTaskToEvent(tid, TODAY_STR, dropMin, 60)
                    if (created) setDrawerSelection({ kind: 'event', id: created.id })
                  }
                  setTimelineDropMin(null)
                  setDraggingTaskId(null)
                }}
                className={`relative flex-1 rounded-[12px] transition-colors ${
                  timelineDropMin !== null ? 'bg-[var(--accent-soft)]/35' : ''
                }`}
              >
                {/* Hourly grid lines */}
                {Array.from({ length: END_HOUR - START_HOUR }, (_, i) => (
                  <div
                    key={i}
                    style={{ top: i * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                    className="absolute left-0 right-0 border-t border-[var(--border-subtle)] pointer-events-none"
                  >
                    <div
                      style={{ top: HOUR_HEIGHT / 2 }}
                      className="absolute left-0 right-0 border-t border-dashed border-[var(--border-subtle)]/55"
                    />
                  </div>
                ))}

                {/* Current time indicator line (always visible above schedule cards) */}
                {isNowInTimeline && (
                  <div
                    style={{ top: currentLineTop }}
                    className="absolute left-0 right-0 z-[25] pointer-events-none flex items-center"
                  >
                    <span className="w-2.5 h-2.5 -ml-1.5 rounded-full bg-[var(--accent)] ring-4 ring-[var(--accent)]/20" />
                    <div className="flex-1 h-[1.5px] bg-[var(--accent)]/85 shadow-[0_0_4px_rgba(59,98,196,0.35)]" />
                  </div>
                )}

                {/* Focus Mapping Overlay */}
                {showFocusMapping &&
                  todayFocusLogs.map((sess) => {
                    const top = ((sess.startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
                    const height = Math.max(
                      26,
                      ((sess.endMinutes - sess.startMinutes) / 60) * HOUR_HEIGHT,
                    )
                    const colorCls =
                      sess.rating === 'flow'
                        ? 'bg-[#2E9E6F]/16 border-[#2E9E6F]/50 text-[#1F7A54] dark:text-[#73D9AB]'
                        : sess.rating === 'steady'
                          ? 'bg-[var(--accent)]/14 border-[var(--accent)]/45 text-[var(--accent)]'
                          : 'bg-[#D68B33]/16 border-[#D68B33]/50 text-[#A86619] dark:text-[#EEB56B]'
                    return (
                      <div
                        key={sess.id}
                        style={{ top, height }}
                        title={`实际专注：${sess.title}（${sess.durationMinutes}分钟）`}
                        className={`absolute right-1.5 w-[96px] z-10 rounded-[8px] border border-dashed px-2 py-1 pointer-events-none backdrop-blur-[1px] ${colorCls}`}
                      >
                        <div className="text-[10px] font-semibold flex items-center gap-1 truncate">
                          <Sparkles className="w-2.5 h-2.5 shrink-0" />
                          <span>实际专注</span>
                        </div>
                        <div className="text-[10px] font-mono-num opacity-85">
                          {sess.durationMinutes}m ·{' '}
                          {sess.rating === 'flow'
                            ? '心流'
                            : sess.rating === 'steady'
                              ? '稳定'
                              : '分心'}
                        </div>
                      </div>
                    )
                  })}

                {/* Dedicated Event Lane (cleanly reserves right track when Focus Mapping is enabled) */}
                <div
                  style={{ right: showFocusMapping ? 108 : 6 }}
                  className="absolute top-0 bottom-0 left-0 pointer-events-none"
                >
                  {/* Scheduled Event Cards (Dual-Edge Resize + Rich Adaptive Info) */}
                  {renderedEvents.map(({ event: ev, col, totalCols }) => {
                    const isBeingDragged =
                      dragOp && dragOp.type !== 'create' && dragOp.eventId === ev.id
                    const top = ((ev.startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
                    const height = Math.max(
                      34,
                      ((ev.endMinutes - ev.startMinutes) / 60) * HOUR_HEIGHT - 2,
                    )
                    const durationMins = ev.endMinutes - ev.startMinutes
                    const widthPct = 100 / totalCols
                    const leftPct = col * widthPct
                    const selected =
                      drawerSelection?.kind === 'event' && drawerSelection.id === ev.id
                    const sharedFocusMins = getSharedFocusMinutes({ eventId: ev.id })
                    const showRichDetail = height >= 75
                    const evTags = ev.tags && ev.tags.length > 0 ? ev.tags : ev.tag ? [ev.tag] : []
                    const rawNotes = (ev.notes ?? '').trim()

                    return (
                      <div
                        key={ev.id}
                        data-event-card="true"
                        onPointerDown={(e) => beginEventDrag(e, ev, 'move')}
                        style={{
                          ...getToneStyle(ev.tone),
                          top,
                          height,
                          left: `calc(${leftPct}% + 3px)`,
                          width: `calc(${widthPct}% - 6px)`,
                          zIndex: isBeingDragged ? 32 : selected ? 20 : 12,
                        }}
                        className={`pointer-events-auto group absolute rounded-[10px] border-l-[3.5px] px-3 py-1.5 select-none drag-grab transition-shadow overflow-hidden flex flex-col ${
                          ev.completed ? 'opacity-68 hover:opacity-95' : ''
                        } ${
                          isBeingDragged
                            ? 'shadow-[var(--shadow-drag)] ring-2 ring-[var(--accent)] opacity-95'
                            : selected
                              ? 'ring-2 ring-[var(--accent)]/75 shadow-sm'
                              : 'hover:shadow-md hover:brightness-[0.985]'
                        }`}
                      >
                        {/* TOP Edge Resize Handle */}
                        <div
                          onPointerDown={(e) => beginEventDrag(e, ev, 'resize-top')}
                          title="拖动上边线调整开始时间"
                          className="absolute left-3 right-3 top-0 h-2.5 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          <span className="w-9 h-[3px] rounded-full bg-current opacity-40" />
                        </div>

                        {/* Row 1: Check Circle + Title + Quick Focus */}
                        <div className="flex items-center justify-between gap-2 shrink-0">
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
                                  : '标记此日程完成'
                              }
                              className={`w-[15px] h-[15px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                ev.completed
                                  ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                                  : 'border-current/45 bg-[var(--bg-surface)]/55 hover:border-current'
                              }`}
                            >
                              {ev.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                            <span
                              className={`text-[13.5px] font-semibold truncate ${
                                ev.completed ? 'line-through opacity-75' : ''
                              }`}
                            >
                              {ev.title}
                            </span>
                          </div>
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
                            title="立即专注此日程"
                            className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-full bg-[var(--bg-surface)]/90 text-[var(--accent)] flex items-center justify-center shadow-xs hover:scale-110 transition-all cursor-pointer shrink-0"
                          >
                            <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                          </button>
                        </div>

                        {/* Row 2: Fused Time + Tags + Linked Chips */}
                        {height >= 36 && (
                          <div className="flex items-center flex-wrap gap-1.5 mt-1 shrink-0 overflow-hidden max-h-[24px]">
                            <EventTimeChip
                              startMinutes={ev.startMinutes}
                              endMinutes={ev.endMinutes}
                              showDuration={height >= 48}
                            />
                            <EventTagChips tags={evTags} max={2} />
                            {!showRichDetail && ev.linkedTaskId && (
                              <span
                                title="已与待办双向绑定"
                                className="shrink-0 inline-flex items-center gap-0.5 text-[10px] px-1.5 py-[2.5px] rounded-[5px] bg-white/55 dark:bg-black/22 border border-current/10 font-medium leading-none"
                              >
                                <Link2 className="w-2.5 h-2.5" />
                                已绑待办
                              </span>
                            )}
                          </div>
                        )}

                        {/* Row 3+: Adaptive Rich Details when height >= 75px */}
                        {showRichDetail && (
                          <div className="mt-1.5 flex-1 min-h-0 flex flex-col justify-between gap-1 overflow-hidden">
                            {rawNotes && (
                              <EventNotePreview
                                notes={rawNotes}
                                clampClass={height >= 120 ? 'line-clamp-3' : 'line-clamp-2'}
                                className="text-[11.5px]"
                              />
                            )}
                            {(ev.linkedTaskId ||
                              sharedFocusMins > 0 ||
                              ev.reminder ||
                              (ev.repeatRule && ev.repeatRule !== '不重复')) && (
                              <div className="flex items-center flex-wrap gap-1.5 mt-auto pt-0.5">
                                <EventStatusChips
                                  linkedTaskId={ev.linkedTaskId}
                                  sharedFocusMins={sharedFocusMins}
                                  reminder={ev.reminder}
                                  importantReminder={ev.importantReminder}
                                  repeatRule={ev.repeatRule}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {/* Live floating time HUD while actively dragging/resizing */}
                        {isBeingDragged && dragOp.moved && (
                          <div className="absolute right-2 bottom-2 px-2 py-0.5 rounded-[5px] bg-[var(--accent)] text-white text-[10.5px] font-mono-num font-semibold shadow-sm pointer-events-none z-20">
                            {minutesToTime(ev.startMinutes)}-{minutesToTime(ev.endMinutes)} ·{' '}
                            {formatDurationLabel(durationMins)}
                          </div>
                        )}

                        {/* BOTTOM Edge Resize Handle */}
                        <div
                          onPointerDown={(e) => beginEventDrag(e, ev, 'resize-bottom')}
                          title="拖动下边线调整结束时间"
                          className="absolute left-3 right-3 bottom-0 h-2.5 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          <span className="w-9 h-[3px] rounded-full bg-current opacity-40" />
                        </div>
                      </div>
                    )
                  })}

                  {/* Drag-to-Create Selection Preview (live drag or awaiting confirmation) */}
                  {(dragOp?.type === 'create' || pendingDragSlot) && (() => {
                    const s =
                      dragOp?.type === 'create' ? dragOp.currStart : pendingDragSlot!.startMinutes
                    const e =
                      dragOp?.type === 'create' ? dragOp.currEnd : pendingDragSlot!.endMinutes
                    return (
                      <div
                        style={{
                          top: ((s - START_HOUR * 60) / 60) * HOUR_HEIGHT,
                          height: Math.max(26, ((e - s) / 60) * HOUR_HEIGHT),
                        }}
                        className="absolute left-1 right-1 z-30 rounded-[9px] bg-[var(--accent-soft)] border-[1.5px] border-dashed border-[var(--accent)] px-3 py-1.5 pointer-events-none"
                      >
                        <div className="text-[11.5px] font-mono-num font-semibold text-[var(--accent)]">
                          新建日程 · {minutesToTime(s)} - {minutesToTime(e)} (
                          {formatDurationLabel(e - s)})
                        </div>
                      </div>
                    )
                  })()}

                  {/* Magnetic Drop Preview when dragging a Task from Right Column */}
                  {timelineDropMin !== null && draggingTask && (
                    <div
                      style={{
                        top: ((timelineDropMin - START_HOUR * 60) / 60) * HOUR_HEIGHT,
                        height: HOUR_HEIGHT,
                      }}
                      className="absolute left-1 right-1 z-30 rounded-[10px] bg-[var(--accent-soft)] border-2 border-dashed border-[var(--accent)] px-3 py-2 pointer-events-none shadow-sm animate-scale-in"
                    >
                      <div className="flex items-center justify-between text-[11.5px] font-mono-num font-semibold text-[var(--accent)]">
                        <span className="flex items-center gap-1.5">
                          <CalendarPlus className="w-3.5 h-3.5" />
                          松开排入时间轴
                        </span>
                        <span>
                          {minutesToTime(timelineDropMin)} - {minutesToTime(timelineDropMin + 60)}
                        </span>
                      </div>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                        {draggingTask.title}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CENTER RESIZABLE SPLIT DIVIDER */}
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={startSplitDrag}
          onDoubleClick={resetSplitRatio}
          title="左右拖动调整分栏宽度，双击恢复默认比例"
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
            className={`absolute w-[5px] h-9 rounded-full transition-all duration-150 ${
              isResizingSplit
                ? 'bg-[var(--accent)] opacity-100 scale-y-110'
                : 'bg-[var(--text-muted)]/35 opacity-0 group-hover:opacity-100 group-hover:bg-[var(--accent)]'
            }`}
          />
        </div>

        {/* RIGHT COLUMN: Today Tasks (In-place Completion + Urgency Colors + No Subtasks) */}
        <section className="flex-1 flex flex-col min-h-0 min-w-0 px-5 pt-3 pb-4 relative">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] shrink-0">
                今日待办
              </h2>
              <span className="text-[11.5px] font-mono-num px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0">
                剩余 {remainingCount} / 共 {todayTasks.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('tasks')}
              className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer shrink-0"
            >
              全部待办
            </button>
          </div>

          {/* Smart Quick-Add Input */}
          <form onSubmit={handleQuickAddTask} className="shrink-0 mb-3">
            <div className="rounded-[11px] bg-[var(--bg-surface)] border border-[var(--border-strong)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/15 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all px-3 py-2">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="添加今日待办，支持 #标签 !高 18:00"
                  className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none min-w-0"
                />
                {quickInput.trim() && (
                  <Button type="submit" size="xs" variant="primary">
                    添加
                  </Button>
                )}
              </div>
              {quickInput.trim() &&
                (parsedQuick.tags.length > 0 ||
                  parsedQuick.dueTime ||
                  parsedQuick.priority !== 'none') && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 pt-2 border-t border-[var(--border-subtle)]">
                    {parsedQuick.dueTime && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-mono-num">
                        <Clock className="w-2.5 h-2.5" />
                        {parsedQuick.dueTime}
                      </span>
                    )}
                    {parsedQuick.tags.map((tag) => (
                      <TagPill key={tag} tag={tag} active />
                    ))}
                    <PriorityBadge priority={parsedQuick.priority} />
                  </div>
                )}
            </div>
          </form>

          {/* Compact Urgency Color Legend */}
          <div className="shrink-0 flex items-center flex-wrap gap-x-3 gap-y-1 px-1 mb-2.5 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--task-high-border)' }}
              />
              高优
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--task-medium-border)' }}
              />
              中优
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--task-low-border)' }}
              />
              低优
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--task-done-border)' }}
              />
              已完成（原地变色）
            </span>
          </div>

          {/* Unified Draggable Today Task List (Completed stay strictly in-place!) */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 pb-24">
            {todayTasks.length === 0 && (
              <div className="py-12 flex flex-col items-center justify-center text-center text-[var(--text-muted)] gap-2">
                <EmptyTasksArt className="w-28 h-24 opacity-90" />
                <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                  今天还没有待办事项
                </div>
                <div className="text-[11.5px]">在上方输入框添加一条，回车即可保存</div>
              </div>
            )}
            {todayTasks.map((task) => {
              const isDropHover = hoverReorderTaskId === task.id && draggingTaskId !== task.id
              const isSelected =
                drawerSelection?.kind === 'task' && drawerSelection.id === task.id
              const boundEvent = events.find((e) => e.linkedTaskId === task.id && e.date)
              return (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggingTaskId(task.id)
                    e.dataTransfer.setData('text/fstempo-task', task.id)
                    e.dataTransfer.effectAllowed = 'copyMove'
                  }}
                  onDragEnd={() => {
                    setDraggingTaskId(null)
                    setTimelineDropMin(null)
                    setHoverReorderTaskId(null)
                    setFocusDropActive(false)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (draggingTaskId && draggingTaskId !== task.id) {
                      setHoverReorderTaskId(task.id)
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (draggingTaskId && draggingTaskId !== task.id) {
                      reorderTasks(draggingTaskId, task.id)
                    }
                    setHoverReorderTaskId(null)
                  }}
                  onClick={() => setDrawerSelection({ kind: 'task', id: task.id })}
                  style={getTaskCardStyle(task.priority, task.completed)}
                  className={`group relative flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] transition-all duration-150 cursor-pointer drag-grab ${
                    isSelected
                      ? 'ring-[1.5px] ring-[var(--accent)] shadow-sm'
                      : isDropHover
                        ? 'ring-[1.5px] ring-[var(--accent)] translate-y-0.5 shadow-sm'
                        : 'hover:border-[var(--border-strong)] hover:shadow-[0_2px_8px_rgba(16,24,40,0.04)]'
                  } ${task.completed ? 'opacity-82 hover:opacity-100' : ''} ${
                    draggingTaskId === task.id ? 'opacity-40 scale-[0.98]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)]/55 opacity-0 group-hover:opacity-100 -ml-1 shrink-0 transition-opacity" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleTaskComplete(task.id)
                      }}
                      title={task.completed ? '取消完成' : '标记完成（原地修改）'}
                      className={`w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        task.completed
                          ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                          : 'border-[var(--text-muted)]/65 bg-[var(--bg-surface)]/70 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
                      }`}
                    >
                      {task.completed && <Check className="w-3 h-3 stroke-[2.8]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[13.5px] font-medium truncate transition-colors ${
                            task.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.tags.slice(0, 2).map((tag) => (
                          <TagPill key={tag} tag={tag} />
                        ))}
                      </div>
                      {(task.dueTime || task.focusMinutes > 0 || boundEvent || task.notes) && (
                        <div className="flex items-center flex-wrap gap-2 mt-1 text-[11px] font-mono-num text-[var(--text-muted)]">
                          {boundEvent && (
                            <span
                              onClick={(e) => {
                                e.stopPropagation()
                                setDrawerSelection({ kind: 'event', id: boundEvent.id })
                              }}
                              title="已与日程双向绑定，点击查看日程"
                              className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent)] font-medium hover:brightness-95 cursor-pointer"
                            >
                              <CalendarDays className="w-2.5 h-2.5" />
                              已绑日程 · {minutesToTime(boundEvent.startMinutes)}
                            </span>
                          )}
                          {task.dueTime && <span>截止 {task.dueTime}</span>}
                          {task.focusMinutes > 0 && <span>已专注 {task.focusMinutes}m</span>}
                          {!task.dueTime && !task.focusMinutes && !boundEvent && task.notes && (
                            <span className="font-sans truncate opacity-85">
                              {task.notes.split('\n')[0].replace(/^[-•]\s*/, '')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!task.completed && <PriorityBadge priority={task.priority} />}
                    {task.completed ? (
                      <span className="px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-medium bg-[#4E9A74]/14 text-[#2F7854] dark:text-[#7CD1A4]">
                        已完成
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          startFocusForItem({
                            title: task.title,
                            tag: task.tags[0] || '专业课',
                            taskId: task.id,
                          })
                        }}
                        title="开始专注此待办"
                        className="w-7 h-7 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}

            {/* Drag helper tip */}
            <div className="px-1.5 pt-1 text-[11.5px] text-[var(--text-muted)] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[var(--accent)]/75 shrink-0" />
              <span>拖入左侧时间轴即可排程，点击卡片展开右侧详情抽屉</span>
            </div>
          </div>

          {/* Bottom Docked Mini Focus Capsule (Isolated focus timer subscriber) */}
          <TodayMiniFocusCapsule
            draggingTaskId={draggingTaskId}
            draggingTaskTitle={draggingTask?.title}
            focusDropActive={focusDropActive}
            setFocusDropActive={setFocusDropActive}
            isRightCompact={isRightCompact}
            onDropTask={(e) => {
              e.preventDefault()
              const tid = e.dataTransfer.getData('text/fstempo-task') || draggingTaskId
              const t = tasks.find((item) => item.id === tid)
              if (t) {
                startFocusForItem({
                  title: t.title,
                  tag: t.tags[0] || '专业课',
                  taskId: t.id,
                })
              }
              setFocusDropActive(false)
              setDraggingTaskId(null)
            }}
          />
        </section>

        {/* RIGHT SLIDE-OVER DETAIL DRAWER (Symmetric enter/exit with AnimatePresence) */}
        <AnimatePresence>
          {(selectedEvent || selectedTask) && (
            <motion.div
              key="today-detail-drawer-layer"
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0 z-30"
            >
              {/* Subtle click-outside dismissal layer over right half */}
              <motion.div
                variants={modalBackdropVariants}
                onClick={() => setDrawerSelection(null)}
                className="absolute inset-0 bg-black/8 dark:bg-black/25"
              />
              <motion.aside
                key={drawerSelection ? `${drawerSelection.kind}-${drawerSelection.id}` : 'drawer'}
                variants={drawerRightVariants}
                className="absolute top-0 right-0 bottom-0 z-10 w-[364px] max-w-[92%] bg-[var(--bg-surface)] border-l border-[var(--border-strong)] shadow-[-12px_0_34px_rgba(16,24,40,0.12)] dark:shadow-[-14px_0_40px_rgba(0,0,0,0.48)] flex flex-col"
              >
              {/* Drawer Header */}
              <div className="shrink-0 px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                  <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {selectedEvent ? '日程详情' : '待办详情'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerSelection(null)}
                  className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  title="收起抽屉 (ESC)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Body */}
              {selectedEvent ? (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Title */}
                  <div>
                    <input
                      value={selectedEvent.title}
                      onChange={(e) => updateEvent(selectedEvent.id, { title: e.target.value })}
                      placeholder="输入日程标题..."
                      className="w-full bg-transparent text-[18px] font-bold text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--accent)] pb-1"
                    />
                    <div className="mt-2.5">
                      <TagMultiPicker
                        compact
                        selected={
                          selectedEvent.tags && selectedEvent.tags.length > 0
                            ? selectedEvent.tags
                            : selectedEvent.tag
                              ? [selectedEvent.tag]
                              : []
                        }
                        onChange={(next) =>
                          updateEvent(selectedEvent.id, { tags: next, tag: next[0] || '' })
                        }
                      />
                    </div>
                  </div>

                  {/* Quick Focus CTA */}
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

                  {/* Editable Time Range */}
                  <div className="p-3.5 rounded-[11px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] space-y-3 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Clock className="w-3.5 h-3.5" />
                        起止时段
                      </span>
                      <span className="font-mono-num text-[11.5px] font-semibold text-[var(--accent)]">
                        {formatDurationLabel(selectedEvent.endMinutes - selectedEvent.startMinutes)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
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
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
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
                          className="w-full h-8 px-2.5 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Tone swatches */}
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="text-[var(--text-muted)]">日程配色</span>
                    <div className="flex items-center gap-2">
                      {(['indigo', 'violet', 'emerald', 'amber', 'rose', 'teal', 'sand', 'slate'] as EventTone[]).map(
                        (tone) => (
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
                        ),
                      )}
                    </div>
                  </div>

                  {/* Repeat & Reminder */}
                  <div className="space-y-2.5 text-[12.5px] pt-1 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between pt-2">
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
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">重要提醒（常驻桌面卡）</span>
                      <Switch
                        checked={Boolean(selectedEvent.importantReminder)}
                        onChange={(v) => updateEvent(selectedEvent.id, { importantReminder: v })}
                      />
                    </div>
                  </div>

                  {/* Linked Task Binding Card (same visual modal as Calendar!) */}
                  <div className="p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 space-y-2">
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
                          {selectedEvent.linkedTaskId ? '更换' : '选择待办'}
                        </button>
                        {selectedEvent.linkedTaskId && (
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
                    {(() => {
                      const boundTask = selectedEvent.linkedTaskId
                        ? tasks.find((t) => t.id === selectedEvent.linkedTaskId)
                        : undefined
                      return boundTask ? (
                        <div className="flex items-center justify-between gap-2 p-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                          <span
                            className={`text-[12.5px] truncate ${
                              boundTask.completed
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)] font-medium'
                            }`}
                          >
                            {boundTask.title}
                          </span>
                          <span className="text-[11px] font-mono-num text-[var(--accent)] shrink-0">
                            已专注 {boundTask.focusMinutes}m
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
                      )
                    })()}
                  </div>

                  {/* Notes */}
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      备注
                    </label>
                    <textarea
                      value={selectedEvent.notes}
                      onChange={(e) => updateEvent(selectedEvent.id, { notes: e.target.value })}
                      rows={5}
                      placeholder="- 添加本时段要完成的重点内容..."
                      className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                    />
                  </div>
                </div>
              ) : selectedTask ? (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Task checkbox + editable title */}
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(selectedTask.id)}
                      className={`mt-1 w-5 h-5 rounded-full border-[1.5px] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        selectedTask.completed
                          ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                          : 'border-[var(--text-muted)]/60 hover:border-[var(--accent)]'
                      }`}
                    >
                      {selectedTask.completed && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                    </button>
                    <input
                      value={selectedTask.title}
                      onChange={(e) => updateTask(selectedTask.id, { title: e.target.value })}
                      className={`w-full bg-transparent text-[17px] font-bold focus:outline-none leading-snug ${
                        selectedTask.completed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    />
                  </div>

                  {/* Start Focus row */}
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
                    <Button
                      size="xs"
                      variant="soft"
                      icon={<Play className="w-3 h-3 fill-current" />}
                      onClick={() =>
                        startFocusForItem({
                          title: selectedTask.title,
                          tag: selectedTask.tags[0] || '专业课',
                          taskId: selectedTask.id,
                          navigate: true,
                        })
                      }
                    >
                      开始专注
                    </Button>
                    <span className="text-[11.5px] font-mono-num text-[var(--text-secondary)]">
                      累计专注{' '}
                      <strong className="text-[var(--text-primary)]">
                        {selectedTask.focusMinutes}
                      </strong>{' '}
                      分钟
                    </span>
                  </div>

                  {/* Urgency / Priority */}
                  <div className="space-y-3 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Flag className="w-3.5 h-3.5" />
                        紧急度
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'high', label: '高' },
                            { id: 'medium', label: '中' },
                            { id: 'low', label: '低' },
                            { id: 'none', label: '无' },
                          ] as { id: Priority; label: string }[]
                        ).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => updateTask(selectedTask.id, { priority: p.id })}
                            className={`px-2.5 py-1 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                              selectedTask.priority === p.id
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">所属清单</span>
                      <select
                        value={selectedTask.listId}
                        onChange={(e) => updateTask(selectedTask.id, { listId: e.target.value })}
                        className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                      >
                        <option value="">无分组</option>
                        {lists.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[var(--text-muted)]">标签（可多选）</span>
                      <TagMultiPicker
                        compact
                        selected={selectedTask.tags}
                        onChange={(next) => updateTask(selectedTask.id, { tags: next })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">截止时间</span>
                      <input
                        type="time"
                        value={selectedTask.dueTime || ''}
                        onChange={(e) =>
                          updateTask(selectedTask.id, { dueTime: e.target.value || undefined })
                        }
                        className="bg-[var(--bg-subtle)] px-2 py-0.5 rounded-[6px] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">重复</span>
                      <select
                        value={selectedTask.repeatRule}
                        onChange={(e) =>
                          updateTask(selectedTask.id, { repeatRule: e.target.value })
                        }
                        className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                      >
                        <option value="不重复">不重复</option>
                        <option value="每天">每天</option>
                        <option value="仅法定工作日">仅法定工作日</option>
                        <option value="每周">每周</option>
                      </select>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <label className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      简息 / 备注
                    </label>
                    <textarea
                      value={selectedTask.notes}
                      onChange={(e) => updateTask(selectedTask.id, { notes: e.target.value })}
                      rows={5}
                      placeholder="- 添加任务要点或备注..."
                      className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                    />
                  </div>
                </div>
              ) : null}

              {/* Drawer Footer */}
              <div className="shrink-0 px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
                <Button
                  variant="danger"
                  size="md"
                  className="flex-1"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (selectedEvent) {
                      deleteEvent(selectedEvent.id)
                    } else if (selectedTask) {
                      deleteTask(selectedTask.id)
                    }
                    setDrawerSelection(null)
                  }}
                >
                  删除
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  className="flex-1"
                  onClick={() => {
                    if (selectedEvent) pushToast(`已保存日程「${selectedEvent.title}」`)
                    else if (selectedTask) pushToast(`已保存待办「${selectedTask.title}」`)
                    setDrawerSelection(null)
                  }}
                >
                  完成编辑
                </Button>
              </div>
            </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>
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
            tags:
              selectedEvent.tags && selectedEvent.tags.length > 0
                ? [...selectedEvent.tags]
                : selectedEvent.tag
                  ? [selectedEvent.tag]
                  : [],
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
          setDrawerSelection({ kind: 'event', id: created.id })
          pushToast(
            `已在 ${minutesToTime(payload.startMinutes)} - ${minutesToTime(payload.endMinutes)} 创建「${created.title}」`,
          )
        }}
      />
    </div>
  )
}
