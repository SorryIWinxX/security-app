# Playbook de contención

Incidente FleetSec, situación en T+02:00. **Ningún comando se ejecutó contra AWS.** La sintaxis se comprobó sin red con [`validate-playbook.sh`](validate-playbook.sh); el resultado está en [`evidence/playbook-cli-check.txt`](evidence/playbook-cli-check.txt). Eso prueba comandos y parámetros, no permisos ni efectos: hay que ensayarlo en una cuenta de pruebas.

## Orden y motivo

| Orden | Acción | Paso | Por qué ahí |
|---|---|---|---|
| 1 | Negar todo permiso a las identidades comprometidas | 1 | El atacante es administrador. Mientras lo sea, puede deshacer lo demás |
| 2 | Quitar claves y contraseña | 1 y 2 | Cierra la puerta de entrada |
| 3 | Revocar sesiones de roles | 3 | El bloqueo del usuario no alcanza a los roles que ya asumió |
| 4 | Lanzar los snapshots | 5.1 | La llamada tarda segundos y no frena la contención |
| 5 | Cortar la red de la instancia | 4 | La conexión abierta no se corta solo con cambiar el security group |
| 6 | Quitar la tarea ECS maliciosa | 6 | Puede reabrir la salida de datos |
| 7 | Guardar logs en el bucket inmutable | 5.2 a 5.4 | CloudTrail sigue activo: la SCP bloqueó su borrado |

**Conservar o contener:** gana contener, porque puede seguir saliendo información. Pero no se borra, apaga ni reinicia nada: las claves se desactivan, la instancia sigue encendida y su memoria se conserva.

Dos personas pueden trabajar en paralelo: una en los pasos 1 a 3 y otra en 5.1 y 4.

## Paso 0. Preparación

Los comandos son para `bash`, no `zsh`. Usar un rol de emergencia que no dependa de los usuarios afectados. Anotar hora UTC, persona y resultado de cada comando.

```bash
export AWS_PROFILE="EXAMPLE_IR_BREAKGLASS_PROFILE"
export AWS_REGION="EXAMPLE_REGION"
FORENSIC_PROFILE="EXAMPLE_FORENSIC_ACCOUNT_PROFILE"
ACCOUNT_ID="111122223333"                  # cuenta afectada
FORENSIC_ACCOUNT_ID="444455556666"         # cuenta forense, separada
ATTACKER_IP="185.220.101.22"
SUSPECT_PRIVATE_IP="10.0.2.45"
SERVICE_USER="svc-monitoring"
ENTRY_USER="EXAMPLE_USER_FROM_GUARDDUTY"   # quien inició sesión en T+00:00
INSTANCE_ID="EXAMPLE_INSTANCE_ID"          # ver la nota
EVIDENCE_BUCKET="EXAMPLE-fleetsec-evidence"
INCIDENT_START="EXAMPLE_START_UTC"         # AAAA-MM-DDTHH:MM:SSZ, T+00:00 menos un margen
CASE_DIR="$HOME/ir-fleetsec"
mkdir -p "$CASE_DIR"
aws sts get-caller-identity
```

- **`INSTANCE_ID`:** el identificador del aviso, `i-0abc1234def56789`, tiene 16 caracteres tras `i-`; los reales tienen 17 (u 8 los antiguos). Tomarlo del hallazgo de GuardDuty, no del aviso.
- **`ENTRY_USER`:** el aviso no dice qué usuario entró en T+00:00. Si solo se bloquea `svc-monitoring`, el atacante conserva la cuenta con la que entró.

```bash
DETECTOR_ID="$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)"
FINDING_IDS="$(aws guardduty list-findings --detector-id "$DETECTOR_ID" --query 'FindingIds' --output text)"
# shellcheck disable=SC2086  # la lista se separa a propósito; máximo 50 por llamada
aws guardduty get-findings --detector-id "$DETECTOR_ID" --finding-ids $FINDING_IDS > "$CASE_DIR/guardduty-findings.json"

# Estado previo: evidencia y base de cualquier rollback.
for U in "$SERVICE_USER" "$ENTRY_USER"; do
  aws iam list-attached-user-policies --user-name "$U" > "$CASE_DIR/$U-attached-policies.json"
  aws iam list-user-policies --user-name "$U" > "$CASE_DIR/$U-inline-policies.json"
  aws iam list-groups-for-user --user-name "$U" > "$CASE_DIR/$U-groups.json"
  aws iam list-access-keys --user-name "$U" > "$CASE_DIR/$U-access-keys.json"
  aws iam list-mfa-devices --user-name "$U" > "$CASE_DIR/$U-mfa.json"
done
```

Si algo de este paso tarda más de cinco minutos, seguir con el paso 1.

## Paso 1. Revocar credenciales

Primero el bloqueo total. Una denegación explícita gana a `AdministratorAccess` y AWS la evalúa en cada petición, así que también afecta a la consola abierta, a las claves y a los tokens de `GetSessionToken`. Puede tardar unos minutos en propagarse.

```bash
for U in "$SERVICE_USER" "$ENTRY_USER"; do
  aws iam attach-user-policy --user-name "$U" --policy-arn arn:aws:iam::aws:policy/AWSDenyAll
done
```

Después, las claves de acceso. Se desactivan, no se borran: el identificador sirve para buscar en CloudTrail.

```bash
for U in "$SERVICE_USER" "$ENTRY_USER"; do
  for KEY_ID in $(aws iam list-access-keys --user-name "$U" --query 'AccessKeyMetadata[].AccessKeyId' --output text); do
    aws iam update-access-key --user-name "$U" --access-key-id "$KEY_ID" --status Inactive
  done
  # Otras credenciales que un administrador pudo crear. Si aparece alguna, desactivarla.
  aws iam list-service-specific-credentials --user-name "$U"
  aws iam list-signing-certificates --user-name "$U"
  aws iam list-ssh-public-keys --user-name "$U"
done
```

**Efecto:** la monitorización que use `svc-monitoring` se detiene. Avisar a Plataforma y darle un rol nuevo, no reactivar la clave.

**Rollback**

```bash
KEY_ID_TO_RESTORE="EXAMPLE_ACCESS_KEY_ID"
aws iam update-access-key --user-name "$ENTRY_USER" --access-key-id "$KEY_ID_TO_RESTORE" --status Active
aws iam detach-user-policy --user-name "$ENTRY_USER" --policy-arn arn:aws:iam::aws:policy/AWSDenyAll
```

**No es seguro** si no se sabe cómo se filtró la credencial, si queda una sesión anterior viva o si no terminaron los pasos 2 y 3. Una clave expuesta no se reactiva: se crea otra. El bloqueo se quita al final de todo.

## Paso 2. Deshabilitar el usuario IAM

IAM no tiene un botón de deshabilitar: equivale a quedarse sin contraseña, sin claves y sin permisos. El perfil de acceso de `svc-monitoring` lo creó el atacante en T+00:15.

```bash
aws iam get-login-profile --user-name "$SERVICE_USER" > "$CASE_DIR/$SERVICE_USER-login-profile.json"
aws iam delete-login-profile --user-name "$SERVICE_USER"
aws iam detach-user-policy --user-name "$SERVICE_USER" --policy-arn arn:aws:iam::aws:policy/AdministratorAccess

# Al usuario de entrada también se le quita la contraseña. Si es una persona, avisarle por otro canal.
aws iam delete-login-profile --user-name "$ENTRY_USER"
```

Borrar la contraseña no cierra una consola ya abierta. De eso se encarga `AWSDenyAll`.

**Rollback**

```bash
read -r -s -p "Contraseña temporal: " TEMP_PASSWORD
aws iam create-login-profile --user-name "$ENTRY_USER" --password "$TEMP_PASSWORD" --password-reset-required
unset TEMP_PASSWORD
```

- La contraseña anterior no se recupera: se crea una nueva, y solo con MFA registrado de nuevo.
- **Nunca** devolver la contraseña a `svc-monitoring` ni volver a adjuntarle `AdministratorAccess`: los dos cambios son del atacante. Sus políticas legítimas están en `$CASE_DIR`.

## Paso 3. Revocar sesiones

El paso 1 bloquea al usuario, no a los roles que asumió. Esas sesiones tienen permisos propios y siguen vivas hasta caducar. Primero, averiguar cuáles:

```bash
for U in "$SERVICE_USER" "$ENTRY_USER"; do
  aws cloudtrail lookup-events --lookup-attributes AttributeKey=Username,AttributeValue="$U" \
    --start-time "$INCIDENT_START" --query 'Events[?EventName==`AssumeRole`].CloudTrailEvent' --output text
done
```

`lookup-events` muestra una sola región y tarda unos minutos en reflejar lo último. Repetir por región y en la de los eventos globales, `us-east-1`. Para cada rol, incluido el de la instancia y los de las tareas ECS:

```bash
ROLE_NAME="EXAMPLE_ASSUMED_ROLE"
CUTOFF="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
cat > "$CASE_DIR/revoke-older-sessions.json" <<JSON
{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Action":"*","Resource":"*",
 "Condition":{"DateLessThan":{"aws:TokenIssueTime":"$CUTOFF"}}}]}
JSON
aws iam put-role-policy --role-name "$ROLE_NAME" --policy-name AWSRevokeOlderSessions \
  --policy-document "file://$CASE_DIR/revoke-older-sessions.json"

# Antes de quitar AWSDenyAll a un usuario, dejarle el mismo corte para sus sesiones antiguas.
aws iam put-user-policy --user-name "$ENTRY_USER" --policy-name RevokeOlderSessions \
  --policy-document "file://$CASE_DIR/revoke-older-sessions.json"
```

- **Rol de la instancia:** este corte no basta. La máquina comprometida pide credenciales nuevas y pasa el filtro. Hay que aislarla (paso 4) y, si nadie más usa el rol, adjuntarle `AWSDenyAll`.
- **Usuarios de la aplicación:** revocar un rol corta a todos los que lo usan. Los servicios sanos se recuperan al renovar credenciales; las personas deben volver a entrar.
- **IAM Identity Center:** sus roles no se editan desde IAM. La sesión se revoca allí.

**Rollback**

```bash
aws iam delete-role-policy --role-name "$ROLE_NAME" --policy-name AWSRevokeOlderSessions
aws iam delete-user-policy --user-name "$ENTRY_USER" --policy-name RevokeOlderSessions
```

**No es seguro** hasta que pase la duración máxima de sesión desde `CUTOFF`: 36 horas para tokens de usuario y hasta 12 para roles. Antes de eso, las sesiones robadas reviven.

## Paso 4. Aislar la instancia EC2

Lanzar antes los snapshots (5.1). Luego, guardar la configuración de red:

```bash
aws ec2 describe-instances --instance-ids "$INSTANCE_ID" > "$CASE_DIR/instance.json"
VPC_ID="$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" --query 'Reservations[0].Instances[0].VpcId' --output text)"
SUBNET_ID="$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" --query 'Reservations[0].Instances[0].SubnetId' --output text)"
NACL_ID="$(aws ec2 describe-network-acls --filters Name=association.subnet-id,Values="$SUBNET_ID" --query 'NetworkAcls[0].NetworkAclId' --output text)"
aws ec2 describe-network-acls --network-acl-ids "$NACL_ID" > "$CASE_DIR/nacl.json"

# ¿10.0.2.45 es esta instancia? El aviso no lo dice. Si es otro recurso, aislarlo también.
aws ec2 describe-network-interfaces --filters Name=addresses.private-ip-address,Values="$SUSPECT_PRIVATE_IP" \
  --query 'NetworkInterfaces[].[NetworkInterfaceId,Attachment.InstanceId,InterfaceType,Description,SubnetId]' --output table
```

**4.1 Evitar que desaparezca.** Un grupo de autoescalado reemplaza y termina una instancia que deja de responder.

```bash
aws ec2 modify-instance-attribute --instance-id "$INSTANCE_ID" --disable-api-termination
aws ec2 modify-instance-attribute --instance-id "$INSTANCE_ID" --instance-initiated-shutdown-behavior Value=stop
aws autoscaling describe-auto-scaling-instances --instance-ids "$INSTANCE_ID"

# Solo si pertenece a un grupo. Lanza una sustituta, que saldrá de la misma imagen: revisarla.
ASG_NAME="EXAMPLE_ASG_NAME"
aws autoscaling detach-instances --instance-ids "$INSTANCE_ID" --auto-scaling-group-name "$ASG_NAME" --no-should-decrement-desired-capacity
```

**4.2 Cortar la conexión viva con la NACL.** Un security group recuerda las conexiones abiertas y las deja seguir aunque cambien las reglas. La NACL no tiene memoria y corta en el acto. Se bloquea solo la IP del atacante, así que los vecinos de la subred no se ven afectados.

```bash
NACL_RULE_NUMBER=1    # menor que cualquier regla existente; comprobar en nacl.json que está libre
aws ec2 create-network-acl-entry --network-acl-id "$NACL_ID" --egress --rule-number "$NACL_RULE_NUMBER" \
  --protocol=-1 --rule-action deny --cidr-block "$ATTACKER_IP/32"
aws ec2 create-network-acl-entry --network-acl-id "$NACL_ID" --ingress --rule-number "$NACL_RULE_NUMBER" \
  --protocol=-1 --rule-action deny --cidr-block "$ATTACKER_IP/32"
```

Repetir en la subred de `10.0.2.45` si es otra. Una conexión abierta hacia **otra** IP sobrevive a esta regla: revisar VPC Flow Logs y bloquear cada destino sospechoso.

**4.3 Security group de cuarentena.** Un grupo nuevo permite toda la salida: hay que quitar esa regla.

```bash
QUARANTINE_SG="$(aws ec2 create-security-group --group-name fleetsec-quarantine --description "IR quarantine, no traffic" --vpc-id "$VPC_ID" --query GroupId --output text)"
for RULE_ID in $(aws ec2 describe-security-group-rules --filters Name=group-id,Values="$QUARANTINE_SG" --query 'SecurityGroupRules[?IsEgress].SecurityGroupRuleId' --output text); do
  aws ec2 revoke-security-group-egress --group-id "$QUARANTINE_SG" --security-group-rule-ids "$RULE_ID"
done

# Todas las interfaces, no solo la principal.
for ENI_ID in $(aws ec2 describe-network-interfaces --filters Name=attachment.instance-id,Values="$INSTANCE_ID" --query 'NetworkInterfaces[].NetworkInterfaceId' --output text); do
  aws ec2 describe-network-interface-attribute --network-interface-id "$ENI_ID" --attribute groupSet > "$CASE_DIR/$ENI_ID-groups.json"
  aws ec2 modify-network-interface-attribute --network-interface-id "$ENI_ID" --groups "$QUARANTINE_SG"
done
```

Este grupo también corta Systems Manager. Si se va a capturar la memoria con el agente, hacerlo antes de este punto y con un límite de cinco minutos.

**4.4 Cortar el canal DNS.** Ni los security groups ni las NACL filtran las consultas al resolver de la VPC, y GuardDuty avisó justo de ese canal en T+01:50. El dominio está en el hallazgo.

```bash
EXFIL_DOMAIN="exfil.example.com"    # tomarlo de guardduty-findings.json
DOMAIN_LIST_ID="$(aws route53resolver create-firewall-domain-list --creator-request-id fleetsec-ir-list --name fleetsec-ir-blocked --query FirewallDomainList.Id --output text)"
aws route53resolver update-firewall-domains --firewall-domain-list-id "$DOMAIN_LIST_ID" --operation ADD --domains "$EXFIL_DOMAIN" "*.$EXFIL_DOMAIN"
RULE_GROUP_ID="$(aws route53resolver create-firewall-rule-group --creator-request-id fleetsec-ir-group --name fleetsec-ir-block --query FirewallRuleGroup.Id --output text)"
aws route53resolver create-firewall-rule --creator-request-id fleetsec-ir-rule --firewall-rule-group-id "$RULE_GROUP_ID" \
  --firewall-domain-list-id "$DOMAIN_LIST_ID" --priority 100 --action BLOCK --block-response NODATA --name fleetsec-ir-block
ASSOCIATION_ID="$(aws route53resolver associate-firewall-rule-group --creator-request-id fleetsec-ir-assoc --firewall-rule-group-id "$RULE_GROUP_ID" \
  --vpc-id "$VPC_ID" --priority 101 --name fleetsec-ir-block --query FirewallRuleGroupAssociation.Id --output text)"
```

Si el dominio no se conoce o cambia, la opción segura es capturar la memoria y parar la instancia. Parar borra la memoria y los discos efímeros, y no se puede deshacer:

```bash
aws ec2 stop-instances --instance-ids "$INSTANCE_ID"
```

**Rollback**

```bash
ENI_ID="EXAMPLE_ENI_ID"; ORIGINAL_SG_IDS="EXAMPLE_ORIGINAL_SG_ID"    # de $ENI_ID-groups.json
# shellcheck disable=SC2086
aws ec2 modify-network-interface-attribute --network-interface-id "$ENI_ID" --groups $ORIGINAL_SG_IDS
aws ec2 delete-network-acl-entry --network-acl-id "$NACL_ID" --egress --rule-number "$NACL_RULE_NUMBER"
aws ec2 delete-network-acl-entry --network-acl-id "$NACL_ID" --ingress --rule-number "$NACL_RULE_NUMBER"
aws route53resolver disassociate-firewall-rule-group --firewall-rule-group-association-id "$ASSOCIATION_ID"
aws ec2 modify-instance-attribute --instance-id "$INSTANCE_ID" --no-disable-api-termination
aws autoscaling attach-instances --instance-ids "$INSTANCE_ID" --auto-scaling-group-name "$ASG_NAME"
```

**No es seguro** devolver a producción una instancia que GuardDuty marcó con malware. Solo se revierte si se demuestra que fue un falso positivo; si no, se crea una nueva desde una imagen limpia. La NACL y el bloqueo DNS se quitan únicamente si afectan a algo legítimo.

## Paso 5. Preservar evidencia

**5.1 Snapshots de todos los volúmenes.** Reflejan lo escrito en disco cuando se piden, no lo que está en memoria. No hace falta parar la instancia.

```bash
SNAPSHOT_IDS="$(aws ec2 create-snapshots --instance-specification InstanceId="$INSTANCE_ID" --copy-tags-from-source volume \
  --description "FleetSec IR evidence" --tag-specifications 'ResourceType=snapshot,Tags=[{Key=ir-case,Value=fleetsec}]' \
  --query 'Snapshots[].SnapshotId' --output text)"
for SNAPSHOT_ID in $SNAPSHOT_IDS; do
  aws ec2 lock-snapshot --snapshot-id "$SNAPSHOT_ID" --lock-mode governance --lock-duration 365
done

# Seguir con el paso 4. Compartir cuando terminen: puede tardar, según el tamaño.
# shellcheck disable=SC2086
aws ec2 wait snapshot-completed --snapshot-ids $SNAPSHOT_IDS
for SNAPSHOT_ID in $SNAPSHOT_IDS; do
  aws ec2 modify-snapshot-attribute --snapshot-id "$SNAPSHOT_ID" --attribute createVolumePermission \
    --operation-type add --user-ids "$FORENSIC_ACCOUNT_ID"
done
```

Un snapshot cifrado con la clave `aws/ebs` no se puede compartir: antes hay que copiarlo con una clave propia. La cuenta forense debe hacer su copia; lo compartido sigue dependiendo de la cuenta afectada.

**5.2 Bucket de escritura única**, en la cuenta forense para que un administrador de la cuenta afectada no lo alcance.

```bash
# En us-east-1 se omite --create-bucket-configuration.
aws s3api create-bucket --profile "$FORENSIC_PROFILE" --bucket "$EVIDENCE_BUCKET" --object-lock-enabled-for-bucket \
  --create-bucket-configuration LocationConstraint="$AWS_REGION"
aws s3api put-public-access-block --profile "$FORENSIC_PROFILE" --bucket "$EVIDENCE_BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-object-lock-configuration --profile "$FORENSIC_PROFILE" --bucket "$EVIDENCE_BUCKET" \
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"GOVERNANCE","Days":365}}}'
```

Se empieza en modo `GOVERNANCE`. `COMPLIANCE` es más fuerte, pero nadie puede acortarlo, ni siquiera root. Jurídica decide el modo y el plazo; los 365 días son un valor de partida.

**5.3 Logs.** El rol forense necesita permiso de lectura en los buckets de origen. Si el trail es de la organización, la ruta lleva además su identificador.

```bash
TRAIL_BUCKET="EXAMPLE_CLOUDTRAIL_BUCKET"
TRAIL_ARN="arn:aws:cloudtrail:$AWS_REGION:$ACCOUNT_ID:trail/EXAMPLE_TRAIL"
FLOW_LOGS_BUCKET="EXAMPLE_FLOW_LOGS_BUCKET"
aws cloudtrail get-trail-status --name "$TRAIL_ARN"
aws cloudtrail get-event-selectors --trail-name "$TRAIL_ARN" > "$CASE_DIR/trail-event-selectors.json"
aws cloudtrail validate-logs --trail-arn "$TRAIL_ARN" --start-time "$INCIDENT_START" > "$CASE_DIR/cloudtrail-validation.txt"
aws s3 sync "s3://$TRAIL_BUCKET/AWSLogs/$ACCOUNT_ID/" "s3://$EVIDENCE_BUCKET/cloudtrail/" --profile "$FORENSIC_PROFILE"
aws s3 sync "s3://$FLOW_LOGS_BUCKET/AWSLogs/$ACCOUNT_ID/" "s3://$EVIDENCE_BUCKET/flow-logs/" --profile "$FORENSIC_PROFILE"
aws ec2 get-console-output --instance-id "$INSTANCE_ID" --latest --output text > "$CASE_DIR/console-output.txt"
```

**5.4 Archivos del caso, con su huella.** Va al final, después del paso 6.

```bash
(cd "$CASE_DIR" && find . -type f ! -name SHA256SUMS -exec shasum -a 256 {} + > SHA256SUMS)
aws s3 cp "$CASE_DIR" "s3://$EVIDENCE_BUCKET/case/" --recursive --profile "$FORENSIC_PROFILE"
```

**Rollback**

```bash
SNAPSHOT_ID="EXAMPLE_SNAPSHOT_ID"
aws ec2 modify-snapshot-attribute --snapshot-id "$SNAPSHOT_ID" --attribute createVolumePermission \
  --operation-type remove --user-ids "$FORENSIC_ACCOUNT_ID"
aws ec2 unlock-snapshot --snapshot-id "$SNAPSHOT_ID"
aws ec2 delete-snapshot --snapshot-id "$SNAPSHOT_ID"
```

**No es seguro** mientras el caso siga abierto o Jurídica no lo autorice: destruye evidencia y no se recupera. Object Lock no se puede quitar de un bucket; en `GOVERNANCE` hace falta el permiso `s3:BypassGovernanceRetention` para borrar una versión, y en `COMPLIANCE` hay que esperar.

## Paso 6. Tarea ECS maliciosa

En T+01:40 se **registró** una definición con `docker.io/attacker/exfil:latest`. Registrar no es ejecutar: hay que comprobar si llegó a correr. Anular la definición tampoco detiene lo que ya corre, así que el orden es servicios, tareas y definición.

```bash
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=RegisterTaskDefinition --start-time "$INCIDENT_START"
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=RunTask --start-time "$INCIDENT_START"
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=UpdateService --start-time "$INCIDENT_START"

MALICIOUS_TASK_DEF="EXAMPLE_FAMILY:EXAMPLE_REVISION"    # del evento RegisterTaskDefinition
GOOD_TASK_DEF="EXAMPLE_FAMILY:EXAMPLE_GOOD_REVISION"    # última revisión aprobada, imagen verificada
aws ecs describe-task-definition --task-definition "$MALICIOUS_TASK_DEF" > "$CASE_DIR/ecs-malicious-task-definition.json"

# Servicios y tareas de todos los clústeres que usan esa definición.
for CLUSTER in $(aws ecs list-clusters --query 'clusterArns' --output text); do
  for SERVICE in $(aws ecs list-services --cluster "$CLUSTER" --query 'serviceArns' --output text); do
    aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --query 'services[].[serviceArn,taskDefinition]' --output text
  done
  for TASK in $(aws ecs list-tasks --cluster "$CLUSTER" --query 'taskArns' --output text); do
    aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$TASK" --query 'tasks[].[taskArn,taskDefinitionArn,join(`,`,containers[].image),startedBy]' --output text
  done
  # Reglas programadas que podrían volver a lanzarla.
  aws events list-rule-names-by-target --target-arn "$CLUSTER"
done
```

Con los nombres encontrados:

```bash
CLUSTER="EXAMPLE_CLUSTER"; SERVICE="EXAMPLE_SERVICE"; TASK="EXAMPLE_TASK_ID"
aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$GOOD_TASK_DEF" --force-new-deployment
aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$TASK" > "$CASE_DIR/ecs-malicious-task.json"
aws ecs stop-task --cluster "$CLUSTER" --task "$TASK" --reason "FleetSec IR: unauthorized image"
aws ecs deregister-task-definition --task-definition "$MALICIOUS_TASK_DEF"
```

- Parar una tarea Fargate borra su disco. Guardar antes sus logs de CloudWatch.
- Tras anular la definición, AWS avisa de hasta 10 minutos en los que aún podría usarse. Volver a listar las tareas.
- Los roles de la tarea (`taskRoleArn`, `executionRoleArn`) pasan por el paso 3.

**Rollback**

```bash
aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$GOOD_TASK_DEF"
```

Una definición anulada no se reactiva: habría que registrar otra. **Nunca es seguro** hacerlo con esta imagen. Si el servicio falla, volver a otra revisión aprobada.

## Qué no hacer

- **No desactivar la clave `prod-data-key`.** Dejaría sin datos a producción y no protege lo que ya salió. Sí revisar si el atacante dejó permisos sobre ella (abajo).
- **No escanear ni conectarse a la IP.** Es un relé Tor de un tercero.
- **No borrar usuarios, claves ni la instancia** hasta cerrar la investigación.

## Comprobar la contención

```bash
for U in "$SERVICE_USER" "$ENTRY_USER"; do
  aws iam list-attached-user-policies --user-name "$U"    # debe incluir AWSDenyAll
  aws iam get-login-profile --user-name "$U"              # debe responder NoSuchEntity
  aws cloudtrail lookup-events --lookup-attributes AttributeKey=Username,AttributeValue="$U" --start-time "$CUTOFF"
done
aws kms list-grants --key-id "EXAMPLE_KEY_ID_OF_PROD_DATA_KEY" > "$CASE_DIR/kms-grants.json"
# Otras puertas: usuarios, roles, políticas y confianzas creados desde INCIDENT_START.
aws iam get-account-authorization-details > "$CASE_DIR/iam-authorization-details.json"
```

La contención se da por buena cuando se cumplen las tres condiciones durante una hora:

1. Los eventos nuevos de esas identidades salen todos con `AccessDenied`.
2. VPC Flow Logs no muestra tráfico aceptado hacia la IP.
3. No hay hallazgos nuevos de GuardDuty sobre la instancia.

## Fuentes

- [Seguimiento de conexiones en security groups](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html) y [NACL](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html)
- [Permisos de credenciales temporales](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_disable-perms.html) y [revocar sesiones de un rol](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html)
- [Responder a una instancia EC2 comprometida](https://docs.aws.amazon.com/guardduty/latest/ug/compromised-ec2.html)
- [DeregisterTaskDefinition](https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_DeregisterTaskDefinition.html)
