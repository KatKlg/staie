package app.staie;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

/**
 * Keeps mic (and camera) capture alive when the user leaves the app mid-call.
 * Android mutes backgrounded apps that hold only a plain notification — the
 * foreground service is what actually protects the audio path. Its persistent
 * notification doubles as the "tap to return to the call" entry point.
 */
public class CallForegroundService extends Service {

    static final int NOTIFICATION_ID = 42001;
    static final String CHANNEL_ID = "staie_call_ongoing";
    private static final int ACCENT = 0xFF9A7EF4;

    public static void start(android.content.Context context, String remoteName, boolean video) {
        Intent intent = new Intent(context, CallForegroundService.class)
            .putExtra("remoteName", remoteName)
            .putExtra("video", video);
        context.startForegroundService(intent);
    }

    public static void stop(android.content.Context context) {
        context.stopService(new Intent(context, CallForegroundService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String name = intent != null ? intent.getStringExtra("remoteName") : null;
        boolean video = intent != null && intent.getBooleanExtra("video", false);
        Notification notification = buildNotification(name, video);
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, foregroundType());
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        return START_STICKY;
    }

    private Notification buildNotification(String remoteName, boolean video) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Call in progress", NotificationManager.IMPORTANCE_LOW);
                channel.setDescription("Shown while a call is active");
                channel.enableVibration(false);
                channel.enableLights(false);
                manager.createNotificationChannel(channel);
            }
        }

        Intent launch = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(
            this, NOTIFICATION_ID, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ACCENT)
            .setContentTitle((video ? "Video" : "Voice") + " call with " + (remoteName != null ? remoteName : "your person"))
            .setContentText("Tap to return to the call")
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setContentIntent(content)
            .build();
    }

    private int foregroundType() {
        if (Build.VERSION.SDK_INT >= 29) {
            return ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                | ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
        }
        return 0;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
