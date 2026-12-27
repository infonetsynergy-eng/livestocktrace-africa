package android.os;
public class SystemClock { public static volatile long skip = 0; public static long elapsedRealtime() { return System.nanoTime() / 1000000 + skip; } }
