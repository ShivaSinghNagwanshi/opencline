#!/usr/bin/env python3
"""Cline CLI Build Helper - Linux x64 only"""
import os
import shutil
import sys
import subprocess
from pathlib import Path

def run(cmd, cwd=None):
    """Run command and handle errors"""
    print(f"→ {' '.join(cmd)}")
    result = subprocess.run(cmd, cwd=cwd)
    if result.returncode != 0:
        sys.exit(result.returncode)
    return result

root = Path(__file__).parent
cli_dir = root / "apps" / "cli"

commands = {
    "setup": lambda: setup_project(),
    "dev": lambda: run(["bun", "--conditions=development", "./src/index.ts"], cwd=cli_dir),
    "build": lambda: run(["bun", "./script/build-linux-x64.ts"], cwd=cli_dir),
    "clean": lambda: clean_build(),
    "status": lambda: print_status(),
}

def setup_project():
    """Setup: install deps, build SDK, build CLI bundle"""
    print("\n📦 Installing dependencies...")
    run(["bun", "install"], cwd=root)
    print("\n🏗️  Building SDK...")
    run(["bun", "run", "build:sdk"], cwd=root)
    print("\n🏗️  Building CLI bundle...")
    run(["bun", "-F", "@cline/cli", "build"], cwd=root)
    print("\n✅ Setup complete!")

def print_status():
    """Show build status"""
    print("\n📊 Build Status:")
    items = {
        "Dependencies": root / "node_modules",
        "SDK built": root / "sdk" / "packages" / "core" / "dist",
        "CLI bundle": cli_dir / "dist" / "index.js",
        "Linux x64 binary": cli_dir / "dist" / "cli-linux-x64" / "bin" / "cline",
    }
    for name, path in items.items():
        status = "✓" if path.exists() else "✗"
        print(f"  {status} {name}")

def clean_build():
    """Remove CLI build artifacts."""
    dist_dir = cli_dir / "dist"
    if dist_dir.exists():
        shutil.rmtree(dist_dir)
        print(f"Removed {dist_dir}")
    else:
        print("No CLI build artifacts to remove.")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "help"
    if cmd in commands:
        commands[cmd]()
    else:
        print("Usage: python build-helper.py [setup|dev|build|clean|status]")
        print("\nCommands:")
        print("  setup    - Install deps, build SDK and CLI bundle")
        print("  dev      - Run CLI in development mode")
        print("  build    - Build Linux x64 binary")
        print("  clean    - Remove dist directory")
        print("  status   - Show build status")
