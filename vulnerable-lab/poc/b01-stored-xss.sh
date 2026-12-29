#!/usr/bin/env bash
# BONUS - Stored XSS (CWE-79). El summary se refleja sin escapar en /card.
POC_ID=B01; source "$(dirname "$0")/lib.sh"
ID="$(curl -s -X POST "$BASE/api/candidates" -H 'Content-Type: application/json' \
  -d '{"name":"XSS","summary":"<script>alert(1)</script>"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).id)}catch{}})")"
CARD="$(curl -s "$BASE/api/candidates/$ID/card")"
record "GET /api/candidates/$ID/card" "$CARD"
if [ "$TARGET" = vulnerable ]; then
  echo "$CARD" | grep -q "<script>alert(1)</script>" && pass "script almacenado reflejado sin escapar (XSS)" || fail "no hubo XSS"
else
  echo "$CARD" | grep -q "<script>alert(1)</script>" && fail "el XSS sigue"
  echo "$CARD" | grep -q "&lt;script&gt;" && pass "summary escapado (sin XSS)" || fail "no se escapo el HTML"
fi
