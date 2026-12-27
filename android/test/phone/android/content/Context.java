package android.content;
public class Context { public final String folder; public Context(String folder) { this.folder = folder; } public Context getApplicationContext() { return this; } public ContentResolver getContentResolver() { return null; } }
