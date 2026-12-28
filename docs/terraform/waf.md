# Reglas del WAF

El módulo crea dos web ACL iguales: una para CloudFront, siempre en `us-east-1`, y otra para el ALB. El código está en [`waf.tf`](../../terraform/modules/security-baseline/waf.tf). Nada de esto se ha probado con tráfico real.

CloudFront sirve solo el frontend y la API entra directamente por el ALB. Así las dos ACL ven la IP real del cliente. Si la API pasara por CloudFront, el ALB vería las IP de CloudFront, y el límite por IP y el filtro por país dejarían de funcionar bien.

## Orden

| Prioridad | Regla | Acción |
|---|---|---|
| 0 | País distinto de CO, PE y US, salvo excepciones | BLOCK |
| 10 | Más de 1.000 peticiones en 5 minutos por IP a `/api/auth/` | BLOCK |
| 20 | `AWSManagedRulesCommonRuleSet` | BLOCK, con dos reglas en COUNT |
| 25 | Cuerpo de más de 8 KB fuera de `/api/files/` | BLOCK |
| 30 | `AWSManagedRulesSQLiRuleSet` | BLOCK |
| 40 | `AWSManagedRulesKnownBadInputsRuleSet` | BLOCK |

En los grupos SQLi y KnownBadInputs el módulo no cambia ninguna acción. AWS publica algunas reglas recientes de esos grupos en COUNT (por ejemplo, las `SQLiMultibyteEscapeBypass_*` y las `Java4Shell_*`), y así quedan hasta que AWS las pase a BLOCK.

El límite es alto para un login: frena los ataques masivos, no a quien prueba pocas contraseñas despacio. La aplicación necesita además su propio límite por cuenta. AWS avisa de que el conteo es aproximado.

## Common Rule Set, regla por regla

| Reglas | Acción | Motivo |
|---|---|---|
| `SizeRestrictions_BODY` | COUNT | Bloquea cuerpos de más de 8 KB y rompería la subida de archivos. La regla 25 lee su etiqueta y sigue bloqueando en las demás rutas. |
| `NoUserAgent_HEADER` | COUNT | Los dispositivos de la flota y algunas integraciones pueden no enviar `User-Agent`. Por sí sola no indica un ataque. |
| `UserAgent_BadBots_HEADER` | BLOCK | Ningún cliente legítimo se presenta como `nmap` o `nessus`. |
| `SizeRestrictions_QUERYSTRING`, `_Cookie_HEADER`, `_URIPATH` | BLOCK | La API no necesita URL ni cookies de ese tamaño. |
| `EC2MetaDataSSRF_*` | BLOCK | Una petición legítima no menciona el servicio de metadatos. |
| `GenericLFI_*`, `GenericRFI_*` | BLOCK | La API no recibe rutas de archivos ni URL con una IP. |
| `RestrictedExtensions_*` | BLOCK | No se publican archivos `.log` ni `.ini`. |
| `CrossSiteScripting_*` | BLOCK | La API recibe JSON y no guarda HTML. Si algún campo aceptara HTML, habría que revisar `_BODY`. |

**Riesgo aceptado:** en `/api/files/` el WAF solo inspecciona el principio de los cuerpos grandes. La aplicación debe validar esos archivos.

**Antes de activar BLOCK en producción** conviene poner todo en COUNT una o dos semanas, revisar los logs y corregir falsos positivos. Una regla en COUNT vuelve a BLOCK cuando los logs no muestran tráfico legítimo que coincida.

## Restricción por país

El WAF decide el país por la IP, con la base de datos de MaxMind.

- **Usuarios legítimos con VPN o en viaje.** Si la VPN sale por otro país, quedan bloqueados.
- **Atacantes.** Les basta una VPN en Colombia, Perú o Estados Unidos. El filtro reduce ruido; no sustituye a la autenticación.
- **Estados Unidos.** Muchas nubes y VPN salen por allí, así que buena parte del tráfico automatizado sigue pasando.
- **Monitores e integraciones externas.** Pueden llamar desde otros países y necesitan una excepción.

### Excepciones

`geo_exception_cidrs` contiene los rangos permitidos. Solo evitan la regla de país: SQLi, límite de peticiones y demás reglas se siguen aplicando.

1. Pedir la excepción con motivo, responsable y fecha de fin.
2. Usar una IP fija: la VPN corporativa o la salida del proveedor. El módulo rechaza rangos mayores que /24.
3. Aprobarla en un pull request, con esos datos en un comentario junto al rango.
4. Revisar la lista cada trimestre y borrar lo vencido.

Para empleados de viaje se usa la VPN corporativa con salida en Colombia, no una excepción por persona.

## Logs

Cada ACL escribe en su grupo de CloudWatch, cifrado con una CMK. `Authorization` y `Cookie` se ocultan para no guardar sesiones.

## Fuentes

- [Grupos de reglas base](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) y [SQLi](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-use-case.html)
- [Límite por frecuencia](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based-high-level-settings.html)
- [Filtro geográfico](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-geo-match.html)
