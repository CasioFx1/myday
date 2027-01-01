!macro customCheckAppRunning
  ; bez /t: při aktualizaci je instalátor potomkem aplikace a ukončil by sám sebe
  ${If} ${isUpdated}
    Sleep 1500
  ${EndIf}
  nsExec::Exec 'taskkill /im "MujDen.exe" /f'
  Pop $0
  nsExec::Exec 'taskkill /im "MyDay.exe" /f'
  Pop $0
  Sleep 500
!macroend

; instaluje se jen pro přihlášeného uživatele, na výběr „pro všechny“ se neptá
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

