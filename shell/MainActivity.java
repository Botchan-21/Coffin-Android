package com.lo.coffin;

import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileWriter;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * Coffin Shell v20 - MainActivity (asset-free shell APK).
 *
 * v19: loader language switch made clearly visible (two large
 * Indonesia/English buttons, the same 'tcoaal-lang' key as the gamepad);
 * SHELL_VERSION 20; DEBUG_DEFAULT=false (public release — debug toggle in
 * the loader still available, takes effect after restarting the app).
 *
 * v18 architecture (replacing the GameServer HTTP server from B18):
 * The game is served by Capacitor's own local server (WebViewLocalServer)
 * via Bridge.setServerBasePath(gameDir): game files in files/game/
 * are served at origin https://localhost/ — the SAME as the loader and as
 * bundled build 16. Benefits: no hand-made socket/port/thread/server;
 * stable https origin; localStorage is shared loader<->game and
 * build 16 saves (https://localhost) are READABLE without migration.
 * Back to the loader: Bridge.setServerAssetPath("public").
 *
 * Cause of the black screen in shell build B18 (proven): the B18 ZIP contained
 * BACKSLASH entry names (2.607/2.613, from .NET Framework CreateFromDirectory)
 * so extraction on Android created a file literally named
 * 'data\System.json' with no subdirectories -> all data requests 404 ->
 * the MV DataManager never finished -> stuck silently at Scene_Boot.
 * v18: unzip normalizes '\' -> '/' + verifies the boot files (exact case)
 * before commit; the ZIP is deleted after a successful install.
 *
 * Debug: WebView.setWebContentsDebuggingEnabled(true) when the pref
 * shell_debug is ON (default OFF in public release build v19; turn it on via
 * the Debug toggle in the loader, then restart the app). The WebView console
 * is forwarded to Logcat + files/console.log
 * (BridgeWebChromeClient subclass). The game-page watchdog logs
 * errors/failed requests to files/diag.log via CoffinShell.logDiag.
 *
 * Gamepad GP8_VERSION stays 20 (unchanged); SHELL_VERSION below
 * must match (20 for shell v20).
 */
public class MainActivity extends BridgeActivity {

    private static final String TAG = "CoffinShell";
    private static final String LOADER_URL = "https://localhost/";
    private static final String GAME_URL = "https://localhost/index.html";
    private static final String GAME_DIR_NAME = "game";
    private static final String GAME_TMP_NAME = "game-tmp";
    private static final String GAME_BAK_NAME = "game-bak";
    private static final String GAME_ZIP_NAME = "game.zip";
    /** Language pack (drop-in): a ZIP containing exactly one data-<code>/ folder. */
    private static final String LANG_ZIP_NAME = "lang-pack.zip";
    /** Record of installed language packs (files/lang-packs.json). */
    private static final String LANG_PACKS_NAME = "lang-packs.json";
    /** Language codes that may be installed as a pack (same as the gamepad). */
    private static final String[] LANG_PACK_CODES = {"id", "en", "es", "pt-br", "vi"};
    private static final String SHELL_INFO_NAME = ".shell-info.json";
    private static final int SHELL_VERSION = 20;
    private static final String PREFS_NAME = "coffin-shell";
    private static final String PREF_DEBUG = "shell_debug";
    /** Default debug OFF for public release build v20. The debug toggle in
     * the loader is still available (takes effect after restarting the app). */
    private static final boolean DEBUG_DEFAULT = false;

    private static final String INJECT =
            "\n<style>\n" +
            "  /* Touch-friendly adjustments */\n" +
            "  body { touch-action: manipulation; -webkit-user-select: none; user-select: none; }\n" +
            "  canvas { touch-action: none; }\n" +
            "</style>\n" +
            "  <script src=\"watchdog.js\"></script>\n" +
            "  <script src=\"mobile-init.js\"></script>\n" +
            "  <script src=\"virtual-gamepad.js\"></script>\n" +
            "  <script src=\"shell-loader.js\"></script>\n";

    /** Boot files that MUST exist (exact case) after extraction, or the install fails. */
    private static final String[] DB_NAMES = {
            "Actors", "Classes", "Skills", "Items", "Weapons", "Armors",
            "Enemies", "Troops", "States", "Animations", "Tilesets",
            "CommonEvents", "System", "MapInfos"
    };
    private static final String[] BOOT_JS = {
            "js/libs/pixi.js", "js/libs/pixi-tilemap.js", "js/libs/pixi-picture.js",
            "js/libs/fpsmeter.js", "js/libs/lz-string.js", "js/libs/iphone-inline-video.browser.js",
            "js/rpg_core.js", "js/rpg_managers.js", "js/rpg_objects.js", "js/rpg_scenes.js",
            "js/rpg_sprites.js", "js/rpg_windows.js", "js/plugins.js", "js/main.js"
    };

    private WebView webView;
    private volatile boolean installing = false;
    private final Object logLock = new Object();

    private final ActivityResultLauncher<String[]> zipPicker =
            registerForActivityResult(new ActivityResultContracts.OpenDocument(), this::onZipPicked);

    private final ActivityResultLauncher<String[]> langPicker =
            registerForActivityResult(new ActivityResultContracts.OpenDocument(), this::onLangPackPicked);

    // Save extract (build #6): SAF CreateDocument writes the save JSON to a
    // location the user picks (e.g. Downloads) — outside the app's data, so
    // it survives an uninstall. The JSON is held in a field until the user
    // picks a location. Save import uses a plain OpenDocument picker.
    private volatile String pendingSaveExportJson;

    private final ActivityResultLauncher<String> saveExportPicker =
            registerForActivityResult(new ActivityResultContracts.CreateDocument("application/json"),
                    this::onSaveExportPicked);

    private final ActivityResultLauncher<String[]> saveImportPicker =
            registerForActivityResult(new ActivityResultContracts.OpenDocument(), this::onSaveImportPicked);

    private boolean isDebugOn() {
        try {
            SharedPreferences p = getApplicationContext()
                    .getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            return p.getBoolean(PREF_DEBUG, DEBUG_DEFAULT);
        } catch (Exception e) {
            return DEBUG_DEFAULT;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // WebView debugging MUST be enabled before the first WebView is created
        // (the Bridge is created in super.onCreate). The pref is read via the application ctx.
        boolean dbg = false;
        try {
            SharedPreferences p = getApplicationContext()
                    .getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            dbg = p.getBoolean(PREF_DEBUG, DEBUG_DEFAULT);
        } catch (Exception e) {
            dbg = DEBUG_DEFAULT;
        }
        if (dbg) {
            try {
                WebView.setWebContentsDebuggingEnabled(true);
                Log.i(TAG, "WebView debugging ENABLED (chrome://inspect)");
            } catch (Exception e) {
                Log.e(TAG, "setWebContentsDebuggingEnabled failed", e);
            }
        }
        super.onCreate(savedInstanceState);

        // v21: lock to landscape (game is 1920x1080; panel & gamepad are
        // designed landscape). sensorLandscape = rotating 180 degrees stays
        // landscape. The manifest also gets
        // android:screenOrientation="sensorLandscape" from prep-shell21
        // (belt and braces).
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);

        // RPG2Android: Immersive fullscreen mode
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            final WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            );
        }

        try {
            webView = getBridge().getWebView();
        } catch (Exception e) {
            Log.e(TAG, "getBridge().getWebView() failed", e);
            webView = null;
        }
        if (webView != null) {
            webView.addJavascriptInterface(new ShellBridge(), "CoffinShell");
            // Forward the WebView console to Logcat + files/console.log.
            // The Bridge does not keep a reference to its own WebChromeClient
            // (it is set inline in init), so replacing it with a subclass is safe.
            try {
                webView.setWebChromeClient(new ConsoleWebChromeClient(getBridge()));
            } catch (Exception e) {
                Log.e(TAG, "setWebChromeClient failed", e);
            }
            WebSettings s = webView.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowFileAccess(true);
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        // If a game is already installed, go straight to it (loader flashes
        // briefly, then the game page replaces it).
        if (isGameInstalled() && webView != null) {
            webView.post(this::loadGame);
        }
    }

    @Override
    public void onDestroy() {
        // MUST be public: BridgeActivity (Capacitor 6) declares it
        // public; protected = "weaker access" -> compile error.
        super.onDestroy();
    }

    // ------------------------------------------------------------------
    // WebChromeClient: forward the console to Logcat + file
    // ------------------------------------------------------------------

    private class ConsoleWebChromeClient extends BridgeWebChromeClient {
        ConsoleWebChromeClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            try {
                String line = "CONSOLE " + m.messageLevel() + " "
                        + m.sourceId() + ":" + m.lineNumber() + " "
                        + m.message();
                Log.i(TAG, line);
                appendLog(new File(getFilesDir(), "console.log"), line);
            } catch (Exception e) {
                // never disturb the game page
            }
            return super.onConsoleMessage(m);
        }
    }

    private void appendLog(File f, String line) {
        synchronized (logLock) {
            try (FileWriter w = new FileWriter(f, true)) {
                String ts = new SimpleDateFormat("HH:mm:ss.SSS", Locale.US)
                        .format(new Date());
                w.write(ts + " " + line + "\n");
            } catch (IOException ignored) {
            }
        }
    }

    // ------------------------------------------------------------------
    // Paths and install state
    // ------------------------------------------------------------------

    private File gameDir() {
        return new File(getFilesDir(), GAME_DIR_NAME);
    }

    private File gameTmpDir() {
        return new File(getFilesDir(), GAME_TMP_NAME);
    }

    private File gameBakDir() {
        return new File(getFilesDir(), GAME_BAK_NAME);
    }

    private File gameZipFile() {
        return new File(getFilesDir(), GAME_ZIP_NAME);
    }

    private File shellInfoFile() {
        return new File(gameDir(), SHELL_INFO_NAME);
    }

    private boolean isGameInstalled() {
        File info = shellInfoFile();
        File index = new File(gameDir(), "index.html");
        return info.exists() && index.exists();
    }

    private JSONObject readShellInfo() {
        JSONObject o = new JSONObject();
        try {
            File f = shellInfoFile();
            if (!f.exists()) return o;
            byte[] b = new byte[(int) f.length()];
            try (InputStream in = new FileInputStream(f)) {
                int off = 0;
                while (off < b.length) {
                    int r = in.read(b, off, b.length - off);
                    if (r < 0) break;
                    off += r;
                }
            }
            return new JSONObject(new String(b, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return o;
        }
    }

    // ------------------------------------------------------------------
    // Game serving via Capacitor local server (setServerBasePath)
    // ------------------------------------------------------------------

    private void loadGame() {
        if (!isGameInstalled()) {
            postError("Belum ada game terpasang. Pilih file ZIP dulu.");
            return;
        }
        // Refresh the shell files on a background thread BEFORE the game
        // loads (build #6): if the APK carries newer shell files than the
        // installed game folder, copy them over first — then setServerBasePath.
        // Without this, updating the APK never changes how the game looks.
        new Thread(() -> {
            refreshShellAssetsIfNeeded();
            runOnUiThread(() -> {
            try {
                Bridge b = getBridge();
                if (b == null) {
                    postError("Bridge Capacitor belum siap.");
                    return;
                }
                // Capacitor's local server serves files/game/ at origin
                // https://localhost/ (same as the loader & build 16).
                // setServerBasePath already loads appUrl ("/" -> index.html).
                b.setServerBasePath(gameDir().getAbsolutePath());
                Log.i(TAG, "Loading game via setServerBasePath: " + gameDir().getAbsolutePath()
                        + " (origin https://localhost/)");
            } catch (Exception e) {
                Log.e(TAG, "loadGame failed", e);
                postError("Gagal memuat game: " + e.getMessage());
            }
            });
        }).start();
    }

    // Shell files copied from the APK into the game folder at ZIP-install
    // time (and refreshed here when the APK is newer).
    private static final String[] SHELL_ASSET_FILES = {
            "watchdog.js", "virtual-gamepad.js", "mobile-init.js", "shell-loader.js"
    };
    private static final Object REFRESH_LOCK = new Object();

    // Auto-refresh shell files (build #6, 1 Dec 2026): updating the APK
    // never touches an already-installed game folder, so the gamepad on the
    // phone can lag several builds behind (the game looks unchanged after an
    // update). At boot, compare the SHA-256 of each installed shell file
    // with the APK asset (not the version number — GP8_VERSION is the same
    // for every v21 build); when one differs, copy it over and patch the
    // index if needed. A refresh must never break booting: every error is
    // swallowed and the game still loads with the old files. REFRESH_LOCK
    // keeps two refreshes from writing the same file at once.
    private void refreshShellAssetsIfNeeded() {
        synchronized (REFRESH_LOCK) {
            try {
                File dir = gameDir();
                if (!new File(dir, "index.html").exists()) return;
                boolean changed = false;
                for (String name : SHELL_ASSET_FILES) {
                    try {
                        File installed = new File(dir, name);
                        String installedHash = installed.exists() ? sha256Of(installed) : null;
                        String assetHash = sha256OfAsset("public/" + name);
                        if (assetHash == null) continue;
                        if (!assetHash.equals(installedHash)) {
                            copyAssetToGame("public/" + name, name, dir);
                            changed = true;
                            Log.i(TAG, "refresh: " + name + " updated (hash changed)");
                        }
                    } catch (Exception e) {
                        Log.w(TAG, "refresh: failed to check/copy " + name, e);
                    }
                }
                if (changed) {
                    try {
                        patchGameIndex(new File(dir, "index.html"));
                    } catch (Exception e) {
                        Log.w(TAG, "refresh: patchGameIndex failed", e);
                    }
                    try {
                        JSONObject info = readShellInfo();
                        info.put("gameVersion", readGamepadVersion(new File(dir, "virtual-gamepad.js")));
                        info.put("shellVersion", SHELL_VERSION);
                        writeText(shellInfoFile(), info.toString());
                    } catch (Exception e) {
                        Log.w(TAG, "refresh: failed to update .shell-info.json", e);
                    }
                    Log.i(TAG, "refresh: shell files updated from APK");
                }
            } catch (Exception e) {
                Log.w(TAG, "refreshShellAssetsIfNeeded failed, continuing with old files", e);
            }
        }
    }

    private String sha256Of(File f) {
        try (InputStream in = new BufferedInputStream(new FileInputStream(f))) {
            return sha256OfStream(in);
        } catch (Exception e) {
            return null;
        }
    }

    private String sha256OfAsset(String assetPath) {
        try (InputStream in = new BufferedInputStream(getAssets().open(assetPath))) {
            return sha256OfStream(in);
        } catch (Exception e) {
            return null;
        }
    }

    private String sha256OfStream(InputStream in) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[32768];
        int r;
        while ((r = in.read(buf)) >= 0) md.update(buf, 0, r);
        StringBuilder sb = new StringBuilder();
        for (byte b : md.digest()) sb.append(String.format(Locale.US, "%02x", b));
        return sb.toString();
    }

    private void showLoader() {
        runOnUiThread(() -> {
            try {
                Bridge b = getBridge();
                if (b == null) {
                    if (webView != null) webView.loadUrl(LOADER_URL);
                    return;
                }
                // Return the server to the assets (loader): DEFAULT_WEB_ASSET_DIR = "public".
                b.setServerAssetPath("public");
                Log.i(TAG, "Back to loader (setServerAssetPath public)");
            } catch (Exception e) {
                Log.e(TAG, "showLoader failed", e);
                if (webView != null) webView.loadUrl(LOADER_URL);
            }
        });
    }

    // ------------------------------------------------------------------
    // JS -> native bridge (window.CoffinShell)
    // ------------------------------------------------------------------

    private class ShellBridge {

        @JavascriptInterface
        public String getStatus() {
            JSONObject o = new JSONObject();
            try {
                boolean installed = isGameInstalled();
                o.put("installed", installed);
                o.put("mode", "bridge");
                o.put("port", -1);
                o.put("shellVersion", SHELL_VERSION);
                o.put("debug", isDebugOn());
                if (installed) {
                    JSONObject info = readShellInfo();
                    o.put("zipName", info.optString("zipName", null));
                    o.put("zipSize", info.optLong("zipSize", -1));
                    o.put("gameFiles", info.optInt("gameFiles", -1));
                    o.put("gameVersion", info.optInt("gameVersion", -1));
                    o.put("installedAt", info.optLong("installedAt", -1));
                    o.put("zipDeleted", info.optBoolean("zipDeleted", false));
                } else {
                    o.put("zipName", JSONObject.NULL);
                    o.put("zipSize", -1);
                    o.put("gameFiles", -1);
                    o.put("gameVersion", -1);
                    o.put("installedAt", -1);
                    o.put("zipDeleted", false);
                }
                o.put("langPacks", readLangPacks());
            } catch (JSONException e) {
                Log.e(TAG, "getStatus", e);
            }
            return o.toString();
        }

        @JavascriptInterface
        public void pickZip() {
            runOnUiThread(() -> {
                try {
                    zipPicker.launch(new String[]{
                            "application/zip", "application/x-zip-compressed"});
                } catch (Exception e) {
                    Log.e(TAG, "pickZip launch failed", e);
                    postError("Tidak bisa membuka pemilih file: " + e.getMessage());
                }
            });
        }

        /** Open the file picker for a language pack (data-<code>/ ZIP). */
        @JavascriptInterface
        public void pickLangPack() {
            runOnUiThread(() -> {
                try {
                    langPicker.launch(new String[]{
                            "application/zip", "application/x-zip-compressed"});
                } catch (Exception e) {
                    Log.e(TAG, "pickLangPack launch failed", e);
                    postError("Tidak bisa membuka pemilih file: " + e.getMessage());
                }
            });
        }

        /** Extract saves: open a location picker, then write the save JSON
         * to the file the user picks (outside the app's data — it survives
         * an uninstall). The result is reported via
         * window.__saveExportDone(ok). */
        @JavascriptInterface
        public void exportSavesToFile(String json) {
            if (json == null) {
                postJs("window.__saveExportDone && window.__saveExportDone(false);");
                return;
            }
            pendingSaveExportJson = json;
            runOnUiThread(() -> {
                try {
                    saveExportPicker.launch("coffin-saves.json");
                } catch (Exception e) {
                    Log.e(TAG, "exportSavesToFile launch failed", e);
                    postError("Tidak bisa membuka pemilih file: " + e.getMessage());
                    postJs("window.__saveExportDone && window.__saveExportDone(false);");
                }
            });
        }

        /** Import saves from a file: open a file picker, read the JSON,
         * store it in files/saves-export.json, then tell the loader via
         * window.__saveImportData(ok) — the loader reads the content
         * through the existing importSaves(). */
        @JavascriptInterface
        public void importSavesFromFile() {
            runOnUiThread(() -> {
                try {
                    saveImportPicker.launch(new String[]{
                            "application/json", "text/plain"});
                } catch (Exception e) {
                    Log.e(TAG, "importSavesFromFile launch failed", e);
                    postError("Tidak bisa membuka pemilih file: " + e.getMessage());
                    postJs("window.__saveImportData && window.__saveImportData(false);");
                }
            });
        }

        @JavascriptInterface
        public void playGame() {
            loadGame();
        }

        @JavascriptInterface
        public void showLoader() {
            showLoader();
        }

        @JavascriptInterface
        public void resetGame() {
            new Thread(() -> {
                try {
                    deleteRecursive(gameDir());
                    deleteRecursive(gameTmpDir());
                    deleteRecursive(gameBakDir());
                    File z = gameZipFile();
                    if (z.exists() && !z.delete()) Log.w(TAG, "could not delete game.zip");
                    showLoader();
                } catch (Exception e) {
                    Log.e(TAG, "resetGame", e);
                    postError("Gagal menghapus game: " + e.getMessage());
                }
            }).start();
        }

        @JavascriptInterface
        public boolean isDebug() {
            return isDebugOn();
        }

        @JavascriptInterface
        public void setDebug(boolean on) {
            try {
                getApplicationContext().getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                        .edit().putBoolean(PREF_DEBUG, on).apply();
                Log.i(TAG, "shell_debug set to " + on + " (restart app untuk berlaku)");
                postJs("window.__shellDebugSet && window.__shellDebugSet(" + on + ");");
            } catch (Exception e) {
                Log.e(TAG, "setDebug", e);
            }
        }

        /** Game-page watchdog -> files/diag.log */
        @JavascriptInterface
        public void logDiag(String line) {
            try {
                if (line == null) return;
                appendLog(new File(getFilesDir(), "diag.log"), "DIAG " + line);
            } catch (Exception ignored) {
            }
        }

        /** Export saves (localStorage 'RPG *' + 'tcoaal-lang') to files/saves-export.json */
        @JavascriptInterface
        public boolean exportSaves(String json) {
            try {
                if (json == null) return false;
                writeText(new File(getFilesDir(), "saves-export.json"), json);
                Log.i(TAG, "saves exported (" + json.length() + " chars)");
                return true;
            } catch (Exception e) {
                Log.e(TAG, "exportSaves", e);
                return false;
            }
        }

        /** Import saves: read files/saves-export.json (null when absent) */
        @JavascriptInterface
        public String importSaves() {
            try {
                File f = new File(getFilesDir(), "saves-export.json");
                if (!f.exists()) return null;
                return readText(f);
            } catch (Exception e) {
                Log.e(TAG, "importSaves", e);
                return null;
            }
        }
    }

    // ------------------------------------------------------------------
    // SAF result -> install
    // ------------------------------------------------------------------

    private void onZipPicked(Uri uri) {
        if (uri == null) {
            postJs("window.__shellCancelled && window.__shellCancelled();");
            return;
        }
        if (installing) {
            postError("Pemasangan sedang berjalan, tunggu selesai.");
            return;
        }
        installing = true;
        new Thread(() -> installGame(uri)).start();
    }

    // ------------------------------------------------------------------
    // Drop-in language pack ("Tambah bahasa", v21)
    // ------------------------------------------------------------------

    private void onLangPackPicked(Uri uri) {
        if (uri == null) {
            postJs("window.__shellCancelled && window.__shellCancelled();");
            return;
        }
        if (installing) {
            postError("Pemasangan sedang berjalan, tunggu selesai.");
            return;
        }
        installing = true;
        new Thread(() -> installLangPack(uri)).start();
    }

    // ------------------------------------------------------------------
    // Save extract / import (build #6)
    // ------------------------------------------------------------------

    private void onSaveExportPicked(Uri uri) {
        String json = pendingSaveExportJson;
        pendingSaveExportJson = null;
        if (uri == null || json == null) {
            postJs("window.__saveExportDone && window.__saveExportDone(false);");
            return;
        }
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("Tidak bisa membuka file tujuan.");
            out.write(json.getBytes(StandardCharsets.UTF_8));
            out.flush();
            Log.i(TAG, "saves extracted (" + json.length() + " chars) -> " + uri);
            postJs("window.__saveExportDone && window.__saveExportDone(true);");
        } catch (Exception e) {
            Log.e(TAG, "onSaveExportPicked", e);
            postError("Gagal menulis file save: " + e.getMessage());
            postJs("window.__saveExportDone && window.__saveExportDone(false);");
        }
    }

    private void onSaveImportPicked(Uri uri) {
        if (uri == null) {
            postJs("window.__saveImportData && window.__saveImportData(false);");
            return;
        }
        new Thread(() -> {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IOException("Tidak bisa membuka file save.");
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] b = new byte[32768];
                int r;
                while ((r = in.read(b)) >= 0) buf.write(b, 0, r);
                String json = new String(buf.toByteArray(), StandardCharsets.UTF_8);
                // Validate: it must be a JSON object — otherwise do not
                // overwrite the internal file (the loader shows importFail).
                new JSONObject(json);
                writeText(new File(getFilesDir(), "saves-export.json"), json);
                Log.i(TAG, "saves imported from file (" + json.length() + " chars)");
                postJs("window.__saveImportData && window.__saveImportData(true);");
            } catch (Exception e) {
                Log.e(TAG, "onSaveImportPicked", e);
                postError("Gagal membaca file save: " + e.getMessage());
                postJs("window.__saveImportData && window.__saveImportData(false);");
            }
        }).start();
    }

    /** Install a language pack: a ZIP containing exactly ONE data-<code>/ folder.
     * Unlike installGame there is no folder swap — the pack is extracted
     * straight into the existing game folder, and ONLY entries inside
     * data-<code>/ are allowed (a pack must never overwrite js/,
     * index.html, or the original data/). The gamepad detects the new
     * folder via its existing data-<code>/System.json probe, then
     * installLangPatch redirects DataManager to that folder. */
    private void installLangPack(Uri uri) {
        File zipFile = new File(getFilesDir(), LANG_ZIP_NAME);
        try {
            if (!isGameInstalled()) {
                throw new IOException("Belum ada game terpasang. Pasang game dulu.");
            }
            postProgress(1, "Menyalin paket bahasa...");
            String zipName = queryDisplayName(uri);
            long zipSize = querySize(uri);
            copyUriToFile(uri, zipFile, zipSize);
            postProgress(25, "Memeriksa paket bahasa...");

            if (!isValidZip(zipFile)) {
                throw new IOException("File bukan ZIP yang valid (header PK tidak ditemukan).");
            }
            // Validate contents BEFORE extracting: exactly one data-<code>
            // folder, known code, System.json present, >= 200 JSON files,
            // and NO entries outside that folder.
            String code;
            int totalEntries;
            try (ZipFile zf = new ZipFile(zipFile)) {
                totalEntries = zf.size();
                if (totalEntries <= 0) throw new IOException("ZIP kosong.");
                String foundCode = null;
                boolean hasSystem = false;
                int jsonCount = 0;
                Enumeration<? extends ZipEntry> en = zf.entries();
                while (en.hasMoreElements()) {
                    ZipEntry e = en.nextElement();
                    String name = e.getName().replace('\\', '/');
                    while (name.startsWith("/")) name = name.substring(1);
                    if (name.isEmpty() || name.contains("..")) {
                        throw new IOException("Entri ZIP tidak aman: " + e.getName());
                    }
                    String[] parts = name.split("/", 2);
                    if (parts.length < 2 || !parts[0].startsWith("data-")) {
                        throw new IOException("Paket bahasa hanya boleh berisi folder data-<kode>/ "
                                + "(ditemukan: " + e.getName() + ").");
                    }
                    String c = parts[0].substring(5);
                    boolean known = false;
                    for (String k : LANG_PACK_CODES) if (k.equals(c)) { known = true; break; }
                    if (!known) {
                        throw new IOException("Kode bahasa tidak dikenal: " + c
                                + " (yang didukung: id, en, es, pt-br, vi).");
                    }
                    if (foundCode == null) foundCode = c;
                    else if (!foundCode.equals(c)) {
                        throw new IOException("Paket berisi lebih dari satu bahasa: "
                                + foundCode + " dan " + c + ".");
                    }
                    if (parts[1].equals("System.json")) hasSystem = true;
                    if (parts[1].toLowerCase(Locale.US).endsWith(".json")) jsonCount++;
                }
                if (foundCode == null) throw new IOException("Tidak ada folder data-<kode>/ di ZIP.");
                if (!hasSystem) {
                    throw new IOException("System.json tidak ditemukan di data-" + foundCode + "/.");
                }
                if (jsonCount < 200) {
                    throw new IOException("Paket bahasa tidak lengkap (" + jsonCount
                            + " file JSON, seharusnya 233).");
                }
                code = foundCode;
            }

            // Extract into the game folder (same helper: backslash
            // normalisation + Zip Slip guard). Only data-<code>/ gets in,
            // because the validation above rejected every other entry.
            postProgress(40, "Memasang paket bahasa...");
            int done = unzip(zipFile, gameDir(), totalEntries);

            // Verify the result on disk (exact case) before committing.
            postProgress(80, "Memeriksa paket bahasa...");
            File langDir = new File(gameDir(), "data-" + code);
            if (!new File(langDir, "System.json").isFile()) {
                throw new IOException("System.json hilang setelah ekstrak (data-" + code + ").");
            }
            int onDisk = countJsonFiles(langDir);
            if (onDisk < 200) {
                throw new IOException("Paket bahasa tidak lengkap di disk (" + onDisk
                        + " file JSON).");
            }

            // Record the install (files/lang-packs.json) + delete the temp ZIP.
            JSONObject packs = readLangPacks();
            JSONObject entry = new JSONObject();
            entry.put("zipName", zipName);
            entry.put("zipSize", zipFile.length());
            entry.put("files", done);
            entry.put("installedAt", System.currentTimeMillis());
            packs.put(code, entry);
            writeText(new File(getFilesDir(), LANG_PACKS_NAME), packs.toString());
            if (zipFile.exists() && !zipFile.delete()) {
                Log.w(TAG, "could not delete lang-pack.zip after install");
            }

            postProgress(100, "Selesai.");
            postJs("window.__langPackDone && window.__langPackDone("
                    + JSONObject.quote(code) + ");");
            Log.i(TAG, "Lang pack OK: data-" + code + " (" + done
                    + " files dari " + zipName + ")");
        } catch (Exception e) {
            Log.e(TAG, "installLangPack failed", e);
            if (zipFile.exists() && !zipFile.delete()) {
                Log.w(TAG, "could not delete lang-pack.zip after failure");
            }
            postError("Gagal memasang paket bahasa: " + e.getMessage());
        } finally {
            installing = false;
        }
    }

    /** Count *.json files inside a folder (recursive). */
    private int countJsonFiles(File dir) {
        int n = 0;
        if (dir == null || !dir.isDirectory()) return 0;
        File[] kids = dir.listFiles();
        if (kids == null) return 0;
        for (File k : kids) {
            if (k.isDirectory()) n += countJsonFiles(k);
            else if (k.getName().toLowerCase(Locale.US).endsWith(".json")) n++;
        }
        return n;
    }

    /** Read the record of installed language packs (empty when none). */
    private JSONObject readLangPacks() {
        try {
            File f = new File(getFilesDir(), LANG_PACKS_NAME);
            if (!f.exists()) return new JSONObject();
            return new JSONObject(readText(f));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void installGame(Uri uri) {
        File tmpDir = gameTmpDir();
        try {
            postProgress(1, "Menyalin file ZIP...");
            String zipName = queryDisplayName(uri);
            long zipSize = querySize(uri);
            File zipFile = gameZipFile();
            copyUriToFile(uri, zipFile, zipSize);
            postProgress(25, "Memeriksa file ZIP...");

            // Validate: PK header + openable as a ZIP.
            if (!isValidZip(zipFile)) {
                throw new IOException("File bukan ZIP yang valid (header PK tidak ditemukan).");
            }
            int totalEntries;
            try (ZipFile zf = new ZipFile(zipFile)) {
                totalEntries = zf.size();
                if (totalEntries <= 0) throw new IOException("ZIP kosong.");
            }

            // Extract into a TEMP folder (the old game is NOT deleted first). If
            // extraction/verification fails, the old game stays intact.
            postProgress(30, "Mengekstrak game...");
            deleteRecursive(tmpDir);
            if (!tmpDir.mkdirs()) throw new IOException("Tidak bisa membuat folder temp.");
            int done = unzip(zipFile, tmpDir, totalEntries);
            postProgress(70, "Memeriksa file game...");

            // Normalization: ZIP wrapped in a single top-level folder.
            normalizeGameRoot(tmpDir);

            // VERIFY the boot files (exact case) BEFORE the swap. This is what
            // prevents a silent install: a backslash ZIP / missing files fail
            // right here with a clear message, instead of stalling at Scene_Boot.
            List<String> missing = verifyBootFiles(tmpDir);
            if (!missing.isEmpty()) {
                throw new IOException("File boot tidak ditemukan setelah ekstrak ("
                        + missing.size() + "): " + joinFirst(missing, 5)
                        + ". ZIP mungkin memakai backslash atau tidak lengkap.");
            }

            // Copy shell assets (watchdog + gamepad + mobile-init + shell-loader).
            postProgress(78, "Menyalin kontrol sentuh...");
            copyAssetToGame("public/watchdog.js", "watchdog.js", tmpDir);
            copyAssetToGame("public/virtual-gamepad.js", "virtual-gamepad.js", tmpDir);
            copyAssetToGame("public/mobile-init.js", "mobile-init.js", tmpDir);
            copyAssetToGame("public/shell-loader.js", "shell-loader.js", tmpDir);

            // Patch index.html in the tmp dir.
            postProgress(84, "Memasang kontrol sentuh...");
            patchGameIndex(new File(tmpDir, "index.html"));

            // Atomic SWAP: game/ -> game-bak/, game-tmp/ -> game/.
            postProgress(90, "Mengaktifkan game...");
            File bakDir = gameBakDir();
            deleteRecursive(bakDir);
            File curDir = gameDir();
            if (curDir.exists()) {
                if (!curDir.renameTo(bakDir)) {
                    throw new IOException("Tidak bisa memindahkan game lama (rename gagal).");
                }
            }
            if (!tmpDir.renameTo(curDir)) {
                if (bakDir.exists()) bakDir.renameTo(curDir); // pulihkan
                throw new IOException("Tidak bisa mengaktifkan game baru (rename gagal).");
            }
            deleteRecursive(bakDir);

            // Commit marker (written LAST).
            int gameVersion = readGamepadVersion(new File(curDir, "virtual-gamepad.js"));
            JSONObject info = new JSONObject();
            info.put("zipName", zipName);
            info.put("zipSize", zipFile.length());
            info.put("gameFiles", done);
            info.put("gameVersion", gameVersion);
            info.put("shellVersion", SHELL_VERSION);
            info.put("serverMode", "bridge");
            info.put("installedAt", System.currentTimeMillis());
            boolean zipDeleted = false;
            if (zipFile.exists()) {
                zipDeleted = zipFile.delete();
                if (!zipDeleted) Log.w(TAG, "could not delete game.zip after install");
            }
            info.put("zipDeleted", zipDeleted);
            writeText(shellInfoFile(), info.toString());

            postProgress(100, "Selesai.");
            postJs("window.__shellDone && window.__shellDone();");
            Log.i(TAG, "Install OK: " + zipName + " (" + done + " files, gamepad v"
                    + gameVersion + ", zipDeleted=" + zipDeleted + ")");
            loadGame();
        } catch (Exception e) {
            Log.e(TAG, "installGame failed", e);
            deleteRecursive(tmpDir); // the old game stays intact
            postError("Gagal memasang game: " + e.getMessage());
        } finally {
            installing = false;
        }
    }

    /** Verify the boot files (exact case, case-sensitive). Return the list of missing ones. */
    private List<String> verifyBootFiles(File root) {
        List<String> missing = new ArrayList<>();
        List<String> want = new ArrayList<>();
        want.add("index.html");
        want.add("icon/icon.png");
        want.add("fonts/gamefont.css");
        for (String js : BOOT_JS) want.add(js);
        for (String dir : new String[]{"data", "data-id", "data-en"}) {
            for (String n : DB_NAMES) want.add(dir + "/" + n + ".json");
        }
        for (String rel : want) {
            // new File() on case-sensitive ext4: the name must match exactly.
            if (!new File(root, rel).isFile()) missing.add(rel);
        }
        return missing;
    }

    private static String joinFirst(List<String> list, int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(n, list.size()); i++) {
            if (i > 0) sb.append(", ");
            sb.append(list.get(i));
        }
        if (list.size() > n) sb.append(", ...");
        return sb.toString();
    }

    // ------------------------------------------------------------------
    // Install helpers
    // ------------------------------------------------------------------

    private String queryDisplayName(Uri uri) {
        String name = "game.zip";
        try (Cursor c = getContentResolver().query(uri,
                new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0 && c.getString(i) != null) name = c.getString(i);
            }
        } catch (Exception e) {
            Log.w(TAG, "queryDisplayName", e);
        }
        return name;
    }

    private long querySize(Uri uri) {
        try (Cursor c = getContentResolver().query(uri,
                new String[]{OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.SIZE);
                if (i >= 0) return c.getLong(i);
            }
        } catch (Exception e) {
            Log.w(TAG, "querySize", e);
        }
        return -1;
    }

    private void copyUriToFile(Uri uri, File dst, long total) throws IOException {
        InputStream raw = getContentResolver().openInputStream(uri);
        if (raw == null) throw new IOException("Tidak bisa membuka file yang dipilih.");
        try (InputStream in = new BufferedInputStream(raw);
             OutputStream out = new BufferedOutputStream(new FileOutputStream(dst))) {
            byte[] buf = new byte[65536];
            long copied = 0;
            int lastPct = -1;
            int r;
            while ((r = in.read(buf)) >= 0) {
                out.write(buf, 0, r);
                copied += r;
                if (total > 0) {
                    int pct = (int) (copied * 24 / total) + 1; // copy = 1..25%
                    if (pct != lastPct) {
                        lastPct = pct;
                        postProgress(pct, "Menyalin file ZIP... " + pct + "%");
                    }
                }
            }
            out.flush();
        }
    }

    private boolean isValidZip(File f) {
        try (InputStream in = new FileInputStream(f)) {
            byte[] h = new byte[4];
            int n = 0;
            while (n < 4) {
                int r = in.read(h, n, 4 - n);
                if (r < 0) break;
                n += r;
            }
            return n == 4 && h[0] == 0x50 && h[1] == 0x4B && h[2] == 0x03 && h[3] == 0x04;
        } catch (IOException e) {
            return false;
        }
    }

    private int unzip(File zipFile, File target, int totalEntries) throws IOException {
        int done = 0;
        String targetCanon = target.getCanonicalPath() + File.separator;
        try (ZipFile zf = new ZipFile(zipFile)) {
            Enumeration<? extends ZipEntry> en = zf.entries();
            while (en.hasMoreElements()) {
                ZipEntry e = en.nextElement();
                // NORMALIZATION: ZIP entry names must use '/'. ZIPs from
                // .NET Framework use '\' -> on Android '\' is a
                // filename character, NOT a separator (B18 black-screen bug:
                // file 'data\System.json' at the root, subdirectories empty).
                String rawName = e.getName();
                String name = rawName.replace('\\', '/');
                while (name.startsWith("/")) name = name.substring(1);
                if (name.isEmpty()) continue;
                File out = new File(target, name);
                // Zip Slip guard: entry must stay under the target dir.
                if (!out.getCanonicalPath().startsWith(targetCanon)) {
                    throw new IOException("Entri ZIP tidak aman (di luar folder game): " + rawName);
                }
                if (e.isDirectory() || name.endsWith("/")) {
                    if (!out.mkdirs() && !out.isDirectory()) {
                        throw new IOException("Tidak bisa membuat folder: " + name);
                    }
                } else {
                    File parent = out.getParentFile();
                    if (parent != null && !parent.mkdirs() && !parent.isDirectory()) {
                        throw new IOException("Tidak bisa membuat folder: " + parent);
                    }
                    try (InputStream in = new BufferedInputStream(zf.getInputStream(e));
                         OutputStream o = new BufferedOutputStream(new FileOutputStream(out))) {
                        byte[] buf = new byte[32768];
                        int r;
                        while ((r = in.read(buf)) >= 0) o.write(buf, 0, r);
                    }
                    done++;
                    if (totalEntries > 0 && done % 50 == 0) {
                        int pct = 30 + (int) (done * 40L / totalEntries); // extract = 30..70%
                        postProgress(pct, "Mengekstrak game... " + done + "/" + totalEntries);
                    }
                }
            }
        }
        return done;
    }

    private void normalizeGameRoot(File root) throws IOException {
        File index = new File(root, "index.html");
        if (index.exists()) return;
        File[] kids = root.listFiles();
        if (kids == null) throw new IOException("Folder game kosong setelah ekstrak.");
        File wrapper = null;
        for (File k : kids) {
            if (k.isDirectory() && new File(k, "index.html").exists()) {
                if (wrapper != null) {
                    throw new IOException("ZIP berisi lebih dari satu folder game.");
                }
                wrapper = k;
            }
        }
        if (wrapper == null) {
            throw new IOException("ZIP tidak berisi index.html (bukan file game).");
        }
        // Move the wrapped game up one level.
        File[] inner = wrapper.listFiles();
        if (inner == null) throw new IOException("Folder game di dalam ZIP kosong.");
        for (File child : inner) {
            File dest = new File(root, child.getName());
            if (!child.renameTo(dest)) {
                throw new IOException("Tidak bisa memindahkan: " + child.getName());
            }
        }
        if (!wrapper.delete()) Log.w(TAG, "could not delete wrapper dir " + wrapper.getName());
        if (!new File(root, "index.html").exists()) {
            throw new IOException("index.html tetap tidak ditemukan setelah normalisasi.");
        }
        Log.i(TAG, "Normalized wrapped ZIP (top folder " + wrapper.getName() + ")");
    }

    private void copyAssetToGame(String assetPath, String destName, File destDir) throws IOException {
        try (InputStream in = new BufferedInputStream(getAssets().open(assetPath));
             OutputStream out = new BufferedOutputStream(
                     new FileOutputStream(new File(destDir, destName)))) {
            byte[] buf = new byte[32768];
            int r;
            while ((r = in.read(buf)) >= 0) out.write(buf, 0, r);
        }
    }

    private void patchGameIndex(File index) throws IOException {
        String html = readText(index);
        if (!html.contains("</head>")) {
            throw new IOException("index.html tidak berisi </head> (tidak bisa pasang kontrol sentuh).");
        }
        if (html.contains("virtual-gamepad.js")) {
            Log.w(TAG, "index.html already references virtual-gamepad.js, leaving as-is");
            return;
        }
        html = html.replace("</head>", INJECT + "</head>");
        writeText(index, html);
    }

    private int readGamepadVersion(File f) {
        try {
            String s = readText(f);
            Matcher m = Pattern.compile("GP8_VERSION=(\\d+)").matcher(s);
            if (m.find()) return Integer.parseInt(m.group(1));
        } catch (Exception e) {
            Log.w(TAG, "readGamepadVersion", e);
        }
        return -1;
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) {
                for (File k : kids) deleteRecursive(k);
            }
        }
        if (!f.delete()) Log.w(TAG, "could not delete " + f.getAbsolutePath());
    }

    private static String readText(File f) throws IOException {
        byte[] b = new byte[(int) f.length()];
        try (InputStream in = new FileInputStream(f)) {
            int off = 0;
            while (off < b.length) {
                int r = in.read(b, off, b.length - off);
                if (r < 0) break;
                off += r;
            }
        }
        return new String(b, StandardCharsets.UTF_8);
    }

    private static void writeText(File f, String s) throws IOException {
        try (OutputStream out = new FileOutputStream(f)) {
            out.write(s.getBytes(StandardCharsets.UTF_8));
        }
    }

    // ------------------------------------------------------------------
    // Loader page callbacks (UI thread)
    // ------------------------------------------------------------------

    private void postJs(final String js) {
        runOnUiThread(() -> {
            try {
                if (webView != null) webView.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.e(TAG, "postJs", e);
            }
        });
    }

    private void postProgress(final int pct, final String msg) {
        postJs("window.__shellProgress && window.__shellProgress("
                + pct + "," + JSONObject.quote(msg == null ? "" : msg) + ");");
    }

    private void postError(final String msg) {
        Log.e(TAG, "shell error: " + msg);
        postJs("window.__shellError && window.__shellError("
                + JSONObject.quote(msg == null ? "Error" : msg) + ");");
    }
}
