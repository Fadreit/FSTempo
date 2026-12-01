import React from 'react'
import {
  BookOpen,
  ClipboardCheck,
  Footprints,
  Target,
  Coffee,
  Plane,
  Music,
  Code2,
  Heart,
  Trophy,
  Sparkles,
  Stethoscope,
} from 'lucide-react'
import { DateMicroIconId } from '../types'

/**
 * Exact FSTempo organic hand-drawn waveform pulse brand mark.
 * Adapts cleanly to dark charcoal (#1D222E) in Light Mode and crisp icy white (#EEF4FF) in Dark Mode,
 * or inherits `currentColor` when `inheritColor` is set.
 */
export const BrandLogo: React.FC<{
  className?: string
  inheritColor?: boolean
}> = ({ className = 'w-5 h-5', inheritColor = false }) => (
  <svg
    viewBox="0 0 100 100"
    fill="none"
    className={`${inheritColor ? '' : 'text-[#1D222E] dark:text-[#EEF4FF]'} ${className}`}
    aria-label="FSTempo"
  >
    {/* Far-left short vertical dot */}
    <path
      d="M14 47.5 L14 53.5"
      stroke="currentColor"
      strokeOpacity="0.82"
      strokeWidth="6.2"
      strokeLinecap="round"
    />
    {/* Left short vertical bar */}
    <path
      d="M23.5 40.5 L22.8 59.5"
      stroke="currentColor"
      strokeOpacity="0.88"
      strokeWidth="6.2"
      strokeLinecap="round"
    />
    {/* Main continuous flowing pulse wave: peak-left -> trough -> tallest peak -> deepest trough -> right peak -> tail */}
    <path
      d="M32.5 36 C32.7 38.9 33.1 68.9 34.5 67.5 C35.9 66.1 45.3 20.5 47.2 21.5 C49.1 22.5 53.3 77.3 55 78.5 C56.7 79.7 63.9 36 65.5 34.5 C67.1 33 71.4 60.3 72 63"
      stroke="currentColor"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Right short vertical bar */}
    <path
      d="M76.8 42 L77.6 57"
      stroke="currentColor"
      strokeOpacity="0.88"
      strokeWidth="6.2"
      strokeLinecap="round"
    />
    {/* Far-right short vertical dot */}
    <path
      d="M86 48 L86 53"
      stroke="currentColor"
      strokeOpacity="0.82"
      strokeWidth="6.2"
      strokeLinecap="round"
    />
  </svg>
)

/** Alias kept for compatibility */
export const BrandWaveIcon = BrandLogo

/**
 * Refined geometric FSTempo wordmark matching the custom waveform mark.
 */
export const BrandWordmark: React.FC<{
  size?: 'sm' | 'md' | 'lg'
  className?: string
}> = ({ size = 'md', className = '' }) => {
  const sizeCls =
    size === 'sm'
      ? 'text-[14px]'
      : size === 'lg'
        ? 'text-[27px]'
        : 'text-[18.5px]'
  return (
    <span
      className={`brand-wordmark inline-flex items-baseline select-none leading-none ${sizeCls} ${className}`}
      aria-label="FSTempo"
    >
      <span className="font-bold tracking-[-0.045em] text-[var(--text-primary)]">FS</span>
      <span className="font-semibold tracking-[-0.02em] bg-gradient-to-r from-[var(--text-primary)] via-[var(--text-primary)] to-[var(--accent)] bg-clip-text text-transparent">
        Tempo
      </span>
    </span>
  )
}

export const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
)

/**
 * Built-in minimal vector holiday icons (replaces emoji for 元旦/节气/节日)
 */
export const HolidayVectorIcon: React.FC<{
  type: 'firework' | 'snowflake' | 'moon' | 'lantern'
  className?: string
}> = ({ type, className = 'w-3.5 h-3.5' }) => {
  if (type === 'firework') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className={className}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <path d="M10 2.5v3.2M10 14.3v3.2M2.5 10h3.2M14.3 10h3.2" />
        <path d="M4.7 4.7l2.3 2.3M13 13l2.3 2.3M15.3 4.7L13 7M7 13l-2.3 2.3" />
        <circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (type === 'snowflake') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className={className}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <path d="M10 2.5v15M3.5 6.25l13 7.5M16.5 6.25l-13 7.5" />
        <path d="M8.2 4.3L10 6l1.8-1.7M8.2 15.7L10 14l1.8 1.7" />
      </svg>
    )
  }
  if (type === 'moon') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className={className}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <path d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6 6 0 1 0 7.7 7.7Z" />
      </svg>
    )
  }
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="M10 2v2M7 4h6" />
      <rect x="5" y="4" width="10" height="10" rx="5" />
      <path d="M10 14v4M8 16h4" />
    </svg>
  )
}

export const DATE_MICRO_ICON_LIST: {
  id: DateMicroIconId
  label: string
  Icon: React.FC<{ className?: string }>
}[] = [
  { id: 'exam', label: '考试', Icon: ClipboardCheck },
  { id: 'book', label: '学习', Icon: BookOpen },
  { id: 'run', label: '运动', Icon: Footprints },
  { id: 'target', label: '目标', Icon: Target },
  { id: 'code', label: '专业课', Icon: Code2 },
  { id: 'trophy', label: '里程碑', Icon: Trophy },
  { id: 'coffee', label: '休息', Icon: Coffee },
  { id: 'plane', label: '出行', Icon: Plane },
  { id: 'music', label: '放松', Icon: Music },
  { id: 'heart', label: '纪念', Icon: Heart },
  { id: 'stethoscope', label: '健康', Icon: Stethoscope },
  { id: 'sparkles', label: '特别日', Icon: Sparkles },
]

export const DateMicroIcon: React.FC<{
  icon: DateMicroIconId
  className?: string
}> = ({ icon, className = 'w-3.5 h-3.5' }) => {
  const entry = DATE_MICRO_ICON_LIST.find((item) => item.id === icon) ?? DATE_MICRO_ICON_LIST[0]
  const IconComp = entry.Icon
  return <IconComp className={className} />
}
