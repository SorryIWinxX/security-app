#!/usr/bin/env bash
. "$(dirname "$0")/common.sh"

docker run --rm -v "$ROOT/terraform:/tf:ro" -w /tf "$CHECKOV_IMAGE" -d . --config-file .checkov.yaml

# The gate has to reject ports 22 and 3389 open to the world. It checks both rules by name, because
# Checkov also ends with an error when it cannot run.
docker run --rm -v "$ROOT/terraform/checkov-fixtures/open-admin-ports:/tf:ro" -w /tf "$CHECKOV_IMAGE" \
  -d . --framework terraform --check CKV_AWS_24,CKV_AWS_25 --output json --soft-fail >"$REPORTS/checkov-negative.json"
for check in CKV_AWS_24 CKV_AWS_25; do
  jq -e --arg check "$check" '[.results.failed_checks[].check_id] | index($check)' \
    "$REPORTS/checkov-negative.json" >/dev/null || { echo "FAIL: $check did not reject the open port." >&2; exit 1; }
  echo "ok: $check rejects the open port"
done
