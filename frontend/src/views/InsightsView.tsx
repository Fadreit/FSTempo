import React, { useEffect, useMemo, useState } from 'react'
import {
  Download,
  X,
  Flame,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  ArrowRight,
  ArrowLeft,
  CalendarDays,
  Sparkles,
  Check,
  TrendingUp,
  LayoutGrid,
  Grid3X3,
  BarChart3,
  PieChart,
  Target,
  ChevronRight,
  Pin,
  BookOpen,
  Sun,
  Sunset,
  Moon,
} from 'lucide-react'
import { useApp } from '../store/AppContext'
import { Button, PriorityBadge, SegmentedControl, TagPill } from '../components/ui'
import { DateRangePicker, DateRangeValue } from '../components/DateRangePicker'
import {
  AllArchiveCoverArt,
  DiagnosisCoverArt,
  DistributionCoverArt,
  HeatmapCoverArt,
  TrendCoverArt,
} from '../components/InsightsCoverArt'
import { EmptyInsightsArt } from '../components/EmptyStateArt'
import {
  addDays,
  diffDays,
  formatMonthDay,
  formatShortSlash,
  getWeekdayName,
  minutesToTime,
} from '../utils/dateUtils'
import { FocusRating } from '../types'

type InsightsSection = 'all' | 'heatmap' | 'trend' | 'distribution' | 'diagnosis'
type ActiveInsightsView = 'covers' | InsightsSection
type HeatmapMetric = 'focus' | 'tasks'

type DrilldownState =
  | null
  | { kind: 'day'; date: string; label: string; focusHours: number; tasksDone: number }
  | { kind: 'tag'; tag: string }

interface HeatCell {
  dateStr: string
  dateLabel: string
  weekIdx: number
  dayIdx: number
  focusHours: number
  tasksDone: number
  level: number
}

const INSIGHTS_RIGHT_WIDTH_KEY = 'fstempo_insights_right_width'
const DEFAULT_RIGHT_WIDTH = 368

const TAG_COLORS: Record<string, string> = {
  数学: '#3B62C4',
  专业课: '#7C58CC',
  英语: '#D69038',
  政治: '#D65B57',
  复盘: '#2A8A74',
  重要节点: '#269464',
}

interface ChapterMeta {
  id: InsightsSection
  vol: string
  enTag: string
  label: string
  desc: string
  coverSubtitle: string
  keywords: string[]
  Icon: React.FC<{ className?: string }>
}

const CHAPTERS: ChapterMeta[] = [
  {
    id: 'heatmap',
    vol: '01',
    enTag: '热力图',
    label: '坚持热力图',
    desc: '打卡与每日记录',
    coverSubtitle: '每日专注与打卡记录',
    keywords: ['打卡天数', '连续记录', '星期分布'],
    Icon: Grid3X3,
  },
  {
    id: 'trend',
    vol: '02',
    enTag: '走势',
    label: '专注走势',
    desc: '每日时长与时段',
    coverSubtitle: '每日专注时长与状态变化',
    keywords: ['每日走势', '专注状态', '高效时段'],
    Icon: BarChart3,
  },
  {
    id: 'distribution',
    vol: '03',
    enTag: '分布',
    label: '时间去向',
    desc: '各分类时长占比',
    coverSubtitle: '各分类投入时长占比',
    keywords: ['分类占比', '耗时排行', '分类记录'],
    Icon: PieChart,
  },
  {
    id: 'diagnosis',
    vol: '04',
    enTag: '核对',
    label: '计划与对比',
    desc: '达成率与延期处理',
    coverSubtitle: '计划与实际对比、延期事项处理',
    keywords: ['达成对比', '延期顺延', '立即开始'],
    Icon: Target,
  },
  {
    id: 'all',
    vol: '全部',
    enTag: '汇总',
    label: '全部统计',
    desc: '一页查看全部内容',
    coverSubtitle: '在一页内查看全部统计图表与明细',
    keywords: ['核心数据', '热力图', '专注走势', '时间去向', '计划对比'],
    Icon: LayoutGrid,
  },
]

// Compact 32-week GitHub-style heatmap driven 100% by real user data (zero fake filler!)
function buildGithubHeatmap(
  metric: HeatmapMetric,
  realFocusByDate: Map<string, number>,
  realDoneTasksByDate: Map<string, number>,
  todayDateStr: string,
): HeatCell[] {
  const totalWeeks = 32
  const totalDays = totalWeeks * 7
  const startDate = addDays(todayDateStr, -(totalDays - 1))
  const cells: HeatCell[] = []

  for (let i = 0; i < totalDays; i++) {
    const dateStr = addDays(startDate, i)
    const weekIdx = Math.floor(i / 7)
    const dayIdx = i % 7

    const realMins = realFocusByDate.get(dateStr) ?? 0
    const focusHours = realMins > 0 ? Number((realMins / 60).toFixed(1)) : 0
    const tasksDone = realDoneTasksByDate.get(dateStr) ?? 0

    const val = metric === 'focus' ? focusHours : tasksDone
    const maxRef = metric === 'focus' ? 5.0 : 6
    const ratio = val / maxRef
    const level = val === 0 ? 0 : ratio < 0.25 ? 1 : ratio < 0.5 ? 2 : ratio < 0.75 ? 3 : 4

    cells.push({
      dateStr,
      dateLabel: `${formatMonthDay(dateStr)} ${getWeekdayName(dateStr)}`,
      weekIdx,
      dayIdx,
      focusHours,
      tasksDone,
      level,
    })
  }
  return cells
}

export const InsightsView: React.FC = () => {
  const {
    todayStr,
    focusSessions,
    tasks,
    events,
    updateTask,
    toggleTaskComplete,
    startFocusForItem,
    pushToast,
  } = useApp()

  const TODAY_STR = todayStr

  // Notebook metaphor: starts on 'covers' (the serene hardcover shelf); click any cover to open its inner page!
  const [activeView, setActiveView] = useState<ActiveInsightsView>('covers')
  const [navHovered, setNavHovered] = useState(false)
  const [navPinned, setNavPinned] = useState(false)
  const navOpen = navHovered || navPinned

  // Inner-page controls
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    start: addDays(TODAY_STR, -6),
    end: TODAY_STR,
  })
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [hoveredTag, setHoveredTag] = useState<string | null>(null)
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetric>('focus')
  const [hoveredCell, setHoveredCell] = useState<HeatCell | null>(null)
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null)
  const [showExportMenu, setShowExportMenu] = useState(false)

  // Right resizable drill-down split pane
  const [drilldown, setDrilldown] = useState<DrilldownState>(null)
  const [rightWidth, setRightWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_RIGHT_WIDTH
    const saved = Number(window.localStorage.getItem(INSIGHTS_RIGHT_WIDTH_KEY))
    if (!Number.isNaN(saved) && saved >= 290 && saved <= 520) return saved
    return DEFAULT_RIGHT_WIDTH
  })
  const [isResizingSplit, setIsResizingSplit] = useState(false)

  const openChapter = (chapter: InsightsSection) => {
    setActiveView(chapter)
    setShowExportMenu(false)
  }

  const returnToCovers = () => {
    setActiveView('covers')
    setDrilldown(null)
    setShowExportMenu(false)
  }

  const startSplitResize = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsResizingSplit(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const startX = e.clientX
    const startW = rightWidth
    let latest = startW

    const onMove = (me: PointerEvent) => {
      latest = Math.max(290, Math.min(520, Math.round(startW + (startX - me.clientX))))
      setRightWidth(latest)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizingSplit(false)
      window.localStorage.setItem(INSIGHTS_RIGHT_WIDTH_KEY, String(latest))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (drilldown) {
        setDrilldown(null)
      } else if (activeView !== 'covers') {
        setActiveView('covers')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drilldown, activeView])

  const effectiveStart = dateRange.start || addDays(TODAY_STR, -6)
  const effectiveEnd = dateRange.end || dateRange.start || TODAY_STR
  const rangeSpanDays = Math.max(1, diffDays(effectiveStart, effectiveEnd) + 1)

  const realFocusByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of focusSessions) {
      if (selectedTag && s.tag !== selectedTag) continue
      map.set(s.date, (map.get(s.date) ?? 0) + s.durationMinutes)
    }
    return map
  }, [focusSessions, selectedTag])

  const periodSessions = useMemo(
    () =>
      focusSessions.filter((s) => {
        if (dateRange.start && (s.date < effectiveStart || s.date > effectiveEnd)) return false
        if (selectedTag && s.tag !== selectedTag) return false
        return true
      }),
    [focusSessions, dateRange.start, effectiveStart, effectiveEnd, selectedTag],
  )

  const totalFocusMinutes = useMemo(
    () => periodSessions.reduce((acc, s) => acc + s.durationMinutes, 0),
    [periodSessions],
  )
  const avgDailyMinutes = Math.round(totalFocusMinutes / Math.min(rangeSpanDays, 30))

  const aliveTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (t.deleted) return false
        if (selectedTag && !t.tags.includes(selectedTag)) return false
        return true
      }),
    [tasks, selectedTag],
  )
  const doneTasksCount = aliveTasks.filter((t) => t.completed).length
  const taskCompletionPct =
    aliveTasks.length === 0 ? 0 : Math.round((doneTasksCount / aliveTasks.length) * 100)

  const actionableGaps = useMemo(
    () =>
      aliveTasks
        .filter(
          (t) =>
            !t.completed &&
            (t.priority === 'high' || (t.plannedDate !== null && t.plannedDate <= TODAY_STR)),
        )
        .sort((a, b) => {
          const aOver = a.plannedDate && a.plannedDate < TODAY_STR ? -1 : 0
          const bOver = b.plannedDate && b.plannedDate < TODAY_STR ? -1 : 0
          if (aOver !== bOver) return aOver - bOver
          return a.priority === 'high' ? -1 : 1
        })
        .slice(0, activeView === 'diagnosis' ? 12 : 5),
    [aliveTasks, activeView],
  )

  const realDoneTasksByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of tasks) {
      if (t.deleted || !t.completed || !t.plannedDate) continue
      if (selectedTag && !t.tags.includes(selectedTag)) continue
      map.set(t.plannedDate, (map.get(t.plannedDate) ?? 0) + 1)
    }
    return map
  }, [tasks, selectedTag])

  // Real current & longest streak computed purely from real active focus/task dates
  const streakStats = useMemo(() => {
    const activeDates = new Set<string>()
    for (const [d, mins] of realFocusByDate.entries()) {
      if (mins > 0) activeDates.add(d)
    }
    for (const [d, cnt] of realDoneTasksByDate.entries()) {
      if (cnt > 0) activeDates.add(d)
    }
    if (activeDates.size === 0) return { current: 0, longest: 0 }

    let current = 0
    let cursor = activeDates.has(TODAY_STR) ? TODAY_STR : addDays(TODAY_STR, -1)
    while (activeDates.has(cursor)) {
      current += 1
      cursor = addDays(cursor, -1)
    }

    const sorted = Array.from(activeDates).sort()
    let longest = 1
    let run = 1
    for (let i = 1; i < sorted.length; i++) {
      if (diffDays(sorted[i - 1], sorted[i]) === 1) {
        run += 1
        if (run > longest) longest = run
      } else {
        run = 1
      }
    }
    return { current, longest }
  }, [realFocusByDate, realDoneTasksByDate, TODAY_STR])

  // Heatmap + weekday cadence analysis
  const heatmapCells = useMemo(
    () => buildGithubHeatmap(heatmapMetric, realFocusByDate, realDoneTasksByDate, TODAY_STR),
    [heatmapMetric, realFocusByDate, realDoneTasksByDate, TODAY_STR],
  )
  const heatmapMonthLabels = useMemo(() => {
    const labels: { weekIdx: number; text: string }[] = []
    let lastMonth = -1
    for (let w = 0; w < 32; w++) {
      const cell = heatmapCells[w * 7]
      if (!cell) continue
      const m = Number(cell.dateStr.split('-')[1])
      if (m !== lastMonth) {
        labels.push({ weekIdx: w, text: `${m}月` })
        lastMonth = m
      }
    }
    return labels
  }, [heatmapCells])

  const activeDaysInHeatmap = useMemo(
    () => heatmapCells.filter((c) => c.level > 0).length,
    [heatmapCells],
  )
  const highIntensityDays = useMemo(
    () => heatmapCells.filter((c) => c.level >= 3).length,
    [heatmapCells],
  )

  // Weekday average focus rhythm (Mon..Sun)
  const weekdayRhythm = useMemo(() => {
    const labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    const sums = Array(7).fill(0)
    const counts = Array(7).fill(0)
    for (const c of heatmapCells) {
      const jsDay = new Date(`${c.dateStr}T00:00:00`).getDay()
      const idx = jsDay === 0 ? 6 : jsDay - 1
      sums[idx] += c.focusHours
      counts[idx] += 1
    }
    const items = labels.map((label, idx) => ({
      label,
      avgH: counts[idx] ? Number((sums[idx] / counts[idx]).toFixed(1)) : 0,
    }))
    const maxAvg = Math.max(1, ...items.map((i) => i.avgH))
    return items.map((i) => ({ ...i, pct: Math.round((i.avgH / maxAvg) * 100), isPeak: i.avgH === maxAvg }))
  }, [heatmapCells])

  // Daily focus trend
  const dailyTrend = useMemo(() => {
    const count = Math.min(14, Math.max(7, rangeSpanDays))
    const end = effectiveEnd
    const start = addDays(end, -(count - 1))
    return Array.from({ length: count }, (_, idx) => {
      const dateStr = addDays(start, idx)
      const daySess = focusSessions.filter(
        (s) => s.date === dateStr && (!selectedTag || s.tag === selectedTag),
      )
      const mins = daySess.reduce((acc, s) => acc + s.durationMinutes, 0)
      return {
        dateStr,
        shortLabel: count <= 7 ? getWeekdayName(dateStr) : formatShortSlash(dateStr),
        fullLabel: `${formatMonthDay(dateStr)} ${getWeekdayName(dateStr)}`,
        hours: Number((mins / 60).toFixed(1)),
        sessions: daySess.length,
      }
    })
  }, [focusSessions, effectiveEnd, rangeSpanDays, selectedTag])

  const maxTrendHours = Math.max(4, ...dailyTrend.map((d) => d.hours))
  const avgTrendHours = Number(
    (dailyTrend.reduce((acc, d) => acc + d.hours, 0) / Math.max(1, dailyTrend.length)).toFixed(1),
  )

  // Focus quality breakdown (Flow / Steady / Distracted) for Trend solo chapter
  const qualityBreakdown = useMemo(() => {
    const totalMins = Math.max(1, totalFocusMinutes)
    const buckets: Record<FocusRating, number> = { flow: 0, steady: 0, distracted: 0 }
    for (const s of periodSessions) {
      buckets[s.rating] += s.durationMinutes
    }
    return [
      {
        key: 'flow' as FocusRating,
        label: '深度心流',
        mins: buckets.flow,
        pct: Math.round((buckets.flow / totalMins) * 100),
        color: '#28A45E',
      },
      {
        key: 'steady' as FocusRating,
        label: '平稳推进',
        mins: buckets.steady,
        pct: Math.round((buckets.steady / totalMins) * 100),
        color: '#3B62C4',
      },
      {
        key: 'distracted' as FocusRating,
        label: '偶有分心',
        mins: buckets.distracted,
        pct: Math.round((buckets.distracted / totalMins) * 100),
        color: '#D69038',
      },
    ]
  }, [periodSessions, totalFocusMinutes])

  // Golden Hours period buckets (Morning / Afternoon / Evening) for Trend solo chapter
  const timeOfDayBuckets = useMemo(() => {
    let morning = 0
    let afternoon = 0
    let evening = 0
    for (const s of periodSessions) {
      if (s.startMinutes < 12 * 60) morning += s.durationMinutes
      else if (s.startMinutes < 18 * 60) afternoon += s.durationMinutes
      else evening += s.durationMinutes
    }
    const maxVal = Math.max(1, morning, afternoon, evening)
    return [
      {
        id: 'morning',
        label: '上午时段',
        range: '06:00 - 12:00',
        mins: morning,
        pct: Math.round((morning / maxVal) * 100),
        isBest: morning === maxVal && morning > 0,
        Icon: Sun,
      },
      {
        id: 'afternoon',
        label: '午后时段',
        range: '12:00 - 18:00',
        mins: afternoon,
        pct: Math.round((afternoon / maxVal) * 100),
        isBest: afternoon === maxVal && afternoon > 0,
        Icon: Sunset,
      },
      {
        id: 'evening',
        label: '晚间时段',
        range: '18:00 - 24:00',
        mins: evening,
        pct: Math.round((evening / maxVal) * 100),
        isBest: evening === maxVal && evening > 0,
        Icon: Moon,
      },
    ]
  }, [periodSessions])

  // Tag / Subject Distribution
  const tagDistribution = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of focusSessions) {
      if (dateRange.start && (s.date < effectiveStart || s.date > effectiveEnd)) continue
      map.set(s.tag, (map.get(s.tag) ?? 0) + s.durationMinutes)
    }
    const items = Array.from(map.entries())
      .map(([tag, mins]) => ({
        tag,
        mins,
        hours: Number((mins / 60).toFixed(1)),
        color: TAG_COLORS[tag] || '#5A82DF',
      }))
      .sort((a, b) => b.mins - a.mins)
    const sum = Math.max(1, items.reduce((acc, i) => acc + i.mins, 0))
    return items.map((i) => ({ ...i, pct: Math.round((i.mins / sum) * 100) }))
  }, [focusSessions, dateRange.start, effectiveStart, effectiveEnd])

  const totalTagMins = useMemo(
    () => tagDistribution.reduce((acc, t) => acc + t.mins, 0),
    [tagDistribution],
  )

  const planVsActual = useMemo(() => {
    const subjectSet = new Set<string>()
    for (const s of periodSessions) {
      if (s.tag) subjectSet.add(s.tag)
    }
    for (const e of events) {
      if (!e.isAllDay && e.date && e.tag) {
        if (!dateRange.start || (e.date >= effectiveStart && e.date <= effectiveEnd)) {
          subjectSet.add(e.tag)
        }
      }
    }
    const subjects = Array.from(subjectSet)
    return subjects
      .map((subject) => {
        const actualMins = periodSessions
          .filter((s) => s.tag === subject)
          .reduce((acc, s) => acc + s.durationMinutes, 0)
        const plannedEvMins = events
          .filter(
            (e) =>
              !e.isAllDay &&
              e.date &&
              e.tag === subject &&
              (!dateRange.start || (e.date >= effectiveStart && e.date <= effectiveEnd)),
          )
          .reduce((acc, e) => acc + Math.max(0, e.endMinutes - e.startMinutes), 0)
        const planH = Number((plannedEvMins / 60).toFixed(1))
        const actualH = Number((actualMins / 60).toFixed(1))
        const ratio = planH > 0 ? Math.round((actualH / planH) * 100) : actualH > 0 ? 100 : 0
        const deltaH = Number((actualH - planH).toFixed(1))
        return {
          subject,
          planH,
          actualH,
          ratio,
          deltaH,
          color: TAG_COLORS[subject] || '#3B62C4',
        }
      })
      .sort((a, b) => Math.max(b.planH, b.actualH) - Math.max(a.planH, a.actualH))
  }, [periodSessions, events, dateRange.start, effectiveStart, effectiveEnd])

  const overallAchievePct = useMemo(() => {
    const sumPlan = planVsActual.reduce((a, r) => a + r.planH, 0)
    const sumActual = planVsActual.reduce((a, r) => a + r.actualH, 0)
    return sumPlan > 0 ? Math.min(100, Math.round((sumActual / sumPlan) * 100)) : 0
  }, [planVsActual])

  const fmtHM = (mins: number) => {
    const h = Math.floor(mins / 60)
    const m = mins % 60
    if (h > 0 && m > 0) return `${h}h ${m}m`
    if (h > 0) return `${h}h`
    return `${m}m`
  }

  // High-Contrast GitHub Gray -> Emerald Green palette
  const heatCellCls = (lvl: number) => {
    const map = [
      'bg-[#E6EAEE] dark:bg-[#242933]',
      'bg-[#B5E8C8] dark:bg-[#174C32]',
      'bg-[#62CE8E] dark:bg-[#1E7A4B]',
      'bg-[#28A45E] dark:bg-[#2BA966]',
      'bg-[#136B3B] dark:bg-[#49DF8E]',
    ]
    return map[lvl] || map[0]
  }

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    setShowExportMenu(false)
    pushToast(`已导出 ${filename}`)
  }

  const exportMarkdown = () => {
    const md = [
      `# FSTempo 统计报告 (${effectiveStart} ~ ${effectiveEnd})`,
      '',
      `- **总专注时长**：${fmtHM(totalFocusMinutes)}（日均 ${fmtHM(avgDailyMinutes)}）`,
      `- **待办完成率**：${taskCompletionPct}% (${doneTasksCount}/${aliveTasks.length})`,
      `- **计划达成率**：${overallAchievePct}%`,
      '',
      '## 时间去向排行',
      ...tagDistribution.map((t) => `- #${t.tag}：${t.hours}h (${t.pct}%)`),
      '',
      '## 专注记录明细',
      ...periodSessions.map(
        (s) =>
          `- [${s.date}] ${minutesToTime(s.startMinutes)}-${minutesToTime(s.endMinutes)} ${s.title} (#${s.tag}) · ${s.durationMinutes}m`,
      ),
    ].join('\n')
    triggerDownload(`FSTempo_Review_${effectiveEnd}.md`, md, 'text/markdown;charset=utf-8')
  }

  const exportCsv = () => {
    const header = 'date,start,end,title,tag,duration_min,rating\n'
    const rows = periodSessions
      .map(
        (s) =>
          `${s.date},${minutesToTime(s.startMinutes)},${minutesToTime(s.endMinutes)},"${s.title}",${s.tag},${s.durationMinutes},${s.rating}`,
      )
      .join('\n')
    triggerDownload(`FSTempo_Data_${effectiveEnd}.csv`, header + rows, 'text/csv;charset=utf-8')
  }

  const ratingBadge = (rating: FocusRating) => {
    if (rating === 'flow') {
      return (
        <span className="px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-semibold bg-[#2E9E6F]/13 text-[#1E7C55] dark:text-[#6CD6A8]">
          心流
        </span>
      )
    }
    if (rating === 'steady') {
      return (
        <span className="px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
          稳定
        </span>
      )
    }
    return (
      <span className="px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-semibold bg-[#D68B33]/14 text-[#AD6A19] dark:text-[#EEB56B]">
        分心
      </span>
    )
  }

  const drilldownRecords = useMemo(() => {
    if (!drilldown) return { sessions: [], tasks: [] }
    if (drilldown.kind === 'day') {
      return {
        sessions: focusSessions
          .filter((s) => s.date === drilldown.date)
          .sort((a, b) => a.startMinutes - b.startMinutes),
        tasks: tasks.filter((t) => !t.deleted && t.plannedDate === drilldown.date),
      }
    }
    return {
      sessions: periodSessions
        .filter((s) => s.tag === drilldown.tag)
        .sort((a, b) => b.date.localeCompare(a.date)),
      tasks: tasks.filter((t) => !t.deleted && t.tags.includes(drilldown.tag)),
    }
  }, [drilldown, focusSessions, periodSessions, tasks])

  const currentChapterMeta =
    activeView === 'covers' ? null : CHAPTERS.find((c) => c.id === activeView) ?? CHAPTERS[4]

  // =========================================================================
  // NOTEBOOK COVER SHELF (外层封面页 — 纯净手账封面，不展示具体统计数据)
  // =========================================================================
  const renderCoverShelf = () => {
    const primaryCovers: {
      chapter: ChapterMeta
      surfaceCls: string
      spineCls: string
      accentTextCls: string
      ribbonBgCls: string
      Art: React.FC<{ className?: string }>
    }[] = [
      {
        chapter: CHAPTERS[0], // heatmap
        surfaceCls:
          'bg-gradient-to-br from-[#F1F7F3] via-[#EDF5F0] to-[#E3EFE7] dark:from-[#1A2520] dark:via-[#17211D] dark:to-[#131C18] border-[#249D5A]/22 dark:border-[#49DF8E]/18',
        spineCls: 'bg-[#DCECE2] dark:bg-[#131D18] border-[#249D5A]/20 dark:border-[#49DF8E]/15',
        accentTextCls: 'text-[#197A46] dark:text-[#65E09D]',
        ribbonBgCls: 'bg-[#249D5A]/12 text-[#197A46] dark:bg-[#49DF8E]/15 dark:text-[#65E09D]',
        Art: HeatmapCoverArt,
      },
      {
        chapter: CHAPTERS[1], // trend
        surfaceCls:
          'bg-gradient-to-br from-[#F0F4FC] via-[#EBF0FA] to-[#E2EAF9] dark:from-[#1A202F] dark:via-[#171D2A] dark:to-[#131824] border-[#3B62C4]/22 dark:border-[#6E95F5]/18',
        spineCls: 'bg-[#DCE5F7] dark:bg-[#131825] border-[#3B62C4]/20 dark:border-[#6E95F5]/15',
        accentTextCls: 'text-[#2D50AD] dark:text-[#86A7F7]',
        ribbonBgCls: 'bg-[#3B62C4]/12 text-[#2D50AD] dark:bg-[#6E95F5]/16 dark:text-[#86A7F7]',
        Art: TrendCoverArt,
      },
      {
        chapter: CHAPTERS[2], // distribution
        surfaceCls:
          'bg-gradient-to-br from-[#F5F1FC] via-[#F1ECFA] to-[#E9E2F7] dark:from-[#211D2E] dark:via-[#1D1928] dark:to-[#181522] border-[#7C58CC]/22 dark:border-[#A788F2]/18',
        spineCls: 'bg-[#E6DDF7] dark:bg-[#191524] border-[#7C58CC]/20 dark:border-[#A788F2]/15',
        accentTextCls: 'text-[#6340B5] dark:text-[#BBA2F7]',
        ribbonBgCls: 'bg-[#7C58CC]/12 text-[#6340B5] dark:bg-[#A788F2]/16 dark:text-[#BBA2F7]',
        Art: DistributionCoverArt,
      },
      {
        chapter: CHAPTERS[3], // diagnosis
        surfaceCls:
          'bg-gradient-to-br from-[#FBF5EC] via-[#F8EFE2] to-[#F3E6D3] dark:from-[#272119] dark:via-[#221D16] dark:to-[#1C1712] border-[#C9822B]/24 dark:border-[#E5AA5B]/20',
        spineCls: 'bg-[#F0E1CC] dark:bg-[#1E1812] border-[#C9822B]/22 dark:border-[#E5AA5B]/16',
        accentTextCls: 'text-[#A66518] dark:text-[#EDBA73]',
        ribbonBgCls: 'bg-[#C9822B]/13 text-[#A66518] dark:bg-[#E5AA5B]/16 dark:text-[#EDBA73]',
        Art: DiagnosisCoverArt,
      },
    ]

    const allChapter = CHAPTERS[4]

    return (
      <div className="flex-1 overflow-y-auto px-8 py-7 animate-fade-slide">
        <div className="max-w-[1040px] mx-auto space-y-6">
          {/* Clean Direct Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              统计
            </h1>
            <p className="text-[12px] text-[var(--text-muted)]">
              点击板块查看详情
            </p>
          </div>

          {/* Bento Hardcover Shelf: 2 x 2 Thematic Notebooks + 1 Panoramic Complete Edition */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {primaryCovers.map(({ chapter, surfaceCls, spineCls, accentTextCls, ribbonBgCls, Art }) => (
              <button
                key={chapter.id}
                type="button"
                onClick={() => openChapter(chapter.id)}
                className={`notebook-cover notebook-dot-grid group relative flex text-left rounded-l-[10px] rounded-r-[16px] border overflow-hidden transition-all duration-250 ease-out hover:-translate-y-1 cursor-pointer min-h-[214px] ${surfaceCls}`}
              >
                {/* Hardcover Bound Spine Strip */}
                <div
                  className={`w-[18px] shrink-0 border-r flex flex-col items-center justify-between py-6 ${spineCls}`}
                >
                  <span className="w-[4px] h-[1px] bg-current opacity-25" />
                  <span className="w-[4px] h-[1px] bg-current opacity-25" />
                  <span className="w-[4px] h-[1px] bg-current opacity-25" />
                </div>

                {/* Cover Face Content */}
                <div className="relative flex-1 p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
                  {/* Subtle editorial oversized serif numeral watermark */}
                  <span
                    aria-hidden="true"
                    className="font-art-display pointer-events-none select-none absolute -bottom-5 right-3 text-[88px] leading-none font-bold opacity-[0.045] dark:opacity-[0.06] text-[var(--text-primary)]"
                  >
                    {chapter.vol}
                  </span>

                  {/* Top Index Strip */}
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-mono-num font-semibold tracking-wider ${ribbonBgCls}`}
                    >
                      <span>{chapter.vol}</span>
                      <span className="opacity-45">·</span>
                      <span>{chapter.enTag}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11.5px] font-medium opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 ${accentTextCls}`}
                    >
                      进入查看
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {/* Middle: Editorial Title & Custom Vector Emblem */}
                  <div className="flex items-center justify-between gap-4 my-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
                        {chapter.label}
                      </h2>
                      <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)] max-w-[260px]">
                        {chapter.coverSubtitle}
                      </p>
                    </div>
                    <div className="shrink-0 w-[124px] h-[100px] sm:w-[136px] sm:h-[110px] flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-[1.06] group-hover:-rotate-[1.5deg] text-[var(--text-primary)]">
                      <Art className="w-full h-full" />
                    </div>
                  </div>

                  {/* Bottom Subtle Folio Index Keywords (No data values!) */}
                  <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-muted)]">
                      {chapter.keywords.map((kw, idx) => (
                        <React.Fragment key={kw}>
                          {idx > 0 && <span className="opacity-40">/</span>}
                          <span>{kw}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Panoramic Wide Bottom Hardcover: Complete Archival Edition (Matches sketch's wide lower block!) */}
          <button
            type="button"
            onClick={() => openChapter('all')}
            className="notebook-cover notebook-dot-grid group relative w-full flex text-left rounded-l-[10px] rounded-r-[16px] border border-[var(--border-strong)] bg-gradient-to-r from-[#F4F5F8] via-[#EFF2F8] to-[#E8EDF7] dark:from-[#1F2430] dark:via-[#1B202B] dark:to-[#171C26] overflow-hidden transition-all duration-250 ease-out hover:-translate-y-1 cursor-pointer min-h-[138px]"
          >
            {/* Archival Dark-Ink Spine */}
            <div className="w-[20px] shrink-0 bg-[#3B62C4]/14 dark:bg-[#5E84E8]/18 border-r border-[#3B62C4]/22 flex flex-col items-center justify-between py-5 text-[var(--accent)]">
              <span className="w-[5px] h-[1px] bg-current opacity-40" />
              <span className="w-[5px] h-[1px] bg-current opacity-40" />
              <span className="w-[5px] h-[1px] bg-current opacity-40" />
            </div>

            <div className="flex-1 px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono-num font-semibold tracking-wider bg-[var(--accent-soft)] text-[var(--accent)]">
                    {allChapter.vol} · {allChapter.enTag}
                  </span>
                </div>
                <div className="flex items-baseline gap-3 flex-wrap">
                  <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
                    {allChapter.label}
                  </h2>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {allChapter.coverSubtitle}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-muted)] pt-0.5">
                  {allChapter.keywords.map((kw, idx) => (
                    <React.Fragment key={kw}>
                      {idx > 0 && <span className="opacity-40">·</span>}
                      <span>{kw}</span>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-5 shrink-0">
                <div className="hidden sm:block w-[168px] h-[88px] text-[var(--text-primary)] transition-transform duration-300 ease-out group-hover:scale-[1.05]">
                  <AllArchiveCoverArt className="w-full h-full" />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] text-[12.5px] font-semibold text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-white group-hover:border-[var(--accent)] transition-colors">
                  查看全部
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </button>
        </div>
      </div>
    )
  }

  // =========================================================================
  // INNER PAGE MODULES (翻开内页 — 精美、清晰、可下钻、有洞察)
  // =========================================================================
  const renderHeatmapModule = (isSolo: boolean) => (
    <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-[15px] font-bold text-[var(--text-primary)]">坚持热力图</h2>
          {hoveredCell ? (
            <span className="text-[11.5px] font-mono-num px-2 py-0.5 rounded-[6px] bg-[#28A45E]/12 text-[#187A45] dark:text-[#66DF9A] animate-scale-in">
              {hoveredCell.dateLabel} · 专注 {hoveredCell.focusHours}h · 完成{' '}
              {hoveredCell.tasksDone} 项
            </span>
          ) : (
            <span className="text-[11.5px] text-[var(--text-muted)]">
              近 32 周累计打卡{' '}
              <strong className="text-[var(--text-primary)] font-mono-num">
                {activeDaysInHeatmap}
              </strong>{' '}
              天 · 点击任意方格查当日档案
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <SegmentedControl<HeatmapMetric>
            size="xs"
            value={heatmapMetric}
            onChange={setHeatmapMetric}
            options={[
              { value: 'focus', label: '专注时长' },
              { value: 'tasks', label: '完成待办' },
            ]}
          />
          {!isSolo && (
            <button
              type="button"
              onClick={() => openChapter('heatmap')}
              className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              翻阅单章
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Tight GitHub Grid (Fixed crisp 12px squares + 3px gaps, Gray -> Emerald Green) */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block">
          <div className="relative h-4 ml-[22px] mb-1.5 text-[10.5px] text-[var(--text-muted)]">
            {heatmapMonthLabels.map((lbl) => (
              <span
                key={`${lbl.weekIdx}-${lbl.text}`}
                style={{ left: lbl.weekIdx * 15 }}
                className="absolute top-0 whitespace-nowrap"
              >
                {lbl.text}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5 items-start">
            <div className="w-4 shrink-0 h-[102px] flex flex-col justify-between text-[10px] text-[var(--text-muted)] leading-none py-[1px]">
              <span>一</span>
              <span>三</span>
              <span>五</span>
              <span>日</span>
            </div>
            <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
              {heatmapCells.map((cell) => {
                const isSelected = drilldown?.kind === 'day' && drilldown.date === cell.dateStr
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onMouseEnter={() => setHoveredCell(cell)}
                    onMouseLeave={() => setHoveredCell(null)}
                    onClick={() =>
                      setDrilldown({
                        kind: 'day',
                        date: cell.dateStr,
                        label: cell.dateLabel,
                        focusHours: cell.focusHours,
                        tasksDone: cell.tasksDone,
                      })
                    }
                    className={`w-[12px] h-[12px] rounded-[2.5px] transition-transform cursor-pointer hover:scale-125 hover:ring-1 hover:ring-[#136B3B] dark:hover:ring-[#49DF8E] ${heatCellCls(cell.level)} ${
                      isSelected ? 'ring-2 ring-[#136B3B] dark:ring-[#49DF8E] scale-120' : ''
                    }`}
                  />
                )
              })}
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>灰 ➔ 绿 直观反映每日专注密度</span>
            <div className="flex items-center gap-1">
              <span>少</span>
              {[0, 1, 2, 3, 4].map((lvl) => (
                <span key={lvl} className={`w-[11px] h-[11px] rounded-[2.5px] ${heatCellCls(lvl)}`} />
              ))}
              <span>多</span>
            </div>
          </div>
        </div>
      </div>

      {/* Solo Chapter Extras: Habit Metrics + Weekday Cadence Rhythm */}
      {isSolo && (
        <div className="mt-5 pt-5 border-t border-[var(--border-subtle)] space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <div className="text-[11.5px] text-[var(--text-muted)]">当前连续专注</div>
              <div className="font-mono-num text-[22px] font-bold text-[#187A45] dark:text-[#66DF9A] mt-0.5">
                {streakStats.current} 天
              </div>
            </div>
            <div className="p-3.5 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <div className="text-[11.5px] text-[var(--text-muted)]">历史最长连续</div>
              <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
                {streakStats.longest} 天
              </div>
            </div>
            <div className="p-3.5 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <div className="text-[11.5px] text-[var(--text-muted)]">活跃出勤率</div>
              <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
                {Math.round((activeDaysInHeatmap / heatmapCells.length) * 100)}%
              </div>
            </div>
            <div className="p-3.5 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <div className="text-[11.5px] text-[var(--text-muted)]">高投入天数</div>
              <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
                {highIntensityDays} 天
              </div>
            </div>
          </div>

          {/* Practical Weekday Rhythm Distribution */}
          <div className="p-4 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  星期节律分布
                </h3>
                <p className="text-[11.5px] text-[var(--text-muted)]">
                  统计近 32 周周一至周日的平均每日专注时长，找出你的高产工作日
                </p>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-3 items-end h-[112px] pt-3">
              {weekdayRhythm.map((item) => (
                <div key={item.label} className="h-full flex flex-col justify-end items-center gap-1.5">
                  <span
                    className={`text-[10.5px] font-mono-num ${
                      item.isPeak
                        ? 'font-bold text-[#187A45] dark:text-[#66DF9A]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.avgH}h
                  </span>
                  <div className="w-full max-w-[36px] flex-1 flex items-end">
                    <div
                      style={{ height: `${Math.max(12, item.pct)}%` }}
                      className={`w-full rounded-t-[6px] rounded-b-[2px] transition-all ${
                        item.isPeak
                          ? 'bg-[#28A45E] dark:bg-[#49DF8E]'
                          : 'bg-[#62CE8E]/60 dark:bg-[#1E7A4B]'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )

  const renderTrendModule = (isSolo: boolean) => (
    <div className="space-y-5">
      <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--text-primary)]">每日专注走势</h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              点击任意日期柱条，右侧展开当日专注日志与待办完成记录
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-[6px] bg-[var(--bg-subtle)] text-[11.5px] font-mono-num text-[var(--text-secondary)]">
              日均 {avgTrendHours}h
            </span>
            {!isSolo && (
              <button
                type="button"
                onClick={() => openChapter('trend')}
                className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                翻阅单章
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          className={`flex-1 flex flex-col justify-end relative pt-6 ${
            isSolo ? 'min-h-[260px]' : 'min-h-[196px]'
          }`}
        >
          {avgTrendHours > 0 && (
            <div
              style={{
                bottom: `${34 + (avgTrendHours / maxTrendHours) * (isSolo ? 186 : 136)}px`,
              }}
              className="absolute left-0 right-0 border-t border-dashed border-[var(--accent)]/45 pointer-events-none flex justify-end"
            >
              <span className="-mt-4 text-[10px] font-mono-num text-[var(--accent)] bg-[var(--bg-surface)] px-1">
                均值 {avgTrendHours}h
              </span>
            </div>
          )}

          <div className={`flex items-end gap-3 px-1 ${isSolo ? 'h-[222px]' : 'h-[164px]'}`}>
            {dailyTrend.map((bar, idx) => {
              const maxPx = isSolo ? 186 : 136
              const barH = Math.max(bar.hours > 0 ? 10 : 4, (bar.hours / maxTrendHours) * maxPx)
              const isHover = hoveredBarIdx === idx
              const isSelected = drilldown?.kind === 'day' && drilldown.date === bar.dateStr
              return (
                <button
                  key={bar.dateStr}
                  type="button"
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  onClick={() =>
                    setDrilldown({
                      kind: 'day',
                      date: bar.dateStr,
                      label: bar.fullLabel,
                      focusHours: bar.hours,
                      tasksDone: bar.sessions,
                    })
                  }
                  className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group cursor-pointer"
                >
                  <span
                    className={`text-[10.5px] font-mono-num transition-opacity ${
                      isHover || isSelected
                        ? 'opacity-100 font-semibold text-[var(--accent)]'
                        : 'opacity-65 text-[var(--text-muted)]'
                    }`}
                  >
                    {bar.hours > 0 ? `${bar.hours}h` : '0'}
                  </span>
                  <div
                    style={{ height: barH }}
                    className={`w-full max-w-[40px] rounded-t-[7px] rounded-b-[3px] transition-all duration-200 ${
                      bar.hours === 0
                        ? 'bg-[var(--bg-subtle)]'
                        : isSelected
                          ? 'bg-[var(--accent)] ring-2 ring-offset-2 ring-[var(--accent)]/60'
                          : isHover
                            ? 'bg-[var(--accent)]'
                            : 'bg-[var(--accent)]/75 group-hover:bg-[var(--accent)]'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-mono-num ${
                      isSelected || bar.dateStr === TODAY_STR
                        ? 'text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {bar.shortLabel}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Solo Chapter Extras: Focus Quality + Golden Hours */}
      {isSolo && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Quality Breakdown */}
          <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] space-y-4">
            <div>
              <h3 className="text-[14.5px] font-bold text-[var(--text-primary)]">心流质量构成</h3>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                基于本周期专注结算自评，评估深度沉浸占比
              </p>
            </div>
            {/* Segmented proportion strip */}
            <div className="h-[12px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden flex gap-[2px]">
              {qualityBreakdown.map((q) =>
                q.pct > 0 ? (
                  <div
                    key={q.key}
                    style={{ width: `${q.pct}%`, backgroundColor: q.color }}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  />
                ) : null,
              )}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {qualityBreakdown.map((q) => (
                <div
                  key={q.key}
                  className="p-3 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: q.color }}
                    />
                    <span>{q.label}</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono-num">
                    <span className="text-[18px] font-bold text-[var(--text-primary)]">
                      {q.pct}%
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{fmtHM(q.mins)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Golden Hours Breakdown */}
          <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] space-y-3.5">
            <div>
              <h3 className="text-[14.5px] font-bold text-[var(--text-primary)]">高效时段分布</h3>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                对比上午、午后与晚间专注产出，识别个人黄金时段
              </p>
            </div>
            <div className="space-y-3">
              {timeOfDayBuckets.map(({ id, label, range, mins, pct, isBest, Icon }) => (
                <div key={id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`w-3.5 h-3.5 ${
                          isBest ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <span className="font-semibold text-[var(--text-primary)]">{label}</span>
                      <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                        {range}
                      </span>
                      {isBest && (
                        <span className="px-1.5 py-[1px] rounded-[5px] text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                          黄金时段
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {fmtHM(mins)}
                    </span>
                  </div>
                  <div className="h-[7px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, pct)}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        isBest ? 'bg-[var(--accent)]' : 'bg-[var(--accent)]/45'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )

  const renderDistributionModule = (isSolo: boolean) => {
    // SVG Donut ring computation for solo chapter
    const radius = 64
    const circumference = 2 * Math.PI * radius
    let cumulativePct = 0
    const activeSlice =
      tagDistribution.find((t) => t.tag === (hoveredTag || selectedTag)) || tagDistribution[0]

    return (
      <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--text-primary)]">时间去向排行</h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              点击任意学科全页聚焦，并在右侧查看该学科专注明细与待办
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
              >
                显示全部
              </button>
            )}
            {!isSolo && (
              <button
                type="button"
                onClick={() => openChapter('distribution')}
                className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                翻阅单章
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {tagDistribution.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-center text-[var(--text-muted)] gap-2">
            <EmptyInsightsArt className="w-28 h-20 opacity-85" />
            <div className="text-[12.5px]">当前时间段暂无专注投入记录</div>
          </div>
        ) : (
          <div
            className={
              isSolo
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-center py-2'
                : 'flex-1 space-y-3.5 my-auto'
            }
          >
            {/* Interactive Vector Donut Ring (Shown in Solo Chapter!) */}
            {isSolo && (
              <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
                <div className="relative w-[188px] h-[188px] flex items-center justify-center">
                  <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke="var(--bg-subtle)"
                      strokeWidth="18"
                    />
                    {tagDistribution.map((item) => {
                      const sliceLen = (item.pct / 100) * circumference
                      const dashOffset = -(cumulativePct / 100) * circumference
                      cumulativePct += item.pct
                      const isEmphasized = (hoveredTag || selectedTag) === item.tag
                      return (
                        <circle
                          key={item.tag}
                          cx="90"
                          cy="90"
                          r={radius}
                          fill="none"
                          stroke={item.color}
                          strokeWidth={isEmphasized ? 21 : 17}
                          strokeDasharray={`${Math.max(2, sliceLen - 3)} ${circumference}`}
                          strokeDashoffset={dashOffset}
                          strokeLinecap="round"
                          onMouseEnter={() => setHoveredTag(item.tag)}
                          onMouseLeave={() => setHoveredTag(null)}
                          onClick={() => {
                            const next = selectedTag === item.tag ? null : item.tag
                            setSelectedTag(next)
                            if (next) setDrilldown({ kind: 'tag', tag: next })
                          }}
                          className="transition-all duration-200 cursor-pointer"
                          style={{
                            opacity:
                              (hoveredTag || selectedTag) && !isEmphasized ? 0.45 : 1,
                          }}
                        />
                      )
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {hoveredTag || selectedTag ? `#${activeSlice?.tag}` : '周期总投入'}
                    </span>
                    <span className="font-mono-num text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
                      {hoveredTag || selectedTag
                        ? `${activeSlice?.hours ?? 0}h`
                        : fmtHM(totalTagMins)}
                    </span>
                    <span className="text-[11px] font-mono-num text-[var(--accent)] font-semibold">
                      {hoveredTag || selectedTag
                        ? `占比 ${activeSlice?.pct ?? 0}%`
                        : `${tagDistribution.length} 个学科`}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Ranked Subject Rows */}
            <div className={isSolo ? 'lg:col-span-7 space-y-3' : 'space-y-3.5'}>
              {tagDistribution.map((item) => {
                const isActive = selectedTag === item.tag
                return (
                  <button
                    key={item.tag}
                    type="button"
                    onMouseEnter={() => setHoveredTag(item.tag)}
                    onMouseLeave={() => setHoveredTag(null)}
                    onClick={() => {
                      const next = isActive ? null : item.tag
                      setSelectedTag(next)
                      if (next) setDrilldown({ kind: 'tag', tag: next })
                    }}
                    className={`w-full text-left p-2.5 -mx-2 rounded-[9px] transition-colors cursor-pointer ${
                      isActive ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-subtle)]/65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[13px] mb-1.5">
                      <span className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        #{item.tag}
                      </span>
                      <span className="font-mono-num text-[12.5px] text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">{item.hours}h</strong> ·{' '}
                        {item.pct}%
                      </span>
                    </div>
                    <div className="h-[8px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        style={{ width: `${Math.max(4, item.pct)}%`, backgroundColor: item.color }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
    )
  }

  const renderDiagnosisModule = (isSolo: boolean) => (
    <section className="p-5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
            计划与实际对比
          </h2>
          <span className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-mono-num font-semibold">
            整体达成 {overallAchievePct}%
          </span>
        </div>
        {!isSolo && (
          <button
            type="button"
            onClick={() => openChapter('diagnosis')}
            className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            翻阅单章
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4">
          {planVsActual.length === 0 ? (
            <div className="py-8 flex flex-col items-center justify-center text-center text-[var(--text-muted)] gap-2">
              <EmptyInsightsArt className="w-28 h-20 opacity-85" />
              <div className="text-[12.5px]">暂无计划日程与专注对比数据</div>
            </div>
          ) : (
            planVsActual.map((row) => {
              const maxH = Math.max(4, row.planH, row.actualH)
              const planW = (row.planH / maxH) * 100
              const actualW = (row.actualH / maxH) * 100
              const isGood = row.ratio >= 85
              return (
                <div key={row.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      #{row.subject}
                    </span>
                    <div className="flex items-center gap-2 font-mono-num text-[11.5px]">
                      <span className="text-[var(--text-muted)]">
                        实际 <strong className="text-[var(--text-primary)]">{row.actualH}h</strong> /
                        计划 {row.planH}h
                      </span>
                      <span
                        className={`px-1.5 py-[1px] rounded-[5px] text-[10.5px] font-semibold ${
                          isGood
                            ? 'bg-[#2E9E6F]/12 text-[#1E7C55] dark:text-[#6CD6A8]'
                            : 'bg-[#D68B33]/14 text-[#AD6A19] dark:text-[#EEB56B]'
                        }`}
                      >
                        {row.deltaH >= 0 ? `达成 ${row.ratio}%` : `缺口 ${row.deltaH}h`}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-[6px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        style={{ width: `${planW}%` }}
                        className="h-full rounded-full bg-[var(--text-muted)]/32"
                      />
                    </div>
                    <div className="h-[6px] w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        style={{ width: `${actualW}%`, backgroundColor: row.color }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>
              )
            })
          )}
          <div className="pt-1 flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[var(--text-muted)]/35" />
              计划投入
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[var(--accent)]" />
              实际专注
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6 flex flex-col">
          <div className="flex items-center justify-between mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)]">
              <AlertCircle className="w-3.5 h-3.5 text-[#D68B33]" />
              延期与重点待落实 ({actionableGaps.length})
            </span>
          </div>

          {actionableGaps.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-[var(--text-muted)]">
              <Sparkles className="w-6 h-6 text-[#2E9E6F] mb-1.5" />
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                当前没有延期或阻塞项
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {actionableGaps.map((task) => {
                const isOverdue = Boolean(task.plannedDate && task.plannedDate < TODAY_STR)
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-[9px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {task.title}
                        </span>
                        <PriorityBadge priority={task.priority} />
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono-num">
                        {isOverdue ? (
                          <span className="text-[#C84B47] dark:text-[#F07A76] font-medium">
                            延期自 {formatShortSlash(task.plannedDate!)}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">
                            {task.plannedDate ? formatShortSlash(task.plannedDate) : '收集箱'}
                          </span>
                        )}
                        {task.tags[0] && <TagPill tag={task.tags[0]} />}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isOverdue && (
                        <Button
                          size="xs"
                          variant="soft"
                          icon={<ArrowRight className="w-3 h-3" />}
                          onClick={() => {
                            updateTask(task.id, { plannedDate: TODAY_STR })
                            pushToast(`已将「${task.title}」顺延至今日`)
                          }}
                        >
                          顺延今日
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          startFocusForItem({
                            title: task.title,
                            tag: task.tags[0] || '专业课',
                            taskId: task.id,
                            navigate: true,
                          })
                        }
                        title="立即开始专注"
                        className="w-7 h-7 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )

  return (
    <div className="h-full flex bg-[var(--bg-canvas)] overflow-hidden relative">
      {/* =================================================================== */}
      {/* LEFT HOVER-REVEAL HIDDEN CHAPTER SWITCHER                           */}
      {/* =================================================================== */}
      <div
        onMouseEnter={() => setNavHovered(true)}
        onMouseLeave={() => setNavHovered(false)}
        className={`relative z-30 shrink-0 h-full transition-all duration-200 ease-out select-none ${
          navPinned ? 'w-[210px]' : 'w-[18px]'
        }`}
      >
        {/* Subtle edge hover strip when tucked away */}
        {!navOpen && (
          <div
            title="悬停展开统计目录"
            className="h-full w-[18px] border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/55 hover:bg-[var(--accent-soft)]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="w-1 h-6 rounded-full bg-[var(--text-muted)]/30" />
          </div>
        )}

        {/* Sliding Chapter Drawer */}
        <aside
          className={`absolute top-0 left-0 bottom-0 w-[210px] bg-[var(--bg-surface)]/96 backdrop-blur-md border-r border-[var(--border-strong)] px-3 py-4 flex flex-col transition-all duration-200 ease-out ${
            navOpen
              ? 'translate-x-0 opacity-100 shadow-[8px_0_26px_rgba(16,24,40,0.09)] dark:shadow-[8px_0_32px_rgba(0,0,0,0.45)]'
              : '-translate-x-full opacity-0 pointer-events-none'
          } ${navPinned ? 'shadow-none border-r-[var(--border-subtle)]' : ''}`}
        >
          <div className="px-2 mb-2.5 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              统计板块
            </span>
            <button
              type="button"
              onClick={() => setNavPinned(!navPinned)}
              title={navPinned ? '取消固定（改为悬停展开）' : '固定展开目录'}
              className={`w-6 h-6 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                navPinned
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Back to Cover Shelf Entry */}
          <button
            type="button"
            onClick={returnToCovers}
            className={`w-full text-left px-2.5 py-2 mb-2 rounded-[9px] transition-all cursor-pointer flex items-center gap-2 text-[13px] font-semibold ${
              activeView === 'covers'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>全部封面</span>
          </button>

          <div className="h-[1px] bg-[var(--border-subtle)] mx-2 mb-2" />

          <div className="space-y-1">
            {CHAPTERS.map(({ id, vol, label, desc, Icon }) => {
              const active = activeView === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openChapter(id)}
                  className={`w-full text-left px-2.5 py-2 rounded-[9px] transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-2 text-[13px] font-semibold">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </span>
                    <span className="text-[9.5px] font-mono-num opacity-55">{vol}</span>
                  </div>
                  <div className="text-[10.5px] opacity-75 mt-0.5 pl-[22px] truncate">{desc}</div>
                </button>
              )
            })}
          </div>

          {/* Subject Quick Focus (visible when inside inner pages) */}
          {activeView !== 'covers' && (
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
              <div className="px-2 mb-2 flex items-center justify-between">
                <span className="text-[11.5px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  按学科聚焦
                </span>
                {selectedTag && (
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    清除
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 px-1">
                {Object.keys(TAG_COLORS).map((tag) => (
                  <TagPill
                    key={tag}
                    tag={tag}
                    size="sm"
                    active={selectedTag === tag}
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="mt-auto px-2 pt-3 text-[11px] text-[var(--text-muted)] leading-relaxed">
            {navPinned ? '已固定左侧目录' : '移至左侧边缘自动展开，移开即收起'}
          </div>
        </aside>
      </div>

      {/* =================================================================== */}
      {/* MAIN CONTENT: EITHER COVER SHELF OR OPENED INNER CHAPTER PAGE       */}
      {/* =================================================================== */}
      {activeView === 'covers' ? (
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {renderCoverShelf()}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden animate-notebook-open">
          {/* Inner Page Header Bar */}
          <div className="shrink-0 px-6 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={returnToCovers}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition cursor-pointer"
                title="合上内页并返回封面 (ESC)"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回封面</span>
              </button>

              {currentChapterMeta && (
                <div className="flex items-center gap-2 pl-1">
                  <span className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-mono-num font-semibold">
                    {currentChapterMeta.vol}
                  </span>
                  <h1 className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
                    {currentChapterMeta.label}
                  </h1>
                </div>
              )}

              {selectedTag && (
                <TagPill
                  tag={selectedTag}
                  size="sm"
                  active
                  removable
                  onRemove={() => setSelectedTag(null)}
                />
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <DateRangePicker value={dateRange} onChange={setDateRange} />

              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => setShowExportMenu(!showExportMenu)}
                >
                  导出
                </Button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] z-40 animate-scale-in space-y-0.5">
                    <button
                      type="button"
                      onClick={exportMarkdown}
                      className="w-full text-left px-2.5 py-1.5 rounded-[7px] text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      导出文本报告
                    </button>
                    <button
                      type="button"
                      onClick={exportCsv}
                      className="w-full text-left px-2.5 py-1.5 rounded-[7px] text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      导出表格数据
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Inner Page Scrollable Canvas + Optional Right Drill-Down Split Pane */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 min-w-0">
              {/* Compact Core Summary Strip (shown on 'all' complete edition) */}
              {activeView === 'all' && (
                <div className="rounded-[13px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
                  <div className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
                        周期总专注
                      </div>
                      <div className="font-mono-num text-[21px] font-bold text-[var(--text-primary)] mt-0.5">
                        {fmtHM(totalFocusMinutes)}
                      </div>
                    </div>
                    <Clock className="w-4.5 h-4.5 text-[var(--accent)] opacity-75" />
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
                        日均投入
                      </div>
                      <div className="font-mono-num text-[21px] font-bold text-[var(--text-primary)] mt-0.5">
                        {fmtHM(avgDailyMinutes)}
                      </div>
                    </div>
                    <TrendingUp className="w-4.5 h-4.5 text-[#28A45E] opacity-80" />
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
                        待办完成率
                      </div>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="font-mono-num text-[21px] font-bold text-[var(--text-primary)]">
                          {taskCompletionPct}%
                        </span>
                        <span className="text-[11.5px] font-mono-num text-[var(--text-muted)]">
                          {doneTasksCount}/{aliveTasks.length}
                        </span>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4.5 h-4.5 text-[var(--accent)] opacity-75" />
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
                        连续专注
                      </div>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="font-mono-num text-[21px] font-bold text-[var(--text-primary)]">
                          {streakStats.current} 天
                        </span>
                        <span className="text-[11.5px] font-mono-num text-[var(--text-muted)]">
                          最长 {streakStats.longest} 天
                        </span>
                      </div>
                    </div>
                    <Flame className="w-4.5 h-4.5 text-[#D68B33] opacity-85" />
                  </div>
                </div>
              )}

              {/* Chapter Content */}
              {activeView === 'all' && (
                <>
                  {renderHeatmapModule(false)}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div className="xl:col-span-7">{renderTrendModule(false)}</div>
                    <div className="xl:col-span-5">{renderDistributionModule(false)}</div>
                  </div>
                  {renderDiagnosisModule(false)}
                </>
              )}

              {activeView === 'heatmap' && renderHeatmapModule(true)}
              {activeView === 'trend' && renderTrendModule(true)}
              {activeView === 'distribution' && renderDistributionModule(true)}
              {activeView === 'diagnosis' && renderDiagnosisModule(true)}
            </div>

            {/* RIGHT RESIZABLE DRILL-DOWN SPLIT PANE */}
            {drilldown && (
              <>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  onPointerDown={startSplitResize}
                  onDoubleClick={() => {
                    setRightWidth(DEFAULT_RIGHT_WIDTH)
                    window.localStorage.setItem(
                      INSIGHTS_RIGHT_WIDTH_KEY,
                      String(DEFAULT_RIGHT_WIDTH),
                    )
                  }}
                  title="左右拖动调整明细栏宽度，双击恢复默认"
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
                  <div className="shrink-0 px-5 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] uppercase tracking-wider">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {drilldown.kind === 'day' ? '单日真实明细' : '学科专属明细'}
                      </div>
                      <h3 className="text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                        {drilldown.kind === 'day' ? drilldown.label : `#${drilldown.tag}`}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrilldown(null)}
                      className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      title="收起明细 (ESC)"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    {drilldown.kind === 'day' && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/65">
                          <div className="text-[11px] text-[var(--text-muted)]">当日专注</div>
                          <div className="font-mono-num text-[18px] font-bold text-[var(--text-primary)] mt-0.5">
                            {drilldown.focusHours}h
                          </div>
                        </div>
                        <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]/65">
                          <div className="text-[11px] text-[var(--text-muted)]">完成待办</div>
                          <div className="font-mono-num text-[18px] font-bold text-[#28A45E] dark:text-[#66DF9A] mt-0.5">
                            {drilldown.tasksDone} 项
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
                        专注记录 ({drilldownRecords.sessions.length})
                      </div>
                      {drilldownRecords.sessions.length === 0 ? (
                        <div className="p-4 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)] text-center">
                          该维度下暂无详细专注日志
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {drilldownRecords.sessions.map((s) => (
                            <div
                              key={s.id}
                              className="p-3 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                                  {s.title}
                                </span>
                                {ratingBadge(s.rating)}
                              </div>
                              <div className="flex items-center gap-2 text-[11px] font-mono-num text-[var(--text-muted)]">
                                <span>{formatShortSlash(s.date)}</span>
                                <span>
                                  {minutesToTime(s.startMinutes)}-{minutesToTime(s.endMinutes)}
                                </span>
                                <span className="font-semibold text-[var(--accent)]">
                                  {s.durationMinutes}m
                                </span>
                              </div>
                              {s.notes && (
                                <p className="text-[11.5px] text-[var(--text-muted)] leading-snug pt-0.5">
                                  {s.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
                        关联待办 ({drilldownRecords.tasks.length})
                      </div>
                      {drilldownRecords.tasks.length === 0 ? (
                        <div className="p-4 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)] text-center">
                          暂无关联待办项
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {drilldownRecords.tasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-[9px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                            >
                              <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                                <button
                                  type="button"
                                  onClick={() => toggleTaskComplete(t.id)}
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                                    t.completed
                                      ? 'bg-[#4E9A74] border-[#4E9A74] text-white'
                                      : 'border-[var(--text-muted)]'
                                  }`}
                                >
                                  {t.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </button>
                                <span
                                  className={`text-[12.5px] truncate ${
                                    t.completed
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-[var(--text-primary)] font-medium'
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </label>
                              {t.focusMinutes > 0 && (
                                <span className="text-[11px] font-mono-num text-[var(--text-muted)] shrink-0">
                                  {t.focusMinutes}m
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 p-4 border-t border-[var(--border-subtle)]">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={exportMarkdown}
                    >
                      导出本周期文本报告
                    </Button>
                  </div>
                </aside>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
