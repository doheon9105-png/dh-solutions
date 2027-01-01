package kr.dh.solutions;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** 화면 파일과 명단을 모두 앱 안에서 꺼내 보여준다. 인터넷은 Core가 업데이트를 받을 때만 쓴다. */
public class MainActivity extends Activity {
    private static final String HOST = "dh.invalid", HOME = "https://" + HOST + "/";
    private static final int PICK = 1;
    private WebView web;
    private Core core;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff16325c);
        Path dir = getFilesDir().toPath();
        core = new Core(null, dir.resolve("roster").resolve("roster.xlsx"), null, dir.resolve("update"));
        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(-1, -1));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "DHApp");
        web.setWebViewClient(new Client());
        new Thread() { @Override public void run() {
            core.loadUpdate();
            core.loadRoster();
            runOnUiThread(new Runnable() { @Override public void run() { web.loadUrl(HOME); } });
        } }.start();
    }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Core.Reply a;
            try {
                String path = r.getUrl().getPath();
                if (!HOST.equals(r.getUrl().getHost())) a = null;
                else if (path.equals("/api/ping") || path.equals("/api/bye")) a = new Core.Reply(200, "text/plain", "ok");
                else if (path.equals("/api/clear") && r.getMethod().equals("POST")) { core.clearRoster(); a = core.get("/api/roster"); }
                else a = core.get(path);
            } catch (Exception e) { e.printStackTrace(); a = null; }
            if (a == null) a = new Core.Reply(404, "text/plain", "not found");
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-store");
            h.put("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'");
            return new WebResourceResponse(a.type, a.type.startsWith("text/") || a.type.equals("application/json") ? "utf-8" : null, a.code, a.code == 200 ? "OK" : "Not Found", h, new ByteArrayInputStream(a.body));
        }

        /** 출처 링크는 휴대폰 브라우저로 연다. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            String scheme = r.getUrl().getScheme();
            if ("https".equals(scheme) || "http".equals(scheme)) open(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            return true;
        }
    }

    private void open(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { e.printStackTrace(); } }

    private final class Bridge {
        @JavascriptInterface public void pick() {
            final Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { tell("파일 선택 창을 열 수 없습니다."); }
            } });
        }
        @JavascriptInterface public void copy(String t) {
            ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("연락처", t));
        }
        /** 바로 걸지 않고 전화 화면에 번호만 넣는다. */
        @JavascriptInterface public void dial(String n) { open(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", n, null))); }
    }

    @Override protected void onActivityResult(int req, int result, Intent d) {
        if (req != PICK || result != RESULT_OK || d == null || d.getData() == null) return;
        final Uri u = d.getData();
        new Thread() { @Override public void run() {
            String err = "";
            try (InputStream in = getContentResolver().openInputStream(u)) { core.importRoster(in); }
            catch (Exception e) { e.printStackTrace(); err = "명단 엑셀로 읽을 수 없는 파일입니다. (" + e.getMessage() + ")"; }
            tell(err);
        } }.start();
    }

    private void tell(final String err) {
        runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript("imported(" + Core.q(err) + ")", null); } });
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
