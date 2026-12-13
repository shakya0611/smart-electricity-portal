@echo off
setlocal

start "Smart Electricity AI Service" /B python ai-service\app.py
node backend\server.js
