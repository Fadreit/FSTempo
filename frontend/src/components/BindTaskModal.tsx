import React, { useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Link2,
  ListTodo,
  Plus,
  Search,
  Unlink,
  X,
} from 'lucide-react'
import { CalendarEvent, Priority, TaskItem, TaskList } from '../types'
import { Button, Modal, PriorityBadge, TagPill, getTaskCardStyle } from './ui'
import {
  addDays,
  formatMonthDay,
  formatShortSlash,
  getTodayStr,
  getWeekdayName,
} from '../utils/dateUtils'

interface BindTaskModalProps {
  open: boolean
  onClose: () => void
  event: CalendarEvent | null
  tasks: TaskItem[]
  lists: TaskList[]
  currentBoundTaskId?: string
  onSelectTask: (taskId: string) => void
  onUnbind?: () => void
  onCreateAndBind: () => void
}

export const BindTaskModal: React.FC<BindTaskModalProps> = ({
  open,
  onClose,
  event,
  tasks,
  lists,
  currentBoundTaskId,
  onSelectTask,
  onUnbind,
  onCreateAndBind,
}) => {
  const today = getTodayStr()
  const [dateFilter, setDateFilter] = useState<string>('') // '' = all, '__unplanned__' = no date, YYYY-MM-DD = exact day
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all')
  const [query, setQuery] = useState('')

  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists])

  const groupedTasks = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (t.deleted) return false
      if (dateFilter === '__unplanned__') {
        if (t.plannedDate !== null) return false
      } else if (dateFilter) {
        if (t.plannedDate !== dateFilter) return false
      }
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        const match =
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
        if (!match) return false
      }
      return true
    })

    const map = new Map<string, TaskItem[]>()
    for (const t of filtered) {
      const key = t.plannedDate || '__unplanned__'
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(t)
    }

    const tomorrow = addDays(today, 1)
    const yesterday = addDays(today, -1)

    return Array.from(map.entries())
      .sort(([a], [b]) => {
        if (a === '__unplanned__') return 1
        if (b === '__unplanned__') return -1
        return a.localeCompare(b)
      })
      .map(([key, items]) => {
        let label = '未定日期'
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
          items: items.sort((a, b) => Number(a.completed) - Number(b.completed) || a.order - b.order),
        }
      })
  }, [tasks, dateFilter, priorityFilter, query, today])

  if (!event) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="选择要绑定的待办"
      subtitle={`为日程「${event.title}」绑定待办，双方共享完成状态与专注时长`}
      widthClass="max-w-[680px]"
    >
      <div className="space-y-4">
        {/* Top Filter Bar */}
        <div className="space-y-2 p-2.5 rounded-[11px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: '', label: '全部待办' },
                { id: today, label: '今天' },
                { id: addDays(today, 1), label: '明天' },
                { id: '__unplanned__', label: '未定日期' },
              ].map((chip) => {
                const active = dateFilter === chip.id
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setDateFilter(chip.id)}
                    className={`h-7 px-2.5 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-2xs'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {chip.label}
                  </button>
                )
              })}

              <div className="relative inline-flex items-center">
                <input
                  type="date"
                  value={dateFilter && dateFilter !== '__unplanned__' ? dateFilter : ''}
                  onChange={(e) => setDateFilter(e.target.value)}
                  title="筛选指定日期的待办"
                  className="h-7 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] font-mono-num text-[11.5px] text-[var(--text-primary)] focus:outline-none cursor-pointer"
                />
                {dateFilter && dateFilter !== '__unplanned__' && (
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

            <div className="relative flex items-center flex-1 min-w-[160px] max-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索待办标题或标签..."
                className="w-full h-7 pl-7 pr-2.5 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11.5px]">
            <span className="text-[var(--text-muted)]">紧急度：</span>
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'high', label: '高' },
                { id: 'medium', label: '中' },
                { id: 'low', label: '低' },
                { id: 'none', label: '无' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriorityFilter(p.id)}
                className={`h-6 px-2 rounded-[6px] transition-colors cursor-pointer ${
                  priorityFilter === p.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grouped Task Cards */}
        <div className="max-h-[370px] overflow-y-auto pr-1 space-y-4">
          {groupedTasks.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[var(--text-muted)]">
              <ListTodo className="w-7 h-7 mx-auto opacity-45" />
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                暂无符合条件的待办
              </div>
              <p className="text-[12px]">可切换「全部待办」或直接新建同名待办并绑定</p>
            </div>
          ) : (
            groupedTasks.map((group) => (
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
                  {group.items.map((t) => {
                    const cardTone = getTaskCardStyle(t.priority, t.completed)
                    const isCurrent = t.id === currentBoundTaskId
                    const listObj = listMap.get(t.listId)
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectTask(t.id)
                          onClose()
                        }}
                        style={{
                          backgroundColor: cardTone.backgroundColor,
                          borderLeftColor: cardTone.borderLeftColor,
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
                              {t.plannedDate && (
                                <span className="px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] font-mono-num text-[var(--text-secondary)]">
                                  {formatShortSlash(t.plannedDate)}
                                  {t.dueTime ? ` ${t.dueTime}` : ''}
                                </span>
                              )}
                              {listObj && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-surface)]/75 text-[var(--text-secondary)]">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: listObj.color }}
                                  />
                                  {listObj.name}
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
                            </div>

                            {t.notes && (
                              <p className="text-[11.5px] text-[var(--text-muted)] truncate">
                                {t.notes}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 pt-0.5">
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[var(--accent)] text-white text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                当前已绑
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] group-hover:bg-[var(--accent)] group-hover:text-white group-hover:border-[var(--accent)] transition-colors">
                                <Link2 className="w-3 h-3" />
                                绑定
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

        {/* Footer */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="soft"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                onCreateAndBind()
                onClose()
              }}
            >
              新建同名待办并绑定
            </Button>
            {currentBoundTaskId && onUnbind && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Unlink className="w-3.5 h-3.5" />}
                onClick={() => {
                  onUnbind()
                  onClose()
                }}
              >
                解除绑定
              </Button>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={onClose}>
            取消
          </Button>
        </div>
      </div>
    </Modal>
  )
}
