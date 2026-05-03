#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT_DIR"

find . -type f -name "architecture.mmd" -not -path "*/node_modules/*" | while IFS= read -r mmd_file; do
  output_png="${mmd_file%.mmd}.png"
  echo "Rendering ${mmd_file} -> ${output_png}"

  npx -y -p @mermaid-js/mermaid-cli@11.12.0 -p @iconify-json/logos@1 mmdc \
    -i "$mmd_file" \
    -o "$output_png" \
    -w 1800 \
    -H 1200 \
    -b white \
    --iconPacks @iconify-json/logos
done
