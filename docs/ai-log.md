# Bitácora de uso de IA

Registro de trabajo para el reporte de IA del README. Solo casos reales.

## Tareas

- 2026-12-28 · Claude Code (Claude Opus 5.6) · Plan de trabajo a partir del enunciado, aprobado por el responsable antes de empezar.
- 2026-12-28 · Claude Code (Claude Opus 5.6) · Fase 1: copia de la app, contraseñas fuera del código, imágenes fijadas, reglas de Gitleaks, hooks y ADRs 0001–0004.

## Errores de la IA

Formato: qué generó · por qué estaba mal · cómo se detectó · corrección.

- 2026-12-28 · Una regla propia de Gitleaks para contraseñas de BD · Marcaba `${VAR:?mensaje}` como secreto (falso positivo) · La IA la probó con un caso que debía pasar · Se excluyó `?` y se comprobó que `${VAR:-root}` sigue detectándose.
- 2026-12-28 · Un script de prueba de la IA · La variable de la carpeta temporal quedó vacía y Gitleaks empezó a leer todo el disco, en modo lectura y con valores ocultos · La salida no correspondía a los archivos de prueba · Se detuvo, y el script ahora comprueba la ruta antes de usarla.
