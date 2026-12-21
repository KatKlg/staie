package app.staie;

import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity {

    /** True while the app is visible — StaieMessagingService uses this to
     *  skip system banners when the in-app chime/feed already handles it. */
    public static volatile boolean inForeground = false;

    private static final String PREFS = "staie_prefs";
    private static final String KEY_BATTERY_ASKED = "battery_optimization_asked";
    private static final long STARTUP_TIMEOUT_MS = 8000;
    private static boolean batteryPromptQueued = false;
    private boolean startupFrameReady = false;

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long startupDeadline = SystemClock.uptimeMillis() + STARTUP_TIMEOUT_MS;
        splash.setKeepOnScreenCondition(() -> !startupFrameReady && SystemClock.uptimeMillis() < startupDeadline);
        registerPlugin(CallServicePlugin.class);
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(SystemSettingsPlugin.class);
        registerPlugin(GalleryPlugin.class);
        registerPlugin(IncomingSharePlugin.class);
        registerPlugin(GesturePanelPlugin.class);
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        View decor = getWindow().getDecorView();
        decor.post(() -> decor.setBackgroundColor(getColor(R.color.startup_background)));
        splash.setOnExitAnimationListener(provider -> provider.getView().animate()
            .alpha(0).setDuration(160).withEndAction(provider::remove).start());
        waitForStartupFrame(webView, startupDeadline);

        // staie's UI is dark by design. The WebView's automatic darkening
        // (DayNight device theme) inverts bright elements — white toggle
        // tracks turned black, knobs went gray — so disable it.
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            android.webkit.WebSettings settings = webView.getSettings();
            if (androidx.webkit.WebViewFeature.isFeatureSupported(
                    androidx.webkit.WebViewFeature.ALGORITHMIC_DARKENING)) {
                androidx.webkit.WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false);
            } else {
                settings.setForceDark(android.webkit.WebSettings.FORCE_DARK_OFF);
            }
        }
    }

    private void waitForStartupFrame(WebView webView, long deadline) {
        if (isFinishing() || isDestroyed() || SystemClock.uptimeMillis() >= deadline) return;
        View window = getWindow().getDecorView();
        if (webView.getWidth() == 0 || webView.getHeight() == 0) {
            webView.postDelayed(() -> waitForStartupFrame(webView, deadline), 50);
            return;
        }
        int[] windowOrigin = new int[2];
        int[] webOrigin = new int[2];
        window.getLocationOnScreen(windowOrigin);
        webView.getLocationOnScreen(webOrigin);
        float density = getResources().getDisplayMetrics().density;
        float shiftX = (windowOrigin[0] - webOrigin[0] + (window.getWidth() - webView.getWidth()) / 2f) / density;
        float shiftY = (windowOrigin[1] - webOrigin[1] + (window.getHeight() - webView.getHeight()) / 2f) / density;
        // The system centers its wordmark in the whole window. Older WebViews
        // lay out inside the bars, so center the first web frame at the same point.
        String check = String.format(Locale.US, """
                (() => {
                  const root = document.getElementById('root');
                  const startup = document.getElementById('staie-startup');
                  if (startup) {
                    const wordmark = startup.querySelector('img');
                    const brandSource = wordmark?.dataset.brandSrc;
                    if (brandSource) {
                      startup.setAttribute('data-native-brand', '');
                      if (wordmark.getAttribute('src') !== brandSource) wordmark.setAttribute('src', brandSource);
                    }
                    startup.style.setProperty('--startup-shift-x', '%.3fpx');
                    startup.style.setProperty('--startup-shift-y', '%.3fpx');
                    if (wordmark?.complete && wordmark.naturalWidth) {
                      startup.setAttribute('data-native-aligned', '');
                      return true;
                    }
                    if (brandSource) return false;
                  }
                  const logo = root?.querySelector('img[alt="staie"]');
                  return Boolean(root?.firstElementChild && (!logo || (logo.complete && logo.naturalWidth)));
                })()
                """, shiftX, shiftY);
        webView.evaluateJavascript(check, result -> {
            if (!"true".equals(result)) {
                webView.postDelayed(() -> waitForStartupFrame(webView, deadline), 50);
                return;
            }
            webView.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                @Override public void onComplete(long requestId) {
                    startupFrameReady = true;
                    webView.invalidate();
                }
            });
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        inForeground = true;
        maybeAskBatteryExemption();
    }

    // Home press during a call floats the call into picture-in-picture
    // instead of suspending it (Messenger-style). Portrait aspect, matching
    // the call UI — without it the window follows the screen and squishes
    // both cameras into a landscape strip.
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (CallServicePlugin.callActive
            && android.os.Build.VERSION.SDK_INT >= 26) {
            try {
                android.app.PictureInPictureParams params =
                    new android.app.PictureInPictureParams.Builder()
                        .setAspectRatio(new android.util.Rational(9, 16))
                        .build();
                enterPictureInPictureMode(params);
            } catch (IllegalStateException e) {
                // Device/emulator without PiP support — the foreground
                // service keeps the call alive regardless.
            }
        }
    }

    // The WebView shows a pared-down partner-only view while floating.
    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode,
                                              android.content.res.Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        CallServicePlugin.setPipMode(isInPictureInPictureMode);
    }

    @Override
    public void onPause() {
        super.onPause();
        inForeground = false;
    }

    // Messaging apps live and die by background delivery: OEM battery savers
    // delay FCM and stall incoming calls. Ask once per install, a few seconds
    // after launch, and never nag again.
    private void maybeAskBatteryExemption() {
        if (batteryPromptQueued) return;
        batteryPromptQueued = true;

        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_BATTERY_ASKED, false)) return;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm == null || pm.isIgnoringBatteryOptimizations(getPackageName())) return;

        getWindow().getDecorView().postDelayed(() -> {
            if (isFinishing() || isDestroyed()) return;
            prefs.edit().putBoolean(KEY_BATTERY_ASKED, true).apply();
            new AlertDialog.Builder(this)
                .setTitle("Let staie ring in the background")
                .setMessage("Your phone may put staie to sleep and delay incoming calls and messages. Allow background activity so nothing arrives late.")
                .setPositiveButton("Allow", (dialog, which) -> {
                    try {
                        startActivity(new Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName())));
                    } catch (Exception e) {
                        startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                    }
                })
                .setNegativeButton("Not now", null)
                .show();
        }, 4000);
    }
}
