import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Plus,
  Volume2,
  Maximize2,
  PictureInPicture2,
  Clock,
  Sparkles,
  PanelRightOpen,
  PanelRightClose,
  GripVertical,
  Lightbulb,
  ArrowUpRight,
  X,
  Link2,
  CalendarDays,
  CheckSquare,
  Coffee,
  Disc3,
  SlidersHorizontal,
  SquareSplitVertical,
  ChevronUp,
  ChevronDown,
  Timer,
} from 'lucide-react'
import { useApp, useFocusTimer, PomodoroPhase } from '../store/AppContext'
import {
  Button,
  Modal,
  SegmentedControl,
  TagPill,
  getTaskCardStyle,
  getToneStyle,
} from '../components/ui'
import { SelectFocusTargetModal } from '../components/SelectFocusTargetModal'
import { FocusMode, FocusRating, SoundPreset } from '../types'
import { addDays, formatMonthDay, minutesToTime } from '../utils/dateUtils'

type DialFace = 'dial' | 'minimal' | 'flip'
type RightTab = 'queue' | 'logs'

const SOUND_LABELS: Record<SoundPreset, string> = {
  crisp: '清脆',
  soft: '柔和',
  wood: '木鱼',
  mute: '静音',
}
const SOUND_CYCLE: SoundPreset[] = ['crisp', 'soft', 'wood', 'mute']
const FOCUS_RIGHT_WIDTH_KEY = 'fstempo_focus_right_width'
const DEFAULT_RIGHT_WIDTH = 368

interface DragFocusPayload {
  title: string
  tag: string
  taskId?: string
  eventId?: string
}

/**
 * Tactile Scroll-Wheel Column for Custom Hours / Minutes / Seconds Picker
 */
const WheelColumn: React.FC<{
  label: string
  value: number
  max: number
  onChange: (next: number) => void
}> = ({ label, value, max, onChange }) => {
  const wrap = (n: number) => ((n % (max + 1)) + (max + 1)) % (max + 1)
  const prevVal = wrap(value - 1)
  const nextVal = wrap(value + 1)

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    if (e.deltaY > 0) onChange(wrap(value + 1))
    else if (e.deltaY < 0) onChange(wrap(value - 1))
  }

  return (
    <div
      onWheel={handleWheel}
      className="flex flex-col items-center select-none w-[74px]"
    >
      <span className="text-[11px] font-semibold text-[var(--text-muted)] mb-1.5">{label}</span>
      <button
        type="button"
        onClick={() => onChange(prevVal)}
        className="w-7 h-5 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>

      <div className="w-full my-1 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1 flex flex-col items-center overflow-hidden">
        <button
          type="button"
          onClick={() => onChange(prevVal)}
          className="w-full py-1 text-center font-mono-num text-[14px] text-[var(--text-muted)]/60 hover:text-[var(--text-secondary)] transition-colors cursor-pointer"
        >
          {String(prevVal).padStart(2, '0')}
        </button>

        <div className="w-[84%] py-1.5 rounded-[7px] bg-[var(--accent-soft)] border border-[var(--accent-border)]/60 text-center font-mono-num text-[22px] font-bold text-[var(--accent)] leading-none shadow-2xs">
          {String(value).padStart(2, '0')}
        </div>

        <button
          type="button"
          onClick={() => onChange(nextVal)}
          className="w-full py-1 text-center font-mono-num text-[14px] text-[var(--text-muted)]/60 hover:text-[var(--text-secondary)] transition-colors cursor-pointer"
        >
          {String(nextVal).padStart(2, '0')}
        </button>
      </div>

      <button
        type="button"
        onClick={() => onChange(nextVal)}
        className="w-7 h-5 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

export const FocusView: React.FC = () => {
  const {
    todayStr,
    currentTimeMinutes,
    preferences,
    lists,
    tags,
    setFocusMode,
    setPomodoroPhase,
    setFocusTargetMinutes,
    setFocusTargetSeconds,
    toggleFocusRunning,
    startFocusForItem,
    selectFocusTarget,
    clearFocusTarget,
    setFocusFreeTag,
    requestEndFocusSession,
    resetFocusTimer,
    setFocusSoundPreset,
    focusSessions,
    addManualFocusSession,
    capturedThoughts,
    addCapturedThought,
    removeCapturedThought,
    convertThoughtToTask,
    getSharedFocusMinutes,
    tasks,
    events,
    setShowFloatingCapsule,
    showFloatingCapsule,
    setZenMode,
    pushToast,
  } = useApp()
  const focus = useFocusTimer()

  const TODAY_STR = todayStr
  const CURRENT_TIME_MINUTES = currentTimeMinutes

  // Theater UI state
  const [dialFace, setDialFace] = useState<DialFace>('dial')
  const [showHours, setShowHours] = useState<boolean>(false)
  const [showRightPane, setShowRightPane] = useState(false)
  const [showTargetModal, setShowTargetModal] = useState(false)
  const [rightTab, setRightTab] = useState<RightTab>('queue')
  const [tagFilter, setTagFilter] = useState<string>('全部标签')
  const [thoughtInput, setThoughtInput] = useState('')
  const [stageDropActive, setStageDropActive] = useState(false)
  const [draggingQueueTitle, setDraggingQueueTitle] = useState<string | null>(null)

  // Custom Time Wheel Popover State (Hours / Minutes / Seconds)
  const [showCustomPicker, setShowCustomPicker] = useState(false)
  const [customH, setCustomH] = useState(0)
  const [customM, setCustomM] = useState(25)
  const [customS, setCustomS] = useState(0)
  const customPickerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!showCustomPicker) return
    const onDocClick = (e: MouseEvent) => {
      if (customPickerRef.current && !customPickerRef.current.contains(e.target as Node)) {
        setShowCustomPicker(false)
      }
    }
    window.addEventListener('mousedown', onDocClick)
    return () => window.removeEventListener('mousedown', onDocClick)
  }, [showCustomPicker])

  const openCustomPicker = () => {
    const base = focus.mode === 'countup' ? 25 * 60 : focus.targetSeconds
    setCustomH(Math.floor(base / 3600))
    setCustomM(Math.floor((base % 3600) / 60))
    setCustomS(base % 60)
    setShowCustomPicker(!showCustomPicker)
  }

  const applyCustomTime = () => {
    const total = customH * 3600 + customM * 60 + customS
    if (total < 5) {
      pushToast('自定义时长至少需要 5 秒')
      return
    }
    setFocusTargetSeconds(total)
    if (customH > 0) setShowHours(true)
    setShowCustomPicker(false)
    const label = [
      customH > 0 ? `${customH}小时` : '',
      customM > 0 ? `${customM}分` : '',
      customS > 0 ? `${customS}秒` : '',
    ]
      .filter(Boolean)
      .join(' ')
    pushToast(`已设定自定义时长：${label}`)
  }

  // Resizable right split pane
  const [rightWidth, setRightWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_RIGHT_WIDTH
    const saved = Number(window.localStorage.getItem(FOCUS_RIGHT_WIDTH_KEY))
    if (!Number.isNaN(saved) && saved >= 300 && saved <= 520) return saved
    return DEFAULT_RIGHT_WIDTH
  })
  const [isResizingSplit, setIsResizingSplit] = useState(false)

  const startSplitResize = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsResizingSplit(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const startX = e.clientX
    const startW = rightWidth
    let latest = startW

    const onMove = (me: PointerEvent) => {
      latest = Math.max(300, Math.min(520, Math.round(startW + (startX - me.clientX))))
      setRightWidth(latest)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizingSplit(false)
      window.localStorage.setItem(FOCUS_RIGHT_WIDTH_KEY, String(latest))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Manual Log Modal
  const [showManualModal, setShowManualModal] = useState(false)
  const [manualTitle, setManualTitle] = useState('')
  const [manualTag, setManualTag] = useState('')
  const [manualStart, setManualStart] = useState('15:00')
  const [manualDuration, setManualDuration] = useState(45)
  const [manualRating, setManualRating] = useState<FocusRating>('flow')
  const [manualNotes, setManualNotes] = useState('')

  // Timer breakdown with optional Hours display (HH:MM:SS vs MM:SS)
  const displaySec = focus.mode === 'countup' ? focus.elapsedSeconds : focus.secondsLeft
  const hoursNum = Math.floor(displaySec / 3600)
  const effectiveShowHours = showHours || hoursNum > 0
  const hh = String(hoursNum).padStart(2, '0')
  const mm = String(
    effectiveShowHours ? Math.floor((displaySec % 3600) / 60) : Math.floor(displaySec / 60),
  ).padStart(2, '0')
  const ss = String(displaySec % 60).padStart(2, '0')
  const formattedClock = effectiveShowHours ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`

  const totalTargetSec = Math.max(1, focus.targetSeconds)
  const progress =
    focus.mode === 'countup'
      ? Math.min(1, (focus.elapsedSeconds % 3600) / 3600)
      : Math.max(0, Math.min(1, 1 - focus.secondsLeft / totalTargetSec))

  const isBreakPhase = focus.mode === 'pomodoro' && focus.pomodoroPhase !== 'focus'
  const accentColor = isBreakPhase ? '#2E9E6F' : 'var(--accent)'
  const etaMinutes = CURRENT_TIME_MINUTES + Math.ceil(focus.secondsLeft / 60)

  const activeSharedFocusMins = getSharedFocusMinutes({
    taskId: focus.linkedTaskId,
    eventId: focus.linkedEventId,
  })

  const isCustomDurationActive =
    ![15 * 60, 25 * 60, 45 * 60, 60 * 60].includes(focus.targetSeconds)

  // Today summary stats
  const todayStats = useMemo(() => {
    const todayLogs = focusSessions.filter((s) => s.date === TODAY_STR)
    const totalMin = todayLogs.reduce((acc, s) => acc + s.durationMinutes, 0)
    const flowMin = todayLogs
      .filter((s) => s.rating === 'flow')
      .reduce((acc, s) => acc + s.durationMinutes, 0)
    const hrs = Math.floor(totalMin / 60)
    const rem = totalMin % 60
    const flowPct = totalMin > 0 ? Math.round((flowMin / totalMin) * 100) : 0
    return {
      totalStr: hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`,
      count: todayLogs.length,
      flowPct,
    }
  }, [focusSessions])

  // Queue items
  const queueEvents = useMemo(
    () =>
      events
        .filter((e) => !e.isAllDay && e.date === TODAY_STR && !e.completed)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [events],
  )
  const queueTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.deleted && !t.completed)
        .sort(
          (a, b) =>
            (a.plannedDate === TODAY_STR ? -1 : 1) - (b.plannedDate === TODAY_STR ? -1 : 1),
        ),
    [tasks],
  )

  // Study logs grouped by date
  const groupedLogs = useMemo(() => {
    const filtered = focusSessions.filter(
      (s) => tagFilter === '全部标签' || s.tag === tagFilter,
    )
    const map = new Map<string, typeof filtered>()
    for (const s of filtered) {
      if (!map.has(s.date)) map.set(s.date, [])
      map.get(s.date)!.push(s)
    }
    const yesterday = addDays(TODAY_STR, -1)
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, items]) => {
        const totalMin = items.reduce((acc, i) => acc + i.durationMinutes, 0)
        const hrs = Math.floor(totalMin / 60)
        const rem = totalMin % 60
        const prefix = date === TODAY_STR ? '今天 · ' : date === yesterday ? '昨天 · ' : ''
        return {
          date,
          label: `${prefix}${formatMonthDay(date)}`,
          totalStr: hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`,
          items: items.sort((a, b) => a.startMinutes - b.startMinutes),
        }
      })
  }, [focusSessions, tagFilter])

  const handleStageDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setStageDropActive(false)
    setDraggingQueueTitle(null)
    const raw = e.dataTransfer.getData('application/fstempo-focus-item')
    if (!raw) return
    try {
      const payload = JSON.parse(raw) as DragFocusPayload
      startFocusForItem({
        title: payload.title,
        tag: payload.tag,
        taskId: payload.taskId,
        eventId: payload.eventId,
      })
    } catch {
      // ignore malformed payload
    }
  }

  const handleThoughtSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!thoughtInput.trim()) return
    addCapturedThought(thoughtInput)
    setThoughtInput('')
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualTitle.trim()) return
    const [hPart, mPart] = manualStart.split(':').map(Number)
    const startMin = (hPart || 15) * 60 + (mPart || 0)
    addManualFocusSession({
      date: TODAY_STR,
      startMinutes: startMin,
      endMinutes: startMin + manualDuration,
      durationMinutes: manualDuration,
      title: manualTitle.trim(),
      tag: manualTag,
      mode: 'countup',
      rating: manualRating,
      notes: manualNotes.trim() || undefined,
      mappedToTimeline: true,
    })
    setManualTitle('')
    setManualNotes('')
    setShowManualModal(false)
  }

  const ratingBadge = (rating: FocusRating) => {
    if (rating === 'flow') {
      return (
        <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-[#2E9E6F]/13 text-[#1E7C55] dark:text-[#6CD6A8] border border-[#2E9E6F]/25">
          心流
        </span>
      )
    }
    if (rating === 'steady') {
      return (
        <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]/45">
          稳定
        </span>
      )
    }
    return (
      <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-[#D68B33]/14 text-[#AD6A19] dark:text-[#EEB56B] border border-[#D68B33]/28">
        分心
      </span>
    )
  }

  // Dial SVG geometry
  const dialR = 118
  const dialC = 2 * Math.PI * dialR
  const tipAngle = (Math.max(0.02, progress) * 360 - 90) * (Math.PI / 180)
  const tipX = 148 + dialR * Math.cos(tipAngle)
  const tipY = 148 + dialR * Math.sin(tipAngle)

  const FlipDigit: React.FC<{ char: string; compact?: boolean }> = ({ char, compact }) => (
    <div
      className={`relative rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_6px_20px_rgba(16,24,40,0.08),inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] flex items-center justify-center overflow-hidden select-none ${
        compact
          ? 'w-[52px] h-[74px] sm:w-[60px] sm:h-[84px]'
          : 'w-[68px] h-[94px] sm:w-[76px] sm:h-[106px]'
      }`}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-black/[0.02] to-black/[0.045] dark:from-white/[0.03] dark:to-transparent pointer-events-none" />
      <span
        className={`font-mono-num font-bold text-[var(--text-primary)] leading-none tracking-tight z-10 ${
          compact ? 'text-[38px] sm:text-[44px]' : 'text-[52px] sm:text-[58px]'
        }`}
      >
        {char}
      </span>
      <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-[var(--bg-canvas)]/90 shadow-[0_1px_0_rgba(255,255,255,0.12)] z-20 pointer-events-none" />
      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[4px] h-3 rounded-r-[2px] bg-[var(--border-strong)] z-20" />
      <span className="absolute right-0 top-1/2 -translate-y-1/2 w-[4px] h-3 rounded-l-[2px] bg-[var(--border-strong)] z-20" />
    </div>
  )

  return (
    <div className="h-full flex bg-[var(--bg-canvas)] overflow-hidden">
      {/* =================================================================== */}
      {/* CENTRAL IMMERSIVE THEATER STAGE                                     */}
      {/* =================================================================== */}
      <section
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/fstempo-focus-item')) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
            setStageDropActive(true)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setStageDropActive(false)
          }
        }}
        onDrop={handleStageDrop}
        className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden"
      >
        {/* Ambient breathing halo */}
        <div
          style={{ backgroundColor: accentColor }}
          className={`pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full blur-[120px] transition-opacity duration-700 ${
            focus.isRunning ? 'opacity-[0.11] animate-zen-breath' : 'opacity-[0.045]'
          }`}
        />

        {/* Drag-to-Focus Drop Halo */}
        {stageDropActive && (
          <div className="pointer-events-none absolute inset-4 z-30 rounded-[20px] border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/45 backdrop-blur-[2px] flex flex-col items-center justify-center animate-scale-in">
            <div className="px-5 py-3 rounded-[13px] bg-[var(--bg-surface)] border border-[var(--accent)] shadow-[var(--shadow-float)] text-center">
              <div className="text-[12px] font-semibold text-[var(--accent)]">
                松开即刻切换专注目标
              </div>
              {draggingQueueTitle && (
                <div className="text-[15px] font-bold text-[var(--text-primary)] mt-1">
                  {draggingQueueTitle}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top Theater Bar */}
        <div className="shrink-0 px-6 py-4 flex flex-wrap items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-2.5 flex-wrap">
            <SegmentedControl<FocusMode>
              value={focus.mode}
              onChange={setFocusMode}
              options={[
                { value: 'pomodoro', label: '番茄钟' },
                { value: 'countup', label: '正计时' },
                { value: 'countdown', label: '倒计时' },
              ]}
            />

            {/* 3 Clock Face Switcher */}
            <div className="inline-flex items-center p-[3px] rounded-[9px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'dial', label: '刻度圆环', Icon: Disc3 },
                  { id: 'minimal', label: '呼吸极简', Icon: SlidersHorizontal },
                  { id: 'flip', label: '机械翻页', Icon: SquareSplitVertical },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = dialFace === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDialFace(id)}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[6.5px] text-[12px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{label}</span>
                  </button>
                )
              })}
            </div>

            {/* Hours Display Toggle Button (HH:MM:SS vs MM:SS) */}
            <button
              type="button"
              onClick={() => setShowHours(!showHours)}
              title="切换是否显示小时位 (时:分:秒)"
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] text-[12px] font-medium border transition-all cursor-pointer ${
                effectiveShowHours
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="font-mono-num">{effectiveShowHours ? '时:分:秒' : '显示小时'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const idx = SOUND_CYCLE.indexOf(focus.soundPreset)
                setFocusSoundPreset(SOUND_CYCLE[(idx + 1) % SOUND_CYCLE.length])
              }}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[12px] font-medium text-[var(--text-secondary)] cursor-pointer transition-colors"
              title="点击切换并试听提示音"
            >
              <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{SOUND_LABELS[focus.soundPreset]}</span>
            </button>

            <Button
              size="sm"
              variant={showFloatingCapsule ? 'soft' : 'secondary'}
              icon={<PictureInPicture2 className="w-3.5 h-3.5" />}
              onClick={() => setShowFloatingCapsule(!showFloatingCapsule)}
              title="专注悬浮窗"
            >
              悬浮
            </Button>

            <Button
              size="sm"
              variant="secondary"
              icon={<Maximize2 className="w-3.5 h-3.5" />}
              onClick={() => setZenMode(true)}
              title="全屏沉浸模式"
            >
              沉浸
            </Button>

            <Button
              size="sm"
              variant={showRightPane ? 'soft' : 'secondary'}
              icon={
                showRightPane ? (
                  <PanelRightClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelRightOpen className="w-3.5 h-3.5" />
                )
              }
              onClick={() => setShowRightPane(!showRightPane)}
            >
              任务与记录
            </Button>
          </div>
        </div>

        {/* Center Theater Stage Body */}
        <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-6 pb-6 z-10">
          {/* Pomodoro Phase Strip */}
          {focus.mode === 'pomodoro' && (
            <div className="mb-5 flex items-center gap-1.5 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
              {(
                [
                  { id: 'focus', label: `专注 · ${preferences.pomodoroFocusMins}m` },
                  { id: 'shortBreak', label: `短休 · ${preferences.pomodoroShortBreakMins}m` },
                  { id: 'longBreak', label: `长休 · ${preferences.pomodoroLongBreakMins}m` },
                ] as { id: PomodoroPhase; label: string }[]
              ).map((ph) => {
                const active = focus.pomodoroPhase === ph.id
                return (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => setPomodoroPhase(ph.id)}
                    className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                      active
                        ? ph.id === 'focus'
                          ? 'bg-[var(--accent)] text-white shadow-xs'
                          : 'bg-[#2E9E6F] text-white shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {ph.id !== 'focus' && <Coffee className="w-3 h-3" />}
                    {ph.label}
                  </button>
                )
              })}
            </div>
          )}

          {/* ==================== 3 HANDCRAFTED CLOCK FACES ==================== */}
          {dialFace === 'dial' && (
            <div className="relative w-[296px] h-[296px] flex items-center justify-center select-none">
              <svg className="w-full h-full" viewBox="0 0 296 296">
                {Array.from({ length: 60 }, (_, i) => {
                  const angle = (i * 6 - 90) * (Math.PI / 180)
                  const isMajor = i % 5 === 0
                  const rOuter = 136
                  const rInner = isMajor ? 127 : 131
                  return (
                    <line
                      key={i}
                      x1={148 + rOuter * Math.cos(angle)}
                      y1={148 + rOuter * Math.sin(angle)}
                      x2={148 + rInner * Math.cos(angle)}
                      y2={148 + rInner * Math.sin(angle)}
                      stroke="var(--text-muted)"
                      strokeWidth={isMajor ? '1.6' : '1'}
                      opacity={isMajor ? 0.45 : 0.22}
                      strokeLinecap="round"
                    />
                  )
                })}

                <circle
                  cx="148"
                  cy="148"
                  r={dialR}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="8"
                />
                <circle
                  cx="148"
                  cy="148"
                  r={dialR}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={dialC}
                  strokeDashoffset={dialC * (1 - Math.max(0.02, progress))}
                  transform="rotate(-90 148 148)"
                  className="transition-all duration-700 ease-out"
                />
                <circle
                  cx={tipX}
                  cy={tipY}
                  r="5.5"
                  fill="var(--bg-surface)"
                  stroke={accentColor}
                  strokeWidth="3"
                  className="transition-all duration-700 ease-out"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11.5px] font-medium text-[var(--text-muted)] tracking-wider uppercase mb-1.5">
                  {isBreakPhase
                    ? '舒缓休息中'
                    : focus.mode === 'pomodoro'
                      ? '番茄专注'
                      : focus.mode === 'countup'
                        ? '心流正计时'
                        : '单次倒计时'}
                </span>
                <div
                  className={`font-mono-num font-semibold tracking-tight text-[var(--text-primary)] leading-none ${
                    effectiveShowHours ? 'text-[42px]' : 'text-[58px]'
                  }`}
                >
                  {formattedClock}
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                  <span
                    style={{ backgroundColor: focus.isRunning ? accentColor : undefined }}
                    className={`w-1.5 h-1.5 rounded-full ${
                      focus.isRunning ? 'animate-pulse' : 'bg-[var(--text-muted)]/50'
                    }`}
                  />
                  <span>
                    {focus.isRunning
                      ? focus.mode === 'countup'
                        ? '沉浸记录中'
                        : `预计 ${minutesToTime(etaMinutes)} 结束`
                      : '已就绪 · 点击开始'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {dialFace === 'minimal' && (
            <div className="w-full max-w-[460px] py-8 flex flex-col items-center select-none">
              <span className="text-[12px] font-medium text-[var(--text-muted)] tracking-widest uppercase mb-3">
                {isBreakPhase
                  ? '舒缓休息'
                  : focus.mode === 'pomodoro'
                    ? '番茄专注'
                    : focus.mode === 'countup'
                      ? '心流正计时'
                      : '单次倒计时'}
              </span>
              <div
                className={`font-mono-num font-semibold tracking-tight text-[var(--text-primary)] leading-none ${
                  effectiveShowHours ? 'text-[66px] sm:text-[74px]' : 'text-[84px] sm:text-[92px]'
                }`}
              >
                {formattedClock}
              </div>
              <div className="w-full mt-7 space-y-2">
                <div className="h-[6px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    style={{
                      width: `${Math.max(3, Math.round(progress * 100))}%`,
                      backgroundColor: accentColor,
                    }}
                    className="h-full rounded-full transition-all duration-700 ease-out"
                  />
                </div>
                <div className="flex items-center justify-between text-[11.5px] font-mono-num text-[var(--text-muted)]">
                  <span>进度 {Math.round(progress * 100)}%</span>
                  <span>
                    {focus.mode === 'countup'
                      ? `已专注 ${Math.floor(focus.elapsedSeconds / 60)}m`
                      : `预计 ${minutesToTime(etaMinutes)} 结束`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {dialFace === 'flip' && (
            <div className="py-6 flex flex-col items-center select-none">
              <div className="flex items-center gap-2 sm:gap-2.5">
                {effectiveShowHours && (
                  <>
                    <FlipDigit char={hh[0]} compact />
                    <FlipDigit char={hh[1]} compact />
                    <div className="flex flex-col gap-2.5 px-0.5">
                      <span
                        style={{ backgroundColor: accentColor }}
                        className={`w-1.5 h-1.5 rounded-full ${focus.isRunning ? 'animate-pulse' : 'opacity-45'}`}
                      />
                      <span
                        style={{ backgroundColor: accentColor }}
                        className={`w-1.5 h-1.5 rounded-full ${focus.isRunning ? 'animate-pulse' : 'opacity-45'}`}
                      />
                    </div>
                  </>
                )}
                <FlipDigit char={mm[0]} compact={effectiveShowHours} />
                <FlipDigit char={mm[1]} compact={effectiveShowHours} />
                <div className="flex flex-col gap-2.5 px-0.5">
                  <span
                    style={{ backgroundColor: accentColor }}
                    className={`w-1.5 h-1.5 rounded-full ${focus.isRunning ? 'animate-pulse' : 'opacity-45'}`}
                  />
                  <span
                    style={{ backgroundColor: accentColor }}
                    className={`w-1.5 h-1.5 rounded-full ${focus.isRunning ? 'animate-pulse' : 'opacity-45'}`}
                  />
                </div>
                <FlipDigit char={ss[0]} compact={effectiveShowHours} />
                <FlipDigit char={ss[1]} compact={effectiveShowHours} />
              </div>
              <div className="mt-4 flex items-center gap-2 text-[12px] font-mono-num text-[var(--text-muted)]">
                <span>
                  {isBreakPhase
                    ? '休息阶段'
                    : focus.mode === 'pomodoro'
                      ? '番茄专注'
                      : focus.mode === 'countup'
                        ? '正计时'
                        : '倒计时'}
                </span>
                <span>·</span>
                <span>已完成 {Math.round(progress * 100)}%</span>
              </div>
            </div>
          )}

          {/* Duration Presets + Custom Scroll-Wheel Picker (时 / 分 / 秒) */}
          {focus.mode !== 'countup' && !isBreakPhase && (
            <div ref={customPickerRef} className="relative mt-2 flex items-center gap-1.5">
              {[15, 25, 45, 60].map((m) => {
                const active = focus.targetSeconds === m * 60
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setFocusTargetMinutes(m)
                      setShowCustomPicker(false)
                    }}
                    className={`px-2.5 py-1 rounded-[7px] text-[12px] font-mono-num font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]/50'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m}m
                  </button>
                )
              })}

              <button
                type="button"
                onClick={openCustomPicker}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                  showCustomPicker || isCustomDurationActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]/60'
                    : 'text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                自定义
              </button>

              {/* Sculpted 3-Column Scroll-Wheel Custom Time Popover */}
              {showCustomPicker && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2.5 z-40 w-[290px] p-4 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] animate-scale-in">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      自定义专注时长
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">滚轮滑动调节</span>
                  </div>

                  <div className="flex items-center justify-center gap-1.5">
                    <WheelColumn label="小时" value={customH} max={23} onChange={setCustomH} />
                    <span className="font-mono-num text-[20px] font-bold text-[var(--text-muted)] mt-4">
                      :
                    </span>
                    <WheelColumn label="分钟" value={customM} max={59} onChange={setCustomM} />
                    <span className="font-mono-num text-[20px] font-bold text-[var(--text-muted)] mt-4">
                      :
                    </span>
                    <WheelColumn label="秒" value={customS} max={59} onChange={setCustomS} />
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomH(0)
                        setCustomM(25)
                        setCustomS(0)
                      }}
                      className="text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      重置 25m
                    </button>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => setShowCustomPicker(false)}
                      >
                        取消
                      </Button>
                      <Button size="xs" variant="primary" onClick={applyCustomTime}>
                        应用时长
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Focus Target Card (Unbound by default — opens comprehensive Task + Event picker!) */}
          {(() => {
            const isBound = Boolean(focus.linkedTaskId || focus.linkedEventId || focus.linkedTitle)
            const targetKindLabel = focus.linkedEventId && !focus.linkedTaskId ? '日程' : '待办'
            return (
              <div
                onClick={() => setShowTargetModal(true)}
                className="mt-5 w-full max-w-[456px] px-4 py-3 rounded-[13px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    style={{ backgroundColor: isBound ? accentColor : 'var(--text-muted)' }}
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${isBound ? '' : 'opacity-45'}`}
                  />
                  <div className="min-w-0">
                    {isBound ? (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-[1px] rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-semibold shrink-0">
                            {targetKindLabel}
                          </span>
                          <span className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                            {focus.linkedTitle}
                          </span>
                          <TagPill tag={focus.linkedTag} />
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11.5px] text-[var(--text-muted)] font-mono-num">
                          <span>已专注 {activeSharedFocusMins} 分钟</span>
                          {focus.linkedTaskId && focus.linkedEventId && (
                            <span className="inline-flex items-center gap-0.5 text-[var(--accent)]">
                              <Link2 className="w-3 h-3" />
                              待办与日程同步累计
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                            自由专注
                          </span>
                          {focus.linkedTag && focus.linkedTag !== '自由专注' && (
                            <TagPill tag={focus.linkedTag} />
                          )}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                          未绑定目标 · 点击挑选待办或日程
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-[7px] bg-[var(--bg-subtle)] group-hover:bg-[var(--accent-soft)] text-[11.5px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent)] transition-colors">
                    {isBound ? '更换目标' : '选择目标'}
                  </span>
                  {isBound && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        clearFocusTarget()
                      }}
                      title="取消绑定（切回自由专注）"
                      className="w-7 h-7 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          })()}

          {/* Primary Play/Pause + End + Reset Action Row (Focus mapping always ON, no switch!) */}
          <div className="mt-5 flex items-center gap-3">
            <Button
              variant="primary"
              size="lg"
              onClick={toggleFocusRunning}
              icon={
                focus.isRunning ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )
              }
              className="min-w-[144px] h-11 text-[14px] rounded-[11px]"
            >
              {focus.isRunning ? '暂停专注' : isBreakPhase ? '开始休息' : '开始专注'}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={requestEndFocusSession}
              icon={<Square className="w-3.5 h-3.5" />}
              className="h-11 rounded-[11px]"
            >
              结束结算
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={resetFocusTimer}
              icon={<RotateCcw className="w-4 h-4" />}
              title="重置本轮计时"
              className="h-11 w-11 px-0 rounded-[11px]"
            />
          </div>

          {/* Quick Thought / Distraction Capture Bar */}
          <div className="mt-6 w-full max-w-[460px]">
            <form onSubmit={handleThoughtSubmit}>
              <div className="flex items-center gap-2 px-3.5 h-10 rounded-[11px] bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] focus-within:border-[var(--accent)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all">
                <Lightbulb className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  value={thoughtInput}
                  onChange={(e) => setThoughtInput(e.target.value)}
                  placeholder="专注闪念暂存：记下灵感或杂念，回车收好不打断心流..."
                  className="w-full bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                {thoughtInput.trim() && (
                  <Button type="submit" size="xs" variant="soft">
                    暂存
                  </Button>
                )}
              </div>
            </form>

            {capturedThoughts.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {capturedThoughts.map((th) => (
                  <div
                    key={th.id}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] shadow-2xs animate-scale-in"
                  >
                    <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
                      {th.createdAt}
                    </span>
                    <span className="text-[var(--text-primary)] max-w-[200px] truncate">
                      {th.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => convertThoughtToTask(th.id)}
                      title="一键转为收集箱待办"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-semibold hover:brightness-95 cursor-pointer"
                    >
                      转待办
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCapturedThought(th.id)}
                      className="text-[var(--text-muted)] hover:text-[#C84B47] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* RIGHT RESIZABLE SPLIT PANE: 「待专注队列」 & 「学习记录流」           */}
      {/* =================================================================== */}
      {showRightPane && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            onPointerDown={startSplitResize}
            onDoubleClick={() => {
              setRightWidth(DEFAULT_RIGHT_WIDTH)
              window.localStorage.setItem(FOCUS_RIGHT_WIDTH_KEY, String(DEFAULT_RIGHT_WIDTH))
            }}
            title="左右拖动调整分栏宽度，双击恢复默认"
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
            style={{ width: rightWidth }}
            className="shrink-0 bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] flex flex-col min-h-0 animate-fade-slide"
          >
            <div className="shrink-0 px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <SegmentedControl<RightTab>
                size="sm"
                value={rightTab}
                onChange={setRightTab}
                options={[
                  { value: 'queue', label: '待专注队列' },
                  { value: 'logs', label: '学习记录流' },
                ]}
              />
              <button
                type="button"
                onClick={() => setShowRightPane(false)}
                className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                title="收起分栏"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rightTab === 'queue' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                <div className="px-2.5 py-2 rounded-[9px] bg-[var(--accent-soft)]/60 text-[11.5px] text-[var(--accent)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>直接拖到左侧专注舞台，或单击卡片即可切换目标</span>
                </div>

                {queueEvents.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider px-0.5">
                      <CalendarDays className="w-3.5 h-3.5" />
                      今日日程 ({queueEvents.length})
                    </div>
                    {queueEvents.map((ev) => {
                      const sharedMins = getSharedFocusMinutes({ eventId: ev.id })
                      const isCurrent = focus.linkedEventId === ev.id
                      return (
                        <div
                          key={ev.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingQueueTitle(ev.title)
                            e.dataTransfer.setData(
                              'application/fstempo-focus-item',
                              JSON.stringify({
                                title: ev.title,
                                tag: ev.tag,
                                eventId: ev.id,
                                taskId: ev.linkedTaskId,
                              } satisfies DragFocusPayload),
                            )
                          }}
                          onDragEnd={() => {
                            setDraggingQueueTitle(null)
                            setStageDropActive(false)
                          }}
                          onClick={() =>
                            startFocusForItem({
                              title: ev.title,
                              tag: ev.tag,
                              eventId: ev.id,
                            })
                          }
                          style={getToneStyle(ev.tone)}
                          className={`group p-2.5 rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] cursor-pointer drag-grab transition-all hover:shadow-xs ${
                            isCurrent ? 'ring-[1.5px] ring-[var(--accent)]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 opacity-45 shrink-0 -ml-1" />
                              <span className="text-[13px] font-semibold truncate">{ev.title}</span>
                            </div>
                            <span className="text-[10.5px] font-mono-num opacity-80 shrink-0">
                              {minutesToTime(ev.startMinutes)}-{minutesToTime(ev.endMinutes)}
                            </span>
                          </div>
                          <div className="mt-1 pl-4 flex items-center gap-2 text-[10.5px] opacity-80 font-mono-num">
                            <span>#{ev.tag}</span>
                            {sharedMins > 0 && <span>已专注 {sharedMins}m</span>}
                            {ev.linkedTaskId && (
                              <span className="inline-flex items-center gap-0.5">
                                <Link2 className="w-2.5 h-2.5" />
                                已绑待办
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider px-0.5">
                    <CheckSquare className="w-3.5 h-3.5" />
                    待办任务 ({queueTasks.length})
                  </div>
                  {queueTasks.map((task) => {
                    const isCurrent = focus.linkedTaskId === task.id
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingQueueTitle(task.title)
                          e.dataTransfer.setData(
                            'application/fstempo-focus-item',
                            JSON.stringify({
                              title: task.title,
                              tag: task.tags[0] || '专业课',
                              taskId: task.id,
                            } satisfies DragFocusPayload),
                          )
                        }}
                        onDragEnd={() => {
                          setDraggingQueueTitle(null)
                          setStageDropActive(false)
                        }}
                        onClick={() =>
                          startFocusForItem({
                            title: task.title,
                            tag: task.tags[0] || '专业课',
                            taskId: task.id,
                          })
                        }
                        style={getTaskCardStyle(task.priority, false)}
                        className={`group p-2.5 rounded-[10px] border border-[var(--border-subtle)] border-l-[3.5px] cursor-pointer drag-grab transition-all hover:shadow-xs ${
                          isCurrent ? 'ring-[1.5px] ring-[var(--accent)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)]/60 shrink-0 -ml-1" />
                            <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                              {task.title}
                            </span>
                          </div>
                          {task.focusMinutes > 0 && (
                            <span className="text-[10.5px] font-mono-num text-[var(--text-secondary)] shrink-0">
                              {task.focusMinutes}m
                            </span>
                          )}
                        </div>
                        <div className="mt-1 pl-4 flex items-center gap-1.5">
                          {task.tags.slice(0, 2).map((tag) => (
                            <TagPill key={tag} tag={tag} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="shrink-0 p-4 border-b border-[var(--border-subtle)] grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 text-center">
                    <div className="font-mono-num text-[15px] font-bold text-[var(--text-primary)]">
                      {todayStats.totalStr}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">今日累计</div>
                  </div>
                  <div className="p-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 text-center">
                    <div className="font-mono-num text-[15px] font-bold text-[#2E9E6F] dark:text-[#6CD6A8]">
                      {todayStats.flowPct}%
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">心流占比</div>
                  </div>
                  <div className="p-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 text-center">
                    <div className="font-mono-num text-[15px] font-bold text-[var(--text-primary)]">
                      {todayStats.count} 段
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">今日记录</div>
                  </div>
                </div>

                <div className="shrink-0 px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <select
                    value={tagFilter}
                    onChange={(e) => setTagFilter(e.target.value)}
                    className="h-7.5 px-2 rounded-[7px] bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] text-[12px] font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                  >
                    <option value="全部标签">全部标签</option>
                    {tags.map((t) => (
                      <option key={t.id} value={t.name}>
                        #{t.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="xs"
                    variant="secondary"
                    icon={<Plus className="w-3 h-3" />}
                    onClick={() => setShowManualModal(true)}
                  >
                    手动补录
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {groupedLogs.map((group) => (
                    <div key={group.date}>
                      <div className="flex items-center justify-between mb-1.5 px-0.5 text-[12px]">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {group.label}
                        </span>
                        <span className="font-mono-num text-[var(--text-muted)]">
                          {group.totalStr}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.items.map((log) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                                {log.title}
                              </span>
                              {ratingBadge(log.rating)}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-mono-num text-[var(--text-muted)]">
                              <span>
                                {minutesToTime(log.startMinutes)}-{minutesToTime(log.endMinutes)}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-[var(--text-secondary)]">
                                {log.durationMinutes}m
                              </span>
                              {log.tag && <TagPill tag={log.tag} />}
                            </div>
                            {log.notes && (
                              <p className="text-[11.5px] text-[var(--text-muted)] leading-snug pt-0.5">
                                {log.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </>
      )}

      {/* Manual Study Log Modal */}
      <Modal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="手动补录学习记录"
        subtitle="记录离线阅读、纸质刷题等专注时段，自动同步至统计看板"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              学习内容
            </label>
            <input
              required
              autoFocus
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="例如：线性代数特征值纸质真题演练"
              className="w-full h-9 px-3 rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                开始时间
              </label>
              <input
                type="time"
                value={manualStart}
                onChange={(e) => setManualStart(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] font-mono-num text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                时长（分钟）
              </label>
              <input
                type="number"
                min={5}
                max={360}
                step={5}
                value={manualDuration}
                onChange={(e) => setManualDuration(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] font-mono-num text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                标签
              </label>
              <select
                value={manualTag}
                onChange={(e) => setManualTag(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="">无标签</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.name}>
                    #{t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
              专注状态
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'flow', label: '心流' },
                  { id: 'steady', label: '稳定' },
                  { id: 'distracted', label: '分心' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setManualRating(r.id)}
                  className={`h-8.5 rounded-[8px] text-[12.5px] font-medium border cursor-pointer transition-colors ${
                    manualRating === r.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                      : 'bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              心得备注（可选）
            </label>
            <textarea
              rows={2}
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="简短记录本时段收获..."
              className="w-full px-3 py-2 rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowManualModal(false)}>
              取消
            </Button>
            <Button type="submit" variant="primary" icon={<Clock className="w-3.5 h-3.5" />}>
              确认补录
            </Button>
          </div>
        </form>
      </Modal>
      {/* Comprehensive Task + Event Focus Target Selector Modal */}
      <SelectFocusTargetModal
        open={showTargetModal}
        onClose={() => setShowTargetModal(false)}
        tasks={tasks}
        events={events}
        lists={lists}
        currentTaskId={focus.linkedTaskId}
        currentEventId={focus.linkedEventId}
        currentFreeTag={focus.linkedTag}
        onSelectTarget={(target) => {
          selectFocusTarget({
            title: target.title,
            tag: target.tag,
            taskId: target.taskId,
            eventId: target.eventId,
            minutes: target.suggestedMinutes,
          })
        }}
        onSelectFreeFocus={(tag) => {
          clearFocusTarget()
          setFocusFreeTag(tag)
        }}
      />
    </div>
  )
}
