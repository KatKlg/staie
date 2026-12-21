package app.staie;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.drawable.IconCompat;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import org.json.JSONObject;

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
    private static final String CHANNEL_CALLS = "staie_calls_v2"; // v2: long ringtone sound (channels freeze after creation)
    private static final String CHANNEL_REMINDERS = "staie_reminders";
    private static final String CHANNEL_SYSTEM = "staie_system";
    private static final int ACCENT = 0xFF9A7EF4;
    // Message notifications bundle under one shade entry, one child per room.
    private static final String GROUP_MESSAGES = "staie_messages_group";
    private static final int GROUP_SUMMARY_ID = 910001;
    static final String EXTRA_MESSAGE_ID = "staieNotificationMessageId";
    // Initial-avatar background colors for senders without an available photo.
    private static final int[] AVATAR_COLORS = {
        0xFF9A7EF4, 0xFF6C8CFF, 0xFF4FB6A6, 0xFFE08AA8, 0xFFE0A85C,
    };

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        PushNotificationsPlugin.sendRemoteMessage(remoteMessage);
        Map<String, String> data = remoteMessage.getData();
        try {
            showNotification(remoteMessage, data);
        } finally {
            String ticket = data.get("replyTicket");
            if ("message".equals(data.get("kind")) && ticket != null && !ticket.isEmpty()) acknowledgeDelivery(ticket);
        }
    }

    void acknowledgeDelivery(String ticket) {
        try {
            NotificationDeliveryClient.post(new JSONObject().put("ticket", ticket).put("action", "delivered"));
        } catch (Exception error) {
            Log.w("StaieDelivery", "Delivery acknowledgment could not reach Staie", error);
        }
    }

    private void showNotification(RemoteMessage remoteMessage, Map<String, String> data) {
        JSONObject panel = null;
        if ("nudge".equals(data.get("kind")) && "nudges".equals(data.get("activitySection"))
                && data.containsKey("gestureType")) {
            try {
                panel = GesturePanelPlugin.event(this, data.get("roomId"), data.get("recipientUid"),
                    data.get("senderUid"), data.get("gestureType"), data.get("activityId"),
                    remoteMessage.getSentTime() > 0 ? remoteMessage.getSentTime() : System.currentTimeMillis(), true);
                if (panel != null) GestureWidget.refresh(this);
            } catch (Exception ignored) { /* The ordinary notification remains available. */ }
        }
        // App open: Firestore listeners refresh the UI and play the in-app
        // chime — a system banner on top would double up.
        if (MainActivity.inForeground) return;

        String title = data.get("title");
        String body = data.get("body");
        if ((title == null || title.isEmpty()) && (body == null || body.isEmpty())) return;

        ensureChannels();

        String spaceId = data.get("spaceId");
        if (spaceId == null) spaceId = "";
        String channelId = channelFor(data.get("kind"));
        boolean isMessage = "message".equals(data.get("kind"));
        // A new banner for the same room/type replaces the old one instead
        // of stacking — matches how the in-app feed condenses per room.
        String roomId = data.get("roomId");
        String notificationKey = channelId + "|" + spaceId;
        if (roomId != null && !roomId.isEmpty()) notificationKey += "|" + roomId;
        if (!isMessage) {
            for (String key : new String[] { "activityEventId", "exchangeId", "capsuleId", "callId", "requestId" }) {
                String event = data.get(key);
                if (event != null && !event.isEmpty()) {
                    notificationKey += "|" + event;
                    break;
                }
            }
        }
        int notificationId = panel == null ? notificationKey.hashCode() : GesturePanelPlugin.notificationId(panel);

        String messageId = remoteMessage.getMessageId();
        Intent intent = launchIntent(data, messageId, null);
        PendingIntent contentIntent = PendingIntent.getActivity(
            this, notificationId, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.drawable.ic_notification_large);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setLargeIcon(largeIcon)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(contentIntent);
        if (panel != null) {
            try {
                builder.setCustomBigContentView(GestureViews.panel(this,panel))
                    .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                    .setContentText("Expand to send one back")
                    .setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
            } catch (RuntimeException ignored) { /* Keep the tap-through fallback. */ }
        } else if (isMessage) {
            builder.getExtras().putString(EXTRA_MESSAGE_ID, intent.getStringExtra("google.message_id"));
            builder.setCategory(NotificationCompat.CATEGORY_MESSAGE);
            applyMessagingStyle(builder, data, notificationId);
            addReplyAction(builder, data, intent.getStringExtra("google.message_id"), notificationId);
        } else if (CHANNEL_CALLS.equals(channelId) && "missed_call".equals(data.get("kind"))) {
            builder.setCategory(NotificationCompat.CATEGORY_MISSED_CALL);
        } else if (CHANNEL_CALLS.equals(channelId) && "call".equals(data.get("kind"))) {
            // Incoming call: Messenger-style full-screen UI over the lock
            // screen plus Answer/Decline actions. The actions launch
            // MainActivity with an `action` extra; the JS layer receives it
            // through pushNotificationActionPerformed like any other tap.
            // setTimeoutAfter covers the ring window so a stale "incoming
            // call" banner can't outlive the call itself.
            builder.setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setOngoing(true)
                .setTimeoutAfter(65000)
                .setFullScreenIntent(contentIntent, true)
                .addAction(0, "Decline", actionIntent(data, messageId, "decline", notificationId * 2 + 1))
                .addAction(0, "Answer", actionIntent(data, messageId, "answer", notificationId * 2 + 2));
        }

        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        NotificationManagerCompat.from(this).notify(notificationId, builder.build());
        if (isMessage) refreshMessageSummary(this, notificationId, contentIntent);
    }

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }

    // Accumulates messages per room in a MessagingStyle (like Messenger's
    // chat bubbles) instead of replacing the previous banner's text. The
    // previous style is recovered from the active notification, so the
    // conversation survives process death.
    private void applyMessagingStyle(NotificationCompat.Builder builder, Map<String, String> data, int notificationId) {
        String senderName = data.get("sender");
        if (senderName == null || senderName.isEmpty()) senderName = data.get("title");
        String body = data.get("body");
        if (body == null) body = "";

        NotificationCompat.MessagingStyle style = existingStyle(notificationId);
        if (style == null) {
            style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("You").build());
        }
        Bitmap photo = NotificationAvatar.load(data.get("senderPhotoURL"));
        Person.Builder sender = new Person.Builder().setName(senderName).setKey(data.get("senderUid"));
        if (photo != null) sender.setIcon(IconCompat.createWithBitmap(photo));
        style.addMessage(body, System.currentTimeMillis(), sender.build());
        String room = data.get("room");
        if (room != null && !room.isEmpty()) style.setConversationTitle(room);
        builder.setStyle(style);
        builder.setLargeIcon(photo != null ? photo : initialAvatar(senderName));
        builder.setGroup(GROUP_MESSAGES);
    }

    static void refreshMessageSummary(Context context, int changedId, PendingIntent postedMessage) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        int count = postedMessage == null ? 0 : 1;
        StatusBarNotification latest = null;
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            if (item.getId() == changedId || item.getId() == GROUP_SUMMARY_ID
                || !GROUP_MESSAGES.equals(item.getNotification().getGroup())) continue;
            count++;
            if (latest == null || item.getPostTime() > latest.getPostTime()) latest = item;
        }
        PendingIntent target = postedMessage != null ? postedMessage : latest == null ? null : latest.getNotification().contentIntent;
        if (target == null) {
            manager.cancel(GROUP_SUMMARY_ID);
            return;
        }
        manager.notify(GROUP_SUMMARY_ID, new NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ACCENT)
            .setGroup(GROUP_MESSAGES)
            .setGroupSummary(true)
            .setNumber(count)
            .setContentIntent(target)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .build());
    }

    // Keep the reply ticket in the private broadcast, away from tap intents.
    private void addReplyAction(NotificationCompat.Builder builder, Map<String, String> data, String messageId, int notificationId) {
        Intent reply = new Intent(this, QuickReplyReceiver.class)
            .setAction(QuickReplyReceiver.ACTION_QUICK_REPLY)
            .putExtra("notificationId", notificationId)
            .putExtra("google.message_id", messageId != null ? messageId : java.util.UUID.randomUUID().toString());
        for (Map.Entry<String, String> entry : data.entrySet()) {
            reply.putExtra(entry.getKey(), entry.getValue());
        }
        // RemoteInput writes into the PendingIntent — it must be mutable.
        PendingIntent replyPending = PendingIntent.getBroadcast(
            this, notificationId * 2 + 3, reply,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        RemoteInput input = new RemoteInput.Builder(QuickReplyReceiver.KEY_REPLY_TEXT)
            .setLabel("Reply…")
            .build();
        builder.addAction(
            new NotificationCompat.Action.Builder(0, "Reply", replyPending)
                .addRemoteInput(input)
                .build());
    }

    private NotificationCompat.MessagingStyle existingStyle(int notificationId) {
        if (Build.VERSION.SDK_INT < 23) return null;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return null;
        try {
            for (StatusBarNotification sbn : manager.getActiveNotifications()) {
                if (sbn.getId() == notificationId) {
                    return NotificationCompat.MessagingStyle
                        .extractMessagingStyleFromNotification(sbn.getNotification());
                }
            }
        } catch (SecurityException ignored) {
            // Some OEMs guard getActiveNotifications; fall back to a fresh style.
        }
        return null;
    }

    private Bitmap initialAvatar(String name) {
        int size = 128;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);

        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        int idx = name == null ? 0 : Math.floorMod(name.hashCode(), AVATAR_COLORS.length);
        bg.setColor(AVATAR_COLORS[idx]);
        canvas.drawCircle(size / 2f, size / 2f, size / 2f, bg);

        Paint fg = new Paint(Paint.ANTI_ALIAS_FLAG);
        fg.setColor(Color.WHITE);
        fg.setTypeface(Typeface.DEFAULT_BOLD);
        fg.setTextSize(size * 0.45f);
        fg.setTextAlign(Paint.Align.CENTER);
        String initial = (name == null || name.isEmpty()) ? "?" : name.substring(0, 1).toUpperCase();
        float y = size / 2f - (fg.descent() + fg.ascent()) / 2f;
        canvas.drawText(initial, size / 2f, y, fg);
        return bitmap;
    }

    // Launch intent carrying the whole payload so the Capacitor plugin routes
    // the tap to the JS deep-link handler — it only treats the intent as a
    // notification tap when it carries google.message_id. `action` marks
    // button taps (answer/decline); plain content taps pass null.
    private Intent launchIntent(Map<String, String> data, String messageId, String action) {
        Intent intent = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra("google.message_id", messageId != null ? messageId : java.util.UUID.randomUUID().toString());
        for (Map.Entry<String, String> entry : data.entrySet()) {
            if (!"senderPhotoURL".equals(entry.getKey()) && !"replyTicket".equals(entry.getKey())) {
                intent.putExtra(entry.getKey(), entry.getValue());
            }
        }
        if (action != null) intent.putExtra("action", action);
        return intent;
    }

    private PendingIntent actionIntent(Map<String, String> data, String messageId, String action, int requestCode) {
        return PendingIntent.getActivity(
            this, requestCode, launchIntent(data, messageId, action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String channelFor(String kind) {
        if ("exchange".equals(kind)) return CHANNEL_EXCHANGE;
        if ("capsule".equals(kind)) return CHANNEL_CAPSULES;
        if ("call".equals(kind) || "missed_call".equals(kind)) return CHANNEL_CALLS;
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
        manager.createNotificationChannel(callsChannel());
        manager.createNotificationChannel(channel(CHANNEL_REMINDERS, "Reminders", "Gentle nudges about unanswered moments", NotificationManager.IMPORTANCE_DEFAULT));
        manager.createNotificationChannel(channel(CHANNEL_SYSTEM, "System", "Account and pairing events", NotificationManager.IMPORTANCE_DEFAULT));
    }

    // Incoming calls ring like a call: long ringtone on the ringtone audio
    // stream, not a one-blip notification sound.
    private NotificationChannel callsChannel() {
        if (Build.VERSION.SDK_INT < 26) return null;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_CALLS, "Calls", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Incoming voice and video calls");
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setLightColor(ACCENT);
        channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        channel.setSound(
            android.net.Uri.parse("android.resource://" + getPackageName() + "/raw/staie_ringtone"),
            new android.media.AudioAttributes.Builder()
                .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .build());
        return channel;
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
