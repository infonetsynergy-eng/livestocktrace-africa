package android.database;
public class Cursor implements AutoCloseable { private final java.util.List<Object[]> rows; private int at = -1; public Cursor(java.util.List<Object[]> r) { rows = r; }
  public boolean moveToFirst() { at = 0; return !rows.isEmpty(); } public boolean moveToNext() { return ++at < rows.size(); } public boolean isNull(int i) { return rows.get(at)[i] == null; }
  public String getString(int i) { Object o = rows.get(at)[i]; return o == null ? null : o.toString(); } public long getLong(int i) { return ((Number) rows.get(at)[i]).longValue(); } public int getInt(int i) { return (int) getLong(i); } public byte[] getBlob(int i) { return (byte[]) rows.get(at)[i]; } public void close() { } }
