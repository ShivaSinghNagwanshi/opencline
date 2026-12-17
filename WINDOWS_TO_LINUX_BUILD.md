# Windows to Linux Build - Quick Start

## Your Problem
```
bun .\script\build.ts
Cross-platform OpenTUI builds require native package variants.
```

## Solution: 3 Commands

### 1. Install Native Variants (One-time)
```bash
cd "c:\Users\shiva\Programming\Artificial Intelligence\Open CLINE"
bun install --os=* --cpu=* @opentui/core@0.1.102
```
Duration: 2-5 minutes

### 2. Build Linux Binaries
```bash
cd "c:\Users\shiva\Programming\Artificial Intelligence\Open CLINE\apps\cli"
bun ./script/build.ts --install-native-variants --skip-sdk-build
```
Duration: 10-20 minutes

### 3. Find Your Binaries
```
apps/cli/dist/cli-linux-x64/bin/cline      ← 64-bit Linux
apps/cli/dist/cli-linux-arm64/bin/cline    ← ARM64 Linux
```

## Why This Works

- `--install-native-variants`: Downloads platform-specific binaries needed for cross-compilation
- `--skip-sdk-build`: Skips rebuilding SDK (you already built it)
- Builds all 6 platform combinations in one go

## Dev Mode (Faster Testing)

```bash
cd apps/cli
bun --conditions=development ./src/index.ts
```

This runs TypeScript directly - no compilation needed!

## Transfer to Linux

```bash
scp "c:\Users\shiva\Programming\Artificial Intelligence\Open CLINE\apps\cli\dist\cli-linux-x64\bin\cline" user@linux:/tmp/
# Then on Linux:
/tmp/cline --version
```

## Using Helper Script

```bash
python build-helper.py install-native   # Step 1
python build-helper.py build-linux      # Step 2
python build-helper.py status           # Check progress
```

## Current Status

✓ Dependencies installed
✓ SDK built
⏳ CLI bundle building
⏳ Linux binaries ready after build.ts completes

## Build Time Notes

- **First run**: 20-30 minutes (installs variants + builds everything)
- **Subsequent runs**: 10-15 minutes (variants cached)
- **Dev mode**: <10 seconds (no compilation)

---

**Git branch**: open-cli (stacked on open-sdk)
**Bun required**: 1.3.13+
**Node required**: 22+
