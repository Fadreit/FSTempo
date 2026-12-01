import React, { useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Link2,
  ListTodo,
  Search,
  Sparkles,
  Target,
  Unlink,
  X,
} from 'lucide-react'
import { CalendarEvent, TaskItem, TaskList } from '../types'
import { useApp } from '../store/AppContext'
import { Button, Modal, PriorityBadge, TagPill, getTaskCardStyle, getToneStyle } from './ui'
import {
  addDays,
  formatMonthDay,
  formatShortSlash,
  getTodayStr,
  getWeekdayName,
  minutesToTime,
} from '../utils/dateUtils'

export interface FocusTargetSelection {
  kind: 'task' | 'event'
  id: string
  title: string
  tag: string
  taskId?: string
  eventId?: string
  suggestedMinutes?: number
}

interface SelectFocusTargetModalProps {
  open: boolean
  onClose: () => void
  tasks: TaskItem[]
  events: CalendarEvent[]
  lists: TaskList[]
  currentTaskId?: string
  currentEventId?: string
  currentFreeTag: string
  onSelectTarget: (target: FocusTargetSelection) => void
  onSelectFreeFocus: (tag: string) => void
}

function formatDuration(mins: number): string {
  const safe = Math.max(15, mins)
  const h = Math.floor(safe / 60)
  const m = safe % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

export const SelectFocusTargetModal: React.FC<SelectFocusTargetModalProps> = ({
  open,
  onClose,
  tasks,
  events,
  lists,
  currentTaskId,
  currentEventId,
  currentFreeTag,
  onSelectTarget,
  onSelectFreeFocus,
}) => {
  const { tags } = useApp()
  const today = getTodayStr()
  const freeTags = useMemo(() => ['自由专注', ...tags.map((t) => t.name)], [tags])
  const [sourceTab, setSourceTab] = useState<'all' | 'tasks' | 'events'>('all')
  const [dateFilter, setDateFilter] = useState<string>('') // '' = all, today, tomorrow, YYYY-MM-DD
  const [hideCompleted, setHideCompleted] = useState(true)
  const [query, setQuery] = useState('')

  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists])
  const eventByTaskId = useMemo(() => {
    const m = new Map<string, CalendarEvent>()
    for (const ev of events) {
      if (ev.linkedTaskId) m.set(ev.linkedTaskId, ev)
    }
    return m
  }, [events])
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.deleted) return false
      if (hideCompleted && t.completed) return false
      if (dateFilter && t.plannedDate !== dateFilter) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        const ok =
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
        if (!ok) return false
      }
      return true
    })
  }, [tasks, hideCompleted, dateFilter, query])

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (hideCompleted && ev.completed) return false
      if (dateFilter && ev.date !== dateFilter) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        const ok =
          ev.title.toLowerCase().includes(q) ||
          ev.tag.toLowerCase().includes(q) ||
          ev.notes.toLowerCase().includes(q)
        if (!ok) return false
      }
      return true
    })
  }, [events, hideCompleted, dateFilter, query])

  type UnifiedEntry =
    | { kind: 'task'; dateKey: string; sortKey: number; task: TaskItem }
    | { kind: 'event'; dateKey: string; sortKey: number; event: CalendarEvent }

  const groupedEntries = useMemo(() => {
    const entries: UnifiedEntry[] = []

    if (sourceTab === 'all' || sourceTab === 'events') {
      for (const ev of filteredEvents) {
        entries.push({
          kind: 'event',
          dateKey: ev.date || '__unplanned__',
          sortKey: ev.isAllDay ? -1 : ev.startMinutes,
          event: ev,
        })
      }
    }

    if (sourceTab === 'all' || sourceTab === 'tasks') {
      for (const t of filteredTasks) {
        entries.push({
          kind: 'task',
          dateKey: t.plannedDate || '__unplanned__',
          sortKey: 2000 + t.order,
          task: t,
        })
      }
    }

    const map = new Map<string, UnifiedEntry[]>()
    for (const item of entries) {
      if (!map.has(item.dateKey)) map.set(item.dateKey, [])
      map.get(item.dateKey)!.push(item)
    }

    const tomorrow = addDays(today, 1)
    const yesterday = addDays(today, -1)

    return Array.from(map.entries())
      .sort(([a], [b]) => {
        if (a === today && b !== today) return -1
        if (b === today && a !== today) return 1
        if (a === '__unplanned__') return 1
        if (b === '__unplanned__') return -1
        return a.localeCompare(b)
      })
      .map(([key, list]) => {
        let label = '未定日期 / 待排'
        if (key !== '__unplanned__') {
          const prefix =
            key === today
              ? '今天 · '
              : key === tomorrow
                ? '明天 · '
                : key === yesterday
                  ? '昨天 · '
                  : ''
          label = `${prefix}${formatMonthDay(key)} ${getWeekdayName(key)}`
        }
        return {
          key,
          label,
          items: list.sort((a, b) => a.sortKey - b.sortKey),
        }
      })
  }, [sourceTab, filteredEvents, filteredTasks, today])

  const isCurrentlyBound = Boolean(currentTaskId || currentEventId)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="选择专注目标"
      subtitle="可选取任意待办或日程进行专注，计时结束后自动累计时长"
      widthClass="max-w-[740px]"
    >
      <div className="space-y-4">
        {/* Top Mode Tabs + Filter Controls */}
        <div className="space-y-2.5 p-3 rounded-[12px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
          {/* Row 1: All / Tasks / Events + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center p-0.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'all', label: '全部', count: filteredTasks.length + filteredEvents.length },
                  { id: 'tasks', label: '待办', count: filteredTasks.length },
                  { id: 'events', label: '日程', count: filteredEvents.length },
                ] as const
              ).map((tab) => {
                const active = sourceTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceTab(tab.id)}
                    className={`h-7 px-3 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10.5px] font-mono-num px-1 rounded-[4px] ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="relative flex items-center flex-1 min-w-[180px] max-w-[260px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题、标签或备注..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Date Quick Chips + Date Picker + Hide Completed */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: '', label: '全部日期' },
                { id: today, label: '今天' },
                { id: addDays(today, 1), label: '明天' },
              ].map((chip) => {
                const active = dateFilter === chip.id
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setDateFilter(chip.id)}
                    className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold border border-[var(--accent-border)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {chip.label}
                  </button>
                )
              })}

              <div className="inline-flex items-center">
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="h-7 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] font-mono-num text-[11.5px] text-[var(--text-primary)] focus:outline-none cursor-pointer"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="ml-1 w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    title="显示全部日期"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) => setHideCompleted(e.target.checked)}
                className="accent-[var(--accent)] cursor-pointer"
              />
              <span>隐藏已完成</span>
            </label>
          </div>
        </div>

        {/* Grouped Unified Cards (Tasks + Events) */}
        <div className="max-h-[360px] overflow-y-auto pr-1 space-y-4">
          {groupedEntries.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[var(--text-muted)]">
              <Target className="w-7 h-7 mx-auto opacity-45" />
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                暂无匹配的待办或日程
              </div>
              <p className="text-[12px]">可切换筛选条件，或直接使用下方「自由专注」</p>
            </div>
          ) : (
            groupedEntries.map((group) => (
              <div key={group.key}>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-semibold">
                    <CalendarDays className="w-3 h-3" />
                    {group.label}
                  </span>
                  <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {group.items.length} 项
                  </span>
                </div>

                <div className="space-y-2">
                  {group.items.map((entry) => {
                    if (entry.kind === 'event') {
                      const ev = entry.event
                      const tone = getToneStyle(ev.tone)
                      const isCurrent = currentEventId === ev.id
                      const boundTask = ev.linkedTaskId ? taskById.get(ev.linkedTaskId) : undefined
                      const duration = Math.max(15, ev.endMinutes - ev.startMinutes)
                      return (
                        <button
                          key={`ev-${ev.id}`}
                          type="button"
                          onClick={() => {
                            onSelectTarget({
                              kind: 'event',
                              id: ev.id,
                              title: ev.title,
                              tag: ev.tag,
                              eventId: ev.id,
                              taskId: ev.linkedTaskId,
                              suggestedMinutes: !ev.isAllDay && duration <= 120 ? duration : undefined,
                            })
                            onClose()
                          }}
                          style={{
                            backgroundColor: tone.backgroundColor,
                            borderLeftColor: tone.borderLeftColor,
                          }}
                          className={`w-full text-left rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] px-3.5 py-2.5 transition-all cursor-pointer group ${
                            isCurrent
                              ? 'ring-2 ring-[var(--accent)]'
                              : 'hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/85 text-[10.5px] font-semibold text-[var(--accent)]">
                                  <CalendarDays className="w-3 h-3" />
                                  日程
                                </span>
                                <span
                                  style={{ color: tone.color }}
                                  className={`text-[13.5px] font-semibold truncate ${
                                    ev.completed ? 'line-through opacity-65' : ''
                                  }`}
                                >
                                  {ev.title}
                                </span>
                                {(ev.tags && ev.tags.length > 0 ? ev.tags : ev.tag ? [ev.tag] : []).map(
                                  (tg) => (
                                    <TagPill key={tg} tag={tg} />
                                  ),
                                )}
                              </div>

                              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                                <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/80 font-mono-num text-[var(--text-secondary)]">
                                  <Clock className="w-3 h-3" />
                                  {ev.date ? formatShortSlash(ev.date) : '待排'} ·{' '}
                                  {ev.isAllDay
                                    ? '全天'
                                    : `${minutesToTime(ev.startMinutes)}-${minutesToTime(ev.endMinutes)} (${formatDuration(duration)})`}
                                </span>
                                {boundTask && (
                                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                                    <Link2 className="w-3 h-3" />
                                    已关联待办：{boundTask.title}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 pt-0.5">
                              {isCurrent ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[var(--accent)] text-white text-[11px] font-semibold">
                                  <Check className="w-3 h-3" />
                                  当前目标
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] group-hover:bg-[var(--accent)] group-hover:text-white group-hover:border-[var(--accent)] transition-colors">
                                  选择
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    }

                    const t = entry.task
                    const tone = getTaskCardStyle(t.priority, t.completed)
                    const isCurrent = currentTaskId === t.id
                    const listObj = listMap.get(t.listId)
                    const boundEv = eventByTaskId.get(t.id)
                    return (
                      <button
                        key={`task-${t.id}`}
                        type="button"
                        onClick={() => {
                          onSelectTarget({
                            kind: 'task',
                            id: t.id,
                            title: t.title,
                            tag: t.tags[0] || '自由专注',
                            taskId: t.id,
                            eventId: boundEv?.id,
                          })
                          onClose()
                        }}
                        style={{
                          backgroundColor: tone.backgroundColor,
                          borderLeftColor: tone.borderLeftColor,
                        }}
                        className={`w-full text-left rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] px-3.5 py-2.5 transition-all cursor-pointer group ${
                          isCurrent
                            ? 'ring-2 ring-[var(--accent)]'
                            : 'hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/85 text-[10.5px] font-semibold text-[#1E7C55] dark:text-[#66DF9A]">
                                <ListTodo className="w-3 h-3" />
                                待办
                              </span>
                              {t.completed && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#3B8B65] shrink-0" />
                              )}
                              <span
                                className={`text-[13.5px] font-semibold truncate ${
                                  t.completed
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {t.title}
                              </span>
                              <PriorityBadge priority={t.priority} />
                            </div>

                            <div className="flex items-center gap-2 flex-wrap text-[11px]">
                              {listObj && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/75 text-[var(--text-secondary)]">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: listObj.color }}
                                  />
                                  {listObj.name}
                                </span>
                              )}
                              {t.dueTime && (
                                <span className="font-mono-num text-[var(--text-muted)]">
                                  截止 {t.dueTime}
                                </span>
                              )}
                              {t.focusMinutes > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono-num text-[var(--text-muted)]">
                                  <Clock className="w-3 h-3" />
                                  已专注 {t.focusMinutes}m
                                </span>
                              )}
                              {t.tags.map((tag) => (
                                <TagPill key={tag} tag={tag} />
                              ))}
                              {boundEv && (
                                <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                                  <Link2 className="w-3 h-3" />
                                  已关联日程 {boundEv.date ? formatShortSlash(boundEv.date) : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 pt-0.5">
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[var(--accent)] text-white text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                当前目标
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] group-hover:bg-[var(--accent)] group-hover:text-white group-hover:border-[var(--accent)] transition-colors">
                                选择
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bottom Free Focus Bar */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-secondary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              自由专注：
            </span>
            {freeTags.map((tag) => {
              const active = !isCurrentlyBound && currentFreeTag === tag
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSelectFreeFocus(tag)
                    onClose()
                  }}
                  className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tag === '自由专注' ? '不分类' : `#${tag}`}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            {isCurrentlyBound && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Unlink className="w-3.5 h-3.5" />}
                onClick={() => {
                  onSelectFreeFocus('自由专注')
                  onClose()
                }}
              >
                取消绑定
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={onClose}>
              关闭
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
