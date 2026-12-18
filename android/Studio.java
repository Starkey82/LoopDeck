package studio.loopdeck.music;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.concurrent.*;

public final class Studio extends Activity {
    private static final String ORIGIN = "https://loopdeck.invalid/";
    private static final int PICK = 101, SAVE = 102;
    private WebView web;
    private ValueCallback<Uri[]> files;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final Export export = new Export();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        int paper = Color.rgb(239,239,233);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(paper);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(paper);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,i) -> {
                android.graphics.Insets pad = i.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        web.setBackgroundColor(paper);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !req.getUrl().toString().equals(ORIGIN + "index.html");
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name = url.substring(ORIGIN.length());
                    if (name.matches("index\\.html|mobile\\.css|(app|beatles|library|device)\\.js")) {
                        String mime = name.endsWith(".html") ? "text/html" :
                            name.endsWith(".js") ? "text/javascript" : "text/css";
                        try { return new WebResourceResponse(mime, "UTF-8", getAssets().open(name)); }
                        catch (IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (files != null) files.onReceiveValue(null);
                files = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                String accept = android.text.TextUtils.join(",",params.getAcceptTypes());
                pick.setType(accept.contains("audio") ? "audio/*" : "*/*");
                try { startActivityForResult(pick, PICK); }
                catch (RuntimeException ex) {
                    files.onReceiveValue(null);
                    files = null;
                    message("No file picker available");
                }
                return true;
            }
        });
        web.addJavascriptInterface(export, "LoopdeckFiles");
        frame.addView(web);
        setContentView(frame);
        web.loadUrl(ORIGIN + "index.html");
    }

    private void message(String text) {
        runOnUiThread(() -> { if (!isDestroyed()) Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); });
    }

    // Stage chunks in the private cache. The user picks the only output URI.
    public final class Export {
        private File staged;
        private OutputStream pending;
        private String title, mime;
        private long remaining;
        private boolean choosing;
        @JavascriptInterface public synchronized boolean begin(String name, int size, boolean wav) {
            if (staged != null || size <= 0) return false;
            try {
                staged = File.createTempFile("loopdeck-", ".part", getCacheDir());
                pending = new BufferedOutputStream(new FileOutputStream(staged));
                title = name.replaceAll("[^A-Za-z0-9 _.-]", "_");
                mime = wav ? "audio/wav" : "application/json";
                remaining = size;
                return true;
            } catch (IOException ex) { reset(); return false; }
        }
        @JavascriptInterface public synchronized boolean chunk(String data) {
            if (pending == null || data.length() > 262144) return false;
            try {
                byte[] bytes = android.util.Base64.decode(data,android.util.Base64.DEFAULT);
                if (bytes.length > remaining) throw new IOException();
                pending.write(bytes);
                remaining -= bytes.length;
                return true;
            } catch (Exception ex) { reset(); return false; }
        }
        @JavascriptInterface public synchronized boolean finish() {
            if (pending == null || remaining != 0) return false;
            try { pending.close(); pending = null; }
            catch (IOException ex) { reset(); return false; }
            choosing = true;
            runOnUiThread(() -> {
                Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, title);
                try { startActivityForResult(create,SAVE); }
                catch (RuntimeException ex) { reset(); message("No file picker available"); }
            });
            return true;
        }
        @JavascriptInterface public synchronized void abort() { if (!choosing) reset(); }
        private synchronized void reset() {
            try { if (pending != null) pending.close(); } catch (IOException ignored) {}
            pending = null;
            if (staged != null) staged.delete();
            staged = null;
            choosing = false;
        }
        private synchronized void write(Uri destination) {
            if (staged == null || destination == null) { reset(); return; }
            try {
                try (InputStream input = new FileInputStream(staged);
                     OutputStream out = getContentResolver().openOutputStream(destination,"wt")) {
                    if (out == null) throw new IOException();
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = input.read(buf)) != -1) out.write(buf,0,n);
                }
                message("File saved");
            } catch (Exception ex) { message("Could not save the file"); }
            finally { reset(); }
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        final Uri chosen = uri;
        if (request == PICK && files != null) {
            files.onReceiveValue(chosen == null ? null : new Uri[]{chosen});
            files = null;
        } else if (request == SAVE) writer.execute(() -> export.write(chosen));
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.backInStudio ? backInStudio() : false", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }
    @Override protected void onPause() {
        web.evaluateJavascript("window.prepareExit && prepareExit()", null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }
    @Override protected void onDestroy() {
        if (files != null) files.onReceiveValue(null);
        writer.execute(() -> export.reset());
        writer.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
