# Linux x64 Build - Quick Reference

## Overview
You now have a dedicated build script that **only builds for Linux x64**, eliminating unnecessary installs for other OSes/architectures.

## Quick Commands

### One-time setup:
```bash
python build-helper.py setup
```
This installs dependencies, builds SDK, and builds CLI bundle.

### Build Linux x64 binary:
```bash
python build-helper.py build
```
This:
1. Installs `@opentui/core` for Linux x64 only (not all platforms)
2. Compiles to Linux x64 binary
3. Outputs to: `apps/cli/dist/cli-linux-x64/bin/cline`

### Development mode (no compilation):
```bash
python build-helper.py dev
```
Runs CLI as TypeScript directly - fast for testing.

### Check status:
```bash
python build-helper.py status
```

### Clean build artifacts:
```bash
python build-helper.py clean
```

## Files Created

- `build-linux-x64.ts` - Optimized build script (Linux x64 only)
- `build-helper.py` - Python helper for common tasks
- This guide

## What Changed

**Old approach** (built all platforms):
```bash
bun install --os=* --cpu=* @opentui/core@0.1.102  # Downloads 6 variants
bun ./script/build.ts --install-native-variants    # Builds 6 binaries
```

**New approach** (Linux x64 only):
```bash
bun install --os=linux --cpu=x64 @opentui/core@0.1.102  # 1 variant only
bun ./script/build-linux-x64.ts                          # 1 binary only
```

## Output

Your Linux x64 binary will be at:
```
apps/cli/dist/cli-linux-x64/bin/cline
```

## Transfer to Linux

```bash
scp apps/cli/dist/cli-linux-x64/bin/cline user@linux:/tmp/
ssh user@linux
chmod +x /tmp/cline
/tmp/cline --version
```

## Build Time Estimates

- **Setup** (first time): 20-30 minutes
  - Dependencies: 5 min
  - SDK build: 10 min
  - CLI bundle: 5-10 min

- **Build** (subsequent): 8-15 minutes
  - Native install: 1-2 min
  - Compilation: 5-10 min

- **Dev mode**: <10 seconds

---

**Branch**: open-cli (stacked on open-sdk)
**Target**: Linux x64 only
**Binary**: cline (no .exe)
