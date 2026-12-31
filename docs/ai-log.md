# Bitácora de uso de IA

Registro de trabajo para el reporte de IA del README. Solo casos reales.

## Tareas

- 2026-12-28 · Claude Code (Claude Opus 5.6) · Plan de trabajo a partir del enunciado, aprobado por el responsable antes de empezar.
- 2026-12-28 · Claude Code (Claude Opus 5.6) · Fase 1: copia de la app, contraseñas fuera del código, imágenes fijadas, reglas de Gitleaks, hooks y ADRs 0001–0004.
- 2026-12-29 · Claude Code (Claude Opus 5.6) · Pipeline: bloqueos con pruebas, reglas de Semgrep, ZAP con sesión, SBOM y break-glass (ADR 0011).

## Errores de la IA

Formato: qué generó · por qué estaba mal · cómo se detectó · corrección.

- 2026-12-28 · Una regla propia de Gitleaks para contraseñas de BD · Marcaba `${VAR:?mensaje}` como secreto (falso positivo) · La IA la probó con un caso que debía pasar · Se excluyó `?` y se comprobó que `${VAR:-root}` sigue detectándose.
- 2026-12-28 · Un script de prueba de la IA · La variable de la carpeta temporal quedó vacía y Gitleaks empezó a leer todo el disco, en modo lectura y con valores ocultos · La salida no correspondía a los archivos de prueba · Se detuvo, y el script ahora comprueba la ruta antes de usarla.
- 2026-12-28 · Resultado de Checkov «331 aprobadas, 0 fallos», documentado como completo · El Checkov de Homebrew no ejecutaba las reglas `CKV2` y no avisaba; el completo encontró 44 fallos · Al pasar el escaneo a Docker para el pipeline, la misma versión dio otro resultado · Se revisaron los 44 (falsos positivos o decisiones de diseño), se documentó cada excepción y `verify.sh` usa la imagen de Docker.
- 2026-12-29 · Script de ZAP que al terminar borra su base de datos temporal · El `.env` local define `COMPOSE_PROJECT_NAME`, que tiene prioridad sobre el nombre del archivo de compose: el script actuó sobre la demo local y borró su base de datos · La salida mostraba contenedores de la demo · El nombre del proyecto ahora va en la línea de comandos, que tiene la prioridad más alta; la demo se recreó con los datos de ejemplo.
- 2026-12-29 · Primera versión del escaneo de ZAP · ZAP reemplazaba correos y contraseñas por los suyos y el login nunca recibía datos válidos · La cobertura solo cuenta respuestas 2xx y mostró las tres operaciones que faltaban · Se envían aparte con datos exactos.
