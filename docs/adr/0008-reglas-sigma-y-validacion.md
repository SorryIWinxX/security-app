# ADR 0008: reglas Sigma y validación

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
Una regla con sintaxis válida puede no detectar nada. Además, `sigma check` compara las etiquetas con la última versión de ATT&CK, y el ejercicio pide la v14.

## Decisión
Escribir las reglas en Sigma 2.1, convertirlas a SQLite y ejecutarlas contra eventos positivos y negativos en un contenedor sin red. La imagen fija las versiones y los datos de ATT&CK v14.1. La correlación de S3 va en dos archivos, porque el hook `check-yaml` no admite varios documentos en uno.

## Consecuencias
- Cada regla demuestra cuándo salta y cuándo no.
- SQLite no es el SIEM: las reglas se prueban de nuevo en el de producción.
- El conversor de Splunk pierde el filtro por hora sin avisar. La consulta manual está en `detection/README.md`.
