param(
  [string]$OutIco = "D:\Code\FS-Projects\FSTempo\desktop\Assets\fstempo.ico",
  [string]$OutPng = "D:\Code\FS-Projects\FSTempo\desktop\Assets\fstempo-256.png"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Render-LogoBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $s = [float]$size / 100.0
  $pad = 4.0 * $s
  $box = 92.0 * $s
  $radius = 22.0 * $s

  # Crisp white rounded squircle badge with subtle light border (matches light logo from user's design)
  $rectPath = New-RoundedRectPath $pad $pad $box $box $radius
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF(0, 0)),
    (New-Object System.Drawing.PointF($size, $size)),
    [System.Drawing.Color]::FromArgb(255, 255, 255, 255),
    [System.Drawing.Color]::FromArgb(255, 243, 246, 252)
  )
  $g.FillPath($bgBrush, $rectPath)

  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(34, 24, 34, 56), [math]::Max(1.0, 1.5 * $s))
  $g.DrawPath($borderPen, $rectPath)

  # Dark charcoal organic hand-drawn waveform pulse
  $waveColor = [System.Drawing.Color]::FromArgb(255, 28, 32, 40)
  $dotColor = [System.Drawing.Color]::FromArgb(238, 42, 48, 60)

  $mainPen = New-Object System.Drawing.Pen($waveColor, [math]::Max(1.6, 5.4 * $s))
  $mainPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mainPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mainPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

  $sidePen = New-Object System.Drawing.Pen($dotColor, [math]::Max(1.4, 4.6 * $s))
  $sidePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $sidePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

  # Far-left dot
  $g.DrawLine($sidePen, [float](16.5 * $s), [float](48.0 * $s), [float](16.5 * $s), [float](53.5 * $s))
  # Left short stroke
  $g.DrawLine($sidePen, [float](24.5 * $s), [float](41.0 * $s), [float](23.8 * $s), [float](59.5 * $s))

  # Main continuous organic pulse wave
  $pts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF([float](32.5 * $s), [float](36.0 * $s))),
    (New-Object System.Drawing.PointF([float](34.5 * $s), [float](67.5 * $s))),
    (New-Object System.Drawing.PointF([float](47.2 * $s), [float](21.5 * $s))),
    (New-Object System.Drawing.PointF([float](55.0 * $s), [float](78.5 * $s))),
    (New-Object System.Drawing.PointF([float](65.5 * $s), [float](34.5 * $s))),
    (New-Object System.Drawing.PointF([float](72.0 * $s), [float](63.0 * $s)))
  )
  $g.DrawCurve($mainPen, $pts, 0.28)

  # Right short stroke
  $g.DrawLine($sidePen, [float](76.8 * $s), [float](42.5 * $s), [float](77.6 * $s), [float](56.5 * $s))
  # Far-right dot
  $g.DrawLine($sidePen, [float](84.5 * $s), [float](48.5 * $s), [float](84.5 * $s), [float](52.8 * $s))

  $mainPen.Dispose()
  $sidePen.Dispose()
  $borderPen.Dispose()
  $bgBrush.Dispose()
  $rectPath.Dispose()
  $g.Dispose()
  return $bmp
}

$sizes = @(16, 32, 48, 64, 128, 256)
$pngBuffers = @()
foreach ($sz in $sizes) {
  $bmp = Render-LogoBitmap $sz
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bytes = $ms.ToArray()
  if ($sz -eq 256) {
    [System.IO.File]::WriteAllBytes($OutPng, $bytes)
  }
  $pngBuffers += ,([PSCustomObject]@{ Size = $sz; Bytes = $bytes })
  $ms.Dispose()
  $bmp.Dispose()
}

# Assemble standard ICO container with PNG payloads
$outStream = [System.IO.File]::Open($OutIco, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($outStream)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$pngBuffers.Count)

$offset = 6 + (16 * $pngBuffers.Count)
foreach ($entry in $pngBuffers) {
  $dim = if ($entry.Size -ge 256) { [byte]0 } else { [byte]$entry.Size }
  $bw.Write($dim)
  $bw.Write($dim)
  $bw.Write([byte]0)
  $bw.Write([byte]0)
  $bw.Write([uint16]1)
  $bw.Write([uint16]32)
  $bw.Write([uint32]$entry.Bytes.Length)
  $bw.Write([uint32]$offset)
  $offset += $entry.Bytes.Length
}
foreach ($entry in $pngBuffers) {
  $bw.Write($entry.Bytes)
}
$bw.Flush()
$bw.Dispose()
$outStream.Dispose()

Write-Output "Generated $OutIco ($((Get-Item $OutIco).Length) bytes) and $OutPng"
