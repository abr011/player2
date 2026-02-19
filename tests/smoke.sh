#!/usr/bin/env bash
# Smoke test for player2 audiobook PWA
# Usage: ./tests/smoke.sh [BASE_URL]

BASE_URL="${1:-http://localhost:3000}"
FAIL=0
PASS=0

check() {
  local desc="$1"
  local url="$2"
  local status
  status=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null)
  if [ "$status" = "200" ]; then
    echo "  PASS: $desc ($status)"
    PASS=$((PASS + 1))
  else
    echo "  FAIL: $desc (got $status)"
    FAIL=$((FAIL + 1))
  fi
}

echo "=== Smoke Test: player2 ==="
echo "Base URL: $BASE_URL"
echo ""

# --- Route checks ---
echo "[Routes]"
check "index.html" "$BASE_URL/"
check "index.html direct" "$BASE_URL/index.html"

# --- Asset checks ---
echo ""
echo "[Assets]"
check "styles.css" "$BASE_URL/css/styles.css"
check "app.js" "$BASE_URL/js/app.js"
check "player.js" "$BASE_URL/js/player.js"
check "data.js" "$BASE_URL/js/data.js"
check "manifest.json" "$BASE_URL/manifest.json"
check "sw.js" "$BASE_URL/sw.js"

# --- Content checks ---
echo ""
echo "[Content]"
BODY=$(curl -s "$BASE_URL/")
if echo "$BODY" | grep -q "Moje knihy"; then
  echo "  PASS: Page contains 'Moje knihy'"
  PASS=$((PASS + 1))
else
  echo "  FAIL: Page missing 'Moje knihy'"
  FAIL=$((FAIL + 1))
fi

if echo "$BODY" | grep -q 'type="module"'; then
  echo "  PASS: ES module script tag present"
  PASS=$((PASS + 1))
else
  echo "  FAIL: Missing ES module script tag"
  FAIL=$((FAIL + 1))
fi

if echo "$BODY" | grep -q 'manifest.json'; then
  echo "  PASS: PWA manifest linked"
  PASS=$((PASS + 1))
else
  echo "  FAIL: PWA manifest not linked"
  FAIL=$((FAIL + 1))
fi

# --- JS module check ---
echo ""
echo "[JS Modules]"
APP_JS=$(curl -s "$BASE_URL/js/app.js")
if echo "$APP_JS" | grep -q "import.*AudioPlayer"; then
  echo "  PASS: app.js imports AudioPlayer"
  PASS=$((PASS + 1))
else
  echo "  FAIL: app.js missing AudioPlayer import"
  FAIL=$((FAIL + 1))
fi

if echo "$APP_JS" | grep -q "import.*DEMO_BOOKS"; then
  echo "  PASS: app.js imports DEMO_BOOKS"
  PASS=$((PASS + 1))
else
  echo "  FAIL: app.js missing DEMO_BOOKS import"
  FAIL=$((FAIL + 1))
fi

DATA_JS=$(curl -s "$BASE_URL/js/data.js")
if echo "$DATA_JS" | grep -q "book-001"; then
  echo "  PASS: data.js contains demo books"
  PASS=$((PASS + 1))
else
  echo "  FAIL: data.js missing demo books"
  FAIL=$((FAIL + 1))
fi

# --- Summary ---
echo ""
echo "=== Results: $PASS passed, $FAIL failed ==="
exit $FAIL
