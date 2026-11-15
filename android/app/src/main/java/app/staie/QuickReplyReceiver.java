package app.staie;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;

/**
 * Receives the text typed into a notification's inline Reply action.
 *
 * The actual send happens in the WebView (the bridge store owns message
 * writes), so the receiver flattens the reply into launch-intent extras —
 * the same pipeline a notification tap uses, with action="reply" and the
 * text under replyText. Opens the app on the conversation as confirmation.
 */
public class QuickReplyReceiver extends BroadcastReceiver {

    public static final String ACTION_QUICK_REPLY = "app.staie.QUICK_REPLY";
    public static final String KEY_REPLY_TEXT = "quick_reply";

    @Override
    public void onReceive(Context context, Intent intent) {
        Bundle results = RemoteInput.getResultsFromIntent(intent);
        CharSequence typed = results != null ? results.getCharSequence(KEY_REPLY_TEXT) : null;
        String text = typed != null ? typed.toString().trim() : "";

        // Dismiss the notification either way — an empty reply means the user
        // backed out, and reopening it would just re-prompt.
        int notificationId = intent.getIntExtra("notificationId", 0);
        if (notificationId != 0) {
            NotificationManagerCompat.from(context).cancel(notificationId);
        }
        if (text.isEmpty()) return;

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
