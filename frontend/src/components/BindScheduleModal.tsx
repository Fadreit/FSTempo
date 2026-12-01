import React, { useMemo, useState } from 'react'
import {
  CalendarDays,
  Clock,
  Link2,
  Search,
  Check,
  CalendarPlus,
  X,
} from 'lucide-react'
import { CalendarEvent, TaskItem } from '../types'
import { Button, Modal, TagPill, getToneStyle } from './ui'
import {
  addDays,
  formatMonthDay,
  formatShortSlash,
  getTodayStr,
  getWeekdayName,
  minutesToTime,
} from '../utils/dateUtils'

interface BindScheduleModalProps {
  open: boolean
  onClose: () => void
  task: TaskItem | null
  events: CalendarEvent[]
  currentBoundEventId?: string
  onSelectEvent: (eventId: string) => void
  onCreateAndBind: () => void
}

function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

export const BindScheduleModal: React.FC<BindScheduleModalProps> = ({
  open,
  onClose,
  task,
  events,
  currentBoundEventId,
  onSelectEvent,
  onCreateAndBind,
}) => {
  const today = getTodayStr()
  const [dateFilter, setDateFilter] = useState<string>('') // '' = all dates
  const [query, setQuery] = useState('')

  const groupedEvents = useMemo(() => {
    const scheduled = events.filter((ev) => {
      if (!ev.date) return false
      if (dateFilter && ev.date !== dateFilter) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        return (
          ev.title.toLowerCase().includes(q) ||
          ev.tag.toLowerCase().includes(q) ||
          ev.notes.toLowerCase().includes(q)
        )
      }
      return true
    })

    const map = new Map<string, CalendarEvent[]>()
    for (const ev of scheduled) {
      if (!map.has(ev.date)) map.set(ev.date, [])
      map.get(ev.date)!.push(ev)
    }

    const tomorrow = addDays(today, 1)
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]) => {
        const prefix = date === today ? '今天 · ' : date === tomorrow ? '明天 · ' : ''
        return {
          date,
          label: `${prefix}${formatMonthDay(date)} ${getWeekdayName(date)}`,
          items: list.sort((a, b) => (a.isAllDay ? -1 : 1) - (b.isAllDay ? -1 : 1) || a.startMinutes - b.startMinutes),
        }
      })
  }, [events, dateFilter, query, today])

  if (!task) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="选择要绑定的日程"
      subtitle={`将待办「${task.title}」与日程绑定，共享完成状态与专注时长`}
      widthClass="max-w-[660px]"
    >
      <div className="space-y-4">
        {/* Top Filter Bar: Date Quick Chips + Custom Date Input + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-[11px] bg-[var(--bg-subtle)]/55 border border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: '', label: '全部日程' },
              { id: today, label: '今天' },
              { id: addDays(today, 1), label: '明天' },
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
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                title="筛选指定某天的日程"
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

          <div className="relative flex items-center flex-1 min-w-[160px] max-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索日程标题或标签..."
              className="w-full h-7 pl-7 pr-2.5 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
        </div>

        {/* Grouped Event Component Cards */}
        <div className="max-h-[380px] overflow-y-auto pr-1 space-y-4">
          {groupedEvents.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[var(--text-muted)]">
              <CalendarDays className="w-7 h-7 mx-auto opacity-45" />
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                该筛选条件下暂无日程
              </div>
              <p className="text-[12px]">可切换「全部日程」查看，或直接新建日程绑定</p>
            </div>
          ) : (
            groupedEvents.map((group) => (
              <div key={group.date}>
                {/* Prominent Date Divider Header */}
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

                {/* Distinct Structured Event Cards */}
                <div className="space-y-2">
                  {group.items.map((ev) => {
                    const isCurrent = ev.id === currentBoundEventId
                    const boundOther = Boolean(ev.linkedTaskId && ev.linkedTaskId !== task.id)
                    const dur = Math.max(30, ev.endMinutes - ev.startMinutes)

                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          onSelectEvent(ev.id)
                          onClose()
                        }}
                        style={getToneStyle(ev.tone)}
                        className={`group w-full text-left p-3 rounded-[10px] border border-[var(--border-subtle)] border-l-[4px] flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          isCurrent
                            ? 'ring-2 ring-[var(--accent)] shadow-sm'
                            : 'hover:shadow-sm hover:brightness-[0.97]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Structured Date + Time Pill Column */}
                          <div className="shrink-0 w-[112px] px-2 py-1.5 rounded-[7px] bg-[var(--bg-surface)]/80 border border-black/6 dark:border-white/10 text-center">
                            <div className="font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
                              {formatShortSlash(ev.date)} {getWeekdayName(ev.date)}
                            </div>
                            <div className="mt-0.5 inline-flex items-center justify-center gap-1 font-mono-num text-[10.5px] text-[var(--text-secondary)]">
                              <Clock className="w-2.5 h-2.5 shrink-0" />
                              {ev.isAllDay
                                ? '全天日程'
                                : `${minutesToTime(ev.startMinutes)}-${minutesToTime(ev.endMinutes)}`}
                            </div>
                          </div>

                          {/* Event Name + Tag + Notes */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[14px] font-bold truncate">{ev.title}</span>
                              {(ev.tags && ev.tags.length > 0 ? ev.tags : ev.tag ? [ev.tag] : []).map(
                                (tg) => (
                                  <TagPill key={tg} tag={tg} />
                                ),
                              )}
                              {!ev.isAllDay && (
                                <span className="text-[10.5px] font-mono-num px-1.5 py-[1px] rounded-[4px] bg-black/6 dark:bg-white/10 opacity-80">
                                  {formatDuration(dur)}
                                </span>
                              )}
                            </div>
                            {ev.notes && (
                              <p className="mt-1 text-[11.5px] opacity-75 whitespace-pre-line line-clamp-2 leading-snug">
                                {ev.notes.trim()}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right Bind Status / CTA */}
                        <div className="shrink-0">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[var(--accent)] text-white text-[11.5px] font-semibold">
                              <Check className="w-3 h-3 stroke-[2.8]" />
                              已绑定
                            </span>
                          ) : boundOther ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-[var(--bg-surface)]/85 text-[var(--text-muted)] text-[11px] font-medium">
                              已绑其他 · 点击改绑
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[var(--bg-surface)]/90 text-[var(--accent)] text-[11.5px] font-semibold border border-[var(--accent-border)]/45 group-hover:bg-[var(--accent)] group-hover:text-white transition-colors">
                              <Link2 className="w-3 h-3" />
                              选择绑定
                            </span>
                          )}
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
        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <Button
            variant="soft"
            size="sm"
            icon={<CalendarPlus className="w-3.5 h-3.5" />}
            onClick={() => {
              onCreateAndBind()
              onClose()
            }}
          >
            直接新建日程并绑定
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
        </div>
      </div>
    </Modal>
  )
}
