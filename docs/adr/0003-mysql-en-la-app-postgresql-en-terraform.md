# ADR 0003: MySQL en la app, PostgreSQL en Terraform

- Estado: aceptada, pendiente de implementar
- Fecha: 2026-12-28

## Contexto
La app usa MySQL. El enunciado pide `log_connections=1` en el parameter group de RDS, que es un parámetro de PostgreSQL.

## Decisión
La app sigue en MySQL. El módulo Terraform modela el escenario FleetSec con RDS PostgreSQL.

## Consecuencias
- Se cumple el requisito de forma literal.
- El módulo no es el despliegue de esta app, y el README lo aclara.
