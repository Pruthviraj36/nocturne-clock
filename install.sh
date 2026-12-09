#!/usr/bin/env bash
# Install (or update) the extension for the current user.
set -euo pipefail
UUID="nocturne-clock@pruthviraj36"
SRC="$(cd "$(dirname "$0")" && pwd)/$UUID"
DEST="$HOME/.local/share/gnome-shell/extensions/$UUID"

rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$SRC"/. "$DEST"/
echo "Installed to $DEST"

if gnome-extensions enable "$UUID" 2>/dev/null; then
  echo "Enabled. Lock with Super+L to see it."
else
  echo "GNOME on Wayland only discovers new extensions at login."
  echo "Log out and back in, then run:  gnome-extensions enable $UUID"
fi
