param([string]$PreviousSetup)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$setup = (Resolve-Path -LiteralPath 'dist/1.1/SCP-1.1-Windows-x64-Setup.exe').Path
$beforeMode = $env:SCP_INSTALL_TEST
$dir = Join-Path $PWD ("build\setup-test " + [Guid]::NewGuid().ToString('N'))
function Invoke-SetupTest([string]$exe, [string]$argsLine) {
    $p = Start-Process -FilePath $exe -ArgumentList $argsLine -Wait -WindowStyle Hidden -PassThru
    if ($p.ExitCode) {throw "Installer returned $($p.ExitCode)"}
}
function Get-DataDigest {
    $hashes = foreach ($name in 'OrbitElements','ForecastResults','settings.json','satellites.json','profiles.json') {
        Get-ChildItem -LiteralPath "$dir\$name" -File -Recurse -Force | Sort-Object FullName | ForEach-Object {
            "$($_.FullName) $((Get-FileHash -LiteralPath $_.FullName).Hash)"
        }
    }
    $hashes -join '|'
}
try {
    $env:SCP_INSTALL_TEST = '1'
    $first = if ($PreviousSetup) { (Resolve-Path -LiteralPath $PreviousSetup).Path } else { $setup }
    New-Item -ItemType Directory -Path $dir | Out-Null
    Invoke-SetupTest $first "/S /D=$dir"
    if (!(Test-Path -LiteralPath "$dir\.scp-research-install")) {throw 'Missing installation marker'}
    $initial = (Get-Item -LiteralPath "$dir\SCP.exe").VersionInfo.ProductVersion
    New-Item -ItemType Directory -Path "$dir\ForecastResults\.scp" -Force | Out-Null
    Set-Content -LiteralPath "$dir\OrbitElements\fixture.tle" -Value 'test'
    Set-Content -LiteralPath "$dir\ForecastResults\.scp\fixture" -Value 'test'
    Set-Content -LiteralPath "$dir\ForecastResults\fixture.csv" -Value 'test'
    Set-Content -LiteralPath "$dir\settings.json" -Value '{"english":false}'
    Set-Content -LiteralPath "$dir\profiles.json" -Value '[]'
    $digest = Get-DataDigest
    Invoke-SetupTest $setup "/S /D=$dir"
    if ((Get-FileHash "$dir\SCP.exe").Hash -ne (Get-FileHash package/SCP.exe).Hash) {throw 'Executable mismatch'}
    if ((Get-Item "$dir\SCP.exe").VersionInfo.ProductVersion -ne '1.1') {throw 'Wrong version'}
    if ((Get-DataDigest) -ne $digest) {throw 'Upgrade modified test data'}
    Write-Output "$initial to 1.1 upgrade passed"
    Invoke-SetupTest "$dir\Uninstall.exe" "/S _?=$dir"
    if ((Test-Path "$dir\SCP.exe") -or (Test-Path "$dir\map-assets\earth.pack")) {throw 'Uninstall incomplete'}
    if ((Get-DataDigest) -ne $digest) {throw 'Uninstall modified test data'}
    Write-Output 'Uninstall preserved application data'
} finally {
    $env:SCP_INSTALL_TEST = $beforeMode
}
