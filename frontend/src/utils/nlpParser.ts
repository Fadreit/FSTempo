import { Priority } from '../types'
import { addDays, TODAY_STR } from './dateUtils'

export interface ParsedTaskInput {
  cleanTitle: string
  plannedDate: string | null
  dateLabel: string | null
  dueTime: string | null
  tags: string[]
  priority: Priority
}

/**
 * Pure local regex semantic quick-entry parser
 * Example: "明天 14:00 刷2024数学真题 #数学 !高"
 */
export function parseQuickTaskInput(raw: string): ParsedTaskInput {
  let working = raw.trim()
  let plannedDate: string | null = null
  let dateLabel: string | null = null
  let dueTime: string | null = null
  let priority: Priority = 'none'
  const tags: string[] = []

  // Extract hashtags: #数学 #英语
  const tagMatches = working.matchAll(/#([^\s#!]+)/g)
  for (const m of tagMatches) {
    const t = m[1].trim()
    if (t && !tags.includes(t)) tags.push(t)
  }
  working = working.replace(/#([^\s#!]+)/g, ' ')

  // Extract priority: !高 / !中 / !低 / !high / !medium / !low
  const prioMatch = working.match(/[!！](高|中|低|high|medium|low)/i)
  if (prioMatch) {
    const val = prioMatch[1].toLowerCase()
    if (val === '高' || val === 'high') priority = 'high'
    else if (val === '中' || val === 'medium') priority = 'medium'
    else if (val === '低' || val === 'low') priority = 'low'
    working = working.replace(prioMatch[0], ' ')
  }

  // Extract relative date
  if (/(今天|今日)/.test(working)) {
    plannedDate = TODAY_STR
    dateLabel = '今天'
    working = working.replace(/(今天|今日)/, ' ')
  } else if (/(明天|明日)/.test(working)) {
    plannedDate = addDays(TODAY_STR, 1)
    dateLabel = '明天'
    working = working.replace(/(明天|明日)/, ' ')
  } else if (/(后天|後日)/.test(working)) {
    plannedDate = addDays(TODAY_STR, 2)
    dateLabel = '后天'
    working = working.replace(/(后天|後日)/, ' ')
  } else {
    const mdMatch = working.match(/(\d{1,2})月(\d{1,2})[日号]?/)
    if (mdMatch) {
      const m = String(Number(mdMatch[1])).padStart(2, '0')
      const d = String(Number(mdMatch[2])).padStart(2, '0')
      plannedDate = `2026-${m}-${d}`
      dateLabel = `${Number(mdMatch[1])}月${Number(mdMatch[2])}日`
      working = working.replace(mdMatch[0], ' ')
    }
  }

  // Extract time HH:mm (or HH:mm-HH:mm -> take start)
  const timeMatch = working.match(/\b(\d{1,2}:\d{2})(?:-\d{1,2}:\d{2})?\b/)
  if (timeMatch) {
    const [hh, mm] = timeMatch[1].split(':')
    dueTime = `${hh.padStart(2, '0')}:${mm}`
    working = working.replace(timeMatch[0], ' ')
  }

  const cleanTitle = working.replace(/\s+/g, ' ').trim()

  return {
    cleanTitle,
    plannedDate,
    dateLabel,
    dueTime,
    tags,
    priority,
  }
}
