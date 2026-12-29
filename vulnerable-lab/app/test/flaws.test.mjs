// Pruebas automatizadas de los 13 fallos. Para cada uno comprueba:
//   - el payload malicioso FUNCIONA en modo vulnerable (puerto 4000)
//   - el payload malicioso es RECHAZADO y el flujo legitimo sigue OK en modo fixed (4001)
// Reutiliza los PoC de poc/ (cada uno sale 0 solo si se cumple lo esperado para
// su objetivo). Requiere la pila levantada: `docker compose up -d` en vulnerable-lab/.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const POC_DIR = fileURLToPath(new URL('../../poc/', import.meta.url));

const FLAWS = [
  ['V01', 'v01-sqli'],
  ['V02', 'v02-jwt-none'],
  ['V03', 'v03-ssrf'],
  ['V04', 'v04-xxe'],
  ['V05', 'v05-mass-assignment'],
  ['V06', 'v06-path-traversal'],
  ['V07', 'v07-brute-force'],
  ['V08', 'v08-pii-logs'],
  ['V09', 'v09-idor'],
  ['V10', 'v10-hardcoded-credential'],
  ['B01', 'b01-stored-xss'],
  ['B02', 'b02-open-redirect'],
  ['B03', 'b03-cors'],
];

async function poc(script, target) {
  try {
    const { stdout } = await run('bash', [`${POC_DIR}${script}.sh`, target], { cwd: POC_DIR });
    return { ok: true, out: stdout.trim() };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() };
  }
}

before(async () => {
  // Salud de ambos servicios antes de empezar.
  for (const [port, mode] of [[4000, 'vulnerable'], [4001, 'fixed']]) {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`).catch(() => null);
    assert.ok(res?.ok, `El servicio ${mode} (127.0.0.1:${port}) debe estar arriba. Ejecute docker compose up -d.`);
  }
});

for (const [id, script] of FLAWS) {
  test(`${id}: payload funciona en modo vulnerable`, async () => {
    const r = await poc(script, 'vulnerable');
    assert.ok(r.ok, `${id} deberia explotar en vulnerable:\n${r.out}`);
  });
  test(`${id}: payload rechazado y flujo legitimo OK en modo fixed`, async () => {
    const r = await poc(script, 'fixed');
    assert.ok(r.ok, `${id} deberia bloquear en fixed:\n${r.out}`);
  });
}
