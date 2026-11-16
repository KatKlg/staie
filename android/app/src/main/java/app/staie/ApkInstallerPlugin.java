package app.staie;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * In-app APK self-update: downloads the new package with the system
 * DownloadManager (no stale installer files in the user's Downloads) and
 * hands it to the package installer. The one-time "allow installs from
 * staie" prompt is Android's sideload consent; after that it's one tap.
 */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    private static final String APK_NAME = "staie-update.apk";

    private long downloadId = -1;
    private PluginCall pendingCall = null;
    private String lastDownloadedUrl = null;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("Missing url");
            return;
        }
        if (pendingCall != null) {
            call.reject("An install is already in progress");
            return;
        }

        Context ctx = getContext();
        File dest = new File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_NAME);

        // Same URL already on disk (e.g. the installer was dismissed for the
        // unknown-sources consent detour): skip the download entirely.
        if (dest.exists() && url.equals(lastDownloadedUrl)) {
            launchInstaller(dest);
            call.resolve();
            return;
        }

        pendingCall = call;
        lastDownloadedUrl = url;
        if (dest.exists()) dest.delete();

        DownloadManager dm = ctx.getSystemService(DownloadManager.class);
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
            .setTitle("staie update")
            .setDescription("Downloading the latest staie…")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
            .setDestinationInExternalFilesDir(ctx, Environment.DIRECTORY_DOWNLOADS, APK_NAME);
        downloadId = dm.enqueue(request);

        pollProgress(dm);
        awaitCompletion(ctx, dm, dest);
    }

    private void pollProgress(DownloadManager dm) {
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (downloadId < 0) return;
                DownloadManager.Query query = new DownloadManager.Query().setFilterById(downloadId);
                try (Cursor cursor = dm.query(query)) {
                    if (cursor == null || !cursor.moveToFirst()) return;
                    long received = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    if (total > 0) {
                        JSObject progress = new JSObject();
                        progress.put("received", received);
                        progress.put("total", total);
                        notifyListeners("progress", progress);
                    }
                    if (status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_RUNNING) {
                        handler.postDelayed(this, 500);
                    }
                }
            }
        }, 500);
    }

    private void awaitCompletion(Context ctx, DownloadManager dm, File dest) {
        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != downloadId) return;
                ctx.unregisterReceiver(this);
                PluginCall call = pendingCall;
                pendingCall = null;
                downloadId = -1;
                if (call == null) return;

                DownloadManager.Query query = new DownloadManager.Query().setFilterById(intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1));
                try (Cursor cursor = dm.query(query)) {
                    if (cursor != null && cursor.moveToFirst()
                        && cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) == DownloadManager.STATUS_SUCCESSFUL) {
                        launchInstaller(dest);
                        call.resolve();
                    } else {
                        call.reject("Download failed");
                    }
                }
            }
        };
        // System broadcast — only the OS can send it, so exporting is safe.
        ContextCompat.registerReceiver(
            ctx, receiver,
            new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_EXPORTED);
    }

    private void launchInstaller(File apk) {
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
    }
}
