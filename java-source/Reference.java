/*
 * OVERRIDDEN: getMetaServerEndpoint backed by Rust native (rsGetMetaServerEndpoint).
 * Native lib load is idempotent — Utils loads it first; Reference just declares the native symbol.
 */
package net.fabricmc.installer.util;

public class Reference {
    public static final String LOADER_NAME = "fabric-loader";
    public static String metaServerUrl = "https://meta.fabricmc.net/";
    public static String fabricApiUrl = "https://www.curseforge.com/minecraft/mc-mods/fabric-api/";
    public static String minecraftLauncherManifest = "https://launchermeta.mojang.com/mc/game/version_manifest_v2.json";
    public static String experimentalVersionsManifest = "https://maven.fabricmc.net/net/minecraft/experimental_versions.json";

    // Declared in util_jni_rs.dll — Java class binding via JNI naming convention.
    public static native String rsGetMetaServerEndpoint(String path);

    public static String getMetaServerEndpoint(String path) {
        // metaServerUrl is customizable; delegate to Rust if it still has the default.
        // Otherwise Java path avoids a JNI hop for a trivial string concat.
        if ("https://meta.fabricmc.net/".equals(metaServerUrl)) {
            return rsGetMetaServerEndpoint(path);
        }
        return metaServerUrl + path;
    }
}
