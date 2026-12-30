# ADR 0011: pipeline de seguridad

- Estado: aceptada
- Fecha: 2026-12-29

## Contexto
El enunciado pide límites que las herramientas no aplican por sí solas: CVSS distinto para dependencias directas e indirectas, cobertura mínima del OpenAPI y supresiones con razón, fecha y responsable.

## Decisión
- **Los escáneres solo generan reportes; `ci/gates.mjs` decide.** Hay un único lugar con los límites y tiene pruebas. Los scripts corren igual en local y en GitHub.
- **Escáneres en contenedor, fijados por digest; actions fijadas por commit.** Un tag se puede mover a otro código.
- **Las dependencias directas salen del lockfile.** Trivy solo considera directas las del `package.json` raíz, y en este monorepo dejaría a NestJS y TypeORM con el límite de las indirectas.
- **Imagen Alpine sin npm.** La Debian traía una CRITICAL sin parche en `zlib1g` y varias HIGH dentro de npm, que el servidor no usa.
- **Checkov en Docker.** El de Homebrew, en la misma versión, no ejecuta las reglas `CKV2` ni avisa: daba 331 aprobadas y 0 fallos donde el completo encontró 44. Se revisaron todas y quedaron como excepciones documentadas.
- **El laboratorio queda fuera de los bloqueos** porque es vulnerable a propósito, y sirve para comprobar que Semgrep detecta.
- **`main` exige un solo check, `gate`.** Así el break-glass no obliga a desactivar la protección de la rama.

## Consecuencias
- Las reglas públicas de Semgrep se descargan en cada corrida: una regla nueva puede bloquear código que no cambió.
- La base de Trivy cambia a diario, con el mismo efecto. Es lo que se busca.
- Actualizar un escáner exige cambiar su versión y su digest en `ci/images.env`.
- Quien pueda cambiar `ci/` puede debilitar los bloqueos; por eso CODEOWNERS exige aprobar esos archivos.
