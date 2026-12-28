# Análisis de causa raíz

Estado: preliminar, en T+02:00. Solo se dispone de la línea de tiempo del aviso, no de los logs. Cada afirmación va marcada como **hecho** (está en el aviso), **inferencia** o **hipótesis**.

## Resumen

Alguien entró en la consola de AWS con una cuenta válida, convirtió una cuenta de servicio en administradora y descargó 45,7 GB del bucket de conductores. Después salieron unos 49 GB hacia una IP de la red Tor.

**Causa raíz probable (inferencia):** una sola credencial bastaba para llegar a administrador, porque la identidad inicial podía modificar IAM sin límites. La credencial robada es el detonante; ese permiso convirtió el robo en una brecha.

## Ruta del ataque

| Hora | Hecho | Lectura |
|---|---|---|
| T+00:00 | Inicio de sesión en consola desde Tor | Inferencia: credencial válida en manos ajenas |
| T+00:15 | `CreateLoginProfile` en `svc-monitoring` | Inferencia: la identidad inicial ya tenía permisos sobre IAM |
| T+00:22 | `AdministratorAccess` en `svc-monitoring` | Control total de la cuenta |
| T+00:35 | 387 `GetObject`, 45,7 GB en 8 min | Los datos de `fleetpay-prod-drivers` se leyeron |
| T+00:58 | 12 `Decrypt` con `prod-data-key` | Sin explicación clara, ver abajo |
| T+01:10 | 38 min de tráfico, ~49 GB, de `10.0.2.45` a la IP de Tor | Inferencia: los datos salieron |
| T+01:40 | Tarea ECS con imagen del atacante | Inferencia: busca otra vía de salida o permanencia |
| T+01:45 | `DeleteTrail` bloqueado por SCP | Intento de borrar el rastro. Los logs se conservan |
| T+01:50 | Extracción por DNS en una instancia | La instancia está comprometida, según GuardDuty |
| T+02:00 | Llega la alerta | 120 min después del primer evento |

## Vector inicial

**Hipótesis principal: credenciales de consola robadas a un usuario IAM sin MFA o con un MFA vulnerable a phishing.**

- El primer evento es un inicio de sesión **correcto**. No constan intentos fallidos.
- `ConsoleLoginSuccess.B` significa, según AWS, varios inicios de sesión correctos del **mismo usuario IAM**, casi a la vez y desde lugares distintos. Encaja con el dueño y el atacante usando la misma cuenta.
- En los 22 minutos siguientes hay cambios de IAM, no exploración de una máquina.

| Alternativa | A favor | En contra | Qué la confirma o descarta |
|---|---|---|---|
| Phishing con robo de sesión | Funciona incluso con MFA de código | Sin evidencia de correo | `MFAUsed` en el evento `ConsoleLogin`; correo y navegador del usuario |
| Contraseña reutilizada o filtrada | Muy común | Si había MFA, no basta | `MFAUsed`, intentos fallidos previos, búsqueda en filtraciones |
| Clave de acceso expuesta en código | Permite crear contraseñas de consola | El primer evento es de consola, no de API | Uso de claves antes de T+00:00 desde IP nuevas |
| Aplicación o instancia comprometida antes | Explica la instancia de T+01:50 | El hallazgo es de un usuario, no del rol de una instancia | Logs de la aplicación, IMDS y disco de la instancia |
| Persona interna | Conocía la cuenta y el bucket | Nada lo indica. No acusar sin pruebas | Entrevista y dispositivo, con Jurídica y Talento Humano |

## Por qué fallaron los controles

| Control | Qué pasó | Tipo |
|---|---|---|
| Inicio de sesión | Aceptó un acceso desde Tor | Hecho. Si había MFA, no se sabe |
| Mínimo privilegio | Se pudo crear una contraseña y adjuntar administrador | Hecho. Falta saber con qué política |
| Barreras de IAM | Ninguna SCP ni permissions boundary frenó la escalada | Hecho |
| Cuentas de servicio | `svc-monitoring` es un usuario IAM que admite contraseña, en lugar de un rol | Hecho |
| Acceso al bucket | Se leyeron 387 objetos en 8 minutos sin freno | Hecho. El aviso no dice qué identidad lo hizo; la política del bucket no se conoce |
| Cifrado con KMS | No protege frente a quien tiene permiso para descifrar | Inferencia |
| Salida de red | Una máquina interna envió ~49 GB a un nodo Tor | Hecho |
| Imágenes de contenedor | ECS aceptó una definición con imagen de Docker Hub | Hecho |
| Aviso y respuesta | Hay un hallazgo de T+00:00 y la alerta llegó en T+02:00 | Hecho. Inferencia: falló el aviso o el escalado, no la detección |
| SCP sobre CloudTrail | **Funcionó**: impidió borrar el trail | Hecho |

La SCP también aporta un dato: las SCP no afectan a la cuenta de administración, así que el ataque ocurrió en una cuenta miembro.

## Inconsistencias

1. **45,7 GB leídos y ~49 GB enviados (+3,3 GB, un 7 %).** Explicaciones posibles, no excluyentes:
   - *Unidades:* si S3 informó 45,7 **GiB**, son 49,07 GB. Basta para explicar la diferencia.
   - *Sobrecarga:* Flow Logs cuenta cabeceras IP y TCP, más TLS y reenvíos. Suele ser un pequeño porcentaje, menos del 7 %.
   - *Más datos:* otro bucket, una base de datos o secretos. **Es la que importa.** Hasta descartarla, no se puede afirmar que solo salió el bucket.
2. **¿Quién leyó S3?** Los 762 Mbit/s de la descarga son poco creíbles a través de Tor. Inferencia: se leyó desde dentro de AWS, quizá desde `10.0.2.45`, y se envió después. Lo aclara el `sourceIPAddress` de los `GetObject`. Si la IP fuera externa, los datos habrían salido **dos veces**.
3. **EC2 sin evento de creación.** No aparecen `RunInstances`, `StartSession` ni `SendCommand`. O la instancia ya existía y se comprometió por una vía que el aviso no muestra, o el resumen está incompleto. Es el mayor hueco del relato.
4. **`10.0.2.45` y la instancia no están relacionadas en el aviso.** Pueden ser la misma máquina o dos comprometidas.
5. **El ID de la instancia está mal formado:** 16 caracteres tras `i-` en vez de 17. Probable error de copia.
6. **12 `Decrypt` después de la descarga, no durante ella.** Con SSE-KMS sin Bucket Key se esperaría cerca de uno por objeto, 387, entre T+00:35 y T+00:43. Con Bucket Key habría pocos, pero a la misma hora. A T+00:58 pudieron descifrar otra cosa: secretos, snapshots o claves de datos. Lo aclara el `encryptionContext`.
7. **El contenedor no explica los 49 GB.** Se registró 30 minutos después de empezar esa salida, y registrar no es ejecutar.
8. **El destino es una salida Tor.** Un nodo así no suele recibir datos en su propio 443. Puede que se usara Tor como primer salto, que el puerto lo atendiera otro servicio o que el aviso simplificara el dato. No demuestra que el operador del nodo participe.
9. **La hora del hallazgo inicial.** GuardDuty publica algo después de los eventos que analiza. T+00:00 puede ser la hora del evento y no la del aviso.
10. **El ASN del aviso es incorrecto:** ver [IOCs](iocs.md#el-asn-no-coincide-con-el-aviso).

## Lo que falta para cerrar

| Pregunta | Dónde está |
|---|---|
| ¿Quién entró en T+00:00 y con MFA? | CloudTrail `ConsoleLogin`: `userIdentity`, `MFAUsed` |
| ¿Quién llamó a `CreateLoginProfile` y con qué permiso? | CloudTrail, `userIdentity.arn`; políticas del usuario |
| ¿Qué objetos se leyeron y desde dónde? | Eventos de datos de S3: `key`, `sourceIPAddress`, `bytesTransferredOut` |
| ¿Qué más salió? | Flow Logs de todas las interfaces, logs de RDS y Secrets Manager |
| ¿Se ejecutó la imagen? | CloudTrail `RunTask`, `StartTask`, `UpdateService` |
| ¿Qué se envió por DNS? | Hallazgo de GuardDuty y logs del resolver |
| ¿Hubo actividad antes de T+00:00? | CloudTrail de 90 días para las identidades y la IP |

## Fuentes

[Hallazgos IAM de GuardDuty](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html) · [Hallazgos EC2](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-ec2.html) · [SCP](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html) · [S3 Bucket Keys](https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html)
