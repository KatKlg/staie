package app.staie;

import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

// An immutable action identifies a pair and an emoji, never the ticket.
// Recheck the selected account even for an old PendingIntent.
public class GestureReceiver extends BroadcastReceiver {
    private static final AtomicBoolean sending = new AtomicBoolean();
    @Override public void onReceive(Context c, Intent intent) {
        if (c.getSystemService(KeyguardManager.class).isDeviceLocked()) {
            Toast.makeText(c, "Unlock to send a gesture", Toast.LENGTH_SHORT).show();
            return;
        }
        if (!sending.compareAndSet(false,true)) return;
        PendingResult result = goAsync();
        new Thread(() -> {
            try {
                JSONObject p = GesturePanelPlugin.read(c);
                String type = intent.getStringExtra("type");
                String room = intent.getStringExtra("room");
                String uid = intent.getStringExtra("uid");
                if (!p.optString("room").equals(room) || !p.optString("uid").equals(uid)
                        || GestureViews.item(p,type) == null) return;
                String id = UUID.randomUUID().toString();
                JSONObject data = new JSONObject().put("action","gesture").put("ticket",p.getString("ticket"))
                    .put("id",id).put("type",type);
                if (!NotificationDeliveryClient.post(data)) throw new IllegalStateException();
                JSONObject updated = GesturePanelPlugin.event(c,room,uid,p.getString("partner"),type,id,System.currentTimeMillis(),false);
                if (updated != null) {
                    c.getSystemService(NotificationManager.class).cancel(GesturePanelPlugin.notificationId(p));
                    GestureWidget.refresh(c);
                }
            } catch (Exception failure) {
                new Handler(Looper.getMainLooper()).post(() -> Toast.makeText(c,
                    "Couldn’t send. Open Staie to reconnect.", Toast.LENGTH_SHORT).show());
            } finally { sending.set(false); result.finish(); }
        }, "staie-gesture").start();
    }
}
