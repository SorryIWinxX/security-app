#!/usr/bin/env bash
# Needs the image already built: docker build -t security-app:ci app
. "$(dirname "$0")/common.sh"
export IMAGE="${IMAGE:-security-app:ci}"
export STAGING_PORT="${STAGING_PORT:-3100}"

# The work folder has tokens, so it is temporary and it is never uploaded. ZAP runs as another user.
WORK="$(mktemp -d)"
chmod 777 "$WORK"
node app/scripts/ensure-env.mjs
# --project-name wins over COMPOSE_PROJECT_NAME, which a local .env can have. Without it, the cleanup
# below would delete the database of the app that somebody is using on this machine.
PROJECT=security-app-staging
staging() { docker compose --project-name "$PROJECT" --env-file app/.env -f app/docker-compose.yml -f ci/dast/compose.yaml "$@"; }
finish() {
  staging down --volumes --timeout 5 >/dev/null 2>&1 || true
  rm -r "$WORK"
}
trap finish EXIT

staging up --detach --wait --no-build --quiet-pull
node ci/dast/prepare.mjs "http://127.0.0.1:$STAGING_PORT" "$WORK"
chmod -R a+rwX "$WORK"

# ZAP ends with 2 on warnings. The gate reads the reports; here only a failure of ZAP itself counts.
# The lines "Job ... set ..." are left out because they print the tokens, and the log is public.
code=0
docker run --rm --network "${PROJECT}_default" -v "$WORK:/zap/wrk" "$ZAP_IMAGE" \
  zap.sh -cmd -silent -autorun /zap/wrk/plan.yaml \
  | { grep -vE '^Job [^ ]+ set ' || true; } || code=$?
[ "$code" -eq 0 ] || [ "$code" -eq 2 ] || { echo "FAIL: ZAP ended with $code." >&2; exit 1; }

cp "$WORK/zap.json" "$WORK/zap.html" "$REPORTS/"
node ci/gates.mjs dast reports/zap.json "$WORK/openapi-full.json" "$WORK/history.har"
