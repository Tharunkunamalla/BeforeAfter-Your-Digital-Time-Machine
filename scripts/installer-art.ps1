$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=Join-Path $PSScriptRoot '..\apps\desktop\src-tauri'
$out=Join-Path $root 'branding'
New-Item -Force -ItemType Directory $out | Out-Null
$logo=[Drawing.Image]::FromFile((Join-Path $root 'icons\icon.png'))
function Write-WizardBitmap($name,$width,$height,$background,[scriptblock]$paint){
    $bmp=[Drawing.Bitmap]::new($width,$height,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $canvas=[Drawing.Graphics]::FromImage($bmp)
    try {
        $canvas.SmoothingMode='AntiAlias'
        $canvas.InterpolationMode='HighQualityBicubic'
        $canvas.TextRenderingHint='AntiAliasGridFit'
        $canvas.Clear([Drawing.ColorTranslator]::FromHtml($background))
        & $paint $canvas
        $bmp.Save((Join-Path $out "$name.bmp"),[Drawing.Imaging.ImageFormat]::Bmp)
    } finally { $canvas.Dispose(); $bmp.Dispose() }
}
function Write-Label($g,$text,$size,$left,$top,$color,$style){
    $font=[Drawing.Font]::new('Segoe UI',$size,$style,[Drawing.GraphicsUnit]::Pixel)
    $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color))
    try {$g.DrawString($text,$font,$brush,[single]$left,[single]$top)}
    finally {$font.Dispose();$brush.Dispose()}
}
try {
    Write-WizardBitmap header 150 57 '#ffffff' {
        param($g)
        $g.DrawImage($logo,8,13,31,31)
        Write-Label $g 'BeforeAfter' 16 42 17 '#18181b' 'Bold'
    }
    Write-WizardBitmap sidebar 164 314 '#151517' {
        param($g)
        for ($n=0;$n -lt 34;$n++){
            $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb((228-6*$n),237,35,71),1.35)
            try {$g.DrawEllipse($pen,(-80-5*$n),(255-4*$n),(132+11*$n),(110+9*$n))}
            finally {$pen.Dispose()}
        }
        $g.DrawImage($logo,18,27,44,44)
        Write-Label $g 'BeforeAfter' 20 15 79 '#ffffff' 'Bold'
        Write-Label $g 'Leave everything.' 14 16 120 '#eeeeef' 'Regular'
        Write-Label $g 'Lose nothing.' 14 16 140 '#ff6684' 'Bold'
    }
} finally {$logo.Dispose()}
