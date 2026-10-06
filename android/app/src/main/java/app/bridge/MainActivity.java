package app.bridge;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** True while the app is visible — StaieMessagingService uses this to
     *  skip system banners when the in-app chime/feed already handles it. */
    public static volatile boolean inForeground = false;

    @Override
    public void onResume() {
        super.onResume();
        inForeground = true;
    }

    @Override
    public void onPause() {
        super.onPause();
        inForeground = false;
    }
}
