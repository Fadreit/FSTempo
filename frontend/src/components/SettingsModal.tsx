import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Palette,
  CalendarRange,
  Timer,
  Bell,
  Database,
  Keyboard,
  Info,
  Search,
  X,
  Check,
  Volume2,
  Play,
  Download,
  Upload,
  SlidersHorizontal,
  ArrowRight,
  ArrowLeft,
  FolderOpen,
  HardDrive,
  ChevronRight,
  Trash2,
  BookOpen,
  History,
  Scale,
  Tag,
} from 'lucide-react'
import { useApp, useFocusTimer } from '../store/AppContext'
import { Button, SegmentedControl, Switch } from './ui'
import {
  SPRING_SNAPPY,
  modalBackdropVariants,
  modalDialogVariants,
} from '../utils/motion'
import {
  AccentPreset,
  ClearDataOptions,
  FontFamilyPreset,
  FontSizePreset,
  Priority,
  SoundPreset,
  UiDensity,
} from '../types'
import { playFocusChime } from '../utils/sound'
import { BrandLogo, BrandWordmark, GitHubIcon } from './Icons'
import { SimpleMarkdown } from './SimpleMarkdown'
import aboutDocRaw from '../../../docs/ABOUT.md?raw'
import releaseNotesDocRaw from '../../../docs/RELEASE_NOTES.md?raw'
import licenseDocRaw from '../../../docs/LICENSE.md?raw'

const APP_VERSION = 'v1.0.0'
const GITHUB_REPO_URL = 'https://github.com/Fadreit/FSTempo'

type SettingsCategory = 'appearance' | 'schedule' | 'focus' | 'reminder' | 'data' | 'shortcuts' | 'about'
type AboutDocView = null | 'about' | 'releases' | 'license'

interface CategoryMeta {
  id: SettingsCategory
  label: string
  subtitle: string
  Icon: React.FC<{ className?: string }>
}

const CATEGORIES: CategoryMeta[] = [
  { id: 'appearance', label: '外观', subtitle: '主题、配色、字体与动效', Icon: Palette },
  { id: 'schedule', label: '日程', subtitle: '日历显示、时间范围与默认待办', Icon: CalendarRange },
  { id: 'focus', label: '专注', subtitle: '番茄时长、提示音与免打扰', Icon: Timer },
  { id: 'reminder', label: '提醒', subtitle: '每日早晚日程与总结提醒', Icon: Bell },
  { id: 'data', label: '数据', subtitle: '本地目录、备份恢复与按需清空', Icon: Database },
  { id: 'shortcuts', label: '快捷键', subtitle: '常用键盘与鼠标操作', Icon: Keyboard },
  { id: 'about', label: '关于', subtitle: '简介、更新记录与开源协议', Icon: Info },
]

const ACCENT_OPTIONS: {
  id: AccentPreset
  label: string
  swatch: string
  darkSwatch: string
}[] = [
  { id: 'indigo', label: '经典靛蓝', swatch: '#3B62C4', darkSwatch: '#5E84E8' },
  { id: 'emerald', label: '松针青绿', swatch: '#1F8A5B', darkSwatch: '#42BF86' },
  { id: 'violet', label: '雅致暮紫', swatch: '#6D4EC4', darkSwatch: '#977AE8' },
  { id: 'amber', label: '暖阳琥珀', swatch: '#B87222', darkSwatch: '#E09D49' },
  { id: 'slate', label: '冷静岩灰', swatch: '#475569', darkSwatch: '#94A3B8' },
]

const FONT_FAMILY_OPTIONS: {
  id: FontFamilyPreset
  label: string
  sample: string
  previewFamily: string
}[] = [
  {
    id: 'sans',
    label: '现代黑体',
    sample: '清晰利落 12:30',
    previewFamily: '"Inter Variable", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif',
  },
  {
    id: 'serif',
    label: '雅致宋体',
    sample: '纸感阅读 12:30',
    previewFamily: '"STZhongsong", "Songti SC", "SimSun", Georgia, serif',
  },
  {
    id: 'rounded',
    label: '温润圆体',
    sample: '轻松柔和 12:30',
    previewFamily: '"YouYuan", "Microsoft YaHei UI", sans-serif',
  },
  {
    id: 'mono',
    label: '清晰等宽',
    sample: '对齐规整 12:30',
    previewFamily: '"Cascadia Mono", "Consolas", "Microsoft YaHei UI", monospace',
  },
]

const SOUND_OPTIONS: { id: SoundPreset; label: string; desc: string }[] = [
  { id: 'crisp', label: '清脆风铃', desc: '明亮清脆' },
  { id: 'soft', label: '柔和琴音', desc: '轻柔舒缓' },
  { id: 'wood', label: '沉静木鱼', desc: '低沉短促' },
  { id: 'mute', label: '静音', desc: '仅界面提示' },
]

const SHORTCUTS: { keys: string[]; desc: string }[] = [
  { keys: ['空格键'], desc: '沉浸专注页暂停或继续计时' },
  { keys: ['Esc'], desc: '关闭弹窗、侧栏，或返回统计封面' },
  { keys: ['双击分隔线'], desc: '恢复左右分栏默认宽度' },
  { keys: ['鼠标滚轮'], desc: '专注自定义时 / 分 / 秒滚轮微调' },
  { keys: ['拖拽待办 → 时间轴'], desc: '直接排入日程并与待办双向关联' },
  { keys: ['双击周 / 月日期'], desc: '快速跳转到当天的日视图' },
]

interface SearchIndexEntry {
  category: SettingsCategory
  title: string
  desc: string
  keywords: string
}

const SEARCH_INDEX: SearchIndexEntry[] = [
  { category: 'appearance', title: '浅色 / 深色主题', desc: '切换浅色纸白或深色炭黑外观', keywords: '主题 浅色 深色 夜间 暗黑 纸白' },
  { category: 'appearance', title: '主题强调色', desc: '更换全局按钮与高亮色', keywords: '颜色 主题色 强调色 靛蓝 青绿 紫色 琥珀' },
  { category: 'appearance', title: '字体风格与字体大小', desc: '切换黑体、宋体、圆体、等宽及四档字号', keywords: '字体 字号 大小 宋体 黑体 圆体 等宽' },
  { category: 'appearance', title: '界面间距与流畅动效', desc: '调整紧凑程度与过渡动画开关', keywords: '密度 紧凑 动画 动效 丝滑' },
  { category: 'schedule', title: '农历与节假日显示', desc: '开关农历日期、节日与二十四节气标志', keywords: '农历 节假日 节日 节气 日历' },
  { category: 'schedule', title: '日程时间范围（00:00 - 24:00）', desc: '自定义每天时间轴显示的起止小时', keywords: '0点 24点 时间轴 范围 小时 周一 周日' },
  { category: 'schedule', title: '新建待办默认选项', desc: '预设默认紧急度与默认分组', keywords: '待办 默认 紧急度 分组 清单 收集箱' },
  { category: 'focus', title: '番茄钟时长与自动休息', desc: '调整专注、短休、长休分钟数', keywords: '番茄 专注 时长 短休 长休 休息' },
  { category: 'focus', title: '提示音与音量', desc: '试听四种音色并调节提示音量', keywords: '声音 提示音 音量 静音 风铃 琴音 木鱼' },
  { category: 'reminder', title: '每日早晚提醒', desc: '设定早间日程与晚间总结提醒时间', keywords: '提醒 播报 早间 晚间 总结' },
  { category: 'data', title: '本地存储目录', desc: '查看数据路径与一键打开文件夹', keywords: '存储 路径 文件夹 便携 数据' },
  { category: 'data', title: '备份、恢复与按需清空', desc: '导出或导入备份，按类别清空数据', keywords: '备份 导出 导入 恢复 清空 重置 分组 标签' },
  { category: 'shortcuts', title: '键盘与鼠标操作速查', desc: '查看常用快捷方式', keywords: '快捷键 键盘 鼠标 拖拽 滚轮' },
  { category: 'about', title: '关于 FSTempo', desc: '简介、更新记录、开源协议与项目主页', keywords: '关于 版本 开源 简介 更新记录 github' },
]

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

const DEFAULT_CLEAR_OPTIONS: ClearDataOptions = {
  tasks: true,
  events: true,
  focusSessions: true,
  lists: false,
  tags: false,
  thoughtsAndMarkers: true,
  preferences: false,
}

export const SettingsModal: React.FC = () => {
  const { showSettings } = useApp()
  return (
    <AnimatePresence>
      {showSettings && <SettingsModalContent key="settings-modal" />}
    </AnimatePresence>
  )
}

const SettingsModalContent: React.FC = () => {
  const {
    setShowSettings,
    setShowOnboarding,
    storageInfo,
    refreshStorageInfo,
    openDataFolder,
    openExternalUrl,
    theme,
    setTheme,
    showLunar,
    setShowLunar,
    showHolidays,
    setShowHolidays,
    lists,
    tags,
    tasks,
    events,
    focusSessions,
    dayMarkers,
    capturedThoughts,
    setFocusTargetMinutes,
    setFocusSoundPreset,
    preferences,
    updatePreferences,
    exportBackupJson,
    importBackupJson,
    clearAllData,
  } = useApp()
  const focus = useFocusTimer()

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('appearance')
  const [aboutDocView, setAboutDocView] = useState<AboutDocView>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [clearOpts, setClearOpts] = useState<ClearDataOptions>(DEFAULT_CLEAR_OPTIONS)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    void refreshStorageInfo()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showClearDialog) {
          setShowClearDialog(false)
        } else if (aboutDocView) {
          setAboutDocView(null)
        } else {
          setShowSettings(false)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showClearDialog, aboutDocView, setShowSettings, refreshStorageInfo])

  useEffect(() => {
    if (activeCategory === 'data') {
      void refreshStorageInfo()
    }
    if (activeCategory !== 'about') {
      setAboutDocView(null)
    }
  }, [activeCategory, refreshStorageInfo])

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    )
  }, [searchQuery])

  const activeMeta = CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0]
  const activeTaskCount = tasks.filter((t) => !t.deleted).length
  const anyClearSelected = Object.values(clearOpts).some(Boolean)

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void importBackupJson(reader.result)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const clearItems: {
    key: keyof ClearDataOptions
    label: string
    desc: string
    countLabel?: string
  }[] = [
    {
      key: 'tasks',
      label: '待办事项',
      desc: '清空全部待办及回收站内容',
      countLabel: `${tasks.length} 项`,
    },
    {
      key: 'events',
      label: '日程安排',
      desc: '清空日历日程与待排日程',
      countLabel: `${events.length} 项`,
    },
    {
      key: 'focusSessions',
      label: '专注记录',
      desc: '清空专注历史与统计图表记录',
      countLabel: `${focusSessions.length} 条`,
    },
    {
      key: 'lists',
      label: '自定义分组',
      desc: '删除所有自建分组（保留的待办将归为无分组）',
      countLabel: `${lists.length} 个`,
    },
    {
      key: 'tags',
      label: '自定义标签',
      desc: '删除全部标签库及条目上的标签关联',
      countLabel: `${tags.length} 个`,
    },
    {
      key: 'thoughtsAndMarkers',
      label: '日期标记与随手记',
      desc: '清空日历图标标记与专注随手记',
      countLabel: `${dayMarkers.length + capturedThoughts.length} 条`,
    },
    {
      key: 'preferences',
      label: '偏好设置',
      desc: '将主题、配色、字体与各项设置恢复默认',
    },
  ]

  const aboutDocsMeta: Record<
    Exclude<AboutDocView, null>,
    { title: string; subtitle: string; content: string }
  > = {
    about: {
      title: '简介',
      subtitle: '了解 FSTempo 的设计初衷与日常功能',
      content: aboutDocRaw,
    },
    releases: {
      title: '更新记录',
      subtitle: '面向使用者的版本亮点与体验改进',
      content: releaseNotesDocRaw,
    },
    license: {
      title: '开源协议',
      subtitle: 'GNU GPL-3.0 开源许可说明',
      content: licenseDocRaw,
    },
  }

  return (
    <motion.div
      variants={modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="absolute inset-0 bg-[#0F131C]/44 backdrop-blur-[3px]"
        onClick={() => setShowSettings(false)}
      />

      {/* Spacious Windows Desktop Dual-Pane Dialog */}
      <motion.div
        variants={modalDialogVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="relative w-[860px] max-w-[94vw] h-[618px] max-h-[86vh] rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] flex overflow-hidden"
      >
        {/* LEFT NAVIGATION SIDEBAR */}
        <aside className="w-[216px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col p-3.5 select-none">
          <div className="px-2 pt-1 pb-3 flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </div>
            <div className="text-[14.5px] font-bold text-[var(--text-primary)]">偏好设置</div>
          </div>

          {/* Search */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索设置..."
              className="w-full h-8 pl-8 pr-7 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Clean Single-Concept Tabs with Fluid Shared-Layout Indicator */}
          <nav className="space-y-1 flex-1 overflow-y-auto">
            {CATEGORIES.map(({ id, label, Icon }) => {
              const active = !searchQuery.trim() && activeCategory === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(id)
                    setAboutDocView(null)
                    setSearchQuery('')
                  }}
                  className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="settings-cat-active"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[9px] bg-[var(--accent-soft)] shadow-[inset_0_0_0_1px_var(--accent-border)]"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" />
                  <span className="relative z-10">{label}</span>
                </button>
              )
            })}
          </nav>

          {/* Subtle minimal footer */}
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] px-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <BrandLogo className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="font-medium text-[var(--text-secondary)]">FSTempo</span>
            </span>
            <span className="font-mono-num">{APP_VERSION}</span>
          </div>
        </aside>

        {/* RIGHT CONTENT PANE */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-surface)]">
          <div className="shrink-0 px-7 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeCategory === 'about' && aboutDocView && !searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setAboutDocView(null)}
                  className="w-7 h-7 rounded-[8px] bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="返回关于"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-[16.5px] font-bold text-[var(--text-primary)] truncate">
                  {searchQuery.trim()
                    ? `搜索「${searchQuery.trim()}」`
                    : activeCategory === 'about' && aboutDocView
                      ? aboutDocsMeta[aboutDocView].title
                      : activeMeta.label}
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
                  {searchQuery.trim()
                    ? `找到 ${searchResults.length} 项匹配设置`
                    : activeCategory === 'about' && aboutDocView
                      ? aboutDocsMeta[aboutDocView].subtitle
                      : activeMeta.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              title="关闭 (Esc)"
              className="w-8 h-8 rounded-[9px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-7 py-5 space-y-6">
            {searchQuery.trim() ? (
              searchResults.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <Search className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-50" />
                  <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                    没有找到相关设置
                  </div>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    可搜索「主题」「字体」「24点」「番茄」「备份」或「关于」
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResults.map((item) => {
                    const cat = CATEGORIES.find((c) => c.id === item.category)!
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => {
                          setActiveCategory(item.category)
                          setSearchQuery('')
                        }}
                        className="w-full text-left p-3.5 rounded-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/35 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            <span className="px-1.5 py-[1px] rounded-[5px] text-[10.5px] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                              {cat.label}
                            </span>
                          </div>
                          <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    )
                  })}
                </div>
              )
            ) : (
              <>
                {/* ======================================================= */}
                {/* TAB 1: 外观                                              */}
                {/* ======================================================= */}
                {activeCategory === 'appearance' && (
                  <div key="tab-appearance" className="space-y-6 animate-fade-slide">
                    {/* Theme Preview Cards */}
                    <section className="space-y-3">
                      <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
                        主题外观
                      </div>
                      <div className="grid grid-cols-2 gap-3.5">
                        <button
                          type="button"
                          onClick={(e) => setTheme('light', { x: e.clientX, y: e.clientY })}
                          className={`text-left p-3 rounded-[13px] border transition-all cursor-pointer ${
                            theme === 'light'
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20 bg-[var(--accent-soft)]/30'
                              : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <div className="h-[84px] rounded-[8px] border border-[#182238]/10 bg-[#FAF9F5] overflow-hidden flex shadow-xs">
                            <div className="w-12 bg-[#F2F5FA] border-r border-[#182238]/8 p-2 space-y-1.5">
                              <div className="w-4 h-1.5 rounded-full bg-[var(--accent)]" />
                              <div className="w-7 h-1.5 rounded-full bg-[#182238]/12" />
                              <div className="w-6 h-1.5 rounded-full bg-[#182238]/10" />
                              <div className="w-5 h-1.5 rounded-full bg-[#182238]/10" />
                            </div>
                            <div className="flex-1 p-2.5 space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="w-14 h-2 rounded-full bg-[#171B24]/75" />
                                <div className="w-8 h-3 rounded-[4px] bg-[var(--accent)]" />
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <div className="h-9 rounded-[5px] bg-[#E8EFFD] border-l-2 border-[#3B62C4] p-1">
                                  <div className="w-9 h-1.5 rounded-full bg-[#223A78]/50" />
                                </div>
                                <div className="h-9 rounded-[5px] bg-[#FDF2F2] border-l-2 border-[#D65B57] p-1">
                                  <div className="w-8 h-1.5 rounded-full bg-[#7C2927]/45" />
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between px-0.5">
                            <div>
                              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                                浅色纸白
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                柔和暖白，适合白天阅读
                              </div>
                            </div>
                            {theme === 'light' && (
                              <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => setTheme('dark', { x: e.clientX, y: e.clientY })}
                          className={`text-left p-3 rounded-[13px] border transition-all cursor-pointer ${
                            theme === 'dark'
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/22 bg-[var(--accent-soft)]/30'
                              : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <div className="h-[84px] rounded-[8px] border border-white/10 bg-[#171A21] overflow-hidden flex shadow-xs">
                            <div className="w-12 bg-[#13161D] border-r border-white/8 p-2 space-y-1.5">
                              <div className="w-4 h-1.5 rounded-full bg-[var(--accent)]" />
                              <div className="w-7 h-1.5 rounded-full bg-white/15" />
                              <div className="w-6 h-1.5 rounded-full bg-white/12" />
                              <div className="w-5 h-1.5 rounded-full bg-white/12" />
                            </div>
                            <div className="flex-1 p-2.5 space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="w-14 h-2 rounded-full bg-white/75" />
                                <div className="w-8 h-3 rounded-[4px] bg-[var(--accent)]" />
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <div className="h-9 rounded-[5px] bg-[#4A72E0]/25 border-l-2 border-[#698EF0] p-1">
                                  <div className="w-9 h-1.5 rounded-full bg-[#DBE5FF]/60" />
                                </div>
                                <div className="h-9 rounded-[5px] bg-[#D65854]/22 border-l-2 border-[#E37470] p-1">
                                  <div className="w-8 h-1.5 rounded-full bg-[#FDD8D7]/55" />
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between px-0.5">
                            <div>
                              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                                深色炭黑
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                低眩光暗色，适合夜间使用
                              </div>
                            </div>
                            {theme === 'dark' && (
                              <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                    </section>

                    {/* Accent Swatches */}
                    <section className="space-y-3">
                      <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
                        主题强调色
                      </div>
                      <div className="grid grid-cols-5 gap-2.5">
                        {ACCENT_OPTIONS.map((opt) => {
                          const active = preferences.accentPreset === opt.id
                          const dotColor = theme === 'dark' ? opt.darkSwatch : opt.swatch
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updatePreferences({ accentPreset: opt.id })}
                              className={`flex flex-col items-center gap-2 py-3 px-2 rounded-[11px] border transition-all cursor-pointer ${
                                active
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span
                                style={{ backgroundColor: dotColor }}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow-xs"
                              >
                                {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </span>
                              <span className="text-[11.5px] font-medium text-[var(--text-primary)]">
                                {opt.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    {/* Font Family Visual Selector */}
                    <section className="space-y-3">
                      <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
                        界面字体
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {FONT_FAMILY_OPTIONS.map((f) => {
                          const active = (preferences.fontFamily || 'sans') === f.id
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => updatePreferences({ fontFamily: f.id })}
                              className={`text-left p-3 rounded-[11px] border transition-all cursor-pointer ${
                                active
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]/45'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span
                                  style={{ fontFamily: f.previewFamily }}
                                  className="text-[13.5px] font-semibold text-[var(--text-primary)]"
                                >
                                  {f.label}
                                </span>
                                {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                              </div>
                              <div
                                style={{ fontFamily: f.previewFamily }}
                                className="text-[11.5px] text-[var(--text-muted)]"
                              >
                                {f.sample}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    {/* Font Size, Density & Motion */}
                    <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            字体大小
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            实时调整全软件文字尺寸
                          </div>
                        </div>
                        <SegmentedControl<FontSizePreset>
                          size="xs"
                          value={preferences.fontSize || 'md'}
                          onChange={(v) => updatePreferences({ fontSize: v })}
                          options={[
                            { value: 'sm', label: '小' },
                            { value: 'md', label: '标准' },
                            { value: 'lg', label: '偏大' },
                            { value: 'xl', label: '大号' },
                          ]}
                        />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            界面间距
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            紧凑模式可在小屏幕上显示更多条目
                          </div>
                        </div>
                        <SegmentedControl<UiDensity>
                          size="xs"
                          value={preferences.uiDensity}
                          onChange={(v) => updatePreferences({ uiDensity: v })}
                          options={[
                            { value: 'comfortable', label: '舒适' },
                            { value: 'compact', label: '紧凑' },
                          ]}
                        />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            流畅过渡动画
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            切页、弹窗与点击时的柔和微动效
                          </div>
                        </div>
                        <Switch
                          checked={preferences.smoothMotion !== false}
                          onChange={(v) => updatePreferences({ smoothMotion: v })}
                        />
                      </div>
                    </section>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 2: 日程                                              */}
                {/* ======================================================= */}
                {activeCategory === 'schedule' && (
                  <div key="tab-schedule" className="space-y-5 animate-fade-slide">
                    <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            显示农历
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            在今日与日历格子中展示农历日期
                          </div>
                        </div>
                        <Switch checked={showLunar} onChange={setShowLunar} />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            显示节假日与节气
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            标出法定休假「休」、传统节日和二十四节气
                          </div>
                        </div>
                        <Switch checked={showHolidays} onChange={setShowHolidays} />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            每周起始日
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            周视图与月视图第一列显示的星期
                          </div>
                        </div>
                        <SegmentedControl<'monday' | 'sunday'>
                          size="xs"
                          value={preferences.weekStartsOn}
                          onChange={(v) => updatePreferences({ weekStartsOn: v })}
                          options={[
                            { value: 'monday', label: '周一' },
                            { value: 'sunday', label: '周日' },
                          ]}
                        />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            日程时间范围（0 - 24 点）
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            自定义今日与日程时间轴显示的起止小时
                          </div>
                        </div>
                        <div className="flex items-center gap-2 font-mono-num text-[12px]">
                          <select
                            value={preferences.timelineStartHour}
                            onChange={(e) => {
                              const nextStart = Number(e.target.value)
                              const nextEnd = Math.max(nextStart + 1, preferences.timelineEndHour)
                              updatePreferences({
                                timelineStartHour: nextStart,
                                timelineEndHour: Math.min(24, nextEnd),
                              })
                            }}
                            className="h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            {Array.from({ length: 24 }, (_, h) => (
                              <option key={h} value={h}>
                                {String(h).padStart(2, '0')}:00
                              </option>
                            ))}
                          </select>
                          <span className="text-[var(--text-muted)]">至</span>
                          <select
                            value={preferences.timelineEndHour}
                            onChange={(e) => {
                              const nextEnd = Number(e.target.value)
                              const nextStart = Math.min(preferences.timelineStartHour, nextEnd - 1)
                              updatePreferences({
                                timelineStartHour: Math.max(0, nextStart),
                                timelineEndHour: nextEnd,
                              })
                            }}
                            className="h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            {Array.from({ length: 24 }, (_, idx) => {
                              const h = idx + 1
                              return (
                                <option
                                  key={h}
                                  value={h}
                                  disabled={h <= preferences.timelineStartHour}
                                >
                                  {String(h).padStart(2, '0')}:00
                                </option>
                              )
                            })}
                          </select>
                        </div>
                      </div>
                    </section>

                    <section className="space-y-2.5">
                      <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                        新建待办默认设置
                      </div>
                      <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                          <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            默认紧急度
                          </span>
                          <SegmentedControl<Priority>
                            size="xs"
                            value={preferences.defaultTaskPriority}
                            onChange={(v) => updatePreferences({ defaultTaskPriority: v })}
                            options={[
                              { value: 'none', label: '无' },
                              { value: 'low', label: '低' },
                              { value: 'medium', label: '中' },
                              { value: 'high', label: '高' },
                            ]}
                          />
                        </div>

                        <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                          <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            默认分组
                          </span>
                          <select
                            value={preferences.defaultTaskListId}
                            onChange={(e) =>
                              updatePreferences({ defaultTaskListId: e.target.value })
                            }
                            className="h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            <option value="list-inbox">无分组（收集箱）</option>
                            {lists.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 3: 专注                                              */}
                {/* ======================================================= */}
                {activeCategory === 'focus' && (
                  <div key="tab-focus" className="space-y-5 animate-fade-slide">
                    <section className="space-y-2.5">
                      <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                        番茄钟默认时长
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
                          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                            专注时长
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
                              {preferences.pomodoroFocusMins}
                              <span className="text-[12px] font-normal text-[var(--text-muted)] ml-1">
                                分钟
                              </span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = Math.max(5, preferences.pomodoroFocusMins - 5)
                                  updatePreferences({ pomodoroFocusMins: next })
                                  if (!focus.isRunning && focus.pomodoroPhase === 'focus') {
                                    setFocusTargetMinutes(next)
                                  }
                                }}
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = Math.min(120, preferences.pomodoroFocusMins + 5)
                                  updatePreferences({ pomodoroFocusMins: next })
                                  if (!focus.isRunning && focus.pomodoroPhase === 'focus') {
                                    setFocusTargetMinutes(next)
                                  }
                                }}
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
                          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                            短休时长
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
                              {preferences.pomodoroShortBreakMins}
                              <span className="text-[12px] font-normal text-[var(--text-muted)] ml-1">
                                分钟
                              </span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updatePreferences({
                                    pomodoroShortBreakMins: Math.max(
                                      1,
                                      preferences.pomodoroShortBreakMins - 1,
                                    ),
                                  })
                                }
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updatePreferences({
                                    pomodoroShortBreakMins: Math.min(
                                      20,
                                      preferences.pomodoroShortBreakMins + 1,
                                    ),
                                  })
                                }
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
                          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                            长休时长
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
                              {preferences.pomodoroLongBreakMins}
                              <span className="text-[12px] font-normal text-[var(--text-muted)] ml-1">
                                分钟
                              </span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updatePreferences({
                                    pomodoroLongBreakMins: Math.max(
                                      5,
                                      preferences.pomodoroLongBreakMins - 5,
                                    ),
                                  })
                                }
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updatePreferences({
                                    pomodoroLongBreakMins: Math.min(
                                      45,
                                      preferences.pomodoroLongBreakMins + 5,
                                    ),
                                  })
                                }
                                className="w-6 h-6 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[13px] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>

                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[var(--text-muted)]">
                          结束提示音
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            playFocusChime(focus.soundPreset, preferences.soundVolume)
                          }
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          试听
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        {SOUND_OPTIONS.map((s) => {
                          const active = focus.soundPreset === s.id
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setFocusSoundPreset(s.id)}
                              className={`text-left p-3 rounded-[11px] border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                                active
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div>
                                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                                  {s.label}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                  {s.desc}
                                </div>
                              </div>
                              {active && (
                                <Check className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                              )}
                            </button>
                          )
                        })}
                      </div>

                      <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 flex items-center gap-4">
                        <Volume2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        <span className="text-[12.5px] font-medium text-[var(--text-primary)] shrink-0">
                          音量
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={preferences.soundVolume}
                          onChange={(e) =>
                            updatePreferences({ soundVolume: Number(e.target.value) })
                          }
                          className="flex-1 accent-[var(--accent)] cursor-pointer"
                        />
                        <span className="w-10 text-right font-mono-num text-[12px] text-[var(--text-secondary)]">
                          {preferences.soundVolume}%
                        </span>
                      </div>
                    </section>

                    <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            专注期间免打扰
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            计时运行期间暂缓普通提醒
                          </div>
                        </div>
                        <Switch
                          checked={preferences.dndDuringFocus}
                          onChange={(v) => updatePreferences({ dndDuringFocus: v })}
                        />
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            专注结束后自动进入休息
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                            每轮番茄完成后自动准备短休计时
                          </div>
                        </div>
                        <Switch
                          checked={Boolean(preferences.autoStartBreak)}
                          onChange={(v) => updatePreferences({ autoStartBreak: v })}
                        />
                      </div>
                    </section>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 4: 提醒（仅每日定时提醒，已移除局域网同步）           */}
                {/* ======================================================= */}
                {activeCategory === 'reminder' && (
                  <div key="tab-reminder" className="space-y-5 animate-fade-slide">
                    <section className="space-y-2.5">
                      <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                        每日定时提醒
                      </div>
                      <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                              早间日程提醒
                            </div>
                            <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                              汇总当天日程与重点待办
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <input
                              type="time"
                              value={preferences.morningBroadcastTime}
                              disabled={!preferences.morningBroadcast}
                              onChange={(e) =>
                                updatePreferences({ morningBroadcastTime: e.target.value })
                              }
                              className="h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] disabled:opacity-45"
                            />
                            <Switch
                              checked={preferences.morningBroadcast}
                              onChange={(v) => updatePreferences({ morningBroadcast: v })}
                            />
                          </div>
                        </div>

                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                              晚间总结提醒
                            </div>
                            <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                              查看当天专注时长与待办完成情况
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <input
                              type="time"
                              value={preferences.eveningBroadcastTime}
                              disabled={!preferences.eveningBroadcast}
                              onChange={(e) =>
                                updatePreferences({ eveningBroadcastTime: e.target.value })
                              }
                              className="h-8 px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[12px] text-[var(--text-primary)] disabled:opacity-45"
                            />
                            <Switch
                              checked={preferences.eveningBroadcast}
                              onChange={(v) => updatePreferences({ eveningBroadcast: v })}
                            />
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 5: 数据                                              */}
                {/* ======================================================= */}
                {activeCategory === 'data' && (
                  <div key="tab-data" className="space-y-5 animate-fade-slide">
                    <section className="space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-muted)]">
                        <HardDrive className="w-3.5 h-3.5 text-[#2E9E6F]" />
                        本地存储目录
                      </div>

                      <div className="p-4 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                              全部数据保存在软件同级目录
                            </div>
                            <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                              数据库、备份、日志与缓存均集中保存在 data 文件夹，不写入系统盘
                            </div>
                          </div>
                          <Button
                            size="xs"
                            variant="secondary"
                            icon={<FolderOpen className="w-3.5 h-3.5" />}
                            onClick={() => void openDataFolder()}
                            className="shrink-0"
                          >
                            打开文件夹
                          </Button>
                        </div>

                        <div className="px-3 py-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[11.5px] text-[var(--text-secondary)] break-all">
                          {storageInfo?.dataDir || '软件所在目录\\data'}
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="px-3 py-2 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">数据体积</div>
                            <div className="font-mono-num text-[13.5px] font-semibold text-[var(--text-primary)] mt-0.5">
                              {storageInfo ? formatBytes(storageInfo.dbBytes) : '--'}
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">目录占用</div>
                            <div className="font-mono-num text-[13.5px] font-semibold text-[var(--text-primary)] mt-0.5">
                              {storageInfo ? formatBytes(storageInfo.totalBytes) : '--'}
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">本地备份</div>
                            <div className="font-mono-num text-[13.5px] font-semibold text-[var(--text-primary)] mt-0.5">
                              {storageInfo ? `${storageInfo.backupCount} 份` : '0 份'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>

                    <section className="space-y-2.5">
                      <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                        备份与清理
                      </div>

                      <div className="p-4 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-4">
                        <div className="grid grid-cols-5 gap-2">
                          <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">待办</div>
                            <div className="font-mono-num text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                              {activeTaskCount}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">日程</div>
                            <div className="font-mono-num text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                              {events.length}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">专注</div>
                            <div className="font-mono-num text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                              {focusSessions.length}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">分组</div>
                            <div className="font-mono-num text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                              {lists.length}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-[9px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] text-[var(--text-muted)]">标签</div>
                            <div className="font-mono-num text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                              {tags.length}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<Download className="w-3.5 h-3.5" />}
                            onClick={() => void exportBackupJson()}
                          >
                            导出备份文件
                          </Button>

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportFile}
                            className="hidden"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Upload className="w-3.5 h-3.5" />}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            从备份恢复
                          </Button>

                          <div className="ml-auto flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="danger"
                              icon={<Trash2 className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setClearOpts(DEFAULT_CLEAR_OPTIONS)
                                setShowClearDialog(true)
                              }}
                            >
                              清空数据
                            </Button>
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 6: 快捷键                                            */}
                {/* ======================================================= */}
                {activeCategory === 'shortcuts' && (
                  <div key="tab-shortcuts" className="space-y-4 animate-fade-slide">
                    <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                      {SHORTCUTS.map((sc) => (
                        <div
                          key={sc.desc}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <span className="text-[13px] text-[var(--text-primary)]">{sc.desc}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            {sc.keys.map((k) => (
                              <kbd
                                key={k}
                                className="px-2.5 py-0.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_1px_0_var(--border-subtle)] font-mono-num text-[11.5px] font-medium text-[var(--text-primary)]"
                              >
                                {k}
                              </kbd>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ======================================================= */}
                {/* TAB 7: 关于（简约美观 + 文档单源嵌入 + 底部圆形 GitHub）  */}
                {/* ======================================================= */}
                {activeCategory === 'about' &&
                  (aboutDocView ? (
                    <div
                      key={`about-doc-${aboutDocView}`}
                      className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 animate-fade-slide"
                    >
                      <SimpleMarkdown content={aboutDocsMeta[aboutDocView].content} />
                    </div>
                  ) : (
                    <div
                      key="tab-about"
                      className="flex flex-col items-center justify-between min-h-[450px] py-3 animate-fade-slide"
                    >
                      {/* Minimalist Brand Hero */}
                      <div className="flex flex-col items-center text-center pt-2">
                        <div className="w-16 h-16 rounded-[18px] bg-white border border-[#182238]/12 shadow-[0_8px_24px_rgba(16,24,40,0.09)] flex items-center justify-center mb-4 text-[#1C2028]">
                          <BrandLogo className="w-10 h-10" inheritColor />
                        </div>
                        <BrandWordmark size="lg" />
                        <p className="text-[12.5px] text-[var(--text-muted)] mt-2">
                          Free &amp; Simple Tempo · 自由、简约的本地日程与专注工具
                        </p>
                      </div>

                      {/* Clean Grouped Info List */}
                      <div className="w-full max-w-[460px] mt-6 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                        <div className="px-4 py-3.5 flex items-center justify-between">
                          <span className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--text-primary)]">
                            <Tag className="w-4 h-4 text-[var(--text-muted)]" />
                            当前版本
                          </span>
                          <span className="font-mono-num text-[12.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                            {APP_VERSION}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAboutDocView('about')}
                          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer group"
                        >
                          <span className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--text-primary)]">
                            <BookOpen className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
                            简介
                          </span>
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)] transition-all" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setAboutDocView('releases')}
                          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer group"
                        >
                          <span className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--text-primary)]">
                            <History className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
                            更新记录
                          </span>
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)] transition-all" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setAboutDocView('license')}
                          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer group"
                        >
                          <span className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--text-primary)]">
                            <Scale className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
                            开源协议
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                            <span>GPL-3.0</span>
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)] transition-all" />
                          </span>
                        </button>
                      </div>

                      {/* Bottom Circular GitHub Icon Button & Replay Guide */}
                      <div className="pt-5 pb-1 flex flex-col items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void openExternalUrl(GITHUB_REPO_URL)}
                          title={`访问 GitHub 项目主页 (${GITHUB_REPO_URL})`}
                          aria-label="访问 GitHub 项目主页"
                          className="w-10 h-10 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)] hover:border-transparent hover:-translate-y-0.5 shadow-[0_2px_10px_rgba(16,24,40,0.06)] flex items-center justify-center transition-all duration-200 cursor-pointer"
                        >
                          <GitHubIcon className="w-[19px] h-[19px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSettings(false)
                            setShowOnboarding(true)
                          }}
                          className="text-[11.5px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        >
                          重新查看欢迎引导
                        </button>
                      </div>
                    </div>
                  ))}
              </>
            )}
          </div>
        </div>

        {/* SECONDARY SELECTIVE CLEAR DATA DIALOG */}
        <AnimatePresence>
          {showClearDialog && (
            <motion.div
              key="clear-data-backdrop"
              variants={modalBackdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0F131C]/42 backdrop-blur-[3px]"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setShowClearDialog(false)
              }}
            >
              <motion.div
                key="clear-data-dialog"
                variants={modalDialogVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="w-full max-w-[440px] rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-float)] overflow-hidden"
              >
              <div className="px-5 pt-4 pb-3 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)]">
                    选择要清空的数据
                  </h3>
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    勾选需要清理的类别，清空后无法撤销，建议先导出备份
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClearDialog(false)}
                  className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between text-[11.5px] px-1">
                  <span className="text-[var(--text-muted)]">按类别自由选择</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setClearOpts({
                          tasks: true,
                          events: true,
                          focusSessions: true,
                          lists: true,
                          tags: true,
                          thoughtsAndMarkers: true,
                          preferences: true,
                        })
                      }
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      全选
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setClearOpts({
                          tasks: false,
                          events: false,
                          focusSessions: false,
                          lists: false,
                          tags: false,
                          thoughtsAndMarkers: false,
                          preferences: false,
                        })
                      }
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      取消全选
                    </button>
                  </div>
                </div>

                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)] max-h-[300px] overflow-y-auto">
                  {clearItems.map((item) => {
                    const checked = clearOpts[item.key]
                    return (
                      <label
                        key={item.key}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/55 transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setClearOpts((prev) => ({ ...prev, [item.key]: e.target.checked }))
                            }
                            className="mt-0.5 accent-[var(--accent)] cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                              {item.desc}
                            </div>
                          </div>
                        </div>
                        {item.countLabel && (
                          <span className="shrink-0 text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                            {item.countLabel}
                          </span>
                        )}
                      </label>
                    )
                  })}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowClearDialog(false)}
                  >
                    取消
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={!anyClearSelected}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => {
                      void clearAllData(clearOpts)
                      setShowClearDialog(false)
                    }}
                  >
                    确认清空所选
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
