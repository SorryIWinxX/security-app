# Reporte VAPT — Laboratorio vulnerable (recruiting API)

- Fecha: 2026-12-28 · Actualizado: 2026-12-31 · Responsable: SorryIWinxX
- Alcance: `vulnerable-lab/` (API NestJS + MySQL), modo `vulnerable` (127.0.0.1:4000) vs
  `fixed` (127.0.0.1:4001). Datos ficticios. Todo en localhost.
- CVSS v3.1 calculado con la fórmula oficial de FIRST por `app/scripts/compute-cvss.mjs`
  (evidencia: `evidence/00-cvss-computed.txt`). Verificación de explotación y corrección:
  `evidence/00-run-all.txt` (26/26) y `app/test/flaws.test.mjs` (26 pruebas).
- SCA/escaneo de imagen: `evidence/00-trivy.txt`. El SAST corre en el pipeline con cuatro
  **reglas Semgrep propias** (`ci/semgrep/nestjs.yaml`) y comprueba que detecta la inyección SQL
  de este laboratorio.

---

## 1. Resumen ejecutivo (no técnico)

El laboratorio reproduce, de forma controlada, trece debilidades típicas de una aplicación
web del dominio de reclutamiento. Para cada una se probó que un atacante puede abusarla y
que la versión corregida la bloquea sin romper el uso legítimo.

**Riesgo global: CRÍTICO** en la versión sin corregir. Con datos reales, cualquiera en la
red podría leer datos personales de candidatos (cédula, correo, teléfono), robar las
credenciales de los reclutadores y suplantar al administrador, sin dejar apenas rastro.

**Los tres hallazgos más graves:**
1. **Inyección SQL (V01, 9.8):** una búsqueda permite leer toda la base de datos, incluidas
   las contraseñas de los reclutadores.
2. **Credencial en el código / sesión falsificable (V10 9.1 y V02 9.1):** hay una contraseña
   de administrador escrita en el código y los tokens de sesión se pueden falsificar; ambos
   dan control total.
3. **Acceso a servicios internos — SSRF (V03, 9.8):** la app, sin necesidad de autenticación,
   puede ser forzada a consultar la "metadata" interna y entregar credenciales de nube.

**Acción inmediata recomendada:** no exponer nunca este laboratorio; en una app real,
aplicar primero las correcciones de V01, V02 y V10 (consultas parametrizadas, verificación
estricta de JWT y secretos fuera del código), que ya están implementadas en el modo `fixed`.

**Impacto legal (Colombia, Ley 1581 de 2012):** varios fallos exponen datos personales de
candidatos. Esto compromete los principios de **seguridad y confidencialidad** (art. 4,
literales g y h) y los **deberes del Responsable** (art. 17). V08 incluye registro de datos
en claro en logs.

| ID  | Fallo                         | CVSS (calc.) | Severidad |
|-----|-------------------------------|--------------|-----------|
| V01 | SQL injection                 | 9.8          | Crítica   |
| V03 | SSRF                          | 9.8          | Crítica   |
| V02 | JWT alg:none                  | 9.1          | Crítica   |
| V10 | Credencial hardcodeada        | 9.1          | Crítica   |
| V05 | Mass assignment               | 9.1          | Crítica   |
| V04 | XXE                           | 8.6          | Alta      |
| V06 | Path traversal                | 7.5          | Alta      |
| V07 | Login sin rate limit          | 7.5          | Alta      |
| V08 | PII en logs                   | 7.5          | Alta      |
| V09 | IDOR                          | 6.5          | Media     |
| B02 | Open redirect                 | 6.1          | Media     |
| B03 | CORS mal configurado          | 6.1          | Media     |
| B01 | Stored XSS                    | 5.4          | Media     |

---

## 2. Hallazgos

> Convención: **PoC** = comando contra `:4000`; la **evidencia** incluye también la
> respuesta del modo `fixed` (`:4001`). Las **pruebas** están en `app/test/flaws.test.mjs`
> (dos por fallo: explota en vulnerable / bloquea + flujo legítimo en fixed) y en el PoC
> indicado, que sale 0 solo si ocurre lo esperado.

### V01 · SQL injection
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` = **9.8** (coincide con 9.8 ref.)
- **OWASP 2021:** A03 Injection · **CWE-89**
- **PoC:** `poc/v01-sqli.sh vulnerable`
  ```bash
  curl -s --get http://127.0.0.1:4000/api/candidates/search \
    --data-urlencode "role=x' UNION SELECT id,email,password FROM recruiters-- "
  ```
  Evidencia: `evidence/V01-vulnerable.txt` (filtra `dana-password-123`, …) y `evidence/V01-fixed.txt`.
- **Impacto C/I/A:** C alta (lectura total de la BD), I alta (`multipleStatements` permite
  escribir), A alta (DROP/DELETE). **Ley 1581:** expone datos personales de candidatos y
  credenciales; viola el principio de seguridad (art. 4 g).
- **Remediación:** consulta parametrizada con placeholder en
  `src/modules/candidates.controller.ts:35`. Prueba: V01 en `app/test/flaws.test.mjs`.

### V02 · JWT alg:none / clave vacía
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N` = **9.1** (coincide con 9.1 ref.)
- **OWASP 2021:** A07 Identification and Authentication Failures · **CWE-345**
- **PoC:** `poc/v02-jwt-none.sh vulnerable` — token con header `alg:none` y sin firma.
  Evidencia: `evidence/V02-vulnerable.txt` (devuelve `role:admin`) y `evidence/V02-fixed.txt` (401).
- **Impacto C/I/A:** C e I altas (suplantación de cualquier usuario, incl. admin). **Ley 1581:**
  acceso no autorizado a datos de terceros (art. 4 h, confidencialidad).
- **Remediación:** el servidor fija el algoritmo a HS256, exige clave ≥16 y compara en tiempo
  constante; rechaza `alg:none` en `src/common/jwt.ts:63` y `:68`. Prueba: V02 en `flaws.test.mjs`.

### V03 · SSRF
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` = **9.8** (ref. 8.8).
  **Diferencia explicada:** el endpoint `/api/fetch` del laboratorio responde **sin
  autenticación**, por lo que el vector real es `PR:N` (no `PR:L`). La referencia del enunciado
  (8.8) asume la "vista previa" como una función ya autenticada (`PR:L`). Se reporta lo
  observado: sin privilegios previos → 9.8.
- **OWASP 2021:** A10 Server-Side Request Forgery · **CWE-918**
- **PoC:** `poc/v03-ssrf.sh vulnerable`
  ```bash
  curl -s --get http://127.0.0.1:4000/api/fetch \
    --data-urlencode "url=http://169.254.169.254/latest/meta-data/iam/security-credentials/fake-lab-role"
  ```
  Evidencia: `evidence/V03-vulnerable.txt` (credenciales **falsas** del IMDS) y `evidence/V03-fixed.txt` (400).
- **Impacto C/I/A:** con credenciales de nube robadas, control amplio (C/I/A altas). **Ley 1581:**
  pivote hacia datos personales almacenados en la nube.
- **Remediación:** `safeFetch` valida esquema, resuelve el host y comprueba **todas** las IPs
  (cubre notaciones decimal/hex/octal vía getaddrinfo), bloquea rangos privados/loopback/
  link-local/IPv6 (`src/common/ssrf-guard.ts:7`), **fija la IP** en el socket para evitar DNS
  rebinding (`:88`) y revalida cada redirección (`:57`). Prueba: V03 en `flaws.test.mjs`;
  su flujo legítimo descarga una URL pública, así que requiere salida a internet.

### V04 · XXE
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:N/A:N` = **8.6** (coincide con 8.6 ref.)
- **OWASP 2021:** A05 Security Misconfiguration · **CWE-611**
- **Librería usada:** `libxmljs2` 0.37.0 (binding de libxml2). Es la opción mantenida que,
  con `noent:true`, resuelve entidades externas `file://`. Compila en Node 24 linux/arm64 y
  amd64 (prebuilds; toolchain de respaldo en el Dockerfile).
- **PoC:** `poc/v04-xxe.sh vulnerable`
  ```bash
  curl -s -X POST http://127.0.0.1:4000/api/cv/import -H 'Content-Type: application/xml' \
    --data-binary '<?xml version="1.0"?><!DOCTYPE cv [ <!ENTITY xxe SYSTEM "file:///etc/hostname"> ]><cv><name>&xxe;</name></cv>'
  ```
  Evidencia: `evidence/V04-vulnerable.txt` (lee el archivo) y `evidence/V04-fixed.txt` (400 + XML legítimo OK).
- **Impacto C/I/A:** C alta (lectura de archivos locales del contenedor). **Ley 1581:** lectura
  de archivos del servidor que pueden contener datos personales.
- **Remediación:** el parser se configura sin resolución de entidades externas y se rechaza
  todo DOCTYPE/ENTITY en `src/modules/cv.controller.ts:29` y `:37`. Prueba: V04 en `flaws.test.mjs`.

### V05 · Mass assignment
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N` = **9.1** (ref. 8.1).
  **Diferencia explicada:** el registro `POST /api/candidates` es **público** (`PR:N`),
  mientras que la referencia asume una cuenta previa (`PR:L`, de ahí 8.1). Con registro abierto
  la fórmula da 9.1. El impacto se puntúa por la **cadena completa demostrada** (ver PoC), no
  por el potencial.
- **OWASP 2021:** A08 Software and Data Integrity Failures · **CWE-915**
- **PoC:** `poc/v05-mass-assignment.sh vulnerable` — demuestra la escalada de extremo a extremo:
  ```bash
  # 1) registro público pidiendo rol admin via asignación masiva
  curl -s -X POST http://127.0.0.1:4000/api/candidates -H 'Content-Type: application/json' \
    -d '{"name":"Mallory","email":"mallory@evil.test","password":"...","access_level":"admin"}'
  # -> {"access_level":"admin"}  (un candidato de control, sin ese campo, recibe luego 403)
  # 2) iniciar sesión como ese candidato y usar la zona de administración
  #    GET  /api/admin/candidates        -> 200 + lee la PII (cédula, correo) de TODOS
  #    PATCH /api/admin/candidates/:id    -> 200, modifica la ficha de otra persona
  ```
  La autorización de `/api/admin/*` lee el rol vigente en la BD (`candidates.access_level`),
  no el del token; por eso la única vía de entrada es el campo escrito en el registro.
  Evidencia: `evidence/V05-vulnerable.txt` (control 403, admin 200, PII leída, PATCH 200) y
  `evidence/V05-fixed.txt` (queda `candidate`, 403 en GET y PATCH, 401 sin token, admin legítimo 200).
- **Impacto C/I/A:** confidencialidad alta (`C:H`, lectura de datos personales de todos los
  candidatos) e integridad alta (`I:H`, modificación de fichas ajenas); sin impacto en
  disponibilidad. **Ley 1581:** acceso y alteración no autorizados de datos personales
  (cédula, correo, teléfono) — vulnera los principios de seguridad y acceso restringido.
- **Remediación:** lista blanca de campos; `access_level` se fuerza a `'candidate'` en
  `src/modules/candidates.controller.ts`. La cuenta (`login_email`, `password_hash`) se deriva
  solo de `password`, nunca de claves crudas del cuerpo. Prueba: V05 en `flaws.test.mjs`.

### V06 · Path traversal
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` = **7.5** (coincide con 7.5 ref.)
- **OWASP 2021:** A01 Broken Access Control · **CWE-22**
- **PoC:** `poc/v06-path-traversal.sh vulnerable`
  ```bash
  curl -s --get http://127.0.0.1:4000/api/files --data-urlencode "file=../../../../../../etc/passwd"
  ```
  Evidencia: `evidence/V06-vulnerable.txt` (`/etc/passwd`) y `evidence/V06-fixed.txt` (crudo y codificado bloqueados, descarga legítima OK).
- **Impacto C/I/A:** C alta (lectura de archivos del servidor). **Ley 1581:** exposición de
  archivos con posibles datos personales.
- **Remediación:** se normaliza, se resuelve con `realpath` (symlinks) y se exige que el
  destino quede dentro del directorio; cubre rutas codificadas y absolutas en
  `src/modules/files.controller.ts`. Una secuencia `%xx` mal formada se traduce a **400**
  (no a un 500 sin controlar). Prueba: V06 en `flaws.test.mjs`.

### V07 · Login sin control de intentos
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` = **7.5** (coincide con 7.5 ref.)
- **OWASP 2021:** A07 Identification and Authentication Failures · **CWE-307**
- **PoC:** `poc/v07-brute-force.sh vulnerable` (wordlist mínima incorporada; limitado a localhost).
  Evidencia: `evidence/V07-vulnerable.txt` (adivina la contraseña) y `evidence/V07-fixed.txt` (HTTP 429).
- **Impacto C/I/A:** C alta (toma de cuentas por fuerza bruta). **Ley 1581:** acceso indebido a
  datos personales tras comprometer una cuenta.
- **Remediación:** límite de 5 intentos fallidos por IP+correo en 60 s (HTTP 429) y reset al
  acertar, en `src/modules/auth.controller.ts:27`, `:58`, `:70`. Prueba: V07 en `flaws.test.mjs`.

### V08 · Datos personales en logs
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` = **7.5** (coincide con 7.5 ref.)
- **OWASP 2021:** A09 Security Logging and Monitoring Failures · **CWE-359**
- **PoC:** `poc/v08-pii-logs.sh vulnerable` (evidencia = logs reales del contenedor).
  Evidencia: `evidence/V08-vulnerable.txt` (correo y contraseña en claro) y `evidence/V08-fixed.txt` (enmascarados).
- **Impacto C/I/A:** C alta (PII y secretos en logs). **Ley 1581:** tratamiento sin finalidad
  legítima y sin medidas de seguridad (art. 4 b y g); afecta a datos de candidatos.
- **Remediación:** sanitizador central `sanitize()` aplicado al **mensaje y a los datos** en
  **todos** los niveles de log (log, info, warn, error, debug) en `src/common/logger.ts`
  (`labLog`). Enmascara de dos formas: (1) por **nombre de clave**
  (password, email, token, national_id/`nationalId`, teléfono, cédula) y (2) por **patrón dentro
  de texto libre** —correo, teléfono, cédula/NIT y JWT incrustados en un mensaje—, que es el
  caso que antes se escapaba. Prueba: V08 en `flaws.test.mjs`.

### V09 · IDOR
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` = **6.5** (coincide con 6.5 ref.)
- **OWASP 2021:** A01 Broken Access Control · **CWE-639**
- **PoC:** `poc/v09-idor.sh vulnerable` — Dana (r1) lee la postulación `a3` de Omar (r2).
  Evidencia: `evidence/V09-vulnerable.txt` (nota privada ajena) y `evidence/V09-fixed.txt` (403 ajeno / 200 propio).
- **Impacto C/I/A:** C alta (datos de postulaciones ajenas). **Ley 1581:** acceso de un tercero
  a datos personales sin autorización (art. 4 h).
- **Remediación:** comprobación de propiedad (`owner_recruiter_id` o rol admin) en
  `src/modules/applications.controller.ts:26-27`. Prueba: V09 en `flaws.test.mjs`.

### V10 · Credencial hardcodeada
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N` = **9.1** (ref. 9.0).
  **Diferencia explicada:** se evalúa alcance *sin cambio* (el token forjado actúa dentro de la
  misma autoridad de la app) y sin impacto en disponibilidad; con esos valores la fórmula da
  9.1. No se fuerza al 9.0 de referencia (diferencia de 0.1 por redondeo/criterio de alcance).
- **OWASP 2021:** A07 Identification and Authentication Failures · **CWE-798**
- **PoC:** `poc/v10-hardcoded-credential.sh vulnerable`
  ```bash
  curl -s -X POST http://127.0.0.1:4000/api/auth/login -H 'Content-Type: application/json' \
    -d '{"email":"intruso@lab.local","password":"Adm1n-Lab-2026!"}'
  ```
  Evidencia: `evidence/V10-vulnerable.txt` (token de admin) y `evidence/V10-fixed.txt` (401).
  Además, al estar también hardcodeado el secreto de firma JWT (`src/common/secrets.ts:16`),
  quien lea el fuente puede forjar tokens HS256 válidos.
- **Impacto C/I/A:** C e I altas (control total como admin). **Ley 1581:** acceso administrativo
  a todos los datos personales.
- **Remediación:** el secreto de firma se lee del entorno (`JWT_SECRET`) y se ignora la puerta
  trasera en modo fixed: `src/common/secrets.ts:25-26` y `src/modules/auth.controller.ts:82`.
  Marcado con `gitleaks:allow` (motivo/fecha/owner). Prueba: V10 en `flaws.test.mjs`.

### B01 (bonus) · Stored XSS
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N` = **5.4**
- **OWASP 2021:** A03 Injection · **CWE-79**
- **PoC:** `poc/b01-stored-xss.sh vulnerable`. Evidencia: `evidence/B01-vulnerable.txt` / `-fixed.txt`.
- **Remediación:** se escapa el HTML del `summary`/`name` al renderizar la card en
  `src/modules/candidates.controller.ts:141-142` (`escapeHtml`, `:147`).

### B02 (bonus) · Open redirect
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N` = **6.1**
- **OWASP 2021:** A01 Broken Access Control · **CWE-601**
- **PoC:** `poc/b02-open-redirect.sh vulnerable`. Evidencia: `evidence/B02-vulnerable.txt` / `-fixed.txt`.
- **Remediación:** solo rutas internas que empiezan por `/` (y no `//` ni `/\`) en
  `src/modules/bonus.controller.ts:18`.

### B03 (bonus) · CORS mal configurado
- **CVSS v3.1:** `CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N` = **6.1**
- **OWASP 2021:** A05 Security Misconfiguration · **CWE-942**
- **PoC:** `poc/b03-cors.sh vulnerable`. Evidencia: `evidence/B03-vulnerable.txt` / `-fixed.txt`.
- **Remediación:** lista blanca de orígenes y sin reflejar `Origin` con credenciales en
  `src/main.ts:29-32`.

---

## 3. Superficie de ataque

| Método | Endpoint                         | Autenticación | Fallo(s)      | Estado |
|--------|----------------------------------|---------------|---------------|--------|
| GET    | `/api/health`                    | No            | —             | OK     |
| POST   | `/api/auth/login`                | No            | V07, V08, V10 | Vuln.  |
| POST   | `/api/auth/candidate-login`      | No            | —             | OK     |
| GET    | `/api/me`                        | Bearer JWT    | V02           | Vuln.  |
| GET    | `/api/candidates/search`         | No            | V01           | Vuln.  |
| POST   | `/api/candidates`                | No            | V05, V08      | Vuln.  |
| GET    | `/api/candidates/:id/card`       | No            | B01           | Vuln.  |
| GET    | `/api/admin/candidates`          | Bearer + admin| V05 (destino) | Vuln.  |
| PATCH  | `/api/admin/candidates/:id`      | Bearer + admin| V05 (destino) | Vuln.  |
| GET    | `/api/applications/:id`          | Bearer JWT    | V09           | Vuln.  |
| POST   | `/api/cv/import`                 | No            | V04           | Vuln.  |
| GET    | `/api/files`                     | No            | V06           | Vuln.  |
| GET    | `/api/fetch`                     | No            | V03           | Vuln.  |
| GET    | `/api/go`                        | No            | B02           | Vuln.  |
| (todos)| cabecera CORS                    | —             | B03           | Vuln.  |

"Estado" indica el modo `vulnerable` (:4000). En el modo `fixed` (:4001) todos quedan
corregidos y el flujo legítimo sigue funcionando (ver `evidence/00-run-all.txt`).

---

## 4. Notas sobre CVSS

Las puntuaciones las calcula `app/scripts/compute-cvss.mjs` con la fórmula oficial v3.1. Se
puntúa **lo observado en el laboratorio**, no el número de referencia del enunciado; cuando
difieren, se explica por qué (no se ajusta el vector para "cuadrar"):

- **V03 (9.8 vs 8.8 ref.):** `/api/fetch` responde sin autenticación → `PR:N`. La referencia
  asume la función ya autenticada (`PR:L`).
- **V05 (9.1 vs 8.1 ref.):** el registro `POST /api/candidates` es público (`PR:N`); la
  referencia 8.1 asume una cuenta previa (`PR:L`). El resto del vector coincide: la escalada se
  demuestra de extremo a extremo (lectura de PII ajena, `C:H`, y modificación de fichas, `I:H`).
- **V10 (9.1 vs 9.0 ref.):** se evalúa alcance sin cambio y sin impacto en disponibilidad;
  con esos valores la fórmula da 9.1 (diferencia de 0.1 por criterio de alcance/redondeo).

Las demás coinciden con la referencia.
