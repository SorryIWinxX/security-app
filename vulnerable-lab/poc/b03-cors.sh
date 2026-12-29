#!/usr/bin/env bash
# BONUS - CORS mal configurado (CWE-942). Refleja cualquier Origin con credenciales.
POC_ID=B03; source "$(dirname "$0")/lib.sh"
HDRS="$(curl -s -o /dev/null -D - "$BASE/api/health" -H 'Origin: https://evil.example')"
record "Cabeceras CORS para Origin: https://evil.example" "$(echo "$HDRS" | grep -i 'access-control' || echo '(ninguna)')"
if [ "$TARGET" = vulnerable ]; then
  echo "$HDRS" | grep -qi "access-control-allow-origin: https://evil.example" \
    && echo "$HDRS" | grep -qi "access-control-allow-credentials: true" \
    && pass "ACAO refleja el origen del atacante + credenciales" || fail "CORS no permisivo"
else
  echo "$HDRS" | grep -qi "access-control-allow-origin: https://evil.example" && fail "CORS aun refleja el origen"
  pass "origen no permitido no recibe ACAO"
fi
