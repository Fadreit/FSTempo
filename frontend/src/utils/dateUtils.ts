export function formatDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getTodayStr(): string {
  return formatDateStr(new Date())
}

export function getCurrentTimeMinutes(): number {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

// Live initial values synced to the user's computer clock
export const TODAY_STR = getTodayStr()
export const CURRENT_TIME_MINUTES = getCurrentTimeMinutes()

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDate(dateStr)
  d.setDate(d.getDate() + days)
  return formatDateStr(d)
}

export function diffDays(fromStr: string, toStr: string): number {
  const a = parseDate(fromStr)
  const b = parseDate(toStr)
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24))
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function snapMinutes(minutes: number, step = 15): number {
  return Math.round(minutes / step) * step
}

export function getWeekdayName(dateStr: string): string {
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return names[parseDate(dateStr).getDay()]
}

export function getFullWeekdayName(dateStr: string): string {
  const names = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  return names[parseDate(dateStr).getDay()]
}

export function formatMonthDay(dateStr: string): string {
  const d = parseDate(dateStr)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function formatShortSlash(dateStr: string): string {
  const d = parseDate(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

export function getWeekStartMonday(dateStr: string, weekStartsOn: 'monday' | 'sunday' = 'monday'): string {
  const d = parseDate(dateStr)
  const day = d.getDay()
  const diff = weekStartsOn === 'sunday' ? -day : day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return formatDateStr(d)
}

export function getWeekDates(anchorDateStr: string, weekStartsOn: 'monday' | 'sunday' = 'monday'): string[] {
  const start = getWeekStartMonday(anchorDateStr, weekStartsOn)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function getMonthGridDates(
  year: number,
  monthIndex0: number,
  weekStartsOn: 'monday' | 'sunday' = 'monday',
): string[] {
  const firstDay = new Date(year, monthIndex0, 1)
  const dayOfWeek = firstDay.getDay()
  const offset = weekStartsOn === 'sunday' ? -dayOfWeek : dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const start = new Date(year, monthIndex0, 1 + offset)
  const lastDay = new Date(year, monthIndex0 + 1, 0)
  const totalDays = Math.abs(offset) + lastDay.getDate()
  const cellCount = totalDays > 35 ? 42 : 35
  return Array.from({ length: cellCount }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return formatDateStr(d)
  })
}

export interface LunarMeta {
  lunar: string
  solarTerm?: string
  holidayName?: string
  holidayBadge?: '休' | '班'
  holidayIcon?: 'firework' | 'snowflake' | 'moon' | 'lantern'
}

const LUNAR_DAY_NAMES = [
  '',
  '初一',
  '初二',
  '初三',
  '初四',
  '初五',
  '初六',
  '初七',
  '初八',
  '初九',
  '初十',
  '十一',
  '十二',
  '十三',
  '十四',
  '十五',
  '十六',
  '十七',
  '十八',
  '十九',
  '二十',
  '廿一',
  '廿二',
  '廿三',
  '廿四',
  '廿五',
  '廿六',
  '廿七',
  '廿八',
  '廿九',
  '三十',
]

const LUNAR_MONTH_NAMES: Record<number, string> = {
  1: '正月',
  2: '二月',
  3: '三月',
  4: '四月',
  5: '五月',
  6: '六月',
  7: '七月',
  8: '八月',
  9: '九月',
  10: '十月',
  11: '冬月',
  12: '腊月',
}

// Fixed solar holidays & key seasonal solar terms (MM-DD)
const SOLAR_FESTIVALS: Record<
  string,
  { holidayName?: string; solarTerm?: string; holidayBadge?: '休'; holidayIcon?: LunarMeta['holidayIcon'] }
> = {
  '01-01': { holidayName: '元旦', holidayBadge: '休', holidayIcon: 'firework' },
  '01-05': { solarTerm: '小寒', holidayIcon: 'snowflake' },
  '01-20': { solarTerm: '大寒', holidayIcon: 'snowflake' },
  '02-04': { solarTerm: '立春' },
  '03-20': { solarTerm: '春分' },
  '04-04': { holidayName: '清明', solarTerm: '清明', holidayBadge: '休' },
  '05-01': { holidayName: '劳动节', holidayBadge: '休', holidayIcon: 'firework' },
  '06-21': { solarTerm: '夏至' },
  '08-07': { solarTerm: '立秋' },
  '09-23': { solarTerm: '秋分' },
  '10-01': { holidayName: '国庆节', holidayBadge: '休', holidayIcon: 'firework' },
  '11-07': { solarTerm: '立冬' },
  '11-22': { solarTerm: '小雪', holidayIcon: 'snowflake' },
  '12-07': { solarTerm: '大雪', holidayIcon: 'snowflake' },
  '12-21': { solarTerm: '冬至', holidayIcon: 'snowflake' },
}

const lunarFormatter =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' })
    : null

const lunarCache = new Map<string, LunarMeta>()

export function getLunarMeta(dateStr: string): LunarMeta {
  const cached = lunarCache.get(dateStr)
  if (cached) return cached

  const d = parseDate(dateStr)
  let lunarMonthNum = 0
  let lunarDayNum = 0
  let isLeap = false
  let lunarLabel = ''

  if (lunarFormatter) {
    try {
      const parts = lunarFormatter.formatToParts(d)
      const mStr = parts.find((p) => p.type === 'month')?.value || ''
      const dStr = parts.find((p) => p.type === 'day')?.value || ''
      isLeap = mStr.includes('闰')
      const mDigits = parseInt(mStr.replace(/[^\d]/g, ''), 10)
      if (!Number.isNaN(mDigits)) {
        lunarMonthNum = mDigits
      } else {
        const cnMap: Record<string, number> = {
          正: 1, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 冬: 11, 腊: 12,
        }
        const cleaned = mStr.replace(/[闰月]/g, '')
        lunarMonthNum = cnMap[cleaned] || 1
      }
      lunarDayNum = parseInt(dStr.replace(/[^\d]/g, ''), 10) || 1
      const mName = `${isLeap ? '闰' : ''}${LUNAR_MONTH_NAMES[lunarMonthNum] || `${lunarMonthNum}月`}`
      const dName = LUNAR_DAY_NAMES[lunarDayNum] || `初${lunarDayNum}`
      lunarLabel = lunarDayNum === 1 ? `${mName}初一` : `${mName}${dName}`
    } catch {
      lunarLabel = ''
    }
  }

  const mmdd = dateStr.slice(5)
  const solar = SOLAR_FESTIVALS[mmdd]
  const meta: LunarMeta = {
    lunar: lunarLabel || '农历',
    solarTerm: solar?.solarTerm,
    holidayName: solar?.holidayName,
    holidayBadge: solar?.holidayBadge,
    holidayIcon: solar?.holidayIcon,
  }

  // Traditional lunar festivals
  if (!isLeap && lunarMonthNum === 1 && lunarDayNum === 1) {
    meta.holidayName = '春节'
    meta.holidayBadge = '休'
    meta.holidayIcon = 'lantern'
  } else if (!isLeap && lunarMonthNum === 1 && lunarDayNum === 15) {
    meta.holidayName = '元宵节'
    meta.holidayIcon = 'lantern'
  } else if (!isLeap && lunarMonthNum === 5 && lunarDayNum === 5) {
    meta.holidayName = '端午节'
    meta.holidayBadge = '休'
  } else if (!isLeap && lunarMonthNum === 8 && lunarDayNum === 15) {
    meta.holidayName = '中秋节'
    meta.holidayBadge = '休'
    meta.holidayIcon = 'moon'
  } else if (!isLeap && lunarMonthNum === 12 && lunarDayNum === 8) {
    meta.holidayName = '腊八节'
  }

  lunarCache.set(dateStr, meta)
  return meta
}

export interface PositionedEvent<T> {
  event: T
  col: number
  totalCols: number
  hasConflict: boolean
}

/**
 * Interval-graph column packer for overlapping events on a single day timeline
 */
export function layoutOverlappingEvents<
  T extends { id: string; startMinutes: number; endMinutes: number },
>(events: T[]): PositionedEvent<T>[] {
  if (events.length === 0) return []
  const sorted = [...events].sort(
    (a, b) => a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes,
  )

  const clusters: T[][] = []
  let currentCluster: T[] = []
  let clusterEnd = -1

  for (const ev of sorted) {
    if (currentCluster.length === 0 || ev.startMinutes < clusterEnd) {
      currentCluster.push(ev)
      clusterEnd = Math.max(clusterEnd, ev.endMinutes)
    } else {
      clusters.push(currentCluster)
      currentCluster = [ev]
      clusterEnd = ev.endMinutes
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster)

  const result: PositionedEvent<T>[] = []
  for (const cluster of clusters) {
    const colEnds: number[] = []
    const assignments: { event: T; col: number }[] = []

    for (const ev of cluster) {
      let placed = -1
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= ev.startMinutes) {
          placed = c
          colEnds[c] = ev.endMinutes
          break
        }
      }
      if (placed === -1) {
        placed = colEnds.length
        colEnds.push(ev.endMinutes)
      }
      assignments.push({ event: ev, col: placed })
    }

    const totalCols = colEnds.length
    for (const a of assignments) {
      result.push({ event: a.event, col: a.col, totalCols, hasConflict: totalCols > 1 })
    }
  }

  return result
}
