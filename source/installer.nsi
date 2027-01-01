Unicode true
!include MUI2.nsh
!include x64.nsh
!define APP "DH솔루션즈"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DHSolutions"
Name "DH 솔루션즈"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1042 ProductName "DH 솔루션즈"
VIAddVersionKey /LANG=1042 FileDescription "DH 솔루션즈 설치"
VIAddVersionKey /LANG=1042 FileVersion "${VER}"
VIAddVersionKey /LANG=1042 LegalCopyright "DH 솔루션즈"
!define MUI_ICON "DHSolutions.ico"
!define MUI_UNICON "DHSolutions.ico"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "지금 DH 솔루션즈 실행"
!define MUI_FINISHPAGE_RUN_FUNCTION launch
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "64비트 Windows에서만 설치할 수 있습니다."
    Abort
  ${EndIf}
FunctionEnd

; 실행 중이면 파일을 바꿀 수 없으므로, 이 폴더에서 실행된 프로그램만 끝낸다
!macro stop
  System::Call 'kernel32::SetEnvironmentVariable(t "DH_DIR", t "$INSTDIR\")'
  nsExec::Exec `powershell -NoProfile -NonInteractive -Command "Get-Process javaw -ErrorAction SilentlyContinue | Where-Object { $$_.Path -and $$_.Path.StartsWith($$env:DH_DIR) } | Stop-Process -Force; Start-Sleep -Milliseconds 700"`
  Pop $0
!macroend

Function launch
  SetOutPath "$INSTDIR"
  ExecShell "open" "$SMPROGRAMS\DH 솔루션즈.lnk"
FunctionEnd

Section
  !insertmacro stop
  RMDir /r "$INSTDIR\runtime"
  RMDir /r "$INSTDIR\app"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*.*"
  WriteUninstaller "$INSTDIR\제거.exe"
  CreateShortcut "$SMPROGRAMS\DH 솔루션즈.lnk" "$INSTDIR\runtime\bin\javaw.exe" "-Xmx512m -jar app\DHSolutions.jar" "$INSTDIR\app\DHSolutions.ico"
  CreateShortcut "$DESKTOP\DH 솔루션즈.lnk" "$INSTDIR\runtime\bin\javaw.exe" "-Xmx512m -jar app\DHSolutions.jar" "$INSTDIR\app\DHSolutions.ico"
  WriteRegStr HKCU "${KEY}" DisplayName "DH 솔루션즈"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VER}"
  WriteRegStr HKCU "${KEY}" Publisher "DH 솔루션즈"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\app\DHSolutions.ico"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\제거.exe"'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
SectionEnd

Section Uninstall
  !insertmacro stop
  Delete "$SMPROGRAMS\DH 솔루션즈.lnk"
  Delete "$DESKTOP\DH 솔루션즈.lnk"
  RMDir /r "$INSTDIR\runtime"
  RMDir /r "$INSTDIR\app"
  Delete "$INSTDIR\제거.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  IfSilent done
  MessageBox MB_YESNO|MB_DEFBUTTON2 "이 PC에 저장된 명단과 자료도 지울까요?" IDNO done
  RMDir /r "$LOCALAPPDATA\${APP}"
  done:
SectionEnd
