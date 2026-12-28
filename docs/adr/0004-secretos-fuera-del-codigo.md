# ADR 0004: secretos fuera del código

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
La app original traía la contraseña local `root` de MySQL en el código, las pruebas y `docker-compose.yml`.

## Decisión
`npm run env` genera `app/.env` con una contraseña aleatoria, y git lo ignora. Sin la variable, la app y compose fallan con un mensaje claro. Gitleaks revisa cada commit con reglas propias para contraseñas de base de datos.

## Consecuencias
- `npm start` sigue siendo un solo comando.
- La contraseña antigua queda en el historial, en el commit que importa la app. Era solo local y ya no se usa.
- Un volumen de MySQL creado con otra contraseña no arranca con un `.env` nuevo.
