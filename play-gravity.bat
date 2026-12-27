@echo off
title Gravity League
cd /d "%~dp0"
set PY=
py -V >nul 2>nul && set PY=py
if not defined PY python -V >nul 2>nul && set PY=python
if not defined PY python3 -V >nul 2>nul && set PY=python3
if not defined PY (
  echo  Python is needed to run the game server. Install it from https://python.org/downloads
  echo  with the "Add python.exe to PATH" box checked, then run this again.
  pause
  exit /b
)
%PY% serve.py --gravity
pause
