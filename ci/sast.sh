#!/usr/bin/env bash
. "$(dirname "$0")/common.sh"

scanner "$SEMGREP_IMAGE" semgrep --metrics=off --test ci/semgrep

# --disable-nosem: a comment in the code cannot hide a finding; only security/suppressions.json can.
#
# Left out: vulnerable-lab
#   Reason: it is vulnerable on purpose, for the VAPT, and it is never deployed. The last step uses it.
#   Date: 2026-12-29 · Owner: SorryIWinxX
# Left out: ci/semgrep/nestjs.ts
#   Reason: the unsafe examples that test our own rules. It never runs.
#   Date: 2026-12-29 · Owner: SorryIWinxX
scanner "$SEMGREP_IMAGE" semgrep scan --metrics=off --disable-nosem --quiet \
  --config p/typescript --config p/nodejs --config p/react --config p/jwt --config p/owasp-top-ten \
  --config p/dockerfile --config p/docker-compose --config p/github-actions --config ci/semgrep/nestjs.yaml \
  --exclude vulnerable-lab --exclude ci/semgrep/nestjs.ts --json --output /reports/semgrep.json .
node ci/gates.mjs sast reports/semgrep.json

# A scanner that finds nothing could be a broken scanner: it must find the SQL injection of the lab.
scanner "$SEMGREP_IMAGE" semgrep scan --metrics=off --quiet --config ci/semgrep/nestjs.yaml \
  --json --output /reports/semgrep-lab.json vulnerable-lab/app/src
if node ci/gates.mjs sast reports/semgrep-lab.json; then
  echo "FAIL: Semgrep did not find the SQL injection of the lab." >&2
  exit 1
fi
echo "ok: the gate blocks the lab, as it should"
