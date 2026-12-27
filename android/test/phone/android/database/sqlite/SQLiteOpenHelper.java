package android.database.sqlite;
public abstract class SQLiteOpenHelper { private final String file; public SQLiteOpenHelper(android.content.Context c, String name, Object f, int v) { file = c.folder + "/" + name; }
  public abstract void onCreate(SQLiteDatabase d); public abstract void onUpgrade(SQLiteDatabase d, int a, int b);
  public SQLiteDatabase getWritableDatabase() { boolean isNew = !new java.io.File(file).exists(); SQLiteDatabase d = new SQLiteDatabase(file); if (isNew) onCreate(d); return d; } }
