// Zero-JSON JNI bridge for Fabric Installer perf-critical ops.

use jni::JNIEnv;
use jni::objects::{JByteArray, JString};
use jni::sys::{jbyteArray, jstring};

use sha1::{Sha1, Digest};
use sha2::Sha256;

fn sha1_hash(data: &[u8]) -> [u8; 20] {
    let mut h = Sha1::new();
    h.update(data);
    h.finalize().into()
}
fn sha256_hash(data: &[u8]) -> [u8; 32] {
    let mut h = Sha256::new();
    h.update(data);
    h.finalize().into()
}
fn hex(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes { s.push_str(&format!("{:02x}", b)); }
    s
}

fn bytes_from_java(env: &mut JNIEnv, data: &JByteArray) -> Option<Vec<u8>> {
    env.convert_byte_array(data).ok()
}

fn string_from_java(env: &mut JNIEnv, s: &JString) -> Option<String> {
    env.get_string(s).ok().map(|gs| gs.into())
}

// ── Java_net_fabricmc_installer_util_Utils ───────────────────────────────

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Utils_rsSha1(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    data: JByteArray,
) -> jbyteArray {
    let slice = match bytes_from_java(&mut env, &data) { Some(s) => s, None => return std::ptr::null_mut() };
    let h = sha1_hash(&slice);
    match env.byte_array_from_slice(&h) {
        Ok(arr) => arr.as_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Utils_rsSha1Hex(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    data: JByteArray,
) -> jstring {
    let slice = match bytes_from_java(&mut env, &data) { Some(s) => s, None => return std::ptr::null_mut() };
    let h = sha1_hash(&slice);
    env.new_string(hex(&h)).map(|s| s.as_raw()).unwrap_or(std::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Utils_rsSha256Hex(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    data: JByteArray,
) -> jstring {
    let slice = match bytes_from_java(&mut env, &data) { Some(s) => s, None => return std::ptr::null_mut() };
    let h = sha256_hash(&slice);
    env.new_string(hex(&h)).map(|s| s.as_raw()).unwrap_or(std::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Utils_rsBytesToHex(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    bytes: JByteArray,
) -> jstring {
    let slice = match bytes_from_java(&mut env, &bytes) { Some(s) => s, None => return std::ptr::null_mut() };
    env.new_string(hex(&slice)).map(|s| s.as_raw()).unwrap_or(std::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Utils_rsSha1FileHex(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    path: JString,
) -> jstring {
    let p = match string_from_java(&mut env, &path) { Some(s) => s, None => return std::ptr::null_mut() };
    let bytes = match std::fs::read(&p) { Ok(b) => b, Err(_) => return std::ptr::null_mut() };
    let h = sha1_hash(&bytes);
    env.new_string(hex(&h)).map(|s| s.as_raw()).unwrap_or(std::ptr::null_mut())
}

// ── Java_net_fabricmc_installer_util_Reference ───────────────────────────

#[no_mangle]
pub extern "C" fn Java_net_fabricmc_installer_util_Reference_rsGetMetaServerEndpoint(
    mut env: JNIEnv,
    _class: jni::sys::jclass,
    path: JString,
) -> jstring {
    let p = match string_from_java(&mut env, &path) { Some(s) => s, None => return std::ptr::null_mut() };
    let full = format!("https://meta.fabricmc.net/{}", p);
    env.new_string(full).map(|s| s.as_raw()).unwrap_or(std::ptr::null_mut())
}
