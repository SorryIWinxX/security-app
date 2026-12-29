# ADR 0006: diseño del laboratorio vulnerable

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
El ADR 0002 decidió un `vulnerable-lab/` separado con V01–V10. Faltaba definir cómo
conviven el código vulnerable y el corregido, y cómo se prueba cada fallo sin exponer
nada.

## Decisión
Una sola imagen NestJS + TypeScript (MySQL 8.4.13) corre en dos modos según `LAB_MODE`:
`vulnerable` (127.0.0.1:4000) y `fixed` (127.0.0.1:4001). Sin un valor válido, el proceso
no arranca. Cada endpoint tiene las dos implementaciones una al lado de la otra y ramifica
con `isFixed()`, para que la diferencia se lea en el mismo archivo.

El SSRF (V03) apunta a un servicio de metadatos **falso** con IP estática
`169.254.169.254` en una red bridge con subred `169.254.169.0/24`. Docker aceptó esa
subred link-local en esta máquina; si no la aceptara, se usaría otra IP interna
(p. ej. `10.88.0.254`) y el guard la bloquearía igual. No se usó `internal: true` porque
impide la IP link-local del metadata; el aislamiento lo da que nada se publica fuera de
`127.0.0.1`.

El XXE (V04) usa `libxmljs2` (binding de libxml2 real), la única librería mantenida que,
configurada con `noent`, resuelve entidades externas `file://`. Compila en Node 24
linux/arm64 y amd64 (prebuilds; el Dockerfile trae toolchain de respaldo).

Cada fallo tiene un PoC en `poc/` que sale 0 solo si ocurre lo esperado para su objetivo,
un `run-all` que arma la tabla y guarda evidencia real en `docs/vapt/evidence/`, y pruebas
`node:test`. El CVSS del reporte lo calcula un script con la fórmula oficial v3.1.

## Consecuencias
- El revisor compara vulnerable vs corregido en el mismo código y en vivo.
- El laboratorio nunca se despliega ni sale a internet en ejecución.
- `libxmljs2` arrastra dependencias con CVEs (lo detecta Trivy); es coherente con un
  laboratorio y queda fuera de los gates de `app/` (ADR 0002).
- Las credenciales falsas intencionales se marcan con `gitleaks:allow` y motivo, no se
  excluye la carpeta de Gitleaks.
