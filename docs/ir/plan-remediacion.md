# Plan de remediación

El esfuerzo es una estimación en días-persona (d), sin conocer la infraestructura completa. El plazo cuenta desde T+02:00.

## P1: primeras 72 horas

| # | Acción | Cierra | Esfuerzo | Responsable |
|---|---|---|---|---|
| 1 | Ejecutar el [playbook](playbook.md) e identificar al usuario de T+00:00 | Acceso activo | 1 d | Seguridad |
| 2 | Buscar otras puertas: usuarios, claves, roles, confianzas y permisos KMS creados durante el ataque | Persistencia | 1 d | Seguridad, Plataforma |
| 3 | Confirmar qué objetos salieron y de qué titulares | Alcance | 2 d | Seguridad, Datos |
| 4 | Preparar el reporte a la SIC (15 días hábiles) y el aviso a los titulares | Ley 1581 | 2 d | Jurídica |
| 5 | Exigir MFA a todo usuario con consola y rotar credenciales expuestas | Vector inicial | 1 d | Plataforma |
| 6 | SCP: negar `CreateLoginProfile` y adjuntar administrador, salvo a un rol de emergencia | Escalada | 1 d | Plataforma |
| 7 | Enviar los hallazgos de GuardDuty medios y altos a la guardia, 24/7 | Alerta con 120 min de retraso | 1 d | Seguridad |
| 8 | Reemplazar la instancia comprometida desde una imagen limpia | Malware | 1 d | Plataforma |

## P2: 30 días

| # | Acción | Cierra | Esfuerzo | Responsable |
|---|---|---|---|---|
| 9 | Pasar las personas a SSO y eliminar usuarios IAM con contraseña | Vector inicial | 5 d | Plataforma |
| 10 | Cambiar `svc-monitoring` y similares por roles con permisos mínimos | Cuentas de servicio | 4 d | Plataforma |
| 11 | Limitar el bucket de conductores a su VPC endpoint y al rol de la aplicación | Lectura masiva | 2 d | Plataforma, Desarrollo |
| 12 | Salida de red por lista de destinos permitidos y DNS Firewall | Exfiltración | 5 d | Plataforma |
| 13 | Solo imágenes de ECR, firmadas y por digest | Contenedor malicioso | 4 d | DevOps |
| 14 | Activar eventos de datos de S3 en los buckets sensibles y desplegar las [reglas Sigma](../../detection/README.md) | Detección | 3 d | Seguridad |
| 15 | Ampliar la SCP a `StopLogging`, `UpdateTrail` y `PutEventSelectors`, y guardar los logs en otra cuenta con Object Lock | Anti-forense | 2 d | Plataforma |

## P3: 90 días

| # | Acción | Cierra | Esfuerzo | Responsable |
|---|---|---|---|---|
| 16 | Automatizar la contención: bloquear identidad y aislar instancia con aprobación humana | Tiempo de respuesta | 8 d | Seguridad |
| 17 | Clasificar los datos personales, borrar lo que no se necesita y revisar la retención | Impacto | 8 d | Datos, Jurídica |
| 18 | Revisar permisos IAM con Access Analyzer cada trimestre | Mínimo privilegio | 3 d y 1 d por trimestre | Plataforma |
| 19 | Simulacro de este incidente, con Dirección y Jurídica | Preparación | 3 d por semestre | Seguridad |
| 20 | Formación contra phishing y llaves FIDO2 para administradores | Vector inicial | 3 d | Seguridad, Talento Humano |

## Cómo saber que funcionó

- Una prueba de escalada con un usuario normal termina en `AccessDenied` (acción 6).
- Un hallazgo de prueba de GuardDuty se atiende en menos de 15 minutos, también de madrugada (acción 7).
- Una lectura desde fuera del VPC endpoint falla (acción 11).
- Las reglas disparan con los eventos de prueba en el SIEM real, no solo en SQLite (acción 14).

La primera medida que habría cortado este ataque es la 6: sin escalada, la credencial robada no llegaba al bucket. Es una inferencia; depende de los permisos que ya tuviera el usuario inicial.
