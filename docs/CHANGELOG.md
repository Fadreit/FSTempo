# Changelog（开发者更新日志）

本文件记录 FSTempo 每次版本号变动的完整技术变更（遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与语义化版本规范）。

## [1.0.0] - 2026-12-01

### Added
- **桌面宿主与本地后端（`desktop/`）**：
  - 基于 `.NET 9 (net9.0-windows)` + `WinForms` + `Microsoft Edge WebView2` 构建无边框可缩放桌面主窗体，支持系统托盘驻留、单实例 `Mutex` 与 `--headless` 无头后端模式。
  - 基于 `ASP.NET Core Kestrel` 本地环回接口（`127.0.0.1`）提供完整 `/api/*` REST 接口与 `resources/wwwroot` 静态资源 SPA 托管。
  - 基于 `Microsoft.Data.Sqlite`（WAL 模式）实现本地实时持久化，涵盖 `lists`、`tags`、`tasks`、`events`、`focus_sessions`、`day_markers`、`captured_thoughts`、`kv_settings` 数据表。
  - 新增本地备份导入/导出（`GET /api/backup/export`、`POST /api/backup/import`）、按类别选择性清空（`POST /api/backup/clear`）及系统外部链接/数据目录拉起接口。
- **五大核心工作台视图（`frontend/`）**：
  - **今日（TodayView）**：时间轴日程 + 待办双向联动 + 底部迷你专注胶囊 + 右侧滑出详情抽屉。
  - **日程（CalendarView）**：日/周/月视图、农历节气与法定节假日计算、全天跨日日程、待排日程表及时间轴拖拽排期。
  - **待办（TasksView）**：智能视图、自定义分组与多标签 CRUD、纯本地正则语义快录（`nlpParser.ts`）、子任务、拖拽排序与日程双向绑定。
  - **专注（FocusView）**：番茄钟 / 正计时 / 自定义倒计时、目标选择、专注闪念暂存、可自由拖拽缩放的悬浮专注窗、全屏沉浸模式与专注结算自评。
  - **统计（InsightsView）**：坚持热力图、专注趋势图、标签时间分布与计划对照统计。
- **动态交互与 Apple 风格 4 幕欢迎引导**：
  - 引入 `motion` 物理弹簧动效体系（`MotionConfig` 联动「流畅过渡动效」开关），升级 `Modal`、`SegmentedControl`、`Switch`、`Sidebar`、`Overlays`、`SettingsModal` 及抽屉的 `layoutId` 滑块与 `AnimatePresence` 对称进退场。
  - 接入 Edge WebView2 原生 `View Transitions API`，实现深/浅色主题点击处圆形波纹扩散过渡。
  - 重构全屏无边框 4 幕式 Apple 流体极光 × 波形脉冲欢迎引导页（开场笔触动画、单焦点交互式功能剧场、左控右览实时缩微工作台、收尾琴音过渡与重看数据保护）。
- **2K 高分屏清晰度与离线字体体系**：
  - 集成纯离线 WOFF2 字体包（`Inter Variable` 100–900 + `Noto Sans SC` 400/500/600/700 完整真实字重）。
  - 启用 `PerMonitorV2` 进程级高 DPI 声明，恢复 Windows DirectWrite 次像素 ClearType 渲染并清理常驻 `will-change: transform` 导致的灰度抗锯齿模糊问题。

### Changed
- 拆分高频跳动的 `FocusTimerContext`（`useFocusTimer`）独立于 `AppContext`，消除专注计时开启期间每秒触发全应用重渲染的隐性掉帧瓶颈；悬浮专注窗拖拽/缩放接入 `requestAnimationFrame` 合帧。
- 优化发布目录结构（`scripts/build-test.ps1`）：采用托管程序集单文件内存直载 + 原生库就地加载（零 C 盘自解压），静态资源与图标统一收纳于 `resources/`，全部运行数据与缓存严格保存在同级 `data/` 目录。
- `desktop/NuGet.config` 与 `scripts/build-test.ps1` 统一使用相对路径定位 `.fs-cache`，消除本机绝对路径硬编码。
