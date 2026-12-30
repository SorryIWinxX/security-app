# Break-glass

Permite integrar un arreglo urgente cuando un control lo bloquea. Queda registrado aquí para siempre.

1. En el mismo PR del arreglo, agrega `security/break-glass/<id>.json`:

   ```json
   {
     "id": "2026-12-30-login-caido",
     "incident": "Nadie puede iniciar sesión desde las 14:00 UTC",
     "reason": "El arreglo no puede esperar a que se publique la versión corregida de la librería",
     "risk": "Queda expuesta una vulnerabilidad alta de una librería durante 48 horas",
     "skips": ["sca"],
     "requestedBy": "usuario-de-github",
     "createdAt": "2026-12-30T15:00:00Z",
     "expiresAt": "2027-01-01T15:00:00Z"
   }
   ```

2. Dos personas de CODEOWNERS, distintas del autor, aprueban el **último** commit. Un commit nuevo obliga a aprobar otra vez.
3. En la ejecución del pipeline, *Re-run failed jobs*. El job `gate` comprueba el registro y las aprobaciones.
4. Al integrarlo en `main` se abre un issue `[CRITICAL]` con la etiqueta `security/critical`.

**Límites**

- `skips` admite `sast`, `sca`, `image`, `iac` y `dast`. No admite `secrets` (un secreto publicado no se recupera) ni `tests` (el arreglo tiene que funcionar).
- Dura 72 horas como máximo. Al vencer, `main` vuelve a fallar hasta corregir la causa.
- El registro no se borra después: es la auditoría.
