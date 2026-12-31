# security-app

Prueba DevSecOps para el escenario FleetSec, sobre una copia de `recruiter-app` (NestJS, MySQL y React).

## Video de sustentación

[Ver en YouTube](https://youtu.be/OJlBM0yo8MA)

## Estado

- [x] Base: app, secretos fuera del código, hooks y ADRs
- [ ] 01 Pipeline DevSecOps: hecho y probado en local; falta la primera corrida en GitHub
- [ ] 02 VAPT y remediación
- [ ] 03 Hardening AWS con Terraform
- [ ] 04 Detección y respuesta a incidentes
- [ ] 05 Documentación final

## Arquitectura de seguridad

Infraestructura objetivo en AWS para FleetSec, definida en [`terraform/`](terraform/README.md). **No está desplegada**: se comprueba con `plan`, pruebas y Checkov. Usa al menos dos zonas de disponibilidad y cifra los datos con llaves KMS propias.

```mermaid
flowchart TB
  user["Usuarios<br/>Colombia, Perú y EE. UU."]

  subgraph edge["Borde"]
    wafcf["WAF"] --> cf["CloudFront"]
    wafalb["WAF<br/>límite de intentos en el login"]
  end

  subgraph vpc["VPC sin NAT"]
    subgraph public["Subred pública"]
      alb["ALB<br/>TLS"]
    end
    subgraph app["Subred de aplicación"]
      ecs["ECS Fargate<br/>un rol mínimo por servicio"]
      vpce["VPC endpoints"]
    end
    subgraph data["Subred de datos"]
      rds[("RDS PostgreSQL<br/>Multi-AZ, cifrado, TLS obligatorio")]
    end
  end

  subgraph services["Servicios de AWS"]
    front[("S3 frontend")]
    s3[("S3 datos")]
    sm["Secrets Manager<br/>rota cada 30 días"]
    ecr["ECR<br/>tags inmutables"]
  end

  subgraph detect["Detección"]
    trail["CloudTrail"]
    flow["VPC Flow Logs"]
    alarms["Alarmas de CloudWatch"]
    gd["GuardDuty<br/>todas las regiones"]
    hub["Config y Security Hub"]
    logs[("S3 logs<br/>Object Lock, 1 año")]
    sns["SNS<br/>aviso al equipo"]
  end

  user --> wafcf
  user --> wafalb --> alb --> ecs
  cf --> front
  ecs -->|5432| rds
  ecs --> vpce
  vpce --> s3
  vpce --> sm
  vpce --> ecr
  vpc -.-> flow --> logs
  trail --> logs
  trail --> alarms --> sns
  gd -->|HIGH o superior| sns
```

## Estado actual y objetivo

El estado actual sale de la línea de tiempo del incidente ([RCA](docs/ir/rca.md)). En verde, lo que ya está en Terraform; en amarillo, lo que queda en el [plan de remediación](docs/ir/plan-remediacion.md).

```mermaid
flowchart LR
  subgraph now["Estado actual"]
    a1["Acceso desde Tor aceptado"]
    a2["Un usuario puede hacerse administrador"]
    a3["Cuenta de servicio con contraseña"]
    a4["Salen 49 GB hacia Tor"]
    a5["Se aceptan imágenes de Docker Hub"]
    a6["La alerta tarda 2 horas"]
    a7["Intentan borrar CloudTrail"]
  end

  subgraph goal["Objetivo"]
    b1["SSO con MFA"]
    b2["SCP que impide la escalada"]
    b3["Roles con permisos mínimos"]
    b4["Sin NAT, solo VPC endpoints"]
    b5["Solo imágenes firmadas de ECR"]
    b6["GuardDuty avisa por SNS"]
    b7["Object Lock durante 1 año"]
  end

  a1 --> b1
  a2 --> b2
  a3 --> b3
  a4 --> b4
  a5 --> b5
  a6 --> b6
  a7 --> b7

  classDef bad fill:#fde2e1,stroke:#b42318,color:#1f1f1f
  classDef done fill:#d9f2e3,stroke:#1a7f4b,color:#1f1f1f
  classDef todo fill:#fff1c9,stroke:#a86f00,color:#1f1f1f
  class a1,a2,a3,a4,a5,a6,a7 bad
  class b3,b4,b6,b7 done
  class b1,b2,b5 todo
```

## Ejecutar la app

Necesitas Docker y Node.js 22 o superior.

```bash
cd app
npm start   # http://localhost:3000; crea .env la primera vez
npm test    # todas las pruebas, en contenedor
```

## Contribuir

```bash
pre-commit install   # Gitleaks y Conventional Commits en cada commit
```

## Documentos

- [Pipeline de seguridad](docs/pipeline.md)
- [Decisiones de arquitectura](docs/adr)
- [Bitácora de uso de IA](docs/ai-log.md)
