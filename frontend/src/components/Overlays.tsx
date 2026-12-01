import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Play,
  Pause,
  Square,
  Maximize2,
  X,
  GripHorizontal,
  ArrowRight,
  Check,
  Trash2,
  Calendar,
  Sparkles,
  RotateCcw,
} from 'lucide-react'
import { PendingSettlement, useApp, useFocusTimer } from '../store/AppContext'
import { Button, Modal, TagPill } from './ui'
import { FocusRating } from '../types'
import { addDays } from '../utils/dateUtils'
import {
  SPRING_FLUID,
  SPRING_SNAPPY,
  toastItemVariants,
} from '../utils/motion'

export { SettingsModal } from './SettingsModal'

const FLOAT_STATE_KEY = 'fstempo_float_focus_window_v2'

interface FloatRect {
  x: number
  y: number
  w: number
  h: number
}

const FLOAT_PRESETS = [
  { id: 'compact', label: '精简', w: 306, h: 78 },
  { id: 'card', label: '卡片', w: 348, h: 162 },
  { id: 'dial', label: '表盘', w: 340, h: 288 },
] as const

const MIN_FLOAT_W = 264
const MAX_FLOAT_W = 540
const MIN_FLOAT_H = 74
const MAX_FLOAT_H = 380

function clampFloatRect(r: FloatRect): FloatRect {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1366
  const vh = typeof window !== 'undefined' ? window.innerHeight : 840
  const w = Math.max(MIN_FLOAT_W, Math.min(Math.min(MAX_FLOAT_W, vw - 24), Math.round(r.w)))
  const h = Math.max(MIN_FLOAT_H, Math.min(Math.min(MAX_FLOAT_H, vh - 56), Math.round(r.h)))
  const x = Math.max(12, Math.min(vw - w - 12, Math.round(r.x)))
  const y = Math.max(44, Math.min(vh - h - 12, Math.round(r.y)))
  return { x, y, w, h }
}

/**
 * 1. Draggable & Freely Resizable Floating Focus Window
 * Split into outer visibility shell + inner focus subscriber so hidden capsule has 0 re-renders/s.
 */
export const FloatingFocusCapsule: React.FC = () => {
  const { showFloatingCapsule } = useApp()

  return (
    <AnimatePresence>
      {showFloatingCapsule && <FloatingFocusCapsuleBody key="floating-focus-capsule" />}
    </AnimatePresence>
  )
}

const FloatingFocusCapsuleBody: React.FC = () => {
  const {
    setShowFloatingCapsule,
    toggleFocusRunning,
    requestEndFocusSession,
    resetFocusTimer,
    setZenMode,
    setActiveNav,
  } = useApp()
  const focus = useFocusTimer()

  const [rect, setRect] = useState<FloatRect>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(FLOAT_STATE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<FloatRect>
          if (
            typeof parsed.x === 'number' &&
            typeof parsed.y === 'number' &&
            typeof parsed.w === 'number' &&
            typeof parsed.h === 'number'
          ) {
            return clampFloatRect(parsed as FloatRect)
          }
        }
      } catch {
        // ignore
      }
      return clampFloatRect({
        x: window.innerWidth - 368,
        y: window.innerHeight - 190,
        w: 348,
        h: 162,
      })
    }
    return { x: 960, y: 620, w: 348, h: 162 }
  })

  const [isInteracting, setIsInteracting] = useState(false)
  const rectRef = useRef(rect)
  rectRef.current = rect

  useEffect(() => {
    const onWinResize = () => {
      setRect((prev) => clampFloatRect(prev))
    }
    window.addEventListener('resize', onWinResize)
    return () => window.removeEventListener('resize', onWinResize)
  }, [])

  const persistRect = (next: FloatRect) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FLOAT_STATE_KEY, JSON.stringify(next))
    }
  }

  const applyPreset = (targetW: number, targetH: number) => {
    setRect((prev) => {
      // Keep bottom-right anchor roughly steady when switching presets
      const nextX = prev.x + (prev.w - targetW)
      const nextY = prev.y + (prev.h - targetH)
      const clamped = clampFloatRect({ x: nextX, y: nextY, w: targetW, h: targetH })
      persistRect(clamped)
      return clamped
    })
  }

  const displaySeconds = focus.mode === 'countup' ? focus.elapsedSeconds : focus.secondsLeft
  const hrs = Math.floor(displaySeconds / 3600)
  const hh = String(hrs).padStart(2, '0')
  const mm = String(
    hrs > 0 ? Math.floor((displaySeconds % 3600) / 60) : Math.floor(displaySeconds / 60),
  ).padStart(2, '0')
  const ss = String(displaySeconds % 60).padStart(2, '0')
  const clockStr = hrs > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`

  const totalSec = Math.max(1, focus.targetSeconds)
  const progress =
    focus.mode === 'countup'
      ? Math.min(1, (focus.elapsedSeconds % 3600) / 3600)
      : Math.max(0, Math.min(1, (totalSec - focus.secondsLeft) / totalSec))
  const pct = Math.round(progress * 100)

  const layoutMode: 'compact' | 'card' | 'dial' =
    rect.h < 124 ? 'compact' : rect.h < 236 ? 'card' : 'dial'

  const modeLabel =
    focus.mode === 'pomodoro'
      ? focus.pomodoroPhase === 'focus'
        ? '番茄专注'
        : '休息中'
      : focus.mode === 'countup'
        ? '正计时'
        : '倒计时'

  const beginMove = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, [data-resize-handle]')) return
    e.preventDefault()
    setIsInteracting(true)
    const startX = e.clientX
    const startY = e.clientY
    const orig = rectRef.current
    let latest = orig
    let rafId = 0

    const onMove = (me: PointerEvent) => {
      latest = clampFloatRect({
        ...orig,
        x: orig.x + (me.clientX - startX),
        y: orig.y + (me.clientY - startY),
      })
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0
          setRect(latest)
        })
      }
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      setRect(latest)
      setIsInteracting(false)
      persistRect(latest)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const beginResize = (e: React.PointerEvent, dir: 'e' | 's' | 'se' | 'w' | 'nw') => {
    e.stopPropagation()
    e.preventDefault()
    setIsInteracting(true)
    const startX = e.clientX
    const startY = e.clientY
    const orig = rectRef.current
    let latest = orig
    let rafId = 0

    const onMove = (me: PointerEvent) => {
      const dx = me.clientX - startX
      const dy = me.clientY - startY
      let nextX = orig.x
      let nextY = orig.y
      let nextW = orig.w
      let nextH = orig.h

      if (dir === 'e' || dir === 'se') {
        nextW = orig.w + dx
      }
      if (dir === 's' || dir === 'se') {
        nextH = orig.h + dy
      }
      if (dir === 'w' || dir === 'nw') {
        const clampedW = Math.max(MIN_FLOAT_W, Math.min(MAX_FLOAT_W, orig.w - dx))
        nextX = orig.x + (orig.w - clampedW)
        nextW = clampedW
      }
      if (dir === 'nw') {
        const clampedH = Math.max(MIN_FLOAT_H, Math.min(MAX_FLOAT_H, orig.h - dy))
        nextY = orig.y + (orig.h - clampedH)
        nextH = clampedH
      }

      latest = clampFloatRect({ x: nextX, y: nextY, w: nextW, h: nextH })
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0
          setRect(latest)
        })
      }
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      setRect(latest)
      setIsInteracting(false)
      persistRect(latest)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // Dial SVG math for spacious dial mode
  const dialSize = Math.max(112, Math.min(180, Math.min(rect.w - 110, rect.h - 118)))
  const dialR = 48
  const dialC = 2 * Math.PI * dialR

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.92, transition: { duration: 0.16, ease: 'easeIn' } }}
      transition={SPRING_FLUID}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
      }}
      onPointerDown={beginMove}
      className={`fixed z-40 rounded-[16px] bg-[var(--bg-surface)]/92 backdrop-blur-xl border border-[var(--border-strong)] shadow-[0_18px_46px_rgba(16,24,40,0.18),0_2px_8px_rgba(16,24,40,0.08)] dark:shadow-[0_20px_52px_rgba(0,0,0,0.58),0_2px_10px_rgba(0,0,0,0.38)] select-none overflow-hidden flex flex-col ${
        isInteracting
          ? 'ring-2 ring-[var(--accent)]/40 cursor-grabbing'
          : 'transition-[width,height,left,top,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-grab'
      }`}
    >
      {/* Ambient subtle top highlight gradient */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/20 to-transparent" />

      {layoutMode === 'compact' ? (
        /* ---------- MODE 1: COMPACT PILL BAR ---------- */
        <div className="flex-1 flex flex-col justify-between px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  focus.isRunning
                    ? 'bg-[var(--accent)] shadow-[0_0_8px_var(--accent)] animate-pulse'
                    : 'bg-[var(--text-muted)]/45'
                }`}
              />
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                {focus.linkedTitle || '自由专注'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="font-mono-num text-[14.5px] font-bold text-[var(--text-primary)] mr-1">
                {clockStr}
              </span>
              <button
                type="button"
                onClick={toggleFocusRunning}
                className="w-7 h-7 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] flex items-center justify-center shadow-xs transition-all cursor-pointer"
                title={focus.isRunning ? '暂停' : '开始'}
              >
                {focus.isRunning ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => applyPreset(FLOAT_PRESETS[1].w, FLOAT_PRESETS[1].h)}
                className="w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                title="展开为卡片"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowFloatingCapsule(false)}
                className="w-6 h-7 rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                title="收起悬浮窗"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="h-[3.5px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500 ease-out"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        </div>
      ) : (
        /* ---------- MODE 2 & 3: CARD & SPACIOUS DIAL ---------- */
        <>
          {/* Header Bar */}
          <div className="shrink-0 px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)]/75">
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  focus.isRunning
                    ? 'bg-[var(--accent)] shadow-[0_0_8px_var(--accent)] animate-pulse'
                    : 'bg-[var(--text-muted)]/45'
                }`}
              />
              <button
                type="button"
                onClick={() => setActiveNav('focus')}
                className="text-[12px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate transition-colors cursor-pointer"
                title="切换到专注页面"
              >
                {focus.linkedTitle || '自由专注'}
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Quick size preset switcher */}
              <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)]">
                {FLOAT_PRESETS.map((p) => {
                  const active = layoutMode === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.w, p.h)}
                      className={`px-1.5 h-5 rounded-[5px] text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-2xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => setZenMode(true)}
                className="w-6 h-6 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                title="全屏沉浸专注"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowFloatingCapsule(false)}
                className="w-6 h-6 rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                title="收起悬浮窗"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {layoutMode === 'card' ? (
            /* Card Body */
            <div className="flex-1 px-4 py-2.5 flex flex-col justify-between min-h-0">
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-mono-num text-[34px] font-bold tracking-tight leading-none text-[var(--text-primary)]">
                  {clockStr}
                </div>
                <div className="text-right min-w-0">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">{modeLabel}</div>
                  {focus.linkedTag && focus.linkedTag !== '自由专注' && (
                    <div className="mt-0.5">
                      <TagPill tag={focus.linkedTag} />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="h-[4px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-500 ease-out"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleFocusRunning}
                    className="flex-1 h-8 rounded-[9px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                  >
                    {focus.isRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        暂停
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        开始专注
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetFocusTimer}
                    className="w-8 h-8 rounded-[9px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                    title="重置计时"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={requestEndFocusSession}
                    className="h-8 px-2.5 rounded-[9px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[#C84B47] hover:bg-[#C84B47]/10 text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                    title="结束并记录"
                  >
                    <Square className="w-3 h-3" />
                    结束
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Spacious Ring Dial Body */
            <div className="flex-1 px-4 py-3 flex flex-col items-center justify-between min-h-0">
              <div
                style={{ width: dialSize, height: dialSize }}
                className="relative flex items-center justify-center shrink-0"
              >
                <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112">
                  <circle
                    cx="56"
                    cy="56"
                    r={dialR}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="5.5"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={dialR}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={dialC}
                    strokeDashoffset={dialC * (1 - Math.max(0.02, progress))}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                  <span className="text-[10px] font-medium text-[var(--text-muted)]">
                    {modeLabel}
                  </span>
                  <div
                    className={`font-mono-num font-bold tracking-tight text-[var(--text-primary)] mt-0.5 ${
                      hrs > 0 ? 'text-[22px]' : 'text-[28px]'
                    }`}
                  >
                    {clockStr}
                  </div>
                  <span className="text-[10.5px] font-mono-num text-[var(--accent)] font-semibold mt-0.5">
                    {pct}%
                  </span>
                </div>
              </div>

              <div className="w-full flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={toggleFocusRunning}
                  className="flex-1 h-8.5 rounded-[10px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                >
                  {focus.isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      暂停专注
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      继续专注
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetFocusTimer}
                  className="w-8.5 h-8.5 rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                  title="重置"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={requestEndFocusSession}
                  className="h-8.5 px-3 rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[#C84B47] hover:bg-[#C84B47]/10 text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                  title="结束并记录"
                >
                  <Square className="w-3 h-3" />
                  结束
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edge & Corner Resize Handles (drag to freely resize!) */}
      <div
        data-resize-handle="e"
        onPointerDown={(e) => beginResize(e, 'e')}
        className="absolute top-3 bottom-3 right-0 w-1.5 cursor-ew-resize"
        title="拖拽调整宽度"
      />
      <div
        data-resize-handle="s"
        onPointerDown={(e) => beginResize(e, 's')}
        className="absolute left-3 right-3 bottom-0 h-1.5 cursor-ns-resize"
        title="拖拽调整高度"
      />
      <div
        data-resize-handle="w"
        onPointerDown={(e) => beginResize(e, 'w')}
        className="absolute top-3 bottom-3 left-0 w-1.5 cursor-ew-resize"
        title="拖拽调整宽度"
      />
      <div
        data-resize-handle="se"
        onPointerDown={(e) => beginResize(e, 'se')}
        className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-1 group"
        title="拖拽自由缩放大小"
      >
        <span className="w-2 h-2 border-r-[1.5px] border-b-[1.5px] border-[var(--text-muted)]/55 group-hover:border-[var(--accent)] rounded-br-[2px] transition-colors" />
      </div>
    </motion.div>
  )
}

/**
 * 2. Fullscreen Minimalist Zen Focus Overlay
 * Split into outer AnimatePresence + inner focus subscriber for zero idle re-renders.
 */
export const ZenFocusOverlay: React.FC = () => {
  const { zenMode } = useApp()
  return (
    <AnimatePresence>
      {zenMode && <ZenFocusOverlayBody key="zen-focus-overlay" />}
    </AnimatePresence>
  )
}

const ZenFocusOverlayBody: React.FC = () => {
  const { setZenMode, toggleFocusRunning, requestEndFocusSession, resetFocusTimer } = useApp()
  const focus = useFocusTimer()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZenMode(false)
      if (e.code === 'Space') {
        e.preventDefault()
        toggleFocusRunning()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setZenMode, toggleFocusRunning])

  const displaySeconds = focus.mode === 'countup' ? focus.elapsedSeconds : focus.secondsLeft
  const hrs = Math.floor(displaySeconds / 3600)
  const hh = String(hrs).padStart(2, '0')
  const mm = String(hrs > 0 ? Math.floor((displaySeconds % 3600) / 60) : Math.floor(displaySeconds / 60)).padStart(2, '0')
  const ss = String(displaySeconds % 60).padStart(2, '0')
  const totalSec = Math.max(1, focus.targetSeconds)
  const progress =
    focus.mode === 'countup'
      ? Math.min(1, focus.elapsedSeconds / totalSec)
      : Math.max(0, Math.min(1, 1 - focus.secondsLeft / totalSec))
  const r = 138
  const c = 2 * Math.PI * r

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.2, ease: 'easeIn' } }}
      transition={SPRING_FLUID}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] select-none"
    >
      {/* Subtle breathing ambient glow */}
      <div className="pointer-events-none absolute w-[460px] h-[460px] rounded-full bg-[var(--accent)]/8 blur-[90px] animate-zen-breath" />

      {/* Top right ESC */}
      <button
        type="button"
        onClick={() => setZenMode(false)}
        className="absolute top-6 right-7 inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
        退出沉浸 (ESC)
      </button>

      {/* Center ring */}
      <div className="relative flex items-center justify-center w-[320px] h-[320px]">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 320 320">
          <circle
            cx="160"
            cy="160"
            r={r}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="7"
          />
          <circle
            cx="160"
            cy="160"
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.max(0.02, progress))}
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[12px] font-medium text-[var(--text-muted)] tracking-wider uppercase mb-2">
            {focus.mode === 'pomodoro'
              ? focus.pomodoroPhase === 'focus'
                ? '番茄专注'
                : '舒缓休息'
              : focus.mode === 'countup'
                ? '心流正计时'
                : '单次倒计时'}
          </span>
          <div
            className={`font-mono-num font-semibold tracking-tight leading-none text-[var(--text-primary)] ${
              hrs > 0 ? 'text-[48px]' : 'text-[64px]'
            }`}
          >
            {hrs > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[13.5px] text-[var(--text-secondary)]">
            <span>{focus.linkedTitle || '自由专注'}</span>
            {focus.linkedTag && focus.linkedTag !== '自由专注' && <TagPill tag={focus.linkedTag} />}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-8 flex items-center gap-3">
        <Button
          variant="primary"
          size="lg"
          onClick={toggleFocusRunning}
          icon={focus.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          className="min-w-[128px]"
        >
          {focus.isRunning ? '暂停专注' : '继续专注'}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={requestEndFocusSession}
          icon={<Square className="w-3.5 h-3.5" />}
        >
          结束并记录
        </Button>
        <Button
          variant="ghost"
          size="lg"
          onClick={resetFocusTimer}
          icon={<RotateCcw className="w-4 h-4" />}
          title="重置"
        />
      </div>

      <p className="mt-6 text-[12px] text-[var(--text-muted)]">
        按空格键暂停或继续 · Esc 键退出
      </p>
    </motion.div>
  )
}

/**
 * 3. Focus Settlement Reflection Modal (3-state: 心流 / 稳定 / 分心)
 */
export const FocusSettlementModal: React.FC = () => {
  const { pendingSettlement, confirmSettlement, dismissSettlement } = useApp()
  const [rating, setRating] = useState<FocusRating>('flow')
  const [notes, setNotes] = useState('')
  const lastSettlementRef = useRef<PendingSettlement | null>(null)
  if (pendingSettlement) {
    lastSettlementRef.current = pendingSettlement
  }
  const active = pendingSettlement ?? lastSettlementRef.current

  const options: { id: FocusRating; label: string; desc: string; tone: string }[] = [
    {
      id: 'flow',
      label: '心流',
      desc: '高度沉浸，思路流畅',
      tone: 'border-[#2E9E6F] bg-[#2E9E6F]/10 text-[#1F7A54] dark:text-[#66D1A2]',
    },
    {
      id: 'steady',
      label: '稳定',
      desc: '按部就班完成计划',
      tone: 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]',
    },
    {
      id: 'distracted',
      label: '分心',
      desc: '偶有打断，需要调整',
      tone: 'border-[#D68B33] bg-[#D68B33]/12 text-[#AD6A19] dark:text-[#EBB062]',
    },
  ]

  return (
    <Modal
      open={Boolean(pendingSettlement)}
      onClose={dismissSettlement}
      title="专注结算"
      subtitle={
        active
          ? active.elapsedSeconds < 60
            ? `本次投入 ${active.elapsedSeconds} 秒（记为 1 分钟） · ${active.title}`
            : `本次投入 ${active.durationMinutes} 分钟 · ${active.title}`
          : undefined
      }
      widthClass="max-w-[440px]"
    >
      <div className="space-y-4">
        <div>
          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-2">
            本次专注状态自评
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRating(opt.id)}
                className={`p-3 rounded-[10px] border text-left transition-all cursor-pointer ${
                  rating === opt.id
                    ? `${opt.tone} shadow-[0_1px_3px_rgba(0,0,0,0.06)]`
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-[13.5px] font-semibold">{opt.label}</div>
                <div className="text-[11px] opacity-80 mt-0.5 leading-snug">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
            学习心得 / 简息（可选）
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="记录本轮收获或待复盘卡点..."
            className="w-full rounded-[9px] bg-[var(--bg-subtle)]/65 border border-[var(--border-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" size="sm" onClick={dismissSettlement}>
            放弃记录
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              confirmSettlement(rating, notes)
              setNotes('')
            }}
          >
            保存记录
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/**
 * 4. Yesterday Unfinished Tasks Triage Modal
 */
export const YesterdayTriageModal: React.FC = () => {
  const {
    todayStr,
    showYesterdayTriage,
    setShowYesterdayTriage,
    tasks,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    pushToast,
  } = useApp()

  const TODAY_STR = todayStr

  const overdue = tasks.filter(
    (t) => !t.deleted && !t.completed && t.plannedDate !== null && t.plannedDate < TODAY_STR,
  )

  const handleDeferAllToday = () => {
    overdue.forEach((t) => updateTask(t.id, { plannedDate: TODAY_STR }))
    setShowYesterdayTriage(false)
    pushToast(`已将 ${overdue.length} 项昨日待办顺延至今日`)
  }

  return (
    <Modal
      open={showYesterdayTriage}
      onClose={() => setShowYesterdayTriage(false)}
      title="昨日未完成待办整理"
      subtitle="轻装开启今日节奏：逐条决定顺延、改期、补勾或退回收集箱"
      widthClass="max-w-[540px]"
    >
      {overdue.length === 0 ? (
        <div className="py-8 text-center">
          <div className="w-11 h-11 rounded-full bg-[#2E9E6F]/12 text-[#2E9E6F] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            昨日待办已全部清理完毕
          </div>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-1">
            今日节奏清爽，专注当下计划吧
          </p>
          <Button
            variant="primary"
            size="sm"
            className="mt-4"
            onClick={() => setShowYesterdayTriage(false)}
          >
            回到今日
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {overdue.map((task) => (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 24, scale: 0.96, transition: { duration: 0.18 } }}
                  transition={SPRING_SNAPPY}
                  className="flex items-center justify-between gap-3 p-3 rounded-[10px] bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)]"
                >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                    {task.title}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      原计划 {task.plannedDate}
                    </span>
                    {task.tags.map((tag) => (
                      <TagPill key={tag} tag={tag} />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="soft"
                    size="xs"
                    icon={<ArrowRight className="w-3 h-3" />}
                    onClick={() => {
                      updateTask(task.id, { plannedDate: TODAY_STR })
                      pushToast(`已顺延至今日「${task.title}」`)
                    }}
                  >
                    顺延今天
                  </Button>
                  <button
                    type="button"
                    title="改期至明天"
                    onClick={() => {
                      updateTask(task.id, { plannedDate: addDays(TODAY_STR, 1) })
                      pushToast(`已改期至明天「${task.title}」`)
                    }}
                    className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] border border-transparent hover:border-[var(--border-subtle)] cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="补勾已完成"
                    onClick={() => toggleTaskComplete(task.id)}
                    className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[#2E9E6F]/12 hover:text-[#2E9E6F] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="退回收集箱 / 放弃"
                    onClick={() => deleteTask(task.id)}
                    className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[#D9534F]/12 hover:text-[#D9534F] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
            <Button variant="ghost" size="sm" onClick={() => setShowYesterdayTriage(false)}>
              稍后跳过
            </Button>
            <Button variant="primary" size="sm" onClick={handleDeferAllToday}>
              全部顺延至今天 ({overdue.length})
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

/**
 * 6. Bottom-center 5-second Undo Toast Stack
 */
export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp()

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            variants={toastItemVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-[11px] bg-[#1C2029] dark:bg-[#2A303E] text-white text-[13px] shadow-[var(--shadow-float)] border border-white/10"
          >
            <span>{toast.message}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.()
                  dismissToast(toast.id)
                }}
                className="px-2 py-0.5 rounded-[6px] bg-white/15 hover:bg-white/25 text-[#9DB9FF] font-medium text-[12px] transition-colors cursor-pointer"
              >
                {toast.undoLabel || '撤销'}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-white/50 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
