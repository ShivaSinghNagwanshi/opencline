#!/usr/bin/env python3
"""
Remove unnecessary ARM and Android native packages from node_modules
Keep only Linux x64 packages
"""
import os
import shutil
from pathlib import Path

bun_dir = Path("c:\\Users\\shiva\\Programming\\Artificial Intelligence\\Open CLINE\\node_modules\\.bun")

# Packages to remove (ARM, Android, FreeBSD, OpenBSD, Darwin variants)
packages_to_remove = [
    # Android variants
    "@esbuild+android-arm64",
    "@esbuild+android-arm",
    "@esbuild+android-x64",

    # ARM variants
    "@esbuild+linux-arm64",
    "@esbuild+linux-arm",
    "@esbuild+win32-arm64",
    "@esbuild+darwin-arm64",
    "@esbuild+freebsd-arm64",
    "@esbuild+openbsd-arm64",

    # Sharp (image processing) - ARM variants
    "@img+sharp-darwin-arm64",
    "@img+sharp-linux-arm64",
    "@img+sharp-linux-arm",
    "@img+sharp-linuxmusl-arm64",

    # OpenTUI - ARM and Windows variants
    "@opentui+core-darwin-arm64",
    "@opentui+core-linux-arm64",
    "@opentui+core-win32-arm64",

    # Rolldown - ARM variants
    "@rolldown+binding-darwin-arm64",
    "@rolldown+binding-linux-arm64-gnu",

    # Rollup - Android and ARM variants
    "@rollup+rollup-android-arm-eabi",
    "@rollup+rollup-android-arm64",
    "@rollup+rollup-linux-arm64-gnu",

    # SWC - ARM variants
    "@swc+core-darwin-arm64",
    "@swc+core-linux-arm-gnueabihf",
    "@swc+core-win32-arm64-msvc",

    # Tailwind CSS - ARM and Android variants
    "@tailwindcss+oxide-android-arm64",
    "@tailwindcss+oxide-darwin-arm64",
    "@tailwindcss+oxide-linux-arm-gnueabihf",
    "@tailwindcss+oxide-linux-arm64-gnu",
    "@tailwindcss+oxide-linux-arm64-musl",
    "@tailwindcss+oxide-win32-arm64-msvc",

    # Tauri CLI - ARM variants
    "@tauri-apps+cli-darwin-arm64",
    "@tauri-apps+cli-linux-arm-gnueabihf",
    "@tauri-apps+cli-linux-arm64-gnu",
    "@tauri-apps+cli-linux-arm64-musl",
    "@tauri-apps+cli-win32-arm64-msvc",

    # WebGPU - Darwin ARM
    "bun-webgpu-darwin-arm64",

    # LightningCSS - ARM variants
    "lightningcss-android-arm64",
    "lightningcss-darwin-arm64",
    "lightningcss-linux-arm-gnueabihf",
    "lightningcss-linux-arm64-gnu",
    "lightningcss-linux-arm64-musl",
    "lightningcss-win32-arm64-msvc",
]

print("🧹 Cleaning unnecessary native packages (ARM, Android)...\n")

removed_count = 0
total_size = 0

for pkg_name in packages_to_remove:
    # Handle versioned packages - find all matches
    for item in bun_dir.iterdir():
        if item.is_dir() and item.name.startswith(pkg_name):
            try:
                size = sum(f.stat().st_size for f in item.rglob('*') if f.is_file())
                total_size += size
                shutil.rmtree(item)
                removed_count += 1
                size_mb = size / (1024 * 1024)
                print(f"  ✓ Removed {item.name} ({size_mb:.1f} MB)")
            except Exception as e:
                print(f"  ✗ Failed to remove {item.name}: {e}")

print(f"\n✅ Cleanup complete!")
print(f"   Removed: {removed_count} packages")
print(f"   Freed: {total_size / (1024 * 1024):.1f} MB")
print(f"\nKept: Linux x64 packages for building")
