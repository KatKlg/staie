package app.staie;

import android.content.Context;
import android.app.NotificationManager;
import android.util.AtomicFile;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

// Only the selected pair, their six gestures and the latest event leave the
// WebView. Keep this account-bound snapshot out of Android cloud backups.
@CapacitorPlugin(name = "GesturePanel")
public class GesturePanelPlugin extends Plugin {
    private static AtomicFile file(Context c) {
        return new AtomicFile(new File(c.getNoBackupFilesDir(), "gesture-panel.json"));
    }

    static synchronized JSONObject read(Context c) {
        try { return new JSONObject(new String(file(c).readFully(), StandardCharsets.UTF_8)); }
        catch (Exception missing) { return new JSONObject(); }
    }

    static boolean same(JSONObject a, JSONObject b) {
        return a.optString("uid").equals(b.optString("uid")) && a.optString("partner").equals(b.optString("partner"));
    }

    static int notificationId(JSONObject p) {
        return ("staie.gesture." + p.optString("room")).hashCode();
    }

    static synchronized void save(Context c, JSONObject next) throws Exception {
        AtomicFile file = file(c);
        JSONObject old = read(c);
        if (!same(old, next)) {
            c.getSystemService(NotificationManager.class).cancel(notificationId(old));
            file.delete();
        } else if (old.optLong("at") > next.optLong("at")) {
            for (String key : new String[]{"at","type","incoming","event"}) next.put(key, old.opt(key));
        }
        if (next.optString("uid").isEmpty()) return;
        FileOutputStream stream = file.startWrite();
        try {
            stream.write(next.toString().getBytes(StandardCharsets.UTF_8));
            file.finishWrite(stream);
        } catch (Exception failure) {
            file.failWrite(stream);
            throw failure;
        }
    }

    @PluginMethod
    public void select(PluginCall call) {
        try {
            if (!same(read(getContext()), call.getData())) {
                save(getContext(), new JSONObject());
                GestureWidget.refresh(getContext());
            }
            call.resolve();
        } catch (Exception error) { call.reject("Gesture panel unavailable"); }
    }

    @PluginMethod
    public void sync(PluginCall call) {
        try {
            save(getContext(), call.getData());
            GestureWidget.refresh(getContext());
            call.resolve();
        } catch (Exception error) { call.reject("Gesture panel unavailable"); }
    }

    static synchronized JSONObject event(Context c, String room, String user, String partner,
            String type, String id, long at, boolean incoming) throws Exception {
        JSONObject p = read(c);
        if (!p.optString("room").equals(room) || !p.optString("uid").equals(user)
            || !p.optString("partner").equals(partner) || at < p.optLong("at")
            || GestureViews.item(p, type) == null) return null;
        p.put("type", type).put("at", at).put("incoming", incoming).put("event", id);
        save(c, p);
        return p;
    }
}
