#!/usr/bin/env bash
set -euo pipefail

echo "🧹 Cleaning Next.js disk usage..."

# Next.js build & caches
rm -rf .next .turbo .swc || true

# Logs & temp
rm -rf logs tmp .cache || true
find . -type f -name "*.log" -delete || true

# Package manager caches (big space savers)
rm -rf ~/.npm ~/.cache ~/.yarn ~/.pnpm-store 2>/dev/null || true

echo "✅ Cleanup complete."
