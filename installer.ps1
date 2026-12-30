$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force -Path build,dist/1.0 | Out-Null
$files=@('SCP.exe') + @(Get-Content release-files.txt | Where-Object {
 $_.StartsWith('package/') -and $_ -ne 'package/satellites.json'
} | ForEach-Object { $_.Substring(8).Replace('/','\') })
foreach($item in $files){
 if($item -notmatch '^(SCP\.exe|README\.txt|assets\\[\w.-]+\.(js|json|png|ttf|css|html|svg|txt|md)|licenses\\[\w.-]+\.txt|map-assets\\(earth\.pack|proj4\\(proj4\.js|LICENSE\.txt)))$'){throw "Unexpected file: $item"}
}
foreach($item in 'SCP.exe','assets\orbit-home.html','map-assets\earth.pack','README.txt'){if($item -notin $files){throw "Missing $item"}}
$dirs=$files|ForEach-Object {Split-Path -Parent $_}|Sort-Object -Unique
$ins=foreach($dir in $dirs){
 'SetOutPath "$INSTDIR\'+$dir+'"'
 foreach($f in $files){if((Split-Path -Parent $f) -eq $dir){'File "package\'+$f+'"'}}
}
$del=foreach($f in $files){'Delete "$INSTDIR\'+$f+'"'}
$del+=foreach($dir in ($dirs|Sort-Object -Descending)){if($dir){'RMDir "$INSTDIR\'+$dir+'"'}}
$ins|Set-Content build/install-files.nsh -Encoding UTF8
$del|Set-Content build/remove-files.nsh -Encoding UTF8
$nsis=if($env:SCP_MAKENSIS){$env:SCP_MAKENSIS}else{'./tools/nsis-3.11/Bin/makensis.exe'}
& $nsis /INPUTCHARSET UTF8 /V2 setup.nsi
if($LASTEXITCODE -ne 0){throw 'NSIS'}
$setup=Get-Item 'dist/1.0/SCP-Research-1.0-Windows-x64-Setup.exe'
$sum=(Get-FileHash $setup.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
("$sum  "+$setup.Name)|Set-Content ($setup.FullName+'.sha256') -Encoding ASCII
$setup|Select-Object Name,Length
$sum
