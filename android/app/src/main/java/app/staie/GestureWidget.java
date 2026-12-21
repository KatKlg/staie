package app.staie;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;

// Event-driven refreshes only. The launcher runs the animation locally.
public class GestureWidget extends AppWidgetProvider {
    static synchronized void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName widget = new ComponentName(context, GestureWidget.class);
        if (manager.getAppWidgetIds(widget).length == 0) return;
        try {
            manager.updateAppWidget(widget, GestureViews.panel(context, GesturePanelPlugin.read(context)));
        } catch (RuntimeException error) {
            android.util.Log.w("StaieWidget", "Could not draw the gesture panel", error);
        }
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        PendingResult result = goAsync();
        new Thread(() -> {
            try { refresh(context); } finally { result.finish(); }
        }, "staie-widget").start();
    }
}
