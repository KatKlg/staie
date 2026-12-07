package app.staie;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Shader;
import android.media.ThumbnailUtils;
import android.util.LruCache;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import javax.net.ssl.HttpsURLConnection;

final class NotificationAvatar {
    private static final int SIZE = 80;
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int WAIT_MS = 1800;
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(24);
    private static final ExecutorService DOWNLOADS = Executors.newSingleThreadExecutor();

    private NotificationAvatar() {}

    static Bitmap load(String photoUrl) {
        if (photoUrl == null || photoUrl.isEmpty()) return null;
        Bitmap cached = CACHE.get(photoUrl);
        if (cached != null) return cached;

        // A slow image must never hold the message beyond FCM's short window.
        Future<Bitmap> download = DOWNLOADS.submit(() -> download(photoUrl));
        try {
            Bitmap avatar = download.get(WAIT_MS, TimeUnit.MILLISECONDS);
            if (avatar != null) CACHE.put(photoUrl, avatar);
            return avatar;
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return null;
        } catch (ExecutionException | TimeoutException ignored) {
            return null;
        } finally {
            download.cancel(true);
        }
    }

    private static Bitmap download(String photoUrl) throws IOException {
        URL url = new URL(photoUrl);
        if (!"https".equals(url.getProtocol()) || !"firebasestorage.googleapis.com".equals(url.getHost())) return null;

        HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
        connection.setConnectTimeout(WAIT_MS);
        connection.setReadTimeout(WAIT_MS);
        connection.setInstanceFollowRedirects(false);
        try {
            if (connection.getResponseCode() != 200 || connection.getContentLength() > MAX_BYTES) return null;
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (Thread.currentThread().isInterrupted() || output.size() + count > MAX_BYTES) return null;
                    output.write(buffer, 0, count);
                }
                return decode(output.toByteArray());
            }
        } finally {
            connection.disconnect();
        }
    }

    private static Bitmap decode(byte[] bytes) {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (options.outWidth <= 0 || options.outHeight <= 0) return null;
        options.inJustDecodeBounds = false;
        options.inSampleSize = 1;
        while (Math.max(options.outWidth, options.outHeight) / options.inSampleSize > SIZE * 4) {
            options.inSampleSize *= 2;
        }
        Bitmap source = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (source == null) return null;
        Bitmap square = ThumbnailUtils.extractThumbnail(source, SIZE, SIZE, ThumbnailUtils.OPTIONS_RECYCLE_INPUT);
        Bitmap round = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new BitmapShader(square, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(round).drawCircle(SIZE / 2f, SIZE / 2f, SIZE / 2f, paint);
        square.recycle();
        return round;
    }
}
