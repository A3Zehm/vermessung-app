# icons-erzeugen.ps1 – erzeugt alle App-Symbole (SVG + PNG) aus EINER Beschreibung.
# Motiv: Weltraum – ein Planet mit Ring und ein Sternbild in Dreiecksform
# (Triangulation / Satelliten-Vermessung).
#
# Nur nötig, wenn sich das Symbol ändert. Aufruf im Projektordner:
#   powershell -ExecutionPolicy Bypass -File werkzeuge\icons-erzeugen.ps1
#
# Zwei Varianten:
#  - "normal":  abgerundetes Quadrat (für Browser und PC)
#  - "randlos": Hintergrund bis zum Rand, Motiv auf 70 % verkleinert
#               (Android schneidet daraus Kreise/Tropfen; iPhone rundet selbst)

Add-Type -AssemblyName System.Drawing
$ordner = Join-Path $PSScriptRoot '..\icons'
$inv = [System.Globalization.CultureInfo]::InvariantCulture

# ---------- Das Motiv (alle Maße für 512 x 512) ----------
$farben = @{
    raumOben   = '#12082e'   # Weltraum, dunkles Violett
    raumUnten  = '#2b1170'
    leuchten   = '#7a4dff'   # violettes Leuchten hinter dem Sternbild
    planetA    = '#ff4ecd'   # Planet: pink ...
    planetB    = '#ffb347'   # ... nach orange
    ring       = '#3de8ff'   # Ring: türkis
    sternMitte = '#ffe066'   # gelber Stern in der Mitte
}
$planet = @{ x = 195; y = 335; r = 110 }
$ringMass = @{ rx = 170; ry = 45; winkel = -20; dicke = 14 }
$dreieck = @(@(330, 92), @(245, 232), @(440, 212))
$mitte = @(338, 179)
# feste Sternpositionen: x, y, Radius, Deckkraft (0–255)
$sterne = @(
    @(60, 70, 4, 230), @(120, 140, 2.5, 160), @(180, 60, 3, 200), @(90, 220, 2, 140),
    @(240, 110, 2.5, 180), @(420, 70, 3, 210), @(470, 140, 2, 150), @(460, 300, 3.5, 220),
    @(400, 380, 2.5, 170), @(470, 440, 3, 200), @(350, 450, 2, 150), @(300, 300, 2, 130),
    @(40, 160, 2.5, 170), @(150, 470, 2.5, 160), @(60, 440, 2, 140), @(270, 40, 2, 150)
)

# ---------- 1. SVG schreiben ----------
function Z([double]$wert) { $wert.ToString('0.##', $inv) }
function Hex-Alpha([string]$farbe, [int]$alpha) { $farbe + ('{0:x2}' -f $alpha) }

$svg = New-Object System.Text.StringBuilder
[void]$svg.AppendLine('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">')
[void]$svg.AppendLine('  <!-- App-Symbol: Weltraum mit Planet und Sternbild-Dreieck. Erzeugt von werkzeuge/icons-erzeugen.ps1 -->')
[void]$svg.AppendLine('  <defs>')
[void]$svg.AppendLine("    <linearGradient id=`"raum`" x1=`"0`" y1=`"0`" x2=`"1`" y2=`"1`"><stop offset=`"0`" stop-color=`"$($farben.raumOben)`"/><stop offset=`"1`" stop-color=`"$($farben.raumUnten)`"/></linearGradient>")
[void]$svg.AppendLine("    <radialGradient id=`"leuchten`"><stop offset=`"0`" stop-color=`"$($farben.leuchten)`" stop-opacity=`"0.55`"/><stop offset=`"1`" stop-color=`"$($farben.leuchten)`" stop-opacity=`"0`"/></radialGradient>")
[void]$svg.AppendLine("    <linearGradient id=`"planet`" x1=`"0`" y1=`"0`" x2=`"1`" y2=`"1`"><stop offset=`"0`" stop-color=`"$($farben.planetA)`"/><stop offset=`"1`" stop-color=`"$($farben.planetB)`"/></linearGradient>")
[void]$svg.AppendLine('  </defs>')
[void]$svg.AppendLine('  <rect width="512" height="512" rx="112" fill="url(#raum)"/>')
[void]$svg.AppendLine("  <circle cx=`"$($mitte[0])`" cy=`"$($mitte[1])`" r=`"220`" fill=`"url(#leuchten)`"/>")
foreach ($s in $sterne) {
    [void]$svg.AppendLine("  <circle cx=`"$($s[0])`" cy=`"$($s[1])`" r=`"$(Z $s[2])`" fill=`"#ffffff`" fill-opacity=`"$(Z ($s[3] / 255))`"/>")
}
$px = $planet.x; $py = $planet.y; $rx = $ringMass.rx; $ry = $ringMass.ry
$ringStil = "fill=`"none`" stroke=`"$($farben.ring)`" stroke-width=`"$($ringMass.dicke)`" stroke-linecap=`"round`""
[void]$svg.AppendLine("  <g transform=`"rotate($($ringMass.winkel) $px $py)`">")
[void]$svg.AppendLine("    <path d=`"M$($px - $rx) $py A$rx $ry 0 0 1 $($px + $rx) $py`" $ringStil/>")
[void]$svg.AppendLine('  </g>')
[void]$svg.AppendLine("  <circle cx=`"$px`" cy=`"$py`" r=`"$($planet.r)`" fill=`"url(#planet)`"/>")
[void]$svg.AppendLine("  <g transform=`"rotate($($ringMass.winkel) $px $py)`">")
[void]$svg.AppendLine("    <path d=`"M$($px + $rx) $py A$rx $ry 0 0 1 $($px - $rx) $py`" $ringStil/>")
[void]$svg.AppendLine('  </g>')
$punkte = ($dreieck | ForEach-Object { "$($_[0]),$($_[1])" }) -join ' '
[void]$svg.AppendLine("  <polygon points=`"$punkte`" fill=`"none`" stroke=`"#ffffff`" stroke-opacity=`"0.8`" stroke-width=`"5`" stroke-linejoin=`"round`"/>")
foreach ($p in $dreieck) {
    [void]$svg.AppendLine("  <circle cx=`"$($p[0])`" cy=`"$($p[1])`" r=`"22`" fill=`"#ffffff`" fill-opacity=`"0.25`"/>")
    [void]$svg.AppendLine("  <circle cx=`"$($p[0])`" cy=`"$($p[1])`" r=`"11`" fill=`"#ffffff`"/>")
}
[void]$svg.AppendLine("  <circle cx=`"$($mitte[0])`" cy=`"$($mitte[1])`" r=`"20`" fill=`"$($farben.sternMitte)`" fill-opacity=`"0.3`"/>")
[void]$svg.AppendLine("  <circle cx=`"$($mitte[0])`" cy=`"$($mitte[1])`" r=`"10`" fill=`"$($farben.sternMitte)`"/>")
[void]$svg.AppendLine('</svg>')
[System.IO.File]::WriteAllText((Join-Path $ordner 'icon.svg'), $svg.ToString(), (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'erzeugt: icons\icon.svg'

# ---------- 2. PNGs zeichnen ----------
function Farbe([string]$hex, [int]$alpha = 255) {
    $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
    [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B)
}

function Zeichne-Symbol([int]$groesse, [bool]$randlos, [string]$datei) {
    $bild = New-Object System.Drawing.Bitmap $groesse, $groesse
    $g = [System.Drawing.Graphics]::FromImage($bild)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)
    $f = $groesse / 512.0

    # Hintergrund (randlos oder abgerundet)
    $flaeche = New-Object System.Drawing.RectangleF 0, 0, $groesse, $groesse
    $raum = New-Object System.Drawing.Drawing2D.LinearGradientBrush $flaeche, (Farbe $farben.raumOben), (Farbe $farben.raumUnten), 45.0
    if ($randlos) {
        $g.FillRectangle($raum, $flaeche)
        $s = 0.7
    } else {
        $d = 224 * $f
        $form = New-Object System.Drawing.Drawing2D.GraphicsPath
        $form.AddArc(0, 0, $d, $d, 180, 90)
        $form.AddArc($groesse - $d, 0, $d, $d, 270, 90)
        $form.AddArc($groesse - $d, $groesse - $d, $d, $d, 0, 90)
        $form.AddArc(0, $groesse - $d, $d, $d, 90, 90)
        $form.CloseFigure()
        $g.FillPath($raum, $form)
        $g.SetClip($form)
        $s = 1.0
    }

    # Ab hier: Koordinaten des 512er-Motivs, um die Mitte skaliert
    $g.TranslateTransform($groesse / 2, $groesse / 2)
    $g.ScaleTransform($s * $f, $s * $f)
    $g.TranslateTransform(-256, -256)

    # Leuchten hinter dem Sternbild
    $kreis = New-Object System.Drawing.Drawing2D.GraphicsPath
    $kreis.AddEllipse($mitte[0] - 220, $mitte[1] - 220, 440, 440)
    $glanz = New-Object System.Drawing.Drawing2D.PathGradientBrush $kreis
    $glanz.CenterColor = Farbe $farben.leuchten 140
    $glanz.SurroundColors = [System.Drawing.Color[]]@((Farbe $farben.leuchten 0))
    $g.FillPath($glanz, $kreis)

    # Sterne
    foreach ($st in $sterne) {
        $pinsel = New-Object System.Drawing.SolidBrush (Farbe '#ffffff' $st[3])
        $g.FillEllipse($pinsel, $st[0] - $st[2], $st[1] - $st[2], 2 * $st[2], 2 * $st[2])
    }

    # Ring hinten, Planet, Ring vorne
    $ringStift = New-Object System.Drawing.Pen (Farbe $farben.ring), $ringMass.dicke
    $ringStift.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $ringStift.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $zustand = $g.Save()
    $g.TranslateTransform($planet.x, $planet.y); $g.RotateTransform($ringMass.winkel)
    $g.DrawArc($ringStift, -$ringMass.rx, -$ringMass.ry, 2 * $ringMass.rx, 2 * $ringMass.ry, 180, 180)
    $g.Restore($zustand)

    $pr = New-Object System.Drawing.RectangleF ($planet.x - $planet.r), ($planet.y - $planet.r), (2 * $planet.r), (2 * $planet.r)
    $planetPinsel = New-Object System.Drawing.Drawing2D.LinearGradientBrush $pr, (Farbe $farben.planetA), (Farbe $farben.planetB), 45.0
    $g.FillEllipse($planetPinsel, $pr)

    $zustand = $g.Save()
    $g.TranslateTransform($planet.x, $planet.y); $g.RotateTransform($ringMass.winkel)
    $g.DrawArc($ringStift, -$ringMass.rx, -$ringMass.ry, 2 * $ringMass.rx, 2 * $ringMass.ry, 0, 180)
    $g.Restore($zustand)

    # Sternbild-Dreieck
    $linie = New-Object System.Drawing.Pen (Farbe '#ffffff' 205), 5
    $linie.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $ecken = [System.Drawing.PointF[]]($dreieck | ForEach-Object { New-Object System.Drawing.PointF $_[0], $_[1] })
    $g.DrawPolygon($linie, $ecken)
    foreach ($p in $dreieck) {
        $g.FillEllipse((New-Object System.Drawing.SolidBrush (Farbe '#ffffff' 64)), $p[0] - 22, $p[1] - 22, 44, 44)
        $g.FillEllipse((New-Object System.Drawing.SolidBrush (Farbe '#ffffff')), $p[0] - 11, $p[1] - 11, 22, 22)
    }
    $g.FillEllipse((New-Object System.Drawing.SolidBrush (Farbe $farben.sternMitte 77)), $mitte[0] - 20, $mitte[1] - 20, 40, 40)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush (Farbe $farben.sternMitte)), $mitte[0] - 10, $mitte[1] - 10, 20, 20)

    $bild.Save((Join-Path $ordner $datei), [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bild.Dispose()
    Write-Host "erzeugt: icons\$datei"
}

Zeichne-Symbol 192 $false 'icon-192.png'
Zeichne-Symbol 512 $false 'icon-512.png'
Zeichne-Symbol 512 $true  'icon-maskable-512.png'
Zeichne-Symbol 180 $true  'apple-touch-icon.png'
