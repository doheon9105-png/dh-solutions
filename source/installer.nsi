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

; 실행 중이면 파일을 바꿀 수 없으므로, 이 폴더에서 실행된 프로그램만 끝낸다.
; 설치 파일은 32비트라 그냥 powershell을 부르면 32비트판이 열려 64비트 javaw의 경로를 못 읽는다. Sysnative로 64비트판을 부른다.
!macro stop
  System::Call 'kernel32::SetEnvironmentVariable(t "DH_DIR", t "$INSTDIR\")'
  ${Do}
    nsExec::Exec `"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "foreach ($$i in 1..12) { $$p = @(Get-CimInstance Win32_Process | Where-Object { $$_.Name -eq 'javaw.exe' -and $$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$env:DH_DIR, [StringComparison]::OrdinalIgnoreCase) }); if ($$p.Count -eq 0) { exit 0 }; $$p | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 500 }; exit 1"`
    Pop $0
    ${If} $0 == "0"
      ${ExitDo}
    ${EndIf}
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "켜져 있는 DH 솔루션즈를 끝내지 못했습니다.$\r$\n창을 닫고 1분쯤 뒤에 다시 시도를 눌러 주세요." /SD IDCANCEL IDRETRY +2
    Abort "DH 솔루션즈가 켜져 있어 멈췄습니다. 바뀐 파일은 없습니다."
  ${Loop}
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
