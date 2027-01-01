# Android APK Size Reduction Guide

This document details the configuration changes made to reduce the release APK size from **114.8 MB** down to **40.2 MB** (~65% reduction).

## Applied Optimizations

### 1. Enable R8 Minification and Obfuscation

R8 strips out unused Java/Kotlin code, classes, and methods, and shrinks the codebase.

- **File modified:** [gradle.properties](file:///Users/jayanthbharadwajm/development/jayledger/android/gradle.properties)
- **Change:**
  ```properties
  android.enableMinifyInReleaseBuilds=true
  ```

### 2. Enable Resource Shrinking

Strips out unused resources (images, layouts, etc.) from the application.

- **File modified:** [gradle.properties](file:///Users/jayanthbharadwajm/development/jayledger/android/gradle.properties)
- **Change:**
  ```properties
  android.enableShrinkResourcesInReleaseBuilds=true
  ```

### 3. Configure Single ABI Target (arm64-v8a)

To avoid packaging native libraries for unused architectures (e.g. 32-bit arm, x86/x86_64 emulators), the build is configured to compile only `arm64-v8a` native code and output a single APK targeting modern 64-bit devices.

- **File modified:** [gradle.properties](file:///Users/jayanthbharadwajm/development/jayledger/android/gradle.properties)
  ```properties
  reactNativeArchitectures=arm64-v8a
  ```
- **File modified:** [build.gradle](file:///Users/jayanthbharadwajm/development/jayledger/android/app/build.gradle)
  ```groovy
  android {
      ...
      splits {
          abi {
              enable true
              reset()
              include "arm64-v8a"
              universalApk false
          }
      }
      ...
  }
  ```

---

## Size Comparison Results

| APK Variant       | Size Before                  | Size After  | Targets                       |
| :---------------- | :--------------------------- | :---------- | :---------------------------- |
| **arm64-v8a APK** | 114.8 MB (all architectures) | **40.2 MB** | Modern 64-bit Android devices |

---

## Distribution Note (Sideloaded from Mac — No Play Store)

All builds are generated locally on macOS and installed manually (no Play Store `.aab` distribution):

- **Target devices:** Galaxy S24 Ultra & OnePlus Nord (`arm64-v8a`), Galaxy Watch Ultra 1 (`armeabi-v7a`), MacBook Air M1 (`arm64`).
- **Build `.apk` (not `.aab`)** with R8 + resource shrinking + `arm64-v8a` ABI split enabled.

### Extra Size-Reduction Plan for Manual APKs

#### `jayledger` (RN Android)

1. **Already applied:** R8 minify, resource shrinking, PNG crunching, `arm64-v8a`-only ABI split (`~40.2 MB`).
2. **Disable unused Fresco GIF module** in `android/gradle.properties`: `expo.gif.enabled=false` (saves native image-decoder bloat if you don't render GIFs via `<Image>`).
3. **Disable unused `expo-image` / dev client flags** in release builds: ensure `EX_DEV_CLIENT_NETWORK_INSPECTOR=false` when building release.
4. **Compress bundled native libs (`expo.useLegacyPackaging=true`)** — optional: shrinks the `.apk` file size on disk further (trades slightly slower install/unpack for a smaller APK file).

#### `JmoneyWear` (Wear OS)

1. **Already applied:** `isMinifyEnabled = true`, `isShrinkResources = true`, `debugImplementation` for `compose.ui.tooling` & `wear.tiles.tooling`.
2. **Add `arm64-v8a` ABI filter** in `app/build.gradle.kts` (`defaultConfig { ndk { abiFilters += "arm64-v8a" } }`) so Watch APKs don't bundle x86/32-bit native `.so` files (safe for Galaxy Watch Ultra 1).
3. **Limit language resources** (`resourceConfigurations += "en"`) in `defaultConfig` to strip unused AndroidX/Play Services translations from the APK.

#### `jmoney-mac` (macOS)

1. **Release build on Apple Silicon only** (`ARCHS=arm64`, `ONLY_ACTIVE_ARCH=YES` for local M1 builds) avoids building an `x86_64` Universal slice and roughly halves the `.app` binary size.
2. Standard Xcode Release settings already handle `-O` optimization, dead-code stripping, and symbol stripping.

#### `jayledger` (iOS & iPadOS — iPhone 12 mini / iPad 9th gen)

1. **Already applied:** `USE_HERMES = true` and `arm64`-only device builds.
2. **In `ios/Podfile.properties.json`:**
   - `"expo-image.disable-libdav1d": "true"` (drops the bundled AV1 software decoder from `expo-image`).
   - `"EX_DEV_CLIENT_NETWORK_INSPECTOR": "false"` (disables dev network inspector).
3. Run `cd ios && pod install` once before building the Release iOS/iPadOS build.
