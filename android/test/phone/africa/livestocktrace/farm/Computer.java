package africa.livestocktrace.farm;
import com.sun.net.httpserver.*; import java.io.*; import java.net.*; import java.nio.charset.StandardCharsets; import java.nio.file.*; import java.security.*; import java.security.interfaces.ECPublicKey; import java.util.*; import javax.crypto.*; import javax.crypto.spec.*; import org.json.*;
/** Runs the app's real Core.java on a computer, behind a small local web server, so that a browser can show the real screens. Not part of the app.
 *  Arguments: folder for the database, folder of the built screens, address of the service, port. */
public class Computer {
  static class TestVault implements Vault { final Map<String, PrivateKey> keys = new HashMap<>(); final SecretKeySpec k; TestVault() { byte[] b = new byte[16]; new SecureRandom().nextBytes(b); k = new SecretKeySpec(b, "AES"); }
    public byte[] seal(byte[] p) throws Exception { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(1, k); byte[] iv = c.getIV(), e = c.doFinal(p), o = new byte[12 + e.length]; System.arraycopy(iv, 0, o, 0, 12); System.arraycopy(e, 0, o, 12, e.length); return o; }
    public byte[] open(byte[] s) throws Exception { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(2, k, new GCMParameterSpec(128, s, 0, 12)); return c.doFinal(s, 12, s.length - 12); }
    public byte[] newKey(String n) throws Exception { KeyPairGenerator g = KeyPairGenerator.getInstance("EC"); g.initialize(new java.security.spec.ECGenParameterSpec("secp256r1")); KeyPair p = g.generateKeyPair(); keys.put(n, p.getPrivate()); byte[] o = new byte[64]; PhoneVault.put(((ECPublicKey) p.getPublic()).getW().getAffineX(), o, 0); PhoneVault.put(((ECPublicKey) p.getPublic()).getW().getAffineY(), o, 32); return o; }
    public boolean hasKey(String n) { return keys.containsKey(n); } public void drop(String n) { keys.remove(n); }
    public byte[] sign(String n, byte[] t) throws Exception { Signature s = Signature.getInstance("SHA256withECDSA"); s.initSign(keys.get(n)); s.update(t); return s.sign(); } }
  static Core core;
  static String safe(Answers.Task t) { return Answers.safe(t); }
  static String answer(String what, JSONArray a) throws Exception {
    switch (what) {
      case "state": return safe(() -> core.state()); case "cached": return safe(() -> core.user() == null ? null : core.cached(core.user(), a.getString(0)));
      case "record": return safe(() -> JSONObject.quote(core.record(a.getString(0), a.getString(1), a.getString(2), a.getString(3), a.getString(4), a.getString(5))));
      case "choose": core.choose(a.getString(0).isEmpty() ? null : a.getString(0)); return "null"; case "seen": core.seen(a.getString(0)); return "null";
      case "start": return safe(() -> Answers.perform(core, a.getString(0), a.getString(1), a.getString(2)));
      case "job": return "" + core.syncWaiting(); case "skip": android.os.SystemClock.skip += a.getLong(0); return "null"; case "restart": android.provider.Settings.boot++; return "null";
      default: throw new IOException(what); }
  }
  public static void main(String[] v) throws Exception {
    core = new Core(new android.content.Context(v[0]), new TestVault(), v[2]); HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(v[3])), 0); s.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
    s.createContext("/", x -> { try { String p = x.getRequestURI().getPath(); byte[] out; String type = "application/json"; int status = 200;
      if (p.startsWith("/phone/")) out = answer(p.substring(7), new JSONArray(new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8))).getBytes(StandardCharsets.UTF_8);
      else { Path f = Paths.get(v[1], p.equals("/") ? "index.html" : p); type = p.endsWith("js") ? "text/javascript" : p.endsWith("css") ? "text/css" : p.endsWith("woff2") ? "font/woff2" : "text/html"; if (Files.exists(f)) out = Files.readAllBytes(f); else { out = new byte[0]; status = 404; } }
      x.getResponseHeaders().set("content-type", type); x.getResponseHeaders().set("connection", "close"); x.sendResponseHeaders(status, out.length == 0 ? -1 : out.length); x.getResponseBody().write(out); } catch (Exception e) { e.printStackTrace(); x.sendResponseHeaders(500, -1); } finally { x.close(); } });
    s.start(); System.out.println("ready");
  }
}
