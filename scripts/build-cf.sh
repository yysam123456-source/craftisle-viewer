#!/usr/bin/env bash
# build-cf.sh — 为 Cloudflare Workers Static Assets 组装发布目录 dist/
# 用法：bash scripts/build-cf.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 1) 先生成 config.js（与原 Vercel buildCommand: bash build.sh 相同）
bash build.sh

# 2) 组装 dist：只放运行时需要的静态文件，不放构建脚本/说明文档
rm -rf dist
mkdir -p dist

for f in \
  index.html docx-viewer.html pdf-viewer.html pptx-viewer.html xlsx-viewer.html \
  privacy.html terms.html about.html contact.html ads.txt \
  favicon.ico robots.txt sitemap.xml llms.txt \
  monetag.js config.js craftisle-viewer-manifest.json \
  bc5ea768dc1744f3aad8f3ea9e5f90b0.txt; do
  cp -R "$f" dist/
done

cp -R assets vendor example dist/

echo "[build-cf] dist ready: $(find dist -type f | wc -l) files, $(du -sh dist | cut -f1)"