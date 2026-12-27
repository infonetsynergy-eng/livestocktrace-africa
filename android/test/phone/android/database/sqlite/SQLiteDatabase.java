package android.database.sqlite;
import java.sql.*; import java.util.*; import android.content.ContentValues; import android.database.Cursor;
/** Enough of Android's database class, on real SQLite, to run Core.java on a computer. */
public class SQLiteDatabase { public static final int CONFLICT_REPLACE = 5; private final Connection c; private boolean good;
  private final java.util.concurrent.locks.ReentrantLock turn = new java.util.concurrent.locks.ReentrantLock();
  SQLiteDatabase(String file) { try { c = DriverManager.getConnection("jdbc:sqlite:" + file); } catch (SQLException e) { throw new RuntimeException(e); } }
  private int run(String sql, Collection<?> a) { turn.lock(); try (PreparedStatement s = c.prepareStatement(sql)) { int i = 1; for (Object o : a) s.setObject(i++, o); return s.executeUpdate(); } catch (SQLException e) { throw new RuntimeException(sql, e); } finally { turn.unlock(); } }
  public void execSQL(String q) { run(q, Collections.emptyList()); } public void execSQL(String q, Object[] a) { run(q, Arrays.asList(a)); }
  public Cursor rawQuery(String q, String[] a) { turn.lock(); try (PreparedStatement s = c.prepareStatement(q)) { if (a != null) for (int i = 0; i < a.length; i++) s.setString(i + 1, a[i]); ResultSet r = s.executeQuery(); int n = r.getMetaData().getColumnCount(); List<Object[]> l = new ArrayList<>(); while (r.next()) { Object[] o = new Object[n]; for (int i = 0; i < n; i++) o[i] = r.getObject(i + 1); l.add(o); } return new Cursor(l); } catch (SQLException e) { throw new RuntimeException(q, e); } finally { turn.unlock(); } }
  public int delete(String t, String w, String[] a) { return run("delete from " + t + " where " + w, Arrays.asList(a)); }
  public int update(String t, ContentValues v, String w, String[] a) { List<Object> l = new ArrayList<>(v.all.values()); l.addAll(Arrays.asList(a)); return run("update " + t + " set " + String.join(" = ?, ", v.all.keySet()) + " = ? where " + w, l); }
  public long insertWithOnConflict(String t, String x, ContentValues v, int how) { return run((how == 5 ? "insert or replace" : "insert") + " into " + t + " (" + String.join(",", v.all.keySet()) + ") values (" + String.join(",", Collections.nCopies(v.all.size(), "?")) + ")", v.all.values()); }
  public long insertOrThrow(String t, String x, ContentValues v) { return insertWithOnConflict(t, x, v, 0); }
  public void beginTransaction() { turn.lock(); good = false; execSQL("begin immediate"); } public void setTransactionSuccessful() { good = true; } public void endTransaction() { execSQL(good ? "commit" : "rollback"); turn.unlock(); } }
