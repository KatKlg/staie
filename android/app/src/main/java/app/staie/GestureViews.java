package app.staie;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.*;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Date;
import org.json.JSONArray;
import org.json.JSONObject;

// Shared RemoteViews for the expanded shade and launcher. Only the small
// central strip changes frames, keeping both photos outside the flipbook.
final class GestureViews {
    private static final int[] BUTTONS = {R.id.gesture_0,R.id.gesture_1,R.id.gesture_2,
        R.id.gesture_3,R.id.gesture_4,R.id.gesture_5};
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;

    static JSONObject item(JSONObject p, String type) {
        JSONArray items = p.optJSONArray("gestures");
        if (items != null) for (int i=0; i<items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item != null && item.optString("type").equals(type)) return item;
        }
        return null;
    }

    static RemoteViews panel(Context c, JSONObject p) {
        return panel(c, p, R.layout.gesture_panel);
    }

    static RemoteViews panel(Context c, JSONObject p, int layout) {
        String pkg = c.getPackageName();
        RemoteViews view = new RemoteViews(pkg,layout);
        String room = p.optString("room");
        String uid = p.optString("uid");
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (!room.isEmpty()) open.putExtra("google.message_id","panel-" + p.optString("event"))
            .putExtra("kind","nudge").putExtra("recipientUid",uid).putExtra("roomId",room)
            .putExtra("activitySection","nudges").putExtra("activityId",p.optString("event"));
        view.setOnClickPendingIntent(R.id.panel_root, PendingIntent.getActivity(c,room.hashCode(),open,FLAGS));
        JSONArray items = p.optJSONArray("gestures");
        boolean ready = !room.isEmpty() && items != null && items.length() == BUTTONS.length;
        view.setViewVisibility(R.id.panel_actions, ready ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.panel_scene, ready ? View.VISIBLE : View.GONE);
        if (!ready) {
            view.removeAllViews(R.id.panel_motion);
            view.setImageViewBitmap(R.id.panel_me,null);
            view.setImageViewBitmap(R.id.panel_partner,null);
            view.setTextViewText(R.id.panel_log,"Open Staie to connect");
            return view;
        }
        String name = p.optString("name");
        view.setImageViewBitmap(R.id.panel_me,avatar(p.optString("mine"),p.optString("me"),0xFFAE91E1));
        view.setImageViewBitmap(R.id.panel_partner,avatar(p.optString("photo"),name,0xFF8EABE9));
        view.setContentDescription(R.id.panel_me,"You");
        view.setContentDescription(R.id.panel_partner,name);
        JSONObject gesture = item(p,p.optString("type"));
        boolean incoming = p.optBoolean("incoming");
        String log = gesture == null ? "Send a gesture to " + name :
            (incoming ? name + " " + gesture.optString("received") : "You " + gesture.optString("sent"))
            + " · " + android.text.format.DateFormat.getTimeFormat(c).format(new Date(p.optLong("at")));
        view.setTextViewText(R.id.panel_log,log);
        view.removeAllViews(R.id.panel_motion);
        for (int i=0; i<(gesture == null ? 1 : 16); i++) {
            RemoteViews child = new RemoteViews(pkg,R.layout.gesture_frame);
            child.setImageViewBitmap(R.id.panel_frame,frame(gesture,incoming,i));
            view.addView(R.id.panel_motion,child);
        }
        for (int i=0; i<BUTTONS.length; i++) {
            JSONObject action = items.optJSONObject(i);
            int button = BUTTONS[i];
            view.setTextViewText(button,action.optString("emoji"));
            view.setContentDescription(button,action.optString("label") + " · " + name);
            Intent send = new Intent(c,GestureReceiver.class).setAction("app.staie.gesture." + uid + "." + room + "." + i)
                .putExtra("room",room).putExtra("uid",uid).putExtra("type",action.optString("type"));
            view.setOnClickPendingIntent(button,PendingIntent.getBroadcast(c,i,send,FLAGS));
        }
        return view;
    }

    private static Bitmap avatar(String url, String name, int tint) {
        Bitmap image = NotificationAvatar.load(url);
        Bitmap bitmap = Bitmap.createBitmap(88,88,Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(tint);
        canvas.drawCircle(44,44,43,paint);
        paint.setColor(0xFF39304F);
        canvas.drawCircle(44,44,40,paint);
        if (image != null) canvas.drawBitmap(image,4,4,paint);
        else if (!name.isEmpty()) text(canvas,paint,name.substring(0,name.offsetByCodePoints(0,1)),44,44,34);
        return bitmap;
    }

    private static void text(Canvas c, Paint paint, String label, float x, float y, float size) {
        paint.setColor(0xFFF1EAFA);
        paint.setTextSize(size);
        paint.setTextAlign(Paint.Align.CENTER);
        c.drawText(label,x,y-(paint.ascent()+paint.descent())/2,paint);
    }

    private static Bitmap frame(JSONObject gesture, boolean incoming, int i) {
        Bitmap bitmap = Bitmap.createBitmap(150,68,Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(0xFFAE91E1);
        paint.setStrokeWidth(1.6f);
        paint.setStyle(Paint.Style.STROKE);
        paint.setPathEffect(new DashPathEffect(new float[]{4,5},0));
        Path arc = new Path();
        arc.moveTo(0,34);
        arc.quadTo(75,10,150,34);
        c.drawPath(arc,paint);
        if (gesture == null) return bitmap;
        float t = i < 6 || i > 13 ? .5f : (i-6)/7f;
        if (incoming) t = 1-t;
        float y = 34-48*t*(1-t);
        float x = 14+122*t;
        float pulse = (float)Math.sin(i*Math.PI/4);
        String type = gesture.optString("type");
        if (type.equals("wave")) y += 6*pulse;
        else if (type.equals("thinking") || type.equals("miss")) y -= 3*pulse;
        float size = type.equals("love") ? 23+3*pulse : 22+1.5f*pulse;
        int color = gesture.optInt("color",0xFFAE91E1);
        paint.reset();
        paint.setAntiAlias(true);
        paint.setShader(new RadialGradient(x,y,28,0x99000000 | (color & 0xFFFFFF),Color.TRANSPARENT,Shader.TileMode.CLAMP));
        c.drawCircle(x,y,28,paint);
        paint.setShader(null);
        text(c,paint,gesture.optString("emoji"),x,y,size);
        return bitmap;
    }
}
