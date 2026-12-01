import React, { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  Moon,
  Pause,
  Play,
  Sparkles,
  SunMedium,
  Timer,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import { AccentPreset, FontFamilyPreset } from '../types'
import { playFocusChime } from '../utils/sound'
import { EASE_SPRING_OUT, SPRING_FLUID, SPRING_SNAPPY } from '../utils/motion'

const TOTAL_ACTS = 4

const ACCENT_CHOICES: {
  id: AccentPreset
  label: string
  light: string
  dark: string
  auroraLight: [string, string, string]
  auroraDark: [string, string, string]
}[] = [
  {
    id: 'indigo',
    label: '经典靛蓝',
    light: '#3B62C4',
    dark: '#5E84E8',
    auroraLight: ['rgba(59, 98, 196, 0.16)', 'rgba(116, 165, 255, 0.14)', 'rgba(167, 139, 250, 0.12)'],
    auroraDark: ['rgba(94, 132, 232, 0.24)', 'rgba(56, 189, 248, 0.14)', 'rgba(139, 92, 246, 0.16)'],
  },
  {
    id: 'emerald',
    label: '松针青绿',
    light: '#1F8A5B',
    dark: '#42BF86',
    auroraLight: ['rgba(31, 138, 91, 0.15)', 'rgba(52, 211, 153, 0.13)', 'rgba(56, 189, 248, 0.10)'],
    auroraDark: ['rgba(66, 191, 134, 0.22)', 'rgba(20, 184, 166, 0.15)', 'rgba(59, 130, 246, 0.12)'],
  },
  {
    id: 'violet',
    label: '雅致暮紫',
    light: '#6D4EC4',
    dark: '#977AE8',
    auroraLight: ['rgba(109, 78, 196, 0.15)', 'rgba(192, 132, 252, 0.13)', 'rgba(96, 165, 250, 0.11)'],
    auroraDark: ['rgba(151, 122, 232, 0.23)', 'rgba(192, 132, 252, 0.15)', 'rgba(99, 102, 241, 0.15)'],
  },
  {
    id: 'amber',
    label: '暖阳琥珀',
    light: '#B87222',
    dark: '#E09D49',
    auroraLight: ['rgba(217, 119, 6, 0.14)', 'rgba(251, 191, 36, 0.13)', 'rgba(244, 114, 182, 0.09)'],
    auroraDark: ['rgba(224, 157, 73, 0.22)', 'rgba(245, 158, 11, 0.14)', 'rgba(244, 63, 94, 0.11)'],
  },
  {
    id: 'slate',
    label: '冷静岩灰',
    light: '#475569',
    dark: '#94A3B8',
    auroraLight: ['rgba(100, 116, 139, 0.14)', 'rgba(148, 163, 184, 0.14)', 'rgba(96, 165, 250, 0.10)'],
    auroraDark: ['rgba(148, 163, 184, 0.20)', 'rgba(100, 116, 139, 0.16)', 'rgba(94, 132, 232, 0.12)'],
  },
]

const FONT_CHOICES: {
  id: FontFamilyPreset
  label: string
  tag: string
  family: string
}[] = [
  {
    id: 'sans',
    label: '现代黑体',
    tag: '清晰利落',
    family: '"Inter Variable", "Noto Sans SC", "PingFang SC", sans-serif',
  },
  {
    id: 'serif',
    label: '雅致宋体',
    tag: '纸感书卷',
    family: '"STZhongsong", "Songti SC", "SimSun", Georgia, serif',
  },
  {
    id: 'rounded',
    label: '温润圆体',
    tag: '柔和亲和',
    family: '"YouYuan", "Inter Variable", "Noto Sans SC", sans-serif',
  },
  {
    id: 'mono',
    label: '清晰等宽',
    tag: '规整极客',
    family: '"Cascadia Mono", "Consolas", "Inter Variable", "Noto Sans SC", monospace',
  },
]

const TIMELINE_PRESETS = [
  { id: 'standard', label: '常规作息', range: '07:00 – 22:00', start: 7, end: 22 },
  { id: 'early', label: '早起长时段', range: '06:00 – 23:00', start: 6, end: 23 },
  { id: 'full', label: '全天 24 小时', range: '00:00 – 24:00', start: 0, end: 24 },
] as const

const WORDMARK_CHARS = [
  { ch: 'F', bold: true },
  { ch: 'S', bold: true },
  { ch: 'T', accent: false },
  { ch: 'e', accent: false },
  { ch: 'm', accent: false },
  { ch: 'p', accent: true },
  { ch: 'o', accent: true },
]

type TourSceneId = 'timeline' | 'tasks' | 'focus' | 'insights'

const TOUR_SCENES: {
  id: TourSceneId
  label: string
  eyebrow: string
  title: string
  desc: string
  featureLine: string
  Icon: React.FC<{ className?: string }>
}[] = [
  {
    id: 'timeline',
    label: '时间轴',
    eyebrow: '今日与日程',
    title: '这一天，一目了然',
    desc: '把计划轻拖上时间轴排期，时刻线随系统时钟安静前行；全天跨日日程与农历节气清晰共处一屏。',
    featureLine: '拖拽排期 · 农历节气 · 双向联动',
    Icon: CalendarDays,
  },
  {
    id: 'tasks',
    label: '待办清单',
    eyebrow: '收集与执行',
    title: '勾掉一件，轻盈一分',
    desc: '随手记下脑海中的想法，按分组与标签轻松整理；每一项待办都能与日程双向关联，进度同步更新。',
    featureLine: '自然录入 · 分组标签 · 进度同步',
    Icon: CheckSquare,
  },
  {
    id: 'focus',
    label: '沉浸专注',
    eyebrow: '心流与节拍',
    title: '静下来，沉浸此刻',
    desc: '内置番茄钟、正计时与倒计时，搭配可自由缩放的悬浮小窗与全屏禅定模式，安静陪你完成每一段专注。',
    featureLine: '番茄钟 · 正计时 · 桌面悬浮窗',
    Icon: Timer,
  },
  {
    id: 'insights',
    label: '复盘统计',
    eyebrow: '沉淀与回声',
    title: '走过的路，都有回声',
    desc: '无需刻意打卡，你的每一次专注与完成都会自然沉淀为坚持热力图、专注走势与计划对照。',
    featureLine: '坚持热力 · 专注走势 · 计划对照',
    Icon: BarChart3,
  },
]

/* ========================================================================= */
/* 1. Fullscreen Apple "Hello" Silk Aurora + Fluid Waveform Backdrop         */
/* ========================================================================= */

const AppleSilkBackdrop: React.FC<{
  act: number
  theme: 'light' | 'dark'
  accentPreset: AccentPreset
}> = ({ act, theme, accentPreset }) => {
  const accentObj = ACCENT_CHOICES.find((a) => a.id === accentPreset) ?? ACCENT_CHOICES[0]
  const [c1, c2, c3] = theme === 'dark' ? accentObj.auroraDark : accentObj.auroraLight

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Base warm-paper / deep-obsidian studio canvas */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(120% 90% at 50% 0%, #121725 0%, #0A0C12 58%, #07090E 100%)'
              : 'radial-gradient(120% 90% at 50% 0%, #FFFFFF 0%, #F7F7F5 58%, #F1F3F8 100%)',
        }}
      />

      {/* Drifting silk aurora clouds that gently shift with each act */}
      <motion.div
        animate={{
          x: act === 0 ? '0%' : act === 1 ? '-6%' : act === 2 ? '5%' : '0%',
          y: act === 0 ? '0%' : act === 1 ? '4%' : act === 2 ? '-4%' : '-2%',
        }}
        transition={{ duration: 1.1, ease: EASE_SPRING_OUT }}
        className="absolute inset-0"
      >
        <div
          className="apple-silk-a absolute -top-[18%] -left-[8%] w-[64vw] h-[64vw] max-w-[780px] max-h-[780px] rounded-full blur-[110px] transition-colors duration-700"
          style={{ background: c1 }}
        />
        <div
          className="apple-silk-b absolute -bottom-[22%] -right-[10%] w-[60vw] h-[60vw] max-w-[740px] max-h-[740px] rounded-full blur-[120px] transition-colors duration-700"
          style={{ background: c2 }}
        />
        <div
          className="apple-silk-a absolute top-[24%] left-[32%] w-[44vw] h-[44vw] max-w-[520px] max-h-[520px] rounded-full blur-[130px] transition-colors duration-700"
          style={{ background: c3, animationDelay: '-7s' }}
        />
      </motion.div>

      {/* Delicate floating ambient silk wave ribbon spanning the viewport */}
      <motion.svg
        viewBox="0 0 1440 360"
        fill="none"
        preserveAspectRatio="none"
        animate={{
          y: (act - 1.5) * -14,
          opacity: act === 0 ? 0.55 : act === 3 ? 0.45 : 0.22,
        }}
        transition={{ duration: 0.9, ease: EASE_SPRING_OUT }}
        className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-[320px]"
      >
        <defs>
          <linearGradient id="ob-silk-grad" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
            <stop offset="28%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="50%" stopColor="var(--accent)" stopOpacity="0.52" />
            <stop offset="72%" stopColor="var(--accent)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-60 215 C 180 120, 360 290, 580 185 C 760 98, 920 265, 1140 168 C 1275 110, 1380 185, 1500 155"
          stroke="url(#ob-silk-grad)"
          strokeWidth="1.5"
        />
        <path
          d="M-60 170 C 210 250, 420 90, 660 192 C 870 280, 1080 108, 1500 205"
          stroke="url(#ob-silk-grad)"
          strokeWidth="1"
          strokeOpacity="0.55"
        />
      </motion.svg>
    </div>
  )
}

/* ========================================================================= */
/* 2. Sculpted Apple Glass Brand Emblem with Self-Drawing Pulse Waveform     */
/* ========================================================================= */

const KineticPulseEmblem: React.FC<{ size?: 'lg' | 'md'; animateDraw?: boolean }> = ({
  size = 'lg',
  animateDraw = true,
}) => {
  const boxCls = size === 'lg' ? 'w-[84px] h-[84px] rounded-[24px]' : 'w-[72px] h-[72px] rounded-[21px]'
  const svgCls = size === 'lg' ? 'w-[50px] h-[50px]' : 'w-[42px] h-[42px]'

  return (
    <div className="relative inline-flex items-center justify-center">
      {/* Ambient aura */}
      <div
        className="apple-pulse-halo pointer-events-none absolute -inset-4 rounded-[34px] blur-2xl"
        style={{ background: 'var(--accent)', opacity: 0.24 }}
      />
      {/* Sculpted crystal icon tile */}
      <motion.div
        initial={animateDraw ? { opacity: 0, scale: 0.78, y: 12 } : false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.7, delay: animateDraw ? 0.35 : 0, ease: EASE_SPRING_OUT }}
        className={`relative ${boxCls} bg-white dark:bg-[#1A1F2C] border border-black/[0.08] dark:border-white/[0.14] shadow-[0_18px_42px_rgba(15,23,42,0.12),0_2px_8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_22px_50px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.14)] flex items-center justify-center text-[#171B24] dark:text-[#F1F5FF]`}
      >
        <svg viewBox="0 0 100 100" fill="none" className={svgCls} aria-label="FSTempo">
          <motion.path
            d="M14 47.5 L14 53.5"
            stroke="currentColor"
            strokeOpacity="0.82"
            strokeWidth="6.2"
            strokeLinecap="round"
            initial={animateDraw ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.32, delay: animateDraw ? 0.58 : 0, ease: EASE_SPRING_OUT }}
          />
          <motion.path
            d="M23.5 40.5 L22.8 59.5"
            stroke="currentColor"
            strokeOpacity="0.88"
            strokeWidth="6.2"
            strokeLinecap="round"
            initial={animateDraw ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.36, delay: animateDraw ? 0.66 : 0, ease: EASE_SPRING_OUT }}
          />
          <motion.path
            d="M32.5 36 C32.7 38.9 33.1 68.9 34.5 67.5 C35.9 66.1 45.3 20.5 47.2 21.5 C49.1 22.5 53.3 77.3 55 78.5 C56.7 79.7 63.9 36 65.5 34.5 C67.1 33 71.4 60.3 72 63"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={animateDraw ? { pathLength: 0, opacity: 0.25 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.95, delay: animateDraw ? 0.7 : 0, ease: EASE_SPRING_OUT }}
          />
          <motion.path
            d="M76.8 42 L77.6 57"
            stroke="currentColor"
            strokeOpacity="0.88"
            strokeWidth="6.2"
            strokeLinecap="round"
            initial={animateDraw ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.34, delay: animateDraw ? 1.28 : 0, ease: EASE_SPRING_OUT }}
          />
          <motion.path
            d="M86 48 L86 53"
            stroke="currentColor"
            strokeOpacity="0.82"
            strokeWidth="6.2"
            strokeLinecap="round"
            initial={animateDraw ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.28, delay: animateDraw ? 1.38 : 0, ease: EASE_SPRING_OUT }}
          />
        </svg>
      </motion.div>
    </div>
  )
}

/* ========================================================================= */
/* 3. Act 2 — Four Interactive Keynote Micro-Stage Demos                     */
/* ========================================================================= */

const InteractiveTimelineDemo: React.FC = () => {
  const [activeBlock, setActiveBlock] = useState(0)
  const blocks = [
    {
      time: '09:00 – 10:30',
      title: '深度阅读与笔记整理',
      tag: '学习',
      linked: '已关联待办 · 计划专注 90 分钟',
      color: 'var(--accent)',
      bg: 'var(--accent-soft)',
    },
    {
      time: '11:00 – 11:45',
      title: '梳理下午待办与要点',
      tag: '规划',
      linked: '上午 · 轻量整理',
      color: '#2A8A74',
      bg: 'rgba(42, 138, 116, 0.13)',
    },
    {
      time: '14:30 – 16:00',
      title: '核心任务推进与复盘',
      tag: '重点',
      linked: '下午 · 专注时段',
      color: '#7C58CC',
      bg: 'rgba(124, 88, 204, 0.13)',
    },
  ]

  return (
    <div className="relative h-full flex flex-col justify-between">
      <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)] mb-3 px-1">
        <span className="font-medium text-[var(--text-secondary)]">今天 · 安排</span>
        <span className="font-mono-num text-[11.5px]">09:00 – 16:30</span>
      </div>

      <div className="relative flex-1 rounded-[16px] bg-[var(--bg-canvas)]/85 border border-[var(--border-subtle)] p-3.5 overflow-hidden">
        {/* Gliding live current-time hairline */}
        <motion.div
          animate={{ y: [36, 98, 36] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute left-3 right-3 top-0 z-20 flex items-center"
        >
          <span className="w-2 h-2 rounded-full bg-[#E04F4A] shadow-[0_0_8px_rgba(224,79,74,0.65)]" />
          <span className="flex-1 h-[1.5px] bg-[#E04F4A]/75" />
        </motion.div>

        <div className="space-y-2.5 relative z-10">
          {blocks.map((b, idx) => {
            const selected = activeBlock === idx
            return (
              <motion.button
                key={b.title}
                type="button"
                layout
                onClick={() => setActiveBlock(idx)}
                transition={SPRING_SNAPPY}
                style={{
                  backgroundColor: b.bg,
                  borderLeftColor: b.color,
                }}
                className={`w-full text-left rounded-[11px] border-l-[3.5px] px-3.5 py-2.5 transition-shadow cursor-pointer ${
                  selected
                    ? 'ring-2 ring-[var(--accent)]/35 shadow-[0_8px_22px_rgba(15,23,42,0.08)]'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {b.title}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--text-secondary)] shrink-0">
                    {b.time}
                  </span>
                </div>
                <AnimatePresence initial={false}>
                  {selected && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1.5 pt-1.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                        <span>{b.linked}</span>
                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--bg-surface)]/80 text-[10.5px] font-medium">
                          #{b.tag}
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

const InteractiveTasksDemo: React.FC = () => {
  const [items, setItems] = useState([
    { id: '1', title: '梳理今日最核心的 3 件事', tag: '规划', done: true },
    { id: '2', title: '完成一轮 25 分钟深度阅读', tag: '学习', done: false },
    { id: '3', title: '傍晚散步 20 分钟放松眼睛', tag: '生活', done: false },
  ])

  const completedCount = items.filter((i) => i.done).length
  const pct = Math.round((completedCount / items.length) * 100)

  const toggle = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: !it.done } : it)))
  }

  return (
    <div className="h-full flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-[12px] font-medium text-[var(--text-secondary)]">
          今日完成进度
        </span>
        <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">
          {completedCount}/{items.length} · {pct}%
        </span>
      </div>

      {/* Live progress bar */}
      <div className="h-[5px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden mb-3.5">
        <motion.div
          animate={{ width: `${pct}%` }}
          transition={SPRING_FLUID}
          className="h-full rounded-full bg-[var(--accent)]"
        />
      </div>

      <div className="space-y-2.5 flex-1">
        {items.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            layout
            onClick={() => toggle(item.id)}
            whileTap={{ scale: 0.985 }}
            transition={SPRING_SNAPPY}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-[13px] border text-left transition-colors cursor-pointer ${
              item.done
                ? 'bg-[#2E9E6F]/8 border-[#2E9E6F]/25'
                : 'bg-[var(--bg-canvas)]/90 border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  item.done
                    ? 'bg-[#2E9E6F] text-white'
                    : 'border-[1.8px] border-[var(--text-muted)]/60 bg-transparent'
                }`}
              >
                {item.done && (
                  <motion.svg
                    viewBox="0 0 14 14"
                    fill="none"
                    className="w-3 h-3"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_SNAPPY}
                  >
                    <motion.path
                      d="M2.8 7.2 L5.8 10.2 L11.4 4.2"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.25 }}
                    />
                  </motion.svg>
                )}
              </span>
              <span
                className={`text-[13px] font-medium truncate transition-colors ${
                  item.done
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {item.title}
              </span>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-[6px] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-secondary)]">
              #{item.tag}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}

const InteractiveFocusDemo: React.FC = () => {
  const [mode, setMode] = useState<'pomodoro' | 'countup' | 'countdown'>('pomodoro')
  const [running, setRunning] = useState(true)
  const [sec, setSec] = useState(24 * 60 + 38)

  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => {
      setSec((prev) => {
        if (mode === 'countup') return prev + 1
        return prev <= 1 ? 25 * 60 : prev - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [running, mode])

  const handleMode = (next: 'pomodoro' | 'countup' | 'countdown') => {
    setMode(next)
    setSec(next === 'countup' ? 12 * 60 + 15 : next === 'countdown' ? 45 * 60 : 25 * 60)
  }

  const mm = String(Math.floor(sec / 60)).padStart(2, '0')
  const ss = String(sec % 60).padStart(2, '0')
  const total = mode === 'countdown' ? 45 * 60 : 25 * 60
  const progress = mode === 'countup' ? (sec % 1500) / 1500 : Math.max(0.06, 1 - sec / total)
  const r = 52
  const c = 2 * Math.PI * r

  return (
    <div className="h-full flex flex-col items-center justify-between py-1">
      {/* Mini mode pills */}
      <div className="inline-flex items-center p-[3px] rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
        {(
          [
            { id: 'pomodoro', label: '番茄钟' },
            { id: 'countup', label: '正计时' },
            { id: 'countdown', label: '倒计时' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => handleMode(m.id)}
            className={`relative px-3 py-1 rounded-full text-[11.5px] font-medium cursor-pointer transition-colors ${
              mode === m.id ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {mode === m.id && (
              <motion.span
                layoutId="ob-demo-focus-mode"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-full bg-[var(--bg-surface)] shadow-xs"
              />
            )}
            <span className="relative z-10">{m.label}</span>
          </button>
        ))}
      </div>

      {/* Breathing circular dial */}
      <div className="relative w-[136px] h-[136px] flex items-center justify-center my-2">
        <div
          className={`pointer-events-none absolute inset-2 rounded-full blur-xl transition-opacity duration-500 ${
            running ? 'opacity-28' : 'opacity-10'
          }`}
          style={{ background: 'var(--accent)' }}
        />
        <svg className="w-full h-full -rotate-90" viewBox="0 0 124 124">
          <circle
            cx="62"
            cy="62"
            r={r}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="5.5"
          />
          <motion.circle
            cx="62"
            cy="62"
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={c}
            animate={{ strokeDashoffset: c * (1 - progress) }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-num text-[26px] font-semibold tracking-tight text-[var(--text-primary)] leading-none">
            {mm}:{ss}
          </span>
          <span className="text-[11px] text-[var(--text-muted)] mt-1.5">
            {running ? '心流进行中' : '已暂停'}
          </span>
        </div>
      </div>

      {/* Interactive play/pause pill */}
      <button
        type="button"
        onClick={() => setRunning((r0) => !r0)}
        className="inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[12px] font-medium shadow-xs transition-colors cursor-pointer"
      >
        {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
        <span>{running ? '暂停' : '继续'}</span>
      </button>
    </div>
  )
}

const InteractiveInsightsDemo: React.FC = () => {
  const days = [
    { label: '周一', mins: 95, flow: '84%' },
    { label: '周二', mins: 145, flow: '89%' },
    { label: '周三', mins: 118, flow: '86%' },
    { label: '周四', mins: 210, flow: '94%' },
    { label: '周五', mins: 165, flow: '91%' },
    { label: '周六', mins: 130, flow: '88%' },
    { label: '周日', mins: 175, flow: '92%' },
  ]
  const [activeIdx, setActiveIdx] = useState(3)
  const current = days[activeIdx]
  const hrs = Math.floor(current.mins / 60)
  const rem = current.mins % 60

  return (
    <div className="h-full flex flex-col justify-between">
      <div className="flex items-center justify-between px-1 mb-2">
        <div>
          <div className="text-[11.5px] text-[var(--text-muted)]">{current.label} · 专注沉淀</div>
          <div className="font-mono-num text-[20px] font-semibold text-[var(--text-primary)] mt-0.5">
            {hrs}h {rem}m
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-medium">
          心流率 {current.flow}
        </span>
      </div>

      {/* 7 sculpted energy bars */}
      <div className="flex-1 rounded-[16px] bg-[var(--bg-canvas)]/85 border border-[var(--border-subtle)] px-4 pt-5 pb-3 flex items-end justify-between gap-2.5">
        {days.map((d, idx) => {
          const active = idx === activeIdx
          const heightPct = Math.round((d.mins / 220) * 100)
          return (
            <button
              key={d.label}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-2 cursor-pointer group"
            >
              <div className="w-full flex-1 flex items-end justify-center">
                <motion.div
                  initial={{ scaleY: 0.2, opacity: 0.4 }}
                  animate={{
                    scaleY: 1,
                    opacity: active ? 1 : 0.42,
                    y: active ? -3 : 0,
                  }}
                  transition={SPRING_SNAPPY}
                  style={{
                    height: `${heightPct}%`,
                    originY: 1,
                    background: active
                      ? 'var(--accent)'
                      : 'var(--text-muted)',
                  }}
                  className="w-full max-w-[26px] rounded-t-[8px] rounded-b-[4px] transition-colors"
                />
              </div>
              <span
                className={`text-[11px] font-medium transition-colors ${
                  active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                {d.label.replace('周', '')}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* 4. Act 3 — Live Miniature FSTempo Workbench Preview                       */
/* ========================================================================= */

const LiveWorkbenchPreview: React.FC<{
  startHour: number
  endHour: number
}> = ({ startHour, endHour }) => {
  const midHour = Math.round((startHour + endHour) / 2)
  const fmt = (h: number) => `${String(h).padStart(2, '0')}:00`

  return (
    <div className="apple-glass rounded-[22px] overflow-hidden select-none">
      {/* Mini desktop title bar */}
      <div className="h-8 px-3.5 bg-[var(--bg-chrome)]/90 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]/80" />
          <span className="ml-2 text-[11px] font-semibold text-[var(--text-secondary)]">
            FSTempo / 今日
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-mono-num font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
          25:00
        </span>
      </div>

      {/* Mini workspace body */}
      <div className="flex h-[290px] bg-[var(--bg-canvas)]">
        {/* Mini sidebar */}
        <div className="w-[82px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] p-2.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            {['今日', '日程', '待办', '专注', '统计'].map((label, i) => (
              <div
                key={label}
                className={`relative h-6 px-2 rounded-[6px] flex items-center text-[11px] font-medium ${
                  i === 0
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-2xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {i === 0 && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-[var(--accent)]" />
                )}
                {label}
              </div>
            ))}
          </div>
          <div className="h-5 rounded-[6px] bg-[var(--bg-subtle)] flex items-center justify-center text-[10px] text-[var(--text-muted)]">
            偏好设置
          </div>
        </div>

        {/* Mini main split */}
        <div className="flex-1 p-3.5 grid grid-cols-[1.15fr_1fr] gap-3 min-w-0">
          {/* Mini timeline reflecting live startHour / endHour */}
          <div className="rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[10.5px] text-[var(--text-muted)] mb-1.5">
              <span className="font-semibold text-[var(--text-primary)]">时间轴</span>
              <span className="font-mono-num text-[var(--accent)] font-medium">
                {fmt(startHour)}–{fmt(endHour)}
              </span>
            </div>
            <div className="flex-1 flex flex-col justify-between text-[10px] font-mono-num text-[var(--text-muted)] relative">
              <div className="flex items-center gap-1.5">
                <span className="w-8 shrink-0">{fmt(startHour)}</span>
                <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
              </div>
              <div className="ml-9 rounded-[7px] px-2 py-1.5 border-l-2 border-[var(--accent)] bg-[var(--accent-soft)]">
                <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                  晨间核心规划
                </div>
                <div className="text-[9.5px] text-[var(--text-secondary)]">深度专注 45m</div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-8 shrink-0">{fmt(midHour)}</span>
                <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
              </div>
              <div className="ml-9 rounded-[7px] px-2 py-1.5 border-l-2 border-[#2A8A74] bg-[#2A8A74]/12">
                <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                  阅读与笔记整理
                </div>
                <div className="text-[9.5px] text-[var(--text-secondary)]">已绑定待办</div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-8 shrink-0">{fmt(endHour)}</span>
                <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
              </div>
            </div>
          </div>

          {/* Mini today tasks & focus card */}
          <div className="flex flex-col justify-between gap-2.5 min-w-0">
            <div className="rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 flex-1 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-[var(--text-primary)]">今日待办</span>
                <span className="font-mono-num text-[10px] text-[var(--accent)] font-semibold">
                  2/3
                </span>
              </div>
              <div className="h-[3.5px] rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div className="h-full w-2/3 rounded-full bg-[var(--accent)]" />
              </div>
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)] line-through">
                  <span className="w-3 h-3 rounded-full bg-[#2E9E6F] text-white inline-flex items-center justify-center shrink-0">
                    <Check className="w-2 h-2 stroke-[3]" />
                  </span>
                  <span className="truncate">整理今日计划</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-primary)] font-medium">
                  <span className="w-3 h-3 rounded-full border border-[var(--accent)] shrink-0" />
                  <span className="truncate">开始第一次专注</span>
                </div>
              </div>
            </div>

            <div className="rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[10px] text-[var(--text-muted)]">专注计时</div>
                <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                  自由专注
                </div>
              </div>
              <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                <Play className="w-3 h-3 fill-current ml-0.5" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* 5. Main 4-Act Fullscreen Apple Dynamic Welcome & Onboarding               */
/* ========================================================================= */

export const WelcomeOnboarding: React.FC = () => {
  const {
    showOnboarding,
    onboardingCompleted,
    completeOnboarding,
    theme,
    setTheme,
    preferences,
    updatePreferences,
  } = useApp()

  const [act, setAct] = useState(0)
  const [direction, setDirection] = useState(1)
  const [tourScene, setTourScene] = useState<TourSceneId>('timeline')
  const [finishing, setFinishing] = useState(false)

  // Reset to Act 1 every time onboarding opens
  useEffect(() => {
    if (showOnboarding) {
      setAct(0)
      setDirection(1)
      setTourScene('timeline')
      setFinishing(false)
    }
  }, [showOnboarding])

  const goToAct = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_ACTS - 1, next))
      if (clamped === act) return
      setDirection(clamped > act ? 1 : -1)
      setAct(clamped)
    },
    [act],
  )

  const handleEnterWorkspace = useCallback(async () => {
    if (finishing) return
    setFinishing(true)
    if (preferences.soundVolume > 0) {
      playFocusChime('soft', Math.min(60, preferences.soundVolume))
    }
    try {
      // First run: start cleanly blank while preserving all Act 3 customizations.
      // Replay from Settings -> About: strictly protect existing data!
      await completeOnboarding({ startBlank: !onboardingCompleted })
    } finally {
      setFinishing(false)
    }
  }, [finishing, preferences.soundVolume, completeOnboarding, onboardingCompleted])

  // Keyboard navigation across acts
  useEffect(() => {
    if (!showOnboarding) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (act < TOTAL_ACTS - 1) goToAct(act + 1)
      } else if (e.key === 'ArrowLeft') {
        if (act > 0) goToAct(act - 1)
      } else if (e.key === 'Escape' && onboardingCompleted) {
        void handleEnterWorkspace()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showOnboarding, act, goToAct, onboardingCompleted, handleEnterWorkspace])

  const currentTourMeta = TOUR_SCENES.find((s) => s.id === tourScene) ?? TOUR_SCENES[0]
  const currentAccentLabel =
    ACCENT_CHOICES.find((a) => a.id === preferences.accentPreset)?.label ?? '经典靛蓝'
  const currentFontLabel =
    FONT_CHOICES.find((f) => f.id === preferences.fontFamily)?.label ?? '现代黑体'
  const currentRangeLabel = `${String(preferences.timelineStartHour).padStart(2, '0')}:00–${String(
    preferences.timelineEndHour,
  ).padStart(2, '0')}:00`

  return (
    <AnimatePresence>
      {showOnboarding && (
        <motion.div
          key="apple-welcome-canvas"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.03,
            transition: { duration: 0.42, ease: EASE_SPRING_OUT },
          }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-x-0 top-[36px] bottom-0 z-50 flex flex-col overflow-hidden select-none"
        >
          {/* Fullscreen Apple Silk Aurora + Waveform Backdrop */}
          <AppleSilkBackdrop
            act={act}
            theme={theme}
            accentPreset={preferences.accentPreset}
          />

          {/* Top Floating Minimal Bar */}
          <header className="relative z-20 shrink-0 h-16 px-8 flex items-center justify-between">
            {/* Left subtle wordmark (hidden on Act 1 so opening stage stays pure) */}
            <div className="w-[140px]">
              <AnimatePresence>
                {act > 0 && (
                  <motion.button
                    key="top-brand"
                    type="button"
                    onClick={() => goToAct(0)}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={SPRING_SNAPPY}
                    className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                    <span className="brand-wordmark tracking-tight">FSTempo</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Center floating step indicator pill */}
            <div className="apple-glass-pill inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full">
              {Array.from({ length: TOTAL_ACTS }).map((_, i) => {
                const active = i === act
                const passed = i < act
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goToAct(i)}
                    aria-label={`第 ${i + 1} 幕`}
                    className="relative h-2 flex items-center justify-center cursor-pointer px-0.5"
                  >
                    <motion.span
                      layout
                      transition={SPRING_SNAPPY}
                      className={`block h-[6px] rounded-full transition-colors ${
                        active
                          ? 'w-7 bg-[var(--accent)]'
                          : passed
                            ? 'w-2 bg-[var(--accent)]/45 hover:bg-[var(--accent)]/75'
                            : 'w-2 bg-[var(--text-muted)]/30 hover:bg-[var(--text-muted)]/55'
                      }`}
                    />
                  </button>
                )
              })}
            </div>

            {/* Right skip / return action */}
            <div className="w-[140px] flex justify-end">
              <button
                type="button"
                disabled={finishing}
                onClick={() => void handleEnterWorkspace()}
                className="h-8 px-3.5 rounded-full text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.045] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                {onboardingCompleted ? '返回工作台' : '跳过'}
              </button>
            </div>
          </header>

          {/* Center Fullscreen Choreographed Stage */}
          <main className="relative z-10 flex-1 flex items-center justify-center px-8 py-4 min-h-0 overflow-hidden">
            <AnimatePresence mode="wait" custom={direction}>
              {/* =========================================================== */}
              {/* ACT 1: APPLE "HELLO" CALLIGRAPHY PULSE RIBBON OPENING       */}
              {/* =========================================================== */}
              {act === 0 && (
                <motion.section
                  key="act-0"
                  custom={direction}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    y: -18,
                    scale: 0.985,
                    transition: { duration: 0.24, ease: 'easeIn' },
                  }}
                  transition={{ duration: 0.45, ease: EASE_SPRING_OUT }}
                  className="relative w-full max-w-[840px] flex flex-col items-center text-center"
                >
                  {/* Full-width single-stroke calligraphy pulse ribbon sweeping behind emblem */}
                  <div className="relative w-full flex items-center justify-center mb-7">
                    <svg
                      viewBox="0 0 840 150"
                      fill="none"
                      className="pointer-events-none absolute w-full max-w-[760px] h-[140px]"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="hero-pulse-grad" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
                          <stop offset="22%" stopColor="var(--accent)" stopOpacity="0.35" />
                          <stop offset="50%" stopColor="var(--accent)" stopOpacity="0.88" />
                          <stop offset="78%" stopColor="var(--accent)" stopOpacity="0.35" />
                          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      {/* Soft luminous glow stroke */}
                      <motion.path
                        d="M20 75 C 120 75, 195 75, 255 75 C 295 75, 316 42, 338 42 C 362 42, 376 116, 400 116 C 424 116, 440 22, 464 22 C 488 22, 504 108, 526 108 C 548 108, 566 64, 598 75 C 655 75, 730 75, 820 75"
                        stroke="url(#hero-pulse-grad)"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.22"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 1.2, ease: EASE_SPRING_OUT }}
                      />
                      {/* Crisp core pulse stroke */}
                      <motion.path
                        d="M20 75 C 120 75, 195 75, 255 75 C 295 75, 316 42, 338 42 C 362 42, 376 116, 400 116 C 424 116, 440 22, 464 22 C 488 22, 504 108, 526 108 C 548 108, 566 64, 598 75 C 655 75, 730 75, 820 75"
                        stroke="url(#hero-pulse-grad)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 1.15, ease: EASE_SPRING_OUT }}
                      />
                    </svg>

                    <KineticPulseEmblem size="lg" animateDraw />
                  </div>

                  {/* Kinetic Letter-by-Letter Wordmark */}
                  <div
                    className="brand-wordmark text-[26px] leading-none flex items-baseline justify-center"
                    aria-label="FSTempo"
                  >
                    {WORDMARK_CHARS.map((item, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.45,
                          delay: 0.55 + idx * 0.045,
                          ease: EASE_SPRING_OUT,
                        }}
                        className={
                          item.bold
                            ? 'font-bold tracking-[-0.04em] text-[var(--text-primary)]'
                            : item.accent
                              ? 'font-semibold tracking-[-0.02em] text-[var(--accent)]'
                              : 'font-semibold tracking-[-0.02em] text-[var(--text-primary)]'
                        }
                      >
                        {item.ch}
                      </motion.span>
                    ))}
                  </div>

                  {/* Apple-scale Editorial Display Headline */}
                  <motion.h1
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.85, ease: EASE_SPRING_OUT }}
                    className="mt-5 text-[38px] md:text-[46px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] leading-[1.18]"
                  >
                    把时间，留给真正重要的事
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 1.0, ease: EASE_SPRING_OUT }}
                    className="mt-4 text-[15.5px] text-[var(--text-secondary)] leading-[1.8] max-w-[440px]"
                  >
                    理清今天的步调，安静专注，从容收尾。
                    <br />
                    按自己的节奏，过好每一天。
                  </motion.p>

                  {/* Single Sculptural Primary CTA */}
                  <motion.div
                    initial={{ opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.5, delay: 1.15, ease: EASE_SPRING_OUT }}
                    className="mt-9"
                  >
                    <button
                      type="button"
                      onClick={() => goToAct(1)}
                      className="group relative overflow-hidden ob-btn-sheen inline-flex items-center gap-2.5 h-12 px-8 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[15px] font-medium shadow-[0_12px_32px_rgba(32,58,130,0.32)] hover:shadow-[0_16px_38px_rgba(32,58,130,0.40)] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer"
                    >
                      <span>开始使用</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </motion.div>
                </motion.section>
              )}

              {/* =========================================================== */}
              {/* ACT 2: APPLE KEYNOTE SINGLE-FOCUS INTERACTIVE STAGE         */}
              {/* =========================================================== */}
              {act === 1 && (
                <motion.section
                  key="act-1"
                  custom={direction}
                  initial={{ opacity: 0, x: direction > 0 ? 40 : -40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: direction > 0 ? -36 : 36,
                    transition: { duration: 0.22, ease: 'easeIn' },
                  }}
                  transition={SPRING_FLUID}
                  className="w-full max-w-[880px] flex flex-col items-center"
                >
                  <div className="text-center mb-7">
                    <h2 className="text-[30px] md:text-[34px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
                      顺手，就是最好的节奏
                    </h2>
                    <p className="mt-2 text-[14.5px] text-[var(--text-secondary)]">
                      日程、待办、专注与统计，在一个安静的空间里自然相连
                    </p>
                  </div>

                  {/* Single-Focus Liquid Glass Showcase */}
                  <div className="apple-glass w-full rounded-[28px] p-7 md:p-8 min-h-[328px] flex items-stretch">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={tourScene}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }}
                        transition={SPRING_FLUID}
                        className="w-full grid grid-cols-1 md:grid-cols-[0.95fr_1.15fr] gap-8 items-center"
                      >
                        {/* Left Editorial Description */}
                        <div className="flex flex-col items-start text-left">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-medium">
                            <currentTourMeta.Icon className="w-3.5 h-3.5" />
                            {currentTourMeta.eyebrow}
                          </span>
                          <h3 className="mt-4 text-[26px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-snug">
                            {currentTourMeta.title}
                          </h3>
                          <p className="mt-3 text-[14px] text-[var(--text-secondary)] leading-[1.78]">
                            {currentTourMeta.desc}
                          </p>
                          <div className="mt-5 inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] font-medium">
                            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>{currentTourMeta.featureLine}</span>
                          </div>
                        </div>

                        {/* Right Live Interactive Demo Widget */}
                        <div className="h-[256px] w-full">
                          {tourScene === 'timeline' && <InteractiveTimelineDemo />}
                          {tourScene === 'tasks' && <InteractiveTasksDemo />}
                          {tourScene === 'focus' && <InteractiveFocusDemo />}
                          {tourScene === 'insights' && <InteractiveInsightsDemo />}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Bottom 4 Fluid Capsule Tabs */}
                  <div className="mt-6 apple-glass-pill inline-flex items-center p-1.5 rounded-full gap-1">
                    {TOUR_SCENES.map(({ id, label, Icon }) => {
                      const active = tourScene === id
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTourScene(id)}
                          className={`relative inline-flex items-center gap-2 h-9 px-4 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="ob-tour-active-pill"
                              transition={SPRING_SNAPPY}
                              className="pointer-events-none absolute inset-0 rounded-full bg-[var(--bg-surface)] shadow-[0_2px_10px_rgba(15,23,42,0.09)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.4)]"
                            />
                          )}
                          <Icon className="relative z-10 w-3.5 h-3.5" />
                          <span className="relative z-10">{label}</span>
                        </button>
                      )
                    })}
                  </div>
                </motion.section>
              )}

              {/* =========================================================== */}
              {/* ACT 3: LEFT CONTROLS + RIGHT LIVE MINI WORKBENCH PREVIEW    */}
              {/* =========================================================== */}
              {act === 2 && (
                <motion.section
                  key="act-2"
                  custom={direction}
                  initial={{ opacity: 0, x: direction > 0 ? 40 : -40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: direction > 0 ? -36 : 36,
                    transition: { duration: 0.22, ease: 'easeIn' },
                  }}
                  transition={SPRING_FLUID}
                  className="w-full max-w-[980px] flex flex-col items-center"
                >
                  <div className="text-center mb-6">
                    <h2 className="text-[30px] md:text-[34px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
                      调成你最舒服的样子
                    </h2>
                    <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
                      挑一个合眼缘的外观与作息，之后随时可在偏好设置中更改
                    </p>
                  </div>

                  <div className="w-full grid grid-cols-1 lg:grid-cols-[0.96fr_1.08fr] gap-7 items-center">
                    {/* Left Control Panel */}
                    <div className="space-y-4">
                      {/* 1. Light / Dark with View Transitions Circular Ripple */}
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={(e) => setTheme('light', { x: e.clientX, y: e.clientY })}
                          className={`apple-glass-pill p-3.5 rounded-[16px] text-left flex items-center justify-between transition-all cursor-pointer ${
                            theme === 'light'
                              ? 'ring-2 ring-[var(--accent)] bg-[var(--bg-surface)]/92'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-white border border-black/10 text-[#E08A1E] flex items-center justify-center shadow-xs">
                              <SunMedium className="w-4 h-4" />
                            </span>
                            <div>
                              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                                浅色纸白
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">清澈柔和</div>
                            </div>
                          </div>
                          {theme === 'light' && (
                            <span className="w-4.5 h-4.5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => setTheme('dark', { x: e.clientX, y: e.clientY })}
                          className={`apple-glass-pill p-3.5 rounded-[16px] text-left flex items-center justify-between transition-all cursor-pointer ${
                            theme === 'dark'
                              ? 'ring-2 ring-[var(--accent)] bg-[var(--bg-surface)]/92'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-[#1C202A] border border-white/15 text-[#9DB9FF] flex items-center justify-center shadow-xs">
                              <Moon className="w-4 h-4" />
                            </span>
                            <div>
                              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                                深色暗夜
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">静谧护眼</div>
                            </div>
                          </div>
                          {theme === 'dark' && (
                            <span className="w-4.5 h-4.5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      </div>

                      {/* 2. Accent Color Swatches */}
                      <div className="apple-glass-pill px-4 py-3.5 rounded-[16px] flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                            主题强调色
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {currentAccentLabel}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {ACCENT_CHOICES.map((opt) => {
                            const active = preferences.accentPreset === opt.id
                            const color = theme === 'dark' ? opt.dark : opt.light
                            return (
                              <motion.button
                                key={opt.id}
                                type="button"
                                title={opt.label}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => updatePreferences({ accentPreset: opt.id })}
                                style={{ backgroundColor: color }}
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-white transition-all cursor-pointer ${
                                  active
                                    ? 'scale-112 ring-2 ring-offset-2 ring-[var(--accent)] dark:ring-offset-[#181C26]'
                                    : 'opacity-80 hover:opacity-100 hover:scale-105'
                                }`}
                              >
                                {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </motion.button>
                            )
                          })}
                        </div>
                      </div>

                      {/* 3. Global Font Family */}
                      <div className="space-y-1.5">
                        <div className="text-[12px] font-medium text-[var(--text-secondary)] px-1">
                          全局字体风格
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {FONT_CHOICES.map((f) => {
                            const active = preferences.fontFamily === f.id
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => updatePreferences({ fontFamily: f.id })}
                                className={`apple-glass-pill px-2.5 py-2.5 rounded-[13px] text-center transition-all cursor-pointer ${
                                  active
                                    ? 'ring-2 ring-[var(--accent)] bg-[var(--bg-surface)]/92'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              >
                                <div
                                  style={{ fontFamily: f.family }}
                                  className="text-[13px] font-semibold text-[var(--text-primary)]"
                                >
                                  {f.label}
                                </div>
                                <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                                  {f.tag}
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* 4. Timeline Hours Preset */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] px-1">
                          <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                          每日常用时段
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {TIMELINE_PRESETS.map((p) => {
                            const active =
                              preferences.timelineStartHour === p.start &&
                              preferences.timelineEndHour === p.end
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() =>
                                  updatePreferences({
                                    timelineStartHour: p.start,
                                    timelineEndHour: p.end,
                                  })
                                }
                                className={`apple-glass-pill px-3 py-2.5 rounded-[13px] text-left transition-all cursor-pointer ${
                                  active
                                    ? 'ring-2 ring-[var(--accent)] bg-[var(--bg-surface)]/92'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              >
                                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                                  {p.label}
                                </div>
                                <div className="text-[11px] font-mono-num text-[var(--text-muted)] mt-0.5">
                                  {p.range}
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Right Live Mini FSTempo Workbench */}
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: 0.08, ease: EASE_SPRING_OUT }}
                    >
                      <LiveWorkbenchPreview
                        startHour={preferences.timelineStartHour}
                        endHour={preferences.timelineEndHour}
                      />
                    </motion.div>
                  </div>
                </motion.section>
              )}

              {/* =========================================================== */}
              {/* ACT 4: READY FINALE — PURE BLANK START & REPLAY PROTECTION  */}
              {/* =========================================================== */}
              {act === 3 && (
                <motion.section
                  key="act-3"
                  custom={direction}
                  initial={{ opacity: 0, scale: 0.96, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
                  transition={SPRING_FLUID}
                  className="w-full max-w-[640px] flex flex-col items-center text-center"
                >
                  {/* Concentric serenity halo around brand emblem */}
                  <div className="relative flex items-center justify-center mb-8">
                    <motion.span
                      animate={{ scale: [1, 1.48], opacity: [0.35, 0] }}
                      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeOut' }}
                      className="pointer-events-none absolute w-[112px] h-[112px] rounded-full border border-[var(--accent)]/45"
                    />
                    <motion.span
                      animate={{ scale: [1, 1.85], opacity: [0.22, 0] }}
                      transition={{
                        duration: 3.2,
                        delay: 1.1,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                      className="pointer-events-none absolute w-[112px] h-[112px] rounded-full border border-[var(--accent)]/30"
                    />
                    <KineticPulseEmblem size="md" animateDraw={false} />
                  </div>

                  <motion.h2
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: EASE_SPRING_OUT }}
                    className="text-[34px] md:text-[38px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] leading-tight"
                  >
                    一切就绪，开始今天吧
                  </motion.h2>

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.16, ease: EASE_SPRING_OUT }}
                    className="mt-3.5 text-[15px] text-[var(--text-secondary)] leading-[1.78] max-w-[440px]"
                  >
                    {onboardingCompleted
                      ? '你的偏好已同步更新，所有现有日程、待办与专注记录均完好保留。'
                      : '无需注册账号，所有记录仅保存在你的电脑里。现在，写下今天的第一件事。'}
                  </motion.p>

                  {/* Subtle glass summary strip of current customizations */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.22, ease: EASE_SPRING_OUT }}
                    className="mt-6 flex flex-wrap items-center justify-center gap-2"
                  >
                    {[
                      theme === 'dark' ? '深色暗夜' : '浅色纸白',
                      currentAccentLabel,
                      currentFontLabel,
                      currentRangeLabel,
                    ].map((chip) => (
                      <span
                        key={chip}
                        className="apple-glass-pill px-3.5 py-1.5 rounded-full text-[12px] font-medium text-[var(--text-secondary)]"
                      >
                        {chip}
                      </span>
                    ))}
                  </motion.div>

                  {/* Single Primary Sculptural CTA */}
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.45, delay: 0.3, ease: EASE_SPRING_OUT }}
                    className="mt-9"
                  >
                    <button
                      type="button"
                      disabled={finishing}
                      onClick={() => void handleEnterWorkspace()}
                      className="group relative overflow-hidden ob-btn-sheen inline-flex items-center gap-2.5 h-12 px-9 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[15px] font-medium shadow-[0_14px_36px_rgba(32,58,130,0.34)] hover:shadow-[0_18px_42px_rgba(32,58,130,0.42)] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-65"
                    >
                      <span>
                        {finishing
                          ? '正在进入...'
                          : onboardingCompleted
                            ? '返回工作台'
                            : '进入 FSTempo'}
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </motion.div>
                </motion.section>
              )}
            </AnimatePresence>
          </main>

          {/* Bottom Floating Step Navigation (Acts 2, 3, 4) */}
          <footer className="relative z-20 shrink-0 h-20 px-8 flex items-center justify-between">
            <div className="w-[140px]">
              <AnimatePresence>
                {act > 0 && (
                  <motion.button
                    key="btn-prev"
                    type="button"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => goToAct(act - 1)}
                    className="apple-glass-pill inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>上一步</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div />

            <div className="w-[140px] flex justify-end">
              <AnimatePresence>
                {act > 0 && act < TOTAL_ACTS - 1 && (
                  <motion.button
                    key="btn-next"
                    type="button"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => goToAct(act + 1)}
                    className="group inline-flex items-center gap-2 h-10 px-6 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13.5px] font-medium shadow-[0_8px_24px_rgba(32,58,130,0.28)] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>下一步</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
