package app.staie;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.TimeZone;
import org.json.JSONObject;

public class QuickReplyReceiver extends BroadcastReceiver {

    public static final String ACTION_QUICK_REPLY = "app.staie.QUICK_REPLY";
    public static final String KEY_REPLY_TEXT = "quick_reply";
    private static final String REPLY_URL = "https://europe-west1-getstaie.cloudfunctions.net/replyToNotification";

    @Override
    public void onReceive(Context context, Intent intent) {
        Bundle results = RemoteInput.getResultsFromIntent(intent);
        CharSequence typed = results != null ? results.getCharSequence(KEY_REPLY_TEXT) : null;
        String text = typed != null ? typed.toString().trim() : "";

        if (text.isEmpty()) return;
        String ticket = intent.getStringExtra("replyTicket");
        if (ticket == null || ticket.isEmpty()) {
            openLegacyReply(context, intent, text);
            return;
        }

        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                boolean sent = sendReply(ticket, text);
                updateNotification(context, intent, sent);
            } catch (Exception error) {
                Log.w("StaieQuickReply", "Notification reply did not complete", error);
                updateNotification(context, intent, false);
            } finally {
                pending.finish();
            }
        }, "staie-notification-reply").start();
    }

    boolean sendReply(String ticket, String text) throws Exception {
        TimeZone zone = TimeZone.getDefault();
        JSONObject data = new JSONObject()
            .put("ticket", ticket)
            .put("text", text)
            .put("timeZone", zone.getID())
            .put("offset", zone.getOffset(System.currentTimeMillis()) / 60000);
        byte[] body = data.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection connection = (HttpURLConnection) new URL(REPLY_URL).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(3500);
            connection.setReadTimeout(4500);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(body.length);
            try (OutputStream stream = connection.getOutputStream()) {
                stream.write(body);
            }
            return connection.getResponseCode() == HttpURLConnection.HTTP_OK;
        } finally {
            connection.disconnect();
        }
    }

    private void updateNotification(Context context, Intent intent, boolean sent) {
        int id = intent.getIntExtra("notificationId", 0);
        String messageId = intent.getStringExtra("google.message_id");
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null || messageId == null) return;
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            Notification notification = item.getNotification();
            if (item.getId() != id || !messageId.equals(notification.extras.getString(StaieMessagingService.EXTRA_MESSAGE_ID))) continue;
            if (sent) {
                NotificationManagerCompat.from(context).cancel(id);
                StaieMessagingService.refreshMessageSummary(context, id, null);
            } else {
                Notification retry = Notification.Builder.recoverBuilder(context, notification)
                    .setRemoteInputHistory(new CharSequence[] { "Reply couldn’t send. Try again." })
                    .setOnlyAlertOnce(true)
                    .build();
                manager.notify(id, retry);
            }
            return;
        }
    }

    private void openLegacyReply(Context context, Intent intent, String text) {
        Intent launch = new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        // Forward the original payload extras (kind, spaceId, threadId,
        // google.message_id, …) so the plugin routes this like any tap.
        Bundle extras = intent.getExtras();
        if (extras != null) {
            for (String key : extras.keySet()) {
                Object value = extras.get(key);
                if (value instanceof String) launch.putExtra(key, (String) value);
            }
        }
        launch.putExtra("action", "reply");
        launch.putExtra("replyText", text);
        context.startActivity(launch);
    }
}
