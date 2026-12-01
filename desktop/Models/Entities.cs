using System.Text.Json;
using System.Text.Json.Serialization;

namespace FSTempo.Models;

public static class JsonConfig
{
    public static readonly JsonSerializerOptions Default = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = false,
    };

    public static readonly JsonSerializerOptions Indented = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = true,
    };
}

public sealed class TaskList
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "#5A82DF";
}

public sealed class TagItem
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "#3B62C4";
}

public sealed class Subtask
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public bool Completed { get; set; }
}

public sealed class TaskItem
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ListId { get; set; } = "list-daily";
    public List<string> Tags { get; set; } = [];
    public string Priority { get; set; } = "none";

    [JsonIgnore(Condition = JsonIgnoreCondition.Never)]
    public string? PlannedDate { get; set; }

    public string? DueTime { get; set; }
    public bool Completed { get; set; }
    public bool? Deleted { get; set; }
    public string RepeatRule { get; set; } = "不重复";
    public int FocusMinutes { get; set; }
    public List<Subtask> Subtasks { get; set; } = [];
    public string Notes { get; set; } = string.Empty;
    public string? CountdownId { get; set; }
    public int Order { get; set; }
}

public sealed class TaskOrderItem
{
    public string Id { get; set; } = string.Empty;
    public int Order { get; set; }
}

public sealed class CalendarEvent
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public string? EndDate { get; set; }
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public bool? IsAllDay { get; set; }
    public string Tag { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public string Tone { get; set; } = "indigo";
    public string RepeatRule { get; set; } = "不重复";
    public string Reminder { get; set; } = "提前15分钟";
    public bool? ImportantReminder { get; set; }
    public string? LinkedTaskId { get; set; }
    public string? LinkedCountdownId { get; set; }
    public string Notes { get; set; } = string.Empty;
    public bool? Completed { get; set; }
    public int? FocusMinutes { get; set; }
}

public sealed class DayMarker
{
    public string Date { get; set; } = string.Empty;
    public string Icon { get; set; } = "book";
    public string Label { get; set; } = string.Empty;
}

public sealed class FocusSession
{
    public string Id { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public int DurationMinutes { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Tag { get; set; } = string.Empty;
    public string Mode { get; set; } = "pomodoro";
    public string Rating { get; set; } = "steady";
    public string? Notes { get; set; }
    public string? LinkedTaskId { get; set; }
    public string? LinkedEventId { get; set; }
    public string? LinkedCountdownId { get; set; }
    public bool MappedToTimeline { get; set; } = true;
}

public sealed class CapturedThought
{
    public string Id { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public string CreatedAt { get; set; } = string.Empty;
}

public sealed class UserPreferences
{
    public string AccentPreset { get; set; } = "indigo";
    public string UiDensity { get; set; } = "comfortable";
    public string FontFamily { get; set; } = "sans";
    public string FontSize { get; set; } = "md";
    public bool SmoothMotion { get; set; } = true;
    public string WeekStartsOn { get; set; } = "monday";
    public int TimelineStartHour { get; set; } = 7;
    public int TimelineEndHour { get; set; } = 22;
    public string DefaultTaskPriority { get; set; } = "none";
    public string DefaultTaskListId { get; set; } = "list-inbox";
    public int PomodoroFocusMins { get; set; } = 25;
    public int PomodoroShortBreakMins { get; set; } = 5;
    public int PomodoroLongBreakMins { get; set; } = 15;
    public bool AutoStartBreak { get; set; } = false;
    public int SoundVolume { get; set; } = 70;
    public bool DndDuringFocus { get; set; } = true;
    public bool MorningBroadcast { get; set; } = true;
    public string MorningBroadcastTime { get; set; } = "08:00";
    public bool EveningBroadcast { get; set; } = true;
    public string EveningBroadcastTime { get; set; } = "21:30";

    public static UserPreferences CreateDefault() => new();
}

public sealed class UiState
{
    public string Theme { get; set; } = "light";
    public bool ShowLunar { get; set; } = true;
    public bool ShowHolidays { get; set; } = true;
    public bool ShowFocusMapping { get; set; } = true;
    public string ActiveNav { get; set; } = "today";
    public string CalendarView { get; set; } = "week";
    public bool OnboardingCompleted { get; set; } = false;

    public static UiState CreateDefault() => new();
}

public sealed class PreferencesUpdateRequest
{
    public UserPreferences? Preferences { get; set; }
    public UiState? UiState { get; set; }
}

public sealed class StorageInfo
{
    public string DataDir { get; set; } = string.Empty;
    public string DbPath { get; set; } = string.Empty;
    public string BackupsDir { get; set; } = string.Empty;
    public string LogsDir { get; set; } = string.Empty;
    public long DbSizeBytes { get; set; }
    public long TotalDataDirBytes { get; set; }
    public int BackupCount { get; set; }
    public bool PortableMode { get; set; } = true;
}

public sealed class BootstrapPayload
{
    public List<TaskList> Lists { get; set; } = [];
    public List<TagItem> Tags { get; set; } = [];
    public List<TaskItem> Tasks { get; set; } = [];
    public List<CalendarEvent> Events { get; set; } = [];
    public List<FocusSession> FocusSessions { get; set; } = [];
    public List<DayMarker> DayMarkers { get; set; } = [];
    public List<CapturedThought> CapturedThoughts { get; set; } = [];
    public UserPreferences Preferences { get; set; } = UserPreferences.CreateDefault();
    public UiState UiState { get; set; } = UiState.CreateDefault();
    public StorageInfo Storage { get; set; } = new();
}

public sealed class BackupPayload
{
    public string App { get; set; } = "FSTempo";
    public string Version { get; set; } = "1.0.0";
    public string ExportedAt { get; set; } = string.Empty;
    public string? Theme { get; set; }
    public bool? ShowLunar { get; set; }
    public bool? ShowHolidays { get; set; }
    public bool? ShowFocusMapping { get; set; }
    public UiState? UiState { get; set; }
    public UserPreferences? Preferences { get; set; }
    public List<TaskList>? Lists { get; set; }
    public List<TagItem>? Tags { get; set; }
    public List<TaskItem>? Tasks { get; set; }
    public List<CalendarEvent>? Events { get; set; }
    public List<DayMarker>? DayMarkers { get; set; }
    public List<FocusSession>? FocusSessions { get; set; }
    public List<CapturedThought>? CapturedThoughts { get; set; }
    public string? SavedBackupFile { get; set; }
}

public sealed class ClearDataRequest
{
    public bool Tasks { get; set; } = true;
    public bool Events { get; set; } = true;
    public bool FocusSessions { get; set; } = true;
    public bool Lists { get; set; } = false;
    public bool Tags { get; set; } = false;
    public bool ThoughtsAndMarkers { get; set; } = true;
    public bool Preferences { get; set; } = false;
}

public sealed class OpenUrlRequest
{
    public string Url { get; set; } = string.Empty;
}

public sealed class WindowActionRequest
{
    public string Action { get; set; } = string.Empty;
}
