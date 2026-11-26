#!/usr/bin/env bash
# Installs the Conversation favorites plugin into a DeepSeek Harness profile.
#   ./install.sh              # default profile: desktop
#   ./install.sh work         # another profile
set -euo pipefail

NAME='@local/dsh-chat-favorites'
PROFILE="${1:-desktop}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
PROFILE_DIR="$HOME/.dsh/profiles/$PROFILE"
MANIFEST="$PROFILE_DIR/package.json"

echo
echo "Conversation favorites installer"
echo "  plugin : $ROOT"
echo "  profile: $PROFILE_DIR"
echo

if [ ! -f "$MANIFEST" ]; then
  echo "找不到 DSH profile：$PROFILE_DIR" >&2
  echo "先启动一次 DeepSeek Harness，或用参数指定 profile 名。" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "需要 Node.js 来写入配置（未检测到 node）。" >&2
  exit 1
fi

cp "$MANIFEST" "$MANIFEST.bak-$(date +%Y%m%d%H%M%S)"
echo "已备份配置。"

node - "$MANIFEST" "$ROOT" "$NAME" <<'NODE'
const fs = require('fs')
const [file, root, name] = process.argv.slice(2)
const json = JSON.parse(fs.readFileSync(file, 'utf8'))
json.dependencies = json.dependencies || {}
json.dependencies[name] = 'link:' + root
json.dsh = json.dsh || {}
json.dsh.profile = json.dsh.profile || {}
const bundles = new Set(json.dsh.profile.bundles || [])
bundles.add(name)
json.dsh.profile.bundles = Array.from(bundles)
fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n')
NODE

SCOPE_DIR="$PROFILE_DIR/node_modules/@local"
LINK_DIR="$SCOPE_DIR/dsh-chat-favorites"
mkdir -p "$SCOPE_DIR"
rm -f "$LINK_DIR"
ln -s "$ROOT" "$LINK_DIR"
echo "已链接到：$LINK_DIR"

echo
echo "请重启 DeepSeek Harness 使改动生效。"
echo
