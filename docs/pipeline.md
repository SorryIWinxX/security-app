# Pipeline de seguridad

Definido en [`.github/workflows/pipeline.yml`](../.github/workflows/pipeline.yml). Corre en cada PR, en `main` y cada noche, porque aparecen vulnerabilidades nuevas sin que cambie el código.

> **Estado:** todas las etapas pasan en local con los mismos scripts e imágenes. Aún no se ha ejecutado en GitHub Actions.

## Etapas y bloqueos

| Etapa | Herramienta | Bloquea | Comprobación de que el bloqueo sirve |
|---|---|---|---|
| `secrets` | Gitleaks, también en pre-commit | Cualquier secreto en el historial | Genera una clave AWS, un JWT y una contraseña de BD, y exige encontrarlos |
| `sast` | Semgrep, reglas públicas y 4 propias | Hallazgo HIGH o CRITICAL sin supresión documentada | Debe encontrar la inyección SQL del laboratorio |
| `sca` | Trivy fs | CVSS ≥ 8.0 en dependencias directas, ≥ 9.0 en indirectas | Pruebas en los límites 7.9/8.0 y 8.9/9.0 |
| `image` | Trivy image | CRITICAL, con o sin parche; imagen sin tag o con `latest` | Pruebas |
| `iac` | Checkov | Cualquier fallo sin excepción documentada | Debe rechazar los puertos 22 y 3389 abiertos a `0.0.0.0/0` |
| `dast` | OWASP ZAP | Alerta HIGH; cobertura menor al 80 % del OpenAPI | Pruebas |
| `tests` | ESLint, Jest | Cualquier fallo | — |
| `gate` | [`ci/break-glass.mjs`](../ci/break-glass.mjs) | Si algo anterior no pasó y no hay break-glass válido | Pruebas contra una API de GitHub simulada |

Los límites están en [`ci/gates.mjs`](../ci/gates.mjs) y sus pruebas en [`ci/test`](../ci/test). Un escáner que no termina o no analiza nada cuenta como fallo.

Además:

- **SBOM:** CycloneDX JSON de la imagen, como artefacto `sbom-cyclonedx`. Solo se genera si la imagen pasó.
- **Alertas MEDIUM de ZAP:** en `main` y en la corrida nocturna abren un issue con la etiqueta `security/medium`, uno por tipo de alerta.

## Ejecutarlo en local

Necesita Docker, Node.js 22 o superior y `jq`.

```bash
node --test ci/test/*.test.mjs
ci/secrets.sh
ci/sast.sh
ci/sca.sh
ci/iac.sh
docker build -t security-app:ci app
ci/image.sh
ci/dast.sh     # unos 3 minutos; usa su propia base de datos, en el puerto 3100
```

Los reportes quedan en `reports/`, fuera de git.

## Reglas propias de Semgrep

En [`ci/semgrep/nestjs.yaml`](../ci/semgrep/nestjs.yaml), con casos que deben y no deben detectarse:

| Regla | Qué evita |
|---|---|
| `typeorm-query-with-interpolation` | SQL armado con valores dentro del texto (CWE-89) |
| `nest-owner-id-from-request` | Tomar de la petición la empresa o la persona que actúa (CWE-639) |
| `nest-public-write-without-limit` | Ruta pública de escritura sin límite de intentos (CWE-307) |
| `typeorm-synchronize-enabled` | Que TypeORM cambie o borre columnas al arrancar (CWE-1188) |

## Suprimir un hallazgo

Se agrega a [`security/suppressions.json`](../security/suppressions.json); hoy está vacío. Sin razón, fecha o responsable, el pipeline falla. Los comentarios `nosemgrep` no tienen efecto.

```json
[{ "gate": "sast", "rule": "id-de-la-regla", "path": "app/backend/src/x.ts", "reason": "…", "date": "2026-12-29", "owner": "usuario" }]
```

`path` es el archivo en `sast`, el paquete en `sca` e `image`, y el nombre de la alerta en `dast`. Las excepciones de Checkov van en el propio recurso de Terraform, con los mismos tres datos.

## DAST con sesión

El staging es temporal: la imagen recién construida y una base de datos vacía, dentro del runner.

- **Un token por rol.** Con uno solo, la mayoría de las operaciones respondería 403 y no se probaría nada.
- **Datos reales.** [`prepare.mjs`](../ci/dast/prepare.mjs) crea empresas, vacantes y postulaciones para que los ataques lleguen al código y no a un 404.
- **Cobertura.** Una operación cuenta solo si respondió 2xx. Última medición local: **32 de 32 (100 %)**, sin alertas altas ni medias.
- **Sin ataque activo:** cambiar la contraseña, eliminar la cuenta y restablecer los datos se llaman una vez, al final. Atacarlas cerraría la sesión o borraría los datos del escaneo.
- **Límite conocido:** el login y el registro responden 429 tras pocos intentos, así que ZAP les hace menos pruebas que al resto. Los cubren las pruebas de integración.

## Tiempo: 15 minutos como máximo

| Optimización | Efecto |
|---|---|
| Etapas en paralelo, sin esperas entre ellas | El total es el de la más lenta (ZAP) y no la suma |
| Caché de capas de Docker, de npm y de la base de Trivy | No se descarga ni compila lo que no cambió |
| Gitleaks incremental en los PR | Lee solo los commits del PR; `main` y la corrida nocturna leen todo el historial |
| Tope de 6 minutos al ataque de ZAP y tiempo máximo por job | Con 13 minutos para `dast` y 2 para `gate`, no puede pasar de 15, sin contar la espera por un runner |
| Un commit nuevo cancela la corrida anterior del PR | No se gastan runners en código viejo |

En local, ZAP tarda 3 min 20 s y las demás etapas menos de un minuto cada una.

## Break-glass

El procedimiento está en [`security/break-glass`](../security/break-glass/README.md): registro en el PR, 2 aprobaciones de CODEOWNERS, issue CRITICAL automático y vencimiento a las 72 horas.

## Configuración pendiente en GitHub

1. Agregar al menos dos colaboradores y ponerlos en [`CODEOWNERS`](../.github/CODEOWNERS). **Sin ellos, ningún break-glass puede pasar**, y con la protección de `main` activa tampoco un PR normal, porque el autor no puede aprobarse a sí mismo.
2. Proteger `main`, después de la primera corrida:

   ```bash
   gh api -X PUT repos/SorryIWinxX/security-app/branches/main/protection --input security/branch-protection.json
   ```
