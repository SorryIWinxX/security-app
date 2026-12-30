# ADR 0010: empresas en lugar de reclutadores

- Estado: aceptada
- Fecha: 2026-12-29

## Contexto
Los reclutadores veían a todos los candidatos y las vacantes no tenían dueño. El portal pasa a ser directo: cada empresa publica sus vacantes y decide sobre quienes se postulan. Un administrador crea las empresas.

## Decisión
- **Roles:** `admin`, `company` y `candidate`. Una ruta sin `@Roles()` queda solo para administradores.
- **Aislamiento:** las rutas `/api/company` no reciben el id de la empresa; sale de la cuenta y va en cada consulta. Lo de otra empresa responde 404. La empresa solo ve a quien se postuló a sus vacantes, y deja de verlo si retira la postulación.
- **Alta de empresas:** solo el administrador, con NIT único. La empresa no puede cambiar su nombre ni su NIT, para que no suplante a otra.
- **Contraseña temporal:** la genera el servidor (96 bits), se muestra una vez y se guarda solo su hash. Hasta cambiarla, la cuenta no puede hacer nada más.
- **Fin de sesiones:** el token lleva la versión de la cuenta. Cambiar la contraseña o dar un acceso nuevo sube la versión e invalida los tokens anteriores.
- **Suspender en vez de borrar:** la cuenta deja de funcionar de inmediato y sus vacantes salen del portal, sin perder el historial de los aspirantes. El administrador no puede suspender a otro administrador ni a sí mismo.
- **Postulación:** enviada, en proceso y contratada; o descartada, o retirada. Cada cambio es un `UPDATE` condicionado al estado anterior, así dos decisiones simultáneas no se pisan.

## Consecuencias
- Desaparecen el borrador, la presentación al cliente y la reserva de candidatos, que eran reglas de una agencia, junto con sus pruebas y `npm run case8`.
- La migración borra las cuentas de reclutador y el registro de quién cambió cada postulación. No se puede deshacer.
- El administrador conoce la contraseña temporal hasta que la empresa la cambia, y la entrega por fuera de la app.
- El formato del NIT se valida, pero no su dígito de verificación ni que la empresa exista.
- Las acciones del administrador quedan en el log del servidor, no en una tabla de auditoría.
- Cada empresa tiene una sola cuenta.
