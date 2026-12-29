# ADR 0005: autenticación con JWT y roles

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
La app confiaba en la cabecera `X-Recruiter-Id`, que cualquiera puede falsificar, y cualquiera podía borrar los datos. El DAST autenticado necesita un token Bearer.

## Decisión
- **Acceso:** un guard global niega por defecto. Solo son públicos el login, `GET /api/health` y la documentación de Swagger. `X-Recruiter-Id` desaparece: el reclutador sale del token.
- **Token:** JWT HS256 de 30 minutos. Se fija el algoritmo y se validan emisor, audiencia y vencimiento. Solo lleva el id de la cuenta; el rol se lee de la base de datos en cada petición. Sin un `JWT_SECRET` de 32 bytes la app no arranca.
- **Contraseñas:** scrypt de `node:crypto`, que evita la dependencia nativa de argon2.
- **Fuerza bruta:** 5 fallos por cuenta y 20 por IP cada 15 minutos. `X-Forwarded-For` se ignora salvo que se configure `TRUST_PROXY_HOPS`.
- **Navegador:** el token va en `sessionStorage`. En memoria se perdería al recargar; `localStorage` sobrevive al cierre y se comparte entre pestañas; una cookie obligaría a añadir defensa CSRF. Un XSS podría leerlo: lo mitigan una CSP sin scripts externos ni en línea y la vida corta del token.
- **Usuarios de demo:** `npm run env` genera sus contraseñas en `.env`. Sin esas variables no se crean.

## Consecuencias
- Cerrar sesión borra el token del navegador, pero no lo revoca: una copia sirve hasta que vence. Cambiar la contraseña tampoco lo revoca. Cambiar `JWT_SECRET` los invalida todos.
- No hay renovación: a los 30 minutos hay que entrar de nuevo, también en un DAST largo.
- El límite de intentos vive en memoria: se reinicia con el servidor y no se comparte entre réplicas.
- Alguien puede bloquear 15 minutos el login de una cuenta ajena fallando a propósito.
- El filtro de logs trabaja por patrones: no reconoce nombres de personas.
