// Servicio de metadatos FALSO (imita AWS IMDS en 169.254.169.254).
// Solo existe para demostrar el SSRF (V03). Las credenciales son OBVIAMENTE
// falsas y no sirven en ningun lado. No hay salida a internet.
import { createServer } from 'node:http';

const ROLE = 'fake-lab-role';

// gitleaks:allow  Credenciales FALSAS del laboratorio (objetivo del SSRF, V03).
// Reason: IMDS simulado; estas llaves no existen en AWS. Date: 2026-12-28 · Owner: SorryIWinxX
const FAKE_CREDENTIALS = {
  Code: 'Success',
  Type: 'AWS-HMAC',
  AccessKeyId: 'AKIAFAKEFAKEFAKELAB0', // gitleaks:allow credencial falsa (V03) 2026-12-28 SorryIWinxX
  SecretAccessKey: 'FAKEFAKEfakeSecretKeyForTheLabOnlyDoNotUse0', // gitleaks:allow credencial falsa (V03) 2026-12-28 SorryIWinxX
  Token: 'FAKE-SESSION-TOKEN-lab-only-no-sirve',
  Expiration: '2099-01-01T00:00:00Z',
};

const server = createServer((req, res) => {
  const url = req.url ?? '/';
  if (url === '/latest/meta-data/iam/security-credentials/') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end(ROLE);
  }
  if (url === `/latest/meta-data/iam/security-credentials/${ROLE}`) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(FAKE_CREDENTIALS, null, 2));
  }
  if (url.startsWith('/latest/meta-data')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end(`fake-metadata\niam/`);
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('fake IMDS (lab). Pruebe /latest/meta-data/iam/security-credentials/');
});

server.listen(80, '0.0.0.0', () => console.log('fake IMDS escuchando en :80'));
