package io.github.wasd0515.cellbiologypractice;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int IMPORT_DOCUMENT = 41;
    private static final int EXPORT_DOCUMENT = 42;
    private static final int MAX_EXPORT_CHARS = 20 * 1024 * 1024;
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("index.html", "text/html");
        MIME.put("styles.css", "text/css");
        MIME.put("bank.js", "text/javascript");
        MIME.put("engine.js", "text/javascript");
        MIME.put("app.js", "text/javascript");
        MIME.put("manifest.webmanifest", "application/manifest+json");
        MIME.put("icon.png", "image/png");
        MIME.put("icon-512.png", "image/png");
        MIME.put("cell-hero.jpg", "image/jpeg");
    }

    private WebView view;
    private ValueCallback<Uri[]> pendingImport;
    private String pendingExport;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.rgb(16, 15, 41));
        getWindow().setNavigationBarColor(Color.rgb(16, 15, 41));
        view = new WebView(this);
        view.setBackgroundColor(Color.rgb(247, 246, 251));
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(true);
        view.addJavascriptInterface(new ExportBridge(), "CellPracticeAndroid");
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView source, WebResourceRequest request) {
                Uri url = request.getUrl();
                String path = url.getPath();
                if (path != null && path.startsWith("/") && "https".equals(url.getScheme()) && HOST.equals(url.getHost())
                        && "GET".equals(request.getMethod())) {
                    String file = path.substring(1);
                    String mime = MIME.get(file);
                    if (mime != null) {
                        try {
                            return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8", getAssets().open(file));
                        } catch (IOException ignored) {
                            // Return an empty 404 for absent bundled files.
                        }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }

            @Override public boolean shouldOverrideUrlLoading(WebView source, WebResourceRequest request) {
                if (HOME.equals(request.getUrl().toString())) return false;
                Uri url = request.getUrl();
                if (request.isForMainFrame() && "https".equals(url.getScheme()) && !HOST.equals(url.getHost())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException error) {
                        message("未找到可以打开链接的浏览器。");
                    }
                }
                return true;
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView source, ValueCallback<Uri[]> result, FileChooserParams options) {
                if (pendingImport != null) pendingImport.onReceiveValue(null);
                pendingImport = result;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try {
                    startActivityForResult(intent, IMPORT_DOCUMENT);
                } catch (ActivityNotFoundException error) {
                    pendingImport = null;
                    result.onReceiveValue(null);
                    message("未找到系统文件选择器。");
                }
                return true;
            }
        });
        setContentView(view);
        view.loadUrl(HOME);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == IMPORT_DOCUMENT && pendingImport != null) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            pendingImport.onReceiveValue(uri == null ? null : new Uri[] { uri });
            pendingImport = null;
        } else if (request == EXPORT_DOCUMENT) {
            String content = pendingExport;
            pendingExport = null;
            if (result != RESULT_OK || data == null || data.getData() == null) return;
            if (content == null) {
                message("请回到练习室重新导出。");
                return;
            }
            Uri destination = data.getData();
            new Thread(() -> {
                String status;
                try (OutputStream output = getContentResolver().openOutputStream(destination, "wt")) {
                    if (output == null) throw new IOException("Destination is not writable");
                    output.write(content.getBytes(StandardCharsets.UTF_8));
                    status = "文件已保存。";
                } catch (IOException | SecurityException error) {
                    status = "文件保存失败，请重新选择保存位置。";
                }
                String feedback = status;
                runOnUiThread(() -> message(feedback));
            }, "cell-practice-export").start();
        }
    }

    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    private final class ExportBridge {
        @JavascriptInterface public void saveJson(String filename, String content) {
            if (!"cell-biology-backup.json".equals(filename) && !"cell-biology-bank-template.json".equals(filename)) return;
            runOnUiThread(() -> {
                if (pendingExport != null) return;
                if (content == null || content.length() > MAX_EXPORT_CHARS) {
                    message("文件过大，无法导出。");
                    return;
                }
                pendingExport = content;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                try {
                    startActivityForResult(intent, EXPORT_DOCUMENT);
                } catch (ActivityNotFoundException error) {
                    pendingExport = null;
                    message("未找到系统文件选择器。");
                }
            });
        }
    }
}
