@echo off
cd /d "%~dp0"
if not exist tools\.tmp mkdir tools\.tmp
set "TEMP=%CD%\tools\.tmp"
set "TMP=%CD%\tools\.tmp"
if not exist node_modules call npm.cmd install --no-audit --no-fund
if not exist dist\studio\browser\index.html call npm.cmd run build
echo Open http://127.0.0.1:3001 in Chrome or Edge.
node server/index.mjs
