package africa.livestocktrace.farm;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The part that works without internet: who is signed in, a local copy of their animals, and the signed records
 * that wait to be sent. Everything private is sealed with a key that stays in the phone.
 */
final class Core {
  static final String API = "https://clulubtmmxaawjqdgief.supabase.co/functions/v1/api";
  /** Read and kept together, so that the local copy always describes one moment. */
  private static final String[] COPY = {"/v1/me", "/v1/species", "/v1/work", "/v1/animals", "/v1/directory"};
  private static final int WAITING = 0, SENT = 1, TOLD = 2, BATCH = 25, HISTORIES = 60;

  static final class Refused extends Exception { final int status; Refused(String m, int status) { super(m); this.status = status; } }
  static final class Offline extends Exception { Offline() { super("There is no connection to the service now."); } }
  /** Something the person must put right on this phone. */
  static final class Problem extends Exception { Problem(String m) { super(m); } }

  private static Core one;
  static synchronized Core get(Context c) { if (one == null) one = new Core(c.getApplicationContext(), new PhoneVault(), API); return one; }

  private final Context context;
  private final Vault vault;
  private final String api;
  private final SQLiteDatabase db;
  private final Object sending = new Object(), renewing = new Object();

  Core(Context context, Vault vault, String api) {
    this.context = context; this.vault = vault; this.api = api;
    db = new SQLiteOpenHelper(context, "farm.db", null, 1) {
      @Override public void onCreate(SQLiteDatabase d) {
        d.execSQL("create table setting (k text primary key, v text not null)");
        d.execSQL("create table person (user text primary key, username text not null, label text not null, session blob, phone text not null, contact integer not null default 0)");
        d.execSQL("create table copy (user text not null, path text not null, body blob not null, at integer not null, primary key (user, path))");
        d.execSQL("create table queue (n integer primary key autoincrement, id text unique not null, user text not null, title text not null, body blob not null, sig text not null, made integer not null, state integer not null default 0, answer text)");
      }
      @Override public void onUpgrade(SQLiteDatabase d, int from, int to) { }
    }.getWritableDatabase();
  }

  /* ---------- small helpers ---------- */
  private static byte[] bytes(String s) { return s.getBytes(StandardCharsets.UTF_8); }
  private static String text(byte[] b) { return new String(b, StandardCharsets.UTF_8); }
  private String setting(String k) { try (Cursor c = db.rawQuery("select v from setting where k = ?", new String[] {k})) { return c.moveToFirst() ? c.getString(0) : null; } }
  private long number(String k) { String v = setting(k); return v == null ? 0 : Long.parseLong(v); }
  private void set(String k, String v) {
    if (v == null) { db.delete("setting", "k = ?", new String[] {k}); return; }
    ContentValues x = new ContentValues(); x.put("k", k); x.put("v", v); db.insertWithOnConflict("setting", null, x, SQLiteDatabase.CONFLICT_REPLACE);
  }
  private int count(String sql, String... a) { try (Cursor c = db.rawQuery(sql, a)) { c.moveToFirst(); return c.getInt(0); } }

  /* ---------- time ---------- */
  private int boot() { return Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, 0); }
  private boolean sameStart() { return number("time.server") > 0 && number("time.boot") == boot() && SystemClock.elapsedRealtime() >= number("time.elapsed"); }
  private void learnTime(long server) {
    if (server <= 0) return;
    set("time.server", "" + server); set("time.elapsed", "" + SystemClock.elapsedRealtime()); set("time.boot", "" + boot()); set("time.gap", "" + (server - System.currentTimeMillis()));
  }
  /** The service's clock, carried forward since the last contact, so a wrong phone clock does no harm. After a restart only the phone's clock is left. */
  long now() { return sameStart() ? number("time.server") + SystemClock.elapsedRealtime() - number("time.elapsed") : System.currentTimeMillis(); }
  private String clock() {
    if (sameStart()) return "ok";
    if (System.currentTimeMillis() < number("time.server") - 600000) return "behind";
    return Math.abs(number("time.gap")) > 600000 ? "check" : "ok";
  }

  /* ---------- talking to the service ---------- */
  private String ask(String method, String path, String body, String token) throws Offline, Refused {
    HttpURLConnection c = null;
    try {
      c = (HttpURLConnection) new URL(api + path).openConnection();
      c.setRequestMethod(method); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false); c.setInstanceFollowRedirects(false);
      if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
      if (body != null) { c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); c.getOutputStream().write(bytes(body)); }
      int status = c.getResponseCode(); String answer = read(status < 400 ? c.getInputStream() : c.getErrorStream()).trim();
      // A hotel or phone-company sign-in page can answer in place of the service. That counts as no connection.
      if (status >= 500 || status / 100 == 3 || !(answer.startsWith("{") || answer.startsWith("["))) throw new Offline();
      learnTime(c.getDate());
      if (status >= 400) throw new Refused(new JSONObject(answer).optString("error", "Something went wrong"), status);
      return answer;
    } catch (IOException | JSONException e) { throw new Offline(); } finally { if (c != null) c.disconnect(); }
  }
  private static String read(InputStream in) throws IOException {
    if (in == null) return "";
    ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
    while ((n = in.read(b)) > 0) out.write(b, 0, n);
    in.close(); return text(out.toByteArray());
  }

  private JSONObject session(String user) throws Exception {
    try (Cursor c = db.rawQuery("select session from person where user = ?", new String[] {user})) { return c.moveToFirst() && !c.isNull(0) ? new JSONObject(text(vault.open(c.getBlob(0)))) : null; }
  }
  private byte[] sealed(JSONObject s) throws Exception {
    return vault.seal(bytes(new JSONObject().put("token", s.getString("token")).put("refresh", s.getString("refresh")).put("until", SystemClock.elapsedRealtime() + (s.getLong("expires_in") - 60) * 1000).put("boot", boot()).toString()));
  }
  private void keep(String user, JSONObject s) throws Exception {
    ContentValues x = new ContentValues(); if (s == null) x.putNull("session"); else x.put("session", sealed(s)); db.update("person", x, "user = ?", new String[] {user});
  }
  /** Each renewal code works once, so only one renewal runs at a time. */
  private String token(String user, String failed) throws Exception {
    synchronized (renewing) {
      JSONObject s = session(user); if (s == null) throw new Refused("Sign in again to send your records.", 401);
      if (!s.getString("token").equals(failed) && s.getInt("boot") == boot() && SystemClock.elapsedRealtime() < s.getLong("until")) return s.getString("token");
      JSONObject fresh;
      try { fresh = new JSONObject(ask("POST", "/v1/session", new JSONObject().put("refresh", s.getString("refresh")).toString(), null)); }
      catch (Refused e) { if (e.status == 400 || e.status == 401 || e.status == 403) { keep(user, null); throw new Refused("Sign in again to send your records.", 401); } throw e; }
      keep(user, fresh); return fresh.getString("token");
    }
  }
  private String call(String method, String path, String body, String user) throws Exception {
    String t = token(user, null);
    try { return ask(method, path, body, t); } catch (Refused e) { if (e.status != 401) throw e; return ask(method, path, body, token(user, t)); }
  }

  /* ---------- people ---------- */
  String user() { String u = setting("now"); return u != null && count("select count(*) from person where user = ?", u) == 1 ? u : null; }
  void choose(String user) { set("now", user); }

  /** Needs a connection once. The password is used here and never kept. Records already on the phone stay. */
  void signIn(String username, String password) throws Exception {
    JSONObject s = new JSONObject(ask("POST", "/v1/session", new JSONObject().put("username", username).put("password", password).toString(), null));
    String user = s.getString("user"), token = s.getString("token"), phone = null;
    try (Cursor c = db.rawQuery("select phone from person where user = ?", new String[] {user})) { if (c.moveToFirst()) phone = c.getString(0); }
    if (phone != null && !(vault.hasKey("sign." + user) && live(new JSONObject(ask("GET", "/v1/me", null, token)), phone))) phone = null;
    if (phone == null) {
      byte[] p = vault.newKey("sign." + user); int f = Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP;
      JSONObject key = new JSONObject().put("kty", "EC").put("crv", "P-256").put("x", Base64.encodeToString(p, 0, 32, f)).put("y", Base64.encodeToString(p, 32, 32, f));
      phone = new JSONObject(ask("POST", "/v1/devices", new JSONObject().put("label", "LivestockTrace app on Android").put("public_key", key).toString(), token)).getString("id");
    }
    ContentValues x = new ContentValues(); x.put("user", user); x.put("username", s.getString("username")); x.put("label", s.optString("label", username)); x.put("session", sealed(s)); x.put("phone", phone); x.put("contact", now());
    if (db.update("person", x, "user = ?", new String[] {user}) == 0) db.insertOrThrow("person", null, x);
    choose(user);
  }
  private static boolean live(JSONObject me, String phone) throws JSONException {
    JSONArray l = me.getJSONArray("phones");
    for (int i = 0; i < l.length(); i++) if (l.getJSONObject(i).getString("id").equals(phone)) return l.getJSONObject(i).isNull("cancelled_at");
    return false;
  }

  /** Signing out removes this person's copy from the phone, so nothing may still be waiting. */
  void signOut(String user) throws Exception {
    synchronized (sending) {
      if (count("select count(*) from queue where user = ? and state = 0", user) > 0) throw new Problem("Some records are not sent yet. Connect to the internet and send them before you sign out.");
      String t = null; try { JSONObject s = session(user); if (s != null) t = s.getString("token"); } catch (Exception e) { /* nothing to end */ }
      erase(user);
      if (t != null) try { ask("DELETE", "/v1/session", null, t); } catch (Offline | Refused e) { /* it ends by itself */ }
    }
  }
  private void erase(String user) throws Exception {
    db.beginTransaction();
    try { for (String table : new String[] {"queue", "copy", "person"}) db.delete(table, "user = ?", new String[] {user}); set("found." + user, null); if (user.equals(setting("now"))) set("now", null); db.setTransactionSuccessful(); } finally { db.endTransaction(); }
    vault.drop("sign." + user);
  }

  /* ---------- the local copy ---------- */
  String cached(String user, String path) throws Exception {
    try (Cursor c = db.rawQuery("select body from copy where user = ? and path = ?", new String[] {user, path})) { return c.moveToFirst() ? text(vault.open(c.getBlob(0))) : null; }
  }
  private void store(String user, String path, byte[] sealed) {
    ContentValues x = new ContentValues(); x.put("user", user); x.put("path", path); x.put("body", sealed); x.put("at", now()); db.insertWithOnConflict("copy", null, x, SQLiteDatabase.CONFLICT_REPLACE);
  }
  /** Reads one thing from the service now and keeps it. */
  String fetch(String user, String path) throws Exception {
    String a = call("GET", path, null, user); if (path.startsWith("/v1/animals/")) store(user, path, vault.seal(bytes(a))); return a;
  }
  /** Finds a business by its exact name. Its places join the local copy, so it can be chosen offline later. */
  String find(String user, String name) throws Exception {
    JSONArray found = new JSONArray(call("GET", "/v1/directory?name=" + URLEncoder.encode(name, "UTF-8"), null, user)), known = new JSONArray(setting("found." + user) == null ? "[]" : text(vault.open(Base64.decode(setting("found." + user), 0)))), out = new JSONArray();
    Map<String, JSONObject> all = new LinkedHashMap<>();
    for (JSONArray l : new JSONArray[] {known, found}) for (int i = 0; i < l.length(); i++) { JSONObject o = l.getJSONObject(i); if (l == known || o.getString("name").equalsIgnoreCase(name.trim())) all.put(o.getString("id"), o); }
    for (JSONObject o : all.values()) out.put(o);
    set("found." + user, Base64.encodeToString(vault.seal(bytes(out.toString())), Base64.NO_WRAP));
    return found.toString();
  }

  /** The local copy is replaced in one step, together with the records it now includes. */
  private void refresh(String user) throws Exception {
    long sentUpTo; try (Cursor c = db.rawQuery("select coalesce(max(n), 0) from queue where user = ? and state = 1", new String[] {user})) { c.moveToFirst(); sentUpTo = c.getLong(0); }
    String[] got = new String[COPY.length]; byte[][] sealed = new byte[COPY.length][];
    for (int i = 0; i < COPY.length; i++) {
      got[i] = call("GET", COPY[i], null, user); sealed[i] = vault.seal(bytes(got[i]));
      if (i == 0) {
        String phone; try (Cursor c = db.rawQuery("select phone from person where user = ?", new String[] {user})) { if (!c.moveToFirst()) return; phone = c.getString(0); }
        if (!live(new JSONObject(got[0]), phone)) { erase(user); throw new Refused("This phone was cancelled by your administrator. Its copy of your records has been removed.", 401); }
      }
    }
    db.beginTransaction();
    try {
      for (int i = 0; i < COPY.length; i++) store(user, COPY[i], sealed[i]);
      String[] mine = {user, "" + sentUpTo};
      db.execSQL("delete from queue where user = ? and n <= ? and state = 1 and answer like '%\"outcome\":\"accepted\"%'", mine);
      db.execSQL("update queue set state = 2 where user = ? and n <= ? and state = 1", mine);
      db.execSQL("update person set contact = ? where user = ?", new Object[] {now(), user});
      db.setTransactionSuccessful();
    } finally { db.endTransaction(); }
    histories(user, new JSONArray(got[3]));
  }
  /** Keeps the histories of the animals on this farm: missing ones first, then the oldest copies. */
  private void histories(String user, JSONArray animals) throws Exception {
    Map<String, Long> have = new LinkedHashMap<>();
    try (Cursor c = db.rawQuery("select path, at from copy where user = ? and path like '/v1/animals/%'", new String[] {user})) { while (c.moveToNext()) have.put(c.getString(0), c.getLong(1)); }
    List<String> want = new ArrayList<>(), all = new ArrayList<>();
    for (int i = 0; i < animals.length(); i++) { JSONObject a = animals.getJSONObject(i); if (a.optBoolean("held_by_us") && "farm".equals(a.optString("status"))) all.add("/v1/animals/" + a.getString("code")); }
    for (String p : all) if (!have.containsKey(p)) want.add(p);
    for (Map.Entry<String, Long> e : have.entrySet()) if (!all.contains(e.getKey())) db.delete("copy", "user = ? and path = ?", new String[] {user, e.getKey()}); else if (now() - e.getValue() > 6 * 36e5) want.add(e.getKey());
    for (String p : want.subList(0, Math.min(HISTORIES, want.size()))) try { fetch(user, p); } catch (Refused e) { if (e.status == 429) return; }
  }

  /* ---------- records ---------- */
  /** The moment of a new record. Always after the one before it, because a record about an animal must follow its registration. */
  private long moment() {
    long t = now(), last = number("time.last"); if (t <= last && last - t < 60000) t = last + 1;
    set("time.last", "" + t); return t;
  }
  private static String iso(long t) { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT); f.setTimeZone(TimeZone.getTimeZone("UTC")); return f.format(new Date(t)); }

  /** Signs a record on the phone and puts it in the queue. It is on the phone's storage before this returns. An empty time means now. */
  synchronized String record(String type, String title, String at, String org, String role, String details) throws Exception {
    String user = user(); if (user == null) throw new Problem("Sign in first.");
    if ("behind".equals(clock())) throw new Problem("Your phone's date or time is wrong. Correct it in the phone's settings, then save again.");
    String phone; try (Cursor c = db.rawQuery("select phone from person where user = ?", new String[] {user})) { c.moveToFirst(); phone = c.getString(0); }
    byte[] salt = new byte[18]; new SecureRandom().nextBytes(salt); String id = UUID.randomUUID().toString();
    String body = new JSONObject().put("v", 1).put("id", id).put("type", type).put("at", at.isEmpty() ? iso(moment()) : at).put("org", org).put("role", role).put("device", phone).put("salt", Base64.encodeToString(salt, Base64.NO_WRAP)).put("d", new JSONObject(details)).toString();
    ContentValues x = new ContentValues(); x.put("id", id); x.put("user", user); x.put("title", title); x.put("body", vault.seal(bytes(body))); x.put("sig", Base64.encodeToString(raw(vault.sign("sign." + user, bytes(body))), Base64.NO_WRAP)); x.put("made", now());
    db.insertOrThrow("queue", null, x); return id;
  }
  /** Java writes a signature as DER. The service expects the two numbers, 32 bytes each. */
  static byte[] raw(byte[] der) {
    byte[] out = new byte[64]; int p = (der[1] & 0x80) != 0 ? 3 : 2;
    for (int i = 0; i < 2; i++) { int n = der[p + 1]; byte[] b = new byte[n]; System.arraycopy(der, p + 2, b, 0, n); PhoneVault.put(new java.math.BigInteger(1, b), out, 32 * i); p += 2 + n; }
    return out;
  }

  /** Sends this person's records, oldest first. A record leaves the queue only when the service has answered for it. */
  private int send(String user) throws Exception {
    int answered = 0;
    while (true) {
      List<String> ids = new ArrayList<>(); JSONArray events = new JSONArray();
      try (Cursor c = db.rawQuery("select id, body, sig from queue where user = ? and state = 0 order by n limit " + BATCH, new String[] {user})) { while (c.moveToNext()) { ids.add(c.getString(0)); events.put(new JSONObject().put("body", text(vault.open(c.getBlob(1)))).put("sig", c.getString(2))); } }
      if (ids.isEmpty()) return answered;
      JSONArray results = new JSONObject(call("POST", "/v1/events/batch", new JSONObject().put("events", events).toString(), user)).getJSONArray("results");
      if (results.length() != ids.size()) throw new Offline();
      db.beginTransaction();
      try {
        for (int i = 0; i < ids.size(); i++) {
          JSONObject r = results.getJSONObject(i); boolean in = r.getString("outcome").startsWith("accepted");
          ContentValues x = new ContentValues(); x.put("state", in ? SENT : TOLD); x.put("answer", r.toString()); db.update("queue", x, "id = ?", new String[] {ids.get(i)}); answered++;
        }
        db.setTransactionSuccessful();
      } finally { db.endTransaction(); }
    }
  }

  /** Sends what is waiting for one person and then brings their local copy up to date. */
  void sync(String user) throws Exception { synchronized (sending) { send(user); refresh(user); } }

  /** For the background job. Returns true when everything that can be sent has been sent. */
  boolean syncWaiting() {
    boolean done = true; List<String> users = new ArrayList<>();
    try (Cursor c = db.rawQuery("select distinct q.user from queue q join person p on p.user = q.user where q.state = 0 and p.session is not null", null)) { while (c.moveToNext()) users.add(c.getString(0)); }
    for (String u : users) try { sync(u); } catch (Refused e) { if (e.status == 429) done = false; } catch (Exception e) { done = false; }
    return done;
  }
  boolean waiting() { return count("select count(*) from queue where state = 0") > 0; }

  /** The person has read the service's answer to this record. */
  void seen(String id) { db.delete("queue", "id = ? and state = 2", new String[] {id}); }

  /** All the screens need to know that is not in the local copy. */
  String state() throws Exception {
    String user = user(); JSONObject out = new JSONObject().put("now", user == null ? JSONObject.NULL : user).put("time", now()).put("clock", clock()); JSONArray people = new JSONArray(), queue = new JSONArray();
    try (Cursor c = db.rawQuery("select p.user, username, label, session is null, contact, (select count(*) from queue q where q.user = p.user and q.state = 0) from person p order by username", null)) {
      while (c.moveToNext()) people.put(new JSONObject().put("user", c.getString(0)).put("username", c.getString(1)).put("label", c.getString(2)).put("out", c.getInt(3) == 1).put("contact", c.getLong(4)).put("waiting", c.getInt(5)));
    }
    if (user != null) {
      try (Cursor c = db.rawQuery("select id, title, body, made, state, answer from queue where user = ? order by n", new String[] {user})) {
        while (c.moveToNext()) queue.put(new JSONObject().put("id", c.getString(0)).put("title", c.getString(1)).put("record", new JSONObject(text(vault.open(c.getBlob(2))))).put("made", c.getLong(3)).put("state", c.getInt(4)).put("answer", c.isNull(5) ? JSONObject.NULL : new JSONObject(c.getString(5))));
      }
      String f = setting("found." + user); if (f != null) out.put("found", new JSONArray(text(vault.open(Base64.decode(f, 0)))));
    }
    return out.put("people", people).put("queue", queue).toString();
  }
}
