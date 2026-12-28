; Shared by setup and uninstall. Keep the native wizard controls and DPI behavior.
!define MUI_HEADERIMAGE_RIGHT
!define MUI_BGCOLOR "FFFFFF"
!define MUI_TEXTCOLOR "19191C"
!define MUI_INSTFILESPAGE_COLORS "E6E6EC 19191C"
!define MUI_WELCOMEPAGE_TITLE "Welcome to ReDock"
!define MUI_WELCOMEPAGE_TEXT "Save your workspace and pick up where you left off.$\r$\n$\r$\nSetup installs ReDock for your Windows account, including the optional browser companion.$\r$\n$\r$\nChoose Next to continue."
!define MUI_FINISHPAGE_TITLE "ReDock is ready"
!define MUI_FINISHPAGE_TEXT "Open ReDock to capture your first workspace or return to an existing one."
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Remove ReDock from this computer? Your saved workspaces stay on this device."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "ReDock installed"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Your workspace is ready."
!define MUI_UNINSTFILESPAGE_FINISHHEADER_TEXT "ReDock removed"
!define MUI_UNINSTFILESPAGE_FINISHHEADER_SUBTEXT "Uninstallation completed successfully."

!macro ReDockProgress
  Push $0
  Push $1
  FindWindow $0 "#32770" "" $HWNDPARENT
  GetDlgItem $1 $0 1004
  ${If} $1 != 0
    System::Call 'uxtheme::SetWindowTheme(p r1, w "", w "")'
    SendMessage $1 0x409 0 0x4723ED
    SendMessage $1 0x2001 0 0xEEECEE
  ${EndIf}
  Pop $1
  Pop $0
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro ReDockProgress
!macroend
!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro ReDockProgress
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "ReDock"
  ${EndIf}
!macroend
