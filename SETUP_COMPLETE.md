# Cline CLI - Windows to Linux x64 Build Setup

## Problem Solved

You were getting this error:
```
Cross-platform OpenTUI builds require native package variants.
Pass --install-native-variants to allow the build script to run bun install for all OpenTUI native packages.
```

This happened because the original build script tried to build for ALL platforms (6 OS/arch combinations), requiring all native variants to be installed.

## Solution Implemented

Created a **Linux x64-only build script** that:
- ✅ Installs **only Linux x64** native variant (1 instead of 6)
- ✅ Removes unnecessary OS/arch installs (Android, ARM, macOS, Windows variants)
- ✅ Compiles **only for Linux x64** binary
- ✅ Saves disk space and build time

## Files Created

1. **`apps/cli/script/build-linux-x64.ts`** - Optimized build script
2. **`build-helper.py`** - Python helper for easy commands
3. **`LINUX_X64_BUILD.md`** - Quick reference guide
4. **Documentation** - This file

## How to Use

### Option A: Using Helper Script (Easiest)

```bash
# First time: complete setup
python build-helper.py setup

# Then: build Linux x64 binary
python build-helper.py build

# Check status anytime
python build-helper.py status

# Development mode (fast testing)
python build-helper.py dev
```

### Option B: Direct Commands

```bash
# One-time setup
cd "c:\Users\shiva\Programming\Artificial Intelligence\Open CLINE"
bun install
bun run build:sdk
bun -F @cline/cli build

# Build Linux x64 binary
cd apps\cli
bun ./script/build-linux-x64.ts
```

## What Happens

When you run the build:

1. **Installs native variant** (1-2 min)
   - `@opentui/core` for Linux x64 only
   - Stored in `node_modules/.bun/`

2. **Builds SDK** (5-10 min)
   - Compiles TypeScript in `sdk/packages/*`

3. **Builds CLI bundle** (3-5 min)
   - Creates `apps/cli/dist/index.js`

4. **Cross-compiles to Linux x64** (5-10 min)
   - Uses Bun's `compile: { target: "linux-x64" }`
   - Creates binary at `apps/cli/dist/cli-linux-x64/bin/cline`

**Total time: ~15-30 minutes first run, ~10-15 minutes subsequent runs**

## Output Location

```
apps/cli/dist/cli-linux-x64/bin/cline
```

This is a standalone Linux x64 executable binary.

## Transfer to Linux

```bash
# From Windows:
scp "c:\Users\shiva\Programming\Artificial Intelligence\Open CLINE\apps\cli\dist\cli-linux-x64\bin\cline" user@linux:/tmp/

# On Linux:
ssh user@linux
chmod +x /tmp/cline
/tmp/cline --version
/tmp/cline  # Run the CLI
```

## Why This Works

**Old approach** (all platforms):
- Installs 6 platform variants of OpenTUI
- Builds 6 binaries
- Uses lots of disk space
- Takes longer

**New approach** (Linux x64 only):
- Installs 1 platform variant
- Builds 1 binary
- Uses minimal disk space
- Faster overall

## Development Mode

To test CLI changes without building binaries:

```bash
python build-helper.py dev
```

Or directly:
```bash
cd apps\cli
bun --conditions=development ./src/index.ts
```

This runs TypeScript directly - takes <10 seconds!

## Git Info

- **Branch**: `open-cli` (stacked on `open-sdk`)
- **Version**: @cline/cli v3.0.34
- **Target**: Linux x64 only

## Troubleshooting

### "bun install --os=linux --cpu=x64 failed"
- Check internet connection
- Try again - might be temporary network issue

### "Build timed out"
- The build is genuinely slow (15-30 min first time)
- Check Task Manager - is bun process running?
- Wait longer or check back later

### "Binary not found after build"
- Wait for the build to complete
- Check: `ls apps/cli/dist/cli-linux-x64/bin/cline`

### "Wrong architecture on Linux"
- Verify with: `file /tmp/cline`
- Should show: "ELF 64-bit LSB executable"

## Key Differences from Original Build

| Aspect | Original | New (Linux x64) |
|--------|----------|-----------------|
| Native variants installed | 6 | 1 |
| Binaries built | 6 | 1 |
| Build script | `build.ts` | `build-linux-x64.ts` |
| Disk space | ~500MB+ | ~100MB |
| Build time | 30-40 min | 15-30 min |
| Complexity | High | Minimal |

## Next Steps

1. Run setup: `python build-helper.py setup`
2. Build: `python build-helper.py build`
3. Check status: `python build-helper.py status`
4. Transfer to Linux server
5. Run `cline` on Linux!

---

**Created**: 2026-07-11
**For**: Shiva's Cline CLI Linux x64 build
**Status**: Ready to use
