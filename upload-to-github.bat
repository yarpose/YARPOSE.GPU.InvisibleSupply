@echo off
setlocal
cd /d "%~dp0"
set "OWNER=yarpose"
set "REPO=YARPOSE.GPU.InvisibleSupply"
set "URL=https://github.com/%OWNER%/%REPO%"
echo Upload this folder to %URL%
echo.
rem No password or token is stored here. GitHub CLI asks for the login itself.

where git >nul 2>nul || goto nogit
where gh >nul 2>nul || goto nogh
if not exist "GPU-traversal.html" goto wrongfolder

gh auth status --hostname github.com >nul 2>nul && goto loggedin
echo Sign in to GitHub. Choose the browser, or paste your token only at GitHub CLI's own prompt.
gh auth login --hostname github.com --git-protocol https
if errorlevel 1 goto fail

:loggedin
set "ME="
for /f "delims=" %%A in ('gh api user --jq .login') do set "ME=%%A"
if not defined ME goto fail
set "KIND="
for /f "delims=" %%A in ('gh api users/%OWNER% --jq .type') do set "KIND=%%A"
if not defined KIND goto fail
echo Signed in as %ME%. Target %OWNER% is a GitHub %KIND%.
if /i "%KIND%"=="Organization" goto ownerok
if /i "%ME%"=="%OWNER%" goto ownerok
echo.
echo %OWNER% is a personal account, so only %OWNER% can create repositories in it.
echo Run:  gh auth logout     then run this file again and sign in as %OWNER%.
goto end

:ownerok
if exist ".gitignore" goto ignored
>".gitignore" echo gpu-photos/
>>".gitignore" echo __pycache__/
>>".gitignore" echo get-gpu-photos.bat
>>".gitignore" echo upload-to-github.bat
:ignored
if not exist ".git" git init
if errorlevel 1 goto fail
git config user.name >nul || git config user.name "%ME%"
git config user.email >nul || git config user.email "%ME%@users.noreply.github.com"
git add -A
if errorlevel 1 goto fail
git diff --cached --quiet
if errorlevel 1 git commit -m "GPU supply chain globe v5.4"
if errorlevel 1 goto fail
git branch -M main

gh repo view %OWNER%/%REPO% >nul 2>nul && goto push
echo.
set "VIS=private"
set "ANS="
set /p "ANS=Make the repository PUBLIC? Type yes for public, or press Enter for private: "
if /i "%ANS%"=="yes" set "VIS=public"
gh repo create %OWNER%/%REPO% --%VIS% --description "Interactive offline globe of the GPU supply chain and its chokepoints"
if errorlevel 1 goto fail

:push
git remote get-url origin >nul 2>nul
if errorlevel 1 (git remote add origin %URL%.git) else (git remote set-url origin %URL%.git)
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -u origin main
if errorlevel 1 goto pushfail
echo.
echo Done: %URL%
goto end

:nogit
echo Git is missing. Install it with:  winget install Git.Git
echo Then open this file again.
goto end
:nogh
echo GitHub CLI is missing. Install it with:  winget install GitHub.cli
echo Then open this file again.
goto end
:wrongfolder
echo Put this file in the GPU-Traversal-Enhanced-v5.4 folder and run it there.
goto end
:pushfail
echo.
echo The push failed. If the repository already has files, nothing was overwritten.
echo Read the message above.
goto end
:fail
echo.
echo Stopped. Read the message above.

:end
echo.
pause
