#!/usr/bin/env bash
# Runs every check without an AWS account and saves the real output in docs/terraform/.
# Needs Docker. It never runs apply and never reads ~/.aws.
set -euo pipefail

IMAGE="hashicorp/terraform:1.17.3@sha256:6d6999dfef9c3b8c2e2b34bd13cd8c5f856b17565933d505c62add4893891a0f"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$(cd "$ROOT/.." && pwd)/docs/terraform"
. "$ROOT/../ci/images.env"
ENVIRONMENT=environments/prod
MODULE=modules/security-baseline
mkdir -p "$OUT"

tf() {
  local dir=$1
  shift
  docker run --rm \
    -v "$ROOT:/tf" -v fleetsec-tf-cache:/cache -w "/tf/$dir" \
    -e TF_PLUGIN_CACHE_DIR=/cache -e CHECKPOINT_DISABLE=1 \
    -e AWS_ACCESS_KEY_ID=dummy -e AWS_SECRET_ACCESS_KEY=dummy \
    "$IMAGE" "$@"
}

# In Docker, not from Homebrew: that build of the same version skips the CKV2 checks without a warning.
checkov() {
  docker run --rm -v "$PWD:/tf:ro" -w /tf "$CHECKOV_IMAGE" "$@"
}

# save <file> <expected exit code> <command...>: shows and stores the output, then checks the exit code.
save() {
  local file=$1 expected=$2 code=0
  shift 2
  { printf '$ %s\n\n' "$*"; "$@" 2>&1; } | sed 's/[[:space:]]*$//' >"$OUT/$file.tmp" || code=${PIPESTATUS[0]}
  { cat "$OUT/$file.tmp"; printf '\nexit code: %s\n' "$code"; } | cat -s >"$OUT/$file"
  unlink "$OUT/$file.tmp"
  if [ "$code" -ne "$expected" ]; then
    cat "$OUT/$file"
    echo "FAIL: $file returned $code, expected $expected" >&2
    exit 1
  fi
  echo "ok: $file (exit code $code)"
}

tf "$ENVIRONMENT" init -input=false -lockfile=readonly >/dev/null
tf "$MODULE" init -input=false -lockfile=readonly >/dev/null

save fmt.txt 0 tf . fmt -check -diff -recursive
save validate.txt 0 tf "$ENVIRONMENT" validate -no-color
save test.txt 0 tf "$MODULE" test -no-color
save plan.txt 0 tf "$ENVIRONMENT" plan -no-color -input=false -lock=false -var-file=example.tfvars -var offline=true

cd "$ROOT"
save checkov.txt 0 checkov -d . --config-file .checkov.yaml
save checkov-skips.txt 0 grep -rn --include='*.tf' 'checkov:skip=' modules environments

# Exit code 1 is the expected result here: Checkov must reject the open ports. It runs inside the
# fixture folder because Checkov loads .checkov.yaml from the current one, which skips the fixture.
cd "$ROOT/checkov-fixtures/open-admin-ports"
save checkov-negative.txt 1 checkov -d . --framework terraform --compact --quiet --check CKV_AWS_24,CKV_AWS_25
