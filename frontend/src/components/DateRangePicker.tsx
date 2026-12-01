import React, { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import {
  addDays,
  formatMonthDay,
  formatShortSlash,
  getMonthGridDates,
  getTodayStr,
  parseDate,
} from '../utils/dateUtils'

export interface DateRangeValue {
  start: string | null // YYYY-MM-DD
  end: string | null // YYYY-MM-DD (same as start for single day)
}

interface DateRangePickerProps {
  value: DateRangeValue
  onChange: (next: DateRangeValue) => void
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({ value, onChange }) => {
  const TODAY_STR = getTodayStr()
  const nowDate = new Date()
  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(() => nowDate.getFullYear())
  const [viewMonth0, setViewMonth0] = useState(() => nowDate.getMonth())
  const [pickingEnd, setPickingEnd] = useState(false)
  const [hoverDate, setHoverDate] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setPickingEnd(false)
      }
    }
    window.addEventListener('mousedown', onDocClick)
    return () => window.removeEventListener('mousedown', onDocClick)
  }, [open])

  const monthDates = useMemo(
    () => getMonthGridDates(viewYear, viewMonth0),
    [viewYear, viewMonth0],
  )

  const stepMonth = (dir: -1 | 1) => {
    const next = new Date(viewYear, viewMonth0 + dir, 1)
    setViewYear(next.getFullYear())
    setViewMonth0(next.getMonth())
  }

  const handleDayClick = (dateStr: string) => {
    if (!pickingEnd || !value.start) {
      onChange({ start: dateStr, end: dateStr })
      setPickingEnd(true)
    } else {
      if (dateStr < value.start) {
        onChange({ start: dateStr, end: value.start })
      } else {
        onChange({ start: value.start, end: dateStr })
      }
      setPickingEnd(false)
    }
  }

  const presets: { label: string; range: DateRangeValue }[] = [
    { label: '不限日期', range: { start: null, end: null } },
    { label: '今天', range: { start: TODAY_STR, end: TODAY_STR } },
    { label: '明天', range: { start: addDays(TODAY_STR, 1), end: addDays(TODAY_STR, 1) } },
    { label: '昨日', range: { start: addDays(TODAY_STR, -1), end: addDays(TODAY_STR, -1) } },
    { label: '最近 7 天', range: { start: TODAY_STR, end: addDays(TODAY_STR, 6) } },
    { label: '2026年 12月', range: { start: '2026-12-01', end: '2026-12-31' } },
  ]

  const hasFilter = Boolean(value.start)
  const buttonLabel = useMemo(() => {
    if (!value.start) return '日期筛选'
    if (!value.end || value.start === value.end) return formatMonthDay(value.start)
    return `${formatShortSlash(value.start)} - ${formatShortSlash(value.end)}`
  }, [value])

  const effectiveEnd = pickingEnd && hoverDate ? hoverDate : value.end
  const rangeMin =
    value.start && effectiveEnd
      ? value.start <= effectiveEnd
        ? value.start
        : effectiveEnd
      : value.start
  const rangeMax =
    value.start && effectiveEnd
      ? value.start <= effectiveEnd
        ? effectiveEnd
        : value.start
      : value.start

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] text-[12.5px] font-medium border transition-all cursor-pointer ${
          hasFilter
            ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
        }`}
      >
        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono-num">{buttonLabel}</span>
        {hasFilter && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onChange({ start: null, end: null })
              setPickingEnd(false)
            }}
            className="ml-0.5 w-4 h-4 rounded-full hover:bg-[var(--accent)]/20 flex items-center justify-center"
            title="清除日期筛选"
          >
            <X className="w-2.5 h-2.5" />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 z-50 w-[392px] rounded-[13px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] overflow-hidden animate-scale-in flex">
          {/* Left Quick Presets */}
          <div className="w-[116px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2 flex flex-col gap-0.5">
            <div className="px-2 py-1 text-[10.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              快捷筛选
            </div>
            {presets.map((p) => {
              const isMatch =
                p.range.start === value.start && p.range.end === value.end
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    onChange(p.range)
                    setPickingEnd(false)
                    setOpen(false)
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                    isMatch
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>

          {/* Right Mini Month Calendar */}
          <div className="flex-1 p-3 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)] font-mono-num">
                {viewYear}年 {viewMonth0 + 1}月
              </span>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
              {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
                <span key={w} className="py-1">
                  {w}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-0.5 text-center">
              {monthDates.map((d) => {
                const dObj = parseDate(d)
                const inMonth = dObj.getMonth() === viewMonth0
                const isToday = d === TODAY_STR
                const isStart = rangeMin === d
                const isEnd = rangeMax === d
                const inRange = Boolean(rangeMin && rangeMax && d > rangeMin && d < rangeMax)

                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDayClick(d)}
                    onMouseEnter={() => setHoverDate(d)}
                    onMouseLeave={() => setHoverDate(null)}
                    className={`h-7 text-[11.5px] font-mono-num transition-colors cursor-pointer relative ${
                      isStart || isEnd
                        ? 'bg-[var(--accent)] text-white font-semibold rounded-[6px] z-10'
                        : inRange
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                          : isToday
                            ? 'text-[var(--accent)] font-bold bg-[var(--accent-soft)]/50 rounded-[6px]'
                            : inMonth
                              ? 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-[6px]'
                              : 'text-[var(--text-muted)]/45 hover:bg-[var(--bg-subtle)]/50 rounded-[6px]'
                    }`}
                  >
                    {dObj.getDate()}
                  </button>
                )
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>
                {pickingEnd
                  ? '再点一天选区间，或直接确定'
                  : hasFilter
                    ? `已选：${buttonLabel}`
                    : '单击选某天，连点选区间'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPickingEnd(false)
                  setOpen(false)
                }}
                className="px-2.5 py-1 rounded-[6px] bg-[var(--accent)] text-white font-medium cursor-pointer hover:bg-[var(--accent-hover)]"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
