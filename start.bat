@echo off
rem Opens the site in Microsoft Edge directly from the file. No server is needed.
start "" msedge "%~dp0index.html"
if errorlevel 1 start "" "%~dp0index.html"
