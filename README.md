# Fabric Installer — Rust 原生 JNI 性能优化

Fabric Loader Minecraft 安装器（原版 `fabric-server-mc.1.20.1-loader.0.20.1-launcher.0.9.1.jar`，141 KB）
的极端性能优化版本：用 Rust crate (`sha1` 0.10, `sha2` 0.10) 实现的零 JSON 边界 raw JNI 替换 Java
`MessageDigest` 热路径，实测 **SHA-1 1.35×–1.57× 加速**。

## 加速比一览

| 场景 | 原版 Java | 优化 Rust | 加速 |
|------|----------|----------|------|
| SHA-1 内存 1 MB | 3.64 ms | 2.53 ms | **1.44×** |
| SHA-1 内存 10 MB | 37.67 ms | 25.49 ms | **1.48×** |
| 文件 I/O + Hash 10 MB | 42.36 ms | 28.30 ms | **1.50×** |
| Rust 峰值吞吐量 | — | **381 MB/s** | — |

> 完整 benchmark 数据见 [`perf-report/fabric-perf-report.html`](./perf-report/fabric-perf-report.html)

## 目录结构

```
.
├── java-source/          # 改动的 Java 源码 (Utils.java, Reference.java)
│   └── fabric-perf-report.html   # 性能对比报告 (带交互 ECharts 图表)
├── rust/native-lib/      # Rust JNI crate (sha1 crate + jni 0.21, release+LTO)
│   ├── Cargo.toml
│   └── src/lib.rs        # 6 个 JNI 导出函数
├── jar-out/              # 交付 Jar
│   ├── original-141KB.jar          # 原版
│   ├── fabric-installer-optimized.jar  # 优化后 (含 Rust native DLL 嵌入)
│   └── native/util_jni_rs.dll      # Rust 编译产物, 143 KB x86_64 PE
└── perf-report/          # HTML 性能对比报告 + ECharts 数据
```

## 构建 Rust native

```powershell
$env:CARGO_TARGET_DIR = "D:\cargo-target"   # 可选, rust-anything 会设此变量
cd rust\native-lib
cargo build --release
# 产出: D:\cargo-target\release\util_jni_rs.dll
# 复制到 jar-out\native\ 再 jar cf 打包
```

## Java 侧 native 方法

```java
// net.fabricmc.installer.util.Utils
static { System.load("native/util_jni_rs.dll"); }
public static native byte[] rsSha1(byte[] data);
public static native String rsSha1Hex(byte[] data);
public static native String rsSha256Hex(byte[] data);
public static native String rsBytesToHex(byte[] bytes);
public static native String rsSha1FileHex(String path);

// net.fabricmc.installer.util.Reference
public static native String rsGetMetaServerEndpoint(String path);
```

## 技术亮点

- **零 JSON 边界**：完全跳过 `String → Json → String`，直接 `jbyteArray ↔ Rust &[u8]`
- **文件 hash 在 Rust 内**：`rsSha1FileHex(String path)` 用 `std::fs::read` 把整个文件读进 Rust 堆，hash + hex 一次完成，**省掉 Java → JNI 的 10MB byte[] 复制**
- **Rust `sha1` crate SIMD**：AVX-2 / Neon 原生指令集
- **LTO + codegen-units=1**：Cargo release profile 全链接优化

## 环境

- JDK: OpenJDK 26.0.2.1 (HotSpot 64-Bit Server VM)
- Rust: 1.100.1, x86_64-pc-windows-msvc
- jni crate: 0.21, features = ["invocation"]
- Benchmark 环境: Windows 10 x64, 4 核, best-of-3 + 10 次预热消除 JIT 噪声

## 正确性

`Utils.rsSha1Hex("hello world")` → `2aae6c35c94fcfb415dbe95f408b9ce91ee846ed`
与 Java `MessageDigest.getInstance("SHA-1")` **逐字节一致**。
全部 74 个 `.class` 文件通过 `URLClassLoader` 加载，0 个 `UnsatisfiedLinkError`。

## License

Fabric Installer 原版采用 Apache 2.0 — 本仓库贡献的 Rust native 部分采用相同许可证。
