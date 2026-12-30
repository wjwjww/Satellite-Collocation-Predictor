Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 32
SetDateSave off
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "StrFunc.nsh"
!include "x64.nsh"
${StrCase}
${StrStr}
!define APP "Satellite Collocation Predictor (SCP)"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\JunweiWang.SCP.Research"
Name "${APP}"
OutFile "dist\1.0\SCP-Research-1.0-Windows-x64-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\SCP-Research"
RequestExecutionLevel user
ManifestDPIAware true


VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1033 "ProductVersion" "1.0"
VIAddVersionKey /LANG=1033 "ProductName" "${APP}"
VIAddVersionKey /LANG=1033 "FileDescription" "SCP Windows x64 Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "1.0"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Copyright Junwei Wang"
!define MUI_ICON "src\orbit.ico"
!define MUI_UNICON "src\orbit.ico"
!define MUI_ABORTWARNING
!define MUI_DIRECTORYPAGE_TEXT_TOP "$(FolderHint)"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\SCP.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
LangString FolderHint ${LANG_SIMPCHINESE} "为当前用户安装卫星轨道交叉预报。轨道根数和预报结果默认保存在安装目录下，卸载时保留。请使用独立、可写的文件夹。"
LangString FolderHint ${LANG_ENGLISH} "Install for this user. Elements and forecasts are stored in the installation folder by default and kept on uninstall. Choose a separate writable folder."
LangString CloseApp ${LANG_SIMPCHINESE} "请先退出正在运行的 SCP。"
LangString CloseApp ${LANG_ENGLISH} "Please close SCP before continuing."
LangString BadDir ${LANG_SIMPCHINESE} "请使用独立、可写的空文件夹，或原 SCP的安装目录。"
LangString BadDir ${LANG_ENGLISH} "Choose a writable empty folder or the existing SCP installation."
LangString Shortcut ${LANG_SIMPCHINESE} "卫星轨道交叉预报"
LangString Shortcut ${LANG_ENGLISH} "Satellite Collocation Predictor"
Var TestMode
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Windows x64 required." /SD IDOK
    Abort
  ${EndIf}
  SetRegView 64
  ReadEnvStr $TestMode "SCP_INSTALL_TEST"
  ${If} $TestMode != "1"
    ReadRegStr $0 HKCU "${UNKEY}" "InstallLocation"
    ${If} $0 != ""
      StrCpy $INSTDIR "$0"
    ${EndIf}
  ${EndIf}
FunctionEnd
!macro CheckClosed
  FindWindow $0 "SCP.Research.Main"
  ${If} $0 != 0
    MessageBox MB_ICONSTOP|MB_OK "$(CloseApp)" /SD IDOK
    SetErrorLevel 2
    Abort
  ${EndIf}
!macroend
Section "SCP"
  !insertmacro CheckClosed
  ${StrCase} $0 "$INSTDIR" "L"
  ${StrStr} $1 "$0" "satellite-orbit-v2"
  ${StrStr} $2 "$0" "satellite-orbit-windows"
  StrCmp $1 "" +2
  Goto Bad
  StrCmp $2 "" +2
  Goto Bad
  IfFileExists "$INSTDIR\files\runner.py" Bad
  IfFileExists "$INSTDIR\.scp-install" Bad
  IfFileExists "$INSTDIR\.scp-research-install" CheckWrite
  FindFirst $0 $1 "$INSTDIR\*"
  FindLoop:
    StrCmp $1 "" DoneFind
    StrCmp $1 "." FindNextFile
    StrCmp $1 ".." FindNextFile
    FindClose $0
    Goto Bad
  FindNextFile:
    FindNext $0 $1
    Goto FindLoop
  DoneFind:
    FindClose $0
  CheckWrite:
    ClearErrors
    CreateDirectory "$INSTDIR"
    IfErrors Bad
    GetTempFileName $0 "$INSTDIR"
    IfErrors Bad
    Delete "$0"
    Goto InstallFiles
  Bad:
    MessageBox MB_OK|MB_ICONSTOP "$(BadDir)" /SD IDOK
    SetErrorLevel 3
    Abort
  InstallFiles:
  SetOutPath "$INSTDIR"
  SetOverwrite off
  File "package\satellites.json"
  SetOverwrite on
  File "LICENSE"
  File "NOTICE"
  IfFileExists "$INSTDIR\.scp-research-install" 0 +2
  SetFileAttributes "$INSTDIR\.scp-research-install" NORMAL
  FileOpen $0 "$INSTDIR\.scp-research-install" w
  FileWrite $0 "SCP Research 1.0"
  FileClose $0
  SetFileAttributes "$INSTDIR\.scp-research-install" HIDDEN
  !include "build\install-files.nsh"
  SetOutPath "$INSTDIR"
  ; Leave legacy directories in place until SCP reads the user's settings.
  IfFileExists "$INSTDIR\轨道根数\*.*" +2
  CreateDirectory "$INSTDIR\OrbitElements"
  IfFileExists "$INSTDIR\预报结果\*.*" +2
  CreateDirectory "$INSTDIR\ForecastResults"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ${If} $TestMode != "1"
    SetShellVarContext current
    ReadRegStr $0 HKCU "${UNKEY}" "InstallLocation"
    ReadRegStr $1 HKCU "${UNKEY}" "Shortcut"
    ${If} $0 == "$INSTDIR"
      ${If} $1 == "卫星轨道交叉预报（科研版）"
      ${OrIf} $1 == "Satellite Collocation Predictor (SCP Research)"
        Delete "$DESKTOP\$1.lnk"
        Delete "$SMPROGRAMS\$1.lnk"
      ${EndIf}
    ${EndIf}
    CreateShortcut "$DESKTOP\$(Shortcut).lnk" "$INSTDIR\SCP.exe"
    CreateShortcut "$SMPROGRAMS\$(Shortcut).lnk" "$INSTDIR\SCP.exe"
    WriteRegStr HKCU "${UNKEY}" "DisplayName" "$(Shortcut)"
    WriteRegStr HKCU "${UNKEY}" "Shortcut" "$(Shortcut)"
    WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "1.0"
    WriteRegStr HKCU "${UNKEY}" "Publisher" "Junwei Wang"
    WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\SCP.exe"
    WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
    WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  ${EndIf}
SectionEnd
Section "Uninstall"
  SetRegView 64
  !insertmacro CheckClosed
  IfFileExists "$INSTDIR\.scp-research-install" +2
  Abort
  ReadRegStr $0 HKCU "${UNKEY}" "InstallLocation"
  ${If} $0 == "$INSTDIR"
    ReadRegStr $1 HKCU "${UNKEY}" "Shortcut"
    SetShellVarContext current
    Delete "$DESKTOP\$1.lnk"
    Delete "$SMPROGRAMS\$1.lnk"
    DeleteRegKey HKCU "${UNKEY}"
  ${EndIf}
  !include "build\remove-files.nsh"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\NOTICE"
  Delete "$INSTDIR\Uninstall.exe"
SectionEnd

