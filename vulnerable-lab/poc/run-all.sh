#!/usr/bin/env bash
# Ejecuta todos los PoC contra AMBOS modos (vulnerable y fixed) y arma una tabla.
# Captura la evidencia cruda en docs/vapt/evidence/.
# Compatible con bash 3.2 (macOS). Uso: ./run-all.sh
set -uo pipefail
cd "$(dirname "$0")"

REPO_ROOT="$(cd ../.. && pwd)"
export EVIDENCE_DIR="${EVIDENCE_DIR:-$REPO_ROOT/docs/vapt/evidence}"
mkdir -p "$EVIDENCE_DIR"

# id : script : nombre legible
POCS=(
  "V01|v01-sqli|SQL injection"
  "V02|v02-jwt-none|JWT alg:none"
  "V03|v03-ssrf|SSRF"
  "V04|v04-xxe|XXE"
  "V05|v05-mass-assignment|Mass assignment"
  "V06|v06-path-traversal|Path traversal"
  "V07|v07-brute-force|Sin rate limit"
  "V08|v08-pii-logs|PII en logs"
  "V09|v09-idor|IDOR"
  "V10|v10-hardcoded-credential|Credencial hardcoded"
  "B01|b01-stored-xss|Stored XSS"
  "B02|b02-open-redirect|Open redirect"
  "B03|b03-cors|CORS mal configurado"
)

rm -f "$EVIDENCE_DIR"/V*-*.txt "$EVIDENCE_DIR"/B*-*.txt 2>/dev/null
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "== Ejecutando PoC (vulnerable: explota | fixed: bloquea + flujo legitimo) =="
# En paralelo donde es seguro; V07 (fuerza bruta, contador por IP) en serie.
for row in "${POCS[@]}"; do
  id="${row%%|*}"; rest="${row#*|}"; script="${rest%%|*}"
  if [ "$script" = v07-brute-force ]; then
    bash "./$script.sh" vulnerable > "$TMP/${id}_v.log" 2>&1
    bash "./$script.sh" fixed      > "$TMP/${id}_f.log" 2>&1
  else
    bash "./$script.sh" vulnerable > "$TMP/${id}_v.log" 2>&1 &
    bash "./$script.sh" fixed      > "$TMP/${id}_f.log" 2>&1 &
  fi
done
wait

printf '\n%-5s | %-22s | %-12s | %-12s\n' "ID" "Fallo" "vulnerable" "fixed"
printf -- '------+------------------------+--------------+-------------\n'
good=0; total=0
for row in "${POCS[@]}"; do
  id="${row%%|*}"; name="${row##*|}"
  total=$((total+2))
  if grep -q '^PASS' "$TMP/${id}_v.log" 2>/dev/null; then sv="OK explota"; good=$((good+1)); else sv="X FALLO"; fi
  if grep -q '^PASS' "$TMP/${id}_f.log" 2>/dev/null; then sf="OK bloquea"; good=$((good+1)); else sf="X FALLO"; fi
  printf '%-5s | %-22s | %-12s | %-12s\n' "$id" "$name" "$sv" "$sf"
done

echo
echo "Resultado: $good/$total verificaciones OK. Evidencia en: ${EVIDENCE_DIR#"$REPO_ROOT"/}"
[ "$good" = "$total" ]
