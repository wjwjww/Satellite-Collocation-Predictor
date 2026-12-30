param([switch]$Clean)
$ErrorActionPreference="Stop"
Set-Location (Join-Path $PSScriptRoot '..')
$env:SCP_INSTALL_TEST='1'
$setup=(Resolve-Path 'dist/1.0/SCP-Research-1.0-Windows-x64-Setup.exe').Path
function Get-DataDigest($where){
 $hashes=foreach($n in 'OrbitElements','ForecastResults','settings.json','satellites.json'){
  Get-ChildItem -LiteralPath "$where\$n" -File -Recurse -Force |Sort-Object FullName |ForEach-Object {"$($_.Name) $((Get-FileHash -LiteralPath $_.FullName).Hash)"}
 }
 $hashes -join '|'
}
foreach($name in '安装复测 SCP','试装 SCP'){
 $dir=(Resolve-Path -LiteralPath "$pwd\build\$name").Path
 if($dir -ne "$pwd\build\$name" -or !(Test-Path -LiteralPath "$dir\.scp-research-install")){throw "Invalid test folder"}
 $before=Get-DataDigest $dir
 if(!$before){throw 'Missing test data'}
 $p=Start-Process -FilePath $setup -ArgumentList "/S /D=$dir" -Wait -WindowStyle Hidden -PassThru
 if($p.ExitCode -or (Get-FileHash "$dir\SCP.exe").Hash -ne (Get-FileHash package/SCP.exe).Hash){throw "Upgrade error $($p.ExitCode)"}
 if((Get-DataDigest $dir) -ne $before){throw 'Upgrade modified test data'}
 Write-Output "$name upgraded, preserved data"
 if($Clean){
  $p=Start-Process -FilePath "$dir\Uninstall.exe" -ArgumentList "/S _?=$dir" -WindowStyle Hidden -Wait -PassThru
  if($p.ExitCode -or (Test-Path "$dir\SCP.exe") -or (Test-Path "$dir\map-assets\earth.pack")){throw "Uninstall error $($p.ExitCode)"}
  if((Get-DataDigest $dir) -ne $before){throw 'Removal modified test data'}
  Write-Output "$name uninstalled, preserved data"
 }
}