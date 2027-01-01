!include LogicLib.nsh

; Next.js-inspired clean white & black theme for both Installer and Uninstaller
!define MUI_BGCOLOR 0xFFFFFF
!define MUI_TEXTCOLOR 0x09090B

!macro LightThemeGuiInitBody
  ; Main window background (#FFFFFF)
  SetCtlColors $HWNDPARENT 0x09090B 0xFFFFFF

  ; Header background (1034), title (1037), subtitle (1038)
  GetDlgItem $0 $HWNDPARENT 1034
  ${If} $0 != 0
    SetCtlColors $0 0x09090B 0xFFFFFF
  ${EndIf}
  GetDlgItem $0 $HWNDPARENT 1037
  ${If} $0 != 0
    SetCtlColors $0 0x09090B 0xFFFFFF
  ${EndIf}
  GetDlgItem $0 $HWNDPARENT 1038
  ${If} $0 != 0
    SetCtlColors $0 0x71717A 0xFFFFFF
  ${EndIf}

  ; Subtle zinc dividers (header bottom 1035, footer top 1045)
  GetDlgItem $0 $HWNDPARENT 1035
  ${If} $0 != 0
    SetCtlColors $0 0xE4E4E7 0xE4E4E7
  ${EndIf}
  GetDlgItem $0 $HWNDPARENT 1045
  ${If} $0 != 0
    SetCtlColors $0 0xE4E4E7 0xE4E4E7
  ${EndIf}

  ; Branding text (1028)
  GetDlgItem $0 $HWNDPARENT 1028
  ${If} $0 != 0
    SetCtlColors $0 0xA1A1AA 0xFFFFFF
  ${EndIf}
!macroend

!macro LightThemePageShowBody
  FindWindow $0 "#32770" "" $HWNDPARENT
  ${If} $0 != 0
    SetCtlColors $0 0x09090B 0xFFFFFF
    System::Call 'user32::GetWindow(p $0, i 5) p.R0'
    ${DoWhile} $R0 != 0
      System::Call 'user32::GetClassName(p $R0, t.R1, i 64)'
      ${If} $R1 == "Edit"
        SetCtlColors $R0 0x09090B 0xFAFAFA
      ${ElseIf} $R1 == "Button"
        System::Call 'user32::GetWindowLong(p $R0, i -16) i.R2'
        IntOp $R2 $R2 & 0x0F
        ${If} $R2 == 7
          SetCtlColors $R0 0x71717A 0xFFFFFF
        ${Else}
          SetCtlColors $R0 0x09090B 0xFFFFFF
        ${EndIf}
      ${ElseIf} $R1 == "msctls_progress32"
        ; Disable classic green theme and draw sleek Next.js black bar on zinc-100 track
        System::Call 'uxtheme::SetWindowTheme(p $R0, w "", w "")'
        SendMessage $R0 0x0409 0 0x0B0909
        SendMessage $R0 0x2001 0 0xF5F4F4
      ${Else}
        SetCtlColors $R0 0x18181B 0xFFFFFF
      ${EndIf}
      System::Call 'user32::GetWindow(p $R0, i 2) p.R0'
    ${Loop}
  ${EndIf}
!macroend

!ifndef BUILD_UNINSTALLER
  ; Ensure NSIS appends the application folder name (e.g. \WAVDROP) when the user
  ; picks a drive root or custom directory via the Browse dialog.
  InstallDir "$PROGRAMFILES64\${APP_FILENAME}"

  !define MUI_CUSTOMFUNCTION_GUIINIT LightThemeGuiInit
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW LightThemePageShow

  Function LightThemeGuiInit
    !insertmacro LightThemeGuiInitBody
  FunctionEnd

  Function LightThemePageShow
    !insertmacro LightThemePageShowBody
  FunctionEnd

  ; Runs at the very start of MUI_PAGE_INSTFILES so the Installing window & progress bar
  ; use the clean white & black theme instead of the default gray + green bar.
  Section "-StyleInstFiles"
    !insertmacro LightThemePageShowBody
  SectionEnd
!else
  !define MUI_CUSTOMFUNCTION_UNGUIINIT un.LightThemeGuiInit
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW un.LightThemePageShow

  Function un.LightThemeGuiInit
    !insertmacro LightThemeGuiInitBody
  FunctionEnd

  Function un.LightThemePageShow
    !insertmacro LightThemePageShowBody
  FunctionEnd
!endif
