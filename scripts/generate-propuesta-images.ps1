Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Drawing.Common -ErrorAction SilentlyContinue

$outDir = Join-Path $PSScriptRoot '..\docs\img'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$teal = [System.Drawing.Color]::FromArgb(15,118,110)
$tealDark = [System.Drawing.Color]::FromArgb(13,92,90)
$ink = [System.Drawing.Color]::FromArgb(31,41,55)
$gray = [System.Drawing.Color]::FromArgb(75,85,99)
$lightGray = [System.Drawing.Color]::FromArgb(241,245,249)
$street = [System.Drawing.Color]::FromArgb(203,213,225)
$park = [System.Drawing.Color]::FromArgb(187,247,208)
$white = [System.Drawing.Color]::White
$amber = [System.Drawing.Color]::FromArgb(245,158,11)
$blue = [System.Drawing.Color]::FromArgb(37,99,235)
$green = [System.Drawing.Color]::FromArgb(22,163,74)
$violet = [System.Drawing.Color]::FromArgb(124,58,237)
$red = [System.Drawing.Color]::FromArgb(220,38,38)

function Font($size, $bold = $false) {
  $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  return New-Object System.Drawing.Font('Segoe UI', $size, $style)
}

function Text($g, $text, $font, $brush, $x, $y, $w, $h, $align = 'left') {
  if ($brush -is [System.Drawing.Color]) { $brush = New-Object System.Drawing.SolidBrush($brush) }
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = switch ($align) { 'center' { [System.Drawing.StringAlignment]::Center } 'right' { [System.Drawing.StringAlignment]::Far } default { [System.Drawing.StringAlignment]::Near } }
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $sf.Trimming = [System.Drawing.StringTrimming]::EllipsisCharacter
  try {
    $rect = New-Object System.Drawing.RectangleF([single]$x, [single]$y, [single]$w, [single]$h)
    $g.DrawString([string]$text, $font, $brush, $rect, $sf)
  } catch {
    Write-Warning "Text falló: '$text' | x=$x y=$y w=$w h=$h font=$($font.GetType().Name) brush=$($brush.GetType().Name)"
  }
}

function RoundRectPath($x, $y, $w, $h, $r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $r = [Math]::Max(0, [Math]::Min($r, [Math]::Min($w, $h) / 2))
  if ($r -eq 0) { $p.AddRectangle((New-Object System.Drawing.RectangleF([single]$x, [single]$y, [single]$w, [single]$h))); return $p }
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function RoundRect($g, $x, $y, $w, $h, $r, $fill, $border = $null, $bw = 1) {
  $path = RoundRectPath $x $y $w $h $r
  if ($fill) { $g.FillPath((New-Object System.Drawing.SolidBrush($fill)), $path) }
  if ($border) { $pen = New-Object System.Drawing.Pen($border, $bw); $g.DrawPath($pen, $path); $pen.Dispose() }
  $path.Dispose()
}

function Ellipse($g, $x, $y, $w, $h, $fill, $border = $null, $bw = 2) {
  if ($fill) { $g.FillEllipse((New-Object System.Drawing.SolidBrush($fill)), $x, $y, $w, $h) }
  if ($border) { $pen = New-Object System.Drawing.Pen($border, $bw); $g.DrawEllipse($pen, $x, $y, $w, $h); $pen.Dispose() }
}

function Arrow($g, $x1, $y1, $x2, $y2, $color, $width = 3) {
  $pen = New-Object System.Drawing.Pen($color, $width)
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($pen, $x1, $y1, $x2, $y2)
  $pen.Dispose()
  $angle = [Math]::Atan2($y2 - $y1, $x2 - $x1)
  $size = 11
  $p1x = $x2 - $size * [Math]::Cos($angle - 0.45)
  $p1y = $y2 - $size * [Math]::Sin($angle - 0.45)
  $p2x = $x2 - $size * [Math]::Cos($angle + 0.45)
  $p2y = $y2 - $size * [Math]::Sin($angle + 0.45)
  $pts = @((New-Object System.Drawing.PointF($x2, $y2)), (New-Object System.Drawing.PointF($p1x, $p1y)), (New-Object System.Drawing.PointF($p2x, $p2y)))
  $g.FillPolygon((New-Object System.Drawing.SolidBrush($color)), $pts)
}

function Save($bmp, $name) {
  $path = Join-Path $outDir $name
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output $path
}

# ---------- 1) Mockup mapa ----------
$bmp = New-Object System.Drawing.Bitmap(1200, 800)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear($white)

# browser bar
$g.FillRectangle((New-Object System.Drawing.SolidBrush($teal)), 0, 0, 1200, 52)
Text $g 'Denunciar' (Font 20 $true) $white 22 12 200 30
Text $g 'Reclamos urbanos geolocalizados' (Font 11) ([System.Drawing.Color]::FromArgb(204,251,241)) 24 34 300 14
RoundRect $g 940 12 110 28 14 $white $null
Text $g 'Nuevo reclamo' (Font 10 $true) $teal 940 12 110 28 'center'
RoundRect $g 1062 12 110 28 14 ([System.Drawing.Color]::FromArgb(255,255,255,80)) $null
Text $g 'Admin' (Font 10 $true) $white 1062 12 110 28 'center'

# map base
$g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(240,253,244))), 0, 52, 1200, 748)
# park
RoundRect $g 620 300 300 220 18 $park $null
# streets
$streetPen = New-Object System.Drawing.Pen($street, 10); $streetPen.StartCap='Round'; $streetPen.EndCap='Round'
$g.DrawLine($streetPen, 0, 250, 1200, 250)
$g.DrawLine($streetPen, 0, 520, 1200, 520)
$g.DrawLine($streetPen, 300, 52, 300, 800)
$g.DrawLine($streetPen, 780, 52, 780, 800)
$g.DrawLine($streetPen, 0, 650, 1200, 380)
$streetPen.Dispose()
$streetPen2 = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(226,232,240), 5)
$g.DrawLine($streetPen2, 0, 120, 1200, 120)
$g.DrawLine($streetPen2, 520, 52, 520, 800)
$g.DrawLine($streetPen2, 950, 52, 950, 800)
$streetPen2.Dispose()

# filters card
RoundRect $g 16 72 230 150 12 $white $null
Ellipse $g 32 90 10 10 $teal $null
Text $g 'Filtros y reclamos' (Font 12 $true) $ink 50 84 160 24
RoundRect $g 30 118 202 30 8 $lightGray $null
Text $g 'Categoría: Todas' (Font 10) $gray 42 118 178 30
RoundRect $g 30 156 202 30 8 $lightGray $null
Text $g 'Estado: Todos' (Font 10) $gray 42 156 178 30
RoundRect $g 30 194 202 26 8 ([System.Drawing.Color]::FromArgb(240,253,244)) $null
Text $g '15 reclamos visibles' (Font 10 $true) $teal 42 194 178 26

# markers
Ellipse $g 420 300 46 46 $teal $white 3
Text $g '8' (Font 15 $true) $white 420 300 46 46 'center'
Ellipse $g 560 470 46 46 $teal $white 3
Text $g '5' (Font 15 $true) $white 560 470 46 46 'center'
Ellipse $g 900 250 34 34 $amber $white 3
Ellipse $g 940 210 34 34 $blue $white 3
Ellipse $g 980 280 34 34 $green $white 3
Ellipse $g 1010 240 34 34 $violet $white 3
Ellipse $g 860 420 34 34 $red $white 3
Ellipse $g 700 620 34 34 $amber $white 3
Ellipse $g 350 560 34 34 $green $white 3
# pending pin
Ellipse $g 480 120 30 30 $teal $white 3
$tri = New-Object 'System.Drawing.PointF[]' 3
$tri[0] = New-Object System.Drawing.PointF(495,150)
$tri[1] = New-Object System.Drawing.PointF(465,150)
$tri[2] = New-Object System.Drawing.PointF(480,175)
$g.FillPolygon((New-Object System.Drawing.SolidBrush($teal)), $tri)

# detail drawer
RoundRect $g 856 84 328 430 14 $white $null
Ellipse $g 880 108 8 8 ([System.Drawing.Color]::FromArgb(220,38,38)) $null
Text $g 'REC-2026-00016' (Font 10 $true) $gray 898 102 170 20
RoundRect $g 1130 98 34 24 12 $lightGray $null
Text $g 'Cerrar' (Font 9) $gray 1130 98 34 24 'center'
Text $g 'Desborde cloacal' (Font 17 $true) $ink 880 128 280 30
RoundRect $g 880 164 120 22 11 $lightGray $null
Text $g 'Otros' (Font 9 $true) $violet 880 164 120 22 'center'
RoundRect $g 1010 164 100 22 11 ([System.Drawing.Color]::FromArgb(254,243,199)) $null
Text $g 'Pendiente' (Font 9 $true) ([System.Drawing.Color]::FromArgb(146,64,14)) 1010 164 100 22 'center'
RoundRect $g 880 194 180 22 11 ([System.Drawing.Color]::FromArgb(220,252,231)) $null
Text $g 'Confirmar que sigue igual / Sumar adhesión' (Font 9 $true) ([System.Drawing.Color]::FromArgb(6,95,70)) 880 194 180 22 'center'
# photo placeholder
RoundRect $g 880 232 280 110 10 $lightGray $null
Ellipse $g 1000 262 40 40 ([System.Drawing.Color]::FromArgb(203,213,225)) $null
Text $g 'Foto del reclamo' (Font 10) $gray 880 356 280 18 'center'
# history
Text $g 'Historial' (Font 11 $true) $ink 880 372 200 20
RoundRect $g 880 398 280 34 8 $lightGray $null
Text $g 'Pendiente · Reclamo creado desde la app' (Font 9) $gray 892 398 256 34
RoundRect $g 880 440 280 34 8 $lightGray $null
Text $g 'Verificado · Vecino reporta seguimiento' (Font 9) $gray 892 440 256 34

# count badge
RoundRect $g 16 716 210 34 17 ([System.Drawing.Color]::FromArgb(240,253,244)) $teal
Text $g '15 reclamos visibles' (Font 11 $true) $teal 16 716 210 34 'center'
Text $g 'Zona piloto: Punta Alta · Coronel Rosales, Buenos Aires' (Font 10 $true) $gray 16 686 340 20

Save $bmp 'captura-mapa.png'
$g.Dispose()

# ---------- 2) Mockup admin ----------
$bmp = New-Object System.Drawing.Bitmap(1200, 800)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear($white)
$g.FillRectangle((New-Object System.Drawing.SolidBrush($teal)), 0, 0, 1200, 52)
Text $g 'Panel operativo' (Font 18 $true) $white 22 13 240 28
Text $g 'Piloto: Punta Alta · Coronel Rosales' (Font 10) ([System.Drawing.Color]::FromArgb(204,251,241)) 300 16 220 22
RoundRect $g 760 11 190 30 8 $white $null
Text $g 'Exportar CSV' (Font 10 $true) $teal 760 11 190 30 'center'
RoundRect $g 960 11 220 30 8 ([System.Drawing.Color]::FromArgb(15,23,42)) $null
Text $g 'Exportar GeoJSON' (Font 10 $true) $white 960 11 220 30 'center'

# summary cards
$cards = @(
  @{t='Total reclamos'; v='15'; c=$teal},
  @{t='Resueltos'; v='2'; c=$green},
  @{t='Prioridad crítica'; v='1'; c=$red},
  @{t='Adhesiones hoy'; v='23'; c=$blue}
)
$x = 16
foreach ($c in $cards) {
  RoundRect $g $x 70 280 74 10 $white $null
  Text $g $c.t (Font 10) $gray ($x + 14) 84 250 18
  Text $g $c.v (Font 24 $true) $c.c ($x + 14) 106 250 32
  $x += 296
}

# filters
RoundRect $g 16 162 340 36 8 $lightGray $null
Text $g 'Buscar código, título, dirección…' (Font 10) $gray 30 162 320 36
RoundRect $g 372 162 180 36 8 $lightGray $null
Text $g 'Estado: Todos' (Font 10) $gray 386 162 160 36
RoundRect $g 568 162 220 36 8 $lightGray $null
Text $g 'Categoría: Todas' (Font 10) $gray 582 162 200 36

# table
$tx = 16; $ty = 214; $tw = 1168
RoundRect $g $tx $ty $tw 40 0 $lightGray $null
$cols = @(@('Reclamo',260),@('Categoría',180),@('Prioridad',130),@('Adhesiones',110),@('Estado',140),@('Fecha',160),@('Acción',188))
$cx = $tx + 12
foreach ($c in $cols) { Text $g $c[0] (Font 10 $true) $gray $cx ($ty + 10) ($c[1] - 20) 22; $cx += $c[1] }
$rows = @(
  @('REC-2026-00016','Desborde cloacal','Otros','Baja','0','Pendiente','4 dic 2026','Guardar'),
  @('REC-2026-00015','Farola apagada','Alumbrado','Alta','7','En curso','4 dic 2026','Guardar'),
  @('REC-2026-00014','Baldosa rota','Veredas','Media','3','Verificado','3 dic 2026','Guardar'),
  @('REC-2026-00013','Papelera desbordada','Residuos','Media','2','Pendiente','3 dic 2026','Guardar'),
  @('REC-2026-00012','Rama que invade vereda','Arbolado','Crítica','9','En curso','2 dic 2026','Guardar')
)
$catColors = @{ 'Alumbrado'=$amber; 'Residuos'=$green; 'Veredas'=$blue; 'Arbolado'=$teal; 'Otros'=$violet }
$estadoBg = @{ 'Pendiente'=[System.Drawing.Color]::FromArgb(254,243,199); 'Verificado'=[System.Drawing.Color]::FromArgb(219,234,254); 'En curso'=[System.Drawing.Color]::FromArgb(237,233,254); 'Resuelto'=[System.Drawing.Color]::FromArgb(220,252,231) }
$estadoFg = @{ 'Pendiente'=[System.Drawing.Color]::FromArgb(146,64,14); 'Verificado'=[System.Drawing.Color]::FromArgb(29,78,216); 'En curso'=[System.Drawing.Color]::FromArgb(91,33,182); 'Resuelto'=[System.Drawing.Color]::FromArgb(6,95,70) }
$prioBg = @{ 'Baja'=$lightGray; 'Media'=[System.Drawing.Color]::FromArgb(254,243,199); 'Alta'=[System.Drawing.Color]::FromArgb(255,237,213); 'Crítica'=[System.Drawing.Color]::FromArgb(254,226,226) }
$prioFg = @{ 'Baja'=$gray; 'Media'=[System.Drawing.Color]::FromArgb(146,64,14); 'Alta'=[System.Drawing.Color]::FromArgb(194,65,12); 'Crítica'=$red }
$y = $ty + 40
$i = 0
foreach ($r in $rows) {
  $bg = if ($i % 2 -eq 0) { $white } else { [System.Drawing.Color]::FromArgb(248,250,252) }
  $g.FillRectangle((New-Object System.Drawing.SolidBrush($bg)), $tx, $y, $tw, 56)
  $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(226,232,240), 1)), $tx, $y + 56, $tx + $tw, $y + 56)
  $cx = $tx + 12
  Text $g $r[0] (Font 10 $true) $ink $cx ($y + 6) 240 20
  Text $g $r[1] (Font 9) $gray $cx ($y + 28) 240 16; $cx += 260
  RoundRect $g $cx ($y + 16) 120 24 12 ([System.Drawing.Color]::FromArgb(241,245,249)) $null
  Text $g $r[2] (Font 9 $true) $catColors[$r[2]] ($cx + 6) ($y + 16) 110 24 'center'; $cx += 180
  RoundRect $g $cx ($y + 16) 100 24 12 $prioBg[$r[3]] $null
  Text $g $r[3] (Font 9 $true) $prioFg[$r[3]] ($cx + 6) ($y + 16) 90 24 'center'; $cx += 130
  Text $g $r[4] (Font 11 $true) $ink ($cx + 6) ($y + 8) 90 40 'center'; $cx += 110
  RoundRect $g $cx ($y + 16) 120 24 12 $estadoBg[$r[5]] $null
  Text $g $r[5] (Font 9 $true) $estadoFg[$r[5]] ($cx + 6) ($y + 16) 110 24 'center'; $cx += 140
  Text $g $r[6] (Font 10) $gray ($cx + 6) ($y + 8) 130 40; $cx += 160
  RoundRect $g $cx ($y + 16) 90 24 6 $teal $null
  Text $g $r[7] (Font 9 $true) $white ($cx + 6) ($y + 16) 80 24 'center'
  $y += 56; $i++
}
# export hint
Text $g 'Exportación lista para SIG municipal: CSV y GeoJSON con geometría Point SRID 4326' (Font 10) $gray 16 736 900 24

Save $bmp 'captura-admin.png'
$g.Dispose()

# ---------- 3) Arquitectura ----------
$bmp = New-Object System.Drawing.Bitmap(1200, 720)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::FromArgb(248,250,252))
Text $g 'Arquitectura de costo $0' (Font 20 $true) $ink 40 30 500 34
Text $g 'Vecino → Vercel/Next.js → PostGIS + servicios gratuitos' (Font 11) $gray 40 66 700 20

function Box($x,$y,$w,$h,$title,$sub,$accent) {
  RoundRect $g $x $y $w $h 14 $white $accent 2
  Text $g $title (Font 13 $true) $accent ($x + 12) ($y + 12) ($w - 24) 24
  Text $g $sub (Font 9) $gray ($x + 12) ($y + 40) ($w - 24) ($h - 50)
}

Box 40 150 210 120 'Vecino' 'PWA instalable`nMapa + formularios`nSin registro obligatorio' $teal
Box 360 150 240 120 'Vercel + Next.js 16' 'Route Handlers /api/v1`nCompresión WebP en browser`nProxy Basic Auth /admin' ([System.Drawing.Color]::FromArgb(37,99,235))
Box 700 110 210 120 'PostgreSQL + PostGIS' 'Neon o Supabase`nSRID 4326 / geography`nST_DWithin 40 m' $violet
Box 700 300 210 120 'Photon / OSM' 'Geocodificación`nCache en DB`nDebounce 600 ms' $green
Box 360 430 240 120 'Supabase Storage' 'Opcional`nFotos WebP <150 KB`nBucket público' ([System.Drawing.Color]::FromArgb(245,158,11))
Box 40 430 210 120 'Panel /admin' 'Estados + historial`nPrioridad automática`nCSV y GeoJSON' $red

Arrow $g 250 210 360 210 $gray
Arrow $g 600 190 700 170 $gray
Arrow $g 600 230 700 340 $gray
Arrow $g 360 380 250 460 $gray
Arrow $g 600 490 700 360 $gray
Text $g 'HTTPS' (Font 9 $true) $gray 285 190 60 18 'center'
Text $g 'SQL / SSL' (Font 9 $true) $gray 620 175 80 18 'center'
Text $g 'GeoJSON' (Font 9 $true) $gray 620 350 80 18 'center'
Text $g 'Export' (Font 9 $true) $gray 285 450 60 18 'center'

Text $g 'Todo corre en free tiers: Vercel Hobby, Neon/Supabase, OSM/Photon y Storage opcional.' (Font 11 $true) $teal 40 620 900 26

Save $bmp 'arquitectura.png'
$g.Dispose()

Write-Output 'Imágenes generadas en docs/img'
