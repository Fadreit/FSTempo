using System.Text;
using FSTempo.Api;
using FSTempo.Data;

namespace FSTempo;

internal static class Program
{
    private const string SingleInstanceMutexName = "Local\\FSTempo_Test_SingleInstance_Mutex";

    [STAThread]
    private static int Main(string[] args)
    {
        var baseDir = AppContext.BaseDirectory;
        var overrideDataDir = Environment.GetEnvironmentVariable("FSTEMPO_DATA_DIR");
        var dataDir = string.IsNullOrWhiteSpace(overrideDataDir)
            ? Path.Combine(baseDir, "data")
            : Path.GetFullPath(overrideDataDir);

        var logsDir = Path.Combine(dataDir, "logs");
        Directory.CreateDirectory(logsDir);
        var logFile = Path.Combine(logsDir, "app.log");

        void LogError(string message)
        {
            try
            {
                var line = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {message}{Environment.NewLine}";
                File.AppendAllText(logFile, line, Encoding.UTF8);
            }
            catch
            {
                // Best-effort logging only inside portable data/logs
            }
        }

        var isHeadless = args.Any(a => string.Equals(a, "--headless", StringComparison.OrdinalIgnoreCase));
        var preferredPort = 0;
        var portEnv = Environment.GetEnvironmentVariable("FSTEMPO_PORT");
        if (int.TryParse(portEnv, out var parsedPort) && parsedPort > 0 && parsedPort < 65535)
        {
            preferredPort = parsedPort;
        }

        var resourcesWwwroot = Path.Combine(baseDir, "resources", "wwwroot");
        var wwwrootDir = Directory.Exists(resourcesWwwroot)
            ? resourcesWwwroot
            : Path.Combine(baseDir, "wwwroot");

        var resourcesIcon = Path.Combine(baseDir, "resources", "fstempo.ico");
        var iconPath = File.Exists(resourcesIcon)
            ? resourcesIcon
            : Path.Combine(baseDir, "Assets", "fstempo.ico");

        var db = new Database(dataDir);
        try
        {
            db.EnsureInitialized();
        }
        catch (Exception ex)
        {
            LogError($"[db-init] {ex}");
            if (!isHeadless)
            {
                MessageBox.Show(
                    "无法初始化本地数据库，请确认软件所在文件夹具有读写权限。",
                    "FSTempo 启动错误",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }
            return 1;
        }

        if (isHeadless)
        {
            return RunHeadlessAsync(db, wwwrootDir, preferredPort, LogError).GetAwaiter().GetResult();
        }

        using var mutex = new Mutex(true, SingleInstanceMutexName, out var createdNew);
        if (!createdNew)
        {
            MessageBox.Show(
                "FSTempo 已在运行中，请在屏幕右下角系统托盘中双击图标打开窗口。",
                "FSTempo",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            return 0;
        }

        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        Application.ThreadException += (_, e) => LogError($"[ui-thread] {e.Exception}");
        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
            LogError($"[unhandled] {e.ExceptionObject}");

        MainForm? mainForm = null;
        var server = new LocalServer(
            db,
            wwwrootDir,
            action => mainForm?.HandleWindowAction(action),
            LogError);

        try
        {
            server.StartAsync(preferredPort).GetAwaiter().GetResult();
            mainForm = new MainForm(server.BaseUrl, dataDir, iconPath, LogError);
            Application.Run(mainForm);
        }
        catch (Exception ex)
        {
            LogError($"[startup] {ex}");
            MessageBox.Show(
                "FSTempo 启动异常，详情已写入软件目录下的 data\\logs\\app.log。",
                "FSTempo",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return 1;
        }
        finally
        {
            server.DisposeAsync().AsTask().GetAwaiter().GetResult();
        }

        return 0;
    }

    private static async Task<int> RunHeadlessAsync(
        Database db,
        string wwwrootDir,
        int preferredPort,
        Action<string> logError)
    {
        await using var server = new LocalServer(db, wwwrootDir, null, logError);
        await server.StartAsync(preferredPort);
        Console.WriteLine($"FSTEMPO_API_URL={server.BaseUrl}");
        Console.WriteLine($"FSTEMPO_DATA_DIR={db.DataDir}");
        Console.Out.Flush();

        using var cts = new CancellationTokenSource();
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;
            cts.Cancel();
        };

        try
        {
            await Task.Delay(Timeout.Infinite, cts.Token);
        }
        catch (TaskCanceledException)
        {
            // Normal graceful shutdown
        }

        return 0;
    }
}
