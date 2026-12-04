# Coffin-Android - verify shell APK (parameterized; Windows + PowerShell 5.1+).
#
# Verifies the shell APK built by build-shell.ps1: asset-free, language
# switch, mobile-init v22, watchdog, gamepad v22 + gates, native dex,
# manifest, icons, certificate, and (when present) that the known-good
# backup APKs and the game ZIP were not touched.
#
# Usage:
#   .\verify-shell.ps1 [-GameRoot 'C:\Games\CoffinAndroid'] `
#     [-ProjectName 'coffin-shell-v22'] [-ShellVersion 22] `
#     [-SdkRoot 'C:\Android\Sdk']
#
# Prerequisites (on the builder's PC):
#   - Node.js 24 + Android SDK build-tools 34.0.0 (aapt2) + JDK 21 (keytool).
#   - The gates' dependencies installed once: `cd <repo>\tools\gates; npm install`
#     (installs jsdom, see tools/gates/package.json).
#   - The release keystore fingerprint: -ExpectedCertSha256 defaults to the
#     ORIGINAL builder's release key (build 1); pass your own fingerprint
#     if you sign with your own keystore.
#   - The known-good backup hashes below are the ORIGINAL builder's
#     artifacts; files that do not exist in your GameRoot are skipped
#     (not a failure). The game ZIP check is skipped the same way.
# All paths below are parameters - no path from the original
# builder's machine is embedded in the logic (only default values).
param(
    [string]$GameRoot = 'C:\Games\CoffinAndroid',
    [string]$ProjectName = 'coffin-shell-v22',
    [int]$ShellVersion = 22,
    [string]$SdkRoot = 'C:\Android\Sdk',
    [string]$RepoRoot = '',
    [string]$ExpectedCertSha256 = '9B:0C:9C:9C:8E:12:5C:EF:40:C9:39:F3:22:94:B1:47:19:2E:55:6B:DF:48:B7:4D:1A:BE:19:00:F9:59:E0:17',
    [string]$GameZip = 'coffin-game.zip',
    [int]$ExpectedZipEntries = 2613,
    [string]$IconSrc = ''
)
$ErrorActionPreference = 'Continue'
if (-not $RepoRoot) { $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
if (-not $IconSrc) { $IconSrc = Join-Path $GameRoot 'tools\icons9\icons9' }
$log = Join-Path $GameRoot 'tools\verify-shell.log'
Start-Transcript -Path $log -Append
try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $apk = Join-Path $GameRoot "$ProjectName.apk"
    $tmp = Join-Path $GameRoot 'tools\shell-verify'
    if (-not (Test-Path $apk)) { throw "shell APK v$ShellVersion missing: $apk" }
    $a = Get-Item $apk
    $ah = (Get-FileHash $apk -Algorithm SHA256).Hash
    Write-Output ("shell APK v${ShellVersion}: {0} bytes, SHA256={1}" -f $a.Length, $ah)
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item $tmp -ItemType Directory -Force | Out-Null
    # Do NOT use ExtractToDirectory: the APK contains entries that clash on
    # NTFS (case variants) - extract selectively only.
    $za = [System.IO.Compression.ZipFile]::OpenRead($apk)
    $all = @($za.Entries | Where-Object { $_.Name -ne '' } | ForEach-Object { $_.FullName })
    $wantExtract = @($za.Entries | Where-Object { $_.FullName -like 'assets/public/*' -or $_.FullName -like 'classes*.dex' })
    foreach ($e in $wantExtract) {
        $dest = Join-Path $tmp ($e.FullName.Replace('/', '\'))
        New-Item (Split-Path $dest -Parent) -ItemType Directory -Force | Out-Null
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($e, $dest, $true)
    }
    $za.Dispose()
    Write-Output ("APK: {0} entries; selectively extracted {1} files" -f $all.Count, $wantExtract.Count)
    # --- 1. asset-free: assets/public listing + game-asset ban ---
    $pub = "$tmp\assets\public"
    $pFiles = Get-ChildItem $pub -Recurse -File | ForEach-Object { $_.FullName.Substring($pub.Length + 1) }
    Write-Output ("assets/public: {0} files: {1}" -f $pFiles.Count, ($pFiles -join ', '))
    $want = @('cordova.js','cordova_plugins.js','index.html','loader.js','mobile-init.js','shell-loader.js','virtual-gamepad.js','watchdog.js','art\art-tv.jpg','art\art-portraits.jpg')
    foreach ($w in $want) { if ($pFiles -notcontains $w) { throw "assets/public missing $w" } }
    if ($pFiles.Count -ne 10) { throw 'assets/public must be exactly 10 files (8 shell + 2 launcher art)' }
    $allF = Get-ChildItem $tmp -Recurse -File | ForEach-Object { $_.FullName.Substring($tmp.Length + 1) }
    $bad = @($allF | Where-Object { $_ -match '^assets/public/(data|img|audio|js)/' -or $_ -match 'rpg_' -or $_ -match '\.(rpgmvp|rpgmvo)$' })
    if ($bad.Count -gt 0) { throw ("APK contains game assets: {0}" -f ($bad -join ', ')) }
    Write-Output 'ASSET-FREE: 0 data/img/audio/rpg_/.rpgmvp/.rpgmvo in APK'
    # --- 1b. loader in APK = two-button language switch (hash pin) ---
    $ldHash = (Get-FileHash "$pub\loader.js" -Algorithm SHA256).Hash
    Write-Output ("loader.js APK SHA256={0}" -f $ldHash)
    if ($ldHash -ne '467964D113D4A9A4E975E1AD165DBD2BCC6F751FEB80979E94A0BB4CA56DD54D') { throw 'loader.js in APK is not the repo version' }
    $ldTxt = Get-Content "$pub\loader.js" -Raw
    if ($ldTxt -notmatch 'setLang' -or $ldTxt -notmatch 'transitionToArt') { throw 'loader.js in APK has no language switch or torn-paper art transition' }
    if ($ldTxt -match "el\('btn-lang'\)" -or $ldTxt -match "el\('btn-pick'\)") { throw 'loader.js in APK still uses old button ids' }
    $idxHash = (Get-FileHash "$pub\index.html" -Algorithm SHA256).Hash
    Write-Output ("index.html APK SHA256={0}" -f $idxHash)
    if ($idxHash -ne '00C43AF07B71D88363A94B5EDDBB0D3F70465BFCA3E32CCA617CA28841806F83') { throw 'index.html in APK is not the repo version' }
    $idxTxt = Get-Content "$pub\index.html" -Raw
    if ($idxTxt -notmatch 'data-l="id"' -or $idxTxt -notmatch 'data-l="en"') { throw 'index.html in APK has no language switch (mockup [data-l])' }
    if ($idxTxt -notmatch 'id="poster"' -or $idxTxt -notmatch 'art/art-tv.jpg' -or $idxTxt -notmatch 'art/art-portraits.jpg') { throw 'index.html in APK has no mockup poster or bundled arts' }
    if ($idxTxt -match 'id="btn-lang"') { throw 'index.html in APK still has the small old btn-lang button' }
    $artTvHash = (Get-FileHash "$pub\art\art-tv.jpg" -Algorithm SHA256).Hash
    if ($artTvHash -ne '104C6BD958C9310AB69F4F04F962D43C175D59742A27750614CFF278956ACE89') { throw 'art-tv.jpg in APK is not the repo version' }
    $artPoHash = (Get-FileHash "$pub\art\art-portraits.jpg" -Algorithm SHA256).Hash
    if ($artPoHash -ne '38A0646001D59A64CC9C6974975036B5F629BDA2DC5D48B03CFE2F86736075E1') { throw 'art-portraits.jpg in APK is not the repo version' }
    Write-Output 'LAUNCHER in APK: mockup portrait poster + 2 bundled arts, [data-l] language switch, old btn-lang gone'
    # --- 2. mobile-init.js in APK = v22 (display modes + quality) ---
    $mi = Get-FileHash "$pub\mobile-init.js" -Algorithm SHA256
    Write-Output ("mobile-init.js APK SHA256={0}" -f $mi.Hash)
    if ($mi.Hash -ne '45A9206B7BF2758BBEE5CDBB93225B6BD18720834FBB596B2BAD67E151BABC8B') { throw 'mobile-init.js in APK is not the repo version' }
    $miTxt = Get-Content "$pub\mobile-init.js" -Raw
    if ($miTxt -notmatch 'visualViewport') { throw 'mobile-init.js in APK does not contain visualViewport' }
    Write-Output 'MOBILE-INIT: v22 (visualViewport + 500 ms reassert + display/quality)'
    # --- 2b. watchdog.js in APK ---
    $wdTxt = Get-Content "$pub\watchdog.js" -Raw
    if ($wdTxt -notmatch 'shell-watchdog') { throw 'watchdog.js in APK does not contain the shell-watchdog overlay' }
    if ($wdTxt -notmatch 'SceneManager._scene') { throw 'watchdog.js in APK does not watch SceneManager._scene' }
    if ($wdTxt -notmatch 'logDiag') { throw 'watchdog.js in APK does not call CoffinShell.logDiag' }
    Write-Output 'WATCHDOG: overlay + scene + XHR + logDiag present'
    # --- 3. virtual-gamepad.js in APK = v22 + gates ---
    $vgHash = (Get-FileHash "$pub\virtual-gamepad.js" -Algorithm SHA256).Hash
    Write-Output ("virtual-gamepad.js APK SHA256={0}" -f $vgHash)
    if ($vgHash -ne '52A7CFF2914D1FD6C16F718A0136A218F9B420AA6C5A70F8A278CFA987A05D32') { throw 'virtual-gamepad.js in APK is not the repo v22 file' }
    $vgTxt = Get-Content "$pub\virtual-gamepad.js" -Raw
    if ($vgTxt -notmatch 'GP8_VERSION=22') { throw 'virtual-gamepad.js in APK is not v22' }
    if ($vgTxt -match 'installTitleLangPatch') { throw 'virtual-gamepad.js in APK still has the title patch' }
    if ($vgTxt -match 'gp-dc') { throw 'virtual-gamepad.js in APK still has gp-dc' }
    if ($vgTxt -match 'fetch\s*\(' -or $vgTxt -match 'window\.open') { throw 'virtual-gamepad.js in APK makes network requests or opens external links (not allowed)' }
    Write-Output 'GAMEPAD: v22, title patch removed, gp-dc removed, no network requests'
    $vgApk = "$tmp\vg-apk.js"
    Copy-Item "$pub\virtual-gamepad.js" $vgApk -Force
    $miApk = "$tmp\mi-apk.js"
    Copy-Item "$pub\mobile-init.js" $miApk -Force
    $gateDir = Join-Path $RepoRoot 'tools\gates'
    if (-not (Test-Path "$gateDir\node_modules\jsdom")) { throw "jsdom not installed in tools/gates (run 'npm install' in $gateDir first)" }
    $pass = 0; $fail = 0
    foreach ($fm in @('reject','v17','v18')) {
        node "$gateDir\jsdom-gate.mjs" $vgApk --mobile-init $miApk --fetch $fm *> "$tmp\gate-jsdom-$fm.log"
        if ($LASTEXITCODE -eq 0) { Write-Output ("jsdom APK --fetch {0}: PASS" -f $fm); $pass++ } else { Write-Output ("jsdom APK --fetch {0}: FAIL (see gate-jsdom-{0}.log)" -f $fm); $fail++ }
        node "$gateDir\smoke-dom.mjs" $vgApk --ready loading --fetch $fm *> "$tmp\gate-smoke-$fm.log"
        if ($LASTEXITCODE -eq 0) { Write-Output ("smoke APK --fetch {0}: PASS" -f $fm); $pass++ } else { Write-Output ("smoke APK --fetch {0}: FAIL (see gate-smoke-{0}.log)" -f $fm); $fail++ }
    }
    Write-Output ("GATES APK: {0} PASS / {1} FAIL" -f $pass, $fail)
    if ($fail -gt 0) { throw 'a gate on the APK FAILED' }
    # --- 4. native code in classes.dex: shell (setServerBasePath) + NOT GameServer ---
    $dex = Get-ChildItem $tmp -Recurse -Filter 'classes*.dex'
    Write-Output ("dex: {0} files" -f $dex.Count)
    $allDex = ''
    foreach ($d in $dex) { $allDex += [System.Text.Encoding]::ASCII.GetString([System.IO.File]::ReadAllBytes($d.FullName)) }
    foreach ($mk in @('CoffinShell','pickZip','game.zip','showLoader','shell-loader','setServerBasePath','setServerAssetPath','watchdog','logDiag','exportSaves')) {
        if ($allDex -match [regex]::Escape($mk)) { Write-Output ("dex contains: {0}" -f $mk) } else { throw "dex does NOT contain: $mk" }
    }
    foreach ($no in @('GameServer','8931')) {
        if ($allDex -match [regex]::Escape($no)) { throw "dex STILL contains (must be gone): $no" }
        Write-Output ("dex clean of: {0}" -f $no)
    }
    # --- 5. manifest: WITHOUT usesCleartextTraffic + icons ---
    $aapt2 = "$SdkRoot\build-tools\34.0.0\aapt2.exe"
    $xml = & $aapt2 dump xmltree --file AndroidManifest.xml $apk 2>&1 | Out-String
    if ($xml -match 'usesCleartextTraffic') { throw 'manifest still has usesCleartextTraffic (not allowed)' }
    Write-Output 'MANIFEST: no usesCleartextTraffic (everything is https://localhost)'
    $resDump = & $aapt2 dump resources $apk 2>&1 | Out-String
    foreach ($rn in @('mipmap/ic_launcher', 'mipmap/ic_launcher_foreground', 'mipmap/ic_launcher_round')) {
        if ($resDump -match [regex]::Escape($rn)) { Write-Output ("icon resource present: {0}" -f $rn) } else { throw "icon resource missing: $rn" }
    }
    function Get-PngDim($stream) {
        $buf = New-Object byte[] 33
        $n = $stream.Read($buf, 0, 33)
        if ($n -lt 24 -or $buf[12] -ne 73 -or $buf[13] -ne 72 -or $buf[14] -ne 68 -or $buf[15] -ne 82) { return $null }
        $w = [System.BitConverter]::ToInt32(@($buf[19],$buf[18],$buf[17],$buf[16]), 0)
        $h = [System.BitConverter]::ToInt32(@($buf[23],$buf[22],$buf[21],$buf[20]), 0)
        return "$w x $h"
    }
    $za2 = [System.IO.Compression.ZipFile]::OpenRead($apk)
    $resPngEntries = @($za2.Entries | Where-Object { $_.FullName.StartsWith('res/') -and $_.FullName.ToLower().EndsWith('.png') })
    $iconFound = 0
    $iconSrcAvailable = Test-Path $IconSrc
    foreach ($d in @('mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi')) {
        foreach ($f in @('ic_launcher.png','ic_launcher_round.png','ic_launcher_foreground.png')) {
            $wantName = "res/mipmap-$d/$f"
            if ($iconSrcAvailable) {
                $srcIcon = Join-Path $IconSrc "mipmap-$d\$f"
                $found = $false; $foundName = ''
                if (Test-Path $srcIcon) {
                    $fs = [System.IO.File]::OpenRead($srcIcon)
                    $dim = Get-PngDim $fs; $fs.Close()
                    $srcLen = (Get-Item $srcIcon).Length
                    foreach ($e in $resPngEntries) {
                        $s = $e.Open(); $edim = Get-PngDim $s; $s.Close()
                        if ($edim -eq $dim -and [Math]::Abs($e.Length - $srcLen) -le ($srcLen * 0.10)) { $found = $true; $foundName = $e.FullName; break }
                    }
                }
                if ($found) { $iconFound++; Write-Output ("  icon mipmap-$d/$f -> $foundName") } else { throw "icon not found in APK: mipmap-$d/$f" }
            } else {
                if ($resPngEntries.FullName -contains $wantName) { $iconFound++ } else { throw "icon not found in APK: $wantName" }
            }
        }
    }
    $za2.Dispose()
    if ($iconSrcAvailable) { Write-Output ("mipmap icons in APK: {0}/15 (dimensions+size)" -f $iconFound) }
    else { Write-Output ("mipmap icons in APK: {0}/15 (names only; source icons not available at $IconSrc)" -f $iconFound) }
    # --- 6. certificate: same key as the first build ---
    $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
    if (Test-Path $keytool) {
        $cert = & $keytool -printcert -jarfile $apk 2>&1 | Select-String -Pattern 'SHA256:' | Select-Object -First 1
        if ($cert) {
            Write-Output ("CERT-SHA256:{0}" -f $cert.Line.Trim())
            $cm = ($cert.Line -match [regex]::Escape($ExpectedCertSha256))
            Write-Output ("CERT-MATCH-EXPECTED:{0}" -f $cm)
            if (-not $cm) { throw 'APK certificate does not match the expected release key' }
        } else { throw 'CERT-SHA256: not found' }
    } else { Write-Output 'CERT: keytool not found (certificate not checked)' }
    # --- 7. known-good backups untouched (skipped when absent) ---
    $knownBackups = @{
        'coffin-shell.apk'     = @{ Size = 3033836;   Sha256 = '3A3F4AD042343A1C48EDF51152943CDCBDF825AFB8D9DBAFFE9AE4C1BDF01ADF' };
        'coffin-shell-v18.apk' = @{ Size = 3037141;   Sha256 = '8B8CA4E2B92EB806BDF65DE8CEB5D785B4C31DA29B911BF6838A03E5B3B31821' };
        'coffin-shell-v19.apk' = @{ Size = 3037894;   Sha256 = '02B2F3ABFCA9514C4496CEFFB3D56F5344A92FA5103F7E098A3DD8F4C9F92F9B' };
        'coffin-build16.apk'   = @{ Size = 550481745; Sha256 = '01D5A4B613151BF40D41171A6C91BB1D821EEC85FF2B7666633B22B081887916' };
    }
    foreach ($bn in $knownBackups.Keys) {
        $bp = Join-Path $GameRoot $bn
        if (-not (Test-Path $bp)) { Write-Output ("backup $bn absent, skipped"); continue }
        $bi = Get-Item $bp
        $bh = (Get-FileHash $bp -Algorithm SHA256).Hash
        $okB = ($bi.Length -eq $knownBackups[$bn].Size) -and ($bh -eq $knownBackups[$bn].Sha256)
        Write-Output ("backup $bn intact: {0} bytes, SHA256-match={1}" -f $bi.Length, $okB)
        if (-not $okB) { throw "backup $bn changed!" }
    }
    # --- 8. game ZIP (when present): forward slashes only, expected entry count ---
    $zipPath = Join-Path $GameRoot $GameZip
    if (Test-Path $zipPath) {
        $zr3 = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
        $zEntries = @($zr3.Entries | Where-Object { $_.Name -ne '' } | ForEach-Object { $_.FullName })
        $zBs = @($zEntries | Where-Object { $_ -match '\\' })
        $zr3.Dispose()
        Write-Output ("game ZIP: {0} file entries, BACKSLASH={1}" -f $zEntries.Count, $zBs.Count)
        if ($zBs.Count -gt 0) { throw 'game ZIP still contains backslash entries' }
        if ($zEntries.Count -ne $ExpectedZipEntries) { throw "game ZIP must have $ExpectedZipEntries file entries" }
    } else {
        Write-Output ("game ZIP $GameZip absent, skipped")
    }
    Write-Output 'VERIFY-SHELL-DONE'
} catch {
    Write-Output ("VERIFY-SHELL-FAILED: {0}" -f $_)
} finally {
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue; Write-Output 'verify temp cleaned' }
    Stop-Transcript
}
