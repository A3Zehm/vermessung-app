@echo off
rem ============================================================
rem  app-starten.cmd - startet die App lokal auf diesem PC.
rem  Doppelklick genuegt. Es oeffnet sich ein Server-Fenster und
rem  danach der Browser mit http://localhost:8000
rem  Zum Beenden: das Server-Fenster schliessen.
rem  (Der Server ist nur von diesem PC aus erreichbar: 127.0.0.1)
rem ============================================================

rem In den Ordner wechseln, in dem diese Datei liegt
cd /d "%~dp0"

rem Server in einem eigenen Fenster starten. "cmd /k" laesst das
rem Fenster offen, damit man Fehlermeldungen lesen kann.
start "Digitaler Kollege - Server (zum Beenden schliessen)" cmd /k python -m http.server 8000 --bind 127.0.0.1

rem 2 Sekunden warten, bis der Server bereit ist
timeout /t 2 /nobreak >nul

rem Browser mit der App oeffnen
start "" http://localhost:8000
