$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Path build,dist -Force | Out-Null
$env:ZIG_GLOBAL_CACHE_DIR="$pwd\tools\cache"
$env:ZIG_LOCAL_CACHE_DIR="$pwd\tools\local"
$zig=if($env:SCP_ZIG){$env:SCP_ZIG}else{"$pwd\tools\ziglang\zig.exe"}
& $zig c++ -std=c++17 -O2 -w -c vendor/SGP4.cpp -o build/sgp.obj
if($LASTEXITCODE -ne 0){throw 'sgp4'}
Push-Location src
 & $zig rc /fo ../build/scp.res scp.rc
Pop-Location
if($LASTEXITCODE -ne 0){throw 'rc'}
 & $zig c++ -std=c++17 -O2 -s -DNDEBUG -ferror-limit=7 -municode '-Wl,--subsystem,windows' src/main.cpp build/sgp.obj build/scp.res  -lwinhttp -lws2_32 -lcomctl32 -lole32 -lshell32 -luser32 -lgdi32 -luuid -lbcrypt -ladvapi32 -lcomdlg32 -ldwmapi -luxtheme  -o package/SCP.exe
if($LASTEXITCODE -ne 0){throw 'compile'}
Get-Item package/SCP.exe|Select-Object Name,Length
