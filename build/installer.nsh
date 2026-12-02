; Remember the language chosen in the installer so the app can start in it.
; $LANGUAGE is the Windows LCID (decimal); main.js maps it to a locale on first run.
!macro customInstall
  WriteRegStr HKCU "Software\PXKeys" "InstallerLanguage" "$LANGUAGE"
!macroend
!macro customUnInstall
  DeleteRegValue HKCU "Software\PXKeys" "InstallerLanguage"
!macroend
