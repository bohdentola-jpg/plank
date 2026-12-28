@echo off
title Diamond Hands
cd /d "%~dp0"
set PY=
py -V >nul 2>nul && set PY=py
if not defined PY python -V >nul 2>nul && set PY=python
if not defined PY (
  echo.
  echo  Python is needed to run the table and wasn't found.
  echo  Get it from https://python.org/downloads ^(tick "Add python.exe to PATH"^),
  echo  then double-click play.bat again.
  echo.
  pause
  exit /b
)
%PY% serve.py
pause
