using System.Diagnostics;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging;
using FSTempo.Data;
using FSTempo.Models;

namespace FSTempo.Api;

public sealed class LocalServer : IAsyncDisposable
{
    private readonly Database _db;
    private readonly string _wwwrootDir;
    private readonly Action<string>? _onWindowAction;
    private readonly Action<string> _logError;
    private WebApplication? _app;

    public string BaseUrl { get; private set; } = string.Empty;

    public LocalServer(
        Database db,
        string wwwrootDir,
        Action<string>? onWindowAction,
        Action<string> logError)
    {
        _db = db;
        _wwwrootDir = wwwrootDir;
        _onWindowAction = onWindowAction;
        _logError = logError;
    }

    public async Task StartAsync(int preferredPort = 0)
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();

        builder.WebHost.ConfigureKestrel(options =>
        {
            options.Listen(IPAddress.Loopback, preferredPort);
        });

        builder.Services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.PropertyNamingPolicy = JsonConfig.Default.PropertyNamingPolicy;
            options.SerializerOptions.PropertyNameCaseInsensitive = true;
            options.SerializerOptions.DefaultIgnoreCondition = JsonConfig.Default.DefaultIgnoreCondition;
        });

        var app = builder.Build();
        _app = app;

        // Loopback-only CORS for local dev preview
        app.Use(async (ctx, next) =>
        {
            var origin = ctx.Request.Headers.Origin.ToString();
            if (origin.StartsWith("http://localhost:", StringComparison.OrdinalIgnoreCase) ||
                origin.StartsWith("http://127.0.0.1:", StringComparison.OrdinalIgnoreCase))
            {
                ctx.Response.Headers.AccessControlAllowOrigin = origin;
                ctx.Response.Headers.AccessControlAllowMethods = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
                ctx.Response.Headers.AccessControlAllowHeaders = "Content-Type, Accept";
            }

            if (HttpMethods.IsOptions(ctx.Request.Method))
            {
                ctx.Response.StatusCode = StatusCodes.Status204NoContent;
                return;
            }

            await next();
        });

        MapApiRoutes(app);

        // Serve built frontend static files from <exeDir>/wwwroot
        if (Directory.Exists(_wwwrootDir))
        {
            var provider = new PhysicalFileProvider(_wwwrootDir);
            app.UseDefaultFiles(new DefaultFilesOptions
            {
                FileProvider = provider,
                DefaultFileNames = ["index.html"],
            });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = provider,
            });

            // SPA fallback for non-API routes
            app.MapFallback(async ctx =>
            {
                if (ctx.Request.Path.StartsWithSegments("/api"))
                {
                    ctx.Response.StatusCode = StatusCodes.Status404NotFound;
                    await ctx.Response.WriteAsJsonAsync(new { ok = false, message = "接口不存在" }, JsonConfig.Default);
                    return;
                }

                var indexFile = Path.Combine(_wwwrootDir, "index.html");
                if (File.Exists(indexFile))
                {
                    ctx.Response.ContentType = "text/html; charset=utf-8";
                    await ctx.Response.SendFileAsync(indexFile);
                }
                else
                {
                    ctx.Response.StatusCode = StatusCodes.Status404NotFound;
                }
            });
        }

        await app.StartAsync();

        var server = app.Services.GetRequiredService<IServer>();
        var addresses = server.Features.Get<IServerAddressesFeature>()?.Addresses;
        BaseUrl = addresses?.FirstOrDefault() ?? $"http://127.0.0.1:{preferredPort}";
    }

    private void MapApiRoutes(WebApplication app)
    {
        var api = app.MapGroup("/api");

        // Health
        api.MapGet("/health", () =>
        {
            var storage = _db.GetStorageInfo();
            return Results.Json(new
            {
                ok = true,
                version = "1.0.0",
                dataDir = storage.DataDir,
                dbBytes = storage.DbSizeBytes,
                totalBytes = storage.TotalDataDirBytes,
                backupCount = storage.BackupCount,
            }, JsonConfig.Default);
        });

        // Bootstrap complete workspace state
        api.MapGet("/bootstrap", () =>
        {
            var payload = _db.GetBootstrap();
            return Results.Json(payload, JsonConfig.Default);
        });

        // Lists
        api.MapPost("/lists", (TaskList list) =>
        {
            var saved = _db.UpsertList(list);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/lists/{id}", (string id, TaskList list) =>
        {
            list.Id = id;
            var saved = _db.UpsertList(list);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/lists/{id}", (string id) =>
        {
            _db.DeleteList(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Tags
        api.MapPost("/tags", (TagItem tag) =>
        {
            var saved = _db.UpsertTag(tag);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/tags/{id}", (string id, TagItem tag) =>
        {
            tag.Id = id;
            var saved = _db.UpsertTag(tag);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/tags/{id}", (string id) =>
        {
            _db.DeleteTag(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Tasks
        api.MapPost("/tasks", (TaskItem task) =>
        {
            var saved = _db.UpsertTask(task);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/tasks/{id}", (string id, TaskItem task) =>
        {
            task.Id = id;
            var saved = _db.UpsertTask(task);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPost("/tasks/reorder", (List<TaskOrderItem> orders) =>
        {
            _db.ReorderTasks(orders);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });
        api.MapPatch("/tasks/reorder", (List<TaskOrderItem> orders) =>
        {
            _db.ReorderTasks(orders);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });
        api.MapDelete("/tasks/{id}", (string id) =>
        {
            _db.DeleteTask(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Events
        api.MapPost("/events", (CalendarEvent ev) =>
        {
            var saved = _db.UpsertEvent(ev);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/events/{id}", (string id, CalendarEvent ev) =>
        {
            ev.Id = id;
            var saved = _db.UpsertEvent(ev);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/events/{id}", (string id) =>
        {
            _db.DeleteEvent(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Focus Sessions
        api.MapPost("/focus-sessions", (FocusSession session) =>
        {
            var saved = _db.UpsertFocusSession(session);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/focus-sessions/{id}", (string id, FocusSession session) =>
        {
            session.Id = id;
            var saved = _db.UpsertFocusSession(session);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/focus-sessions/{id}", (string id) =>
        {
            _db.DeleteFocusSession(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Day Markers
        api.MapPut("/day-markers/{date}", (string date, DayMarker marker) =>
        {
            marker.Date = date;
            var saved = _db.UpsertDayMarker(marker);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/day-markers/{date}", (string date) =>
        {
            _db.DeleteDayMarker(date);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Captured Thoughts
        api.MapPost("/thoughts", (CapturedThought thought) =>
        {
            var saved = _db.UpsertThought(thought);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapPut("/thoughts/{id}", (string id, CapturedThought thought) =>
        {
            thought.Id = id;
            var saved = _db.UpsertThought(thought);
            return Results.Json(new { ok = true, item = saved }, JsonConfig.Default);
        });
        api.MapDelete("/thoughts/{id}", (string id) =>
        {
            _db.DeleteThought(id);
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });

        // Preferences & UI State
        api.MapPut("/preferences", (PreferencesUpdateRequest req) =>
        {
            var (prefs, ui) = _db.SavePreferences(req.Preferences, req.UiState);
            return Results.Json(new { ok = true, preferences = prefs, uiState = ui }, JsonConfig.Default);
        });

        // Backup & Restore (all copies stored cleanly in <dataDir>\backups\)
        api.MapGet("/backup/export", () =>
        {
            var payload = _db.ExportBackup();
            return Results.Json(payload, JsonConfig.Indented);
        });

        api.MapPost("/backup/import", async (HttpRequest request) =>
        {
            try
            {
                var payload = await JsonSerializer.DeserializeAsync<BackupPayload>(
                    request.Body,
                    JsonConfig.Default);
                if (payload is null)
                {
                    return Results.BadRequest(new
                    {
                        ok = false,
                        message = "无法识别这个备份文件，请确认选择的是正确的备份格式。",
                    });
                }

                var fresh = _db.ImportBackup(payload);
                return Results.Json(fresh, JsonConfig.Default);
            }
            catch (Exception ex)
            {
                _logError($"[backup/import] {ex}");
                return Results.BadRequest(new
                {
                    ok = false,
                    message = "导入未完成，原有数据未受影响。请确认备份文件完整无损。",
                });
            }
        });

        api.MapPost("/backup/reset", () =>
        {
            var fresh = _db.ResetToSeedData();
            return Results.Json(fresh, JsonConfig.Default);
        });

        api.MapPost("/backup/clear", async (HttpRequest request) =>
        {
            ClearDataRequest? req = null;
            if (request.ContentLength is > 0 || request.Headers.ContainsKey("Transfer-Encoding"))
            {
                try
                {
                    req = await JsonSerializer.DeserializeAsync<ClearDataRequest>(
                        request.Body,
                        JsonConfig.Default);
                }
                catch
                {
                    req = null;
                }
            }
            var fresh = _db.ClearAllData(req);
            return Results.Json(fresh, JsonConfig.Default);
        });

        // System & Portable Storage Info
        api.MapGet("/system/storage", () =>
        {
            var info = _db.GetStorageInfo();
            return Results.Json(info, JsonConfig.Default);
        });

        api.MapPost("/system/open-data-dir", () =>
        {
            try
            {
                Directory.CreateDirectory(_db.DataDir);
                Process.Start(new ProcessStartInfo
                {
                    FileName = "explorer.exe",
                    Arguments = $"\"{_db.DataDir}\"",
                    UseShellExecute = true,
                });
                return Results.Json(new { ok = true, dataDir = _db.DataDir }, JsonConfig.Default);
            }
            catch (Exception ex)
            {
                _logError($"[system/open-data-dir] {ex}");
                return Results.Json(new { ok = false, message = "无法打开数据文件夹" }, JsonConfig.Default);
            }
        });

        api.MapPost("/system/open-url", (OpenUrlRequest req) =>
        {
            var url = (req.Url ?? string.Empty).Trim();
            if (!url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                !url.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { ok = false, message = "链接格式不正确" });
            }
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = url,
                    UseShellExecute = true,
                });
                return Results.Json(new { ok = true }, JsonConfig.Default);
            }
            catch (Exception ex)
            {
                _logError($"[system/open-url] {ex}");
                return Results.Json(new { ok = false, message = "无法打开外部链接" }, JsonConfig.Default);
            }
        });

        api.MapPost("/system/window", (WindowActionRequest req) =>
        {
            if (!string.IsNullOrWhiteSpace(req.Action))
            {
                _onWindowAction?.Invoke(req.Action);
            }
            return Results.Json(new { ok = true }, JsonConfig.Default);
        });
    }

    public async ValueTask DisposeAsync()
    {
        if (_app is not null)
        {
            try
            {
                await _app.StopAsync();
                await _app.DisposeAsync();
            }
            catch
            {
                // Ignore shutdown exceptions
            }
            _app = null;
        }
    }
}
