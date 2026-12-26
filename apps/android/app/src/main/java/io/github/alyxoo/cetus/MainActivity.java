// The Android app: one activity that shows the game from the files inside of the app. The page gets no more rights than on the web.
package io.github.alyxoo.cetus;

import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.ComponentActivity;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends ComponentActivity {
  private static final String HOME = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/";
  private static final int LARGEST_TEXT = 130; // percent. The display of the game has no room for more

  private WebView web;
  private WebViewAssetLoader files;
  /** waits for the save file that the player chooses */
  private ValueCallback<Uri[]> onChosen;

  private final ActivityResultLauncher<Intent> chooser =
      registerForActivityResult(new StartActivityForResult(), this::handOver);

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    EdgeToEdge.enable(this);
    files =
        new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.night));
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true); // the voyages and the logbook are kept there
    settings.setAllowFileAccess(false);
    settings.setTextZoom(Math.min(settings.getTextZoom(), LARGEST_TEXT));
    web.setWebViewClient(new Page());
    web.setWebChromeClient(new Chooser());
    web.addJavascriptInterface(new App(), "app");
    setContentView(web);
    hideBars();
    getOnBackPressedDispatcher().addCallback(this, new Back());
    web.loadUrl(HOME + "index.html");
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideBars();
  }

  @Override
  protected void onPause() {
    web.onPause();
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
  }

  @Override
  protected void onDestroy() {
    web.destroy();
    super.onDestroy();
  }

  /** the picture fills the screen. A swipe from the edge brings the bars back for a moment */
  private void hideBars() {
    WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), web);
    bars.setSystemBarsBehavior(
        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    bars.hide(WindowInsetsCompat.Type.systemBars());
  }

  private void handOver(ActivityResult result) {
    if (onChosen == null) return;
    onChosen.onReceiveValue(
        WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData()));
    onChosen = null;
  }

  /** What the page may ask of the app, see src/play/host.js. It calls these on a thread of its own */
  private final class App {
    /**
     * Keeps one file in the downloads: the one from last time is written again, as long as it is there. Which one that is
     * goes together with everything else that the app knows, so whoever has lost the progress does not lose the file too.
     * If there is another file of this name, Android puts a number behind it. It only counts to 32 and then throws,
     * so the page tries another name when it hears false
     */
    @JavascriptInterface
    public boolean save(String name, String text) {
      SharedPreferences notes = getSharedPreferences("save", MODE_PRIVATE);
      String last = notes.getString("file", null);
      if (last != null && isThere(Uri.parse(last)) && write(Uri.parse(last), text)) return true;
      ContentResolver resolver = getContentResolver();
      ContentValues about = new ContentValues();
      about.put(MediaStore.Downloads.DISPLAY_NAME, name);
      about.put(MediaStore.Downloads.MIME_TYPE, "application/json");
      Uri file;
      try {
        file = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, about);
      } catch (IllegalStateException e) {
        return false;
      }
      if (file == null) return false;
      if (!write(file, text)) {
        resolver.delete(file, null, null);
        return false;
      }
      notes.edit().putString("file", file.toString()).apply();
      return true;
    }

    /** neither deleted nor in the bin, which a list of all downloads leaves out */
    private boolean isThere(Uri file) {
      Uri all = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
      String[] id = {file.getLastPathSegment()};
      try (Cursor found = getContentResolver().query(all, null, "_id=?", id, null)) {
        return found != null && found.getCount() > 0;
      }
    }

    /** "wt": nothing of a longer text from before stays behind this one */
    private boolean write(Uri file, String text) {
      try (OutputStream out = getContentResolver().openOutputStream(file, "wt")) {
        if (out == null) return false;
        out.write(text.getBytes(StandardCharsets.UTF_8));
        return true;
      } catch (IOException | SecurityException e) {
        return false;
      }
    }

    @JavascriptInterface
    public void keepAwake(boolean on) {
      runOnUiThread(
          () -> {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
          });
    }
  }

  /** the back button goes one step back in the menus or pauses the game. On the title it leaves the app */
  private final class Back extends OnBackPressedCallback {
    Back() {
      super(true);
    }

    @Override
    public void handleOnBackPressed() {
      web.evaluateJavascript(
          "window.goBack?.() ?? false",
          wentBack -> {
            if (!"true".equals(wentBack)) moveTaskToBack(true);
          });
    }
  }

  private final class Page extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      return files.shouldInterceptRequest(request.getUrl());
    }

    /** links lead to the browser, and the app never shows anything but the game */
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri address = request.getUrl();
      if (address.toString().startsWith(HOME)) return false;
      if ("https".equals(address.getScheme())) {
        try {
          startActivity(new Intent(Intent.ACTION_VIEW, address));
        } catch (ActivityNotFoundException e) {
          // there is no browser
        }
      }
      return true;
    }

    /** Android has taken away the memory of the page. What was reached is saved, so the title comes back */
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      ((ViewGroup) view.getParent()).removeView(view);
      recreate();
      return true;
    }
  }

  private final class Chooser extends WebChromeClient {
    @Override
    public boolean onShowFileChooser(
        WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
      if (onChosen != null) onChosen.onReceiveValue(null);
      onChosen = callback;
      try {
        chooser.launch(params.createIntent());
        return true;
      } catch (ActivityNotFoundException e) {
        onChosen = null;
        return false;
      }
    }
  }
}
