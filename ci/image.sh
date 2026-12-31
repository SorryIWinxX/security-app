#!/usr/bin/env bash
# Needs the image already built: docker build -t security-app:ci app
. "$(dirname "$0")/common.sh"
IMAGE="${IMAGE:-security-app:ci}"

node ci/gates.mjs pins
# From a file, so that the scanner does not need the Docker socket, which gives control of the machine.
docker save --output "$REPORTS/image.tar" "$IMAGE"
trap 'unlink "$REPORTS/image.tar"' EXIT
trivy image --input /reports/image.tar --quiet --scanners vuln --format json --output /reports/trivy-image.json
node ci/gates.mjs image reports/trivy-image.json

# Only an image that passed gets an SBOM.
trivy image --input /reports/image.tar --quiet --format cyclonedx --output /reports/sbom.cdx.json
node -e '
  const { readFileSync, writeFileSync } = require("node:fs");
  const [file, version] = process.argv.slice(1);
  const sbom = JSON.parse(readFileSync(file, "utf8"));
  if (sbom.bomFormat !== "CycloneDX" || !sbom.components?.some(({ name }) => name === "core")) {
    throw new Error("The SBOM is not CycloneDX or it lacks the packages of the app.");
  }
  // Trivy names it after the temporary file.
  Object.assign(sbom.metadata.component, { name: "security-app", version });
  writeFileSync(file, JSON.stringify(sbom, null, 2));
  console.log(`SBOM: CycloneDX ${sbom.specVersion}, ${sbom.components.length} components`);
' "$REPORTS/sbom.cdx.json" "$(git rev-parse HEAD)"
