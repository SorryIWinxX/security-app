# security-app

Prueba DevSecOps para el escenario FleetSec, sobre una copia de `recruiter-app` (NestJS, MySQL y React).

## Estado

- [x] Base: app, secretos fuera del código, hooks y ADRs
- [ ] 01 Pipeline DevSecOps: hecho y probado en local; falta la primera corrida en GitHub
- [ ] 02 VAPT y remediación
- [ ] 03 Hardening AWS con Terraform
- [ ] 04 Detección y respuesta a incidentes
- [ ] 05 Documentación final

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
