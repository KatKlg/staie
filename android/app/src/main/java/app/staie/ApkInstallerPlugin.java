package app.staie;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    private static final String APK_NAME = "staie-update.apk";
    private static final long POLL_INTERVAL_MS = 500;
    private static final long STALL_TIMEOUT_MS = 45_000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable poll = this::pollDownload;
    private PluginCall pendingCall;
    private DownloadManager downloads;
    private long downloadId = -1;
    private File destination;
    private String downloadedUrl;
    private long lastReceived;
    private long lastProgressAt;

    @PluginMethod
    public void install(PluginCall call) {
        handler.post(() -> startDownload(call));
    }

    private void startDownload(PluginCall call) {
        String url = call.getString("url");
        Uri source = url == null ? null : Uri.parse(url);
        if (source == null || !"https".equals(source.getScheme()) || source.getHost() == null) {
            call.reject("The update URL is unavailable.");
            return;
        }
        if (pendingCall != null) {
            call.reject("An update download is already running.");
            return;
        }

        Context context = getContext();
        File directory = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (directory == null) {
            call.reject("Android could not access the update folder.");
            return;
        }
        destination = new File(directory, APK_NAME);
        if (url.equals(downloadedUrl) && destination.isFile()) {
            openInstaller(call);
            return;
        }
        downloadedUrl = null;
        if (destination.exists() && !destination.delete()) {
            call.reject("Android could not replace the previous download.");
            return;
        }

        downloads = context.getSystemService(DownloadManager.class);
        if (downloads == null) {
            call.reject("Android downloads are unavailable.");
            return;
        }

        pendingCall = call;
        lastReceived = 0;
        lastProgressAt = SystemClock.elapsedRealtime();
        try {
            DownloadManager.Request request = new DownloadManager.Request(source)
                .setTitle("Staie update")
                .setDescription("Downloading the latest Staie version")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, APK_NAME);
            downloadId = downloads.enqueue(request);
            handler.post(poll);
        } catch (RuntimeException error) {
            fail("Android could not start the download.", "DOWNLOAD_START_FAILED", error);
        }
    }

    private void pollDownload() {
        if (pendingCall == null) return;

        // Query through terminal states too. The promise must settle even if
        // Android's download-complete notification arrives before we can observe it.
        try (Cursor cursor = downloads.query(new DownloadManager.Query().setFilterById(downloadId))) {
            if (cursor == null || !cursor.moveToFirst()) {
                fail("Android no longer has this download.", "DOWNLOAD_MISSING", null);
                return;
            }
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            if (status == DownloadManager.STATUS_SUCCESSFUL) {
                PluginCall call = pendingCall;
                downloadedUrl = call.getString("url");
                clearTransfer();
                openInstaller(call);
                return;
            }
            if (status == DownloadManager.STATUS_FAILED) {
                fail("Android couldn’t download the update.", "DOWNLOAD_FAILED", null);
                return;
            }

            long received = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            long now = SystemClock.elapsedRealtime();
            if (received > lastReceived) {
                lastReceived = received;
                lastProgressAt = now;
            }
            if (now - lastProgressAt >= STALL_TIMEOUT_MS) {
                fail("The download stopped responding.", "DOWNLOAD_STALLED", null);
                return;
            }

            JSObject progress = new JSObject();
            progress.put("received", received);
            progress.put("total", total);
            progress.put("paused", status == DownloadManager.STATUS_PAUSED);
            notifyListeners("progress", progress);
            handler.postDelayed(poll, POLL_INTERVAL_MS);
        } catch (RuntimeException error) {
            fail("Android could not check the download.", "DOWNLOAD_QUERY_FAILED", error);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        handler.post(() -> {
            if (pendingCall != null) fail("Download canceled.", "DOWNLOAD_CANCELED", null);
            call.resolve();
        });
    }

    private void fail(String message, String code, RuntimeException error) {
        PluginCall call = pendingCall;
        if (call == null) return;
        long id = downloadId;
        clearTransfer();
        if (id >= 0) {
            try {
                downloads.remove(id);
            } catch (RuntimeException ignored) {
                // Still finish the request when Android has removed the download.
            }
        }
        call.reject(message, code, error);
    }

    private void clearTransfer() {
        handler.removeCallbacks(poll);
        downloadId = -1;
        pendingCall = null;
    }

    private void openInstaller(PluginCall call) {
        try {
            Context context = getContext();
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", destination);
            Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("Android could not open the installer.", "INSTALLER_UNAVAILABLE", error);
        }
    }

    @Override
    protected void handleOnDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (pendingCall != null) fail("Download interrupted.", "DOWNLOAD_INTERRUPTED", null);
    }
}
