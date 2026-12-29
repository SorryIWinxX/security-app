# ADR 0007: Terraform sin cuenta de AWS

- Estado: aceptada
- Fecha: 2026-12-28

## Contexto
El enunciado pide una línea base de seguridad en AWS, pero no hay cuenta donde desplegarla. Aun así, hay que demostrar que el código es correcto.

## Decisión
El módulo se comprueba con `validate`, `plan` con credenciales falsas, `terraform test` con el provider simulado y Checkov. Ningún data source llama a AWS: la cuenta y las zonas son variables. `terraform/verify.sh` repite todo y guarda las salidas en `docs/terraform/`. Nunca se ejecuta `apply`.

## Consecuencias
- Cualquiera puede repetir las comprobaciones sin cuenta ni costo.
- Un plan correcto no garantiza el despliegue: cuotas, permisos, entrega de logs y nombres de bucket solo se ven en una cuenta.
- La puntuación de Security Hub no se puede medir.
- La tabla de cumplimiento separa lo verificado en código de lo que requiere una cuenta real.
