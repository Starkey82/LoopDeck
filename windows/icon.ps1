param([string]$Destination)
Add-Type -AssemblyName System.Drawing
$stream=[IO.File]::Create("$Destination\icon.ico")
$writer=New-Object IO.BinaryWriter $stream
$images=@()
$sizes=@(16,24,32,48,64,128,256)
$writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$sizes.Count)
$offset=6+16*$sizes.Count
foreach($n in $sizes) {
  $bmp=New-Object Drawing.Bitmap $n,$n
  $g=[Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode='AntiAlias'
  $g.ScaleTransform($n/100.0,$n/100.0)
  $round=New-Object Drawing.Drawing2D.GraphicsPath
  $round.AddArc(2,2,40,40,180,90); $round.AddArc(58,2,40,40,270,90)
  $round.AddArc(58,58,40,40,0,90); $round.AddArc(2,58,40,40,90,90)
  $round.CloseFigure()
  $body=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#232521'))
  $bars=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#ff6533'))
  $g.FillPath($body,$round)
  foreach($p in @(@(25,30,10),@(44,18,16),@(57,30,10),@(72,36,7))){
    $x,$y,$d=$p
    $g.FillPolygon($bars,[Drawing.Point[]]@([Drawing.Point]::new($x,$y),[Drawing.Point]::new(($x+11),$y),[Drawing.Point]::new(($x+11-$d),(100-$y)),[Drawing.Point]::new(($x-$d),(100-$y))))
  }
  $ms=New-Object IO.MemoryStream
  $bmp.Save($ms,[Drawing.Imaging.ImageFormat]::Png)
  $images+=,($ms.ToArray())
  $writer.Write([byte]($n%256)); $writer.Write([byte]($n%256)); $writer.Write([uint16]0)
  $writer.Write([uint16]1); $writer.Write([uint16]32)
  $writer.Write([uint32]$ms.Length); $writer.Write([uint32]$offset)
  $offset+=$ms.Length
  foreach($obj in @($g,$bmp,$ms,$body,$bars,$round)){$obj.Dispose()}
}
foreach($img in $images){$writer.Write([byte[]]$img)}
$writer.Dispose()
