#!/usr/bin/env bash
# Récupère les tuiles gtadb (CC BY 4.0) via un checkout partiel du dépôt.
#
#   ./scripts/fetch-tiles.sh [zoom_max] [destination]
#
# Exemple : ./scripts/fetch-tiles.sh 4 public/tiles
# Sur le VPS : ./scripts/fetch-tiles.sh 6 /srv/gta/tiles
set -euo pipefail

MAX="${1:-4}"
DEST="${2:-public/tiles}"
REPO="https://github.com/rolux/gtadb.org"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"

cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT

echo "→ clone partiel (tuiles zoom 0..$MAX)"
git clone --filter=blob:none --no-checkout --depth 1 "$REPO" "$TMP" >/dev/null 2>&1
cd "$TMP"
git sparse-checkout init --no-cone

patterns=()
for z in $(seq 0 "$MAX"); do
  patterns+=("/maps/tiles/6/day/$z/*")
done
git sparse-checkout set --no-cone "${patterns[@]}"
git checkout -q

mkdir -p "$ROOT/$DEST"
for z in $(seq 0 "$MAX"); do
  mkdir -p "$ROOT/$DEST/$z"
  if [ -d "maps/tiles/6/day/$z" ]; then
    cp maps/tiles/6/day/"$z"/*.jpg "$ROOT/$DEST/$z"/
  fi
done

echo "→ $(find "$ROOT/$DEST" -name '*.jpg' | wc -l) tuiles dans $DEST"
du -sh "$ROOT/$DEST"
