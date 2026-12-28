# ADR 0002: laboratorio vulnerable separado de la app

- Estado: aceptada, pendiente de implementar
- Fecha: 2026-12-28

## Contexto
El pipeline exige 0 hallazgos CRITICAL/HIGH y el VAPT necesita código vulnerable. Las dos cosas no caben en la misma app.

## Decisión
`app/` pasa los gates. `vulnerable-lab/` contiene V01–V10, escucha solo en localhost y queda excluido con supresión documentada (razón, fecha y responsable). Un job aparte comprueba que los escáneres detectan el laboratorio.

## Consecuencias
- Las exclusiones son visibles y revisables.
- El laboratorio nunca se despliega.
