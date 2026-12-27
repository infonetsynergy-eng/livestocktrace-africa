package africa.livestocktrace.farm;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.math.BigInteger;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keys live in the Android key store and cannot be copied out of the phone. */
final class PhoneVault implements Vault {
  private static final String STORE = "AndroidKeyStore", BOX = "box";
  private SecretKey box;

  private static KeyStore store() throws Exception { KeyStore s = KeyStore.getInstance(STORE); s.load(null); return s; }

  private synchronized SecretKey box() throws Exception {
    if (box != null) return box;
    box = (SecretKey) store().getKey(BOX, null);
    if (box == null) {
      KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
      g.init(new KeyGenParameterSpec.Builder(BOX, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
      box = g.generateKey();
    }
    return box;
  }

  @Override public byte[] seal(byte[] plain) throws Exception {
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(Cipher.ENCRYPT_MODE, box());
    byte[] iv = c.getIV(), body = c.doFinal(plain), out = new byte[1 + iv.length + body.length];
    out[0] = (byte) iv.length;
    System.arraycopy(iv, 0, out, 1, iv.length);
    System.arraycopy(body, 0, out, 1 + iv.length, body.length);
    return out;
  }

  @Override public byte[] open(byte[] sealed) throws Exception {
    int n = sealed[0];
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(Cipher.DECRYPT_MODE, box(), new GCMParameterSpec(128, sealed, 1, n));
    return c.doFinal(sealed, 1 + n, sealed.length - 1 - n);
  }

  @Override public byte[] newKey(String name) throws Exception {
    KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE);
    g.initialize(new KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_SIGN)
        .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1")).setDigests(KeyProperties.DIGEST_SHA256).build());
    ECPublicKey p = (ECPublicKey) g.generateKeyPair().getPublic();
    byte[] out = new byte[64];
    put(p.getW().getAffineX(), out, 0);
    put(p.getW().getAffineY(), out, 32);
    return out;
  }

  static void put(BigInteger n, byte[] out, int at) {
    byte[] b = n.toByteArray();
    if (b.length > 32) b = Arrays.copyOfRange(b, b.length - 32, b.length);
    System.arraycopy(b, 0, out, at + 32 - b.length, b.length);
  }

  @Override public boolean hasKey(String name) throws Exception { return store().containsAlias(name); }

  @Override public byte[] sign(String name, byte[] text) throws Exception {
    Signature s = Signature.getInstance("SHA256withECDSA");
    s.initSign((PrivateKey) store().getKey(name, null));
    s.update(text);
    return s.sign();
  }

  @Override public void drop(String name) throws Exception { store().deleteEntry(name); }
}
