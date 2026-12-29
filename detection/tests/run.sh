#!/usr/bin/env bash
# Valida las reglas Sigma y prueba cada una contra eventos. Necesita Docker.
set -euo pipefail
detection="$(cd "$(dirname "$0")/.." && pwd)"
image=fleetsec-sigma-tests

docker build --quiet --tag "$image" "$detection/tests" >/dev/null
sandbox() { docker run --rm --network none --read-only --tmpfs /tmp -v "$detection:/detection:ro" "$image" "$@"; }

echo '$ sigma version / pip list'
sandbox sh -c 'pip list 2>/dev/null | grep -i sigma'
echo; echo '$ sigma check --fail-on-issues (ATT&CK v14.1)'
sandbox python /detection/tests/sigma_check_v14.py /detection/sigma
echo; echo '$ python -m unittest'
sandbox python -m unittest discover -v -s /detection/tests 2>&1
