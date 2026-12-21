package app.staie;

import android.app.NotificationManager;
import android.content.Context;
import android.widget.*;
import android.view.View;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.google.firebase.messaging.RemoteMessage;
import org.json.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.Map;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class GesturePanelTest {
    @Test public void widgetAndExpandedGestureUseSamePanel() throws Exception {
        var test = InstrumentationRegistry.getInstrumentation();
        Context c = test.getTargetContext();
        JSONObject previous = GesturePanelPlugin.read(c);
        JSONArray actions = new JSONArray();
        for (String emoji : new String[]{"👋","🤗","💭","🌙","💋","🤍"}) {
            actions.put(new JSONObject().put("type",emoji).put("emoji",emoji).put("label",emoji).put("received","sent a gesture"));
        }
        JSONObject p = new JSONObject().put("uid","me").put("partner","you").put("room","me_you")
            .put("me","Rin").put("name","Jstel").put("gestures",actions);
        try {
            GesturePanelPlugin.save(c,p);
            assertNull(GesturePanelPlugin.event(c,"other","me","you","🤍","bad",1,true));
            class Service extends StaieMessagingService { Service() { attachBaseContext(c); } }
            MainActivity.inForeground = false;
            new Service().onMessageReceived(new RemoteMessage.Builder("test").setMessageId("panel")
                .setData(Map.of("kind","nudge","activitySection","nudges","roomId","me_you","gestureType","🤍",
                    "activityId","gesture","recipientUid","me","senderUid","you","title","Jstel sent a heart")).build());
            var manager = c.getSystemService(NotificationManager.class);
            var active = manager.getActiveNotifications();
            assertTrue(java.util.Arrays.stream(active).anyMatch(n -> n.getId()==GesturePanelPlugin.notificationId(p)));
            RemoteViews views = GestureViews.panel(c,GesturePanelPlugin.read(c));
            test.runOnMainSync(() -> {
                View root = views.apply(c,new FrameLayout(c));
                assertEquals(16, ((ViewFlipper)root.findViewById(R.id.panel_motion)).getChildCount());
                assertTrue(((TextView)root.findViewById(R.id.panel_log)).getText().toString().contains("Jstel"));
                assertTrue(root.findViewById(R.id.gesture_5).hasOnClickListeners());
            });
        } finally { GesturePanelPlugin.save(c,previous); }
    }
}
