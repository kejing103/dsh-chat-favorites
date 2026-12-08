#!/usr/bin/env bash
# Installs the Conversation favorites plugin into a DeepSeek Harness profile.
# The folder is copied into ~/.dsh/plugins first, so the source can be moved
# or deleted afterwards without breaking the install.
#   ./install.sh              # default profile: desktop
#   ./install.sh work         # another profile
set -euo pipefail

NAME='@local/dsh-chat-favorites'
FOLDER='dsh-chat-favorites'
PROFILE="${1:-desktop}"
SOURCE="$(cd "$(dirname "$0")" && pwd)"
PLUGINS_ROOT="$HOME/.dsh/plugins"
INSTALL_DIR="$PLUGINS_ROOT/$FOLDER"
PROFILE_DIR="$HOME/.dsh/profiles/$PROFILE"
MANIFEST="$PROFILE_DIR/package.json"

echo
echo "Conversation favorites installer"
echo "  source : $SOURCE"
echo "  install: $INSTALL_DIR"
echo "  profile: $PROFILE_DIR"
echo

if [ ! -f "$MANIFEST" ]; then
  echo "Profile not found: $PROFILE_DIR" >&2
  echo "Start DeepSeek Harness once, or pass another profile name." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required to update the profile manifest." >&2
  exit 1
fi

cp "$MANIFEST" "$MANIFEST.bak-$(date +%Y%m%d%H%M%S)"
echo "Backed up manifest."

if [ "$(cd "$SOURCE" && pwd -P)" != "$(cd "$PLUGINS_ROOT" 2>/dev/null && pwd -P)/$FOLDER" ]; then
  rm -rf "$INSTALL_DIR"
  mkdir -p "$INSTALL_DIR"
  # Copy everything except VCS metadata and a nested module tree.
  tar -C "$SOURCE" --exclude=.git --exclude=node_modules -cf - . | tar -C "$INSTALL_DIR" -xf -
  echo "Copied into: $INSTALL_DIR"
else
  echo "Source is already the install folder; skipping the copy."
fi

node - "$MANIFEST" "$NAME" <<'NODE'
const fs = require('fs')
const [file, name] = process.argv.slice(2)
const json = JSON.parse(fs.readFileSync(file, 'utf8'))
json.dependencies = json.dependencies || {}
json.dependencies[name] = 'file:../../plugins/dsh-chat-favorites'
json.dsh = json.dsh || {}
json.dsh.profile = json.dsh.profile || {}
const bundles = new Set(json.dsh.profile.bundles || [])
bundles.add(name)
json.dsh.profile.bundles = Array.from(bundles)
fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n')
NODE

SCOPE_DIR="$PROFILE_DIR/node_modules/@local"
LINK_DIR="$SCOPE_DIR/$FOLDER"
mkdir -p "$SCOPE_DIR"
rm -rf "$LINK_DIR"
mkdir -p "$LINK_DIR"
# A real copy, so the profile never depends on a symlink into the source tree.
tar -C "$INSTALL_DIR" -cf - . | tar -C "$LINK_DIR" -xf -
echo "Copied into: $LINK_DIR"

echo
echo "Restart DeepSeek Harness to load the plugin."
echo
