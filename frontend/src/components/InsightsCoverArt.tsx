import React from 'react'

/**
 * Bespoke hand-crafted vector SVG emblems for the FSTempo Insights "Notebook Covers".
 * Zero emojis, zero external bitmaps — pure crisp editorial geometry tuned for both light & dark modes.
 */

export const HeatmapCoverArt: React.FC<{ className?: string }> = ({ className = '' }) => {
  // 5x5 artistic mosaic intensity pattern (0..4)
  const matrix = [
    [0, 1, 2, 1, 0],
    [1, 3, 2, 4, 2],
    [2, 2, 4, 3, 3],
    [1, 4, 3, 4, 2],
    [0, 2, 3, 2, 4],
  ]
  const fills = [
    'currentColor',
    '#8ADCB0',
    '#49C07F',
    '#229756',
    '#146C3B',
  ]
  const opacities = [0.12, 0.72, 0.86, 0.94, 1]

  return (
    <svg
      viewBox="0 0 148 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle architectural frame lines */}
      <rect
        x="14"
        y="12"
        width="96"
        height="96"
        rx="14"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      {/* Precision registration ticks */}
      <path d="M10 26H14M10 94H14M28 8V12M96 8V12" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />

      {/* 5x5 Rounded Mosaic Lattice */}
      {matrix.map((row, r) =>
        row.map((lvl, c) => (
          <rect
            key={`${r}-${c}`}
            x={25 + c * 15.5}
            y={23 + r * 15.5}
            width="11.5"
            height="11.5"
            rx="3"
            fill={fills[lvl]}
            fillOpacity={opacities[lvl]}
          />
        )),
      )}

      {/* Delicate rising streak pulse arc */}
      <path
        d="M95 88C110 88 118 76 122 61C125 49 128 38 136 30"
        stroke="#249D5A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2 4"
      />
      <circle cx="136" cy="30" r="4.5" fill="#249D5A" />
      <circle cx="136" cy="30" r="8.5" stroke="#249D5A" strokeOpacity="0.28" strokeWidth="1.4" />
      {/* Tiny geometric sprout/rhythm diamond */}
      <path
        d="M126 83L131 78L136 83L131 88L126 83Z"
        stroke="#249D5A"
        strokeOpacity="0.55"
        strokeWidth="1.3"
      />
    </svg>
  )
}

export const TrendCoverArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 148 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Subtle coordinate horizon rules */}
    <line x1="14" y1="96" x2="134" y2="96" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="14" y1="68" x2="134" y2="68" stroke="currentColor" strokeOpacity="0.11" strokeWidth="1" strokeDasharray="3 4" />
    <line x1="14" y1="40" x2="134" y2="40" stroke="currentColor" strokeOpacity="0.11" strokeWidth="1" strokeDasharray="3 4" />

    {/* Minimalist translucent column silhouettes */}
    <rect x="22" y="66" width="12" height="30" rx="3.5" fill="#4B74D6" fillOpacity="0.18" />
    <rect x="42" y="52" width="12" height="44" rx="3.5" fill="#4B74D6" fillOpacity="0.26" />
    <rect x="62" y="60" width="12" height="36" rx="3.5" fill="#4B74D6" fillOpacity="0.22" />
    <rect x="82" y="38" width="12" height="58" rx="3.5" fill="#4B74D6" fillOpacity="0.34" />
    <rect x="102" y="47" width="12" height="49" rx="3.5" fill="#4B74D6" fillOpacity="0.28" />
    <rect x="122" y="26" width="12" height="70" rx="3.5" fill="#4B74D6" fillOpacity="0.45" />

    {/* Smooth spline flow curve */}
    <path
      d="M28 62C37 56 41 44 48 44C56 44 60 54 68 53C77 52 80 31 88 31C96 31 100 41 108 39C116 37 121 24 128 20"
      stroke="#3B62C4"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Chronometer dial arc behind peak */}
    <path
      d="M111 16A20 20 0 0 1 139 36"
      stroke="#5E84E8"
      strokeOpacity="0.35"
      strokeWidth="1.3"
      strokeLinecap="round"
    />

    {/* Key nodal peaks */}
    <circle cx="48" cy="44" r="3" fill="#FFFFFF" stroke="#3B62C4" strokeWidth="2" />
    <circle cx="88" cy="31" r="3.5" fill="#FFFFFF" stroke="#3B62C4" strokeWidth="2" />
    <circle cx="128" cy="20" r="4.5" fill="#3B62C4" />
    <circle cx="128" cy="20" r="8.5" stroke="#3B62C4" strokeOpacity="0.26" strokeWidth="1.4" />
  </svg>
)

export const DistributionCoverArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 148 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer precision compass ring */}
    <circle cx="64" cy="60" r="46" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1.1" strokeDasharray="2 4" />
    {/* Cardinal compass ticks */}
    <path d="M64 10V15M64 105V110M14 60H19M109 60H114" stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.2" strokeLinecap="round" />

    {/* Segmented orbital arcs (Architectural Donut) */}
    <circle
      cx="64"
      cy="60"
      r="33"
      stroke="#7C58CC"
      strokeWidth="9"
      strokeDasharray="86 210"
      strokeDashoffset="0"
      strokeLinecap="round"
      transform="rotate(-90 64 60)"
    />
    <circle
      cx="64"
      cy="60"
      r="33"
      stroke="#3B62C4"
      strokeWidth="9"
      strokeDasharray="54 210"
      strokeDashoffset="-98"
      strokeLinecap="round"
      transform="rotate(-90 64 60)"
    />
    <circle
      cx="64"
      cy="60"
      r="33"
      stroke="#2A8A74"
      strokeWidth="9"
      strokeDasharray="34 210"
      strokeDashoffset="-164"
      strokeLinecap="round"
      transform="rotate(-90 64 60)"
    />

    {/* Inner geometric core */}
    <circle cx="64" cy="60" r="17" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.2" />
    <circle cx="64" cy="60" r="4" fill="#7C58CC" fillOpacity="0.75" />

    {/* Right-side minimalist legend lines */}
    <g opacity="0.88">
      <circle cx="118" cy="40" r="3" fill="#7C58CC" />
      <rect x="125" y="38.5" width="16" height="3" rx="1.5" fill="currentColor" fillOpacity="0.24" />
      <circle cx="118" cy="58" r="3" fill="#3B62C4" />
      <rect x="125" y="56.5" width="12" height="3" rx="1.5" fill="currentColor" fillOpacity="0.2" />
      <circle cx="118" cy="76" r="3" fill="#2A8A74" />
      <rect x="125" y="74.5" width="14" height="3" rx="1.5" fill="currentColor" fillOpacity="0.18" />
    </g>
  </svg>
)

export const DiagnosisCoverArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 148 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Drafting ruler rail */}
    <rect x="16" y="18" width="84" height="84" rx="13" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1.2" />

    {/* Parallel Plan vs Actual alignment bars */}
    {/* Row 1 */}
    <rect x="27" y="33" width="60" height="5" rx="2.5" fill="currentColor" fillOpacity="0.14" />
    <rect x="27" y="41" width="52" height="5" rx="2.5" fill="#C9822B" fillOpacity="0.88" />
    {/* Row 2 */}
    <rect x="27" y="56" width="54" height="5" rx="2.5" fill="currentColor" fillOpacity="0.14" />
    <rect x="27" y="64" width="48" height="5" rx="2.5" fill="#2E9E6F" fillOpacity="0.84" />
    {/* Row 3 */}
    <rect x="27" y="79" width="46" height="5" rx="2.5" fill="currentColor" fillOpacity="0.14" />
    <rect x="27" y="87" width="30" height="5" rx="2.5" fill="#D46652" fillOpacity="0.82" />

    {/* Calibrated check seal overlapping right corner */}
    <circle cx="112" cy="58" r="23" fill="#FBF3E7" className="dark:fill-[#262018]" stroke="#C9822B" strokeWidth="1.8" />
    <circle cx="112" cy="58" r="17.5" stroke="#C9822B" strokeOpacity="0.3" strokeWidth="1.1" strokeDasharray="2 3" />
    <path
      d="M104.5 58.5L109.6 63.6L120 53.2"
      stroke="#C9822B"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Caliper crosshair ticks */}
    <path d="M112 31V35M112 81V85M135 58H139" stroke="#C9822B" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

export const AllArchiveCoverArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 184 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Layered open archival folio pages */}
    {/* Back cover shadow plate */}
    <rect x="18" y="14" width="148" height="72" rx="10" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.2" />

    {/* Left open page */}
    <path
      d="M26 18H86C89.5 18 92 20.5 92 24V80C92 77 89.5 75 86 75H26V18Z"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.3"
    />
    {/* Right open page */}
    <path
      d="M158 18H98C94.5 18 92 20.5 92 24V80C92 77 94.5 75 98 75H158V18Z"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="1.3"
    />

    {/* Left page miniature heatmap + bars motif */}
    <g>
      {[0, 1, 2, 3].map((c) => (
        <rect
          key={c}
          x={36 + c * 11}
          y={29}
          width="8"
          height="8"
          rx="2"
          fill={['#B5E8C8', '#49C07F', '#229756', '#62CE8E'][c]}
        />
      ))}
      <rect x="36" y="45" width="44" height="3" rx="1.5" fill="currentColor" fillOpacity="0.16" />
      <rect x="36" y="53" width="34" height="3" rx="1.5" fill="currentColor" fillOpacity="0.12" />
      <rect x="36" y="61" width="26" height="3" rx="1.5" fill="#3B62C4" fillOpacity="0.45" />
    </g>

    {/* Right page miniature ring + wave motif */}
    <circle cx="116" cy="43" r="11" stroke="#7C58CC" strokeOpacity="0.32" strokeWidth="3.5" />
    <circle
      cx="116"
      cy="43"
      r="11"
      stroke="#3B62C4"
      strokeWidth="3.5"
      strokeDasharray="36 70"
      strokeLinecap="round"
      transform="rotate(-90 116 43)"
    />
    <path
      d="M133 49L139 41L144 45L150 34"
      stroke="#249D5A"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="104" y="61" width="44" height="3" rx="1.5" fill="currentColor" fillOpacity="0.15" />

    {/* Silk center bookmark ribbon */}
    <path d="M90 18H94V38L92 35.5L90 38V18Z" fill="#3B62C4" />
  </svg>
)
