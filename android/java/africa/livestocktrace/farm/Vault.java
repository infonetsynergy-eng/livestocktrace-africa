package africa.livestocktrace.farm;

/** Keeps secrets. On a phone this is the Android key store; the tests use a stand-in. */
interface Vault {
  byte[] seal(byte[] plain) throws Exception;
  byte[] open(byte[] sealed) throws Exception;
  /** Makes a new P-256 signing key under this name and returns the uncompressed public point: x then y, 32 bytes each. */
  byte[] newKey(String name) throws Exception;
  boolean hasKey(String name) throws Exception;
  /** An ECDSA SHA-256 signature in DER form, as Java makes it. */
  byte[] sign(String name, byte[] text) throws Exception;
  void drop(String name) throws Exception;
}
