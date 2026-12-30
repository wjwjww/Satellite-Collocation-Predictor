$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$maps=Join-Path $PSScriptRoot 'package\map-assets'
$stream=[IO.File]::Create("$maps\earth.pack")
$writer=[IO.BinaryWriter]::new($stream)
try{
 $offsets=[Collections.Generic.List[uint32]]::new()
 $stream.Position=2731*4
 for($z=0;$z -le 5;$z++){
  for($x=0;$x -lt (2 -shl $z);$x++){
   for($y=0;$y -lt (1 -shl $z);$y++){
    $offsets.Add($stream.Position)
    $writer.Write([IO.File]::ReadAllBytes("$maps\tiles\$z\$x\$y.jpg"))
   }
  }
 }
 $offsets.Add($stream.Position)
 if($offsets.Count -ne 2731){throw 'Tile index mismatch'}
 $stream.Position=0
 foreach($offset in $offsets){$writer.Write([uint32]$offset)}
}finally{$writer.Dispose()}
Get-Item "$maps\earth.pack" | Select-Object Name,Length
