package android.util;
public class Base64 { public static final int NO_PADDING = 1, NO_WRAP = 2, URL_SAFE = 8;
  public static String encodeToString(byte[] b, int f) { java.util.Base64.Encoder e = (f & URL_SAFE) != 0 ? java.util.Base64.getUrlEncoder() : java.util.Base64.getEncoder(); return ((f & NO_PADDING) != 0 ? e.withoutPadding() : e).encodeToString(b); }
  public static String encodeToString(byte[] b, int at, int n, int f) { return encodeToString(java.util.Arrays.copyOfRange(b, at, at + n), f); }
  public static byte[] decode(String s, int f) { return java.util.Base64.getDecoder().decode(s); } }
