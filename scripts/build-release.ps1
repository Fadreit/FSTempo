param(
  [string]$Version = ""
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$FsCache = Join-Path (Split-Path -Parent $Root) ".fs-cache"
$FrontendDir = Join-Path $Root "frontend"
$DesktopDir = Join-Path $Root "desktop"
$WwwrootDir = Join-Path $DesktopDir "wwwroot"
$CsprojPath = Join-Path $DesktopDir "FSTempo.csproj"

if ([string]::IsNullOrWhiteSpace($Version)) {
  [xml]$csproj = Get-Content $CsprojPath -Encoding UTF8
  $Version = $csproj.Project.PropertyGroup.Version | Select-Object -First 1
  if ([string]::IsNullOrWhiteSpace($Version)) { $Version = "1.0.0" }
}

$ReleaseName = "FSTempo-$Version"
$ReleaseDir = Join-Path $Root "release\$ReleaseName"
$ZipPath = Join-Path $Root "release\$ReleaseName-win-x64.zip"

# Strict cache isolation inside ..\.fs-cache (never touch C: drive)
$env:npm_config_cache = Join-Path $FsCache "npm-cache"
$env:npm_config_logs_dir = Join-Path $FsCache "npm-cache\_logs"
$env:NUGET_PACKAGES = Join-Path $FsCache "nuget-cache\packages"
$env:NUGET_HTTP_CACHE_PATH = Join-Path $FsCache "nuget-cache\http-cache"
$env:NUGET_PLUGINS_CACHE_PATH = Join-Path $FsCache "nuget-cache\plugins-cache"
$env:DOTNET_CLI_HOME = Join-Path $FsCache "dotnet-home"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = "1"
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = "1"
$env:DOTNET_NOLOGO = "1"

Write-Host "[1/4] Checking TypeScript & building frontend..." -ForegroundColor Cyan
Push-Location $FrontendDir
try {
  npx tsc -b --noEmit
  if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed" }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Frontend Vite build failed" }
} finally {
  Pop-Location
}

Write-Host "[2/4] Copying frontend dist -> desktop\wwwroot..." -ForegroundColor Cyan
if (Test-Path $WwwrootDir) { Remove-Item -Recurse -Force $WwwrootDir }
Copy-Item -Recurse -Force (Join-Path $FrontendDir "dist") $WwwrootDir

Write-Host "[3/4] Publishing $ReleaseName (memory-mapped single-file + in-place native libs, zero C: extraction)..." -ForegroundColor Cyan
if (Test-Path $ReleaseDir) { Remove-Item -Recurse -Force $ReleaseDir }
if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
$DesktopBin = Join-Path $DesktopDir "bin\Release"
$DesktopObj = Join-Path $DesktopDir "obj\Release"
if (Test-Path $DesktopBin) { Remove-Item -Recurse -Force $DesktopBin }
if (Test-Path $DesktopObj) { Remove-Item -Recurse -Force $DesktopObj }

Push-Location $DesktopDir
try {
  dotnet publish FSTempo.csproj -c Release -r win-x64 --no-self-contained `
    -p:AssemblyName=FSTempo `
    -p:Version=$Version `
    -p:PublishSingleFile=true `
    -p:DebugType=none `
    -p:DebugSymbols=false `
    -o $ReleaseDir
  if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed" }
} finally {
  Pop-Location
}

# Prepare sibling data folder (all runtime DB, backups, logs, and WebView2 cache stay strictly here)
New-Item -ItemType Directory -Force -Path (Join-Path $ReleaseDir "data") | Out-Null

# Remove any leftover debug symbols or XML docs
Get-ChildItem -Path $ReleaseDir -Include "*.pdb","*.xml" -Recurse | Remove-Item -Force -ErrorAction SilentlyContinue

Write-Host "[4/4] Packaging release archive -> $ZipPath..." -ForegroundColor Cyan
Compress-Archive -Path $ReleaseDir -DestinationPath $ZipPath -CompressionLevel Optimal

# Notify Windows Explorer to refresh file icon cache
try {
  Add-Type -Namespace WinShell -Name Notify -MemberDefinition '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);' -ErrorAction SilentlyContinue
  [WinShell.Notify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}

$totalBytes = (Get-ChildItem -Path $ReleaseDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
$totalMB = [math]::Round($totalBytes / 1MB, 2)
$zipMB = [math]::Round((Get-Item $ZipPath).Length / 1MB, 2)
Write-Host "Release build complete!" -ForegroundColor Green
Write-Host "  Folder : $ReleaseDir ($totalMB MB)" -ForegroundColor Green
Write-Host "  Archive: $ZipPath ($zipMB MB)" -ForegroundColor Green
