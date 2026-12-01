using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace FSTempo;

public sealed class MainForm : Form
{
    private const int WmNcHitTest = 0x0084;
    private const int WmNcLButtonDown = 0x00A1;
    private const int HtCaption = 2;
    private const int HtLeft = 10;
    private const int HtRight = 11;
    private const int HtTop = 12;
    private const int HtTopLeft = 13;
    private const int HtTopRight = 14;
    private const int HtBottom = 15;
    private const int HtBottomLeft = 16;
    private const int HtBottomRight = 17;
    private const int ResizeGrip = 6;

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    private readonly string _appUrl;
    private readonly string _dataDir;
    private readonly Action<string> _logError;
    private readonly WebView2 _webView;
    private readonly NotifyIcon _trayIcon;
    private bool _allowRealExit;
    private bool _shownTrayTip;

    public MainForm(string appUrl, string dataDir, string iconPath, Action<string> logError)
    {
        _appUrl = appUrl;
        _dataDir = dataDir;
        _logError = logError;

        Text = "FSTempo";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(1040, 680);
        Size = new Size(1366, 840);
        BackColor = Color.FromArgb(250, 249, 245);
        Padding = new Padding(1); // Subtle crisp border perimeter for frameless desktop window

        Icon? loadedIcon = null;
        if (File.Exists(iconPath))
        {
            try
            {
                loadedIcon = new Icon(iconPath);
                Icon = loadedIcon;
            }
            catch (Exception ex)
            {
                _logError($"[icon] {ex.Message}");
            }
        }
        else if (!string.IsNullOrWhiteSpace(Environment.ProcessPath) && File.Exists(Environment.ProcessPath))
        {
            try
            {
                loadedIcon = Icon.ExtractAssociatedIcon(Environment.ProcessPath);
                if (loadedIcon is not null) Icon = loadedIcon;
            }
            catch (Exception ex)
            {
                _logError($"[icon-extract] {ex.Message}");
            }
        }

        // Native Windows System Tray Icon
        var trayMenu = new ContextMenuStrip();
        trayMenu.Items.Add("打开 FSTempo", null, (_, _) => RestoreFromTray());
        trayMenu.Items.Add("打开数据文件夹", null, (_, _) => OpenDataDir());
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add("退出程序", null, (_, _) => ExitApplication());

        _trayIcon = new NotifyIcon
        {
            Icon = loadedIcon ?? SystemIcons.Application,
            Text = "FSTempo",
            Visible = true,
            ContextMenuStrip = trayMenu,
        };
        _trayIcon.DoubleClick += (_, _) => RestoreFromTray();

        // Embedded Edge WebView2
        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(250, 249, 245),
        };
        Controls.Add(_webView);

        Load += async (_, _) => await InitializeWebViewAsync();
        FormClosing += OnFormClosing;
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            // 100% PORTABLE: Isolate ALL Edge WebView2 profile & cache files strictly inside <appDir>\data\webview2!
            var webViewDataDir = Path.Combine(_dataDir, "webview2");
            Directory.CreateDirectory(webViewDataDir);

            var envOptions = new CoreWebView2EnvironmentOptions
            {
                AdditionalBrowserArguments = "--disable-features=msWebOOUI,msPdfOOUI",
            };
            var env = await CoreWebView2Environment.CreateAsync(
                browserExecutableFolder: null,
                userDataFolder: webViewDataDir,
                options: envOptions);

            await _webView.EnsureCoreWebView2Async(env);

            var settings = _webView.CoreWebView2.Settings;
            settings.IsStatusBarEnabled = false;
            settings.AreDefaultContextMenusEnabled = true;
            settings.IsZoomControlEnabled = false;
            settings.AreDevToolsEnabled = Debugger.IsAttached;

            _webView.CoreWebView2.WebMessageReceived += (_, args) =>
            {
                try
                {
                    using var doc = JsonDocument.Parse(args.WebMessageAsJson);
                    var root = doc.RootElement;
                    if (root.TryGetProperty("type", out var typeProp) &&
                        typeProp.GetString() == "window" &&
                        root.TryGetProperty("action", out var actionProp))
                    {
                        var action = actionProp.GetString();
                        if (!string.IsNullOrWhiteSpace(action))
                        {
                            HandleWindowAction(action);
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logError($"[webview-msg] {ex.Message}");
                }
            };

            // Open external links in the user's default browser
            _webView.CoreWebView2.NewWindowRequested += (_, e) =>
            {
                e.Handled = true;
                if (!string.IsNullOrWhiteSpace(e.Uri) &&
                    (e.Uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
                     e.Uri.StartsWith("http://", StringComparison.OrdinalIgnoreCase)))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo { FileName = e.Uri, UseShellExecute = true });
                    }
                    catch { }
                }
            };

            _webView.CoreWebView2.Navigate(_appUrl);
        }
        catch (Exception ex)
        {
            _logError($"[webview-init] {ex}");
            MessageBox.Show(
                "启动桌面界面失败，请确认本机已安装 Microsoft Edge WebView2 运行时。\n\n详细日志已保存至软件目录的 data\\logs\\app.log。",
                "FSTempo 启动提示",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning);
        }
    }

    public void HandleWindowAction(string action)
    {
        if (InvokeRequired)
        {
            BeginInvoke(() => HandleWindowAction(action));
            return;
        }

        switch (action.Trim().ToLowerInvariant())
        {
            case "minimize":
                WindowState = FormWindowState.Minimized;
                break;

            case "maximize":
            case "toggle-fullscreen":
                if (WindowState == FormWindowState.Maximized)
                {
                    WindowState = FormWindowState.Normal;
                }
                else
                {
                    // Respect Windows taskbar working area when maximizing frameless window
                    MaximizedBounds = Screen.FromHandle(Handle).WorkingArea;
                    WindowState = FormWindowState.Maximized;
                }
                break;

            case "drag":
                if (WindowState == FormWindowState.Maximized)
                {
                    var cursor = Cursor.Position;
                    WindowState = FormWindowState.Normal;
                    Location = new Point(Math.Max(0, cursor.X - Width / 2), Math.Max(0, cursor.Y - 18));
                }
                ReleaseCapture();
                SendMessage(Handle, WmNcLButtonDown, (IntPtr)HtCaption, IntPtr.Zero);
                break;

            case "close":
            case "hide-to-tray":
                HideToTray();
                break;

            case "exit":
                ExitApplication();
                break;
        }
    }

    private void HideToTray()
    {
        Hide();
        if (!_shownTrayTip)
        {
            _shownTrayTip = true;
            _trayIcon.ShowBalloonTip(
                2000,
                "FSTempo",
                "已最小化到系统托盘，双击右下角图标可随时回到主窗口。",
                ToolTipIcon.None);
        }
    }

    public void RestoreFromTray()
    {
        if (InvokeRequired)
        {
            BeginInvoke(RestoreFromTray);
            return;
        }
        Show();
        if (WindowState == FormWindowState.Minimized)
        {
            WindowState = FormWindowState.Normal;
        }
        Activate();
    }

    private void OpenDataDir()
    {
        try
        {
            Directory.CreateDirectory(_dataDir);
            Process.Start(new ProcessStartInfo
            {
                FileName = "explorer.exe",
                Arguments = $"\"{_dataDir}\"",
                UseShellExecute = true,
            });
        }
        catch (Exception ex)
        {
            _logError($"[tray-open-data] {ex.Message}");
        }
    }

    private void ExitApplication()
    {
        _allowRealExit = true;
        _trayIcon.Visible = false;
        Close();
    }

    private void OnFormClosing(object? sender, FormClosingEventArgs e)
    {
        if (!_allowRealExit && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            HideToTray();
            return;
        }
        _trayIcon.Visible = false;
        _trayIcon.Dispose();
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WmNcHitTest && WindowState == FormWindowState.Normal)
        {
            base.WndProc(ref m);
            var pos = PointToClient(Cursor.Position);
            bool left = pos.X <= ResizeGrip;
            bool right = pos.X >= ClientSize.Width - ResizeGrip;
            bool top = pos.Y <= ResizeGrip;
            bool bottom = pos.Y >= ClientSize.Height - ResizeGrip;

            if (top && left) m.Result = (IntPtr)HtTopLeft;
            else if (top && right) m.Result = (IntPtr)HtTopRight;
            else if (bottom && left) m.Result = (IntPtr)HtBottomLeft;
            else if (bottom && right) m.Result = (IntPtr)HtBottomRight;
            else if (left) m.Result = (IntPtr)HtLeft;
            else if (right) m.Result = (IntPtr)HtRight;
            else if (top) m.Result = (IntPtr)HtTop;
            else if (bottom) m.Result = (IntPtr)HtBottom;
            return;
        }

        base.WndProc(ref m);
    }
}
