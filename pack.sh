#!/usr/bin/env bash
# Build the zip to upload to https://extensions.gnome.org/upload/
#
#   ./pack.sh            build for local testing (no checks)
#   ./pack.sh --release  build for upload: refuses a version-name that was
#                        already uploaded, then records it in UPLOADED_VERSIONS
set -euo pipefail
cd "$(dirname "$0")"
UUID="nocturne-clock@pruthviraj36"
METADATA="$UUID/metadata.json"
HISTORY="UPLOADED_VERSIONS"

VERSION=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['version-name'])" "$METADATA")

RELEASE=false
[[ "${1:-}" == "--release" ]] && RELEASE=true

if $RELEASE; then
  touch "$HISTORY"
  if grep -qxF "$VERSION" "$HISTORY"; then
    echo "error: version $VERSION was already uploaded." >&2
    echo "Raise \"version-name\" in $METADATA, then run ./pack.sh --release again." >&2
    exit 1
  fi
fi

mkdir -p dist
gnome-extensions pack "$UUID" --force --out-dir=dist \
  --extra-source=lib \
  --extra-source=LICENSE \
  --extra-source=LICENSE-Oswald-OFL.txt
echo "Built dist/$UUID.shell-extension.zip (version $VERSION)"

if $RELEASE; then
  echo "$VERSION" >> "$HISTORY"
  echo "Recorded $VERSION in $HISTORY. Upload the zip, then commit $HISTORY."
fi
