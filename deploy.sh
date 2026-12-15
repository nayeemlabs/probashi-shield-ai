#!/usr/bin/env bash
set -euo pipefail

# ProbashiShield AI one-command GitHub sync + live deploy
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMMIT_MSG="${1:-chore(release): deploy ProbashiShield AI v2.0 UI/UX & docs update}"
export PROBASHI_DEPLOYING=1

# Ensure Windows npm global bin is on PATH when running under Git Bash
if [[ -n "${APPDATA:-}" ]]; then
  if command -v cygpath >/dev/null 2>&1; then
    export PATH="$PATH:$(cygpath -u "$APPDATA")/npm"
  else
    export PATH="$PATH:$APPDATA/npm"
  fi
fi
WRANGLER_BIN="$(command -v wrangler || command -v wrangler.cmd)"
FIREBASE_BIN="$(command -v firebase || command -v firebase.cmd || true)"

echo ""
echo "=== [1/5] Building web app + prerendering 26 static routes ==="
cd "$ROOT_DIR/web"
npm run build

echo ""
echo "=== [2/5] Syncing with GitHub (origin/main) via git & gh CLI ==="
cd "$ROOT_DIR"
if [[ -n "$(git status --porcelain)" ]]; then
  git add -A
  git commit -m "$COMMIT_MSG"
fi
if command -v gh >/dev/null 2>&1; then
  gh auth status >/dev/null 2>&1 || true
fi
git push origin main

echo ""
echo "=== [3/5] Deploying to Cloudflare Pages (probashi-shield) ==="
"$WRANGLER_BIN" pages deploy "$ROOT_DIR/web/dist" --project-name probashi-shield --branch main --commit-dirty=true

echo ""
echo "=== [4/5] Deploying Firebase Firestore rules ==="
if [[ -n "$FIREBASE_BIN" ]]; then
  "$FIREBASE_BIN" deploy --only firestore:rules --project probashi-shield || echo "Warning: Firestore rules deploy skipped or failed"
fi

echo ""
echo "=== [5/5] Deploying Cloudflare API Worker (probashi-api) ==="
cd "$ROOT_DIR/workers/api"
"$WRANGLER_BIN" deploy

echo ""
echo "Done! GitHub (origin/main) + Live site updated: https://probashi-shield.pages.dev"
