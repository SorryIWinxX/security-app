#!/usr/bin/env bash
# Looks for secrets in every commit, not only in the last one: a deleted secret is still public.
# SCAN_RANGE=base..head reads only those commits. Pull requests use it; main always reads them all.
. "$(dirname "$0")/common.sh"

# A worktree keeps its history in the main repository, so that folder is mounted too.
GIT_FOLDER="$(cd "$(git rev-parse --git-common-dir)" && pwd)"
docker run --rm -v "$ROOT:$ROOT:ro" -v "$GIT_FOLDER:$GIT_FOLDER:ro" -v "$REPORTS:/reports" -w "$ROOT" \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
  "$GITLEAKS_IMAGE" git ${SCAN_RANGE:+"--log-opts=$SCAN_RANGE"} --config .gitleaks.toml --redact --no-banner \
  --report-format json --report-path /reports/gitleaks.json "$ROOT"

# The rules have to find what they are for. The samples are built here, so no file holds a secret.
SAMPLE="$(mktemp -d)"
trap 'rm -r "$SAMPLE"' EXIT
random() { LC_ALL=C tr -dc "$1" </dev/urandom | head -c "$2" || true; }
b64() { printf '%s' "$1" | base64 | tr -d '=\n' | tr '/+' '_-'; }
printf 'aws_access_key_id = AKIA%s\n' "$(random 'A-Z2-7' 16)" >"$SAMPLE/aws.txt"
printf 'token = "%s.%s.%s"\n' "$(b64 '{"alg":"HS256","typ":"JWT"}')" "$(b64 '{"sub":"1234567890","name":"sample"}')" \
  "$(random 'A-Za-z0-9' 43)" >"$SAMPLE/jwt.txt"
printf '%s=%s\n' MYSQL_ROOT_PASSWORD "$(random 'A-Za-z0-9' 20)" >"$SAMPLE/database.txt"
chmod -R a+rX "$SAMPLE"
for kind in aws jwt database; do
  if docker run --rm -v "$SAMPLE/$kind.txt:/sample/$kind.txt:ro" -v "$ROOT/.gitleaks.toml:/config.toml:ro" \
    "$GITLEAKS_IMAGE" dir --config /config.toml --redact --no-banner --log-level error /sample; then
    echo "FAIL: the rules did not find the $kind sample." >&2
    exit 1
  fi
  echo "ok: the rules find the $kind sample"
done
