!include "${BUILD_RESOURCES_DIR}\fireband-destination.nsh"
!include "${BUILD_RESOURCES_DIR}\no-force-close.nsh"

; Setup runs the engine. The Manager owns interactive setup choices.
!macro customHeader
  !ifndef BUILD_UNINSTALLER
    SilentInstall silent
  !endif
!macroend

!macro customInit
  SetSilent silent
  ; Use UAC without the upstream elevation-error message box.
  !ifdef UAC_IsAdmin
    !ifndef INSTALL_MODE_PER_ALL_USERS
      !ifndef ONE_CLICK
        ; Preserve explicit per-user mode. Otherwise migrate a registered machine installation.
        ${GetParameters} $R4
        ${GetOptions} $R4 "/currentuser" $R5
        ${If} ${Errors}
          ReadRegStr $R4 HKLM "${UNINSTALL_REGISTRY_KEY}" "DisplayName"
          StrCpy $R5 $R4 9
          ${If} $R4 == "Palisade"
          ${OrIf} $R5 == "Palisade "
            StrCpy $hasPerMachineInstallation "1"
            !insertmacro setInstallModePerAllUsers
          ${EndIf}
        ${EndIf}
        ${If} $hasPerMachineInstallation == "1"
        ${AndIfNot} ${UAC_IsAdmin}
          !insertmacro UAC_RunElevated
          ${If} $0 != 0
            SetErrorLevel $0
            Quit
          ${ElseIf} $1 == 1
            SetErrorLevel $2
            Quit
          ${ElseIf} $1 != 2
            SetErrorLevel 740
            Quit
          ${EndIf}
        ${EndIf}
      !endif
    !endif
  !endif
  !ifndef ONE_CLICK
    ; Assisted installers skip CHECK_APP_RUNNING in the elevated UAC child.
    ; The child must acquire its own exclusion before reaching installSection.
    ${If} ${UAC_IsInnerInstance}
      !insertmacro customCheckAppRunning
    ${EndIf}
  !endif
!macroend

!macro firebandRequireSuccessfulUninstall
  ${If} ${Errors}
  ${OrIf} $R0 != 0
    SetErrorLevel 2
    Quit
  ${EndIf}
!macroend

!macro customUnInstallCheck
  !insertmacro firebandRequireSuccessfulUninstall
!macroend

!macro customUnInstallCheckCurrentUser
  !insertmacro firebandRequireSuccessfulUninstall
!macroend
!macro customInstall
  ; Refresh the application entry even on updates that retain existing shortcuts.
  ; Pinning remains a user action; this creates only the normal app shortcut.
  !insertmacro createMenuDirectory
  CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
  WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe" "" "$appExe"
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe" "Path" "$INSTDIR"
  WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "InstallLocation" "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  ; Remove only registrations pointing to this installation, not a successor.
  ReadRegStr $R0 SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe" ""
  ${If} $R0 == "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    DeleteRegKey SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe"
  ${EndIf}
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe" ""
  ${If} $R0 == "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\Palisade.exe"
  ${EndIf}
!macroend
