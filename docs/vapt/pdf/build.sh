#!/usr/bin/env bash
# Builds docs/vapt/reporte-vapt.pdf from the Markdown report: Pandoc writes the LaTeX, Tectonic compiles it.
# Needs Docker and Tectonic (brew install tectonic).
set -euo pipefail
cd "$(dirname "$0")/.."
docker run --rm -v "$PWD:/data" -w /data pandoc/core:3.8.2 reporte-vapt.md \
  --from gfm --to latex --template pdf/template.tex --lua-filter pdf/filter.lua --output pdf/reporte-vapt.tex
tectonic --outdir . pdf/reporte-vapt.tex
echo "docs/vapt/reporte-vapt.pdf"
