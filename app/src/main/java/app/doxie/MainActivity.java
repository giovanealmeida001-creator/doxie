package app.doxie;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;

// O app é o mesmo site do PC (assets/), servido num endereço https falso para ter contexto seguro (microfone, localStorage)
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    WebView web;
    TextToSpeech tts;
    boolean ttsOk;
    PermissionRequest pedidoMic;
    android.widget.FrameLayout fundo;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (android.os.Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        // a página fica entre a barra de status e os botões do Android (no Android 15 o app desenha por baixo delas)
        fundo = new android.widget.FrameLayout(this);
        fundo.setBackgroundColor(Color.rgb(20, 32, 61));
        fundo.addView(web);
        setContentView(fundo);
        fundo.setOnApplyWindowInsetsListener((v, ins) -> {
            int t, bx, l, r;
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets s = ins.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                android.graphics.Insets k = ins.getInsets(android.view.WindowInsets.Type.ime());
                t = s.top; l = s.left; r = s.right; bx = Math.max(s.bottom, k.bottom);
            } else { t = ins.getSystemWindowInsetTop(); l = ins.getSystemWindowInsetLeft(); r = ins.getSystemWindowInsetRight(); bx = ins.getSystemWindowInsetBottom(); }
            v.setPadding(l, t, r, bx);
            return ins;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);

        tts = new TextToSpeech(this, st -> {
            ttsOk = st == TextToSpeech.SUCCESS;
            if (ttsOk) tts.setLanguage(Locale.US);
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { fim(id); }
            @Override public void onError(String id) { fim(id); }
            @Override public void onStop(String id, boolean interrupted) { fim(id); }
        });
        web.addJavascriptInterface(new Voz(), "DoxieVoz");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath();
                if (p == null || p.equals("/")) p = "/index.html";
                try {
                    InputStream in = getAssets().open(p.substring(1));
                    WebResourceResponse res = new WebResourceResponse(tipo(p), tipo(p).startsWith("text") || p.endsWith(".js") || p.endsWith(".mjs") ? "utf-8" : null, in);
                    res.setResponseHeaders(Collections.singletonMap("Access-Control-Allow-Origin", "*"));
                    return res;
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, r.getUrl()));
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                runOnUiThread(() -> {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) req.grant(req.getResources());
                    else { pedidoMic = req; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1); }
                });
            }
        });
        if (b != null) web.restoreState(b); else web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != 1 || pedidoMic == null) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) pedidoMic.grant(pedidoMic.getResources());
        else pedidoMic.deny();
        pedidoMic = null;
    }

    static String tipo(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (e) {
            case "html": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "mp3": return "audio/mpeg";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }

    void fim(String id) { runOnUiThread(() -> web.evaluateJavascript("window.__vozFim&&__vozFim(" + id + ")", null)); }

    // Ponte da voz do Android para o speechSynthesis do site (o WebView não tem speechSynthesis)
    class Voz {
        @JavascriptInterface
        public boolean fala(int id, String texto, String lang, float rate) {
            if (!ttsOk) return false;
            tts.setLanguage(Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en-US" : lang));
            tts.setSpeechRate(rate > 0 ? rate : 1f);
            tts.speak(texto, TextToSpeech.QUEUE_ADD, null, String.valueOf(id));
            return true;
        }
        @JavascriptInterface
        public void para() { tts.stop(); }
        // tela acesa enquanto o app toca áudio (a página avisa quando começa e quando para)
        @JavascriptInterface
        public void acordado(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        // cor de fundo do tema (Aparência) para pintar atrás das barras do Android; ícones claros ou escuros conforme o fundo
        @JavascriptInterface
        public void cor(int r, int g, int b) {
            runOnUiThread(() -> {
                fundo.setBackgroundColor(Color.rgb(r, g, b));
                boolean claro = (r * 299 + g * 587 + b * 114) / 1000 > 140;
                int f = getWindow().getDecorView().getSystemUiVisibility();
                f = claro ? f | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                          : f & ~(android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                getWindow().getDecorView().setSystemUiVisibility(f);
            });
        }
        // lembrete diário: mesma configuração que o PC recebe; pede permissão de notificação ao ligar
        @JavascriptInterface
        public String lembrete(String json) {
            if (json.contains("\"on\":true") && android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2));
            return Lembrete.salva(MainActivity.this, json);
        }
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onPause() { web.evaluateJavascript("window.__doxiePausa&&__doxiePausa()", null); tts.stop(); super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { tts.shutdown(); web.destroy(); super.onDestroy(); }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
