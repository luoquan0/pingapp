package io.github.luoquan0.pingapp;

import android.app.*;
import android.content.Intent;
import android.os.*;
import java.net.InetAddress;
import java.util.concurrent.*;
import org.json.*;

public final class PingService extends Service {
    private static final String CHANNEL = "ping_session";
    private static final int ID = 42;
    static volatile String snapshot = "";
    private final ExecutorService workers = Executors.newFixedThreadPool(3);
    private final Handler main = new Handler(Looper.getMainLooper());
    private final JSONArray rows = new JSONArray();
    private PowerManager.WakeLock lock;
    private String a, b, session;
    private int rounds;
    private boolean active;

    @Override public IBinder onBind(Intent intent) { return null; }

    private Notification notice(String status) {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Intent stop = new Intent(this, PingService.class).setAction("stop");
        Notification.Builder note = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
            .setContentTitle("Ping · " + a + (b.isEmpty() ? "" : " / " + b))
            .setContentText(status).setOngoing(true).setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE))
            .addAction(new Notification.Action.Builder(null,"停止检测",PendingIntent.getService(this,1,stop,PendingIntent.FLAG_IMMUTABLE)).build());
        if (Build.VERSION.SDK_INT >= 31) note.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return note.build();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent==null || "stop".equals(intent.getAction())) {
            finish("");
            return START_NOT_STICKY;
        }
        if (active) return START_NOT_STICKY;
        a=intent.getStringExtra("a"); b=intent.getStringExtra("b"); session=intent.getStringExtra("session");
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL,"后台 Ping",NotificationManager.IMPORTANCE_LOW));
        startForeground(ID,notice("正在解析地址…"));
        active=true;
        lock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"PingApp:Session");
        lock.acquire();
        publish("");
        workers.execute(this::monitor);
        return START_NOT_STICKY;
    }

    private JSONObject probe(InetAddress target) throws Exception {
        JSONObject data=new JSONObject();
        MainActivity.ping(target,data);
        if (data.has("error")) throw new IllegalStateException();
        return data;
    }

    private void monitor() {
        try {
            InetAddress first=InetAddress.getByName(a);
            InetAddress second=b.isEmpty()?null:InetAddress.getByName(b);
            while (!workers.isShutdown()) {
                long start=SystemClock.elapsedRealtime();
                Future<JSONObject> one=workers.submit(()->probe(first));
                JSONObject right=second==null?new JSONObject():probe(second);
                JSONObject left=one.get();
                main.post(()->record(left,right));
                Thread.sleep(Math.max(0,1000-(SystemClock.elapsedRealtime()-start)));
            }
        } catch (Exception e) {
            if (!workers.isShutdown()) main.post(()->finish(e instanceof java.net.UnknownHostException ? "地址解析失败" : "系统无法执行 Ping"));
        }
    }

    private String value(JSONObject data) {
        return data.has("ms") ? data.optString("ms")+" ms" : "超时";
    }

    private void record(JSONObject left, JSONObject right) {
        if (!active) return;
        try {
            rows.put(new JSONObject().put("n",++rounds).put("a",left.opt("ms")==null?JSONObject.NULL:left.opt("ms"))
                .put("b",right.opt("ms")==null?JSONObject.NULL:right.opt("ms")).put("ttl",left.opt("ttl")));
            if (rows.length()>24) rows.remove(0);
            publish("");
            String detail=b.isEmpty()?value(left):"A "+value(left)+" · B "+value(right);
            getSystemService(NotificationManager.class).notify(ID,notice("第 "+rounds+" 轮 · "+detail));
        } catch (JSONException e) { finish("无法读取回复"); }
    }

    private void publish(String error) {
        try {
            snapshot=new JSONObject().put("session",session).put("active",active).put("a",a).put("b",b)
                .put("rows",rows).put("error",error).toString();
        } catch (JSONException ignored) {}
    }

    private void finish(String error) {
        if (active) {
            active=false;
            publish(error);
        }
        workers.shutdownNow();
        if (lock!=null && lock.isHeld()) lock.release();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onDestroy() {
        if (active) finish("");
        super.onDestroy();
    }
}
