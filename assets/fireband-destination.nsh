; Keep the original NSIS identity so setup can invoke its registered uninstaller.
!define FIREBAND_INSTALL_DIR "Fireband"

!macro firebandRedirectLegacyDestination
  !ifndef BUILD_UNINSTALLER
    ; The path can be restored from the old registry by the installation-mode UI.
    ; Compare it to the registered directory rather than replacing text inside paths.
    ReadRegStr $R4 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "InstallLocation"
    ${If} $R4 != ""
    ${AndIf} $INSTDIR == $R4
      ReadRegStr $R5 SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "DisplayName"
      StrCpy $R6 $R5 9
      ${If} $R5 == "Palisade"
      ${OrIf} $R6 == "Palisade "
        ${GetFileName} "$INSTDIR" $R5
        ${If} $R5 != "${FIREBAND_INSTALL_DIR}"
          ${GetParent} "$INSTDIR" $R5
          StrCpy $INSTDIR "$R5\${FIREBAND_INSTALL_DIR}"
          ; Do not redirect into an existing unrelated application folder.
          ${If} ${FileExists} "$INSTDIR\*.*"
            IfSilent +2 0
            MessageBox MB_OK|MB_ICONEXCLAMATION "The Fireband destination already exists. Use Fireband Manager to select or repair the installation."
            SetErrorLevel 183
            Quit
          ${EndIf}
        ${EndIf}
        StrCpy $appExe "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      ${EndIf}
    ${EndIf}
  !endif
!macroend
