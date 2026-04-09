@echo off
setlocal
powershell -ExecutionPolicy Bypass -File "%~dp0manage.ps1" %*
