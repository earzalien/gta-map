#!/usr/bin/env bash
# Déploiement déclenché par GitHub Actions (clé CI restreinte à ce script).
#
#   /home/ubuntu/gta-map/deploy/remote-deploy.sh
#
# La clé utilisée dans authorized_keys est préfixée par
#   command="/home/ubuntu/gta-map/deploy/remote-deploy.sh"
# : elle ne peut lancer que ce script, quel que soit l'argument fourni.
set -euo pipefail

APP=/home/ubuntu/gta-map
LOG=/home/ubuntu/gta-map-deploy.log
LOCK=/tmp/gta-map-deploy.lock

exec 9>"$LOCK"
if ! flock -n 9; then
  echo "déploiement déjà en cours" >&2
  exit 1
fi

{
  echo "=== $(date -u '+%Y-%m-%dT%H:%M:%SZ') déploiement demandé"
  cd "$APP"

  git fetch --quiet origin dev
  git checkout --quiet dev
  git reset --quiet --hard origin/dev

  cd deploy
  docker compose -f docker-compose.prod.yml --env-file ../.env.prod up -d --build

  # Le cache de build atteignait 10 Go : on le borne.
  docker builder prune -f --keep-storage 3GB >/dev/null 2>&1 || true

  echo "=== $(date -u '+%Y-%m-%dT%H:%M:%SZ') terminé (commit $(cd "$APP" && git rev-parse --short HEAD))"
} 2>&1 | tee -a "$LOG"
