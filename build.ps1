$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path 'package/map-assets/earth.pack')){& .\pack-map.ps1}
& .\compile.ps1
& .\installer.ps1
