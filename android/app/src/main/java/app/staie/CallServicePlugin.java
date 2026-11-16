package app.staie;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * JS bridge for the call foreground service. `callActive` doubles as the
 * signal MainActivity reads to auto-enter picture-in-picture on home press.
 */
@CapacitorPlugin(name = "CallService")
public class CallServicePlugin extends Plugin {

    static volatile boolean callActive = false;
    private static CallServicePlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    /** MainActivity reports PiP transitions so the WebView can swap layouts. */
    static void setPipMode(boolean active) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("active", active);
        instance.notifyListeners("pipMode", data);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String name = call.getString("name");
        boolean video = Boolean.TRUE.equals(call.getBoolean("video"));
        CallForegroundService.start(getContext(), name, video);
        callActive = true;
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        CallForegroundService.stop(getContext());
        callActive = false;
        call.resolve();
    }
}
