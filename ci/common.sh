# Shared by the stages. Each stage runs the same way here and in GitHub Actions: `ci/<stage>.sh`.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPORTS="$ROOT/reports"
mkdir -p "$REPORTS"
cd "$ROOT"
set -a
. ci/images.env
set +a

# Reads the repository but cannot change it; only reports/ can be written.
scanner() {
  local image=$1
  shift
  docker run --rm -v "$ROOT:/src:ro" -v "$REPORTS:/reports" -w /src "$image" "$@"
}

# Runs as the current user, so that GitHub Actions can save the vulnerability database in its cache.
trivy() {
  local cache="$HOME/.cache/trivy"
  mkdir -p "$cache"
  docker run --rm --user "$(id -u):$(id -g)" -v "$ROOT:/src:ro" -v "$REPORTS:/reports" -v "$cache:/cache" \
    -e TRIVY_CACHE_DIR=/cache -w /src "$TRIVY_IMAGE" "$@"
}
