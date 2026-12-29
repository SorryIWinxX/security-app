import * as dns from 'node:dns/promises';
import * as net from 'node:net';
import * as http from 'node:http';
import * as https from 'node:https';

/** Rangos privados / internos que nunca deben alcanzarse desde /fetch. */
export function isBlockedIp(ip: string): boolean {
  const fam = net.isIP(ip);
  if (fam === 4) {
    const p = ip.split('.').map(Number);
    if (p[0] === 10) return true;
    if (p[0] === 127) return true; // loopback
    if (p[0] === 0) return true;
    if (p[0] === 169 && p[1] === 254) return true; // link-local (metadata)
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true; // CGNAT
    if (p[0] >= 224) return true; // multicast / reservado
    return false;
  }
  if (fam === 6) {
    const a = ip.toLowerCase();
    if (a === '::1' || a === '::') return true;
    if (a.startsWith('fe80') || a.startsWith('fc') || a.startsWith('fd')) return true; // link-local / ULA
    // IPv4 mapeada (::ffff:169.254.169.254)
    const m = a.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (m) return isBlockedIp(m[1]);
    if (a === '::ffff:a9fe:a9fe' || a.includes('a9fe:a9fe')) return true;
    return false;
  }
  return true; // forma desconocida -> bloquear
}

/**
 * Resuelve el host y comprueba TODAS las IPs. `getaddrinfo` normaliza notaciones
 * alternativas (decimal 2130706433, hex 0x..., octal), asi que validar las IPs
 * resueltas las cubre. Devuelve la IP fijada para evitar DNS rebinding.
 */
async function resolveSafe(hostname: string): Promise<{ ip: string; family: number }> {
  let addrs: { address: string; family: number }[];
  const lit = net.isIP(hostname);
  if (lit) addrs = [{ address: hostname, family: lit }];
  else addrs = await dns.lookup(hostname, { all: true });
  if (addrs.length === 0) throw new Error('No resuelve.');
  for (const a of addrs) {
    if (isBlockedIp(a.address)) throw new Error(`Destino interno bloqueado: ${a.address}`);
  }
  return { ip: addrs[0].address, family: addrs[0].family };
}

/**
 * GET seguro: solo http/https, valida el destino, FIJA la IP resuelta en el
 * socket (anti rebinding) y revalida en cada redireccion (hasta 5).
 */
export async function safeFetch(rawUrl: string, maxRedirects = 5): Promise<{ status: number; body: string }> {
  let url = new URL(rawUrl);
  for (let i = 0; i <= maxRedirects; i++) {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Solo se permite http/https.');
    }
    const { ip } = await resolveSafe(url.hostname);
    const res = await requestPinned(url, ip);
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = new URL(res.location, url); // revalida en el siguiente ciclo
      continue;
    }
    return { status: res.status, body: res.body };
  }
  throw new Error('Demasiadas redirecciones.');
}

function requestPinned(
  url: URL,
  pinnedIp: string,
): Promise<{ status: number; location?: string; body: string }> {
  const mod = url.protocol === 'https:' ? https : http;
  const opts: http.RequestOptions = {
    method: 'GET',
    protocol: url.protocol,
    hostname: url.hostname,
    path: url.pathname + url.search,
    headers: { host: url.host },
    timeout: 4000,
    // Fija la IP ya validada: el socket NO vuelve a resolver DNS. El callback debe
    // honrar la bandera `all`: con HTTPS hacia un host por nombre (p. ej. tras una
    // redireccion) Node llama a lookup con { all: true } y espera un ARRAY; devolver
    // un string ahi provoca "Invalid IP address: undefined".
    lookup: (_h, options, cb) => {
      const family = net.isIP(pinnedIp);
      if (options && (options as { all?: boolean }).all) {
        cb(null, [{ address: pinnedIp, family }] as any, undefined as any);
      } else {
        cb(null, pinnedIp as any, family);
      }
    },
  };
  return new Promise((resolve, reject) => {
    const req = mod.request(opts, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, location: res.headers.location, body: body.slice(0, 8192) }),
      );
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.end();
  });
}
