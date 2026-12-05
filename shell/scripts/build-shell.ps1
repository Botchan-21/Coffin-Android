# Coffin-Android - build shell APK (parameterized; Windows + PowerShell 5.1+).
#
# Runs `npx cap copy` + `gradlew assembleRelease` for the shell project
# prepared by prep-shell.ps1, then copies the signed APK to
# <GameRoot>\<ProjectName>.apk (never overwrites any other APK).
# Run as a direct command in a foreground SSH session, NOT via Start-Process
# (a child of Start-Process dies when the parent PowerShell session ends;
# a foreground process keeps running if SSH drops - monitor via the log).
# Logs: <GameRoot>\tools\build-shell.log, cap-copy-shell.log, gradle-shell.log.
#
# Usage:
#   .\build-shell.ps1 [-GameRoot 'C:\Games\CoffinAndroid'] `
#     [-ProjectName 'coffin-shell-v22'] [-ShellVersion 22] `
#     [-SdkRoot 'C:\Android\Sdk']
#
# Prerequisites (on the builder's PC):
#   - The shell project from prep-shell.ps1 (<GameRoot>\<ProjectName>\capacitor-project).
#   - Node.js 24 + Android SDK (platform android-34, build-tools 34.0.0) + JDK 21.
#   - The release keystore from the FIRST build (same keystore for every
#     release, so a new release installs over the previous one without
#     uninstalling and saves are preserved). The expected certificate
#     fingerprint below is the ORIGINAL builder's release key (build 1);
#     if you sign with your own keystore, pass your own fingerprint
#     via -ExpectedCertSha256.
# All paths below are parameters - no path from the original
# builder's machine is embedded in the logic (only default values).
param(
    [string]$GameRoot = 'C:\Games\CoffinAndroid',
    [string]$ProjectName = 'coffin-shell-v22',
    [int]$ShellVersion = 22,
    [string]$SdkRoot = 'C:\Android\Sdk',
    [string]$ExpectedCertSha256 = '9B:0C:9C:9C:8E:12:5C:EF:40:C9:39:F3:22:94:B1:47:19:2E:55:6B:DF:48:B7:4D:1A:BE:19:00:F9:59:E0:17'
)
$ErrorActionPreference = 'Continue'
$logDir = Join-Path $GameRoot 'tools'
New-Item $logDir -ItemType Directory -Force | Out-Null
$log = Join-Path $logDir 'build-shell.log'
$capLog = Join-Path $logDir 'cap-copy-shell.log'
$gradleLog = Join-Path $logDir 'gradle-shell.log'
Start-Transcript -Path $log -Append
try {
    $env:ANDROID_HOME = $SdkRoot
    $env:ANDROID_SDK_ROOT = $SdkRoot
    Write-Output "ANDROID_HOME=$env:ANDROID_HOME"
    Write-Output "JAVA_HOME=$env:JAVA_HOME"
    $proj = Join-Path $GameRoot "$ProjectName\capacitor-project"
    $out = Join-Path $GameRoot "$ProjectName.apk"
    $gradleApk = "$proj\android\app\build\outputs\apk\release\app-release.apk"
    foreach ($c in @("$SdkRoot\platform-tools\adb.exe","$SdkRoot\platforms\android-34\android.jar","$SdkRoot\build-tools\34.0.0\aapt2.exe")) {
        if (-not (Test-Path $c)) { throw "SDK prerequisite missing: $c" }
    }
    if (-not (Test-Path "$proj\www\index.html")) { throw "www/index.html shell v$ShellVersion missing (did prep run?)" }
    if (-not (Test-Path "$proj\www\virtual-gamepad.js")) { throw 'www/virtual-gamepad.js missing' }
    if (-not (Test-Path "$proj\www\watchdog.js")) { throw 'www/watchdog.js missing' }
    if (-not (Test-Path "$proj\www\loader.js")) { throw "www/loader.js v$ShellVersion missing" }
    if (-not (Test-Path "$proj\android\app\src\main\java\com\lo\coffin\MainActivity.java")) { throw "MainActivity.java v$ShellVersion missing" }
    if (Test-Path "$proj\android\app\src\main\java\com\lo\coffin\GameServer.java") { throw "GameServer.java still in project v$ShellVersion (must be removed)" }
    Write-Output "SDK prerequisites + www shell v$ShellVersion OK."
    # --- cap copy ---
    Write-Output "cap copy started; log=$capLog"
    if (Test-Path $capLog) { Remove-Item $capLog -Force }
    Set-Location $proj
    npx.cmd cap copy android *> $capLog
    Write-Output ("cap copy exit=$LASTEXITCODE")
    if ($LASTEXITCODE -ne 0) {
        Get-Content $capLog -Tail 40 | ForEach-Object { Write-Output $_ }
        throw "npx cap copy failed, exit=$LASTEXITCODE"
    }
    Get-Content $capLog -Tail 15 | ForEach-Object { Write-Output $_ }
    # --- verify assets/public from cap copy: ONLY loader files ---
    $assets = "$proj\android\app\src\main\assets\public"
    $aFiles = Get-ChildItem $assets -Recurse -File
    Write-Output ("assets/public: {0} files" -f $aFiles.Count)
    $aFiles | ForEach-Object { Write-Output ("  " + $_.FullName.Substring($assets.Length + 1)) }
    $bad = @($aFiles | Where-Object { $_.FullName -match '\\data\\|\\img\\|\\audio\\|rpg_' })
    if ($bad.Count -gt 0) { throw ("assets/public contains game assets: {0}" -f ($bad.FullName -join ', ')) }
    $need = @('index.html','loader.js','shell-loader.js','watchdog.js','virtual-gamepad.js','mobile-init.js','cordova.js','cordova_plugins.js')
    foreach ($n in $need) {
        if (-not (Test-Path "$assets\$n")) { throw "assets/public missing $n" }
    }
    Write-Output 'assets/public CLEAN: loader + watchdog + cordova only (0 game assets)'
    # --- gradle ---
    Write-Output "gradlew assembleRelease started; log=$gradleLog"
    if (Test-Path $gradleLog) { Remove-Item $gradleLog -Force }
    Set-Location "$proj\android"
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    .\gradlew.bat assembleRelease *> $gradleLog
    $sw.Stop()
    Write-Output ("gradlew exit=$LASTEXITCODE, took {0:N0} seconds" -f $sw.Elapsed.TotalSeconds)
    if ($LASTEXITCODE -ne 0) {
        Get-Content $gradleLog -Tail 60 | ForEach-Object { Write-Output $_ }
        throw "gradlew assembleRelease failed, exit=$LASTEXITCODE"
    }
    if ((Get-Content $gradleLog -Raw) -match 'BUILD SUCCESSFUL') { Write-Output 'Gradle: BUILD SUCCESSFUL' } else { Write-Output 'WARNING: BUILD SUCCESSFUL not found in gradle log' }
    if (-not (Test-Path $gradleApk)) { throw "Gradle APK missing: $gradleApk" }
    $g = Get-Item $gradleApk
    Write-Output ("GRADLE-APK: {0} bytes, {1}" -f $g.Length, $g.LastWriteTime)
    # --- copy to <ProjectName>.apk (never overwrite any other APK) ---
    if ((Test-Path $out) -and (Get-Item $out).PSIsContainer) { throw "$out is still a directory (impossible); aborting" }
    Copy-Item $gradleApk $out -Force
    $d = Get-Item $out
    Write-Output ("APK SHELL v${ShellVersion}: {0} bytes, mtime={1}" -f $d.Length, $d.LastWriteTime)
    Write-Output ("SIZE-MATCH:{0}" -f ($d.Length -eq $g.Length))
    $h = [System.IO.File]::ReadAllBytes($out)[0..1]
    Write-Output ("ZIP-HEADER-OK:{0}" -f (($h[0] -eq 80) -and ($h[1] -eq 75)))
    $sh = (Get-FileHash $out -Algorithm SHA256).Hash
    Write-Output ("APK-SHA256:{0}" -f $sh)
    $aapt2 = "$SdkRoot\build-tools\34.0.0\aapt2.exe"
    $badging = & $aapt2 dump badging $out 2>&1 | Select-String -Pattern "package: name=" | Select-Object -First 1
    if ($badging) { Write-Output ("BADGING:{0}" -f $badging.Line.Trim()) } else { Write-Output 'BADGING: no package line found' }
    $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
    if (Test-Path $keytool) {
        $cert = & $keytool -printcert -jarfile $out 2>&1 | Select-String -Pattern 'SHA256:' | Select-Object -First 1
        if ($cert) {
            Write-Output ("CERT-SHA256:{0}" -f $cert.Line.Trim())
            Write-Output ("CERT-MATCH-EXPECTED:{0}" -f ($cert.Line -match [regex]::Escape($ExpectedCertSha256)))
        } else { Write-Output 'CERT-SHA256: not found' }
    } else { Write-Output 'CERT: keytool not found' }
    Write-Output 'BUILD-SHELL-DONE'
} catch {
    Write-Output "BUILD-SHELL-FAILED: $_"
    Write-Output $_.ScriptStackTrace
} finally {
    Stop-Transcript
}
