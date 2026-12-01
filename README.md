# FSTempo

**FSTempo（Free & Simple Tempo）** 是一款本地优先、轻量安静的 Windows 个人日程、待办、专注与复盘统计桌面工作台。

## 核心特性

- **五大核心视图**
  - **今日**：一屏整合当天时间轴日程、待办列表与专注进度，支持待办直接拖拽至时间轴排期。
  - **日程**：支持日 / 周 / 月三视图、农历与二十四节气、全天跨日日程、待排日程表与时间轴拖拽创建。
  - **待办**：支持智能视图、自定义分组与多标签管理、本地自然语言快速录入、子任务与日程双向绑定。
  - **专注**：内置番茄钟、正计时与自定义倒计时，支持灵感速记、可自由拖拽缩放的悬浮专注窗与全屏沉浸模式。
  - **统计**：提供坚持热力图、专注走势、时间分布与计划执行对比。
- **纯本地数据存储**：数据、备份、运行日志与内嵌视图缓存均集中保存在程序同级的 `data/` 目录中，无需注册账号，内置 SQLite（WAL 模式）实时持久化，支持一键备份导出与按类别清空。
- **细致的外观与交互体验**：浅色 / 深色主题圆形波纹过渡、五种主题强调色、离线高清晰中英文字体、四档全局字号与流畅物理弹簧动效。

## 技术栈

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Motion + Lucide Icons
- **Windows 桌面宿主与本地服务**：.NET 9 (`net9.0-windows`, WinForms) + Microsoft Edge WebView2 + ASP.NET Core 环回接口 (`127.0.0.1`) + `Microsoft.Data.Sqlite`

## 项目结构

```text
FSTempo/
├── desktop/        # .NET 9 Windows 桌面宿主、本地 REST API 与 SQLite 持久化层
├── frontend/       # React 19 + TypeScript + Vite 前端工程
├── docs/           # 版本变更记录与应用内嵌文档
└── scripts/        # 本地打包与资源构建脚本
```

## 本地开发与构建

### 环境要求

- Windows 10 / 11（x64）
- Node.js 20+
- .NET 9 SDK
- Microsoft Edge WebView2 Runtime

### 前端开发预览

```powershell
cd frontend
npm install
npm run dev
```

### 一键打包 Windows 桌面版

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1
```

构建完成后，产物输出至 `release\FSTempo-1.0.0\`（并同步生成压缩包），双击其中的 `FSTempo.exe` 即可运行。

## 开源协议

本项目基于 [GNU GPL-3.0](LICENSE) 协议开源。
