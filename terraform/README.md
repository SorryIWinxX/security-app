# Terraform: línea base de seguridad en AWS

Módulo escrito desde cero para el escenario ficticio FleetSec. **Nunca se ha desplegado**: no hay cuenta de AWS, y solo se comprueba con `validate`, `plan`, `terraform test` y Checkov ([ADR 0007](../docs/adr/0007-terraform-sin-cuenta-aws.md)). No es el despliegue de `app/`, que usa MySQL ([ADR 0003](../docs/adr/0003-mysql-en-la-app-postgresql-en-terraform.md)).

| Ruta | Contenido |
|---|---|
| `modules/security-baseline/` | El módulo, un archivo por tema, y sus pruebas en `tests/` |
| `environments/prod/` | Ejemplo que llama al módulo |
| `checkov-fixtures/` | Código inseguro a propósito para probar que Checkov lo bloquea |
| `verify.sh` | Ejecuta todas las comprobaciones |
| [`../docs/terraform/`](../docs/terraform/) | Salidas reales y [justificación del WAF](../docs/terraform/waf.md) |

## Uso

Solo hace falta Docker: Terraform y Checkov corren en sus imágenes oficiales. Desde la raíz del repositorio:

```bash
./terraform/verify.sh
```

El script usa credenciales falsas, no lee `~/.aws` y nunca ejecuta `apply`. Falla si algún resultado no es el esperado.

Para usarlo en una cuenta real:

1. Copiar `example.tfvars` y poner la cuenta y los certificados de ACM reales.
2. Configurar un backend remoto cifrado; el ejemplo no trae ninguno.
3. Dejar `offline = false`. Así el provider comprueba que la cuenta es la correcta.
4. Leer antes las limitaciones, sobre todo la de Object Lock.

## Decisiones

- **Contraseña de RDS.** RDS la crea y la rota en Secrets Manager (`manage_master_user_password`), sin Lambda y sin que pase por el estado. La rotación por defecto es cada 7 días. [AWS permite cambiar ese calendario](https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_managed.html) y el módulo lo fija en 30.
- **Lectura del secreto.** El contenedor recibe solo el ARN y lee el valor con su rol al conectarse. Si ECS lo inyectara al arrancar, quedaría obsoleto tras la rotación.
- **SSL en PostgreSQL.** El enunciado pide `ssl=1`, que solo ofrece TLS. Lo que rechaza conexiones sin TLS en RDS es [`rds.force_ssl=1`](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html), y es lo que usa el módulo.
- **Red sin NAT.** Las tareas llegan a AWS por endpoints de VPC y no tienen salida a Internet.
- **Buckets de logs separados.** CloudTrail y los flow logs van al bucket con Object Lock. AWS Config [no entrega en buckets con retención por defecto](https://docs.aws.amazon.com/config/latest/developerguide/manage-delivery-channel.html), y los logs de acceso de S3 [tampoco admiten Object Lock ni SSE-KMS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/enable-server-access-logging.html).
- **El frontend no pasa a Glacier.** CloudFront no puede servir objetos archivados; ahí solo se archivan las versiones antiguas.
- **GuardDuty en todas las regiones.** Cada región reenvía sus hallazgos HIGH o superiores a la región principal, que avisa por SNS.

## Limitaciones

- **Claves del usuario root.** Terraform no puede borrarlas. La regla de Config `iam-root-access-key-check` las detecta y una alarma avisa de cualquier uso de root. Borrarlas y activar el MFA es un paso manual.
- **Object Lock en modo COMPLIANCE.** Durante 365 días nadie puede borrar los logs, ni siquiera root. Conviene probar antes con `log_lock_days = 1`.
- **Usuario maestro.** El servicio `api` lee la credencial maestra, porque es la que RDS rota. AWS recomienda un usuario con menos permisos para la aplicación. Queda pendiente: crearlo exige conectarse a la base de datos. La autenticación IAM ya está activada para ese paso.
- **Un comodín inevitable.** `ecr:GetAuthorizationToken` no admite un recurso concreto y usa `Resource: "*"`. Es el único en los roles de ECS, y una prueba lo comprueba.
- **Malware Protection.** Analiza volúmenes EBS de EC2; [no cubre Fargate](https://docs.aws.amazon.com/guardduty/latest/ug/malware-protection.html), que es donde corren estos servicios.
- **Regiones.** La lista trae las 17 regiones activas por defecto. Las opcionales se añaden en `security_regions`. Security Hub y las reglas de Config solo están en la región principal.
- **Costo.** GuardDuty y Config en 17 regiones, y los eventos de datos de S3, se cobran por uso.

## Cumplimiento

- **PASS**: el código lo define y lo comprueba una prueba, Checkov o el plan. No demuestra que funcione en una cuenta.
- **FAIL**: el módulo no lo cubre.
- **N/A**: no se puede evaluar solo con código.

| # | Control | CIS AWS v1.4 | ISO 27001:2022 | Ley 1581 | Estado | Verificado en código | Requiere cuenta real |
|---|---|---|---|---|---|---|---|
| 1 | Sin claves de acceso de root | 1.4 | A.8.2 | Art. 4 g | N/A | Existe la regla de Config que las detecta | Borrar las claves y ver la regla en verde |
| 2 | MFA en root | 1.5 | A.8.5 | Art. 4 g | N/A | Existe la regla de Config | Activar el MFA |
| 3 | Contraseñas de 14 caracteres y 24 recordadas | 1.8, 1.9 | A.5.17 | Art. 4 g | PASS | Prueba `password_policy`; también 90 días, que v1.4 no exige | — |
| 4 | Sin políticas de administrador total | 1.16 | A.8.2, A.5.15 | Art. 4 f | PASS | Prueba `ecs_least_privilege` | Políticas creadas fuera de Terraform |
| 5 | Rol para gestionar incidentes con AWS Support | 1.17 | A.5.24 | — | FAIL | No está en el módulo | — |
| 6 | IAM Access Analyzer | 1.20 | A.5.18 | Art. 4 f | PASS | Plan, en las 17 regiones | Revisar sus hallazgos |
| 7 | S3 cifrado, solo TLS y sin acceso público | 2.1.1, 2.1.2, 2.1.5 | A.8.24, A.8.3 | Art. 4 g, 17 d | PASS | Prueba `s3` y Checkov | — |
| 8 | MFA Delete en S3 | 2.1.3 | A.8.13 | Art. 17 d | FAIL | Solo root puede activarlo. El versionado sí está | — |
| 9 | EBS cifrado por defecto | 2.2.1 | A.8.24 | Art. 17 d | PASS | Plan, en las 17 regiones | Volúmenes que ya existan |
| 10 | RDS cifrado, privado y con respaldos de 7 días | 2.3.1 | A.8.24, A.8.13 | Art. 4 g, 17 d | PASS | Prueba `rds` | Probar una restauración |
| 11 | CloudTrail en todas las regiones, validado y cifrado | 3.1, 3.2, 3.7 | A.8.15 | Art. 17 d | PASS | Prueba `cloudtrail` | Comprobar la entrega de logs |
| 12 | Bucket de logs privado, con registro de acceso | 3.3, 3.6 | A.8.15, A.5.33 | Art. 17 d | PASS | Prueba `s3` y plan | — |
| 13 | AWS Config en todas las regiones | 3.5 | A.8.9 | — | PASS | Prueba `config`; no incluye regiones opcionales | Comprobar la entrega |
| 14 | Rotación anual de las CMK | 3.8 | A.8.24 | Art. 4 g | PASS | Prueba `kms_rotation_and_policies` | — |
| 15 | Flow logs de la VPC | 3.9 | A.8.16, A.8.20 | — | PASS | Prueba `network` | VPC por defecto de cada región |
| 16 | Eventos de datos de S3, lectura y escritura | 3.10, 3.11 | A.8.15 | Art. 17 d | PASS | Prueba `cloudtrail` | — |
| 17 | Alarmas de llamadas no autorizadas y acceso sin MFA | 4.1, 4.2 | A.8.16 | — | FAIL | No están en el módulo | — |
| 18 | Alarmas de root, IAM, KMS, security groups y otras | 4.3 a 4.14 | A.8.16 | Art. 17 n | PASS | Prueba `alarms`; usan los filtros exactos de CIS | Confirmar la suscripción y provocar una alarma |
| 19 | Puertos 22 y 3389 cerrados a Internet | 5.1, 5.2 | A.8.20, A.8.22 | Art. 4 g | PASS | Prueba `network`, Checkov y caso negativo | Recursos creados fuera de Terraform |
| 20 | Security group por defecto sin reglas | 5.3 | A.8.20 | — | PASS | Prueba `network` | VPC por defecto de cada región |
| 21 | Puntuación de Security Hub de 80 % o más | — | A.5.36 | — | N/A | FSBP y CIS v1.4 activados | Solo se mide en una cuenta |

**Fuentes.** Los números de CIS salen de la [correspondencia de AWS Config para CIS v1.4](https://docs.aws.amazon.com/config/latest/developerguide/operational-best-practices-for-cis_aws_benchmark_level_2.html) y de [Security Hub](https://docs.aws.amazon.com/securityhub/latest/userguide/cis-aws-foundations-benchmark.html). Los artículos se comprobaron en el [texto de la Ley 1581](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981). Los títulos de ISO se contrastaron con [una lista pública](https://www.isms.online/iso-27001/annex-a-2022/), no con la norma, que es de pago. La asignación a ISO y a la ley es criterio propio, no una certificación.

**Ley 1581.** Terraform solo ayuda con las medidas técnicas: seguridad (art. 4 g), acceso restringido (art. 4 f), conservación segura (art. 17 d) y detección para poder informar a la autoridad (art. 17 n). La autorización de los titulares y la política de tratamiento quedan fuera. El ejemplo aloja datos en Estados Unidos, y la transferencia internacional (art. 26) necesita revisión legal.
