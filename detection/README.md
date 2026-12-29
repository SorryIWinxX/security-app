# Detección

| Archivo | Qué detecta | Nivel |
|---|---|---|
| `sigma/aws_iam_admin_policy_attached_at_night.yml` | `AdministratorAccess` adjuntada a un usuario IAM entre 00:00 y 05:59 UTC | high |
| `sigma/aws_cloudtrail_delete_trail_attempt.yml` | Intento de `DeleteTrail`, también si se deniega | critical |
| `sigma/app_sql_injection_query_parameters.yml` | Inyección SQL en parámetros de la URL | high |
| `sigma/aws_s3_mass_getobject_same_user_bucket.yml` | Más de 100 `GetObject` en 5 min, mismo usuario IAM y bucket | high |
| `sigma/aws_s3_getobject_iam_user.yml` | Evento base de la anterior; no alerta sola | informational |

```sh
detection/tests/run.sh                      # valida las reglas y las prueba con eventos; necesita Docker
detection/enrich-ip.sh 185.220.101.22       # consulta fuentes públicas; ver la cabecera para las claves
```

Última salida real: [`evidence/sigma-tests.txt`](evidence/sigma-tests.txt). Los [IOCs](../docs/ir/iocs.md) explican el enriquecimiento y la lista para GuardDuty.

## Límites por backend

Las pruebas convierten las reglas a SQLite. **No se probaron en un SIEM real.**

- **Hora (regla 1).** Sigma 2.1 incluye `|hour`, sin conversión de zona. El conversor de Splunk no lo admite y **no avisa**: genera `eventTime IN (0, 1, 2, 3, 4, 5)`, que nunca coincide. En Splunk hay que usar esta consulta, sin probar todavía:

  ```spl
  eventSource="iam.amazonaws.com" eventName="AttachUserPolicy" requestParameters.policyArn="*:policy/AdministratorAccess" NOT errorCode=*
  | where tonumber(substr(eventTime, 12, 2)) < 6
  ```

  Leer la hora del texto evita depender de la zona horaria del servidor. Una prueba avisa si el conversor cambia.
- **Ventana (regla 4).** SQLite usa una ventana deslizante. Splunk usa bloques fijos de 5 minutos: una ráfaga de 120 lecturas repartida entre dos bloques no salta.
- **Origen de datos.** La regla 4 necesita eventos de datos de S3, que CloudTrail no registra por defecto. La regla 3 necesita que la aplicación registre la URL; hoy `app/` no escribe ese log.
- **Sesiones de rol.** La regla 4 pide un usuario IAM. Si en el incidente leyó un rol, no habría saltado.
