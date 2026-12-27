package africa.livestocktrace.farm;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Shows the screens, which are files inside the app, and answers what they ask of the phone. */
public final class MainActivity extends Activity {
  /** An address that exists only inside the app. Nothing is loaded from the internet. */
  private static final String HOST = "farm.livestocktrace.invalid", HOME = "https://" + HOST + "/index.html", SITE = "https://livestocktrace.netlify.app/";
  private static final int CAMERA = 1, PHOTO = 2;
  private final ExecutorService work = Executors.newFixedThreadPool(3);
  private Core core;
  private WebView web;
  private PermissionRequest camera;
  private ValueCallback<Uri[]> photo;
  private ConnectivityManager.NetworkCallback watcher;

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    core = Core.get(this);
    FrameLayout frame = new FrameLayout(this);
    frame.setBackgroundColor(getColor(R.color.band));
    // Android 15 draws the app under the status bar and the keyboard, so leave room for them.
    frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
      @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
        if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; }
        v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom()); return i.consumeSystemWindowInsets();
      }
    });
    setContentView(frame);
    show(frame);
    watcher = new ConnectivityManager.NetworkCallback() {
      @Override public void onAvailable(Network n) { tell("online"); }
      @Override public void onLost(Network n) { tell("offline"); }
    };
    connections().registerDefaultNetworkCallback(watcher);
    if (core.waiting()) SendJob.ask(this);
  }

  private void show(final FrameLayout frame) {
    web = new WebView(this);
    web.setBackgroundColor(Color.WHITE);
    frame.removeAllViews();
    frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMediaPlaybackRequiresUserGesture(false); s.setGeolocationEnabled(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return file(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (HOST.equals(r.getUrl().getHost())) return false; outside(r.getUrl().toString()); return true; }
      // If Android closes the page to save memory, open it again. The records are not kept in the page.
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { frame.removeView(v); v.destroy(); show(frame); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        if (!HOST.equals(r.getOrigin().getHost()) || r.getResources().length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0])) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
        else { if (camera != null) camera.deny(); camera = r; requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA); }
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> then, FileChooserParams p) {
        if (photo != null) photo.onReceiveValue(null);
        photo = then;
        try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PHOTO); } catch (ActivityNotFoundException e) { photo = null; return false; }
        return true;
      }
    });
    web.addJavascriptInterface(new Phone(), "Phone");
    web.loadUrl(HOME);
  }

  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    if (code != CAMERA || camera == null) return;
    if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) camera.grant(camera.getResources()); else camera.deny();
    camera = null;
  }
  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code != PHOTO || photo == null) return;
    photo.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] {data.getData()} : null); photo = null;
  }

  /** The app's own files. Anything else is refused, so the screens cannot reach the internet. */
  private WebResourceResponse file(Uri u) {
    String path = u.getPath() == null ? "" : u.getPath().substring(Math.min(1, u.getPath().length()));
    Map<String, String> head = new HashMap<>(); head.put("Cache-Control", "no-store");
    if (HOST.equals(u.getHost()) && !path.contains("..")) try {
      String end = path.substring(path.lastIndexOf('.') + 1), type = "html".equals(end) ? "text/html" : "js".equals(end) ? "text/javascript" : "css".equals(end) ? "text/css" : "svg".equals(end) ? "image/svg+xml" : "woff2".equals(end) ? "font/woff2" : "application/octet-stream";
      return new WebResourceResponse(type, "woff2".equals(end) ? null : "utf-8", 200, "OK", head, getAssets().open(path));
    } catch (IOException e) { /* not one of ours */ }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", head, new ByteArrayInputStream(new byte[0]));
  }

  private void outside(String url) { if (url.startsWith(SITE)) try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { /* no browser */ } }
  private ConnectivityManager connections() { return (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE); }
  private void inPage(final String script) { runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(script, null); } }); }
  private void tell(String event) { inPage("window.phoneSays && phoneSays(" + JSONObject.quote(event) + ")"); }

  @Override protected void onResume() { super.onResume(); tell("back"); }
  @Override public void onBackPressed() {
    web.evaluateJavascript("window.goBack ? goBack() : false", new ValueCallback<String>() { @Override public void onReceiveValue(String used) { if (!"true".equals(used)) moveTaskToBack(true); } });
  }
  @Override protected void onDestroy() { connections().unregisterNetworkCallback(watcher); work.shutdown(); web.destroy(); web = null; super.onDestroy(); }

  /** What the screens may ask. Only the app's own files are ever shown, so nothing else can call this. */
  private final class Phone {
    private String safe(Answers.Task t) { return Answers.safe(t); }
    @JavascriptInterface public boolean online() { NetworkCapabilities c = connections().getNetworkCapabilities(connections().getActiveNetwork()); return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET); }
    @JavascriptInterface public String state() { return safe(new Answers.Task() { @Override public String go() throws Exception { return core.state(); } }); }
    @JavascriptInterface public String cached(final String path) { return safe(new Answers.Task() { @Override public String go() throws Exception { String u = core.user(); return u == null ? null : core.cached(u, path); } }); }
    @JavascriptInterface public String record(final String type, final String title, final String at, final String org, final String role, final String d) {
      return safe(new Answers.Task() { @Override public String go() throws Exception { String id = core.record(type, title, at, org, role, d); SendJob.ask(MainActivity.this); return JSONObject.quote(id); } });
    }
    @JavascriptInterface public void choose(String user) { core.choose(user.isEmpty() ? null : user); }
    @JavascriptInterface public void seen(String id) { core.seen(id); }
    @JavascriptInterface public void open(String url) { outside(url); }
    @JavascriptInterface public void print() {
      runOnUiThread(new Runnable() { @Override public void run() { ((PrintManager) getSystemService(PRINT_SERVICE)).print("LivestockTrace label", web.createPrintDocumentAdapter("LivestockTrace label"), new PrintAttributes.Builder().build()); } });
    }
    /** Work that needs the internet runs apart from the screen and answers later. */
    @JavascriptInterface public void start(final int n, final String what, final String a, final String b) {
      work.execute(new Runnable() { @Override public void run() { inPage("phoneDone(" + n + "," + safe(new Answers.Task() { @Override public String go() throws Exception { return online(what, a, b); } }) + ")"); } });
    }
    private String online(String what, String a, String b) throws Exception { return Answers.perform(core, what, a, b); }
  }
}
