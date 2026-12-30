#!/usr/bin/env bash
. "$(dirname "$0")/common.sh"

trivy fs --quiet --scanners vuln --include-dev-deps --format json --output /reports/trivy-fs.json app/package-lock.json
node ci/gates.mjs sca reports/trivy-fs.json app/package-lock.json
