import React, { useEffect, useMemo, useState } from 'react'
import {
  Layers,
  Inbox,
  Calendar,
  CalendarArrowUp,
  History,
  Clock,
  CheckCircle2,
  Trash2,
  Plus,
  Search,
  Filter,
  Play,
  GripVertical,
  Check,
  RotateCcw,
  X,
  Sparkles,
  CalendarClock,
  CalendarDays,
  Link2,
  ExternalLink,
  Flag,
  FileText,
  Repeat,
  Pencil,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import {
  Button,
  PriorityBadge,
  SegmentedControl,
  TagPill,
  getTaskCardStyle,
} from '../components/ui'
import { DateRangePicker, DateRangeValue } from '../components/DateRangePicker'
import { BindScheduleModal } from '../components/BindScheduleModal'
import { EmptyTasksArt } from '../components/EmptyStateArt'
import { TagMultiPicker } from '../components/TagMultiPicker'
import { Priority, TaskItem } from '../types'
import {
  addDays,
  formatMonthDay,
  formatShortSlash,
  getWeekdayName,
  minutesToTime,
} from '../utils/dateUtils'
import { parseQuickTaskInput } from '../utils/nlpParser'

type SmartViewId =
  | 'all'
  | 'inbox'
  | 'today'
  | 'tomorrow'
  | 'yesterday'
  | 'next7'
  | 'completed'
  | 'trash'

type ActiveBucket =
  | { kind: 'smart'; id: SmartViewId }
  | { kind: 'list'; id: string }

type TaskGroupMode = 'date' | 'priority' | 'lists'

type RightPaneState = null | { kind: 'detail'; taskId: string } | { kind: 'create' }

interface DraftTaskForm {
  title: string
  listId: string
  tags: string[]
  priority: Priority
  plannedDate: string | null
  dueTime: string
  repeatRule: string
  notes: string
}

const LIST_COLORS = ['#E09252', '#5A82DF', '#9D7AD9', '#2E9E6F', '#D96B6B', '#8F96A3']
const DETAIL_WIDTH_KEY = 'fstempo_tasks_detail_width'
const DEFAULT_DETAIL_WIDTH = 356

function createEmptyTaskDraft(
  defaultListId: string,
  defaultDate: string | null,
  defaultPriority: Priority = 'none',
): DraftTaskForm {
  return {
    title: '',
    listId: defaultListId,
    tags: [],
    priority: defaultPriority,
    plannedDate: defaultDate,
    dueTime: '',
    repeatRule: '不重复',
    notes: '',
  }
}

export const TasksView: React.FC = () => {
  const {
    todayStr,
    preferences,
    lists,
    tags,
    tasks,
    events,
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
    bindTaskToEvent,
    unbindTaskFromEvent,
    timeboxTaskToEvent,
    startFocusForItem,
    setActiveNav,
    setCalendarAnchorDate,
    setCalendarView,
    pushToast,
  } = useApp()

  const TODAY_STR = todayStr
  const [bucket, setBucket] = useState<ActiveBucket>({ kind: 'smart', id: 'all' })
  const [groupMode, setGroupMode] = useState<TaskGroupMode>('date')
  const [dateRange, setDateRange] = useState<DateRangeValue>({ start: null, end: null })
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all')
  const [showFilterPop, setShowFilterPop] = useState(false)

  // Right split pane (Detail OR Create)
  const [rightPane, setRightPane] = useState<RightPaneState>(null)
  const [draftTask, setDraftTask] = useState<DraftTaskForm>(() =>
    createEmptyTaskDraft('', TODAY_STR, preferences.defaultTaskPriority || 'none'),
  )

  // Redesigned Bind Schedule Modal
  const [bindModalTaskId, setBindModalTaskId] = useState<string | null>(null)
  const bindModalTask = tasks.find((t) => t.id === bindModalTaskId) || null

  const selectedTask =
    rightPane?.kind === 'detail'
      ? tasks.find((t) => t.id === rightPane.taskId) || null
      : null

  // Resizable right split width
  const [detailWidth, setDetailWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_DETAIL_WIDTH
    const saved = Number(window.localStorage.getItem(DETAIL_WIDTH_KEY))
    if (!Number.isNaN(saved) && saved >= 280 && saved <= 520) return saved
    return DEFAULT_DETAIL_WIDTH
  })
  const [isResizingDetail, setIsResizingDetail] = useState(false)

  const startDetailResize = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsResizingDetail(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const startX = e.clientX
    const startW = detailWidth
    let latest = startW

    const onMove = (me: PointerEvent) => {
      latest = Math.max(280, Math.min(520, Math.round(startW + (startX - me.clientX))))
      setDetailWidth(latest)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizingDetail(false)
      window.localStorage.setItem(DETAIL_WIDTH_KEY, String(latest))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  useEffect(() => {
    if (!rightPane) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !bindModalTaskId) setRightPane(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rightPane, bindModalTaskId])

  // Smart NLP Quick-Add
  const [nlpInput, setNlpInput] = useState('')
  const parsedNlp = useMemo(() => parseQuickTaskInput(nlpInput), [nlpInput])

  // New Custom List & Tag inline creation / rename
  const [addingList, setAddingList] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [newListColor, setNewListColor] = useState(LIST_COLORS[0])
  const [editingListId, setEditingListId] = useState<string | null>(null)
  const [editingListName, setEditingListName] = useState('')
  const [addingTag, setAddingTag] = useState(false)
  const [newTagName, setNewTagName] = useState('')

  // Drag & Drop state
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)
  const [reorderTargetId, setReorderTargetId] = useState<string | null>(null)
  const [sidebarDropKey, setSidebarDropKey] = useState<string | null>(null)

  const yesterdayStr = addDays(TODAY_STR, -1)
  const tomorrowStr = addDays(TODAY_STR, 1)
  const next7Limit = addDays(TODAY_STR, 6)

  // Live counts for all 8 Smart Views
  const counts = useMemo(() => {
    const alive = tasks.filter((t) => !t.deleted)
    const active = alive.filter((t) => !t.completed)
    return {
      all: active.length,
      inbox: active.filter((t) => t.plannedDate === null).length,
      today: active.filter((t) => t.plannedDate === TODAY_STR).length,
      tomorrow: active.filter((t) => t.plannedDate === tomorrowStr).length,
      yesterday: active.filter((t) => t.plannedDate === yesterdayStr).length,
      next7: active.filter(
        (t) => t.plannedDate !== null && t.plannedDate >= TODAY_STR && t.plannedDate <= next7Limit,
      ).length,
      completed: alive.filter((t) => t.completed).length,
      trash: tasks.filter((t) => t.deleted).length,
    }
  }, [tasks, tomorrowStr, yesterdayStr, next7Limit])

  const listCounts = useMemo(() => {
    const map: Record<string, number> = {}
    lists.forEach((l) => {
      map[l.id] = tasks.filter((t) => !t.deleted && !t.completed && t.listId === l.id).length
    })
    return map
  }, [lists, tasks])

  const listById = useMemo(() => {
    const map = new Map(lists.map((l) => [l.id, l]))
    return map
  }, [lists])

  const boundEventByTaskId = useMemo(() => {
    const map = new Map<string, (typeof events)[number]>()
    for (const ev of events) {
      if (ev.linkedTaskId && ev.date) {
        map.set(ev.linkedTaskId, ev)
      }
    }
    return map
  }, [events])

  const isAllView = bucket.kind === 'smart' && bucket.id === 'all'
  const isTrashView = bucket.kind === 'smart' && bucket.id === 'trash'

  // Filtered tasks (completed stay strictly IN-PLACE!)
  const visibleTasks = useMemo(() => {
    let base = tasks.filter((t) => {
      if (isTrashView) return Boolean(t.deleted)
      return !t.deleted
    })

    if (bucket.kind === 'smart') {
      if (bucket.id === 'all') {
        if (dateRange.start) {
          const rangeEnd = dateRange.end || dateRange.start
          base = base.filter(
            (t) =>
              t.plannedDate !== null &&
              t.plannedDate >= dateRange.start! &&
              t.plannedDate <= rangeEnd,
          )
        }
      } else if (bucket.id === 'inbox') base = base.filter((t) => t.plannedDate === null)
      else if (bucket.id === 'today') base = base.filter((t) => t.plannedDate === TODAY_STR)
      else if (bucket.id === 'tomorrow') base = base.filter((t) => t.plannedDate === tomorrowStr)
      else if (bucket.id === 'yesterday') base = base.filter((t) => t.plannedDate === yesterdayStr)
      else if (bucket.id === 'next7')
        base = base.filter(
          (t) => t.plannedDate !== null && t.plannedDate >= TODAY_STR && t.plannedDate <= next7Limit,
        )
      else if (bucket.id === 'completed') base = base.filter((t) => t.completed)
    } else {
      base = base.filter((t) => t.listId === bucket.id)
    }

    if (activeTag) base = base.filter((t) => t.tags.includes(activeTag))
    if (priorityFilter !== 'all') base = base.filter((t) => t.priority === priorityFilter)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      base = base.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
    }

    return base.sort((a, b) => a.order - b.order)
  }, [
    tasks,
    bucket,
    isTrashView,
    dateRange,
    activeTag,
    priorityFilter,
    searchQuery,
    tomorrowStr,
    yesterdayStr,
    next7Limit,
  ])

  const remainingInView = visibleTasks.filter((t) => !t.completed).length

  // Grouping logic with rich visual divider styling per date!
  const groupedSections = useMemo(() => {
    if (groupMode === 'priority') {
      const defs: { key: Priority; label: string; dot: string; badgeCls: string }[] = [
        {
          key: 'high',
          label: '高优先级',
          dot: 'var(--task-high-border)',
          badgeCls: 'bg-[#D9534F]/12 text-[#C23B37] dark:text-[#F07A76]',
        },
        {
          key: 'medium',
          label: '中优先级',
          dot: 'var(--task-medium-border)',
          badgeCls: 'bg-[#D68B33]/14 text-[#AD6A19] dark:text-[#EBB062]',
        },
        {
          key: 'low',
          label: '低优先级',
          dot: 'var(--task-low-border)',
          badgeCls: 'bg-[var(--accent-soft)] text-[var(--accent)]',
        },
        {
          key: 'none',
          label: '普通待办',
          dot: 'var(--task-none-border)',
          badgeCls: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
        },
      ]
      return defs
        .map((d) => ({
          key: d.key,
          label: d.label,
          dot: d.dot,
          badgeCls: d.badgeCls,
          items: visibleTasks.filter((t) => t.priority === d.key),
        }))
        .filter((g) => g.items.length > 0)
    }

    if (groupMode === 'lists') {
      return lists
        .map((l) => ({
          key: l.id,
          label: l.name,
          dot: l.color,
          badgeCls: 'bg-[var(--bg-subtle)] text-[var(--text-primary)]',
          items: visibleTasks.filter((t) => t.listId === l.id),
        }))
        .filter((g) => g.items.length > 0)
    }

    // Default: Group by Date with high-contrast visual date markers
    const byKey = new Map<string, TaskItem[]>()
    for (const t of visibleTasks) {
      const key = t.plannedDate ?? 'unscheduled'
      if (!byKey.has(key)) byKey.set(key, [])
      byKey.get(key)!.push(t)
    }
    const sortedKeys = Array.from(byKey.keys()).sort((a, b) => {
      if (a === 'unscheduled') return 1
      if (b === 'unscheduled') return -1
      return a.localeCompare(b)
    })
    return sortedKeys.map((key) => {
      if (key === TODAY_STR) {
        return {
          key,
          label: `今天 · ${formatMonthDay(TODAY_STR)} ${getWeekdayName(TODAY_STR)}`,
          dot: 'var(--accent)',
          badgeCls: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]/50',
          items: byKey.get(key)!,
        }
      }
      if (key === tomorrowStr) {
        return {
          key,
          label: `明天 · ${formatMonthDay(tomorrowStr)} ${getWeekdayName(tomorrowStr)}`,
          dot: '#2E9E6F',
          badgeCls: 'bg-[#2E9E6F]/12 text-[#1E7C55] dark:text-[#6CD6A8] border border-[#2E9E6F]/25',
          items: byKey.get(key)!,
        }
      }
      if (key === yesterdayStr) {
        return {
          key,
          label: `昨日 · ${formatMonthDay(yesterdayStr)} ${getWeekdayName(yesterdayStr)}`,
          dot: '#D68B33',
          badgeCls: 'bg-[#D68B33]/13 text-[#AD6A19] dark:text-[#EEB56B] border border-[#D68B33]/25',
          items: byKey.get(key)!,
        }
      }
      if (key === 'unscheduled') {
        return {
          key,
          label: '收集箱 · 未排期',
          dot: 'var(--text-muted)',
          badgeCls: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]',
          items: byKey.get(key)!,
        }
      }
      return {
        key,
        label: `${formatMonthDay(key)} ${getWeekdayName(key)}`,
        dot: 'var(--text-secondary)',
        badgeCls: 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)]',
        items: byKey.get(key)!,
      }
    })
  }, [groupMode, visibleTasks, lists, tomorrowStr, yesterdayStr])

  const bucketTitle = useMemo(() => {
    if (bucket.kind === 'list') {
      return lists.find((l) => l.id === bucket.id)?.name || '自定义清单'
    }
    const labels: Record<SmartViewId, string> = {
      all: '全部待办',
      inbox: '收集箱',
      today: '今日',
      tomorrow: '明日',
      yesterday: '昨日',
      next7: '最近 7 天',
      completed: '已完成',
      trash: '回收站',
    }
    return labels[bucket.id]
  }, [bucket, lists])

  const resolveDefaultListId = () => {
    if (bucket.kind === 'list') return bucket.id
    if (preferences.defaultTaskListId && preferences.defaultTaskListId !== 'list-inbox') {
      const exists = lists.find((l) => l.id === preferences.defaultTaskListId)
      if (exists) return exists.id
    }
    return ''
  }

  const openCreateTaskPane = () => {
    const defaultList = resolveDefaultListId()
    const defaultDate =
      bucket.kind === 'smart' && bucket.id === 'inbox'
        ? null
        : bucket.kind === 'smart' && bucket.id === 'tomorrow'
          ? tomorrowStr
          : bucket.kind === 'smart' && bucket.id === 'yesterday'
            ? yesterdayStr
            : TODAY_STR
    setDraftTask(
      createEmptyTaskDraft(defaultList, defaultDate, preferences.defaultTaskPriority || 'none'),
    )
    setRightPane({ kind: 'create' })
  }

  const handleSaveDraftTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftTask.title.trim()) return
    const created = addTask({
      title: draftTask.title.trim(),
      listId: draftTask.listId,
      tags: draftTask.tags,
      priority: draftTask.priority,
      plannedDate: draftTask.plannedDate,
      dueTime: draftTask.dueTime || undefined,
      completed: false,
      repeatRule: draftTask.repeatRule,
      focusMinutes: 0,
      subtasks: [],
      notes: draftTask.notes,
    })
    setRightPane({ kind: 'detail', taskId: created.id })
    pushToast(`已创建待办「${created.title}」`)
  }

  const handleNlpAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!parsedNlp.cleanTitle) return
    const defaultDate =
      bucket.kind === 'smart' && bucket.id === 'inbox'
        ? null
        : bucket.kind === 'smart' && bucket.id === 'tomorrow'
          ? tomorrowStr
          : parsedNlp.plannedDate ?? TODAY_STR
    const defaultListId = resolveDefaultListId()

    parsedNlp.tags.forEach((tg) => addTag(tg))
    const finalTags = parsedNlp.tags.length > 0 ? parsedNlp.tags : activeTag ? [activeTag] : []

    const created = addTask({
      title: parsedNlp.cleanTitle,
      listId: defaultListId,
      tags: finalTags,
      priority: parsedNlp.priority !== 'none' ? parsedNlp.priority : (preferences.defaultTaskPriority || 'none'),
      plannedDate: defaultDate,
      dueTime: parsedNlp.dueTime ?? undefined,
      completed: false,
      repeatRule: '不重复',
      focusMinutes: 0,
      subtasks: [],
      notes: '',
    })
    setRightPane({ kind: 'detail', taskId: created.id })
    setNlpInput('')
    pushToast(`已添加待办「${created.title}」`)
  }

  const handleSidebarDrop = (targetKey: string, e: React.DragEvent) => {
    e.preventDefault()
    setSidebarDropKey(null)
    const tid = e.dataTransfer.getData('text/fstempo-task') || draggingTaskId
    if (!tid) return
    const task = tasks.find((t) => t.id === tid)
    if (!task) return

    if (targetKey.startsWith('smart:')) {
      const viewId = targetKey.replace('smart:', '') as SmartViewId
      if (viewId === 'inbox') {
        updateTask(tid, { plannedDate: null, deleted: false })
        pushToast(`已将「${task.title}」移入收集箱`)
      } else if (viewId === 'today') {
        updateTask(tid, { plannedDate: TODAY_STR, deleted: false })
        pushToast(`已将「${task.title}」安排到今日`)
      } else if (viewId === 'tomorrow' || viewId === 'next7') {
        updateTask(tid, { plannedDate: tomorrowStr, deleted: false })
        pushToast(`已将「${task.title}」排期至明日`)
      } else if (viewId === 'yesterday') {
        updateTask(tid, { plannedDate: yesterdayStr, deleted: false })
        pushToast(`已将「${task.title}」日期改为昨日`)
      } else if (viewId === 'completed') {
        if (!task.completed) toggleTaskComplete(tid)
      } else if (viewId === 'trash') {
        deleteTask(tid)
      }
    } else if (targetKey.startsWith('list:')) {
      const listId = targetKey.replace('list:', '')
      const listObj = lists.find((l) => l.id === listId)
      updateTask(tid, { listId, deleted: false })
      pushToast(`已归入清单「${listObj?.name}」`)
    } else if (targetKey.startsWith('tag:')) {
      const tag = targetKey.replace('tag:', '')
      if (!task.tags.includes(tag)) {
        updateTask(tid, { tags: [...task.tags, tag] })
        pushToast(`已为「${task.title}」贴上 #${tag}`)
      }
    }
    setDraggingTaskId(null)
  }

  const jumpToBoundSchedule = (date: string) => {
    setCalendarAnchorDate(date)
    setCalendarView('day')
    setActiveNav('calendar')
  }

  // Three-Zone Rich Task Card (Left: Title/Tags/Notes | Mid-Right: Bound Schedule / List / Time & Focus | Far-Right: Priority & Action)
  const renderTaskCard = (task: TaskItem) => {
    const isSelected = rightPane?.kind === 'detail' && rightPane.taskId === task.id
    const isDropLine = reorderTargetId === task.id && draggingTaskId !== task.id
    const boundEv = boundEventByTaskId.get(task.id)
    const listObj = listById.get(task.listId)
    const notePreview = (task.notes ?? '').trim()

    return (
      <div
        key={task.id}
        draggable={!isTrashView}
        onDragStart={(e) => {
          setDraggingTaskId(task.id)
          e.dataTransfer.setData('text/fstempo-task', task.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => {
          setDraggingTaskId(null)
          setReorderTargetId(null)
          setSidebarDropKey(null)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (draggingTaskId && draggingTaskId !== task.id) {
            setReorderTargetId(task.id)
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (draggingTaskId && draggingTaskId !== task.id) {
            reorderTasks(draggingTaskId, task.id)
          }
          setReorderTargetId(null)
        }}
        onClick={() => setRightPane({ kind: 'detail', taskId: task.id })}
        style={getTaskCardStyle(task.priority, task.completed)}
        className={`group relative flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-[11px] border border-[var(--border-subtle)] border-l-[3.5px] transition-all duration-150 cursor-pointer ${
          isSelected
            ? 'ring-[1.5px] ring-[var(--accent)] shadow-[0_2px_8px_rgba(59,98,196,0.12)]'
            : 'hover:border-[var(--border-strong)] hover:shadow-[0_2px_8px_rgba(16,24,40,0.04)]'
        } ${task.completed ? 'opacity-82 hover:opacity-100' : ''} ${
          draggingTaskId === task.id ? 'opacity-40 scale-[0.99]' : ''
        }`}
      >
        {isDropLine && (
          <span className="absolute -top-[4px] left-3 right-3 h-[2.5px] rounded-full bg-[var(--accent)] pointer-events-none" />
        )}

        {/* ZONE 1 (Left): Grip + Checkbox + Title + Tags + 1-line Notes Preview */}
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {!isTrashView && (
            <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)]/55 opacity-0 group-hover:opacity-100 -ml-1.5 mt-1 shrink-0 drag-grab transition-opacity" />
          )}
          {!isTrashView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleTaskComplete(task.id)
              }}
              title={task.completed ? '取消完成' : '原地标记完成'}
              className={`mt-0.5 w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                task.completed
                  ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                  : 'border-[var(--text-muted)]/60 bg-[var(--bg-surface)]/75 hover:border-[var(--accent)]'
              }`}
            >
              {task.completed && <Check className="w-3 h-3 stroke-[2.8]" />}
            </button>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[13.5px] font-semibold truncate ${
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
            {notePreview && (
              <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)] whitespace-pre-line line-clamp-2 max-w-[460px] leading-snug">
                {notePreview}
              </p>
            )}
          </div>
        </div>

        {/* ZONE 2 (Middle-Right): Structured Context Pills (Bound Schedule / List / Due & Focus) */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          {boundEv && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                jumpToBoundSchedule(boundEv.date)
              }}
              title={`已绑定日程「${boundEv.title}」，点击跳转`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]/45 text-[11px] font-mono-num font-medium hover:brightness-95 cursor-pointer"
            >
              <CalendarDays className="w-3 h-3 shrink-0" />
              <span>
                {formatShortSlash(boundEv.date)}{' '}
                {boundEv.isAllDay ? '全天' : minutesToTime(boundEv.startMinutes)}
              </span>
            </button>
          )}

          {listObj && groupMode !== 'lists' && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: listObj.color }}
              />
              {listObj.name}
            </span>
          )}

          {task.dueTime && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] text-[11px] font-mono-num text-[var(--text-secondary)]">
              <Clock className="w-3 h-3 text-[var(--text-muted)]" />
              {task.dueTime}
            </span>
          )}

          {task.focusMinutes > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-black/5 dark:bg-white/8 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
              专注 {task.focusMinutes}m
            </span>
          )}
        </div>

        {/* ZONE 3 (Far-Right): Priority / Completed + Quick Focus Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!task.completed && <PriorityBadge priority={task.priority} />}
          {task.completed && !isTrashView && (
            <span className="px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-medium bg-[#4E9A74]/14 text-[#2F7854] dark:text-[#7CD1A4]">
              已完成
            </span>
          )}

          {isTrashView ? (
            <div className="flex items-center gap-1">
              <Button
                size="xs"
                variant="soft"
                icon={<RotateCcw className="w-3 h-3" />}
                onClick={(e) => {
                  e.stopPropagation()
                  restoreTask(task.id)
                }}
              >
                恢复
              </Button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  permanentDeleteTask(task.id)
                }}
                className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#C84B47] hover:bg-[#D9534F]/10 cursor-pointer"
                title="彻底删除"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            !task.completed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  startFocusForItem({
                    title: task.title,
                    tag: task.tags[0] || '专业课',
                    taskId: task.id,
                    navigate: true,
                  })
                }}
                title="立即开始专注"
                className="w-7 h-7 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
            )
          )}
        </div>
      </div>
    )
  }

  // 8 Smart Views per user spec!
  const SMART_VIEWS: {
    id: SmartViewId
    label: string
    Icon: React.FC<{ className?: string }>
    count: number
  }[] = [
    { id: 'all', label: '全部', Icon: Layers, count: counts.all },
    { id: 'inbox', label: '收集箱', Icon: Inbox, count: counts.inbox },
    { id: 'today', label: '今日', Icon: Calendar, count: counts.today },
    { id: 'tomorrow', label: '明日', Icon: CalendarArrowUp, count: counts.tomorrow },
    { id: 'yesterday', label: '昨日', Icon: History, count: counts.yesterday },
    { id: 'next7', label: '最近 7 天', Icon: Clock, count: counts.next7 },
    { id: 'completed', label: '已完成', Icon: CheckCircle2, count: counts.completed },
    { id: 'trash', label: '回收站', Icon: Trash2, count: counts.trash },
  ]

  const selectedBoundEvent = selectedTask ? boundEventByTaskId.get(selectedTask.id) : undefined

  return (
    <div className="h-full flex bg-[var(--bg-canvas)] overflow-hidden">
      {/* LEFT PANEL: 8 Smart Views + Custom Lists + Tags */}
      <aside className="w-[214px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex flex-col overflow-y-auto px-3.5 py-4 select-none">
        <div>
          <div className="px-2 mb-2 text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            智能视图
          </div>
          <div className="space-y-0.5">
            {SMART_VIEWS.map(({ id, label, Icon, count }) => {
              const active = bucket.kind === 'smart' && bucket.id === id
              const dropKey = `smart:${id}`
              const isDropTarget = sidebarDropKey === dropKey
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBucket({ kind: 'smart', id })}
                  onDragOver={(e) => {
                    if (!draggingTaskId || id === 'all') return
                    e.preventDefault()
                    setSidebarDropKey(dropKey)
                  }}
                  onDragLeave={() => {
                    if (sidebarDropKey === dropKey) setSidebarDropKey(null)
                  }}
                  onDrop={(e) => handleSidebarDrop(dropKey, e)}
                  className={`w-full flex items-center justify-between h-8 px-2.5 rounded-[8px] text-[13px] font-medium transition-all cursor-pointer ${
                    isDropTarget
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-[1.5px] ring-[var(--accent)] scale-[1.02]'
                      : active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </span>
                  {count > 0 && (
                    <span
                      className={`text-[11.5px] font-mono-num ${
                        active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Custom Lists */}
        <div className="mt-5">
          <div className="px-2 mb-2 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              分组
            </span>
            <button
              type="button"
              onClick={() => setAddingList(!addingList)}
              className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              title="新建分组"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingList && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!newListName.trim()) return
                addList(newListName, newListColor)
                setNewListName('')
                setAddingList(false)
              }}
              className="mb-2 p-2 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-2 animate-scale-in"
            >
              <input
                autoFocus
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="输入分组名称..."
                className="w-full text-[12.5px] bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {LIST_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewListColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                        newListColor === c ? 'ring-2 ring-offset-1 ring-[var(--accent)]' : 'opacity-65'
                      }`}
                    />
                  ))}
                </div>
                <Button size="xs" variant="primary" type="submit">
                  添加
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-0.5">
            {lists.length === 0 && !addingList && (
              <div className="px-2.5 py-2 text-[11.5px] text-[var(--text-muted)]">
                暂无分组，点击右上角新建
              </div>
            )}
            {lists.map((list) => {
              const active = bucket.kind === 'list' && bucket.id === list.id
              const dropKey = `list:${list.id}`
              const isDropTarget = sidebarDropKey === dropKey
              const isEditing = editingListId === list.id

              if (isEditing) {
                return (
                  <form
                    key={list.id}
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (editingListName.trim()) {
                        updateList(list.id, { name: editingListName.trim() })
                      }
                      setEditingListId(null)
                    }}
                    className="flex items-center gap-1.5 h-8 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--accent)]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: list.color }}
                    />
                    <input
                      autoFocus
                      value={editingListName}
                      onChange={(e) => setEditingListName(e.target.value)}
                      onBlur={() => {
                        if (editingListName.trim()) {
                          updateList(list.id, { name: editingListName.trim() })
                        }
                        setEditingListId(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          setEditingListId(null)
                        }
                      }}
                      className="flex-1 min-w-0 text-[12.5px] bg-transparent text-[var(--text-primary)] focus:outline-none"
                    />
                  </form>
                )
              }

              return (
                <div
                  key={list.id}
                  onDragOver={(e) => {
                    if (!draggingTaskId) return
                    e.preventDefault()
                    setSidebarDropKey(dropKey)
                  }}
                  onDragLeave={() => {
                    if (sidebarDropKey === dropKey) setSidebarDropKey(null)
                  }}
                  onDrop={(e) => handleSidebarDrop(dropKey, e)}
                  className={`group w-full flex items-center justify-between h-8 px-2.5 rounded-[8px] text-[13px] font-medium transition-all ${
                    isDropTarget
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-[1.5px] ring-[var(--accent)] scale-[1.02]'
                      : active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_1px_var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setBucket({ kind: 'list', id: list.id })}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: list.color }}
                    />
                    <span className="truncate">{list.name}</span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <span className="text-[11.5px] font-mono-num text-[var(--text-muted)] group-hover:hidden">
                      {listCounts[list.id] ?? 0}
                    </span>
                    <button
                      type="button"
                      title="重命名分组"
                      onClick={(e) => {
                        e.stopPropagation()
                        setEditingListId(list.id)
                        setEditingListName(list.name)
                      }}
                      className="hidden group-hover:flex w-5 h-5 rounded-[5px] items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface)] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={`删除分组「${list.name}」`}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (active) setBucket({ kind: 'smart', id: 'all' })
                        deleteList(list.id)
                      }}
                      className="hidden group-hover:flex w-5 h-5 rounded-[5px] items-center justify-center text-[var(--text-muted)] hover:text-[#D9534F] hover:bg-[#D9534F]/10 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Tags */}
        <div className="mt-5">
          <div className="px-2 mb-2 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              标签
            </span>
            <div className="flex items-center gap-1">
              {activeTag && (
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer mr-1"
                >
                  清除
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddingTag(!addingTag)}
                className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                title="新建标签"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {addingTag && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const created = addTag(newTagName)
                if (created) {
                  pushToast(`已创建标签「#${created.name}」`)
                }
                setNewTagName('')
                setAddingTag(false)
              }}
              className="mb-2 p-2 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-strong)] flex items-center gap-1.5 animate-scale-in"
            >
              <span className="text-[12px] text-[var(--text-muted)]">#</span>
              <input
                autoFocus
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setAddingTag(false)
                    setNewTagName('')
                  }
                }}
                placeholder="标签名称..."
                maxLength={16}
                className="flex-1 min-w-0 text-[12px] bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <Button size="xs" variant="primary" type="submit">
                添加
              </Button>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5 px-1">
            {tags.length === 0 && !addingTag && (
              <div className="px-1.5 py-1 text-[11.5px] text-[var(--text-muted)]">
                暂无标签，点击右上角新建
              </div>
            )}
            {tags.map((tagItem) => {
              const tag = tagItem.name
              const dropKey = `tag:${tag}`
              const isDropTarget = sidebarDropKey === dropKey
              return (
                <div
                  key={tagItem.id}
                  onDragOver={(e) => {
                    if (!draggingTaskId) return
                    e.preventDefault()
                    setSidebarDropKey(dropKey)
                  }}
                  onDragLeave={() => {
                    if (sidebarDropKey === dropKey) setSidebarDropKey(null)
                  }}
                  onDrop={(e) => handleSidebarDrop(dropKey, e)}
                  className={`group relative inline-flex ${isDropTarget ? 'scale-110 transition-transform' : ''}`}
                >
                  <TagPill
                    tag={tag}
                    size="sm"
                    active={activeTag === tag || isDropTarget}
                    onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    removable
                    onRemove={() => {
                      if (activeTag === tag) setActiveTag(null)
                      deleteTag(tagItem.id)
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </aside>

      {/* CENTER MAIN WORKSPACE */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0 px-7 py-4 overflow-hidden">
        {/* REDESIGNED TOP-RIGHT TOOLBAR (Clean, aligned, with DateRangePicker + +新建!) */}
        <div className="shrink-0 pb-3.5 mb-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
              {bucketTitle}
              {activeTag && (
                <TagPill
                  tag={activeTag}
                  size="sm"
                  active
                  removable
                  onRemove={() => setActiveTag(null)}
                />
              )}
            </h1>
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5 font-mono-num">
              {isTrashView
                ? `回收站共 ${visibleTasks.length} 项（30天自动清理）`
                : `待完成 ${remainingInView} / 共 ${visibleTasks.length} 项`}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Mainstream Date Range Picker (shown in 「全部」 view) */}
            {isAllView && (
              <DateRangePicker value={dateRange} onChange={setDateRange} />
            )}

            {/* Grouping Switcher */}
            {!isTrashView && (
              <SegmentedControl<TaskGroupMode>
                size="sm"
                value={groupMode}
                onChange={setGroupMode}
                options={[
                  { value: 'date', label: '按日期' },
                  { value: 'priority', label: '按紧急度' },
                  { value: 'lists', label: '清单卡' },
                ]}
              />
            )}

            {/* Unified Search + Filter Pill */}
            <div className="inline-flex items-center gap-1.5">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索..."
                  className="h-8 w-[124px] focus:w-[176px] pl-8 pr-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
                />
              </div>

              <div className="relative">
                <Button
                  size="sm"
                  variant={priorityFilter !== 'all' ? 'soft' : 'secondary'}
                  icon={<Filter className="w-3.5 h-3.5" />}
                  onClick={() => setShowFilterPop(!showFilterPop)}
                >
                  {priorityFilter === 'all'
                    ? '筛选'
                    : priorityFilter === 'high'
                      ? '高优'
                      : priorityFilter === 'medium'
                        ? '中优'
                        : '低优'}
                </Button>
                {showFilterPop && (
                  <div className="absolute right-0 mt-1.5 w-36 p-1.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] z-30 animate-scale-in space-y-0.5">
                    {(
                      [
                        { id: 'all', label: '全部紧急度' },
                        { id: 'high', label: '仅高优先级' },
                        { id: 'medium', label: '仅中优先级' },
                        { id: 'low', label: '仅低优先级' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPriorityFilter(opt.id)
                          setShowFilterPop(false)
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-[7px] text-[12px] cursor-pointer ${
                          priorityFilter === opt.id
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Primary + 新建 Button */}
            {!isTrashView && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={openCreateTaskPane}
              >
                新建
              </Button>
            )}
          </div>
        </div>

        {/* Smart NLP Quick-Add Strip */}
        {!isTrashView && (
          <form onSubmit={handleNlpAdd} className="shrink-0 mb-4">
            <div className="rounded-[11px] bg-[var(--bg-surface)] border border-[var(--border-strong)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/12 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all px-3.5 py-2">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <input
                  value={nlpInput}
                  onChange={(e) => setNlpInput(e.target.value)}
                  placeholder="快速速记待办：明天 14:00 刷2024数学真题 #数学 !高"
                  className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                {nlpInput.trim() && (
                  <Button type="submit" variant="primary" size="xs" disabled={!parsedNlp.cleanTitle}>
                    添加
                  </Button>
                )}
              </div>
              {nlpInput.trim() && (
                <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex items-center flex-wrap gap-1.5">
                  {(parsedNlp.dateLabel || parsedNlp.dueTime) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-medium font-mono-num">
                      <CalendarClock className="w-3 h-3" />
                      {[parsedNlp.dateLabel || '今天', parsedNlp.dueTime]
                        .filter(Boolean)
                        .join(' ')}
                    </span>
                  )}
                  {parsedNlp.tags.map((tag) => (
                    <TagPill key={tag} tag={tag} active />
                  ))}
                  {parsedNlp.priority !== 'none' && (
                    <PriorityBadge priority={parsedNlp.priority} />
                  )}
                </div>
              )}
            </div>
          </form>
        )}

        {/* Task Groups Canvas with High-Contrast Date Dividers */}
        <div className="flex-1 overflow-y-auto pr-1">
          {groupedSections.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center text-[var(--text-muted)] gap-2.5">
              <EmptyTasksArt className="w-28 h-24 opacity-90" />
              <div className="text-[13.5px] font-medium text-[var(--text-secondary)]">
                暂无待办事项
              </div>
              <div className="text-[12px]">点击上方「新建」或在输入框快速添加</div>
            </div>
          ) : groupMode === 'lists' ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pb-6">
              {groupedSections.map((group) => (
                <div
                  key={group.key}
                  className="p-4 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] flex flex-col"
                >
                  <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[var(--border-strong)]/60">
                    <div className="flex items-center gap-2">
                      {group.dot && (
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: group.dot }}
                        />
                      )}
                      <span className="text-[14px] font-bold text-[var(--text-primary)]">
                        {group.label}
                      </span>
                    </div>
                    <span className="text-[11.5px] font-mono-num text-[var(--text-muted)]">
                      {group.items.filter((i) => !i.completed).length} / {group.items.length}
                    </span>
                  </div>
                  <div className="space-y-2">{group.items.map(renderTaskCard)}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6 pb-8">
              {groupedSections.map((group) => (
                <div key={group.key}>
                  {/* Prominent High-Contrast Date / Priority Divider Header */}
                  <div className="flex items-center gap-3 mb-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-bold shrink-0 ${group.badgeCls}`}
                    >
                      {group.dot && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: group.dot }}
                        />
                      )}
                      {group.label}
                    </span>
                    <div className="flex-1 h-[1.5px] bg-[var(--border-strong)]/70 rounded-full" />
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-mono-num font-semibold text-[var(--text-secondary)] shrink-0">
                      {group.items.length} 项
                    </span>
                  </div>
                  <div className="space-y-2">{group.items.map(renderTaskCard)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT RESIZABLE SPLIT PANE: 「新建待办」 OR 「待办详情」 */}
      {rightPane && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            onPointerDown={startDetailResize}
            onDoubleClick={() => {
              setDetailWidth(DEFAULT_DETAIL_WIDTH)
              window.localStorage.setItem(DETAIL_WIDTH_KEY, String(DEFAULT_DETAIL_WIDTH))
            }}
            title="左右拖动调整分栏宽度，双击恢复默认"
            className="group relative w-[9px] -mx-[4px] z-20 shrink-0 flex items-center justify-center cursor-col-resize select-none"
          >
            <div
              className={`w-[1px] h-full transition-all duration-150 ${
                isResizingDetail
                  ? 'w-[2px] bg-[var(--accent)]'
                  : 'bg-[var(--border-subtle)] group-hover:w-[2px] group-hover:bg-[var(--accent)]/75'
              }`}
            />
            <div
              className={`absolute w-[5px] h-10 rounded-full transition-all duration-150 ${
                isResizingDetail
                  ? 'bg-[var(--accent)] opacity-100 scale-y-110'
                  : 'bg-[var(--text-muted)]/35 opacity-0 group-hover:opacity-100 group-hover:bg-[var(--accent)]'
              }`}
            />
          </div>

          <aside
            key={rightPane.kind === 'detail' ? `task-${rightPane.taskId}` : 'create-task'}
            style={{ width: detailWidth }}
            className="shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col min-h-0 animate-slide-in-right"
          >
            {rightPane.kind === 'create' ? (
              /* ---------- CREATE NEW TASK PANE ---------- */
              <form onSubmit={handleSaveDraftTask} className="flex-1 flex flex-col min-h-0">
                <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="text-[14.5px] font-bold text-[var(--text-primary)]">
                    新建待办
                  </span>
                  <button
                    type="button"
                    onClick={() => setRightPane(null)}
                    className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <input
                    autoFocus
                    required
                    value={draftTask.title}
                    onChange={(e) => setDraftTask((p) => ({ ...p, title: e.target.value }))}
                    placeholder="输入待办标题..."
                    className="w-full bg-transparent text-[17px] font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none border-b border-[var(--border-subtle)] focus:border-[var(--accent)] pb-1.5"
                  />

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
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setDraftTask((prev) => ({ ...prev, priority: p.id }))}
                            className={`px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer ${
                              draftTask.priority === p.id
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">所属分组</span>
                      <select
                        value={draftTask.listId}
                        onChange={(e) => setDraftTask((p) => ({ ...p, listId: e.target.value }))}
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
                        selected={draftTask.tags}
                        onChange={(next) => setDraftTask((p) => ({ ...p, tags: next }))}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">计划日期</span>
                      <input
                        type="date"
                        value={draftTask.plannedDate || ''}
                        onChange={(e) =>
                          setDraftTask((p) => ({ ...p, plannedDate: e.target.value || null }))
                        }
                        className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">截止时间</span>
                      <input
                        type="time"
                        value={draftTask.dueTime}
                        onChange={(e) => setDraftTask((p) => ({ ...p, dueTime: e.target.value }))}
                        className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">重复</span>
                      <select
                        value={draftTask.repeatRule}
                        onChange={(e) =>
                          setDraftTask((p) => ({ ...p, repeatRule: e.target.value }))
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

                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      简息 / 备注
                    </label>
                    <textarea
                      value={draftTask.notes}
                      onChange={(e) => setDraftTask((p) => ({ ...p, notes: e.target.value }))}
                      rows={4}
                      placeholder="- 写下该待办的关键要点..."
                      className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                    />
                  </div>
                </div>

                <div className="shrink-0 px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center gap-2">
                  <Button type="button" variant="ghost" onClick={() => setRightPane(null)}>
                    取消
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1"
                    disabled={!draftTask.title.trim()}
                  >
                    创建待办
                  </Button>
                </div>
              </form>
            ) : selectedTask ? (
              /* ---------- TASK DETAIL PANE ---------- */
              <>
                <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="text-[14.5px] font-bold text-[var(--text-primary)]">
                    待办详情
                  </span>
                  <button
                    type="button"
                    onClick={() => setRightPane(null)}
                    className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    title="收起详情 (ESC)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Checkbox + Title */}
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

                  {/* Start Focus Row */}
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

                  {/* REDESIGNED Schedule Binding Card (Launches BindScheduleModal!) */}
                  <div className="p-3 rounded-[11px] bg-[var(--bg-subtle)]/50 border border-[var(--border-subtle)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">
                        <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                        绑定日程（共用专注与完成度）
                      </span>
                      {selectedBoundEvent && (
                        <button
                          type="button"
                          onClick={() => unbindTaskFromEvent(selectedBoundEvent.id)}
                          className="text-[11px] text-[#C84B47] hover:underline cursor-pointer"
                        >
                          解绑
                        </button>
                      )}
                    </div>

                    {selectedBoundEvent ? (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--accent-border)]/55 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--accent)] font-semibold">
                              <span>
                                {formatMonthDay(selectedBoundEvent.date)}{' '}
                                {getWeekdayName(selectedBoundEvent.date)}
                              </span>
                              <span>·</span>
                              <span>
                                {selectedBoundEvent.isAllDay
                                  ? '全天'
                                  : `${minutesToTime(selectedBoundEvent.startMinutes)}-${minutesToTime(selectedBoundEvent.endMinutes)}`}
                              </span>
                            </div>
                            <div className="text-[13px] font-bold text-[var(--text-primary)] truncate mt-0.5">
                              {selectedBoundEvent.title}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => jumpToBoundSchedule(selectedBoundEvent.date)}
                            className="w-7 h-7 rounded-[7px] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center hover:brightness-95 cursor-pointer shrink-0"
                            title="跳转到日程视图"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <Button
                          size="xs"
                          variant="secondary"
                          className="w-full"
                          icon={<CalendarDays className="w-3.5 h-3.5" />}
                          onClick={() => setBindModalTaskId(selectedTask.id)}
                        >
                          更换绑定的日程
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="soft"
                        className="w-full"
                        icon={<Link2 className="w-3.5 h-3.5" />}
                        onClick={() => setBindModalTaskId(selectedTask.id)}
                      >
                        选择并绑定日程
                      </Button>
                    )}
                  </div>

                  {/* Attributes */}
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
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => updateTask(selectedTask.id, { priority: p.id })}
                            className={`px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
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
                      <span className="text-[var(--text-muted)]">分组</span>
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
                      <span className="text-[var(--text-muted)]">计划日期</span>
                      <input
                        type="date"
                        value={selectedTask.plannedDate || ''}
                        onChange={(e) =>
                          updateTask(selectedTask.id, { plannedDate: e.target.value || null })
                        }
                        className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none"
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
                        className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                        <Repeat className="w-3.5 h-3.5" />
                        重复
                      </span>
                      <select
                        value={selectedTask.repeatRule}
                        onChange={(e) => updateTask(selectedTask.id, { repeatRule: e.target.value })}
                        className="bg-transparent text-right font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                      >
                        <option value="不重复">不重复</option>
                        <option value="每天">每天</option>
                        <option value="仅法定工作日">仅法定工作日</option>
                        <option value="每周">每周</option>
                        <option value="完成后隔1天">完成后隔1天</option>
                      </select>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      简息 / 备注
                    </label>
                    <textarea
                      value={selectedTask.notes}
                      onChange={(e) => updateTask(selectedTask.id, { notes: e.target.value })}
                      rows={4}
                      placeholder="添加备注或关键要点..."
                      className="w-full rounded-[10px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                    />
                  </div>
                </div>

                <div className="shrink-0 px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
                  <Button
                    variant="danger"
                    size="md"
                    className="flex-1"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => {
                      deleteTask(selectedTask.id)
                      setRightPane(null)
                    }}
                  >
                    删除
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    className="flex-1"
                    onClick={() => {
                      pushToast(`已保存待办「${selectedTask.title}」`)
                      setRightPane(null)
                    }}
                  >
                    完成
                  </Button>
                </div>
              </>
            ) : null}
          </aside>
        </>
      )}

      {/* Visual Schedule Binding Modal */}
      <BindScheduleModal
        open={Boolean(bindModalTask)}
        onClose={() => setBindModalTaskId(null)}
        task={bindModalTask}
        events={events}
        currentBoundEventId={
          bindModalTask ? boundEventByTaskId.get(bindModalTask.id)?.id : undefined
        }
        onSelectEvent={(eventId) => {
          if (bindModalTask) bindTaskToEvent(bindModalTask.id, eventId)
        }}
        onCreateAndBind={() => {
          if (bindModalTask) {
            timeboxTaskToEvent(
              bindModalTask.id,
              bindModalTask.plannedDate || TODAY_STR,
              15 * 60,
              60,
            )
          }
        }}
      />
    </div>
  )
}
