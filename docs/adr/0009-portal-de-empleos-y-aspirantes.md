# ADR 0009: portal de empleos y cuentas de aspirante

- Estado: aceptada; los reclutadores y el paso por borrador los reemplaza el [ADR 0010](0010-empresas-y-administracion.md)
- Fecha: 2026-12-29

## Contexto
La app solo servía a reclutadores. Al abrir el registro al público, cualquiera puede tener un token válido, y hasta ahora un token bastaba para leer los datos de todos los candidatos.

## Decisión
- **Permisos:** una ruta sin `@Roles()` pasa a ser solo para reclutadores y administradores. El aspirante entra únicamente donde se le nombra.
- **Datos propios:** las rutas `/api/me` no reciben el id del candidato; sale de la cuenta. Pedir una postulación ajena responde 404, igual que una inexistente.
- **Registro:** siempre crea aspirantes. El DTO no admite rol de cuenta ni ids, y una propiedad desconocida da 400. En el registro, `role` es el cargo que la persona busca. La base de datos exige que cada cuenta sea de un reclutador o de un candidato, nunca de ambos.
- **Vacantes públicas:** se devuelven con una lista explícita de campos y solo si están abiertas. Una cerrada responde 404.
- **Postulación:** empieza en `submitted` y no reserva al candidato. Aceptarla la convierte en borrador con las reglas de siempre.
- **Ley 1581:** se guarda la fecha del consentimiento. La persona puede editar, descargar y eliminar sus datos; eliminar pide la contraseña y borra también las postulaciones.

## Consecuencias
- El registro revela si un correo ya tiene cuenta. Evitarlo exige enviar correos de verificación, que la app no tiene; se limita a 10 registros por IP cada 15 minutos.
- El correo no se verifica: alguien puede registrarse con uno ajeno.
- Un reclutador ve a todos los candidatos, no solo a los de sus vacantes. Las vacantes aún no tienen dueño.
- Al eliminar una cuenta se pierde el historial de esa candidatura. Las copias de seguridad quedan fuera de este alcance.
- La migración no se puede deshacer: volver atrás exige restaurar una copia.
- Toda la interfaz y sus mensajes están en español; el código y la API siguen en inglés.
