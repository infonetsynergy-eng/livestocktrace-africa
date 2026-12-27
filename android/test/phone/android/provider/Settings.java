package android.provider;
public class Settings { public static int boot = 1; public static class Global { public static final String BOOT_COUNT = "boot_count"; public static int getInt(android.content.ContentResolver r, String k, int d) { return boot; } } }
