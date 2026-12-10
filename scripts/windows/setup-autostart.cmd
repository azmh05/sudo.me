@echo off
rem Double-click this ONCE. It asks for administrator permission, then sets up auto-start.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0setup-autostart.ps1\"'"
