import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarDays,
  CheckSquare,
  SunMedium,
  Moon,
  Settings,
  Timer,
  BarChart3,
  CalendarCheck2,
  Minus,
  Square,
  X,
  Inbox,
} from 'lucide-react'
import { useApp, useFocusTimer } from '../store/AppContext'
import { NavSection } from '../types'
import { BrandLogo, BrandWordmark } from './Icons'
import { desktopWindow } from '../api/client'
import { SPRING_SNAPPY } from '../utils/motion'

const NAV_ITEMS: { id: NavSection; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'today', label: '今日', Icon: CalendarCheck2 },
  { id: 'calendar', label: '日程', Icon: CalendarDays },
  { id: 'tasks', label: '待办', Icon: CheckSquare },
  { id: 'focus', label: '专注', Icon: Timer },
  { id: 'insights', label: '统计', Icon: BarChart3 },
]

/**
 * Isolated subscriber so 1s focus ticks only re-render this micro pill, never the whole titlebar.
 */
const TitleBarFocusPill: React.FC = () => {
  const { setShowFloatingCapsule, showFloatingCapsule } = useApp()
  const focus = useFocusTimer()

  const secs = focus.mode === 'countup' ? focus.elapsedSeconds : focus.secondsLeft
  const mm = String(Math.floor(secs / 60)).padStart(2, '0')
  const ss = String(secs % 60).padStart(2, '0')

  return (
    <AnimatePresence>
      {focus.isRunning && (
        <motion.button
          key="titlebar-focus-pill"
          type="button"
          initial={{ opacity: 0, scale: 0.9, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -4 }}
          transition={SPRING_SNAPPY}
          onClick={() => setShowFloatingCapsule(!showFloatingCapsule)}
          className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11.5px] font-medium text-[var(--accent)] hover:brightness-95 transition-colors cursor-pointer"
          title="打开专注悬浮窗"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
          <span className="max-w-[140px] truncate">{focus.linkedTitle || '自由专注'}</span>
          <span className="font-mono-num font-semibold">
            {mm}:{ss}
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

/**
 * Isolated dot subscriber for the Sidebar's Focus nav item.
 */
const SidebarFocusDot: React.FC = () => {
  const focus = useFocusTimer()
  return (
    <AnimatePresence>
      {focus.isRunning && (
        <motion.span
          key="sidebar-focus-dot"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={SPRING_SNAPPY}
          className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse"
        />
      )}
    </AnimatePresence>
  )
}

export const DesktopTitleBar: React.FC = () => {
  const { activeNav, setZenMode } = useApp()

  const navTitleMap: Record<NavSection, string> = {
    today: '今日',
    calendar: '日程',
    tasks: '待办',
    focus: '专注',
    insights: '统计',
  }

  const handleDragMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('button, input, a')) return
    if (e.detail === 1) {
      desktopWindow.startDrag()
    }
  }

  const handleDragDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button, input, a')) return
    desktopWindow.maximize()
  }

  return (
    <header
      onMouseDown={handleDragMouseDown}
      onDoubleClick={handleDragDoubleClick}
      className="h-[36px] shrink-0 flex items-center justify-between px-3 bg-[var(--bg-chrome)] border-b border-[var(--border-subtle)] select-none"
    >
      {/* Left app title */}
      <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-[6px] bg-white border border-[#182238]/12 shadow-[0_1px_2px_rgba(16,24,40,0.06)] text-[#1C2028]">
          <BrandLogo className="w-4 h-4" inheritColor />
        </span>
        <span className="font-semibold text-[var(--text-primary)] tracking-tight">FSTempo</span>
        <span className="text-[var(--text-muted)]">/</span>
        <span className="text-[var(--text-secondary)]">{navTitleMap[activeNav]}</span>
      </div>

      {/* Center live focus micro-status pill when running */}
      <div className="flex items-center gap-2">
        <TitleBarFocusPill />
      </div>

      {/* Right native Windows desktop controls */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => setZenMode(true)}
          className="h-6 px-2 mr-1 rounded-[5px] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          title="进入全屏沉浸专注"
        >
          沉浸
        </button>
        <button
          type="button"
          className="w-8 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="最小化"
          onClick={() => desktopWindow.minimize()}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className="w-8 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="最大化 / 还原"
          onClick={() => desktopWindow.maximize()}
        >
          <Square className="w-2.5 h-2.5" />
        </button>
        <button
          type="button"
          className="w-8 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[#D9534F] hover:text-white transition-colors cursor-pointer"
          title="关闭到托盘"
          onClick={() => desktopWindow.close()}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  )
}

export const Sidebar: React.FC = () => {
  const {
    todayStr,
    activeNav,
    setActiveNav,
    theme,
    setTheme,
    setShowSettings,
    tasks,
    setShowYesterdayTriage,
  } = useApp()

  const todayActiveCount = tasks.filter(
    (t) => !t.deleted && !t.completed && t.plannedDate === todayStr,
  ).length
  const yesterdayPendingCount = tasks.filter(
    (t) => !t.deleted && !t.completed && t.plannedDate !== null && t.plannedDate < todayStr,
  ).length

  const handleThemeSwitch = (next: 'light' | 'dark', e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setTheme(next, {
      x: e.clientX || rect.left + rect.width / 2,
      y: e.clientY || rect.top + rect.height / 2,
    })
  }

  return (
    <aside className="w-[188px] shrink-0 flex flex-col justify-between bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] px-3 py-4 select-none">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-2.5 px-2.5 mb-6">
          <div className="w-8 h-8 rounded-[9px] bg-white border border-[#182238]/12 shadow-[0_1px_3px_rgba(16,24,40,0.08)] flex items-center justify-center shrink-0 text-[#1C2028]">
            <BrandLogo className="w-6 h-6" inheritColor />
          </div>
          <BrandWordmark size="md" />
        </div>

        {/* Navigation Links with Fluid Shared-Layout Active Indicator */}
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeNav === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveNav(id)}
                className={`group relative w-full flex items-center justify-between h-9 px-3 rounded-[9px] text-[13.5px] font-medium transition-colors duration-150 cursor-pointer focus-ring ${
                  active
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/80 hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-nav-active-bg"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[9px] bg-[var(--bg-surface)] shadow-[0_1px_2px_rgba(16,24,40,0.06),0_0_0_1px_var(--border-subtle)]"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebar-nav-active-bar"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent)] z-10"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5">
                  <Icon
                    className={`w-[17px] h-[17px] transition-colors ${
                      active
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {id === 'today' && todayActiveCount > 0 && (
                  <span
                    className={`relative z-10 text-[11px] font-mono-num px-1.5 py-[1px] rounded-full transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {todayActiveCount}
                  </span>
                )}
                {id === 'focus' && (
                  <span className="relative z-10 inline-flex items-center">
                    <SidebarFocusDot />
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Yesterday unfinished triage nudge card */}
        <AnimatePresence>
          {yesterdayPendingCount > 0 && (
            <motion.button
              key="yesterday-nudge"
              type="button"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={() => setShowYesterdayTriage(true)}
              className="mt-5 w-full text-left p-2.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--accent)]">
                  <Inbox className="w-3.5 h-3.5" />
                  昨日遗留整理
                </span>
                <span className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                  {yesterdayPendingCount}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed group-hover:text-[var(--text-secondary)]">
                顺延至今日或归档处理
              </p>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom fixed utilities */}
      <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
        {/* Refined Light / Dark dual pill switcher with View Transitions ripple & spring thumb */}
        <div className="relative flex items-center p-1 rounded-[9px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={(e) => handleThemeSwitch('light', e)}
            className={`relative z-10 flex-1 flex items-center justify-center gap-1.5 h-7 rounded-[6.5px] text-[12px] font-medium transition-colors duration-200 cursor-pointer ${
              theme === 'light'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {theme === 'light' && (
              <motion.span
                layoutId="sidebar-theme-thumb"
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6.5px] bg-[var(--bg-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
              />
            )}
            <SunMedium className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">浅色</span>
          </button>
          <button
            type="button"
            onClick={(e) => handleThemeSwitch('dark', e)}
            className={`relative z-10 flex-1 flex items-center justify-center gap-1.5 h-7 rounded-[6.5px] text-[12px] font-medium transition-colors duration-200 cursor-pointer ${
              theme === 'dark'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {theme === 'dark' && (
              <motion.span
                layoutId="sidebar-theme-thumb"
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6.5px] bg-[var(--bg-surface)] shadow-[0_1px_3px_rgba(0,0,0,0.3)]"
              />
            )}
            <Moon className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">深色</span>
          </button>
        </div>

        {/* Settings button */}
        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className="w-full flex items-center gap-2.5 h-8 px-2.5 rounded-[8px] text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[var(--text-muted)]" />
          <span>偏好设置</span>
        </button>
      </div>
    </aside>
  )
}
