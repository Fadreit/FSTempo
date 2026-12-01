import {
  CalendarEvent,
  CapturedThought,
  ClearDataOptions,
  DayMarker,
  FocusSession,
  StorageInfo,
  TagItem,
  TaskItem,
  TaskList,
  UiState,
  UserPreferences,
} from '../types'

declare global {
  interface Window {
    chrome?: {
      webview?: {
        postMessage: (message: unknown) => void
      }
    }
  }
}

export interface BootstrapResponse {
  lists: TaskList[]
  tags?: TagItem[]
  tasks: TaskItem[]
  events: CalendarEvent[]
  focusSessions: FocusSession[]
  dayMarkers: DayMarker[]
  capturedThoughts: CapturedThought[]
  preferences: Partial<UserPreferences>
  uiState: Partial<UiState>
  storage?: StorageInfo
}

export interface BackupPayload {
  app: 'FSTempo'
  version: string
  exportedAt: string
  theme?: 'light' | 'dark'
  showLunar?: boolean
  showHolidays?: boolean
  showFocusMapping?: boolean
  uiState?: Partial<UiState>
  preferences?: Partial<UserPreferences>
  lists?: TaskList[]
  tags?: TagItem[]
  tasks?: TaskItem[]
  events?: CalendarEvent[]
  dayMarkers?: DayMarker[]
  focusSessions?: FocusSession[]
  capturedThoughts?: CapturedThought[]
  savedBackupFile?: string
}

export interface RawStorageResponse {
  dataDir?: string
  dbPath?: string
  backupsDir?: string
  logsDir?: string
  dbBytes?: number
  dbSizeBytes?: number
  totalBytes?: number
  totalDataDirBytes?: number
  backupCount?: number
  portableMode?: boolean
}

function resolveApiBase(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host === '127.0.0.1' || host === 'localhost') {
      // If served directly from embedded .NET host (same origin), use empty base
      if (window.location.port && window.location.port !== '5173') {
        return ''
      }
    }
  }
  const envBase = (import.meta.env?.VITE_API_BASE as string | undefined) || ''
  return envBase.replace(/\/$/, '')
}

const API_BASE = resolveApiBase()

function normalizeStorage(raw?: RawStorageResponse | null): StorageInfo | undefined {
  if (!raw || !raw.dataDir) return undefined
  return {
    dataDir: raw.dataDir,
    dbPath: raw.dbPath,
    backupsDir: raw.backupsDir,
    logsDir: raw.logsDir,
    dbBytes: Number(raw.dbBytes ?? raw.dbSizeBytes ?? 0),
    totalBytes: Number(raw.totalBytes ?? raw.totalDataDirBytes ?? 0),
    backupCount: Number(raw.backupCount ?? 0),
    portableMode: raw.portableMode ?? true,
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 6000,
): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers as Record<string, string> | undefined),
    }
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const text = await res.text()
    if (!text) return undefined as T
    return JSON.parse(text) as T
  } finally {
    window.clearTimeout(timer)
  }
}

export async function fetchBootstrap(): Promise<BootstrapResponse> {
  const raw = await requestJson<BootstrapResponse & { storage?: RawStorageResponse }>(
    '/api/bootstrap',
    { method: 'GET' },
    4000,
  )
  return {
    ...raw,
    storage: normalizeStorage(raw.storage),
  }
}

export async function apiUpsertList(list: TaskList): Promise<void> {
  await requestJson(`/api/lists/${encodeURIComponent(list.id)}`, {
    method: 'PUT',
    body: JSON.stringify(list),
  })
}

export async function apiDeleteList(id: string): Promise<void> {
  await requestJson(`/api/lists/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertTag(tag: TagItem): Promise<void> {
  await requestJson(`/api/tags/${encodeURIComponent(tag.id)}`, {
    method: 'PUT',
    body: JSON.stringify(tag),
  })
}

export async function apiDeleteTag(id: string): Promise<void> {
  await requestJson(`/api/tags/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertTask(task: TaskItem): Promise<void> {
  await requestJson(`/api/tasks/${encodeURIComponent(task.id)}`, {
    method: 'PUT',
    body: JSON.stringify(task),
  })
}

export async function apiReorderTasks(orders: { id: string; order: number }[]): Promise<void> {
  await requestJson('/api/tasks/reorder', {
    method: 'POST',
    body: JSON.stringify(orders),
  })
}

export async function apiDeleteTask(id: string): Promise<void> {
  await requestJson(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertEvent(event: CalendarEvent): Promise<void> {
  await requestJson(`/api/events/${encodeURIComponent(event.id)}`, {
    method: 'PUT',
    body: JSON.stringify(event),
  })
}

export async function apiDeleteEvent(id: string): Promise<void> {
  await requestJson(`/api/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertFocusSession(session: FocusSession): Promise<void> {
  await requestJson(`/api/focus-sessions/${encodeURIComponent(session.id)}`, {
    method: 'PUT',
    body: JSON.stringify(session),
  })
}

export async function apiDeleteFocusSession(id: string): Promise<void> {
  await requestJson(`/api/focus-sessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertDayMarker(marker: DayMarker): Promise<void> {
  await requestJson(`/api/day-markers/${encodeURIComponent(marker.date)}`, {
    method: 'PUT',
    body: JSON.stringify(marker),
  })
}

export async function apiDeleteDayMarker(date: string): Promise<void> {
  await requestJson(`/api/day-markers/${encodeURIComponent(date)}`, {
    method: 'DELETE',
  })
}

export async function apiUpsertThought(thought: CapturedThought): Promise<void> {
  await requestJson(`/api/thoughts/${encodeURIComponent(thought.id)}`, {
    method: 'PUT',
    body: JSON.stringify(thought),
  })
}

export async function apiDeleteThought(id: string): Promise<void> {
  await requestJson(`/api/thoughts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function apiSavePreferences(
  preferences?: UserPreferences,
  uiState?: UiState,
): Promise<void> {
  await requestJson('/api/preferences', {
    method: 'PUT',
    body: JSON.stringify({ preferences, uiState }),
  })
}

export async function apiExportBackup(): Promise<BackupPayload> {
  return requestJson<BackupPayload>('/api/backup/export', { method: 'GET' }, 10000)
}

export async function apiImportBackup(payload: BackupPayload): Promise<BootstrapResponse> {
  const raw = await requestJson<BootstrapResponse & { storage?: RawStorageResponse }>(
    '/api/backup/import',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    10000,
  )
  return {
    ...raw,
    storage: normalizeStorage(raw.storage),
  }
}

export async function apiResetDemoData(): Promise<BootstrapResponse> {
  const raw = await requestJson<BootstrapResponse & { storage?: RawStorageResponse }>(
    '/api/backup/reset',
    { method: 'POST' },
    10000,
  )
  return {
    ...raw,
    storage: normalizeStorage(raw.storage),
  }
}

export async function apiClearAllData(options?: ClearDataOptions): Promise<BootstrapResponse> {
  const raw = await requestJson<BootstrapResponse & { storage?: RawStorageResponse }>(
    '/api/backup/clear',
    {
      method: 'POST',
      body: options ? JSON.stringify(options) : undefined,
    },
    10000,
  )
  return {
    ...raw,
    storage: normalizeStorage(raw.storage),
  }
}

export async function apiGetStorageInfo(): Promise<StorageInfo | undefined> {
  const raw = await requestJson<RawStorageResponse>('/api/system/storage', { method: 'GET' }, 4000)
  return normalizeStorage(raw)
}

export async function apiOpenDataDir(): Promise<void> {
  await requestJson('/api/system/open-data-dir', { method: 'POST' }, 4000)
}

export async function apiOpenExternalUrl(url: string): Promise<void> {
  await requestJson('/api/system/open-url', {
    method: 'POST',
    body: JSON.stringify({ url }),
  }, 4000)
}

type WindowAction = 'minimize' | 'maximize' | 'close' | 'drag'

function sendWindowAction(action: WindowAction): void {
  if (typeof window === 'undefined') return
  const webview = window.chrome?.webview
  if (webview && typeof webview.postMessage === 'function') {
    webview.postMessage({ type: 'window', action })
    return
  }
  void requestJson('/api/system/window', {
    method: 'POST',
    body: JSON.stringify({ action }),
  }).catch(() => {
    // Running in plain browser preview without desktop host; ignore silently
  })
}

export const desktopWindow = {
  isDesktopHost(): boolean {
    return typeof window !== 'undefined' && Boolean(window.chrome?.webview?.postMessage)
  },
  minimize(): void {
    sendWindowAction('minimize')
  },
  maximize(): void {
    sendWindowAction('maximize')
  },
  close(): void {
    sendWindowAction('close')
  },
  startDrag(): void {
    sendWindowAction('drag')
  },
}
