# Coffin-Android - prep shell APK (parameterized; Windows + PowerShell 5.1+).
#
# Copies the base Capacitor project (rpg2android output from the builder's own game copy)
# into a shell project, then replaces www/ with the shell loader
# (shell/www/) and MainActivity.java with shell/MainActivity.java.
# Does NOT run rpg2android (no gamepad injection into the loader).
#
# Usage:
#   .\prep-shell.ps1 [-GameRoot 'C:\Games\CoffinAndroid'] `
#     [-BaseProject 'C:\Games\CoffinAndroid\coffin.apk-build16\capacitor-project'] `
#     [-ProjectName 'coffin-shell-v22'] [-ShellVersion 22]
#
# Prerequisites (on the builder's PC):
#   - The base Capacitor project from rpg2android (BaseProject) ALREADY EXISTS,
#     complete with keystore/ (release.keystore + keystore.properties)
#     and the 15 mipmap icon files (from the icon of the builder's own game copy).
#   - Node.js 24 + Android SDK + JDK 21 (for the next build step).
# All paths below are parameters - no path from the original
# builder's machine is embedded in the logic (only default values).
param(
    [string]$GameRoot = 'C:\Games\CoffinAndroid',
    [string]$BaseProject = '',
    [string]$ProjectName = 'coffin-shell-v22',
    [int]$ShellVersion = 22
)
$ErrorActionPreference = 'Continue'
if (-not $BaseProject) { $BaseProject = Join-Path $GameRoot 'coffin.apk-build16\capacitor-project' }
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$logDir = Join-Path $GameRoot 'tools'
New-Item $logDir -ItemType Directory -Force | Out-Null
$log = Join-Path $logDir 'prep-shell.log'
Start-Transcript -Path $log -Append
try {
    $srcProj = $BaseProject
    $dstProj = Join-Path $GameRoot "$ProjectName\capacitor-project"
    $shellSrc = Join-Path $RepoRoot 'shell'
    if (-not (Test-Path $srcProj)) { throw "base project missing: $srcProj (build it first with rpg2android from your own game copy)" }
    if (Test-Path $dstProj) { Remove-Item $dstProj -Recurse -Force; Write-Output 'old shell project removed' }
    New-Item $dstProj -ItemType Directory -Force | Out-Null
    Copy-Item "$srcProj\*" $dstProj -Recurse -Force
    Write-Output 'base project copied to shell project'
    # --- keystore.properties: storeFile must point at this project's keystore ---
    $kp = "$dstProj\keystore\keystore.properties"
    if (-not (Test-Path $kp)) { throw "keystore.properties missing in base project: $kp" }
    $kpText = Get-Content $kp -Raw
    $storeLines = @([regex]::Matches($kpText, '(?m)^storeFile=.*$') | ForEach-Object { $_.Value })
    if ($storeLines.Count -ne 1) { throw "storeFile line in keystore.properties must be exactly 1, got $($storeLines.Count)" }
    $newStore = 'storeFile=' + (Join-Path $dstProj 'keystore\release.keystore').Replace('\', '/')
    # Literal String.Replace (as in B21) - safe for paths; regex is only
    # used to FIND the old line, not to write it.
    $m = [regex]::Match($kpText, '(?m)^storeFile=.*$')
    if (-not $m.Success) { throw 'storeFile line not found in keystore.properties' }
    $oldLine = $m.Value.TrimEnd("`r")
    $kpText = $kpText.Replace($oldLine, $newStore)
    if ($kpText -notmatch [regex]::Escape($newStore)) { throw 'failed to write new storeFile' }
    [System.IO.File]::WriteAllText($kp, $kpText, (New-Object System.Text.UTF8Encoding($false)))
    if (-not (Test-Path "$dstProj\keystore\release.keystore")) { throw 'keystore missing in shell project after storeFile fix' }
    Write-Output 'shell keystore.properties: storeFile pointed at shell project'
    # --- remove base-project artifacts that must not be carried over ---
    Remove-Item "$dstProj\www" -Recurse -Force
    $assets = "$dstProj\android\app\src\main\assets\public"
    if (Test-Path $assets) { Remove-Item $assets -Recurse -Force; Write-Output 'base project assets/public removed (cap copy will refill it)' }
    $appBuild = "$dstProj\android\app\build"
    if (Test-Path $appBuild) { Remove-Item $appBuild -Recurse -Force; Write-Output 'android/app/build removed' }
    $tmp = Get-ChildItem $dstProj -Recurse -Directory -Filter '.rpg2-tmp' -ErrorAction SilentlyContinue
    foreach ($t in $tmp) { Remove-Item $t.FullName -Recurse -Force }
    Write-Output '.rpg2-tmp cleaned'
    # --- new www/: shell loader from the repo (hash pin = repo file) ---
    $www = "$dstProj\www"
    New-Item $www -ItemType Directory -Force | Out-Null
    $expect = @{
        "$shellSrc\www\index.html" = '00C43AF07B71D88363A94B5EDDBB0D3F70465BFCA3E32CCA617CA28841806F83';
        "$shellSrc\www\loader.js" = '467964D113D4A9A4E975E1AD165DBD2BCC6F751FEB80979E94A0BB4CA56DD54D';
        "$shellSrc\www\art\art-tv.jpg" = '104C6BD958C9310AB69F4F04F962D43C175D59742A27750614CFF278956ACE89';
        "$shellSrc\www\art\art-portraits.jpg" = '38A0646001D59A64CC9C6974975036B5F629BDA2DC5D48B03CFE2F86736075E1';
        "$shellSrc\www\watchdog.js" = '07DA896D83925C6171CB23F43494FCA1DC047F40E44ADA4F28F16B041C7A58E2';
        "$shellSrc\www\shell-loader.js" = 'A344FE909C4BA68A93D4E90422A53BF634215389CDAB79BFAF27D4376F988A6C';
        "$shellSrc\www\virtual-gamepad.js" = '52A7CFF2914D1FD6C16F718A0136A218F9B420AA6C5A70F8A278CFA987A05D32';
        "$shellSrc\www\mobile-init.js" = '45A9206B7BF2758BBEE5CDBB93225B6BD18720834FBB596B2BAD67E151BABC8B';
    }
    $map = @{
        "$shellSrc\www\index.html" = "$www\index.html";
        "$shellSrc\www\loader.js" = "$www\loader.js";
        "$shellSrc\www\watchdog.js" = "$www\watchdog.js";
        "$shellSrc\www\shell-loader.js" = "$www\shell-loader.js";
        "$shellSrc\www\virtual-gamepad.js" = "$www\virtual-gamepad.js";
        "$shellSrc\www\mobile-init.js" = "$www\mobile-init.js";
        "$shellSrc\www\art\art-tv.jpg" = "$www\art\art-tv.jpg";
        "$shellSrc\www\art\art-portraits.jpg" = "$www\art\art-portraits.jpg";
    }
    New-Item "$www\art" -ItemType Directory -Force | Out-Null
    foreach ($f in $expect.Keys) {
        if (-not (Test-Path $f)) { throw "shell source missing in repo: $f" }
        $h = (Get-FileHash $f -Algorithm SHA256).Hash
        if ($h -ne $expect[$f]) { throw "source SHA256 mismatch: $f (got $h) - change the pin if the source was changed on purpose" }
        Copy-Item $f $map[$f] -Force
        $h2 = (Get-FileHash $map[$f] -Algorithm SHA256).Hash
        if ($h2 -ne $expect[$f]) { throw "destination SHA256 mismatch: $($map[$f])" }
        Write-Output ("www OK: {0}" -f (Split-Path $map[$f] -Leaf))
    }
    $wFiles = Get-ChildItem $www -Recurse -File
    Write-Output ("www shell: {0} file" -f $wFiles.Count)
    if ($wFiles.Count -ne 8) { throw 'shell www must be exactly 8 files (6 shell + 2 launcher art)' }
    # --- v22 launcher (mockup "Rak cerita" as source of truth): the language
    # switch is the mockup's [data-l] buttons, the main button is #zip, the
    # poster is #poster with the two bundled arts in art/. ---
    $idxTxt = Get-Content "$www\index.html" -Raw
    if ($idxTxt -notmatch 'data-l="id"' -or $idxTxt -notmatch 'data-l="en"') { throw 'index.html has no two-button language switch (mockup [data-l])' }
    if ($idxTxt -notmatch 'id="poster"' -or $idxTxt -notmatch 'id="zip"') { throw 'index.html has no mockup poster (#poster) or main button (#zip)' }
    if ($idxTxt -notmatch 'art/art-tv.jpg' -or $idxTxt -notmatch 'art/art-portraits.jpg') { throw 'index.html does not reference both bundled launcher arts' }
    if ($idxTxt -match 'id="btn-lang"') { throw 'index.html still has the small v18 btn-lang button' }
    $ldTxt = Get-Content "$www\loader.js" -Raw
    if ($ldTxt -notmatch 'setLang' -or $ldTxt -notmatch 'transitionToArt') { throw 'loader.js has no language switch or torn-paper art transition' }
    if ($ldTxt -match "el\('btn-lang'\)" -or $ldTxt -match "el\('btn-pick'\)" -or $ldTxt -match "el\('btn-play'\)") { throw 'loader.js still uses old v18/v21 loader button ids' }
    Write-Output 'LANGUAGE SWITCH: two Indonesia/English buttons + langLabel present, old btn-lang gone'
    # --- Java: MainActivity ONLY (GameServer REMOVED in v18) ---
    $javaDir = "$dstProj\android\app\src\main\java\com\lo\coffin"
    $maSrc = "$shellSrc\MainActivity.java"
    $maHash = (Get-FileHash $maSrc -Algorithm SHA256).Hash
    if ($maHash -ne 'A5A7D3BAAEFB61F6F8E81EFFCE6714F889F4B1F2E71A59CB3E70626B1939FCE0') { throw "MainActivity.java repo SHA256 mismatch (got $maHash) - change the pin if the source was changed on purpose" }
    Copy-Item $maSrc "$javaDir\MainActivity.java" -Force
    $maHash2 = (Get-FileHash "$javaDir\MainActivity.java" -Algorithm SHA256).Hash
    if ($maHash2 -ne 'A5A7D3BAAEFB61F6F8E81EFFCE6714F889F4B1F2E71A59CB3E70626B1939FCE0') { throw 'MainActivity.java destination SHA256 mismatch' }
    Write-Output 'Java OK: MainActivity.java'
    if (Test-Path "$javaDir\GameServer.java") { throw 'GameServer.java still in project (must be removed)' }
    $ma = Get-Content "$javaDir\MainActivity.java" -Raw
    if ($ma -notmatch 'class MainActivity extends BridgeActivity') { throw 'MainActivity is not a BridgeActivity' }
    if ($ma -notmatch 'setServerBasePath') { throw 'MainActivity does not contain setServerBasePath' }
    if ($ma -notmatch 'setServerAssetPath') { throw 'MainActivity does not contain setServerAssetPath' }
    if ($ma -match 'new GameServer' -or $ma -match 'GameServer\.' -or $ma -match 'import .*GameServer') { throw 'MainActivity still uses GameServer in code' }
    # The only allowed mention of "GameServer": the header comment
    # ("replacing the GameServer HTTP server from B18") - not a code reference.
    $gsMentions = ([regex]::Matches($ma, 'GameServer')).Count
    if ($gsMentions -ne 1) { throw "GameServer mentions in MainActivity must be exactly 1 (header comment), got $gsMentions" }
    Write-Output 'MainActivity: GameServer only mentioned in the header comment (code is clean)'
    if ($ma -match '8931') { throw 'MainActivity still contains port 8931' }
    if ($ma -notmatch "SHELL_VERSION = $ShellVersion") { throw "MainActivity SHELL_VERSION is not $ShellVersion" }
    if ($ma -notmatch 'DEBUG_DEFAULT = false') { throw 'MainActivity DEBUG_DEFAULT is not false (public release)' }
    if ($ma -notmatch 'isDebug\(\)') { throw 'MainActivity has no isDebug' }
    if ($ma -notmatch 'logDiag') { throw 'MainActivity has no logDiag' }
    if ($ma -notmatch 'exportSaves') { throw 'MainActivity has no exportSaves' }
    # --- orientation split (v22 launcher): portrait launcher, landscape game ---
    if ($ma -notmatch 'SCREEN_ORIENTATION_PORTRAIT') { throw 'MainActivity does not lock the launcher to portrait' }
    if ($ma -notmatch 'SCREEN_ORIENTATION_SENSOR_LANDSCAPE') { throw 'MainActivity does not switch to landscape for the game' }
    # --- Manifest: does NOT need usesCleartextTraffic (everything is https://localhost) ---
    $manPath = "$dstProj\android\app\src\main\AndroidManifest.xml"
    $man = Get-Content $manPath -Raw
    if ($man -match 'usesCleartextTraffic') { throw 'manifest must not have usesCleartextTraffic' }
    Write-Output 'manifest: no usesCleartextTraffic (everything is https://localhost)'
    # --- Final prep verification ---
    $gradle = Get-Content "$dstProj\android\app\build.gradle" -Raw
    if ($gradle -notmatch 'applicationId "com.lo.coffin"') { throw 'applicationId is not com.lo.coffin' }
    if ($gradle -notmatch 'namespace "com.lo.coffin"') { throw 'namespace is not com.lo.coffin' }
    if ($gradle -notmatch 'keystore.properties') { throw 'build.gradle has no signing keystore' }
    if (-not (Test-Path "$dstProj\keystore\release.keystore")) { throw 'keystore missing in shell project' }
    if (-not (Test-Path "$dstProj\keystore\keystore.properties")) { throw 'keystore.properties missing in shell project' }
    $icons = Get-ChildItem "$dstProj\android\app\src\main\res" -Recurse -File -Include 'ic_launcher*.png' | Where-Object { $_.Directory.Name -like 'mipmap-*' }
    Write-Output ("mipmap icons: {0} files" -f $icons.Count)
    if ($icons.Count -ne 15) { throw 'icons must be 15 mipmap files' }
    $vg = Get-Content "$www\virtual-gamepad.js" -Raw
    if ($vg -notmatch 'GP8_VERSION=22') { throw 'virtual-gamepad.js in www is not v22' }
    if ($vg -match 'fetch\s*\(' -or $vg -match 'window\.open') { throw 'virtual-gamepad.js makes network requests or opens external links (not allowed)' }
    if ($vg -match 'installTitleLangPatch') { throw 'virtual-gamepad.js still has the title patch' }
    $wd = Get-Content "$www\watchdog.js" -Raw
    if ($wd -notmatch 'shell-watchdog') { throw 'watchdog.js does not contain the shell-watchdog overlay' }
    if ($wd -notmatch 'SceneManager._scene') { throw 'watchdog.js does not watch SceneManager._scene' }
    $cfg = Get-Content "$dstProj\capacitor.config.json" -Raw
    if ($cfg -notmatch '"appId": "com.lo.coffin"') { throw 'capacitor.config appId is not com.lo.coffin' }
    if ($cfg -notmatch '"webDir": "www"') { throw 'capacitor.config webDir is not www' }
    Write-Output 'PREP-SHELL-DONE'
} catch {
    Write-Output ("PREP-SHELL-FAILED: {0}" -f $_)
} finally {
    Stop-Transcript
}
