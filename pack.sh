#!/usr/bin/env bash
# Build the zip to upload to https://extensions.gnome.org/upload/
set -euo pipefail
cd "$(dirname "$0")"
UUID="nocturne-clock@pruthviraj36"
mkdir -p dist
gnome-extensions pack "$UUID" --force --out-dir=dist \
  --extra-source=lib \
  --extra-source=LICENSE \
  --extra-source=LICENSE-Oswald-OFL.txt
echo "Built dist/$UUID.shell-extension.zip"
