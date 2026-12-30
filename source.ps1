$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Path dist/1.0 -Force | Out-Null
$zip="$pwd\dist\1.0\SCP-Research-1.0-Source.zip"
$list=Get-Content release-files.txt
foreach($name in $list){
 if($name -notmatch '^[\w./-]+$' -or $name.StartsWith('/') -or $name.Contains('..') -or !(Test-Path -LiteralPath $name -PathType Leaf)){throw "Invalid release file: $name"}
}
$file=[IO.File]::Open($zip,[IO.FileMode]::Create)
$arc=[IO.Compression.ZipArchive]::new($file,[IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($name in $list){
  if($name -match '(^|/)(settings.json|.*\.csv|.*\.tle|.*\.exe|.*\.scp)$'){throw 'Unexpected data in source archive'}
  $entry=$arc.CreateEntry("SCP-Research-1.0/$name")
  $entry.LastWriteTime=[DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
  $inputStream=[IO.File]::OpenRead((Join-Path $PSScriptRoot $name))
  try{
   $outputStream=$entry.Open()
   try{$inputStream.CopyTo($outputStream)}finally{$outputStream.Dispose()}
  }finally{$inputStream.Dispose()}
 }
}finally{$arc.Dispose();$file.Dispose()}
$read=[IO.Compression.ZipFile]::OpenRead($zip)
try{
 $read.Entries.Count
 foreach($name in 'src/main.cpp','vendor/json.hpp','vendor/SGP4.cpp','package/map-assets/earth.pack','build.ps1','setup.nsi'){
  if(!$read.GetEntry("SCP-Research-1.0/$name")){throw "Missing $name"}
 }
}finally{$read.Dispose()}
$sum=(Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
("$sum  "+[IO.Path]::GetFileName($zip))|Set-Content ($zip+'.sha256') -Encoding ASCII
Get-ChildItem dist/1.0|Format-Table Name,Length
