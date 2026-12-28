# ADR 0001: recruiter-app como aplicación base

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
La prueba pide un repositorio propio con una aplicación mínima. `recruiter-app` ya tiene API con OpenAPI, Docker y pruebas, pero también una demo pública.

## Decisión
Copiar en `app/` los archivos versionados de `recruiter-app` (commit `77adc5a`) y trabajar solo sobre la copia. Se quitó la configuración de Amplify, que aquí no se usa.

## Consecuencias
- La demo original no recibe estos cambios.
- Las mejoras no vuelven solas al proyecto original.
- La app no tiene login: hay que agregarlo antes del DAST autenticado.
