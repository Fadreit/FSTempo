import React from 'react'

/**
 * Handcrafted minimalist editorial vector illustrations for empty states & About page.
 * Zero emojis, zero bitmaps — adapts cleanly to both Light & Dark themes + custom accent color.
 */

export const EmptyTasksArt: React.FC<{ className?: string }> = ({ className = 'w-28 h-24' }) => (
  <svg viewBox="0 0 140 112" fill="none" className={className} aria-hidden="true">
    {/* Soft paper card stack */}
    <rect
      x="26"
      y="24"
      width="74"
      height="68"
      rx="12"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.16"
      strokeWidth="1.4"
    />
    <rect
      x="34"
      y="18"
      width="74"
      height="68"
      rx="12"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.22"
      strokeWidth="1.4"
    />
    {/* Minimalist list lines */}
    <circle cx="48" cy="37" r="4" stroke="var(--accent)" strokeWidth="1.6" />
    <path d="M58 37H94" stroke="currentColor" strokeOpacity="0.24" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="48" cy="53" r="4" stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.5" />
    <path d="M58 53H86" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="48" cy="69" r="4" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
    <path d="M58 69H78" stroke="currentColor" strokeOpacity="0.14" strokeWidth="2.4" strokeLinecap="round" />
    {/* Graceful paper-plane / checkmark accent */}
    <circle cx="106" cy="24" r="13" fill="var(--accent-soft)" stroke="var(--accent)" strokeOpacity="0.4" strokeWidth="1.3" />
    <path
      d="M101 24.5L104.5 28L111.5 21"
      stroke="var(--accent)"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

export const EmptyInsightsArt: React.FC<{ className?: string }> = ({ className = 'w-32 h-24' }) => (
  <svg viewBox="0 0 160 112" fill="none" className={className} aria-hidden="true">
    {/* Open blank journal pages */}
    <path
      d="M24 26H74C77.5 26 80 28.5 80 32V88C80 85 77.5 83 74 83H24V26Z"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.22"
      strokeWidth="1.4"
    />
    <path
      d="M136 26H86C82.5 26 80 28.5 80 32V88C80 85 82.5 83 86 83H136V26Z"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.22"
      strokeWidth="1.4"
    />
    {/* Subtle baseline dots */}
    <path d="M35 42H67M35 54H60M35 66H52" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" strokeLinecap="round" />
    {/* Delicate waiting trend curve */}
    <path
      d="M93 66C101 66 104 54 111 54C118 54 121 43 128 40"
      stroke="var(--accent)"
      strokeOpacity="0.55"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeDasharray="3 4"
    />
    <circle cx="128" cy="40" r="3.5" fill="var(--accent)" fillOpacity="0.7" />
    {/* Center silk bookmark */}
    <path d="M78 26H82V44L80 41.5L78 44V26Z" fill="var(--accent)" fillOpacity="0.85" />
  </svg>
)

export const EmptyCalendarArt: React.FC<{ className?: string }> = ({ className = 'w-28 h-24' }) => (
  <svg viewBox="0 0 140 112" fill="none" className={className} aria-hidden="true">
    <rect
      x="24"
      y="24"
      width="92"
      height="70"
      rx="13"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.4"
    />
    <path d="M24 44H116" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.3" />
    <path d="M46 17V29M94 17V29" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
    {/* Rising sun / calm arc inside blank day */}
    <path
      d="M46 74H94"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M57 74A13 13 0 0 1 83 74"
      fill="var(--accent-soft)"
      stroke="var(--accent)"
      strokeOpacity="0.75"
      strokeWidth="1.6"
    />
    <path
      d="M70 53V56M55 60L57.5 62M85 60L82.5 62"
      stroke="var(--accent)"
      strokeOpacity="0.55"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
)
