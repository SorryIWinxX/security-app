#!/usr/bin/env bash
# V08 - Datos personales en logs (CWE-359 / Ley 1581). Evidencia = logs reales.
POC_ID=V08; source "$(dirname "$0")/lib.sh"
SVC="$TARGET"  # el nombre del servicio compose coincide con el modo
COMPOSE="$(dirname "$0")/../docker-compose.yml"
# Marcador en la contrasena: en vulnerable aparece en claro; en fixed se enmascara.
MARK="SuperSecret-$$-ZZ"
curl -s -o /dev/null -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  --data-binary "{\"email\":\"pii-probe@example.com\",\"password\":\"$MARK\"}"
sleep 1
LOGS="$(docker compose -f "$COMPOSE" logs --no-log-prefix "$SVC" 2>/dev/null | grep 'intento de login')"
# Para vulnerable, la linea con nuestro marcador; para fixed, la de pii-probe.
LAST="$(echo "$LOGS" | grep -e "$MARK" -e 'pii-probe@example.com' -e 'p\*\*\*@example.com' | tail -1)"
[ -z "$LAST" ] && LAST="$(echo "$LOGS" | tail -1)"
record "Ultima linea 'intento de login' del servicio '$SVC'" "$LAST"
if [ "$TARGET" = vulnerable ]; then
  echo "$LOGS" | grep -q "$MARK" && pass "contrasena y correo en claro en los logs" || fail "no se encontro PII en los logs"
else
  echo "$LOGS" | grep -q "$MARK" && fail "la contrasena sigue en claro en los logs"
  # PII en texto libre y nationalId, contra el sanitizador compilado del contenedor.
  FREE="$(docker compose -f "$COMPOSE" exec -T "$SVC" node -e '
    const { sanitize } = require("/app/dist/common/logger.js");
    console.log(JSON.stringify(sanitize({ nota: "escribir a ana.ruiz@example.com o al 3001234567", nationalId: "1090123456", ok: "texto normal" })));')"
  record "sanitize() con texto libre y nationalId" "$FREE"
  echo "$FREE" | grep -q 'ana.ruiz@\|3001234567\|1090123456' && fail "PII en texto libre sin enmascarar"
  echo "$FREE" | grep -q '"ok":"texto normal"' || fail "el sanitizador altera texto sin PII"
  # labLog completo, en los cinco niveles: PII en el mensaje y en los datos (stdout y stderr).
  LEVELS="$(docker compose -f "$COMPOSE" exec -T "$SVC" node -e '
    const { labLog } = require("/app/dist/common/logger.js");
    for (const level of ["log", "info", "warn", "error", "debug"]) {
      labLog(level, level + ": contacto ana.ruiz@example.com cedula 1090123456", { telefono: "3001234567" });
      labLog(level, level + ": solo mensaje, ana.ruiz@example.com");
    }' 2>&1)"
  record "labLog() con PII en el mensaje, en los cinco niveles" "$LEVELS"
  [ "$(echo "$LEVELS" | grep -c 'a\*\*\*@example.com')" = 10 ] || fail "faltan lineas saneadas en algun nivel"
  echo "$LEVELS" | grep -q 'ana.ruiz@\|3001234567\|1090123456' && fail "PII en claro en el mensaje de log"
  echo "$LAST" | grep -q '"password":"\*\*\*"' && pass "logs saneados (contrasena y correo enmascarados)" || fail "no se aplico el sanitizador"
fi
