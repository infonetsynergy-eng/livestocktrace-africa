package africa.livestocktrace.farm;

import org.json.JSONObject;

/** Turns what happened into the short text that the screens read: {"ok": ...} or {"error": ...}. */
final class Answers {
  static String safe(Task t) { try { String v = t.go(); return "{\"ok\":" + (v == null ? "null" : v) + "}"; } catch (Exception e) { return failed(e); } }
  interface Task { String go() throws Exception; }

  static String perform(Core core, String what, String a, String b) throws Exception {
    String u = core.user();
    if ("signIn".equals(what)) { core.signIn(a, b); return null; }
    if (u == null) throw new Core.Problem("Sign in first.");
    if ("sync".equals(what)) { core.sync(u); return null; }
    if ("signOut".equals(what)) { core.signOut(a); return null; }
    if ("fetch".equals(what)) return core.fetch(u, a);
    if ("find".equals(what)) return core.find(u, a);
    throw new Core.Problem("Unknown request");
  }
  static String failed(Exception e) {
    boolean known = e instanceof Core.Refused || e instanceof Core.Offline || e instanceof Core.Problem;
    if (!known) android.util.Log.e("LivestockTrace", "failed", e);
    return "{\"error\":" + JSONObject.quote(known ? e.getMessage() : "Something went wrong on this phone.") + ",\"offline\":" + (e instanceof Core.Offline) + ",\"status\":" + (e instanceof Core.Refused ? ((Core.Refused) e).status : 0) + "}";
  }
}
