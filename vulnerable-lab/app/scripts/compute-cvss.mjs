#!/usr/bin/env node
// Calcula el Base Score de CVSS v3.1 a partir del vector, con la formula oficial
// (https://www.first.org/cvss/v3.1/specification-document, seccion 7.1).
// Uso:  node scripts/compute-cvss.mjs "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"
//       node scripts/compute-cvss.mjs --all   (todos los hallazgos del laboratorio)

const AV = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 };
const AC = { L: 0.77, H: 0.44 };
const UI = { N: 0.85, R: 0.62 };
const PR_U = { N: 0.85, L: 0.62, H: 0.27 };
const PR_C = { N: 0.85, L: 0.68, H: 0.5 };
const CIA = { N: 0, L: 0.22, H: 0.56 };

function roundup(input) {
  const i = Math.round(input * 100000);
  if (i % 10000 === 0) return i / 100000;
  return (Math.floor(i / 10000) + 1) / 10;
}

export function baseScore(vector) {
  const m = Object.fromEntries(
    vector
      .replace(/^CVSS:3\.1\//, '')
      .split('/')
      .map((p) => p.split(':')),
  );
  const scopeChanged = m.S === 'C';
  const pr = scopeChanged ? PR_C[m.PR] : PR_U[m.PR];
  const iss = 1 - (1 - CIA[m.C]) * (1 - CIA[m.I]) * (1 - CIA[m.A]);
  const impact = scopeChanged
    ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15)
    : 6.42 * iss;
  const exploitability = 8.22 * AV[m.AV] * AC[m.AC] * pr * UI[m.UI];
  let score;
  if (impact <= 0) score = 0;
  else if (scopeChanged) score = roundup(Math.min(1.08 * (impact + exploitability), 10));
  else score = roundup(Math.min(impact + exploitability, 10));
  return { score, impact: Math.round(impact * 10) / 10, exploitability: Math.round(exploitability * 10) / 10 };
}

export function severity(score) {
  if (score === 0) return 'None';
  if (score < 4) return 'Low';
  if (score < 7) return 'Medium';
  if (score < 9) return 'High';
  return 'Critical';
}

const FINDINGS = {
  V01: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
  V02: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N',
  V03: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H',
  V04: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:N/A:N',
  V05: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N',
  V06: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N',
  V07: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N',
  V08: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N',
  V09: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N',
  V10: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N',
  B01: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N',
  B02: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N',
  B03: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N',
};

const arg = process.argv[2];
if (arg === '--all') {
  for (const [id, vec] of Object.entries(FINDINGS)) {
    const r = baseScore(vec);
    console.log(`${id}\t${r.score}\t${severity(r.score)}\t${vec}`);
  }
} else if (arg) {
  const r = baseScore(arg);
  console.log(JSON.stringify({ vector: arg, ...r, severity: severity(r.score) }, null, 2));
} else {
  console.error('Uso: node scripts/compute-cvss.mjs "<vector>" | --all');
  process.exit(1);
}
