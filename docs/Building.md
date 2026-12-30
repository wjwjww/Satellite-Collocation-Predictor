# Building and testing SCP · 编译与测试

## Windows x64

Use PowerShell 7.5 or later. Extract Zig 0.13.0 and NSIS 3.11 locally so the following executables and their support directories are present.

```text
tools/ziglang/zig.exe
tools/ziglang/lib/
tools/nsis-3.11/Bin/makensis.exe
tools/nsis-3.11/Include/
```

Alternatively, set SCP_ZIG and SCP_MAKENSIS to absolute paths of the two executables. From the project root run the following commands.

```powershell
.\build.ps1
.\source.ps1
```

`build.ps1` compiles the C++17 desktop app and creates the installer. `source.ps1` packages the source independently. Both outputs and their checksums go to `dist/1.0/`. The included `earth.pack` and model tables are sufficient for a normal build. The optional model conversion script in `tools/prepare.py` depends on external model inputs and Python development modules. Do not run it or `pack-map.ps1` for a normal build.

Use `release-files.txt` for new source files and assets. The installer also checks allowed package resources in `installer.ps1`. The NSIS script adds the executable, legal notices and satellite configuration. Keep tools, test results, private configuration and caches out of release archives.

## Extending the satellite list

Copy [satellites.json](../package/satellites.json) before editing it. Each enabled polar platform needs a unique uppercase alphanumeric ID of 1–20 characters, a unique positive NORAD catalog number, a display name, instrument name and verified full swath width in kilometres. Reserve `ALL`, `FY4B` and `MTGS1`. A width must be positive and below 6,300 km. Restart SCP and use an empty results folder after changing geometry. The installer preserves an existing profile file.

For a new GEO sounder, implement its schedule and geometry in the native model and update the viewer, instrument filters and availability checks. Adding a polar-style JSON entry alone will not define a scan model.

## Offline regression

Close any running instance of SCP. Use a separate test installation. Tests can change that installation's settings and results. Never target a working installation. For the month check, put the nine polar TLE files for November 2026 under `OrbitElements` in that test installation. Each filename must have the profile ID as its stem or begin with that ID followed by a hyphen. Use the default result path in a fresh test installation. The script accepts both English and Chinese window titles and checks the corresponding daily CSV headers. Use separate clean installations to test both languages. Switch the second installation to Chinese and exit before running the script.

```powershell
.\tests\month.ps1 -Install $testInstall
```

Set `$testInstall` to the full path of the disposable installation first. The test runs offline, checks the repeated request and saves SNO-X members in `snox.json`. The optional `tests/validate_month.py` additionally requires NumPy, Skyfield, a Python reference CSV tree and a baseline CSV tree. These external fixtures are not included.

The optional browser test needs Node.js, Edge, Playwright and element coverage for 19 November and 6 December 2026. Run `npm install --no-save playwright` and then `.\tests\ui.ps1 -Install $testInstall -Web` from the root. [Regression results](Validation.md)

For the CSV round-trip test, place the same nine TLE files in `tests/cache/`. Run the following from the project root after `build.ps1`, with the same Zig compiler. The test uses a new folder under `tests/result/` and checks language selection, missing CSV restoration, edited files and repeat runs.

```powershell
$zig = if ($env:SCP_ZIG) { $env:SCP_ZIG } else { ".\tools\ziglang\zig.exe" }
& $zig c++ -std=c++17 -O1 -w -Isrc tests/library.cpp build/sgp.obj -lwinhttp -lws2_32 -lcomctl32 -lole32 -lshell32 -luser32 -lgdi32 -luuid -lbcrypt -ladvapi32 -lcomdlg32 -ldwmapi -luxtheme -o build/qa-library.exe
.\build\qa-library.exe
```

## 中文说明

在 Windows x64 上按上面的路径准备完整的 Zig 0.13.0 和 NSIS 3.11 工具目录。使用 PowerShell 7.5 或更高版本依次执行 `.\build.ps1` 和 `.\source.ps1`。工具链与测试数据不随源码包分发。常规编译直接使用预生成的底图和模型表，无须运行 Python 转换脚本。

扩展极轨卫星时，先备份 `satellites.json`。需要核实卫星目录号、仪器名称和全扫描幅宽。修改后重启，并切换到空结果目录。静轨仪器还需实现扫描时序、几何边界及网页选项。整月测试可自动识别中英文窗口，并校验对应语言的极轨与静轨 CSV 表头。测试脚本只用于独立试装目录，避免更改日常使用的设置和档案。
