package app.staie;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Renders staie notifications from FCM data messages.
 *
 * We render ourselves (instead of letting the FCM SDK auto-render a
 * notification payload) so every banner gets the coloured large icon
 * (dark bubble + 's') next to the tinted status-bar glyph — the SDK's
 * auto-render can't set a custom large icon.
 *
 * Replaces the plugin's MessagingService in the manifest, so it forwards
 * everything the plugin forwards to keep the JS listeners working.
 */
public class StaieMessagingService extends FirebaseMessagingService {

    // Must match PUSH_CHANNELS in src/lib/pushNotifications.js
    private static final String CHANNEL_MESSAGES = "staie_messages_v2";
    private static final String CHANNEL_EXCHANGE = "staie_exchange_v2";
    private static final String CHANNEL_CAPSULES = "staie_capsules_v2";
    private static final String CHANNEL_CALLS = "staie_calls";
    private static final String CHANNEL_REMINDERS = "staie_reminders";
    private static final String CHANNEL_SYSTEM = "staie_system";
    private static final int ACCENT = 0xFF9A7EF4;

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        PushNotificationsPlugin.sendRemoteMessage(remoteMessage);

        // App open: Firestore listeners refresh the UI and play the in-app
        // chime — a system banner on top would double up.
        if (MainActivity.inForeground) return;

        Map<String, String> data = remoteMessage.getData();
        String title = data.get("title");
        String body = data.get("body");
        if ((title == null || title.isEmpty()) && (body == null || body.isEmpty())) return;

        ensureChannels();

        Intent intent = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.drawable.ic_notification_large);

        String spaceId = data.get("spaceId");
        if (spaceId == null) spaceId = "";
        String channelId = channelFor(data.get("kind"));

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setLargeIcon(largeIcon)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(contentIntent);
        if (CHANNEL_MESSAGES.equals(channelId)) {
            builder.setCategory(NotificationCompat.CATEGORY_MESSAGE);
        }

        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        // A new banner for the same room/type replaces the old one instead
        // of stacking — matches how the in-app feed condenses per room.
        int notificationId = (channelId + "|" + spaceId).hashCode();
        NotificationManagerCompat.from(this).notify(notificationId, builder.build());
    }

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }

    private static String channelFor(String kind) {
        if ("exchange".equals(kind)) return CHANNEL_EXCHANGE;
        if ("capsule".equals(kind)) return CHANNEL_CAPSULES;
        if ("call".equals(kind)) return CHANNEL_CALLS;
        if ("reminder".equals(kind)) return CHANNEL_REMINDERS;
        if ("system".equals(kind)) return CHANNEL_SYSTEM;
        return CHANNEL_MESSAGES;
    }

    // Channels are also created from JS at app start; creating them here too
    // covers the cold-start case, where FCM wakes the process without ever
    // running the WebView. Channel creation is idempotent.
    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        manager.createNotificationChannel(channel(CHANNEL_MESSAGES, "Messages", "New messages", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(channel(CHANNEL_EXCHANGE, "The Exchange", "New asks and completions", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(channel(CHANNEL_CAPSULES, "Time Capsules", "Sealed time capsules", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(channel(CHANNEL_CALLS, "Calls", "Incoming voice and video calls", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(channel(CHANNEL_REMINDERS, "Reminders", "Gentle nudges about unanswered moments", NotificationManager.IMPORTANCE_DEFAULT));
        manager.createNotificationChannel(channel(CHANNEL_SYSTEM, "System", "Account and pairing events", NotificationManager.IMPORTANCE_DEFAULT));
    }

    private static NotificationChannel channel(String id, String name, String description, int importance) {
        NotificationChannel channel = new NotificationChannel(id, name, importance);
        channel.setDescription(description);
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setLightColor(ACCENT);
        channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        return channel;
    }
}
