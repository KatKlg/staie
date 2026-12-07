package app.staie;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import androidx.core.app.RemoteInput;
import androidx.core.content.ContextCompat;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class NotificationDeliveryTest {
    @Test
    public void summaryOpensTheMessageAndDirectReplyDoesNotLaunchTheApp() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        if (Build.VERSION.SDK_INT >= 33) {
            InstrumentationRegistry.getInstrumentation().getUiAutomation()
                .grantRuntimePermission(context.getPackageName(), Manifest.permission.POST_NOTIFICATIONS);
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        MainActivity.inForeground = false;
        String messageId = UUID.randomUUID().toString();
        AtomicReference<String> delivered = new AtomicReference<>();
        class FixtureService extends StaieMessagingService {
            FixtureService() { attachBaseContext(context); }

            @Override
            void acknowledgeDelivery(String ticket) {
                delivered.set(ticket);
            }
        }
        StaieMessagingService service = new FixtureService();
        service.onMessageReceived(new RemoteMessage.Builder("fixture")
            .setMessageId(messageId)
            .setData(Map.of(
                "kind", "message", "title", "Test message", "body", "A notification",
                "roomId", "notification-test-room", "spaceId", "photos", "threadId", "test-thread",
                "turnId", "test-turn", "replyTicket", "test-ticket"
            )).build());
        assertEquals("test-ticket", delivered.get());

        StatusBarNotification child = awaitMessage(manager, messageId, true);
        assertNotNull(child);
        Notification summary = null;
        for (StatusBarNotification item : manager.getActiveNotifications()) {
            if ((item.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0
                && child.getNotification().getGroup().equals(item.getNotification().getGroup())) {
                summary = item.getNotification();
            }
        }
        assertNotNull(summary);
        assertEquals(child.getNotification().contentIntent, summary.contentIntent);

        CountDownLatch sent = new CountDownLatch(1);
        AtomicReference<String> sentText = new AtomicReference<>();
        QuickReplyReceiver receiver = new QuickReplyReceiver() {
            @Override
            boolean sendReply(String ticket, String text) {
                sentText.set(ticket + ":" + text);
                sent.countDown();
                return true;
            }
        };
        String action = context.getPackageName() + ".TEST_REPLY";
        ContextCompat.registerReceiver(context, receiver, new IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED);
        try {
            Intent intent = new Intent(action)
                .setPackage(context.getPackageName())
                .putExtra("notificationId", child.getId())
                .putExtra("google.message_id", messageId)
                .putExtra("replyTicket", "test-ticket");
            RemoteInput input = new RemoteInput.Builder(QuickReplyReceiver.KEY_REPLY_TEXT).build();
            Bundle text = new Bundle();
            text.putCharSequence(QuickReplyReceiver.KEY_REPLY_TEXT, "  A direct reply  ");
            RemoteInput.addResultsToIntent(new RemoteInput[] { input }, intent, text);
            context.sendBroadcast(intent);
            assertTrue(sent.await(5, TimeUnit.SECONDS));
            assertEquals("test-ticket:A direct reply", sentText.get());
            assertEquals(null, awaitMessage(manager, messageId, false));
            assertFalse(MainActivity.inForeground);
        } finally {
            context.unregisterReceiver(receiver);
            manager.cancel(child.getId());
        }
    }

    private StatusBarNotification awaitMessage(NotificationManager manager, String id, boolean present) {
        long deadline = SystemClock.elapsedRealtime() + 4000;
        StatusBarNotification found;
        do {
            found = null;
            for (StatusBarNotification item : manager.getActiveNotifications()) {
                if (id.equals(item.getNotification().extras.getString(StaieMessagingService.EXTRA_MESSAGE_ID))) {
                    found = item;
                    break;
                }
            }
            if ((found != null) == present) return found;
            SystemClock.sleep(30);
        } while (SystemClock.elapsedRealtime() < deadline);
        return found;
    }
}
