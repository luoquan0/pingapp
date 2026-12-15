package io.github.luoquan0.pingapp;

import android.app.Activity;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import java.util.regex.*;

public class MainActivity extends Activity {
    private WebView page;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);
    private static final Pattern RTT = Pattern.compile("time[=<]\\s*([0-9.]+)");
    private static final Pattern TTL = Pattern.compile("(?:ttl|hlim)=(\\d+)");

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        page = new WebView(this);
        android.widget.FrameLayout safeArea = new android.widget.FrameLayout(this);
        safeArea.addView(page);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            safeArea.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(safeArea);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) { return true; }
        });
        page.addJavascriptInterface(new Bridge(), "Native");
        page.loadUrl("file:///android_asset/index.html");
    }

    private String lookup(InetAddress addr) throws Exception {
        if (addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || addr.isAnyLocalAddress() || addr.isMulticastAddress() ||
            (addr instanceof Inet6Address && (addr.getAddress()[0] & 254) == 252) || addr.getHostAddress().matches("100\\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\\..*")) return "本地或保留地址";
        HttpURLConnection conn = (HttpURLConnection)new URL("https://ipwho.is/" + addr.getHostAddress() + "?lang=zh-CN").openConnection();
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(5000);
        try (BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"))) {
            StringBuilder text = new StringBuilder();
            for (String line; (line=in.readLine())!=null;) text.append(line);
            JSONObject data = new JSONObject(text.toString());
            if (!data.optBoolean("success")) return "暂无归属地";
            JSONObject net = data.getJSONObject("connection");
            return data.optString("country") + " " + data.optString("city") + " · " + net.optString("isp") + " · AS" + net.optString("asn");
        } finally { conn.disconnect(); }
    }

    private void ping(InetAddress addr, JSONObject result) throws Exception {
        String cmd = addr instanceof Inet6Address ? "/system/bin/ping6" : "/system/bin/ping";
        Process proc = new ProcessBuilder(cmd, "-n", "-c", "1", "-W", "2", addr.getHostAddress()).redirectErrorStream(true).start();
        try {
            if (!proc.waitFor(4, TimeUnit.SECONDS)) return;
            BufferedReader reader = new BufferedReader(new InputStreamReader(proc.getInputStream()));
            for (String line; (line=reader.readLine())!=null;) {
                Matcher time = RTT.matcher(line), ttl = TTL.matcher(line);
                if (time.find()) result.put("ms",Double.parseDouble(time.group(1)));
                if (ttl.find()) result.put("ttl",ttl.group(1));
            }
            if (proc.exitValue()>1) result.put("error","系统无法执行 Ping");
        } finally { proc.destroyForcibly(); }
    }

    public class Bridge {
        @JavascriptInterface public void request(int id, String target, String action) {
            pool.execute(() -> {
                JSONObject data = new JSONObject();
                String error = "地址无效或解析失败";
                try {
                    if (target.isEmpty() || target.length()>253 || !target.matches("[A-Za-z0-9.:_-]+")) throw new UnknownHostException();
                    InetAddress address = InetAddress.getByName(target);
                    data.put("ip",address.getHostAddress());
                    if (action.equals("lookup")) {
                        error="归属地服务暂不可用";
                        data.put("info",lookup(address));
                    } else if (action.equals("ping")) {
                        error="系统不支持该 Ping 命令";
                        ping(address,data);
                    }
                } catch (Exception e) { try { data.put("error",error); } catch (Exception ignored) {} }
                runOnUiThread(() -> {
                    if (!isDestroyed()) page.evaluateJavascript("window.reply("+id+","+data+")",null);
                });
            });
        }
    }
    @Override protected void onStop() {
        page.evaluateJavascript("window.stopTest?.()",null);
        super.onStop();
    }
    @Override protected void onDestroy() {
        pool.shutdownNow();
        page.destroy();
        super.onDestroy();
    }
}
