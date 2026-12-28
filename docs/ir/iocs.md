# Indicadores de compromiso

Las horas son relativas (T+hh:mm, UTC). El aviso no da fecha ni hora absoluta, así que aquí tampoco aparece ninguna. **Dato** viene del aviso; **cálculo** sale de sus cifras.

## Indicadores

| Tipo | Valor | Hora | Contexto | Confianza |
|---|---|---|---|---|
| IP pública | `185.220.101.22` | T+00:00, T+01:10 | Inicio de sesión en consola y destino de ~49 GB por el puerto 443 | Alta en este incidente. Sola, baja: es una salida Tor compartida |
| IP privada | `10.0.2.45`, puerto origen `39201` | T+01:10 | Origen de la salida de datos. No se consulta fuera | Alta. Falta confirmar qué recurso es |
| Instancia | `i-0abc1234def56789` | T+01:50 | Extracción por DNS | Verificar: tiene 16 caracteres y los reales tienen 17 |
| Usuario IAM | `svc-monitoring` | T+00:15, T+00:22 | Cuenta de servicio con contraseña de consola y administrador nuevos | Alta |
| Usuario IAM | Sin nombre en el aviso | T+00:00 | La identidad que inició sesión | **Falta identificarla** |
| Imagen Docker | `docker.io/attacker/exfil:latest` | T+01:40 | Registrada en ECS de producción. Guardar su digest: `latest` puede cambiar | Alta |
| Bucket | `fleetpay-prod-drivers` | T+00:35 | Origen de los datos | Objetivo, no indicador del atacante |
| Clave KMS | `prod-data-key` | T+00:58 | 12 operaciones `Decrypt` | Objetivo |
| Dominio | Sin dato en el aviso | T+01:50 | Destino de las consultas DNS; está en el hallazgo de GuardDuty | **Falta obtenerlo** |

## Comportamiento

| Señal | Dato | Cálculo |
|---|---|---|
| Descarga de S3 | 387 objetos, 8 min, 45,7 GB | 48 objetos/min, 118 MB por objeto, 95 MB/s (762 Mbit/s) |
| Salida a internet | ~49 GB, 38 min | 21,5 MB/s (172 Mbit/s), 4,4 veces más lenta que la descarga |
| Escalada | T+00:00 a T+00:22 | 22 min desde el acceso hasta administrador |
| Primer dato leído | T+00:35 | 13 min después de escalar |
| Detección | T+02:00 | 120 min de actividad antes de la alerta |

Los cálculos usan GB decimales. La diferencia entre 45,7 y 49 GB se analiza en el [RCA](rca.md).

**Secuencia que conviene vigilar:** `CreateLoginProfile` y `AttachUserPolicy` sobre el mismo usuario en 7 minutos, seguidos de una lectura masiva.

**Horario:** no se puede decir si fue de noche. Para saber si la regla de 00:00 a 06:00 UTC habría saltado hace falta el `eventTime` real de T+00:22.

## Enriquecimiento de 185.220.101.22

Consultado el 2026-12-28 con [`detection/enrich-ip.sh`](../../detection/enrich-ip.sh). Las respuestas, con URL y hora exacta, están en [`detection/evidence/185.220.101.22/`](../../detection/evidence/185.220.101.22/index.tsv). Solo se consultaron servicios de terceros, nunca la IP.

| Aspecto | Resultado | Fuente |
|---|---|---|
| ASN | **AS60729**, TORSERVERS-NET, Stiftung Erneuerbare Freiheit. Prefijo `185.220.101.0/24` | RIPEstat, Onionoo |
| Titular del rango | ARTIKEL10 (Artikel10 e.V.), `185.220.101.0/27`. Abuso: `abuse@artikel10.org` | RIPE vía RIPEstat |
| Geolocalización | Alemania. MaxMind la sitúa en Brandenburg an der Havel; el DNS inverso dice Berlín. La ciudad es orientativa | RIPEstat, MaxMind GeoLite |
| DNS inverso | `berlin01.tor-exit.artikel10.org` | RIPEstat |
| Tor | **Salida activa.** Cuatro relés (`artikel10ber85` a `88`), vistos desde 2024-01-01 | Onionoo y lista oficial de salidas |
| Puertos observados | 80, 443, 9001 y 9002. Etiquetas `tor` y `self-signed`. Sin vulnerabilidades listadas | Shodan InternetDB |
| OTX | 50 pulsos devueltos, posible tope de la respuesta. La mayoría son listas de redes de anonimización. OTX la valida como salida Tor | OTX, sin clave |
| Feeds de MISP | Presente en IPsum nivel 1 ("muchos falsos positivos" según MISP). Ausente en IPsum nivel 3, ET compromised, Feodo, ci-badguys, blocklist.de y GreenSnow | Feeds predeterminados de MISP |
| VirusTotal | **PENDING**: falta `VT_API_KEY` | |
| AbuseIPDB | **PENDING**: falta `ABUSEIPDB_API_KEY` | |
| Shodan completo | **PENDING**: falta `SHODAN_API_KEY` | |

No se revisaron los feeds de MISP en formato de eventos (CIRCL, Botvrij) ni una instancia MISP propia. "Ausente" significa solo que la IP no estaba en esa lista ese día.

### El ASN no coincide con el aviso

El aviso dice AS 213151. Según RIPEstat, ese ASN es de `CHRISELSEN Christian Elsen` y no anuncia el prefijo de esta IP; quien lo anuncia es **AS60729**. OTX muestra un tercer valor, AS208294, que tampoco coincide con el enrutamiento actual. Se usa AS60729. Bloquear AS213151 no pararía este tráfico y afectaría a un tercero. Falta saber de dónde sacó el dato la herramienta del aviso.

### Qué significa que sea Tor

- La IP identifica la red de anonimato, no al atacante. El operador del relé es un tercero.
- Mañana usará otra. Bloquear una IP sirve para contener; para prevenir, hay que negar el acceso desde Tor en general.
- **Punto raro:** una salida Tor entrega tráfico hacia fuera; no suele recibir 49 GB en su propio puerto 443. Ver el [RCA](rca.md#inconsistencias).

## Lista de amenazas para GuardDuty

[`fleetsec-threat-ips.txt`](../../detection/threat-intel/fleetsec-threat-ips.txt) lleva una IP por línea y ningún comentario. No incluye `10.0.2.45`: GuardDuty solo aplica estas listas a direcciones públicas.

Se carga desde la cuenta administradora de GuardDuty, en cada región. **No ejecutado.**

```bash
LIST_BUCKET="EXAMPLE_THREAT_LIST_BUCKET"
DETECTOR_ID="$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)"
aws s3 cp detection/threat-intel/fleetsec-threat-ips.txt "s3://$LIST_BUCKET/guardduty/fleetsec-threat-ips.txt"
SET_ID="$(aws guardduty create-threat-intel-set --detector-id "$DETECTOR_ID" --name fleetsec-threat-ips \
  --format TXT --location "https://s3.amazonaws.com/$LIST_BUCKET/guardduty/fleetsec-threat-ips.txt" \
  --activate --query ThreatIntelSetId --output text)"
aws guardduty get-threat-intel-set --detector-id "$DETECTOR_ID" --threat-intel-set-id "$SET_ID" --query Status
```

- Cada cambio del archivo exige volver a activar la lista: `aws guardduty update-threat-intel-set --detector-id "$DETECTOR_ID" --threat-intel-set-id "$SET_ID" --activate`.
- La activación tarda unos 15 minutos, a veces hasta 40.
- Quien la crea necesita `iam:PutRolePolicy` y `iam:DeleteRolePolicy` sobre el rol de servicio de GuardDuty.
- Genera hallazgos como `UnauthorizedAccess:IAMUser/MaliciousIPCaller.Custom`. No bloquea tráfico.
- AWS recomienda ahora las listas de entidades (`create-threat-entity-set`), que también admiten dominios y revisan los logs DNS. Convienen en cuanto se conozca el dominio de T+01:50.

En Terraform, validado con `terraform validate` y el proveedor AWS 6.75.0, sin aplicar. Las rutas suponen un módulo en la raíz, dentro de una carpeta:

```hcl
variable "threat_list_bucket" { type = string }
data "aws_guardduty_detector" "current" {}

resource "aws_s3_object" "threat_ips" {
  bucket      = var.threat_list_bucket
  key         = "guardduty/fleetsec-threat-ips.txt"
  source      = "${path.module}/../detection/threat-intel/fleetsec-threat-ips.txt"
  source_hash = filemd5("${path.module}/../detection/threat-intel/fleetsec-threat-ips.txt")
}

resource "aws_guardduty_threatintelset" "fleetsec" {
  name        = "fleetsec-threat-ips"
  detector_id = data.aws_guardduty_detector.current.id
  format      = "TXT"
  location    = "https://s3.amazonaws.com/${aws_s3_object.threat_ips.bucket}/${aws_s3_object.threat_ips.key}"
  activate    = true
}
```

Fuente: [listas de GuardDuty](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_upload-lists.html).
