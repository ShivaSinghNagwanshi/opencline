# Cline CLI Build Guide - Windows to Linux

## Quick Start

You're on the `open-cli` branch (stacked on `open-sdk`). Here's how to build and run:

### 1. Initial Setup
```bash
python build-helper.py setup
```
This will:
- Install dependencies
- Build SDK packages
- Build CLI bundle

### 2. Development Mode
```bash
python build-helper.py dev
```
Runs the CLI in development mode with auto-reload.

### 3. Build for Current Platform (Windows)
```bash
python build-helper.py build-single
```

### 4. Build for Linux (from Windows)
```bash
python build-helper.py build-linux
```

This is the cross-compilation build. It will:
1. Install native platform variants (enables cross-compilation)
2. Build binaries for all platforms:
   - Linux x64 and ARM64
   - macOS x64 and ARM64
   - Windows x64 and ARM64

The Linux binaries will be at:
```
apps/cli/dist/cli-linux-x64/bin/cline
apps/cli/dist/cli-linux-arm64/bin/cline
```

## Understanding the Native Variants Issue

The error you saw:
```
Cross-platform OpenTUI builds require native package variants.
Pass --install-native-variants to allow the build script to run bun install for all OpenTUI native packages.
Pass --skip-install only when those packages are already installed.
```

**Why it happens:**
- The CLI depends on `@opentui/core@0.1.102` which has native bindings (FFI layer)
- Bun needs platform-specific binaries for each target OS
- By default, Bun only has your current platform's binaries (Windows)
- To cross-compile, we need to install binaries for all platforms first

**How `--install-native-variants` fixes it:**
- Runs `bun install --os=* --cpu=* @opentui/core@0.1.102`
- Downloads native binaries for Linux, macOS, and Windows
- Stores them in `node_modules` so Bun can find them during cross-compilation

## Build Process Details

### Script Flow (`apps/cli/script/build.ts`)

1. **Validate options** - Check if native variants are needed
2. **Install native variants** (if `--install-native-variants` flag)
3. **Build SDK** - Compile TypeScript in `sdk/packages/*`
4. **Build CLI bundle** - Use `bun build` to create `dist/index.js`
5. **For each target platform:**
   - Use `Bun.build()` with platform-specific compile target
   - Cross-compile to that platform's binary format
   - Run smoke tests (on current platform only)
   - Copy extensions and webview assets
   - Generate platform-specific `package.json`

### Build Targets

The script builds these platform combinations:
- `linux-x64` (Linux, x86-64)
- `linux-arm64` (Linux, ARM64)
- `darwin-x64` (macOS, Intel)
- `darwin-arm64` (macOS, Apple Silicon)
- `win32-x64` (Windows, x86-64)
- `win32-arm64` (Windows, ARM64)

### Why `bun run cli` Doesn't Work

The `cli` script in root `package.json` runs:
```json
"cli": "bun --conditions=development --cwd apps/cli dev"
```

This fails because there's no `dev` script registered in the workspace context properly. Use instead:
```bash
python build-helper.py dev
```

Or directly:
```bash
cd apps/cli && bun --conditions=development ./src/index.ts
```

## File Structure

```
Open CLINE/
├── apps/cli/
│   ├── src/
│   │   └── index.ts (entry point)
│   ├── script/
│   │   ├── build.ts (cross-compilation orchestrator)
│   │   ├── build-options.ts (CLI flag parsing)
│   │   └── publish-npm.ts
│   ├── bun.mts (Bun build config)
│   ├── dist/
│   │   ├── index.js (dev bundle)
│   │   ├── cli-linux-x64/ (Linux x64 binary)
│   │   ├── cli-linux-arm64/ (Linux ARM64 binary)
│   │   └── ... (other platforms)
│   └── package.json
├── sdk/ (workspace packages)
├── build-helper.py (helper script)
└── package.json
```

## Troubleshooting

### Issue: "bun install --os=* --cpu=* failed"
- **Cause**: Network issue downloading native binaries
- **Fix**: Check internet connection, try again
- **Alternative**: Use `--skip-install` if variants already installed

### Issue: "Build failed for cli-linux-x64"
- **Cause**: Usually SDK not built first
- **Fix**: Run `python build-helper.py setup` first

### Issue: Smoke test fails after build
- **Cause**: Binary wasn't compiled correctly for current platform
- **Fix**: Check Bun version is 1.3.13+, try clean rebuild:
  ```bash
  rm -rf apps/cli/dist
  python build-helper.py build-single
  ```

### Issue: "rm: command not found" on Windows
- **Cause**: Windows PowerShell doesn't have Unix `rm`
- **Fix**: Already handled in the script (it uses `bun run` internally)

## Advanced Options

### Skip SDK rebuild (faster):
```bash
bun ./script/build.ts --install-native-variants --skip-sdk-build
```

### Build only for current platform:
```bash
bun ./script/build.ts --single
```

### Pre-install native variants separately:
```bash
python build-helper.py install-native
```

Then build without reinstalling:
```bash
bun ./script/build.ts --skip-install
```

## Transferring Binaries to Linux

After building, copy the Linux binary to your Linux system:

```bash
# On Windows
scp apps/cli/dist/cli-linux-x64/bin/cline user@linux-host:/tmp/

# On Linux
/tmp/cline --version
chmod +x /tmp/cline
/tmp/cline  # Run the CLI
```

Or package the entire distribution:
```bash
cd apps/cli/dist/cli-linux-x64
tar -czf cline-linux-x64.tar.gz *
# Transfer cline-linux-x64.tar.gz to Linux
```

## Next Steps

1. Run `python build-helper.py setup` to prepare everything
2. Test dev mode: `python build-helper.py dev`
3. Build Linux binaries: `python build-helper.py build-linux`
4. Check output: `python build-helper.py status`
5. Transfer binaries to Linux system

---

**Current branch**: `open-cli` (stacked on `open-sdk`)
**Bun version required**: 1.3.13+
**Node version required**: 22+
