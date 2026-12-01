using System.Text.Json;
using Microsoft.Data.Sqlite;
using FSTempo.Models;

namespace FSTempo.Data;

public sealed class Database
{
    private readonly object _sync = new();
    private readonly string _dataDir;
    private readonly string _dbPath;
    private readonly string _backupsDir;
    private readonly string _logsDir;
    private readonly string _connectionString;

    public string DataDir => _dataDir;
    public string DbPath => _dbPath;
    public string BackupsDir => _backupsDir;
    public string LogsDir => _logsDir;

    public Database(string dataDir)
    {
        _dataDir = Path.GetFullPath(dataDir);
        _dbPath = Path.Combine(_dataDir, "fstempo.db");
        _backupsDir = Path.Combine(_dataDir, "backups");
        _logsDir = Path.Combine(_dataDir, "logs");

        Directory.CreateDirectory(_dataDir);
        Directory.CreateDirectory(_backupsDir);
        Directory.CreateDirectory(_logsDir);

        var builder = new SqliteConnectionStringBuilder
        {
            DataSource = _dbPath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Cache = SqliteCacheMode.Shared,
        };
        _connectionString = builder.ToString();
    }

    private SqliteConnection OpenConnection()
    {
        var conn = new SqliteConnection(_connectionString);
        conn.Open();
        using var pragma = conn.CreateCommand();
        pragma.CommandText = """
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;
            PRAGMA busy_timeout = 5000;
            """;
        pragma.ExecuteNonQuery();
        return conn;
    }

    public void EnsureInitialized()
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                CREATE TABLE IF NOT EXISTS meta (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS lists (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    color TEXT NOT NULL,
                    sort_order INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS tags (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL UNIQUE,
                    color TEXT NOT NULL,
                    sort_order INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    data_json TEXT NOT NULL,
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS events (
                    id TEXT PRIMARY KEY,
                    date TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);

                CREATE TABLE IF NOT EXISTS focus_sessions (
                    id TEXT PRIMARY KEY,
                    date TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_focus_sessions_date ON focus_sessions(date);

                CREATE TABLE IF NOT EXISTS day_markers (
                    date TEXT PRIMARY KEY,
                    icon TEXT NOT NULL,
                    label TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS captured_thoughts (
                    id TEXT PRIMARY KEY,
                    text TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS kv_settings (
                    key TEXT PRIMARY KEY,
                    value_json TEXT NOT NULL
                );
                """;
            cmd.ExecuteNonQuery();

            using var check = conn.CreateCommand();
            check.CommandText = "SELECT value FROM meta WHERE key = 'seeded';";
            var seeded = check.ExecuteScalar() as string;

            if (seeded != "1")
            {
                using var tx = conn.BeginTransaction();
                SeedInitialDataInternal(conn, tx);
                tx.Commit();
            }
            else
            {
                using var checkTags = conn.CreateCommand();
                checkTags.CommandText = "SELECT value FROM meta WHERE key = 'tags_initialized';";
                var tagsInit = checkTags.ExecuteScalar() as string;
                if (tagsInit != "1")
                {
                    using var tx = conn.BeginTransaction();
                    var existingTagNames = new HashSet<string>(StringComparer.Ordinal);
                    foreach (var t in ReadTasks(conn))
                    {
                        foreach (var tg in t.Tags)
                        {
                            if (!string.IsNullOrWhiteSpace(tg)) existingTagNames.Add(tg.Trim());
                        }
                    }
                    foreach (var ev in ReadEvents(conn))
                    {
                        foreach (var tg in ev.Tags)
                        {
                            if (!string.IsNullOrWhiteSpace(tg)) existingTagNames.Add(tg.Trim());
                        }
                    }
                    var idx = 0;
                    foreach (var name in existingTagNames)
                    {
                        InsertTag(conn, tx, new TagItem
                        {
                            Id = $"tag-{idx + 1}",
                            Name = name,
                            Color = DefaultTagColor(name),
                        }, idx);
                        idx++;
                    }
                    SetMeta(conn, tx, "tags_initialized", "1");
                    tx.Commit();
                }
            }
        }
    }

    public BootstrapPayload GetBootstrap()
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            return new BootstrapPayload
            {
                Lists = ReadLists(conn),
                Tags = ReadTags(conn),
                Tasks = ReadTasks(conn),
                Events = ReadEvents(conn),
                FocusSessions = ReadFocusSessions(conn),
                DayMarkers = ReadDayMarkers(conn),
                CapturedThoughts = ReadThoughts(conn),
                Preferences = ReadKv(conn, "preferences", UserPreferences.CreateDefault),
                UiState = ReadKv(conn, "uiState", UiState.CreateDefault),
                Storage = GetStorageInfoUnsafe(),
            };
        }
    }

    public TaskList UpsertList(TaskList list)
    {
        if (string.IsNullOrWhiteSpace(list.Id))
        {
            list.Id = $"list-{Guid.NewGuid():N}"[..16];
        }
        if (string.IsNullOrWhiteSpace(list.Color))
        {
            list.Color = "#5A82DF";
        }

        lock (_sync)
        {
            using var conn = OpenConnection();

            int sortOrder;
            using (var existingCmd = conn.CreateCommand())
            {
                existingCmd.CommandText = "SELECT sort_order FROM lists WHERE id = $id;";
                existingCmd.Parameters.AddWithValue("$id", list.Id);
                var existing = existingCmd.ExecuteScalar();
                if (existing is long l)
                {
                    sortOrder = (int)l;
                }
                else
                {
                    using var maxCmd = conn.CreateCommand();
                    maxCmd.CommandText = "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM lists;";
                    sortOrder = Convert.ToInt32(maxCmd.ExecuteScalar());
                }
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO lists (id, name, color, sort_order)
                VALUES ($id, $name, $color, $sort_order)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    color = excluded.color,
                    sort_order = excluded.sort_order;
                """;
            cmd.Parameters.AddWithValue("$id", list.Id);
            cmd.Parameters.AddWithValue("$name", list.Name);
            cmd.Parameters.AddWithValue("$color", list.Color);
            cmd.Parameters.AddWithValue("$sort_order", sortOrder);
            cmd.ExecuteNonQuery();
            return list;
        }
    }

    public bool DeleteList(string id)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            // Clear listId on tasks belonging to deleted list so they remain accessible
            var now = DateTime.UtcNow.ToString("O");
            var tasks = ReadTasks(conn, tx);
            foreach (var task in tasks)
            {
                if (string.Equals(task.ListId, id, StringComparison.Ordinal))
                {
                    task.ListId = string.Empty;
                    InsertTask(conn, tx, task, now);
                }
            }

            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "DELETE FROM lists WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", id);
            var deleted = cmd.ExecuteNonQuery() > 0;
            tx.Commit();
            return deleted;
        }
    }

    public TagItem UpsertTag(TagItem tag)
    {
        var trimmed = (tag.Name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new InvalidOperationException("标签名称不能为空");
        }
        tag.Name = trimmed;
        if (string.IsNullOrWhiteSpace(tag.Id))
        {
            tag.Id = $"tag-{Guid.NewGuid():N}"[..14];
        }
        if (string.IsNullOrWhiteSpace(tag.Color))
        {
            tag.Color = DefaultTagColor(trimmed);
        }

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var existingNameCmd = conn.CreateCommand();
            existingNameCmd.CommandText = "SELECT id, name, color FROM tags WHERE name = $name;";
            existingNameCmd.Parameters.AddWithValue("$name", trimmed);
            using (var r = existingNameCmd.ExecuteReader())
            {
                if (r.Read())
                {
                    var existingId = r.GetString(0);
                    if (!string.Equals(existingId, tag.Id, StringComparison.Ordinal))
                    {
                        return new TagItem
                        {
                            Id = existingId,
                            Name = r.GetString(1),
                            Color = r.GetString(2),
                        };
                    }
                }
            }

            int sortOrder;
            using (var existingCmd = conn.CreateCommand())
            {
                existingCmd.CommandText = "SELECT sort_order FROM tags WHERE id = $id;";
                existingCmd.Parameters.AddWithValue("$id", tag.Id);
                var existing = existingCmd.ExecuteScalar();
                if (existing is long l)
                {
                    sortOrder = (int)l;
                }
                else
                {
                    using var maxCmd = conn.CreateCommand();
                    maxCmd.CommandText = "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM tags;";
                    sortOrder = Convert.ToInt32(maxCmd.ExecuteScalar());
                }
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO tags (id, name, color, sort_order)
                VALUES ($id, $name, $color, $sort_order)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    color = excluded.color,
                    sort_order = excluded.sort_order;
                """;
            cmd.Parameters.AddWithValue("$id", tag.Id);
            cmd.Parameters.AddWithValue("$name", tag.Name);
            cmd.Parameters.AddWithValue("$color", tag.Color);
            cmd.Parameters.AddWithValue("$sort_order", sortOrder);
            cmd.ExecuteNonQuery();
            return tag;
        }
    }

    public bool DeleteTag(string idOrName)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            string? tagName = null;
            using (var findCmd = conn.CreateCommand())
            {
                findCmd.Transaction = tx;
                findCmd.CommandText = "SELECT name FROM tags WHERE id = $key OR name = $key LIMIT 1;";
                findCmd.Parameters.AddWithValue("$key", idOrName);
                tagName = findCmd.ExecuteScalar() as string;
            }

            using var delCmd = conn.CreateCommand();
            delCmd.Transaction = tx;
            delCmd.CommandText = "DELETE FROM tags WHERE id = $key OR name = $key;";
            delCmd.Parameters.AddWithValue("$key", idOrName);
            var deleted = delCmd.ExecuteNonQuery() > 0;

            var nameToStrip = tagName ?? idOrName;
            if (!string.IsNullOrWhiteSpace(nameToStrip))
            {
                var now = DateTime.UtcNow.ToString("O");
                foreach (var task in ReadTasks(conn, tx))
                {
                    if (task.Tags.RemoveAll(t => string.Equals(t, nameToStrip, StringComparison.Ordinal)) > 0)
                    {
                        InsertTask(conn, tx, task, now);
                    }
                }
                foreach (var ev in ReadEvents(conn, tx))
                {
                    var changed = ev.Tags.RemoveAll(t => string.Equals(t, nameToStrip, StringComparison.Ordinal)) > 0;
                    if (string.Equals(ev.Tag, nameToStrip, StringComparison.Ordinal))
                    {
                        ev.Tag = ev.Tags.FirstOrDefault() ?? string.Empty;
                        changed = true;
                    }
                    if (changed)
                    {
                        InsertEvent(conn, tx, ev, now);
                    }
                }
            }

            tx.Commit();
            return deleted;
        }
    }

    public TaskItem UpsertTask(TaskItem task)
    {
        if (string.IsNullOrWhiteSpace(task.Id))
        {
            task.Id = $"task-{Guid.NewGuid():N}"[..16];
        }
        task.Tags ??= [];
        task.Subtasks ??= [];
        task.Notes ??= string.Empty;
        if (string.IsNullOrWhiteSpace(task.Priority)) task.Priority = "none";
        if (string.IsNullOrWhiteSpace(task.RepeatRule)) task.RepeatRule = "不重复";

        var now = DateTime.UtcNow.ToString("O");
        var json = JsonSerializer.Serialize(task, JsonConfig.Default);

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO tasks (id, data_json, sort_order, updated_at)
                VALUES ($id, $json, $sort_order, $updated_at)
                ON CONFLICT(id) DO UPDATE SET
                    data_json = excluded.data_json,
                    sort_order = excluded.sort_order,
                    updated_at = excluded.updated_at;
                """;
            cmd.Parameters.AddWithValue("$id", task.Id);
            cmd.Parameters.AddWithValue("$json", json);
            cmd.Parameters.AddWithValue("$sort_order", task.Order);
            cmd.Parameters.AddWithValue("$updated_at", now);
            cmd.ExecuteNonQuery();
            return task;
        }
    }

    public bool DeleteTask(string id)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM tasks WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", id);
            return cmd.ExecuteNonQuery() > 0;
        }
    }

    public void ReorderTasks(List<TaskOrderItem> items)
    {
        if (items.Count == 0) return;

        var now = DateTime.UtcNow.ToString("O");
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            foreach (var item in items)
            {
                if (string.IsNullOrWhiteSpace(item.Id)) continue;

                string? existingJson = null;
                using (var getCmd = conn.CreateCommand())
                {
                    getCmd.Transaction = tx;
                    getCmd.CommandText = "SELECT data_json FROM tasks WHERE id = $id;";
                    getCmd.Parameters.AddWithValue("$id", item.Id);
                    existingJson = getCmd.ExecuteScalar() as string;
                }

                if (existingJson is null) continue;

                var task = JsonSerializer.Deserialize<TaskItem>(existingJson, JsonConfig.Default);
                if (task is null) continue;

                task.Order = item.Order;
                var updatedJson = JsonSerializer.Serialize(task, JsonConfig.Default);

                using var updCmd = conn.CreateCommand();
                updCmd.Transaction = tx;
                updCmd.CommandText = """
                    UPDATE tasks
                    SET data_json = $json, sort_order = $sort_order, updated_at = $updated_at
                    WHERE id = $id;
                    """;
                updCmd.Parameters.AddWithValue("$id", item.Id);
                updCmd.Parameters.AddWithValue("$json", updatedJson);
                updCmd.Parameters.AddWithValue("$sort_order", item.Order);
                updCmd.Parameters.AddWithValue("$updated_at", now);
                updCmd.ExecuteNonQuery();
            }

            tx.Commit();
        }
    }

    public CalendarEvent UpsertEvent(CalendarEvent ev)
    {
        if (string.IsNullOrWhiteSpace(ev.Id))
        {
            ev.Id = $"ev-{Guid.NewGuid():N}"[..16];
        }
        ev.Date ??= string.Empty;
        ev.Notes ??= string.Empty;
        ev.Tags = (ev.Tags ?? [])
            .Select(t => t?.Trim() ?? string.Empty)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.Ordinal)
            .ToList();
        if (ev.Tags.Count == 0 && !string.IsNullOrWhiteSpace(ev.Tag))
        {
            ev.Tags = [ev.Tag.Trim()];
        }
        ev.Tag = ev.Tags.FirstOrDefault() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(ev.Tone)) ev.Tone = "indigo";
        if (string.IsNullOrWhiteSpace(ev.RepeatRule)) ev.RepeatRule = "不重复";
        if (string.IsNullOrWhiteSpace(ev.Reminder)) ev.Reminder = "提前15分钟";

        var now = DateTime.UtcNow.ToString("O");
        var json = JsonSerializer.Serialize(ev, JsonConfig.Default);

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO events (id, date, data_json, updated_at)
                VALUES ($id, $date, $json, $updated_at)
                ON CONFLICT(id) DO UPDATE SET
                    date = excluded.date,
                    data_json = excluded.data_json,
                    updated_at = excluded.updated_at;
                """;
            cmd.Parameters.AddWithValue("$id", ev.Id);
            cmd.Parameters.AddWithValue("$date", ev.Date);
            cmd.Parameters.AddWithValue("$json", json);
            cmd.Parameters.AddWithValue("$updated_at", now);
            cmd.ExecuteNonQuery();
            return ev;
        }
    }

    public bool DeleteEvent(string id)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM events WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", id);
            return cmd.ExecuteNonQuery() > 0;
        }
    }

    public FocusSession UpsertFocusSession(FocusSession session)
    {
        if (string.IsNullOrWhiteSpace(session.Id))
        {
            session.Id = $"fs-{Guid.NewGuid():N}"[..16];
        }
        if (string.IsNullOrWhiteSpace(session.Date))
        {
            session.Date = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
        }
        if (string.IsNullOrWhiteSpace(session.Mode)) session.Mode = "pomodoro";
        if (string.IsNullOrWhiteSpace(session.Rating)) session.Rating = "steady";

        var now = DateTime.UtcNow.ToString("O");
        var json = JsonSerializer.Serialize(session, JsonConfig.Default);

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO focus_sessions (id, date, data_json, created_at)
                VALUES ($id, $date, $json, $created_at)
                ON CONFLICT(id) DO UPDATE SET
                    date = excluded.date,
                    data_json = excluded.data_json;
                """;
            cmd.Parameters.AddWithValue("$id", session.Id);
            cmd.Parameters.AddWithValue("$date", session.Date);
            cmd.Parameters.AddWithValue("$json", json);
            cmd.Parameters.AddWithValue("$created_at", now);
            cmd.ExecuteNonQuery();
            return session;
        }
    }

    public bool DeleteFocusSession(string id)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM focus_sessions WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", id);
            return cmd.ExecuteNonQuery() > 0;
        }
    }

    public DayMarker UpsertDayMarker(DayMarker marker)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO day_markers (date, icon, label)
                VALUES ($date, $icon, $label)
                ON CONFLICT(date) DO UPDATE SET
                    icon = excluded.icon,
                    label = excluded.label;
                """;
            cmd.Parameters.AddWithValue("$date", marker.Date);
            cmd.Parameters.AddWithValue("$icon", marker.Icon);
            cmd.Parameters.AddWithValue("$label", marker.Label);
            cmd.ExecuteNonQuery();
            return marker;
        }
    }

    public bool DeleteDayMarker(string date)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM day_markers WHERE date = $date;";
            cmd.Parameters.AddWithValue("$date", date);
            return cmd.ExecuteNonQuery() > 0;
        }
    }

    public CapturedThought UpsertThought(CapturedThought thought)
    {
        if (string.IsNullOrWhiteSpace(thought.Id))
        {
            thought.Id = $"thought-{Guid.NewGuid():N}"[..18];
        }
        if (string.IsNullOrWhiteSpace(thought.CreatedAt))
        {
            thought.CreatedAt = DateTime.Now.ToString("HH:mm");
        }

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO captured_thoughts (id, text, created_at)
                VALUES ($id, $text, $created_at)
                ON CONFLICT(id) DO UPDATE SET
                    text = excluded.text,
                    created_at = excluded.created_at;
                """;
            cmd.Parameters.AddWithValue("$id", thought.Id);
            cmd.Parameters.AddWithValue("$text", thought.Text);
            cmd.Parameters.AddWithValue("$created_at", thought.CreatedAt);
            cmd.ExecuteNonQuery();
            return thought;
        }
    }

    public bool DeleteThought(string id)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM captured_thoughts WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", id);
            return cmd.ExecuteNonQuery() > 0;
        }
    }

    public (UserPreferences Preferences, UiState UiState) SavePreferences(UserPreferences? prefs, UiState? uiState)
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            if (prefs is not null)
            {
                WriteKv(conn, tx, "preferences", prefs);
            }
            if (uiState is not null)
            {
                WriteKv(conn, tx, "uiState", uiState);
            }

            tx.Commit();

            return (
                ReadKv(conn, "preferences", UserPreferences.CreateDefault),
                ReadKv(conn, "uiState", UiState.CreateDefault)
            );
        }
    }

    public BackupPayload ExportBackup()
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            var prefs = ReadKv(conn, "preferences", UserPreferences.CreateDefault);
            var uiState = ReadKv(conn, "uiState", UiState.CreateDefault);

            var payload = new BackupPayload
            {
                App = "FSTempo",
                Version = "1.0.0",
                ExportedAt = DateTime.UtcNow.ToString("O"),
                Theme = uiState.Theme,
                ShowLunar = uiState.ShowLunar,
                ShowHolidays = uiState.ShowHolidays,
                ShowFocusMapping = uiState.ShowFocusMapping,
                UiState = uiState,
                Preferences = prefs,
                Lists = ReadLists(conn),
                Tags = ReadTags(conn),
                Tasks = ReadTasks(conn),
                Events = ReadEvents(conn),
                DayMarkers = ReadDayMarkers(conn),
                FocusSessions = ReadFocusSessions(conn),
                CapturedThoughts = ReadThoughts(conn),
            };

            Directory.CreateDirectory(_backupsDir);
            var fileName = $"FSTempo_Backup_{DateTime.Now:yyyyMMdd_HHmmss}.json";
            var filePath = Path.Combine(_backupsDir, fileName);
            var json = JsonSerializer.Serialize(payload, JsonConfig.Indented);
            File.WriteAllText(filePath, json, System.Text.Encoding.UTF8);

            payload.SavedBackupFile = fileName;
            return payload;
        }
    }

    public BootstrapPayload ImportBackup(BackupPayload payload)
    {
        if (payload is null || !string.Equals(payload.App, "FSTempo", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("无效的 FSTempo 备份文件（app 字段不匹配）。");
        }

        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            try
            {
                var now = DateTime.UtcNow.ToString("O");

                if (payload.Lists is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM lists;");
                    for (var i = 0; i < payload.Lists.Count; i++)
                    {
                        var l = payload.Lists[i];
                        if (string.IsNullOrWhiteSpace(l.Id)) l.Id = $"list-{i + 1}";
                        InsertList(conn, tx, l, i);
                    }
                }

                if (payload.Tags is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM tags;");
                    for (var i = 0; i < payload.Tags.Count; i++)
                    {
                        var tg = payload.Tags[i];
                        if (string.IsNullOrWhiteSpace(tg.Name)) continue;
                        if (string.IsNullOrWhiteSpace(tg.Id)) tg.Id = $"tag-{i + 1}";
                        if (string.IsNullOrWhiteSpace(tg.Color)) tg.Color = DefaultTagColor(tg.Name);
                        InsertTag(conn, tx, tg, i);
                    }
                }

                if (payload.Tasks is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM tasks;");
                    for (var i = 0; i < payload.Tasks.Count; i++)
                    {
                        var t = payload.Tasks[i];
                        if (string.IsNullOrWhiteSpace(t.Id)) t.Id = $"task-{i + 1}";
                        t.Tags ??= [];
                        t.Subtasks ??= [];
                        t.Notes ??= string.Empty;
                        InsertTask(conn, tx, t, now);
                    }
                }

                if (payload.Events is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM events;");
                    for (var i = 0; i < payload.Events.Count; i++)
                    {
                        var ev = payload.Events[i];
                        if (string.IsNullOrWhiteSpace(ev.Id)) ev.Id = $"ev-{i + 1}";
                        ev.Date ??= string.Empty;
                        ev.Notes ??= string.Empty;
                        InsertEvent(conn, tx, ev, now);
                    }
                }

                if (payload.FocusSessions is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM focus_sessions;");
                    for (var i = 0; i < payload.FocusSessions.Count; i++)
                    {
                        var fs = payload.FocusSessions[i];
                        if (string.IsNullOrWhiteSpace(fs.Id)) fs.Id = $"fs-{i + 1}";
                        InsertFocusSession(conn, tx, fs, now);
                    }
                }

                if (payload.DayMarkers is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM day_markers;");
                    foreach (var dm in payload.DayMarkers)
                    {
                        if (string.IsNullOrWhiteSpace(dm.Date)) continue;
                        InsertDayMarker(conn, tx, dm);
                    }
                }

                if (payload.CapturedThoughts is not null)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM captured_thoughts;");
                    foreach (var th in payload.CapturedThoughts)
                    {
                        if (string.IsNullOrWhiteSpace(th.Id)) th.Id = $"thought-{Guid.NewGuid():N}"[..18];
                        InsertThought(conn, tx, th);
                    }
                }

                if (payload.Preferences is not null)
                {
                    WriteKv(conn, tx, "preferences", payload.Preferences);
                }

                var currentUi = ReadKv(conn, "uiState", UiState.CreateDefault, tx);
                if (payload.UiState is not null)
                {
                    currentUi = payload.UiState;
                }
                if (payload.Theme is "light" or "dark") currentUi.Theme = payload.Theme;
                if (payload.ShowLunar.HasValue) currentUi.ShowLunar = payload.ShowLunar.Value;
                if (payload.ShowHolidays.HasValue) currentUi.ShowHolidays = payload.ShowHolidays.Value;
                if (payload.ShowFocusMapping.HasValue) currentUi.ShowFocusMapping = payload.ShowFocusMapping.Value;
                WriteKv(conn, tx, "uiState", currentUi);

                SetMeta(conn, tx, "seeded", "1");
                SetMeta(conn, tx, "tags_initialized", "1");
                tx.Commit();
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        return GetBootstrap();
    }

    public BootstrapPayload ResetToSeedData()
    {
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            try
            {
                ExecNonQuery(conn, tx, """
                    DELETE FROM lists;
                    DELETE FROM tags;
                    DELETE FROM tasks;
                    DELETE FROM events;
                    DELETE FROM focus_sessions;
                    DELETE FROM day_markers;
                    DELETE FROM captured_thoughts;
                    DELETE FROM kv_settings;
                    """);

                SeedInitialDataInternal(conn, tx);
                tx.Commit();
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        return GetBootstrap();
    }

    public BootstrapPayload ClearAllData(ClearDataRequest? req = null)
    {
        var opts = req ?? new ClearDataRequest();
        lock (_sync)
        {
            using var conn = OpenConnection();
            using var tx = conn.BeginTransaction();

            try
            {
                var now = DateTime.UtcNow.ToString("O");

                if (opts.Tasks)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM tasks;");
                }
                if (opts.Events)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM events;");
                }
                if (opts.FocusSessions)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM focus_sessions;");
                }
                if (opts.Lists)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM lists;");
                    if (!opts.Tasks)
                    {
                        foreach (var task in ReadTasks(conn, tx))
                        {
                            if (!string.IsNullOrWhiteSpace(task.ListId))
                            {
                                task.ListId = string.Empty;
                                InsertTask(conn, tx, task, now);
                            }
                        }
                    }
                }
                if (opts.Tags)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM tags;");
                    if (!opts.Tasks)
                    {
                        foreach (var task in ReadTasks(conn, tx))
                        {
                            if (task.Tags.Count > 0)
                            {
                                task.Tags = [];
                                InsertTask(conn, tx, task, now);
                            }
                        }
                    }
                    if (!opts.Events)
                    {
                        foreach (var ev in ReadEvents(conn, tx))
                        {
                            if (ev.Tags.Count > 0 || !string.IsNullOrWhiteSpace(ev.Tag))
                            {
                                ev.Tags = [];
                                ev.Tag = string.Empty;
                                InsertEvent(conn, tx, ev, now);
                            }
                        }
                    }
                }
                if (opts.ThoughtsAndMarkers)
                {
                    ExecNonQuery(conn, tx, """
                        DELETE FROM day_markers;
                        DELETE FROM captured_thoughts;
                        """);
                }
                if (opts.Preferences)
                {
                    ExecNonQuery(conn, tx, "DELETE FROM kv_settings;");
                }

                SetMeta(conn, tx, "seeded", "1");
                SetMeta(conn, tx, "tags_initialized", "1");
                tx.Commit();
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        return GetBootstrap();
    }

    public StorageInfo GetStorageInfo()
    {
        lock (_sync)
        {
            return GetStorageInfoUnsafe();
        }
    }

    private StorageInfo GetStorageInfoUnsafe()
    {
        long dbBytes = 0;
        foreach (var path in new[] { _dbPath, _dbPath + "-wal", _dbPath + "-shm" })
        {
            if (File.Exists(path))
            {
                try { dbBytes += new FileInfo(path).Length; } catch { }
            }
        }

        long totalBytes = ComputeDirectorySizeSafe(_dataDir);
        int backupCount = 0;
        if (Directory.Exists(_backupsDir))
        {
            try { backupCount = Directory.GetFiles(_backupsDir, "*.json").Length; } catch { }
        }

        return new StorageInfo
        {
            DataDir = _dataDir,
            DbPath = _dbPath,
            BackupsDir = _backupsDir,
            LogsDir = _logsDir,
            DbSizeBytes = dbBytes,
            TotalDataDirBytes = totalBytes,
            BackupCount = backupCount,
            PortableMode = true,
        };
    }

    private static long ComputeDirectorySizeSafe(string root)
    {
        if (!Directory.Exists(root)) return 0;
        long total = 0;
        try
        {
            foreach (var file in Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories))
            {
                try { total += new FileInfo(file).Length; } catch { }
            }
        }
        catch { }
        return total;
    }

    private static List<TaskList> ReadLists(SqliteConnection conn)
    {
        var result = new List<TaskList>();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, name, color FROM lists ORDER BY sort_order ASC, rowid ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            result.Add(new TaskList
            {
                Id = reader.GetString(0),
                Name = reader.GetString(1),
                Color = reader.GetString(2),
            });
        }
        return result;
    }

    private static List<TagItem> ReadTags(SqliteConnection conn, SqliteTransaction? tx = null)
    {
        var result = new List<TagItem>();
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "SELECT id, name, color FROM tags ORDER BY sort_order ASC, rowid ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            result.Add(new TagItem
            {
                Id = reader.GetString(0),
                Name = reader.GetString(1),
                Color = reader.GetString(2),
            });
        }
        return result;
    }

    private static List<TaskItem> ReadTasks(SqliteConnection conn, SqliteTransaction? tx = null)
    {
        var result = new List<TaskItem>();
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "SELECT data_json FROM tasks ORDER BY sort_order ASC, rowid ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var item = JsonSerializer.Deserialize<TaskItem>(reader.GetString(0), JsonConfig.Default);
            if (item is not null)
            {
                item.Tags ??= [];
                result.Add(item);
            }
        }
        return result;
    }

    private static List<CalendarEvent> ReadEvents(SqliteConnection conn, SqliteTransaction? tx = null)
    {
        var result = new List<CalendarEvent>();
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "SELECT data_json FROM events ORDER BY date ASC, rowid ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var item = JsonSerializer.Deserialize<CalendarEvent>(reader.GetString(0), JsonConfig.Default);
            if (item is not null)
            {
                item.Tags ??= [];
                if (item.Tags.Count == 0 && !string.IsNullOrWhiteSpace(item.Tag))
                {
                    item.Tags = [item.Tag];
                }
                item.Tag = item.Tags.FirstOrDefault() ?? string.Empty;
                result.Add(item);
            }
        }
        return result;
    }

    private static List<FocusSession> ReadFocusSessions(SqliteConnection conn)
    {
        var result = new List<FocusSession>();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT data_json FROM focus_sessions ORDER BY date DESC, rowid ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var item = JsonSerializer.Deserialize<FocusSession>(reader.GetString(0), JsonConfig.Default);
            if (item is not null) result.Add(item);
        }
        return result;
    }

    private static List<DayMarker> ReadDayMarkers(SqliteConnection conn)
    {
        var result = new List<DayMarker>();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT date, icon, label FROM day_markers ORDER BY date ASC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            result.Add(new DayMarker
            {
                Date = reader.GetString(0),
                Icon = reader.GetString(1),
                Label = reader.GetString(2),
            });
        }
        return result;
    }

    private static List<CapturedThought> ReadThoughts(SqliteConnection conn)
    {
        var result = new List<CapturedThought>();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, text, created_at FROM captured_thoughts ORDER BY rowid DESC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            result.Add(new CapturedThought
            {
                Id = reader.GetString(0),
                Text = reader.GetString(1),
                CreatedAt = reader.GetString(2),
            });
        }
        return result;
    }

    private static T ReadKv<T>(SqliteConnection conn, string key, Func<T> fallback, SqliteTransaction? tx = null)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "SELECT value_json FROM kv_settings WHERE key = $key;";
        cmd.Parameters.AddWithValue("$key", key);
        if (cmd.ExecuteScalar() is string json)
        {
            var parsed = JsonSerializer.Deserialize<T>(json, JsonConfig.Default);
            if (parsed is not null) return parsed;
        }
        return fallback();
    }

    private static void WriteKv<T>(SqliteConnection conn, SqliteTransaction tx, string key, T value)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO kv_settings (key, value_json)
            VALUES ($key, $json)
            ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json;
            """;
        cmd.Parameters.AddWithValue("$key", key);
        cmd.Parameters.AddWithValue("$json", JsonSerializer.Serialize(value, JsonConfig.Default));
        cmd.ExecuteNonQuery();
    }

    private static void SetMeta(SqliteConnection conn, SqliteTransaction tx, string key, string value)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO meta (key, value)
            VALUES ($key, $value)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value;
            """;
        cmd.Parameters.AddWithValue("$key", key);
        cmd.Parameters.AddWithValue("$value", value);
        cmd.ExecuteNonQuery();
    }

    private static void ExecNonQuery(SqliteConnection conn, SqliteTransaction tx, string sql)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = sql;
        cmd.ExecuteNonQuery();
    }

    private static void InsertList(SqliteConnection conn, SqliteTransaction tx, TaskList l, int sortOrder)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO lists (id, name, color, sort_order) VALUES ($id, $name, $color, $sort_order);";
        cmd.Parameters.AddWithValue("$id", l.Id);
        cmd.Parameters.AddWithValue("$name", l.Name);
        cmd.Parameters.AddWithValue("$color", l.Color);
        cmd.Parameters.AddWithValue("$sort_order", sortOrder);
        cmd.ExecuteNonQuery();
    }

    private static void InsertTag(SqliteConnection conn, SqliteTransaction tx, TagItem tag, int sortOrder)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO tags (id, name, color, sort_order) VALUES ($id, $name, $color, $sort_order);";
        cmd.Parameters.AddWithValue("$id", tag.Id);
        cmd.Parameters.AddWithValue("$name", tag.Name);
        cmd.Parameters.AddWithValue("$color", tag.Color);
        cmd.Parameters.AddWithValue("$sort_order", sortOrder);
        cmd.ExecuteNonQuery();
    }

    private static string DefaultTagColor(string name) => name switch
    {
        "数学" => "#3B62C4",
        "英语" => "#D69038",
        "专业课" => "#7C58CC",
        "政治" => "#D65B57",
        "错题复盘" => "#2A8A74",
        "重要节点" => "#269464",
        "复盘" => "#2A8A74",
        _ => "#5A82DF",
    };

    private static void InsertTask(SqliteConnection conn, SqliteTransaction tx, TaskItem t, string updatedAt)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO tasks (id, data_json, sort_order, updated_at) VALUES ($id, $json, $sort_order, $updated_at);";
        cmd.Parameters.AddWithValue("$id", t.Id);
        cmd.Parameters.AddWithValue("$json", JsonSerializer.Serialize(t, JsonConfig.Default));
        cmd.Parameters.AddWithValue("$sort_order", t.Order);
        cmd.Parameters.AddWithValue("$updated_at", updatedAt);
        cmd.ExecuteNonQuery();
    }

    private static void InsertEvent(SqliteConnection conn, SqliteTransaction tx, CalendarEvent ev, string updatedAt)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO events (id, date, data_json, updated_at) VALUES ($id, $date, $json, $updated_at);";
        cmd.Parameters.AddWithValue("$id", ev.Id);
        cmd.Parameters.AddWithValue("$date", ev.Date);
        cmd.Parameters.AddWithValue("$json", JsonSerializer.Serialize(ev, JsonConfig.Default));
        cmd.Parameters.AddWithValue("$updated_at", updatedAt);
        cmd.ExecuteNonQuery();
    }

    private static void InsertFocusSession(SqliteConnection conn, SqliteTransaction tx, FocusSession fs, string createdAt)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO focus_sessions (id, date, data_json, created_at) VALUES ($id, $date, $json, $created_at);";
        cmd.Parameters.AddWithValue("$id", fs.Id);
        cmd.Parameters.AddWithValue("$date", fs.Date);
        cmd.Parameters.AddWithValue("$json", JsonSerializer.Serialize(fs, JsonConfig.Default));
        cmd.Parameters.AddWithValue("$created_at", createdAt);
        cmd.ExecuteNonQuery();
    }

    private static void InsertDayMarker(SqliteConnection conn, SqliteTransaction tx, DayMarker dm)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO day_markers (date, icon, label) VALUES ($date, $icon, $label);";
        cmd.Parameters.AddWithValue("$date", dm.Date);
        cmd.Parameters.AddWithValue("$icon", dm.Icon);
        cmd.Parameters.AddWithValue("$label", dm.Label);
        cmd.ExecuteNonQuery();
    }

    private static void InsertThought(SqliteConnection conn, SqliteTransaction tx, CapturedThought th)
    {
        using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "INSERT OR REPLACE INTO captured_thoughts (id, text, created_at) VALUES ($id, $text, $created_at);";
        cmd.Parameters.AddWithValue("$id", th.Id);
        cmd.Parameters.AddWithValue("$text", th.Text);
        cmd.Parameters.AddWithValue("$created_at", th.CreatedAt);
        cmd.ExecuteNonQuery();
    }

    private static void SeedInitialDataInternal(SqliteConnection conn, SqliteTransaction tx)
    {
        // Clean starter workspace: 0 demo tasks/events/focus, with 3 general groups & tags
        var lists = new List<TaskList>
        {
            new() { Id = "list-daily", Name = "日常", Color = "#E09252" },
            new() { Id = "list-study", Name = "学习", Color = "#5A82DF" },
            new() { Id = "list-work", Name = "工作", Color = "#2E9E6F" },
        };
        for (var i = 0; i < lists.Count; i++) InsertList(conn, tx, lists[i], i);

        var defaultTags = new List<TagItem>
        {
            new() { Id = "tag-daily", Name = "日常", Color = "#D69038" },
            new() { Id = "tag-study", Name = "学习", Color = "#3B62C4" },
            new() { Id = "tag-work", Name = "工作", Color = "#2A8A74" },
        };
        for (var i = 0; i < defaultTags.Count; i++) InsertTag(conn, tx, defaultTags[i], i);

        WriteKv(conn, tx, "preferences", UserPreferences.CreateDefault());
        WriteKv(conn, tx, "uiState", UiState.CreateDefault());
        SetMeta(conn, tx, "seeded", "1");
        SetMeta(conn, tx, "tags_initialized", "1");
        SetMeta(conn, tx, "schema_version", "2");
    }
}