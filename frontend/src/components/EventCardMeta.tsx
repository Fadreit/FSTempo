import React from 'react'
import { Bell, Clock, Link2, Repeat, Timer } from 'lucide-react'
import { minutesToTime } from '../utils/dateUtils'

export function formatEventDuration(mins: number): string {
  const safe = Math.max(15, mins)
  const h = Math.floor(safe / 60)
  const m = safe % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

/**
 * Cohesive fused time + duration pill chip for Calendar & Today event cards.
 */
export const EventTimeChip: React.FC<{
  startMinutes: number
  endMinutes: number
  isAllDay?: boolean
  showDuration?: boolean
  compact?: boolean
}> = ({ startMinutes, endMinutes, isAllDay = false, showDuration = true, compact = false }) => {
  const dur = Math.max(15, endMinutes - startMinutes)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[6px] bg-white/62 dark:bg-black/26 border border-current/12 font-mono-num leading-none shrink-0 ${
        compact ? 'px-1.5 py-[2.5px] text-[10px]' : 'px-2 py-[3px] text-[10.5px]'
      }`}
    >
      <Clock className="w-2.5 h-2.5 opacity-70 shrink-0" />
      <span className="font-semibold">
        {isAllDay ? '全天' : `${minutesToTime(startMinutes)}-${minutesToTime(endMinutes)}`}
      </span>
      {!isAllDay && showDuration && (
        <span className="opacity-65 pl-0.5 border-l border-current/18">
          {formatEventDuration(dur)}
        </span>
      )}
    </span>
  )
}

/**
 * Cohesive fused tag badges for Calendar & Today event cards.
 */
export const EventTagChips: React.FC<{
  tags: string[]
  max?: number
  compact?: boolean
}> = ({ tags, max = 3, compact = false }) => {
  if (!tags || tags.length === 0) return null
  const shown = tags.slice(0, max)
  const extra = tags.length - shown.length
  return (
    <>
      {shown.map((t) => (
        <span
          key={t}
          className={`inline-flex items-center gap-0.5 rounded-[5.5px] bg-white/52 dark:bg-white/10 border border-current/10 font-medium leading-none shrink-0 ${
            compact ? 'px-1.5 py-[2.5px] text-[10px]' : 'px-1.5 py-[3px] text-[10.5px]'
          }`}
        >
          <span className="opacity-55">#</span>
          <span>{t}</span>
        </span>
      ))}
      {extra > 0 && (
        <span
          className={`inline-flex items-center rounded-[5.5px] bg-black/6 dark:bg-white/10 font-mono-num leading-none shrink-0 ${
            compact ? 'px-1 py-[2.5px] text-[9.5px]' : 'px-1.5 py-[3px] text-[10px]'
          }`}
        >
          +{extra}
        </span>
      )}
    </>
  )
}

/**
 * Cohesive fused status badges (linked task, focus minutes, reminder, repeat).
 */
export const EventStatusChips: React.FC<{
  linkedTaskId?: string
  sharedFocusMins?: number
  reminder?: string
  importantReminder?: boolean
  repeatRule?: string
  compact?: boolean
}> = ({
  linkedTaskId,
  sharedFocusMins = 0,
  reminder,
  importantReminder,
  repeatRule,
  compact = false,
}) => {
  const pillCls = compact
    ? 'inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-[5px] bg-white/48 dark:bg-black/22 border border-current/10 text-[9.5px] leading-none shrink-0'
    : 'inline-flex items-center gap-1 px-1.5 py-[2.5px] rounded-[5.5px] bg-white/48 dark:bg-black/22 border border-current/10 text-[10px] leading-none shrink-0'

  return (
    <>
      {linkedTaskId && (
        <span title="已与待办双向关联" className={`${pillCls} font-medium`}>
          <Link2 className="w-2.5 h-2.5 shrink-0" />
          <span>已绑待办</span>
        </span>
      )}
      {sharedFocusMins > 0 && (
        <span title="累计专注时长" className={`${pillCls} font-mono-num font-semibold`}>
          <Timer className="w-2.5 h-2.5 shrink-0" />
          <span>{sharedFocusMins}m</span>
        </span>
      )}
      {reminder && (
        <span className={`${pillCls} opacity-85`}>
          <Bell
            className={`w-2.5 h-2.5 shrink-0 ${
              importantReminder ? 'text-[#C84B47] dark:text-[#F07A76]' : ''
            }`}
          />
          <span className="truncate max-w-[96px]">{reminder}</span>
        </span>
      )}
      {repeatRule && repeatRule !== '不重复' && (
        <span className={`${pillCls} opacity-85`}>
          <Repeat className="w-2.5 h-2.5 shrink-0" />
          <span>{repeatRule}</span>
        </span>
      )}
    </>
  )
}

/**
 * Preserves authentic user line breaks in notes (never joins with `·`).
 */
export const EventNotePreview: React.FC<{
  notes?: string
  clampClass?: string
  className?: string
}> = ({ notes, clampClass = 'line-clamp-2', className = '' }) => {
  const trimmed = (notes ?? '').trim()
  if (!trimmed) return null
  return (
    <p className={`whitespace-pre-line break-words leading-snug opacity-80 ${clampClass} ${className}`}>
      {trimmed}
    </p>
  )
}
