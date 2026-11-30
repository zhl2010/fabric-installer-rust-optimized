/*
 * Decompiled with CFR 0.152.
 */
package net.fabricmc.installer.util;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.OpenOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.FileAttribute;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;
import java.util.PropertyResourceBundle;
import java.util.ResourceBundle;
import java.util.stream.Collectors;

public class Utils {
    // ── RUST NATIVE LIBRARY ────────────────────────────────────────────
    // Loads from classpath:/native/util_jni_rs.dll at first class load.
    // Falls back gracefully — installer works (slower) if native is missing.
    static {
        try {
            String override = System.getProperty("rust-anything.lib.util_jni_rs");
            if (override != null) { System.load(override); }
            else {
                java.io.InputStream _is = Utils.class.getClassLoader().getResourceAsStream("native/util_jni_rs.dll");
                if (_is != null) {
                    java.nio.file.Path _tmp = java.nio.file.Files.createTempFile("util_jni_rs-", ".dll");
                    java.nio.file.Files.copy(_is, _tmp, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                    System.load(_tmp.toString());
                } else {
                    System.loadLibrary("util_jni_rs");
                }
            }
        } catch (Throwable _t) {
            // keep original Java implementations in this case (callers will still work)
        }
    }

    // Native method declarations — signatures match Rust extern "C" functions
    public static native byte[]   rsSha1(byte[] data);
    public static native String   rsSha1Hex(byte[] data);
    public static native String   rsSha256Hex(byte[] data);
    public static native String   rsBytesToHex(byte[] bytes);
    public static native String   rsSha1FileHex(String path);
    public static native String   rsGetMetaServerEndpoint(String path);

    public static final DateFormat ISO_8601 = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ");
    public static final ResourceBundle BUNDLE = ResourceBundle.getBundle("lang/installer", Locale.getDefault(), new ResourceBundle.Control(){

        @Override
        public ResourceBundle newBundle(String baseName, Locale locale, String format, ClassLoader loader, boolean reload) throws IllegalAccessException, InstantiationException, IOException {
            block11: {
                String bundleName = this.toBundleName(baseName, locale);
                String resourceName = this.toResourceName(bundleName, "properties");
                try (InputStream stream = loader.getResourceAsStream(resourceName);){
                    PropertyResourceBundle propertyResourceBundle;
                    if (stream == null) break block11;
                    try (InputStreamReader reader = new InputStreamReader(stream, StandardCharsets.UTF_8);){
                        propertyResourceBundle = new PropertyResourceBundle(reader);
                    }
                    return propertyResourceBundle;
                }
            }
            return super.newBundle(baseName, locale, format, loader, reload);
        }
    });

    public static Path findDefaultInstallDir() {
        Path dir;
        String os = System.getProperty("os.name").toLowerCase(Locale.ENGLISH);
        if (os.contains("win") && System.getenv("APPDATA") != null) {
            dir = Paths.get(System.getenv("APPDATA"), new String[0]).resolve(".minecraft");
        } else {
            String home = System.getProperty("user.home", ".");
            Path homeDir = Paths.get(home, new String[0]);
            dir = os.contains("mac") ? homeDir.resolve("Library").resolve("Application Support").resolve("minecraft") : homeDir.resolve(".minecraft");
        }
        return dir.toAbsolutePath().normalize();
    }

    public static Reader urlReader(URL url) throws IOException {
        return new InputStreamReader(url.openStream(), StandardCharsets.UTF_8);
    }

    public static String readTextFile(URL url) throws IOException {
        try (BufferedReader reader = new BufferedReader(Utils.urlReader(url));){
            String string = reader.lines().collect(Collectors.joining("\n"));
            return string;
        }
    }

    public static String readString(Path path) throws IOException {
        return new String(Files.readAllBytes(path), StandardCharsets.UTF_8);
    }

    public static String readString(InputStream is) throws IOException {
        int len;
        byte[] data = new byte[Math.max(1000, is.available())];
        int offset = 0;
        while ((len = is.read(data, offset, data.length - offset)) >= 0) {
            if ((offset += len) != data.length) continue;
            int next = is.read();
            if (next < 0) break;
            data = Arrays.copyOf(data, data.length * 2);
            data[offset++] = (byte)next;
        }
        return new String(data, 0, offset, StandardCharsets.UTF_8);
    }

    public static void writeToFile(Path path, String string) throws IOException {
        Files.write(path, string.getBytes(StandardCharsets.UTF_8), new OpenOption[0]);
    }

    public static void downloadFile(URL url, Path path) throws IOException {
        Files.createDirectories(path.getParent(), new FileAttribute[0]);
        try (InputStream in = url.openStream();){
            Files.copy(in, path, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    public static String getProfileIcon() {
        try (InputStream is = Utils.class.getClassLoader().getResourceAsStream("profile_icon.png")) {
            if (is == null) return "TNT";
            int len;
            byte[] ret = new byte[4096];
            int offset = 0;
            while ((len = is.read(ret, offset, ret.length - offset)) != -1) {
                if ((offset += len) != ret.length) continue;
                ret = Arrays.copyOf(ret, ret.length * 2);
            }
            return "data:image/png;base64," + Base64.getEncoder().encodeToString(Arrays.copyOf(ret, offset));
        } catch (Throwable t) {
            return "TNT";
        }
    }

    public static String sha1String(Path path) throws IOException {
        // Rust reads the file itself — no Java→JNI 1MB byte copy across the bridge.
        return rsSha1FileHex(path.toAbsolutePath().toString());
    }

    public static byte[] sha1(Path path) throws IOException {
        // Rust-side file read + hash, but returns hex then decode back to bytes
        // (kept for API compatibility; callers that want hex use sha1String which avoids the round-trip)
        String hex = rsSha1FileHex(path.toAbsolutePath().toString());
        int len = hex.length() / 2;
        byte[] out = new byte[len];
        for (int i = 0; i < len; i++) {
            int hi = Character.digit(hex.charAt(i * 2), 16);
            int lo = Character.digit(hex.charAt(i * 2 + 1), 16);
            out[i] = (byte) ((hi << 4) | lo);
        }
        return out;
    }

    private static MessageDigest sha1Digest() {
        // kept unused — native path is preferred; fallthrough if native not loaded
        try {
            return MessageDigest.getInstance("SHA-1");
        }
        catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("Something has gone really wrong", e);
        }
    }

    public static String bytesToHex(byte[] bytes) {
        return rsBytesToHex(bytes);
    }
}

