import React, { useEffect, useState } from 'react'
import { CalendarDays, Clock, FileText, Tag } from 'lucide-react'
import { EventTone } from '../types'
import { Button, Modal } from './ui'
import { TagMultiPicker } from './TagMultiPicker'
import { formatEventDuration } from './EventCardMeta'
import { formatMonthDay, getWeekdayName, minutesToTime } from '../utils/dateUtils'

export interface PendingDragCreateSlot {
  date: string
  startMinutes: number
  endMinutes: number
}

interface CreateEventConfirmModalProps {
  slot: PendingDragCreateSlot | null
  startHour: number
  endHour: number
  onClose: () => void
  onConfirm: (payload: {
    title: string
    date: string
    startMinutes: number
    endMinutes: number
    tags: string[]
    tone: EventTone
    reminder: string
    notes: string
  }) => void
}

const ALL_TONES: EventTone[] = [
  'indigo',
  'violet',
  'emerald',
  'amber',
  'rose',
  'teal',
  'sand',
  'slate',
]

export const CreateEventConfirmModal: React.FC<CreateEventConfirmModalProps> = ({
  slot,
  startHour,
  endHour,
  onClose,
  onConfirm,
}) => {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [startMinutes, setStartMinutes] = useState(9 * 60)
  const [endMinutes, setEndMinutes] = useState(10 * 60)
  const [tags, setTags] = useState<string[]>([])
  const [tone, setTone] = useState<EventTone>('indigo')
  const [reminder, setReminder] = useState('提前15分钟')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!slot) return
    setTitle('')
    setDate(slot.date)
    setStartMinutes(slot.startMinutes)
    setEndMinutes(Math.max(slot.startMinutes + 15, slot.endMinutes))
    setTags([])
    setTone('indigo')
    setReminder('提前15分钟')
    setNotes('')
  }, [slot])

  const parseTime = (val: string, fallback: number): number => {
    const parts = val.split(':').map(Number)
    if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return fallback
    return Math.max(startHour * 60, Math.min(endHour * 60, parts[0] * 60 + parts[1]))
  }

  const duration = Math.max(15, endMinutes - startMinutes)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTitle = title.trim() || '新建日程'
    onConfirm({
      title: cleanTitle,
      date,
      startMinutes,
      endMinutes: Math.max(startMinutes + 15, endMinutes),
      tags,
      tone,
      reminder,
      notes,
    })
  }

  return (
    <Modal
      open={Boolean(slot)}
      onClose={onClose}
      title="确认创建日程"
      subtitle={
        date
          ? `${formatMonthDay(date)} ${getWeekdayName(date)} · ${minutesToTime(startMinutes)} - ${minutesToTime(endMinutes)}`
          : '确认拖动时段并补充日程信息'
      }
      widthClass="max-w-[460px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div>
          <input
            autoFocus
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入日程标题（回车快速确认）..."
            className="w-full h-10 px-3.5 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-strong)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 text-[14px] font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
          />
        </div>

        {/* Date & Time Range Card */}
        <div className="p-3 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5 text-[12.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] font-medium">
              <CalendarDays className="w-3.5 h-3.5 text-[var(--accent)]" />
              日期
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] font-medium">
              <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
              时间段
            </span>
            <div className="flex items-center gap-1.5 font-mono-num">
              <input
                type="time"
                value={minutesToTime(startMinutes)}
                onChange={(e) => {
                  const ns = parseTime(e.target.value, startMinutes)
                  setStartMinutes(ns)
                  if (endMinutes <= ns) setEndMinutes(Math.min(endHour * 60, ns + 30))
                }}
                className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <span className="text-[var(--text-muted)]">-</span>
              <input
                type="time"
                value={minutesToTime(endMinutes)}
                onChange={(e) => {
                  const ne = parseTime(e.target.value, endMinutes)
                  setEndMinutes(Math.max(startMinutes + 15, ne))
                }}
                className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <span className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                {formatEventDuration(duration)}
              </span>
            </div>
          </div>
        </div>

        {/* Color Tone Swatches */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium text-[var(--text-secondary)]">卡片颜色</span>
          <div className="flex items-center gap-1.5">
            {ALL_TONES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                style={{
                  backgroundColor: `var(--tone-${t}-bg)`,
                  borderColor: `var(--tone-${t}-border)`,
                }}
                className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                  tone === t ? 'scale-115 ring-2 ring-[var(--accent)]/40' : 'opacity-75 hover:opacity-100'
                }`}
                title={t}
              />
            ))}
          </div>
        </div>

        {/* Multi-Tag Picker (default empty!) */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <Tag className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>标签（可选，支持多选）</span>
          </div>
          <TagMultiPicker compact selected={tags} onChange={setTags} />
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>备注（可选，支持换行）</span>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="写下要点、地点或准备工作..."
            className="w-full rounded-[9px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none leading-relaxed"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" variant="primary" size="sm">
            确认创建
          </Button>
        </div>
      </form>
    </Modal>
  )
}
