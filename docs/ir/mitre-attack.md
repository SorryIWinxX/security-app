# MITRE ATT&CK v14

IDs, nombres, tácticas y mitigaciones comprobados en los [datos oficiales de Enterprise v14.1](https://github.com/mitre-attack/attack-stix-data/blob/master/enterprise-attack/enterprise-attack-14.1.json).

| ID | Nombre | Táctica | En este incidente | Mitigación |
|---|---|---|---|---|
| [T1078.004](https://attack.mitre.org/versions/v14/techniques/T1078/004/) | Valid Accounts: Cloud Accounts | Initial Access | T+00:00: sesión de consola correcta con una cuenta válida | M1032: MFA resistente a phishing. M1018: acceso humano solo por SSO |
| [T1090.003](https://attack.mitre.org/versions/v14/techniques/T1090/003/) | Proxy: Multi-hop Proxy | Command and Control | T+00:00: el acceso llega desde una salida Tor | M1037: negar Tor en el inicio de sesión y en la salida de la VPC |
| [T1098.001](https://attack.mitre.org/versions/v14/techniques/T1098/001/) | Account Manipulation: Additional Cloud Credentials | Persistence, Privilege Escalation | T+00:15: `CreateLoginProfile` da contraseña a una cuenta de servicio | M1026: negar esa acción por SCP salvo a un rol de altas. M1032 |
| [T1098.003](https://attack.mitre.org/versions/v14/techniques/T1098/003/) | Account Manipulation: Additional Cloud Roles | Persistence, Privilege Escalation | T+00:22: `AttachUserPolicy` con `AdministratorAccess` | M1018: permissions boundary y SCP que nieguen adjuntar administrador |
| [T1530](https://attack.mitre.org/versions/v14/techniques/T1530/) | Data from Cloud Storage | Collection | T+00:35: 387 `GetObject`, 45,7 GB. T+00:58: 12 `Decrypt` posiblemente relacionados | M1022: bucket accesible solo desde su VPC endpoint y su rol. M1041, M1047 |
| [T1048.002](https://attack.mitre.org/versions/v14/techniques/T1048/002/) | Exfiltration Over Asymmetric Encrypted Non-C2 Protocol | Exfiltration | T+01:10: ~49 GB por el 443. El puerto sugiere TLS; no está confirmado | M1037 y M1030: salida por lista de destinos permitidos. M1057 |
| [T1610](https://attack.mitre.org/versions/v14/techniques/T1610/) | Deploy Container | Execution, Defense Evasion | T+01:40: se registra una tarea con imagen externa. No consta que se ejecutara | M1047: solo imágenes de ECR firmadas. M1018: limitar `RegisterTaskDefinition` |
| [T1562.008](https://attack.mitre.org/versions/v14/techniques/T1562/008/) | Impair Defenses: Disable or Modify Cloud Logs | Defense Evasion | T+01:45: `DeleteTrail`, bloqueado por SCP | M1018: mantener la SCP y ampliarla a `StopLogging`, `UpdateTrail` y `PutEventSelectors` |
| [T1048.003](https://attack.mitre.org/versions/v14/techniques/T1048/003/) | Exfiltration Over Unencrypted Non-C2 Protocol | Exfiltration | T+01:50: extracción por DNS, según GuardDuty | M1037: Route 53 Resolver DNS Firewall. M1031 |

## Notas

- **Dudas de clasificación.** T1098.001 nombra `CreateAccessKey`, no `CreateLoginProfile`; se usa por analogía, porque añade una credencial a una cuenta existente. No es T1136: la cuenta ya existía. Si el destino de T+01:10 fuera también el canal de control, correspondería T1041.
- **La versión importa.** En ATT&CK 20.2, la vigente al escribir esto, la táctica *Defense Evasion* ya no existe y T1562.008 pasó a ser T1685.002. Por eso `sigma check` se ejecuta con los datos de la v14.1.
- **Sin asignar.** Cómo se robó la credencial inicial no tiene técnica: no hay evidencia. Ver las hipótesis del [RCA](rca.md).
