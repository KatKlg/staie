package app.staie;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Process;
import android.provider.OpenableColumns;
import android.text.Html;
import android.text.Spanned;
import android.text.style.URLSpan;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.UUID;

/** Receives Android shares. Only keep references during this activity's
 * lifetime. The source app grants temporary access to the selected items. */
@CapacitorPlugin(name = "IncomingShare")
public class IncomingSharePlugin extends Plugin {
    private final ArrayDeque<Share> pending = new ArrayDeque<>();

    // MARK: - Delivery before and after the web view has started
    // BridgeActivity sends the initial intent here too. A listener is just
    // a wake-up signal; current() never consumes an unconfirmed share.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (!Intent.ACTION_SEND.equals(intent.getAction())
            && !Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) return;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Share share = new Share();
        try {
            share.collect(intent);
        } catch (RuntimeException malformed) {
            share.invalid = true;
        }
        synchronized (pending) {
            pending.add(share);
        }
        if (getActivity().getIntent() == intent) {
            getActivity().setIntent(new Intent(getActivity(), MainActivity.class).setAction(Intent.ACTION_MAIN));
        }
        notifyListeners("available", new JSObject());
    }

    @PluginMethod
    public void current(PluginCall call) {
        Share share;
        synchronized (pending) {
            share = pending.peek();
        }
        JSObject result = new JSObject();
        if (share != null) {
            result.put("id", share.id);
            result.put("text", android.text.TextUtils.join("\n", share.text));
            JSArray files = new JSArray();
            try {
                for (Uri uri : share.streams) files.put(describe(uri, share.type));
            } catch (RuntimeException unavailable) {
                result.put("unavailable", true);
            }
            if (share.invalid || (files.length() == 0 && share.text.isEmpty())) result.put("unavailable", true);
            result.put("files", files);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void finish(PluginCall call) {
        synchronized (pending) {
            if (!pending.isEmpty() && pending.peek().id.equals(call.getString("id"))) pending.remove();
        }
        call.resolve();
    }

    // MARK: - Only expose granted media, never arbitrary local paths
    private JSObject describe(Uri uri, String fallbackType) {
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) || uri.getAuthority() == null
            || uri.getAuthority().endsWith(getContext().getPackageName() + ".fileprovider")
            || getContext().checkUriPermission(uri, Process.myPid(), Process.myUid(),
                Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) {
            throw new SecurityException();
        }
        ContentResolver resolver = getContext().getContentResolver();
        String type = resolver.getType(uri);
        if (type == null || type.equals("application/octet-stream")) type = fallbackType;
        if (type == null || !type.toLowerCase(Locale.ROOT).matches("(image|video|audio)/[a-z0-9.+_-]+")) {
            throw new IllegalArgumentException();
        }
        JSObject file = new JSObject();
        file.put("uri", uri.toString());
        file.put("type", type.toLowerCase(Locale.ROOT));
        String[] columns = { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        try (Cursor cursor = resolver.query(uri, columns, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int name = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int size = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (name >= 0 && !cursor.isNull(name)) file.put("name", cursor.getString(name));
                if (size >= 0 && !cursor.isNull(size)) file.put("size", cursor.getLong(size));
            }
        } catch (RuntimeException ignored) {
            // Some providers support only opening the stream.
        }
        return file;
    }

    private static final class Share {
        final String id = UUID.randomUUID().toString();
        final LinkedHashSet<String> text = new LinkedHashSet<>();
        final LinkedHashSet<Uri> streams = new LinkedHashSet<>();
        boolean invalid;
        String type;

        void addText(CharSequence value) {
            if (value == null) return;
            String line = value.toString().trim();
            if (!line.isEmpty()) text.add(line);
        }

        void collectValue(Object value) {
            if (value instanceof Uri uri) {
                if ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme())) addText(uri.toString());
                else streams.add(uri);
            } else if (value instanceof CharSequence line) addText(line);
            else if (value instanceof Collection<?> values) {
                for (Object item : values) {
                    if (item instanceof Uri || item instanceof CharSequence) collectValue(item);
                }
            }
        }

        @SuppressWarnings("deprecation")
        void collect(Intent intent) {
            type = intent.getType();
            if (intent.getExtras() != null) {
                collectValue(intent.getExtras().get(Intent.EXTRA_TEXT));
                collectValue(intent.getExtras().get(Intent.EXTRA_STREAM));
            }
            ClipData clip = intent.getClipData();
            if (clip != null) {
                for (int i = 0; i < clip.getItemCount(); i++) {
                    ClipData.Item item = clip.getItemAt(i);
                    addText(item.getText());
                    collectValue(item.getUri());
                }
            }
            String html = intent.getStringExtra(Intent.EXTRA_HTML_TEXT);
            if (text.isEmpty() && html != null) {
                Spanned plain = Html.fromHtml(html, Html.FROM_HTML_MODE_COMPACT);
                addText(plain);
                for (URLSpan link : plain.getSpans(0, plain.length(), URLSpan.class)) {
                    String target = link.getURL();
                    if (target.startsWith("https://") || target.startsWith("http://")) addText(target);
                }
            }
            if (text.isEmpty() && streams.isEmpty()) addText(intent.getStringExtra(Intent.EXTRA_SUBJECT));
        }
    }
}
