$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Path dist/1.1 -Force | Out-Null
$zip="$pwd\dist\1.1\SCP-1.1-Source.zip"
$list=Get-Content release-files.txt
$examples=@(
 'docs/examples/FY3H_FY4B_2026-11-19.csv',
 'docs/examples/FY3H_METOPSGA1_2026-12-31-en.csv',
 'docs/examples/FY3H_METOPSGA1_2026-12-31-zh.csv',
 'docs/examples/FY3H_MTGS1_2026-12-31-en.csv',
 'docs/examples/FY3H_MTGS1_2026-12-31-zh.csv'
)
foreach($name in $list){
 if($name -notmatch '^[\w./-]+$' -or $name.StartsWith('/') -or $name.Contains('..') -or !(Test-Path -LiteralPath $name -PathType Leaf)){throw "Invalid release file: $name"}
 # Allow only the documented examples, never a user's daily exports.
 if($examples -ccontains $name){continue}
 if($name -match '(^|/)(settings.json|.*\.csv|.*\.tle|.*\.exe|.*\.scp)$'){throw 'Unexpected data in source archive'}
}
$file=[IO.File]::Open($zip,[IO.FileMode]::Create)
$arc=[IO.Compression.ZipArchive]::new($file,[IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($name in $list){
  $entry=$arc.CreateEntry("SCP-1.1/$name")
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
  if(!$read.GetEntry("SCP-1.1/$name")){throw "Missing $name"}
 }
}finally{$read.Dispose()}
$sum=(Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
("$sum  "+[IO.Path]::GetFileName($zip))|Set-Content ($zip+'.sha256') -Encoding ASCII
Get-ChildItem dist/1.1|Format-Table Name,Length
